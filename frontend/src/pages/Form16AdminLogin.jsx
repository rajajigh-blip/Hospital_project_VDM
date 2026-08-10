import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, ArrowLeft, Eye, EyeOff, ShieldCheck, Activity, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const Form16AdminLogin = () => {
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
      const res = await fetch(`${API_BASE_URL}/api/form16/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      
      const data = await res.json();

      if (res.ok && data && data.success) {
        localStorage.setItem('form16Token', data.token);
        localStorage.setItem('form16Username', data.username);
        localStorage.setItem('form16Role', data.role);
        localStorage.setItem('form16Name', data.name);
        setSuccess('உள்நுழைவு வெற்றிகரமாக முடிந்தது! / Login successful!');
        setTimeout(() => navigate('/form16/admin'), 1000);
      } else {
        setError(data.message || 'தவறான பயனர் பெயர் அல்லது கடவுச்சொல் / Invalid credentials.');
      }
    } catch (err) {
      setError('சேவையகத்துடன் இணைக்க முடியவில்லை / Could not connect to server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page theme-record-room" style={{ background: '#0f172a' }}>
      <button type="button" className="back-link" onClick={() => navigate('/form16')} style={{ color: '#94a3b8' }}>
        <ArrowLeft size={18} /> Back to Portal
      </button>

      <div className="auth-layout" style={{ maxWidth: '450px', margin: '0 auto', padding: '4rem 1rem' }}>
        <div style={{ background: 'rgba(30, 41, 59, 0.4)', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(15px)' }}>
          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <div className="auth-form__header" style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <div style={{ display: 'inline-flex', width: '50px', height: '50px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '12px', alignItems: 'center', justifyContents: 'center', marginBottom: '1rem', border: '1px solid rgba(59, 130, 246, 0.2)', padding: '10px', marginLeft: 'auto', marginRight: 'auto' }}>
                <ShieldCheck size={28} />
              </div>
              <h2 style={{ fontSize: '1.5rem', color: '#f8fafc', fontWeight: '800' }}>Admin Login</h2>
              <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Form-16 நிர்வாகப் பக்கம் / Form-16 Management Portal</p>
            </div>

            {error && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '10px', color: '#fca5a5', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem', background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)', borderRadius: '10px', color: '#86efac', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                <CheckCircle2 size={16} />
                <span>{success}</span>
              </div>
            )}

            {/* Username */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label htmlFor="login-username" style={{ color: '#cbd5e1', fontSize: '0.88rem', fontWeight: '600' }}>பயனர் பெயர் / Username</label>
              <div className="input-wrapper" style={{ marginTop: '0.35rem', position: 'relative' }}>
                <User className="input-icon" size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  id="login-username"
                  type="text"
                  placeholder="Enter username"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setFormErrors(p => ({ ...p, username: null })); }}
                  style={{ width: '100%', padding: '0.8rem 1rem 0.8rem 2.8rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', color: '#f8fafc', outline: 'none' }}
                  className={formErrors.username ? 'input--error' : ''}
                />
              </div>
              {formErrors.username && <span className="field-error" style={{ color: '#fca5a5', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>{formErrors.username}</span>}
            </div>

            {/* Password */}
            <div className="form-group" style={{ marginBottom: '1.75rem' }}>
              <label htmlFor="login-password" style={{ color: '#cbd5e1', fontSize: '0.88rem', fontWeight: '600' }}>கடவுச்சொல் / Password</label>
              <div className="input-wrapper" style={{ marginTop: '0.35rem', position: 'relative' }}>
                <Lock className="input-icon" size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Enter password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setFormErrors(p => ({ ...p, password: null })); }}
                  style={{ width: '100%', padding: '0.8rem 3rem 0.8rem 2.8rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', color: '#f8fafc', outline: 'none' }}
                  className={formErrors.password ? 'input--error' : ''}
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowPw(!showPw)}
                  style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {formErrors.password && <span className="field-error" style={{ color: '#fca5a5', fontSize: '0.75rem', marginTop: '0.25rem', display: 'block' }}>{formErrors.password}</span>}
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{ width: '100%', padding: '0.8rem', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontSize: '1rem', transition: 'all 0.2s' }}
              onMouseOver={(e) => !loading && (e.target.style.background = '#2563eb')}
              onMouseOut={(e) => !loading && (e.target.style.background = '#3b82f6')}
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : 'Login'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Form16AdminLogin;
