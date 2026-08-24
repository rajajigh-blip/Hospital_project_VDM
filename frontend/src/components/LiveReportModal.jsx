import React, { useState, useEffect } from 'react';
import { 
  X, RefreshCw, AlertCircle, FileText, 
  ArrowRight, Users, ChevronRight, Eye, IndianRupee 
} from 'lucide-react';
import './LiveReportModal.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatCurrency = (amt) => {
  return '₹' + (Number(amt) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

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

      const isPaid = (b) => b && (b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED' || b.status === 'APPROVED');
      
      const isPendingForStage = (b, stageType) => {
        if (!b) return false;
        if (isPaid(b)) return false;
        if (b.status && (b.status.includes('RETURNED') || b.status.includes('PUSHED_BACK') || b.status.includes('PUSHBACK'))) return false;

        let pushedKeys = new Set();
        try {
          const raw = localStorage.getItem(`pushedBackBills_${stageType}`);
          if (raw) pushedKeys = new Set(JSON.parse(raw));
        } catch (e) {}

        const bReg = b.billRegisterNo ? String(b.billRegisterNo).trim() : null;
        const bId = b.id != null ? String(b.id) : null;
        if ((bReg && pushedKeys.has(bReg)) || (bId && pushedKeys.has(bId))) return false;

        if (stageType === 'RC') {
          const rcForwarded = b.status && (b.status.startsWith('FORWARDED') || b.status.includes('FORWARDED'));
          return !rcForwarded;
        }
        if (['A1', 'A2', 'A3', 'A4'].includes(stageType)) {
          const asstForwarded = b.status === 'FORWARDED_TO_DISTRIBUTE' || b.status === 'FORWARDED_TO_JAO' || (b.status && b.status.startsWith('FORWARDED_TO_JAO'));
          return !asstForwarded;
        }
        if (['OS', 'OS_VERIFIER'].includes(stageType)) {
          return b.status !== 'FORWARDED_TO_JAO';
        }
        return true;
      };

      const getSum = (arr) => arr.reduce((sum, b) => sum + (parseFloat(b.amount || b.billNetAmount || 0) || 0), 0);

      const a1PendingBills = listA1.filter(b => isPendingForStage(b, 'A1'));
      const a2PendingBills = listA2.filter(b => isPendingForStage(b, 'A2'));
      const a3PendingBills = listA3.filter(b => isPendingForStage(b, 'A3'));
      const rcPendingBills = listRC.filter(b => isPendingForStage(b, 'RC'));
      const osPendingBills = listOS.filter(b => isPendingForStage(b, 'OS'));
      const jaoPendingBills = listJAO.filter(b => isPendingForStage(b, 'JAO'));

      const a1Count = a1PendingBills.length;
      const a1Amount = getSum(a1PendingBills);

      const a2Count = a2PendingBills.length;
      const a2Amount = getSum(a2PendingBills);

      const a3Count = a3PendingBills.length;
      const a3Amount = getSum(a3PendingBills);

      const rcCount = rcPendingBills.length;
      const rcAmount = getSum(rcPendingBills);

      const osCount = osPendingBills.length;
      const osAmount = getSum(osPendingBills);

      const jaoCount = jaoPendingBills.length;
      const jaoAmount = getSum(jaoPendingBills);

      const getSO = (b) => String(b.targetStockOfficer || b.stockOfficer || b.billForwardTo || '').toUpperCase();
      const so1Bills = rcPendingBills.filter(b => getSO(b).includes('2') === false && getSO(b).includes('3') === false && getSO(b).includes('4') === false && getSO(b).includes('5') === false);
      const so2Bills = rcPendingBills.filter(b => getSO(b).includes('2') || getSO(b).includes('SO-2'));
      const so3Bills = rcPendingBills.filter(b => getSO(b).includes('3') || getSO(b).includes('SO-3'));
      const so4Bills = rcPendingBills.filter(b => getSO(b).includes('4') || getSO(b).includes('SO-4'));
      const so5Bills = rcPendingBills.filter(b => getSO(b).includes('5') || getSO(b).includes('SO-5'));

      const totalPendingCount = rcCount + a1Count + a2Count + a3Count + osCount + jaoCount;
      const totalPendingAmount = rcAmount + a1Amount + a2Amount + a3Amount + osAmount + jaoAmount;

      const mergedStats = {
        so1: { count: so1Bills.length, amount: getSum(so1Bills) },
        so2: { count: so2Bills.length, amount: getSum(so2Bills) },
        so3: { count: so3Bills.length, amount: getSum(so3Bills) },
        so4: { count: so4Bills.length, amount: getSum(so4Bills) },
        so5: { count: so5Bills.length, amount: getSum(so5Bills) },
        billingEntry: { count: 0, amount: 0 },
        rc: { count: rcCount, amount: rcAmount, bills: rcPendingBills },
        a1: { count: a1Count, amount: a1Amount, bills: a1PendingBills },
        a2: { count: a2Count, amount: a2Amount, bills: a2PendingBills },
        a3: { count: a3Count, amount: a3Amount, bills: a3PendingBills },
        os: { count: osCount, amount: osAmount, bills: osPendingBills },
        jao: { count: jaoCount, amount: jaoAmount, bills: jaoPendingBills },
        summary: {
          totalPendingCount,
          totalPendingAmount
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
    if (stats && stats[officerKey.toLowerCase()] && stats[officerKey.toLowerCase()].bills) {
      setOfficerBills(stats[officerKey.toLowerCase()].bills);
      return;
    }
    setLoadingBills(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/assistant-tables/${officerKey}`);
      if (res.ok) {
        const rawData = await res.json();
        const list = Array.isArray(rawData) ? rawData : (rawData.content || []);
        const isPaid = (b) => b && (b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED');
        const pending = list.filter(b => !isPaid(b));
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
  const totalPendingCount = summary.totalPendingCount || 0;
  const totalPendingAmount = summary.totalPendingAmount || 0;

  const stageList = [
    { label: 'Billing Entry', count: stats?.billingEntry?.count || 0, amount: stats?.billingEntry?.amount || 0 },
    { label: 'RC Section', count: stats?.rc?.count || 0, amount: stats?.rc?.amount || 0 },
    { label: 'S1 (Asst-1)', count: stats?.a1?.count || 0, amount: stats?.a1?.amount || 0 },
    { label: 'S2 (Asst-2)', count: stats?.a2?.count || 0, amount: stats?.a2?.amount || 0 },
    { label: 'CMCHIS-1', count: stats?.a3?.count || 0, amount: stats?.a3?.amount || 0 },
    { label: 'OS (Verifier)', count: stats?.os?.count || 0, amount: stats?.os?.amount || 0 },
    { label: 'JAO (Approver)', count: stats?.jao?.count || 0, amount: stats?.jao?.amount || 0 }
  ];

  const officerRows = [
    {
      code: 'RC',
      badgeColor: '#0891b2',
      name: 'Record Clerk Section (RC)',
      apiType: 'RC',
      count: stats?.rc?.count || 0,
      amount: stats?.rc?.amount || 0
    },
    {
      code: 'S1',
      badgeColor: '#dc2626',
      name: 'Bill Assistant-1 (S1)',
      apiType: 'A1',
      count: stats?.a1?.count || 0,
      amount: stats?.a1?.amount || 0
    },
    {
      code: 'S2',
      badgeColor: '#b91c1c',
      name: 'Bill Assistant-2 (S2)',
      apiType: 'A2',
      count: stats?.a2?.count || 0,
      amount: stats?.a2?.amount || 0
    },
    {
      code: 'CMCHIS-1',
      badgeColor: '#7c3aed',
      name: 'Bill CMCHIS-1 (CMCHIS-1)',
      apiType: 'A3',
      count: stats?.a3?.count || 0,
      amount: stats?.a3?.amount || 0
    },
    {
      code: 'OS',
      badgeColor: '#2563eb',
      name: 'Office Superintendent (Verifier)',
      apiType: 'OS',
      count: stats?.os?.count || 0,
      amount: stats?.os?.amount || 0
    },
    {
      code: 'JAO',
      badgeColor: '#ea580c',
      name: 'Joint Accounts Officer (Approver)',
      apiType: 'JAO',
      count: stats?.jao?.count || 0,
      amount: stats?.jao?.amount || 0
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
          {/* Top 2 Clean KPI Cards (Total Pending Count & Total Pending Amount) */}
          <div className="live-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
            <div className="live-kpi-card kpi-red">
              <div className="kpi-icon-wrap icon-red">
                <AlertCircle size={28} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">TOTAL PENDING BILLS (மொத்த நிலுவை பில்கள்)</div>
                <div className="kpi-value text-red">{totalPendingCount}</div>
              </div>
            </div>

            <div className="live-kpi-card kpi-blue">
              <div className="kpi-icon-wrap icon-blue">
                <IndianRupee size={28} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">TOTAL PENDING AMOUNT (மொத்த நிலுவைத் தொகை)</div>
                <div className="kpi-value text-blue">{formatCurrency(totalPendingAmount)}</div>
              </div>
            </div>
          </div>

          {/* Section 1: Pending Bills & Amount by Stage Flow */}
          <div className="live-section-box">
            <div className="live-section-header">
              <span className="live-section-badge">PENDING BILLS BY STAGE (நிலைகள் வாரியாக நிலுவை பில்கள் & தொகை)</span>
            </div>

            <div className="live-stage-flow">
              {stageList.map((stage, idx) => (
                <React.Fragment key={stage.label}>
                  <div className="live-stage-node" style={{ minWidth: '110px' }}>
                    <div className="stage-icon-circle">
                      <FileText size={18} color="#dc2626" />
                    </div>
                    <div className="stage-name" style={{ fontWeight: '700' }}>{stage.label}</div>
                    <div className="stage-count" style={{ color: '#dc2626', fontWeight: '800', fontSize: '1.1rem' }}>
                      {stage.count} <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Bills</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#1e3a8a', marginTop: '2px' }}>
                      {formatCurrency(stage.amount)}
                    </div>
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

          {/* Section 2: Pending Bills & Amount by Section / Officer Table */}
          <div className="live-section-box">
            <div className="live-section-header">
              <span className="live-section-badge">PENDING BILLS BY SECTION / OFFICER (பிரிவு வாரியாக நிலுவைப் பட்டியல்)</span>
              <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600' }}>
                (அதிகாரியை கிளிக் செய்து நடவடிக்கை எடுக்கப்படாத பில்களைக் காண்க)
              </span>
            </div>

            <div className="live-table-wrapper">
              <table className="live-officer-table">
                <thead>
                  <tr>
                    <th style={{ width: '15%' }}>பிரிவு குறியீடு (Code)</th>
                    <th style={{ width: '40%' }}>பிரிவு / அதிகாரி பெயர் (Section / Officer)</th>
                    <th style={{ width: '20%', textAlign: 'center' }}>
                      <span className="table-header-dot red-dot"></span> நிலுவை பில்கள் (Pending Bills)
                    </th>
                    <th style={{ width: '25%', textAlign: 'right', paddingRight: '1.5rem' }}>
                      💰 நிலுவைத் தொகை (Pending Amount ₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {officerRows.map((row) => {
                    const isSelected = selectedOfficer?.key === row.apiType;
                    return (
                      <tr 
                        key={row.code}
                        onClick={() => handleViewOfficerBills(row.apiType, row.name)}
                        className={`officer-row ${isSelected ? 'row-active' : ''}`}
                        title="Click to view pending bills list"
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <span className="officer-code-pill" style={{ backgroundColor: row.badgeColor }}>
                            {row.code}
                          </span>
                        </td>
                        <td className="officer-name-cell">
                          <strong>{row.name}</strong>
                          <span className="view-bills-hint">பட்டியலைக் காண்க (View List) <ChevronRight size={13} /></span>
                        </td>
                        <td className="center-cell">
                          <div className="pending-badge-cell" style={{ fontSize: '0.95rem', fontWeight: '800' }}>
                            {row.count}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', paddingRight: '1.5rem', fontWeight: '800', color: '#1e3a8a', fontSize: '0.95rem' }}>
                          {formatCurrency(row.amount)}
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
                  ✅ இந்த பிரிவில் எந்த பில்லும் நிலுவையில் இல்லை! (No pending bills)
                </div>
              ) : (
                <div className="drilldown-table-wrap">
                  <table className="drilldown-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Bill Reg No</th>
                        <th>Received Date</th>
                        <th>Company / Supplier Name</th>
                        <th>Invoice No</th>
                        <th>Head of Account</th>
                        <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {officerBills.map((bill, index) => (
                        <tr key={bill.id || index}>
                          <td>{index + 1}</td>
                          <td><strong>{bill.billRegisterNo || bill.billNo || '—'}</strong></td>
                          <td>{bill.receivedDate || bill.date || '—'}</td>
                          <td>{bill.companyNameAndAddress || bill.supplierName || '—'}</td>
                          <td>{bill.invoiceNo || '—'}</td>
                          <td>{bill.supplyTo || bill.headOfAccount || '—'}</td>
                          <td style={{ fontWeight: '800', color: '#dc2626', textAlign: 'right' }}>
                            {formatCurrency(bill.amount || bill.billNetAmount || 0)}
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
        </div>
      </div>
    </div>
  );
};
