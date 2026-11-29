import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Layers, Database, RefreshCw, Download, Search, Trash2, CheckCircle2,
  ShieldCheck, UploadCloud, ArrowRight, FileSpreadsheet, ChevronDown, ChevronRight
} from 'lucide-react';
import * as XLSX from 'xlsx';

const INACTIVE_KEYWORDS = ['HIDDEN', 'REMOVED', 'DELETED', 'ARCHIVED', 'INACTIVE', 'CANCELLED', 'OBSOLETE', 'REJECTED'];

const isActiveMasterBill = (b) => {
  if (!b) return false;
  const st = String(b.status || b.billStatus || '').toUpperCase();
  const stg = String(b.currentStage || '').toUpperCase();
  if (INACTIVE_KEYWORDS.some((k) => st.includes(k) || stg.includes(k))) return false;
  return true;
};

const normCompKey = (b) => {
  const code = String(b?.companyCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code) return code;
  return String(b?.companyName || b?.companyNameAndAddress || '')
    .split(',')[0]
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
};

const normInvKey = (inv) =>
  String(inv || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/[|/]/g, '-')
    .toUpperCase();

const formatDMY = (dateStr) => {
  if (!dateStr) return '—';
  const s = String(dateStr).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  return s.substring(0, 10);
};

const calcDaysPending = (b) => {
  const raw = b?.invoiceDate || b?.receivedDate;
  if (!raw) return 0;
  const s = String(raw).trim();
  let dt = null;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (iso) dt = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  else if (dmy) dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  if (!dt || isNaN(dt.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today - dt) / 86400000));
};

const naturalCompare = (a, b) =>
  String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });

