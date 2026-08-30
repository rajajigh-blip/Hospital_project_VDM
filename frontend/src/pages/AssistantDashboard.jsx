import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Filter, Users, ArrowRight, ArrowLeft, Trash2, Check, Download, AlertCircle, RefreshCw, X, Eye, FileText, CheckCircle2, CheckCircle, ChevronRight, Search, FileDown, Plus, CreditCard, Sparkles, CheckSquare, List, Building2, ShieldAlert, ClipboardList, ClipboardCheck, UserCheck, LogOut } from 'lucide-react';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';
import { RobotoRegular } from '../assets/Roboto-Regular';
import './StockDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const PUSHBACK_DASHBOARD_OPTIONS = [
  { id: 'A1', label: 'Assistant-1 (A1)', stage: 'ASSISTANT_1' },
  { id: 'A2', label: 'Assistant-2 (A2)', stage: 'ASSISTANT_2' },
  { id: 'A3', label: 'Assistant-3 (A3)', stage: 'ASSISTANT_3' },
  { id: 'CMCHIS', label: 'CMCHIS', stage: 'CMCHIS' },
  { id: 'RC', label: 'Record Clerk / Receipt Counter (RC)', stage: 'RECORD_CLERK' },
  { id: 'BILL_ENTRY', label: 'Billing Entry Operator', stage: 'BILL_ENTRY' }
];

// Custom Recycle Bin Icon component matching the uploaded user image (Waste paper bin with green recycle logo)
export const RecycleBinIcon = ({ size = 20, style = {} }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg" 
    style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style }}
  >
    {/* Bin Body */}
    <path d="M22 30 L30 90 Q31 94 36 94 L64 94 Q69 94 70 90 L78 30 Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="4" strokeLinejoin="round" />
    {/* Bin Rim */}
    <ellipse cx="50" cy="30" rx="30" ry="7" fill="#CBD5E1" stroke="#1E293B" strokeWidth="4" />
    {/* Paper Trash inside bin top */}
    <path d="M26 29 C28 16 38 14 44 24 C50 15 62 16 66 24 C72 17 76 21 74 29 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" strokeLinejoin="round" />
    <path d="M34 22 C38 18 45 19 47 25" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M54 21 C59 17 65 18 67 24" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
    {/* 3-Arrow Green Recycle Symbol on Trash Can */}
    <g transform="translate(50,62) scale(0.9) translate(-50,-50)">
      {/* Top arrow */}
      <path d="M50 18 L60 34 H52 C52 42 58 48 66 51 L62 56 C51 53 46 44 46 34 H38 L50 18 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      {/* Bottom Right arrow */}
      <path d="M72 54 L81 70 L73 67 C66 73 57 76 48 73 L48 67 C54 70 62 67 67 62 L60 61 L72 54 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      {/* Bottom Left arrow */}
      <path d="M28 64 L34 48 L40 53 C37 59 40 68 46 73 L43 78 C34 72 31 61 34 53 L28 55 L28 64 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
    </g>
  </svg>
);

export const getAssistantDashboardInfo = (rawType, rawName) => {
  let type = (rawType || '').trim().toUpperCase();
  let name = (rawName || '').trim();

  // Normalize all CMCHIS variations (and legacy A4 / Assistant-4 / B3)
  if (type === 'A4' || type === 'ASSISTANT_4' || type === 'ASSISTANT 4' || type === 'BILL_CMCHIS' || type === 'CMCHIS-1') {
    type = 'CMCHIS';
  }

  if (type === 'JAO' || type === 'JAO_APPROVER') {
    return {
      userType: 'JAO',
      dashboardTitle: 'JAO Dashboard',
      portalTitle: 'JAO Portal',
      avatarText: 'JAO',
      profileName: 'Junior Accounts Officer',
      profileRole: 'JAO Approver',
      docTitle: 'JAO Dashboard'
    };
  }
  if (type === 'OS' || type === 'OS_VERIFIER' || type === 'SD' || type === 'DO' || type === 'SUPERINTENDENT') {
    return {
      userType: 'OS',
      dashboardTitle: 'Superintendent Dashboard',
      portalTitle: 'Superintendent Portal',
      avatarText: 'OS',
      profileName: 'Office Superintendent',
      profileRole: 'Superintendent (Verifier)',
      docTitle: 'Superintendent Dashboard'
    };
  }
  if (type === 'RC' || type === 'RECORD_CLERK') {
    return {
      userType: 'RC',
      dashboardTitle: 'Record Clerk / RC Dashboard',
      portalTitle: 'Record Clerk / RC Portal',
      avatarText: 'RC',
      profileName: 'Record Clerk',
      profileRole: 'Record Clerk Section',
      docTitle: 'Record Clerk / RC Dashboard'
    };
  }
  if (type === 'CMCHIS') {
    return {
      userType: 'CMCHIS',
      dashboardTitle: 'CMCHIS Dashboard',
      portalTitle: 'CMCHIS Portal',
      avatarText: 'CMCHIS',
      profileName: 'CMCHIS Section',
      profileRole: 'CMCHIS Scrutiny',
      docTitle: 'CMCHIS Dashboard'
    };
  }
  if (type === 'A1' || type === 'ASSISTANT_1' || type === 'ASSISTANT 1' || type === 'BILL_SECTION_1') {
    return {
      userType: 'A1',
      dashboardTitle: 'Assistant-1 Dashboard',
      portalTitle: 'Assistant-1 Portal',
      avatarText: 'A1',
      profileName: 'Assistant-1',
      profileRole: 'Bill Scrutiny (A1)',
      docTitle: 'Assistant-1 Dashboard'
    };
  }
  if (type === 'A2' || type === 'ASSISTANT_2' || type === 'ASSISTANT 2' || type === 'BILL_SECTION_2') {
    return {
      userType: 'A2',
      dashboardTitle: 'Assistant-2 Dashboard',
      portalTitle: 'Assistant-2 Portal',
      avatarText: 'A2',
      profileName: 'Assistant-2',
      profileRole: 'Bill Scrutiny (A2)',
      docTitle: 'Assistant-2 Dashboard'
    };
  }
  if (type === 'A3' || type === 'ASSISTANT_3' || type === 'ASSISTANT 3' || type === 'BILL_SECTION_3') {
    return {
      userType: 'A3',
      dashboardTitle: 'Assistant-3 Dashboard',
      portalTitle: 'Assistant-3 Portal',
      avatarText: 'A3',
      profileName: 'Assistant-3',
      profileRole: 'Bill Scrutiny (A3)',
      docTitle: 'Assistant-3 Dashboard'
    };
  }
  if (type === 'ASST' || type === 'ASSISTANT') {
    return {
      userType: 'A1',
      dashboardTitle: 'Assistant-1 Dashboard',
      portalTitle: 'Assistant-1 Portal',
      avatarText: 'A1',
      profileName: 'Assistant-1',
      profileRole: 'Bill Scrutiny (A1)',
      docTitle: 'Assistant-1 Dashboard'
    };
  }

  return {
    userType: type || 'RESOLVING',
    dashboardTitle: type ? `${type} Dashboard` : 'Dashboard',
    portalTitle: type ? `${type} Portal` : 'Portal',
    avatarText: (type || 'U').substring(0, 2).toUpperCase(),
    profileName: name || type || 'User',
    profileRole: `${type} Section`,
    docTitle: type ? `${type} Dashboard` : 'Dashboard'
  };
};

const getAutoOperatingDate = (fallbackBill = null) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};


const FILTER_COLUMNS = [
  'Bill Reg No',
  'Received Date',
  'Company Name',
  'Address',
  'Invoice No',
  'Invoice Date',
  'Amount',
  'Supply Order No',
  'Sub Head',
  'Detail Head',
  'Payment Status',
  'Paid Date',
  'Cheque/Token No'
];

const getBillYear = (receivedDate, invoiceDate, regNo) => {
  if (receivedDate) {
    const str = String(receivedDate).trim();
    if (/^\d{4}-/.test(str)) return str.substring(0, 4);
    if (/-|\//.test(str)) {
      const parts = str.split(/[-/]/);
      if (parts[2] && parts[2].length === 4) return parts[2];
      if (parts[0] && parts[0].length === 4) return parts[0];
    }
  }
  if (invoiceDate) {
    const str = String(invoiceDate).trim();
    if (/^\d{4}-/.test(str)) return str.substring(0, 4);
    if (/-|\//.test(str)) {
      const parts = str.split(/[-/]/);
      if (parts[2] && parts[2].length === 4) return parts[2];
      if (parts[0] && parts[0].length === 4) return parts[0];
    }
  }
  if (regNo && String(regNo).includes('-')) {
    const yearPart = String(regNo).split('-')[0].trim();
    if (/^\d{4}$/.test(yearPart)) return yearPart;
  }
  return String(new Date().getFullYear());
};

const getNumericSeq = (regNo) => {
  if (!regNo) return 0;
  let str = String(regNo).trim();
  const parts = str.split(/[-/\s]+/).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i].replace(/\D/g, '');
    if (p && !/^\d{4}$/.test(p)) {
      let num = parseInt(p, 10);
      if (!isNaN(num)) {
        if (num > 1000000) num -= 1000000;
        return num;
      }
    }
  }
  return 0;
};

const formatBillRegisterNo = (regNo, receivedDate, invoiceDate, fallbackId) => {
  const year = getBillYear(receivedDate, invoiceDate, regNo);
  if (!regNo) {
    return fallbackId != null ? `${year}-${fallbackId}` : '—';
  }
  let str = String(regNo).trim();
  const parts = str.split(/[-/\s]+/).filter(Boolean);
  
  let seq = null;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i].replace(/\D/g, '');
    if (p && p !== String(year)) {
      const val = parseInt(p, 10);
      if (!isNaN(val)) {
        seq = val;
        break;
      }
    }
  }
  
  if (seq != null && !isNaN(seq) && seq > 0) {
    if (seq > 1000000) seq -= 1000000;
    return `${year}-${seq}`;
  }
  
  if (fallbackId != null) {
    return `${year}-${fallbackId}`;
  }
  return `${year}-1`;
};

const getSubHead = (bill) => {
  if (!bill || !bill.supplyTo) return 'General';
  const val = bill.supplyTo.trim();
  if (val.includes('|')) {
    return val.split('|')[0].trim();
  }
  
  // Fallback / mapping for older bills:
  const pm = bill.paymentMode ? bill.paymentMode.trim().toUpperCase() : '';
  if (pm.includes('CEMONC') || val.toUpperCase().includes('CEMONC')) return 'CeMONC';
  if (pm.includes('TAEI') || val.toUpperCase().includes('TAEI')) return 'TAEI';
  if (pm.includes('SNCU') || val.toUpperCase().includes('SNCU')) return 'SNCU';
  if (pm.includes('CMCHIS') || val.toUpperCase().includes('CMCHIS')) return 'CMCHIS';
  if (pm === 'BMW' || val.toUpperCase() === 'BMW' || val.toUpperCase().includes('BIOMEDICAL')) return 'Biomedical Waste';
  
  return val || 'General';
};

const DEPT_MAP = {
  'GOT': 'General Operation Theater (GOT)',
  'OT': 'Operation Theater (OT)',
  'MINOR OT': 'Minor Operation Theater (Minor OT)',
  'LABOUR WARD': 'Labour Ward',
  'POSTNATAL WARD': 'Postnatal Ward',
  'ANTENATAL WARD': 'Antenatal Ward',
  'SNCU': 'Special Newborn Care Unit (SNCU)',
  'NICU': 'Neonatal Intensive Care Unit (NICU)',
  'PICU': 'Paediatric Intensive Care Unit (PICU)',
  'ICU': 'Intensive Care Unit (ICU)',
  'HDU': 'High Dependency Unit (HDU)',
  'DIALYSIS UNIT': 'Dialysis Unit',
  'EMERGENCY WARD': 'Emergency Ward',
  'CASUALTY': 'Casualty',
  'TRAUMA CARE UNIT': 'Trauma Care Unit',
  'MEDICAL WARD': 'Medical Ward',
  'SURGICAL WARD': 'Surgical Ward',
  'MALE WARD-I': 'Male Ward-I',
  'MALE WARD-II': 'Male Ward-II',
  'FEMALE WARD-I': 'Female Ward-I',
  'FEMALE WARD-II': 'Female Ward-II',
  'CHILDREN\'S WARD': 'Children\'s Ward',
  'PAEDIATRIC WARD': 'Paediatric Ward',
  'ORTHOPAEDIC WARD': 'Orthopaedic Ward',
  'EYE WARD': 'Eye Ward',
  'ENT WARD': 'ENT Ward',
  'DENTAL UNIT': 'Dental Unit',
  'BURNS WARD': 'Burns Ward',
  'ISOLATION WARD': 'Isolation Ward',
  'OBSERVATION WARD': 'Observation Ward',
  'PSYCHIATRY WARD': 'Psychiatry Ward',
  'TUBERCULOSIS WARD': 'Tuberculosis Ward',
  'BLOOD BANK': 'Blood Bank',
  'CLINICAL LABORATORY': 'Clinical Laboratory',
  'MICROBIOLOGY LABORATORY': 'Microbiology Laboratory',
  'BIOCHEMISTRY LABORATORY': 'Biochemistry Laboratory',
  'PATHOLOGY LABORATORY': 'Pathology Laboratory',
  'RADIOLOGY DEPARTMENT': 'Radiology Department',
  'X-RAY UNIT': 'X-Ray Unit',
  'CT SCAN UNIT': 'CT Scan Unit',
  'ULTRASOUND UNIT': 'Ultrasound Unit',
  'CSSD': 'Central Sterile Supply Department (CSSD)',
  'HOUSEKEEPING': 'Housekeeping',
  'LAUNDRY': 'Laundry',
  'KITCHEN': 'Kitchen',
  'MRD': 'Medical Records Department (MRD)',
  'RECEPTION': 'Reception / Registration',
  'STORES': 'Stores',
  'BIOMEDICAL': 'Biomedical Department',
  'ADMIN': 'Administrative Office',
  'ACCOUNTS': 'Accounts Section',
  'OPD': 'Outpatient Department (OPD)',
  'NCD': 'Non-Communicable Disease (NCD) Clinic'
};

const getCleanDetailHead = (val) => {
  if (!val) return '—';
  const clean = val.trim().toUpperCase();
  if (DEPT_MAP[clean]) return DEPT_MAP[clean];
  
  // If not found in map, find a partial match or return Sentence Case
  for (const [key, name] of Object.entries(DEPT_MAP)) {
    if (clean.includes(key) || key.includes(clean)) {
      return name;
    }
  }
  return val;
};

const getDetailHead = (bill) => {
  if (!bill || !bill.supplyTo) return '—';
  const val = bill.supplyTo.trim();
  if (val.includes('|')) {
    return val.split('|')[1].trim();
  }
  return getCleanDetailHead(val);
};

