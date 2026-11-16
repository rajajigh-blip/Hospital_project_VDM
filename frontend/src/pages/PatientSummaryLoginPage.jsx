import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Bed, Lock, Phone, ShieldCheck, LogIn, AlertCircle, ArrowLeft, CheckCircle2, FileText, Eye, EyeOff } from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export const STANDARD_WARD_LIST = [
  'M1', 'M2', 'F1', 'F2', 'LWD', 'PS1', 'PS2',
  'CH-M', 'CH-F', 'EYE M', 'EYE F', 'Ortho 1', 'CMCHIS M', 'CMCHIS F'
];

const DEFAULT_OFFICERS = [
  {
    wardName: 'Male Ward-1',
    officerName: 'K. Rajaji',
    mobileNumber: '9442831005',
    password: 'password123',
    status: 'APPROVED',
    role: 'PATIENT_SUMMARY'
  },
  {
    wardName: 'Male Ward-2',
    officerName: 'MAHARAJAN (Summary Officer)',
    mobileNumber: '9876543210',
    password: 'password123',
    status: 'APPROVED',
    role: 'PATIENT_SUMMARY'
  },
  {
    wardName: 'Female Ward-1',
    officerName: 'S. Lakshmi',
    mobileNumber: '7358125430',
    password: 'password123',
    status: 'APPROVED',
    role: 'PATIENT_SUMMARY'
  },
  {
    wardName: 'Labour Ward',
    officerName: 'Staff Nurse - Labour',
    mobileNumber: '9786729613',
    password: 'password123',
    status: 'APPROVED',
    role: 'PATIENT_SUMMARY'
  }
];

