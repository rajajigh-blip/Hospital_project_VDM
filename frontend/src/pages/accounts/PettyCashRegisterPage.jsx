import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Receipt, 
  Lock, 
  User, 
  UserPlus, 
  AlertCircle, 
  CheckCircle2, 
  ArrowLeft, 
  Award,
  Building,
  Briefcase,
  Hash
} from 'lucide-react';
import './PettyCashLoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const PettyCashRegisterPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    employeeCode: '',
    designation: 'Assistant',
    department: 'Printing / Store',
    identifier: '',
    password: '',
    confirmPassword: ''
  });
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match');
    }

    if (formData.password.length < 4) {
      return setError('Password must be at least 4 characters');
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/accounts-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.identifier.includes('@') ? formData.identifier : `${formData.identifier}@hospital.local`,
          phoneNumber: formData.identifier.replace(/\D/g, ''),
          password: formData.password,
          employeeCode: formData.employeeCode,
          designation: formData.designation,
          department: formData.department
        }),
      });

      const data = await response.json().catch(() => null);

      // Save locally as well for immediate access
      const localUsers = JSON.parse(localStorage.getItem('petty_cash_registered_users') || '[]');
      localUsers.push({
        name: formData.name,
        identifier: formData.identifier,
        designation: formData.designation,
        department: formData.department,
        employeeCode: formData.employeeCode,
        password: formData.password
      });
      localStorage.setItem('petty_cash_registered_users', JSON.stringify(localUsers));

      setSuccess('Registration successful! You can now log in to the Petty Cash system.');
      setTimeout(() => navigate('/petty-cash-login'), 2000);
    } catch (err) {
      // Fallback: save to local storage
      const localUsers = JSON.parse(localStorage.getItem('petty_cash_registered_users') || '[]');
      localUsers.push({
        name: formData.name,
        identifier: formData.identifier,
        designation: formData.designation,
        department: formData.department,
        employeeCode: formData.employeeCode,
        password: formData.password
      });
      localStorage.setItem('petty_cash_registered_users', JSON.stringify(localUsers));

      setSuccess('Registration completed! Redirecting to login...');
      setTimeout(() => navigate('/petty-cash-login'), 2000);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="petty-login-wrapper">
      <div className="petty-login-top-bar">
        <button type="button" onClick={() => navigate('/petty-cash-login')} className="petty-back-btn">
          <ArrowLeft size={18} /> Back to Login
        </button>
      </div>

      <div className="petty-login-container">
        <div className="petty-login-card" style={{ maxWidth: '480px' }}>
          
          <div className="petty-ribbon-badge-wrap">
            <div className="petty-ribbon-badge" style={{ backgroundColor: '#ecfdf5', color: '#059669', borderColor: '#d1fae5' }}>
              <UserPlus size={26} strokeWidth={2.2} />
            </div>
          </div>

          <div className="petty-card-divider" />

          <div className="petty-dept-preview-card">
            <div className="petty-dept-icon-box">
              <Receipt size={22} />
            </div>
            <div className="petty-dept-text-box">
              <h3 className="petty-dept-card-title">Petty Cash Registration</h3>
              <p className="petty-dept-card-subtitle">New Assistant / Staff Access Request</p>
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

          <form onSubmit={handleSubmit} className="petty-login-form">
            <div className="petty-input-group" style={{ border: '1px solid #cbd5e1', background: '#ffffff' }}>
              <User size={18} className="petty-input-icon" />
              <input
                type="text"
                name="name"
                placeholder="Full Name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="petty-input-group" style={{ border: '1px solid #cbd5e1', background: '#ffffff' }}>
                <Hash size={18} className="petty-input-icon" />
                <input
                  type="text"
                  name="employeeCode"
                  placeholder="Emp Code (e.g. EMP-1042)"
                  value={formData.employeeCode}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="petty-input-group" style={{ border: '1px solid #cbd5e1', background: '#ffffff' }}>
                <Briefcase size={18} className="petty-input-icon" />
                <select
                  name="designation"
                  value={formData.designation}
                  onChange={handleChange}
                  style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: '#1e293b', fontSize: '0.9rem' }}
                >
                  <option value="Assistant">Assistant</option>
                  <option value="Store Keeper">Store Keeper</option>
                  <option value="Staff">Staff</option>
                  <option value="Accounts Officer">Accounts Officer</option>
                  <option value="Superintendent">Superintendent</option>
                </select>
              </div>
            </div>

            <div className="petty-input-group" style={{ border: '1px solid #cbd5e1', background: '#ffffff' }}>
              <Building size={18} className="petty-input-icon" />
              <select
                name="department"
                value={formData.department}
                onChange={handleChange}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: '#1e293b', fontSize: '0.9rem' }}
              >
                <option value="Printing / Store">Printing / Store</option>
                <option value="General Store">General Store</option>
                <option value="IT / Computer">IT / Computer</option>
                <option value="Accounts Section">Accounts Section</option>
                <option value="Administration">Administration</option>
              </select>
            </div>

            <div className="petty-input-group active-identifier">
              <User size={18} className="petty-input-icon" />
              <input
                type="text"
                name="identifier"
                placeholder="Email or Phone Number"
                value={formData.identifier}
                onChange={handleChange}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="petty-input-group password-group">
                <Lock size={18} className="petty-input-icon" />
                <input
                  type="password"
                  name="password"
                  placeholder="Password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="petty-input-group password-group">
                <Lock size={18} className="petty-input-icon" />
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Confirm Password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="petty-submit-btn"
              disabled={isLoading}
              style={{ backgroundColor: '#059669' }}
            >
              {isLoading ? 'Registering...' : (
                <>
                  <UserPlus size={20} /> Register Account
                </>
              )}
            </button>
          </form>

          <div className="petty-login-footer">
            <div className="petty-card-divider" style={{ marginBottom: '16px' }} />
            <p className="petty-register-prompt">
              Already have an account?{' '}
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

export default PettyCashRegisterPage;
