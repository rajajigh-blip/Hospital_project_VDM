import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ShieldPlus, Activity, Stethoscope, ChevronRight, ChevronDown } from 'lucide-react';

import './LandingPage.css';

const LandingPage = () => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <div className="landing-wrapper">
      {/* Navbar */}
      <nav className="navbar glass-panel">
        <div className="container flex-between">
          <div className="logo">
            <Activity className="logo-icon" />
            <span className="logo-text">{'GOVT HOSPITAL VIRUDHACHALAM'}</span>
          </div>
          <div className="nav-actions" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <div className="dropdown-container" ref={dropdownRef}>
              <button 
                className="btn btn-primary" 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
              >
                {'Login'} <ChevronDown size={18} />
              </button>
              
              {isDropdownOpen && (
                <div className="dropdown-menu">
                  <Link to="/departments" className="dropdown-item" style={{ fontWeight: 'bold', color: '#0284c7', backgroundColor: '#e0f2fe' }}>
                    🏛️ All Departments Portal
                  </Link>
                  <div className="dropdown-divider" />
                  
                  <div className="dropdown-section-label">1. Administration</div>
                  <Link to="/official-login" className="dropdown-item">🛡️ Higher Official</Link>
                  <Link to="/login" className="dropdown-item">🏥 Admission</Link>
                  <Link to="/paid-bill-login" className="dropdown-item" style={{ color: '#dc2626', fontWeight: '600' }}>🧾 Paid Bills Entry</Link>
                  <div className="dropdown-divider" />
                  
                  <div className="dropdown-section-label">2. Billing Entry</div>
                  <Link to="/bill-login" className="dropdown-item">📋 Billing Entry</Link>
                  <div className="dropdown-divider" />
                  
                  <div className="dropdown-section-label">3. Stock Officers</div>
                  <Link to="/stock-login?officer=SO-1" className="dropdown-item">📦 Stock 1</Link>
                  <Link to="/stock-login?officer=SO-2" className="dropdown-item">📦 Stock 2</Link>
                  <Link to="/stock-login?officer=SO-3" className="dropdown-item">📦 Stock 3</Link>
                  <Link to="/stock-login?officer=SO-4" className="dropdown-item">📦 Stock 4</Link>
                  <Link to="/stock-login?officer=SO-5" className="dropdown-item">📦 Stock 5</Link>
                  <div className="dropdown-divider" />
                  
                  <div className="dropdown-section-label">4. Record & Verification Sections</div>
                  <Link to="/assistant-login?role=RC" className="dropdown-item">📁 Record Clerk</Link>
                  <Link to="/assistant-login?role=A1" className="dropdown-item">👤 B1 (Assistant-1)</Link>
                  <Link to="/assistant-login?role=A2" className="dropdown-item">👤 B2 (Assistant-2)</Link>
                  <Link to="/assistant-login?role=A3" className="dropdown-item">👤 B3 (Assistant-3)</Link>
                  <Link to="/assistant-login?role=CMCHIS" className="dropdown-item">👤 CMCHIS (Assistant-4)</Link>
                  <Link to="/assistant-login?role=OS" className="dropdown-item">👔 Superintendent</Link>
                  <Link to="/assistant-login?role=JAO" className="dropdown-item">⚖️ JAO</Link>
                  <Link to="/bill-section-login" className="dropdown-item">💼 Bill Section Officer</Link>
                  <div className="dropdown-divider" />
                  
                  <div className="dropdown-section-label">Other Services</div>
                  <Link to="/letters-login" className="dropdown-item">📨 Letters</Link>
                  <Link to="/record-room-login" className="dropdown-item">📁 Record Room</Link>
                  <Link to="/accounts-login" className="dropdown-item">💼 Accounts</Link>
                  <Link to="/petty-cash-dashboard" className="dropdown-item" style={{ color: '#dc2626', fontWeight: 'bold' }}>💵 Petty Cash (Due sheet)</Link>
                  <Link to="/discharge-login" className="dropdown-item" style={{ color: '#db2777', fontWeight: 'bold' }}>🛏️ Discharge Department</Link>
                  <Link to="/patient-summary-login" className="dropdown-item" style={{ color: '#0284c7', fontWeight: 'bold' }}>📊 Patient Summary</Link>
                  <Link to="/diet-login" className="dropdown-item" style={{ color: '#7c3aed', fontWeight: 'bold' }}>🍲 Hospital Diet</Link>
                  <Link to="/e-tender" className="dropdown-item" style={{ color: '#dc2626', fontWeight: 'bold', backgroundColor: '#fef9c3' }}>📋 E-Tender</Link>
                  <Link to="/except-gh-login" className="dropdown-item" style={{ color: '#dc2626', fontWeight: 'bold', backgroundColor: '#f3e8ff' }}>🔐 Except GH Login</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <header className="hero">
        <div className="hero-background"></div>
        <div className="container hero-content">
          <div className="hero-text-area">
            <div className="badge">{'Modern Healthcare'}</div>
            <h1 className="hero-title">{'WELCOME TO GOVT HOSPITAL VIRUDHACHALAM'}</h1>
            <p className="hero-subtitle">
              {'Streamlining patient admissions, optimizing hospital workflows, and delivering the best care possible with our state-of-the-art management system.'}
            </p>
            <div className="hero-buttons">
              <Link to="/departments" className="btn btn-primary btn-large">
                {'Access Department Portal'} <ChevronRight size={20} />
              </Link>
              <Link to="/except-gh-login" className="btn btn-except-gh btn-large">
                {'Except GH Login'} <ChevronRight size={20} />
              </Link>
            </div>
          </div>
          <div className="hero-image-area">
            <div className="glass-card floating-card">
              <div className="card-header">
                <ShieldPlus className="card-icon" />
                <h3>{'Secure System'}</h3>
              </div>
              <p>{'End-to-end encrypted patient records and fast admission workflows.'}</p>
            </div>
            <div className="glass-card floating-card delay-1">
              <div className="card-header">
                <Stethoscope className="card-icon" />
                <h3>{'Expert Care'}</h3>
              </div>
              <p>{'Connecting patients with specialized doctors instantly.'}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <p>&copy; {new Date().getFullYear()} {'GOVT HOSPITAL VIRUDHACHALAM - Hospital Admission System. All rights reserved.'}</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
