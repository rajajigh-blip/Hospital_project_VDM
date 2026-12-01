import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Trash2, X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { deleteFromDbMaster } from '../utils/dbMasterStore';

const normInv = (v) => String(v || '').trim().replace(/\s+/g, '').replace(/[|/]/g, '-').toUpperCase();
const normComp = (v) => String(v || '').split(',')[0].trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

const formatDeletedTimestamp = () => {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy} ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}`;
};

const formatInvoiceDateSlash = (dateStr) => {
  if (!dateStr) return '—';
  const s = String(dateStr).trim();
  if (!s || s === '—' || s === '-') return '—';
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  return s;
};

const formatRupeesFull = (val) => {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function QuickDeleteModal({
  isOpen,
  onClose,
  liveBills = [],
  deletedByLabel = 'Assistant',
  dbMasterOnly = false,
  onBillDeleted = null,
}) {
  const [selectedCompanyKey, setSelectedCompanyKey] = useState('');
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));
  const [invoiceNumberPart, setInvoiceNumberPart] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  // Flow stages: null (typing) | 'CONFIRM' (Date & Amount displayed, press Enter to delete) | 'SUCCESS' (Bill Deleted Successfully, press Enter for next)
  const [pendingConfirmBill, setPendingConfirmBill] = useState(null);
  const [confirmStage, setConfirmStage] = useState(null);
  const [lastDeletedInfo, setLastDeletedInfo] = useState(null);
  const [sessionDeletedList, setSessionDeletedList] = useState([]);

  const invoiceInputRef = useRef(null);
  const confirmOkBtnRef = useRef(null);
  const executeDeleteRef = useRef(null);

  const companyOptions = useMemo(() => {
    const map = new Map();
    (liveBills || []).forEach((b) => {
      if (!b) return;
      const name = String(b.companyName || String(b.companyNameAndAddress || '').split(',')[0] || '').trim().toUpperCase();
      if (!name) return;
      const key = normComp(name);
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name,
          code: String(b.companyCode || '—').trim().toUpperCase(),
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [liveBills]);

  const yearOptions = useMemo(() => {
    const yrs = new Set([String(new Date().getFullYear()), '2026', '2025', '2024', '2023']);
    (liveBills || []).forEach((b) => {
      const m = String(b?.invoiceNo || '').trim().match(/^(\d{4})[-|/]/);
      if (m) yrs.add(m[1]);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [liveBills]);

  const selectedCompanyObj = useMemo(
    () => companyOptions.find((c) => c.key === selectedCompanyKey) || null,
    [companyOptions, selectedCompanyKey]
  );

  // Focus invoice input when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setPendingConfirmBill(null);
    setConfirmStage(null);
    const t = setTimeout(() => {
      invoiceInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, [isOpen]);

  // Keyboard flow: CONFIRM -> Enter executes permanent delete | SUCCESS -> Enter clears & returns to Invoice No.
  useEffect(() => {
    if (!isOpen) return;
    if (confirmStage === 'CONFIRM' && pendingConfirmBill) {
      const t = setTimeout(() => confirmOkBtnRef.current?.focus(), 25);
      const onKey = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          if (!isDeleting && typeof executeDeleteRef.current === 'function') {
            executeDeleteRef.current(pendingConfirmBill);
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setPendingConfirmBill(null);
          setConfirmStage(null);
          setTimeout(() => invoiceInputRef.current?.focus(), 25);
        }
      };
      window.addEventListener('keydown', onKey, true);
      return () => {
        clearTimeout(t);
        window.removeEventListener('keydown', onKey, true);
      };
    }

    if (confirmStage === 'SUCCESS') {
      const t = setTimeout(() => confirmOkBtnRef.current?.focus(), 25);
      const onKey = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          setConfirmStage(null);
          setPendingConfirmBill(null);
          setInvoiceNumberPart('');
          setTimeout(() => {
            invoiceInputRef.current?.focus();
          }, 30);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose?.();
        }
      };
      window.addEventListener('keydown', onKey, true);
      return () => {
        clearTimeout(t);
        window.removeEventListener('keydown', onKey, true);
      };
    }

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [isOpen, confirmStage, pendingConfirmBill, isDeleting, onClose]);

  const buildFullInvoiceNo = (rawPart) => {
    const clean = String(rawPart || '').trim().replace(/\s+/g, '').replace(/[|/]/g, '-');
    if (!clean) return '';
    if (/^\d{4}-/.test(clean)) return clean;
    return `${selectedYear}-${clean}`;
  };

  // Instant 0ms Live Search Preview as user types Invoice Number (MUST stay above early return!)
  const liveSearchPreview = useMemo(() => {
    const raw = String(invoiceNumberPart || '').trim();
    if (!raw) return { exact: null, suggestions: [] };
    const full = buildFullInvoiceNo(raw);
    const fullNorm = normInv(full);
    const rawNorm = normInv(raw);
    const exactList = [];
    const partialList = [];
    for (const b of liveBills || []) {
      if (!b) continue;
      if (selectedCompanyKey) {
        const bCompKey = normComp(b.companyName || b.companyNameAndAddress);
        if (bCompKey !== selectedCompanyKey) continue;
      }
      const invN = normInv(b.invoiceNo);
      if (!invN) continue;
      if (invN === fullNorm) {
        exactList.push(b);
      } else if (invN.startsWith(fullNorm) || (rawNorm.length >= 2 && invN.includes(rawNorm))) {
        if (partialList.length < 5) partialList.push(b);
      }
    }
    return { exact: exactList[0] || null, exactCount: exactList.length, suggestions: partialList };
  }, [invoiceNumberPart, selectedYear, selectedCompanyKey, liveBills]);

  if (!isOpen) return null;

  // Step 1: Enter on Invoice No. -> Find match -> Display Invoice Date & Amount + Show Confirmation
  const requestConfirmDelete = (overrideBill = null) => {
    if (isDeleting || confirmStage) return;
    setErrorMsg('');
    const fullInvoiceNo = overrideBill ? String(overrideBill.invoiceNo || '').trim() : buildFullInvoiceNo(invoiceNumberPart);
    if (!fullInvoiceNo || fullInvoiceNo === `${selectedYear}-`) {
      setErrorMsg('Please enter an Invoice Number to delete.');
      invoiceInputRef.current?.focus();
      return;
    }

    let targetBill = overrideBill;
    if (!targetBill) {
      const targetInvNorm = normInv(fullInvoiceNo);
      const matches = (liveBills || []).filter((b) => {
        if (!b) return false;
        if (normInv(b.invoiceNo) !== targetInvNorm) return false;
        if (selectedCompanyKey) {
          const bCompKey = normComp(b.companyName || b.companyNameAndAddress);
          if (bCompKey !== selectedCompanyKey) return false;
        }
        return true;
      });

      if (matches.length === 0) {
        setErrorMsg(
          `⚠️ Invoice "${fullInvoiceNo}"${selectedCompanyObj ? ` (${selectedCompanyObj.name})` : ''} not found in live bills. Delete cancelled.`
        );
        invoiceInputRef.current?.focus();
        invoiceInputRef.current?.select();
        return;
      }

      if (matches.length > 1 && !selectedCompanyKey) {
        setErrorMsg(
          `⚠️ Multiple companies have Invoice "${fullInvoiceNo}". Please select the exact Company Name above first.`
        );
        return;
      }
      targetBill = matches[0];
    }

    setPendingConfirmBill(targetBill);
    setConfirmStage('CONFIRM');
  };

  // Step 2: Enter on Confirmation -> Permanent Delete -> Success Message -> Enter -> Next Invoice No.
  const executeQuickDelete = async (targetBill) => {
    if (!targetBill || isDeleting) return;
    setErrorMsg('');
    const fullInvoiceNo = String(targetBill.invoiceNo || '').trim() || buildFullInvoiceNo(invoiceNumberPart);

    setIsDeleting(true);
    try {
      if (dbMasterOnly) {
        // STRICT DATABASE SEPARATION: Delete ONLY from independent DB MASTER — NEVER touch B1 / CMCHIS / PostgreSQL
        deleteFromDbMaster([targetBill]);
      } else {
        const res = await fetch('/api/bills-workflow-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'DELETE_BILL_SYNC',
            fastMode: true,
            ids: targetBill.id != null ? [targetBill.id] : [],
            regNos: targetBill.billRegisterNo ? [targetBill.billRegisterNo] : [],
            companyCode: targetBill.companyCode || selectedCompanyObj?.code || '',
            companyName: targetBill.companyName || targetBill.companyNameAndAddress || selectedCompanyObj?.name || '',
            invoiceNo: targetBill.invoiceNo || fullInvoiceNo,
            deletedBy: `${deletedByLabel} (Quick Delete)`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
          setErrorMsg(data?.message || 'Delete Failed! PostgreSQL deletion could not be confirmed.');
          invoiceInputRef.current?.focus();
          return;
        }

        // Broadcast across B1/CMCHIS tabs (DO NOT touch DB MASTER — strict database separation)
        try {
          localStorage.setItem('ghvdm_last_sql_mutation_ts', String(Date.now()));
          const bc = new BroadcastChannel('hospital_bills_sync');
          bc.postMessage({ type: 'BILLS_DELETED', billRegisterNo: targetBill.billRegisterNo, invoiceNo: targetBill.invoiceNo });
          bc.close();
          const sc = new BroadcastChannel('hospital_sync_channel');
          sc.postMessage({ type: 'BILLS_DELETED', billRegisterNo: targetBill.billRegisterNo, invoiceNo: targetBill.invoiceNo });
          sc.close();
        } catch (bcErr) {}
      }

      const deletedRecord = {
        billRegisterNo: targetBill.billRegisterNo || '—',
        companyCode: targetBill.companyCode || selectedCompanyObj?.code || '—',
        companyName: String(targetBill.companyName || String(targetBill.companyNameAndAddress || '').split(',')[0] || selectedCompanyObj?.name || '—').trim().toUpperCase(),
        year: selectedYear,
        invoiceNo: targetBill.invoiceNo || fullInvoiceNo,
        invoiceDate: formatInvoiceDateSlash(targetBill.invoiceDate || targetBill.receivedDate),
        amount: Number(targetBill.amount ?? targetBill.invoiceAmount) || 0,
        deletedOn: formatDeletedTimestamp(),
      };

      setLastDeletedInfo(deletedRecord);
      setSessionDeletedList((prev) => [deletedRecord, ...prev]);
      if (typeof onBillDeleted === 'function') {
        await Promise.resolve(onBillDeleted(targetBill));
      }

      // Move to Success Stage -> Enter -> Next Invoice No.
      setPendingConfirmBill(null);
      setConfirmStage('SUCCESS');
    } catch (err) {
      setErrorMsg('Network error while deleting from PostgreSQL. Please retry.');
      setPendingConfirmBill(null);
      setConfirmStage(null);
      invoiceInputRef.current?.focus();
    } finally {
      setIsDeleting(false);
    }
  };
  executeDeleteRef.current = executeQuickDelete;

  const activePreviewBill = pendingConfirmBill || (confirmStage === 'SUCCESS' ? lastDeletedInfo : liveSearchPreview.exact);
  const displayPreviewDate = activePreviewBill
    ? (confirmStage === 'SUCCESS' ? activePreviewBill.invoiceDate : formatInvoiceDateSlash(activePreviewBill.invoiceDate || activePreviewBill.receivedDate))
    : '—';
  const displayPreviewAmount = activePreviewBill
    ? formatRupeesFull(activePreviewBill.amount ?? activePreviewBill.invoiceAmount)
    : '—';

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100002,
        backgroundColor: 'rgba(15, 23, 42, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          borderRadius: '0.85rem',
          border: '2px solid #1e3a8a',
          boxShadow: '0 24px 55px rgba(15, 23, 42, 0.35)',
          overflow: 'hidden',
        }}
      >
        {/* Top Navy Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f294a 0%, #1d4ed8 100%)',
            color: '#ffffff',
            padding: '0.7rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontWeight: '900', fontSize: '1.04rem' }}>
            <Trash2 size={20} color="#fecaca" />
            <span>{dbMasterOnly ? 'DB MASTER Quick Delete (Independent DB Only)' : 'Company-wise Quick Delete (Invoice / Voucher)'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,0.16)', border: 'none', color: '#ffffff', borderRadius: '0.35rem', padding: '0.25rem 0.45rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
            title="Close (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '0.95rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.7rem', overflowY: 'auto' }}>
          {/* Row 1: Company Name + Code */}
          <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr auto', gap: '0.55rem', alignItems: 'center' }}>
            <label style={{ fontWeight: '800', fontSize: '0.86rem', color: '#7f1d1d', backgroundColor: '#fef2f2', padding: '0.42rem 0.65rem', borderRadius: '0.38rem', textAlign: 'right' }}>
              Company Name :
            </label>
            <select
              value={selectedCompanyKey}
              onChange={(e) => {
                setSelectedCompanyKey(e.target.value);
                setErrorMsg('');
                setTimeout(() => invoiceInputRef.current?.focus(), 20);
              }}
              style={{ padding: '0.45rem 0.65rem', borderRadius: '0.4rem', border: '1.5px solid #94a3b8', fontWeight: '800', fontSize: '0.88rem', color: '#0f172a', backgroundColor: '#ffffff' }}
            >
              <option value="">All Companies ({companyOptions.length})</option>
              {companyOptions.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#eff6ff', border: '1.5px solid #bfdbfe', padding: '0.36rem 0.65rem', borderRadius: '0.4rem', fontSize: '0.82rem', fontWeight: '800', color: '#1e3a8a', whiteSpace: 'nowrap' }}>
              Code: <span>{selectedCompanyObj ? selectedCompanyObj.code : 'ALL'}</span>
            </div>
          </div>

          {/* Row 2: Invoice Year (Select Once — Locked) */}
          <div style={{ display: 'grid', gridTemplateColumns: '140px 130px 1fr', gap: '0.55rem', alignItems: 'center' }}>
            <label style={{ fontWeight: '800', fontSize: '0.86rem', color: '#7f1d1d', backgroundColor: '#fef2f2', padding: '0.42rem 0.65rem', borderRadius: '0.38rem', textAlign: 'right' }}>
              Invoice Year * :
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setErrorMsg('');
                setTimeout(() => invoiceInputRef.current?.focus(), 20);
              }}
              style={{ padding: '0.45rem 0.65rem', borderRadius: '0.4rem', border: '1.5px solid #94a3b8', fontWeight: '900', fontSize: '0.96rem', color: '#0f172a', backgroundColor: '#f8fafc' }}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#15803d', backgroundColor: '#dcfce7', border: '1px solid #86efac', padding: '0.35rem 0.65rem', borderRadius: '0.38rem' }}>
              ✓ Year Locked (Same for next deletions)
            </span>
          </div>

          {/* Row 3: Invoice Number — Continuous Keyboard Entry */}
          <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr auto', gap: '0.55rem', alignItems: 'center' }}>
            <label style={{ fontWeight: '800', fontSize: '0.86rem', color: '#7f1d1d', backgroundColor: '#fef2f2', padding: '0.48rem 0.65rem', borderRadius: '0.38rem', textAlign: 'right' }}>
              Invoice Number * :
            </label>
            <div style={{ display: 'flex', alignItems: 'stretch', border: '2px solid #2563eb', borderRadius: '0.45rem', overflow: 'hidden', backgroundColor: '#ffffff' }}>
              <span style={{ padding: '0.5rem 0.75rem', backgroundColor: '#f1f5f9', borderRight: '1.5px solid #cbd5e1', fontWeight: '900', fontSize: '1.05rem', color: '#0f172a', userSelect: 'none' }}>
                {selectedYear}-
              </span>
              <input
                ref={invoiceInputRef}
                type="text"
                disabled={isDeleting || Boolean(confirmStage)}
                value={invoiceNumberPart}
                onChange={(e) => {
                  setInvoiceNumberPart(e.target.value.replace(/\s+/g, ''));
                  setErrorMsg('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    requestConfirmDelete();
                  }
                }}
                placeholder="Type number (e.g. 767) & press ENTER"
                style={{ flex: 1, border: 'none', outline: 'none', padding: '0.5rem 0.75rem', fontSize: '1.08rem', fontWeight: '900', color: '#1e3a8a' }}
              />
            </div>
            <button
              type="button"
              disabled={isDeleting || Boolean(confirmStage)}
              onClick={() => requestConfirmDelete()}
              style={{
                padding: '0.52rem 0.9rem',
                borderRadius: '0.42rem',
                border: '1.5px solid #93c5fd',
                backgroundColor: '#eff6ff',
                color: '#1e3a8a',
                fontWeight: '900',
                fontSize: '0.82rem',
                cursor: isDeleting || confirmStage ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {isDeleting ? 'Deleting…' : 'Press ENTER to Fetch Details'}
            </button>
          </div>

          {/* Row 4: Prominent Read-Only Locked Invoice Date & Invoice Amount Display */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ fontWeight: '800', fontSize: '0.82rem', color: '#1e3a8a', backgroundColor: '#eff6ff', padding: '0.42rem 0.6rem', borderRadius: '0.38rem', whiteSpace: 'nowrap' }}>
                Invoice Date :
              </span>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.38rem 0.65rem', borderRadius: '0.42rem', backgroundColor: '#f1f5f9', border: '1.5px solid #cbd5e1', color: '#14532d', fontWeight: '900', fontSize: '1.08rem', letterSpacing: '0.3px', userSelect: 'none' }} title="Read-only Invoice Date">
                <span style={{ flex: 1, textAlign: 'center' }}>{displayPreviewDate}</span>
                <span style={{ fontSize: '0.82rem', opacity: 0.7 }}>🔒</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ fontWeight: '800', fontSize: '0.82rem', color: '#1e3a8a', backgroundColor: '#eff6ff', padding: '0.42rem 0.6rem', borderRadius: '0.38rem', whiteSpace: 'nowrap' }}>
                Invoice Amount :
              </span>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.38rem 0.65rem', borderRadius: '0.42rem', backgroundColor: '#f1f5f9', border: '1.5px solid #cbd5e1', color: '#1d4ed8', fontWeight: '900', fontSize: '1.08rem', userSelect: 'none' }} title="Read-only Invoice Amount">
                <span style={{ flex: 1, textAlign: 'center' }}>{displayPreviewAmount}</span>
                <span style={{ fontSize: '0.82rem', opacity: 0.7 }}>🔒</span>
              </div>
            </div>
          </div>

          {/* Quick-Pick Suggestions (while typing before exact match) */}
          {!confirmStage && invoiceNumberPart.trim() !== '' && !liveSearchPreview.exact && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {liveSearchPreview.suggestions.length > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.45rem', padding: '0.38rem 0.65rem', fontSize: '0.76rem' }}>
                  <span style={{ fontWeight: '800', color: '#475569' }}>Quick Matches:</span>
                  {liveSearchPreview.suggestions.map((sb, i) => (
                    <button
                      key={`${sb.billRegisterNo}-${sb.invoiceNo}-${i}`}
                      type="button"
                      onClick={() => requestConfirmDelete(sb)}
                      style={{ padding: '0.2rem 0.55rem', borderRadius: '999px', border: '1px solid #93c5fd', backgroundColor: '#ffffff', color: '#1d4ed8', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer' }}
                      title="Click to confirm delete"
                    >
                      {sb.invoiceNo} ({formatRupeesFull(sb.amount ?? sb.invoiceAmount)})
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.76rem', fontWeight: '700', color: '#b45309', paddingLeft: '0.25rem' }}>
                  No live bill matching "{buildFullInvoiceNo(invoiceNumberPart)}" yet…
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#fee2e2', border: '1.5px solid #ef4444', color: '#991b1b', padding: '0.55rem 0.85rem', borderRadius: '0.45rem', fontWeight: '800', fontSize: '0.84rem' }}>
              <AlertTriangle size={17} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Stage 1: Delete Confirmation Card (Enter -> Permanent Delete | Esc -> Cancel) */}
          {confirmStage === 'CONFIRM' && pendingConfirmBill && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                backgroundColor: '#fffbeb',
                border: '2px solid #f59e0b',
                borderRadius: '0.55rem',
                overflow: 'hidden',
              }}
            >
              <div style={{ backgroundColor: '#fef3c7', padding: '0.42rem 0.85rem', borderBottom: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#b91c1c', fontWeight: '900', fontSize: '0.94rem' }}>
                <Trash2 size={17} color="#dc2626" />
                <span>Delete Confirmation</span>
              </div>
              <div style={{ padding: '0.2rem 0.9rem 0.7rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.84rem', color: '#0f172a' }}>
                <div style={{ fontWeight: '800' }}>
                  Company : {String(pendingConfirmBill.companyName || String(pendingConfirmBill.companyNameAndAddress || '').split(',')[0] || '').toUpperCase()} ({pendingConfirmBill.companyCode || selectedCompanyObj?.code || '—'})
                </div>
                <div style={{ fontWeight: '800', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <span>Invoice No : <strong style={{ color: '#b91c1c' }}>{pendingConfirmBill.invoiceNo}</strong></span>
                  <span style={{ color: '#94a3b8' }}>|</span>
                  <span>Invoice Date : <strong style={{ color: '#15803d' }}>{formatInvoiceDateSlash(pendingConfirmBill.invoiceDate || pendingConfirmBill.receivedDate)}</strong></span>
                  <span style={{ color: '#94a3b8' }}>|</span>
                  <span>Invoice Amount : <strong style={{ color: '#1d4ed8' }}>{formatRupeesFull(pendingConfirmBill.amount ?? pendingConfirmBill.invoiceAmount)}</strong></span>
                </div>
                <div style={{ textAlign: 'center', fontWeight: '900', color: '#dc2626', fontSize: '0.9rem', marginTop: '0.15rem' }}>
                  Do you want to permanently delete this bill?
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.65rem', marginTop: '0.25rem' }}>
                  <button
                    ref={confirmOkBtnRef}
                    type="button"
                    autoFocus
                    disabled={isDeleting}
                    onClick={() => executeQuickDelete(pendingConfirmBill)}
                    style={{
                      padding: '0.46rem 1.2rem',
                      borderRadius: '0.42rem',
                      border: 'none',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      fontWeight: '900',
                      fontSize: '0.88rem',
                      cursor: isDeleting ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isDeleting ? 'Deleting…' : '✓ Yes – Delete (Enter)'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => {
                      setPendingConfirmBill(null);
                      setConfirmStage(null);
                      setTimeout(() => invoiceInputRef.current?.focus(), 25);
                    }}
                    style={{ padding: '0.46rem 1.1rem', borderRadius: '0.42rem', border: '1.5px solid #fca5a5', backgroundColor: '#ffffff', color: '#dc2626', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    ✕ No – Cancel (Esc)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Stage 2: Success Banner (Enter -> Next Invoice No.) */}
          {confirmStage === 'SUCCESS' && lastDeletedInfo && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                backgroundColor: '#dcfce7',
                border: '2px solid #16a34a',
                borderRadius: '0.55rem',
                padding: '0.65rem 0.9rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <CheckCircle2 size={26} color="#16a34a" />
                <div>
                  <div style={{ fontWeight: '900', fontSize: '0.98rem', color: '#14532d' }}>
                    Bill Deleted Successfully!
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#166534' }}>
                    Company: {lastDeletedInfo.companyName} | Invoice No: {lastDeletedInfo.invoiceNo} (BR: {lastDeletedInfo.billRegisterNo})
                  </div>
                </div>
              </div>
              <button
                ref={confirmOkBtnRef}
                type="button"
                autoFocus
                onClick={() => {
                  setConfirmStage(null);
                  setPendingConfirmBill(null);
                  setInvoiceNumberPart('');
                  setTimeout(() => invoiceInputRef.current?.focus(), 30);
                }}
                style={{
                  padding: '0.48rem 1.15rem',
                  borderRadius: '0.45rem',
                  border: 'none',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  fontWeight: '900',
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                OK (Enter)
              </button>
            </div>
          )}

          {/* Deleted Invoices List (Current Session) */}
          <div style={{ border: '1.5px solid #fecaca', borderRadius: '0.5rem', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#fef2f2', padding: '0.4rem 0.75rem', fontWeight: '900', fontSize: '0.82rem', color: '#991b1b', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>🗑️ Deleted Invoices (Current Session) — {sessionDeletedList.length}</span>
              {selectedCompanyObj && <span>{selectedCompanyObj.code}</span>}
            </div>
            <div style={{ maxHeight: '175px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem' }}>
                <thead style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0 }}>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '0.35rem 0.35rem', textAlign: 'center' }}>Sl.No</th>
                    <th style={{ padding: '0.35rem 0.35rem', textAlign: 'center' }}>Code</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'left' }}>Company Name</th>
                    <th style={{ padding: '0.35rem 0.35rem', textAlign: 'center' }}>Year</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'center' }}>Invoice Number</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'center' }}>Invoice Date</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'right' }}>Invoice Amount</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'center' }}>Deleted On</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionDeletedList.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ padding: '0.9rem', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>
                        No bills deleted in this session yet. Type an Invoice Number and press ENTER.
                      </td>
                    </tr>
                  ) : (
                    sessionDeletedList.map((item, idx) => (
                      <tr key={`${item.billRegisterNo}-${item.invoiceNo}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx === 0 ? '#fefce8' : '#ffffff' }}>
                        <td style={{ padding: '0.32rem 0.35rem', textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                        <td style={{ padding: '0.32rem 0.35rem', textAlign: 'center', fontWeight: '800', color: '#3730a3' }}>{item.companyCode}</td>
                        <td style={{ padding: '0.32rem 0.45rem', fontWeight: '700', color: '#0f172a' }}>{item.companyName}</td>
                        <td style={{ padding: '0.32rem 0.35rem', textAlign: 'center', fontWeight: '700' }}>{item.year}</td>
                        <td style={{ padding: '0.32rem 0.45rem', textAlign: 'center', fontWeight: '900', color: '#b91c1c', whiteSpace: 'nowrap' }}>{item.invoiceNo}</td>
                        <td style={{ padding: '0.32rem 0.4rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <span style={{ backgroundColor: '#dcfce7', color: '#14532d', padding: '0.15rem 0.45rem', borderRadius: '0.3rem', fontWeight: '800' }}>{item.invoiceDate}</span>
                        </td>
                        <td style={{ padding: '0.32rem 0.45rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '0.15rem 0.45rem', borderRadius: '0.3rem', fontWeight: '900' }}>{formatRupeesFull(item.amount)}</span>
                        </td>
                        <td style={{ padding: '0.32rem 0.45rem', textAlign: 'center', color: '#475569', fontSize: '0.72rem' }}>{item.deletedOn}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Hint */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.45rem', padding: '0.42rem 0.75rem', fontSize: '0.76rem', fontWeight: '700', color: '#1e3a8a' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Info size={15} /> Invoice No. → Enter → Date &amp; Amount → Confirm (Enter) → Success (Enter) → Next Invoice No.
            </span>
            <button
              type="button"
              onClick={onClose}
              style={{ padding: '0.28rem 0.75rem', borderRadius: '0.35rem', border: '1px solid #fca5a5', backgroundColor: '#ffffff', color: '#dc2626', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer' }}
            >
              ✕ Close (Esc)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
