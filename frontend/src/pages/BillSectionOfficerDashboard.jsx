import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import './BillSectionOfficerDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const BillSectionOfficerDashboard = () => {
  const [activeTab, setActiveTab] = useState('final-bill-list');
  const [pendingBills, setPendingBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);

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

  // Item 2: Duplicate Invoice Nos Set calculation
  const duplicateInvoiceNos = useMemo(() => {
    const counts = {};
    pendingBills.forEach(b => {
      if (b.invoiceNo && String(b.invoiceNo).trim()) {
        const inv = String(b.invoiceNo).trim().toLowerCase();
        counts[inv] = (counts[inv] || 0) + 1;
      }
    });
    const dupes = new Set();
    Object.keys(counts).forEach(inv => {
      if (counts[inv] > 1) dupes.add(inv);
    });
    return dupes;
  }, [pendingBills]);

  // Exact duplicate bills list and count (Item 2 - verify count)
  const duplicateBillsList = useMemo(() => {
    return pendingBills.filter(b => {
      const inv = b.invoiceNo ? String(b.invoiceNo).trim().toLowerCase() : '';
      return inv && duplicateInvoiceNos.has(inv);
    });
  }, [pendingBills, duplicateInvoiceNos]);

  // Filtered Pending Bills based on Duplicate toggle
  const displayedPendingBills = useMemo(() => {
    return pendingBills.filter(bill => {
      if (showDuplicatesOnly) {
        const inv = bill.invoiceNo ? String(bill.invoiceNo).trim().toLowerCase() : '';
        if (!inv || !duplicateInvoiceNos.has(inv)) return false;
      }
      return true;
    });
  }, [pendingBills, showDuplicatesOnly, duplicateInvoiceNos]);

  // Company Abstract (Item 4 & Item 3)
  const companyAbstract = useMemo(() => {
    const map = {};
    pendingBills.forEach(b => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const company = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      if (!map[company]) {
        map[company] = { companyName: company, totalBills: 0, totalAmount: 0 };
      }
      map[company].totalBills += 1;
      map[company].totalAmount += (b.amount || 0);
    });
    return Object.values(map).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [pendingBills]);

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(displayedPendingBills.map(b => b.id)));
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
    if (selectedBills.size === 0) {
      alert("Please select at least one bill to delete.");
      return;
    }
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

  // Item 1: Full Excel Export Handler
  const handleExportExcel = () => {
    const pendingData = pendingBills.map((b, idx) => ({
      'S.No': idx + 1,
      'BR No': b.billRegisterNo || '',
      'Company Name': b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Received Date': b.receivedDate || ''
    }));

    const abstractData = companyAbstract.map((item, idx) => ({
      'S.No': idx + 1,
      'Company Name': item.companyName,
      'Total Pending Bills': item.totalBills,
      'Total Amount (₹)': item.totalAmount
    }));

    const wb = XLSX.utils.book_new();
    const wsPending = XLSX.utils.json_to_sheet(pendingData);
    const wsAbstract = XLSX.utils.json_to_sheet(abstractData);

    XLSX.utils.book_append_sheet(wb, wsPending, "Pending Bills");
    XLSX.utils.book_append_sheet(wb, wsAbstract, "Company Abstract");

    XLSX.writeFile(wb, "Bill_Section_Officer_Route2_Report.xlsx");
  };

  // Item 1: Full PDF / Print Handler
  const handlePrintPdf = () => {
    window.print();
  };

  // Item 3: Per-Company Excel Download
  const handleCompanyDownloadExcel = (companyName) => {
    const companyBills = pendingBills.filter(b => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const comp = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      return comp.toLowerCase() === companyName.toLowerCase();
    });

    const reportData = companyBills.map((b, idx) => ({
      'S.No': idx + 1,
      'BR No': b.billRegisterNo || '',
      'Company Name': companyName,
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Received Date': b.receivedDate || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, "Company Pending Bills");

    const safeFileName = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    XLSX.writeFile(wb, `${safeFileName}_Pending_Bills.xlsx`);
  };

  // Item 3: Per-Company PDF Download
  const handleCompanyDownloadPdf = (companyName) => {
    const companyBills = pendingBills.filter(b => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const comp = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      return comp.toLowerCase() === companyName.toLowerCase();
    });

    const totalAmt = companyBills.reduce((acc, b) => acc + (b.amount || 0), 0);

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Pending Bills - ${companyName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 25px; color: #1e293b; }
            h2 { color: #1e3a8a; margin-bottom: 5px; }
            h3 { color: #3b82f6; margin-top: 0; margin-bottom: 20px; }
            .info-box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px 18px; border-radius: 6px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px 14px; text-align: left; font-size: 14px; }
            th { background-color: #f1f5f9; color: #334155; font-weight: bold; }
            .amount { text-align: right; font-weight: 600; }
            .total-row { font-weight: bold; background-color: #f8fafc; font-size: 15px; }
          </style>
        </head>
        <body>
          <h2>Government Hospital Virudhachalam</h2>
          <h3>Bill Section Officer (Route-2) - Company Pending Statement</h3>
          
          <div class="info-box">
            <div><b>Company Name:</b> ${companyName}</div>
            <div><b>Total Pending Bills:</b> ${companyBills.length}</div>
            <div><b>Total Amount:</b> ₹${totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 50px;">S.No</th>
                <th>BR No</th>
                <th>Invoice No</th>
                <th>Invoice Date</th>
                <th style="text-align: right;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${companyBills.map((b, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td><b>${b.billRegisterNo || '-'}</b></td>
                  <td>${b.invoiceNo || '-'}</td>
                  <td>${b.invoiceDate || '-'}</td>
                  <td class="amount">₹${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td colspan="4" style="text-align: right;">TOTAL AMOUNT:</td>
                <td class="amount" style="color: #047857;">₹${totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
              </tr>
            </tfoot>
          </table>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 300);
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

      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const companyName = parts[0] ? parts[0].trim() : (b.companyName || 'N/A');

      return { ...b, runningTotal, daysPending, companyName };
    });
  };

  return (
    <div className="unified-dashboard">
      <header className="dashboard-header" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem', background: 'linear-gradient(135deg, #3730a3 0%, #1e1b4b 100%)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ margin: 0, color: 'white', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '2.2rem' }}>🏛️</span> Bill Section Officer (Route–2)
            </h1>
            <p style={{ margin: '0.5rem 0 0 0', color: '#e0e7ff', fontSize: '0.95rem' }}>Direct Finalization & Payment Route</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Item 1: Separate PDF and Excel Download Header Buttons */}
            <button
              onClick={handlePrintPdf}
              style={{
                padding: '0.6rem 1.1rem',
                backgroundColor: '#6366f1',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
              title="Print or Save PDF Statement"
            >
              📄 Pdf Download
            </button>

            <button
              onClick={handleExportExcel}
              style={{
                padding: '0.6rem 1.1rem',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
              title="Download Full Excel Report"
            >
              📊 Excel Download
            </button>

            <button onClick={() => window.location.href = '/'} style={{ padding: '0.6rem 1.25rem', backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}>
              ← Back to Home
            </button>
          </div>
        </div>
        
        {/* Item 2: Top Toolbar Controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '1rem' }}>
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Delete Button */}
            <button
              onClick={handleDeleteSelected}
              disabled={processing || selectedBills.size === 0}
              style={{
                padding: '0.6rem 1.25rem',
                backgroundColor: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '0.375rem',
                fontWeight: '700',
                cursor: (processing || selectedBills.size === 0) ? 'not-allowed' : 'pointer',
                opacity: (processing || selectedBills.size === 0) ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem'
              }}
            >
              🗑️ Delete
            </button>

            {/* Item 2: Find Duplicate Bills (Invoice No) verified badge count */}
            <button
              onClick={() => setShowDuplicatesOnly(!showDuplicatesOnly)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: '0.4rem',
                border: showDuplicatesOnly ? '2px solid #eab308' : '1.5px solid #cbd5e1',
                backgroundColor: showDuplicatesOnly ? '#fefce8' : 'white',
                color: showDuplicatesOnly ? '#854d0e' : '#1e293b',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.88rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}
            >
              🔍 {showDuplicatesOnly ? 'Showing Duplicate Bills Only' : 'Find Duplicate Bills (Invoice No)'}
              <span style={{
                backgroundColor: showDuplicatesOnly ? '#ca8a04' : '#64748b',
                color: 'white',
                borderRadius: '9999px',
                padding: '0.1rem 0.55rem',
                fontSize: '0.78rem',
                fontWeight: '800'
              }}>
                {duplicateBillsList.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main style={{ padding: '1.5rem', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
        
        {activeTab === 'final-bill-list' && (
          <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', flexWrap: 'wrap', gap: '1rem' }}>
              <h2 style={{ margin: 0, color: '#1e293b', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ color: '#4f46e5' }}>●</span> Pending Finalization ({displayedPendingBills.length} bills)
                {showDuplicatesOnly && <span style={{ fontSize: '0.85rem', color: '#ca8a04', marginLeft: '0.5rem' }}>(Duplicates Only)</span>}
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
                  ✓ Pay Selected Bills ({selectedBills.size})
                </button>
                <button 
                  onClick={handleDeleteSelected}
                  disabled={processing || selectedBills.size === 0}
                  style={{ padding: '0.6rem 1.25rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || selectedBills.size === 0 ? 'not-allowed' : 'pointer', opacity: processing || selectedBills.size === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  🗑️ Delete Selected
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
                        checked={displayedPendingBills.length > 0 && displayedPendingBills.every(b => selectedBills.has(b.id))}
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
                  ) : displayedPendingBills.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>{showDuplicatesOnly ? 'No duplicate bills found.' : 'No pending bills in Route-2.'}</td></tr>
                  ) : (
                    displayedPendingBills.map((b) => (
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
                          ₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                      <th>Company Name</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Running Total (₹)</th>
                      <th style={{ textAlign: 'center' }}>No. of Days Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading...</td></tr>
                    ) : paidBills.length === 0 ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No paid bills found.</td></tr>
                    ) : (
                      calculateRunningTotalAndDays(paidBills).map((b, idx) => (
                        <tr key={b.id}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600' }}>{b.billRegisterNo}</td>
                          <td style={{ fontWeight: '500' }}>{b.companyName}</td>
                          <td>{b.invoiceNo}</td>
                          <td>{b.invoiceDate}</td>
                          <td style={{ textAlign: 'right', fontWeight: '500' }}>₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#166534' }}>₹{b.runningTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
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
                        <td colSpan="5" style={{ textAlign: 'right', fontWeight: '700', padding: '1rem', backgroundColor: '#f8fafc' }}>TOTAL (₹) :</td>
                        <td colSpan="3" style={{ textAlign: 'left', fontWeight: '800', padding: '1rem', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '1.1rem' }}>
                          ₹{paidBills.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Item 4 & Item 3: Abstract for company Total Pending bills and amount with Download Pdf/Excel per row */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#eff6ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, color: '#1e40af', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#3b82f6' }}>●</span> 4. Abstract for company Total Pending bills and amount
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>Company Name</th>
                      {/* Item 3: Download Pdf/Excel column */}
                      <th style={{ textAlign: 'center' }}>Download Pdf/Excel</th>
                      <th style={{ textAlign: 'center' }}>Total Pending Bills</th>
                      <th style={{ textAlign: 'right' }}>Total Pending Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="5" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading abstract...</td></tr>
                    ) : companyAbstract.length === 0 ? (
                      <tr><td colSpan="5" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No pending bills to generate abstract.</td></tr>
                    ) : (
                      companyAbstract.map((item, idx) => (
                        <tr key={idx}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600', color: '#1e293b' }}>{item.companyName}</td>
                          {/* Item 3: Action Buttons per Company */}
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                              <button
                                onClick={() => handleCompanyDownloadPdf(item.companyName)}
                                style={{
                                  padding: '0.35rem 0.7rem',
                                  backgroundColor: '#4338ca',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '0.3rem',
                                  fontSize: '0.8rem',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                                }}
                                title={`Download PDF Statement for ${item.companyName}`}
                              >
                                📄 PDF
                              </button>
                              <button
                                onClick={() => handleCompanyDownloadExcel(item.companyName)}
                                style={{
                                  padding: '0.35rem 0.7rem',
                                  backgroundColor: '#047857',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '0.3rem',
                                  fontSize: '0.8rem',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                                }}
                                title={`Download Excel Statement for ${item.companyName}`}
                              >
                                📊 Excel
                              </button>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: '700', color: '#2563eb' }}>{item.totalBills}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#059669' }}>
                            ₹{item.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {companyAbstract.length > 0 && (
                    <tfoot>
                      <tr style={{ backgroundColor: '#f8fafc', fontWeight: '800' }}>
                        <td colSpan="3" style={{ textAlign: 'right', padding: '1rem', fontSize: '1rem' }}>GRAND TOTAL:</td>
                        <td style={{ textAlign: 'center', padding: '1rem', color: '#1d4ed8', fontSize: '1.05rem' }}>
                          {companyAbstract.reduce((acc, curr) => acc + curr.totalBills, 0)} bills
                        </td>
                        <td style={{ textAlign: 'right', padding: '1rem', color: '#047857', fontSize: '1.1rem' }}>
                          ₹{companyAbstract.reduce((acc, curr) => acc + curr.totalAmount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Pending List */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fff7ed', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, color: '#9a3412', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#f97316' }}>●</span> B. PENDING LIST ({displayedPendingBills.length})
                  {showDuplicatesOnly && <span style={{ fontSize: '0.85rem', color: '#ca8a04', marginLeft: '0.5rem' }}>(Duplicates Only)</span>}
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>BR No.</th>
                      <th>Company Name</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Running Total (₹)</th>
                      <th style={{ textAlign: 'center' }}>No. of Days Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading...</td></tr>
                    ) : displayedPendingBills.length === 0 ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>{showDuplicatesOnly ? 'No duplicate bills found.' : 'No pending bills found.'}</td></tr>
                    ) : (
                      calculateRunningTotalAndDays(displayedPendingBills).map((b, idx) => (
                        <tr key={b.id}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600' }}>{b.billRegisterNo}</td>
                          <td style={{ fontWeight: '500' }}>{b.companyName}</td>
                          <td>{b.invoiceNo}</td>
                          <td>{b.invoiceDate}</td>
                          <td style={{ textAlign: 'right', fontWeight: '500' }}>₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#9a3412' }}>₹{b.runningTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ padding: '0.25rem 0.75rem', backgroundColor: '#fff1f2', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: '600', color: '#be123c' }}>
                              {b.daysPending} days
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {displayedPendingBills.length > 0 && (
                    <tfoot>
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'right', fontWeight: '700', padding: '1rem', backgroundColor: '#f8fafc' }}>TOTAL (₹) :</td>
                        <td colSpan="3" style={{ textAlign: 'left', fontWeight: '800', padding: '1rem', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '1.1rem' }}>
                          ₹{displayedPendingBills.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
