import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  FileText, 
  Printer, 
  Download, 
  Search, 
  RefreshCw, 
  RotateCcw,
  IndianRupee, 
  Calendar, 
  CheckSquare,
  Square,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  AlertCircle
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import StrictDateInput, { toDisplayDDMMYYYY, toISODate } from './StrictDateInput';
import { resolveEntryType } from './CashBookEntryForm';
import './ListBoxReport.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const getTodayISO = () => new Date().toISOString().split('T')[0];

const getStartOfMonthISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
};

const MODES = [
  { id: 'CASH', label: 'Cash Entry', activeClass: 'active-cash', fieldLabel: 'Cash Receipt No.', allLabel: 'All Cash Receipts', colHeader: 'CR.No' },
  { id: 'CHEQUE', label: 'Cheque Entry', activeClass: 'active-cheque', fieldLabel: 'Cheque No.', allLabel: 'All Cheque Nos', colHeader: 'Ch.No' },
  { id: 'ONLINE', label: 'Online Transaction', activeClass: 'active-online', fieldLabel: 'Ref / UTR No.', allLabel: 'All Reference Numbers', colHeader: 'Ref / UTR No' },
  { id: 'DEPOSIT', label: 'Cash Deposit (To Bank)', activeClass: 'active-deposit', fieldLabel: 'Challan / Slip No.', allLabel: 'All Challan / Slip Nos', colHeader: 'Challan / Slip No' },
  { id: 'DUESHEET', label: 'Due Sheet Entry', activeClass: 'active-duesheet', fieldLabel: 'Due Sheet No.', allLabel: 'All Due Sheet Nos', colHeader: 'Due Sheet No' }
];

