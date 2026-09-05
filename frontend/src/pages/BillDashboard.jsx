import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, FileText, LogOut, UploadCloud, CheckCircle2, Package, ArrowLeft, BookOpen, X, Building2, Search, RefreshCw, ChevronLeft, ChevronRight, Clock, Download, Lock, ShieldCheck, Mail, FileSpreadsheet, Trash2, AlertCircle, AlertTriangle, CheckCircle, Info, Check } from 'lucide-react';
import MasterBillsView from './MasterBillsView';
import CompanyMasterView from './CompanyMasterView';
import ErrorBoundary from '../components/ErrorBoundary';
import { LiveReportModal } from '../components/LiveReportModal';
import './BillDashboard.css';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatDateToDMY = (dateStr) => {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  const parts = str.split(/[-/.]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return `${parts[0]}-${parts[1]}-${parts[2]}`;
  }
  return str;
};

const formatDateDot = (dateStr) => {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const parts = str.substring(0, 10).split('-');
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  if (/^\d{2}[-/.]\d{2}[-/.]\d{4}/.test(str)) {
    const parts = str.substring(0, 10).split(/[-/.]/);
    return `${parts[0]}.${parts[1]}.${parts[2]}`;
  }
  return str;
};

export const getBillUniqueKey = (b) => {
  if (!b) return null;
  const reg = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
  if (reg) return `REG_${reg}`;
  if (b.id != null && String(b.id).trim() !== '') return `ID_${String(b.id).trim()}`;
  const inv = b.invoiceNo ? String(b.invoiceNo).trim().toUpperCase() : '';
  const comp = b.companyNameAndAddress ? String(b.companyNameAndAddress).trim().toUpperCase() : '';
  if (inv && comp) return `INV_${inv}_${comp}`;
  return null;
};

export const getDashboardShortName = (bill) => {
  if (!bill) return 'NBE';
  
  // If the bill is in initial registering / new bill entry stage and not yet forwarded, show NBE
  if (bill.billStatus === 'REGISTERING' || bill.currentStage === 'REGISTERING' || bill.currentStage === 'BILLING_ENTRY') {
    return 'NBE';
  }

  const candidate = [
    bill.rdFrom,
    bill.lastReceivedFrom,
    bill.returnedFrom,
    bill.returnedBy,
    bill.returnFrom,
    bill.sourceAssistant,
    bill.assistantTypeSource,
    bill.currentStage,
    bill.billStatus,
    bill.status,
    bill.billForwardTo,
    bill.targetStockOfficer
  ].filter(Boolean).map(s => String(s).trim());

  for (const raw of candidate) {
    if (/SO[-_ ]?1|STOCK[-_ ]?OFFICER[-_ ]?1/i.test(raw)) return 'SO-1';
    if (/SO[-_ ]?2|STOCK[-_ ]?OFFICER[-_ ]?2/i.test(raw)) return 'SO-2';
    if (/SO[-_ ]?3|STOCK[-_ ]?OFFICER[-_ ]?3/i.test(raw)) return 'SO-3';
    if (/SO[-_ ]?4|STOCK[-_ ]?OFFICER[-_ ]?4/i.test(raw)) return 'SO-4';
    if (/SO[-_ ]?5|STOCK[-_ ]?OFFICER[-_ ]?5/i.test(raw)) return 'SO-5';
    if (/RECORD[-_ ]?CLERK|RECORD[-_ ]?CLER|\bRC\b/i.test(raw)) return 'RC';
    if (/\bA[-_ ]?1\b|ASSISTANT[-_ ]?1\b/i.test(raw)) return 'A1';
    if (/\bA[-_ ]?2\b|ASSISTANT[-_ ]?2\b/i.test(raw)) return 'A2';
    if (/\bA[-_ ]?3\b|ASSISTANT[-_ ]?3\b|ASSI3TANT/i.test(raw)) return 'A3';
    if (/CMCHIS|\bA[-_ ]?4\b|ASSISTANT[-_ ]?4\b/i.test(raw)) return 'CMCHIS';
    if (/SUPERINTENDENT|OFFICE[-_ ]?SUPERINTENDENT|\bOS\b/i.test(raw)) return 'OS';
    if (/JUNIOR[-_ ]?(?:ACCOUNT|ACCOUTN|ADMINISTRATIVE)[-_ ]?OFFICER|\bJAO\b/i.test(raw)) return 'JAO';
    if (/BILL[-_ ]?SECTION|\bBSO\b/i.test(raw)) return 'BSO';
  }

  return 'NBE';
};

export const formatStatusRdDate = (bill) => {
  if (!bill) return '—';
  let dateStr = bill.receivedDate || bill.rdDate || bill.lastReceivedDate || (bill.createdAt ? String(bill.createdAt).substring(0, 10) : '') || bill.invoiceDate || '';
  let formattedDate = '';
  if (dateStr) {
    formattedDate = formatDateDot(dateStr);
  } else {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    formattedDate = `${dd}.${mm}.${yyyy}`;
  }
  const shortName = getDashboardShortName(bill);
  return `${formattedDate}-${shortName}`;
};

const formatAmountInRupees = (amt) => {
  if (amt == null) return '';
  return '₹' + Math.round(Number(amt) || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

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

const extractBills = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.content)) return data.content;
  if (Array.isArray(data._embedded?.newBillDetails)) return data._embedded.newBillDetails;
  if (Array.isArray(data._embedded?.newBillDetailList)) return data._embedded.newBillDetailList;
  if (Array.isArray(data._embedded?.bills)) return data._embedded.bills;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.data?.content)) return data.data.content;
  return [];
};

