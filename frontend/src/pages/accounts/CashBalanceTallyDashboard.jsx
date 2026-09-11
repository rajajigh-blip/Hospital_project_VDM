import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, Landmark, Wallet, ArrowUpRight, ArrowDownRight, 
  Upload, CheckCircle, AlertTriangle, AlertCircle, FileText, 
  Settings, ChevronRight, Home, IndianRupee, ShieldCheck,
  CheckCircle2, RefreshCw, Plus, Clock, ExternalLink, HelpCircle,
  ArrowRight, HeartPulse, UserCheck, RotateCcw, Layers, Lock,
  Save, Download, FileSpreadsheet, X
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

// Initial default due sheet records
const DEFAULT_DUE_SHEETS = [
  {
    id: 1,
    dueSheetNo: 'DS-001',
    date: '01-09-2026',
    particulars: 'Emergency Patient Welfare Assistance',
    dueAmount: 20000.00,
    paidAmount: 20000.00,
    route: 'DUE_SHEET_EXPENSE'
  },
  {
    id: 2,
    dueSheetNo: 'DS-002',
    date: '05-09-2026',
    particulars: 'Patient Food & Special Diet Welfare',
    dueAmount: 15000.00,
    paidAmount: 15000.00,
    route: 'DUE_SHEET_EXPENSE'
  }
];

