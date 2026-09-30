import React, { useState, useEffect } from 'react';
import { Lock, CheckCircle2, AlertCircle, RefreshCw, History } from 'lucide-react';
import './LedgerView.css';
import StrictDateInput from './StrictDateInput';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DayClosingView = () => {
  const [closingDate, setClosingDate] = useState(new Date().toISOString().split('T')[0]);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const fetchSummaryAndHistory = async () => {
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      // 1. Fetch Abstract summary for the closing date
      const abstractRes = await fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${closingDate}&endDate=${closingDate}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` }
      });
      if (abstractRes.ok) {
        const data = await abstractRes.json();
        setSummary(data);
      }

      // 2. Fetch Closing Logs history
      const historyRes = await fetch(`${API_BASE_URL}/api/accounts/closing/history`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` }
      });
      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setHistory(historyData);
      }
    } catch (err) {
      console.error('Failed to load closing data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummaryAndHistory();
  }, [closingDate]);

  const isAlreadyClosed = history.some(h => h.closingDate === closingDate && h.closingType === 'DAY');

  const handlePerformClosing = async () => {
    if (isAlreadyClosed) {
      setMsg({ type: 'error', text: `Day Closing has already been performed for ${closingDate}` });
      return;
    }

    if (!window.confirm(`Are you sure you want to execute Day Closing for ${closingDate}? This will lock all transactions for this date.`)) {
      return;
    }

    setActionLoading(true);
    setMsg({ type: '', text: '' });

    try {
      const closedBy = localStorage.getItem('accountsName') || 'Accounts Official';
      const res = await fetch(`${API_BASE_URL}/api/accounts/closing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accountsToken')}`
        },
        body: JSON.stringify({
          closingDate,
          closedBy
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ type: 'success', text: `Day Closing for ${closingDate} completed successfully!` });
        fetchSummaryAndHistory();
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to execute Day Closing' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: 'Network error executing Day Closing' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="ledger-container" style={{ padding: '20px', maxWidth: '1000px', margin: '0 auto' }}>
      {/* Header */}
      <div className="ledger-header-sticky" style={{ borderRadius: '8px 8px 0 0', position: 'relative', backgroundColor: '#0f172a' }}>
        <div className="ledger-header-top">
          <div className="ledger-title" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'white' }}>
            <Lock size={24} /> Day Closing & Settlement Report
          </div>
        </div>
      </div>

      <div className="ledger-content" style={{ backgroundColor: '#ffffff', padding: '30px', borderRadius: '0 0 8px 8px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
        
        {/* Date Selector */}
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center', marginBottom: '25px', backgroundColor: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ width: '220px' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#334155' }}>Select Settlement Date:</label>
            <StrictDateInput 
              name="closingDate"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1rem' }}
            />
          </div>
          <button 
            onClick={fetchSummaryAndHistory}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#3b82f6', color: 'white', border: 'none', padding: '9px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', marginTop: '22px' }}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh Data
          </button>
        </div>

        {/* Alerts */}
        {msg.text && (
          <div style={{ padding: '12px 16px', borderRadius: '6px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: msg.type === 'success' ? '#dcfce7' : '#fee2e2', color: msg.type === 'success' ? '#166534' : '#991b1b', border: `1px solid ${msg.type === 'success' ? '#bbf7d0' : '#fecaca'}` }}>
            {msg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {msg.text}
          </div>
        )}

        {/* Day Metrics Summary */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '30px' }}>
          <div style={{ padding: '15px', borderRadius: '8px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}>
            <div style={{ fontSize: '0.85rem', color: '#166534', fontWeight: 'bold' }}>TOTAL RECEIPTS</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#15803d', marginTop: '5px' }}>
              ₹ {summary ? (summary.totalReceived || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
            </div>
          </div>
          <div style={{ padding: '15px', borderRadius: '8px', backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}>
            <div style={{ fontSize: '0.85rem', color: '#991b1b', fontWeight: 'bold' }}>TOTAL EXPENDITURE</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#b91c1c', marginTop: '5px' }}>
              ₹ {summary ? (summary.totalExpenditure || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
            </div>
          </div>
          <div style={{ padding: '15px', borderRadius: '8px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe' }}>
            <div style={{ fontSize: '0.85rem', color: '#1e40af', fontWeight: 'bold' }}>CASH BALANCE</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#1d4ed8', marginTop: '5px' }}>
              ₹ {summary ? (summary.totalCashBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
            </div>
          </div>
          <div style={{ padding: '15px', borderRadius: '8px', backgroundColor: '#faf5ff', border: '1px solid #e9d5ff' }}>
            <div style={{ fontSize: '0.85rem', color: '#6b21a8', fontWeight: 'bold' }}>BANK BALANCE</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#7e22ce', marginTop: '5px' }}>
              ₹ {summary ? (summary.generalBankBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
            </div>
          </div>
        </div>

        {/* Execute Action */}
        <div style={{ textAlign: 'center', padding: '25px', borderRadius: '8px', backgroundColor: '#f1f5f9', border: '1px dashed #94a3b8', marginBottom: '40px' }}>
          {isAlreadyClosed ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', color: '#15803d', fontWeight: 'bold', fontSize: '1.1rem' }}>
              <CheckCircle2 size={24} /> Day Closing is COMPLETED for {closingDate}
            </div>
          ) : (
            <>
              <h3 style={{ margin: '0 0 10px 0', color: '#0f172a' }}>Ready to Execute Day Closing for {closingDate}?</h3>
              <p style={{ margin: '0 0 20px 0', color: '#64748b', fontSize: '0.9rem' }}>
                Executing closing locks all transactions for this date. No new entries can be added or modified after closing.
              </p>
              <button
                onClick={handlePerformClosing}
                disabled={actionLoading}
                style={{ backgroundColor: '#10b981', color: 'white', border: 'none', padding: '12px 30px', borderRadius: '6px', fontSize: '1rem', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <Lock size={18} /> {actionLoading ? 'Executing Closing...' : 'Perform Day Closing'}
              </button>
            </>
          )}
        </div>

        {/* History Table */}
        <div>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e293b', marginBottom: '15px' }}>
            <History size={20} /> Past Settlement & Closing Logs
          </h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                <th style={{ padding: '10px', border: '1px solid #e2e8f0' }}>Date</th>
                <th style={{ padding: '10px', border: '1px solid #e2e8f0' }}>Type</th>
                <th style={{ padding: '10px', border: '1px solid #e2e8f0' }}>Total Receipts</th>
                <th style={{ padding: '10px', border: '1px solid #e2e8f0' }}>Total Expenditure</th>
                <th style={{ padding: '10px', border: '1px solid #e2e8f0' }}>Cash Balance</th>
                <th style={{ padding: '10px', border: '1px solid #e2e8f0' }}>Closed By</th>
              </tr>
            </thead>
            <tbody>
              {history.length > 0 ? history.map((h, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px', border: '1px solid #e2e8f0', fontWeight: 'bold' }}>{h.closingDate}</td>
                  <td style={{ padding: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 'bold' }}>{h.closingType}</span>
                  </td>
                  <td style={{ padding: '10px', border: '1px solid #e2e8f0', color: '#16a34a' }}>₹ {(h.totalReceipts || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  <td style={{ padding: '10px', border: '1px solid #e2e8f0', color: '#dc2626' }}>₹ {(h.totalExpenditures || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  <td style={{ padding: '10px', border: '1px solid #e2e8f0', color: '#2563eb' }}>₹ {(h.closingCashBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  <td style={{ padding: '10px', border: '1px solid #e2e8f0', color: '#64748b' }}>{h.closedBy || 'System'}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="6" style={{ padding: '15px', textAlign: 'center', color: '#94a3b8' }}>No closing logs recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
};

export default DayClosingView;
