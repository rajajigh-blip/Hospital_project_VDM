import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Utensils,
  UtensilsCrossed,
  Users,
  BedDouble,
  BarChart3,
  Calendar,
  Settings,
  Database,
  LogOut,
  ArrowLeft,
  RefreshCw,
  Search,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Building,
  Menu,
  X,
  PackageCheck,
  Truck,
  ChevronRight
} from 'lucide-react';
import DietListSection from '../components/diet/DietListSection';
import DietReport from '../components/reports/DietReport';
import HospitalDietDbBackupView from '../components/diet/HospitalDietDbBackupView';
import FoodItemSupplierModal from '../components/diet/FoodItemSupplierModal';
import MonthlyDietSheetModal from '../components/diet/MonthlyDietSheetModal';
import DietItemsReceivedPage from './DietItemsReceivedPage';
import { getStoredContractors, getStoredDietItems, deduplicateActiveAndTemporaryPatients, isPatientActive, isTrueActivePatient, getWardDisplayWithFull } from '../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export default function DietDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('MANUAL_DIET'); // 'MANUAL_DIET' | 'ACTIVE_PATIENTS' | 'DIET_REPORT' | 'MONTHLY_SHEET' | 'DB_BACKUP' | 'SETTINGS'
  const [activePatients, setActivePatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  
  // Modals
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supplierModalTab, setSupplierModalTab] = useState('assignment');
  const [showMonthlyModal, setShowMonthlyModal] = useState(false);

  const officerName = localStorage.getItem('dietName') || 'Diet Officer';

  // Check login authentication
  useEffect(() => {
    const token = localStorage.getItem('dietToken') || localStorage.getItem('token') || localStorage.getItem('accountsToken');
    if (!token) {
      navigate('/diet-login', { replace: true });
    }
  }, [navigate]);

    // Fetch live active patients strictly from Active Patients table (excluding Temporary Active & Discharged)
  const fetchActivePatients = async () => {
    setLoadingPatients(true);
    try {
      const [res, dischRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000&_t=${Date.now()}`),
        fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=5000&_t=${Date.now()}`).catch(() => null)
      ]);
      const dischSet = new Set();
      if (dischRes && dischRes.ok) {
        const dData = await dischRes.json().catch(() => ({}));
        const dList = dData.content || (Array.isArray(dData) ? dData : []);
        dList.forEach(d => {
          const pid = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').trim();
          if (pid) {
            dischSet.add(pid);
            if (pid.includes('-')) dischSet.add(pid.substring(pid.lastIndexOf('-') + 1).trim());
          }
        });
      }
      if (res.ok) {
        const data = await res.json();
        const list = data.content || (Array.isArray(data) ? data : []);
        const { uniqueActivePatients } = deduplicateActiveAndTemporaryPatients(
          list,
          (p) => isPatientActive(p, dischSet),
          (p) => isTrueActivePatient(p)
        );
        setActivePatients(uniqueActivePatients);
      }
    } catch (e) {
      console.warn('Failed to fetch active patients for diet dashboard', e);
    } finally {
      setLoadingPatients(false);
    }
  };

  useEffect(() => {
    fetchActivePatients();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('dietToken');
    localStorage.removeItem('dietName');
    navigate('/diet-login', { replace: true });
  };

  const filteredPatients = activePatients.filter(p => {
    if (!patientSearch.trim()) return true;
    const q = patientSearch.toLowerCase().trim();
    const pId = String(p.patientId || p.customPatientId || '').toLowerCase();
    const name = String(p.patientName || '').toLowerCase();
    const ward = String(p.wardName || p.ward || '').toLowerCase();
    return pId.includes(q) || name.includes(q) || ward.includes(q);
  });

  const triggerMainMenuDietAction = (actionName) => {
    if (activeTab !== 'MANUAL_DIET') {
      setActiveTab('MANUAL_DIET');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('gh_diet_main_menu_action', { detail: { action: actionName } }));
      }, 80);
    } else {
      window.dispatchEvent(new CustomEvent('gh_diet_main_menu_action', { detail: { action: actionName } }));
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', display: 'flex', flexDirection: 'column', overflowX: 'hidden' }}>
      <style>{`
        .diet-dashboard-body {
          display: flex;
          flex: 1;
          min-height: calc(100vh - 65px);
          background-color: #f8fafc;
        }
        .diet-menu-sidebar {
          width: 280px;
          min-width: 280px;
          max-width: 280px;
          background: #f8fafc;
          border-right: 2px solid #cbd5e1;
          padding: 0.65rem 0.65rem;
          display: flex;
          flex-direction: column;
          gap: 0.38rem;
          box-sizing: border-box;
        }
        .diet-main-workspace {
          flex: 1;
          padding: 1rem 1.25rem;
          overflow-y: auto;
          overflow-x: hidden;
          min-width: 0;
          box-sizing: border-box;
        }
        .diet-header-desktop-meta {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          flex-wrap: wrap;
        }
        @media (max-width: 900px) {
          .diet-dashboard-body {
            flex-direction: column !important;
          }
          .diet-menu-sidebar {
            width: 100% !important;
            min-width: 100% !important;
            max-width: 100% !important;
            border-right: none !important;
            border-bottom: 2px solid #cbd5e1 !important;
            padding: 0.55rem 0.6rem !important;
            gap: 0.34rem !important;
            background: #f1f5f9 !important;
          }
          .diet-main-workspace {
            padding: 0.5rem 0.45rem !important;
            width: 100% !important;
          }
          .diet-header-desktop-meta {
            display: none !important;
          }
          .diet-sidebar-bottom-back {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Header Bar (Matching Mobile & Desktop Reference Screenshot) */}
      <header className="no-print" style={{
        background: 'linear-gradient(90deg, #0a2a66 0%, #0f3b8c 50%, #0a2a66 100%)',
        color: '#ffffff',
        padding: '0.55rem 0.85rem',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.2)',
        borderBottom: '2.5px solid #38bdf8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.65rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            backgroundColor: '#2563eb',
            border: '2px solid #93c5fd',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontWeight: 'bold',
            flexShrink: 0,
            boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
          }}>
            <UtensilsCrossed size={22} color="#ffffff" />
          </div>
          <div style={{ minWidth: 0, lineHeight: 1.22 }}>
            <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.03em', color: '#ffffff', fontWeight: 900 }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </div>
            <div style={{ fontSize: '0.74rem', color: '#bae6fd', fontWeight: 700 }}>
              Cuddalore District
            </div>
            <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#ffffff', marginTop: '1px' }}>
              Hospital Diet Module – <span style={{ color: '#fde047' }}>Menu &amp; Workflow</span>
            </div>
          </div>
        </div>

        {/* Right Header: Desktop Meta + Prominent Home Button Card (Matching Screenshot) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
          <div className="diet-header-desktop-meta">
            <div style={{ backgroundColor: '#ffffff', color: '#0f172a', padding: '0.32rem 0.75rem', borderRadius: '8px', fontWeight: 900, fontSize: '0.8rem', border: '1.5px solid #93c5fd' }}>
              Batch No : <span style={{ color: '#0f3b8c' }}>BTH/2026/00125</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#1e40af', border: '1.5px solid #60a5fa', padding: '0.32rem 0.75rem', borderRadius: '8px' }}>
              <ShieldCheck size={15} color="#6ee7b7" />
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff' }}>{officerName}</span>
            </div>

            <button
              onClick={handleLogout}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                border: 'none',
                padding: '0.36rem 0.75rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
              title="Sign out of Hospital Diet"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>

          <Link
            to="/"
            title="Go to Hospital Portal Home"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              backgroundColor: '#0c2d6b',
              border: '2px solid #38bdf8',
              borderRadius: '12px',
              padding: '0.32rem 0.55rem',
              textDecoration: 'none',
              color: '#ffffff',
              boxShadow: '0 3px 8px rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{
              width: '38px',
              height: '34px',
              borderRadius: '9px',
              background: 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Users size={22} color="#ffffff" />
            </div>
            <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.2px' }}>
              Home
            </span>
          </Link>
        </div>
      </header>

      {/* Body Layout (Stacked Top Menu on Mobile / Left Sidebar on Desktop + Main Workspace) */}
      <div className="diet-dashboard-body">
        {/* Stacked Menu Navigation (All Buttons Stacked One Below the Other as in Mobile Reference Screenshot) */}
        <aside className="no-print diet-menu-sidebar">
          {/* Navigation 1: Dashboard (Active Patients) */}
          <button
            type="button"
            onClick={() => setActiveTab('ACTIVE_PATIENTS')}
            title="View Active Patients Dashboard"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              width: '100%',
              padding: '0.52rem 0.85rem',
              borderRadius: '999px',
              border: activeTab === 'ACTIVE_PATIENTS' ? '2px solid #fde047' : '1.5px solid #1e3a8a',
              background: 'linear-gradient(90deg, #0f3b8c 0%, #1e40af 100%)',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: '0 2px 5px rgba(15, 59, 140, 0.25)'
            }}
          >
            <Users size={18} color="#60a5fa" style={{ flexShrink: 0 }} />
            <span>Dashboard ({activePatients.length})</span>
          </button>

          {/* Navigation 2: Manual Diet Entry (1 / 7 – 7 / 7) */}
          <button
            type="button"
            onClick={() => setActiveTab('MANUAL_DIET')}
            title="Open Manual Diet Entry 7-Step Workflow"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              width: '100%',
              padding: '0.55rem 0.85rem',
              borderRadius: '999px',
              border: '2px solid #eab308',
              background: 'linear-gradient(90deg, #fde047 0%, #facc15 100%)',
              color: '#0f172a',
              fontWeight: 900,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: '0 2px 6px rgba(234, 179, 8, 0.3)'
            }}
          >
            <FileText size={18} color="#1e3a8a" style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Manual Diet Entry (1 / 7 – 7 / 7)
            </span>
          </button>

          {/* 9 MANDATORY MAIN MENU BUTTONS (Stacked Pill Design with Right Chevron) */}
          {[
            { id: 'MONTHLY_SHEET', label: 'Monthly Sheet', icon: '📅', onClick: () => triggerMainMenuDietAction('MONTHLY_SHEET') },
            { id: 'FOOD_SUPPLIER', label: 'Food Items Supplier', icon: '🍲', onClick: () => triggerMainMenuDietAction('FOOD_SUPPLIER') },
            { id: 'CONTRACTOR_CODE', label: 'Contractor Code', icon: '🏷️', onClick: () => triggerMainMenuDietAction('CONTRACTOR_CODE') },
            { id: 'DB_BACKUP', label: 'hospitalDiet_db_backup', icon: '🛢️', onClick: () => triggerMainMenuDietAction('DB_BACKUP') },
            { id: 'SQL_TABLE', label: 'SQL Table (.sql)', icon: '🗄️', onClick: () => triggerMainMenuDietAction('SQL_TABLE') },
            { id: 'DB_EXCEL', label: 'Database Excel (.xlsx)', icon: '📊', onClick: () => triggerMainMenuDietAction('DB_EXCEL') },
            { id: 'GENERATE_DIET', label: 'Generate Manual Diet', icon: '✔', onClick: () => triggerMainMenuDietAction('GENERATE_DIET') },
            { id: 'DOWNLOAD_PDF', label: 'Download PDF Report', icon: '📕', onClick: () => triggerMainMenuDietAction('DOWNLOAD_PDF') },
            { id: 'PRINT_LIST', label: 'Print Patient List', icon: '🖨️', onClick: () => triggerMainMenuDietAction('PRINT_LIST') }
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={btn.onClick}
              title={btn.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.55rem',
                width: '100%',
                padding: '0.46rem 0.8rem',
                borderRadius: '999px',
                border: '1.5px solid #93c5fd',
                background: 'linear-gradient(180deg, #ffffff 0%, #eff6ff 100%)',
                color: '#0f296b',
                fontWeight: 900,
                fontSize: '0.86rem',
                cursor: 'pointer',
                textAlign: 'left',
                boxShadow: '0 1px 3px rgba(15, 41, 107, 0.08)'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                <span style={{ fontSize: '1rem', width: '22px', textAlign: 'center', flexShrink: 0, color: btn.id === 'GENERATE_DIET' ? '#16a34a' : 'inherit' }}>{btn.icon}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{btn.label}</span>
              </span>
              <ChevronRight size={17} color="#1e3a8a" style={{ flexShrink: 0 }} />
            </button>
          ))}

          {/* Diet Short Supply (Light Red Pill with Red Chevron) */}
          <button
            type="button"
            onClick={() => setShowMonthlyModal(true)}
            title="Open Diet Short Supply – Supplier Delivery Entry (Question & Answer Form)"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.55rem',
              width: '100%',
              padding: '0.48rem 0.8rem',
              borderRadius: '999px',
              border: '1.5px solid #f87171',
              background: 'linear-gradient(180deg, #fff1f2 0%, #ffe4e6 100%)',
              color: '#b91c1c',
              fontWeight: 900,
              fontSize: '0.86rem',
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: '0 1px 3px rgba(220, 38, 38, 0.12)'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
              <PackageCheck size={18} color="#dc2626" style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Diet Short Supply</span>
            </span>
            <ChevronRight size={17} color="#b91c1c" style={{ flexShrink: 0 }} />
          </button>

          {/* Diet Items Received (Light Green Pill with Green Chevron) */}
          <button
            type="button"
            onClick={() => setActiveTab('DIET_ITEMS_RECEIVED')}
            title="Open Diet Items Received Register"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.55rem',
              width: '100%',
              padding: '0.48rem 0.8rem',
              borderRadius: '999px',
              border: '1.5px solid #86efac',
              background: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
              color: '#064e3b',
              fontWeight: 900,
              fontSize: '0.86rem',
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: '0 1px 3px rgba(22, 163, 74, 0.12)'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
              <PackageCheck size={18} color="#16a34a" style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Diet Items Received</span>
            </span>
            <ChevronRight size={17} color="#15803d" style={{ flexShrink: 0 }} />
          </button>

          {/* Back to Dashboard Button at Bottom of Desktop Sidebar */}
          <Link
            to="/"
            className="diet-sidebar-bottom-back"
            style={{
              marginTop: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              width: '100%',
              padding: '0.62rem 0.85rem',
              borderRadius: '999px',
              border: '2px solid #f87171',
              background: 'linear-gradient(180deg, #dc2626 0%, #b91c1c 100%)',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '0.86rem',
              textDecoration: 'none',
              boxSizing: 'border-box',
              boxShadow: '0 4px 10px rgba(220, 38, 38, 0.25)'
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </Link>
        </aside>

        {/* Main Content Area */}
        <main className="diet-main-workspace">
        
        {/* TAB 1: MANUAL DIET ENTRY (DIET LIST SECTION) */}
        {activeTab === 'MANUAL_DIET' && (
          <DietListSection 
            activePatients={activePatients} 
            isPatientInActiveList={() => true} 
            isTrueActivePatient={() => true} 
          />
        )}

        {/* TAB 2: ACTIVE PATIENTS */}
        {activeTab === 'ACTIVE_PATIENTS' && (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                  Currently Admitted Inpatients (உள்நோயாளிகள் பட்டியல்)
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                  Live view of active patients across all hospital wards for diet management
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f8fafc', padding: '0.4rem 0.85rem', borderRadius: '7px', border: '1px solid #cbd5e1' }}>
                  <Search size={16} color="#64748b" />
                  <input
                    type="text"
                    placeholder="Search IP, Name, Ward..."
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.88rem', color: '#1e293b', width: '200px' }}
                  />
                  {patientSearch && (
                    <button type="button" onClick={() => setPatientSearch('')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}>
                      <X size={14} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={fetchActivePatients}
                  disabled={loadingPatients}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '7px', fontWeight: 700, fontSize: '0.88rem', cursor: loadingPatients ? 'wait' : 'pointer' }}
                >
                  <RefreshCw size={15} className={loadingPatients ? 'animate-spin' : ''} />
                  {loadingPatients ? 'Refreshing...' : 'Refresh Patients'}
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'center', width: '50px' }}>Sl.No</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'center', width: '120px' }}>IP Number</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'left' }}>Patient Name</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'center', width: '60px' }}>Age</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'center', width: '70px' }}>Sex</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'left', width: '180px' }}>Ward Name</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'center', width: '120px' }}>Admission Date</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'center', width: '110px' }}>Admission Time</th>
                    <th style={{ padding: '0.65rem', border: '1px solid #1e40af', textAlign: 'left', width: '140px' }}>Case Type</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.length === 0 ? (
                    <tr>
                      <td colSpan="9" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                        {loadingPatients ? 'Loading active inpatients...' : 'No active inpatients found.'}
                      </td>
                    </tr>
                  ) : (
                    filteredPatients.map((p, idx) => (
                      <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f9fafb', borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600, color: '#475569' }}>{idx + 1}</td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>
                          {p.patientId || p.customPatientId || '-'}
                        </td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', fontWeight: 600, color: '#0f172a' }}>
                          {p.patientName || '-'}
                        </td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.age || '-'}</td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.gender || p.sex || '-'}</td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', fontWeight: 600, color: '#047857' }}>
                          {getWardDisplayWithFull(p.wardName || p.ward, p.gender || p.sex) || '-'}
                        </td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.admissionDate || '-'}</td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.admissionTime || '-'}</td>
                        <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0' }}>{p.caseType || 'General'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: DIET REPORT */}
        {activeTab === 'DIET_REPORT' && (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
            <DietReport />
          </div>
        )}

        {/* TAB 4: DATABASE BACKUP (hospitalDiet_db_backup) */}
        {activeTab === 'DB_BACKUP' && (
          <HospitalDietDbBackupView onClose={() => setActiveTab('MANUAL_DIET')} />
        )}

        {/* TAB 5: DIET ITEMS RECEIVED REGISTER (IN-WORKSPACE VIEW) */}
        {activeTab === 'DIET_ITEMS_RECEIVED' && (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0' }}>
            <DietItemsReceivedPage 
              isEmbedded={true} 
              onBackToManual={() => setActiveTab('MANUAL_DIET')} 
            />
          </div>
        )}

        </main>
      </div>

      {/* MONTHLY DIET SHEET MODAL (WITH SUPPLIER DELIVERY ENTRY Q&A FORM) */}
      <MonthlyDietSheetModal
        isOpen={showMonthlyModal}
        onClose={() => setShowMonthlyModal(false)}
        activePatients={activePatients}
        currentSelectedDate={new Date().toISOString().split('T')[0]}
        initialOpenQaForm={true}
      />

      {/* FOOD ITEM SUPPLIER & CONTRACTOR MODAL */}
      <FoodItemSupplierModal
        isOpen={showSupplierModal}
        onClose={() => setShowSupplierModal(false)}
        initialTab={supplierModalTab}
        onAssignmentsUpdated={() => {}}
        onOpenContractorSheet={() => {}}
      />

    </div>
  );
}
