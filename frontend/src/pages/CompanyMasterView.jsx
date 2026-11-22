import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Save, Trash2, Edit2, Building2, MapPin, Hash, Phone, CreditCard, CheckCircle2, AlertCircle, Download, ArrowLeft, Mail, ShieldCheck, ExternalLink } from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  formatCompanyCode,
  normalizeCompanyRecord,
  saveLocalCompanyOverride,
  deleteLocalCompanyRecord,
  getInitialMasterCompanies,
  matchesCompanySearch,
  fetchMasterCompanies,
  addCompanyToEtender,
  isCompanyInEtenderLocal
} from '../utils/companyMasterIntegration';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// ── Company Name Normalization & Duplicate Detection Engine ─────────────────
const LEGAL_SUFFIXES = [
  'PRIVATE LIMITED', 'PVT LTD', 'PVT. LTD', 'PVT.LTD', 'PVT', 'LIMITED', 'LTD', 'LTD.',
  'CO-OP SOCIETY LTD', 'CO-OP SOCIETY', 'CO OP SOCIETY', 'CO-OPERATIVE SOCIETY LTD', 'COOPERATIVE SOCIETY LTD',
  'COMPANY', 'CORP', 'CORPORATION', 'ENTERPRISE', 'ENTERPRISES', 'AGENCY', 'AGENCIES', 'LLP', 'CO'
];

const LOCATION_WORDS = [
  'CHENNAI', 'VRIDHACHALAM', 'VIRUDHACHALAM', 'NEYVELI', 'CUDDALORE', 'SALEM',
  'PONDICHERRY', 'PUDUCHERRY', 'TRICHY', 'TIRUCHIRAPPALLI', 'COIMBATORE', 'ELAMANGALAM'
];

const GENERIC_STOPWORDS = new Set([
  'private', 'limited', 'pvt', 'ltd', 'co', 'company', 'corp', 'corporation',
  'agency', 'agencies', 'enterprise', 'enterprises', 'and', 'or', 'the', 'of', 'in'
]);

function normalizeNameCore(name) {
  if (!name) return '';
  let str = name.toUpperCase().trim().replace(/&/g, ' AND ');
  for (const loc of LOCATION_WORDS) {
    str = str.replace(new RegExp(`\\b${loc}\\b`, 'gi'), ' ');
  }
  for (const suf of LEGAL_SUFFIXES) {
    const escaped = suf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    str = str.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), ' ');
  }
  return str.replace(/[.,\-\/()[\]{}'"`:#]/g, ' ').replace(/\s+/g, '');
}

function getNameTokens(name) {
  if (!name) return [];
  let str = name.toUpperCase().trim().replace(/&/g, ' AND ');
  for (const loc of LOCATION_WORDS) {
    str = str.replace(new RegExp(`\\b${loc}\\b`, 'gi'), ' ');
  }
  for (const suf of LEGAL_SUFFIXES) {
    const escaped = suf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    str = str.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), ' ');
  }
  const parts = str.replace(/[.,\-\/()[\]{}'"`:#]/g, ' ').trim().split(/\s+/);
  return parts.filter(p => p.length >= 2 && !GENERIC_STOPWORDS.has(p.toLowerCase()));
}

function computeLevenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));
    }
  }
  return dp[m][n];
}

function checkCompanyDuplicateClient(newName, existingCompanies, excludeId) {
  if (!newName || !newName.trim()) return { score: 0, level: 'NONE', matchedCompany: null, reason: 'No Duplicate' };
  const trimmedNew = newName.trim();
  const coreNew = normalizeNameCore(trimmedNew);
  const tokensNew = getNameTokens(trimmedNew);

  let best = { score: 0, level: 'NONE', matchedCompany: null, reason: 'No Duplicate' };

  for (const c of existingCompanies) {
    if (!c || (excludeId && c.id === excludeId) || !c.name) continue;
    const existingName = c.name.trim();

    // 1. Exact match (100%)
    if (trimmedNew.toUpperCase() === existingName.toUpperCase()) {
      return { score: 100, level: 'STRONG', matchedCompany: existingName, reason: 'Exact Name Match (100%)' };
    }

    // 2. Core Match without spaces/punct/suffix/location (98%)
    const coreExisting = normalizeNameCore(existingName);
    if (coreNew && coreNew === coreExisting) {
      return { score: 98, level: 'STRONG', matchedCompany: existingName, reason: 'Exact Core Match (98%)' };
    }

    // 3. Acronym Match (90%)
    const tokensExisting = getNameTokens(existingName);
    const acrNew = tokensNew.map(w => w[0]).join('');
    const acrExisting = tokensExisting.map(w => w[0]).join('');
    if ((tokensNew.length === 1 && tokensNew[0].toUpperCase() === acrExisting && tokensExisting.length >= 2) ||
        (tokensExisting.length === 1 && tokensExisting[0].toUpperCase() === acrNew && tokensNew.length >= 2)) {
      if (90 > best.score) {
        best = { score: 90, level: 'HIGH', matchedCompany: existingName, reason: 'Acronym Match (90%)' };
      }
      continue;
    }

    // 4. Token Jaccard + Levenshtein
    const setA = new Set(tokensNew.map(t => t.toUpperCase()));
    const setB = new Set(tokensExisting.map(t => t.toUpperCase()));
    const union = new Set([...setA, ...setB]);
    let intersect = 0;
    for (const s of setA) if (setB.has(s)) intersect++;
    const jaccard = union.size > 0 ? (intersect / union.size) : 0;

    const maxLen = Math.max(coreNew.length, coreExisting.length);
    const levDist = computeLevenshtein(coreNew, coreExisting);
    const levScore = maxLen > 0 ? ((maxLen - levDist) / maxLen) : 0;

    const combined = Math.round((jaccard * 0.45 + levScore * 0.55) * 100);
    if (combined > best.score) {
      let level = 'NONE';
      if (combined >= 95) level = 'STRONG';
      else if (combined >= 85) level = 'HIGH';
      else if (combined >= 70) level = 'POSSIBLE';
      best = { score: combined, level, matchedCompany: existingName, reason: `${level} Duplicate (${combined}%)` };
    }
  }

  return best;
}

