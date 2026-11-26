import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock, User, Phone, Mail, ArrowLeft,
  Eye, EyeOff, ShieldCheck, Activity,
  CheckCircle2, AlertCircle, Loader2, Library
} from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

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

/* ─────────────────────────── LOGIN FORM ─────────────────────────── */
function LoginForm({ onSwitch }) {
  const [username, setUsername] = useState('');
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
    if (!username) errs.username = 'பயனர் பெயர் தேவை / Username is required';
    if (!password) errs.password = 'கடவுச்சொல் தேவை / Password is required';
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setFormErrors({});
    setError('');
    setLoading(true);

    // Temporary Testing Admin Login (Strict Case-Sensitive: Username "Admin", Password "Admin" or Admin-updated password)
    const activeAdminPassword = localStorage.getItem('recordRoomAdminPassword') || 'Admin';
    if (username === 'Admin' && password === activeAdminPassword) {
      localStorage.setItem('recordRoomToken', 'rr-admin-testing-session');
      localStorage.setItem('recordRoomUsername', 'Admin');
      localStorage.setItem('recordRoomRole', 'ADMIN');
      localStorage.setItem('recordRoomName', 'Admin');
      setSuccess('Admin உள்நுழைவு வெற்றிகரமாக முடிந்தது! / Admin Login successful!');
      setLoading(false);
      setTimeout(() => navigate('/record-room-dashboard'), 700);
      return;
    }

    if (username.toLowerCase() === 'admin') {
      setError('தவறான பயனர் பெயர் அல்லது கடவுச்சொல் (Case-sensitive: Admin / Admin) / Invalid credentials — Username & Password are case-sensitive.');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      
      let data = null;
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      }

      if (res.ok && data && data.success) {
        localStorage.setItem('recordRoomToken', data.token);
        localStorage.setItem('recordRoomUsername', data.username);
        localStorage.setItem('recordRoomRole', data.role);
        localStorage.setItem('recordRoomName', data.name);
        setSuccess('உள்நுழைவு வெற்றிகரமாக முடிந்தது! / Login successful!');
        setTimeout(() => navigate('/record-room-dashboard'), 1000);
      } else {
        const errorMsg = data && data.message 
          ? data.message 
          : `சேவையகம் பிழையைத் திருப்பியது (Status: ${res.status}) / Server returned status ${res.status}. Check if backend deployment on Render is complete.`;
        setError(errorMsg);
      }
    } catch (err) {
      setError('சேவையகத்துடன் இணைக்க முடியவில்லை / Could not connect to server. Check if backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleLogin} noValidate>
      <div className="auth-form__header">
        <div className="auth-avatar">
          <Library size={32} style={{ color: 'var(--theme-color)' }} />
        </div>
        <h2>Record Room Login</h2>
        <p>பதிவறை மேலாண்மை மென்பொருள் / Record Room Portal</p>
      </div>

      {error && <ErrorBanner msg={error} />}
      {success && <SuccessBanner msg={success} />}

      {/* Username */}
      <div className="form-group">
        <label htmlFor="login-username">பயனர் பெயர் / Username</label>
        <div className="input-wrapper">
          <User className="input-icon" size={17} />
          <input
            id="login-username"
            type="text"
            placeholder="Enter username"
            value={username}
            onChange={e => { setUsername(e.target.value); setFormErrors(p => ({ ...p, username: null })); }}
            className={formErrors.username ? 'input--error' : ''}
          />
        </div>
        {formErrors.username && <span className="field-error">{formErrors.username}</span>}
      </div>

      {/* Password */}
      <div className="form-group">
        <label htmlFor="login-password">கடவுச்சொல் / Password</label>
        <div className="input-wrapper">
          <Lock className="input-icon" size={17} />
          <input
            id="login-password"
            type={showPw ? 'text' : 'password'}
            placeholder="Enter password"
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

      <button type="submit" className="btn-submit" >
        {loading ? <><Loader2 size={18} className="spin" /> Signing In…</> : 'Sign In'}
      </button>

      <p className="switch-hint">
        New staff registration?{' '}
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
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    phone: '',
    email: '',
    role: 'USER',
    password: '',
    confirmPassword: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
    setFormErrors(prev => ({ ...prev, [field]: null }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.name) errs.name = 'பெயர் தேவை / Name is required';
    if (!formData.username) errs.username = 'பயனர் பெயர் தேவை / Username is required';
    if (!formData.phone) errs.phone = 'கைபேசி எண் தேவை / Phone is required';
    if (!formData.email) errs.email = 'மின்னஞ்சல் தேவை / Email is required';
    if (!formData.password) errs.password = 'கடவுச்சொல் தேவை / Password is required';
    if (formData.password !== formData.confirmPassword) {
      errs.confirmPassword = 'கடவுச்சொற்கள் பொருந்தவில்லை / Passwords do not match';
    }

    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setFormErrors({});
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          username: formData.username,
          phone: formData.phone,
          email: formData.email,
          role: formData.role,
          password: formData.password
        })
      });
      
      let data = null;
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      }

      if (res.ok && data && data.success) {
        setSuccess('பதிவு வெற்றிகரமாக முடிந்தது! உள்நுழையவும். / Registration successful!');
        setTimeout(() => onSwitch('login'), 1500);
      } else {
        const errorMsg = data && data.message 
          ? data.message 
          : `சேவையகம் பிழையைத் திருப்பியது (Status: ${res.status}) / Server returned status ${res.status}. Check if backend deployment on Render is complete.`;
        setError(errorMsg);
      }
    } catch (err) {
      setError('சேவையகத்துடன் இணைக்க முடியவில்லை / Could not connect to server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleRegister} noValidate>
      <div className="auth-form__header">
        <h2>Create Staff Account</h2>
        <p>பதிவறை பணியாளர் பதிவு / New Record Room Staff Registration</p>
      </div>

      {error && <ErrorBanner msg={error} />}
      {success && <SuccessBanner msg={success} />}

      <div className="form-row">
        {/* Full Name */}
        <div className="form-group">
          <label htmlFor="reg-name">முழு பெயர் / Full Name</label>
          <div className="input-wrapper">
            <User className="input-icon" size={17} />
            <input id="reg-name" type="text" placeholder="John Doe"
              value={formData.name} onChange={set('name')}
              className={formErrors.name ? 'input--error' : ''} />
          </div>
          {formErrors.name && <span className="field-error">{formErrors.name}</span>}
        </div>

        {/* Username */}
        <div className="form-group">
          <label htmlFor="reg-username">பயனர் பெயர் / Username</label>
          <div className="input-wrapper">
            <User className="input-icon" size={17} />
            <input id="reg-username" type="text" placeholder="johndoe12"
              value={formData.username} onChange={set('username')}
              className={formErrors.username ? 'input--error' : ''} />
          </div>
          {formErrors.username && <span className="field-error">{formErrors.username}</span>}
        </div>
      </div>

      <div className="form-row">
        {/* Phone */}
        <div className="form-group">
          <label htmlFor="reg-phone">கைபேசி எண் / Phone Number</label>
          <div className="input-wrapper">
            <Phone className="input-icon" size={17} />
            <input id="reg-phone" type="tel" placeholder="10-digit number"
              value={formData.phone} onChange={set('phone')}
              className={formErrors.phone ? 'input--error' : ''} />
          </div>
          {formErrors.phone && <span className="field-error">{formErrors.phone}</span>}
        </div>

        {/* Email */}
        <div className="form-group">
          <label htmlFor="reg-email">மின்னஞ்சல் முகவரி / Email Address</label>
          <div className="input-wrapper">
            <Mail className="input-icon" size={17} />
            <input id="reg-email" type="email" placeholder="name@hospital.gov"
              value={formData.email} onChange={set('email')}
              className={formErrors.email ? 'input--error' : ''} />
          </div>
          {formErrors.email && <span className="field-error">{formErrors.email}</span>}
        </div>
      </div>

      {/* Role Selection */}
      <div className="form-group">
        <label htmlFor="reg-role">பணி நிலை / Staff Role</label>
        <div className="input-wrapper">
          <select id="reg-role" value={formData.role} onChange={set('role')} style={{ paddingLeft: '2.5rem' }}>
            <option value="USER">Record Maintenance User (பதிவேடு பராமரிப்பாளர்)</option>
            <option value="ADMIN">Administrator (பதிவறை நிர்வாகி)</option>
          </select>
        </div>
      </div>

      <div className="form-row">
        {/* Password */}
        <div className="form-group">
          <label htmlFor="reg-pw">கடவுச்சொல் / Password</label>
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
          <label htmlFor="reg-cpw">கடவுச்சொல்லை உறுதிசெய் / Confirm Password</label>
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
const RecordRoomLoginPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('login');
  const [animating, setAnimating] = useState(false);

  const switchTab = (tab) => {
    if (tab === activeTab || animating) return;
    setAnimating(true);
    setTimeout(() => {
      setActiveTab(tab);
      setAnimating(false);
    }, 220);
  };

  const features = [
    { icon: '📂', label: '60+ Registers Master', desc: 'Pre-defined registers catalog including OP, IP, and Stock books.' },
    { icon: '🗺️', label: 'Interactive Almirah Grid', desc: 'Visual 3x4 storage cupboards layout (A1-C4) with status mapping.' },
    { icon: '🔄', label: 'Movement & Issue tracking', desc: 'Track borrowings, borrower history, and expected return details.' },
    { icon: '🔐', label: 'Compliance & Audit Trails', desc: 'Chronological activity logs and gap-free record period validation.' },
  ];

  return (
    <div className="auth-page theme-record-room">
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
              <span>GH VIRUDHACHALAM</span>
            </div>
            <h1>Digital Record Room</h1>
            <p className="brand-sub">பதிவறை மேலாண்மை மென்பொருள் · GH Virudhachalam</p>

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
              Secured Record Archival Portal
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

export default RecordRoomLoginPage;
