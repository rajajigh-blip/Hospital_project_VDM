import React, { useState, useEffect } from 'react';
import { History, X, Clock, User, ArrowRight, FileText, CheckCircle2 } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${mins}`;
  } catch (e) {
    return dateStr;
  }
};

export const BillAuditTrailModal = ({ isOpen, onClose, billRegisterNo, billDetails }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && billRegisterNo) {
      fetchAuditTrail();
    }
  }, [isOpen, billRegisterNo]);

  const fetchAuditTrail = async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/audit-trail/${encodeURIComponent(billRegisterNo)}?_t=${Date.now()}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data : []);
      } else {
        setError('No audit logs available for this bill.');
      }
    } catch (err) {
      setError('Failed to fetch audit trail history.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
      padding: '1rem',
      backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '1rem',
        maxWidth: '850px',
        width: '100%',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        animation: 'fadeIn 0.2s ease-out'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.2rem 1.5rem',
          backgroundColor: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              backgroundColor: '#4f46e5',
              color: 'white',
              width: '38px',
              height: '38px',
              borderRadius: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <History size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700', color: '#1e293b' }}>
                Bill Audit Trail & Correction History
              </h2>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
                பட்டியல் பதிவு எண்: <strong style={{ color: '#4f46e5' }}>{billRegisterNo}</strong>
                {billDetails?.companyNameAndAddress && ` | ${billDetails.companyNameAndAddress.split(',')[0]}`}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '0.25rem',
              borderRadius: '0.375rem'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Table */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
              Loading audit trail history...
            </div>
          ) : history.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
              <History size={40} style={{ margin: '0 auto 0.75rem', opacity: 0.4 }} />
              <div>No return or correction history recorded for this bill yet.</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '0.5rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#334155' }}>
                    <th style={{ padding: '0.65rem 0.85rem' }}>Date & Time</th>
                    <th style={{ padding: '0.65rem 0.85rem' }}>From</th>
                    <th style={{ padding: '0.65rem 0.85rem' }}>To</th>
                    <th style={{ padding: '0.65rem 0.85rem' }}>Action</th>
                    <th style={{ padding: '0.65rem 0.85rem' }}>Reasons</th>
                    <th style={{ padding: '0.65rem 0.85rem' }}>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((log, idx) => (
                    <tr key={log.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? 'white' : '#fafafa' }}>
                      <td style={{ padding: '0.65rem 0.85rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Clock size={13} color="#94a3b8" />
                          <span>{formatDate(log.createdAt)}</span>
                        </div>
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem', fontWeight: '600', color: '#1e293b' }}>
                        {log.fromRole || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem', fontWeight: '600', color: '#4f46e5' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <ArrowRight size={13} />
                          <span>{log.toRole || '—'}</span>
                        </div>
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem' }}>
                        <span style={{
                          padding: '0.2rem 0.55rem',
                          backgroundColor: '#fef3c7',
                          color: '#92400e',
                          borderRadius: '9999px',
                          fontSize: '0.74rem',
                          fontWeight: '700'
                        }}>
                          {log.action || 'Returned'}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem', color: '#dc2626', fontWeight: '500' }}>
                        {log.reasons || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem', color: '#475569' }}>
                        {log.remarks || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '0.85rem 1.5rem',
          backgroundColor: '#f8fafc',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'flex-end'
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '0.5rem 1.25rem',
              backgroundColor: '#475569',
              color: 'white',
              border: 'none',
              borderRadius: '0.375rem',
              fontWeight: '600',
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
