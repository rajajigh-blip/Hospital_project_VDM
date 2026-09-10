import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Receipt, 
  Lock, 
  User, 
  KeyRound, 
  AlertCircle, 
  CheckCircle2, 
  ArrowLeft
} from 'lucide-react';
import './PettyCashLoginPage.css';

const PettyCashPasswordResetPage = () => {
  const [identifier, setIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleReset = (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      return setError('Passwords do not match');
    }

    if (newPassword.length < 4) {
      return setError('Password must be at least 4 characters');
    }

    setIsLoading(true);

    // Update password in local registered users store
    const localUsers = JSON.parse(localStorage.getItem('petty_cash_registered_users') || '[]');
    const cleanId = (identifier || '').trim().toLowerCase();
    const updatedUsers = localUsers.map(u => {
      if (
        (u.identifier && u.identifier.toLowerCase() === cleanId) ||
        (u.email && u.email.toLowerCase() === cleanId) ||
        (u.phoneNumber && u.phoneNumber === cleanId) ||
        (u.employeeCode && u.employeeCode.toLowerCase() === cleanId)
      ) {
        return { ...u, password: newPassword };
      }
      return u;
    });
    localStorage.setItem('petty_cash_registered_users', JSON.stringify(updatedUsers));

    setTimeout(() => {
      setIsLoading(false);
      setSuccess('Password updated successfully! Redirecting to login...');
      setTimeout(() => navigate('/petty-cash-login'), 1800);
    }, 500);
  };

  return (
    <div className="petty-login-wrapper">
      <div className="petty-login-top-bar">
        <button type="button" onClick={() => navigate('/petty-cash-login')} className="petty-back-btn">
          <ArrowLeft size={18} /> Back to Login
        </button>
      </div>

      <div className="petty-login-container">
        <div className="petty-login-card">
          
          <div className="petty-ribbon-badge-wrap">
            <div className="petty-ribbon-badge" style={{ backgroundColor: '#eff6ff', color: '#2563eb', borderColor: '#dbeafe' }}>
              <KeyRound size={26} strokeWidth={2.2} />
            </div>
          </div>

          <div className="petty-card-divider" />

          <div className="petty-dept-preview-card">
            <div className="petty-dept-icon-box">
              <Receipt size={22} />
            </div>
            <div className="petty-dept-text-box">
              <h3 className="petty-dept-card-title">Password Reset</h3>
              <p className="petty-dept-card-subtitle">Petty Cash User Account</p>
            </div>
          </div>

          {error && (
            <div className="petty-login-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#ecfdf5', color: '#065f46', padding: '12px 14px', borderRadius: '10px', marginBottom: '18px', border: '1px solid #a7f3d0' }}>
              <CheckCircle2 size={20} color="#059669" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleReset} className="petty-login-form">
            <div className="petty-input-group active-identifier">
              <User size={18} className="petty-input-icon" />
              <input
                type="text"
                placeholder="Email or Phone Number"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="petty-input-group password-group">
              <Lock size={18} className="petty-input-icon" />
              <input
                type="password"
                placeholder="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="petty-input-group password-group">
              <Lock size={18} className="petty-input-icon" />
              <input
                type="password"
                placeholder="Confirm New Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button 
              type="submit" 
              className="petty-submit-btn"
              disabled={isLoading}
            >
              {isLoading ? 'Updating...' : (
                <>
                  <KeyRound size={20} /> Update Password
                </>
              )}
            </button>
          </form>

          <div className="petty-login-footer">
            <div className="petty-card-divider" style={{ marginBottom: '16px' }} />
            <p className="petty-register-prompt">
              Remember your password?{' '}
              <Link to="/petty-cash-login" className="petty-register-link" style={{ color: '#2563eb' }}>
                Login here
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
};

export default PettyCashPasswordResetPage;
