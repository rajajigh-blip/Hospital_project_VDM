import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Mail, LogOut, FileText, CheckCircle, Upload, Send, UserCheck, Edit3, 
  Layers, CheckCircle2, ChevronRight, ShieldCheck 
} from 'lucide-react';
import { useDialog } from '../components/DialogContext';
import './StockDashboard.css';

import ClerkWorkspace from '../components/letters/ClerkWorkspace';
import OsWorkspace from '../components/letters/OsWorkspace';
import AssistantWorkspace from '../components/letters/AssistantWorkspace';
import MoWorkspace from '../components/letters/MoWorkspace';
import DispatchWorkspace from '../components/letters/DispatchWorkspace';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// ── 7 Workflow Steps matching the Letter Register hierarchy ──
const WORKFLOW_STEPS = [
  { id: 'STEP1_CLERK', num: '1', title: 'Clerk – Letter Entry (Beginning Employee)', short: 'Step 1: Clerk Entry', icon: Upload, role: 'CLERK' },
  { id: 'STEP2_OS', num: '2', title: 'OS – Received (Office Superintendent)', short: 'Step 2: OS Received', icon: UserCheck, role: 'OS' },
  { id: 'STEP3_ASSISTANT', num: '3', title: 'Reply Assistants (A1, A2, A3)', short: 'Step 3: Reply Assistants', icon: Edit3, role: 'ASSISTANT_A1' },
  { id: 'STEP4_OS_REPLY', num: '4', title: 'OS – Received Reply Letter', short: 'Step 4: OS Reply Review', icon: Mail, role: 'OS' },
  { id: 'STEP5_MO', num: '5', title: 'MO – Approver (Medical Officer)', short: 'Step 5: MO Approver', icon: CheckCircle, role: 'MO' },
  { id: 'STEP6_GMAIL', num: '6', title: 'Forwarder – Forward to Gmail Account', short: 'Step 6: Gmail Forward', icon: Send, role: 'FORWARDER' },
  { id: 'STEP7_DISPATCH', num: '7', title: 'Dispatcher – Final Dispatch', short: 'Step 7: Final Dispatch', icon: Send, role: 'DISPATCHER' },
];