export default function ListBoxReportView() {
  const [selectedMode, setSelectedMode] = useState('CASH');
  const [selectedRefNumber, setSelectedRefNumber] = useState('ALL');
  const [startDate, setStartDate] = useState(getStartOfMonthISO());
  const [endDate, setEndDate] = useState(getTodayISO());
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Table interactive features
  const [tableSearch, setTableSearch] = useState('');
  const [selectedRowIds, setSelectedRowIds] = useState(new Set());
  const [sortField, setSortField] = useState('date'); // 'ref', 'date', 'particulars', 'amount'
  const [sortDirection, setSortDirection] = useState('desc'); // 'asc', 'desc'
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const currentModeInfo = useMemo(() => {
    return MODES.find(m => m.id === selectedMode) || MODES[0];
  }, [selectedMode]);

  // Extract reference number based on mode
  const getRefNumber = useCallback((tx, mode) => {
    if (!tx) return '-';
    if (mode === 'CASH') {
      return tx.receiptsBookNo || tx.voucherNo || (tx.id ? `CR-${String(tx.id).padStart(4, '0')}` : '-');
    }
    if (mode === 'CHEQUE') {
      return tx.chequeNo || tx.voucherNo || (tx.id ? `CHQ-${tx.id}` : '-');
    }
    if (mode === 'ONLINE') {
      return tx.refNo || tx.utrNo || tx.voucherNo || (tx.id ? `ONL-${tx.id}` : '-');
    }
    if (mode === 'DEPOSIT') {
      return tx.payInSlipNo || tx.chequeNo || tx.voucherNo || (tx.id ? `DEP-${tx.id}` : '-');
    }
    if (mode === 'DUESHEET') {
      return tx.dueSheetNo || tx.voucherNo || tx.referenceNumber || (tx.id ? `DS-${tx.id}` : '-');
    }
    return tx.voucherNo || tx.chequeNo || '-';
  }, []);

  // Extract amount
  const getAmount = useCallback((tx) => {
    if (!tx) return 0;
    const rec = Number(tx.receiptAmount) || 0;
    const exp = Number(tx.expenditureAmount) || 0;
    const direct = Number(tx.amount) || 0;
    if (rec > 0) return rec;
    if (exp > 0) return exp;
    return direct;
  }, []);

  // Fetch transactions from backend
  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const activeStart = toISODate(startDate) || getStartOfMonthISO();
      const activeEnd = toISODate(endDate) || getTodayISO();
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = {
        'Authorization': token ? `Bearer ${token}` : '',
        'Cache-Control': 'no-cache'
      };

      const [txRes, dueRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=${activeStart}&endDate=${activeEnd}&_t=${Date.now()}`, { headers }),
        selectedMode === 'DUESHEET'
          ? fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=${activeStart}&endDate=${activeEnd}&_t=${Date.now()}`, { headers })
          : Promise.resolve(null)
      ]);

      let allTx = [];
      if (txRes && txRes.ok) {
        const data = await txRes.json();
        if (Array.isArray(data)) allTx = data;
      }

      if (dueRes && dueRes.ok) {
        const dueData = await dueRes.json();
        if (Array.isArray(dueData)) {
          const mappedDue = dueData.map(d => ({
            id: d.id,
            autoNo: d.autoNo,
            voucherNo: d.dueSheetNo || (d.id ? `DS-${d.id}` : '-'),
            dueSheetNo: d.dueSheetNo,
            transactionDate: d.entryDate || d.date || activeStart,
            details: d.details || 'Due Sheet Expense',
            particulars: d.details || 'Due Sheet Expense',
            expenditureAmount: Number(d.expenditureAmount) || Number(d.amount) || 0,
            receiptAmount: Number(d.amountReceivedFrom) || 0,
            transactionMode: d.transferMode || 'BANK',
            isDueSheet: true,
            referenceNumber: d.referenceNumber || d.remarks || '-'
          }));
          allTx = [...allTx, ...mappedDue];
        }
      }

      setTransactions(allTx);
      setSelectedRowIds(new Set());
      setCurrentPage(1);
    } catch (err) {
      console.error('Error fetching transactions for List Box Report:', err);
      setErrorMsg('Failed to load transaction records. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, selectedMode]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // Mode change handler
  const handleModeChange = (newMode) => {
    setSelectedMode(newMode);
    setSelectedRefNumber('ALL');
    setSelectedRowIds(new Set());
    setCurrentPage(1);
  };

  // Distinct List Box reference numbers for the current mode & date range
  const distinctRefNumbers = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    const set = new Set();
    transactions.forEach(tx => {
      const mode = resolveEntryType(tx);
      if (mode === selectedMode) {
        const ref = getRefNumber(tx, selectedMode);
        if (ref && ref !== '-') {
          set.add(ref);
        }
      }
    });
    return Array.from(set).sort();
  }, [transactions, selectedMode, getRefNumber]);

  // Filtered dataset
  const filteredList = useMemo(() => {
    if (!Array.isArray(transactions)) return [];

    let list = transactions.filter(tx => {
      // 1. Filter by Mode
      const txMode = resolveEntryType(tx);
      if (selectedMode && txMode !== selectedMode) {
        return false;
      }

      const refNo = String(getRefNumber(tx, selectedMode));

      // 2. Filter by selected List Box reference number
      if (selectedRefNumber && selectedRefNumber !== 'ALL') {
        if (refNo !== selectedRefNumber) return false;
      }

      // 3. Filter by Table Search
      if (tableSearch.trim()) {
        const q = tableSearch.trim().toLowerCase();
        const vNo = String(tx.voucherNo || '').toLowerCase();
        const chq = String(tx.chequeNo || '').toLowerCase();
        const particulars = String(tx.details || tx.particulars || tx.ledger?.ledgerName || '').toLowerCase();
        const dt = toDisplayDDMMYYYY(tx.transactionDate || tx.date).toLowerCase();
        const amt = String(getAmount(tx));

        const match = refNo.toLowerCase().includes(q) ||
                      vNo.includes(q) ||
                      chq.includes(q) ||
                      particulars.includes(q) ||
                      dt.includes(q) ||
                      amt.includes(q);
        if (!match) return false;
      }

      return true;
    });

    // Sort list
    list.sort((a, b) => {
      let valA, valB;
      if (sortField === 'ref') {
        valA = String(getRefNumber(a, selectedMode)).toLowerCase();
        valB = String(getRefNumber(b, selectedMode)).toLowerCase();
      } else if (sortField === 'particulars') {
        valA = String(a.details || a.particulars || a.ledger?.ledgerName || '').toLowerCase();
        valB = String(b.details || b.particulars || b.ledger?.ledgerName || '').toLowerCase();
      } else if (sortField === 'amount') {
        valA = getAmount(a);
        valB = getAmount(b);
      } else {
        // Date sort
        valA = new Date(a.transactionDate || a.date || 0).getTime();
        valB = new Date(b.transactionDate || b.date || 0).getTime();
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [transactions, selectedMode, selectedRefNumber, tableSearch, sortField, sortDirection, getRefNumber, getAmount]);

  // Selected records (or all filtered if none checked)
  const activeRecords = useMemo(() => {
    if (selectedRowIds.size > 0) {
      return filteredList.filter(tx => selectedRowIds.has(tx.id || `${tx.voucherNo}-${tx.transactionDate}`));
    }
    return filteredList;
  }, [filteredList, selectedRowIds]);

  // Total Amount Calculation
  const totalAmount = useMemo(() => {
    return activeRecords.reduce((sum, tx) => sum + getAmount(tx), 0);
  }, [activeRecords, getAmount]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredList.length / (pageSize === 'ALL' ? (filteredList.length || 1) : pageSize)) || 1;
  const paginatedList = useMemo(() => {
    if (pageSize === 'ALL') return filteredList;
    const startIndex = (currentPage - 1) * pageSize;
    return filteredList.slice(startIndex, startIndex + pageSize);
  }, [filteredList, currentPage, pageSize]);

  // Select all toggle
  const handleToggleSelectAll = () => {
    if (selectedRowIds.size === filteredList.length && filteredList.length > 0) {
      setSelectedRowIds(new Set());
    } else {
      const allIds = new Set(filteredList.map(tx => tx.id || `${tx.voucherNo}-${tx.transactionDate}`));
      setSelectedRowIds(allIds);
    }
  };

  const handleToggleRow = (id) => {
    const next = new Set(selectedRowIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedRowIds(next);
  };

  // Sort handler
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Clear filters
  const handleClearFilters = () => {
    setSelectedRefNumber('ALL');
    setTableSearch('');
    setStartDate(getStartOfMonthISO());
    setEndDate(getTodayISO());
    setSelectedRowIds(new Set());
    setCurrentPage(1);
  };

  // Export to PDF with exact user requested header & format
  const handleExportPDF = () => {
    const doc = new jsPDF('p', 'mm', 'a4');
    const startDMY = toDisplayDDMMYYYY(startDate);
    const endDMY = toDisplayDDMMYYYY(endDate);

    // Exact Header specified in prompt
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 13, { align: 'center' });

    doc.setFontSize(10);
    doc.text('CUDDALORE DISTRICT', 105, 18, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text('CASH / CHEQUE TRANSACTION REPORT', 105, 25, { align: 'center' });

    // Mode & Period lines
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Mode: ${currentModeInfo.label}`, 14, 32);
    doc.text(`Period: ${startDMY} to ${endDMY}`, 105, 32, { align: 'center' });
    doc.text(`Records: ${activeRecords.length}${selectedRowIds.size > 0 ? ' (Selected)' : ''}`, 196, 32, { align: 'right' });

    if (selectedRefNumber !== 'ALL') {
      doc.text(`Filter (${currentModeInfo.fieldLabel}): ${selectedRefNumber}`, 14, 37);
    }

    const startY = selectedRefNumber !== 'ALL' ? 40 : 35;

    const tableBody = activeRecords.map((tx, idx) => {
      const refNo = getRefNumber(tx, selectedMode);
      const dt = toDisplayDDMMYYYY(tx.transactionDate || tx.date);
      const particulars = tx.details || tx.particulars || tx.ledger?.ledgerName || '-';
      const amt = Number(getAmount(tx)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return [idx + 1, refNo, dt, particulars, amt];
    });

    const totalFormatted = Number(totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    autoTable(doc, {
      startY: startY,
      head: [['Sl.No', 'CR.No / Ch.No', 'Date', 'Particulars', 'Amount (INR)']],
      body: tableBody,
      foot: [['', 'TOTAL', '', `${activeRecords.length} Entries`, totalFormatted]],
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
        halign: 'center'
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9.5
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 16 },
        1: { halign: 'center', cellWidth: 36, fontStyle: 'bold' },
        2: { halign: 'center', cellWidth: 26 },
        3: { halign: 'left' },
        4: { halign: 'right', cellWidth: 34, fontStyle: 'bold' }
      },
      styles: {
        fontSize: 8.5,
        cellPadding: 2.2
      },
      didDrawPage: (data) => {
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        const str = `Page ${doc.internal.getNumberOfPages()}`;
        doc.text(str, doc.internal.pageSize.width - 20, doc.internal.pageSize.height - 8);
      }
    });

    // Ending Total Amount summary
    const finalY = doc.lastAutoTable.finalY + 8;
    if (finalY < 275) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(`TOTAL AMOUNT: Rs. ${totalFormatted}`, 196, finalY, { align: 'right' });
    }

    const filename = `Transaction_Report_${currentModeInfo.label.replace(/\s+/g, '_')}_${startDMY}_to_${endDMY}.pdf`;
    doc.save(filename);
  };

  // Export to Excel
  const handleExportExcel = () => {
    const startDMY = toDisplayDDMMYYYY(startDate);
    const endDMY = toDisplayDDMMYYYY(endDate);

    const rows = activeRecords.map((tx, idx) => ({
      'Sl.No': idx + 1,
      'CR.No / Ch.No': getRefNumber(tx, selectedMode),
      'Date': toDisplayDDMMYYYY(tx.transactionDate || tx.date),
      'Particulars': tx.details || tx.particulars || tx.ledger?.ledgerName || '-',
      'Amount (₹)': getAmount(tx)
    }));

    rows.push({
      'Sl.No': '',
      'CR.No / Ch.No': 'TOTAL',
      'Date': '',
      'Particulars': `${activeRecords.length} Entries`,
      'Amount (₹)': totalAmount
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'ListBoxReport');
    XLSX.writeFile(workbook, `Transaction_Report_${currentModeInfo.label.replace(/\s+/g, '_')}_${startDMY}_to_${endDMY}.xlsx`);
  };

  return (
    <div className="list-box-report-container">
      {/* 1. Header Card */}
      <div className="lbr-header-card">
        <div className="lbr-title-row">
          <div className="lbr-title-left">
            <div className="lbr-icon-badge">
              <ClipboardList size={24} />
            </div>
            <div>
              <h2 className="lbr-main-title">List Box Report</h2>
              <p className="lbr-sub-title">Cash, Cheque, Online, Deposit & Due Sheet Sequential Searchable Register</p>
            </div>
          </div>
        </div>

        {/* 1. Select Mode (Radio Buttons as requested in Section 1) */}
        <div className="lbr-mode-selector-wrap">
          <span className="lbr-mode-label">Select Mode:</span>
          <div className="lbr-mode-pills">
            {MODES.map((m) => {
              const isActive = selectedMode === m.id;
              return (
                <label 
                  key={m.id} 
                  className={`lbr-mode-pill ${isActive ? m.activeClass : ''}`}
                  onClick={() => handleModeChange(m.id)}
                >
                  <input 
                    type="radio" 
                    name="lbrMode" 
                    checked={isActive} 
                    onChange={() => handleModeChange(m.id)} 
                  />
                  <span>{m.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 2. Search / Filter பகுதி (Section 2 & 6: List Box Dropdown + StrictDateInput) */}
        <div className="lbr-filter-grid">
          {/* Dynamic List Box / Searchable Dropdown */}
          <div className="lbr-filter-col">
            <label className="lbr-filter-label">
              <Search size={14} color="#2563eb" />
              {currentModeInfo.fieldLabel} (List Box)
            </label>
            <select
              className="lbr-select-input"
              value={selectedRefNumber}
              onChange={(e) => {
                setSelectedRefNumber(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">-- {currentModeInfo.allLabel} ({distinctRefNumbers.length}) --</option>
              {distinctRefNumbers.map((ref) => (
                <option key={ref} value={ref}>
                  {ref}
                </option>
              ))}
            </select>
          </div>

          {/* From Date (DD/MM/YYYY) */}
          <div className="lbr-filter-col">
            <label className="lbr-filter-label">
              <Calendar size={14} color="#2563eb" />
              From Date (DD/MM/YYYY)
            </label>
            <StrictDateInput 
              name="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="lbr-text-input"
              style={{ width: '100%' }}
            />
          </div>

          {/* To Date (DD/MM/YYYY) */}
          <div className="lbr-filter-col">
            <label className="lbr-filter-label">
              <Calendar size={14} color="#2563eb" />
              To Date (DD/MM/YYYY)
            </label>
            <StrictDateInput 
              name="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="lbr-text-input"
              style={{ width: '100%' }}
            />
          </div>

          {/* RUN Button */}
          <div className="lbr-filter-col">
            <button 
              type="button"
              className="lbr-btn-run"
              onClick={fetchTransactions}
              disabled={loading}
              title="Execute Report"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              RUN
            </button>
          </div>

          {/* Clear Filter Button */}
          <div className="lbr-filter-col">
            <button 
              type="button"
              className="lbr-btn-clear"
              onClick={handleClearFilters}
              title="Reset all filters"
            >
              <RotateCcw size={15} />
              Clear
            </button>
          </div>
        </div>

        {/* 3. Action Toolbar (Report need pdf, Excel, Print, Live Search, Selection) */}
        <div className="lbr-actions-bar">
          <div className="lbr-actions-left">
            <button 
              type="button" 
              className="lbr-btn-pdf" 
              onClick={handleExportPDF}
              disabled={activeRecords.length === 0}
              title="Download official PDF report"
            >
              <Download size={16} />
              Report need pdf
            </button>

            <button 
              type="button" 
              className="lbr-btn-excel" 
              onClick={handleExportExcel}
              disabled={activeRecords.length === 0}
              title="Download Excel spreadsheet"
            >
              <Download size={16} />
              Excel
            </button>

            <button 
              type="button" 
              className="lbr-btn-print" 
              onClick={() => window.print()}
              disabled={activeRecords.length === 0}
              title="Print Table"
            >
              <Printer size={16} />
              Print
            </button>

            {/* Quick Live Table Search */}
            <div className="lbr-table-search-wrap">
              <Search size={15} className="lbr-search-icon" />
              <input 
                type="text"
                className="lbr-table-search-input"
                placeholder="🔍 Search in table..."
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          {/* Metrics summary */}
          <div className="lbr-metrics-badge">
            {selectedRowIds.size > 0 && (
              <span className="lbr-selected-pill">
                {selectedRowIds.size} Selected
              </span>
            )}
            <span>Records: <strong>{activeRecords.length}</strong> / {filteredList.length}</span>
            <span>TOTAL: <strong className="amount-chip">{formatINR(totalAmount)}</strong></span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div style={{ 
          backgroundColor: '#fee2e2', 
          color: '#b91c1c', 
          padding: '12px 16px', 
          borderRadius: '8px', 
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          border: '1px solid #fecaca',
          fontWeight: '600'
        }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* 4. List Box / Table Report (Sl.No, CR.No / Ch.No, Date, Particulars, Amount (₹)) */}
      <div className="lbr-table-card">
        {loading ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
            <RefreshCw size={28} className="animate-spin" style={{ margin: '0 auto 12px auto', color: '#2563eb' }} />
            <div style={{ fontWeight: '700', fontSize: '1rem', color: '#1e293b' }}>Loading records...</div>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="lbr-empty-state">
            <ClipboardList size={40} style={{ opacity: 0.4, margin: '0 auto 10px auto' }} />
            <h3>No Records Found</h3>
            <p>No transactions match the selected criteria for {currentModeInfo.label}.</p>
          </div>
        ) : (
          <>
            <table className="lbr-table">
              <thead>
                <tr>
                  <th className="lbr-col-checkbox">
                    <input 
                      type="checkbox"
                      checked={selectedRowIds.size === filteredList.length && filteredList.length > 0}
                      onChange={handleToggleSelectAll}
                      title="Select All"
                    />
                  </th>
                  <th className="lbr-col-slno">Sl.No</th>
                  <th className="lbr-col-refno sortable" onClick={() => handleSort('ref')}>
                    <span className="lbr-th-content">
                      {currentModeInfo.colHeader}
                      {sortField === 'ref' ? (sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={13} style={{ opacity: 0.4 }} />}
                    </span>
                  </th>
                  <th className="lbr-col-date sortable" onClick={() => handleSort('date')}>
                    <span className="lbr-th-content">
                      Date
                      {sortField === 'date' ? (sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={13} style={{ opacity: 0.4 }} />}
                    </span>
                  </th>
                  <th className="lbr-col-particulars sortable" onClick={() => handleSort('particulars')}>
                    <span className="lbr-th-content">
                      Particulars
                      {sortField === 'particulars' ? (sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={13} style={{ opacity: 0.4 }} />}
                    </span>
                  </th>
                  <th className="lbr-col-amount sortable" onClick={() => handleSort('amount')}>
                    <span className="lbr-th-content" style={{ justifyContent: 'flex-end', width: '100%' }}>
                      Amount (₹)
                      {sortField === 'amount' ? (sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={13} style={{ opacity: 0.4 }} />}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedList.map((tx, idx) => {
                  const rowId = tx.id || `${tx.voucherNo}-${tx.transactionDate}`;
                  const isChecked = selectedRowIds.has(rowId);
                  const actualSlNo = (currentPage - 1) * (pageSize === 'ALL' ? 0 : pageSize) + idx + 1;
                  const refNo = getRefNumber(tx, selectedMode);
                  const dt = toDisplayDDMMYYYY(tx.transactionDate || tx.date);
                  const particulars = tx.details || tx.particulars || tx.ledger?.ledgerName || '-';
                  const amt = getAmount(tx);

                  return (
                    <tr 
                      key={rowId} 
                      className={isChecked ? 'row-selected' : ''}
                      onClick={() => handleToggleRow(rowId)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="lbr-col-checkbox" onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleRow(rowId)}
                        />
                      </td>
                      <td className="lbr-col-slno">{actualSlNo}</td>
                      <td className="lbr-col-refno">
                        <span style={{ 
                          padding: '3px 8px', 
                          backgroundColor: '#eff6ff', 
                          border: '1px solid #bfdbfe', 
                          borderRadius: '6px' 
                        }}>
                          {refNo}
                        </span>
                      </td>
                      <td className="lbr-col-date">{dt}</td>
                      <td className="lbr-col-particulars">{particulars}</td>
                      <td className="lbr-col-amount">{formatINR(amt)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5} style={{ textAlign: 'right', fontWeight: '800' }}>
                    TOTAL {selectedRowIds.size > 0 ? `(${selectedRowIds.size} Selected)` : ''}:
                  </td>
                  <td className="lbr-col-amount" style={{ fontSize: '1.15rem', color: '#059669', fontWeight: '800' }}>
                    {formatINR(totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* 5. Pagination Bar (50 records per page as requested in Section 4) */}
            <div className="lbr-pagination-bar">
              <div className="lbr-pagination-info">
                Showing {filteredList.length === 0 ? 0 : (currentPage - 1) * (pageSize === 'ALL' ? filteredList.length : pageSize) + 1} to {Math.min(currentPage * (pageSize === 'ALL' ? filteredList.length : pageSize), filteredList.length)} of {filteredList.length} records
              </div>

              <div className="lbr-pagination-controls">
                <label style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600', marginRight: '6px' }}>
                  Per page:
                </label>
                <select 
                  className="lbr-page-size-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value="ALL">All</option>
                </select>

                <button 
                  type="button"
                  className="lbr-page-btn"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  title="Previous Page"
                >
                  <ChevronLeft size={16} />
                </button>

                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pNum;
                  if (totalPages <= 5) {
                    pNum = i + 1;
                  } else if (currentPage <= 3) {
                    pNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pNum = totalPages - 4 + i;
                  } else {
                    pNum = currentPage - 2 + i;
                  }
                  return (
                    <button
                      key={pNum}
                      type="button"
                      className={`lbr-page-btn ${currentPage === pNum ? 'active' : ''}`}
                      onClick={() => setCurrentPage(pNum)}
                    >
                      {pNum}
                    </button>
                  );
                })}

                <button 
                  type="button"
                  className="lbr-page-btn"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  title="Next Page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
