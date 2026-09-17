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
import CashBookEntryForm from './CashBookEntryForm';
import BankStatementRequestModal from './BankStatementRequestModal';
import './CashBalanceTallyDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
import { GHVDM_CASH_FLOW_STORAGE_KEY } from './accountsConstants';
export { GHVDM_CASH_FLOW_STORAGE_KEY };

// Purge previous cached cash flow mock data from browser storage
['ghvdm_office_cash_flow_v1', 'ghvdm_office_cash_flow_v2'].forEach(k => {
  try { localStorage.removeItem(k); } catch (e) {}
});

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDateDMY = (dateVal) => {
  if (!dateVal) return '-';
  const str = String(dateVal).trim();
  if (!str || str === '-') return '-';
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) return str;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const [y, m, d] = str.slice(0, 10).split('-');
    return `${d}-${m}-${y}`;
  }
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

// Initial default due sheet records: Empty by default (Petty Cash Temporary Advance records removed)
const DEFAULT_DUE_SHEETS = [];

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
  const [isNewEntryModalOpen, setIsNewEntryModalOpen] = useState(false);
  const [bankStatementModalOpen, setBankStatementModalOpen] = useState(false);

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

  const getTodayISO = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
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
      openingBalance: 0.00,
      totalReceipt: 0.00,
      totalExpenditure: 0.00,
      cashBalance: 0.00,
      bankBalance: 0.00,
      genAccountBankBalance: 0.00,
      dueSheetExpenseTotal: 0.00,
      dueSheets: []
    };
  };

  const initialValues = useMemo(() => getStoredState(), []);

  // Grand Total & Cash Flow States
  const [openingBalance, setOpeningBalance] = useState(initialValues.openingBalance || 0.00);
  const [totalReceipt, setTotalReceipt] = useState(initialValues.totalReceipt || 0.00);
  const [totalExpenditure, setTotalExpenditure] = useState(initialValues.totalExpenditure || 0.00);
  const [cashBalance, setCashBalance] = useState(initialValues.cashBalance !== undefined ? initialValues.cashBalance : 0.00);
  const [bankBalance, setBankBalance] = useState(initialValues.bankBalance !== undefined ? initialValues.bankBalance : 0.00);
  
  // General Account (Serial No. 1–8) Bank Balance
  const [genAccountBankBalance, setGenAccountBankBalance] = useState(initialValues.genAccountBankBalance !== undefined ? initialValues.genAccountBankBalance : 0.00);
  const [dueSheetExpenseTotal, setDueSheetExpenseTotal] = useState(initialValues.dueSheetExpenseTotal || 0.00);
  
  // Authoritative SQL Balances fetcher
  const fetchSQLBalances = async () => {
    try {
      const today = getTodayISO();
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
      const [absRes, dueRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${today}&endDate=${today}&t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=2000-01-01&endDate=${today}&t=${Date.now()}`, { headers }).catch(() => null)
      ]);

      if (absRes && absRes.ok) {
        const data = await absRes.json();
        const cBal = Number(data.totalCashBalance) || 0;
        const bBal = Number(data.generalBankBalance) || 0;
        const opBal = Number(data.totalOpeningBalance) || 0;
        const totRec = Number(data.totalReceived) || 0;
        const totExp = Number(data.totalExpenditure) || 0;
        const dExp = Number(data.dueSheetExpense) || 0;

        setCashBalance(cBal);
        setBankBalance(bBal);
        setGenAccountBankBalance(bBal);
        setOpeningBalance(opBal);
        setTotalReceipt(totRec);
        setTotalExpenditure(totExp);
        setDueSheetExpenseTotal(dExp);
      }

      if (dueRes && dueRes.ok) {
        const dsList = await dueRes.json();
        if (Array.isArray(dsList) && dsList.length > 0) {
          const mapped = dsList.map(ds => ({
            id: ds.id,
            dueSheetNo: ds.dueSheetNo,
            receivedPayment: (ds.expenditureAmount && Number(ds.expenditureAmount) > 0) ? 'Payment' : 'Received',
            transactionType: (ds.expenditureAmount && Number(ds.expenditureAmount) > 0) ? 'Payment' : 'Received',
            date: formatDateDMY(ds.entryDate),
            entryDate: ds.entryDate,
            referenceType: ds.transferMode === 'CASH' ? 'Cash' : 'Cheque',
            referenceNumber: ds.chequeNo || ds.remarks || '-',
            details: ds.details,
            particulars: ds.details,
            transferMode: ds.transferMode || 'BANK',
            dueAmount: Number(ds.expenditureAmount || ds.amountReceivedFrom || 0),
            paidAmount: Number(ds.expenditureAmount || 0),
            receiptAmount: Number(ds.amountReceivedFrom || 0),
            expenditureAmount: Number(ds.expenditureAmount || 0),
            balance: Number(ds.balance || 0),
            employeeName: ds.details
          }));
          setDueSheets(mapped);
        } else if (Array.isArray(dsList) && dsList.length === 0) {
          setDueSheets([]);
        }
      }
    } catch (e) {
      console.warn('fetchSQLBalances error:', e);
    }
  };

  // Live listener for Cash / Cheque / Ledger entry updates across the application
  useEffect(() => {
    fetchSQLBalances();
    const handleSync = () => {
      fetchSQLBalances();
    };
    window.addEventListener('ghvdm_ledger_updated', handleSync);
    window.addEventListener('ghvdm-transactions-updated', handleSync);
    window.addEventListener('ghvdm-duesheet-updated', handleSync);
    window.addEventListener('ghvdm-cashflow-updated', handleSync);
    window.addEventListener('ghvdm-contra-updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('ghvdm_ledger_updated', handleSync);
      window.removeEventListener('ghvdm-transactions-updated', handleSync);
      window.removeEventListener('ghvdm-duesheet-updated', handleSync);
      window.removeEventListener('ghvdm-cashflow-updated', handleSync);
      window.removeEventListener('ghvdm-contra-updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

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
  // 1. Cheque Book Form (Bank Disbursements)
  // ─────────────────────────────────────────────────────────────
  const [chequeForm, setChequeForm] = useState({
    date: getTodayDDMMYYYY(),
    chequeNo: '',
    bankAccount: 'SBI - General Account (A/C: 11074361834)',
    invoiceStatus: 'Invoice received',
    payeeDetails: '',
    amount: ''
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Cash Receipts Book Form (Cash Transactions)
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

  // General Account (Serial No. 1 to 8) Ledgers
  const BASE_GEN_BANK_TOTAL = 0.00;
  const genBankDelta = genAccountBankBalance - BASE_GEN_BANK_TOTAL;

  const genAccountLedgers = useMemo(() => [
    { sNo: 1, name: 'UDPR', opening: 0.00, cash: cashBalance, bank: 0.00 },
    { sNo: 2, name: 'PA GEN', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 3, name: 'Blood Bank', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 4, name: 'Training Fee', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 5, name: 'Hospital Service', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 6, name: 'Sale of X-Ray Films', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 7, name: 'Other Receipts', opening: 0.00, cash: 0.00, bank: 0.00 },
    { sNo: 8, name: 'Subsidiary Cash Book', opening: 0.00, cash: 0.00, bank: Math.round(genBankDelta * 100) / 100 }
  ], [cashBalance, genBankDelta]);

  const genAccountBankTotal = genAccountBankBalance;
  const genAccountCashTotal = cashBalance;
  const genAccountTotal = Math.round((genAccountCashTotal + genAccountBankTotal) * 100) / 100;

  // ─────────────────────────────────────────────────────────────
  // ROUTE 3: General Bank Deposit Form
  // ─────────────────────────────────────────────────────────────
  const [depositForm, setDepositForm] = useState({
    amount: '',
    bank: 'SBI - General Account (A/C: 11074361834)',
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
  const accountBookBalance = openingBalance + totalReceipt - totalExpenditure;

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
      const pcKey = 'petty_cash_temporary_advance_data_v5';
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
  // 1. SUBMIT: Cheque Book Entry
  // ─────────────────────────────────────────────────────────────
  const handleChequeBookSubmit = async (e) => {
    e.preventDefault();
    const amt = parseFloat(chequeForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid amount.');
      return;
    }
    if (!chequeForm.chequeNo.trim()) {
      triggerAlert('error', 'Please enter Cheque Number.');
      return;
    }

    const assignedDsNo = nextDueSheetNo;
    const entryDate = (chequeForm.date || getTodayDDMMYYYY()).split('-').reverse().join('-');

    const newEntry = {
      id: Date.now(),
      dueSheetNo: assignedDsNo,
      receivedPayment: 'Payment',
      transactionType: 'Payment',
      invoiceStatus: chequeForm.invoiceStatus,
      date: chequeForm.date || getTodayDDMMYYYY(),
      entryDate: entryDate,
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

    // Save directly to SQL Database via API (Due Sheet & Account Transaction)
    try {
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': 'Bearer ' + token } : {}) };
      await fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          dueSheetNo: assignedDsNo,
          entryDate: entryDate,
          details: chequeForm.payeeDetails || 'Cheque Disbursement',
          expenditureAmount: amt,
          receiptAmount: 0,
          adjustedAmount: 0,
          balance: amt,
          status: 'PENDING',
          chequeNo: chequeForm.chequeNo.trim(),
          chequeDate: entryDate,
          remarks: `Cheque #${chequeForm.chequeNo.trim()} - ${chequeForm.payeeDetails || 'Disbursement'}`
        })
      });

      await fetch(`${API_BASE_URL}/api/accounts/transactions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          transactionDate: entryDate,
          voucherNo: assignedDsNo,
          chequeNo: chequeForm.chequeNo.trim(),
          chequeDate: entryDate,
          details: `Due Sheet Expense: ${chequeForm.payeeDetails || 'General Account Cheque'}`,
          expenditureAmount: amt,
          receiptAmount: 0,
          transactionMode: 'BANK',
          bankAccountNo: chequeForm.bankAccount || '11074361834',
          ledger: { id: 0, ledgerName: 'General Account' },
          createdBy: 'Admin'
        })
      }).catch(e => console.warn('Tx sync note', e));
    } catch (saveErr) {
      console.warn('SQL save error in Cheque Book:', saveErr);
    }

    // Instantly sync live state from backend SQL
    await fetchSQLBalances();
    syncDueSheetToPettyCash(newEntry, 'BANK', amt, chequeForm.chequeNo.trim(), chequeForm.payeeDetails);

    // Dispatch real-time recalculation events across all modules
    window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: newEntry }));
    window.dispatchEvent(new CustomEvent('ghvdm-duesheet-updated', { detail: newEntry }));
    window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: newEntry }));
    window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: newEntry }));
    window.dispatchEvent(new Event('storage'));

    triggerAlert(
      'success', 
      `✅ Cheque Book Entry (Cheque #${chequeForm.chequeNo} | ${assignedDsNo}) saved in SQL & all accounts recalculated!`
    );

    setChequeForm({
      date: getTodayDDMMYYYY(),
      chequeNo: '',
      bankAccount: 'SBI - General Account (A/C: 11074361834)',
      invoiceStatus: 'Invoice received',
      payeeDetails: '',
      amount: ''
    });
  };

  // ─────────────────────────────────────────────────────────────
  // 2. SUBMIT: Cash Receipts Book Entry
  // ─────────────────────────────────────────────────────────────
  const handleCashReceiptSubmit = async (e) => {
    e.preventDefault();
    const amt = parseFloat(cashReceiptForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid amount.');
      return;
    }

    const isPayment = cashReceiptForm.transactionType === 'Payment';
    const assignedDsNo = nextDueSheetNo;
    const voucherRef = cashReceiptForm.voucherNo.trim() || (isPayment ? `VR-${Date.now().toString().slice(-4)}` : `CR-${Date.now().toString().slice(-4)}`);
    const entryDate = (cashReceiptForm.date || getTodayDDMMYYYY()).split('-').reverse().join('-');

    const newEntry = {
      id: Date.now(),
      dueSheetNo: assignedDsNo,
      receivedPayment: cashReceiptForm.transactionType,
      transactionType: cashReceiptForm.transactionType,
      invoiceStatus: cashReceiptForm.invoiceStatus,
      date: cashReceiptForm.date || getTodayDDMMYYYY(),
      entryDate: entryDate,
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

    // Save directly to SQL Database via API (Due Sheet & Account Transaction)
    try {
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': 'Bearer ' + token } : {}) };
      if (isPayment) {
        await fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            dueSheetNo: assignedDsNo,
            entryDate: entryDate,
            details: cashReceiptForm.details || 'Cash Payment',
            expenditureAmount: amt,
            receiptAmount: 0,
            adjustedAmount: 0,
            balance: amt,
            status: 'PENDING',
            remarks: voucherRef
          })
        });
      }

      await fetch(`${API_BASE_URL}/api/accounts/transactions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          transactionDate: entryDate,
          voucherNo: voucherRef,
          details: cashReceiptForm.details || (isPayment ? 'Office Cash Payment' : 'Office Cash Receipt'),
          expenditureAmount: isPayment ? amt : 0,
          receiptAmount: !isPayment ? amt : 0,
          transactionMode: 'CASH',
          ledger: { id: 1, ledgerName: 'UDPR' },
          createdBy: 'Admin'
        })
      }).catch(e => console.warn('Tx sync note', e));
    } catch (saveErr) {
      console.warn('SQL save error in Cash Receipt:', saveErr);
    }

    // Instantly sync live state from backend SQL
    await fetchSQLBalances();

    if (isPayment) {
      syncDueSheetToPettyCash(newEntry, 'CASH', amt, voucherRef, cashReceiptForm.details);
    }

    // Dispatch real-time recalculation events across all modules
    window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: newEntry }));
    window.dispatchEvent(new CustomEvent('ghvdm-duesheet-updated', { detail: newEntry }));
    window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: newEntry }));
    window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: newEntry }));
    window.dispatchEvent(new Event('storage'));

    triggerAlert(
      'success', 
      `✅ Cash Receipts Book Entry (${voucherRef} | ${assignedDsNo}) saved in SQL & all accounts recalculated!`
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
      doc.text("Cheque Book Statement (Bank Disbursements)", 14, 21);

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
      doc.text("Cash Receipts Book Statement", 14, 21);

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
      doc.text("General Account (Serial No. 1 to 8 Statement)", 14, 21);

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
  // 2. SUBMIT: ROUTE 2 - General Bank Deposit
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
    // 1. On Deposit to Bank:
    // 2. Deducts Cash Balance.
    // 3. Increases General Bank Balance.
    // 4. Total Cash + Bank remains constant.
    // Example:
    // Deposit Amount : ₹ 50,000
    // Cash decreases
    // Bank increases
    // Total remains constant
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
      `✅ Route 2 Success: ₹${amt.toLocaleString('en-IN')} deposited into General Bank (${depositForm.bank}). Cash Balance: ₹${updatedCash.toLocaleString('en-IN')} | General Account Bank: ₹${updatedGenBank.toLocaleString('en-IN')}. Total remains constant.`
    );

    setDepositForm({
      amount: '',
      bank: depositForm.bank,
      depositDate: getTodayDDMMYYYY(),
      challanNo: '',
      receiptFile: null
    });
  };

  // Reset to Initial Clean Baseline (₹0.00)
  const handleResetToBaseline = () => {
    if (window.confirm('Reset all values to clean baseline (₹0.00)?')) {
      const initCash = 0.00;
      const initBank = 0.00;
      const initGenBank = 0.00;
      const initExpense = 0.00;
      const initSheets = [];
      setCashBalance(initCash);
      setBankBalance(initBank);
      setGenAccountBankBalance(initGenBank);
      setDueSheetExpenseTotal(initExpense);
      setDueSheets(initSheets);
      persistState(initCash, initBank, initExpense, initSheets, initGenBank);
      triggerAlert('info', 'Reset complete: Clean baseline restored to ₹0.00.');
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
        
        {/* Main Content Area */}
        <main className="tally-content-area">
          
          {/* LIVE REPORT ON TOP */}
          <div className="live-report-top-bar">
            {/* 1. Cash Balance */}
            <div 
              className="gt-clickable-card gt-cash-card live-report-card" 
              onClick={scrollToCashMgmt}
              title="Click to manage office locker cash balance"
            >
              <div className="gt-card-left" style={{ color: '#15803d' }}>
                <Wallet size={18} /> <span>Cash Balance</span>
              </div>
              <div className="gt-card-right" style={{ color: '#15803d' }}>
                <span>{formatINR(cashBalance)}</span>
                <ChevronRight size={16} />
              </div>
            </div>

            {/* 2. Bank Balance */}
            <div 
              className="gt-clickable-card gt-bank-card live-report-card"
              onClick={() => bankDepositRef.current?.scrollIntoView({ behavior: 'smooth' })}
              title="General Bank Account Balance"
            >
              <div className="gt-card-left" style={{ color: '#1d4ed8' }}>
                <Landmark size={18} /> <span>Bank Balance</span>
              </div>
              <div className="gt-card-right" style={{ color: '#1d4ed8' }}>
                <span>{formatINR(bankBalance)}</span>
                <ChevronRight size={16} />
              </div>
            </div>

            {/* 3. Total (Cash + Bank) */}
            <div 
              className="gt-clickable-card gt-total-card live-report-card" 
              onClick={() => setTallyModalOpen(true)}
              title="Click to open Account Book Tally Statement report"
            >
              <div className="gt-card-left" style={{ color: '#0f172a', fontWeight: '800' }}>
                <span>Total (Cash + Bank)</span>
              </div>
              <div className="gt-card-right" style={{ color: '#1e3a8a', fontWeight: '800' }}>
                <span>{formatINR(totalCashAndBank)}</span>
              </div>
            </div>

            {/* 4. Due Sheet Pending */}
            <div 
              className="gt-clickable-card gt-due-card live-report-card" 
              onClick={() => setDueSheetModalOpen(true)}
              title="Click to view live Due Sheet register report"
            >
              <div className="gt-card-left" style={{ color: '#7e22ce' }}>
                <FileText size={18} /> <span>Due Sheet Pending</span>
              </div>
              <div className="gt-card-right" style={{ color: '#7e22ce' }}>
                <span>{formatINR(totalDuePending)}</span>
                <ChevronRight size={16} />
              </div>
            </div>

            {dueSheetExpenseTotal > 0 && (
              <div 
                className="gt-clickable-card live-report-card" 
                style={{ margin: 0, background: '#fff1f2', border: '1.5px solid #fca5a5' }} 
                onClick={() => setDueSheetModalOpen(true)}
                title="Due Sheet Expense"
              >
                <div className="gt-card-left" style={{ color: '#dc2626' }}>
                  <HeartPulse size={18} /> <span>Due Sheet Expense</span>
                </div>
                <div className="gt-card-right" style={{ color: '#dc2626' }}>
                  <span>{formatINR(dueSheetExpenseTotal)}</span>
                  <ChevronRight size={16} />
                </div>
              </div>
            )}

            {/* Live Report Tag */}
            <div className="live-report-tag" title="Real-time Account Balances">
              <span className="live-report-dot"></span>
              <span>Live Report</span>
            </div>
          </div>

          {/* Top Report Buttons Bar: Only Data Input accepted on page; All reports open separately via buttons */}
          <div className="report-launch-bar">
            <button 
              type="button" 
              className="btn-launch-report btn-launch-new-entry"
              onClick={() => setIsNewEntryModalOpen(true)}
              style={{ background: '#2563eb', color: '#ffffff', fontWeight: '800', border: 'none' }}
              title="Open Cash / Cheque Entry Form Dialog"
            >
              <Plus size={18} />
              <span>+ New Entry</span>
            </button>
  
            <button 
              type="button" 
              className="btn-launch-report btn-launch-gen"
              onClick={() => setGenAccountModalOpen(true)}
              title="Open General Account (1 to 8) Statement"
            >
              <Landmark size={18} />
              <span>📊 General Account (1 to 8) Statement</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-cheque"
              onClick={() => setChequeBookModalOpen(true)}
              title="Open Cheque Book Statement"
            >
              <CreditCard size={18} />
              <span>💳 Cheque Book Statement</span>
              <span className="launch-badge-count">{chequeBookRecords.length} Records</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-cash"
              onClick={() => setCashReceiptsModalOpen(true)}
              title="Open Cash Receipts Book Statement"
            >
              <Wallet size={18} />
              <span>💵 Cash Receipts Book Statement</span>
              <span className="launch-badge-count">{cashReceiptRecords.length} Records</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-due"
              onClick={() => setDueSheetModalOpen(true)}
              title="Open Due Sheet Register Report"
            >
              <FileText size={18} />
              <span>📋 Due Sheet Register Statement</span>
              <span className="launch-badge-count">{dueSheets.length} Records</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-tally"
              onClick={() => setTallyModalOpen(true)}
              title="Open Tally Statement Report"
            >
              <CheckCircle2 size={18} />
              <span>⚖️ Tally Statement Report</span>
              <span className={`launch-badge-status status-${tallyStatus.type}`}>{tallyStatus.badge}</span>
            </button>

            <button 
              type="button" 
              className="btn-launch-report btn-launch-bsr"
              onClick={() => setBankStatementModalOpen(true)}
              title="Generate Bank Statement Request Letter"
              style={{ background: 'linear-gradient(135deg, #0f4c81 0%, #1e40af 100%)', color: '#ffffff', border: 'none' }}
            >
              <Landmark size={18} />
              <span>🏦 Request Bank Statement</span>
            </button>
          </div>

          {/* Input Filter Tab Bar */}
          <div className="input-view-tab-bar">
            <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '4px', marginRight: '4px' }}>
              <Filter size={14} color="#0f4c81" /> Filter Entries:
            </span>
            <button 
              type="button" 
              className={`btn-input-tab ${inputFilterTab === 'ALL' ? 'tab-active' : ''}`}
              onClick={() => setInputFilterTab('ALL')}
            >
              📑 All Entries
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
          {/* 1. CHEQUE BOOK ENTRY FORM */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {(inputFilterTab === 'ALL' || inputFilterTab === 'CHEQUE') && (
            <section className="input-stage-card" ref={chequeMgmtRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #93c5fd', overflow: 'hidden', marginBottom: '20px', boxShadow: '0 4px 15px rgba(37,99,235,0.06)' }}>
              
              {/* Royal Blue Banner */}
              <div className="stage-header-banner" style={{ background: 'linear-gradient(90deg, #1e40af 0%, #2563eb 100%)', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ffffff', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.05rem', fontWeight: '800' }}>
                  <span style={{ background: '#ffffff', color: '#1e40af', width: '28px', height: '28px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: '900' }}>1</span>
                  <span>1. Cheque Book Entry</span>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.2)', padding: '4px 14px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Landmark size={15} /> General Account Bank Balance: <strong>{formatINR(genAccountBankBalance)}</strong>
                </div>
              </div>

              <div style={{ padding: '16px 20px' }}>
                
                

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
                      ⚠️ <strong>Insufficient Balance:</strong> General Account Bank balance is insufficient.
                      Available Balance: <strong>{formatINR(genAccountBankBalance)}</strong>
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
                        <option value="SBI - General Account (A/C: 11074361834)">SBI - General Account</option>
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
          {/* 2. CASH RECEIPTS BOOK ENTRY FORM */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {(inputFilterTab === 'ALL' || inputFilterTab === 'CASH') && (
            <section className="input-stage-card" ref={cashMgmtRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #86efac', overflow: 'hidden', marginBottom: '20px', boxShadow: '0 4px 15px rgba(22,163,74,0.06)' }}>
              
              {/* Emerald Green Banner */}
              <div className="stage-header-banner" style={{ background: 'linear-gradient(90deg, #15803d 0%, #166534 100%)', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ffffff', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.05rem', fontWeight: '800' }}>
                  <span style={{ background: '#ffffff', color: '#15803d', width: '28px', height: '28px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: '900' }}>2</span>
                  <span>2. Cash Receipts Book Entry</span>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.2)', padding: '4px 14px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Wallet size={15} /> Office Cash Balance: <strong>{formatINR(cashBalance)}</strong>
                </div>
              </div>

              <div style={{ padding: '16px 20px' }}>
                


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
                      ⚠️ <strong>Insufficient Balance:</strong> Office cash balance is insufficient.
                      Available Balance: <strong>{formatINR(cashBalance)}</strong>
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
                      <label>Type *</label>
                      <select 
                        value={cashReceiptForm.transactionType} 
                        onChange={(e) => setCashReceiptForm({ ...cashReceiptForm, transactionType: e.target.value })}
                        style={{ height: '36px', fontWeight: '800', color: cashReceiptForm.transactionType === 'Received' ? '#15803d' : '#b91c1c' }}
                      >
                        <option value="Payment">Payment</option>
                        <option value="Received">Received</option>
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
          {/* 3. GENERAL BANK DEPOSIT FORM */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {(inputFilterTab === 'ALL' || inputFilterTab === 'DEPOSIT') && (
            <section className="mgmt-card card-green" ref={bankDepositRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #0d9488', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 4px 15px rgba(13,148,136,0.06)' }}>
              <div className="mgmt-card-header">
                <div className="card-badge-num" style={{ background: '#0f766e' }}>3</div>
                <div className="mgmt-card-titles">
                  <div className="mgmt-card-title-en" style={{ color: '#0f766e', fontSize: '1.05rem', fontWeight: '800' }}>3. General Bank Deposit</div>
                  <div className="mgmt-card-subdesc" style={{ color: '#64748b' }}>Deposit Cash to Hospital General Bank Account (SBI)</div>
                </div>
                <Landmark className="mgmt-card-icon-corner card-header-icon" size={26} color="#0f766e" />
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
                    <option value="SBI - General Account (A/C: 11074361834)">SBI - General Account (A/C: 11074361834)</option>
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
                    <ArrowUpRight size={16} /> Deposit to Bank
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
      {/* MODAL 1: General Account (Serial No. 1 to 8) */}
      {/* ───────────────────────────────────────────────────────────── */}
      {genAccountModalOpen && (
        <div className="report-modal-overlay" onClick={() => setGenAccountModalOpen(false)}>
          <div className="report-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="report-modal-header" style={{ background: 'linear-gradient(90deg, #1e40af 0%, #0369a1 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Landmark size={22} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem' }}>
                    General Account (Serial No. 1 to 8 Ledgers Total)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#e0f2fe' }}>
                    General Account Ledger Statement (1 to 8)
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
                  title="Close"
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
                <span>Disbursements are paid from General Account (1 to 8).</span>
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
                Close Window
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
                    Cheque Book Register & Statement
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#dbeafe' }}>
                    Disbursements via SBI - General Account (A/C: 11074361834)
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
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              
              {/* Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#1e40af', fontWeight: '700' }}>Total Cheques Issued</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#1e3a8a', marginTop: '2px' }}>{chequeBookRecords.length} Cheques</div>
                </div>
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#991b1b', fontWeight: '700' }}>Total Cheque Amount</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#dc2626', marginTop: '2px' }}>{formatINR(totalChequeDisbursed)}</div>
                </div>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: '700' }}>Current General Bank Balance</div>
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
                  Showing Records: <strong>{filteredChequeRecords.length}</strong> / {chequeBookRecords.length}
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
                          No Cheque records found.
                        </td>
                      </tr>
                    ) : (
                      filteredChequeRecords.map((r, idx) => (
                        <tr key={r.id || idx} style={{ background: idx % 2 === 0 ? '#f8fafc' : '#ffffff' }}>
                          <td style={{ textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                          <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap', fontWeight: '600' }}>{formatDateDMY(r.date)}</td>
                          <td style={{ fontWeight: '800', color: '#1e40af', fontFamily: 'Consolas' }}>{r.referenceNumber || '-'}</td>
                          <td style={{ fontWeight: '700', color: '#0369a1' }}>{r.dueSheetNo || '-'}</td>
                          <td style={{ fontSize: '0.80rem', color: '#475569' }}>{r.bankAccount || 'SBI - General Account'}</td>
                          <td style={{ fontWeight: '600', color: '#0f172a' }}>{r.details || r.particulars || r.employeeName || '-'}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', fontSize: '1.25rem', color: '#1e40af', whiteSpace: 'nowrap' }}>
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
                        TOTAL CHEQUE DISBURSEMENTS
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '900', color: '#1e40af', fontSize: '1.35rem', whiteSpace: 'nowrap' }}>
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
                Close Window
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
                    Cash Receipts Book Register & Statement
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#dcfce7' }}>
                    Office Cash Transactions (Receipts & Payments) Statement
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
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="report-modal-body">
              
              {/* Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: '700' }}>Total Cash Receipts</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#15803d', marginTop: '2px' }}>{formatINR(totalCashReceived)}</div>
                </div>
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#991b1b', fontWeight: '700' }}>Total Cash Payments</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#dc2626', marginTop: '2px' }}>{formatINR(totalCashDisbursed)}</div>
                </div>
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 14px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#1e40af', fontWeight: '700' }}>Office Cash Balance</div>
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
                  Showing Records: <strong>{filteredCashRecords.length}</strong> / {cashReceiptRecords.length}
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
                          No Cash records found.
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
                            <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap', fontWeight: '600' }}>{formatDateDMY(r.date)}</td>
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
                            <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', fontSize: '1.25rem', color: '#16a34a', whiteSpace: 'nowrap' }}>
                              {recAmt > 0 ? formatINR(recAmt) : '-'}
                            </td>
                            <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '800', fontSize: '1.25rem', color: '#dc2626', whiteSpace: 'nowrap' }}>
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
                        TOTAL CASH BOOK TRANSACTIONS
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '900', fontSize: '1.35rem', color: '#16a34a', whiteSpace: 'nowrap' }}>
                        {formatINR(totalCashReceived)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '900', fontSize: '1.35rem', color: '#dc2626', whiteSpace: 'nowrap' }}>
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
                Close Window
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
                    Due Sheet Register Statement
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
                  title="Close"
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
                Close Window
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
                    Account Book Tally Statement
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
                  title="Close"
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
                Close Window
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

      {/* LEDGER CASH BOOK ENTRY MODAL DIALOG */}
      {isNewEntryModalOpen && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
            zIndex: 3000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsNewEntryModalOpen(false);
          }}
        >
          <div style={{ width: '98vw', maxWidth: '1650px', height: '94vh', maxHeight: '96vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: '18px' }}>
            <CashBookEntryForm 
              onClose={() => setIsNewEntryModalOpen(false)}
              initialCashBalance={cashBalance}
              initialGenAccountBankBalance={genAccountBankBalance}
              initialBankBalance={bankBalance}
              onSuccess={(savedDate, newTx) => {
                fetchSQLBalances();
                triggerAlert('success', '✅ Entry ' + (newTx?.voucherNo || '') + ' saved in SQL Database & all accounts recalculated!');
              }}
            />
          </div>
        </div>
      )}

      {/* Bank Statement Request Modal Dialog */}
      <BankStatementRequestModal 
        isOpen={bankStatementModalOpen}
        onClose={() => setBankStatementModalOpen(false)}
      />

    </div>
  );
};

export default CashBalanceTallyDashboard;
