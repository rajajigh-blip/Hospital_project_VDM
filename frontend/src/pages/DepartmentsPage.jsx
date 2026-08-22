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
  Stethoscope
} from 'lucide-react';
import './DepartmentsPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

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
          {/* Top Row: Administration & Billing Entry side-by-side */}
          <div className="dept-top-row">
            <div className="dept-section dept-flex-2">
              <h2 className="dept-section-title">ADMINISTRATION</h2>
              <div className="dept-grid dept-grid-2">
                <div className="dept-item-card" onClick={() => navigate('/official-login')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
                    <UserCheck size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Higher Official Login</h3>
                    <p className="dept-item-subtitle">Higher Official</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>

                <div className="dept-item-card" onClick={() => navigate('/login')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <Hospital size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Admission (Admin) Login</h3>
                    <p className="dept-item-subtitle">Admission Department</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>
              </div>
            </div>

            <div className="dept-section dept-flex-1">
              <h2 className="dept-section-title">1. BILLING ENTRY</h2>
              <div className="dept-grid dept-grid-1">
                <div className="dept-item-card" onClick={() => navigate('/bill-login')}>
                  <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
                    <FileSpreadsheet size={22} />
                  </div>
                  <div className="dept-item-info">
                    <h3 className="dept-item-title">Billing Entry Login</h3>
                    <p className="dept-item-subtitle">Billing Entry Section</p>
                  </div>
                  <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Route 1 Pipeline */}
          <div className="dept-section">
            <h2 className="dept-section-title">2. ROUTE 1: STOCK/ADMIN VERIFICATION PIPELINE</h2>
            
            {/* Stock Officers Row (5 cols) */}
            <div className="dept-grid dept-grid-5 mb-3">
              {[1, 2, 3, 4, 5].map((soNum) => {
                const pendingCount = pipelineStats[`so${soNum}`]?.pending || 0;
                return (
                  <div 
                    key={soNum} 
                    className="dept-item-card" 
                    onClick={() => navigate(`/stock-login?officer=SO-${soNum}`)}
                  >
                    <div className="dept-item-icon-wrap" style={{ backgroundColor: '#f3e8ff', color: '#9333ea' }}>
                      <PackageCheck size={20} />
                    </div>
                    <div className="dept-item-info">
                      <h3 className="dept-item-title">{`Stock Officer-${soNum} Login`}</h3>
                      <p className="dept-item-subtitle">{`Stock Officer-${soNum}`}</p>
                    </div>
                    <div className="pipeline-badge-container">
                      <span className="pipeline-badge-red" title={`${pendingCount} Pending Bills`}>
                        {pendingCount}
                      </span>
                    </div>
                    <div className="dept-item-arrow"><ChevronRight size={16} /></div>
                  </div>
                );
              })}
            </div>

            {/* Stage Verification Row (4 cols) */}
            <div className="dept-grid dept-grid-4">
              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=RC')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef9c3', color: '#ca8a04' }}>
                  <FolderSearch size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Record Clerk Login</h3>
                  <p className="dept-item-subtitle">Record Clerk</p>
                </div>
                <div className="pipeline-badge-container">
                  <span className="pipeline-badge-red" title="Pending Bills">
                    {pipelineStats.rc?.pending || 0}
                  </span>
                  <span className="pipeline-badge-green" title="Forwarded / Completed Bills">
                    {pipelineStats.rc?.completed || 0}
                  </span>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=ASST')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#e0e7ff', color: '#4f46e5' }}>
                  <UserCheck2 size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Bill Assistant Login</h3>
                  <p className="dept-item-subtitle">Bill Assistant (S1, S2, CMCHIS-1)</p>
                </div>
                <div className="pipeline-badge-container">
                  <span className="pipeline-badge-red" title="Pending Bills">
                    {pipelineStats.asst?.pending || 0}
                  </span>
                  <span className="pipeline-badge-green" title="Completed / Forwarded Bills">
                    {pipelineStats.asst?.completed || 0}
                  </span>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=OS')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#dbeafe', color: '#2563eb' }}>
                  <ShieldCheck size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Office Superintendent Login (Verifier)</h3>
                  <p className="dept-item-subtitle">Verifier</p>
                </div>
                <div className="pipeline-badge-container">
                  <span className="pipeline-badge-red" title="Pending Verification">
                    {pipelineStats.os?.pending || 0}
                  </span>
                  <span className="pipeline-badge-green" title="Forwarded to JAO">
                    {pipelineStats.os?.completed || 0}
                  </span>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/assistant-login?role=JAO')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#ffedd5', color: '#ea580c' }}>
                  <Scale size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">JAO Login (Approver)</h3>
                  <p className="dept-item-subtitle">Approver</p>
                </div>
                <div className="pipeline-badge-container">
                  <span className="pipeline-badge-red" title="Pending Approval">
                    {pipelineStats.jao?.pending || 0}
                  </span>
                  <span className="pipeline-badge-green" title="Closed / Paid Bills">
                    {pipelineStats.jao?.completed || 0}
                  </span>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>
            </div>
          </div>

          {/* Section 3: Route 2 Bill Section Officer Route */}
          <div className="dept-section">
            <h2 className="dept-section-title">3. ROUTE 2: BILL SECTION OFFICER ROUTE</h2>
            <div className="dept-grid dept-grid-4">
              <div className="dept-item-card" onClick={() => navigate('/bill-section-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>
                  <BadgeIndianRupee size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Bill Section Officer Login</h3>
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
                  <h3 className="dept-item-title">Letters Login</h3>
                  <p className="dept-item-subtitle">Letters Section</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/record-room-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
                  <FolderArchive size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Record Room Login</h3>
                  <p className="dept-item-subtitle">Record Room</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/accounts-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                  <Calculator size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">Accounts Login</h3>
                  <p className="dept-item-subtitle">Accounts Section</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>

              <div className="dept-item-card" onClick={() => navigate('/stock-received-login')}>
                <div className="dept-item-icon-wrap" style={{ backgroundColor: '#ffedd5', color: '#c2410c' }}>
                  <Boxes size={22} />
                </div>
                <div className="dept-item-info">
                  <h3 className="dept-item-title">MISCELLANEOUS STOCK</h3>
                  <p className="dept-item-subtitle">Store / Misc Section</p>
                </div>
                <div className="dept-item-arrow"><ChevronRight size={16} /></div>
              </div>
            </div>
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