export default function CentralMasterTableView({
  mode = 'MERGED', // 'MERGED' | 'B1' | 'B4'
  compact = false,
  onModeChange,
  onOpenUpload,
  onSyncComplete,
  resolveCompanyMaster,
}) {
  const [activeMode, setActiveMode] = useState(mode);
  const [loading, setLoading] = useState(false);
  const [b1List, setB1List] = useState([]);
  const [b4List, setB4List] = useState([]);
  const [pendingNbeList, setPendingNbeList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'PAID'
  const [collapsedCompanies, setCollapsedCompanies] = useState(new Set());
  const [deletingKey, setDeletingKey] = useState(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  const enrichBill = useCallback(
    (b, sourceSection, isPaid) => {
      const resolved = resolveCompanyMaster ? resolveCompanyMaster(b) : {};
      const compCode = (b.companyCode || resolved.companyCode || '').trim().toUpperCase();
      const compName = (b.companyName || resolved.companyName || String(b.companyNameAndAddress || '').split(',')[0] || 'UNKNOWN COMPANY')
        .trim()
        .toUpperCase();
      return {
        ...b,
        companyCode: compCode,
        companyName: compName,
        gstNumber: (b.gstNumber || resolved.gstNumber || '').trim().toUpperCase(),
        address: (b.address || resolved.address || '').trim(),
        _section: sourceSection, // 'B1' | 'B4' | 'NBE'
        _isPaid: Boolean(isPaid || String(b.pendingPaid || '').toUpperCase() === 'PAID' || String(b.status || '').toUpperCase() === 'PAID_CLOSED'),
        _daysPending: calcDaysPending(b),
      };
    },
    [resolveCompanyMaster]
  );

  const fetchCentralMaster = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bills-workflow-sync?_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const b1Combined = [
        ...(data.a1Bills || []).filter(isActiveMasterBill).map((b) => enrichBill(b, 'B1', false)),
        ...(data.a1PaidBills || []).filter(isActiveMasterBill).map((b) => enrichBill(b, 'B1', true)),
      ];
      const b4Combined = [
        ...(data.a4Bills || []).filter(isActiveMasterBill).map((b) => enrichBill(b, 'B4', false)),
        ...(data.a4PaidBills || []).filter(isActiveMasterBill).map((b) => enrichBill(b, 'B4', true)),
      ];
      const nbePending = (data.pendingBills || []).filter(isActiveMasterBill).map((b) => enrichBill(b, 'NBE', false));
      setB1List(b1Combined);
      setB4List(b4Combined);
      setPendingNbeList(nbePending);
    } catch (err) {
      console.warn('Central Master Table sync error:', err);
    } finally {
      setLoading(false);
    }
  }, [enrichBill]);

  useEffect(() => {
    fetchCentralMaster();
    let bc = null;
    try {
      bc = new BroadcastChannel('hospital_bills_sync');
      bc.onmessage = () => fetchCentralMaster();
    } catch (e) {}
    return () => {
      try { if (bc) bc.close(); } catch (e) {}
    };
  }, [fetchCentralMaster]);

  // Deduplicate strictly by Company Code/Name + Invoice Number
  const deduplicateByCompInv = useCallback((rows) => {
    const seen = new Map();
    const out = [];
    rows.forEach((b) => {
      const ck = normCompKey(b);
      const ik = normInvKey(b.invoiceNo);
      const reg = String(b.billRegisterNo || '').trim().toUpperCase();
      const key = ck && ik ? `${ck}|${ik}` : reg || String(b.id);
      if (!seen.has(key)) {
        seen.set(key, out.length);
        out.push(b);
      } else {
        const idx = seen.get(key);
        if (b._isPaid && !out[idx]._isPaid) {
          out[idx] = b;
        }
      }
    });
    return out;
  }, []);

  const b1Deduped = useMemo(() => deduplicateByCompInv(b1List), [b1List, deduplicateByCompInv]);
  const b4Deduped = useMemo(() => deduplicateByCompInv(b4List), [b4List, deduplicateByCompInv]);
  const mergedDeduped = useMemo(
    () => deduplicateByCompInv([...b1Deduped, ...b4Deduped]),
    [b1Deduped, b4Deduped, deduplicateByCompInv]
  );

  const activeDataset = useMemo(() => {
    if (activeMode === 'B1') return b1Deduped;
    if (activeMode === 'B4') return b4Deduped;
    return mergedDeduped;
  }, [activeMode, b1Deduped, b4Deduped, mergedDeduped]);

  const filteredAndSorted = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = activeDataset.filter((b) => {
      if (statusFilter === 'PENDING' && b._isPaid) return false;
      if (statusFilter === 'PAID' && !b._isPaid) return false;
      if (!q) return true;
      return (
        String(b.billRegisterNo || '').toLowerCase().includes(q) ||
        String(b.companyCode || '').toLowerCase().includes(q) ||
        String(b.companyName || '').toLowerCase().includes(q) ||
        String(b.invoiceNo || '').toLowerCase().includes(q) ||
        String(b.gstNumber || '').toLowerCase().includes(q) ||
        String(b._section || '').toLowerCase().includes(q)
      );
    });

    // Required Sorting:
    // 1. Company-wise Grouping (Company Name ASC)
    // 2. Number of Days Pending - Ascending
    // 3. Bill Number (Invoice No / Bill Reg No) - Ascending
    return [...list].sort((a, b) => {
      const compCmp = naturalCompare(a.companyName, b.companyName);
      if (compCmp !== 0) return compCmp;
      if (a._daysPending !== b._daysPending) return a._daysPending - b._daysPending;
      const invCmp = naturalCompare(a.invoiceNo, b.invoiceNo);
      if (invCmp !== 0) return invCmp;
      return naturalCompare(a.billRegisterNo, b.billRegisterNo);
    });
  }, [activeDataset, searchTerm, statusFilter]);

  // Build Company-wise Groups with global running serial & running total
  const groupedCompanies = useMemo(() => {
    const groups = [];
    const groupMap = new Map();
    let serial = 0;
    let runningTotal = 0;

    filteredAndSorted.forEach((b) => {
      serial += 1;
      const amt = Number(b.amount) || 0;
      runningTotal += amt;
      const gKey = `${b.companyCode || 'NO-CODE'}::${b.companyName}`;
      if (!groupMap.has(gKey)) {
        const gObj = {
          key: gKey,
          companyCode: b.companyCode || '—',
          companyName: b.companyName,
          totalAmount: 0,
          bills: [],
        };
        groupMap.set(gKey, gObj);
        groups.push(gObj);
      }
      const g = groupMap.get(gKey);
      g.totalAmount += amt;
      g.bills.push({ ...b, _serial: serial, _runningTotal: runningTotal, _amountNum: amt });
    });
    return groups;
  }, [filteredAndSorted]);

  const stats = useMemo(() => {
    const totalBills = filteredAndSorted.length;
    const totalAmount = filteredAndSorted.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const paidCount = filteredAndSorted.filter((b) => b._isPaid).length;
    const pendingCount = totalBills - paidCount;
    return { totalBills, totalAmount, paidCount, pendingCount };
  }, [filteredAndSorted]);

  const b1TotalAmt = useMemo(() => b1Deduped.reduce((s, b) => s + (Number(b.amount) || 0), 0), [b1Deduped]);
  const b4TotalAmt = useMemo(() => b4Deduped.reduce((s, b) => s + (Number(b.amount) || 0), 0), [b4Deduped]);
  const mergedTotalAmt = useMemo(() => mergedDeduped.reduce((s, b) => s + (Number(b.amount) || 0), 0), [mergedDeduped]);

  const switchMode = (next) => {
    setActiveMode(next);
    if (onModeChange) onModeChange(next);
  };

  const toggleCompanyCollapse = (key) => {
    setCollapsedCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSyncDelete = async (bill) => {
    const reg = bill.billRegisterNo || '';
    const inv = bill.invoiceNo || '';
    if (!window.confirm(`Permanently delete Bill "${reg}" (Invoice: ${inv}) from BOTH Active Table & Central Master Table (${bill._section})?`)) {
      return;
    }
    const delKey = `${bill._section}-${bill.id}-${reg}`;
    setDeletingKey(delKey);
    try {
      const res = await fetch('/api/bills-workflow-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_BILL_SYNC',
          ids: bill.id ? [bill.id] : [],
          regNos: reg ? [reg] : [],
          deletedBy: localStorage.getItem('userName') || 'Billing Entry Staff',
        }),
      });
      if (res.ok) {
        setFeedback(`✅ Bill ${reg} (${inv}) permanently deleted from Active Table & Central Master Table.`);
        await fetchCentralMaster();
        if (onSyncComplete) onSyncComplete();
        try {
          const bc = new BroadcastChannel('hospital_bills_sync');
          bc.postMessage({ type: 'BILL_DELETED_SYNC', regNo: reg });
          bc.close();
        } catch (e) {}
        setTimeout(() => setFeedback(''), 4000);
      }
    } catch (err) {
      alert('Failed to delete bill: ' + (err.message || 'Network error'));
    } finally {
      setDeletingKey(null);
    }
  };

  const handleExportExcel = () => {
    const rows = [];
    groupedCompanies.forEach((g) => {
      g.bills.forEach((b) => {
        rows.push({
          'Sl.No': b._serial,
          'Bill Register No': b.billRegisterNo || '',
          'Assistant Section': b._section === 'B4' ? 'B4 (CMCHIS)' : 'B1 (Assistant-1)',
          'Status': b._isPaid ? 'Paid' : 'Pending',
          'Company Code': b.companyCode || '',
          'Company Name': b.companyName || '',
          'Invoice No': b.invoiceNo || '',
          'Invoice Date': formatDMY(b.invoiceDate),
          'No. of Days Pending': b._daysPending,
          'Invoice Amount (₹)': b._amountNum,
          'Running Total (₹)': b._runningTotal,
        });
      });
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    const label = activeMode === 'B1' ? 'B1_Master_Table' : activeMode === 'B4' ? 'B4_CMCHIS_Master_Table' : 'Merged_Central_Master_Table';
    XLSX.utils.book_append_sheet(wb, ws, label.substring(0, 31));
    XLSX.writeFile(wb, `${label}_${new Date().toISOString().substring(0, 10)}.xlsx`);
  };

  const modeTitle =
    activeMode === 'B1'
      ? 'MASTER TABLE — B1 (Assistant-1) Dashboard'
      : activeMode === 'B4'
        ? 'MASTER TABLE — B4 (Assistant-4 CMCHIS) Dashboard'
        : 'MASTER TABLE — Merged Central Master (B1 + B4 Common)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '0.55rem' : '0.85rem', height: '100%', overflowY: 'auto', padding: compact ? '0' : '0.85rem 1rem', backgroundColor: compact ? 'transparent' : '#f1f5f9' }}>
      {/* Top Navy Header Banner (Full Mode) */}
      {!compact && (
        <div style={{ background: 'linear-gradient(135deg, #0f294a 0%, #1e3a8a 100%)', color: '#ffffff', borderRadius: '0.75rem', padding: '0.9rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: '0 4px 12px rgba(15, 41, 74, 0.22)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.14)', padding: '0.5rem', borderRadius: '0.55rem', display: 'inline-flex' }}>
              <Layers size={22} color="#ffffff" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', letterSpacing: '0.01em' }}>{modeTitle}</h2>
              <div style={{ fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '600', marginTop: '0.12rem' }}>
                Common PostgreSQL Master • Company-wise Grouping • Days Pending ↑ • Bill Number ↑ • Active-Only Duplicate Control
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {onOpenUpload && (
              <button
                type="button"
                onClick={onOpenUpload}
                style={{ padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#15803d', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <UploadCloud size={15} /> Upload Bill
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              style={{ padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Download size={15} /> Download Excel
            </button>
            <button
              type="button"
              onClick={fetchCentralMaster}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '0.45rem', border: '1px solid rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              title="Refresh Central Master Table from PostgreSQL"
            >
              <RefreshCw size={14} className={loading ? 'spin-animation' : ''} /> Refresh
            </button>
          </div>
        </div>
      )}

      {/* Source Master Tables Strip (B1 + B4 -> Merged Central Master Table + Duplicate Control Badge) */}
      {!compact && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.65rem' }}>
          <div
            onClick={() => switchMode('B1')}
            style={{
              background: activeMode === 'B1' ? 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 100%)' : '#ffffff',
              color: activeMode === 'B1' ? '#ffffff' : '#0f172a',
              border: activeMode === 'B1' ? '2px solid #1e40af' : '1.5px solid #cbd5e1',
              borderRadius: '0.65rem',
              padding: '0.7rem 0.9rem',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: '800', opacity: 0.85 }}>SOURCE MASTER 1</div>
              <div style={{ fontSize: '0.9rem', fontWeight: '900', marginTop: '0.1rem' }}>B1 (Assistant-1) Master</div>
              <div style={{ fontSize: '0.78rem', fontWeight: '700', marginTop: '0.15rem', color: activeMode === 'B1' ? '#bfdbfe' : '#1d4ed8' }}>
                ₹{Math.round(b1TotalAmt).toLocaleString('en-IN')}
              </div>
            </div>
            <span style={{ backgroundColor: activeMode === 'B1' ? 'rgba(255,255,255,0.2)' : '#dbeafe', color: activeMode === 'B1' ? '#ffffff' : '#1e40af', fontWeight: '900', fontSize: '1.05rem', padding: '0.35rem 0.7rem', borderRadius: '0.5rem' }}>
              {b1Deduped.length}
            </span>
          </div>

          <div
            onClick={() => switchMode('B4')}
            style={{
              background: activeMode === 'B4' ? 'linear-gradient(135deg, #065f46 0%, #059669 100%)' : '#ffffff',
              color: activeMode === 'B4' ? '#ffffff' : '#0f172a',
              border: activeMode === 'B4' ? '2px solid #047857' : '1.5px solid #cbd5e1',
              borderRadius: '0.65rem',
              padding: '0.7rem 0.9rem',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: '800', opacity: 0.85 }}>SOURCE MASTER 2</div>
              <div style={{ fontSize: '0.9rem', fontWeight: '900', marginTop: '0.1rem' }}>B4 (CMCHIS) Master</div>
              <div style={{ fontSize: '0.78rem', fontWeight: '700', marginTop: '0.15rem', color: activeMode === 'B4' ? '#a7f3d0' : '#047857' }}>
                ₹{Math.round(b4TotalAmt).toLocaleString('en-IN')}
              </div>
            </div>
            <span style={{ backgroundColor: activeMode === 'B4' ? 'rgba(255,255,255,0.2)' : '#d1fae5', color: activeMode === 'B4' ? '#ffffff' : '#065f46', fontWeight: '900', fontSize: '1.05rem', padding: '0.35rem 0.7rem', borderRadius: '0.5rem' }}>
              {b4Deduped.length}
            </span>
          </div>

          <div
            onClick={() => switchMode('MERGED')}
            style={{
              background: activeMode === 'MERGED' ? 'linear-gradient(135deg, #4338ca 0%, #6366f1 100%)' : '#ffffff',
              color: activeMode === 'MERGED' ? '#ffffff' : '#0f172a',
              border: activeMode === 'MERGED' ? '2px solid #3730a3' : '1.5px solid #cbd5e1',
              borderRadius: '0.65rem',
              padding: '0.7rem 0.9rem',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: '800', opacity: 0.85 }}>COMMON CENTRAL MASTER</div>
              <div style={{ fontSize: '0.9rem', fontWeight: '900', marginTop: '0.1rem' }}>Merged (B1 + B4)</div>
              <div style={{ fontSize: '0.78rem', fontWeight: '700', marginTop: '0.15rem', color: activeMode === 'MERGED' ? '#e0e7ff' : '#4338ca' }}>
                ₹{Math.round(mergedTotalAmt).toLocaleString('en-IN')}
              </div>
            </div>
            <span style={{ backgroundColor: activeMode === 'MERGED' ? 'rgba(255,255,255,0.2)' : '#e0e7ff', color: activeMode === 'MERGED' ? '#ffffff' : '#3730a3', fontWeight: '900', fontSize: '1.05rem', padding: '0.35rem 0.7rem', borderRadius: '0.5rem' }}>
              {mergedDeduped.length}
            </span>
          </div>

          <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fcd34d', borderRadius: '0.65rem', padding: '0.7rem 0.9rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: '900', color: '#92400e' }}>
              <ShieldCheck size={16} color="#d97706" /> Duplicate Validation Active
            </div>
            <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#78350f' }}>
              Key: <strong>Company Code + Invoice No</strong> (Upload &amp; Forward)
            </div>
            <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#b45309' }}>
              Active Pending in Billing Entry: <strong>{pendingNbeList.length}</strong>
            </div>
          </div>
        </div>
      )}

      {/* KPI Summary Cards */}
      {!compact && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '0.55rem' }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #1e3a8a', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL NUMBER OF BILLS</div>
            <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#0f172a' }}>{stats.totalBills}</div>
          </div>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #2563eb', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL INVOICE AMOUNT</div>
            <div style={{ fontSize: '1.22rem', fontWeight: '900', color: '#1d4ed8' }}>₹{Math.round(stats.totalAmount).toLocaleString('en-IN')}</div>
          </div>
          <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderLeft: '4px solid #16a34a', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#166534' }}>PAID BILLS COUNT</div>
            <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#15803d' }}>{stats.paidCount}</div>
          </div>
          <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderLeft: '4px solid #d97706', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#92400e' }}>PENDING BILLS COUNT</div>
            <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#b45309' }}>{stats.pendingCount}</div>
          </div>
        </div>
      )}

      {feedback && (
        <div style={{ backgroundColor: '#ecfdf5', border: '1.5px solid #6ee7b7', color: '#065f46', padding: '0.5rem 0.85rem', borderRadius: '0.45rem', fontSize: '0.82rem', fontWeight: '800' }}>
          {feedback}
        </div>
      )}

      {/* Search & Filter Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '0.55rem', border: '1px solid #cbd5e1' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Company Code, Company Name, Bill Reg No, Invoice No, B1/B4..."
            style={{ width: '100%', padding: '0.4rem 0.7rem 0.4rem 2rem', borderRadius: '0.4rem', border: '1.5px solid #cbd5e1', fontSize: '0.82rem' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {compact && (
            <>
              {['MERGED', 'B1', 'B4'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  style={{
                    padding: '0.3rem 0.6rem',
                    borderRadius: '0.35rem',
                    border: activeMode === m ? 'none' : '1px solid #cbd5e1',
                    backgroundColor: activeMode === m ? '#1e3a8a' : '#f8fafc',
                    color: activeMode === m ? '#ffffff' : '#334155',
                    fontWeight: '800',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                  }}
                >
                  {m === 'MERGED' ? `All B1+B4 (${mergedDeduped.length})` : m === 'B1' ? `B1 (${b1Deduped.length})` : `B4 CMCHIS (${b4Deduped.length})`}
                </button>
              ))}
            </>
          )}
          {['ALL', 'PENDING', 'PAID'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: '0.35rem',
                border: statusFilter === st ? 'none' : '1px solid #cbd5e1',
                backgroundColor: statusFilter === st ? '#4f46e5' : '#ffffff',
                color: statusFilter === st ? '#ffffff' : '#475569',
                fontWeight: '800',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              {st === 'ALL' ? `All (${activeDataset.length})` : st === 'PENDING' ? `Pending (${activeDataset.filter((b) => !b._isPaid).length})` : `Paid (${activeDataset.filter((b) => b._isPaid).length})`}
            </button>
          ))}
          {compact && (
            <button
              type="button"
              onClick={handleExportExcel}
              style={{ padding: '0.3rem 0.65rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '0.74rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <FileSpreadsheet size={13} /> Export
            </button>
          )}
        </div>
      </div>

      {/* Company-wise Grouped Central Master Table */}
      <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '0.6rem', overflow: 'auto', flex: '1 1 auto', minHeight: compact ? '280px' : '360px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: '#0f294a', color: '#ffffff' }}>
            <tr>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Sl.No</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Bill Reg No</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Section</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Company Name</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Bill / Invoice No ↑</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Bill Date</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>No. of Days Pending ↑</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'right', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Amount (₹)</th>
              {!compact && <th style={{ padding: '0.55rem 0.5rem', textAlign: 'right', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Running Total (₹)</th>}
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center' }}>Status / Action</th>
            </tr>
          </thead>
          <tbody>
            {groupedCompanies.length === 0 ? (
              <tr>
                <td colSpan={compact ? 9 : 10} style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontWeight: '700' }}>
                  {loading ? 'Loading Central Master Table from PostgreSQL...' : 'No matching records found in Central Master Table.'}
                </td>
              </tr>
            ) : (
              groupedCompanies.map((group) => {
                const isCollapsed = collapsedCompanies.has(group.key);
                return (
                  <React.Fragment key={group.key}>
                    <tr
                      onClick={() => toggleCompanyCollapse(group.key)}
                      style={{ backgroundColor: '#e0e7ff', cursor: 'pointer', borderTop: '1.5px solid #a5b4fc', borderBottom: '1px solid #c7d2fe' }}
                    >
                      <td colSpan={compact ? 9 : 10} style={{ padding: '0.42rem 0.7rem', fontWeight: '900', color: '#1e1b4b', fontSize: '0.8rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                            <span style={{ backgroundColor: '#312e81', color: '#ffffff', padding: '0.1rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.72rem' }}>
                              {group.companyCode}
                            </span>
                            <span>— {group.companyName}</span>
                          </span>
                          <span style={{ fontSize: '0.76rem', color: '#3730a3' }}>
                            {group.bills.length} {group.bills.length === 1 ? 'Bill' : 'Bills'} • Subtotal: ₹{Math.round(group.totalAmount).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {!isCollapsed &&
                      group.bills.map((b) => {
                        const delKey = `${b._section}-${b.id}-${b.billRegisterNo}`;
                        return (
                          <tr key={delKey} style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', fontWeight: '700', color: '#475569' }}>{b._serial}</td>
                            <td style={{ padding: '0.4rem 0.5rem', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>{b.billRegisterNo || '—'}</td>
                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '0.14rem 0.45rem',
                                  borderRadius: '999px',
                                  fontSize: '0.7rem',
                                  fontWeight: '800',
                                  backgroundColor: b._section === 'B4' ? '#d1fae5' : '#dbeafe',
                                  color: b._section === 'B4' ? '#065f46' : '#1e40af',
                                }}
                              >
                                {b._section === 'B4' ? 'B4 CMCHIS' : 'B1 Asst-1'}
                              </span>
                            </td>
                            <td style={{ padding: '0.4rem 0.5rem', fontWeight: '700', color: '#1e293b' }}>{b.companyName}</td>
                            <td style={{ padding: '0.4rem 0.5rem', fontWeight: '800', color: '#1d4ed8', whiteSpace: 'nowrap' }}>{b.invoiceNo || '—'}</td>
                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap', color: '#334155' }}>{formatDMY(b.invoiceDate)}</td>
                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', fontWeight: '800', color: b._daysPending > 60 ? '#b91c1c' : '#0f766e' }}>
                              {b._daysPending}
                            </td>
                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                              ₹{b._amountNum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            {!compact && (
                              <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', fontWeight: '700', color: '#4338ca', whiteSpace: 'nowrap' }}>
                                ₹{b._runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                            )}
                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                <span
                                  style={{
                                    padding: '0.12rem 0.42rem',
                                    borderRadius: '0.3rem',
                                    fontSize: '0.68rem',
                                    fontWeight: '800',
                                    backgroundColor: b._isPaid ? '#dcfce7' : '#fef3c7',
                                    color: b._isPaid ? '#166534' : '#92400e',
                                  }}
                                >
                                  {b._isPaid ? 'Paid' : 'Pending'}
                                </span>
                                {!compact && !b._isPaid && (
                                  <button
                                    type="button"
                                    disabled={deletingKey === delKey}
                                    onClick={() => handleSyncDelete(b)}
                                    style={{ padding: '0.18rem 0.42rem', borderRadius: '0.3rem', border: '1px solid #fca5a5', backgroundColor: '#fef2f2', color: '#dc2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.7rem', fontWeight: '800' }}
                                    title="Delete from Active Table & Central Master Table"
                                  >
                                    <Trash2 size={11} /> {deletingKey === delKey ? '...' : 'Del'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 7-Step Workflow – Bill Life Cycle (Upload to Master) */}
      {!compact && (
        <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '0.65rem', padding: '0.65rem 0.85rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '0.55rem' }}>
            <span style={{ display: 'inline-block', backgroundColor: '#1e3a8a', color: '#ffffff', padding: '0.22rem 1rem', borderRadius: '999px', fontSize: '0.78rem', fontWeight: '800' }}>
              Workflow – Bill Life Cycle (Upload to Master)
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.45rem' }}>
            {[
              { n: 1, title: 'Upload Bill', desc: 'Entry / Bulk Excel (Company Code, Invoice No.)', bg: '#eff6ff', bd: '#3b82f6', hd: '#1d4ed8' },
              { n: 2, title: 'Duplicate Check', desc: 'Company Code + Invoice No. சரிபார்த்து Block செய்யும்', bg: '#fff7ed', bd: '#f97316', hd: '#c2410c' },
              { n: 3, title: 'Active Table', desc: 'Duplicate இல்லை எனில் Active & Master-ல் பதிவாகும்', bg: '#f0fdf4', bd: '#22c55e', hd: '#15803d' },
              { n: 4, title: 'Forward (B1/B4)', desc: 'Forward-ன் போதும் மீண்டும் Duplicate சரிபார்க்கும்', bg: '#eff6ff', bd: '#2563eb', hd: '#1e40af' },
              { n: 5, title: 'Master Update', desc: 'Central Master Table-ல் நிரந்தரமாகச் சேமிக்கப்படும்', bg: '#f5f3ff', bd: '#7c3aed', hd: '#5b21b6' },
              { n: 6, title: 'Delete Sync', desc: 'Delete செய்தால் Active & Master இரண்டிலும் நீங்கும்', bg: '#fef2f2', bd: '#ef4444', hd: '#b91c1c' },
              { n: 7, title: 'Final Master View', desc: 'B1 + B4 Company-wise • Days ↑ • Bill No ↑', bg: '#ecfeff', bd: '#0891b2', hd: '#155e75' },
            ].map((s) => (
              <div key={s.n} style={{ backgroundColor: s.bg, border: `1.5px solid ${s.bd}`, borderRadius: '0.5rem', overflow: 'hidden' }}>
                <div style={{ backgroundColor: s.hd, color: '#ffffff', padding: '0.25rem 0.45rem', fontSize: '0.72rem', fontWeight: '800' }}>
                  {s.n}. {s.title}
                </div>
                <div style={{ padding: '0.35rem 0.45rem', fontSize: '0.68rem', color: '#1e293b', fontWeight: '600', lineHeight: 1.35 }}>
                  {s.desc}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
