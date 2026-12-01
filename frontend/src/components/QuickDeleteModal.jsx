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
  // 2-step confirmation stage: null | 'STEP_1' ("Bill Deleted Successfully") | 'STEP_2' ("Deleted Successfully")
  const [confirmStage, setConfirmStage] = useState(null);
  const [lastDeletedInfo, setLastDeletedInfo] = useState(null);
  const [sessionDeletedList, setSessionDeletedList] = useState([]);

  const invoiceInputRef = useRef(null);
  const confirmOkBtnRef = useRef(null);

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
    setConfirmStage(null);
    const t = setTimeout(() => {
      invoiceInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, [isOpen]);

  // Auto-focus OK button during Step 1 / Step 2 confirmation & handle Enter / Escape globally while open
  useEffect(() => {
    if (!isOpen) return;
    if (confirmStage) {
      const t = setTimeout(() => confirmOkBtnRef.current?.focus(), 25);
      const onKey = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          if (confirmStage === 'STEP_1') {
            setConfirmStage('STEP_2');
          } else {
            setConfirmStage(null);
            setInvoiceNumberPart('');
            setTimeout(() => {
              invoiceInputRef.current?.focus();
            }, 30);
          }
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
  }, [isOpen, confirmStage, onClose]);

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

  const executeQuickDelete = async (overrideBill = null) => {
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
        amount: Math.round(Number(targetBill.amount ?? targetBill.invoiceAmount) || 0),
        deletedOn: formatDeletedTimestamp(),
      };

      setLastDeletedInfo(deletedRecord);
      setSessionDeletedList((prev) => [deletedRecord, ...prev]);
      if (typeof onBillDeleted === 'function') {
        await Promise.resolve(onBillDeleted(targetBill));
      }

      // Enter 2-step confirmation loop: Step 1 -> Enter -> Step 2 -> Enter -> Invoice Input
      setConfirmStage('STEP_1');
    } catch (err) {
      setErrorMsg('Network error while deleting from PostgreSQL. Please retry.');
      invoiceInputRef.current?.focus();
    } finally {
      setIsDeleting(false);
    }
  };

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
                    executeQuickDelete();
                  }
                }}
                placeholder="Type number (e.g. 449) & press ENTER"
                style={{ flex: 1, border: 'none', outline: 'none', padding: '0.5rem 0.75rem', fontSize: '1.08rem', fontWeight: '900', color: '#1e3a8a' }}
              />
            </div>
            <button
              type="button"
              disabled={isDeleting || Boolean(confirmStage)}
              onClick={executeQuickDelete}
              style={{
                padding: '0.52rem 0.9rem',
                borderRadius: '0.42rem',
                border: '1.5px solid #dc2626',
                backgroundColor: '#fee2e2',
                color: '#b91c1c',
                fontWeight: '900',
                fontSize: '0.82rem',
                cursor: isDeleting || confirmStage ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {isDeleting ? 'Deleting…' : 'Press ENTER to Delete'}
            </button>
          </div>

          {/* Instant 0ms Live Search Match Preview & Quick-Pick Suggestions */}
          {!confirmStage && invoiceNumberPart.trim() !== '' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {liveSearchPreview.exact ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.45rem', backgroundColor: '#eff6ff', border: '1.5px solid #3b82f6', borderRadius: '0.45rem', padding: '0.42rem 0.75rem', fontSize: '0.82rem', fontWeight: '800', color: '#1e3a8a' }}>
                  <span>
                    ✓ Match Ready: <strong>{liveSearchPreview.exact.billRegisterNo}</strong> • {String(liveSearchPreview.exact.companyName || String(liveSearchPreview.exact.companyNameAndAddress || '').split(',')[0] || '').toUpperCase()} • <strong>{liveSearchPreview.exact.invoiceNo}</strong> • ₹{Math.round(Number(liveSearchPreview.exact.amount ?? liveSearchPreview.exact.invoiceAmount) || 0).toLocaleString('en-IN')}
                  </span>
                  <span style={{ color: '#dc2626', fontSize: '0.76rem' }}>Press ENTER to Delete Instantly</span>
                </div>
              ) : liveSearchPreview.suggestions.length > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.45rem', padding: '0.38rem 0.65rem', fontSize: '0.76rem' }}>
                  <span style={{ fontWeight: '800', color: '#475569' }}>Quick Matches:</span>
                  {liveSearchPreview.suggestions.map((sb, i) => (
                    <button
                      key={`${sb.billRegisterNo}-${sb.invoiceNo}-${i}`}
                      type="button"
                      onClick={() => executeQuickDelete(sb)}
                      style={{ padding: '0.2rem 0.55rem', borderRadius: '999px', border: '1px solid #93c5fd', backgroundColor: '#ffffff', color: '#1d4ed8', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer' }}
                      title="Click to delete immediately"
                    >
                      {sb.invoiceNo} (₹{Math.round(Number(sb.amount ?? sb.invoiceAmount) || 0).toLocaleString('en-IN')})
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

          {/* 2-Step Keyboard Confirmation Banner */}
          {confirmStage && lastDeletedInfo && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                backgroundColor: confirmStage === 'STEP_1' ? '#dcfce7' : '#d1fae5',
                border: '2px solid #16a34a',
                borderRadius: '0.55rem',
                padding: '0.65rem 0.9rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <CheckCircle2 size={26} color="#16a34a" />
                <div>
                  <div style={{ fontWeight: '900', fontSize: '0.98rem', color: '#14532d' }}>
                    {confirmStage === 'STEP_1' ? 'Bill Deleted Successfully!' : 'Deleted Successfully!'}
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#166534' }}>
                    {confirmStage === 'STEP_1'
                      ? `Company: ${lastDeletedInfo.companyName} | Invoice No: ${lastDeletedInfo.invoiceNo} (BR: ${lastDeletedInfo.billRegisterNo})`
                      : `Audit Logged & Synced. Press ENTER to delete next Invoice Number.`}
                  </div>
                </div>
              </div>
              <button
                ref={confirmOkBtnRef}
                type="button"
                autoFocus
                onClick={() => {
                  if (confirmStage === 'STEP_1') {
                    setConfirmStage('STEP_2');
                  } else {
                    setConfirmStage(null);
                    setInvoiceNumberPart('');
                    setTimeout(() => invoiceInputRef.current?.focus(), 30);
                  }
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
                {confirmStage === 'STEP_1' ? 'OK (Enter)' : 'Next Invoice (Enter)'}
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
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0 }}>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'center' }}>Sl.No</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'center' }}>Code</th>
                    <th style={{ padding: '0.35rem 0.5rem', textAlign: 'left' }}>Company Name</th>
                    <th style={{ padding: '0.35rem 0.45rem', textAlign: 'center' }}>Year</th>
                    <th style={{ padding: '0.35rem 0.5rem', textAlign: 'left' }}>Invoice Number</th>
                    <th style={{ padding: '0.35rem 0.5rem', textAlign: 'center' }}>Deleted On</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionDeletedList.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '0.9rem', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>
                        No bills deleted in this session yet. Type an Invoice Number and press ENTER.
                      </td>
                    </tr>
                  ) : (
                    sessionDeletedList.map((item, idx) => (
                      <tr key={`${item.billRegisterNo}-${item.invoiceNo}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx === 0 ? '#fefce8' : '#ffffff' }}>
                        <td style={{ padding: '0.32rem 0.45rem', textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                        <td style={{ padding: '0.32rem 0.45rem', textAlign: 'center', fontWeight: '800', color: '#3730a3' }}>{item.companyCode}</td>
                        <td style={{ padding: '0.32rem 0.5rem', fontWeight: '700', color: '#0f172a' }}>{item.companyName}</td>
                        <td style={{ padding: '0.32rem 0.45rem', textAlign: 'center', fontWeight: '700' }}>{item.year}</td>
                        <td style={{ padding: '0.32rem 0.5rem', fontWeight: '900', color: '#b91c1c' }}>{item.invoiceNo}</td>
                        <td style={{ padding: '0.32rem 0.5rem', textAlign: 'center', color: '#475569' }}>{item.deletedOn}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Hint */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.45rem', padding: '0.42rem 0.75rem', fontSize: '0.78rem', fontWeight: '700', color: '#1e3a8a' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Info size={15} /> Enter next Invoice Number → ENTER → OK (Enter) → Deleted (Enter) → Repeat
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
