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
  initialEntryType = 'CASH' // 'CASH' or 'CHEQUE'
}) {
  // Entry Type: 'CASH' (5 fields) or 'CHEQUE' (11 fields)
  const [entryType, setEntryType] = useState(() => {
    if (editTransaction) {
      return editTransaction.chequeNo || editTransaction.transactionMode === 'BANK' ? 'CHEQUE' : 'CASH';
    }
    return initialEntryType;
  });

  const getTodayISO = () => new Date().toISOString().split('T')[0];

  // Combined Account Heads (from API ledgers or defaults)
  const accountHeads = ledgers && ledgers.length > 0 ? ledgers : DEFAULT_ACCOUNT_HEADS;

  // Form State
  const [formData, setFormData] = useState({
    // Common
    date: getTodayISO(),
    head: defaultLedger && defaultLedger !== 'All' ? defaultLedger : (accountHeads[0]?.ledgerName || 'UDPR'),
    amount: '',
    
    // Cash Specific
    paidToReceivedFrom: '',
    purposeParticulars: '',
    cashFlowType: 'Payment', // 'Payment' or 'Received'

    // Cheque Specific
    chequeNo: '',
    drawingOfficer: 'Medical Superintendent / Issuing Officer',
    payee: '',
    accountChequeDetails: 'SBI A/C: 10923847291 / Treasury Code: 0401',
    chequeDate: getTodayISO(),
    bankDetails: 'State Bank of India - 10923847291',
    paymentDetails: 'Payment (Out)',
    chequePurpose: ''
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

  // Helper to split and clean payee vs purpose without repeating prefixes (e.g. 'ifhrm - ifhrm - CB NO...20')
  const parsePayeeAndPurpose = (details = '', payee = '') => {
    let p = (payee || '').trim();
    let d = (details || '').trim();
    if (!d) return { payee: p, purpose: '' };

    const tokens = d.split(/\s+-\s+/).map(t => t.trim()).filter(Boolean);
    if (tokens.length >= 2) {
      const first = tokens[0];
      let idx = 0;
      while (idx < tokens.length && tokens[idx].toLowerCase() === first.toLowerCase()) {
        idx++;
      }
      const resolvedPayee = p || first;
      const resolvedPurpose = tokens.slice(idx).join(' - ') || tokens[tokens.length - 1];
      return { payee: resolvedPayee, purpose: resolvedPurpose };
    }

    if (p && d.toLowerCase().startsWith(p.toLowerCase() + ' - ')) {
      return { payee: p, purpose: d.slice(p.length + 3).trim() };
    }

    return { payee: p, purpose: d };
  };

  // If editing an existing transaction
  useEffect(() => {
    if (editTransaction) {
      const isCheque = Boolean(editTransaction.chequeNo || editTransaction.transactionMode === 'BANK');
      setEntryType(isCheque ? 'CHEQUE' : 'CASH');
      
      const lName = editTransaction.ledger?.ledgerName || editTransaction.ledgerName || defaultLedger || 'UDPR';
      let amtStr = '0';
      if (editTransaction.receiptAmount !== undefined && editTransaction.receiptAmount !== null && editTransaction.receiptAmount !== '') {
        const num = Math.floor(Number(editTransaction.receiptAmount));
        amtStr = String(isNaN(num) ? 0 : num);
      } else if (editTransaction.expenditureAmount !== undefined && editTransaction.expenditureAmount !== null && editTransaction.expenditureAmount !== '') {
        const num = Math.floor(Number(editTransaction.expenditureAmount));
        amtStr = String(isNaN(num) ? 0 : num);
      } else if (editTransaction.amount !== undefined && editTransaction.amount !== null && editTransaction.amount !== '') {
        const num = Math.floor(Number(editTransaction.amount));
        amtStr = String(isNaN(num) ? 0 : num);
      }

      const { payee: resolvedPayee, purpose: resolvedPurpose } = parsePayeeAndPurpose(
        editTransaction.details || editTransaction.particulars || '',
        editTransaction.payee || ''
      );

      setFormData(prev => ({
        ...prev,
        date: editTransaction.transactionDate || getTodayISO(),
        head: lName,
        amount: amtStr,
        paidToReceivedFrom: resolvedPayee,
        purposeParticulars: resolvedPurpose,
        cashFlowType: (Number(editTransaction.receiptAmount) > 0) ? 'Received' : 'Payment',
        chequeNo: editTransaction.chequeNo || '',
        drawingOfficer: editTransaction.drawingOfficer || 'Medical Superintendent / Issuing Officer',
        payee: resolvedPayee,
        accountChequeDetails: editTransaction.accountDetails || 'SBI A/C: 10923847291 / Treasury Code: 0401',
        chequeDate: editTransaction.chequeDate || editTransaction.transactionDate || getTodayISO(),
        bankDetails: editTransaction.bankDetails || 'State Bank of India - 10923847291',
        paymentDetails: editTransaction.paymentDetails || ((Number(editTransaction.receiptAmount) > 0) ? 'Receipt (In)' : 'Payment (Out)'),
        chequePurpose: resolvedPurpose
      }));
    }
  }, [editTransaction, defaultLedger]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Strictly integer amount: no decimals (0.26 disallowed, 456.26 -> 456), 0 is accepted
  const cleanIntegerAmount = (val) => {
    if (val === '' || val === null || val === undefined) return '';
    let str = String(val);
    if (str.includes('.')) {
      str = str.split('.')[0];
    }
    str = str.replace(/\D/g, '');
    if (str.length > 1 && str.startsWith('0')) {
      str = str.replace(/^0+/, '') || '0';
    }
    return str;
  };

  const handleAmountChange = (e) => {
    const raw = e.target.value;
    const sanitized = cleanIntegerAmount(raw);
    setFormData(prev => ({ ...prev, amount: sanitized }));
  };

  const handleAmountKeyDown = (e) => {
    if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) {
      e.preventDefault();
    }
  };
  const handleKeyDownAmount = handleAmountKeyDown;

  // Automatic Ledger Posting and Balance Update Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });

    // Validate date
    if (!formData.date) {
      setMsg({ type: 'error', text: 'Please select a valid date.' });
      return;
    }

    // Validate amount (Whole rupees strictly, 0 allowed)
    const rawAmt = formData.amount !== '' ? formData.amount : '0';
    const parsedAmount = parseInt(rawAmt, 10);
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      setMsg({ type: 'error', text: 'Please enter a valid amount in Whole Rupees (₹) without decimals.' });
      return;
    }

    if (entryType === 'CHEQUE' && !formData.chequeNo.trim()) {
      setMsg({ type: 'error', text: 'Please enter Cheque Number.' });
      return;
    }

    setLoading(true);

    try {
      const isCash = entryType === 'CASH';
      const isPayment = isCash 
        ? formData.cashFlowType === 'Payment' 
        : formData.paymentDetails.toLowerCase().includes('payment');

      const receiptAmt = !isPayment ? parsedAmount : 0;
      const paymentAmt = isPayment ? parsedAmount : 0;

      const matchedHead = accountHeads.find(h => 
        h.ledgerName.toLowerCase() === formData.head.toLowerCase()
      ) || { id: 1, ledgerName: formData.head };

      // Preserve existing voucher number on edit, never generate duplicates
      const voucherCode = editTransaction?.voucherNo || (isCash 
        ? `CR-${Date.now().toString().slice(-6)}` 
        : `CHQ-${formData.chequeNo || Date.now().toString().slice(-6)}`);

      let particularsText = '';
      if (isCash) {
        const party = (formData.paidToReceivedFrom || '').trim();
        const pur = (formData.purposeParticulars || '').trim();
        if (party && pur) {
          particularsText = pur.toLowerCase().startsWith(party.toLowerCase() + ' - ') ? pur : `${party} - ${pur}`;
        } else {
          particularsText = party || pur;
        }
      } else {
        const party = (formData.payee || '').trim();
        const pur = (formData.chequePurpose || formData.accountChequeDetails || '').trim();
        if (party && pur) {
          particularsText = pur.toLowerCase().startsWith(party.toLowerCase() + ' - ') ? pur : `${party} - ${pur}`;
        } else {
          particularsText = party || pur;
        }
      }

      // 1. Transaction Payload
      let transactionRecord = {
        id: editTransaction ? editTransaction.id : null,
        transactionDate: formData.date,
        ledger: { id: matchedHead.id, ledgerName: matchedHead.ledgerName },
        ledgerName: matchedHead.ledgerName,
        transactionMode: isCash ? 'CASH' : 'BANK',
        voucherNo: voucherCode,
        chequeNo: isCash ? null : formData.chequeNo,
        chequeDate: isCash ? null : formData.chequeDate,
        drawingOfficer: isCash ? null : formData.drawingOfficer,
        payee: isCash ? (formData.paidToReceivedFrom || null) : (formData.payee || null),
        bankDetails: isCash ? null : formData.bankDetails,
        paymentDetails: isCash ? formData.cashFlowType : formData.paymentDetails,
        particulars: particularsText.trim(),
        details: particularsText.trim(),
        receiptAmount: receiptAmt,
        expenditureAmount: paymentAmt,
        currentBalance: 0,
        status: 'Posted',
        createdAt: editTransaction?.createdAt || new Date().toISOString()
      };

      // 2. Post to API
      try {
        const res = await fetch(`${API_BASE_URL}/api/accounts/transactions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('accountsToken') || ''}`
          },
          body: JSON.stringify(transactionRecord)
        });
        if (res.ok) {
          const serverData = await res.json();
          if (serverData && serverData.id) {
            transactionRecord = { ...transactionRecord, ...serverData };
          }
        }
      } catch (networkErr) {
        console.warn('API backend not reachable, persisting locally', networkErr);
      }

      // Fallback ID if still null
      if (!transactionRecord.id) {
        transactionRecord.id = Date.now();
      }

      // 3. AUTOMATIC LEDGER POSTING & BALANCE UPDATE (Local Storage Cache)
      // Read current state
      let storedState = {
        openingBalance: 0.00,
        totalReceipt: 0.00,
        totalExpenditure: 0.00,
        cashBalance: 0.00,
        bankBalance: 0.00,
        genAccountBankBalance: 0.00,
        dueSheetExpenseTotal: 0.00,
        dueSheets: []
      };

      try {
        const rawState = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
        if (rawState) storedState = { ...storedState, ...JSON.parse(rawState) };
      } catch (e) {}

      // Calculate deltas accurately on edit
      const prevReceipt = editTransaction ? (Number(editTransaction.receiptAmount) || 0) : 0;
      const prevPayment = editTransaction ? (Number(editTransaction.expenditureAmount) || 0) : 0;

      const deltaReceipt = receiptAmt - prevReceipt;
      const deltaPayment = paymentAmt - prevPayment;

      const updatedTotalReceipt = Math.max(0, (Number(storedState.totalReceipt) || 0) + deltaReceipt);
      const updatedTotalExpenditure = Math.max(0, (Number(storedState.totalExpenditure) || 0) + deltaPayment);
      
      let updatedCashBalance = Number(storedState.cashBalance) || 0;
      let updatedBankBalance = Number(storedState.bankBalance) || 0;
      let updatedGenBankBalance = Number(storedState.genAccountBankBalance) || 0;

      if (isCash) {
        updatedCashBalance = Math.max(0, updatedCashBalance + deltaReceipt - deltaPayment);
      } else {
        updatedBankBalance = Math.max(0, updatedBankBalance + deltaReceipt - deltaPayment);
        updatedGenBankBalance = Math.max(0, updatedGenBankBalance + deltaReceipt - deltaPayment);
      }

      const updatedState = {
        ...storedState,
        totalReceipt: updatedTotalReceipt,
        totalExpenditure: updatedTotalExpenditure,
        cashBalance: updatedCashBalance,
        bankBalance: updatedBankBalance,
        genAccountBankBalance: updatedGenBankBalance
      };

      // Persist State
      try {
        localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(updatedState));
      } catch (e) {}

      // Store in offline transactions list with strict deduplication
      try {
        const existingTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
        const filteredTx = (Array.isArray(existingTx) ? existingTx : []).filter(t => {
          if (!t) return false;
          if (transactionRecord.id && String(t.id) === String(transactionRecord.id)) return false;
          if (transactionRecord.voucherNo && t.voucherNo === transactionRecord.voucherNo) return false;
          if (transactionRecord.chequeNo && t.chequeNo === transactionRecord.chequeNo) return false;
          return true;
        });
        const updatedTxList = [transactionRecord, ...filteredTx];
        localStorage.setItem('ghvdm_cash_flow_transactions', JSON.stringify(updatedTxList));
      } catch (e) {}

      // Dispatch global custom event so all open tabs / dashboards update their balance live
      window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { 
        detail: { transaction: transactionRecord, updatedState } 
      }));

      // Immediate response & close - zero lag
      if (onSuccess) {
        onSuccess(formData.date, transactionRecord);
      }
      if (onClose) {
        onClose();
      }

    } catch (err) {
      console.error(err);
      setMsg({ type: 'error', text: 'Error saving entry: ' + (err.message || 'Unknown error') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`cb-modal-card ${entryType === 'CASH' ? 'theme-cash' : 'theme-cheque'}`}>
      
      {/* 1. Clean Modal Header */}
      <div className="cb-modal-header">
        <div className="cb-header-left">
          <div className="cb-header-icon-book">
            {entryType === 'CASH' ? '💵' : '💳'}
          </div>
          <div className="cb-header-titles">
            <h2 className="cb-modal-main-title">
              LEDGER CASH BOOK – CASH / CHEQUE ENTRY
            </h2>
            <div className="cb-modal-sub-title">
              ACCOUNTS MANAGEMENT — GOVERNMENT HOSPITAL VRIDHACHALAM
            </div>
          </div>
        </div>

        <div className="cb-header-right">
          {onClose && (
            <button 
              type="button" 
              className="cb-modal-close-btn" 
              onClick={onClose}
              title="Close"
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {/* 2. Prominent Entry Type Selector */}
      <div className="cb-type-selector-bar">
        <span className="cb-type-label">Entry Type:</span>
        <div className="cb-type-options">
          <label className={`cb-type-btn ${entryType === 'CASH' ? 'active-cash' : ''}`}>
            <input 
              type="radio" 
              name="entryType" 
              value="CASH" 
              checked={entryType === 'CASH'}
              onChange={() => { setEntryType('CASH'); setMsg({ type: '', text: '' }); }}
            />
            <span>Cash Entry</span>
          </label>

          <label className={`cb-type-btn ${entryType === 'CHEQUE' ? 'active-cheque' : ''}`}>
            <input 
              type="radio" 
              name="entryType" 
              value="CHEQUE" 
              checked={entryType === 'CHEQUE'}
              onChange={() => { setEntryType('CHEQUE'); setMsg({ type: '', text: '' }); }}
            />
            <span>Cheque Entry</span>
          </label>
        </div>
      </div>

      {/* 3. Modal Form: Question : Answer Sequential Layout */}
      <form onSubmit={handleSubmit} className="cb-modal-form">
        
        {/* Alerts */}
        {msg.text && (
          <div className={`cb-alert-msg ${msg.type === 'success' ? 'cb-alert-success' : 'cb-alert-error'}`}>
            {msg.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* CASE A: CASH ENTRY — EXACTLY 5 SEQUENTIAL FIELDS                  */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {entryType === 'CASH' && (
          <>
            {/* 1. Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={firstInputRef}
                  value={formData.date} 
                  onChange={(e) => handleInputChange('date', e.target.value)} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 2. Head / Account Head */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Head / Account Head <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  value={formData.head} 
                  onChange={(e) => handleInputChange('head', e.target.value)}
                  className="cb-select-input"
                  required
                >
                  <option value="">-- Select Head --</option>
                  {accountHeads.map(h => (
                    <option key={h.id || h.ledgerName} value={h.ledgerName}>
                      {h.ledgerName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3. Amount (₹) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Amount (₹) <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="0" 
                    value={formData.amount} 
                    onChange={(e) => handleInputChange('amount', cleanIntegerAmount(e.target.value))}
                    onKeyDown={handleAmountKeyDown}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
              </div>
            </div>

            {/* 4. Paid To / Received From */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Paid To / Received From <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap" style={{ display: 'flex', gap: '8px' }}>
                <select 
                  value={formData.cashFlowType} 
                  onChange={(e) => handleInputChange('cashFlowType', e.target.value)}
                  style={{ width: '130px' }}
                  className="cb-select-input"
                >
                  <option value="Payment">Paid To</option>
                  <option value="Received">Received From</option>
                </select>
                <input 
                  type="text" 
                  placeholder="Enter person / department / vendor name" 
                  value={formData.paidToReceivedFrom} 
                  onChange={(e) => handleInputChange('paidToReceivedFrom', e.target.value)}
                  required 
                  className="cb-text-input" 
                  style={{ flex: 1 }}
                />
              </div>
            </div>

            {/* 5. Purpose / Particulars */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Purpose / Particulars <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <textarea 
                  rows={2}
                  placeholder="Enter purpose or details of cash entry" 
                  value={formData.purposeParticulars} 
                  onChange={(e) => handleInputChange('purposeParticulars', e.target.value)}
                  required 
                  className="cb-text-input cb-textarea-input" 
                />
              </div>
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* CASE B: CHEQUE ENTRY — EXACTLY 11 SEQUENTIAL FIELDS                */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {entryType === 'CHEQUE' && (
          <>
            {/* 1. Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={firstInputRef}
                  value={formData.date} 
                  onChange={(e) => handleInputChange('date', e.target.value)} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 2. Cheque No. */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Cheque No. <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  placeholder="e.g. 001245 or 582104" 
                  value={formData.chequeNo} 
                  onChange={(e) => handleInputChange('chequeNo', e.target.value)}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 3. Head / Account Head */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Head / Account Head <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  value={formData.head} 
                  onChange={(e) => handleInputChange('head', e.target.value)}
                  className="cb-select-input"
                  required
                >
                  <option value="">-- Select Head --</option>
                  {accountHeads.map(h => (
                    <option key={h.id || h.ledgerName} value={h.ledgerName}>
                      {h.ledgerName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4. Drawing / Issuing Officer */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Drawing / Issuing Officer</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  placeholder="Drawing Officer / Issuing Officer" 
                  value={formData.drawingOfficer} 
                  onChange={(e) => handleInputChange('drawingOfficer', e.target.value)}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 5. Amount (₹) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Amount (₹) <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="0" 
                    value={formData.amount} 
                    onChange={(e) => handleInputChange('amount', cleanIntegerAmount(e.target.value))}
                    onKeyDown={handleAmountKeyDown}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
              </div>
            </div>

            {/* 6. Payee */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">6</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payee / Person <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  placeholder="e.g. ABC Traders / Hospital Supplies / Person Name" 
                  value={formData.payee} 
                  onChange={(e) => handleInputChange('payee', e.target.value)}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 7. Account / Cheque Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">7</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Account No. / Treasury</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  placeholder="Account No. / Treasury Code / Details" 
                  value={formData.accountChequeDetails} 
                  onChange={(e) => handleInputChange('accountChequeDetails', e.target.value)}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 8. Date (Cheque Date / Bank Date) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">8</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Cheque Date / Bank Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  value={formData.chequeDate} 
                  onChange={(e) => handleInputChange('chequeDate', e.target.value)} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 9. Bank Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">9</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Bank / Branch Details</div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  value={formData.bankDetails} 
                  onChange={(e) => handleInputChange('bankDetails', e.target.value)}
                  className="cb-select-input"
                >
                  <option value="State Bank of India - 10923847291">SBI - General Account (A/C: 10923847291)</option>
                  <option value="Canara Bank - 2849102839">Canara Bank (A/C: 2849102839)</option>
                  <option value="Indian Bank - 982348123">Indian Bank (A/C: 982348123)</option>
                </select>
              </div>
            </div>

            {/* 10. Payment Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">10</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payment / Receipt Details</div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  value={formData.paymentDetails} 
                  onChange={(e) => handleInputChange('paymentDetails', e.target.value)}
                  className="cb-select-input"
                >
                  <option value="Payment (Out)">Payment (Out)</option>
                  <option value="Receipt (In)">Receipt (In)</option>
                </select>
              </div>
            </div>

            {/* 11. Purpose */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">11</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Purpose / Reason <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <textarea 
                  rows={2}
                  placeholder="Enter purpose, invoice number, or particulars" 
                  value={formData.chequePurpose} 
                  onChange={(e) => handleInputChange('chequePurpose', e.target.value)}
                  required 
                  className="cb-text-input cb-textarea-input" 
                />
              </div>
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* ACTIONS ROW: Save & Cancel Buttons                                  */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <div className="cb-action-row">
          <button 
            type="submit" 
            disabled={loading} 
            className={`cb-btn-submit ${entryType === 'CASH' ? 'btn-save-cash' : 'btn-save-cheque'}`}
          >
            <Save size={18} />
            <span>{loading ? 'Posting to Ledger...' : 'Save'}</span>
          </button>

          <button 
            type="button" 
            onClick={onClose} 
            className="cb-btn-cancel"
          >
            <X size={18} />
            <span>Cancel</span>
          </button>
        </div>

      </form>
    </div>
  );
}
