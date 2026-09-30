import React, { useState, useMemo, useEffect } from 'react';
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  Trash2, 
  Layers, 
  Users, 
  Database, 
  Download, 
  BarChart2, 
  FileDown, 
  LogOut, 
  ArrowLeft, 
  ChevronRight, 
  Search, 
  Filter, 
  Calendar, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  Building2, 
  BookOpen, 
  ShieldCheck, 
  Eye, 
  Check, 
  X,
  CreditCard,
  CloudDownload
} from 'lucide-react';
import BillingDbBackupView from '../BillingDbBackupView';
import MasterBillsView from '../../pages/MasterBillsView';
import { exportStandardBillsToExcel, exportStandardBillsToPDF, formatCompanyName } from '../../utils/billExportUtils';

const RecycleBinSvg = ({ size = 28, color = '#7c3aed' }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 30 L30 90 Q31 94 36 94 L64 94 Q69 94 70 90 L78 30 Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="4" strokeLinejoin="round" />
    <ellipse cx="50" cy="30" rx="30" ry="7" fill="#CBD5E1" stroke="#1E293B" strokeWidth="4" />
    <path d="M26 29 C28 16 38 14 44 24 C50 15 62 16 66 24 C72 17 76 21 74 29 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" strokeLinejoin="round" />
    <g transform="translate(50,62) scale(0.9) translate(-50,-50)">
      <path d="M50 18 L60 34 H52 C52 42 58 48 66 51 L62 56 C51 53 46 44 46 34 H38 L50 18 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      <path d="M72 54 L81 70 L73 67 C66 73 57 76 48 73 L48 67 C54 70 62 67 67 62 L60 61 L72 54 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      <path d="M28 64 L34 48 L40 53 C37 59 40 68 46 73 L43 78 C34 72 31 61 34 53 L28 55 L28 64 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
    </g>
  </svg>
);

