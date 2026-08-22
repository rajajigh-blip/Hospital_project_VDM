import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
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
    const token = localStorage.getItem('billSectionToken') || localStorage.getItem('jwtToken');
    if (!token) {
      window.location.href = '/bill-section-login';
      return;
    }
    fetchPendingBills();
    fetchPaidBills();
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/';
  };

  const fetchPendingBills = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pending`);
      if (response.ok) {
        const data = await response.json();
        setPendingBills(Array.isArray(data) ? data : []);
      } else {
        setPendingBills([]);
      }
    } catch (error) {
      console.error("Error fetching pending bills:", error);
      setPendingBills([]);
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
        setPaidBills(Array.isArray(data) ? data : []);
      } else {
        setPaidBills([]);
      }
    } catch (error) {
      console.error("Error fetching paid bills:", error);
      setPaidBills([]);
    } finally {
      setLoading(false);
    }
  };

  // Duplicate Invoice Groups Calculation
  const duplicateGroups = useMemo(() => {
    const map = {};
    const list = Array.isArray(pendingBills) ? pendingBills : [];
    list.forEach(bill => {
      if (bill && bill.invoiceNo && String(bill.invoiceNo).trim()) {
        const inv = String(bill.invoiceNo).trim().toLowerCase();
        if (!map[inv]) {
          map[inv] = {
            invoiceNo: String(bill.invoiceNo).trim(),
            bills: []
          };
        }
        map[inv].bills.push(bill);
      }
    });

    const groups = [];
    Object.keys(map).forEach(inv => {
      if (map[inv].bills.length > 1) {
        // Sort bills inside group by BR No or ID
        map[inv].bills.sort((a, b) => (a.id || 0) - (b.id || 0));
        groups.push(map[inv]);
      }
    });

    return groups;
  }, [pendingBills]);

  // Total Duplicate Records across all duplicate groups
  const totalDuplicateRecordsCount = useMemo(() => {
    return (duplicateGroups || []).reduce((acc, g) => acc + (g?.bills?.length || 0), 0);
  }, [duplicateGroups]);

  // Helper to extract short BR Number e.g. "5" from "2025-5"
  const extractBRNo = (bill) => {
    if (!bill) return '';
    if (bill.billRegisterNo) {
      const str = String(bill.billRegisterNo).trim();
      if (str.includes('-')) {
        const parts = str.split('-');
        return parts[parts.length - 1];
      }
      return str;
    }
    return bill.id ? String(bill.id) : '';
  };

  // Company Abstract for Item 4
  const companyAbstract = useMemo(() => {
    const map = {};
    const list = Array.isArray(pendingBills) ? pendingBills : [];
    list.forEach(b => {
      if (!b) return;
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

  // Filtered Pending Bills based on Duplicate toggle
  const displayedPendingBills = useMemo(() => {
    const list = Array.isArray(pendingBills) ? pendingBills : [];
    if (!showDuplicatesOnly) return list;

    const duplicateInvoices = new Set(duplicateGroups.map(g => g.invoiceNo.toLowerCase()));
    return list.filter(b => {
      const inv = b && b.invoiceNo ? String(b.invoiceNo).trim().toLowerCase() : '';
      return inv && duplicateInvoices.has(inv);
    });
  }, [pendingBills, showDuplicatesOnly, duplicateGroups]);

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      const allIds = showDuplicatesOnly 
        ? duplicateGroups.flatMap(g => g.bills.map(b => b.id))
        : pendingBills.map(b => b.id);
      setSelectedBills(new Set(allIds));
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

  // Delete All Filtered Duplicates
  const handleDeleteAllDuplicates = async () => {
    const allDuplicateIds = duplicateGroups.flatMap(g => g.bills.map(b => b.id));
    if (allDuplicateIds.length === 0) {
      alert("No duplicate bills to delete.");
      return;
    }
    if (!window.confirm(`Are you sure you want to DELETE ALL ${allDuplicateIds.length} duplicate bill(s) across ${duplicateGroups.length} groups?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(allDuplicateIds),
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message || 'All Duplicate bills successfully deleted');
        setSelectedBills(new Set());
        fetchPendingBills();
      } else {
        alert(data.message || 'Failed to delete duplicate bills');
      }
    } catch (error) {
      console.error("Delete error:", error);
      alert('Connection error');
    } finally {
      setProcessing(false);
    }
  };

  // Helper for Direct PDF File Download (No Print Dialog!)
  const downloadDirectPdfFile = (title, headers, rows, filename) => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      
      doc.setFontSize(15);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 15);
      
      doc.setFontSize(11);
      doc.setTextColor(71, 85, 105);
      doc.text(title, 14, 22);

      const tableOptions = {
        startY: 26,
        head: [headers],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [55, 48, 163], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        alternateRowStyles: { fillColor: [248, 250, 252] }
      };

      if (typeof doc.autoTable === 'function') {
        doc.autoTable(tableOptions);
      }

      doc.save(filename);
    } catch (err) {
      console.error("Direct PDF Error:", err);
      alert("Notice: Direct PDF download encountered an issue. Using Excel export instead.");
      handleHeaderExcelDownload();
    }
  };

  // Header Direct Excel Download (No print window!)
  const handleHeaderExcelDownload = () => {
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

  // Header Direct PDF Download (No print window!)
  const handleHeaderPdfDownload = () => {
    const headers = ['S.No', 'BR No', 'Company Name', 'Invoice No', 'Invoice Date', 'Amount (INR)'];
    const rows = pendingBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || '-',
      b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || '-'),
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    ]);
    downloadDirectPdfFile("Bill Section Officer Route-2 Report", headers, rows, "Bill_Section_Officer_Route2_Report.pdf");
  };

  // Filtered Duplicate Excel Download
  const handleDuplicateExcelDownload = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const reportData = allDuplicateBills.map((b, idx) => ({
      'S.No': idx + 1,
      'BR No': b.billRegisterNo || '',
      'Company Name': b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Received Date': b.receivedDate || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, "Duplicate Bills");
    XLSX.writeFile(wb, `Duplicate_Bills_Report_${duplicateGroups.length}_Groups.xlsx`);
  };

  // Filtered Duplicate PDF Download (No print window!)
  const handleDuplicatePdfDownload = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const headers = ['S.No', 'BR No', 'Company Name', 'Invoice No', 'Invoice Date', 'Amount (INR)'];
    const rows = allDuplicateBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || '-',
      b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || '-'),
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    ]);
    downloadDirectPdfFile(`Duplicate Bills Only Report (${duplicateGroups.length} Groups)`, headers, rows, `Duplicate_Bills_Report_${duplicateGroups.length}_Groups.pdf`);
  };

  // Per-Company Excel Download (No print window!)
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

  // Per-Company PDF Download (No print window!)
  const handleCompanyDownloadPdf = (companyName) => {
    const companyBills = pendingBills.filter(b => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const comp = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      return comp.toLowerCase() === companyName.toLowerCase();
    });

    const headers = ['S.No', 'BR No', 'Invoice No', 'Invoice Date', 'Amount (INR)'];
    const rows = companyBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || '-',
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    ]);

    const safeFileName = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    downloadDirectPdfFile(`Company Pending Statement - ${companyName}`, headers, rows, `${safeFileName}_Pending_Bills.pdf`);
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
            {/* Direct PDF Download Header Button (No print dialog!) */}
            <button
              onClick={handleHeaderPdfDownload}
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
              title="Direct PDF Download (No Print Window)"
            >
              📄 Pdf Download
            </button>

            {/* Direct Excel Download Header Button (No print dialog!) */}
            <button
              onClick={handleHeaderExcelDownload}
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
              title="Direct Excel File Download"
            >
              📊 Excel Download
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.35rem 0.75rem', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: '9999px', border: '1px solid rgba(255,255,255,0.3)', color: 'white' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: '700', lineHeight: 1.1 }}>{localStorage.getItem('billSectionName') || 'Bill Section Officer'}</span>
                <span style={{ fontSize: '0.75rem', color: '#e0e7ff' }}>Route-2 Approver</span>
              </div>
            </div>

            <button onClick={handleLogout} style={{ padding: '0.6rem 1.25rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              🚪 Logout
            </button>
          </div>
        </div>
        
        {/* Top Toolbar Controls */}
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

            {/* Showing Duplicate Bills Only Toggle Button (Item 1 & 2) */}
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
                {duplicateGroups.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main style={{ padding: '1.5rem', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
        
        {activeTab === 'final-bill-list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Stats Bar */}
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              {/* Pending Bills */}
              <div style={{ flex: '1 1 200px', backgroundColor: '#fefce8', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #fef08a' }}>
                <div style={{ fontSize: '1.25rem' }}>⏳</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{pendingBills.length}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#ca8a04' }}>Pending Bills</div>
                </div>
              </div>

              {/* Pending Amount */}
              <div style={{ flex: '1 1 200px', backgroundColor: '#fff1f2', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #fecdd3' }}>
                <div style={{ fontSize: '1.25rem' }}>💰</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                    ₹{pendingBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Pending Amount</div>
                </div>
              </div>

              {/* Paid / Completed Bills */}
              <div style={{ flex: '1 1 200px', backgroundColor: '#ecfdf5', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #a7f3d0' }}>
                <div style={{ fontSize: '1.25rem' }}>✅</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#065f46', lineHeight: 1 }}>{paidBills.length}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#059669' }}>Paid / Completed Bills</div>
                </div>
              </div>

              {/* Paid / Completed Amount */}
              <div style={{ flex: '1 1 200px', backgroundColor: '#eff6ff', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #bfdbfe' }}>
                <div style={{ fontSize: '1.25rem' }}>💵</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e3a8a', lineHeight: 1 }}>
                    ₹{paidBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#2563eb' }}>Paid / Completed Amount</div>
                </div>
              </div>
            </div>
            
            {/* If Duplicate Filter is ON: Render Duplicate Groups View (Matching Mockup Image 8) */}
            {showDuplicatesOnly ? (
              <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', padding: '1.5rem', border: '2px solid #fde047' }}>
                
                {/* Duplicate Banner & Action Bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingBottom: '1rem', borderBottom: '2px solid #fef08a', marginBottom: '1.5rem' }}>
                  <div>
                    <h2 style={{ margin: 0, color: '#854d0e', fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      🔍 Duplicate Bills Only ({duplicateGroups.length})
                    </h2>
                    <span style={{ fontSize: '0.88rem', color: '#a16207', fontWeight: '500' }}>
                      (Showing groups of same Invoice No.)
                    </span>
                  </div>

                  {/* Actions Bar for Filtered Duplicate List */}
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      onClick={handleDuplicateExcelDownload}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Direct Excel Download of all duplicate records"
                    >
                      📥 Download (All {duplicateGroups.length})
                    </button>

                    <button
                      onClick={handleDuplicateExcelDownload}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Direct Excel File Download (No print window)"
                    >
                      📊 Excel Download
                    </button>

                    <button
                      onClick={handleDeleteAllDuplicates}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Delete all duplicate bills shown on screen"
                    >
                      🗑️ Delete (All {duplicateGroups.length})
                    </button>

                    <button
                      onClick={handleDuplicatePdfDownload}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Direct PDF File Download (No print window)"
                    >
                      📄 PDF Download
                    </button>
                  </div>
                </div>

                {/* Duplicate Groups List */}
                {duplicateGroups.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                    <h3>No duplicate bills found.</h3>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {duplicateGroups.map((group, gIdx) => (
                      <div key={gIdx} style={{ border: '1.5px solid #cbd5e1', borderRadius: '0.75rem', overflow: 'hidden', backgroundColor: '#fafafa', boxShadow: '0 2px 4px rgba(0,0,0,0.03)' }}>
                        
                        {/* Group Header */}
                        <div style={{ padding: '0.75rem 1.25rem', backgroundColor: '#f3e8ff', borderBottom: '1px solid #e9d5ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <span style={{ fontWeight: '800', color: '#6b21a8', fontSize: '1.05rem' }}>
                              Duplicate, Duplicate ({group.bills.map(b => extractBRNo(b)).join(', ')})
                            </span>
                            <span style={{ padding: '0.15rem 0.6rem', backgroundColor: '#d8b4fe', color: '#581c87', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '800' }}>
                              Count: {group.bills.length}
                            </span>
                          </div>

                          <span style={{ padding: '0.2rem 0.6rem', backgroundColor: '#e0e7ff', color: '#3730a3', borderRadius: '0.375rem', fontSize: '0.82rem', fontWeight: '700' }}>
                            Invoice No: {group.invoiceNo}
                          </span>
                        </div>

                        {/* Group Table */}
                        <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none' }}>
                          <table className="master-table">
                            <thead style={{ backgroundColor: '#ffffff' }}>
                              <tr>
                                <th style={{ width: '40px', textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    checked={group.bills.every(b => selectedBills.has(b.id))}
                                    onChange={(e) => {
                                      const next = new Set(selectedBills);
                                      if (e.target.checked) {
                                        group.bills.forEach(b => next.add(b.id));
                                      } else {
                                        group.bills.forEach(b => next.delete(b.id));
                                      }
                                      setSelectedBills(next);
                                    }}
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
                              {group.bills.map(b => (
                                <tr
                                  key={b.id}
                                  style={{ backgroundColor: selectedBills.has(b.id) ? '#eff6ff' : 'white', cursor: 'pointer' }}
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
                                  <td style={{ fontWeight: '700', color: '#334155' }}>{b.billRegisterNo}</td>
                                  <td style={{ fontWeight: '500' }}>{b.companyNameAndAddress}</td>
                                  <td style={{ fontWeight: '600', color: '#1e293b' }}>{b.invoiceNo}</td>
                                  <td>{b.invoiceDate}</td>
                                  <td style={{ textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                                    ₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Footer Totals Bar */}
                <div style={{ marginTop: '1.5rem', padding: '1rem 1.25rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', fontWeight: '800', fontSize: '0.98rem' }}>
                  <span style={{ color: '#dc2626' }}>
                    Total Duplicate Groups (Invoice Numbers) : {duplicateGroups.length}
                  </span>
                  <span style={{ color: '#1e293b' }}>
                    Total Duplicate Records : {totalDuplicateRecordsCount}
                  </span>
                </div>
              </div>
            ) : (
              /* Normal Pending Finalization List View */
              <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
                <div style={{ padding: '1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', flexWrap: 'wrap', gap: '1rem' }}>
                  <h2 style={{ margin: 0, color: '#1e293b', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ color: '#4f46e5' }}>●</span> Pending Finalization ({displayedPendingBills.length} bills)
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
                        <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No pending bills in Route-2.</td></tr>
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

            {/* Abstract for company Total Pending bills and amount with Download Pdf/Excel Column */}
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
                          {/* Per-Company Direct PDF & Direct Excel Download Buttons */}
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
                                title={`Direct PDF Download for ${item.companyName}`}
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
                                title={`Direct Excel Download for ${item.companyName}`}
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

            {/* Pending List Table */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fff7ed', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, color: '#9a3412', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#f97316' }}>●</span> B. PENDING LIST ({displayedPendingBills.length})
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
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No pending bills found.</td></tr>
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