const AssistantDashboard = ({ isUnifiedView, unifiedType, onBackToDash }) => {
  const [bills, setBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [forwardedBills, setForwardedBills] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [activeTab, setActiveTab] = useState('tasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [isForwardingBulk, setIsForwardingBulk] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const [selectedGrossSectionFilter, setSelectedGrossSectionFilter] = useState('ALL');

  // Dynamic Real-time Calculation for Selected Bills Net Amount
  const selectedBillsSummary = useMemo(() => {
    const list = bills.filter(b => selectedBills.has(b.id));
    let netSum = 0;
    let isValid = true;
    for (const b of list) {
      const raw = (b.paidInvoiceAmount !== null && b.paidInvoiceAmount !== undefined && b.paidInvoiceAmount !== '') 
        ? b.paidInvoiceAmount 
        : b.amount;
      const parsed = parseFloat(raw);
      if (isNaN(parsed) || parsed < 0) {
        isValid = false;
      } else {
        netSum += parsed;
      }
    }
    return {
      count: list.length,
      netSum: isValid && !isNaN(netSum) ? parseFloat(netSum.toFixed(2)) : 0,
      formattedNetSum: isValid && !isNaN(netSum) && netSum > 0 ? netSum.toFixed(2) : '0.00',
      isValidNetSum: isValid && list.length > 0 && !isNaN(netSum) && netSum > 0
    };
  }, [bills, selectedBills]);
  
  // Edit modal state
  const [editingBill, setEditingBill] = useState(null);
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    pendingPaid: 'Pending',
    paymentMode: '',
    paidInvoiceAmount: '',
    billNetAmount: '',
    paidDate: getAutoOperatingDate(),
    paymentChequeTokenNo: ''
  });

  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, message: '', onConfirm: null, title: '' });
  const [showPendingReportModal, setShowPendingReportModal] = useState(false);
  const [rowTargetAssistants, setRowTargetAssistants] = useState({});
  const [bulkTargetAssistant, setBulkTargetAssistant] = useState('A1');

  // Company Approvals for JAO
  const [pendingCompanyApprovals, setPendingCompanyApprovals] = useState([]);
  const [companyApprovalLoading, setCompanyApprovalLoading] = useState(false);

  const fetchPendingCompanyApprovals = async () => {
    try {
      setCompanyApprovalLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/companies/approvals/pending`);
      if (res.ok) {
        const data = await res.json();
        setPendingCompanyApprovals(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error("Failed to fetch pending company approvals", e);
    } finally {
      setCompanyApprovalLoading(false);
    }
  };

  const handleApproveCompany = async (req) => {
    const confirmed = window.confirm(`Are you sure you want to approve company "${req.name}" and add it to the Company Master list?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/approvals/${req.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewedBy: (dashInfo && dashInfo.profileName) || 'JAO' })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert(`Company "${req.name}" approved and added to Company Master successfully!`);
        fetchPendingCompanyApprovals();
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'COMPANY_APPROVED', companyName: req.name });
          channel.close();
        } catch (e) {}
      } else {
        alert(data.message || 'Failed to approve company.');
      }
    } catch (e) {
      console.error(e);
      alert('Connection error while approving company.');
    }
  };

  const handleRejectCompany = async (req) => {
    const reason = window.prompt(`Enter reason for rejecting company "${req.name}":`);
    if (reason === null) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/approvals/${req.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewedBy: (dashInfo && dashInfo.profileName) || 'JAO', remarks: reason })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert(`Company request for "${req.name}" rejected.`);
        fetchPendingCompanyApprovals();
      } else {
        alert(data.message || 'Failed to reject company.');
      }
    } catch (e) {
      console.error(e);
      alert('Connection error while rejecting company.');
    }
  };

  // Recycle Bin / Deleted Bills State & Handlers
  const [deletedBills, setDeletedBills] = useState([]);
  const [deletedBillsLoading, setDeletedBillsLoading] = useState(false);
  const [deletedBillsSearch, setDeletedBillsSearch] = useState('');
  const [viewingDeletedBill, setViewingDeletedBill] = useState(null);
  const [deletedBillsStats, setDeletedBillsStats] = useState({ count: 0, totalAmount: 0 });

  const fetchDeletedBills = async () => {
    try {
      setDeletedBillsLoading(true);
      const [listRes, statsRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/deleted-bills`),
        fetch(`${API_BASE_URL}/api/deleted-bills/stats`)
      ]);

      if (listRes.status === 'fulfilled' && listRes.value.ok) {
        const data = await listRes.value.json();
        const billsList = Array.isArray(data) ? data : (data?.deletedBills || []);
        setDeletedBills(billsList);
        setDeletedBillsCount(billsList.length);
      }

      if (statsRes.status === 'fulfilled' && statsRes.value.ok) {
        const statsData = await statsRes.value.json();
        if (statsData) {
          setDeletedBillsStats({
            count: statsData.count || 0,
            totalAmount: statsData.totalAmount || 0
          });
        }
      }
    } catch (e) {
      console.error("Failed to fetch deleted bills", e);
    } finally {
      setDeletedBillsLoading(false);
    }
  };

  const handleRestoreDeletedBill = async (id) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore/${id}`, {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessModal({ isOpen: true, message: data.message || 'Bill restored successfully to active workflow!' });
        fetchDeletedBills();
        fetchBills();
      } else {
        alert(data.message || 'Failed to restore bill.');
      }
    } catch (e) {
      alert('Error restoring bill.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkRestoreDeletedBills = async () => {
    if (selectedBills.size === 0) {
      alert('Please select at least one bill to restore.');
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.from(selectedBills))
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessModal({ isOpen: true, message: data.message || 'Selected bills restored successfully!' });
        setSelectedBills(new Set());
        fetchDeletedBills();
        fetchBills();
      } else {
        alert(data.message || 'Failed to restore selected bills.');
      }
    } catch (e) {
      alert('Error restoring selected bills.');
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreAllDeletedBills = async () => {
    if (deletedBills.length === 0) {
      alert('No deleted bills to restore.');
      return;
    }
    const confirmed = window.confirm(`Restore ALL ${deletedBills.length} deleted bills back to active workflow?`);
    if (!confirmed) return;

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore-all`, {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessModal({ isOpen: true, message: data.message || 'All deleted bills restored successfully!' });
        setSelectedBills(new Set());
        fetchDeletedBills();
        fetchBills();
      } else {
        alert(data.message || 'Failed to restore all bills.');
      }
    } catch (e) {
      alert('Error restoring all bills.');
    } finally {
      setLoading(false);
    }
  };

  const handlePushBackDeletedBill = async (delBill, targetStage = 'BILLING_ENTRY', reason = '') => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/push-back/${delBill.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStage, reason: reason || `Pushed back from JAO Recycle Bin to ${targetStage}` })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `Bill pushed back to ${targetStage} successfully!` });
        if (viewingDeletedBill) setViewingDeletedBill(null);
        fetchDeletedBills();
        fetchBills();
      } else {
        alert(data.message || 'Failed to push back bill.');
      }
    } catch (e) {
      alert('Error pushing back bill.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkPushBackDeletedBills = async (targetStage = 'BILLING_ENTRY') => {
    if (selectedBills.size === 0) {
      alert('Please select at least one bill to push back.');
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-push-back`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedBills),
          targetStage,
          reason: `Bulk pushed back from JAO Recycle Bin to ${targetStage}`
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `Selected bills pushed back to ${targetStage} successfully!` });
        setSelectedBills(new Set());
        fetchDeletedBills();
        fetchBills();
      } else {
        alert(data.message || 'Failed to push back selected bills.');
      }
    } catch (e) {
      alert('Error pushing back bills.');
    } finally {
      setLoading(false);
    }
  };

  const handlePermanentDeleteDeletedBill = async (id) => {
    const confirmed = window.confirm('Permanently purge this bill from archive? This action CANNOT be undone.');
    if (!confirmed) return;

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessModal({ isOpen: true, message: 'Bill permanently purged from archive.' });
        if (viewingDeletedBill) setViewingDeletedBill(null);
        fetchDeletedBills();
      } else {
        alert('Failed to delete bill permanently.');
      }
    } catch (e) {
      alert('Error deleting bill.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkPermanentDeleteDeletedBills = async () => {
    if (selectedBills.size === 0) {
      alert('Please select at least one bill to delete permanently.');
      return;
    }
    const confirmed = window.confirm(`Permanently purge ${selectedBills.size} selected bill(s) from archive? This CANNOT be undone.`);
    if (!confirmed) return;

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-permanent-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.from(selectedBills))
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessModal({ isOpen: true, message: 'Selected bills permanently purged.' });
        setSelectedBills(new Set());
        fetchDeletedBills();
      } else {
        alert('Failed to purge selected bills.');
      }
    } catch (e) {
      alert('Error deleting selected bills.');
    } finally {
      setLoading(false);
    }
  };

  const handlePermanentDeleteAllDeletedBills = async () => {
    if (deletedBills.length === 0) {
      alert('Recycle Bin is already empty.');
      return;
    }
    const confirmed = window.confirm(`Permanently EMPTY Recycle Bin (${deletedBills.length} bills)? ALL deleted bills will be permanently purged and reset to 0.`);
    if (!confirmed) return;

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-permanent-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deletedBills.map(b => b.id))
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessModal({ isOpen: true, message: 'Recycle Bin completely emptied and reset to 0.' });
        setSelectedBills(new Set());
        fetchDeletedBills();
      } else {
        alert('Failed to empty recycle bin.');
      }
    } catch (e) {
      alert('Error emptying recycle bin.');
    } finally {
      setLoading(false);
    }
  };

  const [modalError, setModalError] = useState('');
  const [pushbackModal, setPushbackModal] = useState({
    isOpen: false,
    selectedDashboards: new Set(['A1']),
    reason: 'Returned for correction',
    isSubmitting: false,
    error: ''
  });

  const navigate = useNavigate();

  // Synchronously resolve user type from URL / LocalStorage / JWT Token without ANY wrong fallback
  const resolvedType = useMemo(() => {
    if (isUnifiedView && unifiedType) {
      let ut = unifiedType;
      if (ut === 'A4' || ut === 'ASSISTANT_4' || ut === 'Assistant-4') return 'CMCHIS';
      return ut;
    }
    let st = localStorage.getItem('assistantType') || localStorage.getItem('assistantRole');
    if (st === 'A4' || st === 'ASSISTANT_4' || st === 'Assistant-4') return 'CMCHIS';
    if (st) return st;
    const token = localStorage.getItem('jwtToken') || localStorage.getItem('assistantToken');
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(decodeURIComponent(
          window.atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
        ));
        if (payload.assistantRole) {
          let ar = payload.assistantRole;
          if (ar === 'A4' || ar === 'ASSISTANT_4' || ar === 'Assistant-4') return 'CMCHIS';
          return ar;
        }
        if (payload.sub) {
          const sub = payload.sub.toLowerCase();
          if (sub.includes('jao')) return 'JAO';
          if (sub.includes('superintendent') || sub.includes('os')) return 'OS';
          if (sub.includes('rcbilling') || sub.includes('rc')) return 'RC';
          if (sub.includes('cmchis') || sub.includes('a4')) return 'CMCHIS';
          if (sub.includes('assistant1') || sub.includes('a1')) return 'A1';
          if (sub.includes('assistant2') || sub.includes('a2')) return 'A2';
          if (sub.includes('assistant3') || sub.includes('a3')) return 'A3';
        }
      } catch (e) {}
    }
    return null;
  }, [isUnifiedView, unifiedType]);

  const assistantType = resolvedType || 'RESOLVING';
  const assistantName = isUnifiedView ? unifiedType : (localStorage.getItem('assistantName') || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || '');
  const dashInfo = getAssistantDashboardInfo(assistantType, assistantName);

  const [pipelineStats, setPipelineStats] = useState({
    summary: { totalPending: 0, totalAmount: 0, totalPaid: 0, totalPaidAmount: 0 },
    billingEntry: { pending: 0, amount: 0 },
    so1: { pending: 0, amount: 0 },
    so2: { pending: 0, amount: 0 },
    so3: { pending: 0, amount: 0 },
    so4: { pending: 0, amount: 0 },
    so5: { pending: 0, amount: 0 },
    rc: { pending: 0, amount: 0 },
    asst: { pending: 0, completed: 0 },
    os: { pending: 0, completed: 0 },
    jao: { pending: 0, completed: 0 }
  });
  const [deletedBillsCount, setDeletedBillsCount] = useState(0);

  const sectionMetrics = useMemo(() => {
    const getStats = (asstKeys) => {
      const keys = Array.isArray(asstKeys) ? asstKeys : [asstKeys];
      const list = (allBills || []).filter(b => 
        keys.includes(b.assistantTypeSource) || 
        keys.includes(b.sourceAssistant) || 
        keys.includes(b.currentStage) ||
        keys.includes(b.assignedAssistant)
      );
      const count = list.length;
      const amount = list.reduce((sum, b) => sum + (parseFloat(b.paidInvoiceAmount || b.amount) || 0), 0);
      return { count, amount };
    };

    return {
      b1: getStats(['A1', 'B1', 'BILL_SECTION_1', 'ASSISTANT_1']),
      b2: getStats(['A2', 'B2', 'BILL_SECTION_2', 'ASSISTANT_2']),
      cmchis: getStats(['CMCHIS', 'A3', 'A4', 'ASSISTANT_3', 'ASSISTANT_4']),
      os: getStats(['OS', 'OS_VERIFIER', 'SD', 'DO'])
    };
  }, [allBills]);

  const getAssistantWiseStats = (asstKey) => {
    const asstPending = bills.filter(b => b.assistantTypeSource === asstKey || b.sourceAssistant === asstKey);
    const pendingCount = asstPending.length;
    const pendingSum = asstPending.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

    const asstForwarded = forwardedBills.filter(b => b.assistantTypeSource === asstKey || b.sourceAssistant === asstKey);
    const forwardedCount = asstForwarded.length;
    const forwardedSum = asstForwarded.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

    const asstPaid = paidBills.filter(b => b.assistantTypeSource === asstKey || b.sourceAssistant === asstKey);
    const paidCount = asstPaid.length;
    const paidSum = asstPaid.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

    return { pendingCount, pendingSum, forwardedCount, forwardedSum, paidCount, paidSum };
  };

  useEffect(() => {
    if (!resolvedType) {
      navigate('/');
      return;
    }
    document.title = dashInfo.docTitle;
    fetchBills();
  }, [resolvedType, dashInfo.docTitle, navigate]);

  const fetchBills = async () => {
    setLoading(true);
    setError(''); // Clear any previous error state
    try {
      const typeToFetch = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
      // Use the detailed assistant tables API
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${typeToFetch}`);
      if (response.ok) {
        const rawData = await response.json();
        let cleanData = Array.isArray(rawData) ? rawData : (rawData.content || []);

        if (['OS', 'OS_VERIFIER', 'SD', 'DO', 'JAO', 'JAO_APPROVER'].includes(typeToFetch)) {
          const purgedLegacyRegs = new Set([
            '2025-4034', '2025-4033', '2026-449', '2026-288', '2025-28', '2025-5045', '2025-5044',
            '2025-39', '2025-40', '2025-13', '2025-14', '2025-23', '2025-25', '2025-32',
            '2025-33', '2025-17', '2025-18', '2025-19', '2025-20', '2025-3038', '2025-4043',
            '2025-4042', '2025-4031', '2025-3045', '2025-4041', '2025-4032', '2025-4030',
            '2025-4029', '2025-4028', '2025-4027', '2025-11', '2025-12', '2025-24'
          ]);
          let deletedStorage = new Set();
          try {
            deletedStorage = new Set(JSON.parse(localStorage.getItem('ghvdm_deleted_regs') || '[]'));
          } catch (e) {
            deletedStorage = new Set();
          }
          cleanData = cleanData.filter(b => {
            if (purgedLegacyRegs.has(b.billRegisterNo) || deletedStorage.has(b.billRegisterNo) || deletedStorage.has(String(b.id))) {
              return false;
            }
            return true;
          });
        }
        
        // Filter out Paid / Closed bills and bills forwarded away from this stage
        const pendingOnly = cleanData.filter(b => {
          const isPaid = b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED';
          if (isPaid) return false;

          if (typeToFetch === 'RC') {
            const rcForwarded = b.status && (b.status.startsWith('FORWARDED_TO_A') || b.status === 'FORWARDED_TO_DISTRIBUTE' || b.status === 'FORWARDED_TO_JAO');
            return !rcForwarded;
          } else if (['A1', 'A2', 'A3', 'A4', 'ASST'].includes(typeToFetch)) {
            const asstForwarded = b.status === 'FORWARDED_TO_DISTRIBUTE' || b.status === 'FORWARDED_TO_JAO';
            return !asstForwarded;
          } else if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(typeToFetch)) {
            const osForwarded = b.status === 'FORWARDED_TO_JAO';
            return !osForwarded;
          } else if (['JAO', 'JAO_APPROVER'].includes(typeToFetch)) {
            return true;
          }
          return true;
        });

        const paidOnly = cleanData.filter(b => 
          b.status === 'PAID_CLOSED' || 
          b.pendingPaid === 'Paid' || 
          b.pendingPaid === 'paid'
        );

        const forwardedOnly = cleanData.filter(b => 
          b.status === 'FORWARDED_TO_JAO' && 
          b.status !== 'PAID_CLOSED' && 
          b.pendingPaid !== 'Paid' && 
          b.pendingPaid !== 'paid'
        );

        // Fetch pipeline stats for JAO overview
        try {
          fetch(`${API_BASE_URL}/api/bills/workflow/pipeline-stats`)
            .then(r => r.json())
            .then(stats => {
              if (stats && stats.summary) {
                setPipelineStats(stats);
              }
            }).catch(() => {});
          
          fetch(`${API_BASE_URL}/api/deleted-bills/count`)
            .then(r => r.json())
            .then(cnt => {
              if (typeof cnt === 'number') setDeletedBillsCount(cnt);
              else if (cnt && cnt.count) setDeletedBillsCount(cnt.count);
            }).catch(() => {});

          fetchDeletedBills();

          if (['JAO', 'JAO_APPROVER'].includes(typeToFetch)) {
            fetchPendingCompanyApprovals();
          }
        } catch (ignored) {}

        setBills(pendingOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setPaidBills(paidOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setForwardedBills(forwardedOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setAllBills(cleanData.sort((a, b) => (b.id || 0) - (a.id || 0)));
      } else {
        setError('Failed to load assigned tasks.');
      }
    } catch (err) {
      setError('Connection error loading bills.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/');
  };

  const handleDownloadInvoice = (id) => {
    window.open(`${API_BASE_URL}/api/assistant-tables/${assistantType}/download/${id}`, '_blank');
  };

  const handleDownloadSupplyOrder = (id) => {
    window.open(`${API_BASE_URL}/api/assistant-tables/${assistantType}/download-supply-order/${id}`, '_blank');
  };

      const validateMandatoryPaymentFields = () => {
    if (!editForm.paymentMode || editForm.paymentMode.trim() === '') {
      setModalError('Payment Mode is mandatory. Please select a Payment Mode.');
      return false;
    }
    
    // Strict Net Amount Validation: Must be a valid numeric value (> 0)
    const rawNet = editForm.paidInvoiceAmount;
    const parsedNet = parseFloat(rawNet);
    if (rawNet === '' || rawNet === null || rawNet === undefined || isNaN(parsedNet) || parsedNet <= 0) {
      setModalError('Calculated Net Amount Total is invalid. Please select valid bills with numeric amounts.');
      return false;
    }

    // Auto-populate operating date seamlessly without throwing error
    if (!editForm.paidDate || editForm.paidDate.trim() === '') {
      editForm.paidDate = getAutoOperatingDate();
    }

    if (!editForm.paymentChequeTokenNo || editForm.paymentChequeTokenNo.trim() === '') {
      setModalError('Payment Cheque / Token No is mandatory. Please enter Payment Cheque / Token No.');
      return false;
    }

    // Gross Amount is 100% independent - ANY numeric value is accepted, never compared with Net Amount to reject!
    setModalError('');
    return true;
  };

  const openEditModal = (bill) => {
    setEditingBill(bill);
    setModalError('');
    const defaultAmt = (bill.amount !== null && bill.amount !== undefined) ? bill.amount.toString() : '';
    setEditForm({
      pendingPaid: bill.pendingPaid || 'Pending',
      paymentMode: bill.paymentMode || '',
      paidInvoiceAmount: (bill.paidInvoiceAmount !== null && bill.paidInvoiceAmount !== undefined && bill.paidInvoiceAmount !== '') ? bill.paidInvoiceAmount : defaultAmt,
      billNetAmount: (bill.billNetAmount !== null && bill.billNetAmount !== undefined && bill.billNetAmount !== '') ? bill.billNetAmount : defaultAmt,
      paidDate: bill.paidDate || getAutoOperatingDate(bill),
      paymentChequeTokenNo: bill.paymentChequeTokenNo || ''
    });
  };

  const handleEditSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!validateMandatoryPaymentFields()) return false;
    try {
      const currentBill = editingBill;
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${editingBill.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      if (response.ok) {
        setEditingBill(null);
        setModalError('');
        // Automatically proceed to forward for Verifier -> Approval!
        await handleStageForward(currentBill, true);
        return true;
      } else {
        setModalError('Failed to update payment details');
        return false;
      }
    } catch (error) {
      setModalError('Error updating payment details');
      return false;
    }
  };

  const handleExportExcel = () => {
    const dataToExport = filteredBills.map((b, i) => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
      return {
        'Sl.No': i + 1,
        'Bill Reg No': b.billRegisterNo,
        'Status': b.status === 'REJECTED' 
          ? 'REJECTED' 
          : b.status === 'FORWARDED_TO_DISTRIBUTE' 
            ? 'Forwarded to DO' 
            : (b.paymentMode || b.paymentChequeTokenNo || b.paidDate) 
              ? 'Ready to Forward' 
              : 'Pending Update',
        'Received Date': b.receivedDate || '-',
        'Company Name': (parts[0] || '').substring(0, 20),
        'Address': parts.length > 1 ? parts.slice(1).join(', ') : '-',
        'Invoice No': b.invoiceNo || '-',
        'Invoice Date': b.invoiceDate || '-',
        'Amount': b.amount || 0,
        'Supply Order No': b.supplyOrderNo || '-',
        'Supply Order Date': b.supplyOrderDate || '-',
        'Sub Head': getSubHead(b),
        'Detail Head': getDetailHead(b),
        'Stock Book': b.stockBookName || '-',
        'Page No': b.stockBookPageNo || '-',
        'Payment Status': b.pendingPaid || 'Pending',
        'Payment Mode': b.paymentMode || '-',
        'Paid Invoice Amount': b.paidInvoiceAmount || '-',
        'Bill Net Amount': b.billNetAmount || '-',
        'Paid Date': b.paidDate || '-',
        'Cheque/Token No': b.paymentChequeTokenNo || '-'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Assistant_${assistantType}_Bills`);
    XLSX.writeFile(workbook, `Assistant_${assistantType}_Bills_Report.xlsx`);
  };

  const calculatePendingDays = (receivedDateStr) => {
    if (!receivedDateStr) return '-';
    try {
      const recDate = new Date(receivedDateStr);
      const today = new Date();
      recDate.setHours(0, 0, 0, 0);
      today.setHours(0, 0, 0, 0);
      const diffTime = today.getTime() - recDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 ? `${diffDays} days` : '0 days';
    } catch (e) {
      return '-';
    }
  };

  const getAssistantLabel = (type) => {
    if (type === 'RC') return 'Record Clerk';
    if (type === 'ASST') return 'Assistant';
    if (type === 'OS') return 'Office Superintendent (Verifier)';
    if (type === 'JAO') return 'JAO (Approver)';
    if (type === 'MO') return 'Bill Section Officer – BSO (Way-1 Final)';
    if (type === 'A1') return 'B1';
    if (type === 'A2') return 'B2';
    if (type === 'A3') return 'B3(CMCHIS)';
    if (type === 'A4') return 'Accountant';
    return type || 'Officer';
  };

  const getDescriptiveStatus = (bill) => {
    const assistantLabel = getAssistantLabel(assistantType);
    const pendingDays = calculatePendingDays(bill.receivedDate);
    const purpose = assistantType === 'A4' ? 'Payment Processing & Accounting' : 'Verification & Entry';
    return `Pending with ${assistantLabel} for ${purpose} (${pendingDays})`;
  };

  const loadLogoImg = (url) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  };

  const exportAssistantBillsPDF = (aBills, label, code, tnLogoImg, hospitalLogoImg) => {
    try {
      if (!aBills || aBills.length === 0) {
        alert("No bills available to export.");
        return;
      }

      // Helper to format date as DD/MM/YYYY
      const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(dateStr)) {
          return dateStr.replace(/-/g, '/');
        }
        try {
          const d = new Date(dateStr);
          if (isNaN(d.getTime())) return dateStr;
          const dd = String(d.getDate()).padStart(2, '0');
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const yyyy = d.getFullYear();
          return `${dd}/${mm}/${yyyy}`;
        } catch (e) {
          return dateStr;
        }
      };

      const getValidDate = (dateStr) => {
        if (!dateStr) return null;
        if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(dateStr)) {
          const parts = dateStr.split(/[-/]/);
          return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? null : d;
      };

      const getSectionName = (code, label) => {
        const cleanLabel = label ? label.replace(/[^a-zA-Z0-9\s_]/g, '').trim() : 'Pending';
        if (code === 'do-billing') return 'Billing_to_DO_to_SO_Pending';
        if (code === 'do-so-1') return 'SO_1_to_DO_to_Asst_Pending';
        if (code === 'do-so-2') return 'SO_2_to_DO_to_Asst_Pending';
        if (code === 'do-so-3') return 'SO_3_to_DO_to_Asst_Pending';
        if (code === 'do-so-4') return 'SO_4_to_DO_to_Asst_Pending';
        if (code === 'do-so-5') return 'SO_5_to_DO_to_Asst_Pending';
        if (code === 'do-ast-1') return 'Assistant_1__B1__Pending';
        if (code === 'do-ast-2') return 'Assistant_2__B2__Pending';
        if (code === 'do-ast-3') return 'Assistant_3__B3__Pending';
        if (code === 'do-ast-4') return 'Accountant__A4__Pending';
        if (code === 'ast-1') return 'Assistant_1__B1__Pending';
        if (code === 'ast-2') return 'Assistant_2__B2__Pending';
        if (code === 'ast-3') return 'Assistant_3__B3__Pending';
        if (code === 'ast-4') return 'Accountant__A4__Pending';
        if (code === 'so-1') return 'SO_1_Pending';
        if (code === 'so-2') return 'SO_2_Pending';
        if (code === 'so-3') return 'SO_3_Pending';
        if (code === 'so-4') return 'SO_4_Pending';
        if (code === 'so-5') return 'SO_5_Pending';
        return cleanLabel.replace(/\s+/g, '_');
      };

      const getParticularsDescription = (supplyTo) => {
        if (!supplyTo) return 'Supply of Medical Consumables';
        const clean = supplyTo.trim();
        let dept = clean;
        if (clean.includes('|')) {
          dept = clean.split('|')[1].trim();
        }
        
        const mapping = {
          'GOT': 'General Operation Theater (GOT)',
          'General Operation Theater': 'General Operation Theater (GOT)',
          'General Operation Theater (GOT)': 'General Operation Theater (GOT)',
          'OT': 'Operation Theater (OT)',
          'Operation Theater': 'Operation Theater (OT)',
          'Operation Theater (OT)': 'Operation Theater (OT)',
          'Minor OT': 'Minor Operation Theater (Minor OT)',
          'Minor Operation Theater (Minor OT)': 'Minor Operation Theater (Minor OT)',
          'Labour Ward': 'Labour Ward',
          'Postnatal Ward': 'Postnatal Ward',
          'Antenatal Ward': 'Antenatal Ward',
          'SNCU': 'Special Newborn Care Unit (SNCU)',
          'Special Newborn Care Unit (SNCU)': 'Special Newborn Care Unit (SNCU)',
          'NICU': 'Neonatal Intensive Care Unit (NICU)',
          'Neonatal Intensive Care Unit (NICU)': 'Neonatal Intensive Care Unit (NICU)',
          'PICU': 'Paediatric Intensive Care Unit (PICU)',
          'Paediatric Intensive Care Unit (PICU)': 'Paediatric Intensive Care Unit (PICU)',
          'ICU': 'Intensive Care Unit (ICU)',
          'Intensive Care Unit (ICU)': 'Intensive Care Unit (ICU)',
          'HDU': 'High Dependency Unit (HDU)',
          'High Dependency Unit (HDU)': 'High Dependency Unit (HDU)',
          'Dialysis Unit': 'Dialysis Unit',
          'Dialysis Unit (HD Unit)': 'Dialysis Unit (HD Unit)',
          'Emergency Ward': 'Emergency Ward',
          'Casualty': 'Casualty',
          'Casualty / Emergency': 'Casualty / Emergency',
          'Trauma Care Unit': 'Trauma Care Unit',
          'Medical Ward': 'Medical Ward',
          'Surgical Ward': 'Surgical Ward',
          'Male Ward-I': 'Male Ward-I',
          'Male Ward-II': 'Male Ward-II',
          'Female Ward-I': 'Female Ward-I',
          'Female Ward-II': 'Female Ward-II',
          'Children\'s Ward': 'Children\'s Ward',
          'Paediatric Ward': 'Paediatric Ward',
          'Orthopaedic Ward': 'Orthopaedic Ward',
          'Eye Ward': 'Eye Ward',
          'ENT Ward': 'ENT Ward',
          'Dental Unit': 'Dental Unit',
          'Burns Ward': 'Burns Ward',
          'Isolation Ward': 'Isolation Ward',
          'Observation Ward': 'Observation Ward',
          'Psychiatry Ward': 'Psychiatry Ward',
          'Tuberculosis Ward': 'Tuberculosis Ward',
          'Blood Bank': 'Blood Bank',
          'Clinical Laboratory': 'Clinical Laboratory',
          'Microbiology Laboratory': 'Microbiology Laboratory',
          'Biochemistry Laboratory': 'Biochemistry Laboratory',
          'Pathology Laboratory': 'Pathology Laboratory',
          'Radiology Department': 'Radiology Department',
          'X-Ray Unit': 'X-Ray Unit',
          'CT Scan Unit': 'CT Scan Unit',
          'Ultrasound Unit': 'Ultrasound Unit',
          'Central Sterile Supply Department (CSSD)': 'Central Sterile Supply Department (CSSD)',
          'Housekeeping': 'Housekeeping',
          'Laundry': 'Laundry',
          'Kitchen': 'Kitchen',
          'Medical Records Department (MRD)': 'Medical Records Department (MRD)',
          'Reception / Registration': 'Reception / Registration',
          'Stores': 'Stores',
          'Pharmacy': 'Pharmacy',
          'Physiotherapy Unit': 'Physiotherapy Unit'
        };

        const matchedDept = mapping[dept] || dept;

        if (matchedDept.toLowerCase().includes('theater') || matchedDept.toLowerCase().includes('theatre')) {
          return `Supply of Surgical Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('dialysis')) {
          return `Supply of Dialysis Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('ward')) {
          return `Supply of Medical Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('pharmacy')) {
          return `Supply of Medicines to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('laboratory') || matchedDept.toLowerCase().includes('lab')) {
          return `Supply of Laboratory Reagents and Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('office') || matchedDept.toLowerCase().includes('accounts') || matchedDept.toLowerCase().includes('section')) {
          return `Supply of Office Stationery and Registers to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('housekeeping') || matchedDept.toLowerCase().includes('laundry')) {
          return `Supply of Cleaning Consumables to ${matchedDept}`;
        }
        return `Supply of Medical Consumables to ${matchedDept}`;
      };

      const getPendingDaysStr = (invoiceDateStr) => {
        if (!invoiceDateStr) return '-';
        try {
          let invDate;
          if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(invoiceDateStr)) {
            const parts = invoiceDateStr.split(/[-/]/);
            invDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
          } else {
            invDate = new Date(invoiceDateStr);
          }
          if (isNaN(invDate.getTime())) return '-';
          const today = new Date();
          invDate.setHours(0, 0, 0, 0);
          today.setHours(0, 0, 0, 0);
          const diffTime = today.getTime() - invDate.getTime();
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
          return diffDays >= 0 ? `${diffDays}d` : '0d';
        } catch (e) {
          return '-';
        }
      };

      // ── Sorting Bills ───────────────────────────────────────────────────────
      const sortedBills = [...aBills].sort((a, b) => {
        const partsA = a.companyNameAndAddress ? a.companyNameAndAddress.split(', ') : [''];
        const compA = (partsA[0] || '').toUpperCase();
        const partsB = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
        const compB = (partsB[0] || '').toUpperCase();
        
        if (compA !== compB) {
          return compA.localeCompare(compB);
        }
        
        const dateA = getValidDate(a.invoiceDate) || new Date(0);
        const dateB = getValidDate(b.invoiceDate) || new Date(0);
        if (dateA.getTime() !== dateB.getTime()) {
          return dateA.getTime() - dateB.getTime();
        }
        
        const brA = a.billRegisterNo || '';
        const brB = b.billRegisterNo || '';
        return brA.localeCompare(brB, undefined, {numeric: true});
      });

      // ── Grouping Bills by Company ───────────────────────────────────────────
      const companies = [];
      const companyMap = new Map();
      
      sortedBills.forEach(b => {
        const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
        const compName = parts[0] || 'Unknown Company';
        
        if (!companyMap.has(compName)) {
          const compObj = {
            name: compName,
            totalAmount: 0,
            oldestDate: b.invoiceDate || b.receivedDate || '',
            latestDate: b.invoiceDate || b.receivedDate || '',
            bills: []
          };
          companyMap.set(compName, compObj);
          companies.push(compObj);
        }
        
        const compObj = companyMap.get(compName);
        compObj.bills.push(b);
        compObj.totalAmount += parseFloat(b.amount || 0);
        
        const currDateStr = b.invoiceDate || b.receivedDate || '';
        const currDate = getValidDate(currDateStr);
        if (currDate) {
          const oldest = getValidDate(compObj.oldestDate);
          if (!oldest || currDate < oldest) {
            compObj.oldestDate = currDateStr;
          }
          const latest = getValidDate(compObj.latestDate);
          if (!latest || currDate > latest) {
            compObj.latestDate = currDateStr;
          }
        }
      });
      
      companies.sort((a, b) => a.name.localeCompare(b.name));
      const grandTotal = companies.reduce((sum, c) => sum + c.totalAmount, 0);

      // Find overall oldest and latest dates
      let overallOldest = null;
      let overallLatest = null;
      aBills.forEach(b => {
        const currDate = getValidDate(b.invoiceDate);
        if (currDate) {
          if (!overallOldest || currDate < overallOldest) overallOldest = currDate;
          if (!overallLatest || currDate > overallLatest) overallLatest = currDate;
        }
      });
      const oldestStr = overallOldest ? formatDate(overallOldest) : '-';
      const latestStr = overallLatest ? formatDate(overallLatest) : '-';

      // ── Create jsPDF Document ────────────────────────────────────────────────
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.addFileToVFS('Roboto-Regular.ttf', RobotoRegular);
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'italic');
      doc.setFont('Roboto');
      const todayFormatted = formatDate(new Date());
      const sectionName = getSectionName(code, label);
      const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

      // ── First Page: Report Header Double-Border Banner ───────────────────────
      doc.setDrawColor(15, 23, 42); // dark blue
      doc.setLineWidth(0.4);
      doc.rect(14, 8, 182, 20); // main box
      doc.rect(14.5, 8.5, 181, 19); // inner nested box for double border look!

      // Add Logos if loaded successfully
      if (hospitalLogoImg) {
        doc.addImage(hospitalLogoImg, 'JPEG', 16, 10.5, 15, 15);
      }

      doc.setFontSize(13);
      doc.setFont("Roboto", "bold");
      doc.setTextColor(30, 58, 138); // Navy blue
      doc.text("GOVERNMENT HOSPITAL VIRUDHACHALAM", 105, 16, { align: 'center' });
      
      doc.setFontSize(11);
      doc.setTextColor(185, 28, 28); // Dark red
      doc.text("PENDING BILLS REPORT", 105, 22, { align: 'center' });

      // Metadata Table Box below top banner
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.35);
      doc.rect(14, 30, 182, 16);

      doc.setFont("Roboto", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      
      // Column 1
      doc.text("Section", 17, 34.5);
      doc.text("Report Date", 17, 39.5);
      doc.text("Total Pending Bills", 17, 44.5);
      
      doc.setFont("Roboto", "normal");
      doc.text(`: ${sectionName}`, 52, 34.5);
      doc.text(`: ${todayFormatted}`, 52, 39.5);
      doc.text(`: ${aBills.length}`, 52, 44.5);
      
      // Column 2
      doc.setFont("Roboto", "bold");
      doc.text("Report Time", 115, 34.5);
      doc.text("Printed By", 115, 39.5);
      doc.text("Total Companies", 115, 44.5);
      
      doc.setFont("Roboto", "normal");
      doc.text(`: ${timeStr}`, 143, 34.5);
      doc.text(`: ${assistantName || 'Assistant'}`, 143, 39.5);
      doc.text(`: ${companies.length}`, 143, 44.5);

      // Stat cards rendering function
      const drawCard = (x, y, w, h, bg, border, cardLabel, cardValue, labelColor, valColor) => {
        doc.setFillColor(bg[0], bg[1], bg[2]);
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.setLineWidth(0.25);
        doc.roundedRect(x, y, w, h, 1, 1, "FD");
        
        doc.setFont("Roboto", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(labelColor[0], labelColor[1], labelColor[2]);
        doc.text(cardLabel, x + w / 2, y + 4.5, { align: 'center' });
        
        doc.setFontSize(8.5);
        doc.setTextColor(valColor[0], valColor[1], valColor[2]);
        doc.text(cardValue, x + w / 2, y + 10.5, { align: 'center' });
      };

      // Draw 5 Stat Cards side-by-side
      drawCard(14, 48, 32, 14, [255, 247, 237], [254, 215, 170], "TOTAL BILLS", `${aBills.length}`, [194, 65, 12], [15, 23, 42]);
      drawCard(48.5, 48, 32, 14, [239, 246, 255], [219, 234, 254], "TOTAL COMPANIES", `${companies.length}`, [29, 78, 216], [15, 23, 42]);
      drawCard(83, 48, 44, 14, [240, 253, 244], [220, 252, 231], "TOTAL PENDING AMOUNT", `₹ ${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [21, 128, 61], [15, 23, 42]);
      drawCard(129.5, 48, 32, 14, [254, 242, 242], [254, 226, 226], "PENDING FROM", oldestStr, [185, 28, 28], [15, 23, 42]);
      drawCard(164, 48, 32, 14, [250, 245, 255], [243, 232, 255], "PENDING TO", latestStr, [107, 33, 168], [15, 23, 42]);

      // COMPANY WISE SUMMARY Title Header Box
      doc.setFillColor(15, 23, 42); // Navy/Slate background
      doc.rect(14, 64, 182, 6, "F");
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text("COMPANY WISE SUMMARY", 105, 68.2, { align: 'center' });

      // Summary Table starting at Y=70
      const abstractHeaders = [["S.No", "Company Name", "Total Bills", "Total Amount (₹)", "Pending From", "Pending To"]];
      const abstractData = companies.map((c, idx) => [
        idx + 1,
        c.name,
        c.bills.length,
        `₹ ${c.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
        formatDate(c.oldestDate),
        formatDate(c.latestDate)
      ]);
      
      abstractData.push([
        "",
        "Total Companies",
        companies.length,
        "",
        "",
        ""
      ]);
      abstractData.push([
        "",
        "Total Pending Bills",
        aBills.length,
        "",
        "",
        ""
      ]);
      abstractData.push([
        "",
        "Grand Total Amount",
        "",
        `₹ ${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
        "",
        ""
      ]);

      autoTable(doc, {
        head: abstractHeaders,
        body: abstractData,
        startY: 70,
        margin: { left: 14, right: 14, bottom: 25 },
        theme: 'grid',
        headStyles: { fillColor: [238, 242, 255], textColor: [55, 48, 163], fontStyle: 'bold', fontSize: 9.5, lineWidth: 0.15, lineColor: [203, 213, 225] },
        styles: { fontSize: 9, cellPadding: 3, textColor: [51, 65, 85], font: 'Roboto' },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 62, halign: 'left' },
          2: { cellWidth: 22, halign: 'center' },
          3: { cellWidth: 34, halign: 'right' },
          4: { cellWidth: 26, halign: 'center' },
          5: { cellWidth: 26, halign: 'center' }
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: function (data) {
          if (data.row.index === abstractData.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = [255, 255, 255];
            data.cell.styles.fillColor = [15, 23, 42]; // Dark Blue for Grand Total
          } else if (data.row.index >= abstractData.length - 3) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = [30, 41, 59];
            data.cell.styles.fillColor = [238, 242, 255]; // Light Blue for summaries
          }
        }
      });

      // ── Rotating Palette colors for Company Detailed Section Tables ──────────
      const compColors = [
        { primary: [107, 33, 168], light: [250, 245, 255] }, // Purple
        { primary: [13, 148, 136], light: [240, 253, 244] }, // Teal
        { primary: [194, 65, 12], light: [255, 247, 237] },  // Orange
        { primary: [29, 78, 216], light: [239, 246, 255] },  // Blue
        { primary: [185, 28, 28], light: [254, 242, 242] }   // Red
      ];

      // ── Pages 2+: Company-wise Detailed Reports ──────────────────────────────
      companies.forEach((c, compIdx) => {
        doc.addPage();
        const compColor = compColors[compIdx % compColors.length];
        
        let cumulativeSum = 0;
        const bodyData = c.bills.map((b, idx) => {
          const amt = parseFloat(b.amount || 0);
          cumulativeSum += amt;
          const subHead = getSubHead(b);
          const detailHead = getDetailHead(b);
          return [
            idx + 1,
            b.billRegisterNo ? b.billRegisterNo.split('-').pop() : '-',
            b.invoiceNo || '-',
            formatDate(b.invoiceDate),
            subHead,
            detailHead,
            `₹ ${amt.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
            `₹ ${cumulativeSum.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
            getPendingDaysStr(b.invoiceDate)
          ];
        });

        // Add Company Total row
        bodyData.push([
          "",
          "",
          "",
          "",
          "",
          `Total Bills : ${c.bills.length}`,
          "Company Total :",
          `₹ ${c.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
          ""
        ]);

        let lastDrawnRowIndex = -1;
        let pageTotals = {};

        autoTable(doc, {
          head: [["S.No", "BR No", "Invoice No", "Invoice Date", "Sub Head", "Detail Head", "Amount (₹)", "Running Total (₹)", "Pending Days"]],
          body: bodyData,
          startY: 33,
          margin: { top: 33, bottom: 25, left: 14, right: 14 },
          theme: 'grid',
          headStyles: { fillColor: compColor.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9.5, lineWidth: 0.1, lineColor: [203, 213, 225] },
          styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [51, 65, 85], font: 'Roboto' },
          columnStyles: {
            0: { cellWidth: 13, halign: 'center' },
            1: { cellWidth: 14, halign: 'center' },
            2: { cellWidth: 20, halign: 'center' },
            3: { cellWidth: 25, halign: 'center' },
            4: { cellWidth: 18, halign: 'left' },
            5: { cellWidth: 18, halign: 'left' },
            6: { cellWidth: 22, halign: 'right' },
            7: { cellWidth: 26, halign: 'right' },
            8: { cellWidth: 26, halign: 'center' }
          },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          didParseCell: function (data) {
            if (data.row.index === bodyData.length - 1) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.textColor = [255, 255, 255];
              data.cell.styles.fillColor = compColor.primary; // solid color theme total background
            }
          },
          willDrawCell: function (data) {
            if (data.section === 'body') {
              lastDrawnRowIndex = data.row.index;
              if (data.column.index === 0) {
                const pageNum = doc.internal.getNumberOfPages();
                const rawRow = c.bills[data.row.index];
                if (rawRow) {
                  const amt = parseFloat(rawRow.amount || 0);
                  pageTotals[pageNum] = (pageTotals[pageNum] || 0) + amt;
                }
              }
            }
          },
          didDrawPage: function (data) {
            // Draw Company Name & Detailed Header at the top
            doc.setFont("Roboto", "bold");
            doc.setFontSize(10.5);
            doc.setTextColor(compColor.primary[0], compColor.primary[1], compColor.primary[2]);
            doc.text(`Company Name : ${c.name}`, 14, 12);
            
            doc.setFont("Roboto", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(51, 65, 85);
            doc.text(`Total Bills : ${c.bills.length}   |   Pending From : ${formatDate(c.oldestDate)}   |   Pending To : ${formatDate(c.latestDate)}`, 14, 17);
            
            // Draw Page Total Background
            const pageNum = doc.internal.getNumberOfPages();
            const pTotal = pageTotals[pageNum] || 0;
            
            doc.setFillColor(254, 249, 195); // Light Yellow bg for Page Total
            doc.rect(14, 270, 182, 6, "F");
            
            doc.setFontSize(9);
            doc.setFont("Roboto", "bold");
            doc.setTextColor(133, 77, 14); // Dark Yellow text
            doc.text(`Page Total : ₹ ${pTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, 16, 274.5);
            
            if (lastDrawnRowIndex < bodyData.length - 1) {
              doc.setFont("Roboto", "italic");
              doc.setFontSize(8);
              doc.setTextColor(100, 116, 139);
              doc.text("Continued on Next Page...", 14, 279);
            }
          }
        });
      });

      // ── Draw Grand Total Block at the End ──────────────────────────────────
      let finalY = doc.lastAutoTable.finalY || 30;
      if (finalY > 240) {
        doc.addPage();
        finalY = 20;
      } else {
        finalY += 10;
      }
      
      doc.setFillColor(15, 23, 42); // Dark Blue
      doc.rect(14, finalY, 182, 14, "F");
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text("Grand Total Amount", 18, finalY + 9);
      doc.text(`₹ ${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, 192, finalY + 9, { align: 'right' });

      // ── Draw Prepared By, Circular Stamp and Notes Block ──────────────────
      finalY = finalY + 18;
      if (finalY > 230) {
        doc.addPage();
        finalY = 20;
      }
      
      // Outer border box around the entire signatures/footer block
      doc.setDrawColor(203, 213, 225); // light grey
      doc.setLineWidth(0.3);
      doc.rect(14, finalY, 182, 34);
      
      // Left Part: Prepared By & Printed Date/Time
      doc.setFont("Roboto", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      
      doc.text("Prepared By", 18, finalY + 8);
      doc.text("Printed Date", 18, finalY + 16);
      doc.text("Printed Time", 18, finalY + 24);
      
      doc.setFont("Roboto", "normal");
      doc.text(`: ${assistantName || 'Assistant'}`, 40, finalY + 8);
      doc.text(`: ${todayFormatted}`, 40, finalY + 16);
      doc.text(`: ${timeStr}`, 40, finalY + 24);
      
      // Middle Part: Circular Stamp
      const stampX = 102;
      const stampY = finalY + 17;
      doc.setDrawColor(30, 58, 138); // blue
      doc.setLineWidth(0.4);
      doc.circle(stampX, stampY, 13, "S"); // outer circle
      doc.circle(stampX, stampY, 10.5, "S"); // inner circle
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(4.5);
      doc.setTextColor(30, 58, 138);
      doc.text("GOVERNMENT HOSPITAL", stampX, stampY - 2.5, { align: 'center' });
      doc.text("VIRUDHACHALAM", stampX, stampY + 3.5, { align: 'center' });
      
      // Right Part: Note Box
      doc.setFillColor(255, 251, 235); // light yellow (#fffbeb)
      doc.setDrawColor(245, 158, 11); // amber border (#f59e0b)
      doc.setLineWidth(0.3);
      doc.rect(125, finalY + 4, 66, 26, "FD");
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(8);
      doc.setTextColor(180, 83, 9); // amber dark (#b45309)
      doc.text("Note:", 128, finalY + 10);
      
      doc.setFont("Roboto", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text("• This report contains all pending bills as on date.", 128, finalY + 14);
      doc.text("• Pending Days calculated from Invoice Date.", 128, finalY + 18);
      doc.text("• Amounts are shown in Indian Rupees (₹).", 128, finalY + 22);

      // ── Post-processing: Add Page Numbers & Footer ────────────────────────────
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8.5);
        doc.setFont("Roboto", "normal");
        doc.setTextColor(100, 116, 139);
        
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(14, 282, 196, 282);
        
        doc.text("Government Hospital, Virudhachalam", 14, 287);
        doc.text("Pending Bills Report", 14, 291);
        
        doc.text(`Generated on : ${todayFormatted} ${timeStr}`, 196, 287, { align: 'right' });
        doc.text(`Page ${i} of ${totalPages}`, 196, 291, { align: 'right' });
      }

      doc.save(`${sectionName}_Report.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("Error generating PDF: " + err.message + "\n" + err.stack);
    }
  };

  const handleExportPendingPDF = async () => {
    const pendingBillsList = bills.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
    const loadLogoWithTimeout = (url) => {
      return Promise.race([
        loadLogoImg(url),
        new Promise(r => setTimeout(() => r(null), 1000))
      ]);
    };
    const tnLogo = await loadLogoWithTimeout('/tn_logo.png');
    const hospitalLogo = await loadLogoWithTimeout('/new_logo.jpg');
    const label = `Assistant ${getAssistantLabel(assistantType)} Pending Bills`;
    const code = `ast-${assistantType.replace('A', '')}`;
    exportAssistantBillsPDF(pendingBillsList, label, code, tnLogo, hospitalLogo);
  };

  const handleExportPendingReport = () => {
    const pendingBillsList = bills.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
    const dataToExport = pendingBillsList.map((b, i) => {
      return {
        'Sl.No': i + 1,
        'Bill Register No': b.billRegisterNo || '-',
        'Company Name': (b.companyNameAndAddress || '').substring(0, 20),
        'Invoice No': b.invoiceNo || '-',
        'Invoice Date': b.invoiceDate || '-',
        'Bill Amount': parseFloat(b.amount) || 0,
        'Current Status': getDescriptiveStatus(b),
        'Pending With': `Assistant ${getAssistantLabel(assistantType)}`,
        'Number of Pending Days': calculatePendingDays(b.receivedDate)
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Pending_Report_${assistantType}`);
    XLSX.writeFile(workbook, `Assistant_${assistantType}_Pending_Report.xlsx`);
  };

    const openBulkEditModal = () => {
    setIsBulkEditing(true);
    setModalError('');
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    let totalSum = 0;
    selectedList.forEach(b => {
      const raw = (b.paidInvoiceAmount !== null && b.paidInvoiceAmount !== undefined && b.paidInvoiceAmount !== '') ? b.paidInvoiceAmount : b.amount;
      const parsed = parseFloat(raw);
      if (!isNaN(parsed)) totalSum += parsed;
    });
    const formattedSum = totalSum > 0 ? totalSum.toFixed(2) : '0.00';
    setEditForm({
      pendingPaid: 'Pending',
      paymentMode: '',
      paidInvoiceAmount: formattedSum,
      billNetAmount: formattedSum,
      paidDate: getAutoOperatingDate(),
      paymentChequeTokenNo: ''
    });
  };

  const handleBulkEditSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!validateMandatoryPaymentFields()) return false;
    try {
      setLoading(true);
      await Promise.all(
        Array.from(selectedBills).map(id => {
          const bill = bills.find(b => b.id === id);
          const defaultAmt = bill && bill.amount ? bill.amount.toString() : '';
          const payload = {
            ...editForm,
            paidInvoiceAmount: editForm.paidInvoiceAmount !== '' ? editForm.paidInvoiceAmount : defaultAmt,
            billNetAmount: editForm.billNetAmount !== '' ? editForm.billNetAmount : defaultAmt
          };
          return fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        })
      );
      setIsBulkEditing(false);
      setEditingBill(null);
      setModalError('');
      // Automatically proceed to bulk forward for Verifier -> Approval!
      await handleBulkForwardToDistribute(true);
      setSelectedBills(new Set());
      return true;
    } catch (error) {
      setModalError('Error updating payment details in bulk');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleForwardToDistribute = async (bill) => {
    if (!bill.paymentMode && !bill.paidInvoiceAmount && !bill.billNetAmount) {
      alert('Please fill in at least the payment details (Payment Mode, Amount) before forwarding to Distribute Officer.');
      return;
    }
    if (window.confirm(`Forward bill ${bill.billRegisterNo} to Distribute Officer for approval?`)) {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/assistant-tables/${assistantType}/${bill.id}/forward-to-distribute`,
          { method: 'POST' }
        );
        const data = await response.json();
        if (data.success) {
          alert('Bill forwarded to Distribute Officer for approval!');
          fetchBills();
          if (selectedBills.has(bill.id)) {
            const newSelected = new Set(selectedBills);
            newSelected.delete(bill.id);
            setSelectedBills(newSelected);
          }
        } else {
          alert(data.message || 'Failed to forward bill');
        }
      } catch (err) {
        alert('Connection error');
      }
    }
  };

  const addFilter = () => {
    setFilters([...filters, { column: 'All Columns', value: '' }]);
  };

  const removeFilter = (index) => {
    const newFilters = filters.filter((_, i) => i !== index);
    setFilters(newFilters.length ? newFilters : [{ column: 'All Columns', value: '' }]);
  };

  const uniqueCompanies = useMemo(() => {
    const companies = new Set();
    bills.forEach(b => {
      if (b.companyNameAndAddress) {
        const name = b.companyNameAndAddress.split(',')[0].trim();
        if (name) companies.add(name);
      }
    });
    return Array.from(companies).sort();
  }, [bills]);

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    setFilters(newFilters);
  };

  
    const currentSourceBills = useMemo(() => {
    if (activeTab === 'paid') return paidBills;
    if (activeTab === 'forwarded') return forwardedBills;
    if (activeTab === 'all') return allBills;
    return bills;
  }, [activeTab, paidBills, forwardedBills, allBills, bills]);

  // Dynamic Gross Amount & Section / Level Filter Options
  const grossSectionOptions = useMemo(() => {
    const map = new Map();
    
    // Group bills by section and gross amount / cheque batch
    currentSourceBills.forEach(b => {
      const grossAmt = parseFloat(b.billNetAmount || b.paidInvoiceAmount || b.amount) || 0;
      if (grossAmt <= 0) return;

      let asst = b.assistantTypeSource || b.sourceAssistant || b.assistantType || '';
      if (!asst && b.status) {
        if (b.status.includes('A1')) asst = 'A1';
        else if (b.status.includes('A2')) asst = 'A2';
        else if (b.status.includes('A3')) asst = 'A3';
        else if (b.status.includes('A4')) asst = 'A4';
      }
      
      let sectionCode = 'B2';
      let sectionLabel = 'Bill Section-2';
      if (asst === 'A1') { sectionCode = 'B2'; sectionLabel = 'Bill Section-2'; }
      else if (asst === 'A2') { sectionCode = 'B3'; sectionLabel = 'Bill Section-3'; }
      else if (asst === 'A3') { sectionCode = 'CMCHIS'; sectionLabel = 'CMCHIS'; }
      else if (asst === 'A4') { sectionCode = 'B1'; sectionLabel = 'Bill Section-1'; }
      else if (b.subHead && b.subHead.includes('CMCHIS')) { sectionCode = 'CMCHIS'; sectionLabel = 'CMCHIS'; }

      const key = `${grossAmt}-${sectionCode}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          grossAmt,
          sectionCode,
          sectionLabel,
          label: `₹${grossAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} - ${sectionCode} (${sectionLabel})`,
          count: 1,
          bills: [b]
        });
      } else {
        const item = map.get(key);
        item.count += 1;
        item.bills.push(b);
      }
    });

    return Array.from(map.values()).sort((a, b) => b.grossAmt - a.grossAmt);
  }, [currentSourceBills]);
  const filteredBills = currentSourceBills.filter(bill => {
    return filters.every(filter => {
      const searchColumn = filter.column;
      const query = filter.value ? filter.value.toLowerCase().trim() : '';
      if (!query) return true;

      const checkMatch = (val) => {
        if (val == null) return false;
        return val.toString().toLowerCase().includes(query);
      };

      if (searchColumn === 'All Columns') {
        return (
          checkMatch(bill.billRegisterNo) ||
          checkMatch(bill.receivedDate) ||
          checkMatch(bill.companyNameAndAddress) ||
          checkMatch(bill.invoiceNo) ||
          checkMatch(bill.invoiceDate) ||
          checkMatch(bill.supplyOrderNo) ||
          checkMatch(getSubHead(bill)) ||
          checkMatch(getDetailHead(bill)) ||
          checkMatch(bill.pendingPaid) ||
          checkMatch(bill.paidDate) ||
          checkMatch(bill.paymentChequeTokenNo)
        );
      }

      const valueToCheck = (() => {
        switch (searchColumn) {
          case 'Bill Reg No': return bill.billRegisterNo;
          case 'Received Date': return bill.receivedDate;
          case 'Company Name': return bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ')[0] : null;
          case 'Address': return bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ').slice(1).join(', ') : null;
          case 'Invoice No': return bill.invoiceNo;
          case 'Invoice Date': return bill.invoiceDate;
          case 'Amount': return bill.amount;
          case 'Supply Order No': return bill.supplyOrderNo;
          case 'Sub Head': return getSubHead(bill);
          case 'Detail Head': return getDetailHead(bill);
          case 'Payment Status': return bill.pendingPaid || 'Pending';
          case 'Paid Date': return bill.paidDate;
          case 'Cheque/Token No': return bill.paymentChequeTokenNo;
          default: return null;
        }
      })();

      return checkMatch(valueToCheck);
    });
  });

  const billsWithStats = useMemo(() => {
    let sum = 0;
    return filteredBills.map(b => {
      sum += (parseFloat(b.amount) || 0);
      const receivedDate = b.receivedDate ? new Date(b.receivedDate) : null;
      let daysPending = '-';
      if (receivedDate) {
        const isPaid = b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED';
        const endDate = isPaid && b.paidDate ? new Date(b.paidDate) : new Date();
        const diffTime = Math.abs(endDate - receivedDate);
        daysPending = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + " days";
      }
      return {
        ...b,
        runningTotal: sum,
        daysPending
      };
    });
  }, [filteredBills]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(filteredBills.map(b => b.id)));
    } else {
      setSelectedBills(new Set());
    }
  };

  const handleSelectBill = (id) => {
    const newSelected = new Set(selectedBills);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedBills(newSelected);
  };

  const handleStageForward = async (bill, skipConfirm = false) => {
    if (assistantType === 'RC') {
      const targetAssistant = rowTargetAssistants[bill.id] || 'A1';
      const targetName = targetAssistant === 'A1' ? 'Bill Section-2' : targetAssistant === 'A2' ? 'Bill Section-3' : 'CMCHIS';

      if (!skipConfirm && !window.confirm(`Forward bill ${bill.billRegisterNo || bill.id} to ${targetName}?`)) return;

      try {
        const res = await fetch(`${API_BASE_URL}/api/assistant-tables/RC/${bill.id}/forward-to-assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetAssistant })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setSuccessModal({ isOpen: true, message: data.message || `Forwarded to ${targetName} successfully!` });
          fetchBills();
        } else {
          setError(data.message || 'Failed to forward bill to Assistant');
        }
      } catch (e) {
        setError('Connection error forwarding bill');
      }
      return;
    }

    const isDistributeOfficer = assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO';
    const isJaoRole = assistantType === 'JAO' || assistantType === 'JAO_APPROVER';
    const targetStageName = isDistributeOfficer ? 'JAO' : isJaoRole ? 'Paid/Closed' : 'Verifier -> Approval';

    const confirmMsg = isJaoRole
      ? `Approve and mark bill ${bill.billRegisterNo || bill.id} as Paid?`
      : `Forward bill ${bill.billRegisterNo || bill.id} to ${targetStageName}?`;

    if (!skipConfirm && !window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${bill.id}/forward-to-distribute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (res.ok && (data.success || data.message)) {
        setSuccessModal({ isOpen: true, message: data.message || (isJaoRole ? 'Bill approved and moved to Paid/Closed list successfully!' : `Bill successfully forwarded to ${targetStageName}!`) });
        await fetchBills();
        if (isJaoRole) {
          setActiveTab('paid');
        }
      } else {
        setError(data.message || 'Failed to process bill');
      }
    } catch (e) {
      setError('Connection error processing bill');
    }
  };

  const handleStageReturn = async (bill) => {
    let prevStage = 'RECORD_CLERK';
    if (assistantType === 'ASST') prevStage = 'RECORD_CLERK';
    else if (assistantType === 'OS') prevStage = 'ASSISTANT';
    else if (assistantType === 'JAO') prevStage = 'OS_VERIFIER';
    else if (assistantType === 'MO') prevStage = 'JAO_APPROVER';

    const reason = window.prompt(`Reason for returning bill ${bill.billRegisterNo || bill.id} to ${prevStage}:`);
    if (reason === null) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bill.id, previousStage: prevStage, returnReason: reason })
      });
      const data = await res.json();
      if (data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `Returned to ${prevStage}` });
        fetchBills();
      } else {
        setError(data.message || 'Failed to return bill');
      }
    } catch (e) {
      setError('Connection error returning bill');
    }
  };

  const handleBulkReturn = async () => {
    if (selectedBills.size === 0) return;

    let prevStage = 'RECORD_CLERK';
    if (assistantType === 'ASST') prevStage = 'RECORD_CLERK';
    else if (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO') prevStage = 'ASSISTANT';
    else if (assistantType === 'JAO' || assistantType === 'JAO_APPROVER') prevStage = 'OS_VERIFIER';
    else if (assistantType === 'MO') prevStage = 'JAO_APPROVER';

    const prevStageLabel = (assistantType === 'JAO' || assistantType === 'JAO_APPROVER') ? 'Superintendent (Verifier)' : prevStage;

    const reason = window.prompt(`Reason for returning ${selectedBills.size} selected bill(s) to ${prevStageLabel}:`, 'Returned for correction');
    if (reason === null) return;

    try {
      setLoading(true);
      await Promise.all(
        Array.from(selectedBills).map(id =>
          fetch(`${API_BASE_URL}/api/bills/workflow/return`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, previousStage: prevStage, returnReason: reason })
          })
        )
      );
      setSelectedBills(new Set());
      setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) returned to ${prevStageLabel} successfully!` });
      fetchBills();
    } catch (e) {
      setError('Connection error returning selected bills');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkPaid = async () => {
    if (selectedBills.size === 0) return;

    if (!window.confirm(`Mark Payment Status of ${selectedBills.size} selected bill(s) as "Paid"?`)) return;

    try {
      setLoading(true);
      const nowStr = new Date().toISOString().split('T')[0];
      await Promise.all(
        Array.from(selectedBills).map(id =>
          fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pendingPaid: 'Paid',
              paidDate: nowStr
            })
          })
        )
      );
      setSelectedBills(new Set());
      setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) Payment Status updated to "Paid" successfully!` });
      fetchBills();
    } catch (e) {
      setError('Error updating payment status to Paid');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkForwardToDistribute = async (skipConfirm = false) => {
    if (selectedBills.size === 0) return;

    if (assistantType === 'RC') {
      const targetName = bulkTargetAssistant === 'A1' ? 'Bill Section-2' : bulkTargetAssistant === 'A2' ? 'Bill Section-3' : 'CMCHIS';

      if (!skipConfirm && !window.confirm(`Forward ${selectedBills.size} selected bill(s) to ${targetName}?`)) return;

      setIsForwardingBulk(true);
      try {
        const response = await fetch(`${API_BASE_URL}/api/assistant-tables/RC/bulk-forward-to-assistant`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: Array.from(selectedBills), targetAssistant: bulkTargetAssistant })
        });
        const data = await response.json();
        if (response.ok && data.success) {
          setIsBulkEditing(false);
          setSelectedBills(new Set());
          fetchBills();
          setSuccessModal({ isOpen: true, message: data.message || `Forwarded to ${targetName} successfully!` });
        } else {
          setError(data.message || 'Failed to bulk forward bills');
        }
      } catch (error) {
        setError('Error during bulk forward');
      } finally {
        setIsForwardingBulk(false);
      }
      return;
    }

    const isDistributeOfficer = assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO';
    const isJaoRole = assistantType === 'JAO' || assistantType === 'JAO_APPROVER';
    const targetStageName = isDistributeOfficer ? 'JAO' : isJaoRole ? 'Paid/Closed' : 'Verifier -> Approval';

    const confirmMsg = isJaoRole
      ? `Approve ${selectedBills.size} selected bill(s) and move to Paid/Closed list?`
      : `Forward ${selectedBills.size} selected bill(s) to ${targetStageName}?`;

    if (!skipConfirm && !window.confirm(confirmMsg)) return;

    setIsForwardingBulk(true);
    try {
      if (isDistributeOfficer) {
        await Promise.all(
          Array.from(selectedBills).map(id => 
            fetch(`${API_BASE_URL}/api/bills/workflow/forward`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, targetStage: 'JAO_APPROVER' })
            })
          )
        );
        setIsBulkEditing(false);
        setSelectedBills(new Set());
        setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) forwarded to JAO successfully!` });
        fetchBills();
      } else if (isJaoRole) {
        await Promise.all(
          Array.from(selectedBills).map(id => 
            fetch(`${API_BASE_URL}/api/assistant-tables/JAO/${id}/forward-to-distribute`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' }
            })
          )
        );
        setIsBulkEditing(false);
        setSelectedBills(new Set());
        setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) approved and moved to Paid/Closed list successfully!` });
        await fetchBills();
        setActiveTab('paid');
      } else {
        const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/bulk-forward`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: Array.from(selectedBills) })
        });
        const data = await response.json();
        if (response.ok) {
          setIsBulkEditing(false);
          setSelectedBills(new Set());
          setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) successfully forwarded for Verifier -> Approval!` });
          fetchBills();
        } else {
          setError('Failed to bulk forward bills');
        }
      }
    } catch (error) {
      setError('Error during bulk forward');
    } finally {
      setIsForwardingBulk(false);
    }
  };

  const handleDeleteBill = (bill) => {
    const displayNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
    setConfirmModal({
      isOpen: true,
      title: 'Delete Bill',
      message: `Are you sure you want to permanently delete Bill Register No. "${displayNo}"? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          // Instantly purge from React state
          setBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));
          setAllBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));
          setPaidBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));
          setForwardedBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));

          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              ids: [bill.id],
              regNos: [bill.billRegisterNo],
              deletedBy: assistantName || assistantType,
              deletedFromStage: assistantType,
              deleteReason: 'Deleted from ' + assistantType
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setSuccessModal({ isOpen: true, message: 'Selected bill deleted successfully.' });
            fetchBills();
          } else {
            setError(data.message || 'Failed to delete bill');
          }
        } catch (err) {
          setError('Error deleting bill');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedBills.size === 0) {
      alert('Please select at least one bill to delete.');
      return;
    }
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
    const selectedIds = selectedList.map(b => b.id).filter(Boolean);

    setConfirmModal({
      isOpen: true,
      title: 'Bulk Delete Bills',
      message: `Are you sure you want to permanently delete the ${selectedBills.size} selected bill(s)? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          // Instantly purge from React state
          setBills(prev => prev.filter(b => !selectedBills.has(b.id)));
          setAllBills(prev => prev.filter(b => !selectedBills.has(b.id)));
          setPaidBills(prev => prev.filter(b => !selectedBills.has(b.id)));
          setForwardedBills(prev => prev.filter(b => !selectedBills.has(b.id)));
          setSelectedBills(new Set());

          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ids: selectedIds,
              regNos: selectedRegNos,
              deletedBy: assistantName || assistantType,
              deletedFromStage: assistantType,
              deleteReason: 'Bulk Deleted from ' + assistantType
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setSuccessModal({ isOpen: true, message: 'Selected bills deleted successfully.' });
            fetchBills();
          } else {
            setError(data.message || 'Failed to bulk delete bills');
          }
        } catch (err) {
          setError('Error deleting selected bills');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleClearAllDashboardBills = () => {
    const currentList = bills.length > 0 ? bills : (allBills.length > 0 ? allBills : []);
    if (currentList.length === 0) {
      alert('பட்டியலில் பில்கள் எதுவும் இல்லை (Already 0 bills).');
      return;
    }
    const allIds = currentList.map(b => b.id).filter(Boolean);
    const allRegNos = currentList.map(b => b.billRegisterNo).filter(Boolean);

    setConfirmModal({
      isOpen: true,
      title: 'Clear All Dashboard Bills (அனைத்தையும் நீக்கு - எண்ணிக்கை 0 ஆக்கு)',
      message: `Are you sure you want to clear and delete all ${currentList.length} bill(s) from this dashboard? The total bills count will become 0 and all bills will be safely archived.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          // Instantly clear React state so counts become 0 immediately!
          setBills([]);
          setAllBills([]);
          setPaidBills([]);
          setForwardedBills([]);
          setSelectedBills(new Set());

          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ids: allIds,
              regNos: allRegNos,
              deletedBy: assistantName || assistantType,
              deletedFromStage: assistantType,
              deleteReason: 'Clear All Dashboard - Reset to 0'
            })
          });
          const data = await res.json();
          setSuccessModal({ 
            isOpen: true, 
            message: 'அனைத்துப் பில்களும் வெற்றிகரமாக நீக்கப்பட்டு மொத்த எண்ணிக்கை 0 ஆக மாற்றப்பட்டது! (All bills cleared. Total Count = 0)' 
          });
          fetchBills();
        } catch (err) {
          setError('Error clearing bills');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  return (
    <div className={isUnifiedView ? "unified-view-container" : "stock-dashboard-wrapper"}>
      {!isUnifiedView && (
        <aside className="stock-sidebar">
          <div className="stock-sidebar-header">
            <div className="stock-brand-icon" style={{ color: '#be185d' }}>
              <Users size={28} />
            </div>
            <h2>{dashInfo.portalTitle}</h2>
          </div>
          
          <div className="officer-profile">
            <div className="profile-avatar" style={{ backgroundColor: '#fce7f3', color: '#be185d' }}>
              {dashInfo.avatarText}
            </div>
            <div className="profile-info">
              <p className="profile-name">{dashInfo.profileName}</p>
              <p className="profile-role">{dashInfo.profileRole}</p>
            </div>
          </div>

          <div className="stock-sidebar-nav" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <button 
              className={`stock-nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
              onClick={() => setActiveTab('tasks')}
            >
              <ClipboardCheck size={18} />
              <span>{assistantType === 'JAO' || assistantType === 'JAO_APPROVER' ? 'என் பணிகள்' : 'My Tasks'}</span>
            </button>

            <button 
              className={`stock-nav-item ${activeTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveTab('pending')}
              style={{ color: activeTab === 'pending' ? '#be185d' : '#831843', fontWeight: activeTab === 'pending' ? '700' : '600' }}
            >
              <FileText size={18} />
              <span>Pending list</span>
            </button>

            {assistantType !== 'RC' && (
              <button 
                className={`stock-nav-item ${activeTab === 'paid' ? 'active' : ''}`}
                onClick={() => setActiveTab('paid')}
                style={{ color: activeTab === 'paid' ? '#be185d' : '#831843', fontWeight: activeTab === 'paid' ? '700' : '600' }}
              >
                <CheckCircle size={18} />
                <span>Paid/closed bill list</span>
              </button>
            )}

            {/* Recycle Bin / Deleted Bills Sidebar Item */}
            <button 
              className={`stock-nav-item ${activeTab === 'deleted' ? 'active' : ''}`}
              onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
              style={{ 
                color: activeTab === 'deleted' ? '#be185d' : '#831843', 
                fontWeight: activeTab === 'deleted' ? '700' : '600',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <RecycleBinIcon size={18} />
                <span>Recycle Bin (குப்பைத் தொட்டி)</span>
              </div>
              {(deletedBillsStats.count > 0 || deletedBills.length > 0 || deletedBillsCount > 0) && (
                <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.72rem', padding: '0.1rem 0.5rem', borderRadius: '9999px', fontWeight: '800' }}>
                  {deletedBillsStats.count || deletedBills.length || deletedBillsCount}
                </span>
              )}
            </button>

            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <>
                <button 
                  className={`stock-nav-item ${activeTab === 'forwarded' ? 'active' : ''}`}
                  onClick={() => setActiveTab('forwarded')}
                  style={{ color: activeTab === 'forwarded' ? '#be185d' : '#831843', fontWeight: activeTab === 'forwarded' ? '700' : '600' }}
                >
                  <ArrowRight size={18} />
                  <span>Forwarded to JAO</span>
                </button>

                <button 
                  className={`stock-nav-item ${activeTab === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveTab('all')}
                  style={{ color: activeTab === 'all' ? '#be185d' : '#831843', fontWeight: activeTab === 'all' ? '700' : '600' }}
                >
                  <List size={18} />
                  <span>All Bills (அனைத்தும்)</span>
                </button>
              </>
            )}

            <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
              <div style={{ padding: '0.3rem 0.75rem', fontSize: '0.85rem', fontWeight: '800', color: '#be185d', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileText size={16} /> Report
              </div>
              <button 
                onClick={() => setShowPendingReportModal(true)}
                style={{ background: 'none', border: 'none', padding: '0.4rem 0.75rem 0.4rem 1.75rem', fontSize: '0.85rem', color: '#831843', fontWeight: '600', cursor: 'pointer', display: 'block', textAlign: 'left', width: '100%' }}
              >
                • Pending list
              </button>
              {assistantType !== 'RC' && (
                <button 
                  onClick={handleExportExcel}
                  style={{ background: 'none', border: 'none', padding: '0.4rem 0.75rem 0.4rem 1.75rem', fontSize: '0.85rem', color: '#831843', fontWeight: '600', cursor: 'pointer', display: 'block', textAlign: 'left', width: '100%' }}
                >
                  • Paid list
                </button>
              )}
            </div>
          </div>
          
          <div className="stock-sidebar-footer">
            <button className="btn btn-outline btn-block" onClick={handleLogout}>
              <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Logout
            </button>
          </div>
        </aside>
      )}

      <main className="stock-main-content" style={isUnifiedView ? { margin: 0, padding: 0 } : {}}>
        <header className="stock-topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {isUnifiedView && onBackToDash && (
              <button className="btn btn-outline" onClick={onBackToDash} style={{ marginRight: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
                <ArrowLeft size={16} /> Back to Dashboard
              </button>
            )}
            <div className="topbar-title">
              {dashInfo.dashboardTitle}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {/* Recycle Bin Topbar Button */}
            <button
              onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: activeTab === 'deleted' ? '2px solid #e11d48' : '1.5px solid #fecdd3', backgroundColor: activeTab === 'deleted' ? '#ffe4e6' : '#fff1f2', color: '#9f1239', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem' }}
              title="Recycle Bin / Deleted Bills"
            >
              <RecycleBinIcon size={18} /> Recycle Bin
              {(deletedBillsStats.count > 0 || deletedBills.length > 0 || deletedBillsCount > 0) && (
                <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.75rem', padding: '0.1rem 0.5rem', borderRadius: '9999px', fontWeight: '800', marginLeft: '0.2rem' }}>
                  {deletedBillsStats.count || deletedBills.length || deletedBillsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowPendingReportModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #ca8a04', backgroundColor: '#fefce8', color: '#854d0e', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
            >
              <FileText size={16} /> Pending REPORT
            </button>
            {assistantType !== 'RC' && (
              <button
                onClick={handleExportExcel}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #10b981', backgroundColor: '#ecfdf5', color: '#059669', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
              >
                <Download size={16} /> Export Excel
              </button>
            )}
            <button
              onClick={handleLogout}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #ef4444', backgroundColor: '#fef2f2', color: '#dc2626', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
              title="Logout"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>

        <div className="stock-content-area">
          <div className="stock-page-header">
            <h1>{dashInfo.dashboardTitle}</h1>
            {(assistantType === 'JAO' || assistantType === 'JAO_APPROVER') && (
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                அனைத்து பில்கள் மற்றும் அவற்றின் நிலை பற்றி மேலாண்மை செய்யவும்
              </p>
            )}
          </div>

          {/* Stats bar */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
            {/* Pending Bills */}
            <div 
              onClick={() => setActiveTab('pending')}
              style={{ 
                backgroundColor: '#fefce8', 
                borderRadius: '0.6rem', 
                padding: '0.75rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.75rem', 
                border: activeTab === 'pending' ? '2.5px solid #ca8a04' : '1.5px solid #fef08a', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: activeTab === 'pending' ? '0 4px 12px rgba(202, 138, 4, 0.15)' : 'none',
                transform: activeTab === 'pending' ? 'scale(1.02)' : 'none'
              }}
            >
              <div style={{ fontSize: '1.25rem' }}>⏳</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{bills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#ca8a04' }}>Pending Bills</div>
              </div>
            </div>

            {/* Pending Amount */}
            <div 
              onClick={() => setActiveTab('pending')}
              style={{ 
                backgroundColor: '#fff1f2', 
                borderRadius: '0.6rem', 
                padding: '0.75rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.75rem', 
                border: activeTab === 'pending' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: activeTab === 'pending' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
                transform: activeTab === 'pending' ? 'scale(1.02)' : 'none'
              }}
            >
              <div style={{ fontSize: '1.25rem' }}>💰</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                  ₹{bills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Pending Amount</div>
              </div>
            </div>

            {/* Forwarded Bills (OS only) */}
            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <div 
                onClick={() => setActiveTab('forwarded')}
                style={{ 
                  backgroundColor: '#eff6ff', 
                  borderRadius: '0.6rem', 
                  padding: '0.75rem 1.25rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.75rem', 
                  border: activeTab === 'forwarded' ? '2.5px solid #2563eb' : '1.5px solid #bfdbfe', 
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: activeTab === 'forwarded' ? '0 4px 12px rgba(37, 99, 235, 0.15)' : 'none',
                  transform: activeTab === 'forwarded' ? 'scale(1.02)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.25rem' }}>➔</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e3a8a', lineHeight: 1 }}>{forwardedBills.length}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#2563eb' }}>Forwarded to JAO</div>
                </div>
              </div>
            )}

            {/* Forwarded Amount (OS only) */}
            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <div 
                onClick={() => setActiveTab('forwarded')}
                style={{ 
                  backgroundColor: '#f5f3ff', 
                  borderRadius: '0.6rem', 
                  padding: '0.75rem 1.25rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.75rem', 
                  border: activeTab === 'forwarded' ? '2.5px solid #7c3aed' : '1.5px solid #ddd6fe', 
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: activeTab === 'forwarded' ? '0 4px 12px rgba(124, 58, 237, 0.15)' : 'none',
                  transform: activeTab === 'forwarded' ? 'scale(1.02)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.25rem' }}>💵</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#5b21b6', lineHeight: 1 }}>
                    ₹{forwardedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#7c3aed' }}>Forwarded Amount</div>
                </div>
              </div>
            )}

            {/* Paid / Completed Bills (Hidden for Record Clerk) */}
            {assistantType !== 'RC' && (
              <div style={{ backgroundColor: '#ecfdf5', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #a7f3d0' }}>
                <div style={{ fontSize: '1.25rem' }}>✅</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#065f46', lineHeight: 1 }}>{paidBills.length}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#059669' }}>Paid / Completed Bills</div>
                </div>
              </div>
            )}

            {/* Paid / Completed Amount (Hidden for Record Clerk) */}
            {assistantType !== 'RC' && (
              <div style={{ backgroundColor: '#eff6ff', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #bfdbfe' }}>
                <div style={{ fontSize: '1.25rem' }}>💵</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e3a8a', lineHeight: 1 }}>
                    ₹{paidBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#2563eb' }}>Paid / Completed Amount</div>
                </div>
              </div>
            )}

            {/* Recycle Bin / Deleted Bills Stat Card */}
            <div 
              onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
              style={{ 
                backgroundColor: '#fff1f2', 
                borderRadius: '0.6rem', 
                padding: '0.75rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.75rem', 
                border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: activeTab === 'deleted' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
                transform: activeTab === 'deleted' ? 'scale(1.02)' : 'none'
              }}
              title="View Recycle Bin / Deleted Bills"
            >
              <RecycleBinIcon size={28} />
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                  {deletedBillsStats.count || deletedBills.length || deletedBillsCount}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Recycle Bin (குப்பைத் தொட்டி)</div>
              </div>
            </div>

            {/* Deleted Bills Amount */}
            <div 
              onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
              style={{ 
                backgroundColor: '#fff1f2', 
                borderRadius: '0.6rem', 
                padding: '0.75rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.75rem', 
                border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: activeTab === 'deleted' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
                transform: activeTab === 'deleted' ? 'scale(1.02)' : 'none'
              }}
              title="View Recycle Bin / Deleted Bills Amount"
            >
              <div style={{ fontSize: '1.25rem' }}>💰</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                  ₹{(deletedBillsStats.totalAmount || deletedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Deleted Bills Amount</div>
              </div>
            </div>
          </div>

          {/* Quick Filter Toggle Buttons for JAO / All Portals */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              onClick={() => setActiveTab('paid')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.6rem 1.25rem',
                borderRadius: '0.5rem',
                border: activeTab === 'paid' ? '2px solid #10b981' : '1.5px solid #a7f3d0',
                backgroundColor: activeTab === 'paid' ? '#ecfdf5' : '#ffffff',
                color: '#065f46',
                fontWeight: '700',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.9rem'
              }}
            >
              <span style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }}></span>
              Paid Bills Amount (செலுத்தப்பட்ட பில்கள் & தொகை)
            </button>

            <button
              onClick={() => setActiveTab('pending')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.6rem 1.25rem',
                borderRadius: '0.5rem',
                border: activeTab === 'pending' || activeTab === 'tasks' ? '2px solid #ef4444' : '1.5px solid #fca5a5',
                backgroundColor: activeTab === 'pending' || activeTab === 'tasks' ? '#fef2f2' : '#ffffff',
                color: '#991b1b',
                fontWeight: '700',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.9rem'
              }}
            >
              <span style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span>
              Pending bills & Amount (நிலுவையில் உள்ள பில்கள் & தொகை)
            </button>

            {/* Recycle Bin Button */}
            <button
              onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.6rem 1.25rem',
                borderRadius: '0.5rem',
                border: activeTab === 'deleted' ? '2px solid #e11d48' : '1.5px solid #fecdd3',
                backgroundColor: activeTab === 'deleted' ? '#fff1f2' : '#ffffff',
                color: '#9f1239',
                fontWeight: '700',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.9rem'
              }}
            >
              <RecycleBinIcon size={18} />
              Recycle Bin (குப்பைத் தொட்டி / நீக்கப்பட்டவை)
              {(deletedBillsStats.count > 0 || deletedBills.length > 0 || deletedBillsCount > 0) && (
                <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '9999px', fontWeight: '800' }}>
                  {deletedBillsStats.count || deletedBills.length || deletedBillsCount}
                </span>
              )}
            </button>

            {['JAO', 'JAO_APPROVER'].includes(assistantType) && (
              <button
                onClick={() => setActiveTab('company_approvals')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '0.5rem',
                  border: activeTab === 'company_approvals' ? '2px solid #4f46e5' : '1.5px solid #c7d2fe',
                  backgroundColor: activeTab === 'company_approvals' ? '#eef2ff' : '#ffffff',
                  color: '#3730a3',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                  fontSize: '0.9rem'
                }}
              >
                <span style={{ fontSize: '1.1rem' }}>🏢</span>
                New Company Approvals (புதிய நிறுவன அனுமதி)
                {pendingCompanyApprovals.length > 0 && (
                  <span style={{ backgroundColor: '#ef4444', color: 'white', fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '9999px', fontWeight: '800' }}>
                    {pendingCompanyApprovals.length}
                  </span>
                )}
              </button>
            )}

            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <>
                <button
                  onClick={() => setActiveTab('forwarded')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.6rem 1.25rem',
                    borderRadius: '0.5rem',
                    border: activeTab === 'forwarded' ? '2px solid #3b82f6' : '1.5px solid #93c5fd',
                    backgroundColor: activeTab === 'forwarded' ? '#eff6ff' : '#ffffff',
                    color: '#1e3a8a',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                    fontSize: '0.9rem'
                  }}
                >
                  <span style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#3b82f6', display: 'inline-block' }}></span>
                  Forwarded to JAO (JAO-விற்கு அனுப்பப்பட்டவை)
                </button>

                <button
                  onClick={() => setActiveTab('all')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.6rem 1.25rem',
                    borderRadius: '0.5rem',
                    border: activeTab === 'all' ? '2px solid #6b7280' : '1.5px solid #d1d5db',
                    backgroundColor: activeTab === 'all' ? '#f3f4f6' : '#ffffff',
                    color: '#374151',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                    fontSize: '0.9rem'
                  }}
                >
                  <span style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#6b7280', display: 'inline-block' }}></span>
                  All Bills (அனைத்தும்)
                </button>
              </>
            )}
          </div>

          {error && <div className="error-alert">{error}</div>}

          {/* Always Visible Bulk Selection & Forwarding Bar */}
          <div style={{ 
            backgroundColor: selectedBills.size > 0 ? '#fdf2f8' : '#f8fafc', 
            padding: '0.85rem 1.25rem', 
            borderRadius: '0.6rem', 
            marginBottom: '1rem', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between', 
            border: selectedBills.size > 0 ? '1.5px solid #fbcfe8' : '1px solid #e2e8f0',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '700', color: '#1e293b', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input 
                  type="checkbox"
                  checked={filteredBills.length > 0 && selectedBills.size === filteredBills.length}
                  onChange={handleSelectAll}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#be185d' }}
                />
                Select All Bills ({filteredBills.length})
              </label>
              {selectedBills.size > 0 && (
                <span style={{ backgroundColor: '#be185d', color: 'white', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: '700' }}>
                  {selectedBills.size} Selected
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {assistantType === 'RC' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>Target Assistant:</span>
                  <select
                    value={bulkTargetAssistant}
                    onChange={(e) => setBulkTargetAssistant(e.target.value)}
                    style={{ 
                      padding: '0.45rem 0.75rem', 
                      fontSize: '0.88rem', 
                      borderRadius: '0.35rem', 
                      border: '2px solid #be185d', 
                      backgroundColor: '#ffffff', 
                      color: '#be185d', 
                      fontWeight: '800', 
                      cursor: 'pointer'
                    }}
                  >
                    <option value="A1">Bill Section-2 (A1)</option>
                    <option value="A2">Bill Section-3 (A2)</option>
                    <option value="A3">CMCHIS (A3)</option>
                  </select>
                </div>
              )}

              {/* Return / Back Push Button */}
              {assistantType !== 'RC' && (
                <button
                  onClick={handleBulkReturn}
                  disabled={selectedBills.size === 0}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#d97706' : '#cbd5e1', 
                    color: 'white', 
                    padding: '0.5rem 1.1rem', 
                    borderRadius: '0.35rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: selectedBills.size > 0 ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem',
                    fontSize: '0.9rem'
                  }}
                >
                  <ArrowLeft size={16} />
                  Return / Back push ({selectedBills.size})
                </button>
              )}

              {/* Render Bulk Approve & Pay on Pending tab, and Bulk Paid on Paid tab */}
              {activeTab === 'paid' ? (
                <button
                  onClick={handleBulkPaid}
                  disabled={selectedBills.size === 0}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#7c3aed' : '#cbd5e1', 
                    color: 'white', 
                    padding: '0.5rem 1.1rem', 
                    borderRadius: '0.35rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: selectedBills.size > 0 ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem',
                    fontSize: '0.9rem'
                  }}
                >
                  <Check size={16} />
                  Bulk Paid ({selectedBills.size})
                </button>
              ) : (
                <button
                  onClick={handleBulkForwardToDistribute}
                  disabled={selectedBills.size === 0 || isForwardingBulk}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#4f46e5' : '#cbd5e1', 
                    color: 'white', 
                    padding: '0.5rem 1.1rem', 
                    borderRadius: '0.35rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: selectedBills.size > 0 && !isForwardingBulk ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem',
                    fontSize: '0.9rem',
                    boxShadow: selectedBills.size > 0 ? '0 2px 4px rgba(79, 70, 229, 0.3)' : 'none'
                  }}
                >
                  <ArrowRight size={16} />
                  {isForwardingBulk 
                    ? 'Processing...' 
                    : assistantType === 'RC' 
                    ? `Bulk Forward to Assistant (${selectedBills.size})` 
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO')
                    ? `Bulk Forward to JAO (${selectedBills.size})`
                    : (assistantType === 'JAO' || assistantType === 'JAO_APPROVER')
                    ? `Bulk Approve & Close (${selectedBills.size})`
                    : `Bulk Forward for Verifier (${selectedBills.size})`}
                </button>
              )}

              {/* Bulk Payment Button for A1, A2, A3 */}
              {['A1', 'A2', 'A3'].includes(assistantType) && (
                <button
                  onClick={openBulkEditModal}
                  disabled={selectedBills.size === 0}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#059669' : '#cbd5e1', 
                    color: 'white', 
                    padding: '0.5rem 1.1rem', 
                    borderRadius: '0.35rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: selectedBills.size > 0 ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem',
                    fontSize: '0.9rem',
                    boxShadow: selectedBills.size > 0 ? '0 2px 4px rgba(5, 150, 105, 0.25)' : 'none'
                  }}
                >
                  <CreditCard size={16} />
                  Bulk Payment ({selectedBills.size}) {selectedBillsSummary.netSum > 0 ? `• ₹${selectedBillsSummary.formattedNetSum}` : ''}
                </button>
              )}

              {/* Bulk Delete Button */}
              <button
                onClick={handleBulkDelete}
                disabled={selectedBills.size === 0}
                style={{ 
                  backgroundColor: selectedBills.size > 0 ? '#dc2626' : '#cbd5e1', 
                  color: 'white', 
                  padding: '0.5rem 1rem', 
                  borderRadius: '0.35rem', 
                  border: 'none', 
                  fontWeight: '600', 
                  cursor: selectedBills.size > 0 ? 'pointer' : 'not-allowed', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.4rem',
                  fontSize: '0.88rem'
                }}
              >
                <Trash2 size={16} />
                Bulk Delete ({selectedBills.size})
              </button>

              {/* Clear All Dashboard Bills Button (Reset to 0) */}
              <button
                onClick={handleClearAllDashboardBills}
                style={{ 
                  backgroundColor: '#7f1d1d', 
                  color: 'white', 
                  padding: '0.5rem 1rem', 
                  borderRadius: '0.35rem', 
                  border: 'none', 
                  fontWeight: '700', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.4rem',
                  fontSize: '0.88rem',
                  boxShadow: '0 2px 4px rgba(127, 29, 29, 0.25)'
                }}
                title="அனைத்துப் பில்களையும் நீக்கி எண்ணிக்கையை 0 என மாற்று"
              >
                <Trash2 size={16} />
                Clear All ({bills.length})
              </button>
              
              {/* Clear Selection Button */}
              {selectedBills.size > 0 && (
                <button
                  onClick={() => setSelectedBills(new Set())}
                  style={{ backgroundColor: 'transparent', color: '#831843', border: '1px solid #fbcfe8', padding: '0.45rem 0.75rem', borderRadius: '0.35rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
                >
                  Clear Selection
                </button>
              )}
            </div>
          </div>

          
          {/* Gross Amount & Level Auto Filter Dropdown (per Diagram) */}
          {['OS', 'OS_VERIFIER', 'SD', 'DO', 'JAO', 'JAO_APPROVER'].includes(assistantType) && (
            <div style={{ 
              backgroundColor: '#ffffff', 
              padding: '1rem 1.25rem', 
              borderRadius: '0.6rem', 
              border: '2px solid #fbcfe8', 
              marginBottom: '1rem', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '1rem', 
              flexWrap: 'wrap', 
              boxShadow: '0 2px 5px rgba(190, 24, 93, 0.08)' 
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800', color: '#be185d', fontSize: '0.95rem' }}>
                <Filter size={20} color="#be185d" />
                <span>Select Bill Gross Amount-B2,B3,CMCHIS:</span>
              </div>
              <select
                value={selectedGrossSectionFilter}
                onChange={(e) => setSelectedGrossSectionFilter(e.target.value)}
                style={{
                  flexGrow: 1,
                  minWidth: '280px',
                  maxWidth: '550px',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '0.4rem',
                  border: '2px solid #be185d',
                  backgroundColor: '#fff5f7',
                  color: '#831843',
                  fontWeight: '800',
                  fontSize: '0.92rem',
                  cursor: 'pointer'
                }}
              >
                <option value="ALL">All Gross Amounts & Sections (அனைத்து Gross Amount & பிரிவுகள்)</option>
                {grossSectionOptions.map(opt => (
                  <option key={opt.key} value={opt.key}>
                    ₹{opt.grossAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} - {opt.sectionCode} ({opt.count} Bills)
                  </option>
                ))}
              </select>
              {selectedGrossSectionFilter !== 'ALL' && (
                <button
                  onClick={() => setSelectedGrossSectionFilter('ALL')}
                  style={{
                    padding: '0.5rem 0.9rem',
                    borderRadius: '0.35rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Clear Filter
                </button>
              )}
            </div>
          )}

          {activeTab === 'company_approvals' ? (
            <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflow: 'hidden', border: '1.5px solid #e2e8f0', marginBottom: '2rem' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#1e293b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    🏢 New Company Approval Requests – Pending (புதிய நிறுவன அனுமதி)
                    <span style={{ backgroundColor: '#4f46e5', color: 'white', fontSize: '0.8rem', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {pendingCompanyApprovals.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                    Billing Entry-லிருந்து சமர்ப்பிக்கப்பட்ட புதிய நிறுவனங்களை சரிபார்த்து Master List-ல் சேர்க்க Approval வழங்கவும்.
                  </p>
                </div>
                <button
                  onClick={fetchPendingCompanyApprovals}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 1rem', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '0.375rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                >
                  <RefreshCw size={14} /> Refresh Requests
                </button>
              </div>

              <div style={{ overflowX: 'auto', padding: '1rem' }}>
                {companyApprovalLoading ? (
                  <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading pending company requests...</div>
                ) : pendingCompanyApprovals.length === 0 ? (
                  <div style={{ padding: '3.5rem', textAlign: 'center', color: '#94a3b8' }}>
                    <CheckCircle2 size={52} style={{ color: '#10b981', margin: '0 auto 0.75rem' }} />
                    <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.2rem' }}>No Pending Company Approvals</h3>
                    <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: '#64748b' }}>All submitted company requests have been verified and processed.</p>
                  </div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', textAlign: 'left' }}>
                    <thead style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                      <tr>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>#</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Request Date</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Company Name</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Full Address</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>GST Number</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Phone</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Bank & IFSC</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Requested By</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700' }}>Bill Ref</th>
                        <th style={{ padding: '0.75rem', color: '#334155', fontWeight: '700', textAlign: 'center' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingCompanyApprovals.map((req, idx) => (
                        <tr key={req.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                          <td style={{ padding: '0.75rem', fontWeight: '700', color: '#64748b' }}>{idx + 1}</td>
                          <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{req.requestDate || '—'}</td>
                          <td style={{ padding: '0.75rem', fontWeight: '700', color: '#1e3a8a' }}>{req.name}</td>
                          <td style={{ padding: '0.75rem', maxWidth: '200px' }}>{req.address || '—'}</td>
                          <td style={{ padding: '0.75rem', fontWeight: '600' }}>{req.gstNumber || '—'}</td>
                          <td style={{ padding: '0.75rem' }}>{req.phoneNumber || '—'}</td>
                          <td style={{ padding: '0.75rem' }}>
                            <div style={{ fontWeight: '600', color: '#0f172a' }}>{req.bankAccountNumber || '—'}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{req.ifscCode || '—'}</div>
                          </td>
                          <td style={{ padding: '0.75rem', color: '#475569' }}>{req.requestedBy || 'Billing User'}</td>
                          <td style={{ padding: '0.75rem', color: '#64748b' }}>{req.billReference || '—'}</td>
                          <td style={{ padding: '0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                              <button
                                onClick={() => handleApproveCompany(req)}
                                style={{ backgroundColor: '#059669', color: 'white', border: 'none', padding: '0.45rem 0.9rem', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.82rem', boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)' }}
                                title="Approve and Add to Company Master"
                              >
                                <Check size={14} /> Approve & Add
                              </button>
                              <button
                                onClick={() => handleRejectCompany(req)}
                                style={{ backgroundColor: '#dc2626', color: 'white', border: 'none', padding: '0.45rem 0.8rem', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.82rem' }}
                                title="Reject Request"
                              >
                                <X size={14} /> Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : activeTab === 'deleted' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
              {/* Header Banner */}
              <div style={{ backgroundColor: '#fff1f2', padding: '1.25rem 1.5rem', borderRadius: '0.8rem', border: '2px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ backgroundColor: '#e11d48', color: 'white', padding: '0.6rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <RecycleBinIcon size={28} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, color: '#9f1239', fontSize: '1.35rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      நீக்கப்பட்ட பில்கள் பட்டியல் (Recycle Bin / Deleted Bills Archive)
                      <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.82rem', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontWeight: '800' }}>
                        {deletedBills.length}
                      </span>
                    </h2>
                    <span style={{ fontSize: '0.85rem', color: '#be123c', fontWeight: '600' }}>
                      நீக்கப்பட்ட பில்களை மேற்பார்வையிடலாம், மீண்டும் நிலைக்கு (Restore) கொண்டுவரலாம் அல்லது பில்லிங் என்ட்ரிக்கு (Push Back) அனுப்பலாம்.
                    </span>
                  </div>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <button
                    onClick={fetchDeletedBills}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.9rem', backgroundColor: '#ffffff', color: '#9f1239', border: '1.5px solid #fecdd3', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                  >
                    <RefreshCw size={14} /> Refresh
                  </button>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#881337', fontWeight: '700', display: 'block' }}>TOTAL DELETED AMOUNT</span>
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#9f1239' }}>
                      ₹{deletedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Search & Actions Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: 'white', padding: '0.85rem 1.25rem', borderRadius: '0.6rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #fecdd3' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', flex: 1 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: '700', color: '#881337', fontSize: '0.9rem' }}>
                    <input
                      type="checkbox"
                      checked={filteredDeletedBills.length > 0 && selectedBills.size === filteredDeletedBills.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedBills(new Set(filteredDeletedBills.map(b => b.id)));
                        } else {
                          setSelectedBills(new Set());
                        }
                      }}
                      style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#e11d48' }}
                    />
                    Select All ({filteredDeletedBills.length})
                  </label>

                  <div style={{ position: 'relative', minWidth: '220px', maxWidth: '400px', flexGrow: 1 }}>
                    <input
                      type="text"
                      placeholder="Search deleted bills (Reg No, Company, Invoice, Reason)..."
                      value={deletedBillsSearch}
                      onChange={(e) => setDeletedBillsSearch(e.target.value)}
                      style={{ width: '100%', padding: '0.45rem 0.75rem 0.45rem 2rem', borderRadius: '0.4rem', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                    <Search size={14} style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    {deletedBillsSearch && (
                      <X size={14} style={{ position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', cursor: 'pointer' }} onClick={() => setDeletedBillsSearch('')} />
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {/* Restore All */}
                  <button
                    onClick={handleRestoreAllDeletedBills}
                    disabled={deletedBills.length === 0 || loading}
                    style={{
                      padding: '0.5rem 0.9rem',
                      backgroundColor: '#10b981',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: (deletedBills.length === 0 || loading) ? 'not-allowed' : 'pointer',
                      opacity: (deletedBills.length === 0 || loading) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.85rem',
                      boxShadow: '0 2px 4px rgba(16, 185, 129, 0.2)'
                    }}
                    title="Restore all deleted bills back to active workflow"
                  >
                    <RefreshCw size={14} /> Restore All ({deletedBills.length})
                  </button>

                  {/* Restore Selected */}
                  <button
                    onClick={handleBulkRestoreDeletedBills}
                    disabled={selectedBills.size === 0 || loading}
                    style={{
                      padding: '0.5rem 0.9rem',
                      backgroundColor: '#059669',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: (selectedBills.size === 0 || loading) ? 'not-allowed' : 'pointer',
                      opacity: (selectedBills.size === 0 || loading) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.85rem',
                      boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
                    }}
                    title="Restore selected deleted bills to active workflow"
                  >
                    <Check size={14} /> Restore Selected ({selectedBills.size})
                  </button>

                  {/* Push Back Selected */}
                  <button
                    onClick={() => handleBulkPushBackDeletedBills(bulkTargetAssistant || 'BILL_ENTRY')}
                    disabled={selectedBills.size === 0 || loading}
                    style={{
                      padding: '0.5rem 0.9rem',
                      backgroundColor: '#2563eb',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: (selectedBills.size === 0 || loading) ? 'not-allowed' : 'pointer',
                      opacity: (selectedBills.size === 0 || loading) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.85rem',
                      boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                    title="Push back selected bills to Billing Entry"
                  >
                    <ArrowLeft size={14} /> Push Back Selected ({selectedBills.size})
                  </button>

                  {/* Permanently Delete Selected */}
                  <button
                    onClick={handleBulkPermanentDeleteDeletedBills}
                    disabled={selectedBills.size === 0 || loading}
                    style={{
                      padding: '0.5rem 0.9rem',
                      backgroundColor: '#dc2626',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: (selectedBills.size === 0 || loading) ? 'not-allowed' : 'pointer',
                      opacity: (selectedBills.size === 0 || loading) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.85rem',
                      boxShadow: '0 2px 4px rgba(220, 38, 38, 0.2)'
                    }}
                    title="Permanently erase selected bills from archive"
                  >
                    <Trash2 size={14} /> Purge Selected ({selectedBills.size})
                  </button>

                  {/* Permanently Empty Recycle Bin */}
                  <button
                    onClick={handlePermanentDeleteAllDeletedBills}
                    disabled={deletedBills.length === 0 || loading}
                    style={{
                      padding: '0.5rem 0.9rem',
                      backgroundColor: '#7f1d1d',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '800',
                      cursor: (deletedBills.length === 0 || loading) ? 'not-allowed' : 'pointer',
                      opacity: (deletedBills.length === 0 || loading) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.85rem',
                      boxShadow: '0 2px 4px rgba(127, 29, 29, 0.2)'
                    }}
                    title="Permanently empty the entire Recycle Bin (Reset to 0)"
                  >
                    <RecycleBinIcon size={16} /> Empty Bin ({deletedBills.length})
                  </button>

                  {selectedBills.size > 0 && (
                    <button
                      onClick={() => setSelectedBills(new Set())}
                      style={{ padding: '0.45rem 0.75rem', backgroundColor: 'transparent', color: '#64748b', border: '1px solid #cbd5e1', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.82rem' }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Deleted Bills Table */}
              <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden', border: '1px solid #fecdd3' }}>
                <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none' }}>
                  <table className="master-table" style={{ width: 'max-content', minWidth: '100%' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 10, backgroundColor: '#fff1f2', borderBottom: '2px solid #fecdd3' }}>
                      <tr>
                        <th style={{ width: '45px' }}>
                          <input
                            type="checkbox"
                            checked={filteredDeletedBills.length > 0 && selectedBills.size === filteredDeletedBills.length}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBills(new Set(filteredDeletedBills.map(b => b.id)));
                              } else {
                                setSelectedBills(new Set());
                              }
                            }}
                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#e11d48' }}
                          />
                        </th>
                        <th style={{ width: '55px', color: '#9f1239' }}>S.No</th>
                        <th style={{ color: '#9f1239' }}>Bill Register No</th>
                        <th style={{ color: '#9f1239' }}>Deleted Date & Time</th>
                        <th style={{ color: '#9f1239' }}>Deleted By / Stage</th>
                        <th style={{ color: '#9f1239' }}>Company Name</th>
                        <th style={{ color: '#9f1239' }}>Address</th>
                        <th style={{ color: '#9f1239' }}>Invoice No</th>
                        <th style={{ color: '#9f1239' }}>Invoice Date</th>
                        <th style={{ textAlign: 'right', color: '#9f1239', backgroundColor: '#ffe4e6' }}>Invoice Amount (₹)</th>
                        <th style={{ color: '#9f1239' }}>Supply Order No & Date</th>
                        <th style={{ color: '#9f1239' }}>Delete Reason</th>
                        <th style={{ textAlign: 'center', position: 'sticky', right: 0, backgroundColor: '#fff1f2', zIndex: 1, color: '#9f1239' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deletedBillsLoading ? (
                        <tr><td colSpan="13" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Loading deleted bills archive...</td></tr>
                      ) : filteredDeletedBills.length === 0 ? (
                        <tr>
                          <td colSpan="13" style={{ textAlign: 'center', padding: '3.5rem', color: '#64748b' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                              <RecycleBinIcon size={48} />
                              <div style={{ fontSize: '1.1rem', fontWeight: '700', color: '#1e293b' }}>
                                {deletedBillsSearch ? 'No deleted bills match your search criteria.' : 'Recycle Bin is Empty (நீக்கப்பட்ட பில்கள் எதுவும் இல்லை)'}
                              </div>
                              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                                All active bills are safely managed in their respective workflows.
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredDeletedBills.map((b, idx) => {
                          const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
                          const cName = parts[0] ? parts[0].trim() : (b.companyName || '-');
                          const cAddr = parts.length > 1 ? parts.slice(1).join(', ').trim() : '-';
                          return (
                            <tr key={b.id || idx} style={{ backgroundColor: selectedBills.has(b.id) ? '#fff1f2' : (idx % 2 === 0 ? '#fff' : '#fff5f5') }}>
                              <td>
                                <input
                                  type="checkbox"
                                  checked={selectedBills.has(b.id)}
                                  onChange={() => {
                                    setSelectedBills(prev => {
                                      const next = new Set(prev);
                                      if (next.has(b.id)) next.delete(b.id);
                                      else next.add(b.id);
                                      return next;
                                    });
                                  }}
                                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#e11d48' }}
                                />
                              </td>
                              <td>{idx + 1}</td>
                              <td style={{ fontWeight: '700', color: '#9f1239' }}>{b.billRegisterNo || '-'}</td>
                              <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', color: '#64748b' }}>
                                {b.deletedAt ? new Date(b.deletedAt).toLocaleString('en-IN') : '-'}
                              </td>
                              <td>
                                <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.2rem 0.55rem', borderRadius: '0.3rem', fontSize: '0.78rem', fontWeight: '700' }}>
                                  {b.deletedBy || 'User'} ({b.deletedFromStage || 'Dashboard'})
                                </span>
                              </td>
                              <td style={{ maxWidth: '160px', fontWeight: '600', color: '#1e3a8a' }}>{cName}</td>
                              <td style={{ maxWidth: '180px', fontSize: '0.82rem', color: '#475569' }}>{cAddr}</td>
                              <td style={{ fontWeight: '600' }}>{b.invoiceNo || '-'}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>{b.invoiceDate || '-'}</td>
                              <td style={{ textAlign: 'right', fontWeight: '800', color: '#9f1239', backgroundColor: '#fff1f2' }}>
                                ₹{parseFloat(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                {b.supplyOrderNo || '-'}{b.supplyOrderDate ? ` (${b.supplyOrderDate})` : ''}
                              </td>
                              <td style={{ maxWidth: '160px', fontSize: '0.82rem', color: '#b91c1c' }}>
                                {b.deleteReason || 'Deleted'}
                              </td>
                              <td style={{ textAlign: 'center', position: 'sticky', right: 0, backgroundColor: selectedBills.has(b.id) ? '#fff1f2' : (idx % 2 === 0 ? '#fff' : '#fff5f5'), zIndex: 1, whiteSpace: 'nowrap' }}>
                                <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center' }}>
                                  <button
                                    onClick={() => handleRestoreDeletedBill(b.id)}
                                    style={{ padding: '0.35rem 0.6rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                                    title="Restore bill back to active workflow"
                                  >
                                    <RefreshCw size={12} /> Restore
                                  </button>
                                  <button
                                    onClick={() => handlePushBackDeletedBill(b, 'BILLING_ENTRY')}
                                    style={{ padding: '0.35rem 0.6rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                                    title="Push back to Billing Entry"
                                  >
                                    <ArrowLeft size={12} /> Push Back
                                  </button>
                                  <button
                                    onClick={() => setViewingDeletedBill(b)}
                                    style={{ padding: '0.35rem 0.5rem', backgroundColor: '#0284c7', color: 'white', border: 'none', borderRadius: '0.3rem', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center' }}
                                    title="View Bill Details"
                                  >
                                    <Eye size={13} />
                                  </button>
                                  <button
                                    onClick={() => handlePermanentDeleteDeletedBill(b.id)}
                                    style={{ padding: '0.35rem 0.5rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.3rem', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center' }}
                                    title="Permanently Delete Bill"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <>
          <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', maxWidth: '700px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#be185d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                Advanced Filters
              </h3>
            </div>

            {filters.map((filter, index) => (
              <div key={index} style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder={`Search by ${filter.column}...`}
                  value={filter.value}
                  onChange={(e) => updateFilter(index, 'value', e.target.value)}
                  list={filter.column === 'Company Name' ? 'assistant-company-suggestions' : undefined}
                  style={{ flexGrow: 1, padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', minWidth: '150px' }}
                />
                {filter.column === 'Company Name' && (
                  <datalist id="assistant-company-suggestions">
                    {uniqueCompanies.map(c => <option key={c} value={c} />)}
                  </datalist>
                )}
                <select
                  value={filter.column}
                  onChange={(e) => updateFilter(index, 'column', e.target.value)}
                  style={{ padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', backgroundColor: 'white', minWidth: '150px' }}
                >
                  <option value="All Columns">All Columns</option>
                  {FILTER_COLUMNS.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
                {filters.length > 1 && (
                  <button
                    onClick={() => removeFilter(index)}
                    style={{ padding: '0.75rem', borderRadius: '0.5rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                    title="Remove Filter"
                  >
                    X
                  </button>
                )}
              </div>
            ))}
            <div>
              <button
                onClick={addFilter}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.5rem', border: '1px dashed #be185d', backgroundColor: 'transparent', color: '#be185d', cursor: 'pointer', fontWeight: '500', fontSize: '0.9rem' }}
              >
                + Add Filter
              </button>
            </div>
          </div>

          {/* Section Header Card */}
          {activeTab === 'paid' ? (
            <div style={{ backgroundColor: '#ecfdf5', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #a7f3d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#10b981', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    செலுத்தப்பட்ட/ முடிக்கப்பட்ட பில்கள் பட்டியல்
                    <span style={{ backgroundColor: '#10b981', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {paidBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#047857', fontWeight: '600' }}>
                    அங்கீகரிக்கப்பட்ட, செலுத்தப்பட்ட அல்லது முடிக்கப்பட்ட பில்கள்.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ backgroundColor: '#fdf2f8', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #fbcfe8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#be185d', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#831843', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நிலுவையில் உள்ள பில்கள் பட்டியல்
                    <span style={{ backgroundColor: '#be185d', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {bills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#9d174d', fontWeight: '600' }}>
                    அங்கீகாரம் / பணம் செலுத்தப்பட வேண்டிய பில்கள்.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="table-responsive" style={{ backgroundColor: 'white', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflowX: 'auto', paddingBottom: '1rem' }}>
            {loading ? (
              <div className="loading-state" style={{ padding: '2rem', textAlign: 'center' }}>Loading your tasks...</div>
            ) : (activeTab === 'paid' ? paidBills : bills).length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
                <ClipboardCheck size={48} className="empty-icon" style={{ color: activeTab === 'paid' ? '#10b981' : '#be185d', margin: '0 auto 1rem' }} />
                <h3>
                  {activeTab === 'paid'
                    ? 'No Paid / Closed Bills Found'
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                      ? 'No Bills Available / No Bills Assigned for Verification'
                      : 'No Tasks Assigned')}
                </h3>
                <p>
                  {activeTab === 'paid'
                    ? 'There are no completed or paid bills to display.'
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                      ? 'You have no bills for verification at this time.'
                  : 'You have no pending bills to process at this time.')}
                </p>
              </div>
            ) : (
              <table className="table table-bordered table-hover" style={{ width: 'max-content', borderCollapse: 'collapse', textAlign: 'left', minWidth: '100%' }}>
                <thead style={{ backgroundColor: '#fdf2f8', borderBottom: '2px solid #fbcfe8' }}>
                  <tr>
                    <th style={{ padding: '0.75rem', width: '40px' }}>
                      <input 
                        type="checkbox" 
                        checked={filteredBills.length > 0 && selectedBills.size === filteredBills.length}
                        onChange={handleSelectAll}
                        style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#be185d' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Sl.No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Bill Register No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Status</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Received Date</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Company Name</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Address</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Invoice No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Invoice Date</th>
                    <th style={{ padding: '0.75rem', color: '#1e3a8a', backgroundColor: '#eff6ff', fontWeight: '600', fontSize: '0.85rem' }}>Invoice Amount (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#1e3a8a', backgroundColor: '#eff6ff', fontWeight: '600', fontSize: '0.85rem' }}>Running Total (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', backgroundColor: '#fff1f2', fontWeight: '600', fontSize: '0.85rem' }}>No. of Days Pending</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order Date</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Sub Head</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Detail Head</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Stock Book Name</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Stock Book Page No</th>
                    {assistantType !== 'RC' && (
                      <>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem', borderLeft: '2px solid #34d399' }}>Payment Status (Auto)</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Payment Mode</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Paid Invoice Amount</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Bill Gross Amount</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Paid Date</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Payment Cheque/Token No</th>
                      </>
                    )}
                    {assistantType !== 'JAO' && assistantType !== 'JAO_APPROVER' && (
                      <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem', position: 'sticky', right: 0, backgroundColor: '#fdf2f8', zIndex: 1 }}>Action</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {billsWithStats.map((bill, index) => {
                    const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
                    const cName = parts[0] || '-';
                    const cAddr = parts.length > 1 ? parts.slice(1).join(', ') : '-';
                    return (
                    <tr key={bill.id} style={{ borderBottom: '1px solid #fbcfe8', fontSize: '0.9rem', backgroundColor: selectedBills.has(bill.id) ? '#fdf2f8' : 'transparent' }}>
                      <td style={{ padding: '0.75rem' }}>
                        <input 
                          type="checkbox" 
                          checked={selectedBills.has(bill.id)}
                          onChange={() => handleSelectBill(bill.id)}
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#be185d' }}
                        />
                      </td>
                      <td style={{ padding: '0.75rem' }}>{index + 1}</td>
                      <td style={{ padding: '0.75rem', fontWeight: '600' }}>{formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id)}</td>
                      <td style={{ padding: '0.75rem' }}>
                        {bill.status === 'REJECTED' ? (
                          <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ❌ Rejected
                          </span>
                        ) : bill.status === 'FORWARDED_TO_DISTRIBUTE' ? (
                          <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ✓ Forwarded to DO
                          </span>
                        ) : (bill.paymentMode || bill.paymentChequeTokenNo || bill.paidDate) ? (
                          <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            📋 Ready to Forward
                          </span>
                        ) : (
                          <span style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ⏳ Pending Update
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.receivedDate}</td>
                      <td style={{ padding: '0.75rem', maxWidth: '130px' }}>{cName?.length > 25 ? cName.substring(0, 25) + '...' : cName}</td>
                      <td style={{ padding: '0.75rem', maxWidth: '180px' }}>{cAddr}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.invoiceNo}</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.invoiceDate}</td>
                      <td style={{ padding: '0.75rem', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                        ₹{(parseFloat(bill.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '0.75rem', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                        ₹{(bill.runningTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '0.75rem', fontWeight: '800', color: '#9f1239', backgroundColor: '#fff1f2' }}>
                        📅 {bill.daysPending}
                      </td>
                      <td style={{ padding: '0.75rem' }}>{bill.supplyOrderNo}</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.supplyOrderDate}</td>
                      <td style={{ padding: '0.75rem' }}>{getSubHead(bill)}</td>
                      <td style={{ padding: '0.75rem' }}>{getDetailHead(bill)}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.stockBookName}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.stockBookPageNo}</td>
                      
                      {/* Payment Details Columns */}
                      {assistantType !== 'RC' && (
                        <>
                          <td style={{ padding: '0.75rem', borderLeft: '2px solid #a7f3d0' }}>
                            <span style={{ 
                              backgroundColor: (bill.pendingPaid === 'Paid' || bill.status === 'PAID_CLOSED') ? '#dcfce7' : (bill.paymentMode || bill.paidDate || bill.pendingPaid === 'Process') ? '#e0f2fe' : '#fef3c7', 
                              color: (bill.pendingPaid === 'Paid' || bill.status === 'PAID_CLOSED') ? '#15803d' : (bill.paymentMode || bill.paidDate || bill.pendingPaid === 'Process') ? '#0369a1' : '#92400e', 
                              padding: '0.25rem 0.6rem', 
                              borderRadius: '9999px', 
                              fontSize: '0.75rem', 
                              fontWeight: '700', 
                              whiteSpace: 'nowrap' 
                            }}>
                              {bill.pendingPaid || 'Pending'}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem' }}>{bill.paymentMode || '-'}</td>
                          <td style={{ padding: '0.75rem' }}>{ (bill.paidInvoiceAmount !== null && bill.paidInvoiceAmount !== undefined && bill.paidInvoiceAmount !== '') ? bill.paidInvoiceAmount : (bill.amount || '-') }</td>
                          <td style={{ padding: '0.75rem' }}>{ bill.billNetAmount || '-' }</td>
                          <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.paidDate || '-'}</td>
                          <td style={{ padding: '0.75rem' }}>{bill.paymentChequeTokenNo || '-'}</td>
                        </>
                      )}
                      
                      {assistantType !== 'JAO' && assistantType !== 'JAO_APPROVER' && (
                        <td style={{ padding: '0.75rem', position: 'sticky', right: 0, backgroundColor: '#fff', borderLeft: '1px solid #f3f4f6', zIndex: 1 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                            {assistantType === 'RC' && (
                              <select 
                                value={rowTargetAssistants[bill.id] || 'A1'}
                                onChange={(e) => setRowTargetAssistants(prev => ({ ...prev, [bill.id]: e.target.value }))}
                                style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem', borderRadius: '0.25rem', border: '1.5px solid #4f46e5', backgroundColor: '#f5f3ff', color: '#3730a3', fontWeight: '700', cursor: 'pointer' }}
                              >
                                <option value="A1">Bill Section-2</option>
                                <option value="A2">Bill Section-3</option>
                                <option value="A3">CMCHIS</option>
                              </select>
                            )}
                            <button 
                              onClick={() => handleStageForward(bill)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                              <ArrowRight size={13} /> {assistantType === 'RC' ? 'Forward to Assistant' : assistantType === 'ASST' ? 'Forward to OS' : assistantType === 'OS' ? 'Forward to JAO' : 'Final Approve'}
                            </button>
                            {assistantType !== 'RC' && (
                              <button 
                                onClick={() => handleStageReturn(bill)}
                                style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#d97706', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                              >
                                <ArrowLeft size={13} /> Return
                              </button>
                            )}
                            <button 
                              onClick={() => handleDeleteBill(bill)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        </td>
                      )}

                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          </>
          )}
        </div>
      </main>

      {/* Edit Modal */}
      {(editingBill || isBulkEditing) && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.5rem', width: '90%', maxWidth: '500px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: 0, color: '#1e293b' }}>
                {isBulkEditing ? `Bulk Update ${selectedBills.size} Bills` : 'Update Payment Details'}
              </h3>
              <button onClick={() => { setEditingBill(null); setIsBulkEditing(false); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>
            
            {modalError && (
              <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: '0.375rem', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1rem', border: '1.5px solid #fca5a5', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>⚠️</span> {modalError}
              </div>
            )}
            
            <form onSubmit={isBulkEditing ? handleBulkEditSubmit : handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '600', color: '#475569' }}>
                  Payment Status (Auto)
                </label>
                <input 
                  type="text" 
                  value="Pending" 
                  readOnly
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#475569', cursor: 'not-allowed', fontWeight: '600' }}
                />
                <p style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.25rem' }}>* Status updates automatically based on workflow.</p>
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '700', color: '#1e293b' }}>
                  Payment Mode <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                </label>
                <select 
                  value={editForm.paymentMode} 
                  onChange={(e) => setEditForm({...editForm, paymentMode: e.target.value})}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '0.35rem', border: '1.5px solid #cbd5e1', backgroundColor: 'white', fontWeight: '600' }}
                >
                  <option value="">Select Mode...</option>
                  <option value="IFHRM">IFHRM</option>
                  <option value="NEFT">NEFT</option>
                  <option value="CMCHIS">CMCHIS</option>
                  <option value="SNA-CEMONCE">SNA-CEMONCE</option>
                  <option value="SNATAEI">SNATAEI</option>
                  <option value="SNA-SNCU">SNA-SNCU</option>
                  <option value="KAVAKALP">KAVAKALP</option>
                  <option value="NQAS">NQAS</option>
                  <option value="BMW">BMW</option>
                  <option value="LAKSHAYA">LAKSHAYA</option>
                  <option value="JSY-ADMIN">JSY-ADMIN</option>
                  <option value="CMCHIS-NK48">CMCHIS-NK48</option>
                  <option value="OTHERS">OTHERS</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '700', color: '#1e293b' }}>
                    Bill Net Amount (Auto Lock) <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                  </label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editForm.paidInvoiceAmount} 
                    readOnly
                    style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '0.35rem', border: '1.5px solid #cbd5e1', fontSize: '1.4rem', fontWeight: '800', color: '#334155', backgroundColor: '#f1f5f9', cursor: 'not-allowed', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '700', color: '#1e293b' }}>
                    Bill Gross Amount <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                  </label>
                  <input 
                    type="number" 
                    step="0.01"
                    placeholder="Manual entry"
                    value={editForm.billNetAmount} 
                    onChange={(e) => setEditForm({...editForm, billNetAmount: e.target.value})}
                    style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '0.35rem', border: '1.5px solid #cbd5e1', fontSize: '1.1rem', fontWeight: '700', color: '#0f172a', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '700', color: '#1e293b' }}>
                  Operating Date (Auto) <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                </label>
                <input 
                  type="date" 
                  value={editForm.paidDate || getAutoOperatingDate()} 
                  readOnly
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.35rem', border: '1.5px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#334155', cursor: 'not-allowed', fontWeight: '600' }}
                />
                <p style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.3rem' }}>
                  * Operating Date is set automatically based on Level / Dashboard. No manual edit allowed.
                </p>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '600', color: '#475569' }}>
                  Payment Cheque / Token No
                </label>
                <input 
                  type="text" 
                  placeholder="Enter Cheque / Token No..."
                  value={editForm.paymentChequeTokenNo} 
                  onChange={(e) => setEditForm({...editForm, paymentChequeTokenNo: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.35rem', border: '1.5px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              
              <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {/* 1. Step 1: Update Bills + Cancel */}
                <div style={{ border: '1.5px solid #f97316', padding: '0.75rem', borderRadius: '0.5rem', display: 'flex', gap: '0.75rem', alignItems: 'center', backgroundColor: '#fff7ed' }}>
                  <button 
                    type="submit" 
                    style={{ flex: 1, padding: '0.65rem 1rem', border: 'none', borderRadius: '0.35rem', background: '#059669', color: 'white', cursor: 'pointer', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.95rem' }}
                  >
                    <Check size={18} /> {isBulkEditing ? `Update ${selectedBills.size} Bills` : 'Update Bill Details'}
                  </button>

                  <button 
                    type="button" 
                    onClick={() => { setEditingBill(null); setIsBulkEditing(false); setModalError(''); }} 
                    style={{ padding: '0.65rem 1.25rem', border: '1.5px solid #cbd5e1', borderRadius: '0.35rem', background: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem', color: '#334155' }}
                  >
                    Cancel
                  </button>
                </div>

                {/* 2. Step 2: Bulk Forward for Verifier -> Approval */}
                <button
                  type="button"
                  onClick={async () => {
                    if (!validateMandatoryPaymentFields()) return;
                    if (isBulkEditing) {
                      const updated = await handleBulkEditSubmit();
                      if (updated) {
                        setIsBulkEditing(false);
                        setEditingBill(null);
                        setModalError('');
                      }
                    } else if (editingBill) {
                      const currentBill = editingBill;
                      const updated = await handleEditSubmit();
                      if (updated) {
                        setEditingBill(null);
                        setIsBulkEditing(false);
                        setModalError('');
                      }
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    backgroundColor: '#0284c7',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontWeight: '800',
                    fontSize: '0.95rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)'
                  }}
                >
                  <ArrowRight size={18} />
                  {isBulkEditing 
                    ? `Bulk Forward for Verifier → Approval (${selectedBills.size})`
                    : 'Bulk Forward for Verifier → Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pending Report Modal */}
      {showPendingReportModal && (() => {
        const pendingBillsList = bills.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
        const totalAmount = pendingBillsList.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);
        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.5rem', width: '95%', maxWidth: '1100px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ margin: 0, color: '#854d0e', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileText size={20} /> Pending Report - {getAssistantLabel(assistantType)}
                </h3>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <button onClick={handleExportPendingReport} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', borderRadius: '0.25rem', border: 'none', backgroundColor: '#059669', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>
                    <Download size={14} /> Export Report to Excel
                  </button>
                  <button onClick={handleExportPendingPDF} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', borderRadius: '0.25rem', border: 'none', backgroundColor: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>
                    <FileText size={14} /> Export Report to PDF
                  </button>
                  <button onClick={() => setShowPendingReportModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                    <X size={20} />
                  </button>
                </div>
              </div>
              
              <div style={{ overflowY: 'auto', flexGrow: 1, border: '1px solid #e2e8f0', borderRadius: '0.5rem' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead style={{ backgroundColor: '#fefce8', position: 'sticky', top: 0, zIndex: 1 }}>
                    <tr>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Register No</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Company Name & Address</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Invoice No</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Invoice Date</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a', textAlign: 'right' }}>Bill Amount</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Status</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Pending With</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Pending Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingBillsList.length === 0 ? (
                      <tr>
                        <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No pending bills found.</td>
                      </tr>
                    ) : (
                      pendingBillsList.map((b, idx) => {
                        return (
                          <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                            <td style={{ padding: '0.75rem', fontWeight: '500' }}>{b.billRegisterNo || '-'}</td>
                            <td style={{ padding: '0.75rem', fontSize: '0.85rem' }}>{b.companyNameAndAddress || '-'}</td>
                            <td style={{ padding: '0.75rem' }}>{b.invoiceNo || '-'}</td>
                            <td style={{ padding: '0.75rem' }}>{b.invoiceDate || '-'}</td>
                            <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>₹{parseFloat(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style={{ padding: '0.75rem' }}>{getDescriptiveStatus(b)}</td>
                            <td style={{ padding: '0.75rem' }}>Assistant {getAssistantLabel(assistantType)}</td>
                            <td style={{ padding: '0.75rem' }}>{calculatePendingDays(b.receivedDate)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              
              <div style={{ marginTop: '1rem', backgroundColor: '#fefce8', padding: '1rem', borderRadius: '0.5rem', display: 'flex', justifyContent: 'space-between', border: '1px solid #fef08a' }}>
                <div style={{ fontWeight: '600', color: '#854d0e' }}>
                  Total Bills: {pendingBillsList.length}
                </div>
                <div style={{ fontWeight: '700', color: '#854d0e', fontSize: '1.1rem' }}>
                  Total Amount: ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Viewing Deleted Bill Modal */}
      {viewingDeletedBill && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', padding: '1.75rem', width: '90%', maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid #fecdd3', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, color: '#9f1239', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <RecycleBinIcon size={24} /> Deleted Bill Details - {viewingDeletedBill.billRegisterNo || viewingDeletedBill.id}
              </h3>
              <button onClick={() => setViewingDeletedBill(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', fontSize: '0.9rem' }}>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Bill Register No:</span> {viewingDeletedBill.billRegisterNo || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Invoice No:</span> {viewingDeletedBill.invoiceNo || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Invoice Date:</span> {viewingDeletedBill.invoiceDate || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Amount:</span> ₹{parseFloat(viewingDeletedBill.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Company Name:</span> {viewingDeletedBill.companyName || viewingDeletedBill.companyNameAndAddress || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Supply Order No:</span> {viewingDeletedBill.supplyOrderNo || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Deleted By:</span> {viewingDeletedBill.deletedBy || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Deleted From Stage:</span> {viewingDeletedBill.deletedFromStage || '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Deleted At:</span> {viewingDeletedBill.deletedAt ? new Date(viewingDeletedBill.deletedAt).toLocaleString('en-IN') : '-'}</div>
              <div><span style={{ fontWeight: '700', color: '#475569' }}>Delete Reason:</span> {viewingDeletedBill.deleteReason || '-'}</div>
            </div>

            <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => handleRestoreDeletedBill(viewingDeletedBill.id)}
                style={{ padding: '0.55rem 1.1rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <RefreshCw size={14} /> Restore to Active Workflow
              </button>
              <button
                onClick={() => handlePushBackDeletedBill(viewingDeletedBill, 'BILLING_ENTRY')}
                style={{ padding: '0.55rem 1.1rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <ArrowLeft size={14} /> Push Back to Billing Entry
              </button>
              <button
                onClick={() => handlePermanentDeleteDeletedBill(viewingDeletedBill.id)}
                style={{ padding: '0.55rem 1.1rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Trash2 size={14} /> Permanently Delete
              </button>
              <button
                onClick={() => setViewingDeletedBill(null)}
                style={{ padding: '0.55rem 1rem', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      <SuccessModal 
        isOpen={successModal.isOpen} 
        message={successModal.message} 
        onClose={() => setSuccessModal({ isOpen: false, message: '' })} 
      />

      {/* Confirm Modal */}
      <ConfirmModal 
        isOpen={confirmModal.isOpen} 
        title={confirmModal.title}
        message={confirmModal.message} 
        onConfirm={confirmModal.onConfirm} 
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })} 
      />
    </div>
  );
};

export default AssistantDashboard;