export default function JaoSectionDashboard({
  allBills = [],
  bills = [],
  paidBills = [],
  deletedBills = [],
  companyApprovals = [],
  jaoDetailedStats = {},
  formatCurrency = (v) => '₹' + Number(v || 0).toLocaleString('en-IN'),
  formatBillRegisterNo = (reg, rd, invD, id) => reg || `B-${id}`,
  formatStatusRdDate = () => '-',
  formatBatchNumber = (b) => b || '',
  handleExportExcel,
  handleLogout,
  fetchBills,
  fetchCompanyApprovals,
  handlePermanentDeleteDeletedBill,
  handleRestoreDeletedBill,
  handlePushBackDeletedBill,
  handleApproveCompany,
  handleRejectCompany,
  onApproveBatch,
  onRejectBatch,
  API_BASE_URL = 'https://api.ghvdm.org'
}) {
  // Current view: 'menu' | 'master' | 'pending' | 'paid' | 'deleted' | 'batches' | 'companies' | 'database' | 'backup' | 'reports'
  const [currentView, setCurrentView] = useState('menu');

  // Pending Bills stage filter
  const [selectedPendingStage, setSelectedPendingStage] = useState('ALL');
  const [pendingSearch, setPendingSearch] = useState('');

  // Paid Bills date filter: 'ALL' | 'TODAY' | 'MONTH' | 'RANGE'
  const [paidDateFilter, setPaidDateFilter] = useState('ALL');
  const [paidFromDate, setPaidFromDate] = useState('');
  const [paidToDate, setPaidToDate] = useState('');
  const [paidSearch, setPaidSearch] = useState('');

  // Database Consistency view states
  const [dbActiveFilter, setDbActiveFilter] = useState('ALL');
  const [dbSearch, setDbSearch] = useState('');
  const [dbConsistencyCheckDone, setDbConsistencyCheckDone] = useState(false);
  const [dbDiagnosticMode, setDbDiagnosticMode] = useState(null); // 'duplicates' | 'missing' | null

  // Batches filter
  const [batchSearch, setBatchSearch] = useState('');
  const [selectedBatch, setSelectedBatch] = useState(null);

  // Helper to safely get bill amount
  const getAmt = (b) => {
    if (!b) return 0;
    const v = b.amount !== undefined ? b.amount : (b.billNetAmount !== undefined ? b.billNetAmount : 0);
    const n = parseFloat(v);
    return isNaN(n) ? 0 : n;
  };

  // Helper to check if a bill is paid
  const isBillPaid = (b) => {
    if (!b) return false;
    const s = String(b.status || '').toUpperCase();
    const p = String(b.pendingPaid || '').toUpperCase();
    return p === 'PAID' || s === 'PAID_CLOSED' || s === 'PAID' || s === 'APPROVED';
  };

  // Safe Master Bills pool (Permanent All Records)
  const masterBillsPool = useMemo(() => {
    const list = (allBills && allBills.length > 0) ? allBills : bills;
    const dedup = new Map();
    list.forEach(b => {
      if (!b) return;
      const k = b.id != null ? String(b.id) : (b.billRegisterNo ? String(b.billRegisterNo).trim() : '');
      if (k && !dedup.has(k)) dedup.set(k, b);
    });
    return Array.from(dedup.values());
  }, [allBills, bills]);

  // Safe Pending Bills pool
  const pendingBillsPool = useMemo(() => {
    return masterBillsPool.filter(b => !isBillPaid(b));
  }, [masterBillsPool]);

  // Safe Paid Bills pool
  const paidBillsPool = useMemo(() => {
    if (paidBills && paidBills.length > 0) return paidBills;
    return masterBillsPool.filter(isBillPaid);
  }, [paidBills, masterBillsPool]);

  // Stage mapping helper for Pending Bills
  const getBillStage = (b) => {
    if (!b) return 'OTHER';
    const s = String(b.status || '').toUpperCase();
    const asst = String(b.assistantTypeSource || b.sourceAssistant || b.targetAssistant || '').toUpperCase();
    const sub = String(b.subHead || '').toUpperCase();

    if (s.includes('SO-1') || s.includes('SO_1') || asst.includes('SO-1')) return 'SO-1';
    if (s.includes('SO-2') || s.includes('SO_2') || asst.includes('SO-2')) return 'SO-2';
    if (s.includes('SO-3') || s.includes('SO_3') || asst.includes('SO-3')) return 'SO-3';
    if (s.includes('SO-4') || s.includes('SO_4') || asst.includes('SO-4')) return 'SO-4';
    if (s.includes('SO-5') || s.includes('SO_5') || asst.includes('SO-5')) return 'SO-5';
    if (s === 'REGISTERING' || s === 'BILLING_ENTRY' || asst === 'NBE' || asst === 'BILLING_ENTRY') return 'BILLING_ENTRY';
    if (asst === 'RC' || s.includes('RECORD_CLERK') || s.includes('RC')) return 'RC';
    if (asst === 'A1' || asst === 'B1' || s.includes('A1') || s.includes('B1')) return 'B1';
    if (asst === 'A2' || asst === 'B2' || s.includes('A2') || s.includes('B2')) return 'B2';
    if (asst === 'A3' || asst === 'B3' || s.includes('A3') || s.includes('B3')) return 'B3';
    if (asst === 'A4' || asst === 'CMCHIS' || s.includes('CMCHIS') || s.includes('A4') || sub.includes('CMCHIS')) return 'CMCHIS';
    if (s.includes('OS') || s.includes('SUPERINTENDENT') || asst === 'OS') return 'OS';
    if (s.includes('JAO') || asst === 'JAO') return 'JAO';

    return 'B1'; // Default
  };

  // Pending stage counts & amounts map
  const stageStatsMap = useMemo(() => {
    const map = {
      BILLING_ENTRY: { count: 0, amount: 0, label: 'Billing Entry' },
      'SO-1': { count: 0, amount: 0, label: 'SO-1' },
      'SO-2': { count: 0, amount: 0, label: 'SO-2' },
      'SO-3': { count: 0, amount: 0, label: 'SO-3' },
      'SO-4': { count: 0, amount: 0, label: 'SO-4' },
      'SO-5': { count: 0, amount: 0, label: 'SO-5' },
      RC: { count: 0, amount: 0, label: 'RC (Record Clerk)' },
      B1: { count: 0, amount: 0, label: 'B1 (Assistant-1)' },
      B2: { count: 0, amount: 0, label: 'B2 (Assistant-2)' },
      B3: { count: 0, amount: 0, label: 'B3 (Assistant-3)' },
      CMCHIS: { count: 0, amount: 0, label: 'CMCHIS (A4)' },
      OS: { count: 0, amount: 0, label: 'OS / Superintendent' },
      JAO: { count: 0, amount: 0, label: 'JAO' },
      ALL: { count: pendingBillsPool.length, amount: pendingBillsPool.reduce((s, b) => s + getAmt(b), 0), label: 'All Pending Bills' }
    };

    pendingBillsPool.forEach(b => {
      const st = getBillStage(b);
      const amt = getAmt(b);
      if (map[st]) {
        map[st].count += 1;
        map[st].amount += amt;
      }
    });

    return map;
  }, [pendingBillsPool]);

  // Filtered Pending Bills for Pending Bills subview
  const filteredPendingBills = useMemo(() => {
    return pendingBillsPool.filter(b => {
      if (selectedPendingStage !== 'ALL') {
        const st = getBillStage(b);
        if (st !== selectedPendingStage) return false;
      }
      if (pendingSearch.trim()) {
        const q = pendingSearch.trim().toLowerCase();
        const reg = String(b.billRegisterNo || '').toLowerCase();
        const comp = String(b.companyNameAndAddress || b.companyName || '').toLowerCase();
        const inv = String(b.invoiceNo || '').toLowerCase();
        const sub = String(b.subHead || '').toLowerCase();
        return reg.includes(q) || comp.includes(q) || inv.includes(q) || sub.includes(q);
      }
      return true;
    });
  }, [pendingBillsPool, selectedPendingStage, pendingSearch]);

  // Filtered Paid Bills for Paid Bills subview
  const filteredPaidBills = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const thisMonthStr = todayStr.slice(0, 7);

    return paidBillsPool.filter(b => {
      const pd = String(b.paidDate || b.receivedDate || '').trim();
      if (paidDateFilter === 'TODAY') {
        if (!pd.startsWith(todayStr)) return false;
      } else if (paidDateFilter === 'MONTH') {
        if (!pd.startsWith(thisMonthStr)) return false;
      } else if (paidDateFilter === 'RANGE') {
        if (paidFromDate && pd < paidFromDate) return false;
        if (paidToDate && pd > paidToDate) return false;
      }

      if (paidSearch.trim()) {
        const q = paidSearch.trim().toLowerCase();
        const reg = String(b.billRegisterNo || '').toLowerCase();
        const comp = String(b.companyNameAndAddress || b.companyName || '').toLowerCase();
        const inv = String(b.invoiceNo || '').toLowerCase();
        const chq = String(b.paymentChequeTokenNo || '').toLowerCase();
        return reg.includes(q) || comp.includes(q) || inv.includes(q) || chq.includes(q);
      }
      return true;
    });
  }, [paidBillsPool, paidDateFilter, paidFromDate, paidToDate, paidSearch]);

  // Batches Grouping
  const batchGroups = useMemo(() => {
    const map = new Map();
    pendingBillsPool.forEach(b => {
      const bNo = formatBatchNumber(b.batchNo);
      if (!bNo) return;
      if (!map.has(bNo)) {
        map.set(bNo, {
          batchNo: bNo,
          section: b.assistantTypeSource || b.sourceAssistant || 'Assistant',
          subHead: b.subHead || 'General',
          bills: [],
          totalAmount: 0
        });
      }
      const grp = map.get(bNo);
      grp.bills.push(b);
      grp.totalAmount += getAmt(b);
    });
    return Array.from(map.values());
  }, [pendingBillsPool, formatBatchNumber]);

  // Database Consistency Audit: Master File vs Database Tables
  const dbConsistencyData = useMemo(() => {
    const masterCount = masterBillsPool.length;
    const pendingCount = pendingBillsPool.length;
    const paidCount = paidBillsPool.length;
    const deletedCount = deletedBills.length;
    const dbTotalMaster = pendingCount + paidCount; // In workflow: pending + paid

    const isMatch = masterCount === dbTotalMaster;

    // Detect Duplicates
    const regMap = new Map();
    const duplicates = [];
    masterBillsPool.forEach(b => {
      const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : null;
      if (!reg) return;
      if (!regMap.has(reg)) {
        regMap.set(reg, [b]);
      } else {
        regMap.get(reg).push(b);
      }
    });

    regMap.forEach((list, reg) => {
      if (list.length > 1) {
        duplicates.push({ regNo: reg, count: list.length, bills: list });
      }
    });

    // Detect Missing records
    const missing = [];
    if (masterCount !== dbTotalMaster) {
      // Find IDs in master not in pending or paid
      const knownIds = new Set([...pendingBillsPool.map(b => String(b.id)), ...paidBillsPool.map(b => String(b.id))]);
      masterBillsPool.forEach(b => {
        if (!knownIds.has(String(b.id))) {
          missing.push(b);
        }
      });
    }

    return {
      masterCount,
      pendingCount,
      paidCount,
      deletedCount,
      dbTotalMaster,
      isMatch,
      duplicates,
      missing
    };
  }, [masterBillsPool, pendingBillsPool, paidBillsPool, deletedBills]);

  // 12 Navigation Cards definitions matching screenshot media_1790804931543.png
  const menuButtons = [
    {
      id: 'master',
      title: 'MASTER FILE',
      icon: <FileText size={28} />,
      bg: '#eff6ff',
      border: '#bfdbfe',
      textColor: '#1e3a8a',
      iconColor: '#2563eb',
      chevronColor: '#3b82f6',
      badge: `${masterBillsPool.length} Records`
    },
    {
      id: 'pending',
      title: 'PENDING BILLS',
      icon: <FileText size={28} />,
      bg: '#fff1f2',
      border: '#fecdd3',
      textColor: '#9f1239',
      iconColor: '#e11d48',
      chevronColor: '#e11d48',
      badge: `${pendingBillsPool.length} Bills`
    },
    {
      id: 'paid',
      title: 'PAID BILLS',
      icon: <CheckCircle2 size={28} />,
      bg: '#f0fdf4',
      border: '#bbf7d0',
      textColor: '#14532d',
      iconColor: '#16a34a',
      chevronColor: '#16a34a',
      badge: `${paidBillsPool.length} Paid`
    },
    {
      id: 'deleted',
      title: 'DELETED BILLS',
      icon: <Trash2 size={28} />,
      bg: '#fff7ed',
      border: '#fed7aa',
      textColor: '#9a3412',
      iconColor: '#ea580c',
      chevronColor: '#ea580c',
      badge: `${deletedBills.length} Deleted`
    },
    {
      id: 'batches',
      title: 'BATCHES',
      icon: <Layers size={28} />,
      bg: '#faf5ff',
      border: '#e9d5ff',
      textColor: '#581c87',
      iconColor: '#9333ea',
      chevronColor: '#9333ea',
      badge: `${batchGroups.length} Batches`
    },
    {
      id: 'companies',
      title: 'COMPANIES',
      icon: <Users size={28} />,
      bg: '#f0f9ff',
      border: '#bae6fd',
      textColor: '#075985',
      iconColor: '#0284c7',
      chevronColor: '#0284c7',
      badge: `${companyApprovals.length} Approvals`
    },
    {
      id: 'database',
      title: 'DATABASE',
      icon: <Database size={28} />,
      bg: '#fefce8',
      border: '#fef08a',
      textColor: '#854d0e',
      iconColor: '#ca8a04',
      chevronColor: '#ca8a04',
      badge: dbConsistencyData.isMatch ? '✓ Verified' : '⚠ Audit'
    },
    {
      id: 'backup',
      title: 'BACKUP',
      icon: <CloudDownload size={28} />,
      bg: '#ecfdf5',
      border: '#a7f3d0',
      textColor: '#064e3b',
      iconColor: '#059669',
      chevronColor: '#059669',
      badge: '1-Click SQL/JSON'
    },
    {
      id: 'reports',
      title: 'REPORTS',
      icon: <BarChart2 size={28} />,
      bg: '#fdf2f8',
      border: '#fbcfe8',
      textColor: '#831843',
      iconColor: '#db2777',
      chevronColor: '#db2777',
      badge: 'Live Analytics'
    },
    {
      id: 'recycle_bin',
      title: 'RECYCLE BIN',
      icon: <RecycleBinSvg size={28} />,
      bg: '#f5f3ff',
      border: '#ddd6fe',
      textColor: '#4c1d95',
      iconColor: '#7c3aed',
      chevronColor: '#7c3aed',
      badge: `${deletedBills.length} Items`
    },
    {
      id: 'export_excel',
      title: 'EXPORT EXCEL',
      icon: <FileDown size={28} />,
      bg: '#f0fdfa',
      border: '#99f6e4',
      textColor: '#115e59',
      iconColor: '#0d9488',
      chevronColor: '#0d9488',
      badge: 'Master Excel'
    },
    {
      id: 'logout',
      title: 'LOGOUT',
      icon: <LogOut size={28} />,
      bg: '#fef2f2',
      border: '#fecaca',
      textColor: '#991b1b',
      iconColor: '#dc2626',
      chevronColor: '#dc2626',
      badge: 'Sign Out'
    }
  ];

  // Handle clicking a menu card
  const handleCardClick = (btnId) => {
    if (btnId === 'export_excel') {
      if (handleExportExcel) {
        handleExportExcel();
      } else {
        exportStandardBillsToExcel(masterBillsPool, 'GHVDM_Master_Bills_Archive.xlsx', 'Master_Bills');
      }
      return;
    }

    if (btnId === 'logout') {
      if (window.confirm('JAO போர்ட்டலில் இருந்து வெளியேற (Logout செய்ய) விரும்புகிறீர்களா?')) {
        handleLogout();
      }
      return;
    }

    if (btnId === 'recycle_bin') {
      setCurrentView('deleted');
      return;
    }

    setCurrentView(btnId);
  };

  // Back button component
  const BackButton = ({ label = '◀️ Back to Main Menu (முகப்பு பக்கத்திற்குச் செல்க)' }) => (
    <button
      onClick={() => {
        setCurrentView('menu');
        setSelectedBatch(null);
        setDbDiagnosticMode(null);
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.4rem',
        padding: '0.5rem 1rem',
        backgroundColor: '#ffffff',
        color: '#1e3a8a',
        border: '1.5px solid #93c5fd',
        borderRadius: '0.5rem',
        fontWeight: '700',
        fontSize: '0.88rem',
        cursor: 'pointer',
        boxShadow: '0 1px 3px rgba(30, 58, 138, 0.08)',
        transition: 'all 0.15s'
      }}
      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#eff6ff'}
      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
    >
      <ArrowLeft size={16} />
      <span>{label}</span>
    </button>
  );

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER (Government Hospital Virudhachalam / JAO Dashboard)
      ───────────────────────────────────────────────────────────────── */}
      <header style={{ 
        backgroundColor: '#ffffff', 
        borderRadius: '16px', 
        padding: '1.25rem 2rem', 
        marginBottom: '1.5rem',
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
        border: '1.5px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'relative'
      }}>
        {/* Left: Tamil Nadu Emblem */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <img 
            src="/tn_logo.png" 
            alt="Tamil Nadu Logo" 
            style={{ height: '70px', width: 'auto', objectFit: 'contain' }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </div>

        {/* Center: Title exactly matching user screenshot */}
        <div style={{ textAlign: 'center', flex: 1 }}>
          <h1 style={{ 
            margin: 0, 
            fontSize: '1.65rem', 
            fontWeight: '900', 
            color: '#1e3a8a', 
            letterSpacing: '0.75px',
            textTransform: 'uppercase'
          }}>
            GOVERNMENT HOSPITAL VIRUDHACHALAM
          </h1>
          <h2 style={{ 
            margin: '4px 0 0 0', 
            fontSize: '1.35rem', 
            fontWeight: '900', 
            color: '#0f172a', 
            letterSpacing: '1px',
            textTransform: 'uppercase'
          }}>
            JAO DASHBOARD
          </h2>
        </div>

        {/* Right: Quick Back or Active section indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {currentView !== 'menu' ? (
            <BackButton label="◀️ Main Menu" />
          ) : (
            <div style={{ 
              backgroundColor: '#eff6ff', 
              color: '#1e40af', 
              padding: '0.45rem 0.85rem', 
              borderRadius: '8px', 
              border: '1px solid #bfdbfe',
              fontSize: '0.82rem',
              fontWeight: '800'
            }}>
              🟢 Active: {masterBillsPool.length} Records
            </div>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. HOME VIEW: THE 12 CLEAN BUTTONS GRID (media_1790804931543.png)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'menu' && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.25rem'
        }}>
          {menuButtons.map((btn) => (
            <div
              key={btn.id}
              onClick={() => handleCardClick(btn.id)}
              style={{
                backgroundColor: btn.bg,
                border: `2px solid ${btn.border}`,
                borderRadius: '16px',
                padding: '1.25rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
                minHeight: '84px',
                position: 'relative',
                overflow: 'hidden'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-3px)';
                e.currentTarget.style.boxShadow = '0 8px 18px rgba(0, 0, 0, 0.08)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.03)';
              }}
            >
              {/* Left: Icon & Title */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem' }}>
                <div style={{
                  color: btn.iconColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {btn.icon}
                </div>
                <div>
                  <div style={{
                    fontSize: '1.2rem',
                    fontWeight: '900',
                    color: btn.textColor,
                    letterSpacing: '0.4px',
                    textTransform: 'uppercase'
                  }}>
                    {btn.title}
                  </div>
                  <div style={{
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    color: btn.iconColor,
                    marginTop: '2px',
                    opacity: 0.9
                  }}>
                    {btn.badge}
                  </div>
                </div>
              </div>

              {/* Right: Chevron Arrow */}
              <div style={{ color: btn.chevronColor, display: 'flex', alignItems: 'center' }}>
                <ChevronRight size={26} strokeWidth={2.75} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. MASTER FILE SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'master' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#1e3a8a' }}>
                  MASTER FILE – Permanent Bill Records (நிரந்தர பதிவேடு)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  அனைத்து பில்களின் முழுமையான நிரந்தர தொகுப்பு
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#1e40af' }}>
                Total Records: {masterBillsPool.length}
              </div>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '900', color: '#166534' }}>
                Total Amount: {formatCurrency(masterBillsPool.reduce((s, b) => s + getAmt(b), 0))}
              </div>
            </div>
          </div>

          <MasterBillsView 
            initialSection="ALL"
            isAssistantView={false}
            userRole="JAO"
            onBackToDash={() => setCurrentView('menu')}
          />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          4. PENDING BILLS SUBVIEW (STAGE-BY-STAGE BUTTONS)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'pending' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#9f1239' }}>
                  PENDING BILLS (நிலுவைப் பட்டியல்கள்)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  ஒவ்வொரு பிரிவிற்கான பட்டனை கிளிக் செய்து அங்கே உள்ள பில்களை மட்டும் பார்வையிடலாம்
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#9f1239' }}>
                Showing: {filteredPendingBills.length} Bills
              </div>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '900', color: '#166534' }}>
                Amount: {formatCurrency(filteredPendingBills.reduce((s, b) => s + getAmt(b), 0))}
              </div>
            </div>
          </div>

          {/* Section Filter Buttons Bar */}
          <div style={{ 
            backgroundColor: '#f8fafc', 
            borderRadius: '12px', 
            padding: '0.75rem', 
            marginBottom: '1.25rem', 
            border: '1.5px solid #e2e8f0',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem'
          }}>
            {[
              { id: 'ALL', label: 'All Pending' },
              { id: 'BILLING_ENTRY', label: 'Billing Entry' },
              { id: 'SO-1', label: 'SO-1' },
              { id: 'SO-2', label: 'SO-2' },
              { id: 'SO-3', label: 'SO-3' },
              { id: 'SO-4', label: 'SO-4' },
              { id: 'SO-5', label: 'SO-5' },
              { id: 'RC', label: 'RC' },
              { id: 'B1', label: 'B1' },
              { id: 'B2', label: 'B2' },
              { id: 'B3', label: 'B3' },
              { id: 'CMCHIS', label: 'CMCHIS' },
              { id: 'OS', label: 'OS / Superintendent' },
              { id: 'JAO', label: 'JAO' }
            ].map(stage => {
              const active = selectedPendingStage === stage.id;
              const count = stageStatsMap[stage.id]?.count || 0;
              return (
                <button
                  key={stage.id}
                  onClick={() => setSelectedPendingStage(stage.id)}
                  style={{
                    padding: '0.5rem 0.85rem',
                    borderRadius: '8px',
                    border: active ? '2px solid #be185d' : '1px solid #cbd5e1',
                    backgroundColor: active ? '#be185d' : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontWeight: active ? '800' : '600',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: active ? '0 2px 6px rgba(190, 24, 93, 0.25)' : 'none',
                    transition: 'all 0.15s'
                  }}
                >
                  <span>{stage.label}</span>
                  <span style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                    color: active ? '#ffffff' : '#475569',
                    borderRadius: '9999px',
                    padding: '0.1rem 0.45rem',
                    fontSize: '0.72rem',
                    fontWeight: '800'
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search bar & Export */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '0.4rem 0.8rem', width: '320px' }}>
              <Search size={16} color="#64748b" />
              <input
                type="text"
                value={pendingSearch}
                onChange={(e) => setPendingSearch(e.target.value)}
                placeholder="Search Reg No, Company, Invoice..."
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.85rem' }}
              />
              {pendingSearch && (
                <X size={15} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setPendingSearch('')} />
              )}
            </div>

            <button
              onClick={() => exportStandardBillsToExcel(filteredPendingBills, `GHVDM_Pending_${selectedPendingStage}_Bills.xlsx`, 'Pending_Bills')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 1rem',
                backgroundColor: '#10b981',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              <Download size={15} /> Export Pending Excel
            </button>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Current Stage</th>
                  <th style={{ padding: '0.75rem' }}>Batch No</th>
                  <th style={{ padding: '0.75rem' }}>Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No & Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ padding: '0.75rem' }}>Sub Head</th>
                </tr>
              </thead>
              <tbody>
                {filteredPendingBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      இப்பிரிவில் தற்போது நிலுவைப் பட்டியல்கள் ஏதுமில்லை.
                    </td>
                  </tr>
                ) : (
                  filteredPendingBills.map((b, idx) => (
                    <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>
                        {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '0.2rem 0.55rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                          {getBillStage(b)}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#059669' }}>
                        {formatBatchNumber(b.batchNo) || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                        {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        {b.invoiceNo || '—'} {b.invoiceDate ? `(${b.invoiceDate})` : ''}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '800', color: '#15803d' }}>
                        {formatCurrency(getAmt(b))}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#475569' }}>
                        {b.subHead || 'General'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          5. PAID BILLS SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'paid' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#15803d' }}>
                  PAID BILLS (செலுத்தப்பட்ட பட்டியல்கள்)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  வங்கி / கருவூலம் மூலம் பணம் செலுத்தப்பட்டு நிறைவடைந்த பில்கள்
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#166534' }}>
                Total Paid: {filteredPaidBills.length}
              </div>
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '900', color: '#1e40af' }}>
                Paid Total: {formatCurrency(filteredPaidBills.reduce((s, b) => s + getAmt(b), 0))}
              </div>
            </div>
          </div>

          {/* Filters Bar: [ All Paid Bills ] [ Today ] [ This Month ] [ Date Range ] */}
          <div style={{ backgroundColor: '#f8fafc', borderRadius: '12px', padding: '0.75rem', marginBottom: '1.25rem', border: '1.5px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {[
                { id: 'ALL', label: 'All Paid Bills' },
                { id: 'TODAY', label: 'Today (இன்று)' },
                { id: 'MONTH', label: 'This Month (இம்மாதம்)' },
                { id: 'RANGE', label: 'Date Range (தேதி வரம்பு)' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setPaidDateFilter(f.id)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: paidDateFilter === f.id ? '2px solid #16a34a' : '1px solid #cbd5e1',
                    backgroundColor: paidDateFilter === f.id ? '#16a34a' : '#ffffff',
                    color: paidDateFilter === f.id ? '#ffffff' : '#334155',
                    fontWeight: paidDateFilter === f.id ? '800' : '600',
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              ))}

              {paidDateFilter === 'RANGE' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="date"
                    value={paidFromDate}
                    onChange={(e) => setPaidFromDate(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                  />
                  <span>to</span>
                  <input
                    type="date"
                    value={paidToDate}
                    onChange={(e) => setPaidToDate(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                  />
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.35rem 0.65rem' }}>
                <Search size={15} color="#64748b" />
                <input
                  type="text"
                  value={paidSearch}
                  onChange={(e) => setPaidSearch(e.target.value)}
                  placeholder="Search Paid Bills..."
                  style={{ border: 'none', outline: 'none', fontSize: '0.82rem', width: '180px' }}
                />
              </div>

              <button
                onClick={() => exportStandardBillsToExcel(filteredPaidBills, 'GHVDM_Paid_Bills.xlsx', 'Paid_Bills')}
                style={{ padding: '0.45rem 0.85rem', backgroundColor: '#059669', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '0.84rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Download size={14} /> Export Paid Excel
              </button>
            </div>
          </div>

          {/* Paid Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Paid Date</th>
                  <th style={{ padding: '0.75rem' }}>Cheque / Token No</th>
                  <th style={{ padding: '0.75rem' }}>Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Paid Amount (₹)</th>
                  <th style={{ padding: '0.75rem' }}>Payment Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredPaidBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      பணம் செலுத்தப்பட்ட பில்கள் ஏதுமில்லை.
                    </td>
                  </tr>
                ) : (
                  filteredPaidBills.map((b, idx) => (
                    <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>
                        {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#0f172a' }}>
                        {b.paidDate || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#4338ca' }}>
                        {b.paymentChequeTokenNo || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                        {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        {b.invoiceNo || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '900', color: '#15803d' }}>
                        {formatCurrency(getAmt(b))}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                          ✓ PAID / COMPLETED
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. DELETED BILLS / RECYCLE BIN SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'deleted' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#9a3412' }}>
                  DELETED RECORDS / RECYCLE BIN (நீக்கப்பட்ட பதிவுகள்)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  தவறாக நீக்கப்பட்ட பில்களை மீட்டெடுக்கலாம் அல்லது நிரந்தரமாக அழிக்கலாம்
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#9a3412' }}>
              Deleted Records: {deletedBills.length}
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Deleted From Stage</th>
                  <th style={{ padding: '0.75rem' }}>Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ padding: '0.75rem' }}>Delete Reason</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {deletedBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      ரீசைக்கிள் பின் காலியாக உள்ளது. (No deleted bills)
                    </td>
                  </tr>
                ) : (
                  deletedBills.map((b, idx) => (
                    <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#dc2626' }}>
                        {b.billRegisterNo || `B-${b.id}`}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                        {b.deletedFromStage || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{b.invoiceNo || '—'}</td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '800' }}>
                        {formatCurrency(getAmt(b))}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>
                        {b.deleteReason || 'Removed'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                          <button
                            onClick={() => handleRestoreDeletedBill && handleRestoreDeletedBill(b.id)}
                            style={{ padding: '0.35rem 0.65rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                            title="Restore Bill"
                          >
                            Restore
                          </button>
                          <button
                            onClick={() => handlePermanentDeleteDeletedBill && handlePermanentDeleteDeletedBill(b.id, b.billRegisterNo)}
                            style={{ padding: '0.35rem 0.65rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                            title="Permanent Delete"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          7. BATCHES SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'batches' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#581c87' }}>
                  BATCHES MANAGEMENT (தொகுதிகள் மேலாண்மை)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  உதவியாளர்களால் உருவாக்கப்பட்ட அதிகாரப்பூர்வ பேட்ச்கள்
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#581c87' }}>
              Total Batches: {batchGroups.length}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
            {batchGroups.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', padding: '3rem', textAlign: 'center', color: '#64748b', backgroundColor: '#faf5ff', borderRadius: '12px' }}>
                தற்போது ஒப்புதலுக்காக எந்த பேட்ச்களும் நிலுவையில் இல்லை.
              </div>
            ) : (
              batchGroups.map(grp => (
                <div
                  key={grp.batchNo}
                  style={{
                    backgroundColor: '#faf5ff',
                    border: '1.5px solid #d8b4fe',
                    borderRadius: '12px',
                    padding: '1.25rem',
                    boxShadow: '0 2px 5px rgba(124, 58, 237, 0.05)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <span style={{ backgroundColor: '#581c87', color: '#ffffff', padding: '0.2rem 0.65rem', borderRadius: '6px', fontWeight: '800', fontSize: '0.85rem' }}>
                      🏷️ {grp.batchNo}
                    </span>
                    <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#7c3aed' }}>
                      Section: {grp.section}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem' }}>
                    <span style={{ color: '#64748b' }}>Bills Count:</span>
                    <span style={{ fontWeight: '800', color: '#0f172a' }}>{grp.bills.length} Bills</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.88rem' }}>
                    <span style={{ color: '#64748b' }}>Total Batch Amount:</span>
                    <span style={{ fontWeight: '900', color: '#15803d' }}>{formatCurrency(grp.totalAmount)}</span>
                  </div>

                  <button
                    onClick={() => {
                      exportStandardBillsToExcel(grp.bills, `${grp.batchNo.replace(/[/:]/g, '_')}_Bills.xlsx`, 'Batch_Bills');
                    }}
                    style={{ width: '100%', padding: '0.5rem', backgroundColor: '#7c3aed', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                  >
                    <Download size={14} /> Download Batch Excel
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          8. COMPANIES SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'companies' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#075985' }}>
                  COMPANY APPROVALS (நிறுவன பெயர் ஒப்புதல் மேலாண்மை)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  உதவியாளர்கள் சமர்ப்பித்த புதிய நிறுவன பெயர்களை சரிபார்த்து ஒப்புதல் அளிக்கவும்
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#075985' }}>
              Pending Approvals: {companyApprovals.filter(c => c.status === 'PENDING').length}
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Proposed Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Submitted By</th>
                  <th style={{ padding: '0.75rem' }}>Date</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {companyApprovals.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      ஒப்புதலுக்காக எந்த நிறுவன பெயரும் சமர்ப்பிக்கப்படவில்லை.
                    </td>
                  </tr>
                ) : (
                  companyApprovals.map((item, idx) => (
                    <tr key={item.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#0f172a' }}>
                        {item.companyName}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{item.submittedBy || 'Assistant'}</td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{item.submittedDate || '—'}</td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{
                          backgroundColor: item.status === 'APPROVED' ? '#dcfce7' : (item.status === 'REJECTED' ? '#fee2e2' : '#fef3c7'),
                          color: item.status === 'APPROVED' ? '#15803d' : (item.status === 'REJECTED' ? '#991b1b' : '#92400e'),
                          padding: '0.2rem 0.55rem',
                          borderRadius: '9999px',
                          fontWeight: '800',
                          fontSize: '0.75rem'
                        }}>
                          {item.status || 'PENDING'}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                        {item.status === 'PENDING' && (
                          <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                            <button
                              onClick={() => handleApproveCompany && handleApproveCompany(item.id)}
                              style={{ padding: '0.35rem 0.65rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem' }}
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleRejectCompany && handleRejectCompany(item.id)}
                              style={{ padding: '0.35rem 0.65rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem' }}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          9. DATABASE CONSISTENCY & AUDIT SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'database' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#854d0e' }}>
                  DATABASE RECORDS & CONSISTENCY VALIDATION
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Master File மற்றும் Database record count mismatch சரிபார்ப்பு
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                onClick={() => {
                  fetchBills && fetchBills();
                  setDbConsistencyCheckDone(true);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 1rem',
                  backgroundColor: '#ca8a04',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={15} /> CHECK DATABASE CONSISTENCY
              </button>
            </div>
          </div>

          {/* Consistency Verification Banner */}
          <div style={{
            backgroundColor: dbConsistencyData.isMatch ? '#f0fdf4' : '#fffbeb',
            border: `2px solid ${dbConsistencyData.isMatch ? '#86efac' : '#fde047'}`,
            borderRadius: '12px',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              {dbConsistencyData.isMatch ? (
                <CheckCircle size={36} color="#16a34a" />
              ) : (
                <AlertTriangle size={36} color="#d97706" />
              )}
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: '900', color: dbConsistencyData.isMatch ? '#14532d' : '#92400e' }}>
                  {dbConsistencyData.isMatch 
                    ? 'STATUS: ✓ MATCH (முழுமையான ஒத்திசைவு)' 
                    : 'STATUS: ⚠️ MISMATCH (பதிவுகளில் வித்தியாசம் உள்ளது)'}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', fontWeight: '600', marginTop: '2px' }}>
                  MASTER FILE ({dbConsistencyData.masterCount}) = DATABASE MASTER ({dbConsistencyData.dbTotalMaster})
                  {dbConsistencyData.isMatch ? ' — அனைத்து பில்களும் சரியான தனித்துவ ID உடன் ஒத்திசைவாக உள்ளன.' : ' — சில பில்கள் விடுபட்டுள்ளன அல்லது நகலாக உள்ளன.'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setDbDiagnosticMode(dbDiagnosticMode === 'duplicates' ? null : 'duplicates')}
                style={{
                  padding: '0.45rem 0.85rem',
                  backgroundColor: dbDiagnosticMode === 'duplicates' ? '#dc2626' : '#ffffff',
                  color: dbDiagnosticMode === 'duplicates' ? '#ffffff' : '#dc2626',
                  border: '1.5px solid #dc2626',
                  borderRadius: '6px',
                  fontWeight: '700',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                FIND DUPLICATES ({dbConsistencyData.duplicates.length})
              </button>

              <button
                onClick={() => setDbDiagnosticMode(dbDiagnosticMode === 'missing' ? null : 'missing')}
                style={{
                  padding: '0.45rem 0.85rem',
                  backgroundColor: dbDiagnosticMode === 'missing' ? '#d97706' : '#ffffff',
                  color: dbDiagnosticMode === 'missing' ? '#ffffff' : '#d97706',
                  border: '1.5px solid #d97706',
                  borderRadius: '6px',
                  fontWeight: '700',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                FIND MISSING RECORDS ({dbConsistencyData.missing.length})
              </button>
            </div>
          </div>

          {/* Diagnostics Panel if active */}
          {dbDiagnosticMode === 'duplicates' && (
            <div style={{ backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#991b1b', fontWeight: '800' }}>
                🔍 நகல் பதிவுகள் (Duplicate Records Found):
              </h4>
              {dbConsistencyData.duplicates.length === 0 ? (
                <div style={{ color: '#166534', fontWeight: '700' }}>✓ எந்த நகல் பதிவுகளும் இல்லை! (0 Duplicates)</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {dbConsistencyData.duplicates.map((d, i) => (
                    <div key={i} style={{ backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #fca5a5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: '800', color: '#991b1b' }}>Bill Reg No: {d.regNo}</span>
                      <span style={{ fontWeight: '700', color: '#dc2626' }}>{d.count} முறை உள்ளது</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {dbDiagnosticMode === 'missing' && (
            <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#92400e', fontWeight: '800' }}>
                🔍 விடுபட்ட பதிவுகள் (Missing Records Found):
              </h4>
              {dbConsistencyData.missing.length === 0 ? (
                <div style={{ color: '#166534', fontWeight: '700' }}>✓ விடுபட்ட பதிவுகள் ஏதுமில்லை! (0 Missing)</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {dbConsistencyData.missing.map((m, i) => (
                    <div key={i} style={{ backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #fcd34d', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: '800', color: '#92400e' }}>ID: {m.id} | Reg No: {m.billRegisterNo || '—'}</span>
                      <span style={{ color: '#78350f' }}>{formatCompanyName(m.companyNameAndAddress)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Filter Pills for raw DB inspection */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {[
              { id: 'ALL', label: 'All Database Records', count: masterBillsPool.length },
              { id: 'PENDING', label: 'Pending Records', count: pendingBillsPool.length },
              { id: 'PAID', label: 'Paid Records', count: paidBillsPool.length },
              { id: 'DELETED', label: 'Deleted Records', count: deletedBills.length }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setDbActiveFilter(tab.id)}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: '6px',
                  border: dbActiveFilter === tab.id ? '2px solid #ca8a04' : '1px solid #cbd5e1',
                  backgroundColor: dbActiveFilter === tab.id ? '#ca8a04' : '#ffffff',
                  color: dbActiveFilter === tab.id ? '#ffffff' : '#475569',
                  fontWeight: dbActiveFilter === tab.id ? '800' : '600',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Database Records Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Unique ID</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Stage / Source</th>
                  <th style={{ padding: '0.75rem' }}>Company</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {(dbActiveFilter === 'DELETED' ? deletedBills : (dbActiveFilter === 'PAID' ? paidBillsPool : (dbActiveFilter === 'PENDING' ? pendingBillsPool : masterBillsPool))).slice(0, 100).map((b, idx) => (
                  <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#64748b' }}>#{b.id}</td>
                    <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>{b.billRegisterNo || `B-${b.id}`}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>{b.assistantTypeSource || b.sourceAssistant || 'Master'}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>{formatCompanyName(b.companyNameAndAddress || b.companyName)}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>{b.invoiceNo || '—'}</td>
                    <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '800', color: '#15803d' }}>{formatCurrency(getAmt(b))}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>
                      <span style={{ backgroundColor: isBillPaid(b) ? '#dcfce7' : '#eff6ff', color: isBillPaid(b) ? '#166534' : '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                        {isBillPaid(b) ? 'PAID' : (b.status || 'PENDING')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          10. BACKUP SUBVIEW (1-Click SQL / JSON / Excel Backup)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'backup' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#064e3b' }}>
                  1-CLICK DATABASE BACKUP & RESTORE
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  முழுமையான உற்பத்தி தரவுத்தள பாதுகாப்பு மற்றும் மீட்டெடுப்பு
                </div>
              </div>
            </div>
          </div>

          <BillingDbBackupView
            onBack={() => setCurrentView('menu')}
            jaoBills={masterBillsPool}
            jaoPaidBills={paidBillsPool}
            jaoDeletedBills={deletedBills}
            jaoStats={jaoDetailedStats}
          />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          11. REPORTS SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'reports' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#831843' }}>
                  PIPELINE REPORTS & STAGE SUMMARY (அறிக்கைகள்)
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  மருத்துவமனையின் அனைத்து நிலைகளின் பில்கள் மற்றும் நிதி நிலை அறிக்கை
                </div>
              </div>
            </div>

            <button
              onClick={() => exportStandardBillsToExcel(masterBillsPool, 'GHVDM_Hospital_Full_Report.xlsx', 'Full_Hospital_Report')}
              style={{ padding: '0.45rem 0.95rem', backgroundColor: '#db2777', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Download size={15} /> Export Master Report (.xlsx)
            </button>
          </div>

          {/* Stage-wise Report Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Section / Stage</th>
                  <th style={{ padding: '0.75rem' }}>Description</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Total Bills</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Total Amount (₹)</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { stage: 'Billing Entry', desc: 'புதிய பில்கள் பதிவு செய்யும் நிலை', count: stageStatsMap['BILLING_ENTRY']?.count || 0, amt: stageStatsMap['BILLING_ENTRY']?.amount || 0 },
                  { stage: 'SO 1 - 5', desc: 'ஸ்டாக் அலுவலர் சரிபார்ப்பு நிலை', count: (stageStatsMap['SO-1']?.count || 0) + (stageStatsMap['SO-2']?.count || 0) + (stageStatsMap['SO-3']?.count || 0) + (stageStatsMap['SO-4']?.count || 0) + (stageStatsMap['SO-5']?.count || 0), amt: (stageStatsMap['SO-1']?.amount || 0) + (stageStatsMap['SO-2']?.amount || 0) + (stageStatsMap['SO-3']?.amount || 0) + (stageStatsMap['SO-4']?.amount || 0) + (stageStatsMap['SO-5']?.amount || 0) },
                  { stage: 'Record Clerk (RC)', desc: 'பதிவேடு எழுத்தர் பிரிவு', count: stageStatsMap['RC']?.count || 0, amt: stageStatsMap['RC']?.amount || 0 },
                  { stage: 'B1 (Assistant-1)', desc: 'உதவியாளர்-1 பிரிவு', count: stageStatsMap['B1']?.count || 0, amt: stageStatsMap['B1']?.amount || 0 },
                  { stage: 'B2 (Assistant-2)', desc: 'உதவியாளர்-2 பிரிவு', count: stageStatsMap['B2']?.count || 0, amt: stageStatsMap['B2']?.amount || 0 },
                  { stage: 'B3 (Assistant-3)', desc: 'உதவியாளர்-3 பிரிவு', count: stageStatsMap['B3']?.count || 0, amt: stageStatsMap['B3']?.amount || 0 },
                  { stage: 'CMCHIS (A4)', desc: 'முதலமைச்சரின் விரிவான மருத்துவ காப்பீட்டு பிரிவு', count: stageStatsMap['CMCHIS']?.count || 0, amt: stageStatsMap['CMCHIS']?.amount || 0 },
                  { stage: 'OS / Superintendent', desc: 'கண்காணிப்பாளர் சரிபார்ப்பு & பேட்ச் அனுப்புதல்', count: stageStatsMap['OS']?.count || 0, amt: stageStatsMap['OS']?.amount || 0 },
                  { stage: 'JAO Approver', desc: 'இளநிலை கணக்கு அலுவலர் ஒப்புதல் நிலை', count: stageStatsMap['JAO']?.count || 0, amt: stageStatsMap['JAO']?.amount || 0 },
                  { stage: 'Paid / Completed', desc: 'பணம் செலுத்தப்பட்டு முடிக்கப்பட்ட பில்கள்', count: paidBillsPool.length, amt: paidBillsPool.reduce((s, b) => s + getAmt(b), 0), isPaid: true }
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: row.isPaid ? '#f0fdf4' : (i % 2 === 0 ? '#ffffff' : '#fcfcfd') }}>
                    <td style={{ padding: '0.75rem', fontWeight: '800', color: row.isPaid ? '#15803d' : '#1e3a8a' }}>{row.stage}</td>
                    <td style={{ padding: '0.75rem', color: '#64748b' }}>{row.desc}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'center', fontWeight: '800', fontSize: '1rem' }}>{row.count}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '900', color: row.isPaid ? '#15803d' : '#0f172a' }}>{formatCurrency(row.amt)}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                      <span style={{ backgroundColor: row.isPaid ? '#dcfce7' : '#eff6ff', color: row.isPaid ? '#166534' : '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                        {row.isPaid ? 'PAID / ARCHIVED' : 'ACTIVE PIPELINE'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
