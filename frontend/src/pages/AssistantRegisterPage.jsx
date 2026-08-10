import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Users, Lock, User, Mail, Phone, CheckCircle2, AlertCircle, ArrowLeft, ChevronDown, FileText, CheckCircle, Award, Stethoscope } from 'lucide-react';
import './LoginPage.css'; 

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const ROLE_INFO = {
  RC: { title: 'Record Clerk Registration', subtitle: 'Create an account for Record Verification' },
  ASST: { title: 'Assistant Registration', subtitle: 'Create an account for Bill Scrutiny & Calculation' },
  OS: { title: 'Office Superintendent Registration', subtitle: 'Create an account for Supervisory Verification' },
  JAO: { title: 'JAO Registration', subtitle: 'Create an account for Administrative Approval' },
  MO: { title: 'Bill Section Officer – BSO Registration', subtitle: 'Create an account for Way-1 Final Approval' }
};

const AssistantRegisterPage = () => {
  const location = useLocation();
  const roleParam = new URLSearchParams(location.search).get('role') || 'ASST';
  const roleData = ROLE_INFO[roleParam] || { title: `${roleParam} Registration`, subtitle: 'Create an account to access tasks' };

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    password: '',
    assistantType: roleParam
  });
  
  const [status, setStatus] = useState({ type: '', message: '' });
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', message: '' });
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/assistant-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setStatus({ type: 'success', message: data.message });
        setTimeout(() => {
          navigate(`/assistant-login?role=${formData.assistantType}`);
        }, 2000);
      } else {
        setStatus({ type: 'error', message: data.message || 'Registration failed' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to connect to the server' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper theme-assistant">
      <button type="button" onClick={() => navigate('/')} className="back-link">
        <ArrowLeft size={20} /> Back to Home
      </button>
      <div className="login-container" style={{ maxWidth: '500px' }}>
        <div className="login-card">
          <div className="login-header">
            <div className="icon-container">
              <Users size={32} />
            </div>
            <h2>{roleData.title}</h2>
            <p>{roleData.subtitle}</p>
          </div>

          {status.message && (
            <div className={`message-banner ${status.type}`}>
              {status.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{status.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="input-group">
              <User size={20} className="input-icon" />
              <input
                type="text"
                name="name"
                placeholder="Full Name *"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <Mail size={20} className="input-icon" />
              <input
                type="email"
                name="email"
                placeholder="Email Address *"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <Phone size={20} className="input-icon" />
              <input
                type="tel"
                name="phoneNumber"
                placeholder="Phone Number *"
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
                placeholder="Create Password *"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group select-group">
              <User size={20} className="input-icon" />
              <select 
                name="assistantType" 
                value={formData.assistantType} 
                onChange={handleChange}
                required
              >
                <option value="RC">Record Clerk (RC)</option>
                <option value="ASST">Assistant (ASST)</option>
                <option value="OS">Office Superintendent (Verifier)</option>
                <option value="JAO">JAO (Approver)</option>
                <option value="MO">Bill Section Officer – BSO (Way-1 Final)</option>
                <option value="A1">B1 Assistant</option>
                <option value="A2">B2 Assistant</option>
                <option value="A3">B3 (CMCHIS)</option>
                <option value="A4">Accountant</option>
              </select>
              <ChevronDown size={18} className="select-arrow" />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary btn-block"
              style={{ marginTop: '1rem' }}
            >
              {isLoading ? 'Registering...' : 'Register Account'}
            </button>
          </form>

          <div className="login-footer">
            <p>Already registered? <Link to={`/assistant-login?role=${formData.assistantType}`}>Login here</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssistantRegisterPage;
