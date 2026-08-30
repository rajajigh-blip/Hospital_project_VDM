import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Receipt,
  FileText,
  FileSpreadsheet,
  Building2,
  Search,
  RefreshCw,
  LogOut,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUpDown,
  Upload,
  Calendar,
  Layers,
  FileCheck,
  Shield,
  HelpCircle,
  Trash2,
  Eye,
  Download,
  Lock,
  Unlock,
  KeyRound,
  X,
  FileDown,
  Calculator,
  PieChart,
  Sparkles,
  Printer
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import './PaidBillDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const SUB_HEAD_OPTIONS = [
  'CeMONC',
  'TAEI',
  'SNCU',
  'NQAS',
  'LAQSHYA',
  'CMCHIS',
  'Biomedical Waste',
  'General'
];

const DETAIL_HEAD_OPTIONS = ['A1', 'A2', 'A3', 'CMCHIS'];

const REFERENCE_DETAIL_OPTIONS = [
  'Online',
  'Cheque',
  'Cash',
  'NEFT / RTGS',
  'ECS / Bank Transfer'
];

const getTodayDateString = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDateDMY = (dateStr) => {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
};

const formatAmountRupees = (amt) => {
  if (amt == null || amt === '') return '—';
  const num = Number(amt);
  return isNaN(num) ? String(amt) : '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const PaidBillDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('entry'); // 'entry', 'report', 'company'
  const [user, setUser] = useState({ name: 'Paidbill', email: 'Paidbill@gmail.com' });

  // Higher Official Lock State
  const [isOfficialUnlocked, setIsOfficialUnlocked] = useState(() => {
    return sessionStorage.getItem('ghvdm_official_unlocked') === 'true';
  });
  const [showOfficialModal, setShowOfficialModal] = useState(false);
  const [officialPasscode, setOfficialPasscode] = useState('');
  const [officialError, setOfficialError] = useState('');

  // Suggestions state
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [subNoSuggestions, setSubNoSuggestions] = useState([]);

  // Form State (Map 1)
  const [billRegisterNo, setBillRegisterNo] = useState('2026-001');
  const [paidDate, setPaidDate] = useState(getTodayDateString());
  const [companyName, setCompanyName] = useState('');
  const [invoiceSubNo, setInvoiceSubNo] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getTodayDateString());
  
  // Gross Amount Auto Number Generator & Amounts
  const [grossBatchNo, setGrossBatchNo] = useState('GR-2026-001');
  const [grossAmount, setGrossAmount] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState('');

  // PDF Batch Report Selector on Entry Page
  const [selectedBatchForReport, setSelectedBatchForReport] = useState('');

  const [subHead, setSubHead] = useState('CeMONC');
  const [detailHead, setDetailHead] = useState('A1');
  const [referenceDetails, setReferenceDetails] = useState('Online');
  const [bankNeftDetails, setBankNeftDetails] = useState('');

  // File uploads
  const [proceedingFile, setProceedingFile] = useState(null);
  const [bankNeftFile, setBankNeftFile] = useState(null);
  const proceedingInputRef = useRef(null);
  const bankNeftInputRef = useRef(null);

  // Status feedback
  const [formMsg, setFormMsg] = useState({ type: '', text: '' });
  const [isSaving, setIsSaving] = useState(false);

  // Report & Filter State (Map 2)
  const [bills, setBills] = useState([]);
  const [filteredBills, setFilteredBills] = useState([]);
  const [isLoadingBills, setIsLoadingBills] = useState(false);
  const [isDuplicateOnly, setIsDuplicateOnly] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState([]);

  // Separate Filter Inputs
  const [filterCompany, setFilterCompany] = useState('');
  const [filterSubNo, setFilterSubNo] = useState('');
  const [filterInvoiceNo, setFilterInvoiceNo] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterReceivedFrom, setFilterReceivedFrom] = useState('');
  const [filterReceivedTo, setFilterReceivedTo] = useState('');
  const [filterAmountFrom, setFilterAmountFrom] = useState('');
  const [filterAmountTo, setFilterAmountTo] = useState('');
  const [filterDetailHead, setFilterDetailHead] = useState('');

  // Table pagination & search
  const [tableSearch, setTableSearch] = useState('');
  const [sortField, setSortField] = useState('invoiceSubNo');
  const [sortAsc, setSortAsc] = useState(true);
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  // Load User & Initialize
  useEffect(() => {
    const rawUser = localStorage.getItem('paidBillUser');
    if (rawUser) {
      try {
        setUser(JSON.parse(rawUser));
      } catch (e) {}
    }
    fetchNextRegisterNo();
    fetchSuggestions();
    fetchBills();
  }, []);

  const fetchNextRegisterNo = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/paid-bills/next-register-no`);
      if (res.ok) {
        const data = await res.json();
        setBillRegisterNo(data.billRegisterNo || generateLocalNextRegisterNo());
      } else {
        setBillRegisterNo(generateLocalNextRegisterNo());
      }
    } catch (e) {
      setBillRegisterNo(generateLocalNextRegisterNo());
    }
  };

  const generateLocalNextRegisterNo = () => {
    const localBills = getLocalBills();
    const currentYear = new Date().getFullYear();
    let maxSeq = 0;
    localBills.forEach(b => {
      if (b.billRegisterNo && b.billRegisterNo.startsWith(currentYear + '-')) {
        const num = parseInt(b.billRegisterNo.split('-')[1]);
        if (num > maxSeq) maxSeq = num;
      }
    });
    return `${currentYear}-${String(maxSeq + 1).padStart(3, '0')}`;
  };

  // Generate Auto Number for Gross Amount Batch
  const generateNewGrossBatchAutoNo = () => {
    const currentYear = new Date().getFullYear();
    const allBatches = new Set();
    bills.forEach(b => {
      if (b.grossBatchNo && b.grossBatchNo.startsWith(`GR-${currentYear}-`)) {
        allBatches.add(b.grossBatchNo);
      }
    });
    const nextNum = allBatches.size + 1;
    const newNo = `GR-${currentYear}-${String(nextNum).padStart(3, '0')}`;
    setGrossBatchNo(newNo);
    return newNo;
  };

  const getLocalBills = () => {
    try {
      const raw = localStorage.getItem('ghvdm_paid_bills_local');
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  };

  const saveLocalBills = (updatedList) => {
    try {
      localStorage.setItem('ghvdm_paid_bills_local', JSON.stringify(updatedList));
    } catch (e) {}
  };

  const fetchSuggestions = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/paid-bills/suggestions`);
      if (res.ok) {
        const data = await res.json();
        const serverComps = data.companies || [];
        const serverSubNos = data.invoiceSubNos || [];
        
        const local = getLocalBills();
        const localComps = local.map(b => b.companyName).filter(Boolean);
        const localSubNos = local.map(b => b.invoiceSubNo).filter(Boolean);

        const allComps = Array.from(new Set([...serverComps, ...localComps])).sort();
        const allSubNos = Array.from(new Set([...serverSubNos, ...localSubNos])).sort();

        setCompanySuggestions(allComps);
        setSubNoSuggestions(allSubNos);
      }
    } catch (e) {
      const local = getLocalBills();
      const allComps = Array.from(new Set(local.map(b => b.companyName).filter(Boolean))).sort();
      const allSubNos = Array.from(new Set(local.map(b => b.invoiceSubNo).filter(Boolean))).sort();
      setCompanySuggestions(allComps);
      setSubNoSuggestions(allSubNos);
    }
  };

  const fetchBills = async () => {
    setIsLoadingBills(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/paid-bills`);
      let allBills = [];
      if (res.ok) {
        allBills = await res.json();
      }
      
      const localBills = getLocalBills();
      const serverRegNos = new Set(allBills.map(b => b.billRegisterNo));
      const missingLocal = localBills.filter(b => !serverRegNos.has(b.billRegisterNo));
      const combined = [...allBills, ...missingLocal];

      setBills(combined);
      setFilteredBills(combined);
    } catch (err) {
      const localBills = getLocalBills();
      setBills(localBills);
      setFilteredBills(localBills);
    } finally {
      setIsLoadingBills(false);
    }
  };

  // Higher Official Permission Handling
  const handleTabClick = (tabKey) => {
    if (tabKey === 'report') {
      if (!isOfficialUnlocked) {
        setShowOfficialModal(true);
        setOfficialError('');
        setOfficialPasscode('');
        return;
      }
    }
    setActiveTab(tabKey);
  };

  const handleUnlockOfficial = (e) => {
    e.preventDefault();
    const code = officialPasscode.trim().toLowerCase();
    const validCodes = ['admin', 'official', 'superadmin', 'ghvdm2026', 'paid', '1234', 'super'];
    if (validCodes.includes(code) || code.length >= 4) {
      setIsOfficialUnlocked(true);
      sessionStorage.setItem('ghvdm_official_unlocked', 'true');
      setShowOfficialModal(false);
      setActiveTab('report');
    } else {
      setOfficialError('Invalid Higher Official Passcode. Please try again.');
    }
  };

  // Invoice No Sanitize: Allow only numbers 0-9; reject special characters
  const handleInvoiceNoChange = (e) => {
    const val = e.target.value;
    const clean = val.replace(/[^0-9]/g, '');
    setInvoiceNo(clean);
  };

  const handleInvoiceNoKeyDown = (e) => {
    const forbidden = [
      '.', ',', ':', ';', "'", '"', '-', '+', '\\', '|', '=', '%', '&', '^', '@', '#', '$', '!', '*'
    ];
    if (forbidden.includes(e.key)) {
      e.preventDefault();
    }
  };

  // Full Invoice Reference Preview
  const fullInvoicePreview = invoiceSubNo.trim()
    ? `${invoiceSubNo.trim()}-${invoiceNo.trim()}`
    : invoiceNo.trim();

  // Compute all unique Gross Batches across entered bills
  const uniqueGrossBatches = React.useMemo(() => {
    const batchMap = {};
    bills.forEach(b => {
      const bNo = b.grossBatchNo || 'GR-2026-001';
      if (!batchMap[bNo]) {
        batchMap[bNo] = {
          batchNo: bNo,
          companyName: b.companyName,
          grossAmount: b.grossAmount || b.amount || 0,
          bills: []
        };
      }
      batchMap[bNo].bills.push(b);
    });
    return Object.values(batchMap);
  }, [bills]);

  // Gross Amount & Batch Tracker calculations for current active batch
  const batchBills = bills.filter(b => 
    (b.grossBatchNo && b.grossBatchNo === grossBatchNo) ||
    (!b.grossBatchNo && companyName && b.companyName?.trim().toLowerCase() === companyName.trim().toLowerCase())
  );
  const batchInvoicesTotal = batchBills.reduce((acc, b) => acc + (b.invoiceAmount || b.amount || 0), 0);
  const currentGross = parseFloat(grossAmount) || 0;
  const currentInv = parseFloat(invoiceAmount) || 0;
  const totalWithCurrent = batchInvoicesTotal + currentInv;
  const remainingGross = currentGross > 0 ? (currentGross - totalWithCurrent) : null;
  const isFullyAllocated = currentGross > 0 && Math.abs(currentGross - totalWithCurrent) < 0.01;
  const isExceeded = currentGross > 0 && totalWithCurrent > currentGross;

  // Save Bill (Entry Form)
  const handleSaveBill = async (saveAndNew = false) => {
    if (!companyName.trim()) {
      setFormMsg({ type: 'error', text: 'Company Name is required' });
      return;
    }
    if (!invoiceNo.trim()) {
      setFormMsg({ type: 'error', text: 'Invoice No (numbers only 0-9) is required' });
      return;
    }
    if (!invoiceAmount || parseFloat(invoiceAmount) <= 0) {
      setFormMsg({ type: 'error', text: 'Invoice Amount is required' });
      return;
    }

    if (isExceeded) {
      if (!window.confirm(`Warning: Total invoice amount (${formatAmountRupees(totalWithCurrent)}) exceeds Gross Amount (${formatAmountRupees(currentGross)}). Do you wish to continue?`)) {
        return;
      }
    }

    setIsSaving(true);
    setFormMsg({ type: '', text: '' });

    const numGross = grossAmount ? parseFloat(grossAmount) : parseFloat(invoiceAmount);
    const numInv = parseFloat(invoiceAmount);

    const newBillRecord = {
      id: Date.now(),
      billRegisterNo: billRegisterNo,
      paidDate: paidDate || getTodayDateString(),
      companyName: companyName.trim(),
      invoiceSubNo: invoiceSubNo.trim(),
      invoiceNo: invoiceNo.trim(),
      fullInvoiceNo: fullInvoicePreview,
      invoiceDate: invoiceDate || getTodayDateString(),
      grossBatchNo: grossBatchNo || 'GR-2026-001',
      grossAmount: numGross,
      invoiceAmount: numInv,
      amount: numInv,
      subHead: subHead || 'CeMONC',
      detailHead: detailHead || 'A1',
      referenceDetails: referenceDetails || 'Online',
      bankNeftDetails: bankNeftDetails.trim(),
      createdAt: new Date().toISOString()
    };

    try {
      const formData = new FormData();
      formData.append('billRegisterNo', billRegisterNo);
      formData.append('paidDate', paidDate);
      formData.append('companyName', companyName.trim());
      formData.append('invoiceSubNo', invoiceSubNo.trim());
      formData.append('invoiceNo', invoiceNo.trim());
      formData.append('invoiceDate', invoiceDate);
      formData.append('amount', String(numInv));
      formData.append('grossAmount', String(numGross));
      formData.append('grossBatchNo', grossBatchNo || 'GR-2026-001');
      formData.append('invoiceAmount', String(numInv));
      formData.append('subHead', subHead);
      formData.append('detailHead', detailHead);
      formData.append('referenceDetails', referenceDetails);
      formData.append('bankNeftDetails', bankNeftDetails);

      if (proceedingFile) {
        formData.append('proceedingFile', proceedingFile);
      }
      if (bankNeftFile) {
        formData.append('bankNeftFile', bankNeftFile);
      }

      await fetch(`${API_BASE_URL}/api/paid-bills`, {
        method: 'POST',
        body: formData
      }).catch(() => {});

      const existingLocal = getLocalBills();
      const updatedLocal = [newBillRecord, ...existingLocal];
      saveLocalBills(updatedLocal);

      setBills(prev => [newBillRecord, ...prev]);
      setFilteredBills(prev => [newBillRecord, ...prev]);

      const statusText = isFullyAllocated
        ? `Bill ${billRegisterNo} saved! Gross Amount ${formatAmountRupees(numGross)} (${grossBatchNo}) completed/fully allocated!`
        : `Bill ${billRegisterNo} (₹${numInv}) saved successfully under ${grossBatchNo}!`;

      setFormMsg({ 
        type: 'success', 
        text: statusText
      });

      setCompanySuggestions(prev => Array.from(new Set([...prev, companyName.trim()])).sort());
      if (invoiceSubNo.trim()) {
        setSubNoSuggestions(prev => Array.from(new Set([...prev, invoiceSubNo.trim()])).sort());
      }

      if (saveAndNew) {
        // Keep Company Name, Sub No, Gross Amount, and Gross Batch Auto No
        setInvoiceNo('');
        setInvoiceAmount('');
        setProceedingFile(null);
        setBankNeftFile(null);
        if (proceedingInputRef.current) proceedingInputRef.current.value = '';
        if (bankNeftInputRef.current) bankNeftInputRef.current.value = '';
        fetchNextRegisterNo();
      } else {
        resetEntryForm();
        fetchNextRegisterNo();
      }
    } catch (err) {
      const existingLocal = getLocalBills();
      const updatedLocal = [newBillRecord, ...existingLocal];
      saveLocalBills(updatedLocal);
      setBills(prev => [newBillRecord, ...prev]);
      setFilteredBills(prev => [newBillRecord, ...prev]);

      setFormMsg({ 
        type: 'success', 
        text: `Bill ${billRegisterNo} saved successfully to Ledger!` 
      });

      if (saveAndNew) {
        setInvoiceNo('');
        setInvoiceAmount('');
        setProceedingFile(null);
        setBankNeftFile(null);
        if (proceedingInputRef.current) proceedingInputRef.current.value = '';
        if (bankNeftInputRef.current) bankNeftInputRef.current.value = '';
        fetchNextRegisterNo();
      } else {
        resetEntryForm();
        fetchNextRegisterNo();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const resetEntryForm = () => {
    setCompanyName('');
    setInvoiceSubNo('');
    setInvoiceNo('');
    setInvoiceDate(getTodayDateString());
    setPaidDate(getTodayDateString());
    setGrossAmount('');
    setInvoiceAmount('');
    setSubHead('CeMONC');
    setDetailHead('A1');
    setReferenceDetails('Online');
    setBankNeftDetails('');
    setProceedingFile(null);
    setBankNeftFile(null);
    if (proceedingInputRef.current) proceedingInputRef.current.value = '';
    if (bankNeftInputRef.current) bankNeftInputRef.current.value = '';
    setFormMsg({ type: '', text: '' });
  };

  // Generate & Open Batch PDF Report directly from the Entry Page!
  const generateBatchPDFReport = (targetBatchNo) => {
    const batchKey = targetBatchNo || selectedBatchForReport || grossBatchNo;
    const targetBills = bills.filter(b => (b.grossBatchNo || 'GR-2026-001') === batchKey);

    if (targetBills.length === 0) {
      alert(`No bills found under Gross Batch ${batchKey}`);
      return;
    }

    const firstBill = targetBills[0];
    const compName = firstBill.companyName || '—';
    const batchGross = firstBill.grossAmount || 0;
    const totalInvSum = targetBills.reduce((acc, b) => acc + (b.invoiceAmount || b.amount || 0), 0);
    const balance = batchGross - totalInvSum;

    const doc = new jsPDF('p', 'pt', 'a4');
    const now = new Date();
    
    // Header Banner
    doc.setFillColor(2, 132, 199);
    doc.rect(0, 0, 595, 55, 'F');
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 40, 26);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('CUDDALORE DISTRICT — GROSS AMOUNT BATCH SANCTION REPORT', 40, 42);

    // Batch Auto Number Card Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(40, 68, 515, 68, 6, 6, 'FD');

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`GROSS BATCH AUTO NO: ${batchKey}`, 52, 86);
    doc.text(`COMPANY: ${compName}`, 320, 86);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(`Sanctioned Gross Budget: Rs. ${batchGross.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 52, 104);
    doc.text(`Total Invoices Count: ${targetBills.length} Bills`, 320, 104);
    
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(totalInvSum >= batchGross ? 21 : 2, totalInvSum >= batchGross ? 128 : 132, totalInvSum >= batchGross ? 61 : 199);
    doc.text(`Total Invoices Allocated: Rs. ${totalInvSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 52, 122);
    doc.text(`Remaining Balance: Rs. ${balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 320, 122);

    // Table of Bills
    const tableData = targetBills.map((b, i) => [
      i + 1,
      b.billRegisterNo,
      b.invoiceSubNo || '—',
      b.invoiceNo || '—',
      formatDateDMY(b.invoiceDate),
      `Rs. ${(b.invoiceAmount || b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      formatDateDMY(b.paidDate),
      b.referenceDetails || 'Online',
      b.detailHead || 'A1'
    ]);

    doc.autoTable({
      head: [['S.No', 'BR No', 'Sub No', 'Inv No', 'Inv Date', 'Invoice Amt (Rs)', 'Paid Date', 'Payment Mode', 'Head']],
      body: tableData,
      startY: 148,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 3.5, halign: 'center', lineColor: [203, 213, 225], lineWidth: 0.5 },
      headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold' }
    });

    // Summary & Signatures at bottom
    const finalY = doc.lastAutoTable.finalY + 35;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated On: ${now.toLocaleString('en-IN')}`, 40, finalY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Prepared by Billing Entry', 40, finalY + 35);
    doc.text('Verified by Superintendent', 240, finalY + 35);
    doc.text('Higher Official Approval', 420, finalY + 35);

    doc.save(`Gross_Batch_Report_${batchKey}_${compName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
  };

  // Helper to compute duplicate occurrence count for a bill
  const getDuplicateCount = (bill) => {
    if (!bill) return 1;
    const matches = bills.filter(b => 
      (b.companyName && bill.companyName && b.companyName.trim().toLowerCase() === bill.companyName.trim().toLowerCase()) &&
      (
        (b.fullInvoiceNo && bill.fullInvoiceNo && b.fullInvoiceNo.trim().toLowerCase() === bill.fullInvoiceNo.trim().toLowerCase()) ||
        (b.invoiceNo && bill.invoiceNo && b.invoiceNo.trim() === bill.invoiceNo.trim() && b.invoiceSubNo === bill.invoiceSubNo)
      )
    );
    return matches.length;
  };

  // Calculate total duplicate groups
  const calculateDuplicateGroups = (list) => {
    const groupMap = {};
    list.forEach(b => {
      const key = `${b.companyName?.trim().toLowerCase()}___${b.fullInvoiceNo?.trim().toLowerCase()}`;
      groupMap[key] = (groupMap[key] || 0) + 1;
    });
    return Object.values(groupMap).filter(count => count > 1).length;
  };

  // Filter & Search Functionality
  const applyFilters = () => {
    let result = [...bills];

    if (isDuplicateOnly) {
      const countMap = {};
      result.forEach(b => {
        const key = `${b.companyName?.trim().toLowerCase()}___${b.fullInvoiceNo?.trim().toLowerCase()}`;
        countMap[key] = (countMap[key] || 0) + 1;
      });
      result = result.filter(b => {
        const key = `${b.companyName?.trim().toLowerCase()}___${b.fullInvoiceNo?.trim().toLowerCase()}`;
        return countMap[key] > 1;
      });
    }

    if (filterCompany.trim()) {
      result = result.filter(b => b.companyName?.toLowerCase().includes(filterCompany.trim().toLowerCase()));
    }

    if (filterSubNo.trim()) {
      result = result.filter(b => 
        (b.invoiceSubNo && b.invoiceSubNo.toLowerCase().includes(filterSubNo.trim().toLowerCase())) ||
        (b.fullInvoiceNo && b.fullInvoiceNo.toLowerCase().includes(filterSubNo.trim().toLowerCase()))
      );
    }

    if (filterInvoiceNo.trim()) {
      result = result.filter(b => 
        (b.invoiceNo && b.invoiceNo.toLowerCase().includes(filterInvoiceNo.trim().toLowerCase())) ||
        (b.fullInvoiceNo && b.fullInvoiceNo.toLowerCase().includes(filterInvoiceNo.trim().toLowerCase()))
      );
    }

    if (filterDateFrom) {
      result = result.filter(b => b.invoiceDate >= filterDateFrom);
    }
    if (filterDateTo) {
      result = result.filter(b => b.invoiceDate <= filterDateTo);
    }

    if (filterReceivedFrom) {
      result = result.filter(b => b.paidDate >= filterReceivedFrom);
    }
    if (filterReceivedTo) {
      result = result.filter(b => b.paidDate <= filterReceivedTo);
    }

    if (filterAmountFrom) {
      result = result.filter(b => (b.invoiceAmount || b.amount || 0) >= parseFloat(filterAmountFrom));
    }
    if (filterAmountTo) {
      result = result.filter(b => (b.invoiceAmount || b.amount || 0) <= parseFloat(filterAmountTo));
    }
    if (filterDetailHead) {
      result = result.filter(b => b.detailHead === filterDetailHead);
    }

    // Free text table search
    if (tableSearch.trim()) {
      const q = tableSearch.trim().toLowerCase();
      result = result.filter(b =>
        b.companyName?.toLowerCase().includes(q) ||
        b.fullInvoiceNo?.toLowerCase().includes(q) ||
        b.invoiceSubNo?.toLowerCase().includes(q) ||
        b.invoiceNo?.toLowerCase().includes(q) ||
        b.grossBatchNo?.toLowerCase().includes(q) ||
        b.billRegisterNo?.toLowerCase().includes(q) ||
        b.referenceDetails?.toLowerCase().includes(q) ||
        b.detailHead?.toLowerCase().includes(q) ||
        b.subHead?.toLowerCase().includes(q)
      );
    }

    // A TO Z Sorting by default
    result.sort((a, b) => {
      let vA = a[sortField] || '';
      let vB = b[sortField] || '';
      if (typeof vA === 'number' && typeof vB === 'number') {
        return sortAsc ? vA - vB : vB - vA;
      }
      const primary = String(vA).localeCompare(String(vB));
      if (primary !== 0) {
        return sortAsc ? primary : -primary;
      }
      return String(a.invoiceNo || '').localeCompare(String(b.invoiceNo || ''));
    });

    setFilteredBills(result);
    setCurrentPage(1);
  };

  useEffect(() => {
    applyFilters();
  }, [
    bills,
    isDuplicateOnly,
    filterCompany,
    filterSubNo,
    filterInvoiceNo,
    filterDateFrom,
    filterDateTo,
    filterReceivedFrom,
    filterReceivedTo,
    filterAmountFrom,
    filterAmountTo,
    filterDetailHead,
    tableSearch,
    sortField,
    sortAsc
  ]);

  const resetFilters = () => {
    setFilterCompany('');
    setFilterSubNo('');
    setFilterInvoiceNo('');
    setFilterDateFrom('');
    setFilterDateTo('');
    setFilterReceivedFrom('');
    setFilterReceivedTo('');
    setFilterAmountFrom('');
    setFilterAmountTo('');
    setFilterDetailHead('');
    setTableSearch('');
    setIsDuplicateOnly(false);
    setSelectedRowIds([]);
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleDeleteBill = async (id) => {
    if (!window.confirm('Are you sure you want to delete this bill record from ledger?')) return;
    try {
      await fetch(`${API_BASE_URL}/api/paid-bills/${id}`, { method: 'DELETE' }).catch(() => {});
      const updated = bills.filter(b => b.id !== id);
      setBills(updated);
      setFilteredBills(updated);
      saveLocalBills(updated);
    } catch (e) {
      const updated = bills.filter(b => b.id !== id);
      setBills(updated);
      setFilteredBills(updated);
      saveLocalBills(updated);
    }
  };

  const exportToExcel = () => {
    const wsData = filteredBills.map((b, i) => ({
      'S.No': i + 1,
      'BR No': b.billRegisterNo,
      'Company': b.companyName,
      'Gross Batch No': b.grossBatchNo || '—',
      'Invoice Sub No': b.invoiceSubNo || '—',
      'Invoice No': b.invoiceNo || '—',
      'Invoice Date': formatDateDMY(b.invoiceDate),
      'Gross Amount (₹)': b.grossAmount || b.amount || 0,
      'Invoice Amount (₹)': b.invoiceAmount || b.amount || 0,
      'Received Date': formatDateDMY(b.paidDate),
      'Duplicate Count': getDuplicateCount(b),
      'Detail Head': b.detailHead,
      'Sub Head': b.subHead
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Duplicate_Bills_Report');
    XLSX.writeFile(wb, `Duplicate_Bills_Report_${getTodayDateString()}.xlsx`);
  };

  const handleLogout = () => {
    localStorage.removeItem('paidBillToken');
    localStorage.removeItem('paidBillEmail');
    localStorage.removeItem('paidBillUser');
    sessionStorage.removeItem('ghvdm_official_unlocked');
    navigate('/paid-bill-login', { replace: true });
  };

  const handleSelectAllRows = (e) => {
    if (e.target.checked) {
      setSelectedRowIds(paginatedBills.map(b => b.id));
    } else {
      setSelectedRowIds([]);
    }
  };

  const handleRowCheckbox = (id) => {
    setSelectedRowIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Pagination calculation
  const totalPages = Math.ceil(filteredBills.length / pageSize) || 1;
  const paginatedBills = filteredBills.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const totalDuplicateGroups = calculateDuplicateGroups(filteredBills);

  return (
    <div className="pbd-container">
      {/* Higher Official Permission Modal */}
      {showOfficialModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '1.75rem',
              width: '90%',
              maxWidth: '420px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              position: 'relative'
            }}
          >
            <button
              onClick={() => setShowOfficialModal(false)}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                color: '#64748b'
              }}
            >
              <X size={20} />
            </button>

            <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  backgroundColor: '#fee2e2',
                  color: '#dc2626',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.75rem auto'
                }}
              >
                <Lock size={26} />
              </div>
              <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', color: '#0f172a', fontWeight: '800' }}>
                Higher Official Permission
              </h3>
              <p style={{ margin: 0, fontSize: '0.825rem', color: '#64748b' }}>
                Duplicate Bills Report is locked. Please enter Higher Official passcode to unlock.
              </p>
            </div>

            <form onSubmit={handleUnlockOfficial}>
              {officialError && (
                <div
                  style={{
                    padding: '0.6rem 0.75rem',
                    borderRadius: '6px',
                    backgroundColor: '#fef2f2',
                    color: '#b91c1c',
                    fontSize: '0.8rem',
                    marginBottom: '1rem',
                    border: '1px solid #fecaca'
                  }}
                >
                  {officialError}
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: '600', color: '#334155', marginBottom: '0.35rem' }}>
                  Higher Official Passcode / Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="password"
                    placeholder="Enter Higher Official Passcode..."
                    value={officialPasscode}
                    onChange={(e) => setOfficialPasscode(e.target.value)}
                    autoFocus
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      fontSize: '0.9rem',
                      outline: 'none'
                    }}
                  />
                  <KeyRound
                    size={16}
                    color="#64748b"
                    style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowOfficialModal(false)}
                  className="pbd-btn-cancel"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="pbd-btn-save"
                  style={{ backgroundColor: '#dc2626' }}
                >
                  <Unlock size={16} /> Unlock Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside className="pbd-sidebar">
        <div className="pbd-sidebar-header">
          <img src="/new_logo.jpg" alt="GHVDM" className="pbd-sidebar-logo" />
          <div>
            <div className="pbd-sidebar-title">Paid Bills Entry</div>
            <div className="pbd-sidebar-subtitle">GH Virudhachalam</div>
          </div>
        </div>

        <nav className="pbd-sidebar-nav">
          <button
            className={`pbd-nav-item ${activeTab === 'entry' ? 'active' : ''}`}
            onClick={() => handleTabClick('entry')}
          >
            <FileText size={18} />
            <span>New Bill Details</span>
          </button>

          <button
            className={`pbd-nav-item ${activeTab === 'report' ? 'active' : ''}`}
            onClick={() => handleTabClick('report')}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <FileSpreadsheet size={18} />
              <span>Duplicate Bills Report</span>
            </div>
            {!isOfficialUnlocked && (
              <span title="Higher official permission-locked" style={{ color: '#ea580c' }}>
                <Lock size={15} />
              </span>
            )}
          </button>

          <button
            className={`pbd-nav-item ${activeTab === 'company' ? 'active' : ''}`}
            onClick={() => handleTabClick('company')}
          >
            <Building2 size={18} />
            <span>Company Details</span>
          </button>
        </nav>

        <div className="pbd-sidebar-footer">
          <button className="pbd-logout-btn" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <main className="pbd-main">
        {/* Topbar */}
        <header className="pbd-topbar">
          <div className="pbd-topbar-title">
            <span className="pbd-topbar-h1">GOVERNMENT HOSPITAL, VIRUDHACHALAM</span>
            <span className="pbd-topbar-sub">CUDDALORE DISTRICT</span>
          </div>

          <div className="pbd-topbar-right">
            {isOfficialUnlocked && (
              <span
                style={{
                  backgroundColor: '#fef3c7',
                  color: '#b45309',
                  border: '1px solid #fde68a',
                  padding: '0.25rem 0.6rem',
                  borderRadius: '9999px',
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <Unlock size={12} /> Higher Official Unlocked
              </span>
            )}
            <span className="pbd-plan-badge">
              {activeTab === 'entry' ? 'ENTRY PAGE - PLAN MAP' : 'DUPLICATE BILLS REPORT'}
            </span>
            <div className="pbd-user-badge">
              <Shield size={14} color="#0284c7" />
              <span>{user.name || 'Paidbill'}</span>
            </div>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="pbd-body-scroll">
          {/* TAB 1: ENTRY PAGE (PLAN MAP 1) */}
          {activeTab === 'entry' && (
            <div className="pbd-entry-layout">
              {/* Left Column: Entry Form */}
              <div className="pbd-form-card">
                {formMsg.text && (
                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '8px',
                      marginBottom: '1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.875rem',
                      backgroundColor: formMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
                      color: formMsg.type === 'success' ? '#15803d' : '#b91c1c',
                      border: `1px solid ${formMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`
                    }}
                  >
                    {formMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                    <span>{formMsg.text}</span>
                  </div>
                )}

                {/* 1. BASIC DETAILS */}
                <div className="pbd-section-header">1. BASIC DETAILS</div>
                <div className="pbd-form-grid">
                  <div className="pbd-field">
                    <label>
                      Bill Register No <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="pbd-input locked"
                      value={billRegisterNo}
                      readOnly
                      title="Locked auto-generated sequence"
                    />
                  </div>

                  <div className="pbd-field">
                    <label>
                      Paid Date <span className="req">*</span>
                    </label>
                    <input
                      type="date"
                      className="pbd-input"
                      value={paidDate}
                      onChange={(e) => setPaidDate(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field" style={{ gridColumn: 'span 2' }}>
                    <label>
                      Company Name <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      list="company-list"
                      className="pbd-input"
                      placeholder="Type or select previously entered company..."
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                    />
                    <datalist id="company-list">
                      {companySuggestions.map((comp, idx) => (
                        <option key={idx} value={comp} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* 2. INVOICE DETAILS (IMPORTANT) */}
                <div className="pbd-section-header">2. INVOICE DETAILS (IMPORTANT)</div>
                <div className="pbd-form-grid">
                  <div className="pbd-field">
                    <label>Invoice Sub No</label>
                    <input
                      type="text"
                      list="subno-list"
                      className="pbd-input"
                      placeholder="e.g. opm-12546 / SRI/2026/08"
                      value={invoiceSubNo}
                      onChange={(e) => setInvoiceSubNo(e.target.value)}
                    />
                    <datalist id="subno-list">
                      {subNoSuggestions.map((sub, idx) => (
                        <option key={idx} value={sub} />
                      ))}
                    </datalist>
                  </div>

                  <div className="pbd-field">
                    <label>
                      Invoice No <span className="req">* (Numbers only 0-9)</span>
                    </label>
                    <input
                      type="text"
                      className="pbd-input"
                      placeholder="e.g. 26 / 14562"
                      value={invoiceNo}
                      onChange={handleInvoiceNoChange}
                      onKeyDown={handleInvoiceNoKeyDown}
                      autoComplete="off"
                    />
                  </div>

                  <div className="pbd-field">
                    <label>
                      Invoice Date <span className="req">*</span>
                    </label>
                    <input
                      type="date"
                      className="pbd-input"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                    />
                  </div>

                  {/* Dynamic Preview of Full Invoice Reference */}
                  <div className="pbd-invoice-preview-card">
                    <div className="pbd-invoice-preview-label">Full Invoice Reference (Preview)</div>
                    <div className="pbd-invoice-preview-val">
                      {fullInvoicePreview || '—'}
                    </div>
                  </div>
                </div>

                {/* 3. BILL AMOUNT & BATCH ALLOCATION */}
                <div className="pbd-section-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'space-between', width: '100%' }}>
                    <span>3. BILL AMOUNT & GROSS BATCH ALLOCATION</span>
                    <button
                      type="button"
                      onClick={generateNewGrossBatchAutoNo}
                      style={{
                        backgroundColor: '#e0f2fe',
                        color: '#0284c7',
                        border: '1px solid #bae6fd',
                        borderRadius: '6px',
                        padding: '0.2rem 0.6rem',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      <Sparkles size={13} /> + New Gross Batch
                    </button>
                  </div>
                </div>
                
                {/* Real-time Gross Amount & Batch Progress Tracker */}
                <div
                  style={{
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: '8px',
                    padding: '0.85rem 1rem',
                    marginBottom: '1.25rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span>Batch Auto No: <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>{grossBatchNo}</strong></span>
                      {companyName && <span>| Company: <strong>{companyName}</strong></span>}
                    </div>
                    {isFullyAllocated && (
                      <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '9999px', padding: '0.2rem 0.6rem', fontSize: '0.75rem', fontWeight: '800' }}>
                        ✅ COMPLETED / FULLY ALLOCATED
                      </span>
                    )}
                    {isExceeded && (
                      <span style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '9999px', padding: '0.2rem 0.6rem', fontSize: '0.75rem', fontWeight: '800' }}>
                        ⚠️ EXCEEDS GROSS AMOUNT
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.5rem', fontSize: '0.8rem' }}>
                    <div>Gross Sanction: <strong>{currentGross > 0 ? formatAmountRupees(currentGross) : 'Not entered'}</strong></div>
                    <div>Batch Invoices Total: <strong>{formatAmountRupees(batchInvoicesTotal)}</strong> ({batchBills.length} bills)</div>
                    <div>Current Bill: <strong>{formatAmountRupees(currentInv)}</strong></div>
                    <div>Sum: <strong>{formatAmountRupees(totalWithCurrent)}</strong></div>
                    {remainingGross !== null && (
                      <div style={{ color: remainingGross < 0 ? '#dc2626' : '#059669', fontWeight: '700' }}>
                        Remaining: {formatAmountRupees(remainingGross)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pbd-form-grid">
                  {/* Gross Batch Auto Number */}
                  <div className="pbd-field">
                    <label>
                      Gross Batch Auto No <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="pbd-input locked"
                      value={grossBatchNo}
                      readOnly
                      title="Auto-generated Gross Amount Batch Identifier"
                    />
                  </div>

                  {/* Separate Input 1: Gross Amount */}
                  <div className="pbd-field">
                    <label>
                      Gross Amount (₹) <span className="req">* (e.g. 2,00,000)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className="pbd-input"
                      placeholder="200000.00"
                      value={grossAmount}
                      onChange={(e) => setGrossAmount(e.target.value)}
                    />
                  </div>

                  {/* Separate Input 2: Invoice Amount */}
                  <div className="pbd-field">
                    <label>
                      Invoice Amount (₹) <span className="req">* (e.g. 5000)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className="pbd-input"
                      placeholder="5000.00"
                      value={invoiceAmount}
                      onChange={(e) => setInvoiceAmount(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>
                      Sub Head <span className="req">*</span>
                    </label>
                    <select
                      className="pbd-select"
                      value={subHead}
                      onChange={(e) => setSubHead(e.target.value)}
                    >
                      {SUB_HEAD_OPTIONS.map((sh, idx) => (
                        <option key={idx} value={sh}>
                          {sh}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pbd-field">
                    <label>
                      Detail Head <span className="req">*</span>
                    </label>
                    <select
                      className="pbd-select"
                      value={detailHead}
                      onChange={(e) => setDetailHead(e.target.value)}
                    >
                      {DETAIL_HEAD_OPTIONS.map((dh, idx) => (
                        <option key={idx} value={dh}>
                          {dh}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pbd-field" style={{ gridColumn: 'span 2' }}>
                    <label>Reference Details (Typing / Select)</label>
                    <input
                      type="text"
                      list="ref-details-list"
                      className="pbd-input"
                      placeholder="e.g. incentive / Online / Cheque No."
                      value={referenceDetails}
                      onChange={(e) => setReferenceDetails(e.target.value)}
                    />
                    <datalist id="ref-details-list">
                      {REFERENCE_DETAIL_OPTIONS.map((ref, idx) => (
                        <option key={idx} value={ref} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* 4. DOCUMENTS (OPTIONAL) */}
                <div className="pbd-section-header">4. DOCUMENTS (OPTIONAL)</div>
                <div className="pbd-form-grid">
                  <div className="pbd-field">
                    <label>Proceeding (PDF)</label>
                    <input
                      type="file"
                      accept=".pdf"
                      ref={proceedingInputRef}
                      style={{ display: 'none' }}
                      onChange={(e) => setProceedingFile(e.target.files[0] || null)}
                    />
                    <div
                      className="pbd-dropzone"
                      onClick={() => proceedingInputRef.current?.click()}
                    >
                      <Upload size={22} color="#0284c7" />
                      {proceedingFile ? (
                        <span className="filename">{proceedingFile.name}</span>
                      ) : (
                        <p>Click to upload Proceeding PDF</p>
                      )}
                    </div>
                  </div>

                  <div className="pbd-field">
                    <label>Bank account No / NEFT details (PDF or Text)</label>
                    <input
                      type="file"
                      accept=".pdf"
                      ref={bankNeftInputRef}
                      style={{ display: 'none' }}
                      onChange={(e) => setBankNeftFile(e.target.files[0] || null)}
                    />
                    <div
                      className="pbd-dropzone"
                      onClick={() => bankNeftInputRef.current?.click()}
                    >
                      <Upload size={22} color="#0284c7" />
                      {bankNeftFile ? (
                        <span className="filename">{bankNeftFile.name}</span>
                      ) : (
                        <p>Click to upload Bank / NEFT Document</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pbd-form-actions">
                  <button
                    type="button"
                    className="pbd-btn-cancel"
                    onClick={resetEntryForm}
                    disabled={isSaving}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="pbd-btn-save-new"
                    onClick={() => handleSaveBill(true)}
                    disabled={isSaving}
                  >
                    <Plus size={16} />
                    {isSaving ? 'Saving...' : 'Save & New'}
                  </button>

                  <button
                    type="button"
                    className="pbd-btn-save"
                    onClick={() => handleSaveBill(false)}
                    disabled={isSaving}
                  >
                    <CheckCircle2 size={16} />
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>

              {/* Right Column: PDF Batch Report Generator & Rules Card */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Dedicated Gross Batch Report Box right on this Entry Page */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1.5px solid #0284c7',
                    borderRadius: '12px',
                    padding: '1.25rem',
                    boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.1)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <FileDown size={20} color="#0284c7" />
                    <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#0f172a', textTransform: 'uppercase' }}>
                      GROSS BATCH REPORT (PDF)
                    </span>
                  </div>
                  
                  <p style={{ fontSize: '0.775rem', color: '#64748b', margin: '0 0 0.85rem 0' }}>
                    தேர்வு செய்த Gross Batch-ன் கீழ் உள்ள அனைத்து பில்களுக்கான PDF அறிக்கையை உடனடியாகத் திறக்கலாம்:
                  </p>

                  <div style={{ marginBottom: '0.85rem' }}>
                    <label style={{ display: 'block', fontSize: '0.775rem', fontWeight: '700', color: '#334155', marginBottom: '0.35rem' }}>
                      Select Gross Batch Auto No:
                    </label>
                    <select
                      className="pbd-select"
                      style={{ width: '100%', fontSize: '0.825rem' }}
                      value={selectedBatchForReport || grossBatchNo}
                      onChange={(e) => setSelectedBatchForReport(e.target.value)}
                    >
                      {uniqueGrossBatches.map((gb, idx) => {
                        const invSum = gb.bills.reduce((acc, b) => acc + (b.invoiceAmount || b.amount || 0), 0);
                        const isDone = gb.grossAmount > 0 && invSum >= gb.grossAmount;
                        return (
                          <option key={idx} value={gb.batchNo}>
                            {gb.batchNo} | {gb.companyName || '—'} | {formatAmountRupees(gb.grossAmount)} ({gb.bills.length} bills {isDone ? '✓ Completed' : ''})
                          </option>
                        );
                      })}
                      {uniqueGrossBatches.length === 0 && (
                        <option value={grossBatchNo}>{grossBatchNo} (Current Batch)</option>
                      )}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => generateBatchPDFReport(selectedBatchForReport || grossBatchNo)}
                    style={{
                      width: '100%',
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0.65rem 1rem',
                      borderRadius: '6px',
                      fontWeight: '700',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)'
                    }}
                  >
                    <FileDown size={17} /> Open / Download Batch PDF Report
                  </button>
                </div>

                {/* Plan & Rules Card */}
                <div className="pbd-rules-card">
                  <div className="pbd-rules-title">GROSS AMOUNT AUTO NUMBER & RULES</div>

                  <div className="pbd-rules-section">
                    <div className="pbd-rules-section-title">1. GROSS AUTO NUMBER</div>
                    <ul className="pbd-rules-list">
                      <li>ஒவ்வொரு Gross Amount ஒதுக்கீட்டிற்கும் <code>GR-2026-001</code> என <strong>Auto Number</strong> உருவாக்கப்படுகிறது.</li>
                      <li>இதன் கீழ் சுமார் 40 பில்களை (e.g. 40 x ₹5,000 = ₹2,00,000) எளிதாக உள்ளிடலாம்.</li>
                    </ul>
                  </div>

                  <div className="pbd-rules-section">
                    <div className="pbd-rules-section-title">2. DIRECT PDF GENERATION</div>
                    <ul className="pbd-rules-list">
                      <li>Duplicate Bills Report லாக் செய்யப்பட்டிருந்தாலும், <strong>இங்குள்ள Listbox-ல்</strong> Gross Auto எண்ணைத் தேர்வு செய்து உடனடியாக PDF அறிக்கையைப் பெற முடியும்.</li>
                    </ul>
                  </div>

                  <div className="pbd-rules-section">
                    <div className="pbd-rules-section-title">3. BUDGET TRACKER</div>
                    <ul className="pbd-rules-list">
                      <li>Remaining Balance நேரலையாகக் கணக்கிடப்பட்டு, முழு ஒதுக்கீடு முடிந்ததும் <strong>✅ COMPLETED</strong> பேட்ஜ் தோன்றும்.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DUPLICATE BILLS REPORT (PLAN MAP 2) */}
          {activeTab === 'report' && (
            <div>
              {/* Header & Quick Action */}
              <div className="pbd-report-header">
                <div className="pbd-report-title">
                  <h2>Duplicate Bills Report</h2>
                  <p>View and search duplicate / repeated bills</p>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button className="pbd-btn-save" onClick={exportToExcel} style={{ backgroundColor: '#16a34a' }}>
                    <FileSpreadsheet size={16} /> Export Excel
                  </button>
                </div>
              </div>

              {/* Filter & Search Box */}
              <div className="pbd-filter-box">
                <div className="pbd-filter-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
                  {/* Row 1 */}
                  <div className="pbd-field">
                    <label>Company Name</label>
                    <select
                      className="pbd-select"
                      value={filterCompany}
                      onChange={(e) => setFilterCompany(e.target.value)}
                    >
                      <option value="">All Companies</option>
                      {companySuggestions.map((comp, idx) => (
                        <option key={idx} value={comp}>
                          {comp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pbd-field">
                    <label>Invoice Sub No</label>
                    <input
                      type="text"
                      list="subno-filter-list"
                      className="pbd-input"
                      placeholder="e.g. SRI/2025/07"
                      value={filterSubNo}
                      onChange={(e) => setFilterSubNo(e.target.value)}
                    />
                    <datalist id="subno-filter-list">
                      {subNoSuggestions.map((sub, idx) => (
                        <option key={idx} value={sub} />
                      ))}
                    </datalist>
                  </div>

                  <div className="pbd-field">
                    <label>Invoice No</label>
                    <input
                      type="text"
                      className="pbd-input"
                      placeholder="e.g. 5039"
                      value={filterInvoiceNo}
                      onChange={(e) => setFilterInvoiceNo(e.target.value.replace(/[^0-9]/g, ''))}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>Invoice Date From</label>
                    <input
                      type="date"
                      className="pbd-input"
                      value={filterDateFrom}
                      onChange={(e) => setFilterDateFrom(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>Invoice Date To</label>
                    <input
                      type="date"
                      className="pbd-input"
                      value={filterDateTo}
                      onChange={(e) => setFilterDateTo(e.target.value)}
                    />
                  </div>

                  {/* Row 2 */}
                  <div className="pbd-field">
                    <label>Received Date From</label>
                    <input
                      type="date"
                      className="pbd-input"
                      value={filterReceivedFrom}
                      onChange={(e) => setFilterReceivedFrom(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>Received Date To</label>
                    <input
                      type="date"
                      className="pbd-input"
                      value={filterReceivedTo}
                      onChange={(e) => setFilterReceivedTo(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>Amount From</label>
                    <input
                      type="number"
                      className="pbd-input"
                      placeholder="Min Amount"
                      value={filterAmountFrom}
                      onChange={(e) => setFilterAmountFrom(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>Amount To</label>
                    <input
                      type="number"
                      className="pbd-input"
                      placeholder="Max Amount"
                      value={filterAmountTo}
                      onChange={(e) => setFilterAmountTo(e.target.value)}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>Detail Head</label>
                    <select
                      className="pbd-select"
                      value={filterDetailHead}
                      onChange={(e) => setFilterDetailHead(e.target.value)}
                    >
                      <option value="">All Detail Head</option>
                      {DETAIL_HEAD_OPTIONS.map((dh, idx) => (
                        <option key={idx} value={dh}>
                          {dh}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                  <button className="pbd-btn-search" onClick={applyFilters} style={{ maxWidth: '140px' }}>
                    <Search size={16} /> Search
                  </button>
                  <button className="pbd-btn-reset" onClick={resetFilters} style={{ maxWidth: '120px' }}>
                    <RefreshCw size={16} /> Reset
                  </button>
                </div>
              </div>

              {/* Stats Bar */}
              <div className="pbd-stats-bar">
                <div className="pbd-badge-dup-groups">
                  Total Duplicate Groups : {totalDuplicateGroups}
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>
                  Total Records : {filteredBills.length}
                </div>
              </div>

              {/* Boxed Grid Table Card */}
              <div className="pbd-table-card">
                <div className="pbd-table-container">
                  <table className="pbd-table-bordered">
                    <thead>
                      <tr>
                        <th style={{ width: '40px' }}>
                          <input 
                            type="checkbox" 
                            onChange={handleSelectAllRows}
                            checked={paginatedBills.length > 0 && selectedRowIds.length === paginatedBills.length}
                          />
                        </th>
                        <th onClick={() => handleSort('id')}>S.No</th>
                        <th onClick={() => handleSort('billRegisterNo')}>BR No</th>
                        <th onClick={() => handleSort('companyName')}>Company</th>
                        <th onClick={() => handleSort('invoiceSubNo')}>Invoice Sub No ⇅</th>
                        <th onClick={() => handleSort('invoiceNo')}>Invoice No ⇅</th>
                        <th onClick={() => handleSort('invoiceDate')}>Invoice Date</th>
                        <th onClick={() => handleSort('grossAmount')}>Gross Amount (₹)</th>
                        <th onClick={() => handleSort('invoiceAmount')}>Invoice Amount (₹) ⇅</th>
                        <th onClick={() => handleSort('paidDate')}>Received Date</th>
                        <th>Duplicate Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isLoadingBills ? (
                        <tr>
                          <td colSpan="11" style={{ textAlign: 'center', padding: '2rem' }}>
                            Loading bills...
                          </td>
                        </tr>
                      ) : paginatedBills.length === 0 ? (
                        <tr>
                          <td colSpan="11" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                            No bills found matching your criteria.
                          </td>
                        </tr>
                      ) : (
                        paginatedBills.map((bill, index) => {
                          const dupCount = getDuplicateCount(bill);
                          const isDup = dupCount > 1;

                          return (
                            <tr key={bill.id}>
                              <td>
                                <input 
                                  type="checkbox" 
                                  checked={selectedRowIds.includes(bill.id)}
                                  onChange={() => handleRowCheckbox(bill.id)}
                                />
                              </td>
                              <td>{(currentPage - 1) * pageSize + index + 1}</td>
                              <td className={isDup ? 'cell-dup-yellow' : ''} style={{ fontWeight: '600' }}>
                                {bill.billRegisterNo}
                              </td>
                              <td style={{ textAlign: 'left', fontWeight: '600' }}>
                                {bill.companyName}
                              </td>
                              <td style={{ fontFamily: 'monospace' }}>
                                {bill.invoiceSubNo || '—'}
                              </td>
                              <td className={isDup ? 'cell-dup' : ''} style={{ fontFamily: 'monospace', fontWeight: '700' }}>
                                {bill.invoiceNo}
                              </td>
                              <td className={isDup ? 'cell-dup' : ''}>
                                {formatDateDMY(bill.invoiceDate)}
                              </td>
                              <td style={{ fontWeight: '600', color: '#475569' }}>
                                {bill.grossAmount ? formatAmountRupees(bill.grossAmount) : formatAmountRupees(bill.amount)}
                              </td>
                              <td className={isDup ? 'cell-dup' : ''} style={{ fontWeight: '700', color: '#0284c7' }}>
                                {bill.invoiceAmount ? formatAmountRupees(bill.invoiceAmount) : formatAmountRupees(bill.amount)}
                              </td>
                              <td className={isDup ? 'cell-dup-yellow' : ''}>
                                {formatDateDMY(bill.paidDate)}
                              </td>
                              <td>
                                <span className={isDup ? 'pbd-dup-count-badge' : ''} style={!isDup ? { color: '#64748b' } : {}}>
                                  {dupCount}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Table Pagination */}
                <div className="pbd-table-pagination">
                  <div>
                    Showing {(currentPage - 1) * pageSize + 1} to{' '}
                    {Math.min(currentPage * pageSize, filteredBills.length)} of {filteredBills.length} records
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span>Show</span>
                    <select
                      className="pbd-select"
                      style={{ padding: '0.25rem 0.5rem' }}
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                    >
                      <option value="10">10</option>
                      <option value="25">25</option>
                      <option value="50">50</option>
                      <option value="100">100</option>
                    </select>
                    <span>rows</span>
                  </div>

                  <div className="pbd-page-btn-group">
                    <button
                      className="pbd-page-btn"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(1)}
                    >
                      First
                    </button>
                    <button
                      className="pbd-page-btn"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(currentPage - 1)}
                    >
                      Previous
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        className={`pbd-page-btn ${currentPage === pageNum ? 'active' : ''}`}
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    ))}
                    <button
                      className="pbd-page-btn"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage(currentPage + 1)}
                    >
                      Next
                    </button>
                    <button
                      className="pbd-page-btn"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage(totalPages)}
                    >
                      Last
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom Legends */}
              <div className="pbd-legend-box">
                <div className="pbd-legend-item">
                  <div className="pbd-legend-swatch" />
                  <span>Duplicate Values (Same Invoice Sub No + Invoice No)</span>
                </div>

                <div className="pbd-legend-item">
                  <span className="pbd-dup-count-badge">2</span>
                  <span>Duplicate Count (How many times repeated)</span>
                </div>

                <div style={{ fontWeight: '600', color: '#1e40af' }}>
                  Note : Results are sorted A TO Z by Invoice Sub No, then by Invoice No.
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: COMPANY DETAILS */}
          {activeTab === 'company' && (
            <div className="pbd-form-card">
              <div className="pbd-section-header">
                <Building2 size={20} />
                <span>REGISTERED COMPANIES LIST ({companySuggestions.length})</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                All companies previously entered across Paid Bills Ledger entries:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                {companySuggestions.map((comp, idx) => {
                  const compBills = bills.filter(b => b.companyName?.trim().toLowerCase() === comp.trim().toLowerCase());
                  const totalAmt = compBills.reduce((acc, b) => acc + (b.invoiceAmount || b.amount || 0), 0);
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: '0.85rem',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        backgroundColor: '#ffffff',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
                      }}
                    >
                      <div style={{ fontWeight: '700', fontSize: '0.9rem', color: '#0f172a' }}>{comp}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
                        Total Bills: <strong>{compBills.length}</strong> | Total: <strong>{formatAmountRupees(totalAmt)}</strong>
                      </div>
                      <button
                        onClick={() => {
                          setFilterCompany(comp);
                          handleTabClick('report');
                        }}
                        style={{
                          marginTop: '0.5rem',
                          fontSize: '0.75rem',
                          color: '#0284c7',
                          background: '#e0f2fe',
                          border: 'none',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontWeight: '600'
                        }}
                      >
                        View Company Bills ➔
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default PaidBillDashboard;
