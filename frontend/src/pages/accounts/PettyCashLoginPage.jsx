import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Receipt, 
  Lock, 
  User, 
  LogIn, 
  AlertCircle, 
  ArrowLeft, 
  Award,
  KeyRound,
  ShieldCheck
} from 'lucide-react';
import './PettyCashLoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const PettyCashLoginPage = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!password || password.trim() === '') {
      setError('Password is required! (கடவுச்சொல் கட்டாயம் உள்ளிட வேண்டும்).');
      return;
    }

    setIsLoading(true);

    const cleanUser = (identifier || '').trim().toLowerCase();
    const isHigherOfficial = 
      cleanUser.includes('admin') || 
      cleanUser.includes('official') || 
      cleanUser.includes('superintendent') || 
      cleanUser.includes('jao') ||
      cleanUser === 'os';

    const userRole = isHigherOfficial ? 'ADMIN_OFFICIAL' : 'ASSISTANT';
    const displayName = cleanUser.includes('superintendent') || cleanUser === 'os' 
      ? 'Office Superintendent (Verifier)' 
      : (cleanUser.includes('jao') ? 'Junior Accounts Officer (JAO)' 
      : (cleanUser.includes('admin') ? 'Accounts Admin / Higher Official' : (identifier || 'Staff / Assistant')));

    // 1. Check registered users in local storage
    const localUsers = JSON.parse(localStorage.getItem('petty_cash_registered_users') || '[]');
    const matchedUser = localUsers.find(u => 
      (u.identifier && u.identifier.toLowerCase() === cleanUser) ||
      (u.email && u.email.toLowerCase() === cleanUser) ||
      (u.phoneNumber && u.phoneNumber === cleanUser) ||
      (u.employeeCode && u.employeeCode.toLowerCase() === cleanUser)
    );

    if (matchedUser) {
      if (matchedUser.password && matchedUser.password.toLowerCase() === (password || '').trim().toLowerCase()) {
        const dummyToken = `petty_cash_jwt_${btoa(cleanUser)}_${Date.now()}`;
        localStorage.setItem('pettyCashToken', dummyToken);
        localStorage.setItem('pettyCashUser', JSON.stringify({
          name: matchedUser.name,
          role: (matchedUser.designation === 'Superintendent' || matchedUser.designation === 'Accounts Officer') ? 'ADMIN_OFFICIAL' : 'ASSISTANT',
          identifier: matchedUser.identifier
        }));
        navigate('/petty-cash-dashboard', { replace: true });
        return;
      } else {
        setError('Incorrect Password! (தவறான கடவுச்சொல்). Please enter the correct password.');
        setIsLoading(false);
        return;
      }
    }

    // 2. Strict Predefined Hospital / Official Credentials (case-insensitive)
    const lowerPass = (password || '').trim().toLowerCase();
    const isMasterOfficialPass = lowerPass === '123456' || lowerPass === 'admin123' || lowerPass === 'rajaji@132134';
    const isOfficialUser = cleanUser === 'admin' || cleanUser.includes('superintendent') || cleanUser === 'os' || cleanUser.includes('jao');
    const isStaffUser = cleanUser === 'assistant' || cleanUser === 'staff' || cleanUser.includes('sangubalan') || cleanUser === 'manager';

    if (isOfficialUser) {
      if (isMasterOfficialPass) {
        const dummyToken = `petty_cash_jwt_${btoa(cleanUser)}_${Date.now()}`;
        localStorage.setItem('pettyCashToken', dummyToken);
        localStorage.setItem('pettyCashUser', JSON.stringify({
          name: displayName,
          role: 'ADMIN_OFFICIAL',
          identifier: identifier
        }));
        navigate('/petty-cash-dashboard', { replace: true });
        return;
      } else {
        setError('Incorrect Password! (தவறான கடவுச்சொல்). Access denied for Higher Official / Admin.');
        setIsLoading(false);
        return;
      }
    }

    if (isStaffUser) {
      if (password === '123456') {
        const dummyToken = `petty_cash_jwt_${btoa(cleanUser)}_${Date.now()}`;
        localStorage.setItem('pettyCashToken', dummyToken);
        localStorage.setItem('pettyCashUser', JSON.stringify({
          name: displayName,
          role: 'ASSISTANT',
          identifier: identifier
        }));
        navigate('/petty-cash-dashboard', { replace: true });
        return;
      } else {
        setError('Incorrect Password! (தவறான கடவுச்சொல்). Access denied for Assistant / Staff.');
        setIsLoading(false);
        return;
      }
    }

    // 3. Attempt API login via accounts-access endpoint
    try {
      const response = await fetch(`${API_BASE_URL}/api/accounts-access/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json().catch(() => null);

      if (response.ok && data && data.success) {
        localStorage.setItem('pettyCashToken', data.token);
        localStorage.setItem('pettyCashUser', JSON.stringify({
          name: data.name || displayName,
          role: userRole,
          identifier: identifier
        }));
        navigate('/petty-cash-dashboard', { replace: true });
        return;
      }

      setError(data?.message || 'Incorrect Password or User! (தவறான கடவுச்சொல்). Access denied.');
    } catch (err) {
      setError('Incorrect Password! (தவறான கடவுச்சொல்). Please enter a valid password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="petty-login-wrapper">
      <div className="petty-login-top-bar">
        <button type="button" onClick={() => navigate('/departments')} className="petty-back-btn">
          <ArrowLeft size={18} /> Departments
        </button>
      </div>

      <div className="petty-login-container">
        <div className="petty-login-card">
          
          {/* Top Ribbon Badge from Screenshot */}
          <div className="petty-ribbon-badge-wrap">
            <div className="petty-ribbon-badge">
              <Award size={26} strokeWidth={2.2} />
            </div>
          </div>

          <div className="petty-card-divider" />

          {/* Department Item Card matching Screenshot & DepartmentsPage */}
          <div className="petty-dept-preview-card">
            <div className="petty-dept-icon-box">
              <Receipt size={22} />
            </div>
            <div className="petty-dept-text-box">
              <h3 className="petty-dept-card-title">Petty Cash (Due sheet)</h3>
              <p className="petty-dept-card-subtitle">Petty Cash Temporary Advance</p>
            </div>
          </div>

          {error && (
            <div className="petty-login-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleLogin} className="petty-login-form">
            <div className="petty-input-group active-identifier">
              <User size={20} className="petty-input-icon" />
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
              <Lock size={20} className="petty-input-icon" />
              <input
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button 
              type="submit" 
              className="petty-submit-btn"
              disabled={isLoading}
            >
              {isLoading ? 'Logging in...' : (
                <>
                  <LogIn size={20} /> Login
                </>
              )}
            </button>
          </form>

          {/* Registration & Password Management Links */}
          <div className="petty-login-footer">
            <div className="petty-card-divider" style={{ marginBottom: '16px' }} />
            <p className="petty-register-prompt">
              New Assistant?{' '}
              <Link to="/petty-cash-register" className="petty-register-link">
                Register here
              </Link>
            </p>
            <p className="petty-forgot-prompt">
              Forgot password?{' '}
              <Link to="/petty-cash-reset-password" className="petty-forgot-link">
                Reset Password
              </Link>
            </p>
          </div>

          {/* Higher Official / Admin Quick Tip */}
          <div className="petty-admin-hint-box">
            <ShieldCheck size={16} color="#059669" />
            <span>Higher Officials / Admin: Use Superintendent or Admin credentials for approval controls.</span>
          </div>

        </div>
      </div>
    </div>
  );
};

export default PettyCashLoginPage;
