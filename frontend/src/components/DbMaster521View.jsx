import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Database, Clock, Search, Download, ShieldCheck, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { getDbMasterRecords, reconcileDbMasterFromPostgres, deleteFromDbMaster } from '../utils/dbMasterStore';
import QuickDeleteModal from './QuickDeleteModal';

export default function DbMaster521View({ hideInnerBanner = false, onHeaderStatsChange = null }) {
  const [records, setRecords] = useState(() => getDbMasterRecords());
  const [searchTerm, setSearchTerm] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL'); // 'ALL' | 'FORW_PENDING' | 'FORWARDED' | 'PENDING'
  const [selectedRowKeys, setSelectedRowKeys] = useState(() => new Set());
  const [deleteTargetRows, setDeleteTargetRows] = useState(null); // array of rows to delete
  const [isDeletingRow, setIsDeletingRow] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState(null); // { type: 'success' | 'error', text: string }
  const [showQuickDeleteModal, setShowQuickDeleteModal] = useState(false);

  const getRowKey = (r) =>
    `${String(r?.billRegisterNo || '').trim().toUpperCase()}__${String(r?.invoiceNo || '').trim().toUpperCase()}`;

  const reloadRecords = useCallback(() => {
    setRecords(getDbMasterRecords());
  }, []);

  const syncFromPostgres = useCallback(async () => {
    try {
      const res = await fetch(`/api/bills-workflow-sync?_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data) return;
      const a1Arr = Array.isArray(data.a1Bills) ? data.a1Bills : [];
      const a4Arr = Array.isArray(data.a4Bills) ? data.a4Bills : [];
      const a1PaidArr = Array.isArray(data.a1PaidBills) ? data.a1PaidBills : [];
      const a4PaidArr = Array.isArray(data.a4PaidBills) ? data.a4PaidBills : [];
      const pendingArr = Array.isArray(data.pendingBills) ? data.pendingBills : [];
      const allMasterArr = Array.isArray(data.allMasterBills) ? data.allMasterBills : [];

      const liveBills = [...a1Arr, ...a4Arr, ...a1PaidArr, ...a4PaidArr, ...pendingArr, ...allMasterArr];
      const a1Regs = new Set([...a1Arr, ...a1PaidArr].map(b => String(b?.billRegisterNo || '').trim().toUpperCase()).filter(Boolean));
      const a4Regs = new Set([...a4Arr, ...a4PaidArr].map(b => String(b?.billRegisterNo || '').trim().toUpperCase()).filter(Boolean));

      if (liveBills.length > 0) {
        const reconciled = reconcileDbMasterFromPostgres(liveBills, pendingArr, a1Regs, a4Regs, a1Arr, a4Arr);
        setRecords(reconciled);
      }
    } catch (e) {}
  }, []);

  useEffect(() => {
    reloadRecords();
    syncFromPostgres();
    const onCustom = () => reloadRecords();
    const onStorage = (ev) => {
      if (!ev || ev.key === 'ghvdm_db_master_auto_save_v1') reloadRecords();
    };
    window.addEventListener('ghvdm_db_master_updated', onCustom);
    window.addEventListener('storage', onStorage);
    let bc = null;
    let billsBc = null;
    try {
      bc = new BroadcastChannel('ghvdm_db_master_sync');
      bc.onmessage = () => reloadRecords();
    } catch (e) {}
    try {
      billsBc = new BroadcastChannel('hospital_bills_sync');
      billsBc.onmessage = (ev) => {
        if (ev?.data?.type === 'BILL_UPDATED' || ev?.data?.type === 'BILLS_CREATED' || ev?.data?.type === 'BILLS_DELETED') {
          reloadRecords();
          syncFromPostgres();
        }
      };
    } catch (e) {}
    return () => {
      window.removeEventListener('ghvdm_db_master_updated', onCustom);
      window.removeEventListener('storage', onStorage);
      try { if (bc) bc.close(); } catch (e) {}
      try { if (billsBc) billsBc.close(); } catch (e) {}
    };
  }, [reloadRecords, syncFromPostgres]);

  const isForwPending = (r) => {
    const sec = String(r?.assistantSection || '').trim().toLowerCase();
    return !sec || sec === 'pending' || sec === 'billing entry';
  };

  const summary = useMemo(() => {
    const all = records;
    const forwPend = all.filter((r) => isForwPending(r));
    const fwd = all.filter((r) => String(r.status || '').toLowerCase() === 'forwarded');
    const pend = all.filter((r) => String(r.status || '').toLowerCase() !== 'forwarded');
    return {
      totalCount: all.length,
      totalAmount: all.reduce((s, r) => s + (Number(r.invoiceAmount) || 0), 0),
      forwPendingCount: forwPend.length,
      forwPendingAmount: forwPend.reduce((s, r) => s + (Number(r.invoiceAmount) || 0), 0),
      forwardedCount: fwd.length,
      pendingCount: pend.length,
      pendingAmount: pend.reduce((s, r) => s + (Number(r.invoiceAmount) || 0), 0),
    };
  }, [records]);

  // Final Sorting Rule:
  // 1. Company Code-wise Grouping (alphabetical by Company Name, then Company Code)
  // 2. Inside each Company Group: No. of Days Pending DESC (highest pending days first)
  // 3. Tie-breaker: Invoice Number ASC (natural numeric ascending order)
  const sortedFilteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = records.filter((r) => {
      if (sectionFilter === 'FORW_PENDING' && !isForwPending(r)) return false;
      if (sectionFilter === 'FORWARDED' && String(r.status || '').toLowerCase() !== 'forwarded') return false;
      if (sectionFilter === 'PENDING' && String(r.status || '').toLowerCase() === 'forwarded') return false;
      if (!q) return true;
      return (
        String(r.slNo).includes(q) ||
        String(r.billRegisterNo || '').toLowerCase().includes(q) ||
        String(r.companyCode || '').toLowerCase().includes(q) ||
        String(r.companyName || '').toLowerCase().includes(q) ||
        String(r.invoiceNo || '').toLowerCase().includes(q) ||
        String(r.invoiceDate || '').toLowerCase().includes(q) ||
        String(r.assistantSection || '').toLowerCase().includes(q) ||
        String(r.status || '').toLowerCase().includes(q) ||
        String(r.forwardedDate || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      const compA = String(a.companyName || '').trim().toUpperCase();
      const compB = String(b.companyName || '').trim().toUpperCase();
      if (compA !== compB) return compA.localeCompare(compB);

      const codeA = String(a.companyCode || '').trim().toUpperCase();
      const codeB = String(b.companyCode || '').trim().toUpperCase();
      if (codeA !== codeB) return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });

      const daysA = Number(a.daysPending) || 0;
      const daysB = Number(b.daysPending) || 0;
      if (daysB !== daysA) return daysB - daysA; // Descending

      const invA = String(a.invoiceNo || '').trim();
      const invB = String(b.invoiceNo || '').trim();
      return invA.localeCompare(invB, undefined, { numeric: true, sensitivity: 'base' }); // Ascending
    });

    let running = 0;
    return sorted.map((r, idx) => {
      const amt = Number(r.invoiceAmount) || 0;
      running += amt;
      return {
        ...r,
        displaySlNo: idx + 1,
        displayRunningTotal: running,
      };
    });
  }, [records, searchTerm, sectionFilter]);

  const filteredRows = sortedFilteredRows;

  // Group counts for Company Code-wise group headers
  const companyGroupCounts = useMemo(() => {
    const map = new Map();
    for (const r of filteredRows) {
      const key = `${String(r.companyCode || '').trim().toUpperCase()}__${String(r.companyName || '').trim().toUpperCase()}`;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [filteredRows]);

  const filteredAmount = useMemo(
    () => filteredRows.reduce((s, r) => s + (Number(r.invoiceAmount) || 0), 0),
    [filteredRows]
  );

  const handleDownloadExcel = useCallback(() => {
    const exportData = filteredRows.map((r) => ({
      'Sl.No': r.displaySlNo,
      'Bill Register No': r.billRegisterNo,
      'Company Code': r.companyCode,
      'Company Name': r.companyName,
      'Invoice No': r.invoiceNo,
      'Invoice Date': r.invoiceDate,
      'Invoice Amount (₹)': r.invoiceAmount,
      'Running Total (₹)': r.displayRunningTotal,
      'No. of Days Pending': r.daysPending,
      'Portal / Section (Receive Portal)': isForwPending(r) ? 'Pending' : r.assistantSection,
      'Status': r.status,
      'Forwarded Date': r.forwardedDate || '—',
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DB_Master');
    XLSX.writeFile(wb, `DB_Master_${filteredRows.length}_Bills.xlsx`);
  }, [filteredRows]);

  useEffect(() => {
    if (typeof onHeaderStatsChange === 'function') {
      onHeaderStatsChange({
        totalCount: summary.totalCount,
        filteredCount: filteredRows.length,
        totalAmount: summary.totalAmount,
      });
    }
  }, [summary.totalCount, summary.totalAmount, filteredRows.length, onHeaderStatsChange]);

  useEffect(() => {
    const onExportTrigger = () => handleDownloadExcel();
    window.addEventListener('ghvdm_db_master_export_excel', onExportTrigger);
    return () => window.removeEventListener('ghvdm_db_master_export_excel', onExportTrigger);
  }, [handleDownloadExcel]);

  const allVisibleSelected = useMemo(
    () => filteredRows.length > 0 && filteredRows.every((r) => selectedRowKeys.has(getRowKey(r))),
    [filteredRows, selectedRowKeys]
  );

  const selectedRowsList = useMemo(
    () => filteredRows.filter((r) => selectedRowKeys.has(getRowKey(r))),
    [filteredRows, selectedRowKeys]
  );

  const toggleSelectAllVisible = () => {
    setSelectedRowKeys((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filteredRows.forEach((r) => next.delete(getRowKey(r)));
      } else {
        filteredRows.forEach((r) => next.add(getRowKey(r)));
      }
      return next;
    });
  };

  const toggleSelectSingleRow = (row) => {
    const k = getRowKey(row);
    setSelectedRowKeys((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  const handleConfirmDeleteRows = async () => {
    if (!Array.isArray(deleteTargetRows) || deleteTargetRows.length === 0 || isDeletingRow) return;
    setIsDeletingRow(true);
    setDeleteNotice(null);
    const rows = deleteTargetRows;
    try {
      // 1. Permanently delete from PostgreSQL (new_bill_details + a1 + a4 + idempotency) FIRST
      const regNos = rows.map((r) => r.billRegisterNo).filter(Boolean);
      const single = rows.length === 1 ? rows[0] : null;
      const res = await fetch('/api/bills-workflow-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_BILL_SYNC',
          regNos,
          companyCode: single?.companyCode || '',
          companyName: single?.companyName || '',
          invoiceNo: single?.invoiceNo || '',
          deletedBy: 'Billing Entry DB Master'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        setDeleteNotice({
          type: 'error',
          text: data?.message || 'Delete Failed! PostgreSQL database deletion could not be confirmed. Records were NOT removed.'
        });
        setDeleteTargetRows(null);
        return;
      }

      // 2. ONLY after PostgreSQL confirms permanent deletion, remove from DB MASTER & recalculate totals
      const { records: nextRecords } = deleteFromDbMaster(rows);
      setRecords(nextRecords);
      setSelectedRowKeys((prev) => {
        const next = new Set(prev);
        rows.forEach((r) => next.delete(getRowKey(r)));
        return next;
      });
      setDeleteTargetRows(null);

      // 3. Broadcast across Billing Entry, B1 Assistant, and CMCHIS dashboards
      try {
        localStorage.setItem('ghvdm_last_sql_mutation_ts', String(Date.now()));
        const billsBc = new BroadcastChannel('hospital_bills_sync');
        billsBc.postMessage({ type: 'BILLS_DELETED', regNos });
        billsBc.close();
        const syncBc = new BroadcastChannel('hospital_sync_channel');
        syncBc.postMessage({ type: 'BILLS_DELETED', regNos });
        syncBc.close();
      } catch (bcErr) {}

      setDeleteNotice({
        type: 'success',
        text:
          rows.length === 1
            ? `✅ Bill ${rows[0].billRegisterNo} (Invoice: ${rows[0].invoiceNo}) permanently deleted from PostgreSQL, DB MASTER, B1 & CMCHIS. Re-entry is now allowed.`
            : `✅ ${rows.length} Bills permanently deleted from PostgreSQL, DB MASTER, B1 & CMCHIS. Re-entry is now allowed.`
      });
    } catch (err) {
      setDeleteNotice({
        type: 'error',
        text: 'Network error while deleting from PostgreSQL. Records were NOT removed. Please retry.'
      });
      setDeleteTargetRows(null);
    } finally {
      setIsDeletingRow(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', height: '100%', padding: hideInnerBanner ? '0.45rem 0.65rem' : '0.85rem 1rem', backgroundColor: '#f1f5f9', overflowY: 'auto' }}>
      {deleteNotice && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.55rem 0.9rem',
            borderRadius: '0.5rem',
            backgroundColor: deleteNotice.type === 'success' ? '#dcfce7' : '#fee2e2',
            border: `1.5px solid ${deleteNotice.type === 'success' ? '#22c55e' : '#ef4444'}`,
            color: deleteNotice.type === 'success' ? '#14532d' : '#991b1b',
            fontWeight: '800',
            fontSize: '0.82rem'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {deleteNotice.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {deleteNotice.text}
          </span>
          <button
            type="button"
            onClick={() => setDeleteNotice(null)}
            style={{ border: 'none', background: 'transparent', fontWeight: '900', cursor: 'pointer', color: 'inherit', fontSize: '0.9rem' }}
          >
            ✕
          </button>
        </div>
      )}
      {/* Header Banner (Hidden when merged into unified single-row top header) */}
      {!hideInnerBanner && (
      <div style={{ background: 'linear-gradient(135deg, #0f294a 0%, #1d4ed8 100%)', color: '#ffffff', borderRadius: '0.75rem', padding: '0.85rem 1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: '0 4px 12px rgba(15, 41, 74, 0.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ position: 'relative', backgroundColor: 'rgba(255,255,255,0.16)', padding: '0.5rem', borderRadius: '0.55rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <Database size={24} color="#ffffff" />
            <Clock size={12} color="#0f294a" style={{ position: 'absolute', right: 3, bottom: 3, backgroundColor: '#ffffff', borderRadius: '50%' }} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#ffffff' }}>DB MASTER — Auto Save Registry ({summary.totalCount} Bills)</h2>
              <span style={{ fontSize: '0.68rem', fontWeight: '900', backgroundColor: '#16a34a', color: '#ffffff', padding: '0.15rem 0.55rem', borderRadius: '999px' }}>
                Auto Save • Status Synced
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#dbeafe', fontWeight: '600', marginTop: '0.15rem' }}>
              On Forward: Status → Forwarded (Never Deleted) • On Manual Delete from Active Table: Both Deleted
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadExcel}
          style={{ padding: '0.48rem 0.95rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', boxShadow: '0 2px 6px rgba(5, 150, 105, 0.35)' }}
        >
          <Download size={15} /> Download Excel ({filteredRows.length})
        </button>
      </div>
      )}

      {/* KPI Summary Cards (B1 & B4 cards permanently removed) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #0f294a', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL BILLS (DB MASTER)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0f172a' }}>{summary.totalCount}</div>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #2563eb', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL INVOICE AMOUNT</div>
          <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#1d4ed8' }}>₹{summary.totalAmount.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ backgroundColor: '#f5f3ff', border: '1px solid #c4b5fd', borderLeft: '4px solid #7c3aed', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#5b21b6' }}>FORW-PENDING (TO BE FORWARDED)</div>
          <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#6d28d9' }}>{summary.forwPendingCount} • ₹{summary.forwPendingAmount.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderLeft: '4px solid #ea580c', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#9a3412' }}>PENDING BILLS</div>
          <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#c2410c' }}>{summary.pendingCount} • ₹{summary.pendingAmount.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Search & Filter Bar (B1 & B4 filter buttons permanently removed) */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.55rem', padding: '0.5rem 0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Sl.No, Bill Register No, Company Code, Company Name, Invoice No, Status..."
            style={{ width: '100%', padding: '0.42rem 0.7rem 0.42rem 2rem', borderRadius: '0.4rem', border: '1.5px solid #cbd5e1', fontSize: '0.82rem' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `All (${summary.totalCount})` },
            { id: 'FORW_PENDING', label: `Forw-Pending (${summary.forwPendingCount})` },
            { id: 'FORWARDED', label: `Forwarded (${summary.forwardedCount})` },
            { id: 'PENDING', label: `Pending (${summary.pendingCount})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setSectionFilter(btn.id)}
              style={{
                padding: '0.32rem 0.65rem',
                borderRadius: '0.38rem',
                border: sectionFilter === btn.id ? 'none' : '1px solid #cbd5e1',
                backgroundColor: sectionFilter === btn.id ? '#1e3a8a' : '#f8fafc',
                color: sectionFilter === btn.id ? '#ffffff' : '#334155',
                fontWeight: '800',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              {btn.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowQuickDeleteModal(true)}
            style={{
              padding: '0.32rem 0.72rem',
              borderRadius: '0.38rem',
              border: '1.5px solid #dc2626',
              backgroundColor: '#fef2f2',
              color: '#b91c1c',
              fontWeight: '900',
              fontSize: '0.75rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
            title="Quick Delete / Search Delete (Continuous Keyboard Delete)"
          >
            <Trash2 size={13} /> QUICK DELETE
          </button>
          {selectedRowsList.length > 0 && (
            <button
              type="button"
              onClick={() => setDeleteTargetRows(selectedRowsList)}
              style={{
                padding: '0.32rem 0.7rem',
                borderRadius: '0.38rem',
                border: '1px solid #dc2626',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontWeight: '900',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              <Trash2 size={13} /> Delete Selected ({selectedRowsList.length})
            </button>
          )}
          <span style={{ fontSize: '0.76rem', fontWeight: '800', color: '#475569', marginLeft: '0.35rem' }}>
            Showing {filteredRows.length} • ₹{filteredAmount.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Standalone DB Master Table */}
      <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '0.6rem', overflow: 'auto', flex: '1 1 auto', minHeight: '420px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: '#0f294a', color: '#ffffff' }}>
            <tr>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', width: '36px', borderRight: '1px solid rgba(255,255,255,0.15)' }}>
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllVisible}
                  title="Select / Deselect All"
                  style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#3b82f6' }}
                />
              </th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Sl.No</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Bill Register No</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Company Code</th>
              <th style={{ padding: '0.55rem 0.55rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Company Name</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Invoice No ↑</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Invoice Date</th>
              <th style={{ padding: '0.55rem 0.55rem', textAlign: 'right', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Invoice Amount (₹)</th>
              <th style={{ padding: '0.55rem 0.55rem', textAlign: 'right', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Running Total (₹)</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)', color: '#fef08a' }}>No. of Days Pending ↓</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Portal / Section (Receive Portal)</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Status</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Forwarded Date</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={14} style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontWeight: '700' }}>
                  No matching records found in DB Master.
                </td>
              </tr>
            ) : (
              filteredRows.map((r, idx) => {
                const isFwd = String(r.status || '').toLowerCase() === 'forwarded';
                const isUnforwardedPortal = isForwPending(r);
                const portalLabel = isUnforwardedPortal ? 'Pending' : r.assistantSection;
                const isB4 = String(r.assistantSection || '').includes('B4') || String(r.assistantSection || '').includes('CMCHIS');
                const isSelected = selectedRowKeys.has(getRowKey(r));
                const groupKey = `${String(r.companyCode || '').trim().toUpperCase()}__${String(r.companyName || '').trim().toUpperCase()}`;
                const prevGroupKey = idx > 0
                  ? `${String(filteredRows[idx - 1].companyCode || '').trim().toUpperCase()}__${String(filteredRows[idx - 1].companyName || '').trim().toUpperCase()}`
                  : null;
                const showGroupHeader = groupKey !== prevGroupKey;
                const groupCount = companyGroupCounts.get(groupKey) || 1;
                return (
                  <React.Fragment key={`${r.displaySlNo}-${r.billRegisterNo}-${r.invoiceNo}`}>
                    {showGroupHeader && (
                      <tr style={{ backgroundColor: '#e0edff', borderTop: '1.5px solid #93c5fd', borderBottom: '1px solid #bfdbfe' }}>
                        <td colSpan={14} style={{ padding: '0.32rem 0.65rem', fontWeight: '900', fontSize: '0.78rem', color: '#0f294a' }}>
                          ▼ {r.companyCode} — {r.companyName} <span style={{ color: '#1d4ed8', fontWeight: '800', marginLeft: '0.35rem' }}>({groupCount} {groupCount === 1 ? 'Bill' : 'Bills'})</span>
                        </td>
                      </tr>
                    )}
                    <tr
                      style={{
                        backgroundColor: isSelected ? '#eff6ff' : (isUnforwardedPortal ? '#fef9c3' : (idx % 2 === 0 ? '#ffffff' : '#f8fafc')),
                        borderBottom: isUnforwardedPortal ? '1.5px solid #f59e0b' : '1px solid #e2e8f0'
                      }}
                    >
                      <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectSingleRow(r)}
                          style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                        />
                      </td>
                      <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center', fontWeight: '700', color: '#475569' }}>{r.displaySlNo}</td>
                      <td style={{ padding: '0.38rem 0.5rem', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>{r.billRegisterNo}</td>
                      <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center' }}>
                        <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '0.1rem 0.42rem', borderRadius: '0.28rem', fontWeight: '800', fontSize: '0.73rem' }}>
                          {r.companyCode}
                        </span>
                      </td>
                      <td style={{ padding: '0.38rem 0.55rem', fontWeight: '700', color: '#1e293b' }}>{r.companyName}</td>
                      <td style={{ padding: '0.38rem 0.5rem', fontWeight: '800', color: '#1d4ed8', whiteSpace: 'nowrap' }}>{r.invoiceNo}</td>
                      <td style={{ padding: '0.38rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap', color: '#334155' }}>{r.invoiceDate}</td>
                      <td style={{ padding: '0.38rem 0.55rem', textAlign: 'right', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                        ₹{(Number(r.invoiceAmount) || 0).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '0.38rem 0.55rem', textAlign: 'right', fontWeight: '700', color: '#4338ca', whiteSpace: 'nowrap' }}>
                        ₹{(Number(r.displayRunningTotal) || 0).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center', fontWeight: '800', color: r.daysPending > 300 ? '#b91c1c' : '#0f766e' }}>
                        {r.daysPending}
                      </td>
                      <td style={{ padding: '0.38rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.14rem 0.55rem',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: '800',
                            backgroundColor: isUnforwardedPortal ? '#fee2e2' : (isB4 ? '#d1fae5' : '#dbeafe'),
                            color: isUnforwardedPortal ? '#991b1b' : (isB4 ? '#065f46' : '#1e40af'),
                            border: isUnforwardedPortal ? '1px solid #fca5a5' : 'none',
                          }}
                        >
                          {portalLabel}
                        </span>
                      </td>
                      <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center' }}>
                        <span
                          style={{
                            backgroundColor: isFwd ? '#dcfce7' : '#fef3c7',
                            color: isFwd ? '#166534' : '#92400e',
                            padding: '0.12rem 0.48rem',
                            borderRadius: '0.3rem',
                            fontSize: '0.7rem',
                            fontWeight: '800',
                          }}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: '0.38rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap', fontSize: '0.74rem', fontWeight: '700', color: isFwd ? '#166534' : '#94a3b8' }}>
                        {r.forwardedDate || '—'}
                      </td>
                      <td style={{ padding: '0.35rem 0.45rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetRows([r])}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.26rem 0.55rem',
                            backgroundColor: '#fee2e2',
                            color: '#dc2626',
                            border: '1px solid #fca5a5',
                            borderRadius: '0.32rem',
                            fontSize: '0.73rem',
                            fontWeight: '800',
                            cursor: 'pointer'
                          }}
                          title="Permanently Delete Bill from DB MASTER & PostgreSQL"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Sorting Rule & Verification Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '0.5rem', padding: '0.4rem 0.8rem', fontSize: '0.74rem', fontWeight: '800', color: '#78350f' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span style={{ backgroundColor: '#dc2626', color: '#ffffff', padding: '0.1rem 0.45rem', borderRadius: '0.25rem', fontSize: '0.7rem' }}>Sorting Rule</span>
          1. No. of Days Pending ↓ (Descending) • 2. Same Days → Invoice No ↑ (Ascending) • 3. Company Code-wise Grouping
        </span>
        <span style={{ color: '#0f294a' }}>Showing {filteredRows.length} Bills • Grand Total: ₹{filteredAmount.toLocaleString('en-IN')}</span>
      </div>

      {/* Delete Confirmation Modal (Single or Multi-Row) */}
      {Array.isArray(deleteTargetRows) && deleteTargetRows.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100001,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div style={{ width: '100%', maxWidth: '460px', backgroundColor: '#ffffff', borderRadius: '0.85rem', border: '2px solid #dc2626', padding: '1.35rem', boxShadow: '0 20px 45px rgba(15, 23, 42, 0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#dc2626', fontWeight: '900', fontSize: '1.08rem', marginBottom: '0.65rem' }}>
              <AlertTriangle size={22} />
              <span>Confirm Permanent Delete ({deleteTargetRows.length} {deleteTargetRows.length === 1 ? 'Bill' : 'Bills'})</span>
            </div>
            <p style={{ margin: '0 0 0.85rem', fontSize: '0.88rem', color: '#334155', fontWeight: '600', lineHeight: 1.45 }}>
              தேர்வு செய்த {deleteTargetRows.length === 1 ? 'பதிவை' : `${deleteTargetRows.length} பதிவுகளை`} <strong>PostgreSQL Database</strong>, <strong>DB MASTER</strong>, <strong>B1</strong> &amp; <strong>CMCHIS</strong> ஆகியவற்றிலிருந்து நிரந்தரமாக நீக்க வேண்டுமா?
            </p>
            {deleteTargetRows.length === 1 ? (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.5rem', padding: '0.65rem 0.85rem', marginBottom: '1rem', fontSize: '0.84rem', color: '#7f1d1d', display: 'grid', rowGap: '0.25rem' }}>
                <div><strong>Bill Register No:</strong> {deleteTargetRows[0].billRegisterNo}</div>
                <div><strong>Company:</strong> {deleteTargetRows[0].companyCode} — {deleteTargetRows[0].companyName}</div>
                <div><strong>Invoice No:</strong> {deleteTargetRows[0].invoiceNo}</div>
                <div><strong>Invoice Amount:</strong> ₹{(Number(deleteTargetRows[0].invoiceAmount) || 0).toLocaleString('en-IN')}</div>
              </div>
            ) : (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.5rem', padding: '0.65rem 0.85rem', marginBottom: '1rem', fontSize: '0.82rem', color: '#7f1d1d', maxHeight: '140px', overflowY: 'auto' }}>
                {deleteTargetRows.slice(0, 10).map((row) => (
                  <div key={getRowKey(row)}>• {row.billRegisterNo} — {row.companyCode} — {row.invoiceNo} (₹{(Number(row.invoiceAmount) || 0).toLocaleString('en-IN')})</div>
                ))}
                {deleteTargetRows.length > 10 && <div style={{ fontWeight: '800', marginTop: '0.25rem' }}>… and {deleteTargetRows.length - 10} more bills</div>}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                disabled={isDeletingRow}
                onClick={() => setDeleteTargetRows(null)}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.45rem', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#334155', fontWeight: '800', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingRow}
                onClick={handleConfirmDeleteRows}
                style={{ padding: '0.5rem 1.15rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: '900', cursor: isDeletingRow ? 'not-allowed' : 'pointer', opacity: isDeletingRow ? 0.7 : 1 }}
              >
                {isDeletingRow ? 'Deleting...' : `Yes, Delete Permanently (${deleteTargetRows.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
      <QuickDeleteModal
        isOpen={showQuickDeleteModal}
        onClose={() => setShowQuickDeleteModal(false)}
        liveBills={records}
        deletedByLabel="DB MASTER"
        onBillDeleted={() => {
          reloadRecords();
          syncFromPostgres();
        }}
      />
    </div>
  );
}
