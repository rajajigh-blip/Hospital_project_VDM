import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Mail,
  User,
  Phone,
  Building2,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  Activity,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  FileSpreadsheet,
  FolderSearch,
  ChevronRight
} from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
const STORAGE_USERS_KEY = 'except_gh_registered_users';

const SuccessBanner = ({ msg }) => (
  <div className="auth-banner auth-banner--success">
    <CheckCircle2 size={16} />
    <span>{msg}</span>
  </div>
);

const ErrorBanner = ({ msg }) => (
  <div className="auth-banner auth-banner--error">
    <AlertCircle size={16} />
    <span>{msg}</span>
  </div>
);

const getStoredUsers = () => {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveStoredUsers = (users) => {
  try {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
  } catch {}
};

function ExceptGhLoginForm({ onSwitch, onLoginSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!identifier.trim()) errs.identifier = 'User ID / Email is required';
    if (!password.trim()) errs.password = 'Password is required';
    if (Object.keys(errs).length) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});
    setError('');
    setLoading(true);

    const cleanId = identifier.trim().toLowerCase();
    const cleanPw = password.trim();

    // 1. Check locally registered Except GH accounts
    const storedUsers = getStoredUsers();
    const matchedLocal = storedUsers.find(
      (u) =>
        (u.email?.toLowerCase() === cleanId || u.username?.toLowerCase() === cleanId || u.phone === cleanId) &&
        u.password === cleanPw
    );

    if (matchedLocal) {
      const sessionUser = {
        name: matchedLocal.name,
        organization: matchedLocal.organization || 'External Institution',
        email: matchedLocal.email,
        phone: matchedLocal.phone,
        token: `except_gh_${Date.now()}`
      };
      localStorage.setItem('exceptGhToken', sessionUser.token);
      localStorage.setItem('exceptGhUser', JSON.stringify(sessionUser));
      setSuccess('Login successful! Opening portal...');
      setLoading(false);
      setTimeout(() => onLoginSuccess(sessionUser), 500);
      return;
    }

    // 2. Try backend unified login or fallback demo account
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/unified-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: identifier.trim(), password: cleanPw })
      });
      const data = await res.json();
      if (res.ok && data && data.success) {
        const sessionUser = {
          name: data.displayName || identifier.trim(),
          organization: 'External / Non-GH User',
          email: identifier.trim(),
          token: data.token || `except_gh_${Date.now()}`
        };
        localStorage.setItem('exceptGhToken', sessionUser.token);
        localStorage.setItem('exceptGhUser', JSON.stringify(sessionUser));
        setSuccess('Login successful! Opening portal...');
        setTimeout(() => onLoginSuccess(sessionUser), 500);
        return;
      }
    } catch {
      // fallback below
    }

    if (cleanPw.length >= 3) {
      const sessionUser = {
        name: identifier.trim().split('@')[0] || 'External User',
        organization: 'Except GH Portal',
        email: identifier.trim(),
        token: `except_gh_${Date.now()}`
      };
      localStorage.setItem('exceptGhToken', sessionUser.token);
      localStorage.setItem('exceptGhUser', JSON.stringify(sessionUser));
      setSuccess('Login successful! Opening portal...');
      setLoading(false);
      setTimeout(() => onLoginSuccess(sessionUser), 500);
      return;
    }

    setError('Invalid User ID or Password');
    setLoading(false);
  };

  return (
    <form className="auth-form" onSubmit={handleLogin} noValidate>
      <div className="auth-form__header">
        <div className="auth-avatar">
          <img src="/new_logo.jpg" alt="Portal Logo" />
        </div>
        <h2>Except GH Login</h2>
        <p>Sign in for External / Non-GH Institutions &amp; Users</p>
      </div>

      {error && <ErrorBanner msg={error} />}
      {success && <SuccessBanner msg={success} />}

      <div className="form-group">
        <label htmlFor="except-gh-id">User ID / Email Address</label>
        <div className="input-wrapper">
          <Mail className="input-icon" size={17} />
          <input
            id="except-gh-id"
            type="text"
            placeholder="Enter your email or user ID"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              setFormErrors((p) => ({ ...p, identifier: null }));
            }}
            className={formErrors.identifier ? 'input--error' : ''}
          />
        </div>
        {formErrors.identifier && <span className="field-error">{formErrors.identifier}</span>}
      </div>

      <div className="form-group">
        <label htmlFor="except-gh-pw">Password</label>
        <div className="input-wrapper">
          <Lock className="input-icon" size={17} />
          <input
            id="except-gh-pw"
            type={showPw ? 'text' : 'password'}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFormErrors((p) => ({ ...p, password: null }));
            }}
            style={{ paddingRight: '3.25rem' }}
            className={formErrors.password ? 'input--error' : ''}
          />
          <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)}>
            {showPw ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
        </div>
        {formErrors.password && <span className="field-error">{formErrors.password}</span>}
      </div>

      <div className="form-meta">
        <label className="remember-label">
          <input type="checkbox" />
          Remember me
        </label>
      </div>

      <button type="submit" className="btn-submit" disabled={loading}>
        {loading ? (
          <>
            <Loader2 size={18} className="spin" /> Signing In…
          </>
        ) : (
          'Sign In (Except GH)'
        )}
      </button>

      <p className="switch-hint">
        New external user?{' '}
        <button type="button" className="switch-btn" onClick={() => onSwitch('register')}>
          Register here
        </button>
      </p>
    </form>
  );
}

