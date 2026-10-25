import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  UserCheck, 
  Hospital, 
  FileSpreadsheet, 
  PackageCheck, 
  FolderSearch, 
  UserCheck2, 
  ShieldCheck, 
  Scale, 
  BadgeIndianRupee, 
  Mail, 
  FolderArchive, 
  Calculator, 
  Boxes,
  ChevronRight,
  Info,
  Stethoscope,
  Receipt,
  Bed,
  Activity,
  UtensilsCrossed,
  Building2
} from 'lucide-react';
import './DepartmentsPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DepartmentsPage = () => {
  const navigate = useNavigate();
  const [pipelineStats, setPipelineStats] = useState({
    so1: { pending: 0 },
    so2: { pending: 0 },
    so3: { pending: 0 },
    so4: { pending: 0 },
    so5: { pending: 0 },
    rc: { pending: 0 },
    asst: { pending: 0, completed: 0 },
    os: { pending: 0, completed: 0 },
    jao: { pending: 0, completed: 0 }
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/bills/workflow/pipeline-stats`);
        if (res.ok) {
          const data = await res.json();
          setPipelineStats(prev => ({ ...prev, ...data }));
        }
      } catch (err) {
        console.error('Error loading pipeline stats:', err);
      }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="dept-wrapper">
      <div className="dept-card">
        {/* Header */}
        <header className="dept-header">
          <div className="dept-logo-left">
            <img src="/new_logo.jpg" alt="Logo" className="dept-logo-img" />
          </div>
          <div className="dept-title-container">
            <h1 className="dept-main-title">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h1>
            <p className="dept-sub-title">CUDDALORE DISTRICT</p>
          </div>
          <div className="dept-logo-right">
            <Stethoscope size={38} className="dept-medical-icon" />
          </div>
        </header>

        {/* Sub Banner */}
        <div className="dept-sub-banner">
          <Info size={16} />
          <span>Select a department / section to proceed to its specific login.</span>
        </div>

        {/* Content Body */}
        <div className="dept-body">
          {/* Section 1: Administration & Billing Entry */}
          <div className="dept-top-row">
            <div className="dept-section dept-flex-2">
              <h2 className="dept-section-title">1. ADMINISTRATION</h2>
              <div className="dept-grid dept-grid-2">
                <div className="dept-item-card" onClick={() => navigate('/official-login')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
                    <UserCheck size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Higher Official</h3>
                    <p className="dept-item-subtitle">Higher Official</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>

                <div className="dept-item-card" onClick={() => navigate('/login')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <Hospital size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Admission</h3>
                    <p className="dept-item-subtitle">Admission Department</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>
              </div>
            </div>

            <div className="dept-section dept-flex-2">
              <h2 className="dept-section-title">2. BILLING ENTRY & COMPANY MASTER</h2>
              <div className="dept-grid dept-grid-2">
                <div className="dept-item-card" onClick={() => navigate('/bill-login')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
                    <FileSpreadsheet size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Billing Entry</h3>
                    <p className="dept-item-subtitle">Billing Entry Section</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>

                <div className="dept-item-card" onClick={() => navigate('/company-management')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#ccfbf1', color: '#0f766e' }}>
                    <Building2 size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Company Management</h3>
                    <p className="dept-item-subtitle">Master & E-Tender Link</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Stock Officers */}
          <div className="dept-section">
            <h2 className="dept-section-title">3. STOCK OFFICERS</h2>
            <div className="dept-grid dept-grid-5 mb-3">
              {[1, 2, 3, 4, 5].map((soNum) => (
                <div 
                  key={soNum} 
                  className="dept-item-card" 
                  onClick={() => navigate(`/stock-login?officer=SO-${soNum}`)}
                >
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#f3e8ff', color: '#9333ea' }}>
                    <PackageCheck size={20} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">{`Stock ${soNum}`}</h3>
                    <p className="dept-item-subtitle">{`Stock Officer-${soNum}`}</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>
              ))}
            </div>

            {/* Stage Verification Row (7 cards) */}
            <div className="dept-grid dept-grid-4">
              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=RC')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef9c3', color: '#ca8a04' }}>
                  <FolderSearch size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Record Clerk</h3>
                  <p className="dept-item-subtitle">Record Clerk</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=A1')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#e0e7ff', color: '#4f46e5' }}>
                  <UserCheck2 size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">B1 (Assistant-1)</h3>
                  <p className="dept-item-subtitle">Dashboard B1</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=A2')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#ede9fe', color: '#7c3aed' }}>
                  <UserCheck2 size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">B2 (Assistant-2)</h3>
                  <p className="dept-item-subtitle">Dashboard B2</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=A3')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
                  <UserCheck2 size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">B3 (Assistant-3)</h3>
                  <p className="dept-item-subtitle">Dashboard B3</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=CMCHIS')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fdf2f8', color: '#be185d' }}>
                  <UserCheck2 size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">CMCHIS (Assistant-4)</h3>
                  <p className="dept-item-subtitle">Dashboard CMCHIS</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=OS')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#dbeafe', color: '#2563eb' }}>
                  <ShieldCheck size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Superintendent</h3>
                  <p className="dept-item-subtitle">Superintendent (Verifier)</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=JAO')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#ffedd5', color: '#ea580c' }}>
                  <Scale size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">JAO</h3>
                  <p className="dept-item-subtitle">JAO (Approver)</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/bill-section-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>
                  <BadgeIndianRupee size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Bill Section Officer</h3>
                  <p className="dept-item-subtitle">Bill Section Officer</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>
            </div>
          </div>

          {/* Section 4: Other Services */}
          <div className="dept-section mb-0">
            <h2 className="dept-section-title">OTHER SERVICES</h2>
            <div className="dept-grid dept-grid-4">
              <div className="dept-item-card" onClick={() => navigate('/letters-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fae8ff', color: '#c026d3' }}>
                  <Mail size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Letters</h3>
                  <p className="dept-item-subtitle">Letters Section</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/record-room-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
                  <FolderArchive size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Record Room</h3>
                  <p className="dept-item-subtitle">Record Room</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/accounts-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                  <Calculator size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Accounts</h3>
                  <p className="dept-item-subtitle">Accounts Section</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/petty-cash-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef2f2', color: '#dc2626' }}>
                  <Receipt size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Petty Cash (Due sheet)</h3>
                  <p className="dept-item-subtitle">Petty Cash Temporary Advance</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>
            </div>
          </div>

          {/* Bottom Action Buttons: Paid Bills (old), DISCHARGE, Patient summary, Diet, E-Tender, Company Management */}
          <div style={{ marginTop: '1.75rem', display: 'flex', alignItems: 'center', gap: '1.25rem', justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button 
              onClick={() => navigate('/paid-bill-login')} 
              style={{
                backgroundColor: '#16a34a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.8rem 1.75rem',
                fontSize: '1rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 12px rgba(22, 163, 74, 0.3)',
                transition: 'all 0.2s ease',
                letterSpacing: '0.02em'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#15803d'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#16a34a'}
            >
              <Receipt size={22} />
              <span>Paid Bills (old)</span>
              <ChevronRight size={18} />
            </button>

            <button 
              onClick={() => navigate('/discharge-login')} 
              style={{
                backgroundColor: '#facc15',
                color: '#0f172a',
                border: '2px solid #eab308',
                borderRadius: '8px',
                padding: '0.8rem 2rem',
                fontSize: '1.05rem',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 12px rgba(234, 179, 8, 0.35)',
                transition: 'all 0.2s ease',
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#eab308';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#facc15';
                e.currentTarget.style.transform = 'none';
              }}
            >
              <Bed size={22} color="#0f172a" />
              <span>DISCHARGE</span>
              <ChevronRight size={18} color="#0f172a" />
            </button>

            <button 
              onClick={() => {
                if (localStorage.getItem('patientSummaryToken')) {
                  navigate('/patient-summary-dashboard');
                } else {
                  navigate('/patient-summary-login');
                }
              }} 
              style={{
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: '2px solid #0369a1',
                borderRadius: '8px',
                padding: '0.8rem 2rem',
                fontSize: '1.05rem',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                transition: 'all 0.2s ease',
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#0369a1';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#0284c7';
                e.currentTarget.style.transform = 'none';
              }}
            >
              <Activity size={22} color="#ffffff" />
              <span>Patient summary</span>
              <ChevronRight size={18} color="#ffffff" />
            </button>

            <button 
              onClick={() => {
                if (localStorage.getItem('dietToken')) {
                  navigate('/diet');
                } else {
                  navigate('/diet-login');
                }
              }} 
              style={{
                backgroundColor: '#f3e8ff',
                color: '#6b21a8',
                border: '2px solid #c084fc',
                borderRadius: '8px',
                padding: '0.8rem 2rem',
                fontSize: '1.05rem',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 12px rgba(192, 132, 252, 0.35)',
                transition: 'all 0.2s ease',
                letterSpacing: '0.04em'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#e9d5ff';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f3e8ff';
                e.currentTarget.style.transform = 'none';
              }}
            >
              <UtensilsCrossed size={22} color="#6b21a8" />
              <span>Hospital Diet (DIET SUPPLIED)</span>
              <ChevronRight size={18} color="#6b21a8" />
            </button>

            {/* E-TENDER BUTTON */}
            <button 
              onClick={() => navigate('/e-tender')} 
              style={{
                backgroundColor: '#fef08a',
                color: '#dc2626',
                border: '2px solid #ef4444',
                borderRadius: '8px',
                padding: '0.8rem 2rem',
                fontSize: '1.1rem',
                fontWeight: '900',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)',
                transition: 'all 0.2s ease',
                letterSpacing: '0.03em'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#fde047';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#fef08a';
                e.currentTarget.style.transform = 'none';
              }}
            >
              <FileSpreadsheet size={22} color="#dc2626" />
              <span>E-Tender</span>
              <ChevronRight size={18} color="#dc2626" />
            </button>

            {/* DEDICATED COMPANY MANAGEMENT CARD / BUTTON */}
            <button 
              onClick={() => navigate('/company-management')} 
              style={{
                backgroundColor: '#0d9488',
                color: '#ffffff',
                border: '2px solid #0f766e',
                borderRadius: '8px',
                padding: '0.8rem 2rem',
                fontSize: '1.05rem',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 12px rgba(13, 148, 136, 0.35)',
                transition: 'all 0.2s ease',
                letterSpacing: '0.03em'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#0f766e';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#0d9488';
                e.currentTarget.style.transform = 'none';
              }}
            >
              <Building2 size={22} color="#ffffff" />
              <span>Company Management</span>
              <ChevronRight size={18} color="#ffffff" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <footer className="dept-footer">
          <p>© {new Date().getFullYear()} Government Hospital, Virudhachalam. All rights reserved.</p>
        </footer>
      </div>
    </div>
  );
};

export default DepartmentsPage;
