import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, RefreshCw, AlertCircle, FileText, 
  ArrowRight, Users, ChevronRight, Eye, IndianRupee,
  CheckCircle2, Clock, Building2, ShieldCheck, Download, Search,
  ArrowLeft, Layers
} from 'lucide-react';
import './LiveReportModal.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatCurrency = (amt) => {
  return '₹' + Math.round(Number(amt) || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

export const LiveReportModal = ({ isOpen, onClose, roleTitle = 'JAO / SUPERINTENDENT LEVEL' }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [selectedStage, setSelectedStage] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchStats = async () => {
    setLoading(true);
    try {
      const [rA1, rA2, rA3, rA4, rRC, rOS, rJAO, rBills, rSO1, rSO2, rSO3, rSO4, rSO5] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/assistant-tables/A1`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A2`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A3`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A4`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/RC`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/OS`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/JAO`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/bills/registering?size=10000`).then(r => r.ok ? r.json() : fetch(`${API_BASE_URL}/api/bills/master?size=10000`).then(r2 => r2.ok ? r2.json() : [])),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-1`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-2`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-3`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-4`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-5`).then(r => r.ok ? r.json() : [])
      ]);

      const getList = (resObj) => {
        if (!resObj || resObj.status !== 'fulfilled') return [];
        const val = resObj.value;
        if (Array.isArray(val)) return val;
        if (val && Array.isArray(val.content)) return val.content;
        if (val && Array.isArray(val._embedded?.newBillDetails)) return val._embedded.newBillDetails;
        if (val && Array.isArray(val._embedded?.newBillDetailList)) return val._embedded.newBillDetailList;
        if (val && Array.isArray(val._embedded?.bills)) return val._embedded.bills;
        if (val && Array.isArray(val.data)) return val.data;
        if (val && Array.isArray(val.data?.content)) return val.data.content;
        return [];
      };

      const listA1 = getList(rA1);
      const listA2 = getList(rA2);
      const listA3 = getList(rA3);
      const listRC = getList(rRC);
      const listOS = getList(rOS);
      const listJAO = getList(rJAO);
      const listBills = getList(rBills);
      const listSO1 = getList(rSO1);
      const listSO2 = getList(rSO2);
      const listSO3 = getList(rSO3);
      const listSO4 = getList(rSO4);
      const listSO5 = getList(rSO5);

      const isPaid = (b) => {
        if (!b) return false;
        const s = String(b.status || '').toUpperCase();
        const p = String(b.pendingPaid || '').toUpperCase();
        const bs = String(b.billStatus || '').toUpperCase();
        return p === 'PAID' || s === 'PAID_CLOSED' || s === 'APPROVED' || s === 'PAID' || bs === 'PAID';
      };

      const isPendingForStage = (b, stageType) => {
        if (!b) return false;
        if (isPaid(b)) return false;
        const hasCompany = !!(b.companyNameAndAddress && String(b.companyNameAndAddress).trim());
        const hasInvoice = !!(b.invoiceNo && String(b.invoiceNo).trim());
        const hasAmount = (parseFloat(b.amount || b.billNetAmount || 0) || 0) > 0;
        if (!hasCompany && !hasInvoice && !hasAmount) return false;

        const purgedLegacyRegs = new Set([
          '2025-4034', '2025-4033', '2026-449', '2026-288', '2025-28', '2025-5045', '2025-5044', '5045', '5044',
          '2025-39', '2025-40', '2025-13', '2025-14', '2025-23', '2025-25', '2025-32',
          '2025-33', '2025-17', '2025-18', '2025-19', '2025-20', '2025-3038', '2025-4043',
          '2025-4042', '2025-4031', '2025-3045', '2025-4041', '2025-4032', '2025-4030',
          '2025-4029', '2025-4028', '2025-4027', '2025-11', '2025-12', '2025-24'
        ]);

        const bReg = b.billRegisterNo ? String(b.billRegisterNo).trim() : null;
        const bId = b.id != null ? String(b.id) : null;
        if (bReg && purgedLegacyRegs.has(bReg)) return false;

        const st = String(b.status || '').toUpperCase();
        if (st.includes('RETURNED') || st.includes('PUSHED_BACK') || st.includes('PUSHBACK')) return false;

        let pushedKeys = new Set();
        try {
          const raw = localStorage.getItem(`pushedBackBills_${stageType}`);
          if (raw) pushedKeys = new Set(JSON.parse(raw));
        } catch (e) {}

        if ((bReg && pushedKeys.has(bReg)) || (bId && pushedKeys.has(bId))) return false;

        if (stageType === 'RC') {
          return !st.startsWith('FORWARDED_TO_A') && !st.includes('FORWARDED_TO_CMCHIS') && !st.includes('DISTRIBUTE') && !st.includes('JAO');
        }
        if (['A1', 'A2', 'A3', 'ASST'].includes(stageType)) {
          return st !== 'FORWARDED_TO_DISTRIBUTE' && st !== 'FORWARDED_TO_JAO' && !st.startsWith('FORWARDED_TO_JAO');
        }
        if (['A4', 'CMCHIS'].includes(stageType)) {
          const isCmchisTarget = b.assistantTypeSource === 'CMCHIS' || b.assistantTypeSource === 'A4' || b.sourceAssistant === 'CMCHIS' || b.sourceAssistant === 'A4' || b.subHead?.includes('CMCHIS');
          const isForwardedAway = st === 'FORWARDED_TO_DISTRIBUTE' || st === 'FORWARDED_TO_JAO' || st.startsWith('FORWARDED_TO_JAO');
          return isCmchisTarget && !isForwardedAway;
        }
        if (['OS', 'OS_VERIFIER', 'SUPERINTENDENT', 'SD', 'DO'].includes(stageType)) {
          return st !== 'FORWARDED_TO_JAO' && !st.startsWith('FORWARDED_TO_JAO') && !st.includes('JAO');
        }
        return true;
      };

      const getBillAmount = (b) => {
        if (!b) return 0;
        const raw = b.amount !== undefined ? b.amount : (b.billNetAmount !== undefined ? b.billNetAmount : (b.netAmount || b.totalAmount || 0));
        const num = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(/[^0-9.-]+/g, ''));
        return isNaN(num) ? 0 : num;
      };

      const getSum = (arr) => arr.reduce((sum, b) => sum + getBillAmount(b), 0);

      // Stock Officers Pending
      const filterSO = (list) => (list || []).filter(b => !isPaid(b) && b.status !== 'FORWARDED_TO_DISTRIBUTE' && b.status !== 'FORWARDED' && b.status !== 'FORWARDED_TO_RC');
      const so1Bills = filterSO(listSO1);
      const so2Bills = filterSO(listSO2);
      const so3Bills = filterSO(listSO3);
      const so4Bills = filterSO(listSO4);
      const so5Bills = filterSO(listSO5);

      const soRegs = new Set([...so1Bills, ...so2Bills, ...so3Bills, ...so4Bills, ...so5Bills].map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : '').filter(Boolean));

      // Filter Pending for Assistants and Higher Authorities
      const a1PendingBills = listA1.filter(b => isPendingForStage(b, 'A1'));
      const a2PendingBills = listA2.filter(b => isPendingForStage(b, 'A2'));
      const a3PendingBills = listA3.filter(b => isPendingForStage(b, 'A3'));
      const cmchisPendingBills = (listA4.length > 0 ? listA4 : listBills.filter(b => b.subHead?.includes('CMCHIS') || b.assistantTypeSource === 'CMCHIS' || b.sourceAssistant === 'CMCHIS')).filter(b => isPendingForStage(b, 'CMCHIS'));
      const rcPendingBills = listRC.filter(b => isPendingForStage(b, 'RC') && !soRegs.has(b.billRegisterNo ? String(b.billRegisterNo).trim() : ''));
      const osPendingBills = listOS.filter(b => isPendingForStage(b, 'OS'));
      const jaoPendingBills = listJAO.filter(b => isPendingForStage(b, 'JAO'));

      // Billing Entry Pending
      const billingEntryPending = listBills.filter(b => {
        if (!b || isPaid(b)) return false;
        const st = String(b.billStatus || b.status || '').toUpperCase();
        const stage = String(b.currentStage || '').toUpperCase();
        if (st.includes('FORWARDED_TO_') || st.includes('ROUTED') || st === 'PAID_CLOSED' || st === 'PAID') return false;
        if (['STOCK_OFFICER', 'RECORD_CLERK', 'RC', 'A1', 'A2', 'A3', 'A4', 'CMCHIS', 'OS', 'JAO'].includes(stage)) return false;
        return true;
      });

      // Active Paid Bills in JAO table
      const allPaidBills = listJAO.filter(b => isPaid(b) && !purgedLegacyRegs.has(b.billRegisterNo ? String(b.billRegisterNo).trim() : ''));
      const paidBillsCount = allPaidBills.length;
      const paidBillsAmount = getSum(allPaidBills);

      // Total Pending across all active stages (including JAO)
      const totalPendingCount = billingEntryPending.length + so1Bills.length + so2Bills.length + so3Bills.length + so4Bills.length + so5Bills.length + rcPendingBills.length + a1PendingBills.length + a2PendingBills.length + a3PendingBills.length + cmchisPendingBills.length + osPendingBills.length + jaoPendingBills.length;
      const totalPendingAmount = getSum(billingEntryPending) + getSum(so1Bills) + getSum(so2Bills) + getSum(so3Bills) + getSum(so4Bills) + getSum(so5Bills) + getSum(rcPendingBills) + getSum(a1PendingBills) + getSum(a2PendingBills) + getSum(a3PendingBills) + getSum(cmchisPendingBills) + getSum(osPendingBills) + getSum(jaoPendingBills);

      // Total Dashboard Bills Without JAO (Total pending count & amount excluding JAO)
      const billsWithoutJAO = [
        ...billingEntryPending,
        ...so1Bills,
        ...so2Bills,
        ...so3Bills,
        ...so4Bills,
        ...so5Bills,
        ...rcPendingBills,
        ...a1PendingBills,
        ...a2PendingBills,
        ...a3PendingBills,
        ...cmchisPendingBills,
        ...osPendingBills
      ];
      const totalWithoutJAOCount = billingEntryPending.length + so1Bills.length + so2Bills.length + so3Bills.length + so4Bills.length + so5Bills.length + rcPendingBills.length + a1PendingBills.length + a2PendingBills.length + a3PendingBills.length + cmchisPendingBills.length + osPendingBills.length;
      const totalWithoutJAOAmount = getSum(billingEntryPending) + getSum(so1Bills) + getSum(so2Bills) + getSum(so3Bills) + getSum(so4Bills) + getSum(so5Bills) + getSum(rcPendingBills) + getSum(a1PendingBills) + getSum(a2PendingBills) + getSum(a3PendingBills) + getSum(cmchisPendingBills) + getSum(osPendingBills);

      const mergedStats = {
        billingEntry: { name: 'Billing Entry', code: 'BILLING_ENTRY', count: billingEntryPending.length, amount: getSum(billingEntryPending), bills: billingEntryPending, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', icon: '📝' },
        so1: { name: 'SO-1', code: 'SO-1', count: so1Bills.length, amount: getSum(so1Bills), bills: so1Bills, color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', icon: '👨‍⚕️' },
        so2: { name: 'SO-2', code: 'SO-2', count: so2Bills.length, amount: getSum(so2Bills), bills: so2Bills, color: '#7c3aed', bg: '#faf5ff', border: '#e9d5ff', icon: '👨‍⚕️' },
        so3: { name: 'SO-3', code: 'SO-3', count: so3Bills.length, amount: getSum(so3Bills), bills: so3Bills, color: '#ea580c', bg: '#fff7ed', border: '#ffedd5', icon: '👨‍⚕️' },
        so4: { name: 'SO-4', code: 'SO-4', count: so4Bills.length, amount: getSum(so4Bills), bills: so4Bills, color: '#0d9488', bg: '#f0fdfa', border: '#ccfbf1', icon: '👨‍⚕️' },
        so5: { name: 'SO-5', code: 'SO-5', count: so5Bills.length, amount: getSum(so5Bills), bills: so5Bills, color: '#db2777', bg: '#fdf2f8', border: '#fce7f3', icon: '👨‍⚕️' },
        rc: { name: 'RC (Record Clerk)', code: 'RC', count: rcPendingBills.length, amount: getSum(rcPendingBills), bills: rcPendingBills, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', icon: '📋' },
        
        b1: { name: 'B1 (Assistant-1)', code: 'A1', count: a1PendingBills.length, amount: getSum(a1PendingBills), bills: a1PendingBills, color: '#15803d', bg: '#f0fdf4', border: '#86efac', icon: '📋' },
        b2: { name: 'B2 (Assistant-2)', code: 'A2', count: a2PendingBills.length, amount: getSum(a2PendingBills), bills: a2PendingBills, color: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd', icon: '📋' },
        b3: { name: 'B3 (Assistant-3)', code: 'A3', count: a3PendingBills.length, amount: getSum(a3PendingBills), bills: a3PendingBills, color: '#0891b2', bg: '#ecfeff', border: '#a5f3fc', icon: '📋' },
        cmchis: { name: 'CMCHIS (A4)', code: 'CMCHIS', count: cmchisPendingBills.length, amount: getSum(cmchisPendingBills), bills: cmchisPendingBills, color: '#6b21a8', bg: '#faf5ff', border: '#d8b4fe', icon: '🏢' },
        os: { name: 'OS / Superintendent', code: 'OS', count: osPendingBills.length, amount: getSum(osPendingBills), bills: osPendingBills, color: '#c2410c', bg: '#fff7ed', border: '#fed7aa', icon: '🛡️' },
        jao: { name: 'JAO (Junior Accounts Officer)', code: 'JAO', count: jaoPendingBills.length, amount: getSum(jaoPendingBills), bills: jaoPendingBills, color: '#be123c', bg: '#fff1f2', border: '#fecdd3', icon: '⚖️' },
        
        withoutJAO: { name: 'Total Dashboard Bills (Without JAO)', code: 'WITHOUT_JAO', count: totalWithoutJAOCount, amount: totalWithoutJAOAmount, bills: billsWithoutJAO, color: '#d97706', bg: '#fffbeb', border: '#fde68a', icon: '📊' },

        paid: { name: 'Paid / Completed Bills', code: 'PAID', count: paidBillsCount, amount: paidBillsAmount, bills: allPaidBills, color: '#059669', bg: '#ecfdf5', border: '#a7f3d0', icon: '✅' },
        
        summary: {
          totalPendingCount,
          totalPendingAmount,
          totalWithoutJAOCount,
          totalWithoutJAOAmount,
          paidBillsCount,
          paidBillsAmount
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

  // Filter bills in selected stage table
  const filteredBills = useMemo(() => {
    if (!selectedStage || !selectedStage.bills) return [];
    if (!searchQuery.trim()) return selectedStage.bills;
    const q = searchQuery.toLowerCase();
    return selectedStage.bills.filter(b => {
      const reg = String(b.billRegisterNo || '').toLowerCase();
      const comp = String(b.companyName || b.companyNameAndAddress || '').toLowerCase();
      const inv = String(b.invoiceNo || '').toLowerCase();
      const amt = String(b.amount || b.billNetAmount || '').toLowerCase();
      return reg.includes(q) || comp.includes(q) || inv.includes(q) || amt.includes(q);
    });
  }, [selectedStage, searchQuery]);

  if (!isOpen) return null;

  const summary = stats?.summary || {};
  const totalPendingCount = summary.totalPendingCount || 0;
  const totalPendingAmount = summary.totalPendingAmount || 0;
  const paidBillsCount = summary.paidBillsCount || 0;
  const paidBillsAmount = summary.paidBillsAmount || 0;

  const totalWithoutJAOCount = summary.totalWithoutJAOCount || 0;
  const totalWithoutJAOAmount = summary.totalWithoutJAOAmount || 0;

  const stageList = stats ? [
    stats.billingEntry,
    stats.so1,
    stats.so2,
    stats.so3,
    stats.so4,
    stats.so5,
    stats.rc,
    stats.b1,
    stats.b2,
    stats.cmchis,
    stats.os,
    stats.jao
  ].filter(Boolean) : [];

  const tickerItems = [...stageList, ...stageList];

  const getBatchDisplay = (b) => {
    if (b.batchNo && String(b.batchNo).trim()) {
      const raw = String(b.batchNo).trim();
      return raw.toUpperCase().startsWith('BATCH-') ? raw.toUpperCase() : `BATCH-${raw}`;
    }
    if (b.assistantTypeSource) return `${b.assistantTypeSource}-Batch`;
    if (b.status?.includes('A1')) return 'A1-Batch';
    if (b.status?.includes('A2')) return 'A2-Batch';
    if (b.status?.includes('A3')) return 'A3-Batch';
    if (b.status?.includes('A4') || b.status?.includes('CMCHIS')) return 'CMCHIS-Batch';
    return '-';
  };

  const handleExportStageCsv = () => {
    if (!selectedStage || !filteredBills.length) return;
    const headers = ["S.No", "Batch No", "Bill Register No", "Received Date", "Company Name", "Invoice No", "Invoice Date", "Amount (Rs)", "Status", "Supply To/Order"];
    const rows = filteredBills.map((b, idx) => [
      idx + 1,
      `"${getBatchDisplay(b)}"`,
      `"${b.billRegisterNo || '-'}"`,
      `"${b.receivedDate || '-'}"`,
      `"${(b.companyName || b.companyNameAndAddress || '-').replace(/"/g, '""')}"`,
      `"${b.invoiceNo || '-'}"`,
      `"${b.invoiceDate || '-'}"`,
      b.amount || b.billNetAmount || 0,
      `"${b.status || b.pendingPaid || 'Pending'}"`,
      `"${b.supplyTo || b.supplyOrderNo || '-'}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${selectedStage.name.replace(/\s+/g, '_')}_Live_Bills_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="live-report-overlay" onClick={onClose}>
      <div className="live-report-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '1360px', width: '96vw' }}>
        {/* Modal Header */}
        <div className="live-report-header">
          <div className="live-report-title-group">
            <div className="live-pill-badge">
              <span className="live-dot-pulse"></span>
              LIVE REPORT
            </div>
            <span className="live-report-level">{roleTitle}</span>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600', marginLeft: '0.5rem' }}>
              (அனைத்து பொத்தான்களின் நேரலை அறிக்கை / All Buttons Live Pipeline)
            </span>
          </div>

          <div className="live-report-actions">
            {lastUpdated && (
              <span className="live-report-timestamp">
                Last Updated : <strong>{lastUpdated}</strong>
              </span>
            )}
            <button className="live-refresh-btn" onClick={fetchStats} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'spinning-icon' : ''} />
              Refresh Live
            </button>
            <button className="live-close-btn" onClick={onClose} title="Close Report">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="live-report-content">
          {/* Top 4 Main KPI Cards */}
          <div className="live-main-kpi-grid">
            {/* Card 1: Total Pending Bills (All 12 Buttons) */}
            <div 
              className="live-kpi-box box-purple"
              onClick={() => setSelectedStage(null)}
              title="Total Pending Bills across Button 1 to 12"
            >
              <div className="kpi-icon-container icon-bg-purple">
                <Layers size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">TOTAL PENDING BILLS</div>
                <div className="kpi-stat-number text-purple">{totalPendingCount}</div>
                <div className="kpi-sub-text text-purple-sub">This Total for Buttan No.1 to 12</div>
              </div>
            </div>

            {/* Card 2: Total Pending Amount (All 12 Buttons) */}
            <div 
              className="live-kpi-box box-green"
              onClick={() => setSelectedStage(null)}
              title="Total Pending Amount across Button 1 to 12"
            >
              <div className="kpi-icon-container icon-bg-green">
                <IndianRupee size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">TOTAL PENDING AMOUNT</div>
                <div className="kpi-stat-number text-green">{formatCurrency(totalPendingAmount)}</div>
                <div className="kpi-sub-text text-green-sub">This Total for Buttan No.1 to 12</div>
              </div>
            </div>

            {/* Card 3: Paid Amount */}
            <div 
              className="live-kpi-box box-blue"
              onClick={() => stats?.paid && setSelectedStage(stats.paid)}
              title="Click to view Paid Bills list"
            >
              <div className="kpi-icon-container icon-bg-blue">
                <CheckCircle2 size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">PAID AMOUNT</div>
                <div className="kpi-stat-number text-blue">{formatCurrency(paidBillsAmount)}</div>
                <div className="kpi-sub-text text-blue-sub">Settled & Closed Amount</div>
              </div>
            </div>

            {/* Card 4: Paid Bills */}
            <div 
              className="live-kpi-box box-teal"
              onClick={() => stats?.paid && setSelectedStage(stats.paid)}
              title="Click to view Paid Bills count"
            >
              <div className="kpi-icon-container icon-bg-teal">
                <FileCheck2 size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">PAID BILLS</div>
                <div className="kpi-stat-number text-teal">{paidBillsCount}</div>
                <div className="kpi-sub-text text-teal-sub">Settled Bills (தீர்க்கப்பட்டவை)</div>
              </div>
            </div>
          </div>
          {/* If a stage is selected for detailed inspection, show table view */}
          {selectedStage ? (
            <div className="stage-detail-container">
              <div className="stage-detail-header" style={{ borderLeft: `6px solid ${selectedStage.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => setSelectedStage(null)}
                    className="stage-back-btn"
                    title="Back to all stages"
                  >
                    <ArrowLeft size={16} /> Back to All Buttons
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.4rem' }}>{selectedStage.icon}</span>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: '800' }}>
                      {selectedStage.name}
                    </h3>
                  </div>
                  <span className="stage-badge-count" style={{ backgroundColor: selectedStage.color, color: 'white' }}>
                    {selectedStage.count} Available Bills
                  </span>
                  <span className="stage-badge-amt" style={{ backgroundColor: selectedStage.bg, color: selectedStage.color, border: `1.5px solid ${selectedStage.border}` }}>
                    Total: {formatCurrency(selectedStage.amount)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="stage-search-box">
                    <Search size={16} color="#64748b" />
                    <input 
                      type="text"
                      placeholder="Search Bill No, Company, Invoice..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <button 
                    onClick={handleExportStageCsv}
                    className="stage-export-btn"
                    disabled={filteredBills.length === 0}
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              {/* Detail Table */}
              <div className="stage-table-wrapper">
                <table className="stage-live-table">
                  <thead>
                    <tr>
                      <th style={{ width: '50px', textAlign: 'center' }}>S.No</th>
                      <th>Batch No</th>
                      <th>Bill Register No</th>
                      <th>Received Date</th>
                      <th>Company Name</th>
                      <th>Invoice No & Date</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                      <th>Supply Details / Target</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBills.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                          <AlertCircle size={24} style={{ display: 'inline', marginBottom: '0.5rem', color: '#94a3b8' }} /><br />
                          {searchQuery ? 'No matching bills found for the search query.' : 'No bills currently in this stage.'}
                        </td>
                      </tr>
                    ) : (
                      filteredBills.map((bill, index) => {
                        const billAmt = bill.amount !== undefined ? bill.amount : (bill.billNetAmount || bill.netAmount || 0);
                        return (
                          <tr key={bill.id || index} className="stage-table-row">
                            <td style={{ textAlign: 'center', fontWeight: '700', color: '#64748b' }}>{index + 1}</td>
                            <td style={{ fontWeight: '800', color: '#be185d' }}>{getBatchDisplay(bill)}</td>
                            <td style={{ fontWeight: '800', color: '#1e3a8a' }}>
                              {bill.billRegisterNo || `ID-${bill.id}`}
                            </td>
                            <td>{bill.receivedDate || '-'}</td>
                            <td style={{ fontWeight: '600', color: '#1e293b' }}>
                              {bill.companyName || bill.companyNameAndAddress || '-'}
                            </td>
                            <td>
                              <div style={{ fontWeight: '600' }}>{bill.invoiceNo || '-'}</div>
                              {bill.invoiceDate && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Date: {bill.invoiceDate}</div>}
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: '800', color: '#059669' }}>
                              {formatCurrency(billAmt)}
                            </td>
                            <td style={{ fontSize: '0.85rem' }}>
                              {bill.supplyTo || bill.billForwardTo || bill.targetOfficer || bill.supplyOrderNo || '-'}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span className="stage-status-pill" style={{ backgroundColor: selectedStage.bg, color: selectedStage.color, border: `1px solid ${selectedStage.border}` }}>
                                {bill.status || bill.pendingPaid || 'PENDING'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <>
              {/* Row 1: Entry & Stock Officers (Billing Entry, SO-1, SO-2, SO-3, SO-4, SO-5, RC) - 7 Columns */}
              <div className="live-section-container">
                <div className="live-section-title-bar">
                  <span className="section-title-badge bg-badge-blue">
                    1. BILLING ENTRY, STOCK OFFICERS & RECORD CLERK (பில்லிங் நுழைவு, ஸ்டாக் அலுவலர்கள் & ஆர்.சி)
                  </span>
                  <span className="section-hint-text">👆 கிளிக் செய்து பில்களை பார்வையிடவும் (Click any button to view stage bills)</span>
                </div>

                <div className="stage-cards-grid-7">
                  {/* Billing Entry */}
                  {stats?.billingEntry && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.billingEntry.bg, borderColor: stats.billingEntry.border }}
                      onClick={() => setSelectedStage(stats.billingEntry)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.billingEntry.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.billingEntry.color }}>Billing Entry</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.billingEntry.color }}>{stats.billingEntry.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.billingEntry.amount)}</div>
                    </div>
                  )}

                  {/* SO-1 */}
                  {stats?.so1 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so1.bg, borderColor: stats.so1.border }}
                      onClick={() => setSelectedStage(stats.so1)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so1.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so1.color }}>SO-1</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so1.color }}>{stats.so1.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so1.amount)}</div>
                    </div>
                  )}

                  {/* SO-2 */}
                  {stats?.so2 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so2.bg, borderColor: stats.so2.border }}
                      onClick={() => setSelectedStage(stats.so2)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so2.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so2.color }}>SO-2</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so2.color }}>{stats.so2.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so2.amount)}</div>
                    </div>
                  )}

                  {/* SO-3 */}
                  {stats?.so3 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so3.bg, borderColor: stats.so3.border }}
                      onClick={() => setSelectedStage(stats.so3)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so3.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so3.color }}>SO-3</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so3.color }}>{stats.so3.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so3.amount)}</div>
                    </div>
                  )}

                  {/* SO-4 */}
                  {stats?.so4 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so4.bg, borderColor: stats.so4.border }}
                      onClick={() => setSelectedStage(stats.so4)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so4.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so4.color }}>SO-4</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so4.color }}>{stats.so4.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so4.amount)}</div>
                    </div>
                  )}

                  {/* SO-5 */}
                  {stats?.so5 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so5.bg, borderColor: stats.so5.border }}
                      onClick={() => setSelectedStage(stats.so5)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so5.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so5.color }}>SO-5</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so5.color }}>{stats.so5.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so5.amount)}</div>
                    </div>
                  )}

                  {/* RC */}
                  {stats?.rc && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.rc.bg, borderColor: stats.rc.border }}
                      onClick={() => setSelectedStage(stats.rc)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.rc.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.rc.color }}>RC</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.rc.color }}>{stats.rc.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.rc.amount)}</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Section Officers & Higher Authorities (B1, B2, CMCHIS, OS / Superintendent) - 4 Wide Columns */}
              <div className="live-section-container">
                <div className="live-section-title-bar">
                  <span className="section-title-badge bg-badge-indigo">
                    2. SECTION ASSISTANTS & SUPERINTENDENT (பிரிவு உதவியாளர்கள் & கண்காணிப்பாளர்)
                  </span>
                  <span className="section-hint-text">நேரலை நிலுவை மற்றும் தொகை (Live Available Bills & Amount)</span>
                </div>

                <div className="stage-cards-grid-4">
                  {/* B1 / Assistant 1 */}
                  {stats?.b1 && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.b1.bg, borderColor: stats.b1.border }}
                      onClick={() => setSelectedStage(stats.b1)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.b1.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.b1.color }}>B1</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.b1.color }}>{stats.b1.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.b1.color }}>{formatCurrency(stats.b1.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* B2 / Assistant 2 */}
                  {stats?.b2 && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.b2.bg, borderColor: stats.b2.border }}
                      onClick={() => setSelectedStage(stats.b2)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.b2.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.b2.color }}>B2</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.b2.color }}>{stats.b2.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.b2.color }}>{formatCurrency(stats.b2.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* CMCHIS / B3 / Assistant 3 */}
                  {stats?.cmchis && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.cmchis.bg, borderColor: stats.cmchis.border }}
                      onClick={() => setSelectedStage(stats.cmchis)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.cmchis.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.cmchis.color }}>CMCHIS</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.cmchis.color }}>{stats.cmchis.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.cmchis.color }}>{formatCurrency(stats.cmchis.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* OS / Superintendent */}
                  {stats?.os && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.os.bg, borderColor: stats.os.border }}
                      onClick={() => setSelectedStage(stats.os)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.os.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.os.color }}>OS / Superintendent</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.os.color }}>{stats.os.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.os.color }}>{formatCurrency(stats.os.amount)}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* TV News Marquee Live Ticker */}
              <div className="live-ticker-section">
                <div className="ticker-header-bar">
                  <span className="ticker-badge">LIVE FLOWING TICKER (நேரலை நகர்வு அறிக்கை)</span>
                  <span className="ticker-sub">சுட்டியை வைத்தால் நிற்கும் (Hover to pause ticker ⏸️)</span>
                </div>

                <div className="live-ticker-container" title="Pause ticker by hovering mouse">
                  <div className="live-ticker-track">
                    {tickerItems.map((stage, idx) => (
                      <React.Fragment key={`${stage.code}-${idx}`}>
                        <div 
                          className="live-ticker-node"
                          onClick={() => setSelectedStage(stage)}
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="ticker-node-icon" style={{ backgroundColor: stage.bg, borderColor: stage.border }}>
                            {stage.icon}
                          </div>
                          <div className="ticker-node-name">{stage.name}</div>
                          <div className="ticker-node-count" style={{ color: stage.color }}>
                            {stage.count} <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 'normal' }}>Bills</span>
                          </div>
                          <div className="ticker-node-amt">
                            {formatCurrency(stage.amount)}
                          </div>
                        </div>
                        <div className="ticker-divider">
                          <ArrowRight size={15} color="#f97316" />
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
