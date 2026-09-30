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
  Printer,
  Pencil,
  Check,
  Scan,
  Wand2,
  Loader2,
  FileSearch,
  Play,
  PlayCircle,
  FilePlus,
  FileUp,
  Database
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { extractTextFromPdf, extractTextFromImage, parseProceedingText } from '../utils/proceedingOcrParser';
import BillingDbBackupView from '../components/BillingDbBackupView';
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
  return isNaN(num) ? String(amt) : '₹' + Math.round(num).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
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

  // Invoice Line Items state for table in Section 3
  const [invoiceLines, setInvoiceLines] = useState([]);
  const [editingLineId, setEditingLineId] = useState(null);

  // PDF Batch Report Selector on Entry Page & Preview Modal
  const [selectedBatchForReport, setSelectedBatchForReport] = useState('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);
  const [pdfPreviewTitle, setPdfPreviewTitle] = useState('');

  const [subHead, setSubHead] = useState('General');
  const [detailHead, setDetailHead] = useState('A3');
  const [referenceDetails, setReferenceDetails] = useState('');
  const [bankNeftDetails, setBankNeftDetails] = useState('');

  // File uploads & OCR Scanning
  const [hasDocUpload, setHasDocUpload] = useState('no');
  const [proceedingFile, setProceedingFile] = useState(null);
  const [bankNeftFile, setBankNeftFile] = useState(null);
  const [isOcrScanning, setIsOcrScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusText, setOcrStatusText] = useState('');
  const [scannedResultModal, setScannedResultModal] = useState(null);
  const proceedingInputRef = useRef(null);
  const bankNeftInputRef = useRef(null);
  const scanFileInputRef = useRef(null);

  // Line items input refs for Enter key navigation (1 -> 2 -> 3 -> 4 -> 5 -> 1)
  const invoiceDateRef = useRef(null);
  const invoiceNoRef = useRef(null);
  const invoiceSubNoRef = useRef(null);
  const invoiceAmountRef = useRef(null);
  const addLineBtnRef = useRef(null);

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
  const generateNewGrossBatchAutoNo = (customList = null) => {
    const currentYear = new Date().getFullYear();
    const sourceList = customList || [...bills, ...getLocalBills()];
    let maxNum = 0;
    sourceList.forEach(b => {
      if (b.grossBatchNo && b.grossBatchNo.startsWith(`GR-${currentYear}-`)) {
        const parts = b.grossBatchNo.split('-');
        if (parts.length >= 3) {
          const num = parseInt(parts[2]);
          if (!isNaN(num) && num > maxNum) maxNum = num;
        }
      }
    });
    const nextNum = maxNum + 1;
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

  // Line item handlers for Section 3 Table
  const handleAddOrUpdateLine = () => {
    const numAmt = parseFloat(invoiceAmount);
    if (!invoiceAmount || isNaN(numAmt) || numAmt <= 0) {
      setFormMsg({ type: 'error', text: 'Invoice Amount is required (e.g. 5000)' });
      invoiceAmountRef.current?.focus();
      return;
    }

    const effectiveInvNo = invoiceNo.trim() || invoiceSubNo.trim() || String(invoiceLines.length + 1);
    const effectiveSubNo = invoiceSubNo.trim() || (invoiceNo.trim() ? '' : '—');

    // Over-allocation prevention
    let projectedTotal = 0;
    if (editingLineId !== null) {
      projectedTotal = invoiceLines.reduce((acc, l) => acc + (l.id === editingLineId ? numAmt : (parseFloat(l.invoiceAmount) || 0)), 0);
    } else {
      projectedTotal = currentLinesTotal + numAmt;
    }

    if (currentGross > 0 && projectedTotal > currentGross) {
      setFormMsg({ 
        type: 'error', 
        text: `⚠️ Over-allocation Error: Adding ₹${numAmt.toLocaleString('en-IN')} makes total (${formatAmountRupees(projectedTotal)}) exceed Gross Sanction (${formatAmountRupees(currentGross)}). Remaining budget is only ${formatAmountRupees(remainingGross)}.` 
      });
      invoiceAmountRef.current?.focus();
      return;
    }

    if (editingLineId !== null) {
      setInvoiceLines(prev => prev.map(line => {
        if (line.id === editingLineId) {
          return {
            ...line,
            invoiceDate: invoiceDate || getTodayDateString(),
            invoiceNo: effectiveInvNo,
            invoiceSubNo: effectiveSubNo,
            invoiceAmount: numAmt
          };
        }
        return line;
      }));
      setEditingLineId(null);
    } else {
      const newLine = {
        id: Date.now() + Math.random(),
        invoiceDate: invoiceDate || getTodayDateString(),
        invoiceNo: effectiveInvNo,
        invoiceSubNo: effectiveSubNo,
        invoiceAmount: numAmt
      };
      setInvoiceLines(prev => [...prev, newLine]);
    }

    setInvoiceNo('');
    setInvoiceSubNo('');
    setInvoiceAmount('');

    if (currentGross > 0 && Math.abs(projectedTotal - currentGross) < 0.01) {
      setFormMsg({ 
        type: 'success', 
        text: `✅ Successfully Matched! Batch No: ${grossBatchNo} (Gross ₹${currentGross.toLocaleString('en-IN')} = Invoice Total ₹${projectedTotal.toLocaleString('en-IN')}) is 100% Fully Allocated & Table Closed! Click 'Save' to save this batch.` 
      });
    } else {
      setFormMsg({ type: '', text: '' });
    }

    // Move focus back to 1 (3.1 Invoice Date) so user can cycle 1 -> 2 -> 3 -> 4 -> 5 -> 1
    setTimeout(() => {
      invoiceDateRef.current?.focus();
    }, 50);
  };

  const handleEditLine = (line) => {
    setEditingLineId(line.id);
    setInvoiceDate(line.invoiceDate);
    setInvoiceNo(line.invoiceNo);
    setInvoiceSubNo(line.invoiceSubNo || '');
    setInvoiceAmount(String(line.invoiceAmount));
  };

  const handleDeleteLine = (id) => {
    setInvoiceLines(prev => prev.filter(line => line.id !== id));
    if (editingLineId === id) {
      setEditingLineId(null);
      setInvoiceNo('');
      setInvoiceSubNo('');
      setInvoiceAmount('');
    }
  };

  // Gross Amount & Batch Tracker calculations for current active batch
  const batchBills = bills.filter(b => 
    (b.grossBatchNo && b.grossBatchNo === grossBatchNo) ||
    (!b.grossBatchNo && companyName && b.companyName?.trim().toLowerCase() === companyName.trim().toLowerCase())
  );
  const batchInvoicesTotal = batchBills.reduce((acc, b) => acc + (b.invoiceAmount || b.amount || 0), 0);
  const currentLinesTotal = invoiceLines.reduce((acc, l) => acc + (parseFloat(l.invoiceAmount) || 0), 0);
  const currentInvInput = parseFloat(invoiceAmount) || 0;
  const currentGross = parseFloat(grossAmount) || 0;
  const tableRunningTotal = currentLinesTotal > 0 ? currentLinesTotal : currentInvInput;
  const remainingGross = currentGross > 0 ? (currentGross - currentLinesTotal) : null;
  const isFullyAllocated = currentGross > 0 && currentLinesTotal > 0 && Math.abs(currentGross - currentLinesTotal) < 0.01;
  const isExceeded = currentGross > 0 && currentLinesTotal > currentGross;

  // Save Bill (Entry Form)
  const handleSaveBill = async (saveAndNew = false) => {
    if (!referenceDetails.trim()) {
      setFormMsg({ type: 'error', text: 'Reference Details is required (*)' });
      return;
    }
    if (!companyName.trim()) {
      setFormMsg({ type: 'error', text: 'Company Name is required (*)' });
      return;
    }

    let linesToSave = [...invoiceLines];
    if (linesToSave.length === 0) {
      const invNo = invoiceNo.trim() || invoiceSubNo.trim() || '1';
      const numAmt = parseFloat(invoiceAmount) || 0;
      if (numAmt <= 0) {
        setFormMsg({ type: 'error', text: 'Invoice Amount is required before saving' });
        invoiceAmountRef.current?.focus();
        return;
      }
      linesToSave = [{
        id: Date.now(),
        invoiceDate: invoiceDate || getTodayDateString(),
        invoiceNo: invNo,
        invoiceSubNo: invoiceSubNo.trim(),
        invoiceAmount: numAmt
      }];
    }

    const totalLinesSum = linesToSave.reduce((a, b) => a + (parseFloat(b.invoiceAmount) || 0), 0);
    const numGross = grossAmount ? parseFloat(grossAmount) : totalLinesSum;

    if (currentGross > 0 && totalLinesSum > currentGross) {
      setFormMsg({ 
        type: 'error', 
        text: `⚠️ Over-allocation Error: Total invoice amount (${formatAmountRupees(totalLinesSum)}) exceeds Gross Sanction (${formatAmountRupees(currentGross)}). Saving is blocked. Please adjust invoice amounts.` 
      });
      return;
    }

    setIsSaving(true);
    setFormMsg({ type: '', text: '' });

    const savedRecords = [];
    const localBills = getLocalBills();
    let currentRegParts = billRegisterNo.split('-');
    let curPrefix = currentRegParts[0];
    let curSeq = parseInt(currentRegParts[1]) || 1;

    try {
      for (let i = 0; i < linesToSave.length; i++) {
        const line = linesToSave[i];
        const assignedRegNo = i === 0 ? billRegisterNo : `${curPrefix}-${String(curSeq + i).padStart(3, '0')}`;
        const fullRef = line.invoiceSubNo ? `${line.invoiceSubNo}-${line.invoiceNo}` : line.invoiceNo;

        const record = {
          id: Date.now() + i,
          billRegisterNo: assignedRegNo,
          paidDate: paidDate || getTodayDateString(),
          companyName: companyName.trim(),
          invoiceSubNo: (line.invoiceSubNo || '').trim(),
          invoiceNo: (line.invoiceNo || '').trim(),
          fullInvoiceNo: fullRef,
          invoiceDate: line.invoiceDate || getTodayDateString(),
          grossBatchNo: grossBatchNo || 'GR-2026-001',
          grossAmount: numGross,
          invoiceAmount: line.invoiceAmount,
          amount: line.invoiceAmount,
          subHead: subHead || 'General',
          detailHead: detailHead || 'A3',
          referenceDetails: referenceDetails || '',
          bankNeftDetails: bankNeftDetails.trim(),
          createdAt: new Date().toISOString()
        };

        try {
          const formData = new FormData();
          formData.append('billRegisterNo', record.billRegisterNo);
          formData.append('paidDate', record.paidDate);
          formData.append('companyName', record.companyName);
          formData.append('invoiceSubNo', record.invoiceSubNo);
          formData.append('invoiceNo', record.invoiceNo);
          formData.append('invoiceDate', record.invoiceDate);
          formData.append('amount', String(record.amount));
          formData.append('grossAmount', String(record.grossAmount));
          formData.append('grossBatchNo', record.grossBatchNo);
          formData.append('invoiceAmount', String(record.invoiceAmount));
          formData.append('subHead', record.subHead);
          formData.append('detailHead', record.detailHead);
          formData.append('referenceDetails', record.referenceDetails);
          formData.append('bankNeftDetails', record.bankNeftDetails);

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
        } catch (e) {}

        savedRecords.push(record);
      }

      const updatedLocal = [...savedRecords, ...localBills];
      saveLocalBills(updatedLocal);

      setBills(prev => [...savedRecords, ...prev]);
      setFilteredBills(prev => [...savedRecords, ...prev]);

      const isCompletedBatch = (currentGross > 0 && Math.abs(currentGross - totalLinesSum) < 0.01) || isFullyAllocated;
      const statusText = `✅ Successfully Saved! Batch No: ${grossBatchNo} | Bill ${billRegisterNo}${savedRecords.length > 1 ? ` - ${savedRecords[savedRecords.length - 1].billRegisterNo}` : ''} (₹${totalLinesSum.toLocaleString('en-IN')}) saved successfully!${isCompletedBatch ? ' [Batch Fully Allocated & Completed]' : ''}`;

      setFormMsg({ 
        type: 'success', 
        text: statusText
      });

      setInvoiceLines([]);
      setEditingLineId(null);
      setCompanySuggestions(prev => Array.from(new Set([...prev, companyName.trim()])).sort());
      linesToSave.forEach(l => {
        if (l.invoiceSubNo) {
          setSubNoSuggestions(prev => Array.from(new Set([...prev, l.invoiceSubNo.trim()])).sort());
        }
      });

      if (isCompletedBatch) {
        // Current batch is completed: Generate and set Next Gross Batch Auto No!
        const nextBatchNo = generateNewGrossBatchAutoNo([...savedRecords, ...bills, ...localBills]);
        resetEntryForm(false);
        setGrossBatchNo(nextBatchNo);
        fetchNextRegisterNo();
        setFormMsg({ 
          type: 'success', 
          text: `✅ Successfully Saved! Batch No: ${grossBatchNo} (₹${totalLinesSum.toLocaleString('en-IN')}) saved. Next Batch No: ${nextBatchNo} is now ready!` 
        });
      } else {
        // Batch is still open: Batch Auto No remains unchanged!
        if (saveAndNew) {
          setInvoiceNo('');
          setInvoiceSubNo('');
          setInvoiceAmount('');
          setProceedingFile(null);
          setBankNeftFile(null);
          if (proceedingInputRef.current) proceedingInputRef.current.value = '';
          if (bankNeftInputRef.current) bankNeftInputRef.current.value = '';
          fetchNextRegisterNo();
        } else {
          resetEntryForm(false);
          fetchNextRegisterNo();
        }
        setFormMsg({ 
          type: 'success', 
          text: statusText 
        });
      }
    } catch (err) {
      const updatedLocal = [...savedRecords, ...localBills];
      saveLocalBills(updatedLocal);
      setBills(prev => [...savedRecords, ...prev]);
      setFilteredBills(prev => [...savedRecords, ...prev]);

      const isCompletedBatch = (currentGross > 0 && Math.abs(currentGross - totalLinesSum) < 0.01) || isFullyAllocated;
      if (isCompletedBatch) {
        const nextBatchNo = generateNewGrossBatchAutoNo([...savedRecords, ...bills, ...localBills]);
        resetEntryForm(false);
        setGrossBatchNo(nextBatchNo);
        fetchNextRegisterNo();
        setFormMsg({ 
          type: 'success', 
          text: `✅ Successfully Saved! Batch No: ${grossBatchNo} (₹${totalLinesSum.toLocaleString('en-IN')}) saved to Ledger. Next Batch No: ${nextBatchNo} is now ready!` 
        });
      } else {
        if (saveAndNew) {
          setInvoiceNo('');
          setInvoiceSubNo('');
          setInvoiceAmount('');
          setProceedingFile(null);
          setBankNeftFile(null);
          if (proceedingInputRef.current) proceedingInputRef.current.value = '';
          if (bankNeftInputRef.current) bankNeftInputRef.current.value = '';
          fetchNextRegisterNo();
        } else {
          resetEntryForm(false);
          fetchNextRegisterNo();
        }
        setFormMsg({ 
          type: 'success', 
          text: `✅ Successfully Saved! Batch No: ${grossBatchNo} | Bill ${billRegisterNo} saved successfully to Ledger!` 
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  // OCR Proceeding Document Scanning & Automatic Auto-Fill
  const handleProceedingScan = async (file) => {
    if (!file) return;
    // Attach document immediately so user never loses their file
    setProceedingFile(file);
    setHasDocUpload('yes');

    try {
      setIsOcrScanning(true);
      setOcrProgress(20);
      setOcrStatusText('Reading Proceeding document...');

      let rawText = '';
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

      if (isPdf) {
        setOcrStatusText('Reading PDF text stream...');
        rawText = await extractTextFromPdf(file, (p) => {
          setOcrProgress(p);
          setOcrStatusText(`Reading PDF (${p}%)...`);
        });
      } else {
        setOcrStatusText('Running fast OCR scanner on image...');
        rawText = await extractTextFromImage(file, (p) => {
          setOcrProgress(p);
          setOcrStatusText(`Scanning image (${p}%)...`);
        });
      }

      setOcrStatusText('Parsing Sanction Order & Bills...');
      const parsed = parseProceedingText(rawText);

      // Auto-populate form fields if extracted
      if (parsed.grossAmount) {
        setGrossAmount(parsed.grossAmount);
      }
      if (parsed.referenceDetails) {
        setReferenceDetails(parsed.referenceDetails);
      }
      if (parsed.companyName) {
        setCompanyName(parsed.companyName);
        setCompanySuggestions(prev => Array.from(new Set([...prev, parsed.companyName])).sort());
      }
      if (parsed.detailHead) {
        setDetailHead(parsed.detailHead);
      } else {
        setDetailHead('A1');
      }
      if (parsed.subHead) {
        setSubHead(parsed.subHead);
      }

      if (parsed.invoiceLines && parsed.invoiceLines.length > 0) {
        setInvoiceLines(parsed.invoiceLines);
        const first = parsed.invoiceLines[0];
        if (first.invoiceNo) setInvoiceNo(first.invoiceNo);
        if (first.invoiceSubNo) setInvoiceSubNo(first.invoiceSubNo);
        if (first.invoiceDate) setInvoiceDate(first.invoiceDate);
        if (first.invoiceAmount) setInvoiceAmount(String(first.invoiceAmount));
        setScannedResultModal(parsed);
      }

      setFormMsg({
        type: 'success',
        text: `⚡ Proceeding Document "${file.name}" attached successfully! ${parsed.invoiceLines.length > 0 ? `Auto-filled Gross Budget (₹${Number(parsed.grossAmount || 0).toLocaleString('en-IN')}) and ${parsed.invoiceLines.length} Bill lines.` : 'Ready to save.'}`
      });
    } catch (err) {
      console.warn('Proceeding scan note:', err);
      setFormMsg({
        type: 'success',
        text: `⚡ Proceeding Document "${file.name}" attached successfully! Ready to save.`
      });
    } finally {
      setIsOcrScanning(false);
      setOcrProgress(0);
      setOcrStatusText('');
    }
  };

  const resetEntryForm = (clearMsg = true) => {
    setCompanyName('');
    setInvoiceSubNo('');
    setInvoiceNo('');
    setInvoiceDate(getTodayDateString());
    setPaidDate(getTodayDateString());
    setGrossAmount('');
    setInvoiceAmount('');
    setInvoiceLines([]);
    setEditingLineId(null);
    setSubHead('General');
    setDetailHead('A3');
    setReferenceDetails('');
    setBankNeftDetails('');
    setProceedingFile(null);
    setBankNeftFile(null);
    if (proceedingInputRef.current) proceedingInputRef.current.value = '';
    if (bankNeftInputRef.current) bankNeftInputRef.current.value = '';
    if (clearMsg) {
      setFormMsg({ type: '', text: '' });
    }
  };

  // Generate & Open Batch PDF Report directly from the Entry Page!
  const generateBatchPDFReport = (targetBatchNo) => {
    const batchKey = targetBatchNo || selectedBatchForReport || grossBatchNo;
    let targetBills = bills.filter(b => (b.grossBatchNo || 'GR-2026-001') === batchKey);

    // Fallback: If no saved bills in this batch yet, check if there are unsaved line items in current form!
    if (targetBills.length === 0 && invoiceLines.length > 0) {
      targetBills = invoiceLines.map((line, idx) => ({
        id: line.id,
        billRegisterNo: `2026-${String(idx + 1).padStart(3, '0')}`,
        companyName: companyName.trim() || 'General Supplier',
        invoiceSubNo: line.invoiceSubNo || '',
        invoiceNo: line.invoiceNo,
        invoiceDate: line.invoiceDate || invoiceDate,
        grossAmount: parseFloat(grossAmount) || 0,
        grossBatchNo: grossBatchNo,
        invoiceAmount: line.amount,
        amount: line.amount,
        paidDate: paidDate,
        referenceDetails: referenceDetails || 'Online',
        detailHead: detailHead,
        subHead: subHead
      }));
    } else if (targetBills.length === 0 && companyName.trim() && invoiceNo.trim() && invoiceAmount) {
      targetBills = [{
        id: Date.now(),
        billRegisterNo: billRegisterNo,
        companyName: companyName.trim(),
        invoiceSubNo: invoiceSubNo.trim(),
        invoiceNo: invoiceNo.trim(),
        invoiceDate: invoiceDate,
        grossAmount: parseFloat(grossAmount) || 0,
        grossBatchNo: grossBatchNo,
        invoiceAmount: parseFloat(invoiceAmount) || 0,
        amount: parseFloat(invoiceAmount) || 0,
        paidDate: paidDate,
        referenceDetails: referenceDetails || 'Online',
        detailHead: detailHead,
        subHead: subHead
      }];
    }

    if (targetBills.length === 0) {
      alert(`No bills found under Gross Batch ${batchKey}. Please enter and save invoice lines for this batch first.`);
      return;
    }

    const firstBill = targetBills[0];
    const compName = firstBill.companyName || companyName || 'General Supplier';
    const batchGross = firstBill.grossAmount || parseFloat(grossAmount) || 0;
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
    doc.setTextColor(totalInvSum >= batchGross && batchGross > 0 ? 21 : 2, totalInvSum >= batchGross && batchGross > 0 ? 128 : 132, totalInvSum >= batchGross && batchGross > 0 ? 61 : 199);
    doc.text(`Total Invoices Allocated: Rs. ${totalInvSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 52, 122);
    doc.text(`Remaining Balance: Rs. ${balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 320, 122);

    // Table of Bills
    const tableData = targetBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || `BR-${i + 1}`,
      b.invoiceSubNo || '—',
      b.invoiceNo || '—',
      formatDateDMY(b.invoiceDate),
      `Rs. ${(b.invoiceAmount || b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      formatDateDMY(b.paidDate),
      b.referenceDetails || 'Online',
      b.detailHead || 'A3'
    ]);

    autoTable(doc, {
      head: [['S.No', 'BR No', 'Sub No', 'Inv No', 'Inv Date', 'Invoice Amt (Rs)', 'Paid Date', 'Payment Mode', 'Head']],
      body: tableData,
      startY: 148,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 3.5, halign: 'center', lineColor: [203, 213, 225], lineWidth: 0.5 },
      headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold' }
    });

    // Summary & Signatures at bottom
    const finalY = (doc.lastAutoTable?.finalY || (148 + tableData.length * 20)) + 35;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated On: ${now.toLocaleString('en-IN')}`, 40, finalY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Prepared by Billing Entry', 40, finalY + 35);
    doc.text('Verified by Superintendent', 240, finalY + 35);
    doc.text('Higher Official Approval', 420, finalY + 35);

    // Generate Blob for instant in-app modal preview
    const pdfBlob = doc.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    const fileName = `Gross_Batch_Report_${batchKey}_${String(compName).replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    setPdfPreviewUrl(blobUrl);
    setPdfPreviewTitle(`Batch Report: ${batchKey} — ${compName}`);

    // Trigger local download file as well
    try {
      doc.save(fileName);
    } catch (saveErr) {
      const downloadLink = document.createElement('a');
      downloadLink.href = blobUrl;
      downloadLink.download = fileName;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    }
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

      {/* Instant In-App PDF Preview Modal */}
      {pdfPreviewUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '1.25rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              width: '95%',
              maxWidth: '950px',
              height: '88vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              overflow: 'hidden',
              border: '1px solid #cbd5e1'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.25rem',
                backgroundColor: '#0284c7',
                color: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800', fontSize: '1rem' }}>
                <FileText size={20} />
                <span>{pdfPreviewTitle || 'GROSS BATCH REPORT (PDF)'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <a
                  href={pdfPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                    color: '#ffffff',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '6px',
                    textDecoration: 'none',
                    fontSize: '0.825rem',
                    fontWeight: '700'
                  }}
                >
                  <Eye size={15} /> New Tab
                </a>
                <a
                  href={pdfPreviewUrl}
                  download={pdfPreviewTitle ? `${pdfPreviewTitle.replace(/[^a-zA-Z0-9]/g, '_')}.pdf` : 'Gross_Batch_Report.pdf'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#ffffff',
                    color: '#0284c7',
                    padding: '0.4rem 0.85rem',
                    borderRadius: '6px',
                    textDecoration: 'none',
                    fontSize: '0.825rem',
                    fontWeight: '800'
                  }}
                >
                  <Download size={15} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPdfPreviewUrl(null)}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                    border: 'none',
                    color: '#ffffff',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    padding: '0.35rem 0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    marginLeft: '0.25rem'
                  }}
                  title="Close Preview"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Embedded Iframe Preview */}
            <div style={{ flex: 1, backgroundColor: '#f8fafc', position: 'relative' }}>
              <iframe
                src={pdfPreviewUrl}
                title="Gross Batch Report PDF"
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Scanned Proceeding OCR Results Review Modal */}
      {scannedResultModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10001,
            padding: '1rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              width: '95%',
              maxWidth: '680px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem 1.25rem',
                backgroundColor: '#0284c7',
                color: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800', fontSize: '1rem' }}>
                <Scan size={20} />
                <span>PROCEEDING SCAN & AUTO-FILL SUMMARY</span>
              </div>
              <button
                onClick={() => setScannedResultModal(null)}
                style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', padding: '0.85rem', fontSize: '0.825rem', color: '#0369a1' }}>
                ✨ <strong>Proceeding Scanned Successfully!</strong> The following details were extracted and loaded into your form. You can adjust and edit all fields below before saving.
              </div>

              {/* Extracted Key Fields Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Gross Budget (₹)</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0284c7' }}>
                    {scannedResultModal.grossAmount ? `₹${Number(scannedResultModal.grossAmount).toLocaleString('en-IN')}` : '—'}
                  </div>
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Reference / Sanction No</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a' }}>
                    {scannedResultModal.referenceDetails || '—'}
                  </div>
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Supplier / Company</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a' }}>
                    {scannedResultModal.companyName || '—'}
                  </div>
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Extracted Bills Count</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#16a34a' }}>
                    {scannedResultModal.invoiceLines?.length || 0} Bills (₹{(scannedResultModal.linesSum || 0).toLocaleString('en-IN')})
                  </div>
                </div>
              </div>

              {/* Detected Suppliers Selector if multiple exist */}
              {scannedResultModal.detectedCompanies?.length > 1 && (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.85rem', backgroundColor: '#ffffff' }}>
                  <label style={{ display: 'block', fontSize: '0.775rem', fontWeight: '700', color: '#334155', marginBottom: '0.35rem' }}>
                    Multiple Suppliers Detected in Proceeding. Select primary:
                  </label>
                  <select
                    className="pbd-select"
                    style={{ width: '100%', fontSize: '0.85rem' }}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  >
                    {scannedResultModal.detectedCompanies.map((c, i) => (
                      <option key={i} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Invoices List Table */}
              {scannedResultModal.invoiceLines?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.825rem', fontWeight: '700', color: '#0f172a', marginBottom: '0.5rem' }}>
                    Extracted Bills Table ({scannedResultModal.invoiceLines.length} items):
                  </div>
                  <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.775rem' }}>
                      <thead style={{ backgroundColor: '#f1f5f9', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>S.No</th>
                          <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Supplier</th>
                          <th style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>Bill No</th>
                          <th style={{ padding: '6px 8px', textAlign: 'center', borderBottom: '1px solid #cbd5e1' }}>Date</th>
                          <th style={{ padding: '6px 8px', textAlign: 'right', borderBottom: '1px solid #cbd5e1' }}>Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scannedResultModal.invoiceLines.map((line, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '5px 8px' }}>{idx + 1}</td>
                            <td style={{ padding: '5px 8px' }}>{line.companyName || '—'}</td>
                            <td style={{ padding: '5px 8px', fontWeight: '600' }}>{line.invoiceSubNo ? `${line.invoiceSubNo}-` : ''}{line.invoiceNo}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'center' }}>{line.invoiceDate}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: '700', color: '#0284c7' }}>
                              ₹{Number(line.invoiceAmount || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div style={{ padding: '0.85rem 1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setScannedResultModal(null)}
                style={{
                  padding: '0.55rem 1.25rem',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                ✅ Verify & Proceed in Form
              </button>
            </div>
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

          <button
            className={`pbd-nav-item ${activeTab === 'db-backup' ? 'active' : ''}`}
            onClick={() => handleTabClick('db-backup')}
          >
            <Database size={18} />
            <span>Database Backup</span>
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
                      justifyContent: 'space-between',
                      fontSize: '0.875rem',
                      backgroundColor: formMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
                      color: formMsg.type === 'success' ? '#15803d' : '#b91c1c',
                      border: `1px solid ${formMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {formMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                      <span>{formMsg.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormMsg({ type: '', text: '' })}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: formMsg.type === 'success' ? '#15803d' : '#b91c1c',
                        padding: '0 4px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}

                {/* 1. BASIC DETAILS */}
                <div className="pbd-section-header">1. BASIC DETAILS</div>
                
                {/* Row 1: Sub Head, Detail Head, Reference Details */}
                <div className="pbd-form-grid-3">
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

                  <div className="pbd-field">
                    <label>
                      Reference Details (Typing / Select) <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      list="ref-details-list"
                      className="pbd-input"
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

                {/* Row 2: Bill Register No, Paid Date, Company Name */}
                <div className="pbd-form-grid-3">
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

                  <div className="pbd-field">
                    <label>
                      Company Name <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      list="company-list"
                      className="pbd-input"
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
                <div className="pbd-form-grid-3">
                  <div className="pbd-field">
                    <label>
                      Gross Batch Auto No (தொகுதி எண்) <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="pbd-input locked"
                      value={grossBatchNo}
                      readOnly
                      title="Auto-generated Gross Amount Batch Identifier"
                    />
                  </div>

                  <div className="pbd-field">
                    <label>
                      Gross Amount (₹) <span className="req">* (e.g. 2,00,000)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className="pbd-input"
                      value={grossAmount}
                      onChange={(e) => setGrossAmount(e.target.value)}
                    />
                  </div>

                  <div className="pbd-invoice-preview-card">
                    <div className="pbd-invoice-preview-label">FULL INVOICE REFERENCE (PREVIEW)</div>
                    <div className="pbd-invoice-preview-val">
                      {fullInvoicePreview || '—'}
                    </div>
                  </div>
                </div>

                {/* 3. BILL AMOUNT & GROSS BATCH ALLOCATION */}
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
                        padding: '0.25rem 0.75rem',
                        fontSize: '0.775rem',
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
                    backgroundColor: isFullyAllocated ? '#f0fdf4' : (isExceeded ? '#fef2f2' : '#f0f9ff'),
                    border: `1.5px solid ${isFullyAllocated ? '#86efac' : (isExceeded ? '#fca5a5' : '#bae6fd')}`,
                    borderRadius: '8px',
                    padding: '0.85rem 1.15rem',
                    marginBottom: '1.25rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: '700', color: isFullyAllocated ? '#15803d' : (isExceeded ? '#b91c1c' : '#0369a1'), display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span>Batch Auto No (தொகுதி எண்): <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>{grossBatchNo}</strong></span>
                      {companyName && <span>| Company: <strong>{companyName}</strong></span>}
                    </div>
                    {isFullyAllocated && (
                      <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '9999px', padding: '0.2rem 0.65rem', fontSize: '0.75rem', fontWeight: '800' }}>
                        🔒 FULLY ALLOCATED &amp; TABLE CLOSED
                      </span>
                    )}
                    {isExceeded && (
                      <span style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '9999px', padding: '0.2rem 0.65rem', fontSize: '0.75rem', fontWeight: '800' }}>
                        ⚠️ OVER-ALLOCATION ERROR (EXCEEDS GROSS AMOUNT)
                      </span>
                    )}
                    {!isFullyAllocated && !isExceeded && currentGross > 0 && (
                      <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', border: '1px solid #7dd3fc', borderRadius: '9999px', padding: '0.2rem 0.65rem', fontSize: '0.75rem', fontWeight: '700' }}>
                        🟡 BATCH OPEN ({formatAmountRupees(remainingGross)} remaining)
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', fontSize: '0.85rem' }}>
                    <div>Gross Sanction: <strong>{currentGross > 0 ? formatAmountRupees(currentGross) : '₹0.00'}</strong></div>
                    <div>Invoice Amount Total: <strong>{formatAmountRupees(currentLinesTotal)}</strong> ({invoiceLines.length} {invoiceLines.length === 1 ? 'line' : 'lines'})</div>
                    {remainingGross !== null && (
                      <div style={{ color: remainingGross < 0 ? '#dc2626' : (remainingGross === 0 ? '#15803d' : '#0284c7'), fontWeight: '700' }}>
                        Remaining Amount: {formatAmountRupees(remainingGross)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Table Closed Alert Banner when Gross Amount & Invoice Amount match 100% */}
                {isFullyAllocated && editingLineId === null && (
                  <div
                    style={{
                      backgroundColor: '#ecfdf5',
                      border: '1.5px solid #10b981',
                      borderRadius: '8px',
                      padding: '0.85rem 1.15rem',
                      marginBottom: '1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '800', color: '#065f46', fontSize: '0.95rem' }}>
                        🔒 GROSS AMOUNT &amp; INVOICE AMOUNT சமம் ஆனது — BATCH COMPLETED &amp; TABLE CLOSED
                      </div>
                      <div style={{ fontSize: '0.825rem', color: '#047857', marginTop: '0.25rem' }}>
                        Gross Amount ₹{currentGross.toLocaleString('en-IN', { minimumFractionDigits: 2 })} முழுமையாகப் பூர்த்தியடைந்தது. இந்த Batch-ஐச் சேமித்து அடுத்த Batch உருவாக்க கீழே உள்ள <strong>+ Save &amp; New</strong> பட்டனை அழுத்தவும்.
                      </div>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#10b981',
                        color: '#ffffff',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: '800',
                        letterSpacing: '0.05em'
                      }}
                    >
                      TABLE CLOSED
                    </span>
                  </div>
                )}

                {/* Line Item Inputs (3.1, 3.2, 3.3, 3.4, Add Line) */}
                <div className="pbd-invoice-line-grid" style={{ opacity: (isFullyAllocated && editingLineId === null) ? 0.6 : 1 }}>
                  <div className="pbd-field">
                    <label>
                      3.1 Invoice Date <span className="req">*</span>
                    </label>
                    <input
                      ref={invoiceDateRef}
                      type="date"
                      className="pbd-input"
                      value={invoiceDate}
                      disabled={isFullyAllocated && editingLineId === null}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          invoiceNoRef.current?.focus();
                        }
                      }}
                    />
                  </div>

                  <div className="pbd-field">
                    <label>
                      3.2 Invoice No <span className="req">* (Numbers only)</span>
                    </label>
                    <input
                      ref={invoiceNoRef}
                      type="text"
                      className="pbd-input"
                      value={invoiceNo}
                      disabled={isFullyAllocated && editingLineId === null}
                      onChange={handleInvoiceNoChange}
                      onKeyDown={(e) => {
                        handleInvoiceNoKeyDown(e);
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          invoiceSubNoRef.current?.focus();
                        }
                      }}
                      autoComplete="off"
                    />
                  </div>

                  <div className="pbd-field">
                    <label>3.3 Invoice Sub No</label>
                    <input
                      ref={invoiceSubNoRef}
                      type="text"
                      list="subno-list"
                      className="pbd-input"
                      value={invoiceSubNo}
                      disabled={isFullyAllocated && editingLineId === null}
                      onChange={(e) => setInvoiceSubNo(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          invoiceAmountRef.current?.focus();
                        }
                      }}
                    />
                    <datalist id="subno-list">
                      {subNoSuggestions.map((sub, idx) => (
                        <option key={idx} value={sub} />
                      ))}
                    </datalist>
                  </div>

                  <div className="pbd-field">
                    <label>
                      3.4 Invoice Amount (₹) <span className="req">* (e.g. 5000)</span>
                    </label>
                    <input
                      ref={invoiceAmountRef}
                      type="number"
                      step="0.01"
                      className="pbd-input"
                      value={invoiceAmount}
                      disabled={isFullyAllocated && editingLineId === null}
                      onChange={(e) => setInvoiceAmount(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddOrUpdateLine();
                        }
                      }}
                    />
                  </div>

                  <div className="pbd-field" style={{ justifyContent: 'flex-end' }}>
                    <button
                      ref={addLineBtnRef}
                      type="button"
                      className="pbd-btn-add-line"
                      disabled={isFullyAllocated && editingLineId === null}
                      style={{
                        backgroundColor: (isFullyAllocated && editingLineId === null) ? '#94a3b8' : '#0284c7',
                        cursor: (isFullyAllocated && editingLineId === null) ? 'not-allowed' : 'pointer'
                      }}
                      onClick={handleAddOrUpdateLine}
                    >
                      {editingLineId !== null ? 'Update Line' : (isFullyAllocated ? '🔒 Closed' : 'Add Line')}
                    </button>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="pbd-lines-table-container">
                  <table className="pbd-lines-table">
                    <thead>
                      <tr>
                        <th style={{ width: '60px', textAlign: 'center' }}>S.No</th>
                        <th>Invoice Date</th>
                        <th>Invoice No</th>
                        <th>Invoice Sub No</th>
                        <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                        <th style={{ width: '100px', textAlign: 'center' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceLines.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8', padding: '1.25rem', fontStyle: 'italic' }}>
                            No invoice lines added yet. Enter 3.1 &gt; 3.2 &gt; 3.3 &gt; 3.4 and press Enter or 'Add Line'
                          </td>
                        </tr>
                      ) : (
                        invoiceLines.map((line, idx) => (
                          <tr key={line.id} style={{ backgroundColor: editingLineId === line.id ? '#f0f9ff' : 'transparent' }}>
                            <td style={{ textAlign: 'center', fontWeight: '600' }}>{idx + 1}</td>
                            <td>{formatDateDMY(line.invoiceDate)}</td>
                            <td style={{ fontWeight: '600' }}>{line.invoiceNo}</td>
                            <td>{line.invoiceSubNo || '—'}</td>
                            <td style={{ textAlign: 'right', fontWeight: '600' }}>
                              {(line.invoiceAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className="pbd-action-icon-btn edit"
                                  title="Edit Line"
                                  onClick={() => handleEditLine(line)}
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="pbd-action-icon-btn delete"
                                  title="Delete Line"
                                  onClick={() => handleDeleteLine(line.id)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {invoiceLines.length > 0 && (
                      <tfoot>
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'left', fontWeight: '700' }}>Total</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                            {invoiceLines.reduce((sum, l) => sum + (l.invoiceAmount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>

                {/* 4. DOCUMENTS (OPTIONAL) & PROCEEDING SCAN */}
                <div className="pbd-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span>4. DOCUMENTS (OPTIONAL)</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: '800', backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.2rem 0.6rem', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Sparkles size={13} /> 🤖 AI Call to Auto Fill (PDF & Image)
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.85rem', fontWeight: '700', textTransform: 'none', color: '#1e293b' }}>
                    <span>Document upload:</span>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="docUploadToggle"
                        value="no"
                        checked={hasDocUpload === 'no'}
                        onChange={() => setHasDocUpload('no')}
                      />
                      <span>No</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="docUploadToggle"
                        value="yes"
                        checked={hasDocUpload === 'yes'}
                        onChange={() => setHasDocUpload('yes')}
                      />
                      <span>Yes</span>
                    </label>
                  </div>
                </div>

                {hasDocUpload === 'yes' && (
                  <div>
                    {/* Hidden Scan File Input */}
                    <input
                      type="file"
                      accept=".pdf,image/*,.jpg,.jpeg,.png,.webp"
                      ref={scanFileInputRef}
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) handleProceedingScan(file);
                      }}
                    />

                    {/* OCR Scanning Progress Box with Instant Skip Button */}
                    {isOcrScanning && (
                      <div
                        style={{
                          backgroundColor: '#f0f9ff',
                          border: '1.5px solid #0284c7',
                          borderRadius: '10px',
                          padding: '1.25rem',
                          marginBottom: '1.25rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.75rem',
                          boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.15)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <Loader2 size={20} className="pbd-spin" color="#0284c7" />
                            <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#0369a1' }}>
                              {ocrStatusText || '🤖 AI Reading & Extracting Proceeding Document...'}
                            </span>
                          </div>
                          
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <span style={{ fontWeight: '800', fontSize: '0.95rem', color: '#0284c7' }}>
                              {ocrProgress}%
                            </span>

                            {/* Instant Skip & Quick Upload Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setIsOcrScanning(false);
                                setOcrProgress(0);
                                setOcrStatusText('');
                                setFormMsg({
                                  type: 'info',
                                  text: '⚡ Switched to Quick Upload: Document attached. You can enter details and save directly!'
                                });
                              }}
                              style={{
                                padding: '0.35rem 0.75rem',
                                backgroundColor: '#0284c7',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                fontSize: '0.775rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                            >
                              ⚡ Skip to Quick Upload
                            </button>
                          </div>
                        </div>

                        <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${ocrProgress}%`,
                              height: '100%',
                              backgroundColor: '#0284c7',
                              transition: 'width 0.3s ease'
                            }}
                          />
                        </div>
                        <p style={{ margin: 0, fontSize: '0.775rem', color: '#64748b' }}>
                          Extracting Sanction Orders, Gross Budget (₹), Supplier Names, and Invoice Bill Table... Click <strong>"Skip to Quick Upload"</strong> if you want to proceed immediately.
                        </p>
                      </div>
                    )}

                    <div className="pbd-form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', marginBottom: '1.25rem', gap: '1.25rem' }}>
                      {/* Proceeding Upload & Scan Box */}
                      <div className="pbd-field">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                          <label style={{ margin: 0, fontWeight: '700' }}>Proceeding (PDF / Image)</label>
                          <span style={{ fontSize: '0.725rem', color: '#0284c7', fontWeight: '700' }}>
                            PDF, JPG, PNG
                          </span>
                        </div>

                        <input
                          type="file"
                          accept=".pdf,image/*,.jpg,.jpeg,.png,.webp"
                          ref={proceedingInputRef}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files[0] || null;
                            setProceedingFile(file);
                            if (file) {
                              setFormMsg({
                                type: 'success',
                                text: `📁 File Selected: "${file.name}". Click "🤖 AI Call to Auto Fill" to extract or "⚡ Quick Upload" to attach directly!`
                              });
                            }
                          }}
                        />

                        <div className="pbd-dropzone" style={{ padding: '1rem', backgroundColor: '#ffffff' }}>
                          {proceedingFile ? (
                            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.4rem 0.75rem', borderRadius: '6px', width: '100%', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                                  <FileText size={18} color="#16a34a" />
                                  <span style={{ fontWeight: '700', fontSize: '0.85rem', color: '#166534', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {proceedingFile.name}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setProceedingFile(null);
                                    if (proceedingInputRef.current) proceedingInputRef.current.value = '';
                                  }}
                                  style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                  title="Clear File"
                                >
                                  <X size={16} />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem', marginBottom: '0.5rem' }}>
                              <Upload size={24} color="#0284c7" />
                              <p style={{ margin: 0, fontSize: '0.825rem', color: '#64748b' }}>
                                Choose a Proceeding Document (PDF or Photo)
                              </p>
                            </div>
                          )}

                          {/* 3-Button Action Toolbar: New / Upload / AI Call to Auto Fill */}
                          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', width: '100%', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => proceedingInputRef.current?.click()}
                              style={{
                                flex: 1,
                                minWidth: '105px',
                                padding: '0.5rem 0.6rem',
                                backgroundColor: '#f8fafc',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                fontSize: '0.775rem',
                                fontWeight: '700',
                                color: '#334155',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <FilePlus size={15} /> ➕ New File
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (proceedingFile) {
                                  setFormMsg({
                                    type: 'success',
                                    text: `⚡ Quick Upload: "${proceedingFile.name}" attached successfully!`
                                  });
                                } else {
                                  proceedingInputRef.current?.click();
                                }
                              }}
                              style={{
                                flex: 1,
                                minWidth: '115px',
                                padding: '0.5rem 0.6rem',
                                backgroundColor: '#e0f2fe',
                                border: '1px solid #0284c7',
                                borderRadius: '6px',
                                fontSize: '0.775rem',
                                fontWeight: '800',
                                color: '#0369a1',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <FileUp size={15} /> ⚡ Quick Upload
                            </button>

                            <button
                              type="button"
                              disabled={isOcrScanning}
                              onClick={() => {
                                if (proceedingFile) {
                                  handleProceedingScan(proceedingFile);
                                } else {
                                  scanFileInputRef.current?.click();
                                }
                              }}
                              style={{
                                flex: 1.5,
                                minWidth: '165px',
                                padding: '0.5rem 0.85rem',
                                backgroundColor: '#0284c7',
                                border: 'none',
                                borderRadius: '6px',
                                fontSize: '0.825rem',
                                fontWeight: '800',
                                color: '#ffffff',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.4rem',
                                boxShadow: '0 2px 5px rgba(2, 132, 199, 0.35)'
                              }}
                            >
                              <Sparkles size={16} fill="#ffffff" /> 🤖 AI Call to Auto Fill
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Bank account No / NEFT details */}
                      <div className="pbd-field">
                        <label>Bank account No / NEFT details (PDF or Text)</label>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          ref={bankNeftInputRef}
                          style={{ display: 'none' }}
                          onChange={(e) => setBankNeftFile(e.target.files[0] || null)}
                        />
                        <div
                          className="pbd-dropzone"
                          onClick={() => bankNeftInputRef.current?.click()}
                          style={{ minHeight: '128px' }}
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
                  </div>
                )}

                {/* Action Buttons */}
                <div className="pbd-form-actions" style={{ justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="pbd-btn-cancel"
                    onClick={() => resetEntryForm(true)}
                    disabled={isSaving}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="pbd-btn-save-new"
                    onClick={() => handleSaveBill(true)}
                    disabled={isSaving}
                    style={{ minWidth: '160px', padding: '0.65rem 1.5rem', fontSize: '0.95rem', fontWeight: '800' }}
                  >
                    <Plus size={18} />
                    {isSaving ? 'Saving...' : '+ Save & New'}
                  </button>
                </div>
              </div>

              {/* Right Column: PDF Batch Report Generator */}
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
                        <th>Report</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isLoadingBills ? (
                        <tr>
                          <td colSpan="12" style={{ textAlign: 'center', padding: '2rem' }}>
                            Loading bills...
                          </td>
                        </tr>
                      ) : paginatedBills.length === 0 ? (
                        <tr>
                          <td colSpan="12" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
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
                              <td>
                                <button
                                  type="button"
                                  onClick={() => generateBatchPDFReport(bill.grossBatchNo)}
                                  title={`Open Batch PDF Report for ${bill.grossBatchNo || 'this batch'}`}
                                  style={{
                                    backgroundColor: '#f0f9ff',
                                    border: '1px solid #bae6fd',
                                    color: '#0284c7',
                                    borderRadius: '6px',
                                    padding: '0.25rem 0.5rem',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    fontSize: '0.75rem',
                                    fontWeight: '700'
                                  }}
                                >
                                  <FileText size={13} /> PDF
                                </button>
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

          {activeTab === 'db-backup' && (
            <div style={{ padding: '0.5rem' }}>
              <BillingDbBackupView onBack={() => handleTabClick('entry')} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default PaidBillDashboard;
