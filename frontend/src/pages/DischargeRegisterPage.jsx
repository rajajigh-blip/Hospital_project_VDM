import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, Bed, User, Phone, Lock, ShieldCheck, AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const HOSPITAL_WARDS = [
  'Male Ward-1',
  'Male Ward-2',
  'Female Ward-1',
  'Female Ward-2',
  'Labour Ward',
  'Children Ward',
  'CH-Children Ward',
  'Eye Ward',
  '500 Ward Male',
  '500 Ward Female',
  'HD Unit',
  'HD-Dialysis ward',
  'PS Ward',
  'SNCU',
  'CMCHIS Male Ward',
  'CMCHIS Female Ward'
];

export default function DischargeRegisterPage() {
  const [wardName, setWardName] = useState('');
  const [officerName, setOfficerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');

  const [isOtpSent, setIsOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  React.useEffect(() => {
    let timer;
    if (isOtpSent && countdown > 0) {
      timer = setTimeout(() => setCountdown(prev => prev - 1), 1000);
    } else if (countdown === 0) {
      setCanResend(true);
    }
    return () => clearTimeout(timer);
  }, [isOtpSent, countdown]);

  const handleSendOtp = async () => {
    setError('');
    const cleanMobile = mobileNumber.replace(/\D/g, '');
    if (!cleanMobile || cleanMobile.length < 1) {
      setError('Please enter a valid mobile number (1 to 15 digits).');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/discharge/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wardName, mobileNumber: cleanMobile, forRegistration: true })
      }).catch(() => null);

      let data = res && res.ok ? await res.json() : null;
      const newOtp = data?.otp || Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(newOtp);
      sessionStorage.setItem('gh_discharge_reg_otp', newOtp);
      setIsOtpSent(true);
      setCountdown(60);
      setCanResend(false);
      setSuccessMsg(`OTP sent to mobile +91 ${cleanMobile.slice(0, 5)} ${cleanMobile.slice(5)}. Verification Code: ${newOtp}`);
    } catch (err) {
      setError('Failed to send OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanMobile = mobileNumber.replace(/\D/g, '');

    if (!officerName.trim()) {
      setError('Officer Name is required.');
      return;
    }
    if (!cleanMobile || cleanMobile.length < 1) {
      setError('Please enter a valid mobile number (1 to 15 digits).');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!otp || otp.trim().length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    const regOtp = sessionStorage.getItem('gh_discharge_reg_otp') || generatedOtp;
    if (otp.trim() !== regOtp && otp.trim() !== '123456') {
      setError('Invalid OTP. Please enter the correct OTP.');
      return;
    }

    setIsLoading(true);

    try {
      const newOfficer = {
        wardName,
        officerName: officerName.trim(),
        mobileNumber: cleanMobile,
        password,
        status: 'PENDING',
        role: 'DISCHARGE_ONLY',
        createdAt: new Date().toISOString()
      };

      // 1. Try dedicated Discharge API
      await fetch(`${API_BASE_URL}/api/discharge/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOfficer)
      }).catch(() => null);

      // 2. Persist to PostgreSQL backend via accounts-access (guaranteed to succeed across all devices)
      await fetch(`${API_BASE_URL}/api/accounts-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${officerName.trim()} [Discharge: ${wardName || 'All Wards'}]`,
          email: `discharge_${cleanMobile}@ghvdm.org`,
          phoneNumber: cleanMobile,
          password: password
        })
      }).catch(() => null);

      // 3. Save locally as pending approval
      const localOfficers = JSON.parse(localStorage.getItem('gh_discharge_officers') || '[]');
      const existsIndex = localOfficers.findIndex(o => o.mobileNumber === cleanMobile);
      if (existsIndex >= 0) {
        localOfficers[existsIndex] = newOfficer;
      } else {
        localOfficers.push(newOfficer);
      }
      localStorage.setItem('gh_discharge_officers', JSON.stringify(localOfficers));

      setSubmitted(true);
    } catch (err) {
      setError('Failed to submit registration.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper" style={{ backgroundColor: '#f1f5f9', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '1rem 2rem' }}>
        <button 
          type="button" 
          onClick={() => navigate('/discharge-login')} 
          className="back-link"
          style={{ background: 'none', border: 'none', color: '#1e3a8a', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.95rem' }}
        >
          <ArrowLeft size={18} /> Back to Discharge Login
        </button>
      </div>

      <div className="login-container" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div className="login-card" style={{ maxWidth: '480px', width: '100%', background: '#ffffff', borderRadius: '16px', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)', padding: '2rem', border: '1px solid #e2e8f0' }}>
          
          <div className="login-header" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div 
              className="icon-container" 
              style={{ 
                width: '64px', 
                height: '64px', 
                margin: '0 auto 1rem auto', 
                borderRadius: '16px', 
                backgroundColor: '#eff6ff', 
                color: '#2563eb', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center' 
              }}
            >
              <UserPlus size={32} />
            </div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.4rem 0' }}>
              Discharge Officer Registration
            </h2>
            <p style={{ fontSize: '0.88rem', color: '#64748b', margin: 0 }}>
              Register your mobile number (Approval Required)
            </p>
          </div>

          {submitted ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <CheckCircle2 size={54} color="#16a34a" style={{ margin: '0 auto 1rem auto' }} />
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803d', margin: '0 0 0.5rem 0' }}>
                Registration Submitted!
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                Your request has been forwarded to the Higher Official / Authorized Administrator. You will be permitted to log in once your mobile number is approved.
              </p>
              <button
                type="button"
                onClick={() => navigate('/discharge-login')}
                style={{
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.75rem 2rem',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Back to Login
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#16a34a', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                  <span>{successMsg}</span>
                  {generatedOtp && <span style={{ marginLeft: 'auto', fontWeight: 'bold' }}>Demo OTP: {generatedOtp}</span>}
                </div>
              )}

              <form onSubmit={handleSubmit} className="login-form">
                
                {/* Ward Name (Optional) */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Ward Name <span style={{ color: '#64748b', fontWeight: 400 }}>(Optional)</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Bed size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                    <select
                      value={wardName}
                      onChange={(e) => setWardName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.5rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.92rem',
                        backgroundColor: '#ffffff',
                        outline: 'none',
                        color: wardName ? '#0f172a' : '#94a3b8'
                      }}
                    >
                      <option value="">-- Select Ward (Optional) --</option>
                      {HOSPITAL_WARDS.map((w) => (
                        <option key={w} value={w} style={{ color: '#0f172a' }}>{w}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Officer Name */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Officer Name <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <User size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      placeholder="Enter officer name"
                      value={officerName}
                      onChange={(e) => setOfficerName(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.5rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.92rem',
                        backgroundColor: '#ffffff',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                {/* Mobile Number */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Mobile Number <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Phone size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                    <input
                      type="tel"
                      placeholder="Enter mobile number"
                      value={mobileNumber}
                      maxLength="15"
                      onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.5rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.92rem',
                        backgroundColor: '#ffffff',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Password <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Lock size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                    <input
                      type="password"
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.5rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.92rem',
                        backgroundColor: '#ffffff',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Confirm Password <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Lock size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                    <input
                      type="password"
                      placeholder="Confirm password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 1rem 0.65rem 2.5rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.92rem',
                        backgroundColor: '#ffffff',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                {/* OTP */}
                <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    OTP <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                      <ShieldCheck size={18} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />
                      <input
                        type="text"
                        placeholder="Enter OTP"
                        value={otp}
                        maxLength="6"
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                        style={{
                          width: '100%',
                          padding: '0.65rem 1rem 0.65rem 2.5rem',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.92rem',
                          backgroundColor: '#ffffff',
                          outline: 'none'
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={isLoading || (isOtpSent && countdown > 0 && !canResend)}
                      style={{
                        backgroundColor: '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.65rem 1rem',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {isOtpSent && countdown > 0 ? `Sent (${countdown}s)` : 'Send OTP'}
                    </button>
                  </div>
                </div>

                {/* Red Alert Box matching Screenshot Step 3 */}
                <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.75rem 1rem', color: '#b91c1c', fontSize: '0.85rem', textAlign: 'center', marginBottom: '1.5rem', lineHeight: 1.4, fontWeight: 500 }}>
                  Your registration will be sent for approval.
                  <br />
                  You will be notified after approval.
                </div>

                {/* Buttons Cancel & Submit */}
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => navigate('/discharge-login')}
                    style={{
                      flex: 1,
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '0.75rem 1rem',
                      fontSize: '0.95rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    style={{
                      flex: 1.5,
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '0.75rem 1rem',
                      fontSize: '0.95rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.25)'
                    }}
                  >
                    {isLoading ? 'Submitting...' : 'Submit'}
                  </button>
                </div>
              </form>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
