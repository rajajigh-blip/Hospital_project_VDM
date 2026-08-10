import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, ArrowLeft, Eye, EyeOff, ShieldCheck, Activity, CheckCircle2, AlertCircle, Loader2, FileText } from 'lucide-react';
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

const TenderLoginPage = () => {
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

    try {
      const res = await fetch(`${API_BASE_URL}/api/tenders/login`, {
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
        localStorage.setItem('tenderToken', data.token);
        localStorage.setItem('tenderUsername', data.username);
        localStorage.setItem('tenderRole', data.role);
        localStorage.setItem('tenderName', data.name);
        setSuccess('உள்நுழைவு வெற்றிகரமாக முடிந்தது! / Login successful!');
        setTimeout(() => navigate('/tender-dashboard'), 1000);
      } else {
        const errorMsg = data && data.message 
          ? data.message 
          : `தவறான பயனர் பெயர் அல்லது கடவுச்சொல் / Invalid username or password. (Hint: Use tender / tender123)`;
        setError(errorMsg);
      }
    } catch (err) {
      setError('சேவையகத்துடன் இணைக்க முடியவில்லை / Could not connect to server. Check if backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: '📄', label: 'Indent Request Letter', desc: 'Auto-generation of Ward Nurse Indent letters.' },
    { icon: '📨', label: 'Quotation Calls', desc: 'Generates competitive quotation call letters to 5 vendors.' },
    { icon: '📊', label: 'Comparative Statements', desc: 'Automated price comparison grids showing lowest bidder.' },
    { icon: '📝', label: 'Proceedings & Supply Orders', desc: 'One-click generation of proceedings and final supply orders.' }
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
            <h1>Quotation Manager</h1>
            <p className="brand-sub">விலைப்புள்ளி மேலாண்மை மென்பொருள் · GH Virudhachalam</p>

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
              Secured Tender &amp; Quotation Portal
            </div>
          </div>
          {/* decorative blobs */}
          <div className="blob blob-1" />
          <div className="blob blob-2" />
        </aside>

        {/* ── Right Auth Panel ── */}
        <main className="auth-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="auth-card auth-card--enter" style={{ maxWidth: '440px', width: '100%', margin: '0 auto' }}>
            <form className="auth-form" onSubmit={handleLogin} noValidate>
              <div className="auth-form__header">
                <div className="auth-avatar">
                  <FileText size={32} style={{ color: 'var(--theme-color, #1e3a8a)' }} />
                </div>
                <h2>Sign In</h2>
                <p>டயாலிசிஸ் விலைப்புள்ளி மேலாண்மை / Dialysis Quotation Portal</p>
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
                    placeholder="Enter username (tender)"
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
                    placeholder="Enter password (tender123)"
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

              <button type="submit" className="btn-submit" style={{ marginTop: '1.5rem' }}>
                {loading ? <><Loader2 size={18} className="spin" /> Signing In…</> : 'Sign In'}
              </button>

              <div style={{ textAlign: 'center', marginTop: '1.5rem', color: '#64748b', fontSize: '0.85rem' }}>
                Preconfigured single login. Use username <strong>tender</strong> and password <strong>tender123</strong> to enter.
              </div>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
};

export default TenderLoginPage;
