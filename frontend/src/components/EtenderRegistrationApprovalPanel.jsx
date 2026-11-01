import React, { useState, useEffect } from 'react';
import {
  DASHBOARD_ROLE_OPTIONS,
  CCSMO_MASTER_EMAIL,
  loadRegisteredUsers,
  validateRegistrationInput,
  createVerifiedPendingUserRegistration,
  updateRegistrationApprovalByCcsmo,
  authenticateEtenderUserLogin,
  loadAuthAuditLogs,
  updateCcsmoMasterPassword,
  getRoleOptionByKeyOrLabel,
} from '../utils/etenderAuthSecurityHelper';

export function EtenderPortalAuthView({
  requestedTargetView = null,
  onLoginSuccess,
  showToast,
}) {
  const initialRoleKey =
    requestedTargetView && requestedTargetView !== 'PORTAL_LOGIN'
      ? requestedTargetView
      : 'WARD_MO';

  // Left Panel: Login State (Strictly 10-Digit Mobile Number + Password)
  const [loginRoleKey, setLoginRoleKey] = useState(initialRoleKey);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrorMsg, setLoginErrorMsg] = useState('');
  const [loginSuccessMsg, setLoginSuccessMsg] = useState('');

  // Optional CCSMO Master Email OTP Verification on Login
  const [ccsmoOtpSent, setCcsmoOtpSent] = useState(false);
  const [ccsmoGeneratedOtp, setCcsmoGeneratedOtp] = useState('');
  const [ccsmoOtpInput, setCcsmoOtpInput] = useState('');
  const [ccsmoOtpSending, setCcsmoOtpSending] = useState(false);

  useEffect(() => {
    if (requestedTargetView && requestedTargetView !== 'PORTAL_LOGIN') {
      setLoginRoleKey(requestedTargetView);
    }
  }, [requestedTargetView]);

  // Right Panel: First-Time User Registration State
  const [regRoleKey, setRegRoleKey] = useState(
    initialRoleKey === 'HIGHER_OFFICIAL' ? 'WARD_MO' : initialRoleKey
  );
  const [regStaffName, setRegStaffName] = useState('');
  const [regCompanyName, setRegCompanyName] = useState('');
  const [regAuthorisedPerson, setRegAuthorisedPerson] = useState('');
  const [regDesignation, setRegDesignation] = useState('');
  const [regMobile, setRegMobile] = useState('');
  // Compulsory Admin / Higher Official Email ID (rajaji.gh@gmail.com) for OTP & Higher Official Approval
  const [regEmail, setRegEmail] = useState(CCSMO_MASTER_EMAIL);
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Registration Email OTP Verification State
  const [regStep, setRegStep] = useState('FORM'); // 'FORM' | 'OTP_VERIFY' | 'SUBMITTED_PENDING_CCSMO'
  const [pendingNormalizedReg, setPendingNormalizedReg] = useState(null);
  const [regGeneratedOtp, setRegGeneratedOtp] = useState('');
  const [regOtpInput, setRegOtpInput] = useState('');
  const [regOtpExpirySec, setRegOtpExpirySec] = useState(0);
  const [regOtpSending, setRegOtpSending] = useState(false);
  const [regErrorMsg, setRegErrorMsg] = useState('');
  const [regSuccessRecord, setRegSuccessRecord] = useState(null);

  useEffect(() => {
    if (regOtpExpirySec <= 0) return;
    const timer = setInterval(() => {
      setRegOtpExpirySec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [regOtpExpirySec]);

  const isCompanyReg = regRoleKey === 'COMPANY_MANAGEMENT';

  // Send 6-Digit Registration OTP to User's Email
  const handleSendRegistrationOtp = async (normalizedPayload) => {
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    setRegGeneratedOtp(otpCode);
    setRegOtpInput('');
    setRegOtpExpirySec(300); // 5 minutes
    setRegOtpSending(true);
    setRegErrorMsg('');

    const textMsg = `Dear ${normalizedPayload.staffName},\n\nYour 6-digit Email OTP for E-Tender Dashboard Registration (${normalizedPayload.roleLabel}) at Government Hospital, Virudhachalam is: ${otpCode}\n\nThis OTP is valid for 5 minutes.\n\nAfter OTP verification, your registration will be forwarded to Higher Official (CCSMO - ${CCSMO_MASTER_EMAIL}) for approval.\n\nGovernment Hospital, Virudhachalam.`;

    try {
      await fetch('/api/send-etender-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: normalizedPayload.emailAddress,
          toEmail: normalizedPayload.emailAddress,
          companyEmail: normalizedPayload.emailAddress,
          subject: `[GH Virudhachalam E-Tender] Email OTP (${otpCode}) – Registration (${normalizedPayload.roleLabel})`,
          text: textMsg,
          content: textMsg,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #0b3558; border-radius: 10px; overflow: hidden;">
              <div style="background: #0b3558; color: #ffffff; padding: 14px 20px; text-align: center;">
                <h2 style="margin: 0; font-size: 18px;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
                <div style="font-size: 12px; color: #bfdbfe; margin-top: 4px;">E-Tender Management System – User Registration OTP Verification</div>
              </div>
              <div style="padding: 20px; color: #0f172a;">
                <p>Dear <strong>${normalizedPayload.staffName}</strong>,</p>
                <p>You have initiated First-Time User Registration for the following E-Tender Dashboard role:</p>
                <table style="width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px;">
                  <tr><td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: bold; background: #f8fafc;">Dashboard Role</td><td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${normalizedPayload.roleLabel}</td></tr>
                  ${normalizedPayload.companyName ? `<tr><td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: bold; background: #f8fafc;">Company Name</td><td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${normalizedPayload.companyName}</td></tr>` : ''}
                  <tr><td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: bold; background: #f8fafc;">Designation</td><td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${normalizedPayload.designation}</td></tr>
                  <tr><td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: bold; background: #f8fafc;">Mobile Number</td><td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${normalizedPayload.mobileNumber}</td></tr>
                </table>
                <div style="background: #eff6ff; border: 2px dashed #1d4ed8; border-radius: 8px; padding: 14px; text-align: center; margin: 16px 0;">
                  <div style="font-size: 12px; font-weight: bold; color: #1e3a8a;">YOUR 6-DIGIT EMAIL VERIFICATION OTP</div>
                  <div style="font-size: 28px; font-weight: 900; letter-spacing: 6px; color: #1d4ed8; margin-top: 6px;">${otpCode}</div>
                  <div style="font-size: 11px; color: #475569; margin-top: 4px;">Valid for 5 minutes</div>
                </div>
                <p style="font-size: 12px; color: #475569;">Once verified, your registration will be sent to the <strong>Higher Official (CCSMO)</strong> for final approval.</p>
              </div>
            </div>
          `,
        }),
      });
    } catch {
      // Fallback handled gracefully
    } finally {
      setRegOtpSending(false);
    }
  };

  // Step 1 Handler: Validate Registration Form & Trigger Email OTP
  const handleInitiateRegistration = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setRegErrorMsg('');

    const validation = validateRegistrationInput({
      dashboardRole: regRoleKey,
      staffName: regStaffName,
      companyName: regCompanyName,
      authorisedPersonName: regAuthorisedPerson,
      designation: regDesignation,
      mobileNumber: regMobile,
      emailAddress: regEmail,
      password: regPassword,
      confirmPassword: regConfirmPassword,
    });

    if (!validation.valid) {
      setRegErrorMsg(validation.error);
      return;
    }

    setPendingNormalizedReg(validation.normalized);
    setRegStep('OTP_VERIFY');
    await handleSendRegistrationOtp(validation.normalized);
    if (showToast) {
      showToast(`📧 6-Digit Verification OTP sent to ${validation.normalized.emailAddress}`);
    }
  };

  // Step 2 Handler: Verify Email OTP & Forward Registration to CCSMO Dashboard
  const handleVerifyRegistrationOtp = async () => {
    setRegErrorMsg('');
    if (!pendingNormalizedReg) {
      setRegStep('FORM');
      return;
    }
    if (regOtpExpirySec <= 0) {
      setRegErrorMsg('OTP has expired. Please click "Resend OTP" to get a new 6-digit OTP.');
      return;
    }
    const cleanOtp = String(regOtpInput || '').trim();
    if (cleanOtp.length !== 6 || cleanOtp !== regGeneratedOtp) {
      setRegErrorMsg('Invalid OTP! Registration cannot proceed without valid Email OTP verification.');
      return;
    }

    const savedRecord = createVerifiedPendingUserRegistration(pendingNormalizedReg);
    setRegSuccessRecord(savedRecord);
    setRegStep('SUBMITTED_PENDING_CCSMO');

    // Notify Higher Official (CCSMO) via email
    try {
      await fetch('/api/send-etender-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: CCSMO_MASTER_EMAIL,
          subject: `[Action Required – CCSMO Approval] New E-Tender User Registration: ${savedRecord.staffName} (${savedRecord.dashboardRoleLabel})`,
          text: `Respected Higher Official (CCSMO),\n\nA new user has completed Email OTP Verification and is awaiting your approval in the Higher Official (CCSMO) Dashboard:\n\nUser ID: ${savedRecord.userId}\nStaff / Authorised Name: ${savedRecord.staffName}\n${savedRecord.companyName ? `Company Name: ${savedRecord.companyName}\n` : ''}Designation: ${savedRecord.designation}\nDashboard Role: ${savedRecord.dashboardRoleLabel}\nMobile Number: ${savedRecord.mobileNumber}\nEmail Address: ${savedRecord.emailAddress}\nStatus: Pending CCSMO Approval\n\nPlease log in to the Higher Official (CCSMO) Dashboard to Approve or Reject this registration.`,
        }),
      });
    } catch {}

    if (showToast) {
      showToast(
        `✓ Email OTP Verified! Registration (${savedRecord.userId}) sent to Higher Official (CCSMO) Dashboard for approval.`
      );
    }
  };

  // Login Submit Handler
  const handleLoginSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setLoginErrorMsg('');
    setLoginSuccessMsg('');

    // Higher Official (CCSMO) Admin Login via rajaji.gh@gmail.com + Mail OTP
    if (loginRoleKey === 'HIGHER_OFFICIAL') {
      const enteredOtp = String(ccsmoOtpInput || '').trim();
      if (!ccsmoGeneratedOtp) {
        setLoginErrorMsg(
          `Please click "Send OTP to Mail" first to receive the login OTP at ${CCSMO_MASTER_EMAIL}.`
        );
        return;
      }
      if (enteredOtp.length !== 6 || enteredOtp !== ccsmoGeneratedOtp) {
        setLoginErrorMsg(
          `Invalid OTP. Please enter the 6-digit OTP received in ${CCSMO_MASTER_EMAIL}.`
        );
        return;
      }

      const res = authenticateEtenderUserLogin({
        identifier: CCSMO_MASTER_EMAIL,
        password: 'CCSMO@2026',
        targetRoleKey: 'HIGHER_OFFICIAL',
      });

      if (!res.success) {
        setLoginErrorMsg(res.message);
        return;
      }

      setLoginSuccessMsg(`✓ Admin OTP Verified! Opening ${res.session.dashboardRoleLabel}...`);
      if (showToast) {
        showToast(`✓ Logged in as ${res.session.staffName} (${res.session.dashboardRoleLabel})`);
      }
      if (onLoginSuccess) {
        onLoginSuccess(res.session, res.redirectView);
      }
      return;
    }

    const res = authenticateEtenderUserLogin({
      identifier: loginIdentifier,
      password: loginPassword,
      targetRoleKey: loginRoleKey,
    });

    if (!res.success) {
      setLoginErrorMsg(res.message);
      return;
    }

    setLoginSuccessMsg(`✓ Login Verified! Opening ${res.session.dashboardRoleLabel}...`);
    if (showToast) {
      showToast(`✓ Logged in as ${res.session.staffName} (${res.session.dashboardRoleLabel})`);
    }
    if (onLoginSuccess) {
      onLoginSuccess(res.session, res.redirectView);
    }
  };

  // CCSMO Admin Email OTP Sender (rajaji.gh@gmail.com)
  const handleSendCcsmoLoginOtp = async () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setCcsmoGeneratedOtp(code);
    setCcsmoOtpInput('');
    setCcsmoOtpSent(true);
    setCcsmoOtpSending(true);
    setLoginErrorMsg('');
    setLoginSuccessMsg('');

    const subject = `[GH Virudhachalam E-Tender] Admin Login OTP (${code}) – Higher Official (CCSMO)`;
    const plainText = `Respected Higher Official (CCSMO),\n\nYour 6-digit Admin Login OTP for the E-Tender Higher Official Dashboard is: ${code}\n\nAdmin Email: ${CCSMO_MASTER_EMAIL}\nValid for 10 minutes.\n\nGovernment Hospital, Virudhachalam.`;
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 2px solid #991b1b; border-radius: 12px; overflow: hidden;">
        <div style="background: #991b1b; color: #ffffff; padding: 14px 18px;">
          <h2 style="margin: 0; font-size: 18px;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
          <div style="font-size: 12px; color: #fecaca; margin-top: 4px;">Higher Official (CCSMO) – Admin Login OTP Verification</div>
        </div>
        <div style="padding: 18px; background: #ffffff; color: #0f172a;">
          <p style="margin-top: 0; font-size: 14px;">Respected Higher Official (CCSMO),</p>
          <p style="font-size: 14px;">Use the 6-digit One-Time Password (OTP) below to sign in to the <strong>Higher Official (CCSMO) Dashboard</strong>:</p>
          <div style="margin: 16px 0; padding: 14px; background: #fef2f2; border: 2px dashed #dc2626; border-radius: 10px; text-align: center;">
            <div style="font-size: 12px; color: #991b1b; font-weight: bold;">ADMIN LOGIN OTP (PASSWORD)</div>
            <div style="font-size: 28px; font-weight: 900; letter-spacing: 6px; color: #7f1d1d; margin-top: 4px;">${code}</div>
          </div>
          <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">Sent to Compulsory Admin Email: ${CCSMO_MASTER_EMAIL}</p>
        </div>
      </div>
    `;

    try {
      const resp = await fetch('/api/send-etender-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: CCSMO_MASTER_EMAIL,
          toEmail: CCSMO_MASTER_EMAIL,
          companyEmail: CCSMO_MASTER_EMAIL,
          subject,
          text: plainText,
          content: plainText,
          html: htmlBody,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        setLoginSuccessMsg(`📧 6-Digit OTP sent to ${CCSMO_MASTER_EMAIL}. Enter the OTP below to sign in.`);
        if (showToast) {
          showToast(`📧 Admin Login OTP sent to ${CCSMO_MASTER_EMAIL}`);
        }
      } else {
        setLoginErrorMsg(
          `Could not send OTP email (${data?.message || data?.error || resp.status}). Please retry "Send OTP to Mail".`
        );
      }
    } catch (err) {
      setLoginErrorMsg(`Network error sending OTP to ${CCSMO_MASTER_EMAIL}: ${err?.message || 'Failed'}`);
    } finally {
      setCcsmoOtpSending(false);
    }
  };

  const targetRoleBannerInfo =
    requestedTargetView && requestedTargetView !== 'PORTAL_LOGIN'
      ? requestedTargetView === 'HIGHER_OFFICIAL'
        ? 'Higher Official (CCSMO) Dashboard'
        : getRoleOptionByKeyOrLabel(requestedTargetView)?.dashboardTitle
      : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Mandatory Security Notice Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
          border: '2px solid #2563eb',
          borderRadius: '12px',
          padding: '0.9rem 1.2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: '900', color: '#1e3a8a' }}>
            🔒 Mandatory Role-Based Login &amp; Higher Official (CCSMO) Approval Security
          </div>
          <div style={{ fontSize: '0.8rem', color: '#1e40af', fontWeight: '600', marginTop: '2px' }}>
            {targetRoleBannerInfo
              ? `To open "${targetRoleBannerInfo}", please sign in below with your CCSMO-approved account for that role.`
              : 'All 6 E-Tender Dashboards require mandatory Username/Password login. First-time staff and companies must register, verify Email OTP, and receive CCSMO Approval.'}
          </div>
        </div>
        <span
          style={{
            backgroundColor: '#1e3a8a',
            color: '#ffffff',
            padding: '5px 12px',
            borderRadius: '999px',
            fontSize: '0.75rem',
            fontWeight: '800',
          }}
        >
          Approving Authority: CCSMO ({CCSMO_MASTER_EMAIL})
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            loginRoleKey === 'HIGHER_OFFICIAL' ? 'minmax(320px, 520px)' : 'repeat(auto-fit, minmax(360px, 1fr))',
          justifyContent: loginRoleKey === 'HIGHER_OFFICIAL' ? 'center' : 'stretch',
          gap: '1.5rem',
          alignItems: 'start',
        }}
      >
        {/* ================= LEFT COLUMN: ROLE-BOUND LOGIN ================= */}
        <div
          style={{
            border: '2px solid #cbd5e1',
            borderRadius: '14px',
            padding: '1.35rem',
            backgroundColor: '#f8fafc',
            boxShadow: '0 4px 12px rgba(15,23,42,0.05)',
          }}
        >
          <div
            style={{
              backgroundColor: loginRoleKey === 'HIGHER_OFFICIAL' ? '#991b1b' : '#1e3a8a',
              color: '#ffffff',
              padding: '0.8rem 1rem',
              borderRadius: '10px',
              marginBottom: '1rem',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900', color: '#ffffff' }}>
              {loginRoleKey === 'HIGHER_OFFICIAL'
                ? '🛡️ Admin Login – Higher Official (CCSMO)'
                : '🔐 Dashboard Sign In (Mandatory Password Login)'}
            </h3>
            <div style={{ fontSize: '0.76rem', color: '#dbeafe', marginTop: '3px', fontWeight: '600' }}>
              {loginRoleKey === 'HIGHER_OFFICIAL'
                ? `Login with Admin Email (${CCSMO_MASTER_EMAIL}) & Mail OTP`
                : 'Login with 10-Digit Mobile Number & Password'}
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} autoComplete="off">
            <input type="text" name="fake_user_trap" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
            <input type="password" name="fake_pass_trap" style={{ display: 'none' }} tabIndex={-1} autoComplete="new-password" />
            {/* 1. Select Dashboard / Role to Open */}
            <div style={{ marginBottom: '0.85rem' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: '800',
                  color: '#0f172a',
                  marginBottom: '4px',
                }}
              >
                1. Select Dashboard / Role *
              </label>
              <select
                value={loginRoleKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setLoginRoleKey(val);
                  setLoginErrorMsg('');
                  setLoginSuccessMsg('');
                }}
                style={{
                  width: '100%',
                  padding: '0.58rem 0.75rem',
                  borderRadius: '8px',
                  border: '1.5px solid #94a3b8',
                  fontWeight: '800',
                  fontSize: '0.86rem',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                }}
              >
                {DASHBOARD_ROLE_OPTIONS.map((r) => (
                  <option key={r.roleKey} value={r.roleKey}>
                    {r.dropdownLabel}
                  </option>
                ))}
                <option value="HIGHER_OFFICIAL">
                  7. Higher Official (CCSMO – Master Approval Login)
                </option>
              </select>
            </div>

            {loginRoleKey === 'HIGHER_OFFICIAL' ? (
              <>
                {/* 2. Admin Email ID (rajaji.gh@gmail.com) + Send OTP to Mail Button */}
                <div style={{ marginBottom: '0.85rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a' }}>
                      2. Admin Email ID *
                    </label>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: '900',
                        color: '#15803d',
                      }}
                    >
                      ✓ Compulsory Admin Mail
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch' }}>
                    <input
                      type="email"
                      readOnly
                      value={CCSMO_MASTER_EMAIL}
                      style={{
                        flex: 1,
                        padding: '0.58rem 0.75rem',
                        borderRadius: '8px',
                        border: '1.5px solid #16a34a',
                        backgroundColor: '#f0fdf4',
                        color: '#14532d',
                        fontSize: '0.86rem',
                        fontWeight: '900',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="button"
                      disabled={ccsmoOtpSending}
                      onClick={handleSendCcsmoLoginOtp}
                      style={{
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.58rem 0.9rem',
                        fontSize: '0.8rem',
                        fontWeight: '900',
                        cursor: ccsmoOtpSending ? 'not-allowed' : 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: '0 2px 6px rgba(220,38,38,0.25)',
                      }}
                    >
                      {ccsmoOtpSending
                        ? '⏳ Sending OTP...'
                        : ccsmoOtpSent
                        ? '📧 Resend OTP to Mail'
                        : '📧 Send OTP to Mail'}
                    </button>
                  </div>
                </div>

                {/* 3. Password (OTP in Mail) */}
                <div style={{ marginBottom: '0.95rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a' }}>
                      3. Password (OTP in Mail) *
                    </label>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: '900',
                        color: ccsmoOtpInput.length === 6 ? '#15803d' : '#dc2626',
                      }}
                    >
                      {ccsmoOtpInput.length}/6 Digits
                    </span>
                  </div>
                  <input
                    type="text"
                    autoComplete="one-time-code"
                    name="etender_ccsmo_mail_otp_field"
                    maxLength={6}
                    placeholder={`Enter 6-digit OTP received in ${CCSMO_MASTER_EMAIL}`}
                    value={ccsmoOtpInput}
                    onChange={(e) => {
                      setCcsmoOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setLoginErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.62rem 0.75rem',
                      borderRadius: '8px',
                      border: `1.5px solid ${
                        ccsmoOtpInput.length === 6 ? '#16a34a' : '#f87171'
                      }`,
                      backgroundColor: '#ffffff',
                      fontSize: '0.95rem',
                      fontWeight: '900',
                      letterSpacing: ccsmoOtpInput ? '4px' : 'normal',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </>
            ) : (
              <>
                {/* 2. Mobile Number (10 digits) */}
                <div style={{ marginBottom: '0.85rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a' }}>
                      2. Mobile Number (10 digits) *
                    </label>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: '900',
                        color: loginIdentifier.length === 10 ? '#15803d' : '#dc2626',
                      }}
                    >
                      {loginIdentifier.length}/10
                    </span>
                  </div>
                  <input
                    type="text"
                    autoComplete="off"
                    name="etender_login_mobile_field"
                    maxLength={10}
                    placeholder="Enter 10-digit Mobile Number"
                    value={loginIdentifier}
                    onChange={(e) => {
                      setLoginIdentifier(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setLoginErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.58rem 0.75rem',
                      borderRadius: '8px',
                      border: `1.5px solid ${
                        loginIdentifier.length === 0
                          ? '#cbd5e1'
                          : loginIdentifier.length === 10
                          ? '#16a34a'
                          : '#dc2626'
                      }`,
                      fontSize: '0.86rem',
                      fontWeight: '800',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                {/* 3. Password */}
                <div style={{ marginBottom: '0.95rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0f172a' }}>
                      3. Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((p) => !p)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2563eb',
                        fontSize: '0.74rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                      }}
                    >
                      {showLoginPassword ? '🙈 Hide' : '👁️ Show'}
                    </button>
                  </div>
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    name="etender_login_password_field"
                    placeholder="Enter your registered password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      setLoginErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.58rem 0.75rem',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.86rem',
                      fontWeight: '700',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </>
            )}

            {loginErrorMsg && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1.5px solid #ef4444',
                  color: '#991b1b',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: '800',
                  marginBottom: '0.9rem',
                  lineHeight: 1.4,
                }}
              >
                ⚠️ {loginErrorMsg}
              </div>
            )}

            {loginSuccessMsg && (
              <div
                style={{
                  backgroundColor: '#dcfce7',
                  border: '1.5px solid #16a34a',
                  color: '#14532d',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: '800',
                  marginBottom: '0.9rem',
                }}
              >
                {loginSuccessMsg}
              </div>
            )}

            <button
              type="submit"
              style={{
                width: '100%',
                backgroundColor: loginRoleKey === 'HIGHER_OFFICIAL' ? '#b91c1c' : '#1d4ed8',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.7rem',
                fontWeight: '900',
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 3px 10px rgba(29,78,216,0.25)',
              }}
            >
              {loginRoleKey === 'HIGHER_OFFICIAL'
                ? '🛡️ Sign In to Higher Official (CCSMO) Dashboard'
                : `🔓 Sign In to ${getRoleOptionByKeyOrLabel(loginRoleKey)?.dashboardTitle}`}
            </button>
          </form>

          {/* Approval Workflow Steps Summary Box */}
          <div
            style={{
              marginTop: '1.1rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '0.75rem 0.9rem',
              fontSize: '0.75rem',
              color: '#334155',
            }}
          >
            <div style={{ fontWeight: '900', color: '#0b3558', marginBottom: '4px' }}>
              📌 Mandatory 8-Step Security &amp; Approval Workflow:
            </div>
            <div>1. User Registration → 2. Email OTP Verification → 3. Sent to CCSMO Dashboard → 4. CCSMO Verification → 5. CCSMO Approves Registration → 6. Account Activated → 7. User Login → 8. Respective Role Dashboard Opens.</div>
          </div>
        </div>

        {/* ================= RIGHT COLUMN: FIRST-TIME USER REGISTRATION FORM (Only for Roles 1–6, hidden on Admin Login) ================= */}
        {loginRoleKey !== 'HIGHER_OFFICIAL' && (
        <div
          style={{
            border: '2px solid #cbd5e1',
            borderRadius: '14px',
            padding: '1.35rem',
            backgroundColor: '#ffffff',
            boxShadow: '0 4px 12px rgba(15,23,42,0.05)',
          }}
        >
          <div
            style={{
              backgroundColor: '#0b3558',
              color: '#ffffff',
              padding: '0.8rem 1rem',
              borderRadius: '10px',
              textAlign: 'center',
              marginBottom: '1rem',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: '900', color: '#ffffff' }}>
              TENDER Registration (First-Time User Registration)
            </h3>
            <div style={{ fontSize: '0.76rem', color: '#bfdbfe', marginTop: '3px', fontWeight: '600' }}>
              Government Hospital, Virudhachalam (Email OTP &amp; CCSMO Approval Required)
            </div>
          </div>

          {regStep === 'FORM' && (
            <form onSubmit={handleInitiateRegistration} autoComplete="off">
              <input type="text" name="fake_reg_user_trap" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
              <input type="password" name="fake_reg_pass_trap" style={{ display: 'none' }} tabIndex={-1} autoComplete="new-password" />
              {/* Field 1: Select Dashboard / Role */}
              <div style={{ marginBottom: '0.75rem' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.79rem',
                    fontWeight: '800',
                    color: '#0f172a',
                    marginBottom: '4px',
                  }}
                >
                  1. Select Dashboard / Role (Mandatory Dropdown) *
                </label>
                <select
                  value={regRoleKey}
                  onChange={(e) => {
                    setRegRoleKey(e.target.value);
                    setRegErrorMsg('');
                  }}
                  style={{
                    width: '100%',
                    padding: '0.52rem 0.7rem',
                    borderRadius: '8px',
                    border: '1.5px solid #2563eb',
                    backgroundColor: '#eff6ff',
                    fontWeight: '800',
                    fontSize: '0.85rem',
                    color: '#1e3a8a',
                  }}
                >
                  {DASHBOARD_ROLE_OPTIONS.map((r) => (
                    <option key={r.roleKey} value={r.roleKey}>
                      {r.dropdownLabel}
                    </option>
                  ))}
                </select>
              </div>

              {/* Conditional Company Name if Role === COMPANY_MANAGEMENT */}
              {isCompanyReg ? (
                <>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.79rem',
                        fontWeight: '800',
                        color: '#0f172a',
                        marginBottom: '4px',
                      }}
                    >
                      2A. Company Name (நிறுவனத்தின் பெயர்) *
                    </label>
                    <input
                      type="text"
                      autoComplete="off"
                      placeholder="Enter full Company / Vendor Name"
                      value={regCompanyName}
                      onChange={(e) => {
                        setRegCompanyName(e.target.value);
                        setRegErrorMsg('');
                      }}
                      style={{
                        width: '100%',
                        padding: '0.5rem 0.7rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.84rem',
                        fontWeight: '700',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.79rem',
                        fontWeight: '800',
                        color: '#0f172a',
                        marginBottom: '4px',
                      }}
                    >
                      2B. Authorised Person Name (அங்கீகரிக்கப்பட்ட நபர் பெயர்) *
                    </label>
                    <input
                      type="text"
                      autoComplete="off"
                      placeholder="Enter Authorised Person Name"
                      value={regAuthorisedPerson}
                      onChange={(e) => {
                        setRegAuthorisedPerson(e.target.value);
                        setRegErrorMsg('');
                      }}
                      style={{
                        width: '100%',
                        padding: '0.5rem 0.7rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.84rem',
                        fontWeight: '700',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </>
              ) : (
                /* Field 2: Staff Name */
                <div style={{ marginBottom: '0.75rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.79rem',
                      fontWeight: '800',
                      color: '#0f172a',
                      marginBottom: '4px',
                    }}
                  >
                    2. Staff Name (பணியாளர் பெயர்) *
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    name="etender_reg_staff_name"
                    placeholder="Enter Staff Name / பணியாளர் பெயர்"
                    value={regStaffName}
                    onChange={(e) => {
                      setRegStaffName(e.target.value);
                      setRegErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                      fontWeight: '700',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}

              {/* Field 3: Designation */}
              <div style={{ marginBottom: '0.75rem' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.79rem',
                    fontWeight: '800',
                    color: '#0f172a',
                    marginBottom: '4px',
                  }}
                >
                  3. Designation (பதவி) *
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  name="etender_reg_designation"
                  placeholder={
                    isCompanyReg
                      ? 'e.g. Managing Partner / Authorised Signatory'
                      : 'e.g. Ward Medical Officer / Chief Pharmacist / Tender Assistant'
                  }
                  value={regDesignation}
                  onChange={(e) => {
                    setRegDesignation(e.target.value);
                    setRegErrorMsg('');
                  }}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.7rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.84rem',
                    fontWeight: '700',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Field 4 & 5: Mobile Number (Strictly 10 Digits) & Compulsory Admin Email Address (rajaji.gh@gmail.com) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.65rem',
                  marginBottom: '0.75rem',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a' }}>
                      4. Mobile Number (10 Digits) *
                    </label>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: '900',
                        color: regMobile.length === 10 ? '#15803d' : '#dc2626',
                      }}
                    >
                      {regMobile.length}/10
                    </span>
                  </div>
                  <input
                    type="text"
                    autoComplete="off"
                    name="etender_reg_mobile"
                    maxLength={10}
                    placeholder="10-digit Mobile No."
                    value={regMobile}
                    onChange={(e) => {
                      setRegMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setRegErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '8px',
                      border: `1.5px solid ${
                        regMobile.length === 0
                          ? '#cbd5e1'
                          : regMobile.length === 10
                          ? '#16a34a'
                          : '#dc2626'
                      }`,
                      fontSize: '0.84rem',
                      fontWeight: '800',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a' }}>
                      5. Email Address (For OTP) *
                    </label>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: '900',
                        color: '#15803d',
                      }}
                    >
                      ✓ Compulsory Admin Email
                    </span>
                  </div>
                  <input
                    type="email"
                    readOnly
                    value={CCSMO_MASTER_EMAIL}
                    onChange={() => setRegEmail(CCSMO_MASTER_EMAIL)}
                    title="Compulsory Admin / Higher Official Email ID (rajaji.gh@gmail.com) for OTP & Higher Official Approval"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '8px',
                      border: '1.5px solid #16a34a',
                      backgroundColor: '#f0fdf4',
                      color: '#14532d',
                      fontSize: '0.84rem',
                      fontWeight: '800',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              {/* Field 6 & 7: Password & Confirm Password */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.65rem',
                  marginBottom: '0.85rem',
                }}
              >
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      color: '#0f172a',
                      marginBottom: '4px',
                    }}
                  >
                    6. Password *
                  </label>
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    name="etender_reg_new_password"
                    placeholder="Enter password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setRegErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                      fontWeight: '700',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px',
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a' }}>
                      7. Confirm Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((p) => !p)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2563eb',
                        fontSize: '0.7rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                      }}
                    >
                      {showRegPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    name="etender_reg_confirm_password"
                    placeholder="Re-enter password"
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setRegErrorMsg('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '8px',
                      border: `1.5px solid ${
                        !regConfirmPassword
                          ? '#cbd5e1'
                          : regPassword === regConfirmPassword
                          ? '#16a34a'
                          : '#dc2626'
                      }`,
                      fontSize: '0.84rem',
                      fontWeight: '700',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              {regErrorMsg && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1.5px solid #ef4444',
                    color: '#991b1b',
                    padding: '0.6rem 0.8rem',
                    borderRadius: '8px',
                    fontSize: '0.79rem',
                    fontWeight: '800',
                    marginBottom: '0.8rem',
                  }}
                >
                  ⚠️ {regErrorMsg}
                </div>
              )}

              {/* Field 8: Register Submit Button */}
              <button
                type="submit"
                disabled={regOtpSending}
                style={{
                  width: '100%',
                  backgroundColor: '#15803d',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.7rem',
                  fontWeight: '900',
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(21,128,61,0.25)',
                }}
              >
                {regOtpSending
                  ? 'Sending Verification OTP to Email...'
                  : '8. Register (Send Email OTP & Submit for CCSMO Approval)'}
              </button>
            </form>
          )}

          {/* STEP 2: EMAIL OTP VERIFICATION PANEL */}
          {regStep === 'OTP_VERIFY' && pendingNormalizedReg && (
            <div
              style={{
                backgroundColor: '#eff6ff',
                border: '2px solid #2563eb',
                borderRadius: '12px',
                padding: '1.1rem',
              }}
            >
              <div style={{ fontWeight: '900', color: '#1e3a8a', fontSize: '0.95rem', marginBottom: '0.4rem' }}>
                📧 Step 2: Verify Registration Email OTP
              </div>
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.45 }}>
                A 6-digit OTP has been sent to{' '}
                <strong style={{ color: '#1d4ed8' }}>{pendingNormalizedReg.emailAddress}</strong> (check the <strong>Primary</strong> tab or <strong>Sent</strong> folder in Gmail, not Promotions). Please enter the 6-digit OTP below to verify and send your registration to the{' '}
                <strong>Higher Official (CCSMO) Dashboard</strong>.
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.6rem',
                  fontSize: '0.78rem',
                  fontWeight: '800',
                }}
              >
                <span style={{ color: regOtpExpirySec > 0 ? '#15803d' : '#dc2626' }}>
                  ⏱️ OTP Validity: {Math.floor(regOtpExpirySec / 60)}:
                  {String(regOtpExpirySec % 60).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  disabled={regOtpSending}
                  onClick={() => handleSendRegistrationOtp(pendingNormalizedReg)}
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#1d4ed8',
                    border: '1px solid #93c5fd',
                    borderRadius: '6px',
                    padding: '3px 10px',
                    fontSize: '0.75rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  ↻ Resend OTP
                </button>
              </div>

              <input
                type="text"
                maxLength={6}
                placeholder="Enter 6-Digit Email OTP"
                value={regOtpInput}
                onChange={(e) => setRegOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  width: '100%',
                  padding: '0.65rem',
                  borderRadius: '8px',
                  border: '2px solid #1d4ed8',
                  fontSize: '1.1rem',
                  fontWeight: '900',
                  letterSpacing: '6px',
                  textAlign: 'center',
                  boxSizing: 'border-box',
                  marginBottom: '0.75rem',
                  backgroundColor: '#ffffff',
                }}
              />

              {regErrorMsg && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1.5px solid #ef4444',
                    color: '#991b1b',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: '800',
                    marginBottom: '0.75rem',
                  }}
                >
                  ⚠️ {regErrorMsg}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setRegStep('FORM');
                    setRegErrorMsg('');
                  }}
                  style={{
                    backgroundColor: '#e2e8f0',
                    color: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.6rem 1rem',
                    fontWeight: '800',
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  ← Edit Details
                </button>
                <button
                  type="button"
                  onClick={handleVerifyRegistrationOtp}
                  style={{
                    flex: 1,
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.6rem 1rem',
                    fontWeight: '900',
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  ✓ Verify OTP &amp; Send to CCSMO for Approval
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: REGISTRATION SUBMITTED -> WAITING FOR CCSMO APPROVAL */}
          {regStep === 'SUBMITTED_PENDING_CCSMO' && regSuccessRecord && (
            <div
              style={{
                backgroundColor: '#f0fdf4',
                border: '2px solid #16a34a',
                borderRadius: '12px',
                padding: '1.15rem',
              }}
            >
              <div style={{ fontSize: '1rem', fontWeight: '900', color: '#14532d', marginBottom: '0.4rem' }}>
                ✅ Registration Submitted &amp; Email OTP Verified!
              </div>
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.82rem', color: '#166534', fontWeight: '700' }}>
                Your registration details have been sent to the <strong>Higher Official (CCSMO) Dashboard</strong> for verification and approval.
              </p>
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #86efac',
                  borderRadius: '8px',
                  padding: '0.75rem',
                  fontSize: '0.79rem',
                  lineHeight: 1.6,
                  marginBottom: '0.85rem',
                }}
              >
                <div><strong>Registration ID:</strong> {regSuccessRecord.userId}</div>
                <div><strong>Dashboard Role:</strong> {regSuccessRecord.dashboardRoleLabel}</div>
                {regSuccessRecord.companyName && (
                  <div><strong>Company Name:</strong> {regSuccessRecord.companyName}</div>
                )}
                <div><strong>Staff / Authorised Name:</strong> {regSuccessRecord.staffName}</div>
                <div><strong>Designation:</strong> {regSuccessRecord.designation}</div>
                <div><strong>Mobile Number:</strong> {regSuccessRecord.mobileNumber}</div>
                <div><strong>Email Address:</strong> {regSuccessRecord.emailAddress} (✓ OTP Verified)</div>
                <div>
                  <strong>Current Status:</strong>{' '}
                  <span
                    style={{
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontWeight: '900',
                    }}
                  >
                    PENDING HIGHER OFFICIAL (CCSMO) APPROVAL
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegStep('FORM');
                  setRegStaffName('');
                  setRegCompanyName('');
                  setRegAuthorisedPerson('');
                  setRegDesignation('');
                  setRegMobile('');
                  setRegEmail(CCSMO_MASTER_EMAIL);
                  setRegPassword('');
                  setRegConfirmPassword('');
                  setRegSuccessRecord(null);
                }}
                style={{
                  width: '100%',
                  backgroundColor: '#0b3558',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.6rem',
                  fontWeight: '800',
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                + Register Another Staff / User
              </button>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// HIGHER OFFICIAL (CCSMO) – USER REGISTRATION APPROVAL MODULE
// ============================================================================
export function CcsmoUserApprovalModule({ showToast }) {
  const [users, setUsers] = useState(() => loadRegisteredUsers());
  const [filterTab, setFilterTab] = useState('PENDING'); // 'PENDING' | 'APPROVED' | 'REJECTED_REVOKED' | 'ALL' | 'AUDIT' | 'MASTER_PASS'
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);
  const [auditLogs, setAuditLogs] = useState(() => loadAuthAuditLogs());
  const [newMasterPass, setNewMasterPass] = useState('');
  const [confirmMasterPass, setConfirmMasterPass] = useState('');

  const refreshData = () => {
    setUsers(loadRegisteredUsers());
    setAuditLogs(loadAuthAuditLogs());
  };

  useEffect(() => {
    refreshData();
    const onStorage = () => refreshData();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const pendingUsers = users.filter((u) => u.approvalStatus === 'PENDING');
  const approvedUsers = users.filter((u) => u.approvalStatus === 'APPROVED' && u.isActive);
  const rejectedOrRevokedUsers = users.filter(
    (u) => u.approvalStatus === 'REJECTED' || u.approvalStatus === 'REVOKED' || (!u.isActive && u.approvalStatus !== 'PENDING')
  );

  const displayedUsers =
    filterTab === 'PENDING'
      ? pendingUsers
      : filterTab === 'APPROVED'
      ? approvedUsers
      : filterTab === 'REJECTED_REVOKED'
      ? rejectedOrRevokedUsers
      : users;

  const handleCcsmoAction = async (userObj, actionType) => {
    const actionLabel =
      actionType === 'APPROVE'
        ? 'Approve & Activate'
        : actionType === 'REJECT'
        ? 'Reject Registration'
        : 'Revoke Access (Deactivate)';

    const res = updateRegistrationApprovalByCcsmo(userObj.userId, actionType);
    refreshData();
    if (selectedUserDetail && selectedUserDetail.userId === userObj.userId) {
      setSelectedUserDetail(res.targetUser);
    }

    // Send email notification to the user about CCSMO decision
    if (res.targetUser && res.targetUser.emailAddress) {
      try {
        await fetch('/api/send-etender-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: res.targetUser.emailAddress,
            subject: `[GH Virudhachalam E-Tender] Registration ${res.targetUser.approvalStatus} – ${res.targetUser.dashboardRoleLabel}`,
            text: `Dear ${res.targetUser.staffName},\n\nYour E-Tender Dashboard Registration (${res.targetUser.userId}) for "${res.targetUser.dashboardRoleLabel}" has been ${res.targetUser.approvalStatus} by the Higher Official (CCSMO - ${CCSMO_MASTER_EMAIL}).\n\n${
              actionType === 'APPROVE'
                ? 'Your account is now ACTIVE. You may log in to your respective dashboard using your registered Email / 10-Digit Mobile Number and Password.'
                : 'Your account is currently not active for dashboard login.'
            }\n\nGovernment Hospital, Virudhachalam.`,
          }),
        });
      } catch {}
    }

    if (showToast) {
      showToast(
        `✓ ${actionLabel} completed for ${userObj.staffName} (${userObj.dashboardRoleLabel})`
      );
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '2px solid #dc2626',
        borderRadius: '14px',
        padding: '1.25rem',
        marginBottom: '1.5rem',
        boxShadow: '0 4px 16px rgba(220,38,38,0.08)',
      }}
    >
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          borderBottom: '2px solid #fee2e2',
          paddingBottom: '0.85rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: '900', color: '#991b1b' }}>
            🛡️ Higher Official (CCSMO) – User Registration Approval &amp; Access Control Module
          </h3>
          <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '600', marginTop: '3px' }}>
            Verify, Approve, Reject, or Revoke Dashboard Access for Ward MO, Chief Pharmacist, Tender Assistant, Superintendent, JAO &amp; Company Management
          </div>
        </div>

        {/* Summary Counters */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            style={{
              backgroundColor: '#fef3c7',
              color: '#92400e',
              border: '1.5px solid #f59e0b',
              padding: '4px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: '900',
            }}
          >
            ⏳ Pending: {pendingUsers.length}
          </span>
          <span
            style={{
              backgroundColor: '#dcfce7',
              color: '#166534',
              border: '1.5px solid #22c55e',
              padding: '4px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: '900',
            }}
          >
            ✓ Approved: {approvedUsers.length}
          </span>
          <span
            style={{
              backgroundColor: '#fee2e2',
              color: '#991b1b',
              border: '1.5px solid #ef4444',
              padding: '4px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: '900',
            }}
          >
            🚫 Rejected / Revoked: {rejectedOrRevokedUsers.length}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {[
          { id: 'PENDING', label: `⏳ Pending Users (${pendingUsers.length})` },
          { id: 'APPROVED', label: `✓ Approved Users (${approvedUsers.length})` },
          { id: 'REJECTED_REVOKED', label: `🚫 Rejected / Revoked (${rejectedOrRevokedUsers.length})` },
          { id: 'ALL', label: `📋 All Registered Users (${users.length})` },
          { id: 'AUDIT', label: `📜 Security Audit Log (${auditLogs.length})` },
          { id: 'MASTER_PASS', label: '🔑 CCSMO Master Password' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterTab(tab.id)}
            style={{
              backgroundColor: filterTab === tab.id ? '#991b1b' : '#f1f5f9',
              color: filterTab === tab.id ? '#ffffff' : '#0f172a',
              border: filterTab === tab.id ? '1.5px solid #7f1d1d' : '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '0.45rem 0.95rem',
              fontSize: '0.8rem',
              fontWeight: '800',
              cursor: 'pointer',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content: User Registration Table */}
      {['PENDING', 'APPROVED', 'REJECTED_REVOKED', 'ALL'].includes(filterTab) && (
        <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.81rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#0b3558', color: '#ffffff', textAlign: 'left' }}>
                <th style={{ padding: '9px 10px', border: '1px solid #334155', textAlign: 'center' }}>Sl.No</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155' }}>Staff Name / Company</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155' }}>Designation</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155' }}>Dashboard Role</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155' }}>Mobile No.</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155' }}>Email</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155', textAlign: 'center' }}>Status</th>
                <th style={{ padding: '9px 10px', border: '1px solid #334155', textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {displayedUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      padding: '1.5rem',
                      textAlign: 'center',
                      color: '#64748b',
                      fontWeight: '700',
                    }}
                  >
                    No user registrations found in this view.
                  </td>
                </tr>
              ) : (
                displayedUsers.map((u, idx) => {
                  const statusBadgeStyle =
                    u.approvalStatus === 'APPROVED' && u.isActive
                      ? { bg: '#dcfce7', color: '#166534', text: 'Approved & Active' }
                      : u.approvalStatus === 'PENDING'
                      ? { bg: '#fef3c7', color: '#92400e', text: 'Pending' }
                      : u.approvalStatus === 'REVOKED'
                      ? { bg: '#fee2e2', color: '#991b1b', text: 'Access Revoked' }
                      : { bg: '#fee2e2', color: '#991b1b', text: 'Rejected' };

                  return (
                    <tr
                      key={u.userId}
                      style={{
                        backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>
                        {idx + 1}
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0f172a' }}>
                        <div>{u.staffName}</div>
                        {u.companyName && (
                          <div style={{ fontSize: '0.73rem', color: '#0f766e', fontWeight: '800' }}>
                            🏢 {u.companyName}
                          </div>
                        )}
                        <div style={{ fontSize: '0.68rem', color: '#64748b' }}>ID: {u.userId}</div>
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
                        {u.designation}
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#1e3a8a' }}>
                        {u.dashboardRoleLabel}
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', fontWeight: '800' }}>
                        {u.mobileNumber}
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', color: '#2563eb', fontWeight: '700' }}>
                        <div>{u.emailAddress}</div>
                        {u.otpVerified && (
                          <span style={{ fontSize: '0.66rem', color: '#15803d', fontWeight: '800' }}>
                            ✓ Email OTP Verified
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                        <span
                          style={{
                            backgroundColor: statusBadgeStyle.bg,
                            color: statusBadgeStyle.color,
                            padding: '3px 10px',
                            borderRadius: '999px',
                            fontSize: '0.73rem',
                            fontWeight: '900',
                            display: 'inline-block',
                          }}
                        >
                          {statusBadgeStyle.text}
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'center', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedUserDetail(u)}
                            style={{
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                              border: '1px solid #93c5fd',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              fontSize: '0.73rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                            }}
                          >
                            👁️ View
                          </button>
                          {u.approvalStatus !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => handleCcsmoAction(u, 'APPROVE')}
                              style={{
                                backgroundColor: '#15803d',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '4px 10px',
                                fontSize: '0.73rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                              }}
                            >
                              ✓ Approve
                            </button>
                          )}
                          {u.approvalStatus === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleCcsmoAction(u, 'REJECT')}
                              style={{
                                backgroundColor: '#dc2626',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '4px 10px',
                                fontSize: '0.73rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                              }}
                            >
                              ✕ Reject
                            </button>
                          )}
                          {u.approvalStatus === 'APPROVED' && u.isActive && (
                            <button
                              type="button"
                              onClick={() => handleCcsmoAction(u, 'REVOKE')}
                              style={{
                                backgroundColor: '#b91c1c',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '4px 10px',
                                fontSize: '0.73rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                              }}
                            >
                              🔒 Revoke Access
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab Content: Security Audit Log */}
      {filterTab === 'AUDIT' && (
        <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#0f172a', color: '#ffffff', textAlign: 'left' }}>
                <th style={{ padding: '8px 10px' }}>Timestamp</th>
                <th style={{ padding: '8px 10px' }}>Event</th>
                <th style={{ padding: '8px 10px' }}>User / Actor</th>
                <th style={{ padding: '8px 10px' }}>Dashboard Role</th>
                <th style={{ padding: '8px 10px' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '1rem', textAlign: 'center', color: '#64748b' }}>
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '6px 10px', whiteSpace: 'nowrap', fontWeight: '700' }}>{log.timestamp}</td>
                    <td style={{ padding: '6px 10px', fontWeight: '800', color: '#1e3a8a' }}>{log.action}</td>
                    <td style={{ padding: '6px 10px', fontWeight: '700' }}>{log.actor}</td>
                    <td style={{ padding: '6px 10px' }}>{log.role}</td>
                    <td style={{ padding: '6px 10px', color: '#334155' }}>{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab Content: CCSMO Master Password Update */}
      {filterTab === 'MASTER_PASS' && (
        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            padding: '1rem',
            maxWidth: '460px',
          }}
        >
          <div style={{ fontWeight: '900', color: '#0b3558', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
            🔑 Update Higher Official (CCSMO) Master Password ({CCSMO_MASTER_EMAIL})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <input
              type="password"
              placeholder="New CCSMO Master Password (min 6 chars)"
              value={newMasterPass}
              onChange={(e) => setNewMasterPass(e.target.value)}
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            />
            <input
              type="password"
              placeholder="Confirm New CCSMO Master Password"
              value={confirmMasterPass}
              onChange={(e) => setConfirmMasterPass(e.target.value)}
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            />
            <button
              type="button"
              onClick={() => {
                if (newMasterPass.length < 6 || newMasterPass !== confirmMasterPass) {
                  alert('Passwords must match and be at least 6 characters.');
                  return;
                }
                updateCcsmoMasterPassword(newMasterPass);
                setNewMasterPass('');
                setConfirmMasterPass('');
                refreshData();
                if (showToast) showToast('✓ CCSMO Master Password updated (SHA-256 Encrypted)!');
              }}
              style={{
                backgroundColor: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '0.55rem',
                fontWeight: '800',
                cursor: 'pointer',
              }}
            >
              Save Encrypted Master Password
            </button>
          </div>
        </div>
      )}

      {/* Modal: View Registration Details */}
      {selectedUserDetail && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15,23,42,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '2px solid #0b3558',
              maxWidth: '520px',
              width: '100%',
              padding: '1.35rem',
              boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900', color: '#0b3558' }}>
                👤 User Registration Details – {selectedUserDetail.userId}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                style={{
                  background: '#fee2e2',
                  color: '#991b1b',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontWeight: '900',
                  cursor: 'pointer',
                }}
              >
                ✕ Close
              </button>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem', marginBottom: '1rem' }}>
              <tbody>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Dashboard Role</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#1e3a8a' }}>{selectedUserDetail.dashboardRoleLabel}</td>
                </tr>
                {selectedUserDetail.companyName && (
                  <tr>
                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Company Name</td>
                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800' }}>{selectedUserDetail.companyName}</td>
                  </tr>
                )}
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Staff / Authorised Name</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800' }}>{selectedUserDetail.staffName}</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Designation</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1' }}>{selectedUserDetail.designation}</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Mobile Number</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800' }}>{selectedUserDetail.mobileNumber}</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Email Address</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1' }}>{selectedUserDetail.emailAddress} (✓ OTP Verified)</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Password Security</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', color: '#15803d', fontWeight: '800' }}>🔒 Encrypted (SHA-256 Hashed)</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Registered At</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1' }}>{selectedUserDetail.registeredAt}</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', background: '#f8fafc' }}>Approval Status</td>
                  <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '900' }}>{selectedUserDetail.approvalStatus}</td>
                </tr>
              </tbody>
            </table>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              {selectedUserDetail.approvalStatus !== 'APPROVED' && (
                <button
                  type="button"
                  onClick={() => handleCcsmoAction(selectedUserDetail, 'APPROVE')}
                  style={{
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.55rem 1.1rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  ✓ Approve &amp; Activate Account
                </button>
              )}
              {selectedUserDetail.approvalStatus === 'PENDING' && (
                <button
                  type="button"
                  onClick={() => handleCcsmoAction(selectedUserDetail, 'REJECT')}
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.55rem 1.1rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  ✕ Reject
                </button>
              )}
              {selectedUserDetail.approvalStatus === 'APPROVED' && selectedUserDetail.isActive && (
                <button
                  type="button"
                  onClick={() => handleCcsmoAction(selectedUserDetail, 'REVOKE')}
                  style={{
                    backgroundColor: '#b91c1c',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.55rem 1.1rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  🔒 Revoke Access
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
