import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Package, Lock, User, LogIn, AlertCircle, ArrowLeft } from 'lucide-react';
import './LoginPage.css'; 

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const StockOfficerLoginPage = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const officerParam = new URLSearchParams(location.search).get('officer');
  const officerTitle = officerParam ? `${officerParam} Login` : 'Stock Officer Login';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-officer-access/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        localStorage.setItem('jwtToken', data.token);
        localStorage.setItem('stockOfficerToken', data.token);
        localStorage.setItem('userRole', 'STOCK_OFFICER');
        localStorage.setItem('stockOfficerType', officerParam || data.officerType || 'SO-1');
        localStorage.setItem('stockOfficerName', data.name || data.officerType || 'Stock Officer');
        navigate('/stock-dashboard', { replace: true });
      } else {
        setError(data.message || 'Invalid credentials');
      }
    } catch (err) {
      setError('Failed to connect to the server');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper theme-stock">
      <button type="button" onClick={() => navigate('/')} className="back-link">
        <ArrowLeft size={20} /> Back to Home
      </button>
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <div className="icon-container">
              <Package size={32} />
            </div>
            <h2>{officerTitle}</h2>
            <p>{'Access your assigned stock & bills'}</p>
          </div>

          {error && (
            <div className="error-message">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="input-group">
              <User size={20} className="input-icon" />
              <input
                type="text"
                placeholder={'Email or Phone Number'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div className="input-group">
              <Lock size={20} className="input-icon" />
              <input
                type="password"
                placeholder={'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary btn-block"
              
            >
              {isLoading ? 'Logging in...' : (
                <>
                  <LogIn size={20} /> {'Login'}
                </>
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>{'New officer?'} <Link to="/stock-register">{'Register here'}</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StockOfficerLoginPage;