const compareBillsInOrder = (a, b) => {
  const yearA = parseInt(getBillYear(a.receivedDate, a.invoiceDate, a.billRegisterNo), 10);
  const yearB = parseInt(getBillYear(b.receivedDate, b.invoiceDate, b.billRegisterNo), 10);
  if (yearA !== yearB) return yearB - yearA;

  const dateA = a.receivedDate || a.invoiceDate || '';
  const dateB = b.receivedDate || b.invoiceDate || '';
  if (dateA !== dateB) {
    if (dateA && dateB) return dateB.localeCompare(dateA);
    if (dateA) return 1;
    if (dateB) return -1;
  }

  const seqA = getNumericSeq(a.billRegisterNo);
  const seqB = getNumericSeq(b.billRegisterNo);
  if (seqA !== seqB) return seqB - seqA;

  return (b.id || 0) - (a.id || 0);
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
  if (regNo && typeof regNo === 'string' && regNo.trim()) {
    return regNo.trim();
  }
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

const SUB_HEADS = [
  'CeMONC',
  'TAEI',
  'SNCU',
  'NQAS',
  'LAQSHYA',
  'CMCHIS',
  'Biomedical Waste',
  'General'
];

const DETAIL_HEADS_MAP = {
  'CeMONC': [
    'CeMONC',
    'General Operation Theater (GOT)',
    'Operation Theater (OT)',
    'Labour Ward',
    'Postnatal Ward',
    'High Dependency Unit (HDU)',
    'Intensive Care Unit (ICU)'
  ],
  'TAEI': [
    'Trauma Care Unit',
    'Orthopaedic Ward',
    'Casualty / Emergency',
    'Male Ward-I',
    'Male Ward-II',
    'Female Ward-I',
    'Female Ward-II',
    'Outpatient Department (OPD)'
  ],
  'SNCU': [
    'Special Newborn Care Unit (SNCU)',
    'Neonatal Intensive Care Unit (NICU)',
    'Paediatric Intensive Care Unit (PICU)',
    'Paediatric Ward',
    'Children\'s Ward'
  ],
  'NQAS': [
    'Central Sterile Supply Department (CSSD)',
    'Housekeeping',
    'Laundry',
    'Kitchen',
    'Medical Records Department (MRD)',
    'Reception / Registration',
    'Stores'
  ],
  'LAQSHYA': [
    'Labour Ward',
    'Postnatal Ward'
  ],
  'CMCHIS': [
    'Dialysis Unit (HD Unit)',
    'Medical Ward',
    'Surgical Ward',
    'Blood Bank',
    'Laboratory',
    'Radiology Department',
    'Ultrasound Unit',
    'X-Ray Unit',
    'Pharmacy',
    'Physiotherapy Unit',
    'Eye Department (Ophthalmology)',
    'ENT Department',
    'Dental Unit'
  ],
  'Biomedical Waste': [
    'Biomedical Department'
  ],
  'Biomedical Waste (BMW)': [
    'Biomedical Department'
  ],
  'General': [
    'Office',
    'MRD Section',
    'Male Ward-I',
    'Male Ward-II',
    'Female Ward-I',
    'Female Ward-II',
    'Outpatient Department (OPD)',
    'Non-Communicable Disease (NCD) Clinic'
  ]
};

// Company list is now fetched dynamically from the database

const getCurrentDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${day}-${month}-${year}`;
};

const parseCustomDate = (value) => {
  if (!value) return value;
  const digits = value.replace(/\D/g, '');
  if (!digits) return value; 

  let day, month, year;

  if (digits.length === 4) { 
    day = digits.substring(0, 1);
    month = digits.substring(1, 2);
    year = digits.substring(2, 4);
  } else if (digits.length === 5) {
    const possibleMonth2 = parseInt(digits.substring(1, 3), 10);
    if (possibleMonth2 >= 10 && possibleMonth2 <= 12) {
      day = digits.substring(0, 1);
      month = digits.substring(1, 3);
    } else {
      day = digits.substring(0, 2);
      month = digits.substring(2, 3);
    }
    year = digits.substring(3, 5);
  } else if (digits.length === 6) { 
    day = digits.substring(0, 2);
    month = digits.substring(2, 4);
    year = digits.substring(4, 6);
  } else if (digits.length === 7) { 
    const possibleMonth2 = parseInt(digits.substring(1, 3), 10);
    if (possibleMonth2 >= 10 && possibleMonth2 <= 12) {
      day = digits.substring(0, 1);
      month = digits.substring(1, 3);
    } else {
      day = digits.substring(0, 2);
      month = digits.substring(2, 3);
    }
    year = digits.substring(3, 7);
  } else if (digits.length >= 8) { 
    day = digits.substring(0, 2);
    month = digits.substring(2, 4);
    year = digits.substring(4, 8);
  } else {
    return value; 
  }

  day = day.padStart(2, '0');
  month = month.padStart(2, '0');
  
  if (year.length === 2) {
    year = '20' + year;
  }

  if (parseInt(month, 10) > 12 || parseInt(month, 10) < 1) return value; 
  if (parseInt(day, 10) > 31 || parseInt(day, 10) < 1) return value; 

  return `${day}-${month}-${year}`; 
};

const BillDashboard = ({ isUnifiedView, onBackToDash }) => {
  const [activeTab, setActiveTab] = useState('NEW_BILL');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    return localStorage.getItem('bill_sidebar_collapsed') === 'true';
  });
  
  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('bill_sidebar_collapsed', String(next));
      return next;
    });
  };

  const navigate = useNavigate();
  const invoiceInputRef = useRef(null);
  const supplyOrderInputRef = useRef(null);
  const bulkFileInputRef = useRef(null);

  useEffect(() => {
    document.title = 'Billing Entry Dashboard';
  }, []);

  const [entryMode, setEntryMode] = useState('single'); // 'single' or 'bulk'
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkData, setBulkData] = useState([]);
  const [validatedRows, setValidatedRows] = useState([]);
  const [validationSummary, setValidationSummary] = useState(null);
  const [isValidated, setIsValidated] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);

  const [isManualBillNo, setIsManualBillNo] = useState(false);
  const [predictedNextId, setPredictedNextId] = useState('Loading...');

  const [selectedSubHead, setSelectedSubHead] = useState('');
  const [selectedDetailHead, setSelectedDetailHead] = useState('');

  const [formData, setFormData] = useState({
    billRegisterNo: '',
    receivedDate: getCurrentDate(),
    companyName: '',
    address: '',
    invoiceNo: '',
    invoiceDate: '',
    amount: '',
    supplyOrderNo: '',
    supplyOrderDate: '',
    supplyTo: '',
    billForwardTo: '',
    workflowType: 'WAY_1',
    targetStockOfficer: 'Stock officer-1',
    companyGst: '',
    companyPhone: '',
    companyBank: '',
    companyIfsc: ''
  });


  const [invoiceFile, setInvoiceFile] = useState(null);
  const [supplyOrderFile, setSupplyOrderFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [invoiceDuplicateWarning, setInvoiceDuplicateWarning] = useState('');
  const [duplicateInvoiceDetails, setDuplicateInvoiceDetails] = useState(null);
  const [isManualEditAllowed, setIsManualEditAllowed] = useState(false);

  const [showLiveReportModal, setShowLiveReportModal] = useState(false);
  const [dbCompanyList, setDbCompanyList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [companyValidationError, setCompanyValidationError] = useState('');
  const dropdownRef = useRef(null);
  const companyBlurTimeoutRef = useRef(null);

  // JAO Company Approval Request State
  const [showJaoApprovalModal, setShowJaoApprovalModal] = useState(false);
  const [jaoSubmitting, setJaoSubmitting] = useState(false);
  const [jaoError, setJaoError] = useState('');
  const [jaoSuccess, setJaoSuccess] = useState('');
  const [jaoForm, setJaoForm] = useState({
    name: '',
    address: '',
    gstNumber: '',
    phoneNumber: '',
    bankAccountNumber: '',
    ifscCode: '',
    billReference: ''
  });

  // Registered bills state
  const [bills, setBills] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [billSearchTerm, setBillSearchTerm] = useState('');
  const [loadingBills, setLoadingBills] = useState(false);
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [bulkForwarding, setBulkForwarding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [bulkStockOfficer, setBulkStockOfficer] = useState('');

  const displayPool = React.useMemo(() => {
    const map = new Map();
    const isServerRecord = (b) => b && (typeof b.id === 'number' || (typeof b.id === 'string' && !b.id.startsWith('bill_') && !b.id.startsWith('local_')));

    (bills || []).forEach(b => { 
      if (!b) return;
      const key = getBillUniqueKey(b);
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, b);
      } else {
        const existing = map.get(key);
        if (isServerRecord(b) && !isServerRecord(existing)) {
          map.set(key, b);
        }
      }
    });

    (allBills || []).forEach(b => { 
      if (!b) return;
      const key = getBillUniqueKey(b);
      if (!key) return;
      if (!map.has(key)) {
        if (b.billStatus === 'REGISTERING' || b.currentStage === 'REGISTERING' || b.currentStage === 'BILLING_ENTRY' || !b.billStatus || b.billStatus === 'PENDING' || billSearchTerm.trim()) {
          map.set(key, b);
        }
      } else {
        const existing = map.get(key);
        if (isServerRecord(b) && !isServerRecord(existing)) {
          map.set(key, b);
        }
      }
    });
    return Array.from(map.values());
  }, [bills, allBills, billSearchTerm]);

  const filteredBills = displayPool.filter(b => {
    if (!b) return false;
    const q = billSearchTerm.toLowerCase().trim();
    if (!q) return true;
    const m = v => v != null && v.toString().toLowerCase().includes(q);
    const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
    const companyName = parts[0] || '';
    
    // Smart company name match to avoid "TEST" query matching "TEST2"
    const companyMatch = (() => {
      const cLower = companyName.toLowerCase();
      if (cLower === q) return true;
      const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const escapedQ = escapeRegExp(q);
      const hasExactCompany = bills.some(billItem => {
        if (!billItem) return false;
        const p = billItem.companyNameAndAddress ? billItem.companyNameAndAddress.split(', ') : [''];
        return (p[0] || '').toLowerCase().trim() === q;
      });
      if (hasExactCompany) {
        return new RegExp('\\b' + escapedQ + '\\b', 'i').test(companyName);
      }
      return cLower.includes(q);
    })();

    const statusRdDate = formatStatusRdDate(b);
    return m(b.billRegisterNo) || m(b.invoiceNo) || m(b.supplyOrderNo) || m(statusRdDate) || companyMatch;
  });

  const totalBillsAmount = filteredBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

  const sortedFilteredBills = [...filteredBills].sort((a, b) => {
    return (a.invoiceNo || '').localeCompare(b.invoiceNo || '', undefined, {numeric: true, sensitivity: 'base'});
  });

  let runningSum = 0;
  const billsWithRunningTotal = sortedFilteredBills.map(b => {
    runningSum += (parseFloat(b.amount) || 0);
    return {
      ...b,
      runningTotal: runningSum
    };
  });

  const filteredCompanies = (Array.isArray(dbCompanyList) ? dbCompanyList : []).filter(company => 
    company && company.name && company.name.toLowerCase().includes((searchTerm || '').toLowerCase())
  );

  const getSelectedCompanyPendingAmount = () => {
    if (!formData.companyName) return 0;
    const target = formData.companyName.trim().toUpperCase();
    const list = Array.isArray(allBills) && allBills.length > 0 ? allBills : (Array.isArray(bills) ? bills : []);
    return list.reduce((sum, b) => {
      if (!b) return sum;
      const bComp = (b.companyNameAndAddress || b.companyName || '').toUpperCase();
      const st = String(b.status || b.billStatus || '').toUpperCase();
      const p = String(b.pendingPaid || '').toUpperCase();
      if (bComp.includes(target) && st !== 'PAID_CLOSED' && st !== 'PAID' && p !== 'PAID') {
        const amt = parseFloat(b.amount || b.billNetAmount || 0) || 0;
        return sum + amt;
      }
      return sum;
    }, 0);
  };

  useEffect(() => {
    fetchNextId();
    fetchCompanies();
    fetchBills();

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowCompanyDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    let companyChannel;
    try {
      companyChannel = new BroadcastChannel('hospital_company_sync');
      companyChannel.onmessage = (msg) => {
        if (msg.data && (msg.data.type === 'COMPANIES_UPDATED' || msg.data.type === 'COMPANY_APPROVED')) {
          fetchCompanies();
          if (msg.data.companyName) {
            setSearchTerm(msg.data.companyName);
          }
        }
      };
    } catch (e) {}

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (companyChannel) companyChannel.close();
    };
  }, []);

  const toggleBillSelect = (id) => {
    setSelectedBills(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedBills.size === filteredBills.length && filteredBills.length > 0) {
      setSelectedBills(new Set());
    } else {
      setSelectedBills(new Set(filteredBills.map(b => b.id)));
    }
  };

  const handleBulkForward = async () => {
    if (selectedBills.size === 0) return;
    if (!bulkStockOfficer) {
      alert("Please select a Stock Officer to forward to.");
      return;
    }
    
    setBulkForwarding(true);
    const forwardedIds = new Set(Array.from(selectedBills).map(String));
    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/bulk-forward`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedBills), stockOfficer: bulkStockOfficer }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || 'Bills forwarded successfully');
        try {
          const stored = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
          const updated = stored.filter(s => !forwardedIds.has(String(s.id)));
          localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(updated));
        } catch (e) {}
        setBills(prev => prev.filter(b => !forwardedIds.has(String(b.id))));
        setAllBills(prev => prev.filter(b => !forwardedIds.has(String(b.id))));
        setSelectedBills(new Set());
        setBulkStockOfficer('');
        fetchBills();
      } else {
        alert(data.message || 'Failed to forward bills');
      }
    } catch (err) {
      console.error(err);
      alert('Connection error while forwarding');
    } finally {
      setBulkForwarding(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedBills.size === 0) return;
    const count = selectedBills.size;
    const confirmed = window.confirm(`Are you sure you want to delete the ${count} selected bill(s)? They will be routed to Superintendent / JAO Dashboard.`);
    if (!confirmed) return;

    setIsDeleting(true);
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const selectedIds = Array.from(selectedBills);
    const selectedPayload = selectedList.map(b => ({
      id: b.id,
      billRegisterNo: b.billRegisterNo
    }));

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('jwtToken') || sessionStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let res = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ids: selectedPayload.length > 0 ? selectedPayload : selectedIds,
          targetStage: 'OS',
          action: 'FORWARD',
          reason: 'Routed to Superintendent / JAO Dashboard',
          sourceAssistant: 'BILLING_ENTRY'
        })
      });

      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/api/bills/route-to-os`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ids: selectedIds,
            regNos: selectedList.map(b => b.billRegisterNo).filter(Boolean),
            routedBy: 'Billing Dashboard Admin',
            reason: 'Routed from Billing Dashboard to Superintendent / JAO'
          })
        });
      }

      const data = await res.json();
      if (res.ok && data.success) {
        alert(data.message || `${count} bill(s) successfully routed to Superintendent / JAO Dashboard.`);
        try {
          const stored = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
          const idSet = new Set(selectedIds);
          const regSet = new Set(selectedList.map(b => b.billRegisterNo).filter(Boolean));
          const updated = stored.filter(s => !idSet.has(s.id) && !regSet.has(s.billRegisterNo));
          localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(updated));

          // Also add to hospital_deleted_bills for real-time reflection in JAO Dashboard
          const existingDel = JSON.parse(localStorage.getItem('hospital_deleted_bills') || '[]');
          const newDelEntries = selectedList.map(b => ({
            id: b.id || ('del_' + Date.now() + '_' + Math.random()),
            billRegisterNo: b.billRegisterNo,
            companyName: b.companyName || (b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0] : '-'),
            companyNameAndAddress: b.companyNameAndAddress,
            invoiceNo: b.invoiceNo,
            invoiceDate: b.invoiceDate,
            amount: b.amount,
            supplyOrderNo: b.supplyOrderNo,
            supplyOrderDate: b.supplyOrderDate,
            deletedAt: new Date().toISOString(),
            deletedBy: 'Billing Entry User',
            deletedFromStage: 'BILLING_ENTRY',
            deleteReason: 'Routed from Billing Entry'
          }));
          localStorage.setItem('hospital_deleted_bills', JSON.stringify([...newDelEntries, ...existingDel]));

          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_DELETED', payload: newDelEntries });
          channel.close();
        } catch (e) {}
        setSelectedBills(new Set());
        fetchBills();
      } else {
        alert(data.message || 'Failed to route selected bills to Superintendent / JAO');
      }
    } catch (err) {
      console.error("Route to OS error:", err);
      alert('Connection error. Please check the network and server status.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteSingleBill = async (e, bill) => {
    e.stopPropagation();
    const displayNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
    const confirmed = window.confirm(`Are you sure you want to delete bill "${displayNo}"? It will be routed to Superintendent / JAO Dashboard.`);
    if (!confirmed) return;

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('jwtToken') || sessionStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let res = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ids: [{ id: bill.id, billRegisterNo: bill.billRegisterNo }],
          targetStage: 'OS',
          action: 'FORWARD',
          reason: 'Routed to Superintendent / JAO Dashboard',
          sourceAssistant: 'BILLING_ENTRY'
        })
      });

      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/api/bills/route-to-os`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ids: bill.id ? [bill.id] : [],
            regNos: bill.billRegisterNo ? [bill.billRegisterNo] : [],
            routedBy: 'Billing Dashboard Admin',
            reason: 'Routed from Billing Dashboard to Superintendent / JAO'
          })
        });
      }

      const data = await res.json();
      if (res.ok && data.success) {
        alert(data.message || `Bill ${displayNo} successfully routed to Superintendent / JAO Dashboard.`);
        try {
          const stored = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
          const updated = stored.filter(s => s.id !== bill.id && s.billRegisterNo !== bill.billRegisterNo);
          localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(updated));

          // Also add to hospital_deleted_bills for real-time reflection in JAO Dashboard
          const existingDel = JSON.parse(localStorage.getItem('hospital_deleted_bills') || '[]');
          const newDelEntry = {
            id: bill.id || ('del_' + Date.now()),
            billRegisterNo: bill.billRegisterNo,
            companyName: bill.companyName || (bill.companyNameAndAddress ? bill.companyNameAndAddress.split(',')[0] : '-'),
            companyNameAndAddress: bill.companyNameAndAddress,
            invoiceNo: bill.invoiceNo,
            invoiceDate: bill.invoiceDate,
            amount: bill.amount,
            supplyOrderNo: bill.supplyOrderNo,
            supplyOrderDate: bill.supplyOrderDate,
            deletedAt: new Date().toISOString(),
            deletedBy: 'Billing Entry User',
            deletedFromStage: 'BILLING_ENTRY',
            deleteReason: 'Routed from Billing Entry'
          };
          localStorage.setItem('hospital_deleted_bills', JSON.stringify([newDelEntry, ...existingDel]));

          const channel = new BroadcastChannel('hospital_bills_sync');
          channel.postMessage({ type: 'BILLS_DELETED', payload: [newDelEntry] });
          channel.close();
        } catch (e) {}
        setSelectedBills(prev => {
          const next = new Set(prev);
          next.delete(bill.id);
          return next;
        });
        fetchBills();
      } else {
        alert(data.message || 'Failed to route bill to Superintendent / JAO');
      }
    } catch (err) {
      console.error("Route single bill error:", err);
      alert('Connection error. Please check the network and server status.');
    }
  };

  const fetchBills = async () => {
    try {
      const timestamp = new Date().getTime();
      
      let localPushed = [];
      try {
        localPushed = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
      } catch (e) {}

      let deletedRegs = new Set();
      let deletedIds = new Set();
      try {
        deletedRegs = new Set(JSON.parse(localStorage.getItem('ghvdm_deleted_regs') || '[]'));
        deletedIds = new Set(JSON.parse(localStorage.getItem('ghvdm_deleted_ids') || '[]'));
      } catch (e) {}

      const isDeleted = (b) => {
        if (!b) return true;
        const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : '';
        const id = b.id != null ? String(b.id) : '';
        return (reg && deletedRegs.has(reg)) || (id && deletedIds.has(id));
      };

      const regRes = await fetch(`${API_BASE_URL}/api/bills/registering?size=10000&_t=${timestamp}`, { cache: 'no-store' });
      let registeredList = [];
      if (regRes.ok) {
        const regData = await regRes.json();
        registeredList = extractBills(regData);
      }

      if (registeredList.length === 0) {
        try {
          const allRes = await fetch(`${API_BASE_URL}/api/bills?size=10000&_t=${timestamp}`, { cache: 'no-store' });
          if (allRes.ok) {
            const allData = await allRes.json();
            const extracted = extractBills(allData);
            registeredList = extracted.filter(b => b && (b.currentStage === 'REGISTERING' || b.currentStage === 'BILLING_ENTRY' || b.billStatus === 'REGISTERING' || b.billStatus === 'PENDING' || !b.billStatus));
          }
        } catch (e) {}
      }

      // Deduplicate server list against local temporary items
      const serverKeySet = new Set((registeredList || []).map(getBillUniqueKey).filter(Boolean));
      if (serverKeySet.size > 0 && localPushed.length > 0) {
        const remainingLocal = localPushed.filter(b => {
          const k = getBillUniqueKey(b);
          return k && !serverKeySet.has(k);
        });
        if (remainingLocal.length !== localPushed.length) {
          try {
            localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(remainingLocal));
            localPushed = remainingLocal;
          } catch (e) {}
        }
      }

      setBills(() => {
        const map = new Map();

        // 1. Authoritative registeredList from server
        (registeredList || []).forEach(b => {
          if (!b || isDeleted(b)) return;
          const key = getBillUniqueKey(b);
          if (key) map.set(key, b);
        });

        // 2. Unsynced localPushed
        (localPushed || []).forEach(b => {
          if (!b || isDeleted(b)) return;
          const key = getBillUniqueKey(b);
          if (key && !map.has(key)) map.set(key, b);
        });

        return Array.from(map.values()).sort(compareBillsInOrder);
      });
      setLoadingBills(false);

      fetch(`${API_BASE_URL}/api/bills/master?size=10000&_t=${timestamp}`, { cache: 'no-store' })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data) {
            const masterList = extractBills(data).filter(b => !isDeleted(b));
            setAllBills(masterList);
          }
        })
        .catch(err => console.warn('Background master load:', err));

    } catch (err) {
      console.error("Failed to fetch bills", err);
      setLoadingBills(false);
    }
  };



  const fetchCompanies = async () => {
    try {
      const [resCompanies, resApprovals] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/companies`),
        fetch(`${API_BASE_URL}/api/companies/approvals`)
      ]);

      let allCompaniesList = [];
      let approvalsList = [];

      if (resCompanies.status === 'fulfilled' && resCompanies.value.ok) {
        const data = await resCompanies.value.json();
        allCompaniesList = Array.isArray(data) ? data : (data && Array.isArray(data.content) ? data.content : []);
      }

      if (resApprovals.status === 'fulfilled' && resApprovals.value.ok) {
        const dataAppr = await resApprovals.value.json();
        approvalsList = Array.isArray(dataAppr) ? dataAppr : [];
      }

      // Filter: ONLY Approved Companies (JAO-Approved Master List)
      const approvedOnly = allCompaniesList.filter(c => {
        if (!c) return false;
        const cName = (c.name || '').trim().toUpperCase();
        const cId = String(c.id);
        const matchingAppr = approvalsList.find(a => {
          const aName = (a.name || '').trim().toUpperCase();
          const aRef = (a.billReference || '');
          return (aRef.includes('#' + cId)) || (aName && cName && aName === cName);
        });
        return matchingAppr && matchingAppr.status === 'APPROVED';
      }).sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

      setDbCompanyList(approvedOnly);
    } catch (err) {
      console.error("Failed to fetch approved companies", err);
    }
  };

  const fetchNextId = async (dateStr) => {
    try {
      const rDate = dateStr || formData.receivedDate || '';
      const response = await fetch(`${API_BASE_URL}/api/bills/next-id?receivedDate=${encodeURIComponent(rDate)}`);
      if (response.ok) {
        const data = await response.text();
        setPredictedNextId(data);
      } else {
        setPredictedNextId('Auto Generated');
      }
    } catch (err) {
      setPredictedNextId('Auto Generated');
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/bill-login');
  };

  const handleChange = (e) => {
    let { name, value } = e.target;

    if (name === 'companyName' || name === 'address') {
      value = value.toUpperCase();
    }

    if (name === 'companyName') {
      setSearchTerm(value);
      setShowCompanyDropdown(true);
    }
    


    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleDateBlur = (e) => {
    const { name, value } = e.target;
    if (value) {
      const formattedDate = parseCustomDate(value);
      let nextInvoiceNo = '';
      let currentCompany = '';
      setFormData(prev => {
        const updated = { ...prev, [name]: formattedDate };
        if (name === 'invoiceDate' && formattedDate) {
          const parts = formattedDate.split('-');
          if (parts.length === 3) {
            const year = parts[2];
            // Update the year prefix in invoiceNo to match the invoiceDate year
            if (!prev.invoiceNo || prev.invoiceNo.trim() === '') {
              updated.invoiceNo = `${year}-`;
            } else if (/^\d{4}-/.test(prev.invoiceNo.trim())) {
              const suffix = prev.invoiceNo.trim().replace(/^\d{4}-/, '').replace(/\D/g, '');
              updated.invoiceNo = `${year}-${suffix}`;
            } else {
              const suffix = prev.invoiceNo.trim().replace(/\D/g, '');
              updated.invoiceNo = `${year}-${suffix}`;
            }
          }
        }
        nextInvoiceNo = updated.invoiceNo;
        currentCompany = updated.companyName;
        return updated;
      });

      if (name === 'invoiceDate') {
        setTimeout(() => {
          checkInvoiceDuplicate(nextInvoiceNo, currentCompany);
        }, 50);
      }
    }
  };


  const handleInvoiceNoChange = (e) => {
    const value = e.target.value;
    setFormData(prev => ({ ...prev, invoiceNo: value }));
  };

  useEffect(() => {
    if (isManualBillNo && !formData.billRegisterNo) {
      setFormData(prev => ({
        ...prev,
        billRegisterNo: predictedNextId
      }));
    } else if (!isManualBillNo) {
      setFormData(prev => ({
        ...prev,
        receivedDate: getCurrentDate()
      }));
    }
  }, [isManualBillNo, predictedNextId]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/manual-edit-control`)
      .then(res => res.json())
      .then(data => {
        setIsManualEditAllowed(data.isEnabled);
      })
      .catch(() => setIsManualEditAllowed(false));
  }, []);

  const handleToggleManualEditLock = async () => {
    const password = prompt(isManualEditAllowed ? "Enter Super Admin Password to lock Manual Edit:" : "Enter Super Admin Password to unlock Manual Edit:");
    if (password === null) return;
    if (password !== "Rajaji@132134") {
      alert("Incorrect password!");
      return;
    }
    try {
      const nextStatus = !isManualEditAllowed;
      const res = await fetch(`${API_BASE_URL}/api/manual-edit-control`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isEnabled: nextStatus })
      });
      const data = await res.json();
      if (data.success) {
        setIsManualEditAllowed(data.isEnabled);
        if (!data.isEnabled) {
          setIsManualBillNo(false);
        }
        alert(`Manual Edit feature has been ${data.isEnabled ? 'unlocked' : 'locked'}.`);
      } else {
        alert("Failed to update status.");
      }
    } catch {
      alert("Error connecting to server.");
    }
  };

  const handleCompanySelect = (company) => {
    if (!company) return;
    try {
      if (companyBlurTimeoutRef.current) {
        clearTimeout(companyBlurTimeoutRef.current);
        companyBlurTimeoutRef.current = null;
      }
      const cName = String(company.name || '').trim().toUpperCase();
      setSearchTerm(String(company.name || ''));
      setShowCompanyDropdown(false);
      setCompanyValidationError('');
      
      setFormData(prev => ({
        ...prev,
        companyName: cName,
        address: String(company.address || '').toUpperCase(),
        companyGst: String(company.gstNumber || '').toUpperCase(),
        companyPhone: String(company.phoneNumber || ''),
        companyBank: String(company.bankAccountNumber || ''),
        companyIfsc: String(company.ifscCode || '').toUpperCase()
      }));

      if (formData && formData.invoiceNo) {
        checkInvoiceDuplicate(formData.invoiceNo, cName);
      }
    } catch (err) {
      console.error("Error selecting company:", err);
    }
  };

  const handleCompanyPaste = (e) => {
    const pastedText = (e.clipboardData.getData('text') || '').trim();
    if (!pastedText) return;

    const upperText = pastedText.toUpperCase();
    const safeList = Array.isArray(dbCompanyList) ? dbCompanyList : [];
    const matched = safeList.find(c => c && c.name && c.name.trim().toUpperCase() === upperText);

    if (matched) {
      e.preventDefault();
      handleCompanySelect(matched);
      setCompanyValidationError('');
    } else {
      setCompanyValidationError(`❌ Invalid Company "${pastedText}" — Not in Company Master List. Please select an existing company or use "+ Company Not Registered / Send to JAO Approval" below.`);
    }
  };

  const handleCompanySearchChange = (e) => {
    const val = e.target.value;
    setSearchTerm(val);
    setShowCompanyDropdown(true);

    const upperVal = val.trim().toUpperCase();
    const safeList = Array.isArray(dbCompanyList) ? dbCompanyList : [];
    const matched = safeList.find(c => c && c.name && c.name.trim().toUpperCase() === upperVal);

    if (matched) {
      setCompanyValidationError('');
      setFormData(prev => ({
        ...prev,
        companyName: matched.name.toUpperCase(),
        address: (matched.address || '').toUpperCase(),
        companyGst: (matched.gstNumber || '').toUpperCase(),
        companyPhone: matched.phoneNumber || '',
        companyBank: matched.bankAccountNumber || '',
        companyIfsc: matched.ifscCode || ''
      }));
    } else {
      if (val.trim() && !safeList.some(c => c && c.name && c.name.toLowerCase().includes(val.toLowerCase()))) {
        setCompanyValidationError(`❌ "${val}" is not in Master List.`);
      } else {
        setCompanyValidationError('');
      }
    }
  };

  const handleCompanyBlur = () => {
    if (companyBlurTimeoutRef.current) {
      clearTimeout(companyBlurTimeoutRef.current);
    }
    companyBlurTimeoutRef.current = setTimeout(() => {
      setShowCompanyDropdown(false);
      const safeList = Array.isArray(dbCompanyList) ? dbCompanyList : [];
      
      setFormData(prev => {
        const currentFormCompany = (prev.companyName || '').trim().toUpperCase();
        const currentSearch = (searchTerm || '').trim().toUpperCase();

        // 1. If form already has a valid company, preserve it!
        if (currentFormCompany) {
          const formMatched = safeList.find(c => c && c.name && c.name.trim().toUpperCase() === currentFormCompany);
          if (formMatched) {
            setSearchTerm(formMatched.name);
            setCompanyValidationError('');
            return {
              ...prev,
              companyName: formMatched.name.toUpperCase(),
              address: (formMatched.address || '').toUpperCase(),
              companyGst: (formMatched.gstNumber || '').toUpperCase(),
              companyPhone: formMatched.phoneNumber || '',
              companyBank: formMatched.bankAccountNumber || '',
              companyIfsc: formMatched.ifscCode || ''
            };
          }
        }

        // 2. If search term matches a company, select it!
        if (currentSearch) {
          const searchMatched = safeList.find(c => c && c.name && c.name.trim().toUpperCase() === currentSearch);
          if (searchMatched) {
            setSearchTerm(searchMatched.name);
            setCompanyValidationError('');
            return {
              ...prev,
              companyName: searchMatched.name.toUpperCase(),
              address: (searchMatched.address || '').toUpperCase(),
              companyGst: (searchMatched.gstNumber || '').toUpperCase(),
              companyPhone: searchMatched.phoneNumber || '',
              companyBank: searchMatched.bankAccountNumber || '',
              companyIfsc: searchMatched.ifscCode || ''
            };
          }
        }

        // 3. Only if empty or completely invalid without prior selection
        if (!currentFormCompany && !currentSearch) {
          setSearchTerm('');
          setCompanyValidationError('');
        }
        return prev;
      });
    }, 300);
  };

  const handleOpenJaoModal = () => {
    setJaoForm({
      name: searchTerm ? searchTerm.toUpperCase() : '',
      address: '',
      gstNumber: '',
      phoneNumber: '',
      bankAccountNumber: '',
      ifscCode: '',
      billReference: (isManualBillNo ? formData.billRegisterNo : predictedNextId) || formData.invoiceNo || ''
    });
    setJaoError('');
    setJaoSuccess('');
    setShowJaoApprovalModal(true);
  };

  const handleJaoSubmit = async (e) => {
    e.preventDefault();
    if (!jaoForm.name || !jaoForm.name.trim()) {
      setJaoError('Company Name is required');
      return;
    }

    setJaoSubmitting(true);
    setJaoError('');
    setJaoSuccess('');

    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/request-approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...jaoForm,
          requestedBy: localStorage.getItem('userName') || 'Billing User',
          requestDate: new Date().toISOString().substring(0, 10)
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setJaoSuccess(`Company approval request for "${jaoForm.name.toUpperCase()}" submitted to JAO! Once approved by JAO, it will automatically appear in the dropdown.`);
        try {
          const channel = new BroadcastChannel('hospital_company_sync');
          channel.postMessage({ type: 'APPROVAL_REQUEST_SENT' });
          channel.close();
        } catch (e) {}

        setTimeout(() => {
          setShowJaoApprovalModal(false);
          setJaoSuccess('');
        }, 2200);
      } else {
        setJaoError(data.message || 'Failed to submit request to JAO.');
      }
    } catch (err) {
      console.error(err);
      setJaoError('Connection error while sending request to JAO.');
    } finally {
      setJaoSubmitting(false);
    }
  };

  const handleInvoiceChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setInvoiceFile(e.target.files[0]);
    }
  };

  const handleSupplyOrderChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setSupplyOrderFile(e.target.files[0]);
    }
  };

  const removeInvoice = (e) => {
    e.stopPropagation();
    setInvoiceFile(null);
    if (invoiceInputRef.current) invoiceInputRef.current.value = '';
  };

  const removeSupplyOrder = (e) => {
    e.stopPropagation();
    setSupplyOrderFile(null);
    if (supplyOrderInputRef.current) supplyOrderInputRef.current.value = '';
  };

  const triggerInvoiceInput = () => {
    invoiceInputRef.current.click();
  };

  const triggerSupplyOrderInput = () => {
    supplyOrderInputRef.current.click();
  };

  const checkInvoiceDuplicate = async (invoiceNo, companyName) => {
    if (!invoiceNo || invoiceNo.trim() === '') {
      setInvoiceDuplicateWarning('');
      setDuplicateInvoiceDetails(null);
      return;
    }
    try {
      const params = new URLSearchParams({ invoiceNo: invoiceNo.trim() });
      if (companyName) params.append('companyName', companyName.trim());
      const res = await fetch(`${API_BASE_URL}/api/bills/check-invoice?${params}`);
      const data = await res.json();
      if (data.duplicate) {
        setInvoiceDuplicateWarning("WARNING: This Invoice No already exists for this company.");
        setDuplicateInvoiceDetails({
          invoiceNo: data.invoiceNo,
          invoiceDate: data.invoiceDate,
          amount: data.amount,
          billRegisterNo: data.billRegisterNo,
          companyName: data.companyName
        });
      } else {
        setInvoiceDuplicateWarning('');
        setDuplicateInvoiceDetails(null);
      }
    } catch {
      setInvoiceDuplicateWarning('');
      setDuplicateInvoiceDetails(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let finalBillNo = isManualBillNo ? formData.billRegisterNo : predictedNextId;
    if (finalBillNo && !/^\d{4}-/.test(finalBillNo)) {
      finalBillNo = `${new Date().getFullYear()}-${finalBillNo}`;
    }

    const safeList = Array.isArray(dbCompanyList) ? dbCompanyList : [];
    const isCompanyRegistered = safeList.some(
      c => c && c.name && c.name.toUpperCase() === (formData.companyName || '').toUpperCase()
    );
    if (!isCompanyRegistered) {
      setError("Please select a registered company from the dropdown list. Manual entry of unregistered companies is not allowed.");
      return;
    }



    if (!formData.invoiceDate) {
      setError("Invoice Date is required.");
      return;
    }
    const invDateParts = formData.invoiceDate.split('-');
    if (invDateParts.length !== 3) {
      setError("Invoice Date must be in DD-MM-YYYY format.");
      return;
    }
    const invYear = invDateParts[2];
    const expectedPrefix = `${invYear}-`;
    if (!formData.invoiceNo || !formData.invoiceNo.startsWith(expectedPrefix)) {
      setError(`Invoice No must start with the invoice year prefix "${expectedPrefix}".`);
      return;
    }
    const suffix = formData.invoiceNo.substring(expectedPrefix.length);
    if (!suffix) {
      setError("Invoice No cannot be empty after the separator.");
      return;
    }
    if (!/^\d+$/.test(suffix)) {
      setError("Invoice No must contain only numbers after the year separator.");
      return;
    }

    // Synchronous duplicate check right before submitting
    try {
      const params = new URLSearchParams({ invoiceNo: formData.invoiceNo.trim() });
      if (formData.companyName) params.append('companyName', formData.companyName.trim());
      const dupRes = await fetch(`${API_BASE_URL}/api/bills/check-invoice?${params}`);
      const dupData = await dupRes.json();
      if (dupData.duplicate) {
        setError("Cannot save: This invoice number already exists for this company.");
        setInvoiceDuplicateWarning("WARNING: This Invoice No already exists for this company.");
        setDuplicateInvoiceDetails({
          invoiceNo: dupData.invoiceNo,
          invoiceDate: dupData.invoiceDate,
          amount: dupData.amount,
          billRegisterNo: dupData.billRegisterNo,
          companyName: dupData.companyName
        });
        return;
      }
    } catch (err) {
      console.error("Duplicate check failed in submit", err);
    }

    if (invoiceDuplicateWarning) {
      setError("Cannot save: This invoice number already exists for this company.");
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const submitData = new FormData();
      
      submitData.append('billRegisterNo', finalBillNo);

      Object.keys(formData).forEach(key => {
        if (key !== 'billRegisterNo' && key !== 'companyName' && key !== 'address' && formData[key]) {
          let val = formData[key];
          if ((key === 'receivedDate' || key === 'invoiceDate' || key === 'supplyOrderDate') && val) {
            if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(val)) {
              const parts = val.split(/[-/]/);
              val = `${parts[2]}-${parts[1]}-${parts[0]}`;
            }
          }
          submitData.append(key, val);
        }
      });

      const combinedCompanyDetails = [formData.companyName, formData.address].filter(Boolean).join(', ');
      submitData.append('companyNameAndAddress', combinedCompanyDetails);

      if (invoiceFile) {
        submitData.append('invoiceFile', invoiceFile);
      }
      if (supplyOrderFile) {
        submitData.append('supplyOrderFile', supplyOrderFile);
      }

      const response = await fetch(`${API_BASE_URL}/api/bills/create`, {
        method: 'POST',
        body: submitData
      });

      if (response.ok) {
        const data = await response.json();

        if (data.success) {
          setSuccessMsg('Bill details saved successfully!');
          const newCreatedBill = {
            id: data.id || ('bill_' + Date.now()),
            billRegisterNo: finalBillNo,
            receivedDate: formData.receivedDate || getCurrentDate(),
            companyNameAndAddress: combinedCompanyDetails,
            invoiceNo: formData.invoiceNo || '',
            invoiceDate: formData.invoiceDate || '',
            amount: parseFloat(formData.amount) || 0,
            supplyOrderNo: formData.supplyOrderNo || '',
            supplyOrderDate: formData.supplyOrderDate || '',
            supplyTo: formData.supplyTo || '',
            billStatus: 'REGISTERING',
            currentStage: 'REGISTERING'
          };
          
          try {
            const stored = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
            const updated = [newCreatedBill, ...stored.filter(s => s.billRegisterNo !== finalBillNo && s.id !== newCreatedBill.id)];
            localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(updated));
          } catch (e) {}

          setBills(prev => [newCreatedBill, ...prev.filter(b => b.billRegisterNo !== finalBillNo)].sort(compareBillsInOrder));
          setFormData({
            billRegisterNo: '',
            receivedDate: getCurrentDate(),
            companyName: '',
            address: '',
            invoiceNo: '',
            invoiceDate: '',
            amount: '',
            supplyOrderNo: '',
            supplyOrderDate: '',
            supplyTo: '',
            billForwardTo: '',
            companyGst: '',
            companyPhone: '',
            companyBank: '',
            companyIfsc: ''
          });
          setInvoiceFile(null);
          setSupplyOrderFile(null);
          setSearchTerm('');
          setSelectedSubHead('');
          setSelectedDetailHead('');
          fetchNextId(); // Refresh the next ID
          fetchBills(); // Refresh the registered bills list
        } else {
          setError(data.message || 'Failed to save bill details.');
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        setError(errorData.message || 'Failed to save bill details.');
      }
    } catch (err) {
      setError('Could not connect to the server.');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      billRegisterNo: '',
      receivedDate: getCurrentDate(),
      companyName: '',
      address: '',
      invoiceNo: '',
      invoiceDate: '',
      amount: '',
      supplyOrderNo: '',
      supplyOrderDate: '',
      supplyTo: '',
      billForwardTo: '',
      companyGst: '',
      companyPhone: '',
      companyBank: '',
      companyIfsc: ''
    });
    setInvoiceFile(null);
    setSupplyOrderFile(null);
    setSearchTerm('');
    setSelectedSubHead('');
    setSelectedDetailHead('');
    setError(null);
    setSuccessMsg('');
    fetchNextId();
  };

  const downloadTemplate = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet('Bulk_Bills_Template');
      const wsCompanies = workbook.addWorksheet('Registered_Companies');

      // 1. Populate Registered_Companies sheet
      wsCompanies.columns = [
        { header: '# ID', key: 'id', width: 10 },
        { header: 'Company Name', key: 'name', width: 35 },
        { header: 'Full Address', key: 'address', width: 45 },
        { header: 'GST Number', key: 'gst', width: 22 },
        { header: 'Phone Number', key: 'phone', width: 20 },
        { header: 'Bank Account Number', key: 'bank', width: 25 },
        { header: 'IFSC Code', key: 'ifsc', width: 18 }
      ];

      const companiesList = (Array.isArray(dbCompanyList) && dbCompanyList.length > 0) ? dbCompanyList : [
        { id: 1, name: 'SRI RAJAIYAN AGENCIE', address: 'SRI RAJAIYAN AGENCIES, Trichy - 02', gstNumber: '33AAAAA0000A1Z5', phoneNumber: '9876543210', bankAccountNumber: '123456789012', ifscCode: 'SBIN0001234' }
      ];

      companiesList.forEach((c, idx) => {
        wsCompanies.addRow({
          id: c.id || (idx + 1),
          name: (c.name || '').trim().toUpperCase(),
          address: (c.address || '').trim().toUpperCase(),
          gst: (c.gstNumber || '').trim().toUpperCase(),
          phone: c.phoneNumber || '',
          bank: c.bankAccountNumber || '',
          ifsc: (c.ifscCode || '').trim().toUpperCase()
        });
      });

      const lastCompanyRow = Math.max(2, companiesList.length + 1);

      // Style Header row of Registered_Companies
      const compHeaderRow = wsCompanies.getRow(1);
      compHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      compHeaderRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };

      // 2. Setup Main Template Columns
      ws.columns = [
        { header: 'Bill Register No', key: 'billRegisterNo', width: 18 },
        { header: 'Received Date', key: 'receivedDate', width: 15 },
        { header: 'Company Name', key: 'companyName', width: 34 },
        { header: 'Address', key: 'address', width: 38 },
        { header: 'Invoice No', key: 'invoiceNo', width: 18 },
        { header: 'Invoice Date', key: 'invoiceDate', width: 15 },
        { header: 'Amount', key: 'amount', width: 15 },
        { header: 'Supply Order No', key: 'supplyOrderNo', width: 18 },
        { header: 'Supply Order Date', key: 'supplyOrderDate', width: 18 },
        { header: 'Supply To', key: 'supplyTo', width: 25 },
        { header: 'Expenditure Head', key: 'expenditureHead', width: 20 },
        { header: 'Sub Head', key: 'subHead', width: 20 },
        { header: 'Detail Head', key: 'detailHead', width: 20 },
        { header: 'Forward To', key: 'forwardTo', width: 35 },
        { header: 'GST Number', key: 'gstNumber', width: 20 },
        { header: 'Phone Number', key: 'phoneNumber', width: 18 },
        { header: 'Bank Account Number', key: 'bankAccountNumber', width: 24 },
        { header: 'IFSC Code', key: 'ifscCode', width: 16 }
      ];

      // Style Header row of Bulk_Bills_Template
      const templateHeaderRow = ws.getRow(1);
      templateHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      templateHeaderRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };

      // 3. Add 8 Sample Rows
      const defaultCompanyName = companiesList[0]?.name || 'SRI RAJAIYAN AGENCIE';
      const defaultAddress = companiesList[0]?.address || 'SRI RAJAIYAN AGENCIES, Trichy - 02';
      const sampleAmounts = [3900, 4950, 1825, 2744, 3000, 4960, 2700, 4900];

      for (let i = 1; i <= 8; i++) {
        ws.addRow({
          billRegisterNo: `2025-${i}`,
          receivedDate: '2025-01-09',
          companyName: defaultCompanyName,
          address: defaultAddress,
          invoiceNo: `SRA-25/10-${i + 7}`,
          invoiceDate: '2025-01-09',
          amount: sampleAmounts[i - 1] || 3900,
          supplyOrderNo: '-',
          supplyOrderDate: '-',
          supplyTo: 'Central Medical Store',
          expenditureHead: 'General',
          subHead: 'General',
          detailHead: 'General',
          forwardTo: 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
          gstNumber: '-',
          phoneNumber: '-',
          bankAccountNumber: '-',
          ifscCode: '-'
        });
      }

      // 4. Set Native Excel Dropdown Data Validation for Column C (Company Name) across rows 2 to 500
      for (let r = 2; r <= 500; r++) {
        ws.getCell(`C${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`Registered_Companies!$B$2:$B$${lastCompanyRow}`],
          showErrorMessage: true,
          errorTitle: 'Selective Company Only',
          error: 'No direct free typing allowed. Please select from dropdown list or copy-paste an existing company from Master List.'
        };
      }

      // 5. Download generated Excel file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Bulk_Bill_Entry_Template_18_Columns.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error generating Excel template:', err);
      alert('Failed to generate Excel template.');
    }
  };

  // Helper: read a cell value trying multiple possible column name variants safely
  const colVal = (row, ...keys) => {
    if (!row) return '';
    // 1. Direct match
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
        return String(row[k]).trim();
      }
    }
    // 2. Case-insensitive exact match
    const rowKeys = Object.keys(row);
    for (const k of keys) {
      const lowerK = k.toLowerCase().trim();
      const match = rowKeys.find(rk => rk.toLowerCase().trim() === lowerK);
      if (match && row[match] !== undefined && row[match] !== null && String(row[match]).trim() !== '') {
        return String(row[match]).trim();
      }
    }
    // 3. Normalized exact alphanumeric match
    for (const k of keys) {
      const normK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = rowKeys.find(rk => rk.toLowerCase().replace(/[^a-z0-9]/g, '') === normK);
      if (match && row[match] !== undefined && row[match] !== null && String(row[match]).trim() !== '') {
        return String(row[match]).trim();
      }
    }
    return '';
  };

  const parseBulkDate = (dateVal) => {
    if (!dateVal) return '';
    if (dateVal instanceof Date && !isNaN(dateVal.getTime())) {
      const y = dateVal.getFullYear();
      const m = String(dateVal.getMonth() + 1).padStart(2, '0');
      const d = String(dateVal.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    const str = String(dateVal).trim();
    if (str === '-' || str === '—' || str === '') return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

    // Excel numeric date serial
    if (/^\d+(\.\d+)?$/.test(str)) {
      const serial = parseFloat(str);
      const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
      if (!isNaN(date.getTime())) {
        const y = date.getUTCFullYear();
        const m = String(date.getUTCMonth() + 1).padStart(2, '0');
        const d = String(date.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }

    const parts = str.split(/[-/.]/);
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const y = parseInt(parts[2], 10);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      } else if (parts[0].length === 4) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const d = parseInt(parts[2], 10);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      } else if (parts[2].length === 2) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const y = 2000 + parseInt(parts[2], 10);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }
    }

    const parsedD = new Date(str);
    if (!isNaN(parsedD.getTime())) {
      const y = parsedD.getFullYear();
      const m = String(parsedD.getMonth() + 1).padStart(2, '0');
      const d = String(parsedD.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return '';
  };

  const validateBulkRows = (rawJson) => {
    const existingBillsPool = [...allBills, ...bills];
    const existingRegNosSet = new Set(existingBillsPool.map(b => (b.billRegisterNo || '').trim().toUpperCase()).filter(Boolean));

    const seenBatchRegNos = new Set();
    const validated = [];
    const errorList = [];
    let totalValidAmount = 0;

    // Track max sequence for auto-generating missing register numbers
    let currentYear = new Date().getFullYear();
    let maxAssignedSeq = 0;
    existingBillsPool.forEach(b => {
      if (b && b.billRegisterNo) {
        const parts = String(b.billRegisterNo).split('-');
        if (parts.length === 2 && parts[0] === String(currentYear)) {
          const num = parseInt(parts[1], 10);
          if (!isNaN(num) && num > maxAssignedSeq) maxAssignedSeq = num;
        }
      }
    });

    rawJson.forEach((row, index) => {
      const rowNum = index + 1;
      const errors = [];

      let regNo = colVal(row, 'Bill Register No', 'Bill Register Number', 'BillRegisterNo', 'Register No', 'Register No.', 'Register Number', 'Reg No', 'Reg No.', 'bill_register_no', 'Bill Reg No', 'Register_No');
      const invoiceDateRaw = colVal(row, 'Invoice Date', 'InvoiceDate', 'invoice_date', 'Bill Date', 'Inv Date', 'Invoice_Date');
      const invoiceDate = parseBulkDate(invoiceDateRaw) || new Date().toISOString().split('T')[0];

      const receivedDateRaw = colVal(row, 'Received Date', 'ReceivedDate', 'received_date', 'Date Received', 'Entry Date', 'Rec Date', 'Received_Date');
      const receivedDate = parseBulkDate(receivedDateRaw) || invoiceDate || new Date().toISOString().split('T')[0];

      const companyName = colVal(row, 'Company Name', 'CompanyName', 'company_name', 'Company', 'Firm Name', 'Firm', 'Supplier', 'Vendor', 'Name of Company', 'Company Name and Address', 'Company Name & Address');
      const address = colVal(row, 'Address', 'address', 'addr', 'Company Address', 'Supplier Address', 'Location') || companyName || 'Trichy';
      const invoiceNo = colVal(row, 'Invoice No', 'Invoice No.', 'Invoice Number', 'InvoiceNo', 'invoice_no', 'Inv No', 'Inv No.', 'Inv. No.', 'Invoice_No', 'Invoice');

      const amtStr = colVal(row, 'Amount', 'amount', 'Amount (Rs)', 'Amount (₹)', 'Invoice Amount', 'Net Amount', 'Total Amount', 'Bill Amount', 'Amount (Rs.)', 'Amt', 'Total');
      const cleanAmt = amtStr ? parseFloat(String(amtStr).replace(/[^0-9.]/g, '')) : NaN;

      const supplyOrderNo = colVal(row, 'Supply Order No', 'Supply Order No.', 'SupplyOrderNo', 'supply_order_no', 'SO No', 'SO Number', 'Order No', 'Order Number', 'PO No', 'PO Number');
      const supplyOrderDateRaw = colVal(row, 'Supply Order Date', 'SupplyOrderDate', 'supply_order_date', 'Order Date', 'PO Date');
      const supplyOrderDate = parseBulkDate(supplyOrderDateRaw);

      const supplyTo = colVal(row, 'Supply To', 'SupplyTo', 'supply_to') || 'Central Medical Store';
      const expenditureHead = colVal(row, 'Expenditure Head', 'ExpenditureHead', 'expenditure_head') || 'General';
      const subHead = colVal(row, 'Sub Head', 'SubHead', 'sub_head') || 'General';
      const detailHead = colVal(row, 'Detail Head', 'DetailHead', 'detail_head') || 'General';
      const forwardTo = colVal(row, 'Forward To', 'ForwardTo', 'forward_to', 'Target Stock Officer') || 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer';

      const gstNumber = colVal(row, 'GST Number', 'GSTNumber', 'gst_number', 'GST');
      const phoneNumber = colVal(row, 'Phone Number', 'PhoneNumber', 'phone_number', 'Phone');
      const bankAccountNumber = colVal(row, 'Bank Account Number', 'BankAccountNumber', 'bank_account_number', 'AccountNo');
      const ifscCode = colVal(row, 'IFSC Code', 'IFSCCode', 'ifsc_code', 'IFSC');

      // 1. Required fields check & Strict Master Company matching (No typing, only select / copy-paste allowed)
      const matchedCompany = (Array.isArray(dbCompanyList) ? dbCompanyList : []).find(
        c => c && c.name && c.name.trim().toUpperCase() === companyName.trim().toUpperCase()
      );

      if (!companyName) {
        errors.push('Company Name is required');
      } else if (!matchedCompany) {
        errors.push(`Unregistered Company "${companyName}" — Not in Company Master. (No direct typing allowed; select or copy-paste from Master List).`);
      }

      if (!invoiceNo) errors.push('Invoice No is required');
      if (isNaN(cleanAmt) || cleanAmt <= 0) errors.push('Amount must be a numeric value greater than 0');

      const finalAddress = (matchedCompany && matchedCompany.address) || address;
      const finalGst = (matchedCompany && matchedCompany.gstNumber) || gstNumber;
      const finalPhone = (matchedCompany && matchedCompany.phoneNumber) || phoneNumber;
      const finalBank = (matchedCompany && matchedCompany.bankAccountNumber) || bankAccountNumber;
      const finalIfsc = (matchedCompany && matchedCompany.ifscCode) || ifscCode;

      // Auto-assign or sequence register number
      if (!regNo) {
        maxAssignedSeq += 1;
        regNo = `${currentYear}-${maxAssignedSeq}`;
      } else {
        const regUpper = regNo.trim().toUpperCase();
        if (existingRegNosSet.has(regUpper) || seenBatchRegNos.has(regUpper)) {
          maxAssignedSeq += 1;
          regNo = `${currentYear}-${maxAssignedSeq}`;
        }
      }
      seenBatchRegNos.add(regNo.trim().toUpperCase());

      const isValid = errors.length === 0;
      if (isValid) {
        totalValidAmount += cleanAmt;
      } else {
        errors.forEach(err => errorList.push({ rowNumber: rowNum, regNo: regNo || `Row ${rowNum}`, message: err }));
      }

      validated.push({
        rowNumber: rowNum,
        isValid,
        errors,
        data: {
          billRegisterNo: regNo,
          receivedDate,
          companyName: matchedCompany ? matchedCompany.name.toUpperCase() : companyName.toUpperCase(),
          address: finalAddress,
          companyNameAndAddress: [matchedCompany ? matchedCompany.name.toUpperCase() : companyName.toUpperCase(), finalAddress].filter(Boolean).join(', '),
          invoiceNo,
          invoiceDate,
          amount: isNaN(cleanAmt) ? 0 : cleanAmt,
          supplyOrderNo: (supplyOrderNo === '-' || !supplyOrderNo) ? '' : supplyOrderNo,
          supplyOrderDate: supplyOrderDate || null,
          supplyTo: supplyTo === '-' ? 'Central Medical Store' : supplyTo,
          expenditureHead,
          subHead,
          detailHead,
          billForwardTo: forwardTo,
          targetStockOfficer: forwardTo,
          companyGst: finalGst === '-' ? '' : finalGst,
          companyPhone: finalPhone === '-' ? '' : finalPhone,
          companyBank: finalBank === '-' ? '' : finalBank,
          companyIfsc: finalIfsc === '-' ? '' : finalIfsc
        }
      });
    });

    const validCount = validated.filter(r => r.isValid).length;
    const errorCount = validated.length - validCount;

    return {
      validatedRows: validated,
      validationSummary: {
        totalRecords: validated.length,
        validRecords: validCount,
        errorRecords: errorCount,
        totalAmount: totalValidAmount,
        errorList
      },
      isValidated: true
    };
  };

  const handleBulkFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        setError("File size exceeds 50 MB limit. Please upload a smaller file.");
        return;
      }
      setBulkFile(file);
      setError('');
      setSuccessMsg('');
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target.result;
          const wb = XLSX.read(bstr, { type: 'binary', cellDates: true });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const data = XLSX.utils.sheet_to_json(ws, { raw: false, dateNF: 'yyyy-mm-dd' });
          setBulkData(data);
          
          const result = validateBulkRows(data);
          setValidatedRows(result.validatedRows);
          setValidationSummary(result.validationSummary);
          setIsValidated(true);
        } catch (readErr) {
          setError("Error reading Excel file. Please ensure it is a valid .xlsx or .xls file.");
          console.error(readErr);
        }
      };
      reader.readAsBinaryString(file);
    }
  };

  const handleReValidate = () => {
    if (bulkData.length > 0) {
      const result = validateBulkRows(bulkData);
      setValidatedRows(result.validatedRows);
      setValidationSummary(result.validationSummary);
      setIsValidated(true);
    }
  };

  const triggerBulkFileInput = () => {
    if (bulkFileInputRef.current) {
      bulkFileInputRef.current.click();
    }
  };

  const clearBulkFile = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setBulkFile(null);
    setBulkData([]);
    setValidatedRows([]);
    setValidationSummary(null);
    setIsValidated(false);
    setUploadProgress(null);
    setError('');
    setSuccessMsg('');
    if (bulkFileInputRef.current) {
      bulkFileInputRef.current.value = '';
    }
  };

  const handleBulkSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const validRowsToSubmit = validatedRows.filter(r => r.isValid);

    if (validRowsToSubmit.length === 0) {
      setError("No valid records found to import. Please review and fix errors in your file.");
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccessMsg('');
    setUploadProgress({ current: 0, total: validRowsToSubmit.length, percent: 0, chunkIndex: 1, totalChunks: 1 });

    try {
      const payloadData = validRowsToSubmit.map(r => r.data);

      const CHUNK_SIZE = 100;
      const totalChunks = Math.ceil(payloadData.length / CHUNK_SIZE);
      let totalUploaded = 0;

      for (let i = 0; i < totalChunks; i++) {
        const chunk = payloadData.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        setUploadProgress({
          current: totalUploaded,
          total: payloadData.length,
          percent: Math.round((totalUploaded / payloadData.length) * 100),
          chunkIndex: i + 1,
          totalChunks: totalChunks
        });

        const response = await fetch(`${API_BASE_URL}/api/bills/bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(chunk)
        });

        const responseText = await response.text();
        let data = null;
        try {
          data = JSON.parse(responseText);
        } catch (jsonErr) {
          // not json response
        }

        if (!response.ok || (data && data.success === false)) {
          const errMsg = (data && data.message) || responseText || `Bulk upload failed at batch ${i + 1} (HTTP ${response.status})`;
          throw new Error(errMsg);
        }

        totalUploaded += chunk.length;
        setUploadProgress({
          current: totalUploaded,
          total: payloadData.length,
          percent: Math.round((totalUploaded / payloadData.length) * 100),
          chunkIndex: i + 1,
          totalChunks: totalChunks
        });
      }

      setSuccessMsg(`🎉 Successfully imported all ${totalUploaded.toLocaleString()} bills into the billing registry!`);
      clearBulkFile();
      await fetchBills();
      fetchNextId();
      fetchCompanies();
    } catch (err) {
      setError(err.message || 'Could not connect to the server.');
      console.error(err);
      setUploadProgress(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={isUnifiedView ? "unified-view-container" : "bill-dashboard-wrapper"}>
      {/* Sidebar */}
      {!isUnifiedView && (
        <aside className={`bill-sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="bill-sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}>
              <Receipt size={28} className="bill-brand-icon" style={{ flexShrink: 0 }} />
              {!isSidebarCollapsed && <h2 style={{ margin: 0, whiteSpace: 'nowrap' }}>Billing Entry Dashboard</h2>}
            </div>
            <button 
              onClick={toggleSidebar} 
              className="sidebar-toggle-btn"
              title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.25rem',
                borderRadius: '0.25rem',
                transition: 'background-color 0.2s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              {isSidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>
          </div>
          <div className="bill-sidebar-nav">
            <button 
              className={`bill-nav-item ${activeTab === 'NEW_BILL' ? 'active' : ''}`}
              onClick={() => setActiveTab('NEW_BILL')}
              title={isSidebarCollapsed ? "New Bill Details" : ""}
            >
              <FileText size={20} style={{ flexShrink: 0 }} />
              <span>New Bill Details</span>
            </button>
            <button 
              className={`bill-nav-item ${activeTab === 'COMPANY_MASTER' ? 'active' : ''}`}
              onClick={() => setActiveTab('COMPANY_MASTER')}
              title={isSidebarCollapsed ? "Company Details" : ""}
            >
              <Building2 size={20} style={{ flexShrink: 0 }} />
              <span>Company Details</span>
            </button>
          </div>
          <div className="bill-sidebar-footer">
            <button 
              className="btn btn-outline btn-block" 
              onClick={handleLogout}
              title={isSidebarCollapsed ? "Logout" : ""}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <LogOut size={18} style={!isSidebarCollapsed ? { marginRight: '0.5rem', flexShrink: 0 } : { flexShrink: 0 }} />
              <span>Logout</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <main className="bill-main-content" style={isUnifiedView ? { margin: 0, padding: 0 } : {}}>
        <header className="bill-topbar">
          {isUnifiedView && onBackToDash && (
            <button className="btn btn-outline" onClick={onBackToDash} style={{ marginRight: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
          )}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontWeight: '500', color: 'var(--text-light)' }}>Logged in as Billing Staff</span>
          </div>
        </header>

        <div className="bill-content-area" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          {isUnifiedView && (
            <div style={{ display: 'flex', gap: '2rem', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0', paddingLeft: '2rem', paddingTop: '1rem', flexShrink: 0 }}>
              <button 
                onClick={() => setActiveTab('NEW_BILL')}
                style={{ background: 'none', border: 'none', borderBottom: activeTab === 'NEW_BILL' ? '3px solid #4f46e5' : '3px solid transparent', padding: '0.5rem 0', cursor: 'pointer', fontWeight: '600', color: activeTab === 'NEW_BILL' ? '#4f46e5' : '#64748b', fontSize: '1.05rem', transition: 'all 0.2s' }}
              >
                New Bill Entry
              </button>
              <button 
                onClick={() => setActiveTab('COMPANY_MASTER')}
                style={{ background: 'none', border: 'none', borderBottom: activeTab === 'COMPANY_MASTER' ? '3px solid #4f46e5' : '3px solid transparent', padding: '0.5rem 0', cursor: 'pointer', fontWeight: '600', color: activeTab === 'COMPANY_MASTER' ? '#4f46e5' : '#64748b', fontSize: '1.05rem', transition: 'all 0.2s' }}
              >
                Company Details
              </button>
            </div>
          )}

          {activeTab === 'NEW_BILL' && (
            <div className="bill-entry-split-layout">
              {/* Left Column: Form Section */}
              <div className="bill-form-scroll-container">
                <div className="bill-page-header">
                  <h1>New Bill Entry</h1>
                  <p>Register bills into the system</p>
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button 
                      type="button"
                      onClick={() => setEntryMode('single')}
                      style={{ padding: '0.5rem 1rem', borderRadius: '0.35rem', border: '1px solid #c7d2fe', backgroundColor: entryMode === 'single' ? '#4f46e5' : '#f8fafc', color: entryMode === 'single' ? '#ffffff' : '#475569', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}
                    >Single Entry</button>
                    <button 
                      type="button"
                      onClick={() => setEntryMode('bulk')}
                      style={{ padding: '0.5rem 1rem', borderRadius: '0.35rem', border: '1px solid #c7d2fe', backgroundColor: entryMode === 'bulk' ? '#4f46e5' : '#f8fafc', color: entryMode === 'bulk' ? '#ffffff' : '#475569', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}
                    >Bulk Excel Upload</button>
                    <button 
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setActiveTab('COMPANY_MASTER'); }}
                      style={{ padding: '0.5rem 1.1rem', borderRadius: '0.35rem', border: '1.5px solid #6366f1', backgroundColor: '#eef2ff', color: '#4f46e5', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 1px 3px rgba(99, 102, 241, 0.15)' }}
                      title="Open Company Details Master List"
                    >
                      <Building2 size={16} /> 🏢 Company Details
                    </button>
                  </div>
                </div>

                {error && (
                  <div className={error.includes("DUPLICATE") || error.includes("INVALID") ? "error-message-strict" : "error-message"} style={{ marginBottom: '1rem' }}>
                    {error}
                  </div>
                )}
                {successMsg && (
                  <div className="success-message" style={{ backgroundColor: '#e6fffa', color: '#00a389', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem', border: '1px solid #b2f5ea', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <CheckCircle2 size={20} />
                    {successMsg}
                  </div>
                )}

                {entryMode === 'single' ? (
                <form className="bill-form-container" onSubmit={handleSubmit}>
                  <div className="bill-form-grid-single-column">
                    
                    <div className="bill-form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <label style={{ marginBottom: 0 }}>Bill Register No *</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <button 
                            type="button" 
                            onClick={handleToggleManualEditLock}
                            style={{ 
                              background: 'none', 
                              border: 'none', 
                              cursor: 'pointer', 
                              padding: '0.2rem',
                              color: isManualEditAllowed ? '#10b981' : '#ef4444',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              fontSize: '0.8rem',
                              fontWeight: '600'
                            }}
                            title={isManualEditAllowed ? "Click to lock Manual Edit" : "Click to unlock Manual Edit"}
                          >
                            {isManualEditAllowed ? <ShieldCheck size={14} /> : <Lock size={14} />}
                            {isManualEditAllowed ? "Unlocked" : "Locked"}
                          </button>
                          
                          {isManualEditAllowed && (
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', color: '#64748b', fontWeight: 'normal', backgroundColor: 'transparent', padding: 0, boxShadow: 'none', margin: 0 }}>
                              <input 
                                type="checkbox" 
                                checked={isManualBillNo}
                                onChange={(e) => setIsManualBillNo(e.target.checked)}
                                style={{ width: 'auto', padding: 0, margin: 0 }}
                              />
                              Manual Edit
                            </label>
                          )}
                        </div>
                      </div>
                      <input 
                        type="text" 
                        name="billRegisterNo" 
                        value={isManualBillNo ? formData.billRegisterNo : predictedNextId} 
                        onChange={handleChange} 
                        required={isManualBillNo} 
                        disabled={!isManualBillNo}
                        placeholder="e.g. BR-2026-001"
                        style={!isManualBillNo ? { backgroundColor: '#f1f5f9', color: '#64748b', fontStyle: 'italic', cursor: 'not-allowed' } : {}}
                      />
                    </div>

                    <div className="bill-form-group">
                      <label>Bill Received Date *</label>
                      <input 
                        type="text" 
                        name="receivedDate" 
                        value={formData.receivedDate} 
                        onChange={handleChange}
                        onBlur={handleDateBlur}
                        placeholder="DD-MM-YYYY"
                        required
                      />
                    </div>

                    <div className="bill-form-group" ref={dropdownRef} style={{ position: 'relative' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                        <label style={{ margin: 0, fontWeight: '700' }}>Company Name *</label>
                        <button
                          type="button"
                          onClick={handleOpenJaoModal}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#4f46e5',
                            fontSize: '0.82rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            textDecoration: 'underline'
                          }}
                        >
                          + Company Not Registered / Send to JAO Approval
                        </button>
                      </div>

                      <div style={{ position: 'relative' }}>
                        <input 
                          type="text"
                          name="companyName"
                          value={searchTerm}
                          onChange={handleCompanySearchChange}
                          onPaste={handleCompanyPaste}
                          onFocus={() => setShowCompanyDropdown(true)}
                          onBlur={handleCompanyBlur}
                          autoComplete="off"
                          placeholder="▼ Select Company (Type to search Master List)..."
                          required
                          style={{
                            width: '100%',
                            borderColor: companyValidationError ? '#ef4444' : (formData.companyName ? '#10b981' : '#cbd5e1'),
                            backgroundColor: formData.companyName ? '#f0fdf4' : 'white',
                            paddingRight: formData.companyName ? '8.5rem' : '1rem'
                          }}
                        />
                        {formData.companyName && (
                          <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#10b981', fontWeight: '700', fontSize: '0.8rem', backgroundColor: '#dcfce7', padding: '0.15rem 0.45rem', borderRadius: '0.25rem' }}>
                            ✓ Master Selected
                          </span>
                        )}
                      </div>

                      {companyValidationError && (
                        <div style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#fef2f2', padding: '0.4rem 0.6rem', borderRadius: '0.25rem', border: '1px solid #fecaca' }}>
                          <AlertCircle size={14} />
                          <span>{companyValidationError}</span>
                        </div>
                      )}

                      {showCompanyDropdown && (
                        <div className="company-dropdown">
                            {filteredCompanies.length > 0 ? (
                              filteredCompanies.map((company, index) => (
                                <div 
                                  key={index} 
                                  className="company-dropdown-item"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleCompanySelect(company);
                                  }}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleCompanySelect(company);
                                  }}
                                  style={{ display: 'flex', flexDirection: 'column', padding: '0.6rem 0.8rem', borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}
                                >
                                  <div style={{ fontWeight: '700', color: '#1e293b' }}>{company.id}. {company.name}</div>
                                  {company.address && <div style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{company.address}</div>}
                                  {company.gstNumber && <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>GST: {company.gstNumber} | Ph: {company.phoneNumber || '-'}</div>}
                                </div>
                              ))
                          ) : (
                            <div style={{ padding: '0.75rem', color: '#64748b', fontSize: '0.85rem' }}>
                              <div style={{ color: '#dc2626', fontWeight: '600', marginBottom: '0.4rem' }}>No matching company found in Master List.</div>
                              <button
                                type="button"
                                onClick={handleOpenJaoModal}
                                style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', padding: '0.4rem 0.75rem', borderRadius: '0.35rem', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer', width: '100%' }}
                              >
                                + Send "{searchTerm ? searchTerm.toUpperCase() : 'New Company'}" to JAO Approval
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {formData.companyName && (formData.address || formData.companyGst || formData.companyPhone || formData.companyBank || formData.companyIfsc) && (
                        <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#1e293b', backgroundColor: '#f8fafc', padding: '0.6rem 0.8rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.3rem' }}>
                            <span style={{ fontWeight: '700', color: '#4f46e5' }}>🏢 {formData.companyName}</span>
                            <span style={{ color: '#059669', fontWeight: '700', fontSize: '0.75rem', backgroundColor: '#dcfce7', padding: '0.1rem 0.4rem', borderRadius: '0.2rem' }}>✓ Auto-Filled from Master</span>
                          </div>
                          <div><strong>Address:</strong> {formData.address || '—'}</div>
                          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                            <span><strong>GST:</strong> {formData.companyGst || '—'}</span>
                            <span><strong>Phone:</strong> {formData.companyPhone || '—'}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', color: '#0369a1', fontWeight: '600' }}>
                            <span>💳 <strong>Bank A/C:</strong> {formData.companyBank || '—'}</span>
                            <span><strong>IFSC:</strong> {formData.companyIfsc || '—'}</span>
                          </div>
                          <div style={{ color: '#b45309', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.2rem' }}>
                            ⏳ <strong>Current Pending Amount:</strong> ₹{(typeof getSelectedCompanyPendingAmount === 'function' ? Number(getSelectedCompanyPendingAmount()) : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="bill-form-group">
                      <label>Invoice Date *</label>
                      <input 
                        type="text" 
                        name="invoiceDate" 
                        value={formData.invoiceDate} 
                        onChange={handleChange}
                        onBlur={handleDateBlur}
                        placeholder="DD-MM-YYYY"
                        required
                      />
                    </div>

                    <div className="bill-form-group">
                      <label>Invoice No *</label>
                      <div style={{ display: 'flex' }}>
                        <div style={{ 
                          padding: '0.65rem 0.75rem', 
                          backgroundColor: '#f1f5f9', 
                          border: '1px solid #cbd5e1', 
                          borderRight: 'none', 
                          borderRadius: '0.5rem 0 0 0.5rem', 
                          color: '#475569', 
                          fontWeight: '600',
                          display: 'flex',
                          alignItems: 'center'
                        }}>
                          {formData.invoiceDate && formData.invoiceDate.split('-').length === 3 ? `${formData.invoiceDate.split('-')[2]}-` : 'YYYY-'}
                        </div>
                        <input 
                          type="text" 
                          name="invoiceNo" 
                          value={formData.invoiceNo ? formData.invoiceNo.replace(/^\d{4}-/, '') : ''} 
                          onChange={e => { 
                             const year = formData.invoiceDate && formData.invoiceDate.split('-').length === 3 ? `${formData.invoiceDate.split('-')[2]}-` : '';
                             const rawValue = e.target.value.replace(/^\d{4}-/, '').replace(/\D/g, '');
                             const newValue = year ? year + rawValue : rawValue;
                             handleInvoiceNoChange({ target: { name: 'invoiceNo', value: newValue } });
                             setInvoiceDuplicateWarning(''); 
                             setDuplicateInvoiceDetails(null);
                           }}
                           onBlur={e => {
                             checkInvoiceDuplicate(formData.invoiceNo, formData.companyName);
                           }}
                           required
                           placeholder="e.g. 1000"
                           style={{ 
                             borderRadius: '0 0.5rem 0.5rem 0',
                             flex: 1,
                             ...(duplicateInvoiceDetails ? { borderColor: '#ef4444', boxShadow: '0 0 0 3px rgba(239,68,68,0.2)' } : {})
                           }}
                        />
                      </div>
                      {duplicateInvoiceDetails && (
                         <div style={{
                           marginTop: '0.75rem',
                           padding: '1rem',
                           backgroundColor: '#fee2e2',
                           border: '1.5px solid #ef4444',
                           borderRadius: '0.5rem',
                           boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                           color: '#991b1b',
                           fontFamily: 'system-ui, -apple-system, sans-serif'
                         }}>
                           <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800', fontSize: '0.95rem', marginBottom: '0.25rem', color: '#dc2626' }}>
                             ⚠️ Duplicate Invoice Number Found!
                           </div>
                           <div style={{ fontSize: '0.82rem', fontWeight: '500', marginBottom: '0.75rem', color: '#7f1d1d' }}>
                             This Invoice Number has already been registered.
                           </div>
                           { (duplicateInvoiceDetails.companyName || duplicateInvoiceDetails.invoiceNo || duplicateInvoiceDetails.invoiceDate || duplicateInvoiceDetails.billRegisterNo) ? (
                            <div style={{ 
                              display: 'grid', 
                              gridTemplateColumns: 'auto 1fr', 
                              gap: '0.4rem 0.75rem', 
                              backgroundColor: '#fee2e2', 
                              padding: '0.75rem', 
                              borderRadius: '0.375rem', 
                              fontSize: '0.85rem', 
                              color: '#991b1b',
                              fontFamily: 'monospace',
                              border: '1px dashed #fca5a5',
                              marginBottom: '0.75rem'
                            }}>
                              {duplicateInvoiceDetails.companyName && (
                                <><strong>Company Name:</strong> <span>{duplicateInvoiceDetails.companyName}</span></>
                              )}
                              {duplicateInvoiceDetails.invoiceNo && (
                                <><strong>Invoice Number:</strong> <span>{duplicateInvoiceDetails.invoiceNo}</span></>
                              )}
                              {duplicateInvoiceDetails.invoiceDate && (
                                <><strong>Invoice Date:</strong> <span>{formatDateToDMY(duplicateInvoiceDetails.invoiceDate)}</span></>
                              )}
                              {duplicateInvoiceDetails.amount !== undefined && duplicateInvoiceDetails.amount !== null && duplicateInvoiceDetails.amount !== 0 && (
                                <><strong>Amount:</strong> <span>{formatAmountInRupees(duplicateInvoiceDetails.amount)}</span></>
                              )}
                              {duplicateInvoiceDetails.billRegisterNo && (
                                <><strong>Bill Register No.:</strong> <span>{duplicateInvoiceDetails.billRegisterNo}</span></>
                              )}
                            </div>
                            ) : null}
                           
                           <div style={{ fontSize: '0.82rem', fontWeight: '700', color: '#b91c1c' }}>
                             Please verify the Invoice Number before proceeding.
                           </div>
                         </div>
                       )}
                    </div>

                    <div className="bill-form-group">
                      <label>Amount (&#8377;) *</label>
                      <input 
                        type="number" 
                        step="0.01"
                        name="amount" 
                        value={formData.amount} 
                        onChange={handleChange} 
                        required
                        placeholder="0.00"
                      />
                    </div>

                    <div className="bill-form-group">
                      <label>Supply Order No</label>
                      <input 
                        type="text" 
                        name="supplyOrderNo" 
                        value={formData.supplyOrderNo} 
                        onChange={handleChange} 
                        placeholder="e.g. SO-994"
                      />
                    </div>

                    <div className="bill-form-group">
                      <label>Supply Order Date</label>
                      <input 
                        type="text" 
                        name="supplyOrderDate" 
                        value={formData.supplyOrderDate} 
                        onChange={handleChange}
                        onBlur={handleDateBlur}
                        placeholder="DD-MM-YYYY"
                      />
                    </div>

                    <div className="bill-form-group">
                      <label>Expenditure Head</label>
                      <input 
                        type="text" 
                        value="Government Hospital" 
                        readOnly 
                        style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: '#475569', fontWeight: '500' }}
                      />
                    </div>

                    <div className="bill-form-group">
                      <label>Sub Head *</label>
                      <select
                        value={selectedSubHead}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedSubHead(val);
                          setSelectedDetailHead('');
                          setFormData(prev => ({ ...prev, supplyTo: val }));
                        }}
                        required
                      >
                        <option value="">Select Sub Head...</option>
                        {SUB_HEADS.map(sh => (
                          <option key={sh} value={sh}>{sh}</option>
                        ))}
                      </select>
                    </div>

                    <div className="bill-form-group">
                      <label>Detail Head *</label>
                      <select
                        value={selectedDetailHead}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedDetailHead(val);
                          setFormData(prev => ({ ...prev, supplyTo: selectedSubHead ? `${selectedSubHead} | ${val}` : val }));
                        }}
                        required
                        disabled={!selectedSubHead}
                      >
                        <option value="">Select Detail Head...</option>
                        {selectedSubHead && DETAIL_HEADS_MAP[selectedSubHead]?.map(dh => (
                          <option key={dh} value={dh}>{dh}</option>
                        ))}
                      </select>
                    </div>


                    <div className="bill-form-group">
                      <label>Invoice (PDF) (Optional)</label>
                      <div className="bill-file-upload-mini" onClick={triggerInvoiceInput}>
                        <div className="upload-box">
                          <UploadCloud size={20} color="#6366f1" />
                          <span>{invoiceFile ? invoiceFile.name : 'Click to upload PDF file'}</span>
                        </div>
                        {invoiceFile && (
                          <button type="button" className="remove-file-btn" onClick={removeInvoice}>
                            <X size={14} /> Remove
                          </button>
                        )}
                        <input 
                          type="file" 
                          ref={invoiceInputRef}
                          onChange={handleInvoiceChange}
                          accept=".pdf,application/pdf"
                          style={{ display: 'none' }}
                        />
                      </div>
                    </div>

                    <div className="bill-form-group">
                      <label>Supply Order (PDF) (Optional)</label>
                      <div className="bill-file-upload-mini" onClick={triggerSupplyOrderInput}>
                        <div className="upload-box">
                          <UploadCloud size={20} color="#6366f1" />
                          <span>{supplyOrderFile ? supplyOrderFile.name : 'Click to upload PDF file'}</span>
                        </div>
                        {supplyOrderFile && (
                          <button type="button" className="remove-file-btn" onClick={removeSupplyOrder}>
                            <X size={14} /> Remove
                          </button>
                        )}
                        <input 
                          type="file" 
                          ref={supplyOrderInputRef}
                          onChange={handleSupplyOrderChange}
                          accept=".pdf,application/pdf"
                          style={{ display: 'none' }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bill-form-actions">
                    <button type="submit" className="btn btn-primary btn-large" >
                      {isSubmitting ? 'Saving...' : 'Save'}
                    </button>
                     <button type="button" className="btn btn-outline btn-large" onClick={handleReset}>Cancel/new entry</button>
                  </div>
                </form>
                ) : (
                  <div className="bulk-upload-container" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', overflowY: 'auto', paddingRight: '0.25rem' }}>
                        {/* Bulk Header Card */}
                        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.75rem', padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div>
                            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <FileSpreadsheet size={22} color="#059669" /> Bulk Excel Upload
                            </h2>
                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                              Upload multiple bills using Excel • Maximum file size: 5 MB | .xlsx, .xls only
                            </p>
                          </div>
                          <button 
                            type="button" 
                            onClick={downloadTemplate} 
                            className="btn btn-outline"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0', fontWeight: '700', padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                            title="Download the official 18-column Excel template with sample data"
                          >
                            <Download size={15} /> Download Excel Template
                          </button>
                        </div>

                        {/* Upload Box / Dropzone */}
                        {!bulkFile ? (
                          <div 
                            onClick={triggerBulkFileInput}
                            style={{ 
                              border: '2px dashed #cbd5e1', 
                              borderRadius: '0.75rem', 
                              padding: '2rem 1.25rem', 
                              textAlign: 'center', 
                              backgroundColor: '#faf5ff', 
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = '#9333ea'; e.currentTarget.style.backgroundColor = '#f3e8ff'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.backgroundColor = '#faf5ff'; }}
                          >
                            <UploadCloud size={40} color="#9333ea" style={{ marginBottom: '0.5rem' }} />
                            <h3 style={{ margin: '0 0 0.2rem 0', fontSize: '1.05rem', fontWeight: '700', color: '#581c87' }}>
                              Choose Excel File
                            </h3>
                            <p style={{ margin: 0, fontSize: '0.82rem', color: '#6b21a8' }}>
                              Drag & drop or browse to select your completed billing Excel sheet (.xlsx, .xls)
                            </p>
                            <span style={{ marginTop: '0.6rem', fontSize: '0.75rem', backgroundColor: '#e9d5ff', color: '#6b21a8', padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontWeight: '600' }}>
                              Exact 18-Column Template Supported
                            </span>
                            <input 
                              type="file" 
                              ref={bulkFileInputRef}
                              onChange={handleBulkFileChange}
                              accept=".xlsx, .xls"
                              style={{ display: 'none' }}
                            />
                          </div>
                        ) : (
                          <div style={{ backgroundColor: 'white', border: '1.5px solid #e2e8f0', borderRadius: '0.75rem', padding: '0.85rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <div style={{ backgroundColor: '#ecfdf5', padding: '0.5rem', borderRadius: '0.5rem', color: '#059669' }}>
                                <FileSpreadsheet size={22} />
                              </div>
                              <div>
                                <div style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.92rem' }}>{bulkFile.name}</div>
                                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                  {(bulkFile.size / 1024).toFixed(1)} KB • {bulkData.length} records found
                                </div>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <button 
                                type="button" 
                                onClick={handleReValidate}
                                className="btn btn-outline"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                title="Re-validate rows against current registry"
                              >
                                <RefreshCw size={13} /> Validate Excel
                              </button>
                              <button 
                                type="button" 
                                onClick={clearBulkFile}
                                className="btn btn-outline"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem', color: '#dc2626', borderColor: '#fca5a5', backgroundColor: '#fef2f2', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                              >
                                <X size={13} /> Clear File
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Validation Summary Badges */}
                        {validationSummary && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                            <div style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '0.5rem', padding: '0.6rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: '600', color: '#64748b' }}>Total Found</div>
                              <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#1e293b' }}>{validationSummary.totalRecords}</div>
                            </div>
                            <div style={{ backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '0.5rem', padding: '0.6rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: '600', color: '#059669' }}>Valid Records</div>
                              <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#047857' }}>✅ {validationSummary.validRecords}</div>
                            </div>
                            <div style={{ backgroundColor: validationSummary.errorRecords > 0 ? '#fef2f2' : '#f8fafc', border: validationSummary.errorRecords > 0 ? '1px solid #fca5a5' : '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.6rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: '600', color: validationSummary.errorRecords > 0 ? '#b91c1c' : '#64748b' }}>Errors Found</div>
                              <div style={{ fontSize: '1.2rem', fontWeight: '800', color: validationSummary.errorRecords > 0 ? '#dc2626' : '#64748b' }}>
                                {validationSummary.errorRecords > 0 ? `❌ ${validationSummary.errorRecords}` : '0'}
                              </div>
                            </div>
                            <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.5rem', padding: '0.6rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: '600', color: '#1d4ed8' }}>Total Amount</div>
                              <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1e40af' }}>
                                ₹{validationSummary.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Row-by-Row Error List Banner */}
                        {validationSummary && validationSummary.errorList.length > 0 && (
                          <div style={{ backgroundColor: '#fff1f2', border: '1.5px solid #fecdd3', borderRadius: '0.5rem', padding: '0.85rem', color: '#9f1239' }}>
                            <div style={{ fontWeight: '800', fontSize: '0.88rem', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              ⚠️ Validation Errors to Resolve ({validationSummary.errorList.length}):
                            </div>
                            <div style={{ maxHeight: '110px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem' }}>
                              {validationSummary.errorList.map((err, idx) => (
                                <div key={idx} style={{ backgroundColor: 'white', padding: '0.3rem 0.5rem', borderRadius: '0.25rem', border: '1px solid #ffe4e6' }}>
                                  <strong>Row {err.rowNumber} ({err.regNo}):</strong> {err.message}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Live Preview Table */}
                        {validatedRows.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e293b' }}>
                                📋 Preview Table ({validatedRows.length} rows)
                              </span>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                Scroll horizontally to view all 18 columns
                              </span>
                            </div>
                            <div style={{ border: '1px solid #cbd5e1', borderRadius: '0.5rem', overflow: 'auto', maxHeight: '340px', backgroundColor: 'white' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left', minWidth: '1300px' }}>
                                <thead style={{ backgroundColor: '#f1f5f9', position: 'sticky', top: 0, zIndex: 5, borderBottom: '2px solid #cbd5e1' }}>
                                  <tr>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>#</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Status</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Bill Register No</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Received Date</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Company Name</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Address</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Invoice No</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Invoice Date</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700', textAlign: 'right' }}>Amount (₹)</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Supply Order No</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Supply Order Date</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Supply To</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Expenditure Head</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Sub Head</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Detail Head</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Forward To</th>
                                    <th style={{ padding: '0.55rem 0.7rem', color: '#475569', fontWeight: '700' }}>Remarks / Errors</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {validatedRows.map((r) => (
                                    <tr 
                                      key={r.rowNumber} 
                                      style={{ 
                                        borderBottom: '1px solid #e2e8f0', 
                                        backgroundColor: r.isValid ? 'white' : '#fef2f2',
                                        transition: 'background-color 0.15s' 
                                      }}
                                    >
                                      <td style={{ padding: '0.45rem 0.7rem', fontWeight: '600', color: '#64748b' }}>{r.rowNumber}</td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>
                                        {r.isValid ? (
                                          <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '0.15rem 0.45rem', borderRadius: '0.25rem', fontWeight: '700', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                                            ✓ Valid
                                          </span>
                                        ) : (
                                          <span style={{ backgroundColor: '#fee2e2', color: '#b91c1c', padding: '0.15rem 0.45rem', borderRadius: '0.25rem', fontWeight: '700', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                                            ✕ Error
                                          </span>
                                        )}
                                      </td>
                                      <td style={{ padding: '0.45rem 0.7rem', fontWeight: '700', fontFamily: 'monospace' }}>
                                        {r.data.billRegisterNo || '—'}
                                      </td>
                                      <td style={{ padding: '0.45rem 0.7rem', whiteSpace: 'nowrap' }}>{r.data.receivedDate || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem', fontWeight: '600', color: '#1e293b' }}>{r.data.companyName || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem', color: '#64748b', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.data.address}>
                                        {r.data.address || '—'}
                                      </td>
                                      <td style={{ padding: '0.45rem 0.7rem', fontWeight: '600' }}>{r.data.invoiceNo || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem', whiteSpace: 'nowrap' }}>{r.data.invoiceDate || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem', fontWeight: '700', color: '#047857', textAlign: 'right' }}>
                                        ₹{Number(r.data.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>{r.data.supplyOrderNo || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem', whiteSpace: 'nowrap' }}>{r.data.supplyOrderDate || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>{r.data.supplyTo || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>{r.data.expenditureHead || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>{r.data.subHead || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>{r.data.detailHead || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem', color: '#4338ca', fontWeight: '500' }}>{r.data.billForwardTo || '—'}</td>
                                      <td style={{ padding: '0.45rem 0.7rem' }}>
                                        {r.isValid ? (
                                          <span style={{ color: '#059669', fontWeight: '600', fontSize: '0.75rem' }}>Ready to import</span>
                                        ) : (
                                          <span style={{ color: '#dc2626', fontWeight: '600', fontSize: '0.75rem' }}>{r.errors.join('; ')}</span>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Progress Bar */}
                        {uploadProgress && (
                          <div style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.5rem', padding: '0.75rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b' }}>
                              <span>Importing Batch {uploadProgress.chunkIndex} of {uploadProgress.totalChunks}...</span>
                              <span style={{ color: '#4f46e5' }}>{uploadProgress.current.toLocaleString()} / {uploadProgress.total.toLocaleString()} ({uploadProgress.percent}%)</span>
                            </div>
                            <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${uploadProgress.percent}%`, height: '100%', backgroundColor: '#4f46e5', transition: 'width 0.3s ease' }}></div>
                            </div>
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
                          <button 
                            type="button" 
                            onClick={handleBulkSubmit}
                            disabled={isSubmitting || !validationSummary || validationSummary.validRecords === 0}
                            className="btn btn-primary btn-large"
                            style={{ 
                              flex: 1,
                              padding: '0.75rem 1.25rem',
                              fontSize: '0.95rem',
                              fontWeight: '700',
                              opacity: (isSubmitting || !validationSummary || validationSummary.validRecords === 0) ? 0.6 : 1,
                              cursor: (isSubmitting || !validationSummary || validationSummary.validRecords === 0) ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.5rem'
                            }}
                          >
                            {isSubmitting ? (
                              <>
                                <RefreshCw size={16} className="spin-animation" />
                                {uploadProgress ? `Importing Bills (${uploadProgress.percent}%)...` : 'Processing Import...'}
                              </>
                            ) : (
                              <>
                                <UploadCloud size={16} />
                                {validationSummary && validationSummary.validRecords > 0 
                                  ? `Import ${validationSummary.validRecords} Bills` 
                                  : 'Import Bills'}
                              </>
                            )}
                          </button>
                          {bulkFile && (
                            <button 
                              type="button" 
                              onClick={clearBulkFile}
                              className="btn btn-outline btn-large"
                              style={{ padding: '0.75rem 1.25rem' }}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                )}
              </div>

              {/* Right Column: Registered Bills Box */}
              <div className="bill-table-list-container">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexShrink: 0 }}>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '700', color: '#1e293b' }}>Registered Bills</h3>
                  <button 
                    onClick={fetchBills}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#4f46e5' }}
                    title="Refresh registered bills list"
                  >
                    <RefreshCw className={loadingBills ? "spin-animation" : ""} size={18} />
                  </button>
                </div>

                {/* Filter and Stats Bar */}
                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', alignItems: 'center', flexShrink: 0 }}>
                  <div style={{ position: 'relative', flexGrow: 1 }}>
                    <Search style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} size={16} />
                    <input 
                      type="text"
                      placeholder="Search company, register no, invoice no..."
                      value={billSearchTerm}
                      onChange={(e) => setBillSearchTerm(e.target.value)}
                      style={{ width: '100%', padding: '0.45rem 0.75rem 0.45rem 2.25rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                </div>

                {/* Stats Row */}
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', fontSize: '0.82rem', flexShrink: 0 }}>
                  <div style={{ backgroundColor: '#f1f5f9', padding: '0.4rem 0.6rem', borderRadius: '0.25rem', color: '#475569', fontWeight: '500' }}>
                    Total: <strong style={{ color: '#1e293b' }}>{filteredBills.length}</strong> {filteredBills.length === 1 ? 'Bill' : 'Bills'}
                  </div>
                  <div style={{ backgroundColor: '#eef2ff', padding: '0.4rem 0.6rem', borderRadius: '0.25rem', color: '#4f46e5', fontWeight: '500' }}>
                    Total Amount: <strong style={{ color: '#3730a3' }}>₹{totalBillsAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                  </div>
                </div>

                {/* Dual-Route Forward Panel */}
                {selectedBills.size > 0 && (
                  <div style={{ marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    
                    <div style={{ display: 'flex', border: '1.5px solid #818cf8', borderRadius: '0.75rem', backgroundColor: '#fff', overflow: 'hidden' }}>
                      
                      {/* Left: Selected Count */}
                      <div style={{ width: '15%', padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', borderRight: '1px dashed #cbd5e1' }}>
                        <span style={{ fontWeight: '700', color: '#4338ca', fontSize: '1rem', textAlign: 'center' }}>✓ {selectedBills.size} bill{selectedBills.size > 1 ? 's' : ''} selected</span>
                      </div>

                      {/* Middle Left: Route 1 */}
                      <div style={{ width: '45%', padding: '1.5rem', borderRight: '1px dashed #cbd5e1' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                          <span style={{ fontSize: '1.2rem' }}>🧑‍💼</span>
                          <span style={{ fontWeight: '700', color: '#4f46e5', fontSize: '0.95rem' }}>ROUTE–1: Select Stock Officer (Any One)</span>
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                          {['SO-1', 'SO-2', 'SO-3', 'SO-4', 'SO-5'].map(so => (
                            <label key={so} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontWeight: '500', color: '#334155' }}>
                              <input 
                                type="radio" 
                                name="stockOfficer" 
                                value={so} 
                                checked={bulkStockOfficer === so}
                                onChange={(e) => setBulkStockOfficer(e.target.value)}
                                style={{ width: '16px', height: '16px', accentColor: '#4f46e5' }}
                              />
                              {so}
                            </label>
                          ))}
                        </div>
                        <div style={{ backgroundColor: '#fef3c7', padding: '0.5rem 1rem', borderRadius: '0.375rem', color: '#92400e', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #fde68a' }}>
                          <span style={{ fontWeight: 'bold' }}>ⓘ</span> Select any one Stock Officer (SO–1 to SO–5)
                        </div>
                      </div>

                      {/* Middle Right: Route 2 */}
                      <div style={{ width: '40%', padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                          <span style={{ fontSize: '1.2rem' }}>🧑‍💼</span>
                          <span style={{ fontWeight: '700', color: '#4f46e5', fontSize: '0.95rem' }}>ROUTE–2: Bill Section Officer</span>
                        </div>
                        <div style={{ backgroundColor: '#f0fdf4', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{ width: '40px', height: '40px', backgroundColor: '#334155', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                             <span style={{ fontSize: '1.2rem' }}>🧑‍💼</span>
                          </div>
                          <div>
                            <div style={{ fontWeight: '700', color: '#1e293b' }}>Bill Section Officer (BSO)</div>
                            <div style={{ fontWeight: '700', color: '#16a34a', fontSize: '0.9rem' }}>Automatically Assigned</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons Below the Panel */}
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
                      <button 
                        onClick={handleBulkForward} 
                        disabled={!bulkStockOfficer || bulkForwarding || isDeleting}
                        style={{ padding: '0.65rem 2.5rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.95rem', cursor: (!bulkStockOfficer || bulkForwarding || isDeleting) ? 'not-allowed' : 'pointer', opacity: (!bulkStockOfficer || bulkForwarding || isDeleting) ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 2px 4px rgba(79, 70, 229, 0.3)' }}
                      >
                        📤 {bulkForwarding ? 'Forwarding...' : 'Forward Bills'}
                      </button>
                      <button 
                        onClick={() => setSelectedBills(new Set())} 
                        style={{ padding: '0.65rem 1.5rem', backgroundColor: 'white', color: '#475569', border: '1.5px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.95rem', cursor: 'pointer' }}
                      >
                        Clear
                      </button>
                    </div>

                  </div>
                )}

                {/* Table Container */}
                <div className="master-table-container">
                  <table className="master-table">
                    <thead>
                      <tr>
                        <th style={{ width: '40px', padding: '0.5rem', textAlign: 'center' }}>
                          <input 
                            type="checkbox" 
                            checked={filteredBills.length > 0 && selectedBills.size === filteredBills.length} 
                            onChange={toggleSelectAll} 
                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#4f46e5' }} 
                          />
                        </th>
                        <th>Sl.No</th>
                        <th>Bill Reg No</th>
                        <th>Status-Rd Date</th>
                        <th>Company Name</th>
                        <th>Address</th>
                        <th>Invoice No</th>
                        <th>Invoice Date</th>
                        <th>Invoice Amount (₹)</th>
                        <th>Running Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingBills ? (
                        <tr>
                          <td colSpan="10" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                            Loading registered bills...
                          </td>
                        </tr>
                      ) : billsWithRunningTotal.length === 0 ? (
                        <tr>
                          <td colSpan="10" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                            No registered bills found.
                          </td>
                        </tr>
                      ) : (
                        billsWithRunningTotal.map((b, index) => {
                          const isChecked = selectedBills.has(b.id);
                          const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
                          const compName = b.companyName || parts[0] || '—';
                          const compAddr = parts.length > 1 ? parts.slice(1).join(', ') : (b.companyNameAndAddress || '—');
                          const invDate = formatDateToDMY(b.invoiceDate) || b.invoiceDate || '—';
                          const statusRdDate = formatStatusRdDate(b);

                          return (
                            <tr 
                              key={b.id} 
                              className="hover-row"
                              style={{ cursor: 'pointer', backgroundColor: isChecked ? '#f5f3ff' : 'transparent' }}
                              onClick={() => toggleBillSelect(b.id)}
                            >
                              <td onClick={e => e.stopPropagation()} style={{ padding: '0.5rem', textAlign: 'center' }}>
                                <input 
                                  type="checkbox" 
                                  checked={isChecked} 
                                  onChange={() => toggleBillSelect(b.id)} 
                                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#4f46e5' }} 
                                />
                              </td>
                              <td>{index + 1}</td>
                              <td style={{ fontWeight: '700', color: '#1e293b' }}>
                                {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                              </td>
                              <td>
                                <span style={{ padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.82rem', fontWeight: '700', backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                                  {statusRdDate}
                                </span>
                              </td>
                              <td style={{ fontWeight: '600', color: '#1e293b' }}>
                                {compName}
                              </td>
                              <td style={{ color: '#475569', maxWidth: '220px' }}>
                                {compAddr}
                              </td>
                              <td style={{ fontWeight: '500' }}>{b.invoiceNo || '—'}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>{invDate}</td>
                              <td style={{ fontWeight: '600', color: '#0f172a', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                ₹{(parseFloat(b.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td style={{ fontWeight: '700', color: '#4f46e5', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                ₹{b.runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
          )}

          {activeTab === 'COMPANY_MASTER' && (
            <div style={{ flexGrow: 1, overflowY: 'auto' }}>
              <ErrorBoundary>
                <CompanyMasterView 
                  onBack={() => setActiveTab('NEW_BILL')} 
                  onSelectCompany={(comp) => {
                    handleCompanySelect(comp);
                    setActiveTab('NEW_BILL');
                  }}
                />
              </ErrorBoundary>
            </div>
          )}
        </div>
      </main>

      {/* Send Company to JAO for Approval Modal */}
      {showJaoApprovalModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', width: '100%', maxWidth: '650px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            
            {/* Header */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#1e293b', fontWeight: '700' }}>
                  🏢 Send Company to JAO for Approval
                </h3>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                  Unregistered companies must be verified & approved by Junior Accounts Officer (JAO)
                </p>
              </div>
              <button 
                onClick={() => { setShowJaoApprovalModal(false); setJaoError(''); setJaoSuccess(''); }}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#94a3b8' }}
              >
                ✕
              </button>
            </div>

            {/* Body Form */}
            <form onSubmit={handleJaoSubmit} style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.35rem' }}>Company Name *</label>
                <input 
                  type="text" 
                  value={jaoForm.name}
                  onChange={(e) => setJaoForm({ ...jaoForm, name: e.target.value.toUpperCase() })}
                  placeholder="ENTER COMPANY NAME"
                  required
                  style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', fontSize: '0.9rem', textTransform: 'uppercase' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.35rem' }}>Full Address</label>
                <textarea 
                  value={jaoForm.address}
                  onChange={(e) => setJaoForm({ ...jaoForm, address: e.target.value.toUpperCase() })}
                  placeholder="ENTER FULL ADDRESS"
                  rows="2"
                  style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', fontSize: '0.9rem', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.35rem' }}>GST Number</label>
                  <input 
                    type="text" 
                    value={jaoForm.gstNumber}
                    onChange={(e) => setJaoForm({ ...jaoForm, gstNumber: e.target.value.toUpperCase() })}
                    placeholder="E.G. 33AAAAA0000A1Z5"
                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', fontSize: '0.9rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.35rem' }}>Phone Number</label>
                  <input 
                    type="text" 
                    value={jaoForm.phoneNumber}
                    onChange={(e) => setJaoForm({ ...jaoForm, phoneNumber: e.target.value })}
                    placeholder="E.G. 9876543210"
                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', fontSize: '0.9rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.35rem' }}>Bank Account Number</label>
                  <input 
                    type="text" 
                    value={jaoForm.bankAccountNumber}
                    onChange={(e) => setJaoForm({ ...jaoForm, bankAccountNumber: e.target.value })}
                    placeholder="ENTER BANK ACCOUNT NO."
                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', fontSize: '0.9rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.35rem' }}>IFSC Code</label>
                  <input 
                    type="text" 
                    value={jaoForm.ifscCode}
                    onChange={(e) => setJaoForm({ ...jaoForm, ifscCode: e.target.value.toUpperCase() })}
                    placeholder="E.G. SBIN0001234"
                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '0.375rem', border: '1.5px solid #cbd5e1', fontSize: '0.9rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', backgroundColor: '#f1f5f9', padding: '0.75rem 1rem', borderRadius: '0.375rem', fontSize: '0.85rem', color: '#475569' }}>
                <div>
                  <strong>Bill Reference:</strong> {jaoForm.billReference || 'New Entry'}
                </div>
                <div>
                  <strong>Request Date:</strong> {new Date().toISOString().substring(0, 10)}
                </div>
              </div>

              {jaoError && <div style={{ color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><AlertCircle size={16} />{jaoError}</div>}
              {jaoSuccess && <div style={{ color: '#059669', backgroundColor: '#f0fdf4', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle2 size={16} />{jaoSuccess}</div>}

              {/* Footer Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => { setShowJaoApprovalModal(false); setJaoError(''); setJaoSuccess(''); }}
                  style={{ padding: '0.65rem 1.25rem', backgroundColor: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '0.375rem', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={jaoSubmitting || !jaoForm.name.trim()}
                  style={{ 
                    padding: '0.65rem 1.75rem', 
                    backgroundColor: '#4f46e5', 
                    color: 'white', 
                    border: 'none', 
                    borderRadius: '0.375rem', 
                    fontWeight: '700', 
                    cursor: (jaoSubmitting || !jaoForm.name.trim()) ? 'not-allowed' : 'pointer',
                    opacity: (jaoSubmitting || !jaoForm.name.trim()) ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  📤 {jaoSubmitting ? 'Sending to JAO...' : 'Send Directly to JAO Approval'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* Hospital Live Pipeline Report Modal */}
      <LiveReportModal
        isOpen={showLiveReportModal}
        onClose={() => setShowLiveReportModal(false)}
        roleTitle="BILLING ENTRY LEVEL"
      />
    </div>
  );
};

export default BillDashboard;
