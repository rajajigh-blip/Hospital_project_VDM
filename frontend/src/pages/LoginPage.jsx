import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Lock, Mail, User, Phone, ArrowLeft,
  Eye, EyeOff, ShieldCheck, Activity,
  CheckCircle2, AlertCircle, Loader2
} from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

/* ─────────────────────────── helpers ─────────────────────────── */
const SuccessBanner = ({ msg }) => (
  <div className="auth-banner auth-banner--success">
    <CheckCircle2 size={16} />
    {msg}
  </div>
);

const ErrorBanner = ({ msg }) => (
  <div className="auth-banner auth-banner--error">
    <AlertCircle size={16} />
    {msg}
  </div>
);

/* ─────────────────────────── LOGIN FORM ─────────────────────────── */
function LoginForm({ onSwitch }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!email) errs.email = 'Email is required';
    if (!password) errs.password = 'Password is required';
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setFormErrors({});
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) {
        const userRole = (data.role || 'ADMIN').toUpperCase();
        localStorage.setItem('jwtToken', data.token);
        localStorage.setItem('token', data.token);
        localStorage.setItem('role', userRole);
        sessionStorage.setItem('role', userRole);
        sessionStorage.setItem('adminId', data.adminId);
        sessionStorage.setItem('adminName', data.adminName || 'Admin');
        sessionStorage.setItem('adminEmail', data.adminEmail || email);
        sessionStorage.setItem('patientIdEditEnabled', data.patientIdEditEnabled ? 'true' : 'false');
        setSuccess('Login successful! Redirecting…');
        setTimeout(() => navigate('/admin', { replace: true }), 800);
      } else {
        setError(data.message || 'Invalid credentials');
      }
    } catch {
      setError('Could not connect to the server. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleLogin} noValidate>
      <div className="auth-form__header">
        <div className="auth-avatar">
          <img src="/new_logo.jpg" alt="Hospital Logo" />
        </div>
        <h2>Admission (Admin) Login</h2>
        <p>Sign in to manage hospital admissions</p>
      </div>

      {error && <ErrorBanner msg={error} />}
      {success && <SuccessBanner msg={success} />}

      {/* Email */}
      <div className="form-group">
        <label htmlFor="login-email">Email Address</label>
        <div className="input-wrapper">
          <Mail className="input-icon" size={17} />
          <input
            id="login-email"
            type="email"
            placeholder="Enter your email address"
            value={email}
            onChange={e => { setEmail(e.target.value); setFormErrors(p => ({ ...p, email: null })); }}
            className={formErrors.email ? 'input--error' : ''}
          />
        </div>
        {formErrors.email && <span className="field-error">{formErrors.email}</span>}
      </div>

      {/* Password */}
      <div className="form-group">
        <label htmlFor="login-password">Password</label>
        <div className="input-wrapper">
          <Lock className="input-icon" size={17} />
          <input
            id="login-password"
            type={showPw ? 'text' : 'password'}
            placeholder="Enter your password"
            value={password}
            onChange={e => { setPassword(e.target.value); setFormErrors(p => ({ ...p, password: null })); }}
            style={{ paddingRight: '3.25rem' }}
            className={formErrors.password ? 'input--error' : ''}
          />
          <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)}>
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
        <a href="#" className="forgot-link">Forgot password?</a>
      </div>

      <button type="submit" className="btn-submit" >
        {loading ? <><Loader2 size={18} className="spin" /> Signing In…</> : 'Sign In'}
      </button>

      <p className="switch-hint">
        New admin candidate?{' '}
        <button type="button" className="switch-btn" onClick={() => onSwitch('register')}>
          Register here
        </button>
      </p>
    </form>
  );
}

