import React, { useState, useMemo } from 'react';
import { Calendar, Filter, X, Printer, FileText, ChevronDown, ChevronUp, Building2, Hash, IndianRupee } from 'lucide-react';

/**
 * Normalizes any date string or ISO timestamp into YYYY-MM-DD
 */
export const toDateKey = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  if (s.includes('T')) {
    return s.split('T')[0];
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.substring(0, 10);
  }
  const ddmmyyyy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0');
    const month = ddmmyyyy[2].padStart(2, '0');
    const year = ddmmyyyy[3];
    return `${year}-${month}-${day}`;
  }
  return s.substring(0, 10);
};

/**
 * Format YYYY-MM-DD or timestamp to DD/MM/YYYY for display
 */
export const formatDateDisplay = (val) => {
  if (!val) return '—';
  const key = toDateKey(val);
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const [y, m, d] = key.split('-');
    return `${d}/${m}/${y}`;
  }
  return val;
};

/**
 * Resolves dashboard-specific received date timestamp from bill object
 */
export const getDashboardReceivedDate = (bill, dashboardKey) => {
  if (!bill) return '';
  const key = String(dashboardKey || '').toUpperCase().trim();

  if (key.includes('SO-1') || key === 'SO1' || key === 'STOCK-1') {
    return bill.stock1ReceivedAt || bill.stockReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key.includes('SO-2') || key === 'SO2' || key === 'STOCK-2') {
    return bill.stock2ReceivedAt || bill.stockReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key.includes('SO-3') || key === 'SO3' || key === 'STOCK-3') {
    return bill.stock3ReceivedAt || bill.stockReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key.includes('SO-4') || key === 'SO4' || key === 'STOCK-4') {
    return bill.stock4ReceivedAt || bill.stockReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key.includes('SO-5') || key === 'SO5' || key === 'STOCK-5') {
    return bill.stock5ReceivedAt || bill.stockReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key === 'RC' || key.includes('RECORD')) {
    return bill.recordClerkReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key === 'A1' || key === 'B1') {
    return bill.b1ReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key === 'A2' || key === 'B2') {
    return bill.b2ReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key === 'A3' || key === 'B3') {
    return bill.b3ReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key === 'A4' || key === 'CMCHIS') {
    return bill.cmchisReceivedAt || bill.receivedDate || bill.createdAt || '';
  }
  if (key.includes('BILL_SECTION') || key.includes('BSO') || key.includes('ROUTE2')) {
    return bill.billSectionOfficerReceivedAt || bill.receivedDate || bill.createdAt || '';
  }

  // Generic fallback if none matched
  return bill.receivedDate || bill.createdAt || '';
};

/**
 * Strict 3-tier sort:
 * 1. Received Date (Ascending)
 * 2. Company Name (Ascending A-Z)
 * 3. Invoice Number (Ascending)
 */
export const sortReceivedBills = (bills, dashboardKey) => {
  return [...bills].sort((a, b) => {
    // 1. Received Date Ascending
    const dateA = toDateKey(getDashboardReceivedDate(a, dashboardKey));
    const dateB = toDateKey(getDashboardReceivedDate(b, dashboardKey));
    if (dateA && dateB) {
      const cmpDate = dateA.localeCompare(dateB);
      if (cmpDate !== 0) return cmpDate;
    } else if (dateA && !dateB) return -1;
    else if (!dateA && dateB) return 1;

    // 2. Company Name Ascending (A to Z)
    const compA = (a.companyNameAndAddress || a.companyName || '').trim();
    const compB = (b.companyNameAndAddress || b.companyName || '').trim();
    const cmpComp = compA.localeCompare(compB, undefined, { sensitivity: 'base', numeric: true });
    if (cmpComp !== 0) return cmpComp;

    // 3. Invoice Number Ascending
    const invA = parseInt(String(a.invoiceNo || '').replace(/\D+/g, '') || '0', 10);
    const invB = parseInt(String(b.invoiceNo || '').replace(/\D+/g, '') || '0', 10);
    if (invA !== invB) return invA - invB;
    return String(a.invoiceNo || '').localeCompare(String(b.invoiceNo || ''), undefined, { numeric: true });
  });
};

