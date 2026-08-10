import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, LogOut, FileText, CheckCircle, Upload, Send, UserCheck, Edit3 } from 'lucide-react';
import { useDialog } from '../components/DialogContext';
import './StockDashboard.css';

import ClerkWorkspace from '../components/letters/ClerkWorkspace';
import OsWorkspace from '../components/letters/OsWorkspace';
import AssistantWorkspace from '../components/letters/AssistantWorkspace';
import MoWorkspace from '../components/letters/MoWorkspace';
import DispatchWorkspace from '../components/letters/DispatchWorkspace';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const LettersDashboard = () => {
  const navigate = useNavigate();
  const { showToast } = useDialog();
  const [activeTab, setActiveTab] = useState('workspace');
  const [role, setRole] = useState('');
  const [username, setUsername] = useState('');
  const [letters, setLetters] = useState([]);
  
  useEffect(() => {
    const token = localStorage.getItem('lettersToken');
    if (!token) {
      navigate('/letters-login');
      return;
    }
    setRole(sessionStorage.getItem('letterRole') || 'CLERK');
    setUsername(sessionStorage.getItem('letterUsername') || 'User');
    fetchLetters();
  }, [navigate, activeTab]);

  const fetchLetters = async () => {
    try {
      const token = localStorage.getItem('lettersToken');
      const response = await fetch(`${API_BASE_URL}/api/letters`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setLetters(data.data);
      }
    } catch (err) {
      showToast('Connection error fetching letters', 'error');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('lettersToken');
    sessionStorage.removeItem('letterRole');
    sessionStorage.removeItem('letterUsername');
    navigate('/letters-login');
  };

  const renderWorkspace = () => {
    if (activeTab === 'completed') {
      return (
        <div className="workspace-container">
          <h2>Completed / Dispatched Archive</h2>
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
                {letters.filter(l => l.status === 'COMPLETED').map(l => (
                  <tr key={l.id}>
                    <td>{l.letterNo}</td>
                    <td>{l.subject}</td>
                    <td>{l.assignedAssistant}</td>
                    <td><span className="status-badge" style={{background: '#e0e7ff', color: '#4338ca'}}>Completed</span></td>
                  </tr>
                ))}
                {letters.filter(l => l.status === 'COMPLETED').length === 0 && (
                  <tr><td colSpan="4" className="text-center">No completed letters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (role === 'CLERK') return <ClerkWorkspace username={username} letters={letters} fetchLetters={fetchLetters} />;
    if (role === 'OS') return <OsWorkspace username={username} letters={letters} fetchLetters={fetchLetters} />;
    
    if (role.startsWith('ASSISTANT')) {
      if (activeTab === 'dispatch') {
        return <DispatchWorkspace username={username} role={role} letters={letters} fetchLetters={fetchLetters} />;
      }
      return <AssistantWorkspace username={username} role={role} letters={letters} fetchLetters={fetchLetters} />;
    }
    
    if (role === 'MO') return <MoWorkspace username={username} letters={letters} fetchLetters={fetchLetters} />;
    
    return <div>Invalid Role</div>;
  };

  return (
    <div className="dashboard-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <Mail size={28} className="brand-icon" />
          <h2 className="brand-title">Letters Portal</h2>
        </div>
        
        <div className="user-profile">
          <div className="avatar">{username.charAt(0).toUpperCase()}</div>
          <div className="user-info">
            <h4>{username.toUpperCase()}</h4>
            <p>{role}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button className={`nav-btn ${activeTab === 'workspace' ? 'active' : ''}`} onClick={() => setActiveTab('workspace')}>
            {role === 'CLERK' && <><Upload size={20} /> Clerk Entry</>}
            {role === 'OS' && <><UserCheck size={20} /> OS Review</>}
            {role.startsWith('ASSISTANT') && <><Edit3 size={20} /> Process File</>}
            {role === 'MO' && <><CheckCircle size={20} /> Final Approval</>}
          </button>

          {role.startsWith('ASSISTANT') && (
            <button className={`nav-btn ${activeTab === 'dispatch' ? 'active' : ''}`} onClick={() => setActiveTab('dispatch')}>
              <Send size={20} /> Dispatch Log
            </button>
          )}

          <button className={`nav-btn ${activeTab === 'completed' ? 'active' : ''}`} onClick={() => setActiveTab('completed')}>
            <FileText size={20} /> Completed Archive
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={20} /> Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="content-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div>
            <h1>{role.replace('_', ' ')} Dashboard</h1>
            <p>Government Hospital File Movement System</p>
          </div>
          <button className="btn btn-secondary" onClick={handleLogout} style={{display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#e2e8f0', color: '#1e293b'}}>
            <LogOut size={16} /> Logout
          </button>
        </header>

        <div className="content-body" style={{padding: '1.5rem', background: '#f1f5f9', minHeight: '100%'}}>
          {renderWorkspace()}
        </div>
      </main>
    </div>
  );
};

export default LettersDashboard;
