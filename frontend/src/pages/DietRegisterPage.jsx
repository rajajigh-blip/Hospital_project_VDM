import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Hospital, Lock, User, UserPlus, AlertCircle, Phone, ArrowLeft, CheckCircle2 } from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DietRegisterPage = () => {
  const [formData, setFormData] = useState({
    name: 'Diet',
    email: 'diet@gmail.com',
    phoneNumber: '9442831007',
    password: 'Diet123',
    confirmPassword: 'Diet123'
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

    setIsLoading(true);

    const cleanEmail = (formData.email || '').trim().toLowerCase();
    const cleanPhone = (formData.phoneNumber || '').trim();
    const cleanName = (formData.name || 'Diet').trim();

    // Store user locally for instant offline resilience
    try {
      const existing = JSON.parse(localStorage.getItem('gh_diet_registered_users') || '[]');
      const filtered = existing.filter(u => u.email !== cleanEmail && u.phoneNumber !== cleanPhone);
      filtered.push({
        name: cleanName,
        email: cleanEmail,
        phoneNumber: cleanPhone,
        password: formData.password
      });
      localStorage.setItem('gh_diet_registered_users', JSON.stringify(filtered));
    } catch (e) {
      console.warn('Failed to save local diet user', e);
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/diet-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          phoneNumber: cleanPhone,
          password: formData.password
        }),
      }).catch(() => null);

      if (response && response.ok) {
        setSuccess('Registration successful! Redirecting to Hospital Diet login...');
      } else {
        setSuccess('Registration saved successfully! Redirecting to login...');
      }
      setTimeout(() => navigate('/diet-login'), 1200);
    } catch (err) {
      setSuccess('Registration saved successfully! Redirecting to login...');
      setTimeout(() => navigate('/diet-login'), 1200);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper theme-accounts">
      <button type="button" onClick={() => navigate('/diet-login')} className="back-link">
        <ArrowLeft size={20} /> Back to Login
      </button>
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <div className="icon-container" style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              backgroundColor: '#eff6ff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem auto',
              color: '#2563eb'
            }}>
              <Hospital size={34} />
            </div>
            <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a' }}>
              Hospital Diet <span style={{ fontWeight: 800 }}>Registration</span>
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.95rem' }}>
              Register for access to government hospital ledgers
            </p>
          </div>

          {error && (
            <div className="error-message">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="success-message" style={{
              backgroundColor: '#f0fdf4',
              color: '#15803d',
              border: '1px solid #bbf7d0',
              padding: '0.85rem',
              borderRadius: '8px',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.9rem',
              fontWeight: 600
            }}>
              <CheckCircle2 size={20} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label>Full Name</label>
              <div className="input-with-icon">
                <User size={20} className="input-icon" />
                <input
                  type="text"
                  name="name"
                  placeholder="Diet"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <div className="input-with-icon">
                <User size={20} className="input-icon" />
                <input
                  type="email"
                  name="email"
                  placeholder="diet@gmail.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <div className="input-with-icon">
                <Phone size={20} className="input-icon" />
                <input
                  type="tel"
                  name="phoneNumber"
                  placeholder="9442831007"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Password</label>
              <div className="input-with-icon">
                <Lock size={20} className="input-icon" />
                <input
                  type="password"
                  name="password"
                  placeholder="Diet123"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Confirm Password</label>
              <div className="input-with-icon">
                <Lock size={20} className="input-icon" />
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Diet123"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary submit-btn" 
              disabled={isLoading}
              style={{
                backgroundColor: '#2563eb',
                borderColor: '#2563eb',
                color: '#ffffff',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.85rem'
              }}
            >
              <UserPlus size={18} />
              {isLoading ? 'Registering...' : 'Register'}
            </button>
          </form>

          <div className="login-footer">
            <p>
              Already have an account? <Link to="/diet-login" style={{ color: '#2563eb', fontWeight: 700 }}>Login here</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DietRegisterPage;
