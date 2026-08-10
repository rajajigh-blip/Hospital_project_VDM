import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ClipboardList, Lock, User, LogIn, ArrowLeft } from 'lucide-react';
import './LoginPage.css'; 

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const StockReceivedRegisterPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });

  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-received-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phoneNumber: formData.phoneNumber,
          password: formData.password
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setRegistrationSuccess(true);
        setTimeout(() => {
          navigate('/stock-received-login');
        }, 3000);
      } else {
        setError(data.message || 'Registration failed');
      }
    } catch (err) {
      setError('Failed to connect to the server');
    } finally {
      setIsLoading(false);
    }
  };

  if (registrationSuccess) {
    return (
      <div className="login-wrapper">
        <div className="login-container">
          <div className="login-card" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="icon-container" style={{ margin: '0 auto 1.5rem', backgroundColor: '#e2ffe9', color: '#16a34a' }}>
              <ClipboardList size={32} />
            </div>
            <h2 style={{ color: '#16a34a' }}>Registration Successful!</h2>
            <p style={{ marginTop: '1rem', color: '#64748b' }}>
              Your account has been created and is pending approval from a higher official.
            </p>
            <p style={{ marginTop: '0.5rem', color: '#64748b', fontSize: '0.875rem' }}>
              Redirecting to login page...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="login-wrapper theme-stock">
      <button type="button" onClick={() => navigate('/')} className="back-link">
        <ArrowLeft size={20} /> Back to Home
      </button>
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <div className="icon-container">
              <ClipboardList size={32} />
            </div>
            <h2 style={{ fontSize: '1.2rem', textAlign: 'center', margin: '0.5rem 0' }}>MISCELLANEOUS STOCK RECEIVED / ISSUE REGISTER</h2>
            <p style={{ textAlign: 'center' }}>Create an account to manage stock receiving</p>
          </div>

          {error && (
            <div className="error-message">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="input-group">
              <User size={20} className="input-icon" />
              <input
                type="text"
                name="name"
                placeholder="Full Name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <User size={20} className="input-icon" />
              <input
                type="email"
                name="email"
                placeholder="Email Address"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <User size={20} className="input-icon" />
              <input
                type="text"
                name="phoneNumber"
                placeholder="Phone Number"
                value={formData.phoneNumber}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <Lock size={20} className="input-icon" />
              <input
                type="password"
                name="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <Lock size={20} className="input-icon" />
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm Password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary btn-block"
            >
              {isLoading ? 'Registering...' : (
                <>
                  <LogIn size={20} /> Register
                </>
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>Already have an account? <Link to="/stock-received-login">Login here</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StockReceivedRegisterPage;
