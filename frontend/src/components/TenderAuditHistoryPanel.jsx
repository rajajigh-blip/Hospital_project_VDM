import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import {
  ShieldCheck,
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Unlock,
  RefreshCw,
  Filter,
} from 'lucide-react';
import {
  loadTenderAuditHistory,
  syncAuditHistoryWithServer,
  deriveAuditStatusLabel,
} from '../utils/tenderAuditAndDateService';

const DASHBOARD_ROLES = [
  'ALL',
  'Ward Medical Officer',
  'Chief Pharmacist',
  'QA Pharmacist',
  'Tender Assistant',
  'Hospital Superintendent',
  'JAO',
  'CCSMO',
  'Chief Civil Surgeon / Medical Officer',
];

const AUDIT_ACTIONS = [
  'ALL',
  'New Quotation Entry',
  'Save / Update',
  'Ward Medical Officer Name Update',
  'Add Item',
  'Remove Item',
  'Quantity Modification',
  'File Upload',
  'Forward to Chief Pharmacist',
  'Approval / Rejection / Return',
  'Status Changes',
  'View Details',
  'Created',
  'Saved',
  'Verified',
  'Forwarded',
  'Approved',
  'Rejected',
  'Locked',
  'Unlocked',
];

function formatDisplayAuditDateTime(dateTimeStr) {
  if (!dateTimeStr) return '—';
  return String(dateTimeStr).trim().replace(/^(\d{2})-(\d{2})-(\d{4})/, '$1/$2/$3');
}

function parseAuditDateToComparable(dateTimeStr) {
  if (!dateTimeStr) return null;
  // Format: DD/MM/YYYY HH:MM:SS or DD-MM-YYYY hh:mm:ss AM/PM or YYYY-MM-DD
  const datePart = String(dateTimeStr).trim().split(' ')[0].replace(/[/.]/g, '-');
  const p = datePart.split('-');
  if (p.length === 3) {
    if (p[0].length === 4) {
      return `${p[0]}-${p[1].padStart(2, '0')}-${p[2].padStart(2, '0')}`;
    }
    return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
  }
  return null;
}

