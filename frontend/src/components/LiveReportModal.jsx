import React, { useState, useEffect } from 'react';
import { 
  X, RefreshCw, AlertCircle, CheckCircle, FileText, PieChart, 
  ArrowRight, Users, ShieldCheck, Scale, Clock, ChevronRight, Eye 
} from 'lucide-react';
import './LiveReportModal.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export const LiveReportModal = ({ isOpen, onClose, roleTitle = 'OS / SUPERINTENDENT LEVEL' }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [selectedOfficer, setSelectedOfficer] = useState(null);
  const [officerBills, setOfficerBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      // 1. Fetch from pipeline-stats endpoint
      let pipeData = {};
      try {
        const res = await fetch(`${API_BASE_URL}/api/bills/workflow/pipeline-stats`);
        if (res.ok) {
          pipeData = await res.json();
        }
      } catch (e) {
        console.warn('pipeline-stats endpoint error, falling back to tables:', e);
      }

      // 2. Fetch assistant tables to ensure complete accurate live counts
      const [rA1, rA2, rA3, rRC, rOS, rJAO] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/assistant-tables/A1`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A2`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A3`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/RC`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/OS`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/JAO`).then(r => r.ok ? r.json() : [])
      ]);

      const getList = (resObj) => resObj.status === 'fulfilled' && Array.isArray(resObj.value) ? resObj.value : [];
      const listA1 = getList(rA1);
      const listA2 = getList(rA2);
      const listA3 = getList(rA3);
      const listRC = getList(rRC);
      const listOS = getList(rOS);
      const listJAO = getList(rJAO);

      const isPaid = (b) => b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED';
      
      const a1Pending = listA1.filter(b => !isPaid(b) && b.status !== 'FORWARDED_TO_DISTRIBUTE').length;
      const a1Paid = listA1.filter(b => isPaid(b) || b.status === 'FORWARDED_TO_DISTRIBUTE').length;

      const a2Pending = listA2.filter(b => !isPaid(b) && b.status !== 'FORWARDED_TO_DISTRIBUTE').length;
      const a2Paid = listA2.filter(b => isPaid(b) || b.status === 'FORWARDED_TO_DISTRIBUTE').length;

      const a3Pending = listA3.filter(b => !isPaid(b) && b.status !== 'FORWARDED_TO_DISTRIBUTE').length;
      const a3Paid = listA3.filter(b => isPaid(b) || b.status === 'FORWARDED_TO_DISTRIBUTE').length;

      const rcPending = listRC.filter(b => !isPaid(b) && (!b.status || !b.status.startsWith('FORWARDED'))).length;
      const rcPaid = listRC.filter(b => isPaid(b) || (b.status && b.status.startsWith('FORWARDED'))).length;

      const osPending = listOS.filter(b => !isPaid(b) && b.status !== 'FORWARDED_TO_JAO').length;
      const osPaid = listOS.filter(b => isPaid(b) || b.status === 'FORWARDED_TO_JAO').length;

      const jaoPending = listJAO.filter(b => !isPaid(b)).length;
      const jaoPaid = listJAO.filter(b => isPaid(b)).length;

      const so1 = pipeData.so1?.pending || 0;
      const so2 = pipeData.so2?.pending || 0;
      const so3 = pipeData.so3?.pending || 0;
      const so4 = pipeData.so4?.pending || 0;
      const so5 = pipeData.so5?.pending || 0;
      const billingEntry = pipeData.billingEntry?.pending || 0;

      const totalPending = so1 + so2 + so3 + so4 + so5 + billingEntry + rcPending + a1Pending + a2Pending + a3Pending + osPending + jaoPending;
      const totalPaid = jaoPaid;
      const totalBills = Math.max(totalPending + totalPaid, (listRC.length + listA1.length + listA2.length + listA3.length + listJAO.length));
      const pendingPercent = totalBills > 0 ? ((totalPending / totalBills) * 100).toFixed(1) : '0.0';

      const mergedStats = {
        so1: { pending: so1 },
        so2: { pending: so2 },
        so3: { pending: so3 },
        so4: { pending: so4 },
        so5: { pending: so5 },
        billingEntry: { pending: billingEntry },
        rc: { pending: rcPending, completed: rcPaid },
        a1: { pending: a1Pending, completed: a1Paid },
        a2: { pending: a2Pending, completed: a2Paid },
        a3: { pending: a3Pending, completed: a3Paid },
        os: { pending: osPending, completed: osPaid },
        jao: { pending: jaoPending, completed: jaoPaid },
        summary: {
          totalBills,
          totalPaid,
          totalPending,
          pendingPercent
        }
      };

      setStats(mergedStats);
      const now = new Date();
      const formattedDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const formattedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      setLastUpdated(`${formattedDate} | ${formattedTime}`);
    } catch (err) {
      console.error('Error in fetchStats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStats();
      const interval = setInterval(fetchStats, 15000);
      return () => clearInterval(interval);
    }
  }, [isOpen]);

  const handleViewOfficerBills = async (officerKey, officerName) => {
    setSelectedOfficer({ key: officerKey, name: officerName });
    setLoadingBills(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/assistant-tables/${officerKey}`);
      if (res.ok) {
        const rawData = await res.json();
        const list = Array.isArray(rawData) ? rawData : (rawData.content || []);
        const pending = list.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid' && b.status !== 'PAID_CLOSED');
        setOfficerBills(pending);
      } else {
        setOfficerBills([]);
      }
    } catch (err) {
      console.error('Error fetching officer bills:', err);
      setOfficerBills([]);
    } finally {
      setLoadingBills(false);
    }
  };

  if (!isOpen) return null;

  const summary = stats?.summary || {};
  const totalBills = summary.totalBills || 0;
  const totalPaid = summary.totalPaid || stats?.jao?.completed || 0;
  const totalPending = summary.totalPending || 0;
  const pendingPct = summary.pendingPercent !== undefined ? summary.pendingPercent : (totalBills > 0 ? ((totalPending / totalBills) * 100).toFixed(1) : '0.0');

  const stageList = [
    { label: 'Billing Entry', count: stats?.billingEntry?.pending || 0 },
    { label: 'SO1', count: stats?.so1?.pending || 0 },
    { label: 'SO2', count: stats?.so2?.pending || 0 },
    { label: 'SO3', count: stats?.so3?.pending || 0 },
    { label: 'SO4', count: stats?.so4?.pending || 0 },
    { label: 'SO5', count: stats?.so5?.pending || 0 },
    { label: 'RC', count: stats?.rc?.pending || 0 },
  ];

  const officerRows = [
    {
      code: 'S1',
      badgeColor: '#dc2626',
      name: 'Bill Assistant-1 (S1)',
      apiType: 'A1',
      pending: stats?.a1?.pending || 0,
      paid: stats?.a1?.completed || 0,
    },
    {
      code: 'S2',
      badgeColor: '#b91c1c',
      name: 'Bill Assistant-2 (S2)',
      apiType: 'A2',
      pending: stats?.a2?.pending || 0,
      paid: stats?.a2?.completed || 0,
    },
    {
      code: 'CMCHIS-1',
      badgeColor: '#7c3aed',
      name: 'Bill CMCHIS-1 (CMCHIS-1)',
      apiType: 'A3',
      pending: stats?.a3?.pending || 0,
      paid: stats?.a3?.completed || 0,
    },
    {
      code: 'OS',
      badgeColor: '#2563eb',
      name: 'Office Superintendent (Verifier)',
      apiType: 'OS',
      pending: stats?.os?.pending || 0,
      paid: stats?.os?.completed || 0,
    },
    {
      code: 'JAO',
      badgeColor: '#ea580c',
      name: 'Joint Accounts Officer (Approver)',
      apiType: 'JAO',
      pending: stats?.jao?.pending || 0,
      paid: stats?.jao?.completed || 0,
    }
  ];

  return (
    <div className="live-report-overlay" onClick={onClose}>
      <div className="live-report-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="live-report-header">
          <div className="live-report-title-group">
            <div className="live-pill-badge">
              <span className="live-dot-pulse"></span>
              LIVE REPORT
            </div>
            <span className="live-report-level">{roleTitle}</span>
          </div>

          <div className="live-report-actions">
            {lastUpdated && (
              <span className="live-report-timestamp">
                Last Updated : <strong>{lastUpdated}</strong>
              </span>
            )}
            <button className="live-refresh-btn" onClick={fetchStats} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'spinning-icon' : ''} />
              Refresh
            </button>
            <button className="live-close-btn" onClick={onClose} title="Close Report">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="live-report-content">
          {/* Top 4 KPI Cards */}
          <div className="live-kpi-grid">
            <div className="live-kpi-card kpi-red">
              <div className="kpi-icon-wrap icon-red">
                <AlertCircle size={26} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">TOTAL PENDING BILLS</div>
                <div className="kpi-value text-red">{totalPending}</div>
              </div>
            </div>

            <div className="live-kpi-card kpi-green">
              <div className="kpi-icon-wrap icon-green">
                <CheckCircle size={26} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">TOTAL PAID BILLS</div>
                <div className="kpi-value text-green">{totalPaid}</div>
              </div>
            </div>

            <div className="live-kpi-card kpi-blue">
              <div className="kpi-icon-wrap icon-blue">
                <FileText size={26} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">TOTAL BILLS</div>
                <div className="kpi-value text-blue">{totalBills}</div>
              </div>
            </div>

            <div className="live-kpi-card kpi-purple">
              <div className="kpi-icon-wrap icon-purple">
                <PieChart size={26} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">PENDING %</div>
                <div className="kpi-value text-purple">{pendingPct} %</div>
              </div>
            </div>
          </div>

          {/* Section 1: Pending Bills by Stage Flow */}
          <div className="live-section-box">
            <div className="live-section-header">
              <span className="live-section-badge">PENDING BILLS BY STAGE</span>
            </div>

            <div className="live-stage-flow">
              {stageList.map((stage, idx) => (
                <React.Fragment key={stage.label}>
                  <div className="live-stage-node">
                    <div className="stage-icon-circle">
                      <FileText size={20} color="#dc2626" />
                    </div>
                    <div className="stage-name">{stage.label}</div>
                    <div className="stage-count">{stage.count}</div>
                  </div>
                  {idx < stageList.length - 1 && (
                    <div className="stage-arrow-divider">
                      <span className="dashed-line"></span>
                      <ArrowRight size={14} color="#94a3b8" />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Section 2: Pending & Paid Bills by Officer Table */}
          <div className="live-section-box">
            <div className="live-section-header">
              <span className="live-section-badge">PENDING & PAID BILLS BY OFFICER</span>
              <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600' }}>
                (அதிகாரியை கிளிக் செய்து நடவடிக்கை எடுக்கப்படாத பில்களைக் காண்க)
              </span>
            </div>

            <div className="live-table-wrapper">
              <table className="live-officer-table">
                <thead>
                  <tr>
                    <th style={{ width: '15%' }}>Officer Code</th>
                    <th style={{ width: '35%' }}>Officer / Role</th>
                    <th style={{ width: '16%', textAlign: 'center' }}>
                      <span className="table-header-dot red-dot"></span> Pending Bills
                    </th>
                    <th style={{ width: '16%', textAlign: 'center' }}>
                      <span className="table-header-dot green-dot"></span> Paid Bills
                    </th>
                    <th style={{ width: '18%', textAlign: 'center' }}>
                      📑 Total Bills
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {officerRows.map((row) => {
                    const rowTotal = row.pending + row.paid;
                    const isSelected = selectedOfficer?.key === row.apiType;
                    return (
                      <tr 
                        key={row.code}
                        onClick={() => handleViewOfficerBills(row.apiType, row.name)}
                        className={`officer-row ${isSelected ? 'row-active' : ''}`}
                        title="Click to view pending bills list"
                      >
                        <td>
                          <span className="officer-code-pill" style={{ backgroundColor: row.badgeColor }}>
                            {row.code}
                          </span>
                        </td>
                        <td className="officer-name-cell">
                          <strong>{row.name}</strong>
                          <span className="view-bills-hint">View List <ChevronRight size={13} /></span>
                        </td>
                        <td className="center-cell">
                          <div className="pending-badge-cell">
                            {row.pending}
                          </div>
                        </td>
                        <td className="center-cell">
                          <div className="paid-badge-cell">
                            {row.paid}
                          </div>
                        </td>
                        <td className="center-cell">
                          <div className="total-badge-cell">
                            {rowTotal}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Drilldown List for Selected Officer */}
          {selectedOfficer && (
            <div className="live-drilldown-box">
              <div className="drilldown-header">
                <h4>
                  ⚠️ <strong>{selectedOfficer.name}</strong> — நடவடிக்கை எடுக்கப்படாமல் நிலுவையில் உள்ள பில்கள் ({officerBills.length})
                </h4>
                <button className="drilldown-close" onClick={() => setSelectedOfficer(null)}>
                  Hide List ✕
                </button>
              </div>

              {loadingBills ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>
                  பில்கள் விவரங்கள் ஏற்றப்படுகின்றன... ⏳
                </div>
              ) : officerBills.length === 0 ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: '#059669', fontWeight: '700' }}>
                  ✅ இந்த அதிகாரியிடம் எந்த பில்லும் நிலுவையில் இல்லை! (No pending bills)
                </div>
              ) : (
                <div className="drilldown-table-wrap">
                  <table className="drilldown-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Bill Reg No</th>
                        <th>Received Date</th>
                        <th>Supplier Name</th>
                        <th>Head of Account</th>
                        <th>Amount (₹)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {officerBills.map((bill, index) => (
                        <tr key={bill.id || index}>
                          <td>{index + 1}</td>
                          <td><strong>{bill.billRegisterNo || bill.billNo || '—'}</strong></td>
                          <td>{bill.receivedDate || bill.date || '—'}</td>
                          <td>{bill.supplierName || '—'}</td>
                          <td>{bill.supplyTo || bill.headOfAccount || '—'}</td>
                          <td style={{ fontWeight: '700', color: '#0f172a' }}>
                            ₹{parseFloat(bill.amount || bill.billNetAmount || 0).toLocaleString('en-IN')}
                          </td>
                          <td>
                            <span className="drilldown-status-badge">
                              {bill.status || 'Pending Action'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Summary Footer Bar */}
          <div className="live-summary-bar">
            <div className="summary-card sum-red">
              <div className="sum-icon"><AlertCircle size={20} /></div>
              <div>
                <div className="sum-label">Total Pending Bills</div>
                <div className="sum-val">{totalPending}</div>
              </div>
            </div>

            <div className="summary-card sum-green">
              <div className="sum-icon"><CheckCircle size={20} /></div>
              <div>
                <div className="sum-label">Total Paid Bills</div>
                <div className="sum-val">{totalPaid}</div>
              </div>
            </div>

            <div className="summary-card sum-blue">
              <div className="sum-icon"><FileText size={20} /></div>
              <div>
                <div className="sum-label">Total Bills</div>
                <div className="sum-val">{totalBills}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
