import React, { useState, useMemo } from 'react';
import { Filter, X, Printer, FileText, Download, FileSpreadsheet } from 'lucide-react';
import { formatCompanyName, calculateNoOfDays, exportStandardBillsToExcel, exportStandardBillsToPDF } from '../../utils/billExportUtils';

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

  // Print function (A4 Portrait, Arial 15, Supplier-wise Grouping)
  const handlePrint = () => {
    const safeTitle = dashboardTitle.replace(/[^a-zA-Z0-9]/g, '_');
    exportStandardBillsToPDF(
      filteredAndSortedBills,
      `${dashboardTitle} — Filtered Bills Report`,
      `${safeTitle}_Filtered_Bills.pdf`,
      { dashboardKey }
    );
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
