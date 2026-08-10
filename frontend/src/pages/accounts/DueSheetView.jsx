import React, { useState, useEffect } from 'react';
import { Save, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './LedgerView.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DueSheetView = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [dueSheets, setDueSheets] = useState([]);
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  const [formData, setFormData] = useState({
    entryDate: new Date().toISOString().split('T')[0],
    particulars: '',
    expenditureAmount: '',
    adjustedAmount: '',
    remarks: ''
  });

  useEffect(() => {
    fetchDueSheets();
  }, [startDate, endDate]);

  const fetchDueSheets = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=${startDate}&endDate=${endDate}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDueSheets(data);
      }
    } catch (err) {
      console.error('Failed to load due sheets', err);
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

    if (!formData.particulars) {
      setErrorMsg('Please enter particulars/details');
      setLoading(false);
      return;
    }

    const payload = {
      entryDate: formData.entryDate,
      particulars: formData.particulars,
      expenditureAmount: parseFloat(formData.expenditureAmount || 0),
      adjustedAmount: parseFloat(formData.adjustedAmount || 0),
      remarks: formData.remarks
    };

    try {
      const res = await fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` 
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setSuccessMsg('Due Sheet entry saved successfully!');
        setFormData({
          ...formData,
          particulars: '',
          expenditureAmount: '',
          adjustedAmount: '',
          remarks: ''
        });
        fetchDueSheets();
      } else {
        const errData = await res.text();
        setErrorMsg(errData || 'Failed to save Due Sheet');
      }
    } catch (err) {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ledger-container" style={{ padding: '20px', maxWidth: '1000px', margin: '0 auto' }}>
      
      {/* Top Section: Data Entry Form */}
      <div className="ledger-header-sticky" style={{ borderRadius: '8px 8px 0 0', position: 'relative', backgroundColor: '#19539d' }}>
        <div className="ledger-header-top">
          <div className="ledger-title" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'white' }}>
            <FileText size={24} /> Due Sheet Entry (Expenditure without Bills)
          </div>
        </div>
      </div>

      <div className="ledger-content" style={{ backgroundColor: '#ffffff', padding: '30px', borderRadius: '0 0 8px 8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', marginBottom: '30px' }}>
        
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
            {/* Date */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Date <span style={{color: 'red'}}>*</span></label>
              <input 
                type="date" 
                name="entryDate" 
                value={formData.entryDate} 
                onChange={handleInputChange} 
                required
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              />
            </div>

            {/* Particulars */}
            <div style={{ flex: 2 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Particulars <span style={{color: 'red'}}>*</span></label>
              <input 
                type="text" 
                name="particulars" 
                value={formData.particulars} 
                onChange={handleInputChange} 
                placeholder="Enter who received the advance and why..."
                required
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            {/* Expenditure Amount */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Expenditure (₹) Given</label>
              <input 
                type="number" 
                name="expenditureAmount" 
                value={formData.expenditureAmount} 
                onChange={handleInputChange} 
                placeholder="0.00"
                step="0.01"
                min="0"
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: '#dc2626' }}
              />
            </div>

            {/* Adjusted Amount */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Adjusted (₹) Settled</label>
              <input 
                type="number" 
                name="adjustedAmount" 
                value={formData.adjustedAmount} 
                onChange={handleInputChange} 
                placeholder="0.00"
                step="0.01"
                min="0"
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: '#16a34a' }}
              />
            </div>
            
            {/* Balance */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Balance Pending (₹)</label>
              <input 
                type="text" 
                value={((parseFloat(formData.expenditureAmount) || 0) - (parseFloat(formData.adjustedAmount) || 0)).toFixed(2)} 
                readOnly
                style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontWeight: 'bold', color: '#0f172a' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            {/* Remarks */}
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Remarks (Optional)</label>
              <input 
                type="text" 
                name="remarks" 
                value={formData.remarks} 
                onChange={handleInputChange} 
                placeholder="Any additional notes..."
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
              <Save size={20} /> {loading ? 'Saving...' : 'Save Due Sheet'}
            </button>
          </div>

        </form>
      </div>

      {/* Bottom Section: Due Sheet Log Table */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', overflow: 'hidden' }}>
        <div style={{ padding: '20px', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, color: '#1e293b' }}>Due Sheet Log</h3>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <strong>From:</strong> 
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{border: '1px solid #ccc', borderRadius: '4px', padding: '4px 8px'}} />
            <strong>To:</strong> 
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={{border: '1px solid #ccc', borderRadius: '4px', padding: '4px 8px'}} />
          </div>
        </div>
        
        <div style={{ overflowX: 'auto' }}>
          <table className="ledger-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ backgroundColor: '#f1f5f9' }}>
              <tr>
                <th style={{ padding: '12px', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>Date</th>
                <th style={{ padding: '12px', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>Particulars</th>
                <th style={{ padding: '12px', borderBottom: '2px solid #cbd5e1', textAlign: 'right', color: '#dc2626' }}>Expenditure (₹)</th>
                <th style={{ padding: '12px', borderBottom: '2px solid #cbd5e1', textAlign: 'right', color: '#16a34a' }}>Adjusted (₹)</th>
                <th style={{ padding: '12px', borderBottom: '2px solid #cbd5e1', textAlign: 'right' }}>Balance (₹)</th>
                <th style={{ padding: '12px', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {dueSheets.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>No Due Sheets found for this period.</td>
                </tr>
              ) : (
                dueSheets.map(ds => (
                  <tr key={ds.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '12px' }}>{ds.entryDate}</td>
                    <td style={{ padding: '12px', fontWeight: '500' }}>{ds.particulars}</td>
                    <td style={{ padding: '12px', textAlign: 'right', color: '#dc2626' }}>{ds.expenditureAmount?.toFixed(2) || '0.00'}</td>
                    <td style={{ padding: '12px', textAlign: 'right', color: '#16a34a' }}>{ds.adjustedAmount?.toFixed(2) || '0.00'}</td>
                    <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold' }}>{ds.balance?.toFixed(2) || '0.00'}</td>
                    <td style={{ padding: '12px', color: '#64748b' }}>{ds.remarks || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
            {dueSheets.length > 0 && (
              <tfoot style={{ backgroundColor: '#f8fafc', borderTop: '2px solid #94a3b8', fontWeight: 'bold' }}>
                <tr>
                  <td colSpan="2" style={{ padding: '12px', textAlign: 'right' }}>TOTAL:</td>
                  <td style={{ padding: '12px', textAlign: 'right', color: '#dc2626' }}>
                    {dueSheets.reduce((sum, d) => sum + (d.expenditureAmount || 0), 0).toFixed(2)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right', color: '#16a34a' }}>
                    {dueSheets.reduce((sum, d) => sum + (d.adjustedAmount || 0), 0).toFixed(2)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    {dueSheets.reduce((sum, d) => sum + (d.balance || 0), 0).toFixed(2)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      
    </div>
  );
};

export default DueSheetView;
