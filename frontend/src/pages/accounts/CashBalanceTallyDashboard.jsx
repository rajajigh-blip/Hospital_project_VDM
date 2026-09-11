import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, Landmark, Wallet, ArrowUpRight, ArrowDownRight, 
  Upload, CheckCircle, AlertTriangle, AlertCircle, FileText, 
  Settings, ChevronRight, Home, IndianRupee, ShieldCheck,
  CheckCircle2, RefreshCw, Plus, Clock, ExternalLink, HelpCircle,
  ArrowRight, HeartPulse, UserCheck, RotateCcw, Layers
} from 'lucide-react';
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

const CashBalanceTallyDashboard = ({ onBackHome, onOpenMap }) => {
  const navigate = useNavigate();

  // Highlight refs
  const cashMgmtRef = useRef(null);
  const dueSheetRef = useRef(null);
  const bankDepositRef = useRef(null);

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
  const [dueSheetExpenseTotal, setDueSheetExpenseTotal] = useState(initialValues.dueSheetExpenseTotal || 0.00);
  
  // Live Due Sheet Register records
  const [dueSheets, setDueSheets] = useState(initialValues.dueSheets && initialValues.dueSheets.length > 0 ? initialValues.dueSheets : DEFAULT_DUE_SHEETS);

  // Save to localStorage
  const persistState = (newCash, newBank, newDueExpense, newSheets) => {
    try {
      const payload = {
        openingBalance,
        totalReceipt,
        totalExpenditure,
        cashBalance: newCash,
        bankBalance: newBank,
        dueSheetExpenseTotal: newDueExpense,
        dueSheets: newSheets
      };
      localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.error('Error saving cash flow state', e);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // ROUTE 1: Due Sheet Expense Form (நோயாளர் நலன் / தனிநபர் நலச் செலவு)
  // ─────────────────────────────────────────────────────────────
  const [dueSheetForm, setDueSheetForm] = useState({
    amount: '',
    dueSheetNo: `DS-00${dueSheets.length + 1}`,
    date: getTodayDDMMYYYY(),
    patientOrBeneficiary: '',
    purpose: 'Patient / Personal Welfare Expense',
    sanctionVoucher: '',
    receiptFile: null
  });

  // ─────────────────────────────────────────────────────────────
  // ROUTE 2: General Bank Deposit Form (பொது வங்கியில் செலுத்துதல்)
  // ─────────────────────────────────────────────────────────────
  const [depositForm, setDepositForm] = useState({
    amount: '',
    bank: 'SBI - Main Branch (A/C: 10923847291)',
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
  // 1. SUBMIT: ROUTE 1 - Due Sheet Expense (நோயாளர் நலன் / தனிநபர் நலச் செலவு)
  // ─────────────────────────────────────────────────────────────
  const handleDueSheetExpenseSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(dueSheetExpenseForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid Due Sheet Expense amount.');
      return;
    }
    if (amt > cashBalance) {
      triggerAlert('error', `Expense amount ₹${amt.toLocaleString('en-IN')} exceeds current Cash Balance ₹${cashBalance.toLocaleString('en-IN')}.`);
      return;
    }

    // FINAL RULE:
    // Deduct ONLY from Cash Balance
    const updatedCash = Math.round((cashBalance - amt) * 100) / 100;
    // Bank Balance has NO CHANGE
    const updatedDueExpenseTotal = Math.round((dueSheetExpenseTotal + amt) * 100) / 100;

    // Create Due Sheet Register record automatically
    const dsNo = dueSheetExpenseForm.dueSheetNo.trim() || `DS-${Date.now().toString().slice(-4)}`;
    const beneficiary = dueSheetExpenseForm.patientOrBeneficiary.trim() || 'Patient / Personal Welfare';
    const newEntry = {
      id: Date.now(),
      dueSheetNo: dsNo,
      date: dueSheetExpenseForm.date || getTodayDDMMYYYY(),
      particulars: `${beneficiary} (${dueSheetExpenseForm.purpose})`,
      dueAmount: amt,
      paidAmount: 0.00, // Still pending reimbursement/adjustment in due sheet register
      pendingAmount: amt,
      route: 'DUE_SHEET_EXPENSE',
      sanctionVoucher: dueSheetExpenseForm.sanctionVoucher
    };

    const updatedDueSheets = [newEntry, ...dueSheets];
    setCashBalance(updatedCash);
    setDueSheetExpenseTotal(updatedDueExpenseTotal);
    setDueSheets(updatedDueSheets);

    // Persist in localStorage for Tally & Cash Flow
    persistState(updatedCash, bankBalance, updatedDueExpenseTotal, updatedDueSheets);

    // Also sync to Manager Due Sheet / Petty Cash register storage
    try {
      const pcKey = 'petty_cash_temporary_advance_data_v4';
      const existing = localStorage.getItem(pcKey);
      let list = existing ? JSON.parse(existing) : [];
      list.unshift({
        id: newEntry.id,
        dueSheetNo: dsNo,
        receivedPayment: 'Payment',
        invoiceStatus: 'Pending',
        entryDate: (dueSheetExpenseForm.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
        referenceType: 'Cash',
        referenceNumber: dueSheetExpenseForm.sanctionVoucher || 'Direct Cash',
        details: newEntry.particulars,
        transferMode: 'CASH',
        expenditureAmount: amt,
        employeeName: beneficiary,
        employeeCode: 'PATIENT-WELFARE',
        designation: 'Welfare Beneficiary',
        department: 'Office Locker Cash',
        invoices: [],
        adjustedDate: '',
        amountReceivedFrom: 0,
        referenceScheme: 'Direct Cash Welfare',
        remarks: `Disbursed from Office Locker / Cash. Voucher: ${dueSheetExpenseForm.sanctionVoucher || 'N/A'}`,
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
          dueSheetNo: dsNo,
          entryDate: (dueSheetExpenseForm.date || getTodayDDMMYYYY()).split('-').reverse().join('-'),
          details: newEntry.particulars,
          expenditureAmount: amt,
          adjustedAmount: 0,
          balance: amt,
          status: 'PENDING',
          remarks: `Office Locker / Cash direct expense. Voucher: ${dueSheetExpenseForm.sanctionVoucher || 'Direct Cash'}`
        })
      }).catch(e => console.log('Backend sync offline', e));
    } catch (e) {}

    triggerAlert(
      'success', 
      `✅ Route 1 Success: ₹${amt.toLocaleString('en-IN')} Due Sheet Expense recorded. Cash Balance updated to ₹${updatedCash.toLocaleString('en-IN')}. Bank Balance unchanged (₹${bankBalance.toLocaleString('en-IN')}). Due Sheet entry #${dsNo} created.`
    );

    // Reset Form
    setDueSheetForm({
      amount: '',
      dueSheetNo: `DS-00${updatedDueSheets.length + 1}`,
      date: getTodayDDMMYYYY(),
      patientOrBeneficiary: '',
      purpose: 'Patient / Personal Welfare Expense',
      sanctionVoucher: '',
      receiptFile: null
    });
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

    // FINAL RULE:
    // Deduct Cash Balance & Increase Bank Balance by same amount
    const updatedCash = Math.round((cashBalance - amt) * 100) / 100;
    const updatedBank = Math.round((bankBalance + amt) * 100) / 100;
    // Due Sheet is NOT created
    // Receipt/Income & Expenditure = NO CHANGE (Contra transfer)
    // Total (Cash + Bank) = CONSTANT!

    setCashBalance(updatedCash);
    setBankBalance(updatedBank);

    // Persist in localStorage
    persistState(updatedCash, updatedBank, dueSheetExpenseTotal, dueSheets);

    triggerAlert(
      'success', 
      `✅ Route 2 Success: ₹${amt.toLocaleString('en-IN')} deposited into General Bank (${depositForm.bank}). Cash Balance: ₹${updatedCash.toLocaleString('en-IN')} | Bank Balance: ₹${updatedBank.toLocaleString('en-IN')} (+₹${amt.toLocaleString('en-IN')}). Total Cash + Bank remains ₹${formatINR(updatedCash + updatedBank)}.`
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
    if (window.confirm('Reset all values to baseline (Cash: ₹50,000.00 | Bank: ₹16,13,263.04 | Total: ₹16,63,263.04)?')) {
      const initCash = 50000.00;
      const initBank = 1613263.04;
      const initExpense = 0.00;
      const initSheets = DEFAULT_DUE_SHEETS;
      setCashBalance(initCash);
      setBankBalance(initBank);
      setDueSheetExpenseTotal(initExpense);
      setDueSheets(initSheets);
      persistState(initCash, initBank, initExpense, initSheets);
      triggerAlert('info', 'Reset complete: Baseline restored (Cash ₹50,000.00, Bank ₹16,13,263.04).');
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
            onClick={onOpenMap || (() => navigate('/accounts?tab=Plan%20Map'))}
            title="Open Interactive Account Plan Map"
            style={{ background: '#2563eb', color: '#fff', fontWeight: '700' }}
          >
            <Layers size={14} /> Plan Map (வரைபடம்)
          </button>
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
                <div className="gt-clickable-card" style={{ background: '#fff1f2', border: '1.5px solid #fca5a5' }} onClick={scrollToDueSheet}>
                  <div className="gt-card-left" style={{ color: '#dc2626' }}>
                    <HeartPulse size={18} /> Due Sheet Expense
                  </div>
                  <div className="gt-card-right" style={{ color: '#dc2626' }}>
                    <span>{formatINR(dueSheetExpenseTotal)}</span>
                    <ChevronRight size={16} />
                  </div>
                </div>
              )}

              {/* Due Sheet Pending Box (Clickable -> Focus Due Sheet) */}
              <div 
                className="gt-clickable-card gt-due-card" 
                onClick={scrollToDueSheet}
                title="Click to view live Due Sheet register"
              >
                <div className="gt-card-left" style={{ color: '#7e22ce' }}>
                  <FileText size={18} /> Due Sheet Pending
                </div>
                <div className="gt-card-right" style={{ color: '#7e22ce' }}>
                  <span>{formatINR(totalDuePending)}</span>
                  <ChevronRight size={16} />
                </div>
              </div>

              {/* Total (Cash + Bank) */}
              <div className="gt-total-box" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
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

        {/* RIGHT COLUMN: Visual Flow Architecture, Transaction Routes, Due Sheet Register, Tally Statement */}
        <main className="tally-content-area">
          
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* VISUAL ARCHITECTURE: சரியான Account Flow (Office Locker / Cash)           */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          <section className="account-flow-diagram-container">
            <div className="flow-card-header">
              <div className="flow-card-title-box">
                <span className="flow-title-tag">ARCHITECTURAL WORKFLOW</span>
                <h2 className="flow-main-title">சரியான Account Flow (Office Locker / Cash Routing)</h2>
                <p className="flow-subtitle">Direct Cash Expenditure vs Contra Bank Transfer Separation</p>
              </div>
              <div className="flow-status-pill">
                <span>Office Cash In-Hand:</span> <strong>{formatINR(cashBalance)}</strong>
              </div>
            </div>

            {/* Interactive Visual Flowchart Tree */}
            <div className="account-flow-tree">
              {/* Root Node: Office Locker / Cash */}
              <div className="flow-node-root">
                <div className="flow-root-badge">
                  <Wallet size={20} color="#15803d" />
                  <span>OFFICE LOCKER / CASH</span>
                </div>
                <div className="flow-root-sub">Available Cash Balance: <strong>{formatINR(cashBalance)}</strong></div>
              </div>

              {/* Split Branches SVG Connectors */}
              <div className="flow-branches-connector">
                <div className="flow-branch-line branch-left"></div>
                <div className="flow-branch-line branch-right"></div>
              </div>

              {/* Two Destination Cards */}
              <div className="flow-destinations-grid">
                
                {/* Route 1: Due Sheet Expense Branch */}
                <div className="flow-dest-card card-route-due">
                  <div className="flow-dest-header">
                    <span className="route-step-badge badge-due">ROUTE 1</span>
                    <h3>DUE SHEET EXPENSE</h3>
                    <span className="dest-ta-name">ட்யூ ஷீட் நேரடிச் செலவு</span>
                  </div>
                  
                  <div className="flow-dest-body">
                    <div className="dest-target-box">
                      <HeartPulse size={16} color="#dc2626" />
                      <span>Patient / Personal Welfare Expense</span>
                    </div>

                    <div className="dest-rules-list">
                      <div className="rule-item success-rule">
                        <span className="rule-icon">✅</span>
                        <span><strong>CASH BALANCE ↓</strong> (கையிருப்பு குறையும்)</span>
                      </div>
                      <div className="rule-item success-rule">
                        <span className="rule-icon">✅</span>
                        <span><strong>Due Sheet Register</strong> உருவாகும்</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>General Bank Account மாற்றமில்லை</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Bank Balance மாற்றமில்லை</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Receipt / Income மாற்றமில்லை</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Ledger Balance 1–8 மாற்றமில்லை</span>
                      </div>
                    </div>

                    <div className="dest-result-banner banner-due">
                      Total Cash + Bank = <strong>குறையும் (Decreases)</strong>
                    </div>
                  </div>
                </div>

                {/* Route 2: General Bank Deposit Branch */}
                <div className="flow-dest-card card-route-bank">
                  <div className="flow-dest-header">
                    <span className="route-step-badge badge-bank">ROUTE 2</span>
                    <h3>GENERAL BANK DEPOSIT</h3>
                    <span className="dest-ta-name">பொது வங்கியில் செலுத்துதல்</span>
                  </div>
                  
                  <div className="flow-dest-body">
                    <div className="dest-target-box">
                      <Landmark size={16} color="#15803d" />
                      <span>General Bank Account (SBI Main Branch)</span>
                    </div>

                    <div className="dest-rules-list">
                      <div className="rule-item success-rule">
                        <span className="rule-icon">✅</span>
                        <span><strong>CASH BALANCE ↓</strong> (ரொக்கம் குறையும்)</span>
                      </div>
                      <div className="rule-item success-rule">
                        <span className="rule-icon">✅</span>
                        <span><strong>BANK BALANCE ↑</strong> (வங்கி இருப்பு அதிகரிக்கும்)</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Due Sheet உருவாகாது</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Receipt / Income மாற்றமில்லை</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Expenditure மாற்றமில்லை (Contra Transfer)</span>
                      </div>
                      <div className="rule-item block-rule">
                        <span className="rule-icon">❌</span>
                        <span>Ledger Balance 1–8 மாற்றமில்லை</span>
                      </div>
                    </div>

                    <div className="dest-result-banner banner-bank">
                      Total Cash + Bank = <strong>மாற்றமில்லை (No Change)</strong>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </section>

          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* SECTION 2: Cash Balance Management — The 2 Separate Transaction Routes   */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          <section className="cash-mgmt-box" ref={cashMgmtRef}>
            <div className="cash-mgmt-top-header">
              <div className="cash-mgmt-badge">
                <Wallet size={24} color="#15803d" />
                <div className="cash-mgmt-titles">
                  <div className="cash-mgmt-title-en">Cash Balance Management (Office Locker)</div>
                  <div className="cash-mgmt-title-ta">ரொக்க இருப்பு பரிவர்த்தனை வழிகள்</div>
                </div>
              </div>
              <div className="cash-mgmt-desc">
                Select between Route 1 (Due Sheet Direct Expense) or Route 2 (General Bank Deposit)
              </div>
              <div className="current-cash-badge">
                <div className="current-cash-label">Available Cash In Office Locker</div>
                <div className="current-cash-val">{formatINR(cashBalance)}</div>
              </div>
            </div>

            {/* The 2 Primary Action Cards (Side-by-Side) */}
            <div className="cash-routes-grid">
              
              {/* ───────────────────────────────────────────────────────────────── */}
              {/* ROUTE 1: DUE SHEET EXPENSE                                        */}
              {/* ───────────────────────────────────────────────────────────────── */}
              <form onSubmit={handleDueSheetExpenseSubmit} className="mgmt-card card-rose">
                <div className="mgmt-card-header">
                  <div className="card-badge-num badge-num-rose">1</div>
                  <div className="mgmt-card-titles">
                    <div className="mgmt-card-title-en" style={{ color: '#991b1b' }}>Due Sheet Expense</div>
                    <div className="mgmt-card-title-ta" style={{ color: '#b91c1c' }}>ட்யூ ஷீட் நேரடிச் செலவு</div>
                    <div className="mgmt-card-subdesc">Patient / Personal welfare paid directly in cash from locker</div>
                  </div>
                  <HeartPulse className="mgmt-card-icon-corner card-header-icon" size={26} color="#dc2626" />
                </div>

                <div className="mgmt-rule-reminder-box reminder-rose">
                  <strong>📌 Route 1 Rule:</strong> Deducts from Cash Balance only. Bank Balance no change. Creates Due Sheet entry automatically.
                </div>

                <div className="mgmt-form-group">
                  <label>Expense Amount (₹) <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="1"
                    max={cashBalance}
                    placeholder={`e.g. 10000 or 20000 (Max: ₹${cashBalance})`}
                    className="mgmt-input"
                    value={dueSheetForm.amount}
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, amount: e.target.value }))}
                    required
                  />
                  {dueSheetForm.amount && Number(dueSheetForm.amount) > 0 && (
                    <small style={{ color: '#dc2626', fontWeight: '600' }}>
                      New Cash Balance will be: {formatINR(Math.max(0, cashBalance - Number(dueSheetForm.amount)))}
                    </small>
                  )}
                </div>

                <div className="mgmt-form-group">
                  <label>Due Sheet No <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="e.g. DS-004" 
                    className="mgmt-input"
                    value={dueSheetForm.dueSheetNo}
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, dueSheetNo: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Expense Date <span className="mgmt-req-star">*</span></label>
                  <StrictDateInput 
                    name="expenseDate"
                    value={dueSheetForm.date}
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, date: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Beneficiary / Patient Name & IP/OP <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter Patient Name / IP No / Staff Name" 
                    className="mgmt-input"
                    value={dueSheetForm.patientOrBeneficiary}
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, patientOrBeneficiary: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Welfare Purpose <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="e.g. Emergency Patient Treatment / Welfare Medicine" 
                    className="mgmt-input"
                    value={dueSheetForm.purpose}
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, purpose: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Sanction / Approval Voucher No</label>
                  <input 
                    type="text" 
                    placeholder="e.g. VOUCH-2026-081" 
                    className="mgmt-input"
                    value={dueSheetForm.sanctionVoucher}
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, sanctionVoucher: e.target.value }))}
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Bill / Voucher Upload <span style={{ fontSize: '0.72rem', color: '#64748b' }}>(Optional / விருப்பத்தேர்வு)</span></label>
                  <input 
                    type="file" 
                    className="mgmt-file-input"
                    onChange={(e) => setDueSheetForm(prev => ({ ...prev, receiptFile: e.target.files[0] }))}
                  />
                </div>

                <button type="submit" className="mgmt-submit-btn btn-rose" style={{ marginTop: 'auto' }}>
                  <HeartPulse size={16} /> Disburse Due Sheet Expense (நேரடிச் செலவு)
                </button>
              </form>

              {/* ───────────────────────────────────────────────────────────────── */}
              {/* ROUTE 2: GENERAL BANK DEPOSIT                                     */}
              {/* ───────────────────────────────────────────────────────────────── */}
              <form onSubmit={handleBankDepositSubmit} className="mgmt-card card-green" ref={bankDepositRef}>
                <div className="mgmt-card-header">
                  <div className="card-badge-num">2</div>
                  <div className="mgmt-card-titles">
                    <div className="mgmt-card-title-en">General Bank Deposit</div>
                    <div className="mgmt-card-title-ta">பொது வங்கியில் செலுத்துதல்</div>
                    <div className="mgmt-card-subdesc">Physically deposit cash from locker into hospital bank account</div>
                  </div>
                  <Landmark className="mgmt-card-icon-corner card-header-icon" size={26} />
                </div>

                <div className="mgmt-rule-reminder-box reminder-green">
                  <strong>📌 Route 2 Rule:</strong> Deducts Cash & Increases Bank Balance by same amount. Total Cash + Bank remains unchanged. Due Sheet not created.
                </div>

                <div className="mgmt-form-group">
                  <label>Deposit Amount <span className="mgmt-req-star">*</span></label>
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
                  />
                  {depositForm.amount && Number(depositForm.amount) > 0 && (
                    <small style={{ color: '#15803d', fontWeight: '600' }}>
                      Cash will be: {formatINR(Math.max(0, cashBalance - Number(depositForm.amount)))} | Bank will be: {formatINR(bankBalance + Number(depositForm.amount))}
                    </small>
                  )}
                </div>

                <div className="mgmt-form-group">
                  <label>Bank <span className="mgmt-req-star">*</span></label>
                  <select 
                    className="mgmt-select"
                    value={depositForm.bank}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, bank: e.target.value }))}
                  >
                    <option value="SBI - Main Branch (A/C: 10923847291)">SBI - Main Branch (A/C: 10923847291)</option>
                    <option value="Canara Bank (A/C: 2849102839)">Canara Bank (A/C: 2849102839)</option>
                    <option value="Indian Bank (A/C: 982348123)">Indian Bank (A/C: 982348123)</option>
                  </select>
                </div>

                <div className="mgmt-form-group">
                  <label>Deposit Date <span className="mgmt-req-star">*</span></label>
                  <StrictDateInput 
                    name="depositDate"
                    value={depositForm.depositDate}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, depositDate: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Pay-in Slip / Challan No <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter slip / challan no" 
                    className="mgmt-input"
                    value={depositForm.challanNo}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, challanNo: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Receipt Upload <span style={{ fontSize: '0.72rem', color: '#64748b' }}>(Optional / விருப்பத்தேர்வு)</span></label>
                  <input 
                    type="file" 
                    className="mgmt-file-input"
                    onChange={(e) => setDepositForm(prev => ({ ...prev, receiptFile: e.target.files[0] }))}
                  />
                </div>

                <button type="submit" className="mgmt-submit-btn" style={{ marginTop: 'auto' }}>
                  <ArrowUpRight size={16} /> Deposit to Bank (வங்கியில் செலுத்துதல்)
                </button>
              </form>

            </div>

            {/* Note banner on preventing double counting */}
            <div className="mgmt-person-warning" style={{ marginTop: '16px' }}>
              <strong>🔒 System Prevention of Double Counting:</strong><br />
              General Bank Deposit is an internal contra transfer between Cash and Bank, preserving the Total Cash + Bank. Due Sheet Expense is a direct expenditure from Cash Balance for welfare purposes, tracked exclusively in the Due Sheet Register without altering Ledger 1–8 balances.
            </div>
          </section>

          {/* ═════════════════════════════════════════════════════════════════════════ */}
          {/* BOTTOM SECTION: 4. Due Sheet Register + 5. Tally Statement + 6. Notes    */}
          {/* ═════════════════════════════════════════════════════════════════════════ */}
          <div className="tally-bottom-grid">
            
            {/* Box 4: Due Sheet Register (Live) */}
            <div className="ds-register-box" ref={dueSheetRef}>
              <div className="ds-header">
                <FileText className="ds-header-icon" size={22} />
                <div className="ds-header-titles">
                  <h3>Due Sheet Register (Live)</h3>
                  <span>ட்யூ ஷீட் பதிவேடு (நேரடி செலவு & நிலுவை)</span>
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                  <span style={{ fontSize: '0.75rem', background: '#fee2e2', color: '#991b1b', padding: '3px 8px', borderRadius: '4px', fontWeight: '700' }}>
                    Records: {dueSheets.length}
                  </span>
                </div>
              </div>

              <div className="ds-table-wrap">
                <table className="ds-table">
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
                        <td style={{ fontWeight: '700', color: '#991b1b' }}>{row.dueSheetNo}</td>
                        <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap' }}>{row.date}</td>
                        <td>{row.particulars}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas', fontWeight: '700' }}>
                          {row.dueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas' }}>
                          {row.paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="ds-pending-col">
                          {row.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td>
                          <span style={{
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontSize: '0.70rem',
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

              <div className="ds-total-row">
                <span>Total Live Due Pending</span>
                <span className="ds-total-val">{formatINR(totalDuePending)}</span>
              </div>
            </div>

            {/* Box 5: Account Book Tally Statement (Live) */}
            <div className="tally-stmt-box">
              <div className="tally-header-box">
                <Landmark size={22} color="#1e40af" />
                <div>
                  <h3>Account Book Tally Statement (Live)</h3>
                  <span>கணக்குப் புத்தக ஒப்புமை (நேரடி சரிபார்ப்பு)</span>
                </div>
              </div>

              <table className="tally-table">
                <thead>
                  <tr>
                    <th>Particulars</th>
                    <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Account Book Standard Balance</td>
                    <td className="amt-col">{accountBookBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Bank Balance</td>
                    <td className="amt-col">{bankBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Cash Balance</td>
                    <td className="amt-col">{cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr style={{ background: '#f5f3ff', color: '#6b21a8' }}>
                    <td>Due Sheet Pending Amount (Live)</td>
                    <td className="amt-col">{totalDuePending.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr className="tally-highlight-row">
                    <td>Bank + Cash + Due Sheet</td>
                    <td className="amt-col">{totalBankCashDueSheet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Excess / Minus Amount</td>
                    <td className="amt-col" style={{ color: tallyDifference === 0 ? '#16a34a' : tallyDifference > 0 ? '#0284c7' : '#dc2626' }}>
                      {tallyDifference.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td>Tally Status</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`tally-status-badge ${tallyStatus.type === 'tally' ? 'status-tally' : tallyStatus.type === 'excess' ? 'status-excess' : 'status-minus'}`}>
                        {tallyStatus.badge}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Box 6: Important Instructions */}
            <div className="tally-notes-box">
              <div className="notes-header">
                📌 Developer Rule Reference
              </div>
              <ul className="notes-list">
                <li>
                  <strong>Due Sheet Expense (Route 1):</strong> Office Locker/Cash ₹50,000 → Due Sheet Expense ₹20,000. Cash Balance becomes ₹30,000. Bank Balance remains ₹16,13,263.04. Total becomes ₹16,43,263.04.
                </li>
                <li>
                  <strong>General Bank Deposit (Route 2):</strong> Office Locker/Cash ₹50,000 → General Bank Deposit ₹20,000. Cash Balance becomes ₹30,000. Bank Balance becomes ₹16,33,263.04. Total remains ₹16,63,263.04.
                </li>
                <li>
                  <strong>Ledger 1–8 Unchanged:</strong> Neither transaction alters Receipt/Income or Ledger balances of Serial No. 1–8.
                </li>
                <li>
                  <strong>Strict Date:</strong> Mandatory <code>DD-MM-YYYY</code> format enforced.
                </li>
              </ul>
            </div>

          </div>

        </main>
      </div>

      {/* System Flow Pipeline */}
      <div className="tally-system-flow-bar">
        <div className="flow-label-badge">
          <Settings size={18} />
          <div className="flow-label-text">
            <span>Account Pipeline</span>
            <small style={{ fontSize: '0.68rem', opacity: 0.9 }}>கணக்கு ஓட்டம்</small>
          </div>
        </div>

        <div className="flow-steps-track">
          <div className="flow-step-item">
            <span className="flow-step-num">1</span>
            <div>
              <div>Office Locker Cash</div>
              <small style={{ color: '#64748b' }}>ரொக்க இருப்பு</small>
            </div>
          </div>
          <span className="flow-step-arrow">→</span>

          <div className="flow-step-item">
            <span className="flow-step-num">2</span>
            <div>
              <div>Select Route (1 or 2)</div>
              <small style={{ color: '#64748b' }}>வழி 1 / வழி 2</small>
            </div>
          </div>
          <span className="flow-step-arrow">→</span>

          <div className="flow-step-item">
            <span className="flow-step-num">3</span>
            <div>
              <div>Due Sheet / Bank A/C</div>
              <small style={{ color: '#64748b' }}>செலவு / வைப்பு</small>
            </div>
          </div>
          <span className="flow-step-arrow">→</span>

          <div className="flow-step-item">
            <span className="flow-step-num">4</span>
            <div>
              <div>Tally Check</div>
              <small style={{ color: '#64748b' }}>ஒப்புமை சரிபார்ப்பு</small>
            </div>
          </div>
          <span className="flow-step-arrow">→</span>

          <div className="flow-step-item">
            <span className="flow-step-num">5</span>
            <div>
              <div>Daily Abstract</div>
              <small style={{ color: '#64748b' }}>தினசரி பொழிப்பு</small>
            </div>
          </div>
        </div>
      </div>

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