/* ─────────────────────────── REGISTER FORM ─────────────────────────── */
function RegisterForm({ onSwitch }) {
  const [showPw, setShowPw] = useState(false);
  const [showCPw, setShowCPw] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [formErrors, setFormErrors] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const set = (field) => (e) => {
    setFormData(p => ({ ...p, [field]: e.target.value }));
    setFormErrors(p => ({ ...p, [field]: null }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.name) errs.name = 'Full name is required';
    if (!formData.email) errs.email = 'Email is required';
    if (!formData.password) errs.password = 'Password is required';
    if (formData.password && formData.password !== formData.confirmPassword)
      errs.confirmPassword = 'Passwords do not match';
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setFormErrors({});
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: formData.name, email: formData.email, phone: formData.phone, password: formData.password })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Registration successful! Redirecting to login…');
        setTimeout(() => onSwitch('login'), 1600);
      } else {
        setError(data.message || 'Registration failed');
      }
    } catch {
      setError('Could not connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleRegister} noValidate>
      <div className="auth-form__header">
        <div className="auth-avatar">
          <img src="/new_logo.jpg" alt="Hospital Logo" />
        </div>
        <h2>Create Account</h2>
        <p>Register as a new hospital administrator</p>
      </div>

      {error && <ErrorBanner msg={error} />}
      {success && <SuccessBanner msg={success} />}

      <div className="form-row-2">
        {/* Full Name */}
        <div className="form-group">
          <label htmlFor="reg-name">Full Name</label>
          <div className="input-wrapper">
            <User className="input-icon" size={17} />
            <input id="reg-name" type="text" placeholder="Enter full name"
              value={formData.name} onChange={set('name')}
              className={formErrors.name ? 'input--error' : ''} />
          </div>
          {formErrors.name && <span className="field-error">{formErrors.name}</span>}
        </div>

        {/* Phone */}
        <div className="form-group">
          <label htmlFor="reg-phone">Phone Number</label>
          <div className="input-wrapper">
            <Phone className="input-icon" size={17} />
            <input id="reg-phone" type="tel" placeholder="Enter phone number"
              value={formData.phone} onChange={set('phone')} />
          </div>
        </div>
      </div>

      {/* Email */}
      <div className="form-group">
        <label htmlFor="reg-email">Email Address</label>
        <div className="input-wrapper">
          <Mail className="input-icon" size={17} />
          <input id="reg-email" type="email" placeholder="Enter email address"
            value={formData.email} onChange={set('email')}
            className={formErrors.email ? 'input--error' : ''} />
        </div>
        {formErrors.email && <span className="field-error">{formErrors.email}</span>}
      </div>

      <div className="form-row-2">
        {/* Password */}
        <div className="form-group">
          <label htmlFor="reg-pw">Password</label>
          <div className="input-wrapper">
            <Lock className="input-icon" size={17} />
            <input id="reg-pw" type={showPw ? 'text' : 'password'} placeholder="Create password"
              value={formData.password} onChange={set('password')}
              style={{ paddingRight: '3.25rem' }}
              className={formErrors.password ? 'input--error' : ''} />
            <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)}>
              {showPw ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          </div>
          {formErrors.password && <span className="field-error">{formErrors.password}</span>}
        </div>

        {/* Confirm Password */}
        <div className="form-group">
          <label htmlFor="reg-cpw">Confirm Password</label>
          <div className="input-wrapper">
            <Lock className="input-icon" size={17} />
            <input id="reg-cpw" type={showCPw ? 'text' : 'password'} placeholder="Repeat password"
              value={formData.confirmPassword} onChange={set('confirmPassword')}
              style={{ paddingRight: '3.25rem' }}
              className={formErrors.confirmPassword ? 'input--error' : ''} />
            <button type="button" className="pw-toggle" onClick={() => setShowCPw(v => !v)}>
              {showCPw ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          </div>
          {formErrors.confirmPassword && <span className="field-error">{formErrors.confirmPassword}</span>}
        </div>
      </div>

      <button type="submit" className="btn-submit" >
        {loading ? <><Loader2 size={18} className="spin" /> Registering…</> : 'Create Account'}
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

/* ─────────────────────────── MAIN PAGE ─────────────────────────── */
const LoginPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const initialTab = location.state?.tab || 'login';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [animating, setAnimating] = useState(false);

  const switchTab = (tab) => {
    if (tab === activeTab || animating) return;
    setAnimating(true);
    setTimeout(() => {
      setActiveTab(tab);
      setAnimating(false);
    }, 220);
  };

  // Features shown on the left branding panel
  const features = [
    { icon: '🏥', label: 'Patient Admissions', desc: 'Streamline every step of the admission process.' },
    { icon: '📋', label: 'Record Management', desc: 'Secure, organized patient health records.' },
    { icon: '🔒', label: 'Role-Based Access', desc: 'Fine-grained permissions for every staff role.' },
    { icon: '📊', label: 'Analytics Dashboard', desc: 'Live insights for better hospital decisions.' },
  ];

  return (
    <div className="auth-page theme-admin">
      {/* Back button */}
      <button type="button" className="back-link" onClick={() => navigate('/')}>
        <ArrowLeft size={18} /> Back to Home
      </button>

      <div className="auth-layout">
        {/* ── Left Branding Panel ── */}
        <aside className="auth-brand">
          <div className="brand-inner">
            <div className="brand-logo">
              <Activity size={28} />
              <span>GOVT HOSPITAL</span>
            </div>
            <h1>Hospital Management System</h1>
            <p className="brand-sub">Virudhachalam · Trusted Healthcare Since 1952</p>

            <ul className="brand-features">
              {features.map(f => (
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
              Secured &amp; ISO Certified Portal
            </div>
          </div>
          {/* decorative blobs */}
          <div className="blob blob-1" />
          <div className="blob blob-2" />
        </aside>

        {/* ── Right Auth Panel ── */}
        <main className="auth-panel">
          {/* Tab switcher */}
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

          {/* Form area */}
          <div className={`auth-card ${animating ? 'auth-card--exit' : 'auth-card--enter'}`}>
            {activeTab === 'login'
              ? <LoginForm onSwitch={switchTab} />
              : <RegisterForm onSwitch={switchTab} />
            }
          </div>
        </main>
      </div>
    </div>
  );
};

export default LoginPage;
