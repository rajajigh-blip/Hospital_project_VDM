import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, CheckCircle2, AlertCircle, Loader2, ShieldCheck, Activity, Eye, EyeOff, LogIn } from 'lucide-react';
import './LoginPage.css'; // Reusing existing styles

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const SuccessBanner = ({ msg }) => (
  <div className="auth-banner auth-banner--success" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', backgroundColor: '#d1fae5', color: '#065f46', borderRadius: '4px', marginBottom: '15px' }}>
    <CheckCircle2 size={16} />
    {msg}
  </div>
);

const ErrorBanner = ({ msg }) => (
  <div className="auth-banner auth-banner--error" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '4px', marginBottom: '15px' }}>
    <AlertCircle size={16} />
    {msg}
  </div>
);

export default function UnifiedLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  // ✅ If user already has a valid token, redirect directly to their dashboard
  useEffect(() => {
    const token = localStorage.getItem('jwtToken');
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(decodeURIComponent(
          window.atob(base64).split('').map(c =>
            '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
          ).join('')
        ));
        const dashboardMap = {
          ADMIN: '/admin',
          SUPER_ADMIN: '/official-dashboard',
          BILLING: '/bill-dashboard',
          STOCK_OFFICER: '/stock-dashboard',
          ASSISTANT: '/assistant-dashboard',
          BILL_SECTION_OFFICER: '/bill-section-dashboard',
        };
        const dest = dashboardMap[payload.role];
        if (dest) navigate(dest, { replace: true });
      } catch {}
    }
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!username || !password) {
      setError('Please enter both User ID (Email) and Password');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/unified-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      
      const data = await res.json();
      
      if (res.ok && data.success) {
        // Preserve persistent E-Tender registrations, audit logs & workflow records across login
        const preservedEntries = [];
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (
              key &&
              (key.startsWith('ghvdm_etender_') ||
                key.startsWith('ghvdm_16col_') ||
                key.startsWith('ghvdm_approved_rate_') ||
                key === 'ghvdm_cutoff_purge_2026_11_10_v1' ||
                key === 'ghvdm_restore_433_bills_v4' ||
                key === 'ghvdm_deleted_regs' ||
                key === 'ghvdm_deleted_ids')
            ) {
              preservedEntries.push([key, localStorage.getItem(key)]);
            }
          }
        } catch {}

        // Clear old specific tokens, set new unified token
        localStorage.clear();
        sessionStorage.clear();

        try {
          for (const [key, val] of preservedEntries) {
            if (val !== null) localStorage.setItem(key, val);
          }
        } catch {}

        localStorage.setItem('jwtToken', data.token);
        localStorage.setItem('token', data.token);
        localStorage.setItem('role', (data.role || '').toUpperCase());
        sessionStorage.setItem('role', (data.role || '').toUpperCase());
        if (data.role === 'SUPER_ADMIN' || data.role === 'ADMIN') {
          sessionStorage.setItem('adminId', data.userId || '1');
          sessionStorage.setItem('adminName', data.displayName || 'Admin');
        }
        
        // Store Role specific data as needed by individual dashboards
        if (data.role === 'BILLING') {
           localStorage.setItem('billToken', data.token);
           localStorage.setItem('billName', data.displayName);
        } else if (data.role === 'STOCK_OFFICER') {
           localStorage.setItem('stockOfficerToken', data.token);
           localStorage.setItem('stockOfficerName', data.displayName);
        } else if (data.role === 'ASSISTANT') {
           localStorage.setItem('assistantToken', data.token);
           localStorage.setItem('assistantRole', data.assistantRole);
           localStorage.setItem('assistantType', data.assistantRole);
           localStorage.setItem('assistantName', data.displayName);
        }
        
        setSuccess('Login successful! Redirecting...');
        
        setTimeout(() => {
          navigate(data.dashboardUrl, { replace: true });
        }, 1000);
        
      } else {
        setError(data.message || 'Invalid User ID or Password!');
      }
    } catch (err) {
      setError('Could not connect to the server. Please make sure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page theme-admin">
      <div className="auth-layout" style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}>
        
        {/* Left Branding Panel */}
        <aside className="auth-brand" style={{ background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)', padding: '40px', color: 'white', flex: '1', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="brand-inner">
            <div className="brand-logo" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' }}>
              <Activity size={32} />
              <span>GOVERNMENT HOSPITAL</span>
            </div>
            <h2 style={{ fontSize: '28px', lineHeight: '1.3', marginBottom: '15px' }}>BILLING & STOCK MANAGEMENT SYSTEM</h2>
            <p className="brand-sub" style={{ opacity: '0.8', marginBottom: '30px' }}>Unified Portal for all departments</p>

            <div className="brand-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.1)', padding: '8px 16px', borderRadius: '20px', fontSize: '14px' }}>
              <ShieldCheck size={16} />
              Secured Access
            </div>
          </div>
        </aside>

        {/* Right Auth Panel */}
        <main className="auth-panel" style={{ flex: '1', padding: '50px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <form className="auth-form" onSubmit={handleLogin} style={{ width: '100%', maxWidth: '350px', margin: '0 auto' }}>
            <div className="auth-form__header" style={{ textAlign: 'center', marginBottom: '30px' }}>
              <h2 style={{ color: '#1e3a8a', fontSize: '24px', borderBottom: '2px solid #e5e7eb', paddingBottom: '10px', display: 'inline-block' }}>USER LOGIN</h2>
            </div>

            {error && <ErrorBanner msg={error} />}
            {success && <SuccessBanner msg={success} />}

            {/* Username */}
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label htmlFor="login-username" style={{ display: 'block', marginBottom: '8px', color: '#4b5563', fontSize: '14px', fontWeight: '500' }}>User ID (Email)</label>
              <div className="input-wrapper" style={{ position: 'relative' }}>
                <User className="input-icon" size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
                <input
                  id="login-username"
                  type="email"
                  placeholder="Enter Email ID"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  style={{ width: '100%', padding: '12px 12px 12px 40px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '15px' }}
                />
              </div>
            </div>

            {/* Password */}
            <div className="form-group" style={{ marginBottom: '25px' }}>
              <label htmlFor="login-password" style={{ display: 'block', marginBottom: '8px', color: '#4b5563', fontSize: '14px', fontWeight: '500' }}>Password</label>
              <div className="input-wrapper" style={{ position: 'relative' }}>
                <Lock className="input-icon" size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ width: '100%', padding: '12px 40px 12px 40px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '15px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              className="btn-submit" 
              disabled={loading}
              style={{ width: '100%', background: '#1d4ed8', color: 'white', border: 'none', padding: '12px', borderRadius: '6px', fontSize: '16px', fontWeight: '600', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'background 0.2s', paddingLeft: '20px', paddingRight: '20px' }}
            >
              <div style={{ flex: 1, textAlign: 'center' }}>
                {loading ? <><Loader2 size={18} className="spin" style={{verticalAlign:'middle', marginRight:'8px'}}/> Checking...</> : 'LOGIN'}
              </div>
              {!loading && <LogIn size={18} />}
            </button>
            
            {error && (
              <div style={{ textAlign: 'center', color: '#dc2626', marginTop: '15px', fontSize: '14px', fontWeight: '500' }}>
                Invalid User ID or Password!
              </div>
            )}
          </form>
        </main>
      </div>
    </div>
  );
}
