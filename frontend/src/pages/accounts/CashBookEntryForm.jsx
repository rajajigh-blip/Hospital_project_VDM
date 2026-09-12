import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, 
  Hash, 
  FileText, 
  Building2, 
  UserCheck, 
  User, 
  CreditCard, 
  Landmark, 
  ArrowLeftRight, 
  Save, 
  X, 
  CheckCircle, 
  AlertCircle,
  IndianRupee,
  Layers,
  FileCheck
} from 'lucide-react';
import './CashBookEntryModal.css';
import { GHVDM_CASH_FLOW_STORAGE_KEY } from './CashBalanceTallyDashboard';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DEFAULT_ACCOUNT_HEADS = [
  { id: 1, ledgerName: 'UDPR' },
  { id: 2, ledgerName: 'PA GEN' },
  { id: 3, ledgerName: 'Blood Bank' },
  { id: 4, ledgerName: 'Training Fee' },
  { id: 5, ledgerName: 'Hospital Service' },
  { id: 6, ledgerName: 'Sale of X-Ray Films + ECG' },
  { id: 7, ledgerName: 'Other Receipts' },
  { id: 8, ledgerName: 'Subsidiary Cash Book' },
  { id: 9, ledgerName: 'HMF Bank' },
  { id: 10, ledgerName: 'PCPNDT Act Bank' },
  { id: 11, ledgerName: 'DNB' },
  { id: 12, ledgerName: 'PWS' },
  { id: 13, ledgerName: 'General Bank' }
];