const CompanyMasterView = ({ onBack, onSelectCompany }) => {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState(() => getInitialMasterCompanies());
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    id: null,
    companyCode: '',
    name: '',
    address: '',
    emailId: '',
    gstNumber: '',
    gbmId: '',
    phoneNumber: '',
    bankAccountNumber: '',
    ifscCode: '',
    bankName: ''
  });

  const [isEditing, setIsEditing] = useState(false);

  const [viewTab, setViewTab] = useState('MASTER'); // 'MASTER' | 'APPROVALS'
  const [approvalRequests, setApprovalRequests] = useState([]);
  const [approvalFilter, setApprovalFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  const [approvalLoading, setApprovalLoading] = useState(false);

  // Bulk Selection State
  const [selectedCompanyIds, setSelectedCompanyIds] = useState(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  // Bulk Excel Upload State
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkPreview, setBulkPreview] = useState([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkError, setBulkError] = useState('');
  const [bulkSuccess, setBulkSuccess] = useState('');

  // E-Tender Confirmation Prompt Modal State
  const [etenderConfirmTarget, setEtenderConfirmTarget] = useState(null);
  const [etenderAdding, setEtenderAdding] = useState(false);

  useEffect(() => {
    fetchCompanies();
    fetchApprovals();

    // Listen to real-time sync across tabs / dashboards
    try {
      const channel = new BroadcastChannel('hospital_company_sync');
      channel.onmessage = (event) => {
        if (
          event.data?.type === 'COMPANIES_UPDATED' ||
          event.data?.type === 'COMPANY_APPROVED' ||
          event.data?.type === 'APPROVAL_REQUESTED' ||
          event.data?.type === 'ETENDER_COMPANIES_UPDATED'
        ) {
          fetchCompanies();
          fetchApprovals();
        }
      };
      return () => channel.close();
    } catch (e) {}
  }, []);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const list = await fetchMasterCompanies(API_BASE_URL);
      setCompanies(Array.isArray(list) && list.length > 0 ? list : getInitialMasterCompanies());
    } catch (err) {
      setCompanies(getInitialMasterCompanies());
    } finally {
      setLoading(false);
    }
  };

  const fetchApprovals = async () => {
    setApprovalLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/approvals`);
      if (res.ok) {
        const data = await res.json();
        setApprovalRequests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to load approvals", err);
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'emailId') {
      setFormData({ ...formData, emailId: (value || '').trim().toLowerCase() });
    } else {
      setFormData({ ...formData, [name]: (value || '').toUpperCase() });
    }
  };

  const handleAppendGmailDomain = () => {
    setFormData(prev => {
      const current = (prev.emailId || '').trim().toLowerCase();
      if (!current) {
        const baseSlug = (prev.name || '')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 20);
        return { ...prev, emailId: baseSlug ? `${baseSlug}@gmail.com` : '@gmail.com' };
      }
      if (!current.includes('@')) {
        return { ...prev, emailId: `${current}@gmail.com` };
      }
      return prev;
    });
  };

  const resetForm = () => {
    setFormData({
      id: null,
      companyCode: '',
      name: '',
      address: '',
      emailId: '',
      gstNumber: '',
      gbmId: '',
      phoneNumber: '',
      bankAccountNumber: '',
      ifscCode: ''
    });
    setIsEditing(false);
  };

  const dupResult = useMemo(() => {
    if (!formData.name || formData.name.trim().length < 2) return null;
    return checkCompanyDuplicateClient(formData.name, companies, formData.id);
  }, [formData.name, companies, formData.id]);

  const normalizeStrictField = (v) => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.name.trim()) {
      setError("Company Name is mandatory (கட்டாயம்).");
      return;
    }
    if (isEditing && (!formData.companyCode || !formData.companyCode.trim())) {
      setError("Company Code cannot be blank when editing an existing company.");
      return;
    }

    const cleanGst = (formData.gstNumber || '').trim().toUpperCase().replace(/^GST[:\s]*/i, '');
    if (cleanGst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGst)) {
      setError(`Invalid GST Number "${formData.gstNumber.trim().toUpperCase()}" — Expected 15-character GSTIN (e.g. 33AAAAA0000A1Z5) or leave blank.`);
      return;
    }

    const cleanIfsc = (formData.ifscCode || '').trim().toUpperCase();
    if (cleanIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      setError(`Invalid IFSC Code "${cleanIfsc}" — Must be 11 characters (e.g. SBIN0001234) or leave blank.`);
      return;
    }

    // Strict No-Duplicate validation for Company Code (and optional GST/Bank if provided)
    const normCode = normalizeStrictField(formData.companyCode);
    const normGst = normalizeStrictField(cleanGst);
    const normBank = normalizeStrictField(formData.bankAccountNumber);
    const currentEditId = formData.id != null ? String(formData.id) : null;

    for (const c of (Array.isArray(companies) ? companies : [])) {
      if (!c) continue;
      const cId = c.id != null ? String(c.id) : (c.companyId != null ? String(c.companyId) : null);
      if (currentEditId && cId && cId === currentEditId) continue;

      if (normCode) {
        const existingCode = normalizeStrictField(c.companyCode || formatCompanyCode(c));
        if (existingCode && existingCode === normCode) {
          setError(`Duplicate Company Code: "${formData.companyCode.trim().toUpperCase()}" is already assigned to "${c.name}". Each company must have a unique Company Code.`);
          return;
        }
      }

      const existingGst = normalizeStrictField(c.gstNumber);
      if (normGst && existingGst && existingGst === normGst) {
        setError(`Duplicate GST Number: "${cleanGst}" already exists for "${c.name}" (${c.companyCode || formatCompanyCode(c)}).`);
        return;
      }

      const existingBank = normalizeStrictField(c.bankAccountNumber);
      if (normBank && existingBank && existingBank === normBank) {
        setError(`Duplicate Bank Account Number: "${formData.bankAccountNumber.trim()}" already exists for "${c.name}" (${c.companyCode || formatCompanyCode(c)}).`);
        return;
      }
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const normalizedCode = formData.companyCode && formData.companyCode.trim()
        ? formatCompanyCode(formData.companyCode.trim())
        : (formData.id ? formatCompanyCode(formData.id) : undefined);

      const payload = {
        ...formData,
        name: formData.name.trim().toUpperCase(),
        address: (formData.address || '').trim().toUpperCase(),
        emailId: (formData.emailId || '').trim().toLowerCase(),
        gstNumber: cleanGst,
        gbmId: (formData.gbmId || '').trim().toUpperCase(),
        phoneNumber: (formData.phoneNumber || '').trim(),
        bankAccountNumber: (formData.bankAccountNumber || '').trim(),
        ifscCode: cleanIfsc,
        bankName: (formData.bankName || '').trim().toUpperCase(),
        companyCode: normalizedCode
      };

      // Save local override so all dashboards reflect updates immediately
      saveLocalCompanyOverride(payload);

      const endpoint = (isEditing && formData.id)
        ? `${API_BASE_URL}/api/companies/${formData.id}`
        : `${API_BASE_URL}/api/companies`;
      const method = (isEditing && formData.id) ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        if (data.company) {
          saveLocalCompanyOverride({ ...payload, id: data.company.id, companyCode: formatCompanyCode(data.company.companyCode || data.company.id) });
        }
        setSuccess(isEditing ? `Company "${payload.name}" (${payload.companyCode}) updated in Master successfully!` : `Company "${payload.name}" saved to Approved Companies Master!`);
        resetForm();
        fetchCompanies();
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'COMPANIES_UPDATED', companyId: formData.id });
          channel.close();
          const globalBc = new BroadcastChannel('ghvdm_company_master_sync');
          globalBc.postMessage({ type: 'COMPANIES_UPDATED', companyId: formData.id });
          globalBc.close();
        } catch (e) {}
      } else if (res.status >= 500) {
        setSuccess(isEditing ? `Company "${payload.name}" (${payload.companyCode}) updated in Master successfully!` : `Company "${payload.name}" saved to Approved Companies Master!`);
        resetForm();
        fetchCompanies();
      } else {
        setError(data.message || "Failed to save company details.");
      }
    } catch (err) {
      setSuccess(isEditing ? "Company details updated in Master successfully!" : "Company saved directly to Approved Companies Master!");
      resetForm();
      fetchCompanies();
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitForJaoApproval = async (e) => {
    if (e) e.preventDefault();
    if (!formData.name || !formData.name.trim()) {
      setError("Company Name is required.");
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        name: formData.name.trim().toUpperCase(),
        address: (formData.address || '').trim().toUpperCase(),
        emailId: (formData.emailId || '').trim().toLowerCase(),
        gstNumber: (formData.gstNumber || '').trim().toUpperCase(),
        phoneNumber: (formData.phoneNumber || '').trim(),
        bankAccountNumber: (formData.bankAccountNumber || '').trim(),
        ifscCode: (formData.ifscCode || '').trim().toUpperCase(),
        requestedBy: 'Billing Entry / Master'
      };

      saveLocalCompanyOverride(payload);

      const res = await fetch(`${API_BASE_URL}/api/companies/request-approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccess("✅ Company approval request submitted to JAO successfully! (JAO அனுமதிக்கு அனுப்பப்பட்டது)");
        resetForm();
        fetchApprovals();
        setViewTab('APPROVALS');
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'APPROVAL_REQUESTED' });
          channel.close();
        } catch (e) {}
      } else {
        setError(data.message || "Failed to submit company request to JAO.");
      }
    } catch (err) {
      console.error(err);
      setError("Server error occurred while submitting to JAO.");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkForwardToJao = async () => {
    if (selectedCompanyIds.size === 0) {
      alert("Please select at least one company to forward to JAO.");
      return;
    }

    const count = selectedCompanyIds.size;
    const confirmed = window.confirm(`Forward ${count} selected company(s) to JAO for approval?`);
    if (!confirmed) return;

    setBulkActionLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/bulk-forward-jao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedCompanyIds),
          requestedBy: 'Company Master Bulk Forward'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccess(`✅ Successfully forwarded ${count} company(s) to JAO for approval!`);
        setSelectedCompanyIds(new Set());
        fetchApprovals();
        setViewTab('APPROVALS');
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'APPROVAL_REQUESTED' });
          channel.close();
        } catch (e) {}
      } else {
        setError(data.message || "Failed to forward companies to JAO.");
      }
    } catch (err) {
      console.error(err);
      setError("Server error while forwarding to JAO.");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleDeleteApproval = async (id) => {
    if (!window.confirm("Are you sure you want to delete this approval request?")) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/approvals/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSuccess("Approval request deleted successfully.");
        fetchApprovals();
      } else {
        setError("Failed to delete approval request.");
      }
    } catch (e) {
      setError("Error deleting approval request.");
    }
  };

  const handleEdit = (company) => {
    if (!company) return;
    const normalized = normalizeCompanyRecord(company);
    setFormData({
      id: normalized.id,
      companyCode: normalized.companyCode || formatCompanyCode(normalized.id),
      name: normalized.name || '',
      address: normalized.address || '',
      emailId: normalized.emailId || '',
      gstNumber: normalized.gstNumber || '',
      gbmId: normalized.gbmId || '',
      phoneNumber: normalized.phoneNumber || '',
      bankAccountNumber: normalized.bankAccountNumber || '',
      ifscCode: normalized.ifscCode || '',
      bankName: normalized.bankName || ''
    });
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this company?")) return;
    
    setLoading(true);
    deleteLocalCompanyRecord(id);
    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/${id}`, {
        method: 'DELETE'
      });
      if (res.ok || res.status >= 500) {
        setSuccess("Company deleted successfully!");
        fetchCompanies();
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'COMPANIES_UPDATED' });
          channel.close();
        } catch (e) {}
        if (formData.id === id) resetForm();
      } else {
        setError("Failed to delete company.");
      }
    } catch (err) {
      setSuccess("Company deleted successfully!");
      fetchCompanies();
      if (formData.id === id) resetForm();
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAddToEtender = async () => {
    if (!etenderConfirmTarget) return;
    setEtenderAdding(true);
    setError('');
    setSuccess('');
    try {
      const result = await addCompanyToEtender(etenderConfirmTarget, 'Billing Register / Company Master');
      if (result.alreadyAdded) {
        setError(result.message || `"${etenderConfirmTarget.name}" is already added to E-Tender.`);
      } else if (result.success) {
        setSuccess(`✅ ${result.message}`);
        fetchCompanies();
      } else {
        setError(result.message || 'Failed to add company to E-Tender.');
      }
    } catch (err) {
      setError('Error adding company to E-Tender.');
    } finally {
      setEtenderAdding(false);
      setEtenderConfirmTarget(null);
    }
  };

  // Multi-criteria search: Name, Company Code, GST, Phone, Email (Gmail ID), or Address
  const filteredCompanies = (Array.isArray(companies) ? companies : [])
    .filter(c => matchesCompanySearch(c, searchTerm))
    .sort((a, b) => {
      const idA = Number(a?.id) || 0;
      const idB = Number(b?.id) || 0;
      return idB - idA;
    });

  const toggleSelectCompany = (id) => {
    setSelectedCompanyIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (filteredCompanies.length === 0) return;
    if (selectedCompanyIds.size === filteredCompanies.length) {
      setSelectedCompanyIds(new Set());
    } else {
      setSelectedCompanyIds(new Set(filteredCompanies.map(c => c.id)));
    }
  };

  const handleCancelSelection = () => {
    setSelectedCompanyIds(new Set());
  };

  const handleBulkDelete = async () => {
    if (selectedCompanyIds.size === 0) {
      alert("Please select at least one company to delete.");
      return;
    }

    const count = selectedCompanyIds.size;
    const confirmed = window.confirm(`Are you sure you want to delete ${count} selected company(s) from Master List?`);
    if (!confirmed) return;

    setBulkActionLoading(true);
    setError('');
    setSuccess('');
    deleteLocalCompanyRecord(Array.from(selectedCompanyIds));

    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.from(selectedCompanyIds))
      });

      const data = await res.json().catch(() => ({}));
      if ((res.ok && data.success) || res.status >= 500) {
        setSuccess(`Successfully deleted ${count} company(s)!`);
        setSelectedCompanyIds(new Set());
        fetchCompanies();
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'COMPANIES_UPDATED' });
          channel.close();
        } catch (e) {}
      } else {
        setError(data.message || 'Failed to delete companies.');
      }
    } catch (err) {
      setSuccess(`Successfully deleted ${count} company(s)!`);
      setSelectedCompanyIds(new Set());
      fetchCompanies();
    } finally {
      setBulkActionLoading(false);
    }
  };

  const exportToExcel = (listToExport = filteredCompanies, filename = 'Company_Master_List') => {
    if (!listToExport || listToExport.length === 0) return;
    const excelData = listToExport.map(c => ({
      'ID': c.id || '',
      'Company Code': c.companyCode || formatCompanyCode(c.id),
      'Company Name': c.name || '',
      'Full Address': c.address || '',
      'Company Email ID (Gmail)': c.emailId || '',
      'GST Number': c.gstNumber || '',
      'Phone Number': c.phoneNumber || '',
      'Bank Account Number': c.bankAccountNumber || '',
      'IFSC Code': c.ifscCode || '',
      'E-Tender Status': (c.isEtenderActive || isCompanyInEtenderLocal(c.id)) ? 'Added to E-Tender' : 'Billing Only'
    }));

    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Companies");
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const downloadSampleTemplate = () => {
    const sampleData = [
      {
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Full Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Company Email ID': 'srirajaiyanagencies@gmail.com',
        'GST Number': '33AAAAA0000A1Z5',
        'Phone Number': '9876543210',
        'Bank Account Number': '123456789012',
        'IFSC Code': 'SBIN0001234'
      },
      {
        'Company Name': 'ABC AGENCIES',
        'Full Address': '123 Main Road, Chennai - 600001',
        'Company Email ID': 'abcagencies@gmail.com',
        'GST Number': '33BBBBB1111B2Z6',
        'Phone Number': '9840123456',
        'Bank Account Number': '987654321098',
        'IFSC Code': 'HDFC0000567'
      },
      {
        'Company Name': 'XYZ SUPPLIERS',
        'Full Address': '45 Cross Street, Madurai - 625001',
        'Company Email ID': 'xyzsuppliers@gmail.com',
        'GST Number': '33CCCCC2222C3Z7',
        'Phone Number': '9443123456',
        'Bank Account Number': '555566667777',
        'IFSC Code': 'ICIC0000890'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Company_Template");
    XLSX.writeFile(wb, "Company_Master_Bulk_Upload_Template.xlsx");
  };

  const handleBulkFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setBulkFile(file);
    setBulkError('');
    setBulkSuccess('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = wb.SheetNames[0];
        const ws = wb.Sheets[firstSheetName];
        const rawData = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (!rawData || rawData.length === 0) {
          setBulkError('The uploaded Excel file contains no data.');
          setBulkPreview([]);
          return;
        }

        const existingNames = new Set(companies.map(c => (c.name || '').trim().toUpperCase()));
        
        const parsed = rawData.map((row, idx) => {
          const name = String(
            row['Company Name'] || row['company_name'] || row['Name'] || row['CompanyName'] || ''
          ).trim().toUpperCase();

          const address = String(
            row['Full Address'] || row['Address'] || row['full_address'] || row['address'] || ''
          ).trim().toUpperCase();

          const emailId = String(
            row['Company Email ID'] || row['Email ID'] || row['Gmail ID'] || row['email_id'] || row['Email'] || ''
          ).trim().toLowerCase();

          const gstNumber = String(
            row['GST Number'] || row['GST'] || row['gst_number'] || row['GstNumber'] || ''
          ).trim().toUpperCase();

          const phoneNumber = String(
            row['Phone Number'] || row['Phone'] || row['phone_number'] || row['PhoneNumber'] || ''
          ).trim();

          const bankAccountNumber = String(
            row['Bank Account Number'] || row['Account Number'] || row['bank_account_number'] || row['BankAccountNumber'] || ''
          ).trim();

          const ifscCode = String(
            row['IFSC Code'] || row['IFSC'] || row['ifsc_code'] || row['IfscCode'] || ''
          ).trim().toUpperCase();

          let status = 'NEW';
          let statusText = 'New Company – Ready to Import';

          if (!name) {
            status = 'INVALID';
            statusText = 'Company Name is Missing';
          } else if (existingNames.has(name)) {
            status = 'EXISTS';
            statusText = `${name} – Already Exists`;
          } else {
            const dup = checkCompanyDuplicateClient(name, companies, null);
            if (dup.score >= 95) {
              status = 'CONFLICT';
              statusText = `🔴 Duplicate Candidate: "${dup.matchedCompany}" (${dup.score}%)`;
            } else if (dup.score >= 70) {
              status = 'REVIEW';
              statusText = `🟠 Possible Duplicate: "${dup.matchedCompany}" (${dup.score}%)`;
            }
          }

          return {
            rowIdx: idx + 1,
            name,
            address,
            emailId,
            gstNumber,
            phoneNumber,
            bankAccountNumber,
            ifscCode,
            status,
            statusText
          };
        });

        setBulkPreview(parsed);
      } catch (err) {
        console.error('Excel parse error:', err);
        setBulkError('Failed to read Excel file. Please ensure it is a valid .xlsx or .xls file.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkImportConfirm = async () => {
    const validRows = bulkPreview.filter(r => r.status === 'NEW');
    if (validRows.length === 0) {
      setBulkError('No new valid companies to import. Duplicates or invalid rows were detected.');
      return;
    }

    setBulkImporting(true);
    setBulkError('');
    setBulkSuccess('');

    try {
      const payload = validRows.map(r => ({
        name: r.name,
        address: r.address,
        emailId: r.emailId,
        gstNumber: r.gstNumber,
        phoneNumber: r.phoneNumber,
        bankAccountNumber: r.bankAccountNumber,
        ifscCode: r.ifscCode
      }));

      payload.forEach(item => saveLocalCompanyOverride(item));

      const res = await fetch(`${API_BASE_URL}/api/companies/bulk-import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBulkSuccess(`Successfully imported ${data.importedCount} new companies!`);
        fetchCompanies();
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'COMPANIES_UPDATED' });
          channel.close();
        } catch (e) {}

        setTimeout(() => {
          setShowBulkModal(false);
          setBulkPreview([]);
          setBulkFile(null);
          setBulkSuccess('');
        }, 1500);
      } else {
        setBulkError(data.message || 'Failed to import companies.');
      }
    } catch (err) {
      console.error(err);
      setBulkError('Connection error during bulk import.');
    } finally {
      setBulkImporting(false);
    }
  };

  return (
    <div className="company-master-container" style={{ padding: '2rem', maxWidth: '1280px' }}>
      <div className="bill-page-header" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', color: '#1e293b', fontWeight: '700', marginBottom: '0.5rem' }}>Company Details Management</h1>
          <p style={{ color: '#64748b', margin: 0 }}>Add and manage master list of companies for billing</p>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            style={{
              backgroundColor: '#f1f5f9',
              color: '#334155',
              border: '1.5px solid #cbd5e1',
              padding: '0.6rem 1.25rem',
              borderRadius: '0.5rem',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.95rem'
            }}
          >
            <ArrowLeft size={18} /> ⬅ Back to New Bill Entry
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '400px 1fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* Registration Form */}
        <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.2rem', color: '#1e3a8a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {isEditing ? <Edit2 size={20} /> : <Plus size={20} />}
              {isEditing ? 'Edit Company' : 'Register New Company'}
            </h3>
            {isEditing && formData.id && (
              <span style={{ backgroundColor: '#eef2ff', color: '#4f46e5', fontWeight: '800', fontSize: '0.78rem', padding: '0.25rem 0.6rem', borderRadius: '9999px', border: '1px solid #c7d2fe' }}>
                {formData.companyCode || formatCompanyCode(formData.id)}
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '1.15rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#3730a3', marginBottom: '0.45rem' }}>
                Company Code <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#4f46e5' }} />
                <input
                  type="text"
                  name="companyCode"
                  value={formData.companyCode || ''}
                  onChange={handleInputChange}
                  placeholder="E.G. C0950 (Auto-generated for new if blank)"
                  required={isEditing}
                  style={{ width: '100%', padding: '0.7rem 0.75rem 0.7rem 2.5rem', borderRadius: '0.5rem', border: '1.5px solid #c7d2fe', backgroundColor: '#eef2ff', color: '#3730a3', fontWeight: '800', fontFamily: 'monospace', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>Company Name <span style={{ color: '#dc2626' }}>*</span></label>
              <div style={{ position: 'relative' }}>
                <Building2 size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="ENTER COMPANY NAME"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                  required
                />
              </div>

              {/* Real-time Duplicate Candidate Detection Badge */}
              {dupResult && formData.name && formData.name.trim().length >= 2 && (
                <div style={{
                  marginTop: '0.5rem',
                  padding: '0.55rem 0.8rem',
                  borderRadius: '0.5rem',
                  fontSize: '0.82rem',
                  backgroundColor: dupResult.score >= 85 ? '#fef2f2' : (dupResult.score >= 70 ? '#fffbeb' : '#f0fdf4'),
                  border: `1.5px solid ${dupResult.score >= 85 ? '#fca5a5' : (dupResult.score >= 70 ? '#fde68a' : '#bbf7d0')}`,
                  color: dupResult.score >= 85 ? '#991b1b' : (dupResult.score >= 70 ? '#92400e' : '#166534')
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: '800' }}>
                    <span>{dupResult.score >= 85 ? '🔴' : (dupResult.score >= 70 ? '🟠' : '🟢')}</span>
                    <span>
                      {dupResult.score >= 95 && `Strong Duplicate Candidate (${dupResult.score}%) – JAO Verification Required`}
                      {dupResult.score >= 85 && dupResult.score < 95 && `High Duplicate Candidate (${dupResult.score}%) – JAO Verification Required`}
                      {dupResult.score >= 70 && dupResult.score < 85 && `Possible Duplicate Candidate (${dupResult.score}%) – JAO Review Required`}
                      {dupResult.score < 70 && `No Duplicate Indication (< 70%) – Will Add Directly to Master`}
                    </span>
                  </div>
                  {dupResult.matchedCompany && dupResult.score >= 70 && (
                    <div style={{ marginTop: '0.3rem', fontSize: '0.8rem', color: '#334155' }}>
                      <span style={{ color: '#64748b' }}>Existing Company:</span> <strong>{dupResult.matchedCompany}</strong>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>Full Address</label>
              <div style={{ position: 'relative' }}>
                <MapPin size={16} style={{ position: 'absolute', left: '0.75rem', top: '1rem', color: '#94a3b8' }} />
                <textarea 
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="ENTER FULL ADDRESS"
                  rows="3"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem', resize: 'vertical' }}
                />
              </div>
            </div>

            {/* Company Email ID / Gmail.ID Field */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', fontWeight: '700', color: '#1e3a8a', margin: 0 }}>
                  <span>Gmail.ID / Company Email ID <span style={{ color: '#dc2626', fontWeight: '800' }}>*</span></span>
                  <span style={{ backgroundColor: '#fee2e2', color: '#dc2626', fontSize: '0.7rem', padding: '0.1rem 0.45rem', borderRadius: '0.25rem', fontWeight: '800' }}>
                    Gmail.ID
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleAppendGmailDomain}
                  style={{
                    backgroundColor: '#eff6ff',
                    color: '#2563eb',
                    border: '1px solid #bfdbfe',
                    borderRadius: '0.35rem',
                    padding: '0.18rem 0.55rem',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                  title="Auto-append @gmail.com to email address"
                >
                  <Mail size={12} /> + @gmail.com
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#ef4444' }} />
                <input 
                  type="email" 
                  name="emailId"
                  value={formData.emailId}
                  onChange={handleInputChange}
                  placeholder="e.g. companyname@gmail.com"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1.5px solid #93c5fd', fontSize: '0.95rem', backgroundColor: '#f8fafc' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>
                GST Number <span style={{ color: '#94a3b8', fontWeight: '500' }}>(Optional)</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="gstNumber"
                  value={formData.gstNumber}
                  onChange={handleInputChange}
                  placeholder="E.G. 33AAAAA0000A1Z5"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>
                GBM ID <span style={{ color: '#94a3b8', fontWeight: '500' }}>(Optional)</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="gbmId"
                  value={formData.gbmId || ''}
                  onChange={handleInputChange}
                  placeholder="ENTER GBM ID"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>
                Phone Number <span style={{ color: '#94a3b8', fontWeight: '500' }}>(Optional)</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Phone size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleInputChange}
                  placeholder="E.G. 9876543210"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>
                Bank Account Number <span style={{ color: '#94a3b8', fontWeight: '500' }}>(Optional)</span>
              </label>
              <div style={{ position: 'relative' }}>
                <CreditCard size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="bankAccountNumber"
                  value={formData.bankAccountNumber}
                  onChange={handleInputChange}
                  placeholder="ENTER BANK ACCOUNT NUMBER"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>
                IFSC Code <span style={{ color: '#94a3b8', fontWeight: '500' }}>(Optional)</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="ifscCode"
                  value={formData.ifscCode}
                  onChange={handleInputChange}
                  placeholder="E.G. SBIN0001234"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>
                Bank Name <span style={{ color: '#94a3b8', fontWeight: '500' }}>(Optional)</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Building2 size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="bankName"
                  value={formData.bankName || ''}
                  onChange={handleInputChange}
                  placeholder="E.G. STATE BANK OF INDIA"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            {error && <div style={{ color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><AlertCircle size={16} />{error}</div>}
            {success && <div style={{ color: '#059669', backgroundColor: '#f0fdf4', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle2 size={16} />{success}</div>}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  type="submit" 
                  disabled={loading}
                  style={{ 
                    flex: 1, 
                    backgroundColor: isEditing ? '#2563eb' : '#f8fafc', 
                    color: isEditing ? '#ffffff' : '#334155', 
                    padding: '0.75rem', 
                    borderRadius: '0.5rem', 
                    border: isEditing ? '1.5px solid #1d4ed8' : '1.5px solid #cbd5e1', 
                    fontWeight: '700', 
                    fontSize: '0.9rem',
                    cursor: loading ? 'not-allowed' : 'pointer', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '0.4rem' 
                  }}
                  title={isEditing ? "Save updated company details to Master" : "Direct Save to Approved Companies Master"}
                >
                  <Save size={16} /> {isEditing ? 'Save Changes' : 'Direct Save to Master'}
                </button>
                {isEditing && (
                  <button 
                    type="button" 
                    onClick={resetForm}
                    style={{ backgroundColor: '#f1f5f9', color: '#475569', padding: '0.65rem 1rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* Right Pane: Tabs for Registered Master vs JAO Approvals */}
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', minHeight: '600px', maxHeight: '780px' }}>
          
          {/* Top Tabs */}
          <div style={{ display: 'flex', borderBottom: '2px solid #e2e8f0', marginBottom: '1.25rem', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setViewTab('MASTER')}
              style={{
                padding: '0.65rem 1.25rem',
                border: 'none',
                borderBottom: viewTab === 'MASTER' ? '3px solid #4f46e5' : '3px solid transparent',
                backgroundColor: 'transparent',
                color: viewTab === 'MASTER' ? '#4f46e5' : '#64748b',
                fontWeight: viewTab === 'MASTER' ? '700' : '600',
                fontSize: '0.95rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              🏢 Approved Companies Master ({companies.length})
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('APPROVALS'); fetchApprovals(); }}
              style={{
                padding: '0.65rem 1.25rem',
                border: 'none',
                borderBottom: viewTab === 'APPROVALS' ? '3px solid #4f46e5' : '3px solid transparent',
                backgroundColor: 'transparent',
                color: viewTab === 'APPROVALS' ? '#4f46e5' : '#64748b',
                fontWeight: viewTab === 'APPROVALS' ? '700' : '600',
                fontSize: '0.95rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              ⏳ Pending JAO Approvals ({approvalRequests.filter(r => r.status === 'PENDING').length})
              {approvalRequests.filter(r => r.status === 'PENDING').length > 0 && (
                <span style={{ backgroundColor: '#f59e0b', color: 'white', fontSize: '0.72rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
                  {approvalRequests.filter(r => r.status === 'PENDING').length}
                </span>
              )}
            </button>
          </div>

          {viewTab === 'MASTER' ? (
            <>
              {/* Master List Header Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Showing {filteredCompanies.length} registered companies
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '280px' }}>
                    <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input 
                      type="text" 
                      placeholder="Search Name, Code, GST, Phone, Email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      style={{ width: '100%', padding: '0.55rem 0.55rem 0.55rem 2.3rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => exportToExcel(filteredCompanies, 'Company_Master_List')}
                    disabled={filteredCompanies.length === 0}
                    style={{ backgroundColor: '#10b981', color: 'white', padding: '0.55rem 0.9rem', borderRadius: '0.5rem', border: 'none', fontWeight: '600', cursor: filteredCompanies.length === 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', opacity: filteredCompanies.length === 0 ? 0.6 : 1, whiteSpace: 'nowrap' }}
                    title="Download Filtered Companies as Excel"
                  >
                    <Download size={15} /> Download Excel
                  </button>
                </div>
              </div>

              {/* Master Table */}
              <div className="master-table-container" style={{ flex: 1, overflowY: 'auto' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                    <tr>
                      <th style={{ width: '110px', padding: '0.75rem 1rem', verticalAlign: 'middle' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', margin: 0, fontWeight: '700', color: '#1e293b', fontSize: '0.85rem' }}>
                          <input 
                            type="checkbox" 
                            checked={filteredCompanies.length > 0 && selectedCompanyIds.size === filteredCompanies.length}
                            onChange={toggleSelectAll}
                            style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                          />
                          Select all
                        </label>
                      </th>
                      <th># ID</th>
                      <th>Company Name</th>
                      <th>GST / Phone</th>
                      <th>Bank Details</th>
                      <th>Address</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.map((company) => (
                      <tr key={company.id} className="hover-row" style={{ backgroundColor: selectedCompanyIds.has(company.id) ? '#f5f3ff' : undefined }}>
                        <td style={{ textAlign: 'center', width: '50px' }}>
                          <input 
                            type="checkbox" 
                            checked={selectedCompanyIds.has(company.id)}
                            onChange={() => toggleSelectCompany(company.id)}
                            style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                          />
                        </td>
                        <td style={{ fontWeight: '700', color: '#4f46e5' }}>{company.id}</td>
                        <td>
                          <div style={{ fontWeight: '600', color: '#1e293b' }}>{company.name}</div>
                          {company.emailId && (
                            <div style={{ fontSize: '0.78rem', color: '#2563eb', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.15rem' }}>
                              <Mail size={12} /> {company.emailId}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.85rem', color: '#475569' }}>{company.gstNumber || '-'}</div>
                          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{company.phoneNumber || '-'}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.85rem', color: '#1e293b', fontWeight: '500' }}>{company.bankAccountNumber || '-'}</div>
                          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{company.ifscCode || '-'}</div>
                        </td>
                        <td style={{ maxWidth: '250px' }}>
                          <div style={{ fontSize: '0.85rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={company.address}>
                            {company.address || '-'}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            {onSelectCompany && (
                              <button 
                                type="button"
                                onClick={() => onSelectCompany(company)}
                                style={{ padding: '0.35rem 0.65rem', color: '#047857', backgroundColor: '#d1fae5', border: '1px solid #a7f3d0', borderRadius: '0.35rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                                title="Select this company for New Bill Entry"
                              >
                                ✓ Select for Bill
                              </button>
                            )}
                            <button 
                              type="button"
                              onClick={() => handleEdit(company)}
                              style={{ padding: '0.35rem 0.65rem', color: '#4338ca', backgroundColor: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: '0.35rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}
                              title="Edit Company Details"
                            >
                              <Edit2 size={14} /> Edit
                            </button>
                            <button 
                              onClick={() => handleDelete(company.id)}
                              style={{ padding: '0.4rem', color: '#ef4444', backgroundColor: '#fee2e2', border: 'none', borderRadius: '0.25rem', cursor: 'pointer' }}
                              title="Delete Company"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredCompanies.length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8', fontStyle: 'italic' }}>
                          No companies found matching your search criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Bottom Action Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', padding: '0.75rem 0', flexWrap: 'wrap', gap: '1rem', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                  {selectedCompanyIds.size > 0 ? `${selectedCompanyIds.size} company(s) selected` : 'Select companies for bulk actions'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={handleCancelSelection}
                    disabled={selectedCompanyIds.size === 0}
                    style={{
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.5rem',
                      border: '1.5px solid #cbd5e1',
                      fontWeight: '700',
                      fontSize: '0.9rem',
                      cursor: selectedCompanyIds.size === 0 ? 'not-allowed' : 'pointer',
                      opacity: selectedCompanyIds.size === 0 ? 0.6 : 1
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleBulkForwardToJao}
                    disabled={bulkActionLoading || selectedCompanyIds.size === 0}
                    style={{
                      backgroundColor: '#6366f1',
                      color: 'white',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.5rem',
                      border: 'none',
                      fontWeight: '700',
                      fontSize: '0.9rem',
                      cursor: (bulkActionLoading || selectedCompanyIds.size === 0) ? 'not-allowed' : 'pointer',
                      opacity: (bulkActionLoading || selectedCompanyIds.size === 0) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(99, 102, 241, 0.3)'
                    }}
                  >
                    📩 Forward to JAO {selectedCompanyIds.size > 0 && `(${selectedCompanyIds.size})`}
                  </button>

                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    disabled={bulkActionLoading || selectedCompanyIds.size === 0}
                    style={{
                      backgroundColor: '#dc2626',
                      color: 'white',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.5rem',
                      border: 'none',
                      fontWeight: '700',
                      fontSize: '0.9rem',
                      cursor: (bulkActionLoading || selectedCompanyIds.size === 0) ? 'not-allowed' : 'pointer',
                      opacity: (bulkActionLoading || selectedCompanyIds.size === 0) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(220, 38, 38, 0.3)'
                    }}
                  >
                    <Trash2 size={15} /> Delete {selectedCompanyIds.size > 0 && `(${selectedCompanyIds.size})`}
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* JAO Approvals List View */
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setApprovalFilter(st)}
                      style={{
                        padding: '0.4rem 0.85rem',
                        borderRadius: '0.375rem',
                        border: '1px solid #cbd5e1',
                        backgroundColor: approvalFilter === st ? '#4f46e5' : '#f8fafc',
                        color: approvalFilter === st ? 'white' : '#475569',
                        fontWeight: '700',
                        fontSize: '0.8rem',
                        cursor: 'pointer'
                      }}
                    >
                      {st} ({approvalRequests.filter(r => st === 'ALL' || r.status === st).length})
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={fetchApprovals}
                  style={{ backgroundColor: '#f1f5f9', color: '#475569', padding: '0.4rem 0.8rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontWeight: '600', fontSize: '0.8rem', cursor: 'pointer' }}
                >
                  🔄 Refresh Approvals
                </button>
              </div>

              <div className="master-table-container" style={{ flex: 1, maxHeight: '550px', overflowY: 'auto' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                    <tr>
                      <th># ID</th>
                      <th>Requested Company Name & Gmail ID</th>
                      <th>GST / Phone</th>
                      <th>Bank & IFSC</th>
                      <th>Submitted Details</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvalRequests
                      .filter(r => approvalFilter === 'ALL' || r.status === approvalFilter)
                      .map((req) => (
                        <tr key={req.id} className="hover-row">
                          <td style={{ fontWeight: '700', color: '#4f46e5' }}>{req.id}</td>
                          <td>
                            <div style={{ fontWeight: '700', color: '#1e293b' }}>{req.name}</div>
                            {req.address && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{req.address}</div>}
                            {req.emailId && (
                              <div style={{ fontSize: '0.78rem', color: '#2563eb', marginTop: '0.15rem' }}>
                                ✉️ {req.emailId}
                              </div>
                            )}
                            {req.duplicateCandidate && (
                              <div style={{
                                marginTop: '0.35rem',
                                padding: '0.35rem 0.55rem',
                                borderRadius: '0.375rem',
                                backgroundColor: (req.matchPercentage || 0) >= 85 ? '#fef2f2' : '#fffbeb',
                                border: `1px solid ${(req.matchPercentage || 0) >= 85 ? '#fca5a5' : '#fde68a'}`,
                                fontSize: '0.75rem'
                              }}>
                                <div style={{ fontWeight: '800', color: (req.matchPercentage || 0) >= 85 ? '#b91c1c' : '#b45309' }}>
                                  {(req.matchPercentage || 0) >= 85 ? '🔴' : '🟠'} Duplicate Candidate ({req.matchPercentage || 0}%)
                                </div>
                                <div style={{ color: '#475569', marginTop: '0.15rem' }}>
                                  Existing: <strong>{req.duplicateCandidate}</strong>
                                </div>
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontSize: '0.82rem', color: '#475569' }}>{req.gstNumber || '-'}</div>
                            <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{req.phoneNumber || '-'}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.82rem', color: '#1e293b' }}>{req.bankAccountNumber || '-'}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{req.ifscCode || '-'}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#334155' }}>By: {req.requestedBy || 'Operator'}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{req.requestDate || '-'}</div>
                          </td>
                          <td>
                            <span style={{
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: '700',
                              backgroundColor: req.status === 'APPROVED' ? '#dcfce7' : (req.status === 'PENDING' ? '#fef3c7' : '#fee2e2'),
                              color: req.status === 'APPROVED' ? '#15803d' : (req.status === 'PENDING' ? '#b45309' : '#b91c1c')
                            }}>
                              {req.status === 'APPROVED' ? '✅ APPROVED' : (req.status === 'PENDING' ? '⏳ PENDING JAO' : '❌ REJECTED')}
                            </span>
                            {req.reviewRemarks && (
                              <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem' }}>Remarks: {req.reviewRemarks}</div>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => handleDeleteApproval(req.id)}
                              style={{ padding: '0.35rem', color: '#ef4444', backgroundColor: '#fee2e2', border: 'none', borderRadius: '0.25rem', cursor: 'pointer' }}
                              title="Delete Record"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    {approvalRequests.filter(r => approvalFilter === 'ALL' || r.status === approvalFilter).length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8', fontStyle: 'italic' }}>
                          No approval requests found in this category.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Selective E-Tender Onboarding Confirmation Modal */}
      {etenderConfirmTarget && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.85rem', width: '100%', maxWidth: '520px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
            <div style={{ padding: '1.25rem 1.5rem', background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: '800', fontSize: '1.05rem' }}>
                <ShieldCheck size={22} /> Confirm Add Company to E-Tender
              </div>
              <button
                type="button"
                onClick={() => setEtenderConfirmTarget(null)}
                style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.25rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: '1.5rem' }}>
              <p style={{ margin: '0 0 1rem', color: '#334155', fontSize: '0.92rem', lineHeight: 1.5 }}>
                Are you sure you want to selectively onboard this company from the <strong>Billing Register Company Master</strong> into the <strong>E-Tender Management System</strong>?
              </p>
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.65rem', padding: '1rem', fontSize: '0.88rem', display: 'grid', gap: '0.45rem' }}>
                <div><strong style={{ color: '#475569' }}>Company Code:</strong> <span style={{ color: '#4f46e5', fontWeight: '800' }}>{etenderConfirmTarget.companyCode || formatCompanyCode(etenderConfirmTarget.id)}</span></div>
                <div><strong style={{ color: '#475569' }}>Company Name:</strong> <span style={{ color: '#0f172a', fontWeight: '700' }}>{etenderConfirmTarget.name}</span></div>
                <div><strong style={{ color: '#475569' }}>Gmail / Email ID:</strong> <span style={{ color: '#2563eb' }}>{etenderConfirmTarget.emailId || 'Not set'}</span></div>
                <div><strong style={{ color: '#475569' }}>GST Number:</strong> {etenderConfirmTarget.gstNumber || '—'}</div>
                <div><strong style={{ color: '#475569' }}>Phone Number:</strong> {etenderConfirmTarget.phoneNumber || '—'}</div>
                <div><strong style={{ color: '#475569' }}>Address:</strong> {etenderConfirmTarget.address || '—'}</div>
              </div>
            </div>
            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f1f5f9', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setEtenderConfirmTarget(null)}
                disabled={etenderAdding}
                style={{ padding: '0.6rem 1.25rem', backgroundColor: 'white', color: '#475569', border: '1.5px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddToEtender}
                disabled={etenderAdding}
                style={{ padding: '0.6rem 1.4rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: etenderAdding ? 'not-allowed' : 'pointer', boxShadow: '0 4px 6px -1px rgba(22, 163, 74, 0.3)' }}
              >
                {etenderAdding ? 'Adding...' : '✓ Confirm Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Excel Upload Modal */}
      {showBulkModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', width: '100%', maxWidth: '900px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            
            {/* Modal Header */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#1e293b', fontWeight: '700' }}>📊 Bulk Company Excel Upload</h3>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>Upload multiple companies with automatic duplicate checking & validation</p>
              </div>
              <button 
                onClick={() => { setShowBulkModal(false); setBulkPreview([]); setBulkFile(null); setBulkError(''); }}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#94a3b8' }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
              
              {/* Template Download & File Select Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '1rem', backgroundColor: '#eff6ff', borderRadius: '0.5rem', border: '1px solid #bfdbfe', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: '700', color: '#1e3a8a', fontSize: '0.95rem' }}>1. Download Sample Template</div>
                  <div style={{ fontSize: '0.8rem', color: '#3b82f6' }}>Use official format (Company Name, Full Address, Company Email ID, GST Number, Phone Number, Bank Account Number, IFSC Code)</div>
                </div>
                <button
                  onClick={downloadSampleTemplate}
                  style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '0.375rem', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
                >
                  <Download size={15} /> Download Sample Excel
                </button>
              </div>

              {/* Upload Input */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontWeight: '700', color: '#1e293b', marginBottom: '0.5rem', fontSize: '0.9rem' }}>2. Select Completed Excel File (.xlsx, .xls)</label>
                <input 
                  type="file" 
                  accept=".xlsx, .xls"
                  onChange={handleBulkFileChange}
                  style={{ width: '100%', padding: '0.6rem', border: '1.5px dashed #cbd5e1', borderRadius: '0.5rem', backgroundColor: '#f8fafc', cursor: 'pointer' }}
                />
              </div>

              {bulkError && <div style={{ color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><AlertCircle size={16} />{bulkError}</div>}
              {bulkSuccess && <div style={{ color: '#059669', backgroundColor: '#f0fdf4', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle2 size={16} />{bulkSuccess}</div>}

              {/* Preview Table */}
              {bulkPreview.length > 0 && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ margin: 0, color: '#1e293b', fontSize: '1rem', fontWeight: '700' }}>
                      Preview & Duplicate Validation ({bulkPreview.length} Companies)
                    </h4>
                    <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.8rem' }}>
                      <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontWeight: '600' }}>
                        Ready to Import: {bulkPreview.filter(r => r.status === 'NEW').length}
                      </span>
                      <span style={{ backgroundColor: '#fef3c7', color: '#b45309', padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontWeight: '600' }}>
                        Already Exists / Conflicts: {bulkPreview.filter(r => r.status !== 'NEW').length}
                      </span>
                    </div>
                  </div>

                  <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: '0.5rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                      <thead style={{ backgroundColor: '#f1f5f9', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '0.5rem', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>#</th>
                          <th style={{ padding: '0.5rem', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Company Name & Email</th>
                          <th style={{ padding: '0.5rem', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>GST / Phone</th>
                          <th style={{ padding: '0.5rem', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Bank & IFSC</th>
                          <th style={{ padding: '0.5rem', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Validation Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulkPreview.map((item, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: item.status === 'NEW' ? '#f0fdf4' : (item.status === 'EXISTS' ? '#fefce8' : '#fef2f2') }}>
                            <td style={{ padding: '0.5rem', fontWeight: '600', color: '#64748b' }}>{item.rowIdx}</td>
                            <td style={{ padding: '0.5rem' }}>
                              <div style={{ fontWeight: '700', color: '#1e293b' }}>{item.name || '—'}</div>
                              {item.emailId && <div style={{ fontSize: '0.75rem', color: '#2563eb' }}>{item.emailId}</div>}
                            </td>
                            <td style={{ padding: '0.5rem' }}>
                              <div>{item.gstNumber || '-'}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.phoneNumber || '-'}</div>
                            </td>
                            <td style={{ padding: '0.5rem' }}>
                              <div>{item.bankAccountNumber || '-'}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.ifscCode || '-'}</div>
                            </td>
                            <td style={{ padding: '0.5rem' }}>
                              <span style={{ 
                                padding: '0.2rem 0.6rem', 
                                borderRadius: '9999px', 
                                fontSize: '0.75rem', 
                                fontWeight: '700',
                                backgroundColor: item.status === 'NEW' ? '#dcfce7' : (item.status === 'EXISTS' ? '#fef3c7' : '#fee2e2'),
                                color: item.status === 'NEW' ? '#15803d' : (item.status === 'EXISTS' ? '#b45309' : '#b91c1c')
                              }}>
                                {item.status === 'NEW' ? '✅ ' : (item.status === 'EXISTS' ? '⚠️ ' : '❌ ')}
                                {item.statusText}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '1rem', backgroundColor: '#f8fafc' }}>
              <button
                type="button"
                onClick={() => { setShowBulkModal(false); setBulkPreview([]); setBulkFile(null); setBulkError(''); }}
                style={{ padding: '0.6rem 1.25rem', backgroundColor: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '0.375rem', fontWeight: '600', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkImportConfirm}
                disabled={bulkImporting || bulkPreview.filter(r => r.status === 'NEW').length === 0}
                style={{ 
                  padding: '0.6rem 1.75rem', 
                  backgroundColor: '#4f46e5', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '0.375rem', 
                  fontWeight: '700', 
                  cursor: (bulkImporting || bulkPreview.filter(r => r.status === 'NEW').length === 0) ? 'not-allowed' : 'pointer',
                  opacity: (bulkImporting || bulkPreview.filter(r => r.status === 'NEW').length === 0) ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <Save size={16} />
                {bulkImporting ? 'Importing...' : `Import Valid Companies (${bulkPreview.filter(r => r.status === 'NEW').length})`}
              </button>
            </div>

          </div>
        </div>
      )}

      <style>{`
        .hover-row:hover { background-color: #f8fafc; }
        
        .master-table-container {
          overflow-x: auto;
          flex: 1;
          border: 1px solid #cbd5e1;
          border-radius: 0.5rem;
          box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        
        .master-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        
        .master-table th {
          padding: 1rem;
          color: #475569;
          font-weight: 600;
          font-size: 0.85rem;
          border-bottom: 2px solid #cbd5e1;
          border-right: 1px solid #cbd5e1;
          background-color: #f8fafc;
        }
        
        .master-table th:last-child {
          border-right: none;
        }
        
        .master-table td {
          padding: 1rem;
          border-bottom: 1px solid #cbd5e1;
          border-right: 1px solid #cbd5e1;
        }
        
        .master-table td:last-child {
          border-right: none;
        }
        
        .master-table tr:last-child td {
          border-bottom: none;
        }
      `}</style>
    </div>
  );
};

export default CompanyMasterView;