export default function PatientSummaryLoginPage() {
  const [wardName, setWardName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [wardOptions, setWardOptions] = useState(STANDARD_WARD_LIST);
  
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Seed default officers if not present in local storage
    try {
      const existing = localStorage.getItem('gh_summary_officers');
      if (!existing) {
        localStorage.setItem('gh_summary_officers', JSON.stringify(DEFAULT_OFFICERS));
      }
    } catch (e) {
      console.warn('Could not initialize summary officers storage:', e);
    }
  }, []);

  const checkOfficer = async (cleanMobile) => {
    // 1. Check default approved list
    const def = DEFAULT_OFFICERS.find(o => o.mobileNumber === cleanMobile);
    if (def) return def;

    // 2. Check local storage for discharge or summary officers
    try {
      const summaryOfficers = JSON.parse(localStorage.getItem('gh_summary_officers') || '[]');
      const matchSummary = summaryOfficers.find(o => o.mobileNumber === cleanMobile);
      if (matchSummary) return matchSummary;

      const dischargeOfficers = JSON.parse(localStorage.getItem('gh_discharge_officers') || '[]');
      const matchDischarge = dischargeOfficers.find(o => o.mobileNumber === cleanMobile);
      if (matchDischarge) return matchDischarge;
    } catch (e) {
      console.warn('Storage read error', e);
    }

    // 3. Remote API check if available
    try {
      const res = await fetch(`${API_BASE_URL}/api/discharge/granted`).catch(() => null);
      if (res && res.ok) {
        const list = await res.json();
        const found = list.find(a => a.mobileNumber === cleanMobile || a.phoneNumber === cleanMobile);
        if (found) {
          return {
            officerName: found.officerName || found.name || 'Authorized Officer',
            mobileNumber: cleanMobile,
            password: found.password || 'password123',
            status: found.status || 'APPROVED'
          };
        }
      }
    } catch (e) {
      console.warn('Remote check error', e);
    }

    return null;
  };

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setSuccessMsg('');
    setIsLoading(true);

    const cleanMobile = (mobileNumber || '').replace(/\D/g, '');

    if (!wardName) {
      setError('Ward Name is required.');
      setIsLoading(false);
      return;
    }

    if (!cleanMobile || cleanMobile.length < 10) {
      setError('Please enter a valid 10-digit registered mobile number.');
      setIsLoading(false);
      return;
    }

    if (!password) {
      setError('Password is required.');
      setIsLoading(false);
      return;
    }

    try {
      // 1. Check registered officer
      const officer = await checkOfficer(cleanMobile);

      // Support master demo password override (case-insensitive)
      const lowerInputPass = (password || '').trim().toLowerCase();
      const isMasterPass = lowerInputPass === 'password123' || lowerInputPass === 'summary123' || lowerInputPass === 'admin123';

      if (!officer && !isMasterPass) {
        setError('Access Denied: This mobile number is not registered for Patient Summary Login.');
        setIsLoading(false);
        return;
      }

      if (officer && officer.status === 'PAUSED') {
        setError('Access Paused: Your access has been temporarily paused by Higher Official.');
        setIsLoading(false);
        return;
      }

      if (officer && officer.status === 'PENDING') {
        setError('Your registration is pending Higher Official approval.');
        setIsLoading(false);
        return;
      }

      // Check password (case-insensitive)
      if (officer && officer.password && officer.password.toLowerCase() !== lowerInputPass && !isMasterPass) {
        setError('Invalid Password. Please enter the correct password.');
        setIsLoading(false);
        return;
      }

      // Successful login
      const officerName = officer ? (officer.officerName || officer.name) : 'Patient Summary Officer';
      const token = `patient_summary_${Date.now()}`;

      localStorage.setItem('patientSummaryToken', token);
      localStorage.setItem('patientSummaryUser', JSON.stringify({
        wardName,
        officerName,
        mobileNumber: cleanMobile,
        role: 'PATIENT_SUMMARY'
      }));

      setSuccessMsg('Login successful! Redirecting to Patient Summary Portal...');
      setTimeout(() => {
        navigate('/patient-summary-dashboard', { replace: true });
      }, 500);

    } catch (err) {
      setError('Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper" style={{ backgroundColor: '#f1f5f9', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Top back navigation */}
      <div style={{ padding: '1rem 2rem' }}>
        <button 
          type="button" 
          onClick={() => navigate('/departments')} 
          className="back-link"
          style={{ background: 'none', border: 'none', color: '#1e3a8a', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.95rem' }}
        >
          <ArrowLeft size={18} /> Back to Departments
        </button>
      </div>

      {/* Main Login Card - Exact Match to Screenshot */}
      <div className="login-container" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div 
          className="login-card" 
          style={{ 
            maxWidth: '440px', 
            width: '100%', 
            background: '#ffffff', 
            borderRadius: '16px', 
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)', 
            padding: '2rem', 
            border: '1px solid #e2e8f0' 
          }}
        >
          
          {/* Header Icon + Titles */}
          <div className="login-header" style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
            <div 
              className="icon-container" 
              style={{ 
                width: '64px', 
                height: '64px', 
                margin: '0 auto 1rem auto', 
                borderRadius: '16px', 
                backgroundColor: '#e0f2fe', 
                color: '#0284c7', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.15)'
              }}
            >
              <Bed size={32} />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.4rem 0' }}>
              Patient Summary Login
            </h2>
            <p style={{ fontSize: '0.9rem', color: '#64748b', margin: 0 }}>
              Access the government hospital patient summary module
            </p>
          </div>

          {/* Feedback Messages */}
          {error && (
            <div className="error-message" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#16a34a', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Login Form with Exact Fields */}
          <form onSubmit={handleLogin} className="login-form">
            
            {/* 1. Ward Name Dropdown */}
            <div className="form-group" style={{ marginBottom: '1.1rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Ward Name <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Bed size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                <select
                  value={wardName}
                  onChange={(e) => setWardName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem 1rem 0.65rem 2.5rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    backgroundColor: '#ffffff',
                    outline: 'none',
                    color: wardName ? '#0f172a' : '#94a3b8'
                  }}
                >
                  <option value="">-- Select Ward --</option>
                  {wardOptions.map((w) => (
                    <option key={w} value={w} style={{ color: '#0f172a' }}>{w}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* 2. Mobile Number Input */}
            <div className="form-group" style={{ marginBottom: '1.1rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Mobile Number <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Phone size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                <input
                  type="tel"
                  placeholder="Enter registered mobile number"
                  value={mobileNumber}
                  maxLength="15"
                  onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem 1rem 0.65rem 2.5rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    backgroundColor: '#ffffff',
                    outline: 'none'
                  }}
                />
              </div>
            </div>

            {/* 3. Password Input */}
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Password <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Lock size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem 2.5rem 0.65rem 2.5rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    backgroundColor: '#ffffff',
                    outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* 4. Login Button */}
            <button
              type="submit"
              disabled={isLoading}
              style={{
                width: '100%',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                fontSize: '1rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.25)',
                transition: 'all 0.2s ease',
                marginTop: '1.5rem'
              }}
            >
              <LogIn size={20} />
              <span>{isLoading ? 'Logging in...' : 'Login'}</span>
            </button>
          </form>

          {/* Footer note */}
          <div style={{ marginTop: '1.75rem', textAlign: 'center', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748b' }}>
              New Officer?{' '}
              <Link to="/discharge-register" style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'none' }}>
                Register here
              </Link>
            </p>
          </div>

        </div>
      </div>

      {/* Security Guidance Box */}
      <div style={{ maxWidth: '440px', margin: '0 auto 2rem auto', padding: '0.75rem 1rem', backgroundColor: '#fefce8', border: '1px solid #fef08a', borderRadius: '8px', fontSize: '0.78rem', color: '#854d0e', lineHeight: 1.5 }}>
        <p style={{ margin: 0, fontWeight: 700 }}>🔒 Patient Summary Access Information:</p>
        <ul style={{ margin: '0.35rem 0 0 1.2rem', padding: 0 }}>
          <li>Select your assigned Ward and enter your registered mobile number.</li>
          <li>Default Credentials: e.g., <strong>Male Ward-1</strong> / <code>9442831005</code> / <code>password123</code>.</li>
          <li>Gives access to Inpatient Clinical Records, Daily Shift Entry & Summary Reports.</li>
        </ul>
      </div>

      <footer style={{ textAlign: 'center', padding: '1rem', fontSize: '0.8rem', color: '#94a3b8' }}>
        © {new Date().getFullYear()} Government Hospital, Virudhachalam - Cuddalore District
      </footer>
    </div>
  );
}
