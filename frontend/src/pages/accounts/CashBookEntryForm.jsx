import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, 
  Target, 
  Link2, 
  Hash, 
  FileText, 
  MapPin, 
  ArrowLeftRight, 
  ArrowDown, 
  ArrowUp, 
  Save, 
  X, 
  Lightbulb, 
  ShieldCheck, 
  CheckCircle, 
  AlertCircle 
} from 'lucide-react';
import './CashBookEntryModal.css';
import StrictDateInput from './StrictDateInput';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const CashBookEntryForm = ({ 
  ledgers = [], 
  onSuccess, 
  onClose, 
  defaultLedger = '', 
  editTransaction = null 
}) => {
  const [entryType, setEntryType] = useState('LEDGER'); // 'LEDGER', 'DUE_SHEET', 'DUE_SHEET_ADJ'
  const [selectedLedgerId, setSelectedLedgerId] = useState('');
  
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    referenceType: 'CR No',
    referenceNumber: '',
    details: '',
    address: '',
    transferMode: 'BANK',
    receiptAmount: '',
    paymentAmount: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Navigation refs in exact order: 2 -> 3.1/3.2/3.3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 2
  const targetSelectRef = useRef(null);
  const refChequeRadioRef = useRef(null);
  const refCrRadioRef = useRef(null);
  const refVrRadioRef = useRef(null);
  const refNumberInputRef = useRef(null);
  const detailsInputRef = useRef(null);
  const addressInputRef = useRef(null);
  const modeCashRadioRef = useRef(null);
  const modeBankRadioRef = useRef(null);
  const receiptInputRef = useRef(null);
  const paymentInputRef = useRef(null);
  const saveButtonRef = useRef(null);
  const dateInputRef = useRef(null);

  // Initial focus on Step 2 (Select Target)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (targetSelectRef.current) {
        targetSelectRef.current.focus();
      }
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (editTransaction) {
      setEntryType('LEDGER');
      if (editTransaction.ledger) {
        setSelectedLedgerId(editTransaction.ledger.id ? editTransaction.ledger.id.toString() : '');
      }
      let refType = 'CR No';
      let refNum = '';
      if (editTransaction.chequeNo) {
        refType = 'Cheque No';
        refNum = editTransaction.chequeNo;
      } else if (editTransaction.voucherNo) {
        refType = 'Vr No';
        refNum = editTransaction.voucherNo;
      }

      let rawDetails = editTransaction.details || editTransaction.particulars || '';
      let parsedDetails = rawDetails;
      let parsedAddress = '';
      if (rawDetails.includes(' | ')) {
        const parts = rawDetails.split(' | ');
        parsedDetails = parts[0];
        parsedAddress = parts.slice(1).join(' | ');
      }

      setFormData({
        date: editTransaction.transactionDate || new Date().toISOString().split('T')[0],
        referenceType: refType,
        referenceNumber: refNum || '',
        details: parsedDetails,
        address: parsedAddress,
        transferMode: editTransaction.transactionMode || 'BANK',
        receiptAmount: editTransaction.receiptAmount && Number(editTransaction.receiptAmount) > 0 ? Math.floor(Number(editTransaction.receiptAmount)).toString() : '',
        paymentAmount: editTransaction.expenditureAmount && Number(editTransaction.expenditureAmount) > 0 ? Math.floor(Number(editTransaction.expenditureAmount)).toString() : ''
      });
    } else if (defaultLedger && defaultLedger !== 'All' && ledgers.length > 0) {
      const normalized = defaultLedger.replace(' + ECG', '').replace(' Act Bank', '').toLowerCase();
      const found = ledgers.find(l => 
        l.ledgerName.toLowerCase() === defaultLedger.toLowerCase() ||
        l.ledgerName.toLowerCase() === normalized
      );
      if (found) {
        setEntryType('LEDGER');
        setSelectedLedgerId(found.id.toString());
      }
    }
  }, [defaultLedger, ledgers, editTransaction]);

  const handleTargetChange = (e) => {
    const val = e.target.value;
    if (!val) {
      setEntryType('');
      setSelectedLedgerId('');
      return;
    }
    
    if (val === 'DUE_SHEET' || val === 'DUE_SHEET_ADJ') {
      setEntryType(val);
      setSelectedLedgerId('');
      setFormData(prev => ({ ...prev, transferMode: 'BANK' }));
    } else if (val.startsWith('LEDGER_')) {
      setEntryType('LEDGER');
      setSelectedLedgerId(val.replace('LEDGER_', ''));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Strictly integer: no decimals, no dots, no negative, no zero, 500.20 -> 500
  const cleanIntegerAmount = (val) => {
    if (!val) return '';
    let str = String(val);
    if (str.includes('.')) {
      str = str.split('.')[0];
    }
    str = str.replace(/\D/g, '');
    str = str.replace(/^0+/, '');
    return str;
  };

  const handleAmountChange = (e, field) => {
    const cleanVal = cleanIntegerAmount(e.target.value);
    setFormData(prev => ({ ...prev, [field]: cleanVal }));
  };

  // Mutually exclusive: Receipt entered -> Payment disabled; Payment entered -> Receipt disabled
  const isReceiptActive = Boolean(formData.receiptAmount && formData.receiptAmount.length > 0);
  const isPaymentActive = Boolean(formData.paymentAmount && formData.paymentAmount.length > 0);
  const isReceiptDisabled = isPaymentActive;
  const isPaymentDisabled = isReceiptActive;

  const incrementVoucherNo = (currentNo) => {
    if (!currentNo) return '';
    const match = currentNo.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      const numStr = match[2];
      const nextNum = parseInt(numStr, 10) + 1;
      const nextNumPadded = nextNum.toString().padStart(numStr.length, '0');
      return `${prefix}${nextNumPadded}`;
    }
    return currentNo;
  };

  // --- STRICT ENTER / TAB KEYBOARD NAVIGATION HANDLERS ---
  // Date: Step 1 (tabIndex = -1, skipped in sequence)
  const handleDateKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      targetSelectRef.current?.focus();
    }
  };

  // 2 -> Select Target
  const handleTargetKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (formData.referenceType === 'CR No') {
        refCrRadioRef.current?.focus();
      } else if (formData.referenceType === 'Vr No') {
        refVrRadioRef.current?.focus();
      } else {
        refChequeRadioRef.current?.focus();
      }
    }
  };

  // 3.1, 3.2, 3.3 -> Reference Type Radios
  const handleRefRadioKeyDown = (e, currentType) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      refNumberInputRef.current?.focus();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentType === 'Cheque No') {
        setFormData(p => ({ ...p, referenceType: 'CR No' }));
        refCrRadioRef.current?.focus();
      } else if (currentType === 'CR No') {
        setFormData(p => ({ ...p, referenceType: 'Vr No' }));
        refVrRadioRef.current?.focus();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentType === 'Vr No') {
        setFormData(p => ({ ...p, referenceType: 'CR No' }));
        refCrRadioRef.current?.focus();
      } else if (currentType === 'CR No') {
        setFormData(p => ({ ...p, referenceType: 'Cheque No' }));
        refChequeRadioRef.current?.focus();
      }
    }
  };

  // 4 -> Reference Number
  const handleRefNumberKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      detailsInputRef.current?.focus();
    }
  };

  // 5 -> Details
  const handleDetailsKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addressInputRef.current?.focus();
    }
  };

  // 6 -> Address
  const handleAddressKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (formData.transferMode === 'CASH') {
        modeCashRadioRef.current?.focus();
      } else {
        modeBankRadioRef.current?.focus();
      }
    }
  };

  // 7 -> Transfer Mode (CASH / BANK)
  const handleModeRadioKeyDown = (e, currentMode) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isPaymentActive) {
        paymentInputRef.current?.focus();
      } else {
        receiptInputRef.current?.focus();
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFormData(p => ({ ...p, transferMode: 'BANK' }));
      modeBankRadioRef.current?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setFormData(p => ({ ...p, transferMode: 'CASH' }));
      modeCashRadioRef.current?.focus();
    }
  };

  // 8 -> Receipt (₹)
  const handleReceiptKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const rVal = parseInt(formData.receiptAmount || '0', 10);
      if (rVal > 0) {
        saveButtonRef.current?.focus();
      } else if (!isPaymentDisabled) {
        paymentInputRef.current?.focus();
      } else {
        saveButtonRef.current?.focus();
      }
    }
  };

  // 9 -> Payment (₹)
  const handlePaymentKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveButtonRef.current?.focus();
    }
  };

  // Amount input key guard: disallow dot, minus, plus, e, E, comma, and disallow leading 0
  const handleAmountInputKeyDown = (e, field) => {
    if (['.', '-', '+', 'e', 'E', ','].includes(e.key)) {
      e.preventDefault();
      return;
    }

    const currentVal = field === 'receipt' ? formData.receiptAmount : formData.paymentAmount;
    if (e.key === '0' && (!currentVal || currentVal === '')) {
      e.preventDefault();
      return;
    }

    if (e.key === 'Enter') {
      if (field === 'receipt') {
        handleReceiptKeyDown(e);
      } else {
        handlePaymentKeyDown(e);
      }
    }
  };

  // Handle Form Submission
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setMsg({ type: '', text: '' });

    if (!entryType || (entryType === 'LEDGER' && !selectedLedgerId)) {
      setMsg({ type: 'error', text: 'Please select a Ledger or Due Sheet' });
      targetSelectRef.current?.focus();
      return;
    }

    if (!formData.transferMode) {
      setMsg({ type: 'error', text: 'Please select a Transfer Mode (CASH or BANK)' });
      return;
    }

    if (!formData.details) {
      setMsg({ type: 'error', text: 'Please enter Details' });
      detailsInputRef.current?.focus();
      return;
    }

    const receipt = formData.receiptAmount ? parseInt(formData.receiptAmount, 10) : 0;
    const payment = formData.paymentAmount ? parseInt(formData.paymentAmount, 10) : 0;

    if (receipt <= 0 && payment <= 0) {
      setMsg({ type: 'error', text: 'Amount must be greater than 0' });
      if (!isReceiptDisabled) {
        receiptInputRef.current?.focus();
      } else {
        paymentInputRef.current?.focus();
      }
      return;
    }

    if (receipt > 0 && payment > 0) {
      setMsg({ type: 'error', text: 'Cannot enter both Receipt and Payment amounts simultaneously' });
      return;
    }

    setLoading(true);

    try {
      let url = '';
      let payload = {};

      const mode = formData.transferMode === 'CASH' ? 'CASH' : 'BANK';

      // Ensure API receives ISO date YYYY-MM-DD
      const apiDate = /^\d{2}-\d{2}-\d{4}$/.test(formData.date) 
        ? `${formData.date.split('-')[2]}-${formData.date.split('-')[1]}-${formData.date.split('-')[0]}`
        : formData.date;

      // Combine details and address cleanly
      let combinedDetails = formData.details ? formData.details.trim() : '';
      if (formData.address && formData.address.trim()) {
        combinedDetails = `${combinedDetails} | ${formData.address.trim()}`;
      }

      if (entryType === 'LEDGER') {
        url = `${API_BASE_URL}/api/accounts/transactions`;
        payload = {
          id: editTransaction ? editTransaction.id : undefined,
          transactionDate: apiDate,
          ledger: { id: parseInt(selectedLedgerId) },
          transactionMode: mode,
          particulars: combinedDetails,
          details: combinedDetails,
          voucherNo: (formData.referenceType === 'CR No' || formData.referenceType === 'Vr No') ? (formData.referenceNumber && formData.referenceNumber.trim() ? formData.referenceNumber.trim() : null) : null,
          chequeNo: formData.referenceType === 'Cheque No' ? (formData.referenceNumber && formData.referenceNumber.trim() ? formData.referenceNumber.trim() : null) : null,
          receiptAmount: receipt,
          expenditureAmount: payment
        };
      } else {
        url = `${API_BASE_URL}/api/accounts/duesheet`;
        payload = {
          entryDate: apiDate,
          particulars: combinedDetails,
          details: combinedDetails,
          expenditureAmount: entryType === 'DUE_SHEET' ? payment : 0,
          adjustedAmount: entryType === 'DUE_SHEET_ADJ' ? receipt : 0,
          remarks: formData.referenceNumber,
          adjustedBillDetails: formData.referenceNumber
        };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` 
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setMsg({ type: 'success', text: 'Entry Saved Successfully.' });
        
        const nextCrVrNo = incrementVoucherNo(formData.referenceNumber);

        setFormData(prev => ({
          ...prev,
          referenceNumber: nextCrVrNo,
          details: '',
          address: '',
          receiptAmount: '',
          paymentAmount: ''
        }));

        if (onSuccess) onSuccess(formData.date);

        // Sequence: 10 -> Save, 2 -> மீண்டும் Select Target
        setTimeout(() => {
          if (targetSelectRef.current) {
            targetSelectRef.current.focus();
          }
        }, 120);
      } else {
        const errData = await res.text();
        setMsg({ type: 'error', text: errData || 'Failed to save entry.' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleClearOrClose = () => {
    if (onClose) {
      onClose();
    } else {
      setFormData({
        date: new Date().toISOString().split('T')[0],
        referenceType: 'CR No',
        referenceNumber: '',
        details: '',
        address: '',
        transferMode: 'BANK',
        receiptAmount: '',
        paymentAmount: ''
      });
      setSelectedLedgerId('');
      setEntryType('LEDGER');
      setMsg({ type: '', text: '' });
      setTimeout(() => targetSelectRef.current?.focus(), 80);
    }
  };

  return (
    <div className="cb-modal-card">
      {/* Modal Header */}
      <div className="cb-modal-header">
        <div className="cb-header-left">
          <div className="cb-header-icon-book">
            ₹
          </div>
          <div className="cb-header-titles">
            <h2 className="cb-modal-main-title">
              {editTransaction ? 'Edit Cash Book Entry' : 'New Cash Book Entry'}
            </h2>
            <div className="cb-modal-sub-title">
              Record your daily cash transactions easily
            </div>
          </div>
        </div>

        <div className="cb-header-right">
          <div className="cb-cursive-tag">
            <div>Simple</div>
            <div>Secure</div>
            <div>Smart</div>
          </div>
          {onClose && (
            <button 
              type="button" 
              className="cb-modal-close-btn" 
              onClick={onClose}
              title="Close"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Modal Form */}
      <form onSubmit={handleSubmit} className="cb-modal-form">
        
        {/* Alert Notifications */}
        {msg.text && (
          <div className={`cb-alert-msg ${msg.type === 'success' ? 'cb-alert-success' : 'cb-alert-error'}`}>
            {msg.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* ROW 1: Date (tabIndex = -1, skipped in cycle) */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-1">1</div>
          <div className="cb-icon-box cb-icon-1">
            <Calendar size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
            <div className="cb-field-desc">Entry date</div>
          </div>
          <div className="cb-control-wrap">
            <input 
              type="date" 
              name="date" 
              ref={dateInputRef}
              value={formData.date} 
              onChange={handleInputChange} 
              onKeyDown={handleDateKeyDown}
              tabIndex={-1}
              required 
              className="cb-text-input cb-date-input" 
            />
          </div>
        </div>

        {/* ROW 2: Select Target (Enter / Tab starts here) */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-2">2</div>
          <div className="cb-icon-box cb-icon-2">
            <Target size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">1. Select Target <span className="cb-req-star">*</span></div>
            <div className="cb-field-desc">Choose the transaction category</div>
          </div>
          <div className="cb-control-wrap">
            <select 
              ref={targetSelectRef}
              tabIndex={1}
              value={entryType === 'LEDGER' ? `LEDGER_${selectedLedgerId}` : entryType}
              onChange={handleTargetChange}
              onKeyDown={handleTargetKeyDown}
              className="cb-select-input cb-target-select"
            >
              <option value="" className="cb-target-placeholder">-- Select Target Category --</option>
              <optgroup label="Ledgers">
                {ledgers.map(l => (
                  <option key={l.id} value={`LEDGER_${l.id}`}>{l.ledgerName}</option>
                ))}
              </optgroup>
              <optgroup label="Due Sheet">
                <option value="DUE_SHEET">Due Sheet Entry (Expenditure)</option>
                <option value="DUE_SHEET_ADJ">Due Sheet Adjustment (Receipt)</option>
              </optgroup>
            </select>
          </div>
        </div>

        {/* ROW 3: Reference Type (3.1 Cheque No, 3.2 CR No, 3.3 Vr No) */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-3">3</div>
          <div className="cb-icon-box cb-icon-3">
            <Link2 size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">Reference Type</div>
            <div className="cb-field-desc">Cheque / CR / Vr</div>
          </div>
          <div className="cb-control-wrap">
            <div className="cb-radio-group">
              {/* 3.1 Cheque No */}
              <label 
                className={`cb-radio-card ${formData.referenceType === 'Cheque No' ? 'selected-blue' : ''}`}
                onClick={() => setFormData(p => ({ ...p, referenceType: 'Cheque No' }))}
              >
                <input 
                  type="radio" 
                  name="referenceType" 
                  value="Cheque No"
                  ref={refChequeRadioRef}
                  tabIndex={2}
                  checked={formData.referenceType === 'Cheque No'} 
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleRefRadioKeyDown(e, 'Cheque No')}
                  className="cb-radio-input"
                />
                <span>Cheque No</span>
              </label>

              {/* 3.2 CR No */}
              <label 
                className={`cb-radio-card ${formData.referenceType === 'CR No' ? 'selected-blue' : ''}`}
                onClick={() => setFormData(p => ({ ...p, referenceType: 'CR No' }))}
              >
                <input 
                  type="radio" 
                  name="referenceType" 
                  value="CR No"
                  ref={refCrRadioRef}
                  tabIndex={3}
                  checked={formData.referenceType === 'CR No'} 
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleRefRadioKeyDown(e, 'CR No')}
                  className="cb-radio-input"
                />
                <span>CR No</span>
              </label>

              {/* 3.3 Vr No */}
              <label 
                className={`cb-radio-card ${formData.referenceType === 'Vr No' ? 'selected-blue' : ''}`}
                onClick={() => setFormData(p => ({ ...p, referenceType: 'Vr No' }))}
              >
                <input 
                  type="radio" 
                  name="referenceType" 
                  value="Vr No"
                  ref={refVrRadioRef}
                  tabIndex={4}
                  checked={formData.referenceType === 'Vr No'} 
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleRefRadioKeyDown(e, 'Vr No')}
                  className="cb-radio-input"
                />
                <span>Vr No</span>
              </label>
            </div>
          </div>
        </div>

        {/* ROW 4: Reference Number */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-4">4</div>
          <div className="cb-icon-box cb-icon-4">
            <Hash size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">Reference Number</div>
            <div className="cb-field-desc">Voucher or Cheque number</div>
          </div>
          <div className="cb-control-wrap">
            <input 
              type="text" 
              name="referenceNumber" 
              ref={refNumberInputRef}
              tabIndex={5}
              value={formData.referenceNumber} 
              onChange={handleInputChange} 
              onKeyDown={handleRefNumberKeyDown}
              placeholder="e.g. 1001" 
              className="cb-text-input" 
            />
          </div>
        </div>

        {/* ROW 5: Details */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-5">5</div>
          <div className="cb-icon-box cb-icon-5">
            <FileText size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">Details <span className="cb-req-star">*</span></div>
            <div className="cb-field-desc">Particulars / Narration</div>
          </div>
          <div className="cb-control-wrap">
            <input 
              type="text" 
              name="details" 
              ref={detailsInputRef}
              tabIndex={6}
              value={formData.details} 
              onChange={handleInputChange} 
              onKeyDown={handleDetailsKeyDown}
              required 
              placeholder="Particulars..." 
              className="cb-text-input" 
            />
          </div>
        </div>

        {/* ROW 6: Address */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-6">6</div>
          <div className="cb-icon-box cb-icon-6">
            <MapPin size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">Address</div>
            <div className="cb-field-desc">Party / Payee Address</div>
          </div>
          <div className="cb-control-wrap">
            <input 
              type="text" 
              name="address" 
              ref={addressInputRef}
              tabIndex={7}
              value={formData.address} 
              onChange={handleInputChange} 
              onKeyDown={handleAddressKeyDown}
              placeholder="Address / Party info..." 
              className="cb-text-input" 
            />
          </div>
        </div>

        {/* ROW 7: Transfer Mode */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-7">7</div>
          <div className="cb-icon-box cb-icon-7">
            <ArrowLeftRight size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label">Transfer Mode</div>
            <div className="cb-field-desc">CASH or BANK</div>
          </div>
          <div className="cb-control-wrap">
            <div className="cb-mode-group">
              {/* CASH */}
              <label 
                className={`cb-mode-card ${formData.transferMode === 'CASH' ? 'cash-selected' : ''}`}
                onClick={() => setFormData(p => ({ ...p, transferMode: 'CASH' }))}
              >
                <input 
                  type="radio" 
                  name="transferMode" 
                  value="CASH" 
                  ref={modeCashRadioRef}
                  tabIndex={8}
                  checked={formData.transferMode === 'CASH'} 
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleModeRadioKeyDown(e, 'CASH')}
                  className="cb-radio-input"
                />
                <span>CASH</span>
              </label>

              {/* BANK */}
              <label 
                className={`cb-mode-card ${formData.transferMode === 'BANK' ? 'bank-selected' : ''}`}
                onClick={() => setFormData(p => ({ ...p, transferMode: 'BANK' }))}
              >
                <input 
                  type="radio" 
                  name="transferMode" 
                  value="BANK" 
                  ref={modeBankRadioRef}
                  tabIndex={9}
                  checked={formData.transferMode === 'BANK'} 
                  onChange={handleInputChange}
                  onKeyDown={(e) => handleModeRadioKeyDown(e, 'BANK')}
                  className="cb-radio-input"
                />
                <span>BANK</span>
              </label>
            </div>
          </div>
        </div>

        {/* ROW 8: Receipt (₹) */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-8">8</div>
          <div className="cb-icon-box cb-icon-8">
            <ArrowDown size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label" style={{ color: '#15803d' }}>Receipt (₹)</div>
            <div className="cb-field-desc">Incoming credit amount</div>
          </div>
          <div className="cb-control-wrap">
            <div className={`cb-currency-wrap ${isReceiptDisabled ? 'is-disabled' : ''}`}>
              <input 
                type="text" 
                inputMode="numeric"
                pattern="[0-9]*"
                name="receiptAmount" 
                ref={receiptInputRef}
                tabIndex={isReceiptDisabled ? -1 : 10}
                value={formData.receiptAmount} 
                onChange={(e) => handleAmountChange(e, 'receiptAmount')} 
                onKeyDown={(e) => handleAmountInputKeyDown(e, 'receipt')}
                disabled={isReceiptDisabled}
                placeholder={isReceiptDisabled ? 'Disabled' : 'e.g. 500'} 
                className={`cb-currency-input cb-currency-receipt ${isReceiptDisabled ? 'cb-input-disabled' : ''}`} 
              />
              <span className="cb-rupee-symbol cb-rupee-receipt">₹</span>
            </div>
          </div>
        </div>

        {/* ROW 9: Payment (₹) */}
        <div className="cb-form-row">
          <div className="cb-number-badge cb-num-9">9</div>
          <div className="cb-icon-box cb-icon-9">
            <ArrowUp size={20} />
          </div>
          <div className="cb-label-wrap">
            <div className="cb-field-label" style={{ color: '#b91c1c' }}>Payment (₹)</div>
            <div className="cb-field-desc">Outgoing debit amount</div>
          </div>
          <div className="cb-control-wrap">
            <div className={`cb-currency-wrap ${isPaymentDisabled ? 'is-disabled' : ''}`}>
              <input 
                type="text" 
                inputMode="numeric"
                pattern="[0-9]*"
                name="paymentAmount" 
                ref={paymentInputRef}
                tabIndex={isPaymentDisabled ? -1 : 11}
                value={formData.paymentAmount} 
                onChange={(e) => handleAmountChange(e, 'paymentAmount')} 
                onKeyDown={(e) => handleAmountInputKeyDown(e, 'payment')}
                disabled={isPaymentDisabled}
                placeholder={isPaymentDisabled ? 'Disabled' : 'e.g. 20000'} 
                className={`cb-currency-input cb-currency-payment ${isPaymentDisabled ? 'cb-input-disabled' : ''}`} 
              />
              <span className="cb-rupee-symbol cb-rupee-payment">₹</span>
            </div>
          </div>
        </div>

        {/* ROW 10: Actions (Save / Cancel) */}
        <div className="cb-form-row-action">
          <div className="cb-number-badge cb-num-10">10</div>
          <div className="cb-icon-box cb-icon-10">
            <Save size={20} />
          </div>
          <div className="cb-buttons-wrap">
            <button 
              type="submit" 
              ref={saveButtonRef}
              tabIndex={12}
              disabled={loading} 
              className="cb-btn-save"
            >
              <Save size={20} />
              <span>{loading ? 'Saving...' : 'Save'}</span>
            </button>
            <button 
              type="button" 
              tabIndex={13}
              onClick={handleClearOrClose} 
              className="cb-btn-cancel"
            >
              <X size={20} />
              <span>Cancel</span>
            </button>
          </div>
        </div>

      </form>

      {/* Security Footer Bar */}
      <div className="cb-modal-footer-bar">
        <div className="cb-footer-left">
          <Lightbulb size={16} color="#eab308" />
          <span>Accurate records build a stronger business.</span>
        </div>
        <div className="cb-footer-right">
          <ShieldCheck size={18} color="#16a34a" />
          <span>Your Data is Safe &amp; Secure</span>
        </div>
      </div>
    </div>
  );
};

export default CashBookEntryForm;

