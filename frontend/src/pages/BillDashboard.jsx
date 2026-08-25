import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, FileText, LogOut, UploadCloud, CheckCircle2, Package, ArrowLeft, BookOpen, X, Building2, Search, RefreshCw, ChevronLeft, ChevronRight, Clock, Download, Lock, ShieldCheck, Mail } from 'lucide-react';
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
        'Received Date': '25-08-2026',
        'Company Name': 'ABC Ltd',
        'Address': '123 Test St, Trichy',
        'Invoice No': 'INV-001',
        'Invoice Date': '20-08-2026',
        'Amount': '125000.00',
        'Supply Order No': 'SO-001',
        'Supply Order Date': '15-08-2026',
        'Supply To': 'Central Medical Store',
        'Expenditure Head': 'General',
        'Sub Head': 'General',
        'Detail Head': 'General',
        'Forward To': 'Stock Officer-1',
        'GST Number': '33AAAAA0000A1Z5',
        'Phone Number': '9876543210',
        'Bank Account Number': '123456789012',
        'IFSC Code': 'SBIN0001234'
      },
      {
        'Received Date': '25-08-2026',
        'Company Name': 'XYZ Ltd',
        'Address': '456 Commercial Rd, Trichy',
        'Invoice No': 'INV-002',
        'Invoice Date': '21-08-2026',
        'Amount': '85000.00',
        'Supply Order No': 'SO-002',
        'Supply Order Date': '16-08-2026',
        'Supply To': 'Biomedical Waste Store',
        'Expenditure Head': 'General',
        'Sub Head': 'Biomedical Waste',
        'Detail Head': 'General',
        'Forward To': 'Stock Officer-2',
        'GST Number': '33BBBBB0000B1Z6',
        'Phone Number': '9876543211',
        'Bank Account Number': '987654321098',
        'IFSC Code': 'IOBA0001234'
      },
      {
        'Received Date': '25-08-2026',
        'Company Name': 'MEDCARE PHARMA',
        'Address': '789 Health Ave, Chennai',
        'Invoice No': 'INV-003',
        'Invoice Date': '22-08-2026',
        'Amount': '240500.00',
        'Supply Order No': 'SO-003',
        'Supply Order Date': '18-08-2026',
        'Supply To': 'Pharmacy Store',
        'Expenditure Head': 'General',
        'Sub Head': 'Medicines & Surgical',
        'Detail Head': 'General',
        'Forward To': 'Stock Officer-1',
        'GST Number': '33CCCCC0000C1Z7',
        'Phone Number': '9876543212',
        'Bank Account Number': '567890123456',
        'IFSC Code': 'HDFC0001234'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Bulk_Bill_Template");
    XLSX.writeFile(wb, "Bulk_Bill_Entry_Template_1000.xlsx");
  };

  const handleBulkFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBulkFile(file);
      const reader = new FileReader();
      reader.onload = (evt) => {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary', cellDates: true });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { raw: false, dateNF: 'yyyy-mm-dd' });
        setBulkData(data);
      };
      reader.readAsBinaryString(file);
    }
  };

  const triggerBulkFileInput = () => {
    bulkFileInputRef.current.click();
  };

  const clearBulkFile = (e) => {
    e.stopPropagation();
    setBulkFile(null);
    setBulkData([]);
    setUploadProgress(null);
    setError('');
    if (bulkFileInputRef.current) {
      bulkFileInputRef.current.value = '';
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (bulkData.length === 0) {
      setError("No valid data found in the uploaded Excel file.");
      return;
    }

    // Helper: read a cell value trying multiple possible column name variants
    const col = (row, ...keys) => {
      for (const k of keys) {
        const val = row[k] ?? row[k.toLowerCase()] ?? row[k.toUpperCase()];
        if (val !== undefined && val !== null && String(val).trim() !== '') return String(val).trim();
      }
      // Fuzzy match - case insensitive partial match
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

    const formatDate = (dateStr) => {
      if (!dateStr) return null;
      dateStr = String(dateStr).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
      
      // If it's a serial number (Excel date)
      if (/^\d+$/.test(dateStr)) {
        const serial = parseInt(dateStr, 10);
        const date = new Date((serial - 25569) * 86400 * 1000);
        if (!isNaN(date.getTime())) {
          return date.toISOString().split('T')[0];
        }
      }
      
      let d = new Date(dateStr);
      if (isNaN(d.getTime())) {
        const parts = dateStr.split(/[-/.]/);
        if (parts.length === 3) {
           if (parts[2].length === 4) {
             d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`); // DD-MM-YYYY
           } else if (parts[0].length === 4) {
             d = new Date(`${parts[0]}-${parts[1]}-${parts[2]}`); // YYYY-MM-DD
           }
        }
      }
      
      if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
      }
      return null;
    };

    setIsSubmitting(true);
    setError('');
    setSuccessMsg('');
    setUploadProgress({ current: 0, total: bulkData.length, percent: 0, chunkIndex: 1, totalChunks: 1 });

    try {
      const formattedData = bulkData.map(row => {
        const amtStr = col(row, 'Amount', 'amount', 'Amount (Rs)', 'Amount(Rs)', 'Amount (₹)', 'Amount(₹)');
        const rawInvoiceNo = col(row, 'Invoice No', 'Invoice No.', 'InvoiceNo', 'invoice_no', 'Invoice Number') || '';
        const rawInvoiceDate = formatDate(col(row, 'Invoice Date', 'InvoiceDate', 'invoice_date'));
        let finalInvoiceNo = rawInvoiceNo;
        if (rawInvoiceDate && rawInvoiceNo) {
          const dateParts = rawInvoiceDate.split('-');
          if (dateParts.length === 3) {
            const year = dateParts[0]; // formatDate returns YYYY-MM-DD
            const rawSuffix = rawInvoiceNo.toString().replace(/^\d{4}-/, '').replace(/\D/g, '');
            finalInvoiceNo = `${year}-${rawSuffix}`;
          }
        } else if (rawInvoiceNo) {
          finalInvoiceNo = rawInvoiceNo.toString().replace(/[^\d-]/g, '');
        }

        return {
          billRegisterNo: col(row, 'Bill Register No', 'BillRegisterNo', 'Bill No', 'bill_register_no') || '',
          receivedDate: formatDate(col(row, 'Received Date', 'ReceivedDate', 'received_date', 'Bill Received Date')),
          companyNameAndAddress: [
            col(row, 'Company Name', 'CompanyName', 'company_name', 'Company'),
            col(row, 'Address', 'address', 'addr', 'Company Address')
          ].filter(Boolean).join(', '),
          invoiceNo: finalInvoiceNo,
          invoiceDate: rawInvoiceDate,
          amount: amtStr ? parseFloat(amtStr.replace(/[^0-9.]/g, '')) : 0,
          supplyOrderNo: col(row, 'Supply Order No', 'Supply Order No.', 'SupplyOrderNo', 'supply_order_no') || '',
          supplyOrderDate: formatDate(col(row, 'Supply Order Date', 'SupplyOrderDate', 'supply_order_date')),
          supplyTo: col(row, 'Supply To', 'SupplyTo', 'supply_to') || '',
          billForwardTo: col(row, 'Forward To', 'ForwardTo', 'forward_to', 'Bill Forward To', 'Target Stock Officer') || '',
          targetStockOfficer: col(row, 'Target Stock Officer', 'target_stock_officer', 'Forward To', 'ForwardTo') || '',
          // Extract company master fields
          companyName: col(row, 'Company Name', 'CompanyName', 'company_name', 'Company'),
          companyAddress: col(row, 'Address', 'address', 'addr'),
          companyGst: col(row, 'GST Number', 'GSTNumber', 'gst_number', 'GST'),
          companyPhone: col(row, 'Phone Number', 'PhoneNumber', 'phone_number', 'Phone'),
          companyBank: col(row, 'Bank Account Number', 'BankAccountNumber', 'bank_account_number', 'AccountNo'),
          companyIfsc: col(row, 'IFSC Code', 'IFSCCode', 'ifsc_code', 'IFSC')
        };
      });

      const validData = formattedData.filter(row => 
        row.companyNameAndAddress || row.invoiceNo || row.amount > 0 || row.supplyOrderNo || row.receivedDate
      );

      if (validData.length === 0) {
        const detectedColumns = bulkData.length > 0 ? Object.keys(bulkData[0]).join(', ') : 'None';
        const expectedColumns = 'Company, Invoice No, Amount, Received Date';
        setError(`Upload Failed: Missing required columns. We expected columns like [${expectedColumns}], but your file contains [${detectedColumns}]. Please make sure you selected the correct billing Excel file.`);
        setIsSubmitting(false);
        setUploadProgress(null);
        return;
      }

      // Chunk large data into batches of 250 bills for optimal throughput
      const CHUNK_SIZE = 250;
      const totalChunks = Math.ceil(validData.length / CHUNK_SIZE);
      let totalUploaded = 0;

      for (let i = 0; i < totalChunks; i++) {
        const chunk = validData.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        setUploadProgress({
          current: totalUploaded,
          total: validData.length,
          percent: Math.round((totalUploaded / validData.length) * 100),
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
          total: validData.length,
          percent: Math.round((totalUploaded / validData.length) * 100),
          chunkIndex: i + 1,
          totalChunks: totalChunks
        });
      }

      setSuccessMsg(`🎉 Successfully imported all ${totalUploaded.toLocaleString()} bills into the billing registry!`);
      setBulkFile(null);
      setBulkData([]);
      setUploadProgress(null);
      fetchNextId();
      fetchBills();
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
                      <form className="bill-form-container" onSubmit={handleBulkSubmit}>
                        <div className="bill-form-group full-width">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <label style={{ margin: 0 }}>Upload Excel File (.xlsx, .xls) *</label>
                            <button type="button" onClick={downloadTemplate} style={{ padding: '0.3rem 0.8rem', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '0.25rem', fontSize: '0.85rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}>
                              ↓ Download Template
                            </button>
                          </div>
                          <div className="bill-file-upload" onClick={triggerBulkFileInput}>
                            <UploadCloud size={32} color="var(--primary)" style={{ marginBottom: '0.5rem' }} />
                            <p style={{ margin: 0, color: 'var(--text-dark)', fontWeight: '500' }}>
                              {bulkFile ? bulkFile.name : 'Click to select Excel file'}
                            </p>
                            {bulkFile && (
                              <button type="button" onClick={clearBulkFile} style={{ marginTop: '0.5rem', padding: '0.2rem 0.5rem', backgroundColor: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: '0.2rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold' }}>
                                Remove File
                              </button>
                            )}
                            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-light)' }}>
                              Ensure columns match: Received Date, Company Name, Address, Invoice No, etc.
                            </p>
                            <input 
                              type="file" 
                              ref={bulkFileInputRef}
                              onChange={handleBulkFileChange}
                              accept=".xlsx, .xls"
                              required
                              style={{ display: 'none' }}
                            />
                          </div>
                          {bulkData.length > 0 && (
                            <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#e0e7ff', color: '#3730a3', borderRadius: '0.35rem', fontSize: '0.9rem', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span>
                                <Package size={18} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '0.5rem' }} />
                                Found <strong>{bulkData.length.toLocaleString()}</strong> records ready to be imported.
                              </span>
                              <span style={{ fontSize: '0.8rem', backgroundColor: '#c7d2fe', padding: '0.2rem 0.5rem', borderRadius: '0.25rem' }}>
                                Auto-Sequential Bill Numbers
                              </span>
                            </div>
                          )}

                          {uploadProgress && (
                            <div style={{ marginTop: '1rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.5rem', padding: '0.85rem' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', fontSize: '0.88rem', fontWeight: '700', color: '#1e293b' }}>
                                <span>Uploading Batch {uploadProgress.chunkIndex} of {uploadProgress.totalChunks}...</span>
                                <span style={{ color: '#4f46e5' }}>{uploadProgress.current.toLocaleString()} / {uploadProgress.total.toLocaleString()} ({uploadProgress.percent}%)</span>
                              </div>
                              <div style={{ width: '100%', height: '10px', backgroundColor: '#e2e8f0', borderRadius: '5px', overflow: 'hidden' }}>
                                <div style={{ width: `${uploadProgress.percent}%`, height: '100%', backgroundColor: '#4f46e5', transition: 'width 0.3s ease' }}></div>
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="bill-form-actions">
                          <button 
                            type="submit" 
                            className="btn btn-primary btn-large" 
                            disabled={isSubmitting || bulkData.length === 0}
                            style={{ 
                              opacity: (isSubmitting || bulkData.length === 0) ? 0.7 : 1, 
                              cursor: (isSubmitting || bulkData.length === 0) ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.5rem'
                            }}
                          >
                            {isSubmitting ? (
                              <>
                                <RefreshCw size={18} className="spin-animation" />
                                {uploadProgress ? `Importing (${uploadProgress.percent}%)...` : 'Uploading...'}
                              </>
                            ) : (
                              <>
                                <UploadCloud size={18} />
                                {bulkData.length > 0 ? `Upload ${bulkData.length.toLocaleString()} Bills` : 'Select Excel File to Upload'}
                              </>
                            )}
                          </button>
                        </div>
                      </form>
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

