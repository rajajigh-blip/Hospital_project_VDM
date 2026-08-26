import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Users, LogOut, FileText, Download, Calendar, ArrowRight, ClipboardCheck, Edit, X, Check, ArrowLeft, AlertCircle, Trash2, CheckCircle, BarChart2, List } from 'lucide-react';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';
import { RobotoRegular } from '../assets/Roboto-Regular';
import './StockDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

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
  const getLocalDeletedBills = () => {
    try {
      const stored = localStorage.getItem('hospital_deleted_bills');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  };

  const saveLocalDeletedBills = (billsList) => {
    try {
      localStorage.setItem('hospital_deleted_bills', JSON.stringify(billsList));
    } catch (e) {}
  };

  const [bills, setBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [alreadyPaidBills, setAlreadyPaidBills] = useState([]);
  const [forwardedBills, setForwardedBills] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [deletedBills, setDeletedBills] = useState(() => getLocalDeletedBills());
  const [viewingDeletedBill, setViewingDeletedBill] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [isForwardingBulk, setIsForwardingBulk] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Pushback modal state with target dashboard selection
  const [pushbackModal, setPushbackModal] = useState({
    isOpen: false,
    bill: null,
    billsList: [],
    targetStage: 'BILLING_ENTRY',
    reason: 'Pushed back from Deleted Bills'
  });

  // Edit modal state
  const [editingBill, setEditingBill] = useState(null);
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    pendingPaid: 'Pending',
    paymentMode: '',
    paidInvoiceAmount: '',
    billNetAmount: '',
    paidDate: '',
    paymentChequeTokenNo: ''
  });

  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, message: '', onConfirm: null, title: '' });
  const [showPendingReportModal, setShowPendingReportModal] = useState(false);
  const [rowTargetAssistants, setRowTargetAssistants] = useState({});
  const [bulkTargetAssistant, setBulkTargetAssistant] = useState('A1');
  const [modalError, setModalError] = useState('');
  
  const navigate = useNavigate();
  // Support both old localStorage keys (assistantType/assistantName) and new unified login keys (assistantRole/assistantName)
  const assistantName = isUnifiedView ? unifiedType : (localStorage.getItem('assistantName') || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole'));
  const assistantType = isUnifiedView ? unifiedType : (localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC');

  const isAlreadyPaid = (b) => {
    if (!b) return false;
    return (
      b.isAlreadyPaid === true ||
      b.isAlreadyPaid === 'true' ||
      b.isAlreadyPaid === 1 ||
      b.status === 'ALREADY_PAID' ||
      b.pendingPaid === 'Already Paid' ||
      b.pendingPaid === 'already paid' ||
      b.paymentMode === 'ALREADY_PAID'
    );
  };

  const isPaid = (b) => {
    if (!b || isAlreadyPaid(b)) return false;
    return (
      b.status === 'PAID_CLOSED' ||
      b.pendingPaid === 'Paid' ||
      b.pendingPaid === 'paid' ||
      (b.paidDate && String(b.paidDate).trim() !== '' && b.pendingPaid !== 'Pending')
    );
  };

  const fetchDeletedBills = async () => {
    const local = getLocalDeletedBills();
    try {
      const response = await fetch(`${API_BASE_URL}/api/deleted-bills`);
      if (response.ok) {
        const data = await response.json();
        let serverBills = Array.isArray(data) ? data : (data?.deletedBills || []);
        const map = new Map();
        const getBillKey = (b, idx) => {
          if (b.billRegisterNo && String(b.billRegisterNo).trim()) return 'reg_' + String(b.billRegisterNo).trim();
          if (b.id != null && !String(b.id).startsWith('del_')) return 'id_' + String(b.id);
          if (b.invoiceNo && String(b.invoiceNo).trim()) return 'inv_' + String(b.invoiceNo).trim();
          return 'item_' + idx;
        };

        serverBills.forEach((b, i) => {
          const k = getBillKey(b, i);
          map.set(k, b);
        });
        local.forEach((b, i) => {
          const k = getBillKey(b, 'local_' + i);
          if (!map.has(k)) map.set(k, b);
        });
        const merged = Array.from(map.values()).sort((a, b) => new Date(b.deletedAt || 0) - new Date(a.deletedAt || 0));
        setDeletedBills(merged);
        saveLocalDeletedBills(merged);
      } else {
        if (local.length > 0) setDeletedBills(local);
      }
    } catch (error) {
      if (local.length > 0) setDeletedBills(local);
    }
  };

  useEffect(() => {
    fetchDeletedBills();
    // 1-second auto-sync interval for immediate real-time reflection across dashboards (< 1 second)
    const interval = setInterval(() => {
      fetchDeletedBills();
    }, 1000);

    const handleStorage = (e) => {
      if (e.key === 'hospital_deleted_bills') {
        try {
          const updated = JSON.parse(e.newValue || '[]');
          setDeletedBills(updated);
        } catch (err) {}
      }
    };
    window.addEventListener('storage', handleStorage);

    let channel;
    try {
      channel = new BroadcastChannel('hospital_bills_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'BILLS_DELETED' || event.data?.type === 'BILLS_RESTORED') {
          fetchDeletedBills();
          fetchBills();
        }
      };
    } catch (e) {}

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        try { channel.close(); } catch (e) {}
      }
    };
  }, []);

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
    if (!assistantType) {
      navigate('/');
      return;
    }
    fetchBills();
  }, [assistantName, assistantType, navigate]);

  const fetchBills = async () => {
    setLoading(true);
    setError(''); // Clear any previous error state
    try {
      const typeToFetch = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
      // Use the detailed assistant tables API
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${typeToFetch}`);
      if (response.ok) {
        const rawData = await response.json();
        const data = Array.isArray(rawData) ? rawData : (rawData.content || []);
        
        // Strict mutual exclusivity:
        // 1. Exclude any bills that are currently marked as deleted
        const localDel = getLocalDeletedBills();
        const deletedIdSet = new Set(localDel.map(d => String(d.id)).filter(Boolean));
        const deletedRegSet = new Set(localDel.map(d => d.billRegisterNo ? String(d.billRegisterNo).trim() : '').filter(Boolean));
        const isBillDeleted = (b) => {
          if (!b) return false;
          if (b.id && deletedIdSet.has(String(b.id))) return true;
          if (b.billRegisterNo && deletedRegSet.has(String(b.billRegisterNo).trim())) return true;
          return false;
        };

        const activeData = data.filter(b => !isBillDeleted(b));

        // 2. Already Paid list (separate non-duplicate table)
        const alreadyPaidOnly = activeData.filter(b => isAlreadyPaid(b));

        // 3. Paid list (completed via JAO workflow)
        const paidOnly = activeData.filter(b => isPaid(b));

        // 4. Pending list (live currently pending bills awaiting action)
        const pendingOnly = activeData.filter(b => {
          if (isAlreadyPaid(b) || isPaid(b)) return false;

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

        // 5. Forwarded to JAO (for OS view)
        const forwardedOnly = activeData.filter(b => 
          b.status === 'FORWARDED_TO_JAO' && 
          !isPaid(b) && 
          !isAlreadyPaid(b)
        );

        setBills(pendingOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setPaidBills(paidOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setAlreadyPaidBills(alreadyPaidOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setForwardedBills(forwardedOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setAllBills(activeData.sort((a, b) => (b.id || 0) - (a.id || 0)));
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
    if (!editForm.paidDate || editForm.paidDate.trim() === '') {
      setModalError('Paid Date is mandatory. Please select a Paid Date.');
      return false;
    }
    if (!editForm.paymentChequeTokenNo || editForm.paymentChequeTokenNo.trim() === '') {
      setModalError('Payment Cheque / Token No is mandatory. Please enter Payment Cheque / Token No.');
      return false;
    }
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
      paidDate: bill.paidDate || '',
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
    const totalSum = selectedList.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);
    const formattedSum = totalSum > 0 ? totalSum.toFixed(2) : '';
    setEditForm({
      pendingPaid: 'Pending',
      paymentMode: '',
      paidInvoiceAmount: formattedSum,
      billNetAmount: formattedSum,
      paidDate: '',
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

  const safeBills = useMemo(() => Array.isArray(bills) ? bills : [], [bills]);
  const safePaidBills = useMemo(() => Array.isArray(paidBills) ? paidBills : [], [paidBills]);
  const safeAlreadyPaidBills = useMemo(() => Array.isArray(alreadyPaidBills) ? alreadyPaidBills : [], [alreadyPaidBills]);
  const safeDeletedBills = useMemo(() => Array.isArray(deletedBills) ? deletedBills : [], [deletedBills]);
  const safeForwardedBills = useMemo(() => Array.isArray(forwardedBills) ? forwardedBills : [], [forwardedBills]);
  const safeAllBills = useMemo(() => Array.isArray(allBills) ? allBills : [], [allBills]);

  const pendingTotalAmount = useMemo(() => safeBills.reduce((sum, b) => sum + (parseFloat(b?.amount) || 0), 0), [safeBills]);
  const paidTotalAmount = useMemo(() => safePaidBills.reduce((sum, b) => sum + (parseFloat(b?.amount) || 0), 0), [safePaidBills]);
  const alreadyPaidTotalAmount = useMemo(() => safeAlreadyPaidBills.reduce((sum, b) => sum + (parseFloat(b?.amount) || 0), 0), [safeAlreadyPaidBills]);
  const deletedTotalAmount = useMemo(() => safeDeletedBills.reduce((sum, b) => sum + (parseFloat(b?.amount) || 0), 0), [safeDeletedBills]);

  const currentSourceBills = useMemo(() => {
    if (activeTab === 'deleted') return safeDeletedBills;
    if (activeTab === 'paid') return safePaidBills;
    if (activeTab === 'paidAmount') return [...safePaidBills].sort((a, b) => (parseFloat(b?.amount) || 0) - (parseFloat(a?.amount) || 0));
    if (activeTab === 'alreadyPaid') return safeAlreadyPaidBills;
    if (activeTab === 'pendingAmount') return [...safeBills].sort((a, b) => (parseFloat(b?.amount) || 0) - (parseFloat(a?.amount) || 0));
    if (activeTab === 'forwarded') return safeForwardedBills;
    if (activeTab === 'all') return safeAllBills;
    return safeBills;
  }, [activeTab, safeDeletedBills, safePaidBills, safeAlreadyPaidBills, safeBills, safeForwardedBills, safeAllBills]);

  const filteredBills = useMemo(() => {
    const arr = Array.isArray(currentSourceBills) ? currentSourceBills : [];
    return arr.filter(bill => {
      if (!bill) return false;
      return filters.every(filter => {
        const searchColumn = filter.column;
        const query = filter.value ? String(filter.value).toLowerCase().trim() : '';
        if (!query) return true;

        const checkMatch = (val) => {
          if (val == null) return false;
          return String(val).toLowerCase().includes(query);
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
  }, [currentSourceBills, filters]);

  const billsWithStats = useMemo(() => {
    let sum = 0;
    const arr = Array.isArray(filteredBills) ? filteredBills : [];
    return arr.map(b => {
      if (!b) return {};
      sum += (parseFloat(b.amount) || 0);
      const receivedDate = b.receivedDate ? new Date(b.receivedDate) : null;
      let daysPending = '-';
      if (receivedDate && !isNaN(receivedDate.getTime())) {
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

  // Reset pagination on tab or filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, filters]);

  const paginatedBills = useMemo(() => {
    const list = Array.isArray(billsWithStats) ? billsWithStats : [];
    const limit = rowsPerPage || 10;
    const page = currentPage || 1;
    const start = (page - 1) * limit;
    return list.slice(start, start + limit);
  }, [billsWithStats, currentPage, rowsPerPage]);

  const paginatedDeletedBills = useMemo(() => {
    const list = Array.isArray(safeDeletedBills) ? safeDeletedBills : [];
    const limit = rowsPerPage || 10;
    const page = currentPage || 1;
    const start = (page - 1) * limit;
    return list.slice(start, start + limit);
  }, [safeDeletedBills, currentPage, rowsPerPage]);

  const renderPagination = (totalCount = 0) => {
    const count = typeof totalCount === 'number' && !isNaN(totalCount) ? totalCount : 0;
    if (count === 0) return null;
    const limit = rowsPerPage || 10;
    const totalPages = Math.max(1, Math.ceil(count / limit));
    const page = Math.min(Math.max(1, currentPage || 1), totalPages);
    const startEntry = (page - 1) * limit + 1;
    const endEntry = Math.min(page * limit, count);

    const getPageNumbers = () => {
      const pages = [];
      if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        if (page > 3) pages.push('...');
        
        const start = Math.max(2, page - 1);
        const end = Math.min(totalPages - 1, page + 1);
        for (let i = start; i <= end; i++) {
          if (!pages.includes(i)) pages.push(i);
        }
        
        if (page < totalPages - 2) pages.push('...');
        if (!pages.includes(totalPages)) pages.push(totalPages);
      }
      return pages;
    };

    return (
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.85rem 1.25rem',
        backgroundColor: '#ffffff',
        borderTop: '1px solid #e2e8f0',
        borderRadius: '0 0 0.5rem 0.5rem',
        flexWrap: 'wrap',
        gap: '0.75rem',
        marginTop: '0.5rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        {/* Showing Entries Count */}
        <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: '600' }}>
          Showing <span style={{ fontWeight: '800', color: '#1e293b' }}>{startEntry}</span> to <span style={{ fontWeight: '800', color: '#1e293b' }}>{endEntry}</span> of <span style={{ fontWeight: '800', color: '#1e293b' }}>{count}</span> entries
        </div>

        {/* Controls: Rows per page & Page Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Rows per page selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: '600' }}>Show:</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              style={{
                padding: '0.35rem 0.6rem',
                borderRadius: '0.35rem',
                border: '1.5px solid #cbd5e1',
                fontSize: '0.85rem',
                fontWeight: '700',
                color: '#1e293b',
                backgroundColor: 'white',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={500}>500</option>
            </select>
          </div>

          {/* Navigation Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            {/* First Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={page === 1}
              style={{
                padding: '0.4rem 0.65rem',
                borderRadius: '0.35rem',
                border: '1px solid #cbd5e1',
                backgroundColor: page === 1 ? '#f1f5f9' : '#ffffff',
                color: page === 1 ? '#94a3b8' : '#334155',
                cursor: page === 1 ? 'not-allowed' : 'pointer',
                fontWeight: '700',
                fontSize: '0.82rem',
                transition: 'all 0.15s'
              }}
              title="First Page"
            >
              ⏮
            </button>

            {/* Previous Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              style={{
                padding: '0.4rem 0.75rem',
                borderRadius: '0.35rem',
                border: '1px solid #cbd5e1',
                backgroundColor: page === 1 ? '#f1f5f9' : '#ffffff',
                color: page === 1 ? '#94a3b8' : '#334155',
                cursor: page === 1 ? 'not-allowed' : 'pointer',
                fontWeight: '700',
                fontSize: '0.82rem',
                transition: 'all 0.15s'
              }}
              title="Previous Page"
            >
              ◀ Prev
            </button>

            {/* Numeric Page Buttons */}
            {getPageNumbers().map((pg, i) => {
              if (pg === '...') {
                return (
                  <span key={`dots-${i}`} style={{ padding: '0.4rem 0.4rem', color: '#94a3b8', fontWeight: '800', fontSize: '0.85rem' }}>
                    ...
                  </span>
                );
              }
              const isActive = pg === page;
              return (
                <button
                  type="button"
                  key={pg}
                  onClick={() => setCurrentPage(pg)}
                  style={{
                    minWidth: '34px',
                    padding: '0.4rem 0.6rem',
                    borderRadius: '0.35rem',
                    border: isActive ? '1.5px solid #be185d' : '1px solid #cbd5e1',
                    backgroundColor: isActive ? '#be185d' : '#ffffff',
                    color: isActive ? '#ffffff' : '#334155',
                    cursor: 'pointer',
                    fontWeight: '800',
                    fontSize: '0.82rem',
                    boxShadow: isActive ? '0 2px 6px rgba(190, 24, 93, 0.25)' : 'none',
                    transition: 'all 0.15s'
                  }}
                >
                  {pg}
                </button>
              );
            })}

            {/* Next Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              style={{
                padding: '0.4rem 0.75rem',
                borderRadius: '0.35rem',
                border: '1px solid #cbd5e1',
                backgroundColor: page === totalPages ? '#f1f5f9' : '#ffffff',
                color: page === totalPages ? '#94a3b8' : '#334155',
                cursor: page === totalPages ? 'not-allowed' : 'pointer',
                fontWeight: '700',
                fontSize: '0.82rem',
                transition: 'all 0.15s'
              }}
              title="Next Page"
            >
              Next ▶
            </button>

            {/* Last Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={page === totalPages}
              style={{
                padding: '0.4rem 0.65rem',
                borderRadius: '0.35rem',
                border: '1px solid #cbd5e1',
                backgroundColor: page === totalPages ? '#f1f5f9' : '#ffffff',
                color: page === totalPages ? '#94a3b8' : '#334155',
                cursor: page === totalPages ? 'not-allowed' : 'pointer',
                fontWeight: '700',
                fontSize: '0.82rem',
                transition: 'all 0.15s'
              }}
              title="Last Page"
            >
              ⏭
            </button>
          </div>
        </div>
      </div>
    );
  };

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
      const targetName = targetAssistant === 'A1' ? 'Assistant-1' : targetAssistant === 'A2' ? 'Assistant-2' : 'Assistant-3';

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
      const targetName = bulkTargetAssistant === 'A1' ? 'Assistant-1' : bulkTargetAssistant === 'A2' ? 'Assistant-2' : 'Assistant-3';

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
      message: `Are you sure you want to delete Bill Register No. "${displayNo}"? It will be moved to the Deleted Bills Archive.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        
        // 1. Immediately create deleted entry for instant UI reflection (< 50ms)
        const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(',') : [''];
        const newDelEntry = {
          id: bill.id || ('del_' + Date.now()),
          billRegisterNo: bill.billRegisterNo,
          companyName: parts[0] ? parts[0].trim() : (bill.companyName || '-'),
          companyNameAndAddress: bill.companyNameAndAddress,
          invoiceNo: bill.invoiceNo,
          invoiceDate: bill.invoiceDate,
          amount: bill.amount,
          supplyOrderNo: bill.supplyOrderNo,
          supplyOrderDate: bill.supplyOrderDate,
          supplyTo: bill.supplyTo,
          deletedAt: new Date().toISOString(),
          deletedBy: assistantName || 'JAO Approver',
          deletedFromStage: assistantType || 'JAO',
          deleteReason: 'Deleted from JAO Dashboard'
        };

        setDeletedBills(prev => {
          const updated = [newDelEntry, ...prev.filter(b => b.id !== newDelEntry.id && b.billRegisterNo !== newDelEntry.billRegisterNo)];
          saveLocalDeletedBills(updated);
          return updated;
        });

        // Broadcast to other open tabs
        try {
          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_DELETED', payload: [newDelEntry] });
          channel.close();
        } catch (e) {}

        // Remove from current active view immediately
        setBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));
        setAllBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));

        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              regNos: [bill.billRegisterNo].filter(Boolean),
              ids: bill.id ? [bill.id] : [],
              deletedBy: assistantName || 'JAO Approver',
              deletedFromStage: assistantType || 'JAO',
              deleteReason: 'Deleted from JAO Dashboard'
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            setSuccessModal({ isOpen: true, message: data.message || 'Bill deleted successfully and moved to Deleted Bills Archive!' });
            fetchBills();
            fetchDeletedBills();
          } else {
            fetchBills();
            fetchDeletedBills();
          }
        } catch (err) {
          console.warn("Delete API sync warning:", err);
          fetchBills();
          fetchDeletedBills();
        }
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedBills.size === 0) return;
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
    const selectedIds = selectedList.map(b => b.id).filter(Boolean);

    setConfirmModal({
      isOpen: true,
      title: 'Bulk Delete Bills',
      message: `Are you sure you want to delete the ${selectedBills.size} selected bill(s)? They will be moved to the Deleted Bills Archive.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        
        // 1. Immediately create deleted entries for instant UI reflection (< 50ms)
        const newDelEntries = selectedList.map(b => {
          const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
          return {
            id: b.id || ('del_' + Date.now() + '_' + Math.random()),
            billRegisterNo: b.billRegisterNo,
            companyName: parts[0] ? parts[0].trim() : (b.companyName || '-'),
            companyNameAndAddress: b.companyNameAndAddress,
            invoiceNo: b.invoiceNo,
            invoiceDate: b.invoiceDate,
            amount: b.amount,
            supplyOrderNo: b.supplyOrderNo,
            supplyOrderDate: b.supplyOrderDate,
            supplyTo: b.supplyTo,
            deletedAt: new Date().toISOString(),
            deletedBy: assistantName || 'JAO Approver',
            deletedFromStage: assistantType || 'JAO',
            deleteReason: 'Bulk deleted from JAO Dashboard'
          };
        });

        setDeletedBills(prev => {
          const idSet = new Set(newDelEntries.map(e => e.id));
          const regSet = new Set(newDelEntries.map(e => e.billRegisterNo).filter(Boolean));
          const updated = [...newDelEntries, ...prev.filter(b => !idSet.has(b.id) && !regSet.has(b.billRegisterNo))];
          saveLocalDeletedBills(updated);
          return updated;
        });

        // Broadcast to other open tabs
        try {
          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_DELETED', payload: newDelEntries });
          channel.close();
        } catch (e) {}

        const delIdSet = new Set(selectedIds);
        setBills(prev => prev.filter(b => !delIdSet.has(b.id)));
        setAllBills(prev => prev.filter(b => !delIdSet.has(b.id)));
        setSelectedBills(new Set());

        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              regNos: selectedRegNos,
              ids: selectedIds,
              deletedBy: assistantName || 'JAO Approver',
              deletedFromStage: assistantType || 'JAO',
              deleteReason: 'Bulk deleted from JAO Dashboard'
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            setSuccessModal({ isOpen: true, message: data.message || `${selectedList.length} bill(s) deleted and moved to Deleted Bills Archive!` });
            fetchBills();
            fetchDeletedBills();
          } else {
            fetchBills();
            fetchDeletedBills();
          }
        } catch (err) {
          console.warn("Bulk delete API sync warning:", err);
          fetchBills();
          fetchDeletedBills();
        }
      }
    });
  };

  const handleRestoreDeletedBill = async (bill) => {
    if (!bill) return;
    const billId = bill.id;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore/${billId}`, {
        method: 'POST'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || data.success) {
        setSuccessModal({ isOpen: true, message: data.message || 'Bill restored successfully to active workflow!' });
        setDeletedBills(prev => {
          const updated = prev.filter(b => b.id !== billId && b.billRegisterNo !== bill.billRegisterNo);
          saveLocalDeletedBills(updated);
          return updated;
        });
        setSelectedBills(prev => {
          const next = new Set(prev);
          next.delete(billId);
          return next;
        });
        
        try {
          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_RESTORED', payload: [bill] });
          channel.close();
        } catch (e) {}

        fetchBills();
        fetchDeletedBills();
      } else {
        setError(data.message || 'Failed to restore bill');
      }
    } catch (err) {
      setError('Connection error restoring bill');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkRestoreDeletedBills = async () => {
    if (selectedBills.size === 0) return;
    const selectedIds = Array.from(selectedBills);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectedIds)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `${selectedBills.size} bill(s) restored successfully!` });
        setDeletedBills(prev => {
          const idSet = new Set(selectedIds);
          const updated = prev.filter(b => !idSet.has(b.id));
          saveLocalDeletedBills(updated);
          return updated;
        });
        setSelectedBills(new Set());
        
        try {
          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_RESTORED', payload: selectedIds });
          channel.close();
        } catch (e) {}

        fetchBills();
        fetchDeletedBills();
      } else {
        setError(data.message || 'Failed to restore selected bills');
      }
    } catch (err) {
      setError('Connection error restoring bills');
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreAllDeletedBills = async () => {
    if (deletedBills.length === 0) return;
    if (!window.confirm(`Are you sure you want to RESTORE ALL ${deletedBills.length} deleted bill(s) back to active workflow?`)) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore-all`, {
        method: 'POST'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || data.success) {
        setSuccessModal({ isOpen: true, message: data.message || 'All deleted bills restored successfully!' });
        setDeletedBills([]);
        saveLocalDeletedBills([]);
        setSelectedBills(new Set());
        
        try {
          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_RESTORED', payload: 'ALL' });
          channel.close();
        } catch (e) {}

        fetchBills();
        fetchDeletedBills();
      } else {
        setError(data.message || 'Failed to restore all bills');
      }
    } catch (err) {
      setError('Connection error restoring all bills');
    } finally {
      setLoading(false);
    }
  };

  const openPushbackModal = (billOrList) => {
    if (Array.isArray(billOrList)) {
      setPushbackModal({
        isOpen: true,
        bill: null,
        billsList: billOrList,
        targetStage: 'BILLING_ENTRY',
        reason: 'Bulk pushed back from Deleted Bills'
      });
    } else {
      setPushbackModal({
        isOpen: true,
        bill: billOrList,
        billsList: [billOrList],
        targetStage: 'BILLING_ENTRY',
        reason: `Pushed back bill ${billOrList.billRegisterNo || ''} from Deleted Bills`
      });
    }
  };

  const handleConfirmPushback = async () => {
    const { billsList, targetStage, reason } = pushbackModal;
    if (!billsList || billsList.length === 0) return;

    const ids = billsList.map(b => b.id).filter(Boolean);
    const regNos = billsList.map(b => b.billRegisterNo).filter(Boolean);

    setLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('jwtToken') || sessionStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-push-back`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ids: ids,
          targetStage: targetStage,
          reason: reason || `Pushed back to ${targetStage}`
        })
      });

      const data = await res.json().catch(() => ({}));

      // Optimistically remove from local deleted list
      const idSet = new Set(ids.map(String));
      const regSet = new Set(regNos.map(r => String(r).trim()));
      setDeletedBills(prev => {
        const updated = prev.filter(b => !idSet.has(String(b.id)) && !(b.billRegisterNo && regSet.has(String(b.billRegisterNo).trim())));
        saveLocalDeletedBills(updated);
        return updated;
      });

      setSelectedBills(new Set());
      setPushbackModal({ isOpen: false, bill: null, billsList: [], targetStage: 'BILLING_ENTRY', reason: '' });

      // Broadcast sync across all open browser tabs
      try {
        const channel = new BroadcastChannel('hospital_bills_sync');
        channel.postMessage({
          type: 'BILLS_RESTORED',
          targetStage: targetStage,
          payload: billsList
        });
        channel.close();
      } catch (e) {}

      setSuccessModal({
        isOpen: true,
        message: data.message || `${billsList.length} bill(s) successfully pushed back to ${targetStage} Dashboard!`
      });

      fetchBills();
      fetchDeletedBills();
    } catch (err) {
      console.error('Pushback error:', err);
      setError('Connection error pushing back bills');
      fetchBills();
      fetchDeletedBills();
    } finally {
      setLoading(false);
    }
  };

  const handleBulkPushBackDeletedBills = async () => {
    if (selectedBills.size === 0) return;
    const selectedList = deletedBills.filter(b => selectedBills.has(b.id));
    openPushbackModal(selectedList.length > 0 ? selectedList : Array.from(selectedBills).map(id => ({ id })));
  };

  const handleBulkPermanentDeleteDeletedBills = async () => {
    if (selectedBills.size === 0) return;
    if (!window.confirm(`Are you sure you want to PERMANENTLY delete ${selectedBills.size} bill(s)? After confirmation, the record(s) will be permanently removed.`)) return;
    const selectedIds = Array.from(selectedBills);
    setLoading(true);
    try {
      await Promise.all(
        selectedIds.map(id =>
          fetch(`${API_BASE_URL}/api/deleted-bills/${id}`, { method: 'DELETE' }).catch(() => {})
        )
      );
      setDeletedBills(prev => {
        const idSet = new Set(selectedIds);
        const updated = prev.filter(b => !idSet.has(b.id));
        saveLocalDeletedBills(updated);
        return updated;
      });
      setSelectedBills(new Set());
      setSuccessModal({ isOpen: true, message: `${selectedIds.length} bill(s) permanently removed from archive.` });
      fetchDeletedBills();
    } catch (err) {
      console.error(err);
      setError('Connection error deleting bills');
    } finally {
      setLoading(false);
    }
  };

  const handlePermanentDeleteDeletedBill = async (id) => {
    if (!window.confirm('Are you sure you want to PERMANENTLY delete this bill? After confirmation, the record will be permanently removed.')) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSuccessModal({ isOpen: true, message: 'Deleted bill permanently removed.' });
        setDeletedBills(prev => {
          const updated = prev.filter(b => b.id !== id);
          saveLocalDeletedBills(updated);
          return updated;
        });
        setSelectedBills(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      } else {
        setError('Failed to permanently delete bill');
      }
    } catch (err) {
      setError('Connection error deleting bill');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={isUnifiedView ? "unified-view-container" : "stock-dashboard-wrapper"}>
      {!isUnifiedView && (
        <aside className="stock-sidebar">
          <div className="stock-sidebar-header">
            <div className="stock-brand-icon" style={{ color: '#be185d' }}>
              <Users size={28} />
            </div>
            <h2>
              {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                ? 'Superintendent (Distribute Officer) Portal'
                : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                ? 'JAO Portal (Approver)'
                : 'Assistant Portal'}
            </h2>
          </div>
          
          <div className="officer-profile">
            <div className="profile-avatar" style={{ backgroundColor: '#fce7f3', color: '#be185d' }}>
              {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                ? 'SD'
                : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                ? 'JAO'
                : (assistantType || 'A')}
            </div>
            <div className="profile-info">
              <p className="profile-name">
                {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                  ? 'Superintendent (DO)'
                  : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                  ? 'Assistant - JAO'
                  : (assistantName || 'Assistant')}
              </p>
              <p className="profile-role">
                {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                  ? 'Distribute Officer'
                  : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                  ? 'Assistant JAO'
                  : `Assistant ${assistantType}`}
              </p>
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

            <button 
              className={`stock-nav-item ${activeTab === 'alreadyPaid' ? 'active' : ''}`}
              onClick={() => setActiveTab('alreadyPaid')}
              style={{ color: activeTab === 'alreadyPaid' ? '#0e7490' : '#155e75', fontWeight: activeTab === 'alreadyPaid' ? '700' : '600' }}
            >
              <FileCheck size={18} />
              <span>Already Paid list ({alreadyPaidBills.length})</span>
            </button>

            <button 
              className={`stock-nav-item ${activeTab === 'deleted' ? 'active' : ''}`}
              onClick={() => setActiveTab('deleted')}
              style={{ color: activeTab === 'deleted' ? '#be185d' : '#831843', fontWeight: activeTab === 'deleted' ? '700' : '600' }}
            >
              <Trash2 size={18} />
              <span>Deleted Bills ({deletedBills.length})</span>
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
              Task Overview
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => window.location.href = '/bill-dashboard'}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #2563eb', backgroundColor: '#eff6ff', color: '#1d4ed8', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem' }}
              title="Go to Bill Registration / Entry"
            >
              ➕ Add New Bill Entry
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
            <h1>
              {assistantType === 'RC'
                ? 'Dashboard: Record Clerk Section'
                : (assistantType === 'JAO' || assistantType === 'JAO_APPROVER')
                ? 'JAO Dashboard'
                : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO')
                ? 'Superintendent Dashboard'
                : `Assigned Bills (${assistantType} Register)`}
            </h1>
            {(assistantType === 'JAO' || assistantType === 'JAO_APPROVER') && (
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                அனைத்து பில்கள் மற்றும் அவற்றின் நிலை பற்றி மேலாண்மை செய்யவும்
              </p>
            )}
            {(assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO') && (
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                கண்காணிப்பாளர் (Superintendent / Distribute Officer) பிரிவு மேலாண்மை
              </p>
            )}
          </div>

          {/* Stats Bar - All Cards Same Type Layout (Matching JAO Dashboard Map View) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            {/* 1. Pending Bills Card (Card 8) */}
            <div 
              onClick={() => setActiveTab('pending')}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(202, 138, 4, 0.22)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '0 6px 16px rgba(202, 138, 4, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)'; }}
              style={{ 
                backgroundColor: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '#fefce8' : '#ffffff', 
                borderRadius: '0.75rem', 
                padding: '1rem 1.15rem', 
                display: 'flex', 
                flexDirection: 'column', 
                justifyContent: 'space-between', 
                border: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '2.5px solid #ca8a04' : '1.5px solid #fef08a', 
                boxShadow: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '0 6px 16px rgba(202, 138, 4, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)',
                transition: 'all 0.2s',
                minHeight: '150px',
                cursor: 'pointer'
              }}
              title="Click to view Pending Bills"
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '1.35rem' }}>⏳</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#854d0e', letterSpacing: '0.5px' }}>PENDING BILLS</span>
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: '900', color: '#854d0e', lineHeight: 1.1 }}>{safeBills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#a16207', marginTop: '0.2rem' }}>Bills Pending Payment</div>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setActiveTab('pending'); }}
                style={{
                  marginTop: '0.75rem',
                  backgroundColor: '#ca8a04',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  width: '100%',
                  boxShadow: '0 2px 4px rgba(202, 138, 4, 0.25)',
                  transition: 'all 0.15s'
                }}
              >
                View Pending Bills ➔
              </button>
            </div>

            {/* 2. Pending Amount Card (Card 7) */}
            <div 
              onClick={() => setActiveTab('pendingAmount')}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(225, 29, 72, 0.22)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = (activeTab === 'pendingAmount') ? '0 6px 16px rgba(225, 29, 72, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)'; }}
              style={{ 
                backgroundColor: (activeTab === 'pendingAmount') ? '#fff1f2' : '#ffffff', 
                borderRadius: '0.75rem', 
                padding: '1rem 1.15rem', 
                display: 'flex', 
                flexDirection: 'column', 
                justifyContent: 'space-between', 
                border: (activeTab === 'pendingAmount') ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                boxShadow: (activeTab === 'pendingAmount') ? '0 6px 16px rgba(225, 29, 72, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)',
                transition: 'all 0.2s',
                minHeight: '150px',
                cursor: 'pointer'
              }}
              title="Click to view Pending Amount Breakdown"
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '1.35rem' }}>💰</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#9f1239', letterSpacing: '0.5px' }}>PENDING AMOUNT</span>
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: '900', color: '#9f1239', lineHeight: 1.2 }}>
                  ₹{pendingTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#be123c', marginTop: '0.2rem' }}>Total Pending Amount</div>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setActiveTab('pendingAmount'); }}
                style={{
                  marginTop: '0.75rem',
                  backgroundColor: '#e11d48',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  width: '100%',
                  boxShadow: '0 2px 4px rgba(225, 29, 72, 0.25)',
                  transition: 'all 0.15s'
                }}
              >
                View Pending Amount ➔
              </button>
            </div>

            {/* 3. Paid / Completed Bills Card (Card 6) */}
            {assistantType !== 'RC' && (
              <div 
                onClick={() => setActiveTab('paid')}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(16, 185, 129, 0.22)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = (activeTab === 'paid') ? '0 6px 16px rgba(16, 185, 129, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)'; }}
                style={{ 
                  backgroundColor: activeTab === 'paid' ? '#ecfdf5' : '#ffffff', 
                  borderRadius: '0.75rem', 
                  padding: '1rem 1.15rem', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  justifyContent: 'space-between', 
                  border: activeTab === 'paid' ? '2.5px solid #10b981' : '1.5px solid #a7f3d0', 
                  boxShadow: activeTab === 'paid' ? '0 6px 16px rgba(16, 185, 129, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)',
                  transition: 'all 0.2s',
                  minHeight: '150px',
                  cursor: 'pointer'
                }}
                title="Click to view Paid / Completed Bills"
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                    <span style={{ fontSize: '1.35rem' }}>✅</span>
                    <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#065f46', letterSpacing: '0.5px' }}>PAID BILLS</span>
                  </div>
                  <div style={{ fontSize: '1.85rem', fontWeight: '900', color: '#065f46', lineHeight: 1.1 }}>{safePaidBills.length}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#059669', marginTop: '0.2rem' }}>Bills Paid / Approved</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setActiveTab('paid'); }}
                  style={{
                    marginTop: '0.75rem',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.35rem',
                    padding: '0.45rem 0.75rem',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem',
                    width: '100%',
                    boxShadow: '0 2px 4px rgba(16, 185, 129, 0.25)',
                    transition: 'all 0.15s'
                  }}
                >
                  View Paid / Completed Bills ➔
                </button>
              </div>
            )}

            {/* 4. Paid / Completed Amount Card (Card 5) */}
            {assistantType !== 'RC' && (
              <div 
                onClick={() => setActiveTab('paidAmount')}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(37, 99, 235, 0.22)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = (activeTab === 'paidAmount') ? '0 6px 16px rgba(37, 99, 235, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)'; }}
                style={{ 
                  backgroundColor: activeTab === 'paidAmount' ? '#eff6ff' : '#ffffff', 
                  borderRadius: '0.75rem', 
                  padding: '1rem 1.15rem', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  justifyContent: 'space-between', 
                  border: activeTab === 'paidAmount' ? '2.5px solid #2563eb' : '1.5px solid #bfdbfe', 
                  boxShadow: activeTab === 'paidAmount' ? '0 6px 16px rgba(37, 99, 235, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)',
                  transition: 'all 0.2s',
                  minHeight: '150px',
                  cursor: 'pointer'
                }}
                title="Click to view Paid Amount Breakdown"
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                    <span style={{ fontSize: '1.35rem' }}>💵</span>
                    <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1e3a8a', letterSpacing: '0.5px' }}>PAID AMOUNT</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: '900', color: '#1e3a8a', lineHeight: 1.2 }}>
                    ₹{paidTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#2563eb', marginTop: '0.2rem' }}>Total Paid / Completed Amount</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setActiveTab('paidAmount'); }}
                  style={{
                    marginTop: '0.75rem',
                    backgroundColor: '#2563eb',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.35rem',
                    padding: '0.45rem 0.75rem',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem',
                    width: '100%',
                    boxShadow: '0 2px 4px rgba(37, 99, 235, 0.25)',
                    transition: 'all 0.15s'
                  }}
                >
                  View Paid / Completed Amount ➔
                </button>
              </div>
            )}

            {/* 5. Already Paid Card */}
            <div 
              onClick={() => setActiveTab('alreadyPaid')}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(8, 145, 178, 0.22)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = (activeTab === 'alreadyPaid') ? '0 6px 16px rgba(8, 145, 178, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)'; }}
              style={{ 
                backgroundColor: activeTab === 'alreadyPaid' ? '#ecfeff' : '#ffffff', 
                borderRadius: '0.75rem', 
                padding: '1rem 1.15rem', 
                display: 'flex', 
                flexDirection: 'column', 
                justifyContent: 'space-between', 
                border: activeTab === 'alreadyPaid' ? '2.5px solid #0891b2' : '1.5px solid #a5f3fc', 
                boxShadow: activeTab === 'alreadyPaid' ? '0 6px 16px rgba(8, 145, 178, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)',
                transition: 'all 0.2s',
                minHeight: '150px',
                cursor: 'pointer'
              }}
              title="Click to view Already Paid Bills"
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '1.35rem' }}>📑</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#155e75', letterSpacing: '0.5px' }}>ALREADY PAID</span>
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: '900', color: '#155e75', lineHeight: 1.1 }}>{safeAlreadyPaidBills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#0891b2', marginTop: '0.2rem' }}>Already Paid Bills (System)</div>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setActiveTab('alreadyPaid'); }}
                style={{
                  marginTop: '0.75rem',
                  backgroundColor: '#0891b2',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  width: '100%',
                  boxShadow: '0 2px 4px rgba(8, 145, 178, 0.25)',
                  transition: 'all 0.15s'
                }}
              >
                View Already Paid ➔
              </button>
            </div>

            {/* 6. Deleted Bills Card (Card 4) */}
            <div 
              onClick={() => setActiveTab('deleted')}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(225, 29, 72, 0.22)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = (activeTab === 'deleted') ? '0 6px 16px rgba(225, 29, 72, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)'; }}
              style={{ 
                backgroundColor: activeTab === 'deleted' ? '#fff1f2' : '#ffffff', 
                borderRadius: '0.75rem', 
                padding: '1rem 1.15rem', 
                display: 'flex', 
                flexDirection: 'column', 
                justifyContent: 'space-between', 
                border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                boxShadow: activeTab === 'deleted' ? '0 6px 16px rgba(225, 29, 72, 0.18)' : '0 2px 6px rgba(0,0,0,0.04)',
                transition: 'all 0.2s',
                minHeight: '150px',
                cursor: 'pointer'
              }}
              title="Click to view Deleted Bills Archive"
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '1.35rem' }}>🗑️</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#9f1239', letterSpacing: '0.5px' }}>DELETED BILLS</span>
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: '900', color: '#9f1239', lineHeight: 1.1 }}>{safeDeletedBills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48', marginTop: '0.2rem' }}>Bills Deleted (From Any Level)</div>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setActiveTab('deleted'); }}
                style={{
                  marginTop: '0.75rem',
                  backgroundColor: '#e11d48',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  width: '100%',
                  boxShadow: '0 2px 4px rgba(225, 29, 72, 0.25)',
                  transition: 'all 0.15s'
                }}
              >
                View Deleted Bills ➔
              </button>
            </div>

            {/* 7. Pushback Card */}
            <div 
              onClick={() => setActiveTab('deleted')}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(126, 34, 206, 0.22)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.04)'; }}
              style={{ 
                backgroundColor: '#faf5ff', 
                borderRadius: '0.75rem', 
                padding: '1rem 1.15rem', 
                display: 'flex', 
                flexDirection: 'column', 
                justifyContent: 'space-between', 
                border: '1.5px solid #e9d5ff', 
                boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                transition: 'all 0.2s',
                minHeight: '150px',
                cursor: 'pointer'
              }}
              title="Click to view Pushback candidates"
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '1.35rem' }}>↩️</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#6b21a8', letterSpacing: '0.5px' }}>PUSHBACK</span>
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: '900', color: '#6b21a8', lineHeight: 1.1 }}>{safeDeletedBills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#9333ea', marginTop: '0.2rem' }}>Bills Can Be Pushback</div>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setActiveTab('deleted'); }}
                style={{
                  marginTop: '0.75rem',
                  backgroundColor: '#7e22ce',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  width: '100%',
                  boxShadow: '0 2px 4px rgba(126, 34, 206, 0.25)',
                  transition: 'all 0.15s'
                }}
              >
                View Pushback ➔
              </button>
            </div>
          </div>

          {/* Quick Summary Pill Indicators (Directly below cards) */}
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setActiveTab('paid')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.95rem',
                borderRadius: '0.45rem',
                border: (activeTab === 'paid' || activeTab === 'paidAmount') ? '2px solid #10b981' : '1.5px solid #a7f3d0',
                backgroundColor: (activeTab === 'paid' || activeTab === 'paidAmount') ? '#ecfdf5' : '#ffffff',
                color: '#065f46',
                fontWeight: '800',
                cursor: 'pointer',
                fontSize: '0.86rem',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }}></span>
              Paid Bills Amount (₹{paidTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) ({safePaidBills.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pending')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.95rem',
                borderRadius: '0.45rem',
                border: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '2px solid #ef4444' : '1.5px solid #fca5a5',
                backgroundColor: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '#fef2f2' : '#ffffff',
                color: '#991b1b',
                fontWeight: '800',
                cursor: 'pointer',
                fontSize: '0.86rem',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span>
              Pending Bills Amount (₹{pendingTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) ({safeBills.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('deleted')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.95rem',
                borderRadius: '0.45rem',
                border: activeTab === 'deleted' ? '2px solid #e11d48' : '1.5px solid #fda4af',
                backgroundColor: activeTab === 'deleted' ? '#ffe4e6' : '#ffffff',
                color: '#9f1239',
                fontWeight: '800',
                cursor: 'pointer',
                fontSize: '0.86rem',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#e11d48', display: 'inline-block' }}></span>
              Deleted Bills Amount (₹{deletedTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) ({safeDeletedBills.length})
            </button>
          </div>

          {/* Workflow & Rules Info Banner for JAO Level */}
          {(assistantType === 'JAO' || assistantType === 'JAO_APPROVER') && (
            <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '0.8rem', padding: '1rem 1.25rem', marginBottom: '1.25rem', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800', color: '#1e3a8a', fontSize: '0.95rem' }}>
                  <span>📊</span> JAO LEVEL – STATUS MOVEMENT FLOW & RULES
                </div>
                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem', fontWeight: '700' }}>
                  <span style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>➔ Normal Flow</span>
                  <span style={{ color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>➔ Delete Flow</span>
                  <span style={{ color: '#7c3aed', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>➔ Pushback Flow</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', textAlign: 'center' }}>
                <div style={{ backgroundColor: '#f8fafc', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#475569' }}>1. SUPERINTENDENT</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#1e293b' }}>Bills Forwarded</div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Sent to JAO</div>
                </div>

                <div style={{ backgroundColor: '#fefce8', padding: '0.6rem', borderRadius: '0.5rem', border: '1.5px solid #fef08a' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#854d0e' }}>2. PENDING BILLS</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#854d0e' }}>Live Queue ({safeBills.length})</div>
                  <div style={{ fontSize: '0.72rem', color: '#a16207' }}>Pending Payment</div>
                </div>

                <div style={{ backgroundColor: '#ecfdf5', padding: '0.6rem', borderRadius: '0.5rem', border: '1.5px solid #a7f3d0' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#065f46' }}>3. PAID BILLS</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#065f46' }}>Completed ({safePaidBills.length})</div>
                  <div style={{ fontSize: '0.72rem', color: '#059669' }}>After Payment</div>
                </div>

                <div style={{ backgroundColor: '#fff1f2', padding: '0.6rem', borderRadius: '0.5rem', border: '1.5px solid #fecdd3' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#9f1239' }}>4. DELETED BILLS</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#9f1239' }}>Archive ({safeDeletedBills.length})</div>
                  <div style={{ fontSize: '0.72rem', color: '#e11d48' }}>From Any Level</div>
                </div>

                <div style={{ backgroundColor: '#faf5ff', padding: '0.6rem', borderRadius: '0.5rem', border: '1.5px solid #e9d5ff' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#6b21a8' }}>5. PUSHBACK TARGET</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#6b21a8' }}>Selected Dashboard</div>
                  <div style={{ fontSize: '0.72rem', color: '#9333ea' }}>Restored & Routed</div>
                </div>
              </div>
            </div>
          )}

          {/* Assistant-wise Summary Breakdown for OS / Verifier */}
          {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
            <div style={{ backgroundColor: '#ffffff', padding: '1.25rem', borderRadius: '0.8rem', border: '1px solid #e2e8f0', marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', fontWeight: '800', color: '#be185d', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                👤 Assistant-wise Summary Breakdown
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                {['A1', 'A2', 'A3'].map(asst => {
                  const label = asst === 'A1' ? 'Assistant-1 (B1)' : asst === 'A2' ? 'Assistant-2 (B2)' : 'Assistant-3 (B3 - CMCHIS)';
                  const stats = getAssistantWiseStats(asst);
                  return (
                    <div key={asst} style={{ border: '1.5px solid #fbcfe8', borderRadius: '0.6rem', padding: '1rem', backgroundColor: '#fff5f7' }}>
                      <h4 style={{ margin: '0 0 0.75rem 0', color: '#be185d', fontWeight: '800', fontSize: '0.95rem', borderBottom: '1.5px solid #fbcfe8', paddingBottom: '0.4rem' }}>
                        {label}
                      </h4>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem' }}>
                        <span style={{ color: '#831843', fontWeight: '700' }}>Pending Bills:</span>
                        <span style={{ color: '#0f172a', fontWeight: '800' }}>{stats.pendingCount} Bills</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem' }}>
                        <span style={{ color: '#831843', fontWeight: '700' }}>Pending Amount:</span>
                        <span style={{ color: '#9f1239', fontWeight: '800' }}>₹{stats.pendingSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem', borderTop: '1px dashed #fbcfe8', paddingTop: '0.5rem' }}>
                        <span style={{ color: '#831843', fontWeight: '700' }}>Forwarded to JAO:</span>
                        <span style={{ color: '#1e3a8a', fontWeight: '800' }}>{stats.forwardedCount} Bills</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem' }}>
                        <span style={{ color: '#831843', fontWeight: '700' }}>Forwarded Amount:</span>
                        <span style={{ color: '#2563eb', fontWeight: '800' }}>₹{stats.forwardedSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem', borderTop: '1px dashed #fbcfe8', paddingTop: '0.5rem' }}>
                        <span style={{ color: '#831843', fontWeight: '700' }}>Paid / Completed:</span>
                        <span style={{ color: '#059669', fontWeight: '800' }}>{stats.paidCount} Bills</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                        <span style={{ color: '#831843', fontWeight: '700' }}>Paid / Completed Amount:</span>
                        <span style={{ color: '#065f46', fontWeight: '800' }}>₹{stats.paidSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Filter / Tab Navigation Buttons (Buttons 1, 2, 3 in User Image) */}
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Button 1: Paid Bills & Amount */}
            <button
              type="button"
              onClick={() => setActiveTab('paid')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.65rem 1.25rem',
                borderRadius: '0.5rem',
                border: (activeTab === 'paid' || activeTab === 'paidAmount') ? '2.5px solid #10b981' : '1.5px solid #a7f3d0',
                backgroundColor: (activeTab === 'paid' || activeTab === 'paidAmount') ? '#ecfdf5' : '#ffffff',
                color: '#065f46',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: (activeTab === 'paid' || activeTab === 'paidAmount') ? '0 4px 12px rgba(16, 185, 129, 0.18)' : '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.92rem',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }}></span>
              Paid Bills & Amount (செலுத்தப்பட்ட பில்கள் & தொகை)
              <span style={{ backgroundColor: '#10b981', color: 'white', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '800' }}>
                {safePaidBills.length}
              </span>
            </button>

            {/* Button 2: Pending bills & Amount */}
            <button
              type="button"
              onClick={() => setActiveTab('pending')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.65rem 1.25rem',
                borderRadius: '0.5rem',
                border: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '2.5px solid #ef4444' : '1.5px solid #fca5a5',
                backgroundColor: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '#fef2f2' : '#ffffff',
                color: '#991b1b',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: (activeTab === 'pending' || activeTab === 'tasks' || activeTab === 'pendingAmount') ? '0 4px 12px rgba(239, 68, 68, 0.18)' : '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.92rem',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span>
              Pending bills & Amount (நிலுவையில் உள்ள பில்கள் & தொகை)
              <span style={{ backgroundColor: '#ef4444', color: 'white', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '800' }}>
                {safeBills.length}
              </span>
            </button>

            {/* Button 3: Deleted Bills & Amount (Picture 2 Added Title!) */}
            <button
              type="button"
              onClick={() => setActiveTab('deleted')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.65rem 1.25rem',
                borderRadius: '0.5rem',
                border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fda4af',
                backgroundColor: activeTab === 'deleted' ? '#ffe4e6' : '#ffffff',
                color: '#9f1239',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: activeTab === 'deleted' ? '0 4px 12px rgba(225, 29, 72, 0.18)' : '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.92rem',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#e11d48', display: 'inline-block' }}></span>
              Deleted Bills & Amount (நீக்கப்பட்ட பில்கள் & தொகை)
              <span style={{ backgroundColor: '#e11d48', color: 'white', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '800', marginLeft: '0.25rem' }}>
                {safeDeletedBills.length}
              </span>
            </button>

            {/* Already Paid Tab */}
            <button
              type="button"
              onClick={() => setActiveTab('alreadyPaid')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.65rem 1.25rem',
                borderRadius: '0.5rem',
                border: activeTab === 'alreadyPaid' ? '2.5px solid #0891b2' : '1.5px solid #a5f3fc',
                backgroundColor: activeTab === 'alreadyPaid' ? '#ecfeff' : '#ffffff',
                color: '#155e75',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: activeTab === 'alreadyPaid' ? '0 4px 12px rgba(8, 145, 178, 0.18)' : '0 2px 4px rgba(0,0,0,0.04)',
                fontSize: '0.92rem',
                transition: 'all 0.15s'
              }}
            >
              <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#0891b2', display: 'inline-block' }}></span>
              Already Paid (ஏற்கனவே செலுத்தப்பட்டவை)
              <span style={{ backgroundColor: '#0891b2', color: 'white', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '800' }}>
                {safeAlreadyPaidBills.length}
              </span>
            </button>

            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('forwarded')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.5rem',
                    border: activeTab === 'forwarded' ? '2.5px solid #3b82f6' : '1.5px solid #93c5fd',
                    backgroundColor: activeTab === 'forwarded' ? '#eff6ff' : '#ffffff',
                    color: '#1e3a8a',
                    fontWeight: '800',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                    fontSize: '0.92rem'
                  }}
                >
                  <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#3b82f6', display: 'inline-block' }}></span>
                  Forwarded to JAO (JAO-விற்கு அனுப்பப்பட்டவை)
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.5rem',
                    border: activeTab === 'all' ? '2.5px solid #6b7280' : '1.5px solid #d1d5db',
                    backgroundColor: activeTab === 'all' ? '#f3f4f6' : '#ffffff',
                    color: '#374151',
                    fontWeight: '800',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                    fontSize: '0.92rem'
                  }}
                >
                  <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#6b7280', display: 'inline-block' }}></span>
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
                    <option value="A1">Assistant-1 (A1)</option>
                    <option value="A2">Assistant-2 (A2)</option>
                    <option value="A3">Assistant-3 (A3)</option>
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
                  <CheckCircle size={16} />
                  Bulk Paid ({selectedBills.size})
                </button>
              ) : (
                <button
                  onClick={() => handleBulkForwardToDistribute(false)}
                  disabled={selectedBills.size === 0}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#1d4ed8' : '#cbd5e1', 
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
                  <ArrowRight size={16} />
                  {isForwardingBulk ? 'Processing...' : (
                    assistantType === 'RC' ? `Bulk Forward (${selectedBills.size})` :
                    (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO') ? `Bulk Forward to JAO (${selectedBills.size})` :
                    (assistantType === 'JAO' || assistantType === 'JAO_APPROVER') ? `Bulk Approve & Pay (${selectedBills.size})` :
                    `Bulk Forward for Verifier -> Approval (${selectedBills.size})`
                  )}
                </button>
              )}

              {/* Bulk Update Button (for non-RC and non-JAO roles) */}
              {assistantType !== 'RC' && assistantType !== 'JAO' && assistantType !== 'JAO_APPROVER' && (
                <button
                  onClick={openBulkEditModal}
                  disabled={selectedBills.size === 0}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#059669' : '#cbd5e1', 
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
                  <Edit size={16} />
                  Bulk Update ({selectedBills.size})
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
          {activeTab === 'deleted' ? (
            <div style={{ backgroundColor: '#fff1f2', padding: '1.25rem 1.5rem', borderRadius: '0.8rem', border: '2px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#e11d48', color: 'white', padding: '0.6rem', borderRadius: '0.5rem', fontSize: '1.25rem' }}>
                  🗑️
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#9f1239', fontSize: '1.35rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நீக்கப்பட்ட பில்கள் பட்டியல் (Deleted Bills Archive)
                    <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.82rem', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontWeight: '800' }}>
                      {deletedBills.length}
                    </span>
                  </h2>
                  <span style={{ fontSize: '0.85rem', color: '#be123c', fontWeight: '600' }}>
                    நீக்கப்பட்ட பில்களை மேற்பார்வையிடலாம், தேவையான Dashboard/Level-க்கு (Push Back) அனுப்பலாம் அல்லது நிரந்தரமாக நீக்கலாம்.
                  </span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.85rem', color: '#881337', fontWeight: '600', display: 'block' }}>TOTAL DELETED AMOUNT</span>
                <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#9f1239' }}>
                  ₹{deletedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ) : activeTab === 'paid' ? (
            <div style={{ backgroundColor: '#ecfdf5', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #a7f3d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#10b981', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    செலுத்தப்பட்ட / முடிக்கப்பட்ட பில்கள் பட்டியல் (Paid / Completed Bills)
                    <span style={{ backgroundColor: '#10b981', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {paidBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#047857', fontWeight: '600' }}>
                    அங்கீகரிக்கப்பட்ட, செலுத்தப்பட்ட அல்லது முடிக்கப்பட்ட பில்கள்.
                  </p>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.82rem', color: '#065f46', fontWeight: '600', display: 'block' }}>TOTAL PAID AMOUNT</span>
                <span style={{ fontSize: '1.25rem', fontWeight: '800', color: '#047857' }}>
                  ₹{paidTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ) : activeTab === 'paidAmount' ? (
            <div style={{ backgroundColor: '#eff6ff', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #bfdbfe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#2563eb', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    செலுத்தப்பட்ட தொகை விவரப் பட்டியல் (Paid Amount Breakdown Table)
                    <span style={{ backgroundColor: '#2563eb', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {safePaidBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#1d4ed8', fontWeight: '600' }}>
                    செலுத்தப்பட்ட தொகையின் அடிப்படையில் வரிசைப்படுத்தப்பட்ட பட்டியல் (Sorted by Amount).
                  </p>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.82rem', color: '#1e3a8a', fontWeight: '600', display: 'block' }}>TOTAL PAID AMOUNT</span>
                <span style={{ fontSize: '1.25rem', fontWeight: '800', color: '#1d4ed8' }}>
                  ₹{paidTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ) : activeTab === 'alreadyPaid' ? (
            <div style={{ backgroundColor: '#ecfeff', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #a5f3fc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#0891b2', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileCheck size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#155e75', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ஏற்கனவே செலுத்தப்பட்ட பில்கள் பட்டியல் (Already Paid Bills)
                    <span style={{ backgroundColor: '#0891b2', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {safeAlreadyPaidBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#0e7490', fontWeight: '600' }}>
                    கணினியில் ஏற்கனவே பணம் செலுத்தப்பட்டதாக வரப்பெற்ற பில்கள் (Duplicate ஆகாது).
                  </p>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.82rem', color: '#155e75', fontWeight: '600', display: 'block' }}>TOTAL ALREADY PAID AMOUNT</span>
                <span style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0891b2' }}>
                  ₹{alreadyPaidTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ) : activeTab === 'pendingAmount' ? (
            <div style={{ backgroundColor: '#fff1f2', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#e11d48', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#9f1239', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நிலுவை தொகை விவரப் பட்டியல் (Pending Amount Breakdown Table)
                    <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {safeBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#be123c', fontWeight: '600' }}>
                    நிலுவை தொகையின் அடிப்படையில் வரிசைப்படுத்தப்பட்ட பட்டியல் (Sorted by Amount).
                  </p>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.82rem', color: '#881337', fontWeight: '600', display: 'block' }}>TOTAL PENDING AMOUNT</span>
                <span style={{ fontSize: '1.25rem', fontWeight: '800', color: '#9f1239' }}>
                  ₹{pendingTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ) : (
            <div style={{ backgroundColor: '#fefce8', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #fef08a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#ca8a04', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#854d0e', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நிலுவையில் உள்ள பில்கள் பட்டியல் (Pending Bills Live Queue)
                    <span style={{ backgroundColor: '#ca8a04', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {safeBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#a16207', fontWeight: '600' }}>
                    அங்கீகாரம் / பணம் செலுத்தப்பட வேண்டிய பில்கள் (Pending Live Table).
                  </p>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.82rem', color: '#854d0e', fontWeight: '600', display: 'block' }}>TOTAL PENDING AMOUNT</span>
                <span style={{ fontSize: '1.25rem', fontWeight: '800', color: '#854d0e' }}>
                  ₹{pendingTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          )}

          {activeTab === 'deleted' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Bulk Actions for Deleted Bills */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: 'white', padding: '0.85rem 1.25rem', borderRadius: '0.6rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #fecdd3' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: '700', color: '#881337', fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={safeDeletedBills.length > 0 && selectedBills.size === safeDeletedBills.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedBills(new Set(safeDeletedBills.map(b => b.id)));
                      } else {
                        setSelectedBills(new Set());
                      }
                    }}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#e11d48' }}
                  />
                  Select All Deleted Bills ({safeDeletedBills.length})
                </label>

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    onClick={handleRestoreAllDeletedBills}
                    disabled={safeDeletedBills.length === 0}
                    style={{
                      padding: '0.55rem 1.1rem',
                      backgroundColor: '#10b981',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: safeDeletedBills.length === 0 ? 'not-allowed' : 'pointer',
                      opacity: safeDeletedBills.length === 0 ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.88rem',
                      boxShadow: '0 2px 4px rgba(16, 185, 129, 0.2)'
                    }}
                    title="Restore all deleted bills back to active workflow"
                  >
                    🔄 Restore All Bills ({safeDeletedBills.length})
                  </button>

                  <button
                    onClick={handleBulkRestoreDeletedBills}
                    disabled={selectedBills.size === 0}
                    style={{
                      padding: '0.55rem 1.1rem',
                      backgroundColor: '#059669',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: selectedBills.size === 0 ? 'not-allowed' : 'pointer',
                      opacity: selectedBills.size === 0 ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.88rem',
                      boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
                    }}
                    title="Restore selected deleted bills to active workflow"
                  >
                    ✓ Restore Selected ({selectedBills.size})
                  </button>

                  <button
                    onClick={handleBulkPushBackDeletedBills}
                    disabled={selectedBills.size === 0}
                    style={{
                      padding: '0.55rem 1.1rem',
                      backgroundColor: '#2563eb',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: selectedBills.size === 0 ? 'not-allowed' : 'pointer',
                      opacity: selectedBills.size === 0 ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.88rem',
                      boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                    title="Push back selected bills to a selected Dashboard"
                  >
                    ↩️ Pushback Selected ({selectedBills.size})
                  </button>

                  <button
                    onClick={handleBulkPermanentDeleteDeletedBills}
                    disabled={selectedBills.size === 0}
                    style={{
                      padding: '0.55rem 1.1rem',
                      backgroundColor: '#dc2626',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.4rem',
                      fontWeight: '700',
                      cursor: selectedBills.size === 0 ? 'not-allowed' : 'pointer',
                      opacity: selectedBills.size === 0 ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.88rem',
                      boxShadow: '0 2px 4px rgba(220, 38, 38, 0.2)'
                    }}
                    title="Permanently remove selected deleted bills from archive"
                  >
                    <Trash2 size={16} /> Final Delete ({selectedBills.size})
                  </button>

                  {selectedBills.size > 0 && (
                    <button
                      onClick={() => setSelectedBills(new Set())}
                      style={{ padding: '0.5rem 0.8rem', backgroundColor: 'transparent', color: '#64748b', border: '1px solid #cbd5e1', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
                    >
                      Clear Selection
                    </button>
                  )}
                </div>
              </div>

              {/* Deleted Bills Table */}
              <div className="table-responsive" style={{ backgroundColor: 'white', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflowX: 'auto', paddingBottom: '1rem' }}>
                <table className="table table-bordered table-hover" style={{ width: 'max-content', borderCollapse: 'collapse', textAlign: 'left', minWidth: '100%' }}>
                  <thead style={{ backgroundColor: '#fff1f2', borderBottom: '2px solid #fecdd3' }}>
                    <tr>
                      <th style={{ padding: '0.75rem', width: '40px' }}>
                        <input
                          type="checkbox"
                          checked={deletedBills.length > 0 && selectedBills.size === deletedBills.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedBills(new Set(deletedBills.map(b => b.id)));
                            } else {
                              setSelectedBills(new Set());
                            }
                          }}
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#e11d48' }}
                        />
                      </th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Sl.No</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Bill Register No</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Deleted Date & Time</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Deleted By / Stage</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Company Name</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Address</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Invoice No</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Invoice Date</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', backgroundColor: '#ffe4e6', fontWeight: '600', fontSize: '0.85rem', textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order No</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem' }}>Delete Reason</th>
                      <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '600', fontSize: '0.85rem', position: 'sticky', right: 0, backgroundColor: '#fff1f2', zIndex: 1, textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deletedBills.length === 0 ? (
                      <tr>
                        <td colSpan="13" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                          <Trash2 size={48} style={{ color: '#fda4af', margin: '0 auto 1rem' }} />
                          <h3 style={{ margin: '0 0 0.5rem 0', color: '#9f1239' }}>No Deleted Bills Found</h3>
                          <p style={{ margin: 0, color: '#94a3b8' }}>Deleted bills will automatically reflect here in real-time.</p>
                        </td>
                      </tr>
                    ) : (
                      paginatedDeletedBills.map((b, idx) => {
                        const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
                        const cName = parts[0] ? parts[0].trim() : (b.companyName || '-');
                        const cAddr = parts.length > 1 ? parts.slice(1).join(', ').trim() : '-';
                        return (
                          <tr key={b.id || idx} style={{ borderBottom: '1px solid #fecdd3', fontSize: '0.9rem', backgroundColor: selectedBills.has(b.id) ? '#fff1f2' : (idx % 2 === 0 ? '#fff' : '#fff5f5') }}>
                            <td style={{ padding: '0.75rem' }}>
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
                            <td style={{ padding: '0.75rem' }}>{(currentPage - 1) * rowsPerPage + idx + 1}</td>
                            <td style={{ padding: '0.75rem', fontWeight: '700', color: '#9f1239' }}>{b.billRegisterNo || '-'}</td>
                            <td style={{ padding: '0.75rem', fontSize: '0.82rem', whiteSpace: 'nowrap', color: '#64748b' }}>
                              {b.deletedAt ? new Date(b.deletedAt).toLocaleString('en-IN') : '-'}
                            </td>
                            <td style={{ padding: '0.75rem' }}>
                              <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.2rem 0.5rem', borderRadius: '0.3rem', fontSize: '0.78rem', fontWeight: '700' }}>
                                {b.deletedBy || 'User'} ({b.deletedFromStage || 'JAO'})
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem', maxWidth: '140px' }}>{cName}</td>
                            <td style={{ padding: '0.75rem', maxWidth: '180px', fontSize: '0.85rem' }}>{cAddr}</td>
                            <td style={{ padding: '0.75rem', fontWeight: '600' }}>{b.invoiceNo || '-'}</td>
                            <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{b.invoiceDate || '-'}</td>
                            <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '800', color: '#9f1239', backgroundColor: '#ffe4e6' }}>
                              ₹{(parseFloat(b.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ padding: '0.75rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                              {b.supplyOrderNo || '-'} {b.supplyOrderDate ? `(${b.supplyOrderDate})` : ''}
                            </td>
                            <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>{b.deleteReason || 'Deleted from Dashboard'}</td>
                            <td style={{ padding: '0.75rem', position: 'sticky', right: 0, backgroundColor: selectedBills.has(b.id) ? '#fff1f2' : '#fff', zIndex: 1, textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                                <button
                                  onClick={() => handleRestoreDeletedBill(b)}
                                  style={{ backgroundColor: '#10b981', color: 'white', border: 'none', padding: '0.3rem 0.6rem', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                                  title="Restore bill to active workflow"
                                >
                                  🔄 Restore
                                </button>
                                <button
                                  onClick={() => openPushbackModal(b)}
                                  style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '0.3rem 0.6rem', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                                  title="Push back bill to a selected Dashboard"
                                >
                                  ↩️ Pushback
                                </button>
                                <button
                                  onClick={() => setViewingDeletedBill(b)}
                                  style={{ backgroundColor: '#0284c7', color: 'white', border: 'none', padding: '0.3rem 0.6rem', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem' }}
                                  title="View full details"
                                >
                                  👁️ View
                                </button>
                                <button
                                  onClick={() => handlePermanentDeleteDeletedBill(b.id)}
                                  style={{ backgroundColor: '#ef4444', color: 'white', border: 'none', padding: '0.3rem 0.5rem', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem' }}
                                  title="Permanently purge from archive"
                                >
                                  ❌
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
              {renderPagination(deletedBills.length)}
            </div>
          ) : (
          <div className="table-responsive" style={{ backgroundColor: 'white', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflowX: 'auto', paddingBottom: '1rem' }}>
            {loading ? (
              <div className="loading-state" style={{ padding: '2rem', textAlign: 'center' }}>Loading your tasks...</div>
            ) : (activeTab === 'paid' ? paidBills : activeTab === 'alreadyPaid' ? alreadyPaidBills : bills).length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
                <ClipboardCheck size={48} className="empty-icon" style={{ color: activeTab === 'paid' ? '#10b981' : activeTab === 'alreadyPaid' ? '#0891b2' : '#be185d', margin: '0 auto 1rem' }} />
                <h3>
                  {activeTab === 'paid'
                    ? 'No Paid / Closed Bills Found'
                    : activeTab === 'alreadyPaid'
                    ? 'No Already Paid Bills Found'
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                      ? 'No Bills Available / No Bills Assigned for Verification'
                      : 'No Tasks Assigned')}
                </h3>
                <p>
                  {activeTab === 'paid'
                    ? 'There are no completed or paid bills to display.'
                    : activeTab === 'alreadyPaid'
                    ? 'There are no already paid bills in the system.'
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                      ? 'You have no bills for verification at this time.'
                  : 'You have no pending bills to process at this time.')}
                </p>
              </div>
            ) : (
              <>
              <table className="table table-bordered table-hover" style={{ width: 'max-content', borderCollapse: 'collapse', textAlign: 'left', minWidth: '100%' }}>
                <thead style={{
                  backgroundColor: activeTab === 'paid' ? '#ecfdf5' : activeTab === 'paidAmount' ? '#eff6ff' : activeTab === 'alreadyPaid' ? '#ecfeff' : activeTab === 'pendingAmount' ? '#fff1f2' : '#fefce8',
                  borderBottom: `2px solid ${activeTab === 'paid' ? '#a7f3d0' : activeTab === 'paidAmount' ? '#bfdbfe' : activeTab === 'alreadyPaid' ? '#a5f3fc' : activeTab === 'pendingAmount' ? '#fecdd3' : '#fef08a'}`
                }}>
                  <tr>
                    <th style={{ padding: '0.75rem', width: '40px' }}>
                      <input 
                        type="checkbox" 
                        checked={filteredBills.length > 0 && selectedBills.size === filteredBills.length}
                        onChange={handleSelectAll}
                        style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: activeTab === 'paid' ? '#10b981' : activeTab === 'paidAmount' ? '#2563eb' : activeTab === 'alreadyPaid' ? '#0891b2' : activeTab === 'pendingAmount' ? '#e11d48' : '#ca8a04' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Sl.No</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Bill Register No</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Status</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Received Date</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Company Name</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Address</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Invoice No</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Invoice Date</th>
                    <th style={{ padding: '0.75rem', color: '#1e3a8a', backgroundColor: '#eff6ff', fontWeight: '700', fontSize: '0.85rem' }}>Invoice Amount (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#1e3a8a', backgroundColor: '#eff6ff', fontWeight: '700', fontSize: '0.85rem' }}>Running Total (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', backgroundColor: '#fff1f2', fontWeight: '700', fontSize: '0.85rem' }}>No. of Days Pending</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Supply Order No</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Supply Order Date</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Sub Head</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Detail Head</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Stock Book Name</th>
                    <th style={{ padding: '0.75rem', color: activeTab === 'paid' ? '#065f46' : activeTab === 'paidAmount' ? '#1e3a8a' : activeTab === 'alreadyPaid' ? '#155e75' : activeTab === 'pendingAmount' ? '#9f1239' : '#854d0e', fontWeight: '700', fontSize: '0.85rem' }}>Stock Book Page No</th>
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
                  {paginatedBills.map((bill, index) => {
                    const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
                    const cName = parts[0] || '-';
                    const cAddr = parts.length > 1 ? parts.slice(1).join(', ') : '-';
                    return (
                    <tr key={bill.id} style={{
                      borderBottom: `1px solid ${activeTab === 'paid' ? '#a7f3d0' : activeTab === 'paidAmount' ? '#bfdbfe' : activeTab === 'alreadyPaid' ? '#a5f3fc' : activeTab === 'pendingAmount' ? '#fecdd3' : '#fef08a'}`,
                      fontSize: '0.9rem',
                      backgroundColor: selectedBills.has(bill.id) ? (activeTab === 'paid' ? '#ecfdf5' : activeTab === 'paidAmount' ? '#eff6ff' : activeTab === 'alreadyPaid' ? '#ecfeff' : activeTab === 'pendingAmount' ? '#fff1f2' : '#fefce8') : 'transparent'
                    }}>
                      <td style={{ padding: '0.75rem' }}>
                        <input 
                          type="checkbox" 
                          checked={selectedBills.has(bill.id)}
                          onChange={() => handleSelectBill(bill.id)}
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: activeTab === 'paid' ? '#10b981' : activeTab === 'paidAmount' ? '#2563eb' : activeTab === 'alreadyPaid' ? '#0891b2' : activeTab === 'pendingAmount' ? '#e11d48' : '#ca8a04' }}
                        />
                      </td>
                      <td style={{ padding: '0.75rem' }}>{(currentPage - 1) * rowsPerPage + index + 1}</td>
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
                                <option value="A1">Assistant-1</option>
                                <option value="A2">Assistant-2</option>
                                <option value="A3">Assistant-3</option>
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
              {renderPagination(billsWithStats.length)}
              </>
            )}
          </div>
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
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Payment Status (Auto)</label>
                <input 
                  type="text"
                  value={editForm.pendingPaid} 
                  readOnly
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#475569', cursor: 'not-allowed' }}
                />
                <p style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.25rem' }}>* Status updates automatically based on workflow.</p>
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                  Payment Mode <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                </label>
                <select 
                  value={editForm.paymentMode} 
                  onChange={(e) => setEditForm({...editForm, paymentMode: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', backgroundColor: 'white' }}
                >
                  <option value="">Select Mode...</option>
                  <option value="NEFT">NEFT</option>
                  <option value="IFHRM">IFHRM</option>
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
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Paid Invoice Amount</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editForm.paidInvoiceAmount} 
                    onChange={(e) => setEditForm({...editForm, paidInvoiceAmount: e.target.value})}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Bill Gross Amount</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editForm.billNetAmount} 
                    onChange={(e) => setEditForm({...editForm, billNetAmount: e.target.value})}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                  Paid Date <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                </label>
                <input 
                  type="date" 
                  value={editForm.paidDate} 
                  onChange={(e) => setEditForm({...editForm, paidDate: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                  Payment Cheque / Token No <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>
                </label>
                <input 
                  type="text" 
                  value={editForm.paymentChequeTokenNo} 
                  onChange={(e) => setEditForm({...editForm, paymentChequeTokenNo: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                />
              </div>
              
              <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ border: '1px solid #f97316', padding: '0.75rem', borderRadius: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', backgroundColor: '#fff7ed' }}>
                  <button 
                    type="submit" 
                    style={{ flex: 1, padding: '0.55rem 0.75rem', border: 'none', borderRadius: '0.25rem', background: '#059669', color: 'white', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', fontSize: '0.88rem' }}
                  >
                    <Check size={16} /> {isBulkEditing ? `Update ${selectedBills.size} Bills` : 'Save Changes'}
                  </button>

                  <button 
                    type="button" 
                    onClick={() => { setEditingBill(null); setIsBulkEditing(false); setModalError(''); }} 
                    style={{ padding: '0.55rem 0.85rem', border: '1px solid #cbd5e1', borderRadius: '0.25rem', background: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem', color: '#334155' }}
                  >
                    Cancel
                  </button>

                  <button 
                    type="button" 
                    onClick={() => {
                      if (isBulkEditing) {
                        const reason = window.prompt(`Reason for returning ${selectedBills.size} selected bill(s) to Record Clerk:`);
                        if (reason !== null) {
                          Promise.all(
                            Array.from(selectedBills).map(id => 
                              fetch(`${API_BASE_URL}/api/bills/workflow/return`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ id, previousStage: 'RECORD_CLERK', returnReason: reason })
                              })
                            )
                          ).then(() => {
                            setEditingBill(null);
                            setIsBulkEditing(false);
                            setModalError('');
                            setSelectedBills(new Set());
                            fetchBills();
                            setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) returned to Record Clerk successfully!` });
                          });
                        }
                      } else if (editingBill) {
                        handleStageReturn(editingBill);
                        setEditingBill(null);
                        setModalError('');
                      }
                    }} 
                    style={{ padding: '0.55rem 0.85rem', border: 'none', borderRadius: '0.25rem', background: '#d97706', color: 'white', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.88rem' }}
                  >
                    <ArrowLeft size={15} /> Return
                  </button>

                  <button 
                    type="button" 
                    onClick={() => {
                      if (isBulkEditing) {
                        handleBulkDelete();
                        setIsBulkEditing(false);
                        setModalError('');
                      } else if (editingBill) {
                        handleDeleteBill(editingBill);
                        setEditingBill(null);
                        setModalError('');
                      }
                    }} 
                    style={{ padding: '0.55rem 0.85rem', border: 'none', borderRadius: '0.25rem', background: '#dc2626', color: 'white', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.88rem' }}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    if (!validateMandatoryPaymentFields()) return;

                    if (isBulkEditing) {
                      const updated = await handleBulkEditSubmit();
                      if (updated) {
                        await handleBulkForwardToDistribute();
                        setIsBulkEditing(false);
                        setEditingBill(null);
                        setModalError('');
                      }
                    } else if (editingBill) {
                      const currentBill = editingBill;
                      const updated = await handleEditSubmit();
                      if (updated) {
                        await handleStageForward(currentBill);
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
                    fontWeight: '700',
                    fontSize: '0.95rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 2px 6px rgba(2, 132, 199, 0.3)'
                  }}
                >
                  <ArrowRight size={18} />
                  {isBulkEditing 
                    ? `Bulk Forward for Verifier->Approval (${selectedBills.size})` 
                    : `Forward for Verifier->Approval`
                  }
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

      {/* Deleted Bill Details Modal */}
      {viewingDeletedBill && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050 }}>
          <div style={{ backgroundColor: 'white', padding: '1.75rem', borderRadius: '0.8rem', width: '90%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)', border: '2px solid #fecdd3' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1.5px solid #fecdd3', paddingBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, color: '#9f1239', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.2rem' }}>
                <span>🗑️</span> Deleted Bill Details: {viewingDeletedBill.billRegisterNo || '—'}
              </h3>
              <button onClick={() => setViewingDeletedBill(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              <div style={{ backgroundColor: '#fff1f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fecdd3' }}>
                <strong style={{ color: '#9f1239', display: 'block', fontSize: '0.8rem' }}>BILL REGISTER NO</strong>
                <span style={{ fontSize: '1.05rem', fontWeight: '800', color: '#881337' }}>{viewingDeletedBill.billRegisterNo || '—'}</span>
              </div>
              <div style={{ backgroundColor: '#fff1f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fecdd3' }}>
                <strong style={{ color: '#9f1239', display: 'block', fontSize: '0.8rem' }}>INVOICE AMOUNT</strong>
                <span style={{ fontSize: '1.05rem', fontWeight: '800', color: '#9f1239' }}>₹{(parseFloat(viewingDeletedBill.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <strong style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>COMPANY NAME & ADDRESS</strong>
                <span style={{ color: '#1e293b', fontWeight: '600' }}>{viewingDeletedBill.companyNameAndAddress || viewingDeletedBill.companyName || '—'}</span>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <strong style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>INVOICE NO & DATE</strong>
                <span style={{ color: '#1e293b', fontWeight: '600' }}>{viewingDeletedBill.invoiceNo || '—'} {viewingDeletedBill.invoiceDate ? `(${viewingDeletedBill.invoiceDate})` : ''}</span>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <strong style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>SUPPLY ORDER NO & DATE</strong>
                <span style={{ color: '#1e293b', fontWeight: '600' }}>{viewingDeletedBill.supplyOrderNo || '—'} {viewingDeletedBill.supplyOrderDate ? `(${viewingDeletedBill.supplyOrderDate})` : ''}</span>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <strong style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>SUB HEAD / DETAIL HEAD</strong>
                <span style={{ color: '#1e293b', fontWeight: '600' }}>{viewingDeletedBill.supplyTo || '—'}</span>
              </div>
              <div style={{ backgroundColor: '#fee2e2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fca5a5' }}>
                <strong style={{ color: '#991b1b', display: 'block', fontSize: '0.8rem' }}>DELETED DATE & TIME</strong>
                <span style={{ color: '#7f1d1d', fontWeight: '700' }}>{viewingDeletedBill.deletedAt ? new Date(viewingDeletedBill.deletedAt).toLocaleString('en-IN') : '—'}</span>
              </div>
              <div style={{ backgroundColor: '#fee2e2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fca5a5' }}>
                <strong style={{ color: '#991b1b', display: 'block', fontSize: '0.8rem' }}>DELETED BY / STAGE</strong>
                <span style={{ color: '#7f1d1d', fontWeight: '700' }}>{viewingDeletedBill.deletedBy || 'User'} ({viewingDeletedBill.deletedFromStage || 'Dashboard'})</span>
              </div>
              <div style={{ backgroundColor: '#fff', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', gridColumn: 'span 2' }}>
                <strong style={{ color: '#475569', display: 'block', fontSize: '0.8rem' }}>DELETE REASON</strong>
                <span style={{ color: '#0f172a', fontWeight: '600' }}>{viewingDeletedBill.deleteReason || 'Deleted from Dashboard'}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                onClick={() => {
                  handleRestoreDeletedBill(viewingDeletedBill);
                  setViewingDeletedBill(null);
                }}
                style={{ backgroundColor: '#10b981', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                🔄 Restore to Active Workflow
              </button>
              <button
                onClick={() => {
                  const bill = viewingDeletedBill;
                  setViewingDeletedBill(null);
                  openPushbackModal(bill);
                }}
                style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                ↩️ Push Back to Selected Dashboard
              </button>
              <button
                onClick={() => setViewingDeletedBill(null)}
                style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '0.6rem 1.2rem', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pushback Target Selection Modal */}
      {pushbackModal.isOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
          <div style={{ backgroundColor: 'white', padding: '1.75rem', borderRadius: '0.8rem', width: '90%', maxWidth: '560px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)', border: '2px solid #93c5fd' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1.5px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.2rem', fontWeight: '800' }}>
                <span>↩️</span> Pushback Deleted Bill(s)
              </h3>
              <button 
                onClick={() => setPushbackModal({ isOpen: false, bill: null, billsList: [], targetStage: 'BILLING_ENTRY', reason: '' })} 
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ backgroundColor: '#eff6ff', padding: '0.85rem 1rem', borderRadius: '0.5rem', marginBottom: '1.25rem', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '0.85rem', color: '#1e40af', fontWeight: '700', marginBottom: '0.25rem' }}>
                Selected Bills for Pushback: ({pushbackModal.billsList.length})
              </div>
              <div style={{ fontSize: '0.82rem', color: '#334155', maxHeight: '75px', overflowY: 'auto' }}>
                {pushbackModal.billsList.map((b, i) => (
                  <span key={b.id || i} style={{ display: 'inline-block', backgroundColor: 'white', border: '1px solid #cbd5e1', padding: '0.15rem 0.45rem', borderRadius: '0.25rem', margin: '0.15rem', fontWeight: '600' }}>
                    {b.billRegisterNo || `Bill #${b.id}`} {b.amount ? `(₹${b.amount})` : ''}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
              <div>
                <label style={{ display: 'block', fontWeight: '700', color: '#1e293b', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                  🎯 Select Target Dashboard / Level <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <select
                  value={pushbackModal.targetStage}
                  onChange={(e) => setPushbackModal({ ...pushbackModal, targetStage: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.4rem',
                    border: '2px solid #2563eb',
                    backgroundColor: '#ffffff',
                    color: '#1e3a8a',
                    fontWeight: '700',
                    fontSize: '0.95rem',
                    cursor: 'pointer'
                  }}
                >
                  <option value="BILLING_ENTRY">🏢 Billing Entry Portal (பில்லிங் என்ட்ரி முகப்பு)</option>
                  <option value="RECORD_CLERK">📋 Record Clerk - RC (பதிவு எழுத்தர்)</option>
                  <option value="A1">👤 Assistant-1 - B1 (உதவியாளர்-1)</option>
                  <option value="A2">👤 Assistant-2 - B2 (உதவியாளர்-2)</option>
                  <option value="A3">👤 Assistant-3 - B3 CMCHIS (உதவியாளர்-3)</option>
                  <option value="OS">👨‍💼 Office Superintendent / DO (கண்காணிப்பாளர் / OS)</option>
                  <option value="JAO">🎯 JAO Pending Queue (JAO நிலுவை பட்டியல்)</option>
                </select>
                <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                  * The bill will be removed from Deleted Bills and will appear immediately in the selected dashboard.
                </p>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: '700', color: '#1e293b', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                  📝 Pushback Reason / Note
                </label>
                <textarea
                  rows={2}
                  value={pushbackModal.reason}
                  onChange={(e) => setPushbackModal({ ...pushbackModal, reason: e.target.value })}
                  placeholder="Enter reason for pushback..."
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '0.4rem',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setPushbackModal({ isOpen: false, bill: null, billsList: [], targetStage: 'BILLING_ENTRY', reason: '' })}
                style={{ padding: '0.6rem 1.2rem', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '0.4rem', fontWeight: '600', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPushback}
                style={{
                  padding: '0.6rem 1.4rem',
                  backgroundColor: '#2563eb',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.4rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3)'
                }}
              >
                ↩️ Confirm Pushback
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
