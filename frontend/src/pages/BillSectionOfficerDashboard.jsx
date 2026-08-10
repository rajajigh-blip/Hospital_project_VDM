import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, RefreshCw, CheckSquare, Trash2, Save, FileText } from 'lucide-react';
import './BillSectionOfficerDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const BillSectionOfficerDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('ACTION_VIEW');
  const [pendingBills, setPendingBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [companyFilter, setCompanyFilter] = useState('');

  useEffect(() => {
    fetchBills();
  }, []);

  const fetchBills = async () => {
    setLoading(true);
    try {
      const pRes = await fetch(`${API_BASE_URL}/api/bill-section/pending`);
      if (pRes.ok) {
        const pData = await pRes.json();
        setPendingBills(pData);
      }
      const dRes = await fetch(`${API_BASE_URL}/api/bill-section/paid`);
      if (dRes.ok) {
        const dData = await dRes.json();
        setPaidBills(dData);
      }
    } catch (err) {
      console.error("Failed to fetch bills", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('jwtToken');
    navigate('/bill-section-login');
  };

  const toggleBillSelect = (id) => {
    setSelectedBills(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedBills.size === pendingBills.length && pendingBills.length > 0) {
      setSelectedBills(new Set());
    } else {
      setSelectedBills(new Set(pendingBills.map(b => b.id)));
    }
  };

  const handlePaySelected = async () => {
    if (selectedBills.size === 0) {
      alert("Please select at least one bill to pay.");
      return;
    }
    if (!window.confirm(`Are you sure you want to finalize payment for ${selectedBills.size} bill(s)?`)) return;
    
    try {
      const res = await fetch(`${API_BASE_URL}/api/bill-section/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([...selectedBills])
      });
      if (res.ok) {
        alert("Bills successfully marked as FINAL PAID.");
        setSelectedBills(new Set());
        fetchBills();
      } else {
        alert("Failed to pay bills.");
      }
    } catch (err) {
      alert("Connection error.");
    }
  };

  const handlePayAll = async () => {
    if (pendingBills.length === 0) return;
    if (!window.confirm(`Are you sure you want to finalize payment for ALL ${pendingBills.length} pending bills?`)) return;
    
    try {
      const ids = pendingBills.map(b => b.id);
      const res = await fetch(`${API_BASE_URL}/api/bill-section/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ids)
      });
      if (res.ok) {
        alert("All bills successfully marked as FINAL PAID.");
        setSelectedBills(new Set());
        fetchBills();
      } else {
        alert("Failed to pay bills.");
      }
    } catch (err) {
      alert("Connection error.");
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedBills.size === 0) {
      alert("Please select at least one bill to delete.");
      return;
    }
    if (!window.confirm(`Are you sure you want to delete ${selectedBills.size} bill(s) from this route?`)) return;
    
    try {
      const res = await fetch(`${API_BASE_URL}/api/bill-section/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([...selectedBills])
      });
      if (res.ok) {
        alert("Bills successfully deleted.");
        setSelectedBills(new Set());
        fetchBills();
      } else {
        alert("Failed to delete bills.");
      }
    } catch (err) {
      alert("Connection error.");
    }
  };

  const calculateDaysPending = (receivedDate) => {
    if (!receivedDate) return '-';
    const rDate = new Date(receivedDate);
    const today = new Date();
    const diffTime = Math.abs(today - rDate);
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  };

  const renderTable = (billsList, isActionView = false) => {
    let runningTotal = 0;
    return (
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              {isActionView && (
                <th>
                  <input 
                    type="checkbox" 
                    checked={selectedBills.size === billsList.length && billsList.length > 0} 
                    onChange={toggleSelectAll} 
                  />
                </th>
              )}
              <th>S.No</th>
              <th>BR No.</th>
              <th>Invoice No.</th>
              <th>Invoice Date</th>
              <th>Invoice Amount (₹)</th>
              <th>Running Total (₹)</th>
              <th>No. of Days Pending</th>
            </tr>
          </thead>
          <tbody>
            {billsList.map((bill, index) => {
              runningTotal += (bill.amount || 0);
              return (
                <tr key={bill.id}>
                  {isActionView && (
                    <td>
                      <input 
                        type="checkbox" 
                        checked={selectedBills.has(bill.id)} 
                        onChange={() => toggleBillSelect(bill.id)} 
                      />
                    </td>
                  )}
                  <td>{index + 1}</td>
                  <td>{bill.billRegisterNo}</td>
                  <td>{bill.invoiceNo}</td>
                  <td>{bill.invoiceDate}</td>
                  <td>{bill.amount?.toFixed(2)}</td>
                  <td>{runningTotal.toFixed(2)}</td>
                  <td>{calculateDaysPending(bill.receivedDate)}</td>
                </tr>
              );
            })}
            {billsList.length > 0 && (
              <tr className="total-row">
                <td colSpan={isActionView ? 5 : 4} style={{textAlign: 'right'}}>TOTAL (₹):</td>
                <td colSpan={3}>{runningTotal.toFixed(2)}</td>
              </tr>
            )}
            {billsList.length === 0 && (
              <tr>
                <td colSpan={isActionView ? 8 : 7} style={{textAlign: 'center'}}>No bills found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  const filteredPaidBills = paidBills.filter(b => 
    !companyFilter || (b.companyNameAndAddress && b.companyNameAndAddress.toLowerCase().includes(companyFilter.toLowerCase()))
  );
  
  const filteredPendingBills = pendingBills.filter(b => 
    !companyFilter || (b.companyNameAndAddress && b.companyNameAndAddress.toLowerCase().includes(companyFilter.toLowerCase()))
  );

  return (
    <div className="bill-section-dashboard">
      <div className="dashboard-header">
        <h2>Bill Section Officer Dashboard</h2>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn-pay-selected" onClick={fetchBills} disabled={loading}>
            <RefreshCw size={18} style={{marginRight: '5px'}}/> Refresh
          </button>
          <button className="btn-delete" onClick={handleLogout}>
            <LogOut size={18} style={{marginRight: '5px'}}/> Logout
          </button>
        </div>
      </div>

      <div className="tab-buttons">
        <button 
          className={`tab-btn ${activeTab === 'ACTION_VIEW' ? 'active' : ''}`}
          onClick={() => setActiveTab('ACTION_VIEW')}
        >
          Final Bill List
        </button>
        <button 
          className={`tab-btn ${activeTab === 'REPORT_VIEW' ? 'active' : ''}`}
          onClick={() => setActiveTab('REPORT_VIEW')}
        >
          Report View
        </button>
      </div>

      {activeTab === 'ACTION_VIEW' && (
        <div>
          <div className="action-bar">
            <button className="btn-select" onClick={toggleSelectAll}>
              <CheckSquare size={16} /> {selectedBills.size === pendingBills.length && pendingBills.length > 0 ? 'Deselect All' : 'Select All'}
            </button>
            <button className="btn-pay-all" onClick={handlePayAll}>
              <Save size={16} /> Pay All
            </button>
            <button className="btn-pay-selected" onClick={handlePaySelected}>
              <CheckSquare size={16} /> Pay Selected Bills
            </button>
            <button className="btn-delete" onClick={handleDeleteSelected}>
              <Trash2 size={16} /> Delete Selected Bills
            </button>
          </div>
          {renderTable(pendingBills, true)}
        </div>
      )}

      {activeTab === 'REPORT_VIEW' && (
        <div className="report-view">
          <div className="report-header">
            <h3>BILL SECTION OFFICER REPORT</h3>
            <label style={{marginLeft: '20px', fontWeight: 'bold'}}>Company Name: </label>
            <input 
              type="text" 
              className="company-input"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              placeholder="Enter company name to filter..."
              style={{marginLeft: '10px'}}
            />
          </div>

          <div className="report-section">
            <h4>A. FINAL PAID / APPROVED LIST</h4>
            {renderTable(filteredPaidBills, false)}
          </div>

          <div className="report-section">
            <h4>B. PENDING LIST</h4>
            {renderTable(filteredPendingBills, false)}
          </div>

          <div className="notes-section">
            <strong>Notes :</strong>
            <ul>
              <li><strong>Route - 1 (Stock/Admin) :</strong> Full Verification & Approval process followed.</li>
              <li><strong>Route - 2 (Bill Section Officer) :</strong> Direct Finalization & Payment.</li>
              <li>Same Bill will move in both routes independently.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillSectionOfficerDashboard;
