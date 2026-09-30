import React, { useState, useEffect } from 'react';
import { Save, PlusCircle, CheckCircle, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './LedgerView.css';
import StrictDateInput from './StrictDateInput';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const LedgerEntry = () => {
  const { t } = useTranslation();
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [formData, setFormData] = useState({
    transactionDate: new Date().toISOString().split('T')[0],
    ledgerId: '',
    transactionType: 'RECEIPT', // RECEIPT or PAYMENT
    transactionMode: 'CASH', // CASH or BANK
    particulars: '',
    amount: '',
    voucherNo: '',
    chequeNo: ''
  });

  useEffect(() => {
    fetchLedgers();
  }, []);

  const fetchLedgers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/accounts/ledgers`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLedgers(data);
        if (data.length > 0) {
          setFormData(prev => ({ ...prev, ledgerId: data[0].id }));
        }
      }
    } catch (err) {
      console.error('Failed to load ledgers', err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    if (!formData.amount || isNaN(formData.amount) || Number(formData.amount) <= 0) {
      setErrorMsg('Please enter a valid amount greater than 0');
      setLoading(false);
      return;
    }

    if (!formData.particulars) {
      setErrorMsg('Please enter particulars/details');
      setLoading(false);
      return;
    }

    const payload = {
      transactionDate: formData.transactionDate,
      ledger: { id: parseInt(formData.ledgerId) },
      transactionMode: formData.transactionMode,
      particulars: formData.particulars,
      voucherNo: formData.voucherNo,
      chequeNo: formData.chequeNo,
      receiptAmount: formData.transactionType === 'RECEIPT' ? parseFloat(formData.amount) : 0,
      expenditureAmount: formData.transactionType === 'PAYMENT' ? parseFloat(formData.amount) : 0
    };

    try {
      const res = await fetch(`${API_BASE_URL}/api/accounts/transactions`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` 
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        let savedData = null;
        try {
          savedData = await res.json();
        } catch (e) {}
        setSuccessMsg('Transaction saved successfully!');
        window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: { savedTx: savedData } }));
        window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: { savedTx: savedData } }));
        window.dispatchEvent(new Event('storage'));
        // Reset form but keep date and type
        setFormData({
          ...formData,
          particulars: '',
          amount: '',
          voucherNo: '',
          chequeNo: ''
        });
      } else {
        const errData = await res.text();
        setErrorMsg(errData || 'Failed to save transaction');
      }
    } catch (err) {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ledger-container" style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <div className="ledger-header-sticky" style={{ borderRadius: '8px 8px 0 0', position: 'relative' }}>
        <div className="ledger-header-top">
          <div className="ledger-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PlusCircle size={24} /> Ledger Entry (Receipts & Payments)
          </div>
        </div>
      </div>

      <div className="ledger-content" style={{ backgroundColor: '#ffffff', padding: '30px', borderRadius: '0 0 8px 8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
        
        {successMsg && (
          <div style={{ backgroundColor: '#dcfce7', color: '#16a34a', padding: '12px', borderRadius: '4px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid #bbf7d0' }}>
            <CheckCircle size={20} /> {successMsg}
          </div>
        )}

        {errorMsg && (
          <div style={{ backgroundColor: '#fee2e2', color: '#dc2626', padding: '12px', borderRadius: '4px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid #fecaca' }}>
            <AlertCircle size={20} /> {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div style={{ display: 'flex', gap: '20px' }}>
            {/* Transaction Type */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Transaction Type <span style={{color: 'red'}}>*</span></label>
              <div style={{ display: 'flex', gap: '15px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <input type="radio" name="transactionType" value="RECEIPT" checked={formData.transactionType === 'RECEIPT'} onChange={handleInputChange} />
                  Receipt (Credit)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <input type="radio" name="transactionType" value="PAYMENT" checked={formData.transactionType === 'PAYMENT'} onChange={handleInputChange} />
                  Payment (Debit)
                </label>
              </div>
            </div>

            {/* Transaction Mode */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Mode <span style={{color: 'red'}}>*</span></label>
              <div style={{ display: 'flex', gap: '15px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <input type="radio" name="transactionMode" value="CASH" checked={formData.transactionMode === 'CASH'} onChange={handleInputChange} />
                  Cash
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <input type="radio" name="transactionMode" value="BANK" checked={formData.transactionMode === 'BANK'} onChange={handleInputChange} />
                  Bank
                </label>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            {/* Date */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Date <span style={{color: 'red'}}>*</span></label>
              <StrictDateInput 
                name="transactionDate" 
                value={formData.transactionDate} 
                onChange={handleInputChange} 
                required
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              />
            </div>

            {/* Ledger */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Select Ledger <span style={{color: 'red'}}>*</span></label>
              <select 
                name="ledgerId" 
                value={formData.ledgerId} 
                onChange={handleInputChange}
                required
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: 'white' }}
              >
                {ledgers.map(l => (
                  <option key={l.id} value={l.id}>{l.ledgerNumber ? `${l.ledgerNumber} - ` : ''}{l.ledgerName}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            {/* Particulars */}
            <div style={{ flex: 2 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Particulars / Details <span style={{color: 'red'}}>*</span></label>
              <input 
                type="text" 
                name="particulars" 
                value={formData.particulars} 
                onChange={handleInputChange} 
                placeholder="Enter description..."
                required
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              />
            </div>

            {/* Amount */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Amount (₹) <span style={{color: 'red'}}>*</span></label>
              <input 
                type="number" 
                name="amount" 
                value={formData.amount} 
                onChange={handleInputChange} 
                placeholder="0.00 (e.g. 3,44,56,456.56)"
                step="0.01"
                min="0.01"
                required
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1.5px solid #cbd5e1', fontWeight: '800', fontSize: '1.5rem', color: formData.transactionType === 'RECEIPT' ? '#16a34a' : '#dc2626' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            {/* Voucher No */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Voucher No (Optional)</label>
              <input 
                type="text" 
                name="voucherNo" 
                value={formData.voucherNo} 
                onChange={handleInputChange} 
                placeholder="e.g. V1023"
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              />
            </div>

            {/* Cheque / CR No */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Cheque / CR No (Optional)</label>
              <input 
                type="text" 
                name="chequeNo" 
                value={formData.chequeNo} 
                onChange={handleInputChange} 
                placeholder="e.g. CR904"
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          <div style={{ marginTop: '10px', paddingTop: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
            <button 
              type="submit" 
              disabled={loading}
              style={{ 
                backgroundColor: '#19539d', 
                color: 'white', 
                border: 'none', 
                padding: '12px 24px', 
                borderRadius: '6px', 
                cursor: loading ? 'not-allowed' : 'pointer', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                fontWeight: 'bold',
                fontSize: '1rem',
                opacity: loading ? 0.7 : 1
              }}
            >
              <Save size={20} /> {loading ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default LedgerEntry;
