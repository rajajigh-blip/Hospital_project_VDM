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
import RedCloseButton from '../components/RedCloseButton';
import DietItemsReceivedPage from './DietItemsReceivedPage';
import { getStoredContractors, getStoredDietItems, deduplicateActiveAndTemporaryPatients, isPatientActive, isTrueActivePatient, getWardDisplayWithFull } from '../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export default function DietDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('MANUAL_DIET'); // 'MANUAL_DIET' | 'ACTIVE_PATIENTS' | 'DIET_REPORT' | 'MONTHLY_SHEET' | 'DB_BACKUP' | 'SETTINGS'
  const [currentScreen, setCurrentScreen] = useState('MAIN_MENU'); // 'MAIN_MENU' | 'WORKSPACE' — Strictly ONE screen visible at a time (100vw x 100dvh)
  const [subScreenMode, setSubScreenMode] = useState('WIZARD'); // 'WIZARD' | 'MODAL_ONLY'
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
    const isDirectDownloadOrPrint =
      actionName === 'SQL_TABLE' ||
      actionName === 'DB_EXCEL' ||
      actionName === 'DOWNLOAD_PDF' ||
      actionName === 'PRINT_LIST';

    if (!isDirectDownloadOrPrint) {
      setSubScreenMode('MODAL_ONLY');
      setCurrentScreen('WORKSPACE');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (activeTab !== 'MANUAL_DIET') {
      setActiveTab('MANUAL_DIET');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('gh_diet_main_menu_action', { detail: { action: actionName } }));
      }, 60);
    } else {
      window.dispatchEvent(new CustomEvent('gh_diet_main_menu_action', { detail: { action: actionName } }));
    }
  };

  const openFullScreenManualDietWizard = () => {
    setActiveTab('MANUAL_DIET');
    setSubScreenMode('WIZARD');
    setCurrentScreen('WORKSPACE');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('gh_diet_main_menu_action', { detail: { action: 'OPEN_WIZARD_STEP_1' } }));
    }, 30);
  };

  const returnToFullScreenMenu = () => {
    setShowMonthlyModal(false);
    setShowSupplierModal(false);
    setSubScreenMode('WIZARD');
    setCurrentScreen('MAIN_MENU');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div style={{ width: '100vw', maxWidth: '100vw', minHeight: '100dvh', backgroundColor: '#f1f5f9', display: 'flex', flexDirection: 'column', overflowX: 'hidden', boxSizing: 'border-box' }}>
      <style>{`
        @keyframes dietScreenFadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .diet-dashboard-body {
          display: flex !important;
          flex-direction: column !important;
          flex: 1;
          width: 100vw !important;
          max-width: 100vw !important;
          min-height: calc(100dvh - 64px);
          background-color: #f1f5f9;
          box-sizing: border-box;
        }
        .diet-menu-sidebar {
          width: 100vw !important;
          min-width: 100vw !important;
          max-width: 100vw !important;
          min-height: calc(100dvh - 64px);
          background: #f1f5f9;
          border: none !important;
          padding: 0.65rem 0.75rem 1.25rem 0.75rem;
          display: flex !important;
          flex-direction: column !important;
          gap: 0.42rem;
          box-sizing: border-box;
          animation: dietScreenFadeSlideIn 0.2s ease-out;
        }
        .diet-menu-sidebar button,
        .diet-menu-sidebar a {
          min-height: 46px;
          touch-action: manipulation;
        }
        .diet-main-workspace {
          flex: 1;
          width: 100vw !important;
          max-width: 100vw !important;
          min-height: calc(100dvh - 64px);
          padding: 0.5rem 0.55rem;
          overflow-y: auto;
          overflow-x: hidden;
          min-width: 0;
          box-sizing: border-box;
          animation: dietScreenFadeSlideIn 0.2s ease-out;
        }
        .diet-header-desktop-meta {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          flex-wrap: wrap;
        }
        @media (max-width: 900px) {
          .diet-menu-sidebar {
            padding: 0.55rem 0.6rem 1.15rem 0.6rem !important;
            gap: 0.38rem !important;
          }
          .diet-main-workspace {
            padding: 0.35rem 0.35rem !important;
          }
          .diet-header-desktop-meta {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Header Bar (Full-Screen Mobile & Desktop Header) */}
      <header className="no-print" style={{
        background: 'linear-gradient(90deg, #0a2a66 0%, #0f3b8c 50%, #0a2a66 100%)',
        color: '#ffffff',
        padding: '0.5rem 0.75rem',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.2)',
        borderBottom: '2.5px solid #38bdf8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.55rem',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0, flex: 1 }}>
          <div style={{
            width: '42px',
            height: '42px',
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
            <UtensilsCrossed size={20} color="#ffffff" />
          </div>
          <div style={{ minWidth: 0, lineHeight: 1.2 }}>
            <div style={{ fontSize: '0.76rem', textTransform: 'uppercase', letterSpacing: '0.03em', color: '#ffffff', fontWeight: 900 }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </div>
            <div style={{ fontSize: '0.72rem', color: '#bae6fd', fontWeight: 700 }}>
              Cuddalore District
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#ffffff', marginTop: '1px' }}>
              Hospital Diet Module – <span style={{ color: '#fde047' }}>Menu &amp; Workflow</span>
            </div>
          </div>
        </div>

        {/* Right Header: Back to Menu (when inside a screen) + Home Button Card */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          {currentScreen !== 'MAIN_MENU' && (
            <button
              type="button"
              onClick={returnToFullScreenMenu}
              title="Back to Hospital Diet Main Menu"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#facc15',
                color: '#0f172a',
                border: '2px solid #ffffff',
                padding: '0.48rem 0.75rem',
                borderRadius: '10px',
                fontWeight: 900,
                fontSize: '0.82rem',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0,0,0,0.25)'
              }}
            >
              <ArrowLeft size={16} />
              <span>Menu</span>
            </button>
          )}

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
              padding: '0.28rem 0.5rem',
              textDecoration: 'none',
              color: '#ffffff',
              boxShadow: '0 3px 8px rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{
              width: '36px',
              height: '32px',
              borderRadius: '8px',
              background: 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Users size={20} color="#ffffff" />
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.2px' }}>
              Home
            </span>
          </Link>

          <RedCloseButton
            onClick={() => {
              if (showMonthlyModal) {
                setShowMonthlyModal(false);
              } else if (showSupplierModal) {
                setShowSupplierModal(false);
              } else if (currentScreen !== 'MAIN_MENU') {
                setCurrentScreen('MAIN_MENU');
              } else {
                navigate('/departments');
              }
            }}
            title="Close Window & Return to Previous Screen"
          />
        </div>
      </header>

      {/* Body Layout: Strictly ONE Full-Screen View Visible at a Time (100vw x 100dvh) */}
      <div className="diet-dashboard-body">
        {/* SCREEN 0: FULL-SCREEN MAIN MENU (Only visible when currentScreen === 'MAIN_MENU' and no modal is open) */}
        {currentScreen === 'MAIN_MENU' && !showMonthlyModal && !showSupplierModal && (
          <aside className="no-print diet-menu-sidebar">
            {/* Top Button: Back to Dashboard (Moved to Top as requested) */}
            <Link
              to="/"
              className="diet-sidebar-top-back"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                width: '100%',
                padding: '0.58rem 0.85rem',
                borderRadius: '999px',
                border: '2px solid #f87171',
                background: 'linear-gradient(180deg, #dc2626 0%, #b91c1c 100%)',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.9rem',
                textDecoration: 'none',
                boxSizing: 'border-box',
                boxShadow: '0 3px 8px rgba(220, 38, 38, 0.25)'
              }}
            >
              <ArrowLeft size={17} />
              <span>Back to Dashboard</span>
            </Link>

            {/* Navigation 1: Dashboard (Active Patients) */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('ACTIVE_PATIENTS');
                setCurrentScreen('WORKSPACE');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="Open Active Patients Dashboard in Full Screen"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.65rem',
                width: '100%',
                padding: '0.56rem 0.9rem',
                borderRadius: '999px',
                border: '2px solid #1e3a8a',
                background: 'linear-gradient(90deg, #0f3b8c 0%, #1e40af 100%)',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.9rem',
                cursor: 'pointer',
                textAlign: 'left',
                boxShadow: '0 2px 5px rgba(15, 59, 140, 0.25)'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <Users size={18} color="#60a5fa" style={{ flexShrink: 0 }} />
                <span>Dashboard ({activePatients.length})</span>
              </span>
              <ChevronRight size={18} color="#93c5fd" style={{ flexShrink: 0 }} />
            </button>

            {/* Navigation 2: Manual Diet Entry – 7 Questions (Single Page) */}
            <button
              type="button"
              onClick={openFullScreenManualDietWizard}
              title="Open Manual Diet Entry – Daily Diet Entry 7 Questions (Single Page)"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.65rem',
                width: '100%',
                padding: '0.58rem 0.9rem',
                borderRadius: '999px',
                border: '2px solid #eab308',
                background: 'linear-gradient(90deg, #fde047 0%, #facc15 100%)',
                color: '#0f172a',
                fontWeight: 900,
                fontSize: '0.9rem',
                cursor: 'pointer',
                textAlign: 'left',
                boxShadow: '0 2px 6px rgba(234, 179, 8, 0.3)'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                <FileText size={18} color="#1e3a8a" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Manual Diet Entry – 7 Questions (Single Page)
                </span>
              </span>
              <ChevronRight size={18} color="#1e3a8a" style={{ flexShrink: 0 }} />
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
                  padding: '0.52rem 0.85rem',
                  borderRadius: '999px',
                  border: '1.5px solid #93c5fd',
                  background: 'linear-gradient(180deg, #ffffff 0%, #eff6ff 100%)',
                  color: '#0f296b',
                  fontWeight: 900,
                  fontSize: '0.88rem',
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
              onClick={() => {
                setShowMonthlyModal(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="Open Diet Short Supply – Supplier Delivery Entry in Full Screen"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.55rem',
                width: '100%',
                padding: '0.52rem 0.85rem',
                borderRadius: '999px',
                border: '1.5px solid #f87171',
                background: 'linear-gradient(180deg, #fff1f2 0%, #ffe4e6 100%)',
                color: '#b91c1c',
                fontWeight: 900,
                fontSize: '0.88rem',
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
              onClick={() => {
                setActiveTab('DIET_ITEMS_RECEIVED');
                setCurrentScreen('WORKSPACE');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="Open Diet Items Received Register in Full Screen"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.55rem',
                width: '100%',
                padding: '0.52rem 0.85rem',
                borderRadius: '999px',
                border: '1.5px solid #86efac',
                background: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
                color: '#064e3b',
                fontWeight: 900,
                fontSize: '0.88rem',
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

            {/* Ward Diet Book (Pink Pill with Magenta Chevron) */}
            <button
              type="button"
              onClick={() => navigate('/ward-diet-book')}
              title="Open Ward Diet Book (By Ward Staff Nurse) in Full Screen"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.55rem',
                width: '100%',
                padding: '0.52rem 0.85rem',
                borderRadius: '999px',
                border: '1.5px solid #ec4899',
                background: 'linear-gradient(180deg, #fdf2f8 0%, #fbcfe8 100%)',
                color: '#be185d',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer',
                textAlign: 'left',
                boxShadow: '0 1px 3px rgba(219, 39, 119, 0.14)'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                <FileText size={18} color="#db2777" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Ward Diet Book</span>
              </span>
              <ChevronRight size={17} color="#be185d" style={{ flexShrink: 0 }} />
            </button>
          </aside>
        )}

        {/* FULL-SCREEN WORKSPACE AREA (Hidden when on MAIN_MENU so two screens never show at once) */}
        <main
          className="diet-main-workspace"
          style={{
            display: currentScreen === 'MAIN_MENU' ? 'none' : 'block'
          }}
        >
        
        {/* TAB 1: MANUAL DIET ENTRY (DIET LIST SECTION) */}
        {activeTab === 'MANUAL_DIET' && (
          <DietListSection 
            activePatients={activePatients} 
            isPatientInActiveList={() => true} 
            isTrueActivePatient={() => true}
            hideWizardShell={subScreenMode === 'MODAL_ONLY'}
            onReturnToMainMenu={returnToFullScreenMenu}
          />
        )}

        {/* TAB 2: ACTIVE PATIENTS (FULL SCREEN) */}
        {activeTab === 'ACTIVE_PATIENTS' && (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '1rem', minHeight: 'calc(100dvh - 82px)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '2px solid #1e3a8a', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={returnToFullScreenMenu}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.5rem 1rem',
                    borderRadius: '999px',
                    border: '2px solid #dc2626',
                    backgroundColor: '#fef2f2',
                    color: '#b91c1c',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    cursor: 'pointer'
                  }}
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                    Currently Admitted Inpatients (உள்நோயாளிகள் பட்டியல்)
                  </h2>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                    Full Screen Live Active Patients ({activePatients.length})
                  </p>
                </div>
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
          <HospitalDietDbBackupView onClose={returnToFullScreenMenu} />
        )}

        {/* TAB 5: DIET ITEMS RECEIVED REGISTER (IN-WORKSPACE VIEW) */}
        {activeTab === 'DIET_ITEMS_RECEIVED' && (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', minHeight: 'calc(100dvh - 82px)', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0' }}>
            <DietItemsReceivedPage 
              isEmbedded={true} 
              onBackToManual={returnToFullScreenMenu} 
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
