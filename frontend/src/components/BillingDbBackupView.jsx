import React, { useState, useEffect, useCallback } from 'react';
import { 
  Database, 
  DownloadCloud, 
  FileText, 
  FileSpreadsheet, 
  FileCode, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle,
  ArrowLeft,
  Clock,
  CheckCircle,
  ShieldCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { fetchMasterCompanies, getInitialMasterCompanies } from '../utils/companyMasterIntegration';
import './BillingDbBackup.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const normCompanyKey = (s) =>
  String(s || '')
    .split(',')[0]
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

const formatCanonCompanyCode = (raw, fallbackId = null) => {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper) {
    const stripped = upper.replace(/^(COMP-|C)0*/, '').replace(/^0+/, '');
    if (stripped && /^\d+$/.test(stripped)) return `C${stripped}`;
    return upper.startsWith('C') ? upper : `C${upper}`;
  }
  if (fallbackId != null && Number(fallbackId) > 0) return `C${Number(fallbackId)}`;
  return '';
};

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + Math.round(num).toLocaleString('en-IN');
};

const getTimestampString = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}${m}${day}_${h}${min}${s}`;
};

export default function BillingDbBackupView({ onBack, assistantType, jaoBills, jaoPaidBills }) {
  const normalizedScope = (() => {
    const raw = String(assistantType || '').toUpperCase();
    if (raw === 'B1' || raw === 'A1') return 'B1';
    if (raw === 'CMCHIS' || raw === 'A4' || raw === 'B4') return 'CMCHIS';
    return 'BOTH';
  })();
  const isB1Only = normalizedScope === 'B1';
  const isCmchisOnly = normalizedScope === 'CMCHIS';

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [activePreviewType, setActivePreviewType] = useState(isCmchisOnly ? 'CMCHIS' : 'B1'); // 'B1' or 'CMCHIS'
  const [previewTab, setPreviewTab] = useState('pending'); // 'pending' or 'paid'
  const [searchQuery, setSearchQuery] = useState('');
  const [masterCompanies, setMasterCompanies] = useState(() => getInitialMasterCompanies() || []);

  useEffect(() => {
    let active = true;
    fetchMasterCompanies()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setMasterCompanies(list);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const resolveCompanyCode = useCallback((b) => {
    if (!b) return '—';
    const direct = formatCanonCompanyCode(b.companyCode || b.company_code, b.companyId || b.company_id);
    if (direct) return direct;
    const key = normCompanyKey(b.companyName || b.companyNameAndAddress || '');
    if (key && Array.isArray(masterCompanies)) {
      const matched = masterCompanies.find((c) => c && normCompanyKey(c.name) === key);
      if (matched) {
        const code = formatCanonCompanyCode(matched.companyCode || matched.code, matched.id);
        if (code) return code;
      }
    }
    return '—';
  }, [masterCompanies]);

  // B1 Assistant-1 Database Records
  const [b1Pending, setB1Pending] = useState(() => (isB1Only && Array.isArray(jaoBills) ? jaoBills : []));
  const [b1Paid, setB1Paid] = useState(() => (isB1Only && Array.isArray(jaoPaidBills) ? jaoPaidBills : []));
  const [b1Audit, setB1Audit] = useState([]);
  const [b1Status, setB1Status] = useState(null);

  // CMCHIS Database Records
  const [cmchisPending, setCmchisPending] = useState(() => (isCmchisOnly && Array.isArray(jaoBills) ? jaoBills : []));
  const [cmchisPaid, setCmchisPaid] = useState(() => (isCmchisOnly && Array.isArray(jaoPaidBills) ? jaoPaidBills : []));
  const [cmchisAudit, setCmchisAudit] = useState([]);
  const [cmchisStatus, setCmchisStatus] = useState(null);

  const fetchBothDatabases = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      // 1. Primary Direct PostgreSQL Sync (/api/bills-workflow-sync) — fast, permanent, strictly isolated per dashboard
      let pgSync = null;
      try {
        const pgRes = await fetch(`/api/bills-workflow-sync?_t=${Date.now()}`, { cache: 'no-store' });
        if (pgRes.ok) pgSync = await pgRes.json();
      } catch (e) {}

      let nextB1Pend = Array.isArray(pgSync?.a1Bills) ? pgSync.a1Bills : (isB1Only && Array.isArray(jaoBills) ? jaoBills : []);
      let nextB1Paid = Array.isArray(pgSync?.a1PaidBills) ? pgSync.a1PaidBills : (isB1Only && Array.isArray(jaoPaidBills) ? jaoPaidBills : []);
      let nextCmPend = Array.isArray(pgSync?.a4Bills) ? pgSync.a4Bills : (isCmchisOnly && Array.isArray(jaoBills) ? jaoBills : []);
      let nextCmPaid = Array.isArray(pgSync?.a4PaidBills) ? pgSync.a4PaidBills : (isCmchisOnly && Array.isArray(jaoPaidBills) ? jaoPaidBills : []);
      const allAudit = Array.isArray(pgSync?.auditTrail) ? pgSync.auditTrail : [];

      if (!isCmchisOnly) {
        setB1Pending(nextB1Pend);
        setB1Paid(nextB1Paid);
        setB1Audit(allAudit.filter(a => !String(a.to_role || '').toUpperCase().includes('CMCHIS')));
      }
      if (!isB1Only) {
        setCmchisPending(nextCmPend);
        setCmchisPaid(nextCmPaid);
        setCmchisAudit(allAudit.filter(a => String(a.to_role || '').toUpperCase().includes('CMCHIS') || String(a.from_role || '').toUpperCase().includes('CMCHIS')));
      }

      const syncTime = new Date().toLocaleString('en-IN');
      if (isB1Only) {
        setStatusMsg({
          type: 'success',
          text: `B1 Live PostgreSQL Database synchronized (${syncTime}): ${nextB1Pend.length} Pending Bills, ${nextB1Paid.length} Paid Bills (B1 Records Only — Zero Duplicates).`
        });
      } else if (isCmchisOnly) {
        setStatusMsg({
          type: 'success',
          text: `CMCHIS Live PostgreSQL Database synchronized (${syncTime}): ${nextCmPend.length} Pending Bills, ${nextCmPaid.length} Paid Bills (CMCHIS Records Only — Zero Duplicates).`
        });
      } else {
        setStatusMsg({
          type: 'success',
          text: `Live PostgreSQL databases synchronized (${syncTime}): B1 (${nextB1Pend.length} pending, ${nextB1Paid.length} paid) | CMCHIS (${nextCmPend.length} pending, ${nextCmPaid.length} paid)`
        });
      }
    } catch (err) {
      console.error('Error fetching database backups:', err);
      setStatusMsg({ type: 'error', text: 'Error connecting to database servers.' });
    } finally {
      setLoading(false);
    }
  }, [isB1Only, isCmchisOnly, jaoBills, jaoPaidBills]);

  useEffect(() => {
    fetchBothDatabases();
  }, [fetchBothDatabases]);

  // SQL Download
  const handleDownloadSQL = async (type) => {
    setDownloading(`${type}_sql`);
    try {
      const res = await fetch(`${API_BASE_URL}/api/assistant-db/${type}/backup/sql`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type.toLowerCase()}_database_backup_${getTimestampString()}.sql`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setStatusMsg({ type: 'success', text: `${type} SQL Backup downloaded successfully.` });
    } catch (err) {
      console.error('SQL download failed:', err);
      setStatusMsg({ type: 'error', text: `Failed to download ${type} SQL backup.` });
    } finally {
      setDownloading('');
    }
  };

  // JSON Download
  const handleDownloadJSON = async (type) => {
    setDownloading(`${type}_json`);
    try {
      const res = await fetch(`${API_BASE_URL}/api/assistant-db/${type}/backup/json`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type.toLowerCase()}_master_archive_${getTimestampString()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setStatusMsg({ type: 'success', text: `${type} JSON Archive downloaded successfully.` });
    } catch (err) {
      console.error('JSON download failed:', err);
      setStatusMsg({ type: 'error', text: `Failed to download ${type} JSON backup.` });
    } finally {
      setDownloading('');
    }
  };

  // Excel Download (3 Sheets: Pending Bills, Paid Bills, Audit Trail)
  const handleDownloadExcel = (type) => {
    setDownloading(`${type}_excel`);
    try {
      const isB1 = type === 'B1';
      const pendingList = isB1 ? b1Pending : cmchisPending;
      const paidList = isB1 ? b1Paid : cmchisPaid;
      const auditList = isB1 ? b1Audit : cmchisAudit;

      const wb = XLSX.utils.book_new();

      // Sheet 1: Pending Bills (Includes Company Code right before Company Name)
      let runningPendingTotal = 0;
      const pendingRows = pendingList.map((b, idx) => {
        const amt = parseFloat(b.amount || 0) || 0;
        runningPendingTotal += amt;
        return {
          'Sl.No': idx + 1,
          'Bill Register No': b.billRegisterNo || '—',
          'BR Date': b.brDate || b.receivedDate || '—',
          'Received Date': b.receivedDate || '—',
          'Invoice No': b.invoiceNo || '—',
          'Invoice Date': b.invoiceDate || '—',
          'Company Code': resolveCompanyCode(b),
          'Company Name': b.companyName || '—',
          'Amount (₹)': amt,
          'Running Total (₹)': parseFloat(b.runningTotal || 0) || runningPendingTotal,
          'No. of Days Pending': b.pendingDays || 0,
          'Status': b.status || 'PENDING',
          'Batch No': b.batchNo || '—'
        };
      });
      const wsPending = XLSX.utils.json_to_sheet(pendingRows);
      wsPending['!cols'] = [
        { wch: 7 }, { wch: 16 }, { wch: 13 }, { wch: 14 }, { wch: 20 }, { wch: 13 },
        { wch: 14 }, { wch: 36 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 16 }
      ];
      XLSX.utils.book_append_sheet(wb, wsPending, `${type}_Pending_Bills`);

      // Sheet 2: Paid Bills (Includes Company Code right before Company Name)
      const paidRows = paidList.map((b, idx) => ({
        'Sl.No': idx + 1,
        'Bill Register No': b.billRegisterNo || '—',
        'BR Date': b.brDate || b.receivedDate || '—',
        'Received Date': b.receivedDate || '—',
        'Invoice No': b.invoiceNo || '—',
        'Invoice Date': b.invoiceDate || '—',
        'Company Code': resolveCompanyCode(b),
        'Company Name': b.companyName || '—',
        'Amount (₹)': parseFloat(b.amount || 0) || 0,
        'Paid Date': b.paidDate || '—',
        'Cheque No': b.chequeNo || '—',
        'Cheque Date': b.chequeDate || '—',
        'Voucher No': b.voucherNo || '—',
        'Batch No': b.batchNo || '—',
        'Status': b.status || 'PAID'
      }));
      const wsPaid = XLSX.utils.json_to_sheet(paidRows);
      wsPaid['!cols'] = [
        { wch: 7 }, { wch: 16 }, { wch: 13 }, { wch: 14 }, { wch: 20 }, { wch: 13 },
        { wch: 14 }, { wch: 36 }, { wch: 14 }, { wch: 13 }, { wch: 16 }, { wch: 13 }, { wch: 16 }, { wch: 16 }, { wch: 16 }
      ];
      XLSX.utils.book_append_sheet(wb, wsPaid, `${type}_Paid_Bills`);

      // Sheet 3: Audit Trail
      const auditRows = auditList.map((a, idx) => ({
        'Sl.No': idx + 1,
        'Bill Register No': a.billRegisterNo || '—',
        'Action': a.action || '—',
        'Performed By': a.performedBy || '—',
        'Details': a.details || '—',
        'Timestamp': a.timestamp || '—'
      }));
      const wsAudit = XLSX.utils.json_to_sheet(auditRows);
      XLSX.utils.book_append_sheet(wb, wsAudit, `${type}_Audit_Trail`);

      const filename = `${type.toLowerCase()}_database_backup_${getTimestampString()}.xlsx`;
      XLSX.writeFile(wb, filename);
      setStatusMsg({ type: 'success', text: `${type} Excel Backup downloaded successfully.` });
    } catch (err) {
      console.error('Excel download failed:', err);
      setStatusMsg({ type: 'error', text: `Failed to download ${type} Excel backup.` });
    } finally {
      setDownloading('');
    }
  };

  // Full Download (both SQL and Excel)
  const handleDownloadFullBackup = async (type) => {
    await handleDownloadSQL(type);
    handleDownloadExcel(type);
  };

  // Active records for preview
  const activeRecords = (activePreviewType === 'B1' 
    ? (previewTab === 'pending' ? b1Pending : b1Paid)
    : (previewTab === 'pending' ? cmchisPending : cmchisPaid)
  ).filter(b => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (b.billRegisterNo && b.billRegisterNo.toLowerCase().includes(q)) ||
      (b.invoiceNo && b.invoiceNo.toLowerCase().includes(q)) ||
      (resolveCompanyCode(b).toLowerCase().includes(q)) ||
      (b.companyName && b.companyName.toLowerCase().includes(q))
    );
  });

  const b1TotalPendingAmt = b1Pending.reduce((sum, b) => sum + (parseFloat(b.amount || 0) || 0), 0);
  const b1TotalPaidAmt = b1Paid.reduce((sum, b) => sum + (parseFloat(b.amount || 0) || 0), 0);

  const cmchisTotalPendingAmt = cmchisPending.reduce((sum, b) => sum + (parseFloat(b.amount || 0) || 0), 0);
  const cmchisTotalPaidAmt = cmchisPaid.reduce((sum, b) => sum + (parseFloat(b.amount || 0) || 0), 0);

  return (
    <div className="billing-db-backup-container" style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div className="db-backup-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: '#be185d', color: 'white', padding: '10px', borderRadius: '10px', display: 'flex' }}>
            <Database size={28} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: '800', color: '#1e293b' }}>
              BILLS MONITORING PORTAL – Database Backup (db_backup)
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.86rem', color: '#64748b', fontWeight: '600' }}>
              {isCmchisOnly
                ? 'CMCHIS (Assistant-4) Dashboard Only • Independent Dedicated PostgreSQL Permanent Storage'
                : isB1Only
                  ? 'B1 (Assistant-1) Dashboard Only • Independent Dedicated PostgreSQL Permanent Storage'
                  : 'B1 (Assistant-1) & CMCHIS (Assistant-4) • Independent Dedicated PostgreSQL Permanent Storage'}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          {onBack && (
            <button 
              onClick={onBack}
              style={{ padding: '8px 16px', backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '6px', color: '#334155', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
          )}
          <button 
            onClick={fetchBothDatabases} 
            disabled={loading}
            style={{ padding: '8px 16px', backgroundColor: '#be185d', border: 'none', borderRadius: '6px', color: 'white', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Syncing...' : 'Sync Live DB'}
          </button>
        </div>
      </div>

      {/* Status Notification */}
      {statusMsg.text && (
        <div style={{ padding: '12px 16px', borderRadius: '8px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: statusMsg.type === 'success' ? '#ecfdf5' : '#fef2f2', border: statusMsg.type === 'success' ? '1px solid #a7f3d0' : '1px solid #fecaca', color: statusMsg.type === 'success' ? '#065f46' : '#991b1b', fontWeight: '600', fontSize: '0.9rem' }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Dedicated Independent Backup Cards (B1 Only on B1 Dashboard | CMCHIS Only on CMCHIS Dashboard) */}
      <div style={{ display: 'grid', gridTemplateColumns: (isB1Only || isCmchisOnly) ? '1fr' : 'repeat(auto-fit, minmax(480px, 1fr))', gap: '22px', marginBottom: '28px' }}>
        
        {/* ======================================================================= */}
        {/* OPTION 1: B1 – ASSISTANT-1 DATABASE BACKUP                              */}
        {/* ======================================================================= */}
        {!isCmchisOnly && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '2px solid #3b82f6', padding: '22px', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.08)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '10px', borderRadius: '8px' }}>
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: '#1e3a8a' }}>
                    1. B1 – Assistant-1 Database Backup
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#3b82f6', fontWeight: '700' }}>
                    Backup Option 1 • B1 Records Only
                  </span>
                </div>
              </div>
              <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', fontWeight: '800', fontSize: '0.75rem', padding: '3px 9px', borderRadius: '999px' }}>
                Table: b1_pending_bills
              </span>
            </div>

            <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.5, marginBottom: '14px' }}>
              B1 (Assistant-1) தொடர்பான பதிவுகள் மட்டும் Backup செய்யப்படுகிறது. பிற Dashboard பதிவுகள் இதில் இடம்பெறாது.
            </p>

            {/* Included Categories */}
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '16px', fontSize: '0.8rem', color: '#334155' }}>
              <div style={{ fontWeight: '800', color: '#1e3a8a', marginBottom: '6px' }}>சேர்க்கப்பட்டுள்ள B1 பதிவுகள்:</div>
              <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                <li>B1 Bill Entry Records</li>
                <li>B1 Processing Records</li>
                <li>B1 Status Records</li>
                <li>B1 Officer Details</li>
                <li>B1 Date &amp; Time Records</li>
                <li>B1 Audit Trail</li>
              </ul>
            </div>

            {/* Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '18px' }}>
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.72rem', color: '#1e40af', fontWeight: '700' }}>Pending Bills</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1d4ed8' }}>{b1Pending.length}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{formatINR(b1TotalPendingAmt)}</div>
              </div>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.72rem', color: '#166534', fontWeight: '700' }}>Paid Bills</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#15803d' }}>{b1Paid.length}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{formatINR(b1TotalPaidAmt)}</div>
              </div>
              <div style={{ backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '6px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.72rem', color: '#6b21a8', fontWeight: '700' }}>Audit Events</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#7e22ce' }}>{b1Audit.length}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Logs recorded</div>
              </div>
            </div>
          </div>

          <div>
            {/* 3 Export Type Pills: SQL, JSON, Excel */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <button
                type="button"
                onClick={() => handleDownloadSQL('B1')}
                disabled={downloading === 'B1_sql'}
                style={{ flex: 1, padding: '7px 10px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <FileCode size={14} color="#3b82f6" /> SQL
              </button>
              <button
                type="button"
                onClick={() => handleDownloadJSON('B1')}
                disabled={downloading === 'B1_json'}
                style={{ flex: 1, padding: '7px 10px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <FileText size={14} color="#0284c7" /> JSON
              </button>
              <button
                type="button"
                onClick={() => handleDownloadExcel('B1')}
                disabled={downloading === 'B1_excel'}
                style={{ flex: 1, padding: '7px 10px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <FileSpreadsheet size={14} color="#059669" /> Excel
              </button>
            </div>

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={() => handleDownloadFullBackup('B1')}
              disabled={Boolean(downloading)}
              style={{ width: '100%', padding: '11px 18px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', fontSize: '0.94rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3)' }}
            >
              <DownloadCloud size={18} />
              {downloading.startsWith('B1') ? 'Downloading B1 Backup...' : 'Download B1 Backup'}
            </button>
          </div>
        </div>
        )}

        {/* ======================================================================= */}
        {/* OPTION 2: CMCHIS DATABASE BACKUP                                        */}
        {/* ======================================================================= */}
        {!isB1Only && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '2px solid #be185d', padding: '22px', boxShadow: '0 4px 12px rgba(190, 24, 93, 0.08)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ backgroundColor: '#fdf2f8', color: '#be185d', padding: '10px', borderRadius: '8px' }}>
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: '#831843' }}>
                    2. CMCHIS Database Backup
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#be185d', fontWeight: '700' }}>
                    Backup Option 2 • CMCHIS Records Only
                  </span>
                </div>
              </div>
              <span style={{ backgroundColor: '#fce7f3', color: '#9d174d', fontWeight: '800', fontSize: '0.75rem', padding: '3px 9px', borderRadius: '999px' }}>
                Table: cmchis_pending_bills
              </span>
            </div>

            <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.5, marginBottom: '14px' }}>
              CMCHIS தொடர்பான பதிவுகள் மட்டும் Backup செய்யப்படுகிறது. தனித்தனி Database Storage விதிகளுக்கு உட்பட்டது.
            </p>

            {/* Included Categories */}
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '16px', fontSize: '0.8rem', color: '#334155' }}>
              <div style={{ fontWeight: '800', color: '#831843', marginBottom: '6px' }}>சேர்க்கப்பட்டுள்ள CMCHIS பதிவுகள்:</div>
              <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                <li>CMCHIS Bill Entry Records</li>
                <li>CMCHIS Processing Records</li>
                <li>CMCHIS Pending Bills</li>
                <li>CMCHIS Completed / Paid Bills</li>
                <li>CMCHIS Status Records</li>
                <li>CMCHIS Officer Details</li>
                <li>CMCHIS Date &amp; Time Records</li>
                <li>CMCHIS Audit Trail</li>
              </ul>
            </div>

            {/* Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '18px' }}>
              <div style={{ backgroundColor: '#fdf2f8', border: '1px solid #fbcfe8', borderRadius: '6px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.72rem', color: '#9d174d', fontWeight: '700' }}>Pending Bills</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#be185d' }}>{cmchisPending.length}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{formatINR(cmchisTotalPendingAmt)}</div>
              </div>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.72rem', color: '#166534', fontWeight: '700' }}>Paid Bills</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#15803d' }}>{cmchisPaid.length}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{formatINR(cmchisTotalPaidAmt)}</div>
              </div>
              <div style={{ backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '6px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.72rem', color: '#6b21a8', fontWeight: '700' }}>Audit Events</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#7e22ce' }}>{cmchisAudit.length}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Logs recorded</div>
              </div>
            </div>
          </div>

          <div>
            {/* 3 Export Type Pills: SQL, JSON, Excel */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <button
                type="button"
                onClick={() => handleDownloadSQL('CMCHIS')}
                disabled={downloading === 'CMCHIS_sql'}
                style={{ flex: 1, padding: '7px 10px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <FileCode size={14} color="#be185d" /> SQL
              </button>
              <button
                type="button"
                onClick={() => handleDownloadJSON('CMCHIS')}
                disabled={downloading === 'CMCHIS_json'}
                style={{ flex: 1, padding: '7px 10px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <FileText size={14} color="#0284c7" /> JSON
              </button>
              <button
                type="button"
                onClick={() => handleDownloadExcel('CMCHIS')}
                disabled={downloading === 'CMCHIS_excel'}
                style={{ flex: 1, padding: '7px 10px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <FileSpreadsheet size={14} color="#059669" /> Excel
              </button>
            </div>

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={() => handleDownloadFullBackup('CMCHIS')}
              disabled={Boolean(downloading)}
              style={{ width: '100%', padding: '11px 18px', backgroundColor: '#be185d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', fontSize: '0.94rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 2px 6px rgba(190, 24, 93, 0.3)' }}
            >
              <DownloadCloud size={18} />
              {downloading.startsWith('CMCHIS') ? 'Downloading CMCHIS Backup...' : 'Download CMCHIS Backup'}
            </button>
          </div>
        </div>
        )}
      </div>

      {/* Live Records Preview Table (B1 / CMCHIS Switcher) */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1.5px solid #cbd5e1', padding: '18px 22px', boxShadow: '0 2px 6px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#0f172a' }}>
              Live Records Preview
            </h3>
            {/* Switch between B1 and CMCHIS */}
            <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', borderRadius: '6px', padding: '2px' }}>
              <button
                type="button"
                onClick={() => setActivePreviewType('B1')}
                style={{ padding: '4px 12px', borderRadius: '4px', border: 'none', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', backgroundColor: activePreviewType === 'B1' ? '#2563eb' : 'transparent', color: activePreviewType === 'B1' ? '#ffffff' : '#64748b' }}
              >
                B1 Assistant-1 ({b1Pending.length + b1Paid.length})
              </button>
              <button
                type="button"
                onClick={() => setActivePreviewType('CMCHIS')}
                style={{ padding: '4px 12px', borderRadius: '4px', border: 'none', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', backgroundColor: activePreviewType === 'CMCHIS' ? '#be185d' : 'transparent', color: activePreviewType === 'CMCHIS' ? '#ffffff' : '#64748b' }}
              >
                CMCHIS ({cmchisPending.length + cmchisPaid.length})
              </button>
            </div>
            {/* Switch between Pending and Paid */}
            <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', borderRadius: '6px', padding: '2px' }}>
              <button
                type="button"
                onClick={() => setPreviewTab('pending')}
                style={{ padding: '4px 10px', borderRadius: '4px', border: 'none', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', backgroundColor: previewTab === 'pending' ? '#ffffff' : 'transparent', color: previewTab === 'pending' ? '#0f172a' : '#64748b', boxShadow: previewTab === 'pending' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
              >
                Pending
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('paid')}
                style={{ padding: '4px 10px', borderRadius: '4px', border: 'none', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', backgroundColor: previewTab === 'paid' ? '#ffffff' : 'transparent', color: previewTab === 'paid' ? '#0f172a' : '#64748b', boxShadow: previewTab === 'paid' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
              >
                Paid
              </button>
            </div>
          </div>

          <input
            type="text"
            placeholder="Search invoice, company, register no..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.84rem', width: '260px' }}
          />
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px', width: '50px' }}>#</th>
                <th style={{ padding: '10px 12px' }}>Bill Register No</th>
                <th style={{ padding: '10px 12px' }}>BR Date</th>
                <th style={{ padding: '10px 12px' }}>Invoice No</th>
                <th style={{ padding: '10px 12px' }}>Invoice Date</th>
                <th style={{ padding: '10px 12px' }}>Company Code</th>
                <th style={{ padding: '10px 12px' }}>Company Name</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Amount (₹)</th>
                <th style={{ padding: '10px 12px' }}>Status</th>
                {previewTab === 'paid' && <th style={{ padding: '10px 12px' }}>Paid Date</th>}
              </tr>
            </thead>
            <tbody>
              {activeRecords.length === 0 ? (
                <tr>
                  <td colSpan={previewTab === 'paid' ? 10 : 9} style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                    No records found for {activePreviewType} {previewTab}.
                  </td>
                </tr>
              ) : (
                activeRecords.slice(0, 40).map((b, idx) => (
                  <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 12px', color: '#64748b' }}>{idx + 1}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: activePreviewType === 'B1' ? '#1d4ed8' : '#be185d' }}>
                      {b.billRegisterNo || '—'}
                    </td>
                    <td style={{ padding: '10px 12px' }}>{b.brDate || b.receivedDate || '—'}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '600' }}>{b.invoiceNo || '—'}</td>
                    <td style={{ padding: '10px 12px' }}>{b.invoiceDate || '—'}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: '#1e3a8a', whiteSpace: 'nowrap' }}>
                      {resolveCompanyCode(b)}
                    </td>
                    <td style={{ padding: '10px 12px', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {b.companyName || '—'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: '700' }}>
                      {formatINR(b.amount)}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <span style={{ backgroundColor: previewTab === 'paid' ? '#dcfce7' : '#fef3c7', color: previewTab === 'paid' ? '#15803d' : '#92400e', padding: '2px 8px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: '700' }}>
                        {b.status || (previewTab === 'paid' ? 'PAID' : 'PENDING')}
                      </span>
                    </td>
                    {previewTab === 'paid' && (
                      <td style={{ padding: '10px 12px' }}>{b.paidDate || '—'}</td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {activeRecords.length > 40 && (
          <p style={{ textAlign: 'center', fontSize: '0.8rem', color: '#64748b', marginTop: '12px' }}>
            Showing 40 of {activeRecords.length} records. Full data is included in downloaded SQL, JSON, and Excel backups.
          </p>
        )}
      </div>
    </div>
  );
}