export default function CashBookEntryForm({ 
  ledgers = [], 
  onSuccess, 
  onClose, 
  defaultLedger = '', 
  editTransaction = null,
  initialEntryType = 'CASH'
}) {
  // 4 Modes in ONE FORM: 'CASH', 'CHEQUE', 'ONLINE', 'DEPOSIT'
  const [entryType, setEntryType] = useState(() => {
    if (editTransaction) {
      if (editTransaction.paymentMode === 'ONLINE' || editTransaction.refNo || editTransaction.utrNo) return 'ONLINE';
      if (editTransaction.isContra || editTransaction.entryType === 'DEPOSIT') return 'DEPOSIT';
      if (editTransaction.chequeNo || editTransaction.transactionMode === 'BANK') return 'CHEQUE';
      return 'CASH';
    }
    return initialEntryType || 'CASH';
  });

  const getTodayISO = () => new Date().toISOString().split('T')[0];

  // Combined Account Heads (from API ledgers or defaults)
  const accountHeads = ledgers && ledgers.length > 0 ? ledgers : DEFAULT_ACCOUNT_HEADS;

  // Live balance snapshot for deposit validation and display
  const [currentBalances, setCurrentBalances] = useState({
    cashBalance: 0,
    bankBalance: 0,
    genAccountBankBalance: 0
  });

  useEffect(() => {
    try {
      const storedData = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
      if (storedData) {
        const parsed = JSON.parse(storedData);
        setCurrentBalances({
          cashBalance: Number(parsed.cashBalance) || 0,
          bankBalance: Number(parsed.bankBalance) || 0,
          genAccountBankBalance: Number(parsed.genAccountBankBalance) || 0
        });
      }
    } catch (e) {
      console.warn('Error reading balances for form:', e);
    }
  }, []);

  // Form State
  const [formData, setFormData] = useState({
    // Common
    date: getTodayISO(),
    head: defaultLedger && defaultLedger !== 'All' ? defaultLedger : (accountHeads[0]?.ledgerName || 'UDPR'),
    amount: '',
    
    // Cash Specific (5 fields)
    paidToReceivedFrom: '',
    purposeParticulars: '',
    cashFlowType: 'Payment', // 'Payment' or 'Received'

    // Cheque Specific (11 fields)
    chequeNo: '',
    drawingOfficer: 'Medical Superintendent / Issuing Officer',
    payee: '',
    accountChequeDetails: 'SBI A/C: 10923847291 / Treasury Code: 0401',
    chequeDate: getTodayISO(),
    bankDetails: 'State Bank of India - 10923847291',
    paymentDetails: 'Payment (Out)',
    chequePurpose: '',

    // Online Transaction Specific (11 fields)
    refUtrNo: '',
    onlineDrawingOfficer: 'Medical Superintendent / DDO',
    onlinePayee: '',
    onlineAccountTreasury: 'SBI A/C: 10923847291 / Treasury Code: 0401',
    onlineBankDate: getTodayISO(),
    onlineBankDetails: 'SBI Main Branch - Account: 10923847291',
    onlinePaymentDetails: 'Online Transfer (NEFT/RTGS/IMPS)',
    onlinePurpose: '',

    // Cash Deposit to General Bank Specific (5 fields)
    depositBank: 'General Bank (SBI A/C: 10923847291)',
    depositDate: getTodayISO(),
    payInSlipNo: '',
    depositPurpose: 'Cash deposited to General Bank Account from Hand Cash'
  });

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Focus refs
  const firstInputRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (firstInputRef.current) firstInputRef.current.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [entryType]);

  // If editing an existing transaction
  useEffect(() => {
    if (editTransaction) {
      const isOnline = editTransaction.paymentMode === 'ONLINE' || editTransaction.refNo || editTransaction.utrNo;
      const isDep = editTransaction.isContra || editTransaction.entryType === 'DEPOSIT';
      const isChq = !isOnline && !isDep && (editTransaction.chequeNo || editTransaction.transactionMode === 'BANK');
      
      setEntryType(isOnline ? 'ONLINE' : isDep ? 'DEPOSIT' : isChq ? 'CHEQUE' : 'CASH');
      
      setFormData(prev => ({
        ...prev,
        date: editTransaction.date ? new Date(editTransaction.date).toISOString().split('T')[0] : prev.date,
        head: editTransaction.ledgerName || editTransaction.head || prev.head,
        amount: editTransaction.amount !== undefined ? Math.round(Number(editTransaction.amount)).toString() : '',
        
        paidToReceivedFrom: editTransaction.particulars || editTransaction.paidTo || '',
        purposeParticulars: editTransaction.notes || editTransaction.purpose || '',
        cashFlowType: editTransaction.type === 'RECEIPT' || editTransaction.cashFlowType === 'Received' ? 'Received' : 'Payment',
        
        chequeNo: editTransaction.chequeNo || '',
        drawingOfficer: editTransaction.drawingOfficer || prev.drawingOfficer,
        payee: editTransaction.particulars || editTransaction.payee || '',
        accountChequeDetails: editTransaction.accountChequeDetails || prev.accountChequeDetails,
        chequeDate: editTransaction.chequeDate ? new Date(editTransaction.chequeDate).toISOString().split('T')[0] : prev.chequeDate,
        bankDetails: editTransaction.bankDetails || prev.bankDetails,
        paymentDetails: editTransaction.paymentDetails || (editTransaction.type === 'RECEIPT' ? 'Receipt (In)' : 'Payment (Out)'),
        chequePurpose: editTransaction.notes || editTransaction.purpose || '',

        refUtrNo: editTransaction.refNo || editTransaction.utrNo || '',
        onlineDrawingOfficer: editTransaction.drawingOfficer || prev.onlineDrawingOfficer,
        onlinePayee: editTransaction.particulars || editTransaction.payee || '',
        onlineAccountTreasury: editTransaction.accountChequeDetails || prev.onlineAccountTreasury,
        onlineBankDate: editTransaction.date ? new Date(editTransaction.date).toISOString().split('T')[0] : prev.onlineBankDate,
        onlineBankDetails: editTransaction.bankDetails || prev.onlineBankDetails,
        onlinePaymentDetails: editTransaction.paymentDetails || 'Online Transfer (NEFT/RTGS/IMPS)',
        onlinePurpose: editTransaction.notes || editTransaction.purpose || '',

        depositBank: editTransaction.bankDetails || prev.depositBank,
        depositDate: editTransaction.date ? new Date(editTransaction.date).toISOString().split('T')[0] : prev.depositDate,
        payInSlipNo: editTransaction.challanNo || editTransaction.chequeNo || '',
        depositPurpose: editTransaction.notes || prev.depositPurpose
      }));
    }
  }, [editTransaction]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Strict Whole Integer Amount Handling:
  // Disallow decimal point '.', allow digits, allow 0
  const handleAmountKeyDown = (e) => {
    if (e.key === '.' || e.key === 'Decimal') {
      e.preventDefault();
    }
  };

  const handleAmountChange = (e) => {
    let val = e.target.value.replace(/[^0-9]/g, '');
    if (val.length > 1 && val.startsWith('0')) {
      val = String(parseInt(val, 10));
    }
    setFormData(prev => ({
      ...prev,
      amount: val
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });

    // Strict validation
    if (formData.amount === '' || formData.amount === null || formData.amount === undefined) {
      setMsg({ type: 'error', text: 'Please enter a valid amount (Integer only, whole rupees).' });
      return;
    }

    const numericAmount = parseInt(formData.amount, 10);
    if (isNaN(numericAmount) || numericAmount < 0) {
      setMsg({ type: 'error', text: 'Amount must be 0 or a positive whole integer without decimals.' });
      return;
    }

    // Specific mode validations
    if (entryType === 'CASH') {
      if (!formData.paidToReceivedFrom.trim()) {
        setMsg({ type: 'error', text: 'Question 4 (Paid To / Received From) is required.' });
        return;
      }
      if (!formData.purposeParticulars.trim()) {
        setMsg({ type: 'error', text: 'Question 5 (Purpose / Particulars) is required.' });
        return;
      }
    } else if (entryType === 'CHEQUE') {
      if (!formData.chequeNo.trim()) {
        setMsg({ type: 'error', text: 'Question 2 (Cheque Number) is required.' });
        return;
      }
      if (!formData.payee.trim()) {
        setMsg({ type: 'error', text: 'Question 6 (Payee Name) is required.' });
        return;
      }
    } else if (entryType === 'ONLINE') {
      if (!formData.refUtrNo.trim()) {
        setMsg({ type: 'error', text: 'Question 2 (Ref No. / UTR No.) is required.' });
        return;
      }
      if (!formData.onlinePayee.trim()) {
        setMsg({ type: 'error', text: 'Question 6 (Payee Name) is required.' });
        return;
      }
    } else if (entryType === 'DEPOSIT') {
      if (numericAmount > currentBalances.cashBalance && currentBalances.cashBalance > 0) {
        setMsg({ 
          type: 'error', 
          text: 'Deposit amount (₹' + numericAmount.toLocaleString('en-IN') + ') cannot exceed available Cash in Hand (₹' + currentBalances.cashBalance.toLocaleString('en-IN') + ').' 
        });
        return;
      }
      if (!formData.payInSlipNo.trim()) {
        setMsg({ type: 'error', text: 'Question 4 (Pay-in Slip / Challan No.) is required.' });
        return;
      }
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': 'Bearer ' + token } : {})
      };

      let payload = {};
      let isReceipt = false;

      if (entryType === 'CASH') {
        isReceipt = formData.cashFlowType === 'Received';
        payload = {
          date: formData.date,
          type: isReceipt ? 'RECEIPT' : 'PAYMENT',
          ledgerName: formData.head,
          particulars: formData.paidToReceivedFrom,
          amount: numericAmount,
          transactionMode: 'CASH',
          paymentMode: 'CASH',
          notes: formData.purposeParticulars,
          entryType: 'CASH'
        };
      } else if (entryType === 'CHEQUE') {
        isReceipt = formData.paymentDetails.includes('Receipt');
        payload = {
          date: formData.date,
          type: isReceipt ? 'RECEIPT' : 'PAYMENT',
          ledgerName: formData.head,
          particulars: formData.payee,
          amount: numericAmount,
          transactionMode: 'BANK',
          paymentMode: 'CHEQUE',
          chequeNo: formData.chequeNo,
          chequeDate: formData.chequeDate,
          drawingOfficer: formData.drawingOfficer,
          accountChequeDetails: formData.accountChequeDetails,
          bankDetails: formData.bankDetails,
          paymentDetails: formData.paymentDetails,
          notes: formData.chequePurpose || ('Cheque #' + formData.chequeNo + ' - ' + formData.head),
          entryType: 'CHEQUE'
        };
      } else if (entryType === 'ONLINE') {
        isReceipt = formData.onlinePaymentDetails.includes('Receipt');
        payload = {
          date: formData.date,
          type: isReceipt ? 'RECEIPT' : 'PAYMENT',
          ledgerName: formData.head,
          particulars: formData.onlinePayee,
          amount: numericAmount,
          transactionMode: 'BANK',
          paymentMode: 'ONLINE',
          refNo: formData.refUtrNo,
          utrNo: formData.refUtrNo,
          chequeDate: formData.onlineBankDate,
          drawingOfficer: formData.onlineDrawingOfficer,
          accountChequeDetails: formData.onlineAccountTreasury,
          bankDetails: formData.onlineBankDetails,
          paymentDetails: formData.onlinePaymentDetails,
          notes: formData.onlinePurpose || ('Online Ref/UTR #' + formData.refUtrNo + ' - ' + formData.head),
          entryType: 'ONLINE'
        };
      } else if (entryType === 'DEPOSIT') {
        // Cash Deposit to General Bank (Contra Entry)
        payload = {
          date: formData.depositDate,
          type: 'CONTRA',
          ledgerName: 'General Bank',
          particulars: 'Cash Deposit to General Bank',
          amount: numericAmount,
          transactionMode: 'CONTRA',
          paymentMode: 'CASH_DEPOSIT',
          challanNo: formData.payInSlipNo,
          bankDetails: formData.depositBank,
          notes: formData.depositPurpose || ('Cash Deposit Challan #' + formData.payInSlipNo),
          entryType: 'DEPOSIT',
          isContra: true
        };
      }

      // Try Posting to Backend API if available
      try {
        const endpoint = editTransaction && editTransaction._id 
          ? API_BASE_URL + '/api/accounts/transactions/' + editTransaction._id 
          : API_BASE_URL + '/api/accounts/transactions';
        const method = editTransaction && editTransaction._id ? 'PUT' : 'POST';

        await fetch(endpoint, {
          method,
          headers,
          body: JSON.stringify(payload)
        });
      } catch (apiErr) {
        console.warn('API sync deferred to local live ledger store:', apiErr);
      }

      // Live Synchronize to Local Storage and Tally Dashboard State
      try {
        const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
        let liveState = stored ? JSON.parse(stored) : {
          cashBalance: 24500,
          bankBalance: 1854200,
          totalReceipt: 1450000,
          totalExpenditure: 1120000,
          genAccountBankBalance: 1250000,
          entries: []
        };

        const newEntryId = editTransaction ? editTransaction.id || editTransaction._id : 'TXN-' + Date.now();
        const formattedEntry = {
          ...payload,
          id: newEntryId,
          _id: newEntryId,
          timestamp: new Date().toISOString()
        };

        // If editing, reverse previous impact first
        if (editTransaction) {
          const prevAmt = parseInt(editTransaction.amount, 10) || 0;
          if (editTransaction.isContra || editTransaction.entryType === 'DEPOSIT') {
            liveState.cashBalance += prevAmt;
            liveState.bankBalance -= prevAmt;
            liveState.genAccountBankBalance -= prevAmt;
          } else if (editTransaction.transactionMode === 'CASH') {
            if (editTransaction.type === 'RECEIPT') {
              liveState.cashBalance -= prevAmt;
              liveState.totalReceipt -= prevAmt;
            } else {
              liveState.cashBalance += prevAmt;
              liveState.totalExpenditure -= prevAmt;
            }
          } else {
            // Bank / Online / Cheque
            if (editTransaction.type === 'RECEIPT') {
              liveState.bankBalance -= prevAmt;
              liveState.genAccountBankBalance -= prevAmt;
              liveState.totalReceipt -= prevAmt;
            } else {
              liveState.bankBalance += prevAmt;
              liveState.genAccountBankBalance += prevAmt;
              liveState.totalExpenditure += prevAmt;
            }
          }
          liveState.entries = (liveState.entries || []).filter(e => (e.id || e._id) !== (editTransaction.id || editTransaction._id));
        }

        // Apply new transaction balance impact
        if (entryType === 'DEPOSIT') {
          // Contra: Cash decreases, Bank increases
          liveState.cashBalance = Math.max(0, (Number(liveState.cashBalance) || 0) - numericAmount);
          liveState.bankBalance = (Number(liveState.bankBalance) || 0) + numericAmount;
          liveState.genAccountBankBalance = (Number(liveState.genAccountBankBalance) || 0) + numericAmount;
        } else if (entryType === 'CASH') {
          if (isReceipt) {
            liveState.cashBalance = (Number(liveState.cashBalance) || 0) + numericAmount;
            liveState.totalReceipt = (Number(liveState.totalReceipt) || 0) + numericAmount;
          } else {
            liveState.cashBalance = Math.max(0, (Number(liveState.cashBalance) || 0) - numericAmount);
            liveState.totalExpenditure = (Number(liveState.totalExpenditure) || 0) + numericAmount;
          }
        } else {
          // CHEQUE or ONLINE
          if (isReceipt) {
            liveState.bankBalance = (Number(liveState.bankBalance) || 0) + numericAmount;
            liveState.genAccountBankBalance = (Number(liveState.genAccountBankBalance) || 0) + numericAmount;
            liveState.totalReceipt = (Number(liveState.totalReceipt) || 0) + numericAmount;
          } else {
            liveState.bankBalance = Math.max(0, (Number(liveState.bankBalance) || 0) - numericAmount);
            liveState.genAccountBankBalance = Math.max(0, (Number(liveState.genAccountBankBalance) || 0) - numericAmount);
            liveState.totalExpenditure = (Number(liveState.totalExpenditure) || 0) + numericAmount;
          }
        }

        liveState.entries = [formattedEntry, ...(liveState.entries || [])];
        localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(liveState));
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: liveState }));
      } catch (storageErr) {
        console.error('Storage write error:', storageErr);
      }

      setMsg({ 
        type: 'success', 
        text: (entryType === 'DEPOSIT' 
          ? 'Cash Deposit of ₹' + numericAmount.toLocaleString('en-IN') + ' recorded successfully!' 
          : entryType === 'ONLINE'
          ? 'Online Transaction of ₹' + numericAmount.toLocaleString('en-IN') + ' saved successfully!'
          : entryType === 'CHEQUE'
          ? 'Cheque Entry of ₹' + numericAmount.toLocaleString('en-IN') + ' saved successfully!'
          : 'Cash Entry of ₹' + numericAmount.toLocaleString('en-IN') + ' saved successfully!')
      });

      setTimeout(() => {
        if (onSuccess) onSuccess();
        if (onClose) onClose();
      }, 1000);

    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to save entry. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const getThemeClass = () => {
    if (entryType === 'CHEQUE') return 'theme-cheque';
    if (entryType === 'ONLINE') return 'theme-online';
    if (entryType === 'DEPOSIT') return 'theme-deposit';
    return 'theme-cash';
  };

  return (
    <div className={'cb-modal-card ' + getThemeClass()}>
      {/* 1. TOP HEADER */}
      <div className="cb-modal-header">
        <div className="cb-header-left">
          <div className="cb-header-icon-book">
            {entryType === 'CASH' && <IndianRupee size={22} />}
            {entryType === 'CHEQUE' && <Landmark size={22} />}
            {entryType === 'ONLINE' && <CreditCard size={22} />}
            {entryType === 'DEPOSIT' && <ArrowLeftRight size={22} />}
          </div>
          <div className="cb-header-titles">
            <h2 className="cb-modal-main-title">
              {entryType === 'CASH' && 'Cash Book Entry Form'}
              {entryType === 'CHEQUE' && 'Cheque Entry Form'}
              {entryType === 'ONLINE' && 'Online Transaction Form'}
              {entryType === 'DEPOSIT' && 'Cash Deposit to General Bank'}
            </h2>
            <p className="cb-modal-sub-title">
              {entryType === 'CASH' && 'Sequential 5-Step Cash Registration (Integer Only)'}
              {entryType === 'CHEQUE' && 'Standard 11-Step Treasury Cheque Registration'}
              {entryType === 'ONLINE' && '11-Step Digital UTR / NEFT / RTGS Transfer Registration'}
              {entryType === 'DEPOSIT' && 'General Bank Deposit Contra Entry (Cash to Bank)'}
            </p>
          </div>
        </div>

        <div className="cb-header-right">
          {onClose && (
            <button 
              type="button" 
              onClick={onClose} 
              className="cb-modal-close-btn"
              title="Close dialog"
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {/* 2. MODE SELECTOR (ONE FORM ONLY - 4 MODES) */}
      <div className="cb-mode-selector-bar">
        <button
          type="button"
          className={'cb-mode-tab-btn ' + (entryType === 'CASH' ? 'active-cash' : '')}
          onClick={() => { setEntryType('CASH'); setMsg({ type: '', text: '' }); }}
        >
          <IndianRupee size={15} />
          <span>Cash Entry</span>
          <span className="cb-badge-step">5 Questions</span>
        </button>

        <button
          type="button"
          className={'cb-mode-tab-btn ' + (entryType === 'CHEQUE' ? 'active-cheque' : '')}
          onClick={() => { setEntryType('CHEQUE'); setMsg({ type: '', text: '' }); }}
        >
          <Landmark size={15} />
          <span>Cheque Entry</span>
          <span className="cb-badge-step">11 Questions</span>
        </button>

        <button
          type="button"
          className={'cb-mode-tab-btn ' + (entryType === 'ONLINE' ? 'active-online' : '')}
          onClick={() => { setEntryType('ONLINE'); setMsg({ type: '', text: '' }); }}
        >
          <CreditCard size={15} />
          <span>Online Transaction</span>
          <span className="cb-badge-step">11 Questions</span>
        </button>

        <button
          type="button"
          className={'cb-mode-tab-btn ' + (entryType === 'DEPOSIT' ? 'active-deposit' : '')}
          onClick={() => { setEntryType('DEPOSIT'); setMsg({ type: '', text: '' }); }}
        >
          <ArrowLeftRight size={15} />
          <span>Cash Deposit</span>
          <span className="cb-badge-step">Bank Deposit</span>
        </button>
      </div>

      {/* Feedback Alert */}
      {msg.text && (
        <div className={'cb-feedback-banner ' + (msg.type === 'error' ? 'cb-banner-error' : 'cb-banner-success')}>
          {msg.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* FORM BODY */}
      <form onSubmit={handleSubmit} className="cb-form-body">

        {/* ========================================================= */}
        {/* MODE 1: CASH ENTRY FORM (5 QUESTIONS) */}
        {/* ========================================================= */}
        {entryType === 'CASH' && (
          <div className="cb-qa-stack">
            {/* Question 1: Date */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge">1</span>
                <label className="cb-label-text">
                  Date:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Calendar size={17} className="cb-icon-affix" />
                  <input
                    ref={firstInputRef}
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Question 2: Head */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge">2</span>
                <label className="cb-label-text">
                  Head / Account Head:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Layers size={17} className="cb-icon-affix" />
                  <select
                    name="head"
                    value={formData.head}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  >
                    {accountHeads.map((ah, idx) => (
                      <option key={ah.id || idx} value={ah.ledgerName}>
                        {ah.ledgerName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Question 3: Amount */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge">3</span>
                <label className="cb-label-text">
                  Amount (₹):
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap cb-amount-wrap">
                  <IndianRupee size={18} className="cb-icon-affix" />
                  <input
                    type="text"
                    inputMode="numeric"
                    name="amount"
                    value={formData.amount}
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    placeholder="0 (Integer only, whole rupees)"
                    className="cb-field-control cb-amount-input"
                    required
                  />
                </div>
                <div className="cb-field-sub-note">
                  Whole rupees only. Decimal values (e.g. .26) disallowed. Enter 0 for zero balance.
                </div>
              </div>
            </div>

            {/* Question 4: Paid To / Received From */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge">4</span>
                <label className="cb-label-text">
                  Paid To / Received From:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <User size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="paidToReceivedFrom"
                    value={formData.paidToReceivedFrom}
                    onChange={handleChange}
                    placeholder="Vendor name, Patient, Staff, Supplier"
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Question 5: Purpose / Particulars */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge">5</span>
                <label className="cb-label-text">
                  Purpose / Particulars:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <FileText size={17} className="cb-icon-affix-top" />
                  <textarea
                    rows="2"
                    name="purposeParticulars"
                    value={formData.purposeParticulars}
                    onChange={handleChange}
                    placeholder="Enter reason, bill reference or description"
                    className="cb-field-control cb-textarea-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Transaction Type Radio */}
            <div className="cb-qa-row cb-flow-type-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge-sub">Type</span>
                <label className="cb-label-text">Cash Flow Direction:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-radio-pill-group">
                  <label className={'cb-radio-pill ' + (formData.cashFlowType === 'Payment' ? 'selected-payment' : '')}>
                    <input
                      type="radio"
                      name="cashFlowType"
                      value="Payment"
                      checked={formData.cashFlowType === 'Payment'}
                      onChange={handleChange}
                    />
                    <span>Payment (Cash Out)</span>
                  </label>
                  <label className={'cb-radio-pill ' + (formData.cashFlowType === 'Received' ? 'selected-receipt' : '')}>
                    <input
                      type="radio"
                      name="cashFlowType"
                      value="Received"
                      checked={formData.cashFlowType === 'Received'}
                      onChange={handleChange}
                    />
                    <span>Receipt (Cash In)</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODE 2: CHEQUE ENTRY FORM (11 QUESTIONS) */}
        {/* ========================================================= */}
        {entryType === 'CHEQUE' && (
          <div className="cb-qa-stack">
            {/* 1. Date */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">1</span>
                <label className="cb-label-text">
                  Date:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Calendar size={17} className="cb-icon-affix" />
                  <input
                    ref={firstInputRef}
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 2. Cheque No */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">2</span>
                <label className="cb-label-text">
                  Cheque Number:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Hash size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="chequeNo"
                    value={formData.chequeNo}
                    onChange={handleChange}
                    placeholder="e.g. 849201"
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 3. Head */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">3</span>
                <label className="cb-label-text">
                  Head / Account Head:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Layers size={17} className="cb-icon-affix" />
                  <select
                    name="head"
                    value={formData.head}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  >
                    {accountHeads.map((ah, idx) => (
                      <option key={ah.id || idx} value={ah.ledgerName}>
                        {ah.ledgerName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 4. Drawing Officer */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">4</span>
                <label className="cb-label-text">Drawing Officer:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <UserCheck size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="drawingOfficer"
                    value={formData.drawingOfficer}
                    onChange={handleChange}
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 5. Amount */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">5</span>
                <label className="cb-label-text">
                  Amount (₹):
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap cb-amount-wrap">
                  <IndianRupee size={18} className="cb-icon-affix" />
                  <input
                    type="text"
                    inputMode="numeric"
                    name="amount"
                    value={formData.amount}
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    placeholder="0 (Integer only, whole rupees)"
                    className="cb-field-control cb-amount-input"
                    required
                  />
                </div>
                <div className="cb-field-sub-note">
                  Whole rupees only. Decimal values (e.g. .26) disallowed. Enter 0 for zero balance.
                </div>
              </div>
            </div>

            {/* 6. Payee */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">6</span>
                <label className="cb-label-text">
                  Payee:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <User size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="payee"
                    value={formData.payee}
                    onChange={handleChange}
                    placeholder="Payee Name / Beneficiary"
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 7. Account No / Treasury */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">7</span>
                <label className="cb-label-text">Account No. / Treasury:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <CreditCard size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="accountChequeDetails"
                    value={formData.accountChequeDetails}
                    onChange={handleChange}
                    placeholder="e.g. SBI A/C: 10923847291 / Treasury Code: 0401"
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 8. Cheque Date */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">8</span>
                <label className="cb-label-text">Cheque Date:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Calendar size={17} className="cb-icon-affix" />
                  <input
                    type="date"
                    name="chequeDate"
                    value={formData.chequeDate}
                    onChange={handleChange}
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 9. Bank Details */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">9</span>
                <label className="cb-label-text">Bank Details:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Landmark size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="bankDetails"
                    value={formData.bankDetails}
                    onChange={handleChange}
                    placeholder="e.g. State Bank of India - 10923847291"
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 10. Payment Details */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">10</span>
                <label className="cb-label-text">Payment Details:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <FileCheck size={17} className="cb-icon-affix" />
                  <select
                    name="paymentDetails"
                    value={formData.paymentDetails}
                    onChange={handleChange}
                    className="cb-field-control"
                  >
                    <option value="Payment (Out)">Payment (Out) - Treasury Cheque</option>
                    <option value="Receipt (In)">Receipt (In) - Cheque Deposit</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 11. Purpose */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-blue">11</span>
                <label className="cb-label-text">Purpose:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <FileText size={17} className="cb-icon-affix-top" />
                  <textarea
                    rows="2"
                    name="chequePurpose"
                    value={formData.chequePurpose}
                    onChange={handleChange}
                    placeholder="Purpose of cheque issuance / reference notes"
                    className="cb-field-control cb-textarea-control"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODE 3: ONLINE TRANSACTION (11 QUESTIONS) */}
        {/* ========================================================= */}
        {entryType === 'ONLINE' && (
          <div className="cb-qa-stack">
            {/* 1. Date */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">1</span>
                <label className="cb-label-text">
                  Date:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Calendar size={17} className="cb-icon-affix" />
                  <input
                    ref={firstInputRef}
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 2. Ref No / UTR No */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">2</span>
                <label className="cb-label-text">
                  Ref No. / UTR No.:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Hash size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="refUtrNo"
                    value={formData.refUtrNo}
                    onChange={handleChange}
                    placeholder="e.g. UTR128392819 / TXN9823019"
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 3. Head */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">3</span>
                <label className="cb-label-text">
                  Head / Account Head:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Layers size={17} className="cb-icon-affix" />
                  <select
                    name="head"
                    value={formData.head}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  >
                    {accountHeads.map((ah, idx) => (
                      <option key={ah.id || idx} value={ah.ledgerName}>
                        {ah.ledgerName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 4. Drawing Officer */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">4</span>
                <label className="cb-label-text">Drawing Officer:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <UserCheck size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="onlineDrawingOfficer"
                    value={formData.onlineDrawingOfficer}
                    onChange={handleChange}
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 5. Amount */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">5</span>
                <label className="cb-label-text">
                  Amount (₹):
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap cb-amount-wrap">
                  <IndianRupee size={18} className="cb-icon-affix" />
                  <input
                    type="text"
                    inputMode="numeric"
                    name="amount"
                    value={formData.amount}
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    placeholder="0 (Integer only, whole rupees)"
                    className="cb-field-control cb-amount-input"
                    required
                  />
                </div>
                <div className="cb-field-sub-note">
                  Whole rupees only. Decimal values (e.g. .26) disallowed. Enter 0 for zero balance.
                </div>
              </div>
            </div>

            {/* 6. Payee */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">6</span>
                <label className="cb-label-text">
                  Payee:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <User size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="onlinePayee"
                    value={formData.onlinePayee}
                    onChange={handleChange}
                    placeholder="Recipient or Vendor Name"
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 7. Account No / Treasury */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">7</span>
                <label className="cb-label-text">Account No. / Treasury:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <CreditCard size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="onlineAccountTreasury"
                    value={formData.onlineAccountTreasury}
                    onChange={handleChange}
                    placeholder="SBI A/C: 10923847291 / Treasury Code: 0401"
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 8. Bank Date */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">8</span>
                <label className="cb-label-text">Bank Date:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Calendar size={17} className="cb-icon-affix" />
                  <input
                    type="date"
                    name="onlineBankDate"
                    value={formData.onlineBankDate}
                    onChange={handleChange}
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 9. Bank Details */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">9</span>
                <label className="cb-label-text">Bank Details:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Landmark size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="onlineBankDetails"
                    value={formData.onlineBankDetails}
                    onChange={handleChange}
                    placeholder="e.g. SBI Main Branch - Account: 10923847291"
                    className="cb-field-control"
                  />
                </div>
              </div>
            </div>

            {/* 10. Payment Details */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">10</span>
                <label className="cb-label-text">Payment Details:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <FileCheck size={17} className="cb-icon-affix" />
                  <select
                    name="onlinePaymentDetails"
                    value={formData.onlinePaymentDetails}
                    onChange={handleChange}
                    className="cb-field-control"
                  >
                    <option value="Online Transfer (NEFT/RTGS/IMPS)">Payment (Out) - NEFT / RTGS / IMPS</option>
                    <option value="Online Direct Debit">Payment (Out) - Direct Debit / PFMS</option>
                    <option value="Online Receipt (Credit)">Receipt (In) - Online Bank Credit</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 11. Purpose */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-online">11</span>
                <label className="cb-label-text">Purpose:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <FileText size={17} className="cb-icon-affix-top" />
                  <textarea
                    rows="2"
                    name="onlinePurpose"
                    value={formData.onlinePurpose}
                    onChange={handleChange}
                    placeholder="Purpose of online transfer / invoice reference"
                    className="cb-field-control cb-textarea-control"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODE 4: GENERAL BANK DEPOSIT (CONTRA ENTRY) */}
        {/* ========================================================= */}
        {entryType === 'DEPOSIT' && (
          <div className="cb-qa-stack">
            {/* Live Balance Summary Helper */}
            <div className="cb-deposit-summary-box">
              <div className="cb-deposit-stat">
                <span className="cb-deposit-stat-title">Available Cash in Hand</span>
                <span className="cb-deposit-stat-val val-cash">₹{Number(currentBalances.cashBalance).toLocaleString('en-IN')}</span>
              </div>
              <div className="cb-deposit-stat">
                <span className="cb-deposit-stat-title">Current General Bank Balance</span>
                <span className="cb-deposit-stat-val val-bank">₹{Number(currentBalances.bankBalance).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* 1. Deposit Date */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-deposit">1</span>
                <label className="cb-label-text">
                  Deposit Date:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Calendar size={17} className="cb-icon-affix" />
                  <input
                    ref={firstInputRef}
                    type="date"
                    name="depositDate"
                    value={formData.depositDate}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 2. Deposit Bank */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-deposit">2</span>
                <label className="cb-label-text">
                  Deposit To Bank:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Landmark size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="depositBank"
                    value={formData.depositBank}
                    onChange={handleChange}
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 3. Deposit Amount */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-deposit">3</span>
                <label className="cb-label-text">
                  Deposit Amount (₹):
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap cb-amount-wrap">
                  <IndianRupee size={18} className="cb-icon-affix" />
                  <input
                    type="text"
                    inputMode="numeric"
                    name="amount"
                    value={formData.amount}
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    placeholder="0 (Integer only, whole rupees)"
                    className="cb-field-control cb-amount-input"
                    required
                  />
                </div>
                <div className="cb-field-sub-note">
                  Must not exceed available cash balance (₹{Number(currentBalances.cashBalance).toLocaleString('en-IN')}). Decimals disallowed.
                </div>
              </div>
            </div>

            {/* 4. Pay-in Slip / Challan No */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-deposit">4</span>
                <label className="cb-label-text">
                  Pay-in Slip / Challan No.:
                  <span className="cb-req-star">*</span>
                </label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <Hash size={17} className="cb-icon-affix" />
                  <input
                    type="text"
                    name="payInSlipNo"
                    value={formData.payInSlipNo}
                    onChange={handleChange}
                    placeholder="e.g. CHAL-829102 / Slip #4821"
                    className="cb-field-control"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 5. Purpose */}
            <div className="cb-qa-row">
              <div className="cb-qa-col-label">
                <span className="cb-num-badge cb-num-deposit">5</span>
                <label className="cb-label-text">Purpose / Particulars:</label>
              </div>
              <div className="cb-qa-col-input">
                <div className="cb-input-wrap">
                  <FileText size={17} className="cb-icon-affix-top" />
                  <textarea
                    rows="2"
                    name="depositPurpose"
                    value={formData.depositPurpose}
                    onChange={handleChange}
                    className="cb-field-control cb-textarea-control"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. FORM ACTIONS */}
        <div className="cb-form-footer">
          <div className="cb-footer-note">
            <span>* All fields validated without decimals. Balances update immediately upon saving.</span>
          </div>

          <div className="cb-footer-actions">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="cb-btn-cancel"
              >
                Cancel
              </button>
            )}

            <button
              type="submit"
              disabled={loading}
              className={'cb-btn-save ' + 
                (entryType === 'CHEQUE' ? 'btn-save-cheque' : 
                 entryType === 'ONLINE' ? 'btn-save-online' : 
                 entryType === 'DEPOSIT' ? 'btn-save-deposit' : 'btn-save-cash')}
            >
              {loading ? (
                <span>Saving Entry...</span>
              ) : (
                <>
                  <Save size={16} />
                  <span>
                    {editTransaction ? 'Update ' : 'Save '} 
                    {entryType === 'CASH' && 'Cash Entry'}
                    {entryType === 'CHEQUE' && 'Cheque Entry'}
                    {entryType === 'ONLINE' && 'Online Transaction'}
                    {entryType === 'DEPOSIT' && 'Deposit to Bank'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
