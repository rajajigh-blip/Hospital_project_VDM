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
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', display: 'flex', flexDirection: 'column' }}>
      
      {/* Top Header Bar (Matching Official Screenshot) */}
      <header className="no-print" style={{
        background: 'linear-gradient(90deg, #0a2a66 0%, #0f3b8c 50%, #0a2a66 100%)',
        color: '#ffffff',
        padding: '0.7rem 1.35rem',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.2)',
        borderBottom: '2.5px solid #38bdf8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            backgroundColor: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#1e3a8a',
            fontWeight: 'bold'
          }}>
            <UtensilsCrossed size={24} color="#1e3a8a" />
          </div>
          <div>
            <div style={{ fontSize: '0.92rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#ffffff', fontWeight: 900 }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </div>
            <div style={{ fontSize: '0.8rem', color: '#93c5fd', fontWeight: 700 }}>
              Cuddalore District
            </div>
          </div>
        </div>

        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.3px', textAlign: 'center' }}>
          Hospital Diet Module – <span style={{ color: '#fde047' }}>Manual Diet Entry Workflow</span>
        </div>

        {/* Right Header: Batch, Officer Profile & Portal links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div style={{ backgroundColor: '#ffffff', color: '#0f172a', padding: '0.35rem 0.85rem', borderRadius: '8px', fontWeight: 900, fontSize: '0.84rem', border: '1.5px solid #93c5fd' }}>
            Batch No : <span style={{ color: '#0f3b8c' }}>BTH/2026/00125</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: '#1e40af', border: '1.5px solid #60a5fa', padding: '0.35rem 0.85rem', borderRadius: '8px' }}>
            <ShieldCheck size={16} color="#6ee7b7" />
            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#ffffff' }}>{officerName}</span>
          </div>

          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: '#bfdbfe',
              textDecoration: 'none',
              fontSize: '0.82rem',
              fontWeight: 700,
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: '1px solid rgba(191, 219, 254, 0.35)'
            }}
          >
            <ArrowLeft size={15} /> Hospital Portal
          </Link>

          <button
            onClick={handleLogout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              border: 'none',
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              fontWeight: 800,
              fontSize: '0.82rem',
              cursor: 'pointer'
            }}
            title="Sign out of Hospital Diet"
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      {/* 2-Column Body Layout (Left Main Menu Sidebar + Right Workspace) */}
      <div style={{
        display: 'flex',
        flex: 1,
        minHeight: 'calc(100vh - 65px)',
        backgroundColor: '#f8fafc'
      }}>
        {/* Left Main Menu Navigation (All 9 Required Buttons Single-Instance in English Only) */}
        <aside className="no-print" style={{
          width: '268px',
          minWidth: '268px',
          maxWidth: '268px',
          background: 'linear-gradient(180deg, #0a2558 0%, #0f3b8c 55%, #091e47 100%)',
          borderRight: '2px solid #1e40af',
          padding: '0.9rem 0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
          boxShadow: '2px 0 10px rgba(0, 0, 0, 0.15)',
          boxSizing: 'border-box',
          color: '#ffffff'
        }}>
          {/* Module Title inside Left Sidebar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            padding: '0.5rem 0.65rem 0.65rem 0.65rem',
            borderBottom: '1px solid rgba(147, 197, 253, 0.3)',
            marginBottom: '0.15rem'
          }}>
            <Utensils size={20} color="#fde047" />
            <span style={{ fontWeight: 900, fontSize: '1.02rem', color: '#ffffff', letterSpacing: '0.2px' }}>
              Hospital Diet Module
            </span>
          </div>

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
              padding: '0.6rem 0.85rem',
              borderRadius: '8px',
              border: activeTab === 'ACTIVE_PATIENTS' ? '2px solid #fde047' : '1px solid rgba(147, 197, 253, 0.25)',
              backgroundColor: activeTab === 'ACTIVE_PATIENTS' ? '#1d4ed8' : 'rgba(255, 255, 255, 0.08)',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <Users size={18} color="#93c5fd" />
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
              padding: '0.7rem 0.85rem',
              borderRadius: '10px',
              border: activeTab === 'MANUAL_DIET' ? '2px solid #ca8a04' : '1px solid rgba(253, 224, 71, 0.4)',
              background: activeTab === 'MANUAL_DIET'
                ? 'linear-gradient(180deg, #fde047 0%, #facc15 100%)'
                : 'rgba(253, 224, 71, 0.15)',
              color: activeTab === 'MANUAL_DIET' ? '#0f172a' : '#fef08a',
              fontWeight: 900,
              fontSize: '0.9rem',
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: activeTab === 'MANUAL_DIET' ? '0 4px 10px rgba(250, 204, 21, 0.3)' : 'none'
            }}
          >
            <FileText size={19} color={activeTab === 'MANUAL_DIET' ? '#1e3a8a' : '#fde047'} />
            <div style={{ lineHeight: 1.2 }}>
              <div>Manual Diet Entry</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 900 }}>(1 / 7 – 7 / 7)</div>
            </div>
          </button>

          {/* Section Divider: Reports & Actions */}
          <div style={{
            fontSize: '0.78rem',
            fontWeight: 900,
            color: '#93c5fd',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            padding: '0.45rem 0.5rem 0.15rem 0.5rem',
            borderBottom: '1px solid rgba(147, 197, 253, 0.25)'
          }}>
            Reports &amp; Tools
          </div>

          {/* 9 MANDATORY MAIN MENU BUTTONS (Unified Design, Single Instance, English Only) */}
          {[
            { id: 'MONTHLY_SHEET', label: 'Monthly Sheet', icon: '📅', onClick: () => triggerMainMenuDietAction('MONTHLY_SHEET') },
            { id: 'FOOD_SUPPLIER', label: 'Food Items Supplier', icon: '🍲', onClick: () => triggerMainMenuDietAction('FOOD_SUPPLIER') },
            { id: 'CONTRACTOR_CODE', label: 'Contractor Code', icon: '🏷️', onClick: () => triggerMainMenuDietAction('CONTRACTOR_CODE') },
            { id: 'DB_BACKUP', label: 'hospitalDiet_db_backup', icon: '🛢️', onClick: () => triggerMainMenuDietAction('DB_BACKUP') },
            { id: 'SQL_TABLE', label: 'SQL Table (.sql)', icon: '🗄️', onClick: () => triggerMainMenuDietAction('SQL_TABLE') },
            { id: 'DB_EXCEL', label: 'Database Excel (.xlsx)', icon: '📊', onClick: () => triggerMainMenuDietAction('DB_EXCEL') },
            { id: 'GENERATE_DIET', label: 'Generate Manual Diet', icon: '✔', onClick: () => triggerMainMenuDietAction('GENERATE_DIET') },
            { id: 'DOWNLOAD_PDF', label: 'Download PDF Report', icon: '📥', onClick: () => triggerMainMenuDietAction('DOWNLOAD_PDF') },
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
                gap: '0.65rem',
                width: '100%',
                padding: '0.56rem 0.8rem',
                borderRadius: '8px',
                border: '1px solid rgba(147, 197, 253, 0.32)',
                background: 'linear-gradient(180deg, rgba(30, 64, 175, 0.75) 0%, rgba(15, 41, 107, 0.9) 100%)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.86rem',
                cursor: 'pointer',
                textAlign: 'left',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)',
                transition: 'all 0.15s ease'
              }}
            >
              <span style={{ fontSize: '1.05rem', width: '22px', textAlign: 'center', flexShrink: 0 }}>{btn.icon}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{btn.label}</span>
            </button>
          ))}

          {/* Diet Short Supply (Supplier Delivery Entry Q&A -> Monthly Diet Sheet) */}
          <button
            type="button"
            onClick={() => setShowMonthlyModal(true)}
            title="Open Diet Short Supply – Supplier Delivery Entry (Question & Answer Form)"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              width: '100%',
              padding: '0.58rem 0.8rem',
              borderRadius: '8px',
              border: '2px solid #dc2626',
              backgroundColor: '#7dd3fc',
              color: '#dc2626',
              fontWeight: 900,
              fontSize: '0.86rem',
              cursor: 'pointer',
              textAlign: 'left',
              marginTop: '0.2rem'
            }}
          >
            <PackageCheck size={17} color="#dc2626" />
            <span>Diet Short Supply</span>
          </button>

          {/* Additional Register & Report Links */}
          <button
            type="button"
            onClick={() => setActiveTab('DIET_ITEMS_RECEIVED')}
            title="Open Diet Items Received Register"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              width: '100%',
              padding: '0.58rem 0.8rem',
              borderRadius: '8px',
              border: activeTab === 'DIET_ITEMS_RECEIVED' ? '2px solid #34d399' : '1px solid rgba(52, 211, 153, 0.4)',
              backgroundColor: activeTab === 'DIET_ITEMS_RECEIVED' ? '#047857' : 'rgba(4, 120, 87, 0.45)',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.84rem',
              cursor: 'pointer',
              textAlign: 'left',
              marginTop: '0.2rem'
            }}
          >
            <PackageCheck size={17} color="#6ee7b7" />
            <span>Diet Items Received</span>
          </button>

          {/* Back to Dashboard Button at Bottom of Left Main Menu */}
          <Link
            to="/"
            style={{
              marginTop: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              width: '100%',
              padding: '0.68rem 0.85rem',
              borderRadius: '9px',
              border: '2px solid #f87171',
              background: 'linear-gradient(180deg, #dc2626 0%, #b91c1c 100%)',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '0.88rem',
              textDecoration: 'none',
              boxSizing: 'border-box',
              boxShadow: '0 4px 10px rgba(220, 38, 38, 0.35)'
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </Link>
        </aside>

        {/* Right Main Content Area */}
        <main style={{ flex: 1, padding: '1.25rem 1.5rem', overflowY: 'auto', minWidth: 0, boxSizing: 'border-box' }}>
        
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
