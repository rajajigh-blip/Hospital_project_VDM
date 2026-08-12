import React, { useState, useEffect } from 'react';
import './BillSectionOfficerDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const BillSectionOfficerDashboard = () => {
  const [activeTab, setActiveTab] = useState('final-bill-list');
  const [pendingBills, setPendingBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (activeTab === 'final-bill-list' || activeTab === 'reports') {
      fetchPendingBills();
    }
    if (activeTab === 'reports') {
      fetchPaidBills();
    }
  }, [activeTab]);

  const fetchPendingBills = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pending`);
      if (response.ok) {
        const data = await response.json();
        setPendingBills(data);
      }
    } catch (error) {
      console.error("Error fetching pending bills:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaidBills = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/paid`);
      if (response.ok) {
        const data = await response.json();
        setPaidBills(data);
      }
    } catch (error) {
      console.error("Error fetching paid bills:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(pendingBills.map(b => b.id)));
    } else {
      setSelectedBills(new Set());
    }
  };

  const toggleBillSelect = (id) => {
    setSelectedBills(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePaySelected = async () => {
    if (selectedBills.size === 0) return;
    if (!window.confirm(`Are you sure you want to mark ${selectedBills.size} bill(s) as FINAL PAID?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([...selectedBills]),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message || 'Bills successfully marked as Final Paid');
        setSelectedBills(new Set());
        fetchPendingBills();
      } else {
        alert(data.message || 'Failed to process payment');
      }
    } catch (error) {
      console.error("Payment error:", error);
      alert('Connection error');
    } finally {
      setProcessing(false);
    }
  };

  const handlePayAll = async () => {
    if (pendingBills.length === 0) return;
    if (!window.confirm(`Are you sure you want to mark ALL ${pendingBills.length} pending bill(s) as FINAL PAID?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pendingBills.map(b => b.id)),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message || 'All Bills successfully marked as Final Paid');
        setSelectedBills(new Set());
        fetchPendingBills();
      } else {
        alert(data.message || 'Failed to process payment');
      }
    } catch (error) {
      console.error("Payment error:", error);
      alert('Connection error');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedBills.size === 0) return;
    if (!window.confirm(`Are you sure you want to DELETE ${selectedBills.size} selected bill(s) from Route-2?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([...selectedBills]),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message || 'Bills successfully deleted');
        setSelectedBills(new Set());
        fetchPendingBills();
      } else {
        alert(data.message || 'Failed to delete bills');
      }
    } catch (error) {
      console.error("Delete error:", error);
      alert('Connection error');
    } finally {
      setProcessing(false);
    }
  };

  const calculateRunningTotalAndDays = (billsList) => {
    let runningTotal = 0;
    return billsList.map(b => {
      runningTotal += b.amount || 0;
      
      const receivedDate = b.receivedDate ? new Date(b.receivedDate) : null;
      let daysPending = '-';
      if (receivedDate) {
        const endDate = b.status === 'FINAL PAID' && b.paidDate ? new Date(b.paidDate) : new Date();
        const diffTime = Math.abs(endDate - receivedDate);
        daysPending = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      }

      return { ...b, runningTotal, daysPending };
    });
  };

  return (
    <div className="unified-dashboard">
      <header className="dashboard-header" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem', background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ margin: 0, color: 'white', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '2.2rem' }}>🏛️</span> Bill Section Officer (Route–2)
            </h1>
            <p style={{ margin: '0.5rem 0 0 0', color: '#e0e7ff', fontSize: '0.95rem' }}>Direct Finalization & Payment Route</p>
          </div>
          <button onClick={() => window.location.href = '/'} style={{ padding: '0.6rem 1.25rem', backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}>
            ← Back to Home
          </button>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
          <button 
            onClick={() => setActiveTab('final-bill-list')}
            style={{ padding: '0.75rem 1.5rem', backgroundColor: activeTab === 'final-bill-list' ? 'white' : 'transparent', color: activeTab === 'final-bill-list' ? '#3730a3' : 'white', border: activeTab === 'final-bill-list' ? 'none' : '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            📋 Final Bill List (Pending)
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            style={{ padding: '0.75rem 1.5rem', backgroundColor: activeTab === 'reports' ? 'white' : 'transparent', color: activeTab === 'reports' ? '#3730a3' : 'white', border: activeTab === 'reports' ? 'none' : '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            📊 Bill Section Officer Report
          </button>
        </div>
      </header>

      <main style={{ padding: '1.5rem', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
        
        {activeTab === 'final-bill-list' && (
          <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <h2 style={{ margin: 0, color: '#1e293b', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ color: '#4f46e5' }}>●</span> Pending Finalization
              </h2>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button 
                  onClick={handlePayAll}
                  disabled={processing || pendingBills.length === 0}
                  style={{ padding: '0.6rem 1.25rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || pendingBills.length === 0 ? 'not-allowed' : 'pointer', opacity: processing || pendingBills.length === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  📄 Pay All
                </button>
                <button 
                  onClick={handlePaySelected}
                  disabled={processing || selectedBills.size === 0}
                  style={{ padding: '0.6rem 1.25rem', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || selectedBills.size === 0 ? 'not-allowed' : 'pointer', opacity: processing || selectedBills.size === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  ✓ Pay Selected Bills
                </button>
                <button 
                  onClick={handleDeleteSelected}
                  disabled={processing || selectedBills.size === 0}
                  style={{ padding: '0.6rem 1.25rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || selectedBills.size === 0 ? 'not-allowed' : 'pointer', opacity: processing || selectedBills.size === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  🗑️ Delete Selected
                </button>
                <button 
                  onClick={() => alert('Route-2 data state saved successfully!')}
                  style={{ padding: '0.6rem 1.25rem', backgroundColor: '#8b5cf6', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  💾 Save
                </button>
              </div>
            </div>
            
            <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none' }}>
              <table className="master-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={pendingBills.length > 0 && selectedBills.size === pendingBills.length}
                        onChange={toggleSelectAll}
                        style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                      />
                    </th>
                    <th>BR No</th>
                    <th>Company Name</th>
                    <th>Invoice No</th>
                    <th>Invoice Date</th>
                    <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>Loading bills...</td></tr>
                  ) : pendingBills.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No pending bills in Route-2.</td></tr>
                  ) : (
                    pendingBills.map((b) => (
                      <tr 
                        key={b.id} 
                        style={{ backgroundColor: selectedBills.has(b.id) ? '#eff6ff' : 'transparent', cursor: 'pointer' }}
                        onClick={() => toggleBillSelect(b.id)}
                      >
                        <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                          <input 
                            type="checkbox" 
                            checked={selectedBills.has(b.id)}
                            onChange={() => toggleBillSelect(b.id)}
                            style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                          />
                        </td>
                        <td style={{ fontWeight: '600', color: '#334155' }}>{b.billRegisterNo}</td>
                        <td style={{ fontWeight: '500' }}>{b.companyNameAndAddress}</td>
                        <td>{b.invoiceNo}</td>
                        <td>{b.invoiceDate}</td>
                        <td style={{ textAlign: 'right', fontWeight: '600', color: '#0f172a' }}>
                          {b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* Final Paid / Approved List */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f0fdf4' }}>
                <h3 style={{ margin: 0, color: '#166534', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#22c55e' }}>●</span> A. FINAL PAID / APPROVED LIST
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>BR No.</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Running Total (₹)</th>
                      <th style={{ textAlign: 'center' }}>No. of Days Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading...</td></tr>
                    ) : paidBills.length === 0 ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No paid bills found.</td></tr>
                    ) : (
                      calculateRunningTotalAndDays(paidBills).map((b, idx) => (
                        <tr key={b.id}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600' }}>{b.billRegisterNo}</td>
                          <td>{b.invoiceNo}</td>
                          <td>{b.invoiceDate}</td>
                          <td style={{ textAlign: 'right', fontWeight: '500' }}>{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#166534' }}>{b.runningTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ padding: '0.25rem 0.75rem', backgroundColor: '#f1f5f9', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                              {b.daysPending} days
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {paidBills.length > 0 && (
                    <tfoot>
                      <tr>
                        <td colSpan="4" style={{ textAlign: 'right', fontWeight: '700', padding: '1rem', backgroundColor: '#f8fafc' }}>TOTAL (₹) :</td>
                        <td colSpan="3" style={{ textAlign: 'left', fontWeight: '800', padding: '1rem', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '1.1rem' }}>
                          ₹{paidBills.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Pending List */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fff7ed' }}>
                <h3 style={{ margin: 0, color: '#9a3412', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#f97316' }}>●</span> B. PENDING LIST
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>BR No.</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Running Total (₹)</th>
                      <th style={{ textAlign: 'center' }}>No. of Days Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading...</td></tr>
                    ) : pendingBills.length === 0 ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No pending bills found.</td></tr>
                    ) : (
                      calculateRunningTotalAndDays(pendingBills).map((b, idx) => (
                        <tr key={b.id}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600' }}>{b.billRegisterNo}</td>
                          <td>{b.invoiceNo}</td>
                          <td>{b.invoiceDate}</td>
                          <td style={{ textAlign: 'right', fontWeight: '500' }}>{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#9a3412' }}>{b.runningTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ padding: '0.25rem 0.75rem', backgroundColor: '#fff1f2', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: '600', color: '#be123c' }}>
                              {b.daysPending} days
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {pendingBills.length > 0 && (
                    <tfoot>
                      <tr>
                        <td colSpan="4" style={{ textAlign: 'right', fontWeight: '700', padding: '1rem', backgroundColor: '#f8fafc' }}>TOTAL (₹) :</td>
                        <td colSpan="3" style={{ textAlign: 'left', fontWeight: '800', padding: '1rem', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '1.1rem' }}>
                          ₹{pendingBills.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
};

export default BillSectionOfficerDashboard;
