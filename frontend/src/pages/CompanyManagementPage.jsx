import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, Search, Plus, Edit2, Eye, Trash2, CheckCircle2, AlertCircle,
  Mail, Phone, MapPin, Hash, CreditCard, ShieldCheck, ArrowLeft, RefreshCw,
  Download, X, ExternalLink, Layers, Check, UserCheck, Lock, Unlock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  formatCompanyCode,
  normalizeCompanyRecord,
  saveLocalCompanyOverride,
  matchesCompanySearch,
  fetchMasterCompanies,
  fetchEtenderMappedCompanies,
  addCompanyToEtender,
  removeCompanyFromEtender,
  isCompanyInEtenderLocal,
  getRegisteredTendersForRefList,
  getCompaniesForReferenceNumber,
  addCompanyToReferenceNumber,
  removeCompanyFromReferenceNumber,
  saveAndLockCompaniesToReferenceNumber,
  unlockCompaniesForReferenceNumber,
  sendEtenderEmailVerificationOtp,
  verifyEtenderEmailOtp,
  isEtenderEmailVerified,
  getEtenderEmailOtpSession,
  invalidateCompanyEmailVerification,
  getCompanyEmailVerificationRecord
} from '../utils/companyMasterIntegration';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const CompanyManagementPage = ({ embedded = false, onBack }) => {
  const navigate = useNavigate();

  const [masterCompanies, setMasterCompanies] = useState([]);
  const [etenderCompanies, setEtenderCompanies] = useState([]);
  const [loading, setLoading] = useState(false);

  // Registered Ward Requirements for Reference Number List Box
  const [registeredTenders, setRegisteredTenders] = useState(() => getRegisteredTendersForRefList());
  const [selectedRefNo, setSelectedRefNo] = useState(() => {
    const initialList = getRegisteredTendersForRefList();
    return initialList[0]?.originalRefNo || initialList[0]?.tenderFileNo || '';
  });
  const [refRefreshTick, setRefRefreshTick] = useState(0);

  // Active View Tab: 'MASTER_SEARCH' | 'ETENDER_ADDED' | 'REGISTER_EDIT'
  const [activeTab, setActiveTab] = useState('MASTER_SEARCH');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchField, setSearchField] = useState('ALL'); // 'ALL' | 'NAME' | 'CODE' | 'GST' | 'EMAIL' | 'PHONE'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ETENDER_ACTIVE' | 'BILLING_ONLY'

  // Modals State
  const [viewDetailCompany, setViewDetailCompany] = useState(null);
  const [confirmAddCompany, setConfirmAddCompany] = useState(null);
  const [confirmRemoveCompany, setConfirmRemoveCompany] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Feedback Banner
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error' | 'info', text: '' }

  // Edit / Register Form State
  const [isEditing, setIsEditing] = useState(false);
  const [originalEditEmail, setOriginalEditEmail] = useState('');
  const [emailOtpInput, setEmailOtpInput] = useState('');
  const [emailOtpStatusMsg, setEmailOtpStatusMsg] = useState(null);
  const [emailOtpSending, setEmailOtpSending] = useState(false);
  const [emailOtpRemainingSec, setEmailOtpRemainingSec] = useState(0);
  const [verifiedEmailTick, setVerifiedEmailTick] = useState(0);

  const [formData, setFormData] = useState({
    id: null,
    companyCode: '',
    name: '',
    address: '',
    emailId: '',
    gstNumber: '',
    phoneNumber: '',
    bankAccountNumber: '',
    ifscCode: ''
  });

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [masterList, etenderList] = await Promise.all([
        fetchMasterCompanies(''),
        fetchEtenderMappedCompanies('')
      ]);
      setMasterCompanies(Array.isArray(masterList) ? masterList : []);
      setEtenderCompanies(Array.isArray(etenderList) ? etenderList : []);
      const latestTenders = getRegisteredTendersForRefList();
      setRegisteredTenders(latestTenders);
      setSelectedRefNo((prev) => {
        if (prev && latestTenders.some((t) => (t.originalRefNo || t.tenderFileNo) === prev)) return prev;
        return latestTenders[0]?.originalRefNo || latestTenders[0]?.tenderFileNo || '';
      });
      setRefRefreshTick((t) => t + 1);
    } catch (err) {
      console.error('Error loading company management data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
    const handleStorage = (e) => {
      if (
        !e.key ||
        e.key === 'ghvdm_etender_files' ||
        e.key === 'ghvdm_ref_company_links_v1' ||
        e.key === 'ghvdm_etender_active_companies_v1' ||
        e.key === 'ghvdm_company_master_overrides_v1'
      ) {
        loadAllData();
      }
    };
    window.addEventListener('storage', handleStorage);
    let channel = null;
    try {
      channel = new BroadcastChannel('hospital_company_sync');
      channel.onmessage = (event) => {
        if (
          event.data?.type === 'COMPANIES_UPDATED' ||
          event.data?.type === 'ETENDER_COMPANIES_UPDATED' ||
          event.data?.type === 'COMPANY_APPROVED'
        ) {
          loadAllData();
        }
      };
    } catch (e) {}
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        try { channel.close(); } catch (e) {}
      }
    };
  }, []);

  const globalActiveEtenderCompanies = useMemo(() => {
    const byName = new Map();
    (Array.isArray(etenderCompanies) ? etenderCompanies : []).forEach((c) => {
      if (!c || c.isActive === false || c.status === 'Inactive') return;
      const norm = normalizeCompanyRecord({ ...c, isEtenderActive: true });
      const key = String(norm.name || norm.id || '').trim().toUpperCase();
      if (key && !byName.has(key)) {
        byName.set(key, norm);
      }
    });
    return Array.from(byName.values());
  }, [etenderCompanies]);

  const selectedTenderObj = useMemo(() => {
    if (!selectedRefNo) return null;
    return registeredTenders.find((t) => (t.originalRefNo || t.tenderFileNo) === selectedRefNo) || null;
  }, [registeredTenders, selectedRefNo]);

  const selectedRefInfo = useMemo(() => {
    return getCompaniesForReferenceNumber(selectedRefNo, globalActiveEtenderCompanies, selectedTenderObj?.id);
  }, [selectedRefNo, globalActiveEtenderCompanies, selectedTenderObj, refRefreshTick]);

  // Active E-Tender Companies strictly scoped to the selected Reference Number
  const activeEtenderCompanies = useMemo(() => {
    if (!selectedRefNo) return [];
    const byName = new Map();
    (selectedRefInfo.companies || []).forEach((c) => {
      if (!c || c.isActive === false || c.status === 'Inactive') return;
      const norm = normalizeCompanyRecord({ ...c, isEtenderActive: true });
      const key = String(norm.name || norm.id || '').trim().toUpperCase();
      if (key && !byName.has(key)) {
        byName.set(key, norm);
      }
    });
    return Array.from(byName.values());
  }, [selectedRefNo, selectedRefInfo]);

  const etenderIdSet = useMemo(() => {
    const set = new Set();
    activeEtenderCompanies.forEach((c) => {
      if (c && c.id != null) set.add(Number(c.id));
    });
    return set;
  }, [activeEtenderCompanies]);

  const enrichedMasterCompanies = useMemo(() => {
    return masterCompanies.map(c => ({
      ...c,
      companyCode: c.companyCode || formatCompanyCode(c.id),
      isEtenderActive: etenderIdSet.has(Number(c.id))
    }));
  }, [masterCompanies, etenderIdSet]);

  const filteredMasterList = useMemo(() => {
    return enrichedMasterCompanies.filter(c => {
      if (!c) return false;
      if (statusFilter === 'ETENDER_ACTIVE' && !c.isEtenderActive) return false;
      if (statusFilter === 'BILLING_ONLY' && c.isEtenderActive) return false;

      const q = (searchQuery || '').trim().toLowerCase();
      if (!q) return true;

      if (searchField === 'NAME') return (c.name || '').toLowerCase().includes(q);
      if (searchField === 'CODE') return (c.companyCode || formatCompanyCode(c.id)).toLowerCase().includes(q) || String(c.id || '').toLowerCase().includes(q);
      if (searchField === 'GST') return (c.gstNumber || '').toLowerCase().includes(q);
      if (searchField === 'EMAIL') return (c.emailId || '').toLowerCase().includes(q);
      if (searchField === 'PHONE') return (c.phoneNumber || '').toLowerCase().includes(q);

      return matchesCompanySearch(c, q);
    });
  }, [enrichedMasterCompanies, statusFilter, searchQuery, searchField]);

  const filteredEtenderList = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) return activeEtenderCompanies;
    return activeEtenderCompanies.filter((c) => matchesCompanySearch(c, q));
  }, [activeEtenderCompanies, searchQuery]);

  const handleOpenEdit = (company) => {
    const norm = normalizeCompanyRecord(company);
    const emailNorm = (norm.emailId || '').trim().toLowerCase();
    const cid = norm.id || norm.companyCode || 'new';
    setOriginalEditEmail(emailNorm);
    setEmailOtpInput('');
    setEmailOtpStatusMsg(null);
    const existingSession = getEtenderEmailOtpSession(emailNorm, cid);
    setEmailOtpRemainingSec(existingSession ? existingSession.remainingSeconds : 0);
    setFormData({
      id: norm.id,
      companyCode: norm.companyCode || formatCompanyCode(norm.id),
      name: norm.name || '',
      address: norm.address || '',
      emailId: emailNorm,
      gstNumber: norm.gstNumber || '',
      phoneNumber: norm.phoneNumber || '',
      bankAccountNumber: norm.bankAccountNumber || '',
      ifscCode: norm.ifscCode || '',
      password: norm.password || '123456'
    });
    setIsEditing(true);
    setActiveTab('REGISTER_EDIT');
  };

  const handleOpenNew = () => {
    setOriginalEditEmail('');
    setEmailOtpInput('');
    setEmailOtpStatusMsg(null);
    setEmailOtpRemainingSec(0);
    setFormData({
      id: null,
      companyCode: '',
      name: '',
      address: '',
      emailId: '',
      gstNumber: '',
      phoneNumber: '',
      bankAccountNumber: '',
      ifscCode: '',
      password: '123456'
    });
    setIsEditing(false);
    setActiveTab('REGISTER_EDIT');
  };

  useEffect(() => {
    if (emailOtpRemainingSec <= 0) return;
    const timer = setInterval(() => {
      setEmailOtpRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [emailOtpRemainingSec]);

  const handleSendEmailOtp = async (isResend = false, overrideEmail = null) => {
    const email = (overrideEmail !== null ? overrideEmail : (formData.emailId || '')).trim().toLowerCase();
    const cid = formData.id || formData.companyCode || 'new';
    if (!email || !email.includes('@')) {
      setEmailOtpStatusMsg({
        type: 'error',
        text: '⚠️ Please enter a valid Email ID before sending 6-Digit OTP.'
      });
      return;
    }
    setEmailOtpSending(true);
    setEmailOtpStatusMsg(null);
    try {
      // Condition 1 & 2: Reset verification status to PENDING (email_verified = false) before sending new OTP
      invalidateCompanyEmailVerification(cid, email);
      const result = await sendEtenderEmailVerificationOtp({
        companyId: cid,
        email,
        companyName: formData.name || 'Vendor Company',
        companyCode: formData.companyCode || (formData.id ? formatCompanyCode(formData.id) : ''),
        refNumber: selectedRefNo || 'Email Registration & Verification'
      });
      setEmailOtpInput('');
      setEmailOtpRemainingSec(result.validitySeconds || 300);
      setVerifiedEmailTick((t) => t + 1);
      setEmailOtpStatusMsg({
        type: 'info',
        text: isResend
          ? `🔄 New 6-Digit OTP sent to ${email} (Valid for 5 minutes, Max 5 attempts). Verification Status: PENDING (email_verified = false).`
          : `📧 6-Digit OTP sent to ${email} (Valid for 5 minutes, Max 5 attempts). Verification Status: PENDING (email_verified = false).`
      });
    } catch (err) {
      setEmailOtpStatusMsg({
        type: 'error',
        text: `❌ Failed to send OTP: ${err?.message || 'Unable to send OTP email'}`
      });
    } finally {
      setEmailOtpSending(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    const email = (formData.emailId || '').trim().toLowerCase();
    const cid = formData.id || formData.companyCode || 'new';
    const result = await verifyEtenderEmailOtp(email, emailOtpInput, cid);
    setVerifiedEmailTick((t) => t + 1);
    if (!result.verified) {
      setEmailOtpStatusMsg({
        type: 'error',
        text: `❌ ${result.error}`
      });
      setBanner({
        type: 'error',
        text: `❌ ${result.error} — Email ID change/registration & E-Tender Email Sending are blocked until valid OTP is verified.`
      });
      return;
    }
    setEmailOtpRemainingSec(0);
    setEmailOtpInput('');
    setEmailOtpStatusMsg({
      type: 'success',
      text: `✅ Email Verified (${email})! verification_status = VERIFIED, email_verified = true. Email Sending is now Enabled for Company ID ${cid}.`
    });
    setBanner({
      type: 'success',
      text: `✅ Email ID "${email}" OTP Verified for Company ID ${cid}! You can now save the record and send E-Tender Emails.`
    });
  };

  const handleAppendGmail = () => {
    setFormData(prev => {
      const cur = (prev.emailId || '').trim().toLowerCase();
      let nextEmail = cur;
      if (!cur) {
        const slug = (prev.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
        nextEmail = slug ? `${slug}@gmail.com` : '@gmail.com';
      } else if (!cur.includes('@')) {
        nextEmail = `${cur}@gmail.com`;
      }
      if (nextEmail !== cur) {
        const cid = prev.id || prev.companyCode || 'new';
        invalidateCompanyEmailVerification(cid, nextEmail);
        setVerifiedEmailTick((t) => t + 1);
      }
      return { ...prev, emailId: nextEmail };
    });
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.name.trim()) {
      setBanner({ type: 'error', text: 'Company Name is required.' });
      return;
    }

    const candidateEmail = (formData.emailId || '').trim().toLowerCase();
    const cid = formData.id || formData.companyCode || 'new';
    const emailChanged = candidateEmail !== (originalEditEmail || '').trim().toLowerCase();
    if (candidateEmail && (emailChanged || !isEtenderEmailVerified(candidateEmail, cid))) {
      if (!isEtenderEmailVerified(candidateEmail, cid)) {
        // Condition 1 & 2: Automatically send OTP if not already active in session, and keep status PENDING
        const activeSess = getEtenderEmailOtpSession(candidateEmail, cid);
        if (!activeSess && !emailOtpSending) {
          handleSendEmailOtp(false, candidateEmail);
        }
        const msg = `⚠️ Mandatory Email OTP Verification Required (verification_status = PENDING, email_verified = false): A 6-digit OTP is required for "${candidateEmail}" (Company ID: ${cid}). Please enter the 6-digit OTP and click "Verify OTP" before saving.`;
        setEmailOtpStatusMsg({ type: 'error', text: msg });
        setBanner({ type: 'error', text: msg });
        return;
      }
    }

    setActionLoading(true);
    setBanner(null);

    try {
      const payload = {
        id: formData.id,
        companyCode: formData.companyCode || (formData.id ? formatCompanyCode(formData.id) : undefined),
        name: formData.name.trim().toUpperCase(),
        address: (formData.address || '').trim().toUpperCase(),
        emailId: (formData.emailId || '').trim().toLowerCase(),
        gstNumber: (formData.gstNumber || '').trim().toUpperCase(),
        phoneNumber: (formData.phoneNumber || '').trim(),
        bankAccountNumber: (formData.bankAccountNumber || '').trim(),
        ifscCode: (formData.ifscCode || '').trim().toUpperCase(),
        password: (formData.password || '123456').trim()
      };

      saveLocalCompanyOverride(payload);

      const url = isEditing && formData.id
        ? `${API_BASE_URL}/api/companies/${formData.id}`
        : `${API_BASE_URL}/api/companies`;
      const method = isEditing && formData.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const saved = data.company || data;
        if (saved && saved.id) {
          saveLocalCompanyOverride({ ...payload, id: saved.id, companyCode: saved.companyCode || formatCompanyCode(saved.id) });
        }
        setBanner({
          type: 'success',
          text: isEditing
            ? `✅ Company "${payload.name}" (${payload.companyCode || formatCompanyCode(payload.id)}) updated in Master Database!`
            : `✅ Company "${payload.name}" registered in Master Database!`
        });
        await loadAllData();
        setActiveTab('MASTER_SEARCH');
      } else {
        setBanner({
          type: 'info',
          text: `Saved locally & synced ("${payload.name}").`
        });
        await loadAllData();
        setActiveTab('MASTER_SEARCH');
      }
    } catch (err) {
      setBanner({
        type: 'info',
        text: `Saved locally ("${formData.name}"). Will sync automatically.`
      });
      await loadAllData();
      setActiveTab('MASTER_SEARCH');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestAddCompany = (company) => {
    if (!selectedRefNo || !String(selectedRefNo).trim()) {
      alert('Please Select a Requirement Reference Number');
      setBanner({
        type: 'error',
        text: '⚠️ Please Select a Requirement Reference Number before adding a company to E-Tender.'
      });
      return;
    }
    if (selectedRefInfo.locked) {
      alert(`🔒 Reference Number "${selectedRefNo}" is LOCKED. Click "Authorised Unlock" if you need to modify its company selection.`);
      setBanner({
        type: 'error',
        text: `🔒 Reference Number "${selectedRefNo}" is LOCKED. Unauthorised changes are prevented.`
      });
      return;
    }
    setConfirmAddCompany(company);
  };

  const handleRequestRemoveCompany = (company) => {
    if (!selectedRefNo || !String(selectedRefNo).trim()) {
      alert('Please Select a Requirement Reference Number');
      setBanner({
        type: 'error',
        text: '⚠️ Please Select a Requirement Reference Number first.'
      });
      return;
    }
    if (selectedRefInfo.locked) {
      alert(`🔒 Reference Number "${selectedRefNo}" is LOCKED. Click "Authorised Unlock" if you need to modify its company selection.`);
      setBanner({
        type: 'error',
        text: `🔒 Reference Number "${selectedRefNo}" is LOCKED. Unauthorised changes are prevented.`
      });
      return;
    }
    setConfirmRemoveCompany(company);
  };

  const handleSaveAndLockToRef = async () => {
    if (!selectedRefNo || !String(selectedRefNo).trim()) {
      alert('Please Select a Requirement Reference Number');
      setBanner({
        type: 'error',
        text: '⚠️ Please Select a Requirement Reference Number before saving and locking.'
      });
      return;
    }
    setActionLoading(true);
    setBanner(null);
    try {
      const result = await saveAndLockCompaniesToReferenceNumber(selectedRefNo, globalActiveEtenderCompanies, 'Company Master Official', selectedTenderObj?.id);
      if (result.success) {
        setBanner({
          type: 'success',
          text: `✅ ${result.message} — Ready for Quotation Process!`
        });
        await loadAllData();
      } else {
        alert(result.message);
        setBanner({ type: 'error', text: `⚠️ ${result.message}` });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnlockRef = () => {
    if (!selectedRefNo) return;
    const reason = window.prompt(
      `Enter Official Authorisation Reason to unlock Reference Number "${selectedRefNo}":`,
      'Approved by CCSMO / JAO for company list update'
    );
    if (!reason || !reason.trim()) return;
    const res = unlockCompaniesForReferenceNumber(selectedRefNo, reason.trim(), selectedTenderObj?.id);
    if (res.success) {
      setBanner({ type: 'info', text: res.message });
      setRefRefreshTick((t) => t + 1);
    }
  };

  const handleConfirmAddToEtender = async () => {
    if (!confirmAddCompany) return;
    if (!selectedRefNo || !String(selectedRefNo).trim()) {
      alert('Please Select a Requirement Reference Number');
      setBanner({ type: 'error', text: '⚠️ Please Select a Requirement Reference Number.' });
      setConfirmAddCompany(null);
      return;
    }
    setActionLoading(true);
    setBanner(null);
    try {
      const result = await addCompanyToReferenceNumber(selectedRefNo, confirmAddCompany, globalActiveEtenderCompanies, 'Company Management Hub', selectedTenderObj?.id);
      if (result.alreadyAdded || result.locked) {
        setBanner({ type: 'error', text: `⚠️ ${result.message}` });
      } else if (result.success) {
        setBanner({ type: 'success', text: `✅ ${result.message}` });
        await loadAllData();
      } else {
        setBanner({ type: 'error', text: result.message || 'Failed to add company to E-Tender.' });
      }
    } catch (err) {
      setBanner({ type: 'error', text: 'Failed to add company to E-Tender.' });
    } finally {
      setActionLoading(false);
      setConfirmAddCompany(null);
    }
  };

  const handleConfirmRemoveFromEtender = async () => {
    if (!confirmRemoveCompany) return;
    if (!selectedRefNo || !String(selectedRefNo).trim()) {
      alert('Please Select a Requirement Reference Number');
      setConfirmRemoveCompany(null);
      return;
    }
    setActionLoading(true);
    setBanner(null);
    try {
      const result = await removeCompanyFromReferenceNumber(selectedRefNo, confirmRemoveCompany, globalActiveEtenderCompanies, selectedTenderObj?.id);
      if (result.locked) {
        setBanner({ type: 'error', text: `⚠️ ${result.message}` });
      } else if (result.success) {
        setBanner({
          type: 'info',
          text: `ℹ️ "${confirmRemoveCompany.name}" (${confirmRemoveCompany.companyCode || formatCompanyCode(confirmRemoveCompany.id)}) removed from Reference Number ${selectedRefNo}. Master record in Billing Register remains intact.`
        });
        await loadAllData();
      }
    } catch (err) {
      setBanner({ type: 'error', text: 'Error removing company from Reference Number.' });
    } finally {
      setActionLoading(false);
      setConfirmRemoveCompany(null);
    }
  };

  const exportListToExcel = (list, title) => {
    if (!list || list.length === 0) return;
    const rows = list.map(c => ({
      'Company ID': c.id || '',
      'Company Code': c.companyCode || formatCompanyCode(c.id),
      'Company Name': c.name || '',
      'Full Address': c.address || '',
      'Gmail / Email ID': c.emailId || '',
      'GST Number': c.gstNumber || '',
      'Phone Number': c.phoneNumber || '',
      'Bank Account Number': c.bankAccountNumber || '',
      'IFSC Code': c.ifscCode || '',
      'E-Tender Status': c.isEtenderActive ? 'Active in E-Tender' : 'Billing Register Only'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Companies');
    XLSX.writeFile(wb, `${title}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div style={{ minHeight: embedded ? 'auto' : '100vh', backgroundColor: embedded ? 'transparent' : '#f1f5f9', padding: embedded ? '0' : '1.75rem 2rem', fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        
        {/* Top Hero Banner */}
        <div style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #0d9488 100%)',
          borderRadius: '1rem',
          padding: '1.5rem 2rem',
          color: 'white',
          marginBottom: '1.5rem',
          boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.25)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
              <span style={{ backgroundColor: 'rgba(255,255,255,0.18)', padding: '0.25rem 0.7rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.04em' }}>
                CENTRALIZED COMPANY MASTER & E-TENDER INTEGRATION
              </span>
            </div>
            <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: '800', letterSpacing: '-0.02em' }}>
              🏢 Company Management & Selective E-Tender Onboarding
            </h1>
            <p style={{ margin: '0.35rem 0 0', color: '#cbd5e1', fontSize: '0.9rem' }}>
              Search by Name, Unique Company Code (`COMP-XXXX`), GST, Gmail ID, or Phone • Edit Master Details • Selectively Onboard to E-Tender
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => onBack ? onBack() : navigate('/departments')}
              style={{
                backgroundColor: 'white',
                color: '#0f172a',
                border: 'none',
                padding: '0.55rem 1rem',
                borderRadius: '0.5rem',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}
            >
              <ArrowLeft size={16} /> Back
            </button>
          </div>
        </div>

        {/* MANDATORY REFERENCE NUMBER LIST BOX & SAVE & LOCK TO THIS REFERENCE NUMBER BAR */}
        <div
          style={{
            backgroundColor: '#fefce8',
            border: '2px solid #dc2626',
            borderRadius: '0.9rem',
            padding: '1.1rem 1.4rem',
            marginBottom: '1.5rem',
            boxShadow: '0 6px 18px rgba(220, 38, 38, 0.12)'
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', flex: 1, minWidth: '320px' }}>
              <label style={{ color: '#0f2942', fontWeight: '800', fontSize: '0.98rem', whiteSpace: 'nowrap' }}>
                Select Requirement Reference Number <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select
                value={selectedRefNo}
                onChange={(e) => {
                  setSelectedRefNo(e.target.value);
                  setBanner(null);
                }}
                style={{
                  width: '100%',
                  minWidth: '300px',
                  padding: '0.68rem 0.95rem',
                  borderRadius: '0.55rem',
                  border: '2px solid #2563eb',
                  backgroundColor: '#ffffff',
                  color: selectedRefNo ? '#0f172a' : '#475569',
                  fontWeight: selectedRefNo ? '800' : '600',
                  fontSize: '0.92rem',
                  cursor: 'pointer'
                }}
              >
                <option value="">Select Reference Number</option>
                {registeredTenders.map((t) => {
                  const refVal = t.originalRefNo || t.tenderFileNo || '';
                  const wardVal = t.wardName || 'General Ward';
                  const dateVal = t.requisitionDate || t.requirementDate || '29-10-2026';
                  const itemsCount = Array.isArray(t.items) ? t.items.length : 0;
                  const refStatus = getCompaniesForReferenceNumber(refVal, globalActiveEtenderCompanies, t.id);
                  return (
                    <option key={t.id || refVal} value={refVal}>
                      {refVal} — Ward: {wardVal} | Date: {dateVal} | Items: {itemsCount} ({refStatus.locked ? `🔒 Locked: ${refStatus.companies.length} Co.` : `${refStatus.companies.length} Co.`})
                    </option>
                  );
                })}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={actionLoading || Boolean(selectedRefNo && selectedRefInfo.locked)}
                onClick={handleSaveAndLockToRef}
                style={{
                  backgroundColor: selectedRefNo && selectedRefInfo.locked ? '#15803d' : '#facc15',
                  color: selectedRefNo && selectedRefInfo.locked ? '#ffffff' : '#0f172a',
                  border: selectedRefNo && selectedRefInfo.locked ? '2px solid #166534' : '2px solid #ca8a04',
                  borderRadius: '0.55rem',
                  padding: '0.65rem 1.25rem',
                  fontWeight: '900',
                  fontSize: '0.88rem',
                  cursor: selectedRefNo && selectedRefInfo.locked ? 'default' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  boxShadow: '0 3px 8px rgba(202, 138, 4, 0.28)'
                }}
              >
                <Lock size={16} />
                {selectedRefNo && selectedRefInfo.locked
                  ? `✓ Locked to This Reference Number (${activeEtenderCompanies.length})`
                  : 'Save & Lock to This Reference Number'}
              </button>

              {selectedRefNo && selectedRefInfo.locked && (
                <button
                  type="button"
                  onClick={handleUnlockRef}
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#4f46e5',
                    border: '1.5px solid #6366f1',
                    borderRadius: '0.5rem',
                    padding: '0.55rem 0.9rem',
                    fontWeight: '800',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <Unlock size={14} /> Authorised Unlock
                </button>
              )}
            </div>
          </div>

          {/* Selected Reference Number Requirement Summary Strip */}
          {selectedTenderObj ? (
            <div
              style={{
                marginTop: '0.8rem',
                paddingTop: '0.7rem',
                borderTop: '1px dashed #fca5a5',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                fontSize: '0.83rem'
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center', color: '#0f172a' }}>
                <span>
                  <strong style={{ color: '#b91c1c' }}>Selected Ref.No:</strong>{' '}
                  <strong>{selectedTenderObj.originalRefNo || selectedTenderObj.tenderFileNo}</strong>
                </span>
                <span>
                  <strong style={{ color: '#1e3a8a' }}>Ward:</strong> <strong>{selectedTenderObj.wardName || '—'}</strong>
                </span>
                <span>
                  <strong style={{ color: '#1e3a8a' }}>Doctor:</strong> <strong>{selectedTenderObj.doctorName || '—'}</strong>
                </span>
                <span>
                  <strong style={{ color: '#1e3a8a' }}>Date:</strong>{' '}
                  <strong>{selectedTenderObj.requisitionDate || selectedTenderObj.requirementDate || '—'}</strong>
                </span>
                <span style={{ backgroundColor: '#dbeafe', color: '#1e3a8a', padding: '2px 8px', borderRadius: '6px', fontWeight: '800' }}>
                  Items Count: {(selectedTenderObj.items || []).length}
                </span>
                <span style={{ color: '#475569', fontWeight: '600' }}>
                  ({(selectedTenderObj.items || []).map((it) => it.itemName).join(', ')})
                </span>
              </div>

              <span
                style={{
                  backgroundColor: selectedRefInfo.locked ? '#dcfce7' : '#fef3c7',
                  color: selectedRefInfo.locked ? '#166534' : '#92400e',
                  border: `1px solid ${selectedRefInfo.locked ? '#86efac' : '#fcd34d'}`,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontWeight: '900',
                  fontSize: '0.76rem'
                }}
              >
                {selectedRefInfo.locked
                  ? `🔒 Locked (${activeEtenderCompanies.length} Companies Linked)`
                  : `🔓 Open (${activeEtenderCompanies.length} Companies Linked — Click "Save & Lock to This Reference Number" when done)`}
              </span>
            </div>
          ) : (
            <div style={{ marginTop: '0.65rem', color: '#b91c1c', fontWeight: '800', fontSize: '0.84rem' }}>
              ⚠️ Please Select a Requirement Reference Number above before adding or locking companies for E-Tender.
            </div>
          )}
        </div>

        {/* KPI Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div
            onClick={() => { setActiveTab('MASTER_SEARCH'); setStatusFilter('ALL'); }}
            style={{ backgroundColor: 'white', padding: '1.2rem 1.4rem', borderRadius: '0.85rem', border: '1.5px solid #e2e8f0', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Total Master Companies (Billing)</div>
            <div style={{ fontSize: '1.85rem', fontWeight: '800', color: '#1e3a8a', marginTop: '0.25rem' }}>{enrichedMasterCompanies.length}</div>
            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.2rem' }}>Centralized `company_details` master</div>
          </div>

          <div
            onClick={() => setActiveTab('ETENDER_ADDED')}
            style={{ backgroundColor: 'white', padding: '1.2rem 1.4rem', borderRadius: '0.85rem', border: '1.5px solid #bbf7d0', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#15803d', textTransform: 'uppercase' }}>Added to E-Tender System</div>
            <div style={{ fontSize: '1.85rem', fontWeight: '800', color: '#16a34a', marginTop: '0.25rem' }}>{activeEtenderCompanies.length}</div>
            <div style={{ fontSize: '0.78rem', color: '#15803d', marginTop: '0.2rem' }}>Selectively onboarded (`is_active = true`)</div>
          </div>

          <div
            onClick={() => { setActiveTab('MASTER_SEARCH'); setStatusFilter('BILLING_ONLY'); }}
            style={{ backgroundColor: 'white', padding: '1.2rem 1.4rem', borderRadius: '0.85rem', border: '1.5px solid #cbd5e1', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase' }}>Billing Register Only</div>
            <div style={{ fontSize: '1.85rem', fontWeight: '800', color: '#334155', marginTop: '0.25rem' }}>
              {Math.max(0, enrichedMasterCompanies.length - activeEtenderCompanies.length)}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>Not synced to E-Tender until confirmed</div>
          </div>

          <div
            onClick={handleOpenNew}
            style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)', padding: '1.2rem 1.4rem', borderRadius: '0.85rem', color: 'white', cursor: 'pointer', boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: '700', opacity: 0.9, textTransform: 'uppercase' }}>Quick Action</div>
            <div style={{ fontSize: '1.15rem', fontWeight: '800', marginTop: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Plus size={20} /> Register New Company
            </div>
            <div style={{ fontSize: '0.78rem', opacity: 0.9, marginTop: '0.25rem' }}>With Gmail.ID, GST, Bank & Unique Code</div>
          </div>
        </div>

        {/* Status Banner */}
        {banner && (
          <div style={{
            marginBottom: '1.25rem',
            padding: '0.85rem 1.25rem',
            borderRadius: '0.65rem',
            backgroundColor: banner.type === 'success' ? '#f0fdf4' : (banner.type === 'error' ? '#fef2f2' : '#eff6ff'),
            border: `1.5px solid ${banner.type === 'success' ? '#86efac' : (banner.type === 'error' ? '#fca5a5' : '#93c5fd')}`,
            color: banner.type === 'success' ? '#166534' : (banner.type === 'error' ? '#991b1b' : '#1e40af'),
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontWeight: '600',
            fontSize: '0.9rem'
          }}>
            <span>{banner.text}</span>
            <button onClick={() => setBanner(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: '800' }}>✕</button>
          </div>
        )}

        {/* Main Card Container */}
        <div style={{ backgroundColor: 'white', borderRadius: '1rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.07)', overflow: 'hidden' }}>
          
          {/* Navigation Tabs */}
          <div style={{ display: 'flex', borderBottom: '2px solid #e2e8f0', backgroundColor: '#f8fafc', padding: '0 1.25rem', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setActiveTab('MASTER_SEARCH')}
                style={{
                  padding: '0.95rem 1.25rem',
                  border: 'none',
                  borderBottom: activeTab === 'MASTER_SEARCH' ? '3px solid #2563eb' : '3px solid transparent',
                  backgroundColor: 'transparent',
                  color: activeTab === 'MASTER_SEARCH' ? '#1d4ed8' : '#64748b',
                  fontWeight: '800',
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                🔍 Search Company Master & Add to E-Tender ({enrichedMasterCompanies.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ETENDER_ADDED')}
                style={{
                  padding: '0.95rem 1.25rem',
                  border: 'none',
                  borderBottom: activeTab === 'ETENDER_ADDED' ? '3px solid #16a34a' : '3px solid transparent',
                  backgroundColor: 'transparent',
                  color: activeTab === 'ETENDER_ADDED' ? '#15803d' : '#64748b',
                  fontWeight: '800',
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                ✅ E-Tender Added Companies List ({activeEtenderCompanies.length})
              </button>

              <button
                type="button"
                onClick={handleOpenNew}
                style={{
                  padding: '0.95rem 1.25rem',
                  border: 'none',
                  borderBottom: activeTab === 'REGISTER_EDIT' ? '3px solid #4f46e5' : '3px solid transparent',
                  backgroundColor: 'transparent',
                  color: activeTab === 'REGISTER_EDIT' ? '#4f46e5' : '#64748b',
                  fontWeight: '800',
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                {isEditing ? '✏️ Edit Company & Gmail.ID' : '➕ Register New Company'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', padding: '0.5rem 0' }}>
              <button
                type="button"
                onClick={loadAllData}
                disabled={loading}
                style={{ backgroundColor: 'white', color: '#334155', border: '1px solid #cbd5e1', padding: '0.45rem 0.85rem', borderRadius: '0.45rem', fontWeight: '600', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <RefreshCw size={14} /> Refresh
              </button>
              <button
                type="button"
                onClick={() => exportListToExcel(activeTab === 'ETENDER_ADDED' ? filteredEtenderList : filteredMasterList, activeTab === 'ETENDER_ADDED' ? 'ETender_Added_Companies' : 'Company_Master_Records')}
                style={{ backgroundColor: '#10b981', color: 'white', border: 'none', padding: '0.45rem 0.9rem', borderRadius: '0.45rem', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Download size={14} /> Export Excel
              </button>
            </div>
          </div>

          {/* Multi-Criteria Search Bar (for MASTER_SEARCH and ETENDER_ADDED) */}
          {activeTab !== 'REGISTER_EDIT' && (
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff', display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flex: 1, minWidth: '320px', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  value={searchField}
                  onChange={(e) => setSearchField(e.target.value)}
                  style={{ padding: '0.65rem 0.85rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontWeight: '700', color: '#1e293b', backgroundColor: '#f8fafc', fontSize: '0.86rem' }}
                >
                  <option value="ALL">All Search Parameters</option>
                  <option value="NAME">Company Name</option>
                  <option value="CODE">Company Code (COMP-XXXX)</option>
                  <option value="GST">GST Number</option>
                  <option value="EMAIL">Gmail ID / Email ID</option>
                  <option value="PHONE">Phone Number</option>
                </select>

                <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
                  <Search size={17} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Company Name, Code (COMP-0001), GST Number, Gmail ID, or Phone Number..."
                    style={{ width: '100%', padding: '0.65rem 2.2rem 0.65rem 2.5rem', borderRadius: '0.5rem', border: '1.5px solid #93c5fd', fontSize: '0.9rem' }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontWeight: '700' }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {activeTab === 'MASTER_SEARCH' && (
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {[
                    { id: 'ALL', label: 'All Master' },
                    { id: 'ETENDER_ACTIVE', label: '✓ In E-Tender' },
                    { id: 'BILLING_ONLY', label: 'Billing Only' }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      style={{
                        padding: '0.5rem 0.85rem',
                        borderRadius: '0.45rem',
                        border: statusFilter === f.id ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor: statusFilter === f.id ? '#eff6ff' : 'white',
                        color: statusFilter === f.id ? '#1d4ed8' : '#475569',
                        fontWeight: '700',
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: MASTER_SEARCH */}
          {activeTab === 'MASTER_SEARCH' && (
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <div style={{ marginBottom: '0.75rem', fontSize: '0.85rem', color: '#64748b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Showing <strong>{filteredMasterList.length}</strong> of <strong>{enrichedMasterCompanies.length}</strong> master companies</span>
                <span style={{ color: '#0f766e', fontWeight: '600' }}>💡 Note: Companies in Billing Register are NOT automatically added to E-Tender. Click "+ Add to E-Tender" to selectively onboard.</span>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '0.65rem', maxHeight: '620px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead style={{ position: 'sticky', top: 0, backgroundColor: '#f8fafc', zIndex: 1, borderBottom: '2px solid #cbd5e1' }}>
                    <tr>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Company Code</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Company Name & Address</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Gmail.ID / Email</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>GST & Phone</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Bank & IFSC</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>E-Tender Onboarding</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMasterList.map(c => (
                      <tr key={c.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: c.isEtenderActive ? '#f0fdf4' : 'white' }}>
                        <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                          <span style={{ backgroundColor: '#eef2ff', color: '#4f46e5', fontWeight: '800', padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.8rem', border: '1px solid #c7d2fe' }}>
                            {c.companyCode || formatCompanyCode(c.id)}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.2rem' }}>ID: #{c.id}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', maxWidth: '280px' }}>
                          <div style={{ fontWeight: '700', color: '#0f172a' }}>{c.name}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.address}>
                            {c.address || '—'}
                          </div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          {c.emailId ? (
                            <span style={{ color: '#2563eb', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.83rem' }}>
                              <Mail size={13} /> {c.emailId}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(c)}
                              style={{ background: '#fff1f2', color: '#e11d48', border: '1px dashed #fda4af', borderRadius: '0.35rem', padding: '0.2rem 0.5rem', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                            >
                              + Add Gmail.ID
                            </button>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ fontWeight: '600', color: '#334155', fontSize: '0.83rem' }}>GST: {c.gstNumber || '—'}</div>
                          <div style={{ color: '#64748b', fontSize: '0.78rem' }}>📞 {c.phoneNumber || '—'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ color: '#334155', fontSize: '0.82rem' }}>A/C: {c.bankAccountNumber || '—'}</div>
                          <div style={{ color: '#64748b', fontSize: '0.76rem' }}>IFSC: {c.ifscCode || '—'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                          {c.isEtenderActive ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.32rem 0.65rem', borderRadius: '9999px', fontSize: '0.76rem', fontWeight: '800' }}>
                                ✓ Already Added
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRequestRemoveCompany(c)}
                                style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', padding: '0.28rem 0.55rem', borderRadius: '0.35rem', fontSize: '0.74rem', fontWeight: '700', cursor: 'pointer' }}
                                title="Remove / Deactivate from E-Tender"
                              >
                                Remove
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRequestAddCompany(c)}
                              style={{
                                backgroundColor: '#2563eb',
                                color: 'white',
                                border: 'none',
                                padding: '0.4rem 0.85rem',
                                borderRadius: '0.45rem',
                                fontSize: '0.8rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                                boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                              }}
                            >
                              + Add to E-Tender
                            </button>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              onClick={() => setViewDetailCompany(c)}
                              style={{ padding: '0.38rem 0.55rem', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '0.35rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '600' }}
                              title="View Full Details"
                            >
                              <Eye size={14} /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(c)}
                              style={{ padding: '0.38rem 0.55rem', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '0.35rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Edit Master Record & Gmail ID"
                            >
                              <Edit2 size={14} /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/except-gh-login?email=${encodeURIComponent(c.emailId || `${String(c.name || 'vendor').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`)}${selectedRefNo ? `&ref=${encodeURIComponent(selectedRefNo)}` : ''}`)}
                              style={{ padding: '0.38rem 0.55rem', backgroundColor: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe', borderRadius: '0.35rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Open in Except GHVDM Login Page"
                            >
                              🔐 Rate Login
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredMasterList.length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                          No company records match your search query.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: ETENDER_ADDED */}
          {activeTab === 'ETENDER_ADDED' && (
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <div style={{ marginBottom: '0.85rem', padding: '0.75rem 1rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '0.5rem', color: '#166534', fontSize: '0.86rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span>
                  <strong>Restricted Visibility Active:</strong> Only these <strong>{filteredEtenderList.length}</strong> selectively added companies appear in E-Tender selection and tender creation lists.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('MASTER_SEARCH')}
                  style={{ backgroundColor: '#16a34a', color: 'white', border: 'none', padding: '0.4rem 0.85rem', borderRadius: '0.4rem', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}
                >
                  + Search & Add More from Master
                </button>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '0.65rem', maxHeight: '600px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead style={{ position: 'sticky', top: 0, backgroundColor: '#f8fafc', zIndex: 1, borderBottom: '2px solid #cbd5e1' }}>
                    <tr>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Company Code</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Company Name & Address</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Gmail.ID / Email</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>GST & Phone</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Bank & IFSC</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Status</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#334155', fontWeight: '700' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEtenderList.map(c => (
                      <tr key={c.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                          <span style={{ backgroundColor: '#dcfce7', color: '#15803d', fontWeight: '800', padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.8rem', border: '1px solid #86efac' }}>
                            {c.companyCode || formatCompanyCode(c.id)}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ fontWeight: '700', color: '#0f172a' }}>{c.name}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{c.address || '—'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#2563eb', fontWeight: '600' }} data-tick={verifiedEmailTick}>
                          <div>{c.emailId || '—'}</div>
                          {c.emailId ? (
                            isEtenderEmailVerified(c.emailId, c.id) ? (
                              <span style={{ display: 'inline-block', marginTop: '0.25rem', backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.12rem 0.45rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: '800' }}>
                                ✓ Email Verified (VERIFIED • Email Sending Enabled)
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(c)}
                                style={{ marginTop: '0.25rem', backgroundColor: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d', padding: '0.15rem 0.5rem', borderRadius: '0.35rem', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
                              >
                                ⚠️ Status: PENDING — Click to Verify 6-Digit OTP
                              </button>
                            )
                          ) : null}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ fontWeight: '600', color: '#334155', fontSize: '0.83rem' }}>GST: {c.gstNumber || '—'}</div>
                          <div style={{ color: '#64748b', fontSize: '0.78rem' }}>📞 {c.phoneNumber || '—'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ color: '#334155', fontSize: '0.82rem' }}>A/C: {c.bankAccountNumber || '—'}</div>
                          <div style={{ color: '#64748b', fontSize: '0.76rem' }}>IFSC: {c.ifscCode || '—'}</div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                            ✓ Active in E-Tender
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              onClick={() => setViewDetailCompany(c)}
                              style={{ padding: '0.35rem 0.55rem', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '0.35rem', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600' }}
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(c)}
                              style={{ padding: '0.35rem 0.55rem', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '0.35rem', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/except-gh-login?email=${encodeURIComponent(c.emailId || `${String(c.name || 'vendor').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`)}${selectedRefNo ? `&ref=${encodeURIComponent(selectedRefNo)}` : ''}`)}
                              style={{ padding: '0.35rem 0.55rem', backgroundColor: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe', borderRadius: '0.35rem', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Open in Except GHVDM Login Page"
                            >
                              🔐 Rate Login
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestRemoveCompany(c)}
                              style={{ padding: '0.35rem 0.65rem', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '0.35rem', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                            >
                              Remove / Deactivate
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredEtenderList.length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                          No companies have been selectively added to E-Tender yet. Switch to <strong>"Search Company Master & Add to E-Tender"</strong> to onboard vendors.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: REGISTER_EDIT */}
          {activeTab === 'REGISTER_EDIT' && (
            <div style={{ padding: '2rem', maxWidth: '720px', margin: '0 auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.3rem', color: '#1e3a8a', fontWeight: '800' }}>
                    {isEditing ? `✏️ Edit Company Record (${formData.companyCode || formatCompanyCode(formData.id)})` : '➕ Register New Company in Master'}
                  </h3>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.86rem', color: '#64748b' }}>
                    Changes update the centralized `company_details` master table used by both Billing Register and E-Tender.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('MASTER_SEARCH')}
                  style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '0.5rem 0.9rem', borderRadius: '0.45rem', fontWeight: '700', cursor: 'pointer' }}
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleSaveCompany} style={{ display: 'grid', gap: '1.15rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.4rem' }}>Company Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
                    placeholder="ENTER COMPANY NAME"
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontSize: '0.95rem' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.4rem' }}>Full Address</label>
                  <textarea
                    rows="3"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value.toUpperCase() })}
                    placeholder="ENTER FULL ADDRESS"
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontSize: '0.95rem' }}
                  />
                </div>

                <div style={{ backgroundColor: '#eff6ff', padding: '1rem', borderRadius: '0.65rem', border: '1.5px solid #93c5fd' }} data-tick={verifiedEmailTick}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.88rem', fontWeight: '800', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Mail size={16} color="#dc2626" /> Dashboard – Email Registration & 6-Digit OTP Verification *
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {formData.emailId && isEtenderEmailVerified(formData.emailId, formData.id || formData.companyCode || 'new') ? (
                        <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                          ✓ Email Verification Status: VERIFIED (email_verified = true)
                        </span>
                      ) : formData.emailId ? (
                        <span style={{ backgroundColor: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                          ⚠️ Email Verification Status: PENDING (email_verified = false)
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={handleAppendGmail}
                        style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '0.35rem', padding: '0.22rem 0.65rem', fontSize: '0.76rem', fontWeight: '700', cursor: 'pointer' }}
                      >
                        + @gmail.com
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
                    <input
                      type="email"
                      value={formData.emailId}
                      onChange={(e) => {
                        const nextEmail = e.target.value.trim().toLowerCase();
                        const cid = formData.id || formData.companyCode || 'new';
                        if (nextEmail !== (formData.emailId || '').trim().toLowerCase()) {
                          // Condition 2: Email ID Modification immediately resets verification status to PENDING
                          invalidateCompanyEmailVerification(cid, nextEmail);
                          setVerifiedEmailTick((t) => t + 1);
                        }
                        setFormData({ ...formData, emailId: nextEmail });
                        setEmailOtpStatusMsg(null);
                        const sess = getEtenderEmailOtpSession(nextEmail, cid);
                        setEmailOtpRemainingSec(sess ? sess.remainingSeconds : 0);
                      }}
                      placeholder="e.g. vendorname@gmail.com"
                      style={{ flex: '1 1 240px', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #60a5fa', fontSize: '0.95rem', backgroundColor: 'white' }}
                    />
                    <button
                      type="button"
                      disabled={emailOtpSending || !formData.emailId}
                      onClick={() => handleSendEmailOtp(false)}
                      style={{ backgroundColor: '#1d4ed8', color: 'white', border: 'none', borderRadius: '0.5rem', padding: '0.65rem 1rem', fontSize: '0.84rem', fontWeight: '800', cursor: emailOtpSending || !formData.emailId ? 'not-allowed' : 'pointer', opacity: emailOtpSending || !formData.emailId ? 0.65 : 1, whiteSpace: 'nowrap' }}
                    >
                      {emailOtpSending ? 'Sending OTP...' : '📧 Send 6-Digit OTP'}
                    </button>
                    <button
                      type="button"
                      disabled={emailOtpSending || !formData.emailId}
                      onClick={() => handleSendEmailOtp(true)}
                      style={{ backgroundColor: '#ffffff', color: '#1d4ed8', border: '1.5px solid #2563eb', borderRadius: '0.5rem', padding: '0.65rem 0.85rem', fontSize: '0.82rem', fontWeight: '800', cursor: emailOtpSending || !formData.emailId ? 'not-allowed' : 'pointer', opacity: emailOtpSending || !formData.emailId ? 0.65 : 1, whiteSpace: 'nowrap' }}
                    >
                      🔄 Resend OTP
                    </button>
                  </div>

                  {/* Step 2 & 3: Enter 6-Digit OTP & Verify */}
                  {formData.emailId && !isEtenderEmailVerified(formData.emailId, formData.id || formData.companyCode || 'new') && (
                    <div style={{ backgroundColor: '#ffffff', border: '1.5px dashed #3b82f6', borderRadius: '0.55rem', padding: '0.85rem', marginBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1e3a8a' }}>
                          🔐 Enter 6-Digit OTP (Sent only to {formData.emailId} — Single-Use, Max 5 Attempts)
                        </span>
                        <span style={{ fontSize: '0.78rem', fontWeight: '800', color: emailOtpRemainingSec > 0 ? '#dc2626' : '#64748b' }}>
                          {emailOtpRemainingSec > 0
                            ? `⏱️ OTP Expires in ${String(Math.floor(emailOtpRemainingSec / 60)).padStart(2, '0')}:${String(emailOtpRemainingSec % 60).padStart(2, '0')} (5-Min Limit)`
                            : '⏱️ Validity: 5 Minutes (Click Send 6-Digit OTP)'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={emailOtpInput}
                          onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Enter 6-Digit OTP from Email Inbox"
                          style={{ flex: '1 1 200px', padding: '0.65rem 0.8rem', borderRadius: '0.45rem', border: '1.5px solid #93c5fd', fontSize: '0.95rem', fontWeight: '800', letterSpacing: '0.18em' }}
                        />
                        <button
                          type="button"
                          onClick={handleVerifyEmailOtp}
                          disabled={String(emailOtpInput || '').length !== 6}
                          style={{ backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '0.45rem', padding: '0.65rem 1.2rem', fontSize: '0.85rem', fontWeight: '800', cursor: String(emailOtpInput || '').length === 6 ? 'pointer' : 'not-allowed', opacity: String(emailOtpInput || '').length === 6 ? 1 : 0.6 }}
                        >
                          ✅ Verify OTP
                        </button>
                      </div>
                    </div>
                  )}

                  {emailOtpStatusMsg && (
                    <div style={{
                      marginBottom: '0.75rem',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '0.45rem',
                      fontSize: '0.82rem',
                      fontWeight: '700',
                      backgroundColor: emailOtpStatusMsg.type === 'success' ? '#dcfce7' : emailOtpStatusMsg.type === 'error' ? '#fee2e2' : '#dbeafe',
                      color: emailOtpStatusMsg.type === 'success' ? '#166534' : emailOtpStatusMsg.type === 'error' ? '#991b1b' : '#1e40af',
                      border: `1px solid ${emailOtpStatusMsg.type === 'success' ? '#86efac' : emailOtpStatusMsg.type === 'error' ? '#fca5a5' : '#93c5fd'}`
                    }}>
                      {emailOtpStatusMsg.text}
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: '700', color: '#1e3a8a', marginBottom: '0.35rem' }}>
                      🔑 Login Password (for Except GHVDM Login Page)
                    </label>
                    <input
                      type="text"
                      value={formData.password || '123456'}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Default: 123456"
                      style={{ width: '100%', padding: '0.7rem', borderRadius: '0.5rem', border: '1.5px solid #93c5fd', fontSize: '0.92rem', backgroundColor: 'white' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.4rem' }}>GST Number</label>
                    <input
                      type="text"
                      value={formData.gstNumber}
                      onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value.toUpperCase() })}
                      placeholder="E.G. 33AAAAA0000A1Z5"
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontSize: '0.95rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.4rem' }}>Phone Number</label>
                    <input
                      type="text"
                      value={formData.phoneNumber}
                      onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                      placeholder="E.G. 9876543210"
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontSize: '0.95rem' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.4rem' }}>Bank Account Number</label>
                    <input
                      type="text"
                      value={formData.bankAccountNumber}
                      onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
                      placeholder="ENTER BANK ACCOUNT NUMBER"
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontSize: '0.95rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.4rem' }}>IFSC Code</label>
                    <input
                      type="text"
                      value={formData.ifscCode}
                      onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                      placeholder="E.G. SBIN0001234"
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1.5px solid #cbd5e1', fontSize: '0.95rem' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('MASTER_SEARCH')}
                    style={{ padding: '0.75rem 1.5rem', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    style={{ padding: '0.75rem 1.75rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', boxShadow: '0 4px 6px rgba(79, 70, 229, 0.25)' }}
                  >
                    {actionLoading ? 'Saving...' : (isEditing ? '💾 Save Updated Record' : '➕ Register Company in Master')}
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>
      </div>

      {/* View Full Company Details Modal */}
      {viewDetailCompany && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.85rem', width: '100%', maxWidth: '560px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '1.25rem 1.5rem', background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ backgroundColor: '#3b82f6', padding: '0.18rem 0.55rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: '800' }}>
                  {viewDetailCompany.companyCode || formatCompanyCode(viewDetailCompany.id)}
                </span>
                <h3 style={{ margin: '0.35rem 0 0', fontSize: '1.15rem', fontWeight: '800' }}>{viewDetailCompany.name}</h3>
              </div>
              <button onClick={() => setViewDetailCompany(null)} style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.25rem', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ padding: '1.5rem', display: 'grid', gap: '0.75rem', fontSize: '0.9rem' }}>
              <div><strong style={{ color: '#64748b' }}>Unique Company Code:</strong> <span style={{ fontWeight: '800', color: '#4f46e5' }}>{viewDetailCompany.companyCode || formatCompanyCode(viewDetailCompany.id)} (ID #{viewDetailCompany.id})</span></div>
              <div><strong style={{ color: '#64748b' }}>Full Address:</strong> {viewDetailCompany.address || '—'}</div>
              <div><strong style={{ color: '#64748b' }}>Gmail.ID / Email ID:</strong> <span style={{ color: '#2563eb', fontWeight: '600' }}>{viewDetailCompany.emailId || 'Not set'}</span></div>
              <div><strong style={{ color: '#64748b' }}>GST Number:</strong> {viewDetailCompany.gstNumber || '—'}</div>
              <div><strong style={{ color: '#64748b' }}>Phone Number:</strong> {viewDetailCompany.phoneNumber || '—'}</div>
              <div><strong style={{ color: '#64748b' }}>Bank Account Number:</strong> {viewDetailCompany.bankAccountNumber || '—'}</div>
              <div><strong style={{ color: '#64748b' }}>IFSC Code:</strong> {viewDetailCompany.ifscCode || '—'}</div>
              <div>
                <strong style={{ color: '#64748b' }}>E-Tender Status:</strong>{' '}
                {viewDetailCompany.isEtenderActive ? (
                  <span style={{ color: '#15803d', fontWeight: '800' }}>✓ Active in E-Tender</span>
                ) : (
                  <span style={{ color: '#64748b', fontWeight: '600' }}>Billing Register Only</span>
                )}
              </div>
            </div>
            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={() => {
                  const target = viewDetailCompany;
                  setViewDetailCompany(null);
                  handleOpenEdit(target);
                }}
                style={{ padding: '0.55rem 1.1rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.45rem', fontWeight: '700', cursor: 'pointer' }}
              >
                ✏️ Edit Record
              </button>
              <button
                type="button"
                onClick={() => setViewDetailCompany(null)}
                style={{ padding: '0.55rem 1.1rem', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '0.45rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Prompt Modal: Add to E-Tender */}
      {confirmAddCompany && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.85rem', width: '100%', maxWidth: '520px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '1.25rem 1.5rem', background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: '800', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldCheck size={20} /> Confirm Add to E-Tender System
              </div>
              <button onClick={() => setConfirmAddCompany(null)} style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.25rem', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ padding: '1.5rem' }}>
              <p style={{ margin: '0 0 1rem', color: '#334155', fontSize: '0.92rem' }}>
                Please confirm adding this company from the <strong>Company Master Database</strong> to the <strong>E-Tender Management System</strong>:
              </p>
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.6rem', padding: '1rem', fontSize: '0.88rem', display: 'grid', gap: '0.4rem' }}>
                <div><strong>Reference Number:</strong> <span style={{ color: '#1d4ed8', fontWeight: '800' }}>{selectedRefNo || 'Global E-Tender'}</span></div>
                <div><strong>Company Code:</strong> <span style={{ color: '#4f46e5', fontWeight: '800' }}>{confirmAddCompany.companyCode || formatCompanyCode(confirmAddCompany.id)}</span></div>
                <div><strong>Company Name:</strong> <span style={{ fontWeight: '700' }}>{confirmAddCompany.name}</span></div>
                <div><strong>Gmail.ID / Email:</strong> <span style={{ color: '#2563eb' }}>{confirmAddCompany.emailId || 'Not set'}</span></div>
                <div><strong>GST Number:</strong> {confirmAddCompany.gstNumber || '—'}</div>
                <div><strong>Phone Number:</strong> {confirmAddCompany.phoneNumber || '—'}</div>
                <div><strong>Address:</strong> {confirmAddCompany.address || '—'}</div>
              </div>
            </div>
            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f1f5f9', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setConfirmAddCompany(null)}
                disabled={actionLoading}
                style={{ padding: '0.6rem 1.25rem', backgroundColor: 'white', color: '#475569', border: '1.5px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddToEtender}
                disabled={actionLoading}
                style={{ padding: '0.6rem 1.4rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', boxShadow: '0 4px 6px rgba(22, 163, 74, 0.25)' }}
              >
                {actionLoading ? 'Adding...' : '✓ Confirm Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Prompt Modal: Remove / Deactivate from E-Tender */}
      {confirmRemoveCompany && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.85rem', width: '100%', maxWidth: '500px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '1.25rem 1.5rem', backgroundColor: '#dc2626', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: '800', fontSize: '1.05rem' }}>Remove / Deactivate from E-Tender</div>
              <button onClick={() => setConfirmRemoveCompany(null)} style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.25rem', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ padding: '1.5rem', fontSize: '0.92rem', color: '#334155' }}>
              Are you sure you want to remove <strong>{confirmRemoveCompany.name}</strong> (<strong>{confirmRemoveCompany.companyCode || formatCompanyCode(confirmRemoveCompany.id)}</strong>) from active E-Tender selection lists?
              <div style={{ marginTop: '0.75rem', padding: '0.65rem', backgroundColor: '#f8fafc', borderRadius: '0.45rem', fontSize: '0.82rem', color: '#64748b' }}>
                Note: This only deactivates the E-Tender mapping (`is_active = false`). Existing Billing Register records and master details remain completely untouched.
              </div>
            </div>
            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f1f5f9', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setConfirmRemoveCompany(null)}
                style={{ padding: '0.6rem 1.2rem', backgroundColor: 'white', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '0.45rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveFromEtender}
                disabled={actionLoading}
                style={{ padding: '0.6rem 1.3rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.45rem', fontWeight: '700', cursor: 'pointer' }}
              >
                {actionLoading ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyManagementPage;
