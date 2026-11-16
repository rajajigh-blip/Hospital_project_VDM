import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Lock, ArrowLeft, Eye, EyeOff, User,
  X, CheckCircle2, AlertCircle, Loader2, UserPlus, ChevronDown, Phone, Briefcase
} from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

/* ─── Register Modal ─── */
function RegisterModal({ onClose }) {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    role: 'CLERK',
    name: '',
    section: '',
    email: '',
    phone: ''
  });
  const [showPw, setShowPw] = useState(false);
  const [showCPw, setShowCPw] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const overlayRef = useRef(null);

  // Close on backdrop click
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };

  // Close on Escape key
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (field) => (e) => {
    setFormData(p => ({ ...p, [field]: e.target.value }));
    setFieldErrors(p => ({ ...p, [field]: null }));
    setError('');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.username.trim()) errs.username = 'Username is required';
    if (!formData.password) errs.password = 'Password is required';
    if (formData.password && formData.password !== formData.confirmPassword)
      errs.confirmPassword = 'Passwords do not match';
    if (!formData.email.trim()) errs.email = 'Email is required';
    if (!formData.phone.trim()) errs.phone = 'Phone is required';

    if (Object.keys(errs).length) { setFieldErrors(errs); return; }

    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/letters/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.username.trim(),
          password: formData.password,
          role: formData.role,
          name: formData.name.trim(),
          section: formData.section.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(`User "${data.username}" registered successfully!`);
        setTimeout(onClose, 2000);
      } else {
        setError(data.message || 'Registration failed');
      }
    } catch {
      setError('Could not connect to the server. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={handleOverlayClick}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-icon">
            <UserPlus size={22} color="var(--theme-color)" />
          </div>
          <div>
            <h3 id="modal-title">Letter Register</h3>
            <p>Register a new Letters department user</p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleRegister} noValidate>
          {error && (
            <div className="modal-banner modal-banner--error">
              <AlertCircle size={15} /> {error}
            </div>
          )}
          {success && (
            <div className="modal-banner modal-banner--success">
              <CheckCircle2 size={15} /> {success}
            </div>
          )}

          {/* Quick Tip about Common Login */}
          <div style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '6px',
            padding: '0.5rem 0.75rem',
            fontSize: '0.8rem',
            color: '#15803d',
            marginBottom: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}>
            <span>💡 <strong>Common Login:</strong> User: <code>letter@gmail.com</code> | Pass: <code>letter</code></span>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#16a34a',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                padding: '2px 8px',
                fontSize: '0.72rem',
                cursor: 'pointer',
                fontWeight: '600',
                whiteSpace: 'nowrap'
              }}
            >
              Go to Login
            </button>
          </div>

          {/* Username */}
          <div className="form-group">
            <label htmlFor="reg-username">Username</label>
            <div className="input-wrapper">
              <User className="input-icon" size={16} />
              <input
                id="reg-username"
                type="text"
                placeholder="e.g., os_user, clerk2"
                value={formData.username}
                onChange={set('username')}
                className={fieldErrors.username ? 'input--error' : ''}
                autoFocus
              />
            </div>
            {fieldErrors.username && <span className="field-error">{fieldErrors.username}</span>}
          </div>

          {/* Role — organized by Letter Workflow */}
          <div className="form-group">
            <label htmlFor="reg-role">Role / Department</label>
            <div className="input-wrapper">
              <ChevronDown className="input-icon" size={16} style={{ left: 'auto', right: '1rem', pointerEvents: 'none' }} />
              <select
                id="reg-role"
                value={formData.role}
                onChange={set('role')}
                style={{ paddingLeft: '1rem', paddingRight: '2.5rem', appearance: 'none' }}
              >
                {/* Step 1 — Entry */}
                <optgroup label="📥 Step 1 · Beginning Employee">
                  <option value="CLERK">Clerk – Letter Entry (Beginning Employee)</option>
                </optgroup>

                {/* Step 2 — Received by OS */}
                <optgroup label="📬 Step 2 · Received">
                  <option value="OS">OS – Received (Office Superintendent)</option>
                </optgroup>

                {/* Step 3 — Reply Assistants */}
                <optgroup label="✏️ Step 3 · Reply Assistants">
                  <option value="ASSISTANT_A1">Reply Assistant A1</option>
                  <option value="ASSISTANT_A2">Reply Assistant A2</option>
                  <option value="ASSISTANT_A3">Reply Assistant A3</option>
                </optgroup>

                {/* Step 4 — OS receives the reply letter */}
                <optgroup label="📩 Step 4 · Received Reply Letter">
                  <option value="OS_REPLY">OS – Received Reply Letter</option>
                </optgroup>

                {/* Step 5 — MO Approves */}
                <optgroup label="✅ Step 5 · Approver">
                  <option value="MO">MO – Approver (Medical Officer)</option>
                </optgroup>

                {/* Step 6 — Forward to Gmail */}
                <optgroup label="📧 Step 6 · Forward to Gmail">
                  <option value="FORWARDER">Forwarder – Forward to Gmail Account</option>
                </optgroup>

                {/* Step 7 — Dispatcher */}
                <optgroup label="📦 Step 7 · Dispatcher">
                  <option value="DISPATCHER">Dispatcher – Final Dispatch</option>
                </optgroup>
              </select>
            </div>
            {/* Workflow hint */}
            <div className="workflow-hint">
              <span className="workflow-step">📥 Letter Register</span>
              <span className="workflow-arrow">→</span>
              <span className="workflow-step">📬 OS</span>
              <span className="workflow-arrow">→</span>
              <span className="workflow-step">✏️ Assistant</span>
              <span className="workflow-arrow">→</span>
              <span className="workflow-step">📩 OS</span>
              <span className="workflow-arrow">→</span>
              <span className="workflow-step">✅ MO</span>
              <span className="workflow-arrow">→</span>
              <span className="workflow-step">📧 Gmail</span>
              <span className="workflow-arrow">→</span>
              <span className="workflow-step">📦 Dispatcher</span>
            </div>
          </div>



          {/* Email and Phone in a row */}
          <div className="modal-pw-row">
            <div className="form-group">
              <label htmlFor="reg-email">Email</label>
              <div className="input-wrapper">
                <Mail className="input-icon" size={16} />
                <input
                  id="reg-email"
                  type="email"
                  placeholder="Email Address"
                  value={formData.email}
                  onChange={set('email')}
                  className={fieldErrors.email ? 'input--error' : ''}
                />
              </div>
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="reg-phone">Phone</label>
              <div className="input-wrapper">
                <Phone className="input-icon" size={16} />
                <input
                  id="reg-phone"
                  type="tel"
                  placeholder="Phone Number"
                  value={formData.phone}
                  onChange={set('phone')}
                  className={fieldErrors.phone ? 'input--error' : ''}
                />
              </div>
              {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
            </div>
          </div>

          {/* Passwords side by side */}
          <div className="modal-pw-row">
            <div className="form-group">
              <label htmlFor="reg-pw">Password</label>
              <div className="input-wrapper">
                <Lock className="input-icon" size={16} />
                <input
                  id="reg-pw"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Create password"
                  value={formData.password}
                  onChange={set('password')}
                  style={{ paddingRight: '3rem' }}
                  className={fieldErrors.password ? 'input--error' : ''}
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)}>
                  {showPw ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </div>
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="reg-cpw">Confirm Password</label>
              <div className="input-wrapper">
                <Lock className="input-icon" size={16} />
                <input
                  id="reg-cpw"
                  type={showCPw ? 'text' : 'password'}
                  placeholder="Repeat password"
                  value={formData.confirmPassword}
                  onChange={set('confirmPassword')}
                  style={{ paddingRight: '3rem' }}
                  className={fieldErrors.confirmPassword ? 'input--error' : ''}
                />
                <button type="button" className="pw-toggle" onClick={() => setShowCPw(v => !v)}>
                  {showCPw ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </div>
              {fieldErrors.confirmPassword && <span className="field-error">{fieldErrors.confirmPassword}</span>}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="modal-btn-cancel" onClick={onClose} >
              Cancel
            </button>
            <button type="submit" className="modal-btn-submit" >
              {loading
                ? <><Loader2 size={16} className="spin" /> Registering…</>
                : <><UserPlus size={16} /> Register User</>
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Main Login Page ─── */
const LettersLoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('CLERK');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanUser = username.trim();
    if (!cleanUser) {
      setError('Please enter your Username / User ID / Email');
      return;
    }
    
    if (!password) {
      setError('Please enter your password');
      return;
    }

    const ROLE_STEP_MAP = {
      CLERK: 'STEP1_CLERK',
      OS: 'STEP2_OS',
      ASSISTANT_A1: 'STEP3_ASSISTANT',
      ASSISTANT_A2: 'STEP3_ASSISTANT',
      ASSISTANT_A3: 'STEP3_ASSISTANT',
      OS_REPLY: 'STEP4_OS_REPLY',
      MO: 'STEP5_MO',
      FORWARDER: 'STEP6_GMAIL',
      DISPATCHER: 'STEP7_DISPATCH'
    };
    const chosenStep = ROLE_STEP_MAP[role] || 'STEP1_CLERK';

    // ✅ Always clear old session before attempting a new login
    // Prevents stale token/role from a previous user persisting
    localStorage.removeItem('lettersToken');
    sessionStorage.removeItem('letterRole');
    sessionStorage.removeItem('letterUsername');
    sessionStorage.removeItem('letterActiveStep');
    sessionStorage.removeItem('letterAssistantId');

    const isCommonLogin = 
      (cleanUser.toLowerCase() === 'letter@gmail.com' || cleanUser.toLowerCase() === 'letter') &&
      (password || '').trim().toLowerCase() === 'letter';

    try {
      const response = await fetch(`${API_BASE_URL}/api/letters/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password: password, role: role })
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem('lettersToken', data.token);
        sessionStorage.setItem('letterUsername', data.username || cleanUser);
        const finalRole = data.role || (isCommonLogin ? (role || 'ALL') : role);
        sessionStorage.setItem('letterRole', finalRole);
        sessionStorage.setItem('letterActiveStep', chosenStep);
        if (finalRole.startsWith('ASSISTANT_')) {
          sessionStorage.setItem('letterAssistantId', finalRole);
        }
        setSuccessMsg(`Login successful as ${finalRole}! Redirecting to Letters Dashboard...`);
        setTimeout(() => navigate('/letters-dashboard'), 700);
      } else {
        // Fallback for role-based mock logins if backend API isn't responding
        const FALLBACK_CREDENTIALS = {
          'clerk': { pass: 'clerk123', role: 'CLERK', step: 'STEP1_CLERK' },
          'os': { pass: 'os123', role: role === 'OS_REPLY' ? 'OS_REPLY' : 'OS', step: role === 'OS_REPLY' ? 'STEP4_OS_REPLY' : 'STEP2_OS' },
          'a1': { pass: 'a1123', role: 'ASSISTANT_A1', step: 'STEP3_ASSISTANT' },
          'a2': { pass: 'a2123', role: 'ASSISTANT_A2', step: 'STEP3_ASSISTANT' },
          'a3': { pass: 'a3123', role: 'ASSISTANT_A3', step: 'STEP3_ASSISTANT' },
          'mo': { pass: 'mo123', role: 'MO', step: 'STEP5_MO' },
          'forwarder': { pass: 'forwarder123', role: 'FORWARDER', step: 'STEP6_GMAIL' },
          'dispatcher': { pass: 'dispatcher123', role: 'DISPATCHER', step: 'STEP7_DISPATCH' },
          'letter': { pass: 'letter', role: role || 'ALL', step: chosenStep },
          'letter@gmail.com': { pass: 'letter', role: role || 'ALL', step: chosenStep }
        };

        const found = FALLBACK_CREDENTIALS[cleanUser.toLowerCase()];
        if (found && (password || '').trim().toLowerCase() === found.pass.toLowerCase()) {
          localStorage.setItem('lettersToken', 'letter-jwt-' + found.role);
          sessionStorage.setItem('letterUsername', cleanUser);
          sessionStorage.setItem('letterRole', found.role);
          sessionStorage.setItem('letterActiveStep', found.step);
          if (found.role.startsWith('ASSISTANT_')) {
            sessionStorage.setItem('letterAssistantId', found.role);
          }
          setSuccessMsg(`Verified as ${found.role}! Redirecting...`);
          setTimeout(() => navigate('/letters-dashboard'), 700);
          return;
        }

        setError(data.message || 'Invalid credentials');
      }
    } catch {
      const FALLBACK_CREDENTIALS = {
        'clerk': { pass: 'clerk123', role: 'CLERK', step: 'STEP1_CLERK' },
        'os': { pass: 'os123', role: role === 'OS_REPLY' ? 'OS_REPLY' : 'OS', step: role === 'OS_REPLY' ? 'STEP4_OS_REPLY' : 'STEP2_OS' },
        'a1': { pass: 'a1123', role: 'ASSISTANT_A1', step: 'STEP3_ASSISTANT' },
        'a2': { pass: 'a2123', role: 'ASSISTANT_A2', step: 'STEP3_ASSISTANT' },
        'a3': { pass: 'a3123', role: 'ASSISTANT_A3', step: 'STEP3_ASSISTANT' },
        'mo': { pass: 'mo123', role: 'MO', step: 'STEP5_MO' },
        'forwarder': { pass: 'forwarder123', role: 'FORWARDER', step: 'STEP6_GMAIL' },
        'dispatcher': { pass: 'dispatcher123', role: 'DISPATCHER', step: 'STEP7_DISPATCH' },
        'letter': { pass: 'letter', role: role || 'ALL', step: chosenStep },
        'letter@gmail.com': { pass: 'letter', role: role || 'ALL', step: chosenStep }
      };

      const found = FALLBACK_CREDENTIALS[cleanUser.toLowerCase()];
      if (found && password === found.pass) {
        localStorage.setItem('lettersToken', 'letter-jwt-' + found.role);
        sessionStorage.setItem('letterUsername', cleanUser);
        sessionStorage.setItem('letterRole', found.role);
        sessionStorage.setItem('letterActiveStep', found.step);
        if (found.role.startsWith('ASSISTANT_')) {
          sessionStorage.setItem('letterAssistantId', found.role);
        }
        setSuccessMsg(`Verified as ${found.role}! Redirecting...`);
        setTimeout(() => navigate('/letters-dashboard'), 700);
      } else {
        setError('Could not connect to the server. Is the backend running?');
      }
    }
  };

  const handleQuickFillRole = (rUser, rPass, rRole) => {
    setUsername(rUser);
    setPassword(rPass);
    setRole(rRole);
    setError('');
  };

  return (
    <>
      <div className="login-wrapper theme-admin">
        <button type="button" onClick={() => navigate('/')} className="back-link">
          <ArrowLeft size={20} /> Back to Home
        </button>

        <div className="login-container">
          <div className="login-card">
            <div className="login-header">
              <div className="icon-container" style={{ padding: '0.25rem' }}>
                <Mail size={32} color="var(--theme-color)" />
              </div>
              <h2>Letters Login</h2>
              <p>Sign in to manage hospital letters</p>
            </div>

            {/* Role-Based Access Control (RBAC) Credentials Quick Select */}
            <div style={{
              background: '#f8fafc',
              border: '1.5px solid #cbd5e1',
              borderRadius: '10px',
              padding: '0.85rem 1rem',
              marginBottom: '1.25rem',
              boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
            }}>
              <div style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.86rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>📋 Role / Department Logins (தனித்தனி கடவுச்சொல்):</span>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Click to auto-fill</span>
              </div>

              {/* Grid of Role Buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.4rem', marginBottom: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => handleQuickFillRole('clerk', 'clerk123', 'CLERK')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'CLERK' && username === 'clerk' ? '2px solid #059669' : '1px solid #cbd5e1',
                    background: role === 'CLERK' && username === 'clerk' ? '#ecfdf5' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#065f46' }}>📥 1. Clerk Entry</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>clerk / clerk123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('os', 'os123', 'OS')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'OS' && username === 'os' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: role === 'OS' && username === 'os' ? '#f0f9ff' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#0369a1' }}>📬 2. OS Received</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>os / os123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('a1', 'a1123', 'ASSISTANT_A1')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'ASSISTANT_A1' && username === 'a1' ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    background: role === 'ASSISTANT_A1' && username === 'a1' ? '#eef2ff' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#3730a3' }}>✏️ 3. Assistant A1</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>a1 / a1123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('a2', 'a2123', 'ASSISTANT_A2')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'ASSISTANT_A2' && username === 'a2' ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    background: role === 'ASSISTANT_A2' && username === 'a2' ? '#eef2ff' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#3730a3' }}>✏️ 3. Assistant A2</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>a2 / a2123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('a3', 'a3123', 'ASSISTANT_A3')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'ASSISTANT_A3' && username === 'a3' ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    background: role === 'ASSISTANT_A3' && username === 'a3' ? '#eef2ff' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#3730a3' }}>✏️ 3. Assistant A3</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>a3 / a3123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('os', 'os123', 'OS_REPLY')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'OS_REPLY' && username === 'os' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: role === 'OS_REPLY' && username === 'os' ? '#f0f9ff' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#0369a1' }}>📩 4. OS Reply Review</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>os / os123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('mo', 'mo123', 'MO')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'MO' && username === 'mo' ? '2px solid #b45309' : '1px solid #cbd5e1',
                    background: role === 'MO' && username === 'mo' ? '#fffbeb' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#92400e' }}>✅ 5. MO Approver</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>mo / mo123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('forwarder', 'forwarder123', 'FORWARDER')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'FORWARDER' && username === 'forwarder' ? '2px solid #dc2626' : '1px solid #cbd5e1',
                    background: role === 'FORWARDER' && username === 'forwarder' ? '#fef2f2' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#991b1b' }}>📧 6. Gmail Forward</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>forwarder / forwarder123</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFillRole('dispatcher', 'dispatcher123', 'DISPATCHER')}
                  style={{
                    padding: '6px 8px', borderRadius: '6px', border: role === 'DISPATCHER' && username === 'dispatcher' ? '2px solid #16a34a' : '1px solid #cbd5e1',
                    background: role === 'DISPATCHER' && username === 'dispatcher' ? '#f0fdf4' : '#ffffff',
                    fontSize: '0.74rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column'
                  }}
                >
                  <span style={{ fontWeight: '700', color: '#166534' }}>📦 7. Dispatcher</span>
                  <span style={{ color: '#64748b', fontSize: '0.68rem' }}>dispatcher / dispatcher123</span>
                </button>
              </div>

              {/* Universal Common Login Option */}
              <div style={{
                background: '#f0fdf4',
                border: '1px solid #86efac',
                borderRadius: '6px',
                padding: '0.5rem 0.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.8rem',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}>
                <div>
                  <span style={{ fontWeight: '700', color: '#15803d' }}>🌐 Universal All-Access:</span>{' '}
                  <code style={{ fontWeight: '700', color: '#166534' }}>letter@gmail.com</code> / <code style={{ fontWeight: '700', color: '#166534' }}>letter</code>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickFillRole('letter@gmail.com', 'letter', 'ALL')}
                  style={{
                    background: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '3px 8px',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    fontWeight: '700'
                  }}
                >
                  Fill All Access
                </button>
              </div>
            </div>

            <form onSubmit={handleLogin} className="login-form" noValidate>
              {error && <div className="error-message"><AlertCircle size={16} /> {error}</div>}
              {successMsg && (
                <div style={{ backgroundColor: '#e6fffa', color: '#00a389', padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid #b2f5ea', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', marginBottom: '1rem' }}>
                  <CheckCircle2 size={16} /> {successMsg}
                </div>
              )}

              {/* Role / Department Selection */}
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label htmlFor="login-role" style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Role / Department
                </label>
                <div className="input-wrapper" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <ChevronDown className="input-icon" size={16} style={{ left: 'auto', right: '1rem', pointerEvents: 'none' }} />
                  <select
                    id="login-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.65rem 2.5rem 0.65rem 1rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.92rem',
                      backgroundColor: '#ffffff',
                      appearance: 'none',
                      outline: 'none',
                      color: '#0f172a',
                      fontWeight: '500'
                    }}
                  >
                    {/* All Access Option */}
                    <option value="ALL">🌐 Administrator – All Access (முழு 7 நிலைகள்)</option>

                    {/* Step 1 — Entry */}
                    <optgroup label="📥 Step 1 · Beginning Employee">
                      <option value="CLERK">Clerk – Letter Entry (Beginning Employee)</option>
                    </optgroup>

                    {/* Step 2 — Received by OS */}
                    <optgroup label="📬 Step 2 · Received">
                      <option value="OS">OS – Received (Office Superintendent)</option>
                    </optgroup>

                    {/* Step 3 — Reply Assistants */}
                    <optgroup label="✏️ Step 3 · Reply Assistants">
                      <option value="ASSISTANT_A1">Reply Assistant A1</option>
                      <option value="ASSISTANT_A2">Reply Assistant A2</option>
                      <option value="ASSISTANT_A3">Reply Assistant A3</option>
                    </optgroup>

                    {/* Step 4 — OS receives the reply letter */}
                    <optgroup label="📩 Step 4 · Received Reply Letter">
                      <option value="OS_REPLY">OS – Received Reply Letter</option>
                    </optgroup>

                    {/* Step 5 — MO Approves */}
                    <optgroup label="✅ Step 5 · Approver">
                      <option value="MO">MO – Approver (Medical Officer)</option>
                    </optgroup>

                    {/* Step 6 — Forward to Gmail */}
                    <optgroup label="📧 Step 6 · Forward to Gmail">
                      <option value="FORWARDER">Forwarder – Forward to Gmail Account</option>
                    </optgroup>

                    {/* Step 7 — Dispatcher */}
                    <optgroup label="📦 Step 7 · Dispatcher">
                      <option value="DISPATCHER">Dispatcher – Final Dispatch</option>
                    </optgroup>
                  </select>
                </div>
                {/* Workflow hint sequence badges */}
                <div className="workflow-hint" style={{ marginTop: '0.55rem' }}>
                  <span className={`workflow-step ${role === 'CLERK' ? 'active-step' : ''}`} style={role === 'CLERK' ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    📥 Letter Register
                  </span>
                  <span className="workflow-arrow">→</span>
                  <span className={`workflow-step ${role === 'OS' ? 'active-step' : ''}`} style={role === 'OS' ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    📬 OS
                  </span>
                  <span className="workflow-arrow">→</span>
                  <span className={`workflow-step ${role.startsWith('ASSISTANT') ? 'active-step' : ''}`} style={role.startsWith('ASSISTANT') ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    ✏️ Assistant
                  </span>
                  <span className="workflow-arrow">→</span>
                  <span className={`workflow-step ${role === 'OS_REPLY' ? 'active-step' : ''}`} style={role === 'OS_REPLY' ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    📩 OS
                  </span>
                  <span className="workflow-arrow">→</span>
                  <span className={`workflow-step ${role === 'MO' ? 'active-step' : ''}`} style={role === 'MO' ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    ✅ MO
                  </span>
                  <span className="workflow-arrow">→</span>
                  <span className={`workflow-step ${role === 'FORWARDER' ? 'active-step' : ''}`} style={role === 'FORWARDER' ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    📧 Gmail
                  </span>
                  <span className="workflow-arrow">→</span>
                  <span className={`workflow-step ${role === 'DISPATCHER' ? 'active-step' : ''}`} style={role === 'DISPATCHER' ? { background: '#059669', color: '#fff', fontWeight: 700 } : {}}>
                    📦 Dispatcher
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label>Username / Email</label>
                <div className="input-wrapper">
                  <User className="input-icon" size={18} />
                  <input
                    type="text"
                    placeholder="e.g., letter@gmail.com or username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Password</label>
                <div className="input-wrapper">
                  <Lock className="input-icon" size={18} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password (e.g., letter)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button type="button" className="pw-toggle" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-block">
                Sign In
              </button>
            </form>

            <div className="login-footer">
              <p>
                <button
                  id="letters-register-btn"
                  type="button"
                  onClick={() => setShowRegisterModal(true)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--theme-color)', fontWeight: '700',
                    fontSize: '0.9rem', fontFamily: 'inherit', padding: '0.5rem',
                    textDecoration: 'underline', transition: 'color 0.2s'
                  }}
                >
                  Registration Link
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      {showRegisterModal && (
        <RegisterModal onClose={() => setShowRegisterModal(false)} />
      )}
    </>
  );
};

export default LettersLoginPage;