export default function TenderAuditHistoryPanel({ defaultReferenceNo = '' }) {
  const [auditList, setAuditList] = useState(() => loadTenderAuditHistory());
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(true);
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [adminErr, setAdminErr] = useState('');

  // Filters: Reference No., Role, User, Action, From Date, To Date
  const [refFilter, setRefFilter] = useState(defaultReferenceNo || 'ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [userFilter, setUserFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [fromDateFilter, setFromDateFilter] = useState('');
  const [toDateFilter, setToDateFilter] = useState('');
  const [syncing, setSyncing] = useState(false);

  const refreshAuditLogs = async () => {
    setSyncing(true);
    setAuditList(loadTenderAuditHistory());
    try {
      const merged = await syncAuditHistoryWithServer();
      if (Array.isArray(merged)) {
        setAuditList(merged);
      }
    } catch {}
    setSyncing(false);
  };

  useEffect(() => {
    refreshAuditLogs();
    const onAuditAdded = () => {
      setAuditList(loadTenderAuditHistory());
    };
    window.addEventListener('ghvdm-tender-audit-updated', onAuditAdded);
    window.addEventListener('storage', onAuditAdded);
    return () => {
      window.removeEventListener('ghvdm-tender-audit-updated', onAuditAdded);
      window.removeEventListener('storage', onAuditAdded);
    };
  }, []);

  const uniqueReferences = useMemo(() => {
    const set = new Set();
    auditList.forEach((a) => {
      if (a && a.referenceNo) set.add(a.referenceNo);
    });
    return ['ALL', ...Array.from(set)];
  }, [auditList]);

  const filteredAudits = useMemo(() => {
    return auditList.filter((a) => {
      if (!a) return false;
      if (refFilter !== 'ALL' && String(a.referenceNo).trim() !== refFilter) {
        return false;
      }
      if (
        roleFilter !== 'ALL' &&
        !String(a.userRole || '').toLowerCase().includes(roleFilter.toLowerCase())
      ) {
        return false;
      }
      if (
        userFilter.trim() &&
        !String(a.userName || '').toLowerCase().includes(userFilter.trim().toLowerCase()) &&
        !String(a.referenceNo || '').toLowerCase().includes(userFilter.trim().toLowerCase()) &&
        !String(a.action || '').toLowerCase().includes(userFilter.trim().toLowerCase()) &&
        !String(a.previousData || '').toLowerCase().includes(userFilter.trim().toLowerCase()) &&
        !String(a.updatedData || '').toLowerCase().includes(userFilter.trim().toLowerCase()) &&
        !String(a.status || '').toLowerCase().includes(userFilter.trim().toLowerCase()) &&
        !String(a.remarks || '').toLowerCase().includes(userFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        actionFilter !== 'ALL' &&
        !String(a.action || '').toLowerCase().includes(actionFilter.toLowerCase())
      ) {
        return false;
      }
      if (fromDateFilter || toDateFilter) {
        const rowIso = parseAuditDateToComparable(a.dateTime);
        if (rowIso) {
          if (fromDateFilter && rowIso < fromDateFilter) return false;
          if (toDateFilter && rowIso > toDateFilter) return false;
        }
      }
      return true;
    });
  }, [auditList, refFilter, roleFilter, userFilter, actionFilter, fromDateFilter, toDateFilter]);

  const handleExportExcel = () => {
    const rows = filteredAudits.map((a, idx) => ({
      'Sl.No': idx + 1,
      'Audit ID': a.auditId,
      'Quotation Reference Number': a.referenceNo,
      'Action Type': a.actionType || a.action,
      'Previous Data': a.previousData,
      'Updated Data': a.updatedData,
      'User Name': a.userName,
      'User Role': a.userRole,
      'Action Date & Time (DD/MM/YYYY HH:MM:SS)': formatDisplayAuditDateTime(a.dateTime),
      Status: a.status || deriveAuditStatusLabel(a.action, ''),
      Remarks: a.remarks,
      'IP Address': a.ipAddress,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Tender_Audit_History');
    XLSX.writeFile(wb, `GHVDM_Tender_Audit_History_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM – TENDER AUDIT HISTORY REPORT', 14, 13);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Generated At: ${new Date().toLocaleString('en-IN')} | Total Records: ${filteredAudits.length} | Status: Append-Only Immutable SQL Audit Trail`,
      14,
      19
    );

    const headers = [
      ['Audit ID', 'Quotation Ref No.', 'Action Type', 'Previous Data', 'Updated Data', 'User Name', 'User Role', 'Date & Time', 'Status', 'Remarks'],
    ];
    let y = 26;
    doc.setFillColor(5, 46, 92);
    doc.setTextColor(255, 255, 255);
    doc.rect(10, y - 5, 277, 7, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    const colX = [12, 26, 62, 95, 130, 165, 192, 222, 252, 270];
    headers[0].forEach((h, i) => {
      doc.text(h, colX[i], y);
    });
    y += 6;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');

    filteredAudits.forEach((a) => {
      if (y > 195) {
        doc.addPage();
        y = 16;
      }
      const vals = [
        String(a.auditId || ''),
        String(a.referenceNo || '').slice(0, 22),
        String(a.actionType || a.action || '').slice(0, 18),
        String(a.previousData || '—').slice(0, 20),
        String(a.updatedData || '—').slice(0, 20),
        String(a.userName || '').slice(0, 15),
        String(a.userRole || '').slice(0, 16),
        formatDisplayAuditDateTime(a.dateTime).slice(0, 19),
        String(a.status || deriveAuditStatusLabel(a.action, '')).slice(0, 12),
        String(a.remarks || '—').slice(0, 14),
      ];
      vals.forEach((v, i) => {
        doc.text(v, colX[i], y);
      });
      y += 5.5;
    });

    doc.save(`GHVDM_Tender_Audit_History_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleAdminUnlockSubmit = (e) => {
    e.preventDefault();
    if (adminUser.trim() === 'GHVDM2023' && adminPass.trim() === 'ghvdm230325') {
      try {
        localStorage.setItem('ghvdm_audit_admin_unlocked', 'true');
      } catch {}
      setIsAdminUnlocked(true);
      setAdminErr('');
    } else {
      setAdminErr('Invalid Authorised Administrator Credentials!');
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '2.5px solid #052e5c',
        borderRadius: '14px',
        overflow: 'hidden',
        boxShadow: '0 6px 20px rgba(5, 46, 92, 0.1)',
        marginTop: '1.25rem',
      }}
    >
      {/* Top Banner */}
      <div
        style={{
          background: 'linear-gradient(90deg, #052e5c 0%, #0b3b75 50%, #052e5c 100%)',
          color: '#ffffff',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <ShieldCheck size={22} color="#facc15" />
          <div>
            <div style={{ fontWeight: '900', fontSize: '1.05rem', letterSpacing: '0.03em' }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM – MANDATORY TENDER AUDIT HISTORY (`tender_audit_history`)
            </div>
            <div style={{ fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '700' }}>
              Append-Only Immutable SQL Audit Trail • Tracks WMO, Chief Pharmacist, Tender Assistant, Hospital Superintendent, JAO &amp; CCSMO
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            style={{
              backgroundColor: '#fef9c3',
              color: '#854d0e',
              border: '1px solid #facc15',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '0.74rem',
              fontWeight: '900',
            }}
          >
            🔒 Append-Only (Edit / Delete Disabled)
          </span>
          <button
            type="button"
            onClick={refreshAuditLogs}
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              border: '1px solid #60a5fa',
              borderRadius: '8px',
              padding: '5px 11px',
              fontWeight: '800',
              fontSize: '0.76rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <RefreshCw size={13} /> {syncing ? 'Syncing SQL...' : `Sync SQL (${filteredAudits.length})`}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            style={{
              backgroundColor: '#15803d',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '5px 12px',
              fontWeight: '800',
              fontSize: '0.76rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <FileSpreadsheet size={14} /> Export Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            style={{
              backgroundColor: '#be185d',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '5px 12px',
              fontWeight: '800',
              fontSize: '0.76rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <FileText size={14} /> Export PDF
          </button>
        </div>
      </div>

      {!isAdminUnlocked ? (
        <form
          onSubmit={handleAdminUnlockSubmit}
          style={{
            padding: '1.25rem',
            backgroundColor: '#f8fafc',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <span style={{ fontWeight: '900', fontSize: '0.85rem', color: '#0f172a' }}>
            🔒 Authorised Administrator Access Required:
          </span>
          <input
            type="text"
            placeholder="Admin User Name"
            value={adminUser}
            onChange={(e) => setAdminUser(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', border: '1.5px solid #cbd5e1', fontWeight: '700' }}
          />
          <input
            type="password"
            placeholder="Admin Password"
            value={adminPass}
            onChange={(e) => setAdminPass(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', border: '1.5px solid #cbd5e1', fontWeight: '700' }}
          />
          <button
            type="submit"
            style={{
              backgroundColor: '#052e5c',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '6px 14px',
              fontWeight: '800',
              cursor: 'pointer',
            }}
          >
            Unlock Audit Report
          </button>
          {adminErr && <span style={{ color: '#dc2626', fontWeight: '800', fontSize: '0.8rem' }}>{adminErr}</span>}
        </form>
      ) : (
        <>
          {/* Filter Bar: Reference No., Role, User, Action, From Date, To Date */}
          <div
            style={{
              padding: '0.85rem 1.15rem',
              backgroundColor: '#f1f5f9',
              borderBottom: '1.5px solid #cbd5e1',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
              gap: '0.65rem',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '900', color: '#0f172a', marginBottom: '3px' }}>
                Reference No. Filter
              </label>
              <select
                value={refFilter}
                onChange={(e) => setRefFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '800',
                  fontSize: '0.78rem',
                  backgroundColor: '#ffffff',
                }}
              >
                {uniqueReferences.map((r) => (
                  <option key={r} value={r}>
                    {r === 'ALL' ? 'All Reference Numbers' : r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '900', color: '#0f172a', marginBottom: '3px' }}>
                Dashboard / User Role
              </label>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '800',
                  fontSize: '0.78rem',
                  backgroundColor: '#ffffff',
                }}
              >
                {DASHBOARD_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role === 'ALL' ? 'All 6 Dashboards / Roles' : role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '900', color: '#0f172a', marginBottom: '3px' }}>
                Action Filter
              </label>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '800',
                  fontSize: '0.78rem',
                  backgroundColor: '#ffffff',
                }}
              >
                {AUDIT_ACTIONS.map((act) => (
                  <option key={act} value={act}>
                    {act === 'ALL' ? 'All Actions' : act}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '900', color: '#0f172a', marginBottom: '3px' }}>
                User Name / Keyword
              </label>
              <input
                type="text"
                placeholder="Search user, ref, remarks..."
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '700',
                  fontSize: '0.78rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '900', color: '#0f172a', marginBottom: '3px' }}>
                From Date
              </label>
              <input
                type="date"
                value={fromDateFilter}
                onChange={(e) => setFromDateFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '700',
                  fontSize: '0.78rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '900', color: '#0f172a', marginBottom: '3px' }}>
                To Date
              </label>
              <input
                type="date"
                value={toDateFilter}
                onChange={(e) => setToDateFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '700',
                  fontSize: '0.78rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Immutable Audit History Table */}
          <div style={{ overflowX: 'auto', maxHeight: '420px', overflowY: 'auto', padding: '0.75rem 1rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem', border: '1.5px solid #052e5c' }}>
              <thead>
                <tr style={{ backgroundColor: '#052e5c', color: '#ffffff', position: 'sticky', top: 0, zIndex: 2 }}>
                  <th style={{ padding: '8px 6px', border: '1px solid #475569', textAlign: 'center', width: '72px' }}>Audit ID</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'left', minWidth: '160px' }}>Quotation Reference No.</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'center', minWidth: '125px' }}>Action Type</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'left', minWidth: '165px' }}>Previous Data</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'left', minWidth: '185px' }}>Updated Data</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'left', minWidth: '125px' }}>User Name</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'left', minWidth: '145px' }}>User Role</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'center', minWidth: '150px' }}>Action Date &amp; Time</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'center', minWidth: '115px' }}>Status</th>
                  <th style={{ padding: '8px 8px', border: '1px solid #475569', textAlign: 'left', minWidth: '150px' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {filteredAudits.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      style={{
                        padding: '1.25rem',
                        textAlign: 'center',
                        color: '#64748b',
                        fontWeight: '800',
                        backgroundColor: '#f8fafc',
                      }}
                    >
                      No audit entries match the current filters. All actions across Ward Medical Officer, Chief Pharmacist, QA Pharmacist, Tender Assistant, Hospital Superintendent, JAO, and CCSMO are automatically recorded here.
                    </td>
                  </tr>
                ) : (
                  filteredAudits.map((row, idx) => {
                    const rowAction = row.actionType || row.action || 'Saved';
                    const rowStatus = row.status || deriveAuditStatusLabel(rowAction, '');
                    return (
                      <tr key={row.auditId || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                        <td style={{ padding: '6px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '900', color: '#1e3a8a' }}>
                          #{row.auditId}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '900', color: '#0f172a', whiteSpace: 'nowrap' }}>
                          {row.referenceNo}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '0.72rem',
                              fontWeight: '900',
                              backgroundColor:
                                String(rowAction).toLowerCase().includes('lock') && !String(rowAction).toLowerCase().includes('unlock')
                                  ? '#fee2e2'
                                  : String(rowAction).toLowerCase().includes('approv')
                                  ? '#dcfce7'
                                  : String(rowAction).toLowerCase().includes('forward')
                                  ? '#fef3c7'
                                  : '#dbeafe',
                              color:
                                String(rowAction).toLowerCase().includes('lock') && !String(rowAction).toLowerCase().includes('unlock')
                                  ? '#991b1b'
                                  : String(rowAction).toLowerCase().includes('approv')
                                  ? '#166534'
                                  : String(rowAction).toLowerCase().includes('forward')
                                  ? '#92400e'
                                  : '#1e3a8a',
                            }}
                          >
                            {rowAction}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: '6px 8px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.74rem',
                            color: '#475569',
                            maxWidth: '220px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={row.previousData}
                        >
                          {row.previousData || '—'}
                        </td>
                        <td
                          style={{
                            padding: '6px 8px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            color: '#0f172a',
                            maxWidth: '240px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={row.updatedData}
                        >
                          {row.updatedData || '—'}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#1e293b' }}>
                          {row.userName}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0b3558' }}>
                          {row.userRole}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap' }}>
                          {formatDisplayAuditDateTime(row.dateTime)}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '0.71rem',
                              fontWeight: '900',
                              backgroundColor:
                                String(rowStatus).toLowerCase().includes('reject')
                                  ? '#fee2e2'
                                  : String(rowStatus).toLowerCase().includes('forward')
                                  ? '#fef3c7'
                                  : '#dcfce7',
                              color:
                                String(rowStatus).toLowerCase().includes('reject')
                                  ? '#991b1b'
                                  : String(rowStatus).toLowerCase().includes('forward')
                                  ? '#92400e'
                                  : '#166534',
                            }}
                          >
                            {rowStatus}
                          </span>
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#334155' }}>
                          {row.remarks || '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
