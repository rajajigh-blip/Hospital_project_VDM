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

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', display: 'flex', flexDirection: 'column' }}>
      
      {/* Top Header Bar */}
      <header className="no-print" style={{
        backgroundColor: '#1e3a8a',
        color: '#ffffff',
        padding: '0.75rem 1.5rem',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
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
            <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#93c5fd', fontWeight: 600 }}>
              Government Hospital, Virudhachalam
            </div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
              Hospital Diet Module (மருத்துவமனை உணவுப் பராமரிப்பு)
            </h1>
          </div>
        </div>

        {/* Right Header: User profile & Portal links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'rgba(255, 255, 255, 0.1)', padding: '0.35rem 0.8rem', borderRadius: '8px' }}>
            <ShieldCheck size={16} color="#6ee7b7" />
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{officerName}</span>
          </div>

          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: '#bfdbfe',
              textDecoration: 'none',
              fontSize: '0.85rem',
              fontWeight: 600,
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: '1px solid rgba(191, 219, 254, 0.3)'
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
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'background-color 0.2s'
            }}
            title="Sign out of Hospital Diet"
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      {/* 2-Column Body Layout matching Image 1 (Left Sidebar + Right Workspace) */}
      <div style={{
        display: 'flex',
        flex: 1,
        minHeight: 'calc(100vh - 65px)',
        backgroundColor: '#f8fafc'
      }}>
        {/* Left Sidebar Navigation */}
        <aside className="no-print" style={{
          width: '260px',
          minWidth: '260px',
          maxWidth: '260px',
          backgroundColor: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          padding: '1.25rem 0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          boxShadow: '1px 0 4px rgba(0, 0, 0, 0.02)',
          boxSizing: 'border-box'
        }}>
          {/* Button 1: Manual Diet Entry */}
          <button
            type="button"
            onClick={() => setActiveTab('MANUAL_DIET')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: activeTab === 'MANUAL_DIET' ? '1px solid #0066cc' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'MANUAL_DIET' ? '#0066cc' : '#ffffff',
              color: activeTab === 'MANUAL_DIET' ? '#ffffff' : '#1e293b',
              cursor: 'pointer',
              boxShadow: activeTab === 'MANUAL_DIET' ? '0 2px 6px rgba(0, 102, 204, 0.25)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <FileText size={20} color={activeTab === 'MANUAL_DIET' ? '#ffffff' : '#2563eb'} />
            <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', lineHeight: '1.25' }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Manual Diet Entry</span>
              <span style={{ fontSize: '0.76rem', color: activeTab === 'MANUAL_DIET' ? '#e0f2fe' : '#64748b', marginTop: '2px' }}>
                (டயட் தேவை & ஆணை)
              </span>
            </div>
          </button>

          {/* Button 2: Diet Items Received Register */}
          <button
            type="button"
            onClick={() => setActiveTab('DIET_ITEMS_RECEIVED')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: activeTab === 'DIET_ITEMS_RECEIVED' ? '1.5px solid #059669' : '1.5px solid #86efac',
              backgroundColor: activeTab === 'DIET_ITEMS_RECEIVED' ? '#059669' : '#f0fdf4',
              color: activeTab === 'DIET_ITEMS_RECEIVED' ? '#ffffff' : '#065f46',
              cursor: 'pointer',
              boxShadow: activeTab === 'DIET_ITEMS_RECEIVED' ? '0 2px 6px rgba(5, 150, 105, 0.3)' : 'none',
              transition: 'all 0.15s ease'
            }}
            title="உணவுப் பொருட்கள் வரவுப் பதிவேடு பகுதிக்குச் செல்லவும்"
          >
            <PackageCheck size={20} color={activeTab === 'DIET_ITEMS_RECEIVED' ? '#ffffff' : '#059669'} />
            <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', lineHeight: '1.25' }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: activeTab === 'DIET_ITEMS_RECEIVED' ? '#ffffff' : '#065f46' }}>Diet Items Received Register</span>
              <span style={{ fontSize: '0.76rem', color: activeTab === 'DIET_ITEMS_RECEIVED' ? '#d1fae5' : '#059669', marginTop: '2px' }}>
                (வரவுப் பதிவேடு)
              </span>
            </div>
          </button>

          {/* Button 3: Active Patients */}
          <button
            type="button"
            onClick={() => setActiveTab('ACTIVE_PATIENTS')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: activeTab === 'ACTIVE_PATIENTS' ? '1px solid #0066cc' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'ACTIVE_PATIENTS' ? '#0066cc' : '#ffffff',
              color: activeTab === 'ACTIVE_PATIENTS' ? '#ffffff' : '#1e293b',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              boxShadow: activeTab === 'ACTIVE_PATIENTS' ? '0 2px 6px rgba(0, 102, 204, 0.25)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <Users size={20} color={activeTab === 'ACTIVE_PATIENTS' ? '#ffffff' : '#2563eb'} />
            <span style={{ textAlign: 'left' }}>Active Patients ({activePatients.length})</span>
          </button>

          {/* Button 4: Diet Report */}
          <button
            type="button"
            onClick={() => setActiveTab('DIET_REPORT')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: activeTab === 'DIET_REPORT' ? '1px solid #0066cc' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'DIET_REPORT' ? '#0066cc' : '#ffffff',
              color: activeTab === 'DIET_REPORT' ? '#ffffff' : '#1e293b',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              boxShadow: activeTab === 'DIET_REPORT' ? '0 2px 6px rgba(0, 102, 204, 0.25)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <BarChart3 size={20} color={activeTab === 'DIET_REPORT' ? '#ffffff' : '#ea580c'} />
            <span style={{ textAlign: 'left' }}>Diet Report (அறிக்கை)</span>
          </button>

          {/* Button 5: Database Backup */}
          <button
            type="button"
            onClick={() => setActiveTab('DB_BACKUP')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: activeTab === 'DB_BACKUP' ? '1px solid #0066cc' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'DB_BACKUP' ? '#0066cc' : '#ffffff',
              color: activeTab === 'DB_BACKUP' ? '#ffffff' : '#1e293b',
              cursor: 'pointer',
              boxShadow: activeTab === 'DB_BACKUP' ? '0 2px 6px rgba(0, 102, 204, 0.25)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <Database size={20} color={activeTab === 'DB_BACKUP' ? '#ffffff' : '#0284c7'} />
            <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', lineHeight: '1.25' }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Database Backup</span>
              <span style={{ fontSize: '0.76rem', color: activeTab === 'DB_BACKUP' ? '#e0f2fe' : '#64748b', marginTop: '2px' }}>
                (hospitalDiet_db_backup)
              </span>
            </div>
          </button>

          {/* Button 6: Monthly Sheet */}
          <button
            type="button"
            onClick={() => setShowMonthlyModal(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#1e293b',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <Calendar size={20} color="#dc2626" />
            <span style={{ textAlign: 'left' }}>Monthly Sheet</span>
          </button>

          {/* Button 7: Food Items Supplier */}
          <button
            type="button"
            onClick={() => {
              setSupplierModalTab('assignment');
              setShowSupplierModal(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              width: '100%',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#1e293b',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <Truck size={20} color="#2563eb" />
            <span style={{ textAlign: 'left' }}>Food Items Supplier</span>
          </button>

          {/* Button 8: DIET ITEMS RECEIVED (Matching Image 1 & Image 3) */}
          <button
            type="button"
            onClick={() => setActiveTab('DIET_ITEMS_RECEIVED')}
            style={{
              backgroundColor: activeTab === 'DIET_ITEMS_RECEIVED' ? '#064e3b' : '#047857',
              color: '#ffffff',
              border: activeTab === 'DIET_ITEMS_RECEIVED' ? '2px solid #34d399' : '2px solid #065f46',
              borderRadius: '10px',
              padding: '0.85rem 1rem',
              fontSize: '0.9rem',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              marginTop: 'auto',
              boxShadow: activeTab === 'DIET_ITEMS_RECEIVED' ? '0 0 0 3px rgba(52, 211, 153, 0.4), 0 4px 12px rgba(4, 120, 87, 0.4)' : '0 4px 12px rgba(4, 120, 87, 0.35)',
              transition: 'all 0.2s ease',
              letterSpacing: '0.03em',
              textTransform: 'uppercase'
            }}
            title="உணவுப் பொருட்கள் வரவுப் பதிவேடு (Diet Items Received Register)"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <PackageCheck size={20} color="#ffffff" />
              <span>DIET ITEMS RECEIVED</span>
            </div>
            <ChevronRight size={18} color="#ffffff" />
          </button>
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

      {/* MONTHLY DIET SHEET MODAL */}
      <MonthlyDietSheetModal
        isOpen={showMonthlyModal}
        onClose={() => setShowMonthlyModal(false)}
        activePatients={activePatients}
        currentSelectedDate={new Date().toISOString().split('T')[0]}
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
