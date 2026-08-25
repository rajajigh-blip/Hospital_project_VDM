import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, FileText, LogOut, UploadCloud, CheckCircle2, Package, ArrowLeft, BookOpen, X, Building2, Search, RefreshCw, ChevronLeft, ChevronRight, Clock, Download, Lock, ShieldCheck, Mail, FileSpreadsheet } from 'lucide-react';
import MasterBillsView from './MasterBillsView';
import CompanyMasterView from './CompanyMasterView';
import './BillDashboard.css';
import * as XLSX from 'xlsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const formatDateToDMY = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return `${parts[0]}/${parts[1]}/${parts[2]}`;
  }
  return dateStr;
};

const formatAmountInRupees = (amt) => {
  if (amt == null) return '';
  return '₹' + Number(amt).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

  const [dbCompanyList, setDbCompanyList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Registered bills state
  const [bills, setBills] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [billSearchTerm, setBillSearchTerm] = useState('');
  const [loadingBills, setLoadingBills] = useState(false);
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [bulkForwarding, setBulkForwarding] = useState(false);
  const [bulkStockOfficer, setBulkStockOfficer] = useState('');
  const [showForwardModal, setShowForwardModal] = useState(false);


  // --- Access Control for Pending Bills ---
  const [pendingBillsAccess, setPendingBillsAccess] = useState(false);
  const [bulkUploadAccess, setBulkUploadAccess] = useState(false);
  const [isCheckingAccess, setIsCheckingAccess] = useState(false);

  const getEmailFromToken = () => {
    try {
      const token = localStorage.getItem('jwtToken');
      if (!token) return null;
      const base64Url = token.split('.')[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      return JSON.parse(jsonPayload).sub; // The subject 'sub' contains the email
    } catch (e) {
      console.error("Failed to decode token", e);
      return null;
    }
  };

  const checkPendingBillsAccess = async () => {
    let email = localStorage.getItem('billingUserEmail');
    if (!email) {
      email = getEmailFromToken();
      if (email) {
        localStorage.setItem('billingUserEmail', email); // Cache it for future requests
      }
    }
    if (!email) {
      setPendingBillsAccess(false);
      setBulkUploadAccess(false);
      return;
    }
    setIsCheckingAccess(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-register-access/user-status?email=${encodeURIComponent(email)}`);
      if (response.ok) {
        const data = await response.json();
        setPendingBillsAccess(data.pendingBillsAccess);
        setBulkUploadAccess(data.bulkUploadAccess);
      } else {
        setPendingBillsAccess(false);
        setBulkUploadAccess(false);
      }
    } catch (err) {
      console.error('Failed to fetch user access status', err);
      setPendingBillsAccess(false);
      setBulkUploadAccess(false);
    } finally {
      setIsCheckingAccess(false);
    }
  };



  const displayPool = billSearchTerm.trim() 
    ? Array.from(new Map([...allBills, ...bills].map(b => [b.id, b])).values())
    : bills;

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

    return m(b.billRegisterNo) || m(b.invoiceNo) || m(b.supplyOrderNo) || companyMatch;
  });

  const totalBillsAmount = filteredBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

  const sortedFilteredBills = [...filteredBills].sort((a, b) => {
    return (a.invoiceNo || '').localeCompare(b.invoiceNo || '', undefined, {numeric: true, sensitivity: 'base'});
  });

  let runningSum = 0;
  const billsWithRunningTotal = sortedFilteredBills.map(b => {
    runningSum += (parseFloat(b.amount) || 0);
    const receivedDate = b.receivedDate ? new Date(b.receivedDate) : null;
    let daysPending = '-';
    if (receivedDate) {
      const isPaid = b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.billStatus === 'PAID_CLOSED' || b.billStatus === 'APPROVED';
      const endDate = isPaid && b.paidDate ? new Date(b.paidDate) : new Date();
      const diffTime = Math.abs(endDate - receivedDate);
      daysPending = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + " days";
    }
    return {
      ...b,
      runningTotal: runningSum,
      daysPending
    };
  });



  const getSelectedCompanyPendingAmount = () => {
    if (!formData.companyName) return 0;
    const safeBills = Array.isArray(allBills) ? allBills : [];
    const companyBills = safeBills.filter(b => {
      if (!b) return false;
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
      const name = parts[0] || '';
      return name.toUpperCase() === (formData.companyName || '').toUpperCase() && b.billStatus !== 'APPROVED';
    });
    const total = companyBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);
    return isNaN(total) ? 0 : total;
  };

  const filteredCompanies = (Array.isArray(dbCompanyList) ? dbCompanyList : []).filter(company => 
    company && company.name && company.name.toLowerCase().includes((searchTerm || '').toLowerCase())
  );

  useEffect(() => {
    fetchNextId();
    fetchCompanies();
    fetchBills();
    checkPendingBillsAccess();
    fetchPendingDOBills();

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowCompanyDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (activeTab === 'PENDING_BILLS') {
      checkPendingBillsAccess();
      fetchPendingDOBills();
    }
  }, [activeTab]);

  const fetchPendingDOBills = async () => {
    setLoadingPendingDO(true);
    try {
      const timestamp = new Date().getTime();
      const response = await fetch(`${API_BASE_URL}/api/bills?size=10000&_t=${timestamp}`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        const billsArray = extractBills(data);
        const pending = billsArray.filter(b => b && b.billStatus !== 'REGISTERING' && (!b.pendingPaid || b.pendingPaid === 'Pending'));
        setPendingDOBills(pending.sort((a, b) => (b.id || 0) - (a.id || 0)));
      }
    } catch (err) {
      console.error("Failed to fetch pending bills", err);
    } finally {
      setLoadingPendingDO(false);
    }
  };

  const handleRefreshPendingDO = () => {
    fetchPendingDOBills();
  };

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

  const handleDeleteBill = async (bill) => {
    if (!window.confirm(`Are you sure you want to delete bill ${bill.billRegisterNo}? It will be routed to Superintendent / JAO Dashboard.`)) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regNos: [bill.billRegisterNo],
          deletedBy: 'Billing Entry User',
          deletedFromStage: 'REGISTERING',
          deleteReason: 'Deleted from Billing Register Dashboard'
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setSelectedBills(prev => {
          const next = new Set(prev);
          next.delete(bill.id);
          return next;
        });
        fetchBills();
      } else {
        alert(data.message || 'Failed to delete bill');
      }
    } catch (err) {
      alert('Connection error');
    }
  };

  const handleBulkDeleteBills = async () => {
    if (selectedBills.size === 0) return;
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);

    if (!window.confirm(`Are you sure you want to delete the ${selectedBills.size} selected bill(s)? They will be routed to Superintendent / JAO Dashboard.`)) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regNos: selectedRegNos,
          deletedBy: 'Billing Entry User',
          deletedFromStage: 'REGISTERING',
          deleteReason: 'Bulk deleted from Billing Register Dashboard'
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setSelectedBills(new Set());
        fetchBills();
      } else {
        alert(data.message || 'Failed to delete selected bills');
      }
    } catch (err) {
      alert('Connection error');
    }
  };

  const handleBulkForward = async () => {
    if (selectedBills.size === 0) return;
    if (!bulkStockOfficer) {
      alert("Please select a Stock Officer to forward to.");
      return;
    }
    
    setBulkForwarding(true);
    const forwardedIds = new Set(selectedBills);
    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/bulk-forward`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...forwardedIds], stockOfficer: bulkStockOfficer }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || 'Bills forwarded successfully');
        try {
          const stored = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
          const updated = stored.filter(s => !forwardedIds.has(s.id));
          localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(updated));
        } catch (e) {}
        setBills(prev => prev.filter(b => !forwardedIds.has(b.id)));
        setAllBills(prev => prev.filter(b => !forwardedIds.has(b.id)));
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

  const fetchBills = async () => {
    try {
      const timestamp = new Date().getTime();
      
      let localPushed = [];
      try {
        localPushed = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
      } catch (e) {}

      if (localPushed.length > 0) {
        setBills(prev => {
          const map = new Map(prev.map(b => [b.id || b.billRegisterNo, b]));
          localPushed.forEach(b => { if (b) map.set(b.id || b.billRegisterNo, b); });
          return Array.from(map.values()).sort(compareBillsInOrder);
        });
      }

      const regRes = await fetch(`${API_BASE_URL}/api/bills/registering?size=2000&_t=${timestamp}`, { cache: 'no-store' });
      let registeredList = [];
      if (regRes.ok) {
        const regData = await regRes.json();
        registeredList = extractBills(regData);
      }

      const map = new Map();
      registeredList.forEach(b => { if (b && b.id != null) map.set(b.id, b); });
      localPushed.forEach(b => { if (b && (b.id != null || b.billRegisterNo)) map.set(b.id || b.billRegisterNo, b); });

      const finalBills = Array.from(map.values()).sort(compareBillsInOrder);
      setBills(finalBills);
      setLoadingBills(false);

      fetch(`${API_BASE_URL}/api/bills/master?size=2000&_t=${timestamp}`, { cache: 'no-store' })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data) {
            const masterList = extractBills(data);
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
      const response = await fetch(`${API_BASE_URL}/api/companies`);
      if (response.ok) {
        const data = await response.json();
        const list = Array.isArray(data) ? data : (data && Array.isArray(data.content) ? data.content : []);
        setDbCompanyList(list);
      }
    } catch (err) {
      console.error("Failed to fetch companies", err);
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
    const cName = (company.name || '').toUpperCase();
    setSearchTerm(company.name || '');
    setShowCompanyDropdown(false);
    
    setFormData({
      ...formData,
      companyName: cName,
      address: (company.address || '').toUpperCase(),
      companyGst: (company.gstNumber || '').toUpperCase(),
      companyPhone: company.phoneNumber || '',
      companyBank: company.bankAccountNumber || '',
      companyIfsc: company.ifscCode || ''
    });

    if (formData.invoiceNo) {
      checkInvoiceDuplicate(formData.invoiceNo, cName);
    }
  };

  const handleCompanyBlur = () => {
    // Timeout allows the dropdown onClick to fire first before blurring
    setTimeout(() => {
      setSearchTerm(currentSearchTerm => {
        const safeTerm = (currentSearchTerm || '').trim().toUpperCase();
        const safeList = Array.isArray(dbCompanyList) ? dbCompanyList : [];
        const isMatch = safeList.some(c => c && c.name && c.name.toUpperCase() === safeTerm);
        if (!isMatch) {
          setFormData(prev => ({
            ...prev,
            companyName: '',
            address: '',
            companyGst: '',
            companyPhone: '',
            companyBank: '',
            companyIfsc: ''
          }));
          return ''; // clear search term
        }
        return currentSearchTerm;
      });
    }, 200);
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

  const downloadTemplate = () => {
    const sampleData = [
      {
        'Bill Register No': '2025-1',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-8',
        'Invoice Date': '2025-01-09',
        'Amount': 3900,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-2',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-9',
        'Invoice Date': '2025-01-09',
        'Amount': 4950,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-3',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-10',
        'Invoice Date': '2025-01-09',
        'Amount': 1825,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-4',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-11',
        'Invoice Date': '2025-01-09',
        'Amount': 2744,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-5',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-12',
        'Invoice Date': '2025-01-09',
        'Amount': 3000,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-6',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-13',
        'Invoice Date': '2025-01-09',
        'Amount': 4960,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-7',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-14',
        'Invoice Date': '2025-01-09',
        'Amount': 2700,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-8',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-15',
        'Invoice Date': '2025-01-09',
        'Amount': 4900,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-9',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-16',
        'Invoice Date': '2025-01-09',
        'Amount': 2475,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-10',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-17',
        'Invoice Date': '2025-01-09',
        'Amount': 2550,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-11',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-18',
        'Invoice Date': '2025-01-09',
        'Amount': 3600,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-12',
        'Received Date': '2025-01-09',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-19',
        'Invoice Date': '2025-01-09',
        'Amount': 4800,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-13',
        'Received Date': '2025-01-10',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-167',
        'Invoice Date': '2025-01-10',
        'Amount': 4180,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      },
      {
        'Bill Register No': '2025-14',
        'Received Date': '2025-01-10',
        'Company Name': 'SRI RAJAIYAN AGENCIE',
        'Address': 'SRI RAJAIYAN AGENCIES, Trichy - 02',
        'Invoice No': 'SRA-25/10-168',
        'Invoice Date': '2025-01-10',
        'Amount': 1250,
        'Supply Order No': '-',
        'Supply Order Date': '-',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'ROUTE–2:Stock Officer-1,ROUTE–2: Bill Section Officer',
        'GST Number': '-',
        'Phone Number': '-',
        'Bank Account Number': '-',
        'IFSC Code': '-'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Bulk_Bills_Template");
    XLSX.writeFile(wb, "Bulk_Bill_Entry_Template_18_Columns.xlsx");
  };

  // Helper: read a cell value trying multiple possible column name variants
  const colVal = (row, ...keys) => {
    if (!row) return '';
    for (const k of keys) {
      const val = row[k] ?? row[k.toLowerCase()] ?? row[k.toUpperCase()];
      if (val !== undefined && val !== null && String(val).trim() !== '') return String(val).trim();
    }
    const lowerKeys = keys.map(k => k.toLowerCase().replace(/[.\s_-]/g, ''));
    for (const rowKey of Object.keys(row)) {
      const normalized = rowKey.toLowerCase().replace(/[.\s_-]/g, '');
      if (lowerKeys.some(lk => normalized.includes(lk) || (normalized.length > 4 && lk.includes(normalized)))) {
        const val = row[rowKey];
        if (val !== undefined && val !== null && String(val).trim() !== '') return String(val).trim();
      }
    }
    return '';
  };

  const parseBulkDate = (dateVal) => {
    if (!dateVal) return '';
    const str = String(dateVal).trim();
    if (str === '-' || str === '—') return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

    // Excel numeric date
    if (/^\d+(\.\d+)?$/.test(str)) {
      const serial = parseFloat(str);
      const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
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
      }
    }

    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
    return '';
  };

  const validateBulkRows = (rawJson) => {
    const existingBillsPool = [...allBills, ...bills];
    const existingRegNosSet = new Set(existingBillsPool.map(b => (b.billRegisterNo || '').trim().toUpperCase()).filter(Boolean));
    const existingInvoiceSet = new Set(existingBillsPool.map(b => {
      const comp = (b.companyNameAndAddress || '').split(',')[0].trim().toUpperCase();
      const inv = (b.invoiceNo || '').trim().toUpperCase();
      return comp && inv ? `${comp}|${inv}` : null;
    }).filter(Boolean));

    const seenBatchRegNos = new Set();
    const seenBatchInvoices = new Set();

    const validated = [];
    const errorList = [];
    let totalValidAmount = 0;

    rawJson.forEach((row, index) => {
      const rowNum = index + 1;
      const errors = [];

      const regNo = colVal(row, 'Bill Register No', 'BillRegisterNo', 'Bill No', 'Register No', 'bill_register_no');
      const receivedDateRaw = colVal(row, 'Received Date', 'ReceivedDate', 'received_date', 'Date Received');
      const receivedDate = parseBulkDate(receivedDateRaw);

      const companyName = colVal(row, 'Company Name', 'CompanyName', 'company_name', 'Company');
      const address = colVal(row, 'Address', 'address', 'addr', 'Company Address');
      const invoiceNo = colVal(row, 'Invoice No', 'Invoice No.', 'InvoiceNo', 'invoice_no');
      const invoiceDateRaw = colVal(row, 'Invoice Date', 'InvoiceDate', 'invoice_date');
      const invoiceDate = parseBulkDate(invoiceDateRaw);

      const amtStr = colVal(row, 'Amount', 'amount', 'Amount (Rs)', 'Amount (₹)', 'Invoice Amount');
      const cleanAmt = amtStr ? parseFloat(String(amtStr).replace(/[^0-9.]/g, '')) : NaN;

      const supplyOrderNo = colVal(row, 'Supply Order No', 'Supply Order No.', 'SupplyOrderNo', 'supply_order_no');
      const supplyOrderDateRaw = colVal(row, 'Supply Order Date', 'SupplyOrderDate', 'supply_order_date');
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

      // 1. Required fields check
      if (!regNo) errors.push('Bill Register No is required');
      if (!receivedDate) errors.push(receivedDateRaw ? `Received Date '${receivedDateRaw}' is invalid` : 'Received Date is required');
      if (!companyName) errors.push('Company Name is required');
      if (!address) errors.push('Address is required');
      if (!invoiceNo) errors.push('Invoice No is required');
      if (!invoiceDate) errors.push(invoiceDateRaw ? `Invoice Date '${invoiceDateRaw}' is invalid` : 'Invoice Date is required');
      if (isNaN(cleanAmt) || cleanAmt <= 0) errors.push('Amount must be a numeric value greater than 0');
      if (!supplyTo) errors.push('Supply To is required');
      if (!expenditureHead) errors.push('Expenditure Head is required');
      if (!subHead) errors.push('Sub Head is required');
      if (!detailHead) errors.push('Detail Head is required');
      if (!forwardTo) errors.push('Forward To is required');

      // 2. Duplicate Register No check
      if (regNo) {
        const regUpper = regNo.trim().toUpperCase();
        if (existingRegNosSet.has(regUpper)) {
          errors.push(`Duplicate Bill Register No '${regNo}' (already exists in database)`);
        } else if (seenBatchRegNos.has(regUpper)) {
          errors.push(`Duplicate Bill Register No '${regNo}' within Excel sheet`);
        } else {
          seenBatchRegNos.add(regUpper);
        }
      }

      // 3. Duplicate Invoice No check
      if (invoiceNo && companyName) {
        const compUpper = companyName.trim().toUpperCase();
        const invUpper = invoiceNo.trim().toUpperCase();
        const key = `${compUpper}|${invUpper}`;
        if (existingInvoiceSet.has(key)) {
          errors.push(`Duplicate Invoice No '${invoiceNo}' for company '${companyName}' (already exists in database)`);
        } else if (seenBatchInvoices.has(key)) {
          errors.push(`Duplicate Invoice No '${invoiceNo}' within Excel sheet for company '${companyName}'`);
        } else {
          seenBatchInvoices.add(key);
        }
      }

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
          companyName,
          address,
          companyNameAndAddress: [companyName, address].filter(Boolean).join(', '),
          invoiceNo,
          invoiceDate,
          amount: isNaN(cleanAmt) ? 0 : cleanAmt,
          supplyOrderNo: supplyOrderNo === '-' ? '' : supplyOrderNo,
          supplyOrderDate: supplyOrderDate || null,
          supplyTo: supplyTo === '-' ? '' : supplyTo,
          expenditureHead,
          subHead,
          detailHead,
          billForwardTo: forwardTo,
          targetStockOfficer: forwardTo,
          companyGst: gstNumber === '-' ? '' : gstNumber,
          companyPhone: phoneNumber === '-' ? '' : phoneNumber,
          companyBank: bankAccountNumber === '-' ? '' : bankAccountNumber,
          companyIfsc: ifscCode === '-' ? '' : ifscCode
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
      if (file.size > 5 * 1024 * 1024) {
        setError("File size exceeds 5 MB limit. Please upload a smaller file.");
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

      const CHUNK_SIZE = 250;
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

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || `Bulk upload failed at batch ${i + 1}`);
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
      fetchNextId();
      fetchBills();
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
              {!isSidebarCollapsed && <h2 style={{ margin: 0, whiteSpace: 'nowrap' }}>Billing Portal</h2>}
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
          <div style={{ marginLeft: 'auto', fontWeight: '500', color: 'var(--text-light)' }}>
            Logged in as Billing Staff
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
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                    <button 
                      onClick={() => setEntryMode('single')}
                      style={{ padding: '0.5rem 1rem', borderRadius: '0.35rem', border: '1px solid #c7d2fe', backgroundColor: entryMode === 'single' ? '#4f46e5' : '#f8fafc', color: entryMode === 'single' ? '#ffffff' : '#475569', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}
                    >Single Entry</button>
                    <button 
                      onClick={() => setEntryMode('bulk')}
                      style={{ padding: '0.5rem 1rem', borderRadius: '0.35rem', border: '1px solid #c7d2fe', backgroundColor: entryMode === 'bulk' ? '#4f46e5' : '#f8fafc', color: entryMode === 'bulk' ? '#ffffff' : '#475569', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}
                    >Bulk Excel Upload</button>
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
                      <label>Company Name *</label>
                      <input 
                        type="text"
                        name="companyName"
                        value={searchTerm}
                        onChange={handleChange}
                        onFocus={() => setShowCompanyDropdown(true)}
                        onBlur={handleCompanyBlur}
                        autoComplete="off"
                        placeholder="Type to search company..."
                        required
                      />
                      {showCompanyDropdown && (
                        <div className="company-dropdown">
                            {filteredCompanies.length > 0 ? (
                              filteredCompanies.map((company, index) => (
                                <div 
                                  key={index} 
                                  className="company-dropdown-item"
                                  onClick={() => handleCompanySelect(company)}
                                  style={{ display: 'flex', flexDirection: 'column', padding: '0.6rem 0.8rem', borderBottom: '1px solid #f1f5f9' }}
                                >
                                  <div style={{ fontWeight: '600', color: '#1e293b' }}>{company.id}. {company.name}</div>
                                  {company.address && <div style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{company.address}</div>}
                                  {company.gstNumber && <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>GST: {company.gstNumber}</div>}
                                </div>
                              ))
                          ) : (
                            <div className="company-dropdown-no-results">
                              No company found. Use 'Company Details' tab to register.
                            </div>
                          )}
                        </div>
                      )}
                      {formData.companyName && (formData.address || formData.companyGst || formData.companyPhone || formData.companyBank) && (
                        <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: '#6366f1', backgroundColor: '#f5f3ff', padding: '0.4rem 0.6rem', borderRadius: '0.25rem', border: '1px solid #ddd6fe', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            <strong>Details:</strong> {formData.address || 'No Address'} | <strong>GST:</strong> {formData.companyGst || '-'} | <strong>Phone:</strong> {formData.companyPhone || '-'}
                          </div>
                          {(formData.companyBank || formData.companyIfsc) && (
                            <div style={{ color: '#059669', fontWeight: '500' }}>
                              💳 <strong>A/C:</strong> {formData.companyBank || '-'} | <strong>IFSC:</strong> {formData.companyIfsc || '-'}
                            </div>
                          )}
                          <div style={{ color: '#b45309', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.1rem' }}>
                            ⏳ <strong>Current Pending Amount:</strong> ₹{(Number(getSelectedCompanyPendingAmount()) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                  (() => {
                    if (!isUnifiedView && !bulkUploadAccess) {
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem' }}>
                          <div style={{ backgroundColor: 'white', padding: '3rem', borderRadius: '1rem', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', maxWidth: '500px', width: '100%', textAlign: 'center' }}>
                            <div style={{ backgroundColor: '#eff6ff', width: '80px', height: '80px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
                              <Lock size={40} color="#3b82f6" />
                            </div>
                            <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b', marginBottom: '0.5rem' }}>Security Lock</h2>
                            <p style={{ color: '#64748b', marginBottom: '2rem', lineHeight: '1.5' }}>
                              Access to the Bulk Excel Upload section is locked. Please request approval from a Higher Official.
                            </p>
                            
                            {error && <div style={{ backgroundColor: '#fef2f2', color: '#991b1b', padding: '0.75rem', borderRadius: '0.5rem', marginBottom: '1.5rem', fontSize: '0.9rem', fontWeight: '500' }}>{error}</div>}

                            <button 
                              onClick={checkPendingBillsAccess}
                              style={{ width: '100%', 
                                padding: '0.85rem', 
                                backgroundColor: '#3b82f6', 
                                color: 'white', 
                                border: 'none', 
                                borderRadius: '0.5rem', 
                                fontSize: '1rem', 
                                fontWeight: '700', 
                                cursor: 'pointer', 
                                opacity: 1, 
                                transition: 'background-color 0.2s', 
                                display: 'flex', 
                                justifyContent: 'center', 
                                alignItems: 'center', 
                                gap: '0.5rem' }}
                            >
                              {isCheckingAccess ? <RefreshCw size={18} className="spin-animation" /> : <ShieldCheck size={18} />}
                              {isCheckingAccess ? 'Checking Access...' : 'Check Access Status'}
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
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
                    );
                  })()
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
                        disabled={!bulkStockOfficer || bulkForwarding}
                        style={{ padding: '0.6rem 2rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.95rem', cursor: (!bulkStockOfficer || bulkForwarding) ? 'not-allowed' : 'pointer', opacity: (!bulkStockOfficer || bulkForwarding) ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                      >
                        📤 {bulkForwarding ? 'Forwarding...' : 'Forward Bills'}
                      </button>
                      <button 
                        onClick={handleBulkDeleteBills} 
                        style={{ padding: '0.6rem 1.5rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                      >
                        🗑️ Delete Selected ({selectedBills.size})
                      </button>
                      <button 
                        onClick={() => setSelectedBills(new Set())} 
                        style={{ padding: '0.6rem 1.5rem', backgroundColor: 'white', color: '#475569', border: '1.5px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.95rem', cursor: 'pointer' }}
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
                        <th>Company Name</th>
                        <th>Bill Register No</th>
                        <th>Invoice No</th>
                        <th>Date</th>
                        <th>Invoice Amount (₹)</th>
                        <th>Running Total Amount (₹)</th>
                        <th>No. of Days Pending</th>
                        <th style={{ width: '40px', textAlign: 'center' }}></th>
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
                              <td style={{ fontWeight: '500', color: '#1e293b' }}>
                                {b.companyNameAndAddress || '—'}
                              </td>
                              <td style={{ fontWeight: '600', color: '#1e293b' }}>
                                {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                              </td>
                              <td>{b.invoiceNo || '—'}</td>
                              <td>{b.invoiceDate || '—'}</td>
                              <td style={{ fontWeight: '600', color: '#0f172a', textAlign: 'right' }}>
                                ₹{(parseFloat(b.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td style={{ fontWeight: '600', color: '#4f46e5', textAlign: 'right' }}>
                                ₹{b.runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td style={{ fontWeight: '700', color: '#b91c1c', textAlign: 'center' }}>
                                📅 {b.daysPending}
                              </td>
                              <td onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
                                <button 
                                  onClick={() => handleDeleteBill(b)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#ef4444',
                                    padding: '0.25rem',
                                    borderRadius: '0.25rem',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'background-color 0.2s'
                                  }}
                                  title="Delete Bill"
                                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#fee2e2'}
                                  onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                                >
                                  <X size={16} />
                                </button>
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

          {activeTab === 'PENDING_BILLS' && (() => {
            if (!isUnifiedView && !pendingBillsAccess) {
              return (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem' }}>
                  <div style={{ backgroundColor: 'white', padding: '3rem', borderRadius: '1rem', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', maxWidth: '500px', width: '100%', textAlign: 'center' }}>
                    <div style={{ backgroundColor: '#eff6ff', width: '80px', height: '80px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
                      <Lock size={40} color="#3b82f6" />
                    </div>
                    <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b', marginBottom: '0.5rem' }}>Security Lock</h2>
                    <p style={{ color: '#64748b', marginBottom: '2rem', lineHeight: '1.5' }}>
                      Access to the Pending Bills section is locked. Please request approval from a Higher Official.
                    </p>
                    
                    {error && <div style={{ backgroundColor: '#fef2f2', color: '#991b1b', padding: '0.75rem', borderRadius: '0.5rem', marginBottom: '1.5rem', fontSize: '0.9rem', fontWeight: '500' }}>{error}</div>}

                    <button 
                      onClick={checkPendingBillsAccess}
                      
                      style={{ width: '100%', 
                        padding: '0.85rem', 
                        backgroundColor: '#3b82f6', 
                        color: 'white', 
                        border: 'none', 
                        borderRadius: '0.5rem', 
                        fontSize: '1rem', 
                        fontWeight: '700', 
                        cursor: 'pointer', 
                        opacity: 1, 
                        transition: 'background-color 0.2s', 
                        display: 'flex', 
                        justifyContent: 'center', 
                        alignItems: 'center', 
                        gap: '0.5rem' }}
                    >
                      {isCheckingAccess ? <RefreshCw size={18} className="spin-animation" /> : <ShieldCheck size={18} />}
                      {isCheckingAccess ? 'Checking Access...' : 'Check Access Status'}
                    </button>
                  </div>
                </div>
              );
            }

            const filteredPendingBills = pendingDOBills.filter(b => {
              if (!b) return false;

              const q = billSearchTerm.toLowerCase().trim();
              if (!q) return true;
              const m = v => v != null && v.toString().toLowerCase().includes(q);
              const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
              const companyName = parts[0] || '';

              const companyMatch = (() => {
                const cLower = companyName.toLowerCase();
                if (cLower === q) return true;
                const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const escapedQ = escapeRegExp(q);
                const hasExactCompany = pendingDOBills.some(billItem => {
                  if (!billItem) return false;
                  const p = billItem.companyNameAndAddress ? billItem.companyNameAndAddress.split(', ') : [''];
                  return (p[0] || '').toLowerCase().trim() === q;
                });
                if (hasExactCompany) {
                  return new RegExp('\\b' + escapedQ + '\\b', 'i').test(companyName);
                }
                return cLower.includes(q);
              })();

              return m(b.billRegisterNo) || m(b.invoiceNo) || companyMatch;
            });
            const totalFilteredPendingAmount = filteredPendingBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

            const companyPendingAmounts = filteredPendingBills.reduce((acc, b) => {
              const parts = (b.companyNameAndAddress && typeof b.companyNameAndAddress === 'string')
                ? b.companyNameAndAddress.split(', ')
                : [''];
              const companyName = parts[0] || 'Unknown Company';
              acc[companyName] = (acc[companyName] || 0) + (parseFloat(String(b.amount).replace(/[^0-9.]/g, '')) || 0);
              return acc;
            }, Object.create(null));

            return (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexShrink: 0 }}>
                  <div>
                    <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Clock size={24} style={{ color: '#f59e0b' }} /> Pending Bills Register
                    </h1>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.88rem', color: '#64748b' }}>Track registered bills that are pending approval and forwarding in the system</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                      onClick={() => {
                        if (filteredPendingBills.length === 0) {
                          alert("No pending bills to download");
                          return;
                        }

                        const exportData = filteredPendingBills.map(b => {
                          const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
                          const companyName = parts[0] || '';
                          return {
                            'Register No': b.billRegisterNo || '',
                            'Company Name': companyName,
                            'Invoice No': b.invoiceNo || '',
                            'Invoice Date': b.invoiceDate || '',
                            'Amount': b.amount || 0,
                            'Supply Order No': b.supplyOrderNo || '',
                            'Received Date': b.receivedDate || '',
                            'Stock Officer': b.sourceStockOfficer || '',
                            'Status': 'PENDING'
                          };
                        });

                        const worksheet = XLSX.utils.json_to_sheet(exportData);
                        const workbook = XLSX.utils.book_new();
                        XLSX.utils.book_append_sheet(workbook, worksheet, 'Pending Bills');
                        
                        const dateStr = new Date().toISOString().split('T')[0];
                        XLSX.writeFile(workbook, `Pending_Bills_${dateStr}.xlsx`);
                      }}
                      className="btn btn-outline"
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', backgroundColor: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0' }}
                      title="Download Filtered Pending Bills as Excel"
                    >
                      <Download size={16} /> Download Excel
                    </button>
                    <button 
                      onClick={handleRefreshPendingDO}
                      className="btn btn-outline"
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}
                    >
                      <RefreshCw className={loadingPendingDO ? "spin-animation" : ""} size={16} /> Refresh List
                    </button>
                  </div>
                </div>

                {/* Search & Stats Bar */}
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', alignItems: 'center', flexWrap: 'wrap', flexShrink: 0 }}>
                  <div style={{ position: 'relative', minWidth: '300px', flexGrow: 1 }}>
                    <Search style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} size={16} />
                    <input 
                      type="text"
                      placeholder="Search company, register no, invoice no..."
                      value={billSearchTerm}
                      onChange={(e) => setBillSearchTerm(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem 0.6rem 2.25rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none' }}
                    />
                  </div>
                  <div style={{ backgroundColor: '#fef3c7', borderRadius: '0.5rem', padding: '0.6rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #fde68a' }}>
                    <Clock size={18} color="#d97706" />
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#b45309', lineHeight: 1 }}>
                        {filteredPendingBills.length}
                      </div>
                      <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#d97706' }}>Pending Bills</div>
                    </div>
                  </div>
                  <div style={{ backgroundColor: '#ecfdf5', borderRadius: '0.5rem', padding: '0.6rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #a7f3d0' }}>
                    <span style={{ fontSize: '1.1rem', color: '#047857', fontWeight: '800' }}>₹</span>
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#047857', lineHeight: 1 }}>
                        {totalFilteredPendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#059669' }}>Total Pending Amount</div>
                    </div>
                  </div>
                </div>

                {/* Filtered Company Pending Amount Banner */}
                {billSearchTerm.trim() && Object.keys(companyPendingAmounts).length > 0 && (
                  <div style={{ 
                    display: 'flex', 
                    flexDirection: 'column',
                    gap: '0.6rem', 
                    marginBottom: '1.25rem', 
                    padding: '1rem', 
                    backgroundColor: '#eff6ff', 
                    borderRadius: '0.6rem', 
                    border: '1.5px solid #bfdbfe',
                    flexShrink: 0
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', fontWeight: '700', color: '#1e40af' }}>
                      <span>🏢</span> Filtered Company Pending Amount Summary:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                      {Object.entries(companyPendingAmounts).map(([companyName, amount]) => (
                        <div 
                          key={companyName}
                          style={{ 
                            backgroundColor: 'white', 
                            border: '1.5px solid #dbeafe', 
                            borderRadius: '0.5rem', 
                            padding: '0.5rem 0.85rem', 
                            fontSize: '0.85rem', 
                            fontWeight: '600', 
                            color: '#1e3a8a',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.1rem'
                          }}
                        >
                          <div style={{ color: '#475569', fontSize: '0.75rem' }}>{companyName?.length > 25 ? companyName.substring(0, 25) + '...' : companyName}</div>
                          <div style={{ color: '#d97706', fontWeight: '800', fontSize: '1rem' }}>
                            ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Table Container */}
                <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', overflow: 'auto', flexGrow: 1, minHeight: 0, border: '1px solid #e2e8f0' }}>
                  {loadingPendingDO ? (
                    <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
                      <RefreshCw size={32} style={{ color: '#4f46e5', marginBottom: '0.5rem', animation: 'spin-kf 1s linear infinite' }} />
                      <p>Loading pending bills...</p>
                    </div>
                  ) : pendingDOBills.length === 0 ? (
                    <div style={{ padding: '4rem', textAlign: 'center', color: '#94a3b8' }}>
                      <CheckCircle2 size={48} style={{ color: '#a7f3d0', marginBottom: '0.75rem', display: 'block', margin: '0 auto' }} />
                      <h3 style={{ color: '#475569' }}>All Bills Approved!</h3>
                      <p>There are currently no pending bills waiting in the system.</p>
                    </div>
                  ) : filteredPendingBills.length === 0 ? (
                    <div style={{ padding: '4rem', textAlign: 'center', color: '#94a3b8' }}>
                      <Search size={48} style={{ color: '#cbd5e1', marginBottom: '0.75rem', display: 'block', margin: '0 auto' }} />
                      <h3 style={{ color: '#475569' }}>No Search Results</h3>
                      <p>No pending bills match your search criteria.</p>
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
                      <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 10 }}>
                        <tr>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>#</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Bill Register No</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Status</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Received Date</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Company Name</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Invoice Details</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Amount (₹)</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Stock Officer</th>
                          <th style={{ padding: '0.85rem 1rem', fontWeight: '600', fontSize: '0.85rem', color: '#475569' }}>Downloads</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPendingBills.map((b, idx) => {
                          const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
                          const companyName = parts[0] || '—';
                          const address = parts.slice(1).join(', ') || '';
                          return (
                            <tr key={b.id} style={{ borderBottom: '1px solid #e2e8f0', transition: 'background-color 0.15s' }} className="hover-row">
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem', color: '#64748b' }}>{idx + 1}</td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem', fontWeight: '700' }}>
                                <span style={{ backgroundColor: '#f1f5f9', color: '#334155', padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontFamily: 'monospace' }}>
                                  {b.billRegisterNo}
                                </span>
                              </td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>
                                <span style={{ backgroundColor: '#fef3c7', color: '#d97706', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                  ⏳ Pending Approval
                                </span>
                              </td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>{b.receivedDate || '—'}</td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>
                                <div style={{ fontWeight: '600', color: '#1e293b' }}>{companyName?.length > 25 ? companyName.substring(0, 25) + '...' : companyName}</div>
                                {address && <div style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px' }} title={address}>{address}</div>}
                              </td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>
                                <div style={{ fontWeight: '500' }}>Inv: {b.invoiceNo || '—'}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Date: {b.invoiceDate || '—'}</div>
                              </td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem', fontWeight: '700', color: '#b45309' }}>
                                ₹{(parseFloat(b.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem', color: '#475569' }}>
                                {b.billForwardTo || '—'}
                              </td>
                              <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>
                                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  {b.attachedInvoiceName ? (
                                    <button 
                                      onClick={() => window.open(`${API_BASE_URL}/api/bills/${b.id}/download`, '_blank')} 
                                      style={{ padding: '0.25rem 0.5rem', backgroundColor: '#e0e7ff', color: '#4f46e5', border: 'none', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem', fontWeight: '600' }}
                                      title="Download Invoice"
                                    >
                                      <Download size={12} /> Invoice
                                    </button>
                                  ) : null}
                                  {b.attachedSupplyOrderName ? (
                                    <button 
                                      onClick={() => window.open(`${API_BASE_URL}/api/bills/${b.id}/download-supply-order`, '_blank')} 
                                      style={{ padding: '0.25rem 0.5rem', backgroundColor: '#e0f2fe', color: '#0369a1', border: 'none', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem', fontWeight: '600' }}
                                      title="Download Supply Order"
                                    >
                                      <Download size={12} /> Supply Order
                                    </button>
                                  ) : null}
                                  {!b.attachedInvoiceName && !b.attachedSupplyOrderName && <span style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>No attachments</span>}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'COMPANY_MASTER' && (
            <div style={{ flexGrow: 1, overflowY: 'auto' }}>
              <CompanyMasterView />
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default BillDashboard;

