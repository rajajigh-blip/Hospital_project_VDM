import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, Landmark, Wallet, ArrowUpRight, ArrowDownRight, 
  Upload, CheckCircle, AlertTriangle, AlertCircle, FileText, 
  Settings, ChevronRight, Home, IndianRupee, ShieldCheck,
  CheckCircle2, RefreshCw, Plus, Clock, ExternalLink, HelpCircle,
  ArrowRight, HeartPulse, UserCheck, RotateCcw, Layers, Lock,
  Save, Download, FileSpreadsheet, X, CreditCard, Search, Eye, Filter
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import StrictDateInput from './StrictDateInput';
import './CashBalanceTallyDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
export const GHVDM_CASH_FLOW_STORAGE_KEY = 'ghvdm_office_cash_flow_v2';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// Initial default due sheet records (Cheque Book & Cash Receipts Book)
const DEFAULT_DUE_SHEETS = [
  {
    id: 1,
    dueSheetNo: 'DS-0001',
    date: '01-09-2026',
    particulars: 'Emergency Patient Welfare Assistance',
    details: 'Emergency Patient Welfare Assistance',
    referenceType: 'Cash',
    referenceNumber: 'CR-001',
    transferMode: 'CASH',
    transactionType: 'Payment',
    dueAmount: 20000.00,
    paidAmount: 20000.00,
    expenditureAmount: 20000.00,
    route: 'DUE_SHEET_EXPENSE'
  },
  {
    id: 2,
    dueSheetNo: 'DS-0002',
    date: '05-09-2026',
    particulars: 'Patient Food & Special Diet Welfare',
    details: 'Patient Food & Special Diet Welfare',
    referenceType: 'Cash',
    referenceNumber: 'CR-002',
    transferMode: 'CASH',
    transactionType: 'Payment',
    dueAmount: 15000.00,
    paidAmount: 15000.00,
    expenditureAmount: 15000.00,
    route: 'DUE_SHEET_EXPENSE'
  },
  {
    id: 3,
    dueSheetNo: 'DS-0003',
    date: '08-09-2026',
    particulars: 'Hospital Lab Consumables & Reagents',
    details: 'Hospital Lab Consumables & Reagents',
    referenceType: 'Cheque',
    referenceNumber: '582101',
    transferMode: 'BANK',
    transactionType: 'Payment',
    bankAccount: 'SBI - General Account (A/C: 10923847291)',
    dueAmount: 25000.00,
    paidAmount: 25000.00,
    expenditureAmount: 25000.00,
    route: 'DUE_SHEET_BANK_EXPENSE'
  }
];