const LettersDashboard = () => {
  const navigate = useNavigate();
  const { showToast } = useDialog();
  const [activeTab, setActiveTab] = useState('workspace');
  const [role, setRole] = useState('');
  const [username, setUsername] = useState('');
  const [letters, setLetters] = useState([]);
  
  // Step state for universal / common login (All 7 Steps)
  const [activeStep, setActiveStep] = useState(sessionStorage.getItem('letterActiveStep') || 'STEP1_CLERK');
  const [selectedAssistant, setSelectedAssistant] = useState('ASSISTANT_A1');
  const [prepareNewLetterTrigger, setPrepareNewLetterTrigger] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('lettersToken');
    if (!token) {
      navigate('/letters-login');
      return;
    }
    const storedRole = sessionStorage.getItem('letterRole') || 'CLERK';
    const storedUser = sessionStorage.getItem('letterUsername') || 'letter@gmail.com';
    setRole(storedRole);
    setUsername(storedUser);
    fetchLetters(storedRole);
  }, [navigate, activeTab]);

  const isAllAccess = role === 'ALL' || role === 'ADMIN';

  const fetchLetters = async (roleToFetch) => {
    try {
      const activeRole = roleToFetch || role;
      const token = localStorage.getItem('lettersToken');
      const roleParam = activeRole && activeRole !== 'ALL' ? `?role=${encodeURIComponent(activeRole)}` : '';
      const response = await fetch(`${API_BASE_URL}/api/letters${roleParam}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setLetters(data.data || []);
      }
    } catch {
      showToast('Connection error fetching letters', 'error');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('lettersToken');
    sessionStorage.removeItem('letterRole');
    sessionStorage.removeItem('letterUsername');
    sessionStorage.removeItem('letterActiveStep');
    navigate('/letters-login');
  };

  const handleStepChange = (stepId) => {
    setActiveTab('workspace');
    setActiveStep(stepId);
    sessionStorage.setItem('letterActiveStep', stepId);
  };

  const filteredLetters = letters.filter(l => {
    if (isAllAccess) return true;
    if (role === 'CLERK') return l.status === 'ENTRY';
    if (role === 'OS') return ['OS_REVIEW', 'OS_REPLY_REVIEW', 'PROCESSING'].includes(l.status);
    if (role === 'OS_REPLY') return l.status === 'OS_REPLY_REVIEW';
    if (role.startsWith('ASSISTANT_')) return l.assignedAssistant === role;
    if (role === 'MO') return l.status === 'MO_APPROVAL';
    if (role === 'FORWARDER') return l.status === 'DISPATCH_PENDING';
    if (role === 'DISPATCHER') return ['DISPATCH_PENDING', 'COMPLETED'].includes(l.status);
    return true;
  });

  const renderWorkspace = () => {
    if (activeTab === 'completed') {
      return (
        <div className="workspace-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>Completed / Dispatched Archive</h2>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
              Total Completed: <strong>{filteredLetters.filter(l => l.status === 'COMPLETED').length}</strong>
            </span>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Letter No</th>
                  <th>Subject</th>
                  <th>Assigned</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLetters.filter(l => l.status === 'COMPLETED').map(l => (
                  <tr key={l.id}>
                    <td>{l.letterNo}</td>
                    <td>{l.subject}</td>
                    <td>{l.assignedAssistant}</td>
                    <td><span className="status-badge" style={{background: '#e0e7ff', color: '#4338ca'}}>Completed</span></td>
                  </tr>
                ))}
                {filteredLetters.filter(l => l.status === 'COMPLETED').length === 0 && (
                  <tr><td colSpan="4" className="text-center" style={{ padding: '2rem' }}>No completed letters found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // ── ALL ACCESS / COMMON LOGIN WORKSPACE ROUTING ──
    if (isAllAccess) {
      if (activeStep === 'STEP1_CLERK') {
        return <ClerkWorkspace username={username} letters={letters} fetchLetters={fetchLetters} />;
      }
      
      if (activeStep === 'STEP2_OS' || activeStep === 'STEP4_OS_REPLY') {
        return <OsWorkspace username={username} letters={letters} fetchLetters={fetchLetters} />;
      }

      if (activeStep === 'STEP3_ASSISTANT') {
        return (
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.65rem',
              background: '#ffffff',
              padding: '0.6rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              marginBottom: '1rem',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569' }}>Select Assistant View:</span>
                {['ASSISTANT_A1', 'ASSISTANT_A2', 'ASSISTANT_A3', 'ALL'].map((ast) => (
                  <button
                    key={ast}
                    type="button"
                    onClick={() => setSelectedAssistant(ast)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: selectedAssistant === ast ? '700' : '500',
                      background: selectedAssistant === ast ? '#0284c7' : '#f1f5f9',
                      color: selectedAssistant === ast ? '#ffffff' : '#334155',
                      border: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    {ast === 'ALL' ? 'All Assistants' : ast.replace('ASSISTANT_', 'Assistant ')}
                  </button>
                ))}
              </div>

              {/* Exact button from Image 1: New letter prepar */}
              <button
                type="button"
                id="btn-new-letter-prepare"
                onClick={() => setPrepareNewLetterTrigger(prev => prev + 1)}
                style={{
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: '0 2px 4px rgba(29, 78, 216, 0.25)',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1e40af'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#1d4ed8'}
              >
                <span>+ New Letter Preparation (புதிய கடிதம்)</span>
              </button>
            </div>
            <AssistantWorkspace 
              username={username} 
              role={selectedAssistant} 
              letters={letters} 
              fetchLetters={fetchLetters} 
              prepareNewLetterTrigger={prepareNewLetterTrigger}
            />
          </div>
        );
      }

      if (activeStep === 'STEP5_MO') {
        return <MoWorkspace username={username} letters={letters} fetchLetters={fetchLetters} />;
      }

      if (activeStep === 'STEP6_GMAIL') {
        return <DispatchWorkspace username={username} role="FORWARDER" letters={letters} fetchLetters={fetchLetters} />;
      }

      if (activeStep === 'STEP7_DISPATCH') {
        return <DispatchWorkspace username={username} role="DISPATCHER" letters={letters} fetchLetters={fetchLetters} />;
      }
    }

    // ── SPECIFIC SINGLE ROLE ROUTING ──
    if (role === 'CLERK') return <ClerkWorkspace username={username} letters={filteredLetters} fetchLetters={fetchLetters} />;
    if (role === 'OS' || role === 'OS_REPLY') return <OsWorkspace username={username} letters={filteredLetters} fetchLetters={fetchLetters} />;
    
    if (role.startsWith('ASSISTANT')) {
      if (activeTab === 'dispatch') {
        return <DispatchWorkspace username={username} role={role} letters={filteredLetters} fetchLetters={fetchLetters} />;
      }
      return <AssistantWorkspace username={username} role={role} letters={filteredLetters} fetchLetters={fetchLetters} prepareNewLetterTrigger={prepareNewLetterTrigger} />;
    }
    
    if (role === 'MO') return <MoWorkspace username={username} letters={filteredLetters} fetchLetters={fetchLetters} />;
    if (role === 'DISPATCHER' || role === 'FORWARDER') return <DispatchWorkspace username={username} role={role} letters={filteredLetters} fetchLetters={fetchLetters} />;

    return <div>Invalid Role: {role}</div>;
  };

  const currentStepObj = WORKFLOW_STEPS.find(s => s.id === activeStep) || WORKFLOW_STEPS[0];

  return (
    <div className="dashboard-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <Mail size={28} className="brand-icon" />
          <h2 className="brand-title">Letters Portal</h2>
        </div>
        
        <div className="user-profile">
          <div className="avatar" style={{ background: isAllAccess ? '#0284c7' : undefined }}>
            {username.charAt(0).toUpperCase()}
          </div>
          <div className="user-info">
            <h4 style={{ fontSize: '0.88rem' }}>{isAllAccess ? 'COMMON OFFICIAL' : username.toUpperCase()}</h4>
            <p style={{ color: isAllAccess ? '#0284c7' : '#64748b', fontWeight: isAllAccess ? '700' : 'normal' }}>
              {isAllAccess ? 'ALL 7 STEPS ACCESS' : role}
            </p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {/* Universal 7 Steps Sidebar Navigation */}
          {isAllAccess ? (
            <>
              <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.72rem', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Workflow Steps (7 நிலைகள்)
              </div>
              {WORKFLOW_STEPS.map((step) => {
                const Icon = step.icon;
                const isActive = activeTab === 'workspace' && activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    className={`nav-btn ${isActive ? 'active' : ''}`}
                    onClick={() => handleStepChange(step.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                      textAlign: 'left',
                      fontSize: '0.84rem'
                    }}
                  >
                    <Icon size={17} />
                    <span>{step.short}</span>
                  </button>
                );
              })}
              <div style={{ margin: '0.5rem 0', borderTop: '1px solid #e2e8f0' }} />
            </>
          ) : (
            // Single Role Sidebar Navigation
            <>
              <button className={`nav-btn ${activeTab === 'workspace' ? 'active' : ''}`} onClick={() => setActiveTab('workspace')}>
                {role === 'CLERK' && <><Upload size={20} /> Clerk Entry</>}
                {(role === 'OS' || role === 'OS_REPLY') && <><UserCheck size={20} /> OS Review & Approvals</>}
                {role.startsWith('ASSISTANT') && <><Edit3 size={20} /> Process File ({role.replace('ASSISTANT_', 'Assistant ')})</>}
                {role === 'MO' && <><CheckCircle size={20} /> MO Final Approval</>}
                {role === 'FORWARDER' && <><Send size={20} /> Gmail Forward Queue</>}
                {role === 'DISPATCHER' && <><Send size={20} /> Final Outward Dispatch</>}
              </button>

              {role.startsWith('ASSISTANT') && (
                <button className={`nav-btn ${activeTab === 'dispatch' ? 'active' : ''}`} onClick={() => setActiveTab('dispatch')}>
                  <Send size={20} /> Dispatch Log
                </button>
              )}
            </>
          )}

          <button className={`nav-btn ${activeTab === 'completed' ? 'active' : ''}`} onClick={() => setActiveTab('completed')}>
            <FileText size={18} /> Completed Archive
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="content-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div>
            <h1 style={{ fontSize: '1.35rem', margin: 0, color: '#0f172a' }}>
              {isAllAccess 
                ? `${currentStepObj.title}`
                : `${role.replace('_', ' ')} Dashboard`
              }
            </h1>
            <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.84rem' }}>
              {isAllAccess 
                ? 'Universal Letter Portal: Complete 7-Step File Movement System'
                : 'Government Hospital File Movement System'
              }
            </p>
          </div>
          <button className="btn btn-secondary" onClick={handleLogout} style={{display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#e2e8f0', color: '#1e293b'}}>
            <LogOut size={16} /> Logout
          </button>
        </header>

        <div className="content-body" style={{padding: '1.5rem', background: '#f1f5f9', minHeight: '100%'}}>
          {/* Universal Horizontal Workflow Pipeline Ribbon */}
          {isAllAccess && activeTab === 'workspace' && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              overflowX: 'auto',
              padding: '0.75rem 1rem',
              background: '#ffffff',
              borderRadius: '10px',
              marginBottom: '1.25rem',
              border: '1px solid #e2e8f0',
              boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
            }}>
              <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#0369a1', textTransform: 'uppercase', marginRight: '0.35rem', whiteSpace: 'nowrap' }}>
                Workflow Pipeline:
              </span>
              {WORKFLOW_STEPS.map((step, idx) => {
                const isActive = activeStep === step.id;
                const Icon = step.icon;
                return (
                  <React.Fragment key={step.id}>
                    {idx > 0 && <span style={{ color: '#94a3b8', fontSize: '0.8rem', userSelect: 'none' }}>→</span>}
                    <button
                      type="button"
                      onClick={() => handleStepChange(step.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: isActive ? '700' : '500',
                        background: isActive ? '#0284c7' : '#f8fafc',
                        color: isActive ? '#ffffff' : '#334155',
                        border: isActive ? '1px solid #0284c7' : '1px solid #cbd5e1',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Icon size={14} />
                      <span>{step.short}</span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {renderWorkspace()}
        </div>
      </main>
    </div>
  );
};

export default LettersDashboard;
