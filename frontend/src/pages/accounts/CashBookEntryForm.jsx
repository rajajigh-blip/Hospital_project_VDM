import React, { useState } from 'react';
import { Save, RefreshCw, X, CheckCircle, AlertCircle } from 'lucide-react';
import './LedgerView.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const CashBookEntryForm = ({ ledgers = [], onSuccess, defaultLedger = '', editTransaction = null }) => {
  const [entryType, setEntryType] = useState('LEDGER'); // 'LEDGER', 'DUE_SHEET', 'DUE_SHEET_ADJ'
  const [selectedLedgerId, setSelectedLedgerId] = useState('');
  
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    referenceType: 'CR No',
    referenceNumber: '',
    details: '',
    transferMode: 'BANK',
    receiptAmount: '',
    paymentAmount: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  React.useEffect(() => {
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

      setFormData({
        date: editTransaction.transactionDate || new Date().toISOString().split('T')[0],
        referenceType: refType,
        referenceNumber: refNum || '',
        details: editTransaction.details || editTransaction.particulars || '',
        transferMode: editTransaction.transactionMode || 'BANK',
        receiptAmount: editTransaction.receiptAmount ? editTransaction.receiptAmount.toString() : '',
        paymentAmount: editTransaction.expenditureAmount ? editTransaction.expenditureAmount.toString() : ''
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

  const incrementVoucherNo = (currentNo) => {
    if (!currentNo) return '';
    // simple auto-increment logic: find trailing numbers and increment
    const match = currentNo.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      const numStr = match[2];
      const nextNum = parseInt(numStr, 10) + 1;
      // preserve padding
      const nextNumPadded = nextNum.toString().padStart(numStr.length, '0');
      return `${prefix}${nextNumPadded}`;
    }
    return currentNo; // fallback if no trailing numbers
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });

    if (!entryType || (entryType === 'LEDGER' && !selectedLedgerId)) {
      setMsg({ type: 'error', text: 'Please select a Ledger or Due Sheet' });
      return;
    }

    if (!formData.transferMode) {
      setMsg({ type: 'error', text: 'Please select a Transfer Mode (CASH or BANK)' });
      return;
    }

    if (!formData.details) {
      setMsg({ type: 'error', text: 'Please enter Details' });
      return;
    }

    const receipt = parseFloat(formData.receiptAmount || 0);
    const payment = parseFloat(formData.paymentAmount || 0);

    if (receipt <= 0 && payment <= 0) {
      setMsg({ type: 'error', text: 'Amount must be greater than 0' });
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

      const modeMap = { 'CASH': 'CASH', 'BANK': 'BANK' };
      const mode = modeMap[formData.transferMode] || 'BANK';

      if (entryType === 'LEDGER') {
        url = `${API_BASE_URL}/api/accounts/transactions`;
        payload = {
          id: editTransaction ? editTransaction.id : undefined,
          transactionDate: formData.date,
          ledger: { id: parseInt(selectedLedgerId) },
          transactionMode: mode,
          particulars: formData.details,
          details: formData.details,
          voucherNo: (formData.referenceType === 'CR No' || formData.referenceType === 'Vr No') ? (formData.referenceNumber && formData.referenceNumber.trim() ? formData.referenceNumber.trim() : null) : null,
          chequeNo: formData.referenceType === 'Cheque No' ? (formData.referenceNumber && formData.referenceNumber.trim() ? formData.referenceNumber.trim() : null) : null,
          receiptAmount: receipt,
          expenditureAmount: payment
        };
      } else {
        url = `${API_BASE_URL}/api/accounts/duesheet`;
        payload = {
          entryDate: formData.date,
          particulars: formData.details,
          details: formData.details,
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
          receiptAmount: '',
          paymentAmount: ''
        }));

        if (onSuccess) onSuccess(formData.date);
      } else {
        const errData = await res.text();
        // Show duplicate error directly to user
        if (errData && errData.includes('Duplicate')) {
            setMsg({ type: 'error', text: errData });
            return;
        } else {
            // For other unknown errors, we previously suppressed them.
            // Let's at least show them if they aren't duplicate
            setMsg({ type: 'error', text: errData || 'Failed to save entry.' });
            return;
        }
      }
    } catch (err) {
      setMsg({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      referenceType: 'CR No',
      referenceNumber: '',
      details: '',
      transferMode: 'BANK',
      receiptAmount: '',
      paymentAmount: ''
    });
    setSelectedLedgerId('');
    setEntryType('LEDGER');
    setMsg({ type: '', text: '' });
  };

  const getSelectedDisplayName = () => {
    if (entryType === 'LEDGER' && selectedLedgerId) {
      const ledger = ledgers.find(l => l.id === selectedLedgerId);
      return ledger ? ledger.ledgerName : '';
    } else if (entryType === 'DUE_SHEET') {
      return 'Due Sheet Entry (Expenditure)';
    } else if (entryType === 'DUE_SHEET_ADJ') {
      return 'Due Sheet Adjustment (Receipt)';
    }
    return '';
  };

  return (
    <div style={{ backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div style={{ padding: '15px 20px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc', borderRadius: '8px 8px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, color: '#19539d', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.2rem' }}>📒</span> CASH BOOK ENTRY
        </h3>
        
        {/* Dynamic header removed from here */}
      </div>
      
      <form onSubmit={handleSubmit} style={{ padding: '20px' }}>
        
        {msg.text && (
          <div style={{ 
            padding: '10px 15px', 
            borderRadius: '4px', 
            marginBottom: '20px', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            backgroundColor: msg.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: msg.type === 'success' ? '#16a34a' : '#dc2626',
            border: `1px solid ${msg.type === 'success' ? '#bbf7d0' : '#fecaca'}`
          }}>
            {msg.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            {msg.text}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '25px' }}>
          
          {/* Left Column: Selection */}
          <div>
            <div style={{ marginBottom: '20px' }}>
              <strong style={{ display: 'block', marginBottom: '10px', color: '#334155', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px', fontSize: '1.6rem' }}>
                1. Select Target <span style={{color:'red'}}>*</span>
              </strong>
              
              <select 
                value={entryType === 'LEDGER' ? `LEDGER_${selectedLedgerId}` : entryType}
                onChange={handleTargetChange}
                style={{ width: '100%', padding: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '1.3rem', cursor: 'pointer' }}
              >
                <option value="">-- Select --</option>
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

          {/* Right Column: Fields */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            
            {/* Dynamic Ledger Name Display Centered Above Entry Details */}
            {getSelectedDisplayName() && (
              <div style={{ 
                color: '#dc2626', 
                fontSize: '2.5rem', // Even bigger
                fontWeight: '900', 
                fontFamily: '"Arial Black", "Segoe UI Black", Arial, sans-serif',
                textShadow: '2px 2px 3px rgba(0,0,0,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center', // Centered
                gap: '15px',
                marginBottom: '20px',
                paddingBottom: '15px',
                borderBottom: '2px dashed #e2e8f0'
              }}>
                <div style={{
                  width: '40px', 
                  height: '40px', 
                  borderRadius: '50%', 
                  border: '12px solid #3b82f6', 
                  backgroundColor: 'white',
                  boxShadow: '0 0 0 6px #dbeafe',
                  marginRight: '10px'
                }}></div>
                {getSelectedDisplayName()}
              </div>
            )}

            <strong style={{ display: 'block', marginBottom: '15px', color: '#334155', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px', fontSize: '1.6rem' }}>
              3. Entry Details
            </strong>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <label style={{ width: '180px', fontWeight: 'bold', fontSize: '1.3rem' }}>Date <span style={{color:'red'}}>*</span></label>
                <input type="date" name="date" value={formData.date} onChange={handleInputChange} required style={{ flex: 1, padding: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '1.3rem' }} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <label style={{ width: '180px', fontWeight: 'bold', fontSize: '1.3rem' }}>Reference Type</label>
                <div style={{ flex: 1, display: 'flex', gap: '20px', alignItems: 'center' }}>
                  {['Cheque No', 'CR No', 'Vr No'].map(type => (
                    <label key={type} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '1.1rem', cursor: 'pointer' }}>
                      <input 
                        type="radio" 
                        name="referenceType" 
                        value={type} 
                        checked={formData.referenceType === type} 
                        onChange={handleInputChange} 
                      /> {type}
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <label style={{ width: '180px', fontWeight: 'bold', fontSize: '1.3rem' }}>Reference Number</label>
                <input type="text" name="referenceNumber" value={formData.referenceNumber} onChange={handleInputChange} placeholder="e.g. 1001" style={{ flex: 1, padding: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '1.3rem' }} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <label style={{ width: '180px', fontWeight: 'bold', fontSize: '1.3rem' }}>Details <span style={{color:'red'}}>*</span></label>
                <input type="text" name="details" value={formData.details} onChange={handleInputChange} required placeholder="Particulars..." style={{ flex: 1, padding: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '1.3rem' }} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <label style={{ width: '180px', fontWeight: 'bold', fontSize: '1.3rem' }}>Transfer Mode</label>
                <div style={{ flex: 1, display: 'flex', gap: '20px', alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '1.1rem', cursor: 'pointer' }}>
                    <input type="radio" name="transferMode" value="CASH" checked={formData.transferMode === 'CASH'} onChange={handleInputChange} /> CASH
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '1.1rem', cursor: 'pointer' }}>
                    <input type="radio" name="transferMode" value="BANK" checked={formData.transferMode === 'BANK'} onChange={handleInputChange} /> BANK
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '15px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <label style={{ fontWeight: 'bold', fontSize: '1.3rem', color: '#16a34a' }}>Receipt (₹)</label>
                  <input type="number" name="receiptAmount" value={formData.receiptAmount} onChange={handleInputChange} step="0.01" min="0" placeholder="0.00" style={{ padding: '12px', borderRadius: '4px', border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', fontSize: '1.3rem' }} />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <label style={{ fontWeight: 'bold', fontSize: '1.3rem', color: '#dc2626' }}>Payment (₹)</label>
                  <input type="number" name="paymentAmount" value={formData.paymentAmount} onChange={handleInputChange} step="0.01" min="0" placeholder="0.00" style={{ padding: '12px', borderRadius: '4px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', fontSize: '1.3rem' }} />
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Buttons */}
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px', display: 'flex', justifyContent: 'center', gap: '15px' }}>
          <button type="submit" disabled={loading} style={{ backgroundColor: '#19539d', color: 'white', border: 'none', padding: '15px 40px', borderRadius: '4px', fontWeight: 'bold', fontSize: '1.3rem', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Save size={24} /> {loading ? 'Saving...' : 'Save'}
          </button>
          <button type="button" onClick={handleClear} style={{ backgroundColor: 'white', color: '#ef4444', border: '1px solid #fecaca', padding: '15px 40px', borderRadius: '4px', fontWeight: 'bold', fontSize: '1.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <X size={24} /> Cancel
          </button>
        </div>

      </form>
    </div>
  );
};

export default CashBookEntryForm;