export default function ReceivedBillsSection({
  bills = [],
  dashboardKey = '',
  dashboardTitle = 'Dashboard',
  onFilteredBillsChange = null
}) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [showTable, setShowTable] = useState(false);

  // Extract unique sorted companies
  const companyOptions = useMemo(() => {
    const set = new Set();
    bills.forEach(b => {
      const comp = (b.companyNameAndAddress || b.companyName || '').trim();
      if (comp) set.add(comp);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }, [bills]);

  // Compute filtered & sorted bills
  const filteredAndSortedBills = useMemo(() => {
    let result = bills.filter(bill => {
      const recDate = toDateKey(getDashboardReceivedDate(bill, dashboardKey));
      if (fromDate && recDate && recDate < fromDate) return false;
      if (toDate && recDate && recDate > toDate) return false;
      if (selectedCompany) {
        const comp = (bill.companyNameAndAddress || bill.companyName || '').trim();
        if (comp !== selectedCompany) return false;
      }
      return true;
    });

    const sorted = sortReceivedBills(result, dashboardKey);
    if (onFilteredBillsChange) {
      onFilteredBillsChange(sorted);
    }
    return sorted;
  }, [bills, dashboardKey, fromDate, toDate, selectedCompany, onFilteredBillsChange]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalBills = filteredAndSortedBills.length;
    const uniqueComps = new Set(
      filteredAndSortedBills
        .map(b => (b.companyNameAndAddress || b.companyName || '').trim())
        .filter(Boolean)
    ).size;
    const totalAmount = filteredAndSortedBills.reduce((acc, b) => {
      const amt = parseFloat(b.amount || b.invoiceAmount || 0);
      return acc + (isNaN(amt) ? 0 : amt);
    }, 0);

    let dateRangeText = 'All Received Dates / அனைத்து தேதிகளும்';
    if (fromDate && toDate) {
      dateRangeText = `${formatDateDisplay(fromDate)} to ${formatDateDisplay(toDate)}`;
    } else if (fromDate) {
      dateRangeText = `From ${formatDateDisplay(fromDate)}`;
    } else if (toDate) {
      dateRangeText = `Up to ${formatDateDisplay(toDate)}`;
    }

    return {
      totalBills,
      uniqueCompanies: uniqueComps,
      totalAmount,
      dateRangeText
    };
  }, [filteredAndSortedBills, fromDate, toDate]);

  const handleApplyFilter = () => {
    setShowTable(true);
  };

  const handleClearFilter = () => {
    setFromDate('');
    setToDate('');
    setSelectedCompany('');
  };

  // Print function
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print the Received Bills report.');
      return;
    }

    const tableRowsHtml = filteredAndSortedBills.map((b, idx) => {
      const recDate = formatDateDisplay(getDashboardReceivedDate(b, dashboardKey));
      const comp = b.companyNameAndAddress || b.companyName || '—';
      const invNo = b.invoiceNo || '—';
      const invDate = formatDateDisplay(b.invoiceDate);
      const regNo = b.billRegisterNo || '—';
      const amt = Number(b.amount || b.invoiceAmount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      const dept = b.supplyTo || b.stockBookName || '—';

      return `
        <tr style="border-bottom: 1px solid #cbd5e1;">
          <td style="padding: 6px 8px; text-align: center; font-size: 11px;">${idx + 1}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold; color: #1e293b;">${recDate}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold; color: #0284c7;">${regNo}</td>
          <td style="padding: 6px 8px; text-align: left; font-size: 11px;">${comp}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold;">${invNo}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px;">${invDate}</td>
          <td style="padding: 6px 8px; text-align: left; font-size: 11px;">${dept}</td>
          <td style="padding: 6px 8px; text-align: right; font-size: 11px; font-weight: bold;">₹${amt}</td>
        </tr>
      `;
    }).join('');

    const formattedTotalAmount = summaryMetrics.totalAmount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Received Bills Report - ${dashboardTitle}</title>
          <style>
            @media print {
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              @page { size: A4 landscape; margin: 12mm; }
            }
            body {
              font-family: Arial, sans-serif;
              color: #1e293b;
              margin: 0;
              padding: 16px;
            }
            .header-box {
              text-align: center;
              border-bottom: 2px solid #0f172a;
              padding-bottom: 8px;
              margin-bottom: 12px;
            }
            .title-main {
              font-size: 18px;
              font-weight: 800;
              letter-spacing: 0.5px;
              color: #0f172a;
              margin: 0;
            }
            .title-sub {
              font-size: 14px;
              font-weight: 700;
              color: #0369a1;
              margin: 4px 0 2px 0;
            }
            .title-ta {
              font-size: 13px;
              font-weight: 600;
              color: #475569;
            }
            .info-grid {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 8px;
              background-color: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 6px;
              padding: 10px 14px;
              margin-bottom: 14px;
            }
            .info-item {
              font-size: 11px;
            }
            .info-label {
              font-weight: 700;
              color: #64748b;
              text-transform: uppercase;
              font-size: 10px;
            }
            .info-value {
              font-weight: 700;
              color: #0f172a;
              font-size: 12px;
              margin-top: 2px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 24px;
            }
            th {
              background-color: #0f172a;
              color: #ffffff;
              padding: 8px 6px;
              font-size: 11px;
              font-weight: 700;
              text-align: center;
              border: 1px solid #334155;
            }
            td {
              border: 1px solid #cbd5e1;
            }
            .total-row {
              background-color: #f1f5f9;
              font-weight: bold;
            }
            .footer-sigs {
              display: flex;
              justify-content: space-between;
              margin-top: 40px;
              padding: 0 20px;
            }
            .sig-box {
              text-align: center;
              font-size: 12px;
              font-weight: 600;
              border-top: 1px dashed #64748b;
              padding-top: 6px;
              width: 180px;
            }
          </style>
        </head>
        <body>
          <div class="header-box">
            <div class="title-main">GOVERNMENT HOSPITAL, VIRUDHACHALAM</div>
            <div class="title-sub">BILLING REGISTER – RECEIVED BILL REPORT (பெறப்பட்ட பில்கள் அறிக்கை)</div>
            <div class="title-ta">DASHBOARD: ${dashboardTitle.toUpperCase()}</div>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <div class="info-label">RECEIVED DATE / RANGE</div>
              <div class="info-value">${summaryMetrics.dateRangeText}</div>
            </div>
            <div class="info-item">
              <div class="info-label">TOTAL RECEIVED BILLS</div>
              <div class="info-value">${summaryMetrics.totalBills} Bills</div>
            </div>
            <div class="info-item">
              <div class="info-label">TOTAL COMPANIES</div>
              <div class="info-value">${summaryMetrics.uniqueCompanies} Companies</div>
            </div>
            <div class="info-item">
              <div class="info-label">TOTAL AMOUNT</div>
              <div class="info-value" style="color: #15803d;">₹ ${formattedTotalAmount}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 35px;">S.NO</th>
                <th style="width: 90px;">RECEIVED DATE<br><span style="font-size: 9px; font-weight: normal;">(பெறப்பட்ட தேதி)</span></th>
                <th style="width: 85px;">BILL REG NO</th>
                <th>COMPANY NAME & ADDRESS<br><span style="font-size: 9px; font-weight: normal;">(நிறுவனத்தின் பெயர்)</span></th>
                <th style="width: 85px;">INVOICE NO</th>
                <th style="width: 85px;">INVOICE DATE</th>
                <th style="width: 110px;">DEPARTMENT / HEAD</th>
                <th style="width: 110px;">AMOUNT (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml || '<tr><td colspan="8" style="text-align: center; padding: 20px;">No bills matching the selected filter criteria.</td></tr>'}
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td colspan="7" style="text-align: right; padding: 8px 12px; font-size: 12px;">TOTAL AMOUNT / மொத்த தொகை:</td>
                <td style="text-align: right; padding: 8px; font-size: 12px; color: #15803d;">₹ ${formattedTotalAmount}</td>
              </tr>
            </tfoot>
          </table>

          <div style="font-size: 10px; color: #64748b; margin-bottom: 24px;">
            * Report sorted strictly by: 1. Received Date (Ascending) &rarr; 2. Company Name (A-Z) &rarr; 3. Invoice Number (Ascending).
          </div>

          <div class="footer-sigs">
            <div class="sig-box">Prepared By (Staff)</div>
            <div class="sig-box">Verified By</div>
            <div class="sig-box">${dashboardTitle} Officer</div>
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const formattedTotalAmount = summaryMetrics.totalAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #bfdbfe',
        borderRadius: '12px',
        padding: '1.25rem',
        marginBottom: '1.5rem',
        boxShadow: '0 4px 12px -2px rgba(30, 58, 138, 0.08), 0 2px 6px -1px rgba(30, 58, 138, 0.04)'
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid #eff6ff',
          paddingBottom: '0.85rem',
          marginBottom: '1rem',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              backgroundColor: '#1e40af',
              color: '#ffffff',
              borderRadius: '8px',
              padding: '0.5rem 0.65rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 4px rgba(30, 64, 175, 0.2)'
            }}
          >
            <FileText size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: '1.15rem',
                  fontWeight: '800',
                  color: '#1e3a8a',
                  letterSpacing: '0.5px'
                }}
              >
                RECEIVED BILLS
              </h3>
              <span
                style={{
                  backgroundColor: '#dbeafe',
                  color: '#1e40af',
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  padding: '2px 8px',
                  borderRadius: '12px'
                }}
              >
                {dashboardTitle}
              </span>
            </div>
            <div
              style={{
                fontSize: '0.82rem',
                fontWeight: '600',
                color: '#2563eb',
                marginTop: '1px'
              }}
            >
              பெறப்பட்ட பில்கள் (Dashboard-Specific Filter & Print)
            </div>
          </div>
        </div>

        {/* Quick View Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setShowTable(prev => !prev)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              backgroundColor: showTable ? '#e0f2fe' : '#f1f5f9',
              color: showTable ? '#0369a1' : '#475569',
              border: `1px solid ${showTable ? '#7dd3fc' : '#cbd5e1'}`,
              borderRadius: '6px',
              padding: '0.4rem 0.75rem',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            {showTable ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            {showTable ? 'Hide Table View' : `View Filtered List (${filteredAndSortedBills.length})`}
          </button>
        </div>
      </div>

      {/* Filter Inputs Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '0.85rem',
          alignItems: 'flex-end',
          backgroundColor: '#f8fafc',
          padding: '1rem',
          borderRadius: '8px',
          border: '1px solid #e2e8f0'
        }}
      >
        {/* From Date */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.78rem',
              fontWeight: '700',
              color: '#475569',
              marginBottom: '0.3rem'
            }}
          >
            From Date (முதல் தேதி)
          </label>
          <div style={{ position: 'relative' }}>
            <input
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
              style={{
                width: '100%',
                padding: '0.45rem 0.6rem',
                fontSize: '0.85rem',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                backgroundColor: '#ffffff',
                color: '#1e293b',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>
        </div>

        {/* To Date */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.78rem',
              fontWeight: '700',
              color: '#475569',
              marginBottom: '0.3rem'
            }}
          >
            To Date (வரை தேதி)
          </label>
          <div style={{ position: 'relative' }}>
            <input
              type="date"
              value={toDate}
              onChange={e => setToDate(e.target.value)}
              style={{
                width: '100%',
                padding: '0.45rem 0.6rem',
                fontSize: '0.85rem',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                backgroundColor: '#ffffff',
                color: '#1e293b',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>
        </div>

        {/* Company Dropdown */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.78rem',
              fontWeight: '700',
              color: '#475569',
              marginBottom: '0.3rem'
            }}
          >
            Company Name (நிறுவனத்தின் பெயர்)
          </label>
          <select
            value={selectedCompany}
            onChange={e => setSelectedCompany(e.target.value)}
            style={{
              width: '100%',
              padding: '0.45rem 0.6rem',
              fontSize: '0.85rem',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              backgroundColor: '#ffffff',
              color: '#1e293b',
              outline: 'none',
              boxSizing: 'border-box'
            }}
          >
            <option value="">All Companies (அனைத்து நிறுவனங்கள்)</option>
            {companyOptions.map((c, i) => (
              <option key={i} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Buttons Action Group */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleApplyFilter}
            style={{
              flex: '1',
              minWidth: '100px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '0.5rem 0.85rem',
              fontSize: '0.82rem',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
            }}
          >
            <Filter size={15} />
            SEARCH / FILTER
          </button>

          <button
            type="button"
            onClick={handleClearFilter}
            disabled={!fromDate && !toDate && !selectedCompany}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.3rem',
              backgroundColor: '#f1f5f9',
              color: '#64748b',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              padding: '0.5rem 0.75rem',
              fontSize: '0.82rem',
              fontWeight: '600',
              cursor: (!fromDate && !toDate && !selectedCompany) ? 'not-allowed' : 'pointer',
              opacity: (!fromDate && !toDate && !selectedCompany) ? 0.6 : 1
            }}
          >
            <X size={15} />
            CLEAR
          </button>

          <button
            type="button"
            onClick={handlePrint}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              backgroundColor: '#059669',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '0.5rem 0.85rem',
              fontSize: '0.82rem',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
            }}
          >
            <Printer size={15} />
            PRINT FILTERED LIST
          </button>
        </div>
      </div>

      {/* Summary Metrics Banner */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
          marginTop: '1rem',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: '8px',
          padding: '0.85rem 1rem'
        }}
      >
        {/* Date Range */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{ color: '#2563eb' }}>
            <Calendar size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase' }}>
              RECEIVED DATE / RANGE
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e293b' }}>
              {summaryMetrics.dateRangeText}
            </div>
          </div>
        </div>

        {/* Total Bills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{ color: '#2563eb' }}>
            <Hash size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase' }}>
              TOTAL BILLS
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e293b' }}>
              {summaryMetrics.totalBills} Bills
            </div>
          </div>
        </div>

        {/* Total Companies */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{ color: '#2563eb' }}>
            <Building2 size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase' }}>
              TOTAL COMPANIES
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e293b' }}>
              {summaryMetrics.uniqueCompanies} Companies
            </div>
          </div>
        </div>

        {/* Total Amount */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{ color: '#16a34a' }}>
            <IndianRupee size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#15803d', textTransform: 'uppercase' }}>
              TOTAL AMOUNT
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#15803d' }}>
              ₹ {formattedTotalAmount}
            </div>
          </div>
        </div>
      </div>

      {/* Sorting Rule Indicator */}
      <div
        style={{
          marginTop: '0.5rem',
          fontSize: '0.73rem',
          color: '#64748b',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem'
        }}
      >
        <span style={{ fontWeight: '700', color: '#475569' }}>Sorting Priority:</span>
        <span>1. Received Date (Ascending) &rarr; 2. Company Name (A-Z) &rarr; 3. Invoice Number (Ascending)</span>
      </div>

      {/* Expandable Filtered Bills Table */}
      {showTable && (
        <div
          style={{
            marginTop: '1rem',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              padding: '0.6rem 0.85rem',
              backgroundColor: '#f1f5f9',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#334155' }}>
              FILTERED BILLS LIST ({filteredAndSortedBills.length} records)
            </span>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              Showing bills in exact sorted order
            </span>
          </div>

          <div style={{ overflowX: 'auto', maxHeight: '420px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '0.6rem 0.5rem', textAlign: 'center', color: '#475569' }}>#</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'center', color: '#1e40af', fontWeight: '700' }}>
                    Received Date
                  </th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'center', color: '#475569' }}>Bill Reg No</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'left', color: '#475569' }}>Company Name</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'center', color: '#475569' }}>Invoice No</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'center', color: '#475569' }}>Invoice Date</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'right', color: '#475569' }}>Amount (₹)</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'left', color: '#475569' }}>Dept / Supply</th>
                  <th style={{ padding: '0.6rem 0.6rem', textAlign: 'center', color: '#475569' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedBills.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>
                      No bills match the selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedBills.map((b, idx) => {
                    const recDate = formatDateDisplay(getDashboardReceivedDate(b, dashboardKey));
                    const comp = b.companyNameAndAddress || b.companyName || '—';
                    const invNo = b.invoiceNo || '—';
                    const invDate = formatDateDisplay(b.invoiceDate);
                    const regNo = b.billRegisterNo || '—';
                    const amt = Number(b.amount || b.invoiceAmount || 0).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    });
                    const dept = b.supplyTo || b.stockBookName || '—';
                    const status = b.status || b.pendingPaid || '—';

                    return (
                      <tr
                        key={b.id || idx}
                        style={{
                          borderBottom: '1px solid #f1f5f9',
                          backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfd'
                        }}
                      >
                        <td style={{ padding: '0.5rem', textAlign: 'center', color: '#94a3b8' }}>{idx + 1}</td>
                        <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: '700', color: '#1e40af' }}>
                          {recDate}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: '600', color: '#0284c7' }}>
                          {regNo}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'left', fontWeight: '500', maxWidth: '240px' }}>
                          {comp}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: '700' }}>
                          {invNo}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'center', color: '#475569' }}>
                          {invDate}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'right', fontWeight: '700', color: '#0f766e' }}>
                          ₹ {amt}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'left', color: '#64748b', fontSize: '0.76rem' }}>
                          {dept}
                        </td>
                        <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                          <span
                            style={{
                              backgroundColor: '#e2e8f0',
                              color: '#334155',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '0.72rem',
                              fontWeight: '600'
                            }}
                          >
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