const CashBalanceTallyDashboard = ({ onBackHome }) => {
  const navigate = useNavigate();

  // Highlight refs
  const cashMgmtRef = useRef(null);
  const bankDepositRef = useRef(null);

  // On-Demand Report Modal Overlays State (Reports open separately via buttons)
  const [genAccountModalOpen, setGenAccountModalOpen] = useState(false);
  const [dueSheetModalOpen, setDueSheetModalOpen] = useState(false);
  const [tallyModalOpen, setTallyModalOpen] = useState(false);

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
  // 1st Input - Payment / Due Sheet Entry Form (Matching Picture 1 & 2)
  // ─────────────────────────────────────────────────────────────
  const [stage1Form, setStage1Form] = useState({
    receivedPayment: 'Payment',
    invoiceStatus: 'Invoice received',
    date: getTodayDDMMYYYY(),
    referenceType: 'Cheque',
    referenceNumber: '',
    details: '',
    transferMode: 'BANK', // 'BANK' or 'CASH' - Disburse from Bank Account or Cash
    paymentAmount: ''
  });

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
  // ROUTE 2: General Bank Deposit Form (பொது வங்கியில் செலுத்துதல்)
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
  // Target benchmark standard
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
  const scrollToCashMgmt = () => {
    cashMgmtRef.current?.scrollIntoView({ behavior: 'smooth' });
    cashMgmtRef.current?.classList.add('ring-highlight');
    setTimeout(() => cashMgmtRef.current?.classList.remove('ring-highlight'), 2000);
  };

  const scrollToDueSheet = () => {
    dueSheetRef.current?.scrollIntoView({ behavior: 'smooth' });
    dueSheetRef.current?.classList.add('ring-highlight');
    setTimeout(() => dueSheetRef.current?.classList.remove('ring-highlight'), 2000);
  };

  // ─────────────────────────────────────────────────────────────
  // 1. SUBMIT: 1st Input - Payment / Due Sheet Entry
  // Condition: General Account (1 to 8) - பேலன்ஸ் இல்லை எனில் வழங்க முடியாது
  // ─────────────────────────────────────────────────────────────
  const handleStage1Submit = (e) => {
    e.preventDefault();
    const amt = parseFloat(stage1Form.paymentAmount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'செல்லுபடியாகும் தொகையை உள்ளிடவும் (Please enter a valid payment amount).');
      return;
    }

    // Condition: 1 முதல் 8 வரைகணக்குகளின் மொத்த தொகை (General Account) - பேலன்ஸ் இல்லை எனில் வழங்க முடியாது
    if (stage1Form.transferMode === 'CASH') {
      if (amt > cashBalance) {
        triggerAlert(
          'error', 
          `❌ வழங்க முடியாது: General Account (UDPR) ரொக்க இருப்பு போதாது! (Insufficient Cash Balance). கையிருப்பு: ₹${cashBalance.toLocaleString('en-IN')}, கோரப்பட்ட தொகை: ₹${amt.toLocaleString('en-IN')}`
        );
        return;
      }
    } else {
      if (amt > genAccountBankBalance) {
        triggerAlert(
          'error', 
          `❌ வழங்க முடியாது: General Account வங்கிக் கணக்கில் போதிய இருப்பு இல்லை! (Insufficient Bank Balance). General Bank இருப்பு: ₹${genAccountBankBalance.toLocaleString('en-IN')}, கோரப்பட்ட தொகை: ₹${amt.toLocaleString('en-IN')}`
        );
        return;
      }
    }

    // Update balances
    let updatedCash = cashBalance;
    let updatedBank = bankBalance;
    let updatedGenBank = genAccountBankBalance;
    const updatedDueExpenseTotal = Math.round((dueSheetExpenseTotal + amt) * 100) / 100;

    if (stage1Form.transferMode === 'CASH') {
      updatedCash = Math.round((cashBalance - amt) * 100) / 100;
    } else {
      updatedBank = Math.round((bankBalance - amt) * 100) / 100;
      updatedGenBank = Math.round((genAccountBankBalance - amt) * 100) / 100;
    }

    const assignedDsNo = nextDueSheetNo;
    const newEntry = {
      id: Date.now(),
      dueSheetNo: assignedDsNo,
      receivedPayment: stage1Form.receivedPayment,
      invoiceStatus: stage1Form.invoiceStatus,
      date: stage1Form.date || getTodayDDMMYYYY(),
      entryDate: (stage1Form.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
      referenceType: stage1Form.referenceType,
      referenceNumber: stage1Form.referenceNumber || '-',
      details: stage1Form.details,
      particulars: stage1Form.details || 'Due Sheet Expense',
      transferMode: stage1Form.transferMode,
      dueAmount: amt,
      paidAmount: amt,
      pendingAmount: amt,
      expenditureAmount: amt,
      employeeName: stage1Form.details,
      route: stage1Form.transferMode === 'CASH' ? 'DUE_SHEET_EXPENSE' : 'DUE_SHEET_BANK_EXPENSE',
      invoices: [
        {
          id: `inv-${Date.now()}-1`,
          companyName: stage1Form.details || 'General Vendor / Patient',
          invoiceDate: stage1Form.date || getTodayDDMMYYYY(),
          invoiceNo: stage1Form.referenceNumber || '101',
          invoiceAmount: amt,
          balance: amt
        }
      ]
    };

    const updatedDueSheets = [newEntry, ...dueSheets];
    setCashBalance(updatedCash);
    setBankBalance(updatedBank);
    setGenAccountBankBalance(updatedGenBank);
    setDueSheetExpenseTotal(updatedDueExpenseTotal);
    setDueSheets(updatedDueSheets);

    // Save to localStorage
    persistState(updatedCash, updatedBank, updatedDueExpenseTotal, updatedDueSheets, updatedGenBank);

    // Sync to Petty Cash / Due Sheet master register storage
    try {
      const pcKey = 'petty_cash_temporary_advance_data_v4';
      const existing = localStorage.getItem(pcKey);
      let list = existing ? JSON.parse(existing) : [];
      list.unshift({
        id: newEntry.id,
        dueSheetNo: assignedDsNo,
        receivedPayment: stage1Form.receivedPayment,
        invoiceStatus: stage1Form.invoiceStatus,
        entryDate: (stage1Form.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
        referenceType: stage1Form.referenceType,
        referenceNumber: stage1Form.referenceNumber || '-',
        details: stage1Form.details,
        transferMode: stage1Form.transferMode,
        expenditureAmount: amt,
        employeeName: stage1Form.details,
        employeeCode: 'BENEFICIARY',
        designation: 'Staff / Patient Welfare',
        department: stage1Form.transferMode === 'CASH' ? 'Office Locker Cash' : 'General Bank Account',
        invoices: newEntry.invoices,
        adjustedDate: '',
        amountReceivedFrom: 0,
        referenceScheme: 'General Account Disbursement',
        remarks: `Disbursed from General Account via ${stage1Form.transferMode}. Ref: ${stage1Form.referenceNumber || '-'}`,
        finalStatus: 'Pending Adjustment'
      });
      localStorage.setItem(pcKey, JSON.stringify(list));
    } catch (e) {
      console.warn('Could not update petty cash storage', e);
    }

    // Sync to backend if accessible
    try {
      fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accountsToken')}`
        },
        body: JSON.stringify({
          dueSheetNo: assignedDsNo,
          entryDate: (stage1Form.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
          details: stage1Form.details,
          expenditureAmount: amt,
          adjustedAmount: 0,
          balance: amt,
          status: 'PENDING',
          remarks: `General Account ${stage1Form.transferMode} disbursement. Ref: ${stage1Form.referenceNumber || '-'}`
        })
      }).catch(e => console.log('Backend sync offline', e));
    } catch (e) {}

    triggerAlert(
      'success', 
      `✅ 1st Input Entry ${assignedDsNo} வெற்றிகரமாக சேமிக்கப்பட்டது! ${stage1Form.transferMode === 'CASH' ? 'ரொக்கத்திலிருந்து (Cash Balance)' : 'வங்கிகணக்கிலிருந்து (Bank Balance)'} ₹${amt.toLocaleString('en-IN')} வழங்கப்பட்டது.`
    );

    // Reset Form
    setStage1Form({
      receivedPayment: 'Payment',
      invoiceStatus: 'Invoice received',
      date: getTodayDDMMYYYY(),
      referenceType: stage1Form.transferMode === 'CASH' ? 'Cash' : 'Cheque',
      referenceNumber: '',
      details: '',
      transferMode: stage1Form.transferMode,
      paymentAmount: ''
    });
  };

  // Stage 1 Reports (Matching Picture 1: PDF & Excel Download)
  const handleDownloadStage1Excel = () => {
    try {
      const rows = dueSheets.map((ds, idx) => {
        const dsNum = ds.dueSheetNo ? ds.dueSheetNo.replace(/^DS-0*/i, '') || ds.dueSheetNo : (idx + 1);
        const amt = parseFloat(ds.expenditureAmount || ds.dueAmount || 0);
        return {
          'Due Sheet No': isNaN(Number(dsNum)) ? dsNum : Number(dsNum),
          'Reference Number': ds.referenceNumber && ds.referenceNumber !== '-' ? ds.referenceNumber : '',
          'Details *': ds.employeeName || ds.details || ds.particulars || '',
          'Reasons': ds.details || ds.particulars || '',
          'Payment (₹)': amt > 0 ? amt : ''
        };
      });

      const totalPayment = dueSheets.reduce((sum, ds) => sum + (parseFloat(ds.expenditureAmount || ds.dueAmount || 0)), 0);
      rows.push({
        'Due Sheet No': 'Total',
        'Reference Number': '',
        'Details *': '',
        'Reasons': '',
        'Payment (₹)': totalPayment
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 25 }, { wch: 25 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, ws, "Stage 1 Payment Report");
      XLSX.writeFile(wb, `Stage1_Payment_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
      triggerAlert('success', 'Stage 1 Excel report downloaded successfully!');
    } catch (err) {
      console.error('Stage 1 Excel Error', err);
      triggerAlert('error', 'Failed to generate Stage 1 Excel report');
    }
  };

  const handleDownloadStage1PDF = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 14);
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Stage 1 - Payment / Due Sheet Register Report", 14, 21);

      const tableRows = dueSheets.map((ds, idx) => {
        const dsNum = ds.dueSheetNo ? ds.dueSheetNo.replace(/^DS-0*/i, '') || ds.dueSheetNo : (idx + 1);
        const amt = parseFloat(ds.expenditureAmount || ds.dueAmount || 0);
        return [
          dsNum,
          ds.referenceNumber && ds.referenceNumber !== '-' ? ds.referenceNumber : '-',
          ds.employeeName || ds.details || ds.particulars || '-',
          ds.details || ds.particulars || '-',
          amt > 0 ? `Rs. ${amt.toLocaleString('en-IN')}` : '-'
        ];
      });

      const totalPayment = dueSheets.reduce((sum, ds) => sum + (parseFloat(ds.expenditureAmount || ds.dueAmount || 0)), 0);

      autoTable(doc, {
        startY: 26,
        head: [['Due Sheet No', 'Reference Number', 'Details *', 'Reasons', 'Payment (Rs.)']],
        body: tableRows,
        foot: [['Total', '', '', '', `Rs. ${totalPayment.toLocaleString('en-IN')}`]],
        theme: 'grid',
        headStyles: { fillColor: [41, 98, 255], textColor: 255, fontStyle: 'bold', halign: 'center' },
        footStyles: { fillColor: [241, 245, 249], textColor: [30, 58, 138], fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.8 },
        columnStyles: {
          0: { halign: 'center', cellWidth: 26 },
          1: { halign: 'center', cellWidth: 34 },
          2: { cellWidth: 46 },
          3: { cellWidth: 46 },
          4: { halign: 'right', cellWidth: 32 }
        }
      });

      doc.save(`Stage1_Payment_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      triggerAlert('success', 'Stage 1 PDF report downloaded successfully!');
    } catch (err) {
      console.error('Stage 1 PDF Error', err);
      triggerAlert('error', 'Failed to generate Stage 1 PDF report');
    }
  };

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
          
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* 1. 1st Input - Payment / Due Sheet Entry (Exact Match with Picture 1)     */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          <section className="input-stage-card" ref={cashMgmtRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #cbd5e1', overflow: 'hidden', marginBottom: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
            
            {/* Dark Green Banner strictly matching Picture 1 */}
            <div className="stage-header-banner stage-1" style={{ background: 'linear-gradient(90deg, #15803d 0%, #166534 100%)', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ffffff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.05rem', fontWeight: '800' }}>
                <span style={{ background: '#ffffff', color: '#15803d', width: '28px', height: '28px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: '900' }}>1</span>
                <span>1st Input - Payment / Due Sheet Entry</span>
              </div>
              <div style={{ background: 'rgba(0, 0, 0, 0.25)', padding: '4px 14px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600' }}>
                Primary Key : Due Sheet Number | Due Sheet Amount
              </div>
            </div>

            <div style={{ padding: '16px 20px' }}>
              
              {/* Payment Source Selection Prompt: "இது வங்கிகணக்கிலிருந்து வழங்க வேண்டுமா அல்லது cash-லிருந்து வழங்க வேண்டுமா?" */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '10px',
                padding: '12px 16px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.3rem' }}>💳</span>
                  <div>
                    <strong style={{ color: '#0f172a', fontSize: '0.92rem' }}>
                      வழங்கும் முறை (Disbursement Source): இது வங்கிகணக்கிலிருந்து வழங்க வேண்டுமா அல்லது cash-லிருந்து வழங்க வேண்டுமா?
                    </strong>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      தேர்வு செய்யவும்: General Bank Account (வங்கி) அல்லது Office Locker Cash (ரொக்கம்)
                    </div>
                  </div>
                </div>

                {/* Big Radio Toggle for Bank vs Cash */}
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setStage1Form(prev => ({ ...prev, transferMode: 'BANK', referenceType: 'Cheque' }))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      border: stage1Form.transferMode === 'BANK' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                      background: stage1Form.transferMode === 'BANK' ? '#eff6ff' : '#ffffff',
                      color: stage1Form.transferMode === 'BANK' ? '#1e40af' : '#475569',
                      fontWeight: '800',
                      cursor: 'pointer',
                      boxShadow: stage1Form.transferMode === 'BANK' ? '0 2px 6px rgba(37,99,235,0.2)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Landmark size={18} color={stage1Form.transferMode === 'BANK' ? '#2563eb' : '#64748b'} />
                    <span>BANK (வங்கிகணக்கிலிருந்து)</span>
                    <span style={{ fontSize: '0.74rem', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '4px' }}>
                      இருப்பு: {formatINR(genAccountBankBalance)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStage1Form(prev => ({ ...prev, transferMode: 'CASH', referenceType: 'Cash' }))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      border: stage1Form.transferMode === 'CASH' ? '2px solid #16a34a' : '1px solid #cbd5e1',
                      background: stage1Form.transferMode === 'CASH' ? '#f0fdf4' : '#ffffff',
                      color: stage1Form.transferMode === 'CASH' ? '#166534' : '#475569',
                      fontWeight: '800',
                      cursor: 'pointer',
                      boxShadow: stage1Form.transferMode === 'CASH' ? '0 2px 6px rgba(22,163,74,0.2)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Wallet size={18} color={stage1Form.transferMode === 'CASH' ? '#16a34a' : '#64748b'} />
                    <span>CASH (ரொக்கத்திலிருந்து)</span>
                    <span style={{ fontSize: '0.74rem', background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '4px' }}>
                      கையிருப்பு: {formatINR(cashBalance)}
                    </span>
                  </button>
                </div>
              </div>

              {/* Insufficient Balance Live Warning: "பேலன்ஸ் இல்லை எனில் வழங்க முடியாது" */}
              {stage1Form.paymentAmount && Number(stage1Form.paymentAmount) > (stage1Form.transferMode === 'CASH' ? cashBalance : genAccountBankBalance) && (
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
                    ⚠️ <strong>வழங்க முடியாது:</strong> {stage1Form.transferMode === 'CASH' ? 'ரொக்க இருப்பு போதாது!' : 'General Account வங்கிக் கணக்கில் போதிய இருப்பு இல்லை!'} (பேலன்ஸ் இல்லை எனில் வழங்க முடியாது).
                    கிடைக்கக்கூடிய அதிகபட்ச இருப்பு: <strong>{formatINR(stage1Form.transferMode === 'CASH' ? cashBalance : genAccountBankBalance)}</strong>
                  </span>
                </div>
              )}

              {/* Stage 1 Single Horizontal Row Form matching Picture 1 */}
              <form onSubmit={handleStage1Submit} className="stage1-horizontal-form">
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

                  {/* 2. Received / Payment * */}
                  <div className="stage1-field-col" style={{ width: '130px' }}>
                    <label>Received / Payment *</label>
                    <select 
                      value={stage1Form.receivedPayment} 
                      onChange={(e) => setStage1Form({ ...stage1Form, receivedPayment: e.target.value })}
                      style={{ height: '36px' }}
                    >
                      <option value="Payment">Payment</option>
                      <option value="Received">Received</option>
                    </select>
                  </div>

                  {/* 3. Invoice Status * */}
                  <div className="stage1-field-col" style={{ width: '145px' }}>
                    <label>Invoice Status *</label>
                    <select 
                      value={stage1Form.invoiceStatus} 
                      onChange={(e) => setStage1Form({ ...stage1Form, invoiceStatus: e.target.value })}
                      style={{ height: '36px' }}
                    >
                      <option value="Invoice received">Invoice received</option>
                      <option value="Pending">Pending</option>
                      <option value="changed invoice">changed invoice</option>
                    </select>
                  </div>

                  {/* 4. Date * */}
                  <div className="stage1-field-col" style={{ width: '140px' }}>
                    <label>Date *</label>
                    <StrictDateInput 
                      name="entryDate"
                      value={stage1Form.date}
                      onChange={(e) => setStage1Form({ ...stage1Form, date: e.target.value })}
                      required
                    />
                  </div>

                  {/* 5. Reference Type */}
                  <div className="stage1-field-col" style={{ width: '120px' }}>
                    <label>Reference Type</label>
                    <select 
                      value={stage1Form.referenceType} 
                      onChange={(e) => setStage1Form({ ...stage1Form, referenceType: e.target.value })}
                      style={{ height: '36px' }}
                    >
                      <option value="Cheque">Cheque</option>
                      <option value="Cash">Cash</option>
                      <option value="Transfer">Transfer</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>

                  {/* 6. Reference Number */}
                  <div className="stage1-field-col" style={{ width: '140px' }}>
                    <label>Reference Number</label>
                    <input 
                      type="text" 
                      placeholder="e.g. 456123 or TRF"
                      value={stage1Form.referenceNumber}
                      onChange={(e) => setStage1Form({ ...stage1Form, referenceNumber: e.target.value })}
                      style={{ height: '36px' }}
                    />
                  </div>

                  {/* 7. Details / Reasons * */}
                  <div className="stage1-field-col" style={{ flex: '1 1 200px', minWidth: '180px' }}>
                    <label>Details / Reasons *</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Printing machine / Computer purchase / Patient welfare"
                      value={stage1Form.details}
                      onChange={(e) => setStage1Form({ ...stage1Form, details: e.target.value })}
                      required
                      style={{ height: '36px', width: '100%' }}
                    />
                  </div>

                  {/* 8. Transfer Mode */}
                  <div className="stage1-field-col" style={{ width: '110px' }}>
                    <label>Transfer Mode</label>
                    <select 
                      value={stage1Form.transferMode} 
                      onChange={(e) => setStage1Form({ ...stage1Form, transferMode: e.target.value, referenceType: e.target.value === 'CASH' ? 'Cash' : 'Cheque' })}
                      style={{ height: '36px', fontWeight: '800', color: stage1Form.transferMode === 'CASH' ? '#166534' : '#1e40af' }}
                    >
                      <option value="BANK">BANK</option>
                      <option value="CASH">CASH</option>
                    </select>
                  </div>

                  {/* 9. Payment (₹) * */}
                  <div className="stage1-field-col" style={{ width: '120px' }}>
                    <label>Payment (₹) *</label>
                    <input 
                      type="number" 
                      step="0.01"
                      min="0.01"
                      max={stage1Form.transferMode === 'CASH' ? cashBalance : genAccountBankBalance}
                      placeholder="0.00"
                      value={stage1Form.paymentAmount}
                      onChange={(e) => setStage1Form({ ...stage1Form, paymentAmount: e.target.value })}
                      required
                      style={{ height: '36px', fontWeight: 'bold', color: '#0f172a' }}
                    />
                  </div>

                  {/* 10. Inline Save Button */}
                  <div className="stage1-field-col" style={{ flexShrink: 0 }}>
                    <button 
                      type="submit" 
                      className="btn-save-stage1-inline"
                      disabled={Boolean(stage1Form.paymentAmount && Number(stage1Form.paymentAmount) > (stage1Form.transferMode === 'CASH' ? cashBalance : genAccountBankBalance))}
                      style={{
                        height: '36px',
                        backgroundColor: (stage1Form.paymentAmount && Number(stage1Form.paymentAmount) > (stage1Form.transferMode === 'CASH' ? cashBalance : genAccountBankBalance)) ? '#94a3b8' : '#0f4c81',
                        cursor: (stage1Form.paymentAmount && Number(stage1Form.paymentAmount) > (stage1Form.transferMode === 'CASH' ? cashBalance : genAccountBankBalance)) ? 'not-allowed' : 'pointer'
                      }}
                    >
                      <Save size={15} /> Save 1st Input Entry ({nextDueSheetNo})
                    </button>
                  </div>

                  {/* 11. Stage 1 PDF & Excel Download Buttons */}
                  <div className="stage1-field-col stage-download-btn-group" style={{ flexShrink: 0, display: 'flex', flexDirection: 'row', gap: '6px' }}>
                    <button type="button" className="btn-stage-pdf" onClick={handleDownloadStage1PDF} title="Download Stage 1 Report as PDF">
                      <Download size={14} /> PDF-Downlode
                    </button>
                    <button type="button" className="btn-stage-excel" onClick={handleDownloadStage1Excel} title="Download Stage 1 Report as Excel">
                      <FileSpreadsheet size={14} /> Excel-Downlode
                    </button>
                  </div>

                </div>
              </form>

            </div>
          </section>

          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* 2. ROUTE 2: GENERAL BANK DEPOSIT FORM (பொது வங்கியில் ரொக்கம் செலுத்துதல்)  */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          <section className="mgmt-card card-green" ref={bankDepositRef} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #86efac', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.04)' }}>
            <div className="mgmt-card-header">
              <div className="card-badge-num">2</div>
              <div className="mgmt-card-titles">
                <div className="mgmt-card-title-en" style={{ color: '#166534', fontSize: '1.05rem', fontWeight: '800' }}>General Bank Deposit (பொது வங்கியில் ரொக்கம் செலுத்துதல்)</div>
                <div className="mgmt-card-subdesc" style={{ color: '#64748b' }}>ரொக்க கையிருப்பை எடுத்து மருத்துவமனை பொது வங்கிக் கணக்கில் (SBI) செலுத்துதல்</div>
              </div>
              <Landmark className="mgmt-card-icon-corner card-header-icon" size={26} color="#16a34a" />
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
                <button type="submit" className="mgmt-submit-btn" style={{ height: '36px', background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0 20px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ArrowUpRight size={16} /> Deposit to Bank (வங்கியில் செலுத்துதல்)
                </button>
                <span style={{ fontSize: '0.74rem', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                  General Account
                </span>
              </div>

            </form>
          </section>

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
      {/* MODAL 2: Due Sheet Register Report                            */}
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