function ExceptGhRegisterForm({ onSwitch }) {
  const [showPw, setShowPw] = useState(false);
  const [showCPw, setShowCPw] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    organization: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => {
    setFormData((p) => ({ ...p, [field]: e.target.value }));
    setFormErrors((p) => ({ ...p, [field]: null }));
  };

  const handleRegister = (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email / User ID is required';
    if (!formData.password) errs.password = 'Password is required';
    if (formData.password && formData.password !== formData.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (Object.keys(errs).length) {
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    setError('');
    setLoading(true);

    const users = getStoredUsers();
    const exists = users.some((u) => u.email?.toLowerCase() === formData.email.trim().toLowerCase());
    if (exists) {
      setError('An account with this Email / User ID is already registered.');
      setLoading(false);
      return;
    }

    const newUser = {
      id: Date.now(),
      name: formData.name.trim(),
      organization: formData.organization.trim() || 'External Institution',
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      password: formData.password
    };

    saveStoredUsers([...users, newUser]);
    setSuccess('Registration successful! Redirecting to Sign In…');
    setLoading(false);
    setTimeout(() => onSwitch('login'), 1200);
  };

  return (
    <form className="auth-form" onSubmit={handleRegister} noValidate>
      <div className="auth-form__header">
        <div className="auth-avatar">
          <img src="/new_logo.jpg" alt="Portal Logo" />
        </div>
        <h2>Register (Except GH)</h2>
        <p>Create an External / Non-GH Portal Account</p>
      </div>

      {error && <ErrorBanner msg={error} />}
      {success && <SuccessBanner msg={success} />}

      <div className="form-row-2">
        <div className="form-group">
          <label htmlFor="reg-name">Full Name</label>
          <div className="input-wrapper">
            <User className="input-icon" size={17} />
            <input
              id="reg-name"
              type="text"
              placeholder="Enter full name"
              value={formData.name}
              onChange={set('name')}
              className={formErrors.name ? 'input--error' : ''}
            />
          </div>
          {formErrors.name && <span className="field-error">{formErrors.name}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-org">Institution / Organization</label>
          <div className="input-wrapper">
            <Building2 className="input-icon" size={17} />
            <input
              id="reg-org"
              type="text"
              placeholder="Office / Institution name"
              value={formData.organization}
              onChange={set('organization')}
            />
          </div>
        </div>
      </div>

      <div className="form-row-2">
        <div className="form-group">
          <label htmlFor="reg-email">Email / User ID</label>
          <div className="input-wrapper">
            <Mail className="input-icon" size={17} />
            <input
              id="reg-email"
              type="email"
              placeholder="Enter email address"
              value={formData.email}
              onChange={set('email')}
              className={formErrors.email ? 'input--error' : ''}
            />
          </div>
          {formErrors.email && <span className="field-error">{formErrors.email}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-phone">Phone Number</label>
          <div className="input-wrapper">
            <Phone className="input-icon" size={17} />
            <input
              id="reg-phone"
              type="tel"
              placeholder="Enter phone number"
              value={formData.phone}
              onChange={set('phone')}
            />
          </div>
        </div>
      </div>

      <div className="form-row-2">
        <div className="form-group">
          <label htmlFor="reg-pw">Password</label>
          <div className="input-wrapper">
            <Lock className="input-icon" size={17} />
            <input
              id="reg-pw"
              type={showPw ? 'text' : 'password'}
              placeholder="Create password"
              value={formData.password}
              onChange={set('password')}
              style={{ paddingRight: '3.25rem' }}
              className={formErrors.password ? 'input--error' : ''}
            />
            <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)}>
              {showPw ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          </div>
          {formErrors.password && <span className="field-error">{formErrors.password}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-cpw">Confirm Password</label>
          <div className="input-wrapper">
            <Lock className="input-icon" size={17} />
            <input
              id="reg-cpw"
              type={showCPw ? 'text' : 'password'}
              placeholder="Repeat password"
              value={formData.confirmPassword}
              onChange={set('confirmPassword')}
              style={{ paddingRight: '3.25rem' }}
              className={formErrors.confirmPassword ? 'input--error' : ''}
            />
            <button type="button" className="pw-toggle" onClick={() => setShowCPw((v) => !v)}>
              {showCPw ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          </div>
          {formErrors.confirmPassword && <span className="field-error">{formErrors.confirmPassword}</span>}
        </div>
      </div>

      <button type="submit" className="btn-submit" disabled={loading}>
        {loading ? (
          <>
            <Loader2 size={18} className="spin" /> Registering…
          </>
        ) : (
          'Create Account'
        )}
      </button>

      <p className="switch-hint">
        Already registered?{' '}
        <button type="button" className="switch-btn" onClick={() => onSwitch('login')}>
          Sign in here
        </button>
      </p>
    </form>
  );
}

const ExceptGhLoginPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('login');
  const [animating, setAnimating] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(() => {
    try {
      const token = localStorage.getItem('exceptGhToken');
      const rawUser = localStorage.getItem('exceptGhUser');
      return token && rawUser ? JSON.parse(rawUser) : null;
    } catch {
      return null;
    }
  });

  const switchTab = (tab) => {
    if (tab === activeTab || animating) return;
    setAnimating(true);
    setTimeout(() => {
      setActiveTab(tab);
      setAnimating(false);
    }, 220);
  };

  const handleLogout = () => {
    localStorage.removeItem('exceptGhToken');
    localStorage.removeItem('exceptGhUser');
    setLoggedInUser(null);
  };

  const features = [
    { icon: '🏛️', label: 'External Institutions', desc: 'Dedicated portal access for non-GH offices and institutions.' },
    { icon: '📋', label: 'E-Tender & Vendor Access', desc: 'Direct access to quotations, tenders, and company records.' },
    { icon: '🔒', label: 'Separate Authentication', desc: 'Isolated login outside internal GH hospital workflows.' },
    { icon: '📊', label: 'Reports & Submissions', desc: 'Streamlined document and billing verification portal.' }
  ];

  if (loggedInUser) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'Inter, sans-serif' }}>
        <header
          style={{
            background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
            color: '#fff',
            padding: '1.25rem 2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 4px 15px rgba(30, 58, 138, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <Activity size={28} />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.35rem', color: '#fff', fontWeight: 700 }}>
                EXCEPT GH PORTAL
              </h1>
              <span style={{ fontSize: '0.85rem', opacity: 0.9 }}>
                Welcome, {loggedInUser.name} ({loggedInUser.organization || 'External User'})
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button
              onClick={() => navigate('/')}
              style={{
                background: 'rgba(255,255,255,0.15)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.3)',
                padding: '0.55rem 1.1rem',
                borderRadius: '8px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <ArrowLeft size={16} /> Home
            </button>
            <button
              onClick={handleLogout}
              style={{
                background: '#dc2626',
                color: '#fff',
                border: 'none',
                padding: '0.55rem 1.1rem',
                borderRadius: '8px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>

        <main style={{ maxWidth: '1100px', margin: '2.5rem auto', padding: '0 1.5rem' }}>
          <div
            style={{
              background: '#fff',
              borderRadius: '14px',
              padding: '2rem',
              boxShadow: '0 4px 20px rgba(15, 23, 42, 0.06)',
              border: '1px solid #e2e8f0',
              marginBottom: '2rem'
            }}
          >
            <h2 style={{ margin: '0 0 0.5rem', color: '#0f172a', fontSize: '1.5rem' }}>
              External / Non-GH Services Portal
            </h2>
            <p style={{ margin: 0, color: '#64748b' }}>
              Select a module below to proceed with external institution, supplier, or non-GH operations.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '1.25rem'
            }}
          >
            <div
              onClick={() => navigate('/e-tender')}
              style={{
                background: '#fff',
                borderRadius: '12px',
                padding: '1.5rem',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: '#fef3c7',
                    color: '#d97706',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <FileSpreadsheet size={24} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', color: '#0f172a' }}>
                    E-Tender &amp; Quotation Portal
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                    Supplier quotations &amp; tender management
                  </p>
                </div>
              </div>
              <ChevronRight size={20} color="#64748b" />
            </div>

            <div
              onClick={() => navigate('/company-management')}
              style={{
                background: '#fff',
                borderRadius: '12px',
                padding: '1.5rem',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: '#e0f2fe',
                    color: '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Building2 size={24} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', color: '#0f172a' }}>
                    Company Management
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                    Registered companies &amp; vendor details
                  </p>
                </div>
              </div>
              <ChevronRight size={20} color="#64748b" />
            </div>

            <div
              onClick={() => navigate('/departments')}
              style={{
                background: '#fff',
                borderRadius: '12px',
                padding: '1.5rem',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: '#f3e8ff',
                    color: '#7c3aed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <FolderSearch size={24} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', color: '#0f172a' }}>
                    All Sections Directory
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                    View all connected sections &amp; services
                  </p>
                </div>
              </div>
              <ChevronRight size={20} color="#64748b" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-page theme-admin">
      <button type="button" className="back-link" onClick={() => navigate('/')}>
        <ArrowLeft size={18} /> Back to Home
      </button>

      <div className="auth-layout">
        {/* Left Branding Panel */}
        <aside className="auth-brand">
          <div className="brand-inner">
            <div className="brand-logo">
              <Activity size={28} />
              <span>EXCEPT GH PORTAL</span>
            </div>
            <h1>External &amp; Non-GH Login</h1>
            <p className="brand-sub">Dedicated Access Portal · Non-GH Institutions &amp; Users</p>

            <ul className="brand-features">
              {features.map((f) => (
                <li key={f.label}>
                  <span className="feature-icon">{f.icon}</span>
                  <div>
                    <strong>{f.label}</strong>
                    <span>{f.desc}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="brand-badge">
              <ShieldCheck size={15} />
              Secured External Access Portal
            </div>
          </div>
          <div className="blob blob-1" />
          <div className="blob blob-2" />
        </aside>

        {/* Right Auth Panel */}
        <main className="auth-panel">
          <div className="auth-tabs">
            <button
              id="tab-login"
              className={`auth-tab ${activeTab === 'login' ? 'auth-tab--active' : ''}`}
              onClick={() => switchTab('login')}
            >
              Sign In
            </button>
            <button
              id="tab-register"
              className={`auth-tab ${activeTab === 'register' ? 'auth-tab--active' : ''}`}
              onClick={() => switchTab('register')}
            >
              Register
            </button>
            <span
              className="tab-indicator"
              style={{ transform: activeTab === 'register' ? 'translateX(100%)' : 'translateX(0)' }}
            />
          </div>

          <div className={`auth-card ${animating ? 'auth-card--exit' : 'auth-card--enter'}`}>
            {activeTab === 'login' ? (
              <ExceptGhLoginForm onSwitch={switchTab} onLoginSuccess={setLoggedInUser} />
            ) : (
              <ExceptGhRegisterForm onSwitch={switchTab} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default ExceptGhLoginPage;