const CashBalanceTallyDashboard = ({ onBackHome }) => {
  const navigate = useNavigate();

  // Highlight refs
  const chequeMgmtRef = useRef(null);
  const cashMgmtRef = useRef(null);
  const bankDepositRef = useRef(null);

  // On-Demand Report Modal Overlays State (Reports open separately via buttons)
  const [genAccountModalOpen, setGenAccountModalOpen] = useState(false);
  const [chequeBookModalOpen, setChequeBookModalOpen] = useState(false);
  const [cashReceiptsModalOpen, setCashReceiptsModalOpen] = useState(false);
  const [dueSheetModalOpen, setDueSheetModalOpen] = useState(false);
  const [tallyModalOpen, setTallyModalOpen] = useState(false);

  // View Filter Tab for Data Inputs on Main Page ('ALL' | 'CHEQUE' | 'CASH' | 'DEPOSIT')
  const [inputFilterTab, setInputFilterTab] = useState('ALL');

  // Search filters inside statement modals
  const [chequeSearch, setChequeSearch] = useState('');
  const [cashSearch, setCashSearch] = useState('');

  // Today DD-MM-YYYY
  const getTodayDDMMYYYY = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  // Helper to read initial state from localStorage or default
  const getStoredState = () => {
    try {
      const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to parse cash flow storage', e);
    }
    return {
      openingBalance: 1663263.04,
      totalReceipt: 0.00,
      totalExpenditure: 0.00,
      cashBalance: 50000.00,
      bankBalance: 1613263.04,
      genAccountBankBalance: 269339.71,
      dueSheetExpenseTotal: 0.00,
      dueSheets: []
    };
  };

  const initialValues = useMemo(() => getStoredState(), []);

  // Grand Total & Cash Flow States
  const [openingBalance, setOpeningBalance] = useState(initialValues.openingBalance || 1663263.04);
  const [totalReceipt, setTotalReceipt] = useState(initialValues.totalReceipt || 0.00);
  const [totalExpenditure, setTotalExpenditure] = useState(initialValues.totalExpenditure || 0.00);
  const [cashBalance, setCashBalance] = useState(initialValues.cashBalance !== undefined ? initialValues.cashBalance : 50000.00);
  const [bankBalance, setBankBalance] = useState(initialValues.bankBalance !== undefined ? initialValues.bankBalance : 1613263.04);
  
  // General Account (Serial No. 1–8) Bank Balance (starts at ₹2,69,339.71)
  const [genAccountBankBalance, setGenAccountBankBalance] = useState(initialValues.genAccountBankBalance !== undefined ? initialValues.genAccountBankBalance : 269339.71);
  const [dueSheetExpenseTotal, setDueSheetExpenseTotal] = useState(initialValues.dueSheetExpenseTotal || 0.00);
  
  // Live Due Sheet Register records
  const [dueSheets, setDueSheets] = useState(initialValues.dueSheets && initialValues.dueSheets.length > 0 ? initialValues.dueSheets : DEFAULT_DUE_SHEETS);

  // Save to localStorage
  const persistState = (newCash, newBank, newDueExpense, newSheets, newGenBank) => {
    try {
      const payload = {
        openingBalance,
        totalReceipt,
        totalExpenditure,
        cashBalance: newCash,
        bankBalance: newBank,
        genAccountBankBalance: newGenBank !== undefined ? newGenBank : genAccountBankBalance,
        dueSheetExpenseTotal: newDueExpense,
        dueSheets: newSheets
      };
      localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.error('Error saving cash flow state', e);
    }
  };

  // Auto-calculated Next Due Sheet Number (e.g. DS-0004 or DS-0008)
  const nextDueSheetNo = useMemo(() => {
    if (!dueSheets || dueSheets.length === 0) return 'DS-0001';
    let maxNum = 0;
    dueSheets.forEach(ds => {
      if (ds.dueSheetNo && typeof ds.dueSheetNo === 'string') {
        const match = ds.dueSheetNo.match(/DS-(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
    });
    return `DS-${String(maxNum + 1).padStart(4, '0')}`;
  }, [dueSheets]);

  // ─────────────────────────────────────────────────────────────
  // 1. Cheque Book Form (காசோலை புத்தகம் - வங்கி பரிவர்த்தனை உள்ளீடு)
  // ─────────────────────────────────────────────────────────────
  const [chequeForm, setChequeForm] = useState({
    date: getTodayDDMMYYYY(),
    chequeNo: '',
    bankAccount: 'SBI - General Account (A/C: 10923847291)',
    invoiceStatus: 'Invoice received',
    payeeDetails: '',
    amount: ''
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Cash Receipts Book Form (ரொக்க ரசீது புத்தகம் - ரொக்கப் பரிவர்த்தனை உள்ளீடு)
  // ─────────────────────────────────────────────────────────────
  const [cashReceiptForm, setCashReceiptForm] = useState({
    date: getTodayDDMMYYYY(),
    transactionType: 'Payment', // 'Payment' or 'Received'
    voucherNo: '',
    invoiceStatus: 'Invoice received',
    details: '',
    amount: ''
  });

  // Cheque Book Records (Disbursed via Bank / Cheque)
  const chequeBookRecords = useMemo(() => {
    return dueSheets.filter(ds => 
      ds.transferMode === 'BANK' || 
      ds.route === 'DUE_SHEET_BANK_EXPENSE' || 
      ds.referenceType === 'Cheque'
    );
  }, [dueSheets]);

  // Cash Receipts Book Records (Disbursed or Received via Cash)
  const cashReceiptRecords = useMemo(() => {
    return dueSheets.filter(ds => 
      ds.transferMode === 'CASH' || 
      ds.route === 'DUE_SHEET_EXPENSE' || 
      ds.referenceType === 'Cash' || 
      ds.referenceType === 'CR No'
    );
  }, [dueSheets]);

  const totalChequeDisbursed = useMemo(() => {
    return chequeBookRecords.reduce((sum, r) => sum + (Number(r.paidAmount || r.expenditureAmount || r.dueAmount) || 0), 0);
  }, [chequeBookRecords]);

  const totalCashReceived = useMemo(() => {
    return cashReceiptRecords
      .filter(r => r.transactionType === 'Received' || r.receivedPayment === 'Received')
      .reduce((sum, r) => sum + (Number(r.receiptAmount || r.paidAmount || r.dueAmount) || 0), 0);
  }, [cashReceiptRecords]);

  const totalCashDisbursed = useMemo(() => {
    return cashReceiptRecords
      .filter(r => r.transactionType !== 'Received' && r.receivedPayment !== 'Received')
      .reduce((sum, r) => sum + (Number(r.paidAmount || r.expenditureAmount || r.dueAmount) || 0), 0);
  }, [cashReceiptRecords]);

  const filteredChequeRecords = useMemo(() => {
    if (!chequeSearch.trim()) return chequeBookRecords;
    const q = chequeSearch.toLowerCase();
    return chequeBookRecords.filter(r => 
      (r.referenceNumber || '').toLowerCase().includes(q) ||
      (r.dueSheetNo || '').toLowerCase().includes(q) ||
      (r.details || r.particulars || r.employeeName || '').toLowerCase().includes(q)
    );
  }, [chequeBookRecords, chequeSearch]);

  const filteredCashRecords = useMemo(() => {
    if (!cashSearch.trim()) return cashReceiptRecords;
    const q = cashSearch.toLowerCase();
    return cashReceiptRecords.filter(r => 
      (r.referenceNumber || '').toLowerCase().includes(q) ||
      (r.dueSheetNo || '').toLowerCase().includes(q) ||
      (r.details || r.particulars || r.employeeName || '').toLowerCase().includes(q)
    );
  }, [cashReceiptRecords, cashSearch]);

  // General Account (Serial No. 1 to 8) Ledgers - Matching Picture 3 & Instructions
  const BASE_GEN_BANK_TOTAL = 269339.71;
  const genBankDelta = genAccountBankBalance - BASE_GEN_BANK_TOTAL;

  const genAccountLedgers = useMemo(() => [
    { sNo: 1, name: 'UDPR', opening: 50000.00, cash: cashBalance, bank: 0.00 },
    { sNo: 2, name: 'PA GEN', opening: 1501.71, cash: 0.00, bank: 1501.71 },
    { sNo: 3, name: 'Blood Bank', opening: 99500.00, cash: 0.00, bank: 99500.00 },
    { sNo: 4, name: 'Training Fee', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 5, name: 'Hospital Service', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 6, name: 'Sale of X-Ray Films', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 7, name: 'Other Receipts', opening: 1373.00, cash: 0.00, bank: 1373.00 },
    { sNo: 8, name: 'Subsidiary Cash Book', opening: 166965.00, cash: 0.00, bank: Math.round((166965.00 + genBankDelta) * 100) / 100 }
  ], [cashBalance, genBankDelta]);

  const genAccountBankTotal = genAccountBankBalance;
  const genAccountCashTotal = cashBalance;
  const genAccountTotal = Math.round((genAccountCashTotal + genAccountBankTotal) * 100) / 100;

  // ─────────────────────────────────────────────────────────────
  // ROUTE 3: General Bank Deposit Form (பொது வங்கியில் செலுத்துதல்)
  // ─────────────────────────────────────────────────────────────
  const [depositForm, setDepositForm] = useState({
    amount: '',
    bank: 'SBI - General Account (A/C: 10923847291)',
    depositDate: getTodayDDMMYYYY(),
    challanNo: '',
    receiptFile: null
  });

  // Feedback notifications
  const [actionAlert, setActionAlert] = useState({ show: false, type: '', text: '' });

  const triggerAlert = (type, text) => {
    setActionAlert({ show: true, type, text });
    setTimeout(() => setActionAlert({ show: false, type: '', text: '' }), 7000);
  };

  // Dynamic Due Sheet calculation: Pending Amount = Due Amount - Paid Amount
  const dueSheetRows = useMemo(() => {
    return dueSheets.map(item => {
      const due = Number(item.dueAmount) || 0;
      const paid = Number(item.paidAmount) || 0;
      const pending = Math.max(0, due - paid);
      return {
        ...item,
        pendingAmount: pending
      };
    });
  }, [dueSheets]);

  const totalDuePending = useMemo(() => {
    return dueSheetRows.reduce((sum, r) => sum + r.pendingAmount, 0);
  }, [dueSheetRows]);

  // Closing Balance = Opening + Total Receipt - Total Expenditure
  const closingBalance = useMemo(() => {
    return openingBalance + totalReceipt - totalExpenditure;
  }, [openingBalance, totalReceipt, totalExpenditure]);

  // Total (Cash + Bank)
  const totalCashAndBank = useMemo(() => {
    return cashBalance + bankBalance;
  }, [cashBalance, bankBalance]);

  // Account Book Tally Statement (Live)
  const accountBookBalance = 1663263.04;

  const totalBankCashDueSheet = useMemo(() => {
    return bankBalance + cashBalance + totalDuePending;
  }, [bankBalance, cashBalance, totalDuePending]);

  const tallyDifference = useMemo(() => {
    return Math.round((accountBookBalance - totalBankCashDueSheet) * 100) / 100;
  }, [accountBookBalance, totalBankCashDueSheet]);

  const tallyStatus = useMemo(() => {
    if (Math.abs(tallyDifference) < 0.01) {
      return { text: 'TALLY', type: 'tally', badge: '✅ TALLY', desc: 'Account Book Balance matches Bank + Cash + Due Sheet exactly.' };
    } else if (tallyDifference > 0) {
      return { text: 'EXCESS', type: 'excess', badge: '🟢 EXCESS', desc: `Excess identified: ₹ ${tallyDifference.toLocaleString('en-IN')}` };
    } else {
      return { text: 'MINUS / SHORTAGE', type: 'minus', badge: '🔴 MINUS / SHORTAGE', desc: `Shortage identified: ₹ ${Math.abs(tallyDifference).toLocaleString('en-IN')}` };
    }
  }, [tallyDifference]);

  // Scroll Helpers
  const scrollToChequeMgmt = () => {
    chequeMgmtRef.current?.scrollIntoView({ behavior: 'smooth' });
    chequeMgmtRef.current?.classList.add('ring-highlight');
    setTimeout(() => chequeMgmtRef.current?.classList.remove('ring-highlight'), 2000);
  };

  const scrollToCashMgmt = () => {
    cashMgmtRef.current?.scrollIntoView({ behavior: 'smooth' });
    cashMgmtRef.current?.classList.add('ring-highlight');
    setTimeout(() => cashMgmtRef.current?.classList.remove('ring-highlight'), 2000);
  };

  // Helper to sync to Petty Cash master register storage & backend
  const syncDueSheetToPettyCash = (newEntry, mode, amt, refNum, details) => {
    try {
      const pcKey = 'petty_cash_temporary_advance_data_v4';
      const existing = localStorage.getItem(pcKey);
      let list = existing ? JSON.parse(existing) : [];
      list.unshift({
        id: newEntry.id,
        dueSheetNo: newEntry.dueSheetNo,
        receivedPayment: newEntry.receivedPayment,
        invoiceStatus: newEntry.invoiceStatus,
        entryDate: (newEntry.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
        referenceType: newEntry.referenceType,
        referenceNumber: refNum || '-',
        details: details,
        transferMode: mode,
        expenditureAmount: amt,
        employeeName: details,
        employeeCode: 'BENEFICIARY',
        designation: 'Staff / Patient Welfare',
        department: mode === 'CASH' ? 'Office Locker Cash' : 'General Bank Account',
        invoices: newEntry.invoices,
        adjustedDate: '',
        amountReceivedFrom: 0,
        referenceScheme: 'General Account Disbursement',
        remarks: `Disbursed from General Account via ${mode}. Ref: ${refNum || '-'}`,
        finalStatus: 'Pending Adjustment'
      });
      localStorage.setItem(pcKey, JSON.stringify(list));
    } catch (e) {
      console.warn('Could not update petty cash storage', e);
    }

    try {
      fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accountsToken')}`
        },
        body: JSON.stringify({
          dueSheetNo: newEntry.dueSheetNo,
          entryDate: (newEntry.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
          details: details,
          expenditureAmount: amt,
          adjustedAmount: 0,
          balance: amt,
          status: 'PENDING',
          remarks: `General Account ${mode} disbursement. Ref: ${refNum || '-'}`
        })
      }).catch(e => console.log('Backend sync offline', e));
    } catch (e) {}
  };

  // ─────────────────────────────────────────────────────────────
  // 1. SUBMIT: Cheque Book Entry (காசோலை புத்தகம் - வங்கி வழி வழங்கல்)
  // Guard Rule: General Account Bank Balance - பேலன்ஸ் இல்லை எனில் வழங்க முடியாது
  // ─────────────────────────────────────────────────────────────
  const handleChequeBookSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(chequeForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'செல்லுபடியாகும் தொகையை உள்ளிடவும் (Please enter a valid amount).');
      return;
    }
    if (!chequeForm.chequeNo.trim()) {
      triggerAlert('error', 'காசோலை எண்ணை உள்ளிடவும் (Please enter Cheque Number).');
      return;
    }

    // Condition: General Account Bank Balance check
    if (amt > genAccountBankBalance) {
      triggerAlert(
        'error', 
        `❌ வழங்க முடியாது: General Account வங்கிக் கணக்கில் போதிய இருப்பு இல்லை! (Insufficient Bank Balance). General Bank இருப்பு: ₹${genAccountBankBalance.toLocaleString('en-IN')}, கோரப்பட்ட தொகை: ₹${amt.toLocaleString('en-IN')}`
      );
      return;
    }

    const updatedBank = Math.round((bankBalance - amt) * 100) / 100;
    const updatedGenBank = Math.round((genAccountBankBalance - amt) * 100) / 100;
    const updatedDueExpenseTotal = Math.round((dueSheetExpenseTotal + amt) * 100) / 100;
    const assignedDsNo = nextDueSheetNo;

    const newEntry = {
      id: Date.now(),
      dueSheetNo: assignedDsNo,
      receivedPayment: 'Payment',
      transactionType: 'Payment',
      invoiceStatus: chequeForm.invoiceStatus,
      date: chequeForm.date || getTodayDDMMYYYY(),
      entryDate: (chequeForm.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
      referenceType: 'Cheque',
      referenceNumber: chequeForm.chequeNo.trim(),
      details: chequeForm.payeeDetails,
      particulars: chequeForm.payeeDetails || 'Cheque Disbursement',
      transferMode: 'BANK',
      bankAccount: chequeForm.bankAccount,
      dueAmount: amt,
      paidAmount: amt,
      pendingAmount: amt,
      expenditureAmount: amt,
      employeeName: chequeForm.payeeDetails,
      route: 'DUE_SHEET_BANK_EXPENSE',
      invoices: [
        {
          id: `inv-${Date.now()}-1`,
          companyName: chequeForm.payeeDetails || 'Bank Payee / Vendor',
          invoiceDate: chequeForm.date || getTodayDDMMYYYY(),
          invoiceNo: chequeForm.chequeNo.trim(),
          invoiceAmount: amt,
          balance: amt
        }
      ]
    };

    const updatedDueSheets = [newEntry, ...dueSheets];
    setBankBalance(updatedBank);
    setGenAccountBankBalance(updatedGenBank);
    setDueSheetExpenseTotal(updatedDueExpenseTotal);
    setDueSheets(updatedDueSheets);

    persistState(cashBalance, updatedBank, updatedDueExpenseTotal, updatedDueSheets, updatedGenBank);
    syncDueSheetToPettyCash(newEntry, 'BANK', amt, chequeForm.chequeNo.trim(), chequeForm.payeeDetails);

    triggerAlert(
      'success', 
      `✅ Cheque Book Entry (Cheque #${chequeForm.chequeNo} | ${assignedDsNo}) வெற்றிகரமாக சேமிக்கப்பட்டது! General Bank இருப்பிலிருந்து ₹${amt.toLocaleString('en-IN')} வழங்கப்பட்டது.`
    );

    setChequeForm({
      date: getTodayDDMMYYYY(),
      chequeNo: '',
      bankAccount: 'SBI - General Account (A/C: 10923847291)',
      invoiceStatus: 'Invoice received',
      payeeDetails: '',
      amount: ''
    });
  };

  // ─────────────────────────────────────────────────────────────
  // 2. SUBMIT: Cash Receipts Book Entry (ரொக்க ரசீது புத்தகம் - ரொக்கப் பரிவர்த்தனை)
  // Guard Rule: Cash Balance - பேலன்ஸ் இல்லை எனில் வழங்க முடியாது (Payment)
  // ─────────────────────────────────────────────────────────────
  const handleCashReceiptSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(cashReceiptForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'செல்லுபடியாகும் தொகையை உள்ளிடவும் (Please enter a valid amount).');
      return;
    }

    const isPayment = cashReceiptForm.transactionType === 'Payment';

    if (isPayment && amt > cashBalance) {
      triggerAlert(
        'error', 
        `❌ வழங்க முடியாது: அலுவலக ரொக்க கையிருப்பு போதாது! (Insufficient Cash Balance). கையிருப்பு: ₹${cashBalance.toLocaleString('en-IN')}, கோரப்பட்ட தொகை: ₹${amt.toLocaleString('en-IN')}`
      );
      return;
    }

    let updatedCash = cashBalance;
    let updatedDueExpenseTotal = dueSheetExpenseTotal;
    let updatedReceiptTotal = totalReceipt;

    if (isPayment) {
      updatedCash = Math.round((cashBalance - amt) * 100) / 100;
      updatedDueExpenseTotal = Math.round((dueSheetExpenseTotal + amt) * 100) / 100;
    } else {
      updatedCash = Math.round((cashBalance + amt) * 100) / 100;
      updatedReceiptTotal = Math.round((totalReceipt + amt) * 100) / 100;
    }

    const assignedDsNo = nextDueSheetNo;
    const voucherRef = cashReceiptForm.voucherNo.trim() || (isPayment ? `VR-${Date.now().toString().slice(-4)}` : `CR-${Date.now().toString().slice(-4)}`);

    const newEntry = {
      id: Date.now(),
      dueSheetNo: assignedDsNo,
      receivedPayment: cashReceiptForm.transactionType,
      transactionType: cashReceiptForm.transactionType,
      invoiceStatus: cashReceiptForm.invoiceStatus,
      date: cashReceiptForm.date || getTodayDDMMYYYY(),
      entryDate: (cashReceiptForm.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
      referenceType: 'Cash',
      referenceNumber: voucherRef,
      details: cashReceiptForm.details,
      particulars: cashReceiptForm.details || (isPayment ? 'Cash Payment' : 'Cash Receipt'),
      transferMode: 'CASH',
      dueAmount: amt,
      paidAmount: isPayment ? amt : 0,
      receiptAmount: !isPayment ? amt : 0,
      pendingAmount: isPayment ? amt : 0,
      expenditureAmount: isPayment ? amt : 0,
      employeeName: cashReceiptForm.details,
      route: 'DUE_SHEET_EXPENSE',
      invoices: [
        {
          id: `inv-${Date.now()}-1`,
          companyName: cashReceiptForm.details || 'Cash Beneficiary',
          invoiceDate: cashReceiptForm.date || getTodayDDMMYYYY(),
          invoiceNo: voucherRef,
          invoiceAmount: amt,
          balance: isPayment ? amt : 0
        }
      ]
    };

    const updatedDueSheets = [newEntry, ...dueSheets];
    setCashBalance(updatedCash);
    if (isPayment) setDueSheetExpenseTotal(updatedDueExpenseTotal);
    if (!isPayment) setTotalReceipt(updatedReceiptTotal);
    setDueSheets(updatedDueSheets);

    persistState(updatedCash, bankBalance, updatedDueExpenseTotal, updatedDueSheets, genAccountBankBalance);

    if (isPayment) {
      syncDueSheetToPettyCash(newEntry, 'CASH', amt, voucherRef, cashReceiptForm.details);
    }

    triggerAlert(
      'success', 
      `✅ Cash Receipts Book Entry (${voucherRef} | ${assignedDsNo}) வெற்றிகரமாக சேமிக்கப்பட்டது! ${isPayment ? `ரொக்கத்திலிருந்து ₹${amt.toLocaleString('en-IN')} வழங்கப்பட்டது.` : `ரொக்கமாக ₹${amt.toLocaleString('en-IN')} வரவு வைக்கப்பட்டது.`}`
    );

    setCashReceiptForm({
      date: getTodayDDMMYYYY(),
      transactionType: 'Payment',
      voucherNo: '',
      invoiceStatus: 'Invoice received',
      details: '',
      amount: ''
    });
  };

  // ─────────────────────────────────────────────────────────────
  // 1. CHEQUE BOOK EXPORTS (Excel & PDF)
  // ─────────────────────────────────────────────────────────────
  const handleDownloadChequeBookExcel = () => {
    try {
      const rows = chequeBookRecords.map((r, idx) => ({
        'Sl.No': idx + 1,
        'Date': r.date || '-',
        'Cheque No': r.referenceNumber || '-',
        'Due Sheet No': r.dueSheetNo || '-',
        'Bank Account': r.bankAccount || 'SBI - General Account',
        'Payee / Details': r.details || r.particulars || r.employeeName || '-',
        'Payment (₹)': parseFloat(r.paidAmount || r.expenditureAmount || r.dueAmount || 0)
      }));

      rows.push({
        'Sl.No': '',
        'Date': '',
        'Cheque No': '',
        'Due Sheet No': '',
        'Bank Account': '',
        'Payee / Details': 'TOTAL CHEQUE DISBURSEMENT',
        'Payment (₹)': totalChequeDisbursed
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 30 }, { wch: 35 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws, "Cheque Book");
      XLSX.writeFile(wb, `Cheque_Book_Statement_${new Date().toISOString().split('T')[0]}.xlsx`);
      triggerAlert('success', 'Cheque Book Excel report downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate Cheque Book Excel report');
    }
  };

  const handleDownloadChequeBookPDF = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 14);
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Cheque Book Statement (காசோலை புத்தகம் அறிக்கை - வங்கி வழி வழங்கல்)", 14, 21);

      const tableRows = chequeBookRecords.map((r, idx) => [
        idx + 1,
        r.date || '-',
        r.referenceNumber || '-',
        r.dueSheetNo || '-',
        r.details || r.particulars || r.employeeName || '-',
        formatINR(r.paidAmount || r.expenditureAmount || r.dueAmount || 0)
      ]);

      autoTable(doc, {
        startY: 26,
        head: [['Sl.No', 'Date', 'Cheque No', 'Due Sheet No', 'Payee / Details', 'Payment (Rs.)']],
        body: tableRows,
        foot: [['Total', '', '', '', 'Total Cheque Disbursed', formatINR(totalChequeDisbursed)]],
        theme: 'grid',
        headStyles: { fillColor: [30, 64, 175], textColor: 255, fontStyle: 'bold', halign: 'center' },
        footStyles: { fillColor: [239, 246, 255], textColor: [30, 64, 175], fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.8 },
        columnStyles: {
          0: { halign: 'center', cellWidth: 14 },
          1: { halign: 'center', cellWidth: 24 },
          2: { halign: 'center', cellWidth: 26 },
          3: { halign: 'center', cellWidth: 26 },
          4: { cellWidth: 60 },
          5: { halign: 'right', cellWidth: 35 }
        }
      });

      doc.save(`Cheque_Book_Statement_${new Date().toISOString().split('T')[0]}.pdf`);
      triggerAlert('success', 'Cheque Book PDF report downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate Cheque Book PDF report');
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. CASH RECEIPTS BOOK EXPORTS (Excel & PDF)
  // ─────────────────────────────────────────────────────────────
  const handleDownloadCashReceiptsExcel = () => {
    try {
      const rows = cashReceiptRecords.map((r, idx) => {
        const isRec = r.transactionType === 'Received' || r.receivedPayment === 'Received';
        const recAmt = isRec ? parseFloat(r.receiptAmount || r.paidAmount || r.dueAmount || 0) : 0;
        const payAmt = !isRec ? parseFloat(r.paidAmount || r.expenditureAmount || r.dueAmount || 0) : 0;
        return {
          'Sl.No': idx + 1,
          'Date': r.date || '-',
          'CR / Voucher No': r.referenceNumber || '-',
          'Due Sheet No': r.dueSheetNo || '-',
          'Type': isRec ? 'Receipt' : 'Payment',
          'Details / Particulars': r.details || r.particulars || r.employeeName || '-',
          'Receipt (₹)': recAmt > 0 ? recAmt : '',
          'Payment (₹)': payAmt > 0 ? payAmt : ''
        };
      });

      rows.push({
        'Sl.No': '',
        'Date': '',
        'CR / Voucher No': '',
        'Due Sheet No': '',
        'Type': 'TOTAL',
        'Details / Particulars': '',
        'Receipt (₹)': totalCashReceived,
        'Payment (₹)': totalCashDisbursed
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 12 }, { wch: 35 }, { wch: 16 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, ws, "Cash Receipts Book");
      XLSX.writeFile(wb, `Cash_Receipts_Book_Statement_${new Date().toISOString().split('T')[0]}.xlsx`);
      triggerAlert('success', 'Cash Receipts Book Excel report downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate Cash Receipts Book Excel report');
    }
  };

  const handleDownloadCashReceiptsPDF = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 14);
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Cash Receipts Book Statement (ரொக்க ரசீது புத்தகம் அறிக்கை)", 14, 21);

      const tableRows = cashReceiptRecords.map((r, idx) => {
        const isRec = r.transactionType === 'Received' || r.receivedPayment === 'Received';
        const recAmt = isRec ? (r.receiptAmount || r.paidAmount || r.dueAmount || 0) : 0;
        const payAmt = !isRec ? (r.paidAmount || r.expenditureAmount || r.dueAmount || 0) : 0;
        return [
          idx + 1,
          r.date || '-',
          r.referenceNumber || '-',
          r.dueSheetNo || '-',
          isRec ? 'RECEIPT' : 'PAYMENT',
          r.details || r.particulars || r.employeeName || '-',
          recAmt > 0 ? formatINR(recAmt) : '-',
          payAmt > 0 ? formatINR(payAmt) : '-'
        ];
      });

      autoTable(doc, {
        startY: 26,
        head: [['Sl.No', 'Date', 'CR / Ref No', 'Due Sheet No', 'Type', 'Particulars', 'Receipt (Rs.)', 'Payment (Rs.)']],
        body: tableRows,
        foot: [['Total', '', '', '', '', '', formatINR(totalCashReceived), formatINR(totalCashDisbursed)]],
        theme: 'grid',
        headStyles: { fillColor: [21, 128, 61], textColor: 255, fontStyle: 'bold', halign: 'center' },
        footStyles: { fillColor: [240, 253, 244], textColor: [21, 128, 61], fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.8 },
        columnStyles: {
          0: { halign: 'center', cellWidth: 12 },
          1: { halign: 'center', cellWidth: 22 },
          2: { halign: 'center', cellWidth: 24 },
          3: { halign: 'center', cellWidth: 24 },
          4: { halign: 'center', cellWidth: 20 },
          5: { cellWidth: 45 },
          6: { halign: 'right', cellWidth: 24 },
          7: { halign: 'right', cellWidth: 24 }
        }
      });

      doc.save(`Cash_Receipts_Book_Statement_${new Date().toISOString().split('T')[0]}.pdf`);
      triggerAlert('success', 'Cash Receipts Book PDF report downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate Cash Receipts Book PDF report');
    }
  };

  // Legacy Due Sheet Reports (PDF & Excel Download)
  const handleDownloadStage1Excel = handleDownloadCashReceiptsExcel;
  const handleDownloadStage1PDF = handleDownloadCashReceiptsPDF;

  // ─────────────────────────────────────────────────────────────
  // Download Helpers for On-Demand Report Windows
  // ─────────────────────────────────────────────────────────────
  const handleDownloadGeneralAccountExcel = () => {
    try {
      const rows = genAccountLedgers.map(r => ({
        'Sl.No': r.sNo,
        'Details (Ledger Name)': r.name,
        'Opening Balance (₹)': r.opening,
        'Received Total (₹)': 0,
        'Expenditure (₹)': 0,
        'Balance (₹)': r.sNo === 1 ? cashBalance : r.opening,
        'Cash (₹)': r.sNo === 1 ? cashBalance : 0,
        'Bank (₹)': r.sNo === 1 ? 0 : r.bank,
        'Total (Cash + Bank) (₹)': r.sNo === 1 ? cashBalance : r.bank
      }));
      rows.push({
        'Sl.No': '',
        'Details (Ledger Name)': 'TOTAL GENERAL ACCOUNT (Serial No. 1–8)',
        'Opening Balance (₹)': 319339.71,
        'Received Total (₹)': 0,
        'Expenditure (₹)': 0,
        'Balance (₹)': genAccountTotal,
        'Cash (₹)': cashBalance,
        'Bank (₹)': genAccountBankTotal,
        'Total (Cash + Bank) (₹)': genAccountTotal
      });
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 8 }, { wch: 25 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws, "General Account 1-8");
      XLSX.writeFile(wb, `General_Account_1_to_8_${new Date().toISOString().split('T')[0]}.xlsx`);
      triggerAlert('success', 'General Account 1-8 Excel report downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate General Account Excel report');
    }
  };

  const handleDownloadGeneralAccountPDF = () => {
    try {
      const doc = new jsPDF('l', 'mm', 'a4');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 14);
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      doc.text("General Account (Serial No. 1 முதல் 8 வரை கணக்குகளின் மொத்த தொகை அறிக்கை)", 14, 21);

      const tableRows = genAccountLedgers.map(r => [
        r.sNo,
        r.name,
        r.opening.toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        '0.00',
        '0.00',
        (r.sNo === 1 ? cashBalance : r.opening).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        (r.sNo === 1 ? cashBalance : 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        (r.sNo === 1 ? 0 : r.bank).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        (r.sNo === 1 ? cashBalance : r.bank).toLocaleString('en-IN', { minimumFractionDigits: 2 })
      ]);

      tableRows.push([
        '',
        'TOTAL GENERAL ACCOUNT (1–8)',
        '3,19,339.71',
        '0.00',
        '0.00',
        genAccountTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        genAccountBankTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        genAccountTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })
      ]);

      autoTable(doc, {
        startY: 26,
        head: [['Sl.No', 'Details (Ledger Name)', 'Opening (₹)', 'Received (₹)', 'Expenditure (₹)', 'Balance (₹)', 'Cash (₹)', 'Bank (₹)', 'Total (₹)']],
        body: tableRows,
        theme: 'grid',
        headStyles: { fillColor: [15, 76, 129], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 8.5 }
      });

      doc.save(`General_Account_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      triggerAlert('success', 'General Account PDF report downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate General Account PDF report');
    }
  };

  const handleDownloadTallyPDF = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 14);
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Account Book Tally Statement (Live)", 14, 21);

      const tableRows = [
        ['Account Book Standard Balance', `Rs. ${accountBookBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
        ['Bank Balance', `Rs. ${bankBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
        ['Cash Balance', `Rs. ${cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
        ['Due Sheet Pending Amount (Live)', `Rs. ${totalDuePending.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
        ['Bank + Cash + Due Sheet Total', `Rs. ${totalBankCashDueSheet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
        ['Excess / Minus Amount', `Rs. ${tallyDifference.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
        ['Tally Status', tallyStatus.text]
      ];

      autoTable(doc, {
        startY: 26,
        head: [['Particulars', 'Amount']],
        body: tableRows,
        theme: 'grid',
        headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: 'bold' }
      });

      doc.save(`Account_Book_Tally_Statement_${new Date().toISOString().split('T')[0]}.pdf`);
      triggerAlert('success', 'Tally Statement PDF downloaded successfully!');
    } catch (e) {
      console.error(e);
      triggerAlert('error', 'Failed to generate Tally Statement PDF');
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. SUBMIT: ROUTE 2 - General Bank Deposit (பொது வங்கியில் செலுத்துதல்)
  // ─────────────────────────────────────────────────────────────
  const handleBankDepositSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(depositForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid deposit amount.');
      return;
    }
    if (amt > cashBalance) {
      triggerAlert('error', `Deposit amount ₹${amt.toLocaleString('en-IN')} exceeds current Cash Balance ₹${cashBalance.toLocaleString('en-IN')}.`);
      return;
    }

    // Green Line Instruction (Bank Deposit) from user's annotated diagram:
    // 1. General Bank Deposit-ல் தொகை செலுத்தி "Deposit to Bank" கிளிக் செய்தால்,
    // 2. Cash Balance அதே அளவு குறையும்.
    // 3. அதே தொகை General Account அறிக்கையில் Bank (₹) Column-இல் அதிகரிக்கும்.
    // 4. Total (Cash + Bank) மொத்தம் மாறாது (Cash குறையும், Bank அதிகரிக்கும்).
    // Example:
    // Deposit Amount : ₹ 50,000
    // Cash Column : ₹ 50,000 -> ₹ 0 (குறையும்)
    // Bank Column : ₹ 2,69,339.71 -> ₹ 3,19,339.71 (அதிகரிக்கும்)
    // Total (Cash + Bank) : மாறாது.
    const updatedCash = Math.round((cashBalance - amt) * 100) / 100;
    const updatedBank = Math.round((bankBalance + amt) * 100) / 100;
    const updatedGenBank = Math.round((genAccountBankBalance + amt) * 100) / 100;

    setCashBalance(updatedCash);
    setBankBalance(updatedBank);
    setGenAccountBankBalance(updatedGenBank);

    // Persist in localStorage
    persistState(updatedCash, updatedBank, dueSheetExpenseTotal, dueSheets, updatedGenBank);

    triggerAlert(
      'success', 
      `✅ Route 2 Success: ₹${amt.toLocaleString('en-IN')} deposited into General Bank (${depositForm.bank}). Cash Balance: ₹${updatedCash.toLocaleString('en-IN')} (குறைந்தது) | General Account Bank: ₹${updatedGenBank.toLocaleString('en-IN')} (அதிகரித்தது). Total (Cash + Bank) மாறாது.`
    );

    setDepositForm({
      amount: '',
      bank: depositForm.bank,
      depositDate: getTodayDDMMYYYY(),
      challanNo: '',
      receiptFile: null
    });
  };

  // Reset to Initial Mock / Baseline
  const handleResetToBaseline = () => {
    if (window.confirm('Reset all values to baseline (Cash: ₹50,000.00 | General Bank: ₹2,69,339.71 | Total Bank: ₹16,13,263.04)?')) {
      const initCash = 50000.00;
      const initBank = 1613263.04;
      const initGenBank = 269339.71;
      const initExpense = 0.00;
      const initSheets = DEFAULT_DUE_SHEETS;
      setCashBalance(initCash);
      setBankBalance(initBank);
      setGenAccountBankBalance(initGenBank);
      setDueSheetExpenseTotal(initExpense);
      setDueSheets(initSheets);
      persistState(initCash, initBank, initExpense, initSheets, initGenBank);
      triggerAlert('info', 'Reset complete: Baseline restored (Cash ₹50,000.00, General Bank ₹2,69,339.71).');
    }
  };

  // Partial pay / Full settle Due Sheet
  const handleSettleDueSheet = (id) => {
    const item = dueSheets.find(d => d.id === id);
    if (!item) return;
    const currentPending = item.dueAmount - item.paidAmount;
    if (currentPending <= 0) {
      triggerAlert('info', `Due Sheet ${item.dueSheetNo} is already fully settled.`);
      return;
    }
    const settleAmt = window.prompt(`Enter adjustment/reimbursement amount for ${item.dueSheetNo} (Current Pending: ₹${currentPending}):`, currentPending);
    if (!settleAmt) return;
    const pAmt = parseFloat(settleAmt);
    if (isNaN(pAmt) || pAmt <= 0) return;

    const updated = dueSheets.map(d => {
      if (d.id === id) {
        const updatedPaid = Math.min(d.dueAmount, d.paidAmount + pAmt);
        return { ...d, paidAmount: updatedPaid };
      }
      return d;
    });

    setDueSheets(updated);
    persistState(cashBalance, bankBalance, dueSheetExpenseTotal, updated);
    triggerAlert('success', `Recorded adjustment of ₹${pAmt} for ${item.dueSheetNo}. Pending amount updated live.`);
  };

  return (
    <div className="tally-dash-container">
      {/* Top Brand Banner */}
      <header className="tally-header">
        <div className="tally-header-left">
          <div className="tally-hospital-logo">
            🏥
          </div>
          <div>
            <h1 className="tally-header-title">Govt Hospital Virudhachalam — Accounts System</h1>
            <p className="tally-header-subtitle">
              Office Locker / Cash Management & Bank Reconciliation Flow
            </p>
          </div>
        </div>

        <div className="tally-header-right">
          <button 
            className="gt-home-btn" 
            onClick={handleResetToBaseline}
            title="Reset to initial figures (Cash ₹50,000 | Bank ₹16,13,263.04)"
            style={{ background: '#f59e0b', color: '#000', fontWeight: '700' }}
          >
            <RotateCcw size={14} /> Reset Initial
          </button>
          <button 
            className="gt-home-btn" 
            onClick={onBackHome || (() => navigate('/accounts'))}
            title="Return to Accounts Home"
          >
            <Home size={16} /> Home
          </button>
        </div>
      </header>

      {/* Global Alert Notification */}
      {actionAlert.show && (
        <div style={{
          padding: '12px 24px',
          background: actionAlert.type === 'success' ? '#dcfce7' : actionAlert.type === 'error' ? '#fee2e2' : '#e0f2fe',
          color: actionAlert.type === 'success' ? '#166534' : actionAlert.type === 'error' ? '#991b1b' : '#0369a1',
          borderBottom: '2px solid rgba(0,0,0,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontWeight: '700',
          fontSize: '0.92rem'
        }}>
          {actionAlert.type === 'success' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
          <span>{actionAlert.text}</span>
        </div>
      )}

      {/* Main Workspace Body */}
      <div className="tally-main-body">
        
        {/* LEFT COLUMN: 1. Grand Total Sidebar */}
        <aside className="tally-sidebar">
          <div className="grand-total-card">
            <div className="gt-header">
              <div className="gt-header-title">
                <span>📊 Dashboard Grand Total</span>
              </div>
            </div>

            <div className="gt-content">
              <div className="gt-section-title">Grand Total Summary</div>

              <div className="gt-row">
                <span className="gt-label">Opening Balance</span>
                <span className="gt-value">{formatINR(openingBalance)}</span>
              </div>
              <div className="gt-row">
                <span className="gt-label">Total Receipt</span>
                <span className="gt-value">{formatINR(totalReceipt)}</span>
              </div>
              <div className="gt-row">
                <span className="gt-label">Total Expenditure</span>
                <span className="gt-value">{formatINR(totalExpenditure)}</span>
              </div>
              <div className="gt-row" style={{ borderBottom: '2px solid #cbd5e1', paddingBottom: '8px' }}>
                <span className="gt-label" style={{ color: '#1e3a8a', fontWeight: '800' }}>Closing Balance</span>
                <span className="gt-value" style={{ color: '#1e3a8a', fontWeight: '800' }}>{formatINR(closingBalance)}</span>
              </div>

              {/* Cash Balance Box (Clickable -> Focus Cash Management) */}
              <div 
                className="gt-clickable-card gt-cash-card" 
                onClick={scrollToCashMgmt}
                title="Click to manage office locker cash balance"
              >
                <div className="gt-card-left" style={{ color: '#15803d' }}>
                  <Wallet size={18} /> Cash Balance
                </div>
                <div className="gt-card-right" style={{ color: '#15803d' }}>
                  <span>{formatINR(cashBalance)}</span>
                  <ChevronRight size={16} />
                </div>
              </div>

              {/* Bank Balance Box */}
              <div 
                className="gt-clickable-card gt-bank-card"
                onClick={() => bankDepositRef.current?.scrollIntoView({ behavior: 'smooth' })}
                title="General Bank Account Balance"
              >
                <div className="gt-card-left" style={{ color: '#1d4ed8' }}>
                  <Landmark size={18} /> Bank Balance
                </div>
                <div className="gt-card-right" style={{ color: '#1d4ed8' }}>
                  <span>{formatINR(bankBalance)}</span>
                  <ChevronRight size={16} />
                </div>
              </div>

              {/* Due Sheet Expense Indicator */}
              {dueSheetExpenseTotal > 0 && (
                <div className="gt-clickable-card" style={{ background: '#fff1f2', border: '1.5px solid #fca5a5' }} onClick={() => setDueSheetModalOpen(true)}>
                  <div className="gt-card-left" style={{ color: '#dc2626' }}>
                    <HeartPulse size={18} /> Due Sheet Expense
                  </div>
                  <div className="gt-card-right" style={{ color: '#dc2626' }}>
                    <span>{formatINR(dueSheetExpenseTotal)}</span>
                    <ChevronRight size={16} />
                  </div>
                </div>
              )}

              {/* Due Sheet Pending Box (Clickable -> Opens Due Sheet Modal) */}
              <div 
                className="gt-clickable-card gt-due-card" 
                onClick={() => setDueSheetModalOpen(true)}
                title="Click to view live Due Sheet register report"
              >
                <div className="gt-card-left" style={{ color: '#7e22ce' }}>
                  <FileText size={18} /> Due Sheet Pending
                </div>
                <div className="gt-card-right" style={{ color: '#7e22ce' }}>
                  <span>{formatINR(totalDuePending)}</span>
                  <ChevronRight size={16} />
                </div>
              </div>

              {/* Total (Cash + Bank) - Clickable -> Opens Tally Statement Modal */}
              <div 
                className="gt-total-box" 
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', cursor: 'pointer' }}
                onClick={() => setTallyModalOpen(true)}
                title="Click to open Account Book Tally Statement report"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Total (Cash + Bank)</span>
                  <span style={{ fontSize: '1.1rem', color: '#1e3a8a' }}>{formatINR(totalCashAndBank)}</span>
                </div>
                <div style={{ fontSize: '0.70rem', color: '#64748b', fontWeight: '500', lineHeight: 1.2 }}>
                  * Due Sheet Expense: Total குறையும்<br />
                  * General Bank Deposit: Total மாறாது
                </div>
              </div>

            </div>
          </div>

          {/* Quick Flow Summary Box */}
          <div style={{ background: '#ffffff', borderRadius: '12px', padding: '14px', border: '1px solid #cbd5e1', fontSize: '0.8rem', color: '#334155' }}>
            <h4 style={{ margin: '0 0 8px 0', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={16} color="#0284c7" /> Final Accounting Rule
            </h4>
            <ul style={{ margin: 0, paddingLeft: '16px', lineHeight: 1.4 }}>
              <li><strong>Due Sheet Expense:</strong> Deduct Cash Balance only. Bank Balance no change. Creates Due Sheet entry. Total decreases.</li>
              <li style={{ marginTop: '6px' }}><strong>General Bank Deposit:</strong> Deduct Cash, Increase Bank by same amount. Total constant. Due Sheet NOT created.</li>
              <li style={{ marginTop: '6px' }}><strong>No Alteration:</strong> Neither transaction touches Receipt/Income or Ledger 1–8.</li>
            </ul>
          </div>
        </aside>

        {/* RIGHT COLUMN: Pure Cash Transaction Data Input (All Reports open separately via buttons) */}
        <main className="tally-content-area">
          
          {/* Top Report Buttons Bar: Only Data Input accepted on page; All reports open separately via buttons */}
          <div className="report-launch-bar">
            <button 
              type="button" 
              className="btn-launch-report btn-launch-gen"
              onClick={() => setGenAccountModalOpen(true)}
              title="Open General Account (1 to 8) Report"
            >
              <Landmark size={18} />
              <span>📊 General Account (1 முதல் 8 வரை) அறிக்கை</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-cheque"
              onClick={() => setChequeBookModalOpen(true)}
              title="Open Cheque Book Statement (காசோலை புத்தகம் அறிக்கை)"
            >
              <CreditCard size={18} />
              <span>💳 Cheque Book அறிக்கை (Statement)</span>
              <span className="launch-badge-count">{chequeBookRecords.length} Records</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-cash"
              onClick={() => setCashReceiptsModalOpen(true)}
              title="Open Cash Receipts Book Statement (ரொக்க ரசீது புத்தகம் அறிக்கை)"
            >
              <Wallet size={18} />
              <span>💵 Cash Receipts Book அறிக்கை (Statement)</span>
              <span className="launch-badge-count">{cashReceiptRecords.length} Records</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-due"
              onClick={() => setDueSheetModalOpen(true)}
              title="Open Due Sheet Register Report"
            >
              <FileText size={18} />
              <span>📋 Due Sheet Register அறிக்கை</span>
              <span className="launch-badge-count">{dueSheets.length} Records</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-tally"
              onClick={() => setTallyModalOpen(true)}
              title="Open Tally Statement Report"
            >
              <CheckCircle2 size={18} />
              <span>⚖️ Tally Statement (ஒப்புமை) அறிக்கை</span>
              <span className={`launch-badge-status status-${tallyStatus.type}`}>{tallyStatus.badge}</span>
            </button>
          </div>

          {/* Input Filter Tab Bar */}
          <div className="input-view-tab-bar">
            <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '4px', marginRight: '4px' }}>
              <Filter size={14} color="#0f4c81" /> உள்ளீடு தேர்வு:
            </span>
            <button 
              type="button" 
              className={`btn-input-tab ${inputFilterTab === 'ALL' ? 'tab-active' : ''}`}
              onClick={() => setInputFilterTab('ALL')}
            >
              📑 All Inputs (அனைத்தும்)
            </button>
            <button 
              type="button" 
              className={`btn-input-tab ${inputFilterTab === 'CHEQUE' ? 'tab-active' : ''}`}
              onClick={() => setInputFilterTab('CHEQUE')}
            >
              💳 1. Cheque Book Entry
            </button>
            <button 
              type="button" 
              className={`btn-input-tab ${inputFilterTab === 'CASH' ? 'tab-active' : ''}`}
              onClick={() => setInputFilterTab('CASH')}
            >
              💵 2. Cash Receipts Book Entry
            </button>
            <button 
              type="button" 
              className={`btn-input-tab ${inputFilterTab === 'DEPOSIT' ? 'tab-active' : ''}`}
              onClick={() => setInputFilterTab('DEPOSIT')}
            >
              🏦 3. General Bank Deposit
            </button>
          </div>
          
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* 1. CHEQUE BOOK ENTRY FORM (காசோலை புத்தகம் - வங்கி பரிவர்த்தனை உள்ளீடு)       */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {(inputFilterTab === 'ALL' || inputFilterTab === 'CHEQUE') && (
            <section className="input-stage-card" ref={chequeMgmtRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #93c5fd', overflow: 'hidden', marginBottom: '20px', boxShadow: '0 4px 15px rgba(37,99,235,0.06)' }}>
              
              {/* Royal Blue Banner */}
              <div className="stage-header-banner" style={{ background: 'linear-gradient(90deg, #1e40af 0%, #2563eb 100%)', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ffffff', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.05rem', fontWeight: '800' }}>
                  <span style={{ background: '#ffffff', color: '#1e40af', width: '28px', height: '28px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: '900' }}>1</span>
                  <span>1. Cheque Book Entry (காசோலை புத்தகம் - வங்கி பரிவர்த்தனை உள்ளீடு)</span>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.2)', padding: '4px 14px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Landmark size={15} /> General Account வங்கி இருப்பு: <strong>{formatINR(genAccountBankBalance)}</strong>
                </div>
              </div>

              <div style={{ padding: '16px 20px' }}>
                
                {/* Cheque Book Rule Banner */}
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', padding: '8px 12px', borderRadius: '6px', fontSize: '0.80rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CreditCard size={18} color="#2563eb" />
                  <span>
                    <strong>📌 Cheque Book Rule:</strong> வங்கி கணக்கிலிருந்து (SBI - General Account) காசோலை மூலம் பணம் வழங்கப்படும் போது, தொகை General Account (1 முதல் 8 வரை) வங்கி இருப்பிலிருந்து கழிக்கப்படும். (பேலன்ஸ் இல்லை எனில் வழங்க முடியாது).
                  </span>
                </div>

                {/* Insufficient Balance Live Warning */}
                {chequeForm.amount && Number(chequeForm.amount) > genAccountBankBalance && (
                  <div style={{
                    background: '#fee2e2',
                    border: '1.5px solid #ef4444',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    marginBottom: '14px',
                    color: '#991b1b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontWeight: '700',
                    fontSize: '0.88rem'
                  }}>
                    <AlertCircle size={22} color="#dc2626" />
                    <span>
                      ⚠️ <strong>வழங்க முடியாது:</strong> General Account வங்கிக் கணக்கில் போதிய இருப்பு இல்லை! (பேலன்ஸ் இல்லை எனில் வழங்க முடியாது).
                      கிடைக்கக்கூடிய அதிகபட்ச இருப்பு: <strong>{formatINR(genAccountBankBalance)}</strong>
                    </span>
                  </div>
                )}

                {/* Cheque Book Horizontal Row Form */}
                <form onSubmit={handleChequeBookSubmit} className="stage1-horizontal-form">
                  <div className="stage1-fields-row">
                    
                    {/* 1. Due Sheet No. (Primary Key) */}
                    <div className="stage1-field-col" style={{ width: '120px' }}>
                      <label>Due Sheet No.</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input 
                          type="text" 
                          value={nextDueSheetNo}
                          readOnly={true}
                          disabled={true}
                          tabIndex={-1}
                          style={{ 
                            backgroundColor: '#f8fafc', 
                            color: '#0369a1', 
                            fontWeight: '800', 
                            fontSize: '0.92rem',
                            cursor: 'not-allowed',
                            border: '1px solid #cbd5e1',
                            width: '100%',
                            paddingRight: '28px',
                            letterSpacing: '0.3px',
                            height: '36px'
                          }}
                          title="Auto-generated Primary Key - System Protected"
                        />
                        <Lock size={14} color="#64748b" style={{ position: 'absolute', right: '8px', pointerEvents: 'none' }} />
                      </div>
                    </div>

                    {/* 2. Date * */}
                    <div className="stage1-field-col" style={{ width: '135px' }}>
                      <label>Cheque Date *</label>
                      <StrictDateInput 
                        name="chequeDate"
                        value={chequeForm.date}
                        onChange={(e) => setChequeForm({ ...chequeForm, date: e.target.value })}
                        required
                      />
                    </div>

                    {/* 3. Cheque No * */}
                    <div className="stage1-field-col" style={{ width: '135px' }}>
                      <label>Cheque No *</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 582104"
                        value={chequeForm.chequeNo}
                        onChange={(e) => setChequeForm({ ...chequeForm, chequeNo: e.target.value })}
                        required
                        style={{ height: '36px', fontWeight: '700', color: '#1e40af' }}
                      />
                    </div>

                    {/* 4. Bank Account */}
                    <div className="stage1-field-col" style={{ width: '190px' }}>
                      <label>Bank Account</label>
                      <select 
                        value={chequeForm.bankAccount} 
                        onChange={(e) => setChequeForm({ ...chequeForm, bankAccount: e.target.value })}
                        style={{ height: '36px', fontSize: '0.80rem' }}
                      >
                        <option value="SBI - General Account (A/C: 10923847291)">SBI - General Account</option>
                        <option value="Canara Bank (A/C: 2849102839)">Canara Bank</option>
                        <option value="Indian Bank (A/C: 982348123)">Indian Bank</option>
                      </select>
                    </div>

                    {/* 5. Invoice Status */}
                    <div className="stage1-field-col" style={{ width: '140px' }}>
                      <label>Invoice Status</label>
                      <select 
                        value={chequeForm.invoiceStatus} 
                        onChange={(e) => setChequeForm({ ...chequeForm, invoiceStatus: e.target.value })}
                        style={{ height: '36px' }}
                      >
                        <option value="Invoice received">Invoice received</option>
                        <option value="Pending">Pending</option>
                        <option value="changed invoice">changed invoice</option>
                      </select>
                    </div>

                    {/* 6. Payee / Details / Reasons * */}
                    <div className="stage1-field-col" style={{ flex: '1 1 200px', minWidth: '180px' }}>
                      <label>Payee / Details / Reasons *</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Hospital Equipment maintenance / Computer purchase"
                        value={chequeForm.payeeDetails}
                        onChange={(e) => setChequeForm({ ...chequeForm, payeeDetails: e.target.value })}
                        required
                        style={{ height: '36px', width: '100%' }}
                      />
                    </div>

                    {/* 7. Payment (₹) * */}
                    <div className="stage1-field-col" style={{ width: '120px' }}>
                      <label>Payment (₹) *</label>
                      <input 
                        type="number" 
                        step="0.01"
                        min="0.01"
                        max={genAccountBankBalance}
                        placeholder="0.00"
                        value={chequeForm.amount}
                        onChange={(e) => setChequeForm({ ...chequeForm, amount: e.target.value })}
                        required
                        style={{ height: '36px', fontWeight: 'bold', color: '#1e40af' }}
                      />
                    </div>

                    {/* 8. Inline Save Cheque Button */}
                    <div className="stage1-field-col" style={{ flexShrink: 0 }}>
                      <button 
                        type="submit" 
                        className="btn-save-stage1-inline"
                        disabled={Boolean(chequeForm.amount && Number(chequeForm.amount) > genAccountBankBalance)}
                        style={{
                          height: '36px',
                          backgroundColor: (chequeForm.amount && Number(chequeForm.amount) > genAccountBankBalance) ? '#94a3b8' : '#1e40af',
                          cursor: (chequeForm.amount && Number(chequeForm.amount) > genAccountBankBalance) ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <Save size={15} /> Save Cheque Book ({nextDueSheetNo})
                      </button>
                    </div>

                    {/* 9. Cheque Book Statement & Download Action Buttons */}
                    <div className="stage1-field-col stage-download-btn-group" style={{ flexShrink: 0, display: 'flex', flexDirection: 'row', gap: '6px' }}>
                      <button type="button" className="btn-view-statement-inline" onClick={() => setChequeBookModalOpen(true)} title="View Cheque Book Statement">
                        <Eye size={14} /> Cheque Statement
                      </button>
                      <button type="button" className="btn-stage-pdf" onClick={handleDownloadChequeBookPDF} title="Download Cheque Book Statement as PDF">
                        <Download size={14} /> PDF-Downlode
                      </button>
                      <button type="button" className="btn-stage-excel" onClick={handleDownloadChequeBookExcel} title="Download Cheque Book Statement as Excel">
                        <FileSpreadsheet size={14} /> Excel-Downlode
                      </button>
                    </div>

                  </div>
                </form>

              </div>
            </section>
          )}

          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* 2. CASH RECEIPTS BOOK ENTRY FORM (ரொக்க ரசீது புத்தகம் - ரொக்கப் பரிவர்த்தனை)  */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {(inputFilterTab === 'ALL' || inputFilterTab === 'CASH') && (
            <section className="input-stage-card" ref={cashMgmtRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #86efac', overflow: 'hidden', marginBottom: '20px', boxShadow: '0 4px 15px rgba(22,163,74,0.06)' }}>
              
              {/* Emerald Green Banner */}
              <div className="stage-header-banner" style={{ background: 'linear-gradient(90deg, #15803d 0%, #166534 100%)', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ffffff', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.05rem', fontWeight: '800' }}>
                  <span style={{ background: '#ffffff', color: '#15803d', width: '28px', height: '28px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: '900' }}>2</span>
                  <span>2. Cash Receipts Book Entry (ரொக்க ரசீது புத்தகம் - ரொக்கப் பரிவர்த்தனை உள்ளீடு)</span>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.2)', padding: '4px 14px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Wallet size={15} /> அலுவலக ரொக்க கையிருப்பு: <strong>{formatINR(cashBalance)}</strong>
                </div>
              </div>

              <div style={{ padding: '16px 20px' }}>
                
                {/* Cash Receipts Book Rule Banner */}
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: '8px 12px', borderRadius: '6px', fontSize: '0.80rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Wallet size={18} color="#16a34a" />
                  <span>
                    <strong>📌 Cash Receipts Book Rule:</strong> அலுவலக ரொக்க கையிருப்பில் வரவு (Received) அல்லது ரொக்க செலவு (Payment / Due Sheet) பதிவு செய்தல். Payment செய்யப்படும் போது ரொக்க கையிருப்பிலிருந்து கழிக்கப்படும் (பேலன்ஸ் இல்லை எனில் வழங்க முடியாது); Received செய்யப்படும் போது ரொக்க கையிருப்பில் கூடும்.
                  </span>
                </div>

                {/* Insufficient Cash Balance Warning */}
                {cashReceiptForm.transactionType === 'Payment' && cashReceiptForm.amount && Number(cashReceiptForm.amount) > cashBalance && (
                  <div style={{
                    background: '#fee2e2',
                    border: '1.5px solid #ef4444',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    marginBottom: '14px',
                    color: '#991b1b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontWeight: '700',
                    fontSize: '0.88rem'
                  }}>
                    <AlertCircle size={22} color="#dc2626" />
                    <span>
                      ⚠️ <strong>வழங்க முடியாது:</strong> அலுவலக ரொக்க இருப்பு போதாது! (பேலன்ஸ் இல்லை எனில் வழங்க முடியாது).
                      கிடைக்கக்கூடிய அதிகபட்ச கையிருப்பு: <strong>{formatINR(cashBalance)}</strong>
                    </span>
                  </div>
                )}

                {/* Cash Receipts Book Horizontal Row Form */}
                <form onSubmit={handleCashReceiptSubmit} className="stage1-horizontal-form">
                  <div className="stage1-fields-row">
                    
                    {/* 1. Due Sheet No. (Primary Key) */}
                    <div className="stage1-field-col" style={{ width: '120px' }}>
                      <label>Due Sheet No.</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input 
                          type="text" 
                          value={nextDueSheetNo}
                          readOnly={true}
                          disabled={true}
                          tabIndex={-1}
                          style={{ 
                            backgroundColor: '#f8fafc', 
                            color: '#15803d', 
                            fontWeight: '800', 
                            fontSize: '0.92rem',
                            cursor: 'not-allowed',
                            border: '1px solid #cbd5e1',
                            width: '100%',
                            paddingRight: '28px',
                            letterSpacing: '0.3px',
                            height: '36px'
                          }}
                          title="Auto-generated Primary Key - System Protected"
                        />
                        <Lock size={14} color="#64748b" style={{ position: 'absolute', right: '8px', pointerEvents: 'none' }} />
                      </div>
                    </div>

                    {/* 2. Date * */}
                    <div className="stage1-field-col" style={{ width: '135px' }}>
                      <label>Date *</label>
                      <StrictDateInput 
                        name="cashDate"
                        value={cashReceiptForm.date}
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, date: e.target.value })}
                        required
                      />
                    </div>

                    {/* 3. Transaction Type * (Payment / Received) */}
                    <div className="stage1-field-col" style={{ width: '130px' }}>
                      <label>Type (பரிவர்த்தனை) *</label>
                      <select 
                        value={cashReceiptForm.transactionType} 
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, transactionType: e.target.value })}
                        style={{ height: '36px', fontWeight: '800', color: cashReceiptForm.transactionType === 'Received' ? '#15803d' : '#b91c1c' }}
                      >
                        <option value="Payment">Payment (செலவு)</option>
                        <option value="Received">Received (வரவு)</option>
                      </select>
                    </div>

                    {/* 4. CR / Voucher No * */}
                    <div className="stage1-field-col" style={{ width: '140px' }}>
                      <label>{cashReceiptForm.transactionType === 'Received' ? 'CR Receipt No *' : 'Voucher No *'}</label>
                      <input 
                        type="text" 
                        placeholder={cashReceiptForm.transactionType === 'Received' ? 'e.g. CR-001' : 'e.g. VR-101'}
                        value={cashReceiptForm.voucherNo}
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, voucherNo: e.target.value })}
                        required
                        style={{ height: '36px', fontWeight: '700' }}
                      />
                    </div>

                    {/* 5. Invoice Status */}
                    <div className="stage1-field-col" style={{ width: '140px' }}>
                      <label>Invoice Status</label>
                      <select 
                        value={cashReceiptForm.invoiceStatus} 
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, invoiceStatus: e.target.value })}
                        style={{ height: '36px' }}
                      >
                        <option value="Invoice received">Invoice received</option>
                        <option value="Pending">Pending</option>
                        <option value="changed invoice">changed invoice</option>
                      </select>
                    </div>

                    {/* 6. Particulars / Details / Reasons * */}
                    <div className="stage1-field-col" style={{ flex: '1 1 200px', minWidth: '180px' }}>
                      <label>Particulars / Details / Reasons *</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Patient Emergency Welfare / Office Petty expense"
                        value={cashReceiptForm.details}
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, details: e.target.value })}
                        required
                        style={{ height: '36px', width: '100%' }}
                      />
                    </div>

                    {/* 7. Amount (₹) * */}
                    <div className="stage1-field-col" style={{ width: '120px' }}>
                      <label>Amount (₹) *</label>
                      <input 
                        type="number" 
                        step="0.01"
                        min="0.01"
                        max={cashReceiptForm.transactionType === 'Payment' ? cashBalance : undefined}
                        placeholder="0.00"
                        value={cashReceiptForm.amount}
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, amount: e.target.value })}
                        required
                        style={{ height: '36px', fontWeight: 'bold', color: '#15803d' }}
                      />
                    </div>

                    {/* 8. Inline Save Cash Button */}
                    <div className="stage1-field-col" style={{ flexShrink: 0 }}>
                      <button 
                        type="submit" 
                        className="btn-save-stage1-inline"
                        disabled={Boolean(cashReceiptForm.transactionType === 'Payment' && cashReceiptForm.amount && Number(cashReceiptForm.amount) > cashBalance)}
                        style={{
                          height: '36px',
                          backgroundColor: (cashReceiptForm.transactionType === 'Payment' && cashReceiptForm.amount && Number(cashReceiptForm.amount) > cashBalance) ? '#94a3b8' : '#15803d',
                          cursor: (cashReceiptForm.transactionType === 'Payment' && cashReceiptForm.amount && Number(cashReceiptForm.amount) > cashBalance) ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <Save size={15} /> Save Cash Book ({nextDueSheetNo})
                      </button>
                    </div>

                    {/* 9. Cash Receipts Book Statement & Download Action Buttons */}
                    <div className="stage1-field-col stage-download-btn-group" style={{ flexShrink: 0, display: 'flex', flexDirection: 'row', gap: '6px' }}>
                      <button type="button" className="btn-view-statement-inline" onClick={() => setCashReceiptsModalOpen(true)} title="View Cash Receipts Book Statement">
                        <Eye size={14} /> Cash Statement
                      </button>
                      <button type="button" className="btn-stage-pdf" onClick={handleDownloadCashReceiptsPDF} title="Download Cash Receipts Book Statement as PDF">
                        <Download size={14} /> PDF-Downlode
                      </button>
                      <button type="button" className="btn-stage-excel" onClick={handleDownloadCashReceiptsExcel} title="Download Cash Receipts Book Statement as Excel">
                        <FileSpreadsheet size={14} /> Excel-Downlode
                      </button>
                    </div>

                  </div>
                </form>

              </div>
            </section>
          )}

          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* 3. ROUTE 3: GENERAL BANK DEPOSIT FORM (பொது வங்கியில் ரொக்கம் செலுத்துதல்)  */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {(inputFilterTab === 'ALL' || inputFilterTab === 'DEPOSIT') && (
            <section className="mgmt-card card-green" ref={bankDepositRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #0d9488', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 4px 15px rgba(13,148,136,0.06)' }}>
              <div className="mgmt-card-header">
                <div className="card-badge-num" style={{ background: '#0f766e' }}>3</div>
                <div className="mgmt-card-titles">
                  <div className="mgmt-card-title-en" style={{ color: '#0f766e', fontSize: '1.05rem', fontWeight: '800' }}>3. General Bank Deposit (பொது வங்கியில் ரொக்கம் செலுத்துதல்)</div>
                  <div className="mgmt-card-subdesc" style={{ color: '#64748b' }}>ரொக்க கையிருப்பை எடுத்து மருத்துவமனை பொது வங்கிக் கணக்கில் (SBI) செலுத்துதல்</div>
                </div>
                <Landmark className="mgmt-card-icon-corner card-header-icon" size={26} color="#0f766e" />
              </div>

              <div className="mgmt-rule-reminder-box reminder-green" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#14532d', padding: '8px 12px', borderRadius: '6px', fontSize: '0.78rem', marginBottom: '14px' }}>
                <strong>📌 Green Line Rule:</strong> Deducts Cash & Increases General Account Bank Balance by same amount (e.g. ₹50,000 Cash → General Bank increases from ₹2,69,339.71 to ₹3,19,339.71). Total (Cash + Bank) remains constant (₹3,19,339.71 மாறாது). Due Sheet is NOT created.
              </div>

              <form onSubmit={handleBankDepositSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', alignItems: 'flex-end' }}>
                
                <div className="mgmt-form-group">
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>Deposit Amount <span className="mgmt-req-star" style={{ color: '#ef4444' }}>*</span></label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="1"
                    max={cashBalance}
                    placeholder={`e.g. 20000 or 50000 (Max: ₹${cashBalance})`}
                    className="mgmt-input"
                    value={depositForm.amount}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, amount: e.target.value }))}
                    required
                    style={{ height: '36px' }}
                  />
                  {depositForm.amount && Number(depositForm.amount) > 0 && (
                    <small style={{ color: '#15803d', fontWeight: '600', marginTop: '2px' }}>
                      Cash will be: {formatINR(Math.max(0, cashBalance - Number(depositForm.amount)))} | Gen Bank will be: {formatINR(genAccountBankBalance + Number(depositForm.amount))}
                    </small>
                  )}
                </div>

                <div className="mgmt-form-group">
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>Bank <span className="mgmt-req-star" style={{ color: '#ef4444' }}>*</span></label>
                  <select 
                    className="mgmt-select"
                    value={depositForm.bank}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, bank: e.target.value }))}
                    style={{ height: '36px', fontWeight: '700', color: '#1e40af' }}
                  >
                    <option value="SBI - General Account (A/C: 10923847291)">SBI - General Account (A/C: 10923847291)</option>
                    <option value="Canara Bank (A/C: 2849102839)">Canara Bank (A/C: 2849102839)</option>
                    <option value="Indian Bank (A/C: 982348123)">Indian Bank (A/C: 982348123)</option>
                  </select>
                </div>

                <div className="mgmt-form-group">
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>Deposit Date <span className="mgmt-req-star" style={{ color: '#ef4444' }}>*</span></label>
                  <StrictDateInput 
                    name="depositDate"
                    value={depositForm.depositDate}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, depositDate: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>Pay-in Slip / Challan No <span className="mgmt-req-star" style={{ color: '#ef4444' }}>*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter slip / challan no" 
                    className="mgmt-input"
                    value={depositForm.challanNo}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, challanNo: e.target.value }))}
                    required
                    style={{ height: '36px' }}
                  />
                </div>

                <div className="mgmt-form-group">
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>Receipt Upload <span style={{ fontSize: '0.72rem', color: '#64748b' }}>(Optional)</span></label>
                  <input 
                    type="file" 
                    className="mgmt-file-input"
                    onChange={(e) => setDepositForm(prev => ({ ...prev, receiptFile: e.target.files[0] }))}
                    style={{ height: '36px' }}
                  />
                </div>

                <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <button type="submit" className="mgmt-submit-btn" style={{ height: '36px', background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0 20px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ArrowUpRight size={16} /> Deposit to Bank (வங்கியில் செலுத்துதல்)
                  </button>
                  <span style={{ fontSize: '0.74rem', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    General Account
                  </span>
                </div>

              </form>
            </section>
          )}

        </main>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MODAL 1: General Account (Serial No. 1 முதல் 8 வரை)         */}
      {/* ───────────────────────────────────────────────────────────── */}
      {genAccountModalOpen && (
        <div className="report-modal-overlay" onClick={() => setGenAccountModalOpen(false)}>
          <div className="report-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="report-modal-header" style={{ background: 'linear-gradient(90deg, #1e40af 0%, #0369a1 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Landmark size={22} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem' }}>
                    General Account (Serial No. 1 முதல் 8 வரை கணக்குகளின் மொத்த தொகை)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#e0f2fe' }}>
                    பொதுக் கணக்கு லெட்ஜர் அறிக்கை (1 முதல் 8 வரை)
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadGeneralAccountPDF}
                  title="Download PDF"
                >
                  <Download size={14} /> PDF
                </button>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadGeneralAccountExcel}
                  title="Download Excel"
                >
                  <FileSpreadsheet size={14} /> Excel
                </button>
                <button 
                  type="button" 
                  className="report-modal-close-btn" 
                  onClick={() => setGenAccountModalOpen(false)}
                  title="Close (மூடுக)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              <div style={{ 
                background: '#fef2f2', 
                border: '1.5px solid #fca5a5', 
                color: '#991b1b', 
                padding: '10px 14px', 
                borderRadius: '8px', 
                fontSize: '0.85rem', 
                fontWeight: '700', 
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <AlertTriangle size={20} color="#dc2626" />
                <span>கண்டிஷன்: 1 முதல் 8 வரை கணக்குகளின் மொத்த தொகையிலிருந்து (General Account) செலவு வழங்கப்படும். பேலன்ஸ் இல்லை எனில் வழங்க முடியாது!</span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="modal-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px', textAlign: 'center' }}>Sl.No</th>
                      <th>Details (Ledger Name)</th>
                      <th style={{ textAlign: 'right' }}>Opening Balance (₹)</th>
                      <th style={{ textAlign: 'right' }}>Received Total (₹)</th>
                      <th style={{ textAlign: 'right' }}>Expenditure (₹)</th>
                      <th style={{ textAlign: 'right' }}>Balance (₹)</th>
                      <th style={{ textAlign: 'right' }}>Cash (₹)</th>
                      <th style={{ textAlign: 'right' }}>Bank (₹)</th>
                      <th style={{ textAlign: 'right' }}>Total (Cash + Bank) (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {genAccountLedgers.map((row) => (
                      <tr key={row.sNo} style={{ background: row.sNo % 2 === 0 ? '#f8fafc' : '#ffffff' }}>
                        <td style={{ textAlign: 'center', fontWeight: '700' }}>{row.sNo}</td>
                        <td style={{ fontWeight: '700', color: '#0f172a' }}>{row.name}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '600' }}>
                          {row.opening.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#16a34a' }}>0.00</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#dc2626' }}>0.00</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700' }}>
                          {(row.sNo === 1 ? cashBalance : row.opening).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700', color: '#16a34a' }}>
                          {(row.sNo === 1 ? cashBalance : 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700', color: '#2563eb' }}>
                          {(row.sNo === 1 ? 0 : row.bank).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', color: '#1e3a8a' }}>
                          {(row.sNo === 1 ? cashBalance : row.bank).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                    <tr className="modal-total-row">
                      <td colSpan={2} style={{ color: '#1e3a8a' }}>TOTAL GENERAL ACCOUNT (Serial No. 1–8)</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas' }}>{formatINR(319339.71)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#16a34a' }}>₹ 0.00</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#dc2626' }}>₹ 0.00</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#1e3a8a' }}>{formatINR(genAccountTotal)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#16a34a' }}>{formatINR(cashBalance)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#2563eb' }}>{formatINR(genAccountBankTotal)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#1e3a8a', fontSize: '1rem' }}>{formatINR(genAccountTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: '14px', padding: '10px 14px', background: '#f1f5f9', borderRadius: '8px', fontSize: '0.82rem', color: '#475569', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span>* Sl.No 1 (UDPR) = Office Locker / Cash Balance: <strong>₹{cashBalance.toLocaleString('en-IN')}</strong></span>
                <span>* Sl.No 2–8 = General Bank Account Balance: <strong>₹{genAccountBankTotal.toLocaleString('en-IN')}</strong></span>
                <span style={{ color: '#0f172a', fontWeight: '800' }}>General Account Total: {formatINR(genAccountTotal)}</span>
              </div>
            </div>

            <div className="report-modal-footer">
              <button type="button" className="btn-modal-close" onClick={() => setGenAccountModalOpen(false)}>
                மூடுக (Close Window)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MODAL 2: Cheque Book Register & Statement                     */}
      {/* ───────────────────────────────────────────────────────────── */}
      {chequeBookModalOpen && (
        <div className="report-modal-overlay" onClick={() => setChequeBookModalOpen(false)}>
          <div className="report-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '1100px' }}>
            <div className="report-modal-header" style={{ background: 'linear-gradient(90deg, #1e40af 0%, #2563eb 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CreditCard size={22} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem' }}>
                    Cheque Book Register & Statement (காசோலை புத்தகம் அறிக்கை)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#dbeafe' }}>
                    SBI - General Account (A/C: 10923847291) வழி வழங்கப்பட்ட காசோலைகளின் பட்டியல்
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadChequeBookPDF}
                  title="Download Cheque Book Statement as PDF"
                >
                  <Download size={14} /> PDF
                </button>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadChequeBookExcel}
                  title="Download Cheque Book Statement as Excel"
                >
                  <FileSpreadsheet size={14} /> Excel
                </button>
                <button 
                  type="button" 
                  className="report-modal-close-btn" 
                  onClick={() => setChequeBookModalOpen(false)}
                  title="Close (மூடுக)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              
              {/* Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#1e40af', fontWeight: '700' }}>வழங்கப்பட்ட மொத்த காசோலைகள்</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#1e3a8a', marginTop: '2px' }}>{chequeBookRecords.length} Cheques</div>
                </div>
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#991b1b', fontWeight: '700' }}>காசோலை மூலம் வழங்கப்பட்ட மொத்த தொகை</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#dc2626', marginTop: '2px' }}>{formatINR(totalChequeDisbursed)}</div>
                </div>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: '700' }}>தற்போதைய General Bank இருப்பு</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#15803d', marginTop: '2px' }}>{formatINR(genAccountBankBalance)}</div>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Search size={16} color="#64748b" />
                  <input 
                    type="text"
                    placeholder="Search Cheque #, Due Sheet #, Payee..."
                    className="modal-search-input"
                    value={chequeSearch}
                    onChange={(e) => setChequeSearch(e.target.value)}
                  />
                  {chequeSearch && (
                    <button type="button" onClick={() => setChequeSearch('')} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}>
                      <X size={16} />
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '0.80rem', color: '#64748b' }}>
                  காட்டப்படும் பதிவுகள்: <strong>{filteredChequeRecords.length}</strong> / {chequeBookRecords.length}
                </span>
              </div>

              {/* Data Table */}
              <div style={{ overflowX: 'auto' }}>
                <table className="modal-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '50px', textAlign: 'center' }}>Sl.No</th>
                      <th style={{ width: '100px' }}>Date</th>
                      <th style={{ width: '120px' }}>Cheque No</th>
                      <th style={{ width: '110px' }}>Due Sheet No</th>
                      <th style={{ width: '180px' }}>Bank Account</th>
                      <th>Payee / Details / Reasons</th>
                      <th style={{ textAlign: 'right', width: '130px' }}>Payment (₹)</th>
                      <th style={{ width: '100px', textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredChequeRecords.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                          எந்தக் காசோலைப் பதிவும் இல்லை (No Cheque records found).
                        </td>
                      </tr>
                    ) : (
                      filteredChequeRecords.map((r, idx) => (
                        <tr key={r.id || idx} style={{ background: idx % 2 === 0 ? '#f8fafc' : '#ffffff' }}>
                          <td style={{ textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                          <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap' }}>{r.date || '-'}</td>
                          <td style={{ fontWeight: '800', color: '#1e40af', fontFamily: 'Consolas' }}>{r.referenceNumber || '-'}</td>
                          <td style={{ fontWeight: '700', color: '#0369a1' }}>{r.dueSheetNo || '-'}</td>
                          <td style={{ fontSize: '0.80rem', color: '#475569' }}>{r.bankAccount || 'SBI - General Account'}</td>
                          <td style={{ fontWeight: '600', color: '#0f172a' }}>{r.details || r.particulars || r.employeeName || '-'}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', color: '#1e40af' }}>
                            {formatINR(r.paidAmount || r.expenditureAmount || r.dueAmount || 0)}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800' }}>
                              ISSUED
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                    <tr className="modal-total-row">
                      <td colSpan={6} style={{ color: '#1e40af', fontWeight: '800' }}>
                        TOTAL CHEQUE DISBURSEMENTS (மொத்த காசோலை பட்டுவாடா)
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '900', color: '#1e40af', fontSize: '1rem' }}>
                        {formatINR(totalChequeDisbursed)}
                      </td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>

            </div>

            <div className="report-modal-footer">
              <button type="button" className="btn-modal-close" onClick={() => setChequeBookModalOpen(false)}>
                மூடுக (Close Window)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MODAL 3: Cash Receipts Book Register & Statement              */}
      {/* ───────────────────────────────────────────────────────────── */}
      {cashReceiptsModalOpen && (
        <div className="report-modal-overlay" onClick={() => setCashReceiptsModalOpen(false)}>
          <div className="report-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '1100px' }}>
            <div className="report-modal-header" style={{ background: 'linear-gradient(90deg, #15803d 0%, #166534 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Wallet size={22} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem' }}>
                    Cash Receipts Book Register & Statement (ரொக்க ரசீது புத்தகம் அறிக்கை)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#dcfce7' }}>
                    அலுவலக ரொக்கப் பரிவர்த்தனைகள் (Receipts & Payments) நேரடி அறிக்கை
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadCashReceiptsPDF}
                  title="Download Cash Receipts Book Statement as PDF"
                >
                  <Download size={14} /> PDF
                </button>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadCashReceiptsExcel}
                  title="Download Cash Receipts Book Statement as Excel"
                >
                  <FileSpreadsheet size={14} /> Excel
                </button>
                <button 
                  type="button" 
                  className="report-modal-close-btn" 
                  onClick={() => setCashReceiptsModalOpen(false)}
                  title="Close (மூடுக)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              
              {/* Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: '700' }}>மொத்த ரொக்க வரவு (Cash Receipts)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#15803d', marginTop: '2px' }}>{formatINR(totalCashReceived)}</div>
                </div>
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#991b1b', fontWeight: '700' }}>மொத்த ரொக்க பட்டுவாடா / செலவு (Cash Payments)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#dc2626', marginTop: '2px' }}>{formatINR(totalCashDisbursed)}</div>
                </div>
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#1e40af', fontWeight: '700' }}>அலுவலக ரொக்க கையிருப்பு (Office Cash Balance)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#1e3a8a', marginTop: '2px' }}>{formatINR(cashBalance)}</div>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Search size={16} color="#64748b" />
                  <input 
                    type="text"
                    placeholder="Search CR No, Due Sheet #, Particulars..."
                    className="modal-search-input"
                    value={cashSearch}
                    onChange={(e) => setCashSearch(e.target.value)}
                  />
                  {cashSearch && (
                    <button type="button" onClick={() => setCashSearch('')} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}>
                      <X size={16} />
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '0.80rem', color: '#64748b' }}>
                  காட்டப்படும் பதிவுகள்: <strong>{filteredCashRecords.length}</strong> / {cashReceiptRecords.length}
                </span>
              </div>

              {/* Data Table */}
              <div style={{ overflowX: 'auto' }}>
                <table className="modal-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '50px', textAlign: 'center' }}>Sl.No</th>
                      <th style={{ width: '100px' }}>Date</th>
                      <th style={{ width: '120px' }}>CR / Ref No</th>
                      <th style={{ width: '110px' }}>Due Sheet No</th>
                      <th style={{ width: '90px', textAlign: 'center' }}>Type</th>
                      <th>Particulars / Details / Reasons</th>
                      <th style={{ textAlign: 'right', width: '120px' }}>Receipt (₹)</th>
                      <th style={{ textAlign: 'right', width: '120px' }}>Payment (₹)</th>
                      <th style={{ width: '90px', textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCashRecords.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                          எந்த ரொக்கப் பதிவும் இல்லை (No Cash records found).
                        </td>
                      </tr>
                    ) : (
                      filteredCashRecords.map((r, idx) => {
                        const isRec = r.transactionType === 'Received' || r.receivedPayment === 'Received';
                        const recAmt = isRec ? (r.receiptAmount || r.paidAmount || r.dueAmount || 0) : 0;
                        const payAmt = !isRec ? (r.paidAmount || r.expenditureAmount || r.dueAmount || 0) : 0;
                        return (
                          <tr key={r.id || idx} style={{ background: idx % 2 === 0 ? '#f8fafc' : '#ffffff' }}>
                            <td style={{ textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                            <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap' }}>{r.date || '-'}</td>
                            <td style={{ fontWeight: '800', color: isRec ? '#166534' : '#991b1b', fontFamily: 'Consolas' }}>
                              {r.referenceNumber || '-'}
                            </td>
                            <td style={{ fontWeight: '700', color: '#0369a1' }}>{r.dueSheetNo || '-'}</td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '4px',
                                fontSize: '0.72rem',
                                fontWeight: '800',
                                background: isRec ? '#dcfce7' : '#fee2e2',
                                color: isRec ? '#166534' : '#991b1b'
                              }}>
                                {isRec ? 'RECEIPT' : 'PAYMENT'}
                              </span>
                            </td>
                            <td style={{ fontWeight: '600', color: '#0f172a' }}>{r.details || r.particulars || r.employeeName || '-'}</td>
                            <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700', color: '#16a34a' }}>
                              {recAmt > 0 ? formatINR(recAmt) : '-'}
                            </td>
                            <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700', color: '#dc2626' }}>
                              {payAmt > 0 ? formatINR(payAmt) : '-'}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{ background: '#f1f5f9', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontSize: '0.70rem', fontWeight: '700' }}>
                                RECORDED
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                    <tr className="modal-total-row">
                      <td colSpan={6} style={{ color: '#166534', fontWeight: '800' }}>
                        TOTAL CASH BOOK TRANSACTIONS (மொத்த ரொக்கப் பரிவர்த்தனைகள்)
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '900', color: '#16a34a' }}>
                        {formatINR(totalCashReceived)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '900', color: '#dc2626' }}>
                        {formatINR(totalCashDisbursed)}
                      </td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>

            </div>

            <div className="report-modal-footer">
              <button type="button" className="btn-modal-close" onClick={() => setCashReceiptsModalOpen(false)}>
                மூடுக (Close Window)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MODAL 4: Due Sheet Register Report                            */}
      {/* ───────────────────────────────────────────────────────────── */}
      {dueSheetModalOpen && (
        <div className="report-modal-overlay" onClick={() => setDueSheetModalOpen(false)}>
          <div className="report-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="report-modal-header" style={{ background: 'linear-gradient(90deg, #7e22ce 0%, #9333ea 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileText size={22} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem' }}>
                    Due Sheet Register Report (Live)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#f3e8ff' }}>
                    ட்யூ ஷீட் பதிவேடு (நேரடி செலவு & நிலுவை அறிக்கை)
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadStage1PDF}
                  title="Download PDF"
                >
                  <Download size={14} /> PDF
                </button>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadStage1Excel}
                  title="Download Excel"
                >
                  <FileSpreadsheet size={14} /> Excel
                </button>
                <button 
                  type="button" 
                  className="report-modal-close-btn" 
                  onClick={() => setDueSheetModalOpen(false)}
                  title="Close (மூடுக)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                  Total Records: <strong>{dueSheets.length}</strong> | Click any row to record an adjustment / reimbursement.
                </span>
                <span style={{ background: '#fef3c7', color: '#92400e', padding: '4px 10px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700' }}>
                  Pending Amount: {formatINR(totalDuePending)}
                </span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="modal-data-table">
                  <thead>
                    <tr>
                      <th>Due Sheet No</th>
                      <th>Date</th>
                      <th>Beneficiary & Particulars</th>
                      <th style={{ textAlign: 'right' }}>Expense / Due (₹)</th>
                      <th style={{ textAlign: 'right' }}>Paid (₹)</th>
                      <th style={{ textAlign: 'right' }}>Pending (₹)</th>
                      <th>Status / Route</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dueSheetRows.map(row => (
                      <tr key={row.id} onClick={() => handleSettleDueSheet(row.id)} title="Click to record adjustment / reimbursement" style={{ cursor: 'pointer' }}>
                        <td style={{ fontWeight: '800', color: '#991b1b' }}>{row.dueSheetNo}</td>
                        <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap' }}>{row.date}</td>
                        <td>{row.particulars || row.details || row.employeeName}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700' }}>
                          {row.dueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas' }}>
                          {row.paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', color: '#dc2626' }}>
                          {row.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            background: row.pendingAmount > 0 ? '#fef3c7' : '#dcfce7',
                            color: row.pendingAmount > 0 ? '#92400e' : '#166534'
                          }}>
                            {row.pendingAmount > 0 ? 'LIVE DUE' : 'ADJUSTED'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="modal-summary-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: '700', color: '#1e293b' }}>Total Live Due Pending</span>
                  <span style={{ fontWeight: '900', fontSize: '1.15rem', color: '#dc2626', fontFamily: 'Consolas' }}>
                    {formatINR(totalDuePending)}
                  </span>
                </div>
              </div>
            </div>

            <div className="report-modal-footer">
              <button type="button" className="btn-modal-close" onClick={() => setDueSheetModalOpen(false)}>
                மூடுக (Close Window)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* MODAL 3: Account Book Tally Statement Report                 */}
      {/* ───────────────────────────────────────────────────────────── */}
      {tallyModalOpen && (
        <div className="report-modal-overlay" onClick={() => setTallyModalOpen(false)}>
          <div className="report-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '750px' }}>
            <div className="report-modal-header" style={{ background: 'linear-gradient(90deg, #1d4ed8 0%, #0284c7 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={22} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem' }}>
                    Account Book Tally Statement (Live)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#dbeafe' }}>
                    கணக்குப் புத்தக ஒப்புமை (நேரடி சரிபார்ப்பு அறிக்கை)
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  type="button" 
                  className="modal-action-btn" 
                  onClick={handleDownloadTallyPDF}
                  title="Download PDF"
                >
                  <Download size={14} /> PDF
                </button>
                <button 
                  type="button" 
                  className="report-modal-close-btn" 
                  onClick={() => setTallyModalOpen(false)}
                  title="Close (மூடுக)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              <table className="modal-data-table">
                <thead>
                  <tr>
                    <th>Particulars</th>
                    <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Account Book Standard Balance</td>
                    <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700' }}>
                      {accountBookBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td>Bank Balance</td>
                    <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '600', color: '#1d4ed8' }}>
                      {bankBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td>Cash Balance</td>
                    <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '600', color: '#15803d' }}>
                      {cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr style={{ background: '#f5f3ff', color: '#6b21a8' }}>
                    <td>Due Sheet Pending Amount (Live)</td>
                    <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700' }}>
                      {totalDuePending.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr style={{ background: '#e0f2fe', fontWeight: '800' }}>
                    <td>Bank + Cash + Due Sheet Total</td>
                    <td style={{ textAlign: 'right', fontFamily: 'Consolas', color: '#1e40af', fontSize: '1rem' }}>
                      {totalBankCashDueSheet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: '700' }}>Excess / Minus Amount</td>
                    <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', color: tallyDifference === 0 ? '#16a34a' : tallyDifference > 0 ? '#0284c7' : '#dc2626' }}>
                      {tallyDifference.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: '700' }}>Tally Status</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`tally-status-badge ${tallyStatus.type === 'tally' ? 'status-tally' : tallyStatus.type === 'excess' ? 'status-excess' : 'status-minus'}`}>
                        {tallyStatus.badge}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ marginTop: '16px', padding: '12px 14px', background: tallyStatus.type === 'tally' ? '#f0fdf4' : '#fffbeb', border: `1px solid ${tallyStatus.type === 'tally' ? '#bbf7d0' : '#fde68a'}`, borderRadius: '8px', fontSize: '0.85rem' }}>
                <strong>Status Detail:</strong> {tallyStatus.desc}
              </div>
            </div>

            <div className="report-modal-footer">
              <button type="button" className="btn-modal-close" onClick={() => setTallyModalOpen(false)}>
                மூடுக (Close Window)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="tally-footer">
        <div>Govt Hospital Virudhachalam | Accurate Accounts | Transparent Finance</div>
        <div className="tally-footer-motto">
          <span>❤️</span> Service to Society & Better Healthcare
        </div>
      </footer>
    </div>
  );
};

export default CashBalanceTallyDashboard;
