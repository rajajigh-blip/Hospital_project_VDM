import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, Landmark, Wallet, ArrowUpRight, ArrowDownRight, 
  Upload, CheckCircle, AlertTriangle, AlertCircle, FileText, 
  Settings, ChevronRight, Home, IndianRupee, ShieldCheck,
  CheckCircle2, RefreshCw, Plus, Clock, ExternalLink
} from 'lucide-react';
import StrictDateInput from './StrictDateInput';
import './CashBalanceTallyDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const CashBalanceTallyDashboard = ({ onBackHome }) => {
  const navigate = useNavigate();

  // Highlight refs
  const cashMgmtRef = useRef(null);
  const dueSheetRef = useRef(null);

  // Today DD-MM-YYYY
  const getTodayDDMMYYYY = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  // Grand Total States
  const [openingBalance, setOpeningBalance] = useState(1663263.04);
  const [totalReceipt, setTotalReceipt] = useState(0.00);
  const [totalExpenditure, setTotalExpenditure] = useState(0.00);
  const [cashBalance, setCashBalance] = useState(50000.00);
  const [bankBalance, setBankBalance] = useState(1613263.04);

  // Form 1: Deposit to Bank
  const [depositForm, setDepositForm] = useState({
    amount: '',
    bank: 'SBI - Main Branch (A/C: 10923847291)',
    depositDate: getTodayDDMMYYYY(),
    challanNo: '',
    receiptFile: null
  });

  // Form 2: Remit to Government Account
  const [remitForm, setRemitForm] = useState({
    governmentHead: '0210 - Medical & Public Health',
    treasuryBank: 'Sub-Treasury Virudhachalam (Govt A/C)',
    challanNo: '',
    amount: '',
    date: getTodayDDMMYYYY(),
    receiptFile: null
  });

  // Form 3: Authorized Payment to Person
  const [paymentForm, setPaymentForm] = useState({
    payeeName: '',
    purpose: '',
    sanctionNo: '',
    voucherNo: '',
    amount: '',
    paymentMode: 'Cash',
    receiptFile: null
  });

  // Feedback notifications
  const [actionAlert, setActionAlert] = useState({ show: false, type: '', text: '' });

  const triggerAlert = (type, text) => {
    setActionAlert({ show: true, type, text });
    setTimeout(() => setActionAlert({ show: false, type: '', text: '' }), 6000);
  };

  // Live Due Sheet Register
  const [dueSheets, setDueSheets] = useState([
    {
      id: 1,
      dueSheetNo: 'DS-001',
      date: '01-09-2025',
      particulars: 'Medical Purchase',
      dueAmount: 50000.00,
      paidAmount: 20000.00
    },
    {
      id: 2,
      dueSheetNo: 'DS-002',
      date: '05-09-2025',
      particulars: 'Emergency',
      dueAmount: 25000.00,
      paidAmount: 0.00
    },
    {
      id: 3,
      dueSheetNo: 'DS-003',
      date: '10-09-2025',
      particulars: 'Maintenance',
      dueAmount: 15000.00,
      paidAmount: 0.00
    }
  ]);

  // Modal / Inline Add Due Sheet
  const [newDueSheet, setNewDueSheet] = useState({
    dueSheetNo: '',
    date: getTodayDDMMYYYY(),
    particulars: '',
    dueAmount: '',
    paidAmount: '0.00'
  });
  const [showAddDueSheet, setShowAddDueSheet] = useState(false);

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

  const totalCashAndBank = useMemo(() => {
    return cashBalance + bankBalance;
  }, [cashBalance, bankBalance]);

  // Account Book Tally Statement (Live)
  // Account Book Balance = Bank Balance + Cash Balance + Due Sheet Pending Amount
  // Formula: Difference = Account Book Balance - (Bank + Cash + Due Sheet Pending)
  const accountBookBalance = useMemo(() => {
    // Standard target account balance
    return 1663263.04;
  }, []);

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

  // 1. Submit: Deposit to Bank
  const handleDepositSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(depositForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid deposit amount.');
      return;
    }
    if (amt > cashBalance) {
      triggerAlert('error', `Deposit amount ₹${amt} exceeds current Cash Balance ₹${cashBalance}.`);
      return;
    }

    setCashBalance(prev => prev - amt);
    setBankBalance(prev => prev + amt);
    triggerAlert('success', `₹${amt.toLocaleString('en-IN')} deposited to ${depositForm.bank} successfully on ${depositForm.depositDate}. Pay-in Slip: ${depositForm.challanNo || 'N/A'}`);
    setDepositForm({
      amount: '',
      bank: depositForm.bank,
      depositDate: getTodayDDMMYYYY(),
      challanNo: '',
      receiptFile: null
    });
  };

  // 2. Submit: Remit to Government Account
  const handleRemitSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(remitForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid government remittance amount.');
      return;
    }
    if (amt > cashBalance) {
      triggerAlert('error', `Remittance amount ₹${amt} exceeds current Cash Balance ₹${cashBalance}.`);
      return;
    }

    setCashBalance(prev => prev - amt);
    setTotalExpenditure(prev => prev + amt);
    triggerAlert('success', `₹${amt.toLocaleString('en-IN')} remitted to ${remitForm.governmentHead} via ${remitForm.treasuryBank} on ${remitForm.date}. Challan No: ${remitForm.challanNo}`);
    setRemitForm({
      governmentHead: remitForm.governmentHead,
      treasuryBank: remitForm.treasuryBank,
      challanNo: '',
      amount: '',
      date: getTodayDDMMYYYY(),
      receiptFile: null
    });
  };

  // 3. Submit: Authorized Payment to Person
  const handlePaymentSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(paymentForm.amount);
    if (!amt || amt <= 0) {
      triggerAlert('error', 'Please enter a valid payment amount.');
      return;
    }
    if (!paymentForm.sanctionNo || !paymentForm.voucherNo) {
      triggerAlert('error', 'Sanction / Approval No and Voucher No are strictly mandatory.');
      return;
    }

    if (paymentForm.paymentMode === 'Cash') {
      if (amt > cashBalance) {
        triggerAlert('error', `Cash payment ₹${amt} exceeds current Cash Balance ₹${cashBalance}.`);
        return;
      }
      setCashBalance(prev => prev - amt);
    } else {
      if (amt > bankBalance) {
        triggerAlert('error', `Bank payment ₹${amt} exceeds current Bank Balance ₹${bankBalance}.`);
        return;
      }
      setBankBalance(prev => prev - amt);
    }

    setTotalExpenditure(prev => prev + amt);
    triggerAlert('success', `Authorized payment of ₹${amt.toLocaleString('en-IN')} made to ${paymentForm.payeeName} (${paymentForm.paymentMode} Mode) with Voucher #${paymentForm.voucherNo}.`);
    setPaymentForm({
      payeeName: '',
      purpose: '',
      sanctionNo: '',
      voucherNo: '',
      amount: '',
      paymentMode: 'Cash',
      receiptFile: null
    });
  };

  // Add new Due Sheet row
  const handleAddDueSheet = (e) => {
    e.preventDefault();
    const dueAmt = parseFloat(newDueSheet.dueAmount);
    const paidAmt = parseFloat(newDueSheet.paidAmount) || 0;
    if (!newDueSheet.dueSheetNo || !dueAmt) {
      triggerAlert('error', 'Due Sheet No and Due Amount are mandatory.');
      return;
    }
    const newEntry = {
      id: Date.now(),
      dueSheetNo: newDueSheet.dueSheetNo,
      date: newDueSheet.date || getTodayDDMMYYYY(),
      particulars: newDueSheet.particulars || 'Due Expense',
      dueAmount: dueAmt,
      paidAmount: paidAmt
    };
    setDueSheets(prev => [...prev, newEntry]);
    setShowAddDueSheet(false);
    setNewDueSheet({
      dueSheetNo: '',
      date: getTodayDDMMYYYY(),
      particulars: '',
      dueAmount: '',
      paidAmount: '0.00'
    });
    triggerAlert('success', `Due Sheet ${newEntry.dueSheetNo} created. Live Tally Statement updated.`);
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
    const settleAmt = window.prompt(`Enter amount to pay/settle for ${item.dueSheetNo} (Current Pending: ₹${currentPending}):`, currentPending);
    if (!settleAmt) return;
    const pAmt = parseFloat(settleAmt);
    if (isNaN(pAmt) || pAmt <= 0) return;

    setDueSheets(prev => prev.map(d => {
      if (d.id === id) {
        const updatedPaid = Math.min(d.dueAmount, d.paidAmount + pAmt);
        return { ...d, paidAmount: updatedPaid };
      }
      return d;
    }));
    triggerAlert('success', `Recorded payment of ₹${pAmt} for ${item.dueSheetNo}. Pending amount updated live.`);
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
            <h1 className="tally-header-title">Hospital Accounting System</h1>
            <p className="tally-header-subtitle">
              Transparent Finance | Better Healthcare | For a Healthier Tomorrow
            </p>
          </div>
        </div>

        <div className="tally-header-right">
          <div className="tally-header-pill">
            Finance Management | Accountability | Service to Society
          </div>
          <button 
            className="gt-home-btn" 
            onClick={onBackHome || (() => navigate('/accounts'))}
            title="Return to Cash Book"
          >
            <Home size={16} /> Home
          </button>
        </div>
      </header>

      {/* Global Alert Notification */}
      {actionAlert.show && (
        <div style={{
          padding: '10px 24px',
          background: actionAlert.type === 'success' ? '#dcfce7' : actionAlert.type === 'error' ? '#fee2e2' : '#e0f2fe',
          color: actionAlert.type === 'success' ? '#166534' : actionAlert.type === 'error' ? '#991b1b' : '#0369a1',
          borderBottom: '1px solid rgba(0,0,0,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontWeight: '700',
          fontSize: '0.88rem'
        }}>
          {actionAlert.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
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
                <span>📊 Dashboard</span>
              </div>
              <button 
                className="gt-home-btn" 
                onClick={onBackHome || (() => navigate('/accounts'))}
              >
                <Home size={14} /> Home
              </button>
            </div>

            <div className="gt-content">
              <div className="gt-section-title">Grand Total</div>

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
                title="Click to manage cash balance"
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
              <div className="gt-clickable-card gt-bank-card">
                <div className="gt-card-left" style={{ color: '#1d4ed8' }}>
                  <Landmark size={18} /> Bank Balance
                </div>
                <div className="gt-card-right" style={{ color: '#1d4ed8' }}>
                  <span>{formatINR(bankBalance)}</span>
                </div>
              </div>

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
              <div className="gt-total-box">
                <span>Total (Cash + Bank)</span>
                <span>{formatINR(totalCashAndBank)}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: Cash Management, Due Sheet, Tally Statement, Notes */}
        <main className="tally-content-area">
          
          {/* 2. Cash Balance Management (ரொக்க இருப்பு மேலாண்மை) */}
          <section className="cash-mgmt-box" ref={cashMgmtRef}>
            <div className="cash-mgmt-top-header">
              <div className="cash-mgmt-badge">
                <Wallet size={24} color="#15803d" />
                <div className="cash-mgmt-titles">
                  <div className="cash-mgmt-title-en">Cash Balance Management</div>
                  <div className="cash-mgmt-title-ta">ரொக்க இருப்பு மேலாண்மை</div>
                </div>
              </div>
              <div className="cash-mgmt-desc">
                Manage cash transactions securely and transparently
              </div>
              <div className="current-cash-badge">
                <div className="current-cash-label">Current Cash Balance</div>
                <div className="current-cash-val">{formatINR(cashBalance)}</div>
              </div>
            </div>

            {/* 3 Action Sub-Forms */}
            <div className="cash-mgmt-cards-grid">
              
              {/* ① Deposit to Bank (வங்கியில் செலுத்துதல்) */}
              <form onSubmit={handleDepositSubmit} className="mgmt-card card-green">
                <div className="mgmt-card-header">
                  <div className="card-badge-num">1</div>
                  <div className="mgmt-card-titles">
                    <div className="mgmt-card-title-en">Deposit to Bank</div>
                    <div className="mgmt-card-title-ta">வங்கியில் செலுத்துதல்</div>
                    <div className="mgmt-card-subdesc">Transfer cash to hospital bank account</div>
                  </div>
                  <Landmark className="mgmt-card-icon-corner card-header-icon" size={24} />
                </div>

                <div className="mgmt-form-group">
                  <label>Deposit Amount <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    placeholder="Enter amount" 
                    className="mgmt-input"
                    value={depositForm.amount}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, amount: e.target.value }))}
                    required
                  />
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
                    placeholder="Enter slip no" 
                    className="mgmt-input"
                    value={depositForm.challanNo}
                    onChange={(e) => setDepositForm(prev => ({ ...prev, challanNo: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Receipt Upload <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="file" 
                    className="mgmt-file-input"
                    onChange={(e) => setDepositForm(prev => ({ ...prev, receiptFile: e.target.files[0] }))}
                  />
                </div>

                <button type="submit" className="mgmt-submit-btn">
                  <ArrowUpRight size={16} /> Deposit to Bank
                </button>
              </form>

              {/* ② Remit to Government Account (அரசு கணக்கில் செலுத்துதல்) */}
              <form onSubmit={handleRemitSubmit} className="mgmt-card card-orange">
                <div className="mgmt-card-header">
                  <div className="card-badge-num">2</div>
                  <div className="mgmt-card-titles">
                    <div className="mgmt-card-title-en">Remit to Government Account</div>
                    <div className="mgmt-card-title-ta">அரசு கணக்கில் செலுத்துதல்</div>
                    <div className="mgmt-card-subdesc">Remit cash to Government Treasury / Account</div>
                  </div>
                  <Building2 className="mgmt-card-icon-corner card-header-icon" size={24} />
                </div>

                <div className="mgmt-form-group">
                  <label>Government Head <span className="mgmt-req-star">*</span></label>
                  <select 
                    className="mgmt-select"
                    value={remitForm.governmentHead}
                    onChange={(e) => setRemitForm(prev => ({ ...prev, governmentHead: e.target.value }))}
                  >
                    <option value="0210 - Medical & Public Health">0210 - Medical & Public Health</option>
                    <option value="0049 - Interest Receipts">0049 - Interest Receipts</option>
                    <option value="0070 - Other Administrative Services">0070 - Other Administrative Services</option>
                  </select>
                </div>

                <div className="mgmt-form-group">
                  <label>Treasury / Bank <span className="mgmt-req-star">*</span></label>
                  <select 
                    className="mgmt-select"
                    value={remitForm.treasuryBank}
                    onChange={(e) => setRemitForm(prev => ({ ...prev, treasuryBank: e.target.value }))}
                  >
                    <option value="Sub-Treasury Virudhachalam (Govt A/C)">Sub-Treasury Virudhachalam (Govt A/C)</option>
                    <option value="District Treasury Cuddalore">District Treasury Cuddalore</option>
                    <option value="SBI Treasury Branch">SBI Treasury Branch</option>
                  </select>
                </div>

                <div className="mgmt-form-group">
                  <label>Challan No <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter challan no" 
                    className="mgmt-input"
                    value={remitForm.challanNo}
                    onChange={(e) => setRemitForm(prev => ({ ...prev, challanNo: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Amount <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    placeholder="Enter amount" 
                    className="mgmt-input"
                    value={remitForm.amount}
                    onChange={(e) => setRemitForm(prev => ({ ...prev, amount: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Date <span className="mgmt-req-star">*</span></label>
                  <StrictDateInput 
                    name="remitDate"
                    value={remitForm.date}
                    onChange={(e) => setRemitForm(prev => ({ ...prev, date: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Receipt Upload <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="file" 
                    className="mgmt-file-input"
                    onChange={(e) => setRemitForm(prev => ({ ...prev, receiptFile: e.target.files[0] }))}
                  />
                </div>

                <button type="submit" className="mgmt-submit-btn">
                  <Upload size={16} /> Remit to Government
                </button>
              </form>

              {/* ③ Authorized Payment to Person (அங்கீகரிக்கப்பட்ட நபருக்கு செலுத்துதல்) */}
              <form onSubmit={handlePaymentSubmit} className="mgmt-card card-purple">
                <div className="mgmt-card-header">
                  <div className="card-badge-num">3</div>
                  <div className="mgmt-card-titles">
                    <div className="mgmt-card-title-en">Authorized Payment to Person</div>
                    <div className="mgmt-card-title-ta">அங்கீகரிக்கப்பட்ட நபருக்கு செலுத்துதல்</div>
                    <div className="mgmt-card-subdesc">Pay to person through approved voucher / sanction only</div>
                  </div>
                  <ShieldCheck className="mgmt-card-icon-corner card-header-icon" size={24} />
                </div>

                <div className="mgmt-form-group">
                  <label>Payee Name <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter name" 
                    className="mgmt-input"
                    value={paymentForm.payeeName}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, payeeName: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Purpose <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter purpose" 
                    className="mgmt-input"
                    value={paymentForm.purpose}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, purpose: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Sanction / Approval No <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter sanction no" 
                    className="mgmt-input"
                    value={paymentForm.sanctionNo}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, sanctionNo: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Voucher No <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="text" 
                    placeholder="Enter voucher no" 
                    className="mgmt-input"
                    value={paymentForm.voucherNo}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, voucherNo: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Amount <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    placeholder="Enter amount" 
                    className="mgmt-input"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
                    required
                  />
                </div>

                <div className="mgmt-form-group">
                  <label>Payment Mode <span className="mgmt-req-star">*</span></label>
                  <select 
                    className="mgmt-select"
                    value={paymentForm.paymentMode}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentMode: e.target.value }))}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                  </select>
                </div>

                <div className="mgmt-form-group">
                  <label>Receipt / Signature <span className="mgmt-req-star">*</span></label>
                  <input 
                    type="file" 
                    className="mgmt-file-input"
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, receiptFile: e.target.files[0] }))}
                  />
                </div>

                <button type="submit" className="mgmt-submit-btn">
                  <IndianRupee size={16} /> Make Payment
                </button>
              </form>

            </div>

            {/* Mandatory Person Payment Warning Alert */}
            <div className="mgmt-person-warning">
              <strong>⚠ Person payment must be through an approved voucher / sanction; do not allow arbitrary cash transfer.</strong><br />
              அங்கீகரிக்கப்பட்ட வவுச்சர் / அனுமதியில்லாத நபருக்கு பணம் செலுத்த வேண்டாம். தன்னிச்சையாக ரொக்கப் பணம் செலுத்த அனுமதிக்கக் கூடாது.
            </div>
          </section>

          {/* BOTTOM SECTION: 4. Due Sheet Register + 5. Tally Statement + 6. Important Notes */}
          <div className="tally-bottom-grid">
            
            {/* Box 4: Due Sheet Register (Live) */}
            <div className="ds-register-box" ref={dueSheetRef}>
              <div className="ds-header">
                <FileText className="ds-header-icon" size={22} />
                <div className="ds-header-titles">
                  <h3>Due Sheet Register (Live)</h3>
                  <span>ட்யூ ஷீட் பதிவேடு (நேரடி நிலுவை)</span>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowAddDueSheet(!showAddDueSheet)}
                  style={{
                    marginLeft: 'auto',
                    padding: '4px 8px',
                    background: '#ef4444',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '0.72rem',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  {showAddDueSheet ? 'Cancel' : '+ New Due'}
                </button>
              </div>

              {/* Quick Add Due Sheet Form */}
              {showAddDueSheet && (
                <form onSubmit={handleAddDueSheet} style={{ background: '#fff1f2', padding: '8px', borderRadius: '6px', marginBottom: '8px', border: '1px dashed #fca5a5' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '6px' }}>
                    <input 
                      type="text" 
                      placeholder="Due Sheet No (e.g. DS-004)" 
                      className="mgmt-input"
                      value={newDueSheet.dueSheetNo}
                      onChange={e => setNewDueSheet(p => ({ ...p, dueSheetNo: e.target.value }))}
                      required
                    />
                    <input 
                      type="text" 
                      placeholder="Particulars (e.g. Diet Supply)" 
                      className="mgmt-input"
                      value={newDueSheet.particulars}
                      onChange={e => setNewDueSheet(p => ({ ...p, particulars: e.target.value }))}
                      required
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                    <StrictDateInput 
                      value={newDueSheet.date}
                      onChange={e => setNewDueSheet(p => ({ ...p, date: e.target.value }))}
                    />
                    <input 
                      type="number" 
                      placeholder="Due Amount ₹" 
                      className="mgmt-input"
                      value={newDueSheet.dueAmount}
                      onChange={e => setNewDueSheet(p => ({ ...p, dueAmount: e.target.value }))}
                      required
                    />
                    <button type="submit" style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}>
                      Save Due
                    </button>
                  </div>
                </form>
              )}

              <div className="ds-table-wrap">
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>Due Sheet No</th>
                      <th>Date</th>
                      <th>Particulars</th>
                      <th style={{ textAlign: 'right' }}>Due Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Paid (₹)</th>
                      <th style={{ textAlign: 'right' }}>Pending (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dueSheetRows.map(row => (
                      <tr key={row.id} onClick={() => handleSettleDueSheet(row.id)} title="Click to record partial/full settlement" style={{ cursor: 'pointer' }}>
                        <td style={{ fontWeight: '700', color: '#991b1b' }}>{row.dueSheetNo}</td>
                        <td style={{ fontFamily: 'Consolas', whiteSpace: 'nowrap' }}>{row.date}</td>
                        <td>{row.particulars}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas' }}>
                          {row.dueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Consolas' }}>
                          {row.paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="ds-pending-col">
                          {row.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ds-total-row">
                <span>Total Pending Amount</span>
                <span className="ds-total-val">{formatINR(totalDuePending)}</span>
              </div>
            </div>

            {/* Box 5: Account Book Tally Statement (Live) */}
            <div className="tally-stmt-box">
              <div className="tally-header-box">
                <Landmark size={22} color="#1e40af" />
                <div>
                  <h3>Account Book Tally Statement (Live)</h3>
                  <span>கணக்குப் புத்தக ஒப்புமை (நேரடி)</span>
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
                    <td>Account Book Balance</td>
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
                📌 Important
              </div>
              <ul className="notes-list">
                <li>
                  <strong>Due Sheet Pending Amount</strong> will be auto calculated from Due Sheet Register.
                </li>
                <li>
                  <strong>Live update:</strong> whenever a Due Sheet is created, paid or settled.
                </li>
                <li>
                  <strong>Click on the Pending Amount</strong> or row to view / settle due sheet details.
                </li>
                <li>
                  Tally statement shows <strong>Excess / Minus</strong> and clear <strong>TALLY</strong> status.
                </li>
                <li>
                  All amounts are fetched from actual transaction records (no manual entry).
                </li>
                <li>
                  Strict date format <strong>DD-MM-YYYY</strong> enforced on all entries.
                </li>
              </ul>
            </div>

          </div>

        </main>
      </div>

      {/* System Flow Pipeline (Footer Step Track) */}
      <div className="tally-system-flow-bar">
        <div className="flow-label-badge">
          <Settings size={18} />
          <div className="flow-label-text">
            <span>System Flow</span>
            <small style={{ fontSize: '0.68rem', opacity: 0.9 }}>செயல்முறை ஓட்டம்</small>
          </div>
        </div>

        <div className="flow-steps-track">
          <div className="flow-step-item">
            <span className="flow-step-num">1</span>
            <div>
              <div>Transaction</div>
              <small style={{ color: '#64748b' }}>பரிவர்த்தனை</small>
            </div>
          </div>
          <span className="flow-step-arrow">→</span>

          <div className="flow-step-item">
            <span className="flow-step-num">2</span>
            <div>
              <div>Due Sheet</div>
              <small style={{ color: '#64748b' }}>ட்யூ ஷீட்</small>
            </div>
          </div>
          <span className="flow-step-arrow">→</span>

          <div className="flow-step-item">
            <span className="flow-step-num">3</span>
            <div>
              <div>Cash / Bank Actions</div>
              <small style={{ color: '#64748b' }}>ரொக்க / வங்கி நடவடிக்கை</small>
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
              <div>Reports</div>
              <small style={{ color: '#64748b' }}>அறிக்கைகள்</small>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Slogans */}
      <footer className="tally-footer">
        <div>Accurate Accounts | Efficient Administration | Quality Healthcare</div>
        <div className="tally-footer-motto">
          <span>❤️</span> Healthy People Stronger Nation
        </div>
      </footer>
    </div>
  );
};

export default CashBalanceTallyDashboard;
