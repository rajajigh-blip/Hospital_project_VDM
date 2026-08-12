import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, User, LogIn, AlertCircle, Package, Truck, Users, Receipt } from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const InlineSectionLogin = ({ sectionId, sectionType, unifiedType, onSuccess }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Configuration based on section type
  const getConfig = () => {
    switch (sectionType) {
      case 'stock-officer':
        return {
          title: `Stock Officer Login (${unifiedType})`,
          subtitle: 'Access your assigned inventory & bills',
          icon: <Package size={32} />,
          themeClass: 'theme-stock',
          endpoint: '/api/stock-officer-access/login',
          registerPath: '/stock-register',
          getPayload: (id, pass) => ({ identifier: id, password: pass }),
          validationCheck: (data) => data.officerType === unifiedType,
          validationError: (data) => `You are trying to log into the ${unifiedType} section, but your account is registered as ${data.officerType || 'another officer type'}.`
        };
      case 'distribute-officer':
        return {
          title: 'Distribute Officer Login',
          subtitle: 'Manage and distribute processed bills',
          icon: <Truck size={32} />,
          themeClass: 'theme-distribute',
          endpoint: '/api/distribute-officer-access/login',
          registerPath: '/distribute-register',
          getPayload: (id, pass) => ({ identifier: id, password: pass }),
          validationCheck: () => true, // Distribute officer doesn't have multiple subtypes
          validationError: ''
        };
      case 'assistant':
        return {
          title: `Assistant Login (${unifiedType})`,
          subtitle: 'Update payment status for assigned bills',
          icon: <Users size={32} />,
          themeClass: 'theme-assistant',
          endpoint: '/api/assistant-access/login',
          registerPath: '/assistant-register',
          getPayload: (id, pass) => ({ identifier: id, password: pass }),
          validationCheck: (data) => data.assistantType === unifiedType,
          validationError: (data) => `You are trying to log into the ${unifiedType} section, but your account is registered as ${data.assistantType || 'another assistant type'}.`
        };
      case 'bill-register':
        return {
          title: 'Bill Register Login',
          subtitle: 'Create and manage new bill entries',
          icon: <Receipt size={32} />,
          themeClass: 'theme-bill',
          endpoint: '/api/bill-register-access/login',
          registerPath: '/bill-register',
          getPayload: (id, pass) => ({ email: id, password: pass }),
          validationCheck: () => true,
          validationError: ''
        };
      default:
        return {
          title: 'Section Login',
          subtitle: 'Please authenticate to continue',
          icon: <Lock size={32} />,
          themeClass: '',
          endpoint: '',
          registerPath: null,
          getPayload: (id, pass) => ({ identifier: id, password: pass }),
          validationCheck: () => true,
          validationError: ''
        };
    }
  };

  const config = getConfig();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}${config.endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config.getPayload(identifier, password)),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // Enforce section matching for Stock Officers and Assistants
        if (config.validationCheck(data)) {
          onSuccess(sectionId, data);
        } else {
          setError(typeof config.validationError === 'function' ? config.validationError(data) : config.validationError);
        }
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
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem' }}>
      <div className={`login-card ${config.themeClass}`} style={{ maxWidth: '400px' }}>
        <div className="login-header">
          <div className="icon-container">
            {config.icon}
          </div>
          <h2>{config.title}</h2>
          <p>{config.subtitle}</p>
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
            {isLoading ? 'Authenticating...' : (
              <>
                <LogIn size={20} /> {'Unlock Section'}
              </>
            )}
          </button>
        </form>

        <div className="login-footer">
          {config.registerPath && (
            <p>{'New user?'} <Link to={config.registerPath}>{'Register here'}</Link></p>
          )}
        </div>
      </div>
    </div>
  );
};

export default InlineSectionLogin;
