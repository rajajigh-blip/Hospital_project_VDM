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
  PackageCheck
} from 'lucide-react';
import DietListSection from '../components/diet/DietListSection';
import DietReport from '../components/reports/DietReport';
import HospitalDietDbBackupView from '../components/diet/HospitalDietDbBackupView';
import FoodItemSupplierModal from '../components/diet/FoodItemSupplierModal';
import MonthlyDietSheetModal from '../components/diet/MonthlyDietSheetModal';
import { getStoredContractors, getStoredDietItems } from '../utils/activePatientsHelper';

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

  // Fetch live active patients for diet calculations and active patients tab
  const fetchActivePatients = async () => {
    setLoadingPatients(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000&_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        const list = data.content || (Array.isArray(data) ? data : []);
        setActivePatients(list);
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

      {/* Navigation Sub-Header (Tabs) */}
      <nav className="no-print" style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #cbd5e1',
        padding: '0.5rem 1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          
          {/* Tab 1: Manual Diet Entry */}
          <button
            type="button"
            onClick={() => setActiveTab('MANUAL_DIET')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.5rem 1rem',
              borderRadius: '7px',
              border: activeTab === 'MANUAL_DIET' ? '2px solid #2563eb' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'MANUAL_DIET' ? '#eff6ff' : '#ffffff',
              color: activeTab === 'MANUAL_DIET' ? '#1e40af' : '#475569',
              fontWeight: activeTab === 'MANUAL_DIET' ? 800 : 600,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            <UtensilsCrossed size={16} />
            <span>Manual Diet Entry (டயட் தேவை & ஆணை)</span>
          </button>

          {/* Tab 2: Diet Items Received Register */}
          <button
            type="button"
            onClick={() => navigate('/diet-items-received')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.5rem 1.05rem',
              borderRadius: '7px',
              border: '2px solid #059669',
              backgroundColor: '#ecfdf5',
              color: '#065f46',
              fontWeight: 800,
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(5, 150, 105, 0.2)'
            }}
            title="உணவுப் பொருட்கள் வரவுப் பதிவேடு பகுதிக்குச் செல்லவும்"
          >
            <PackageCheck size={16} color="#059669" />
            <span>Diet Items Received Register (வரவுப் பதிவேடு)</span>
          </button>

          {/* Tab 2: Active Patients */}
          <button
            type="button"
            onClick={() => setActiveTab('ACTIVE_PATIENTS')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.5rem 1rem',
              borderRadius: '7px',
              border: activeTab === 'ACTIVE_PATIENTS' ? '2px solid #2563eb' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'ACTIVE_PATIENTS' ? '#eff6ff' : '#ffffff',
              color: activeTab === 'ACTIVE_PATIENTS' ? '#1e40af' : '#475569',
              fontWeight: activeTab === 'ACTIVE_PATIENTS' ? 800 : 600,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            <BedDouble size={16} />
            <span>Active Patients ({activePatients.length})</span>
          </button>

          {/* Tab 3: Diet Report */}
          <button
            type="button"
            onClick={() => setActiveTab('DIET_REPORT')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.5rem 1rem',
              borderRadius: '7px',
              border: activeTab === 'DIET_REPORT' ? '2px solid #2563eb' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'DIET_REPORT' ? '#eff6ff' : '#ffffff',
              color: activeTab === 'DIET_REPORT' ? '#1e40af' : '#475569',
              fontWeight: activeTab === 'DIET_REPORT' ? 800 : 600,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            <BarChart3 size={16} />
            <span>Diet Report (அறிக்கை)</span>
          </button>

          {/* Tab 4: Database Backup */}
          <button
            type="button"
            onClick={() => setActiveTab('DB_BACKUP')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.5rem 1rem',
              borderRadius: '7px',
              border: activeTab === 'DB_BACKUP' ? '2px solid #059669' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'DB_BACKUP' ? '#ecfdf5' : '#ffffff',
              color: activeTab === 'DB_BACKUP' ? '#065f46' : '#059669',
              fontWeight: activeTab === 'DB_BACKUP' ? 800 : 600,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            <Database size={16} />
            <span>Database Backup (hospitalDiet_db_backup)</span>
          </button>

        </div>

        {/* Quick Utility Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setShowMonthlyModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.85rem',
              backgroundColor: '#ffffff',
              color: '#dc2626',
              border: '1.5px solid #dc2626',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
            title="Open Monthly Diet Sheet"
          >
            <Calendar size={15} /> Monthly Sheet
          </button>

          <button
            type="button"
            onClick={() => {
              setSupplierModalTab('assignment');
              setShowSupplierModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.85rem',
              backgroundColor: '#ffffff',
              color: '#4f46e5',
              border: '1.5px solid #4f46e5',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
            title="Food Items & Supplier Assignment"
          >
            <Settings size={15} /> Food Items Supplier
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: '1.25rem', maxWidth: '1600px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        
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
                          {p.wardName || p.ward || '-'}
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

      </main>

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
