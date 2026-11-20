import React, { useState, useMemo } from 'react';
import { Filter, X, Printer, FileText, Download, FileSpreadsheet } from 'lucide-react';
import { formatCompanyName, calculateNoOfDays, exportStandardBillsToExcel } from '../../utils/billExportUtils';

/**
 * Normalizes any date string or ISO timestamp into YYYY-MM-DD
 */
export const toDateKey = (val) => {
  if (!val) return '';
  if (Array.isArray(val) && val.length >= 3) {
    const y = String(val[0]).padStart(4, '0');
    const m = String(val[1]).padStart(2, '0');
    const d = String(val[2]).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(val).trim();
  if (!s || s.toUpperCase() === 'NIL' || s.toUpperCase() === 'NULL' || s === '—') return '';
  const datePart = s.split(/[T\s]/)[0];
  const ymd = datePart.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }
  const ddmmyyyy = datePart.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0');
    const month = ddmmyyyy[2].padStart(2, '0');
    const year = ddmmyyyy[3];
    return `${year}-${month}-${day}`;
  }
  return datePart.substring(0, 10);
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
  if (key === 'A1' || key === 'B1' || key.includes('ASSISTANT-1') || key.includes('ASSISTANT_1') || key === 'ASST' || key === 'ASSISTANT') {
    return bill.b1ReceivedAt || bill.a1Date || bill.assistant1ReceivedAt || bill.assistantRdDate || bill.forwardedAt || bill.updatedAt || bill.receivedDate || bill.createdAt || '';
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

  return bill.receivedDate || bill.createdAt || '';
};

/**
 * Strict sort by maximum Pending Days (Descending): 365 -> 244 -> 200 -> 100 days
 * Consistent across Dashboard, PDF, and Excel.
 */
