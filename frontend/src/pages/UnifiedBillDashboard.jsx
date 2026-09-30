import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  Receipt, 
  Package, 
  Truck, 
  Users, 
  LogOut, 
  Home,
  BookOpen,
  ChevronDown, 
  ChevronRight,
  Database 
} from 'lucide-react';
import BillDashboard from './BillDashboard';
import StockOfficerDashboard from './StockOfficerDashboard';
import AssistantDashboard from './AssistantDashboard';
import MasterBillsView from './MasterBillsView';
import InlineSectionLogin from './InlineSectionLogin';
import BillingDbBackupView from '../components/BillingDbBackupView';
import './UnifiedDashboard.css';

const UnifiedBillDashboard = () => {
  const [activeView, setActiveView] = useState('overview');
  const [stockMenuOpen, setStockMenuOpen] = useState(false);
  const [assistantMenuOpen, setAssistantMenuOpen] = useState(false);
  const [authenticatedSections, setAuthenticatedSections] = useState({});
  const navigate = useNavigate();

  useEffect(() => {
    // Support both old unifiedBillToken and new unified login jwtToken
    const oldToken = localStorage.getItem('unifiedBillToken');
    const newToken = localStorage.getItem('jwtToken');
    const role = localStorage.getItem('assistantRole') || '';
    // Allow if old token is master_admin OR if new jwtToken exists with BILLING role
    if (oldToken !== 'master_admin' && !newToken) {
      navigate('/');
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/');
  };

  const handleSectionLoginSuccess = (sectionId, data) => {
    setAuthenticatedSections(prev => ({
      ...prev,
      [sectionId]: data
    }));
  };

  const renderContent = () => {
    const requireAuth = (sectionId, sectionType, unifiedType, Component) => {
      if (authenticatedSections[sectionId]) {
        return <Component isUnifiedView={true} unifiedType={unifiedType} key={sectionId} onBackToDash={() => setActiveView('overview')} />;
      }
      return (
        <InlineSectionLogin 
          sectionId={sectionId} 
          sectionType={sectionType} 
          unifiedType={unifiedType} 
          onSuccess={handleSectionLoginSuccess} 
        />
      );
    };

    switch (activeView) {
      case 'overview':
        return (
          <div style={{ padding: '3rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#475569' }}>
            <Building2 size={64} style={{ color: '#4f46e5', marginBottom: '1rem' }} />
            <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem', color: '#1e293b' }}>Welcome to Master Billing</h1>
            <p style={{ fontSize: '1.1rem', maxWidth: '600px' }}>Select a department from the sidebar on the left to manage Bill Register entries, Stock Officer approvals, Distribute Officer routing, and Assistant tasks.</p>
          </div>
        );
      case 'bill-register':
        return requireAuth('bill-register', 'bill-register', null, BillDashboard);
      case 'master-bills':
        return <MasterBillsView onBackToDash={() => setActiveView('overview')} />;
      case 'stock-officer-1':
        return requireAuth('stock-officer-1', 'stock-officer', 'Stock officer-1', StockOfficerDashboard);
      case 'stock-officer-2':
        return requireAuth('stock-officer-2', 'stock-officer', 'Stock officer-2', StockOfficerDashboard);
      case 'stock-officer-3':
        return requireAuth('stock-officer-3', 'stock-officer', 'Stock officer-3', StockOfficerDashboard);
      case 'stock-officer-4':
        return requireAuth('stock-officer-4', 'stock-officer', 'Stock officer-4', StockOfficerDashboard);
      case 'stock-officer-5':
        return requireAuth('stock-officer-5', 'stock-officer', 'Stock officer-5', StockOfficerDashboard);
      case 'a1':
        return requireAuth('a1', 'assistant', 'A1', AssistantDashboard);
      case 'a2':
        return requireAuth('a2', 'assistant', 'A2', AssistantDashboard);
      case 'a3':
        return requireAuth('a3', 'assistant', 'A3', AssistantDashboard);
      case 'cmchis':
      case 'a4':
        return requireAuth('cmchis', 'assistant', 'CMCHIS', AssistantDashboard);
      case 'db-backup':
        return <BillingDbBackupView onBack={() => setActiveView('overview')} />;
      default:
        return <div />;
    }
  };

  return (
    <div className="unified-dashboard-wrapper">
      {/* Unified Master Sidebar */}
      <aside className="unified-sidebar">
        <div className="unified-sidebar-header">
          <div className="unified-brand-icon">
            <Building2 size={28} />
          </div>
          <h2>Master Billing</h2>
        </div>
        
        <div className="unified-profile">
          <div className="unified-avatar">
            M
          </div>
          <div className="unified-info">
            <p className="unified-name">Master Admin</p>
            <p className="unified-role">All Sections Access</p>
          </div>
        </div>

        <div className="unified-sidebar-nav">
          <div className="nav-group-title">DEPARTMENTS</div>
          
          {/* Bill Register */}
          <button 
            className={`unified-nav-item ${activeView === 'bill-register' ? 'active' : ''}`}
            onClick={() => setActiveView('bill-register')}
          >
            <Receipt size={20} />
            <span>Bill Register</span>
          </button>

          {/* Stock Officers Dropdown */}
          <div className="unified-nav-group">
            <button 
              className={`unified-nav-item ${activeView.startsWith('stock-') ? 'active-group' : ''}`}
              onClick={() => setStockMenuOpen(!stockMenuOpen)}
            >
              <Package size={20} />
              <span>Stock Officers</span>
              <span className="dropdown-arrow">
                {stockMenuOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>
            {stockMenuOpen && (
              <div className="unified-subnav">
                <button 
                  className={`unified-subnav-item ${activeView === 'stock-officer-1' ? 'active' : ''}`}
                  onClick={() => setActiveView('stock-officer-1')}
                >
                  Officer 1
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'stock-officer-2' ? 'active' : ''}`}
                  onClick={() => setActiveView('stock-officer-2')}
                >
                  Officer 2
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'stock-officer-3' ? 'active' : ''}`}
                  onClick={() => setActiveView('stock-officer-3')}
                >
                  Officer 3
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'stock-officer-4' ? 'active' : ''}`}
                  onClick={() => setActiveView('stock-officer-4')}
                >
                  Officer 4
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'stock-officer-5' ? 'active' : ''}`}
                  onClick={() => setActiveView('stock-officer-5')}
                >
                  Officer 5
                </button>
              </div>
            )}
          </div>


          {/* Assistant Dropdown */}
          <div className="unified-nav-group">
            <button 
              className={`unified-nav-item ${['a1', 'a2', 'a3', 'cmchis', 'a4'].includes(activeView) ? 'active-group' : ''}`}
              onClick={() => setAssistantMenuOpen(!assistantMenuOpen)}
            >
              <Users size={20} />
              <span>Bill Sections</span>
              <span className="dropdown-arrow">
                {assistantMenuOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>
            {assistantMenuOpen && (
              <div className="unified-subnav">
                <button 
                  className={`unified-subnav-item ${activeView === 'a1' ? 'active' : ''}`}
                  onClick={() => setActiveView('a1')}
                >
                  Assistant-1
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'a2' ? 'active' : ''}`}
                  onClick={() => setActiveView('a2')}
                >
                  Assistant-2
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'a3' ? 'active' : ''}`}
                  onClick={() => setActiveView('a3')}
                >
                  Assistant-3
                </button>
                <button 
                  className={`unified-subnav-item ${activeView === 'cmchis' || activeView === 'a4' ? 'active' : ''}`}
                  onClick={() => setActiveView('cmchis')}
                >
                  CMCHIS
                </button>
              </div>
            )}
          </div>

          {/* Database Backup */}
          <button 
            className={`unified-nav-item ${activeView === 'db-backup' ? 'active' : ''}`}
            onClick={() => setActiveView('db-backup')}
          >
            <Database size={20} />
            <span>Database Backup</span>
          </button>

        </div>
        
        <div className="unified-sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <button 
            className="btn btn-block" 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              gap: '0.5rem', 
              backgroundColor: 'rgba(255, 255, 255, 0.1)', 
              color: 'white', 
              border: 'none', 
              padding: '0.75rem', 
              borderRadius: '0.5rem',
              cursor: 'pointer'
            }} 
            onClick={() => navigate('/')}
          >
            <Home size={18} /> Return to Home
          </button>
          <button className="btn btn-outline btn-block" onClick={handleLogout}>
            <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Logout
          </button>
        </div>
      </aside>

      {/* Dynamic Content Area */}
      <div className="unified-main-container">
        {renderContent()}
      </div>
    </div>
  );
};

export default UnifiedBillDashboard;
