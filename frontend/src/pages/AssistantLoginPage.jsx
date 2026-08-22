import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Truck, Lock, User, LogIn, AlertCircle, Users, ArrowLeft, FileText, CheckCircle, Stethoscope, Award } from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const ROLE_INFO = {
  RC: { title: 'Record Clerk Login', subtitle: 'Access record verification & file processing queue', icon: FileText },
  A1: { title: 'Bill Assistant-1 (S1) Login', subtitle: 'Access S1 bill scrutiny & payment calculation queue', icon: Users },
  A2: { title: 'Bill Assistant-2 (S2) Login', subtitle: 'Access S2 bill scrutiny & payment calculation queue', icon: Users },
  A3: { title: 'Bill CMCHIS-1 (CMCHIS-1) Login', subtitle: 'Access CMCHIS-1 bill scrutiny & payment calculation queue', icon: Users },
  ASST: { title: 'Bill Assistant-1 (S1) Login', subtitle: 'Access S1 bill scrutiny & payment calculation queue', icon: Users },
  OS: { title: 'Office Superintendent Login (Verifier)', subtitle: 'Access verification & approval queue', icon: CheckCircle },
  JAO: { title: 'JAO Login (Approver)', subtitle: 'Access administrative approval & payment queue', icon: Award },
  MO: { title: 'Bill Section Officer – BSO Login (Way-1 Final)', subtitle: 'Access Way-1 final approval queue', icon: Award }
};

const AssistantLoginPage = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const roleParam = new URLSearchParams(location.search).get('role') || 'ASST';
  const roleData = ROLE_INFO[roleParam] || { title: `${roleParam} Login`, subtitle: 'Access assigned bills queue', icon: Users };
  const IconComponent = roleData.icon;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/assistant-access/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        localStorage.setItem('jwtToken', data.token);
        localStorage.setItem('assistantType', roleParam);
        localStorage.setItem('assistantName', data.name || roleData.title);
        navigate('/assistant-dashboard', { replace: true });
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
    <div className="login-wrapper theme-assistant">
      <button type="button" onClick={() => navigate('/')} className="back-link">
        <ArrowLeft size={20} /> Back to Home
      </button>
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <div className="icon-container">
              <IconComponent size={32} />
            </div>
            <h2>{roleData.title}</h2>
            <p>{roleData.subtitle}</p>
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
            <p>{'New Assistant?'} <Link to="/assistant-register">{'Register here'}</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssistantLoginPage;