export const sortReceivedBills = (bills, dashboardKey) => {
  return [...bills].sort((a, b) => {
    // 1. Pending Days Descending (Highest days first)
    const daysA = calculateNoOfDays(a);
    const daysB = calculateNoOfDays(b);
    if (daysB !== daysA) return daysB - daysA;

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
  onFilteredBillsChange = null,
  hidePrintButton = false
}) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [brFromDate, setBrFromDate] = useState('');
  const [brToDate, setBrToDate] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [isFilterActive, setIsFilterActive] = useState(false);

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
      // 1. Dashboard Received Date
      const recDate = toDateKey(getDashboardReceivedDate(bill, dashboardKey));
      if (fromDate && recDate && recDate < fromDate) return false;
      if (toDate && recDate && recDate > toDate) return false;

      // 2. BR Date (Bill Register Date) Filter
      const brDate = toDateKey(bill.billRegisterDate || bill.receivedDate || bill.entryDate);
      if (brFromDate && brDate && brDate < brFromDate) return false;
      if (brToDate && brDate && brDate > brToDate) return false;

      // 3. Company
      if (selectedCompany) {
        const comp = (bill.companyNameAndAddress || bill.companyName || '').trim();
        if (comp !== selectedCompany) return false;
      }
      return true;
    });

    return sortReceivedBills(result, dashboardKey);
  }, [bills, dashboardKey, fromDate, toDate, brFromDate, brToDate, selectedCompany]);

  const totalAmount = useMemo(() => {
    return filteredAndSortedBills.reduce((acc, b) => {
      const amt = parseFloat(b.amount || b.invoiceAmount || 0);
      return acc + (isNaN(amt) ? 0 : amt);
    }, 0);
  }, [filteredAndSortedBills]);

  const formattedTotalAmount = totalAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const handleApplyFilter = () => {
    setIsFilterActive(true);
    if (onFilteredBillsChange) {
      onFilteredBillsChange(filteredAndSortedBills);
    }
  };

  const handleClearFilter = () => {
    setFromDate('');
    setToDate('');
    setBrFromDate('');
    setBrToDate('');
    setSelectedCompany('');
    setIsFilterActive(false);
    if (onFilteredBillsChange) {
      onFilteredBillsChange(null);
    }
  };

  // Excel Download function
  const handleExportExcel = () => {
    const safeTitle = dashboardTitle.replace(/[^a-zA-Z0-9]/g, '_');
    const isStockOrRc = String(dashboardKey || dashboardTitle || '').toUpperCase().includes('STOCK') ||
                        String(dashboardKey || dashboardTitle || '').toUpperCase().includes('SO') ||
                        String(dashboardKey || dashboardTitle || '').toUpperCase().includes('RECORD') ||
                        String(dashboardKey || dashboardTitle || '').toUpperCase().includes('RC');
    exportStandardBillsToExcel(filteredAndSortedBills, `${safeTitle}_Received_Bills.xlsx`, "Received Bills", {
      hideSection: isStockOrRc,
      dashboardKey: dashboardKey
    });
  };

  // Print function
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print the Received Bills report.');
      return;
    }

    let dateRangeText = 'All Received Dates';
    if (fromDate && toDate) {
      dateRangeText = `${formatDateDisplay(fromDate)} to ${formatDateDisplay(toDate)}`;
    } else if (fromDate) {
      dateRangeText = `From ${formatDateDisplay(fromDate)}`;
    } else if (toDate) {
      dateRangeText = `Up to ${formatDateDisplay(toDate)}`;
    }

    const uniqueCompsCount = new Set(
      filteredAndSortedBills
        .map(b => (b.companyNameAndAddress || b.companyName || '').trim())
        .filter(Boolean)
    ).size;

    let cumulativeSum = 0;
    const tableRowsHtml = filteredAndSortedBills.map((b, idx) => {
      const recDate = formatDateDisplay(getDashboardReceivedDate(b, dashboardKey));
      const comp = formatCompanyName(b.companyNameAndAddress || b.companyName);
      const invNo = b.invoiceNo || '—';
      const invDate = formatDateDisplay(b.invoiceDate);
      const amtNum = parseFloat(b.amount || b.invoiceAmount || 0) || 0;
      cumulativeSum += amtNum;
      const noOfDays = calculateNoOfDays(b);
      const amtStr = amtNum.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      const runTotStr = cumulativeSum.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });

      return `
        <tr style="border-bottom: 1px solid #cbd5e1;">
          <td style="padding: 6px 8px; text-align: center; font-size: 11px;">${idx + 1}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold; color: #1e293b;">${recDate}</td>
          <td style="padding: 6px 8px; text-align: left; font-size: 11px; font-weight: 500;">${comp}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold;">${invNo}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px;">${invDate}</td>
          <td style="padding: 6px 8px; text-align: right; font-size: 11px; font-weight: bold;">₹${amtStr}</td>
          <td style="padding: 6px 8px; text-align: right; font-size: 11px; font-weight: bold; color: #1e3a8a;">₹${runTotStr}</td>
          <td style="padding: 6px 8px; text-align: center; font-size: 11px; font-weight: bold; color: #9f1239;">${noOfDays}</td>
        </tr>
      `;
    }).join('');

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
            .info-item { font-size: 11px; }
            .info-label { font-weight: 700; color: #64748b; text-transform: uppercase; font-size: 10px; }
            .info-value { font-weight: 700; color: #0f172a; font-size: 12px; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
            th { background-color: #0f172a; color: #ffffff; padding: 8px 6px; font-size: 11px; font-weight: 700; text-align: center; border: 1px solid #334155; }
            td { border: 1px solid #cbd5e1; }
            .total-row { background-color: #f1f5f9; font-weight: bold; }
            .footer-sigs { display: flex; justify-content: space-between; margin-top: 40px; padding: 0 20px; }
            .sig-box { text-align: center; font-size: 12px; font-weight: 600; border-top: 1px dashed #64748b; padding-top: 6px; width: 180px; }
          </style>
        </head>
        <body>
          <div class="header-box">
            <div class="title-main">GOVERNMENT HOSPITAL, VIRUDHACHALAM</div>
            <div class="title-sub">BILLING REGISTER – RECEIVED BILL REPORT</div>
            <div class="title-ta">DASHBOARD: ${dashboardTitle.toUpperCase()}</div>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <div class="info-label">RECEIVED DATE / RANGE</div>
              <div class="info-value">${dateRangeText}</div>
            </div>
            <div class="info-item">
              <div class="info-label">TOTAL RECEIVED BILLS</div>
              <div class="info-value">${filteredAndSortedBills.length} Bills</div>
            </div>
            <div class="info-item">
              <div class="info-label">TOTAL COMPANIES</div>
              <div class="info-value">${uniqueCompsCount} Companies</div>
            </div>
            <div class="info-item">
              <div class="info-label">TOTAL AMOUNT</div>
              <div class="info-value" style="color: #15803d;">₹ ${formattedTotalAmount}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 40px;">Sl.No</th>
                <th style="width: 95px;">Received Date</th>
                <th>Company Name (max 20 letters)</th>
                <th style="width: 90px;">Invoice No</th>
                <th style="width: 90px;">Invoice Date</th>
                <th style="width: 110px;">Amount</th>
                <th style="width: 120px;">Running Total</th>
                <th style="width: 80px;">No. of Days</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml || '<tr><td colspan="8" style="text-align: center; padding: 20px;">No bills matching the selected filter criteria.</td></tr>'}
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td colspan="5" style="text-align: right; padding: 8px 12px; font-size: 12px;">TOTAL:</td>
                <td style="text-align: right; padding: 8px; font-size: 12px; color: #15803d;">₹ ${formattedTotalAmount}</td>
                <td style="text-align: right; padding: 8px; font-size: 12px; color: #1e3a8a;">₹ ${formattedTotalAmount}</td>
                <td></td>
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

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1.5px solid #bfdbfe',
        borderRadius: '8px',
        padding: '0.45rem 0.75rem',
        marginBottom: '0.65rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.45rem'
      }}
    >
      {/* Left: Compact Badge & Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        <div
          style={{
            backgroundColor: '#1e40af',
            color: '#ffffff',
            borderRadius: '5px',
            padding: '0.22rem 0.38rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <FileText size={15} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: '800', color: '#1e3a8a', letterSpacing: '0.3px' }}>
            RECEIVED BILLS
          </span>
          <span
            style={{
              backgroundColor: '#dbeafe',
              color: '#1e40af',
              fontSize: '0.72rem',
              fontWeight: '700',
              padding: '1px 6px',
              borderRadius: '10px'
            }}
          >
            {dashboardTitle}
          </span>
        </div>
      </div>

      {/* Right / Inline Filter Controls: From Date, To Date, BR Date, Company, Filter, Clear, Print */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
        {/* BR Date Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', backgroundColor: '#fdf2f8', padding: '0.12rem 0.4rem', borderRadius: '4px', border: '1px solid #fbcfe8' }}>
          <label style={{ fontSize: '0.74rem', fontWeight: '800', color: '#9d174d' }}>BR Date:</label>
          <input
            type="date"
            value={brFromDate}
            onChange={e => {
              setBrFromDate(e.target.value);
              if (!brToDate) setBrToDate(e.target.value);
            }}
            title="Filter by Bill Register Date (From)"
            style={{
              padding: '0.22rem 0.35rem',
              fontSize: '0.76rem',
              border: '1px solid #f472b6',
              borderRadius: '4px',
              outline: 'none',
              backgroundColor: '#ffffff'
            }}
          />
          {brFromDate && (
            <>
              <span style={{ fontSize: '0.72rem', color: '#9d174d', fontWeight: '700' }}>-</span>
              <input
                type="date"
                value={brToDate}
                onChange={e => setBrToDate(e.target.value)}
                title="Filter by Bill Register Date (To)"
                style={{
                  padding: '0.22rem 0.35rem',
                  fontSize: '0.76rem',
                  border: '1px solid #f472b6',
                  borderRadius: '4px',
                  outline: 'none',
                  backgroundColor: '#ffffff'
                }}
              />
            </>
          )}
        </div>

        {/* Received Date From */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
          <label style={{ fontSize: '0.74rem', fontWeight: '700', color: '#475569' }}>From:</label>
          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            style={{
              padding: '0.25rem 0.4rem',
              fontSize: '0.76rem',
              border: '1px solid #cbd5e1',
              borderRadius: '4px',
              outline: 'none',
              backgroundColor: '#ffffff'
            }}
          />
        </div>

        {/* Received Date To */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
          <label style={{ fontSize: '0.74rem', fontWeight: '700', color: '#475569' }}>To:</label>
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            style={{
              padding: '0.25rem 0.4rem',
              fontSize: '0.76rem',
              border: '1px solid #cbd5e1',
              borderRadius: '4px',
              outline: 'none',
              backgroundColor: '#ffffff'
            }}
          />
        </div>

        {/* Company Dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
          <label style={{ fontSize: '0.74rem', fontWeight: '700', color: '#475569' }}>Company:</label>
          <select
            value={selectedCompany}
            onChange={e => setSelectedCompany(e.target.value)}
            style={{
              maxWidth: '160px',
              padding: '0.25rem 0.4rem',
              fontSize: '0.76rem',
              border: '1px solid #cbd5e1',
              borderRadius: '4px',
              outline: 'none',
              backgroundColor: '#ffffff'
            }}
          >
            <option value="">All Companies</option>
            {companyOptions.map((c, i) => (
              <option key={i} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* SEARCH / FILTER Button */}
        <button
          type="button"
          onClick={handleApplyFilter}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            backgroundColor: '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: '4px',
            padding: '0.3rem 0.6rem',
            fontSize: '0.76rem',
            fontWeight: '700',
            cursor: 'pointer'
          }}
        >
          <Filter size={12} />
          SEARCH / FILTER
        </button>

        {/* CLEAR Button */}
        <button
          type="button"
          onClick={handleClearFilter}
          disabled={!fromDate && !toDate && !selectedCompany && !isFilterActive}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.2rem',
            backgroundColor: '#f1f5f9',
            color: '#64748b',
            border: '1px solid #cbd5e1',
            borderRadius: '4px',
            padding: '0.3rem 0.5rem',
            fontSize: '0.76rem',
            fontWeight: '600',
            cursor: (!fromDate && !toDate && !selectedCompany && !isFilterActive) ? 'not-allowed' : 'pointer',
            opacity: (!fromDate && !toDate && !selectedCompany && !isFilterActive) ? 0.5 : 1
          }}
        >
          <X size={12} />
          CLEAR
        </button>

        {/* PRINT FILTERED LIST Button */}
        {!hidePrintButton && (
          <button
            type="button"
            onClick={handlePrint}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              backgroundColor: '#059669',
              color: '#ffffff',
              border: 'none',
              borderRadius: '4px',
              padding: '0.3rem 0.6rem',
              fontSize: '0.76rem',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <Printer size={12} />
            PRINT FILTERED LIST
          </button>
        )}

        {/* EXCEL DOWNLOAD Button */}
        <button
          type="button"
          onClick={handleExportExcel}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            backgroundColor: '#0284c7',
            color: '#ffffff',
            border: 'none',
            borderRadius: '4px',
            padding: '0.3rem 0.6rem',
            fontSize: '0.76rem',
            fontWeight: '700',
            cursor: 'pointer'
          }}
          title="Download Excel with exactly 8 columns and Running Total"
        >
          <Download size={12} />
          EXCEL DOWNLOAD
        </button>

        {/* Active Filter Indicator */}
        {isFilterActive && (
          <span
            style={{
              backgroundColor: '#ecfdf5',
              color: '#047857',
              border: '1px solid #a7f3d0',
              padding: '0.2rem 0.45rem',
              borderRadius: '4px',
              fontSize: '0.74rem',
              fontWeight: '700'
            }}
          >
            ✓ Filtered: {filteredAndSortedBills.length} Bills • ₹{formattedTotalAmount}
          </span>
        )}
      </div>
    </div>
  );
}
