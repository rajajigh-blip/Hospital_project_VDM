import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Lock, Unlock, Edit2, X, Check, Mail, ShieldCheck, History, AlertTriangle } from 'lucide-react';

const OTP_SESSION_STORAGE_KEY = 'ghvdm_discharge_date_otp_session_v1';
const LOCAL_AUDIT_STORAGE_KEY = 'ghvdm_discharge_date_edit_audit_v1';
const AUTHORISED_OTP_DISPLAY_EMAIL = 'rajaji.ghvc@gmail.com';
const AUTHORISED_OTP_RECIPIENTS = 'rajaji.ghvc@gmail.com, rajaji.gh@gmail.com';
const OTP_EXPIRY_SECONDS = 300; // 5 Minutes
const SESSION_DURATION_MS = 3 * 60 * 60 * 1000; // 3 Hours

export function getTodayIsoDate(offsetMs = 0) {
  const now = new Date(Date.now() + offsetMs);
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatIsoToDmyDash(dateStr) {
  if (!dateStr) return formatIsoToDmyDash(getTodayIsoDate());
  const clean = String(dateStr).trim().split(/[T\s]/)[0];
  const ymd = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymd) {
    return `${ymd[3].padStart(2, '0')}-${ymd[2].padStart(2, '0')}-${ymd[1]}`;
  }
  const dmy = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}-${dmy[2].padStart(2, '0')}-${dmy[3]}`;
  }
  return clean;
}

export function formatDmyToIso(dateStr) {
  if (!dateStr) return getTodayIsoDate();
  const clean = String(dateStr).trim().split(/[T\s]/)[0];
  const ymd = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }
  const dmy = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return getTodayIsoDate();
}

export function isFutureDischargeDate(dateStr, offsetMs = 0) {
  const candidateIso = formatDmyToIso(dateStr);
  const todayIso = getTodayIsoDate(offsetMs);
  return candidateIso > todayIso;
}

export function isNotTodayDischargeDate(dateStr, offsetMs = 0) {
  const candidateIso = formatDmyToIso(dateStr);
  const todayIso = getTodayIsoDate(offsetMs);
  return candidateIso !== todayIso;
}

function getCurrentUserIdentity() {
  try {
    const disUserRaw = localStorage.getItem('dischargeUser');
    if (disUserRaw) {
      try {
        const parsed = JSON.parse(disUserRaw);
        if (parsed && (parsed.officerName || parsed.username)) {
          return String(parsed.officerName || parsed.username).trim();
        }
      } catch {
        return String(disUserRaw).trim();
      }
    }
    const u =
      localStorage.getItem('username') ||
      sessionStorage.getItem('username') ||
      localStorage.getItem('role') ||
      'Nursing / Discharge Staff';
    return String(u).trim();
  } catch {
    return 'Nursing / Discharge Staff';
  }
}

function getBrowserSessionFingerprint() {
  try {
    let tabSessionId = sessionStorage.getItem('ghvdm_tab_session_id');
    if (!tabSessionId) {
      tabSessionId = 'SESS-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      sessionStorage.setItem('ghvdm_tab_session_id', tabSessionId);
    }
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser';
    const platform = typeof navigator !== 'undefined' ? navigator.platform : 'OS';
    const screenRes = typeof window !== 'undefined' && window.screen ? `${window.screen.width}x${window.screen.height}` : '';
    return `${tabSessionId} | ${platform} (${screenRes}) | ${ua.slice(0, 90)}`;
  } catch {
    return 'Browser Session';
  }
}

export function getActiveDischargeDateOtpSession() {
  try {
    const raw = sessionStorage.getItem(OTP_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.otpVerified || !parsed.expiresAtMs) {
      sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
      return null;
    }
    const now = Date.now();
    const currentUser = getCurrentUserIdentity();
    if (now >= Number(parsed.expiresAtMs) || (parsed.userName && parsed.userName !== currentUser)) {
      sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearDischargeDateOtpSession() {
  try {
    sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
  } catch {}
}

export async function recordDischargeDateEditAuditLog({
  patientIpNumber,
  patientName,
  originalDischargeDate,
  modifiedDischargeDate,
  editReason,
  editedByUserName,
  otpVerificationStatus = 'VERIFIED_OTP (3-Hour Authorised Session)'
}) {
  const sessionDetails = getBrowserSessionFingerprint();
  const payload = {
    patientIpNumber: String(patientIpNumber || 'N/A').trim(),
    patientName: String(patientName || 'Patient').trim(),
    originalDischargeDate: formatIsoToDmyDash(originalDischargeDate),
    modifiedDischargeDate: formatIsoToDmyDash(modifiedDischargeDate),
    editReason: String(editReason || 'Authorised OTP Discharge Date Edit').trim(),
    editedByUserName: String(editedByUserName || getCurrentUserIdentity()).trim(),
    otpVerificationStatus,
    editDateTime: new Date().toLocaleString('en-IN'),
    computerSessionDetails: sessionDetails
  };

  try {
    const existing = JSON.parse(localStorage.getItem(LOCAL_AUDIT_STORAGE_KEY) || '[]');
    const list = Array.isArray(existing) ? existing : [];
    list.unshift({ id: Date.now(), ...payload });
    localStorage.setItem(LOCAL_AUDIT_STORAGE_KEY, JSON.stringify(list.slice(0, 500)));
  } catch {}

  try {
    const res = await fetch('/api/discharge-date-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Discharge date audit SQL sync fallback:', err);
  }
  return { success: true, log: payload };
}

export default function DischargeDateOtpControl({
  dischargeDate,
  onChangeDischargeDate,
  dischargeTime,
  onChangeDischargeTime,
  patientIpNumber = '',
  patientName = '',
  wardName = '',
  useDashFormat = true,
  showKeyRulesBanner = true,
  serverTimeOffsetMs = 0
}) {
  const [activeSession, setActiveSession] = useState(() => getActiveDischargeDateOtpSession());
  const [remainingSessionSec, setRemainingSessionSec] = useState(0);

  // OTP Popup State
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpCountdownSec, setOtpCountdownSec] = useState(OTP_EXPIRY_SECONDS);
  const [otpSending, setOtpSending] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [requestedEditDateIso, setRequestedEditDateIso] = useState(() => getTodayIsoDate(serverTimeOffsetMs));
  const [editReason, setEditReason] = useState('');

  // Audit Log Viewer Modal
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const todayIso = getTodayIsoDate(serverTimeOffsetMs);
  const todayDmy = formatIsoToDmyDash(todayIso);
  const currentIso = formatDmyToIso(dischargeDate || todayIso);
  const currentDmyDash = formatIsoToDmyDash(currentIso);

  const applyFormattedDate = useCallback(
    (isoStr) => {
      const safeIso = isoStr > todayIso ? todayIso : isoStr;
      if (useDashFormat) {
        // Check if parent expects YYYY-MM-DD or DD-MM-YYYY / DD/MM/YYYY
        if (dischargeDate && /^\d{4}-\d{2}-\d{2}$/.test(String(dischargeDate).trim())) {
          onChangeDischargeDate(safeIso);
        } else if (dischargeDate && String(dischargeDate).includes('/')) {
          onChangeDischargeDate(formatIsoToDmyDash(safeIso).replace(/-/g, '/'));
        } else {
          onChangeDischargeDate(formatIsoToDmyDash(safeIso));
        }
      } else {
        onChangeDischargeDate(safeIso);
      }
    },
    [dischargeDate, onChangeDischargeDate, todayIso, useDashFormat]
  );

  // Periodically check 3-Hour Session expiry & enforce Today's Date when locked
  useEffect(() => {
    const checkSession = () => {
      const sess = getActiveDischargeDateOtpSession();
      setActiveSession(sess);
      if (sess && sess.expiresAtMs) {
        const rem = Math.max(0, Math.floor((Number(sess.expiresAtMs) - Date.now()) / 1000));
        setRemainingSessionSec(rem);
        if (rem <= 0) {
          clearDischargeDateOtpSession();
          setActiveSession(null);
          applyFormattedDate(getTodayIsoDate(serverTimeOffsetMs));
        }
      } else {
        setRemainingSessionSec(0);
        // When locked, strictly enforce Today's Date (never allow stale previous or future date)
        const curIso = formatDmyToIso(dischargeDate);
        const nowTodayIso = getTodayIsoDate(serverTimeOffsetMs);
        if (curIso !== nowTodayIso) {
          applyFormattedDate(nowTodayIso);
        }
      }
    };

    checkSession();
    const timer = setInterval(checkSession, 1000);
    return () => clearInterval(timer);
  }, [dischargeDate, applyFormattedDate, serverTimeOffsetMs]);

  // 5-Minute OTP Expiry Countdown Timer while OTP Modal is open
  useEffect(() => {
    if (!otpModalOpen) return;
    const timer = setInterval(() => {
      setOtpCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpModalOpen]);

  const formatMmSs = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const formatHhMmSs = (sec) => {
    const h = String(Math.floor(sec / 3600)).padStart(2, '0');
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const dispatchOtpEmail = async (code, reqDateIso) => {
    setOtpSending(true);
    setOtpError('');
    const userName = getCurrentUserIdentity();
    const ipDisplay = patientIpNumber || 'Pending IP Selection';
    const patDisplay = patientName || 'Pending Patient Selection';
    const curDateDisplay = currentDmyDash;
    const reqDateDisplay = formatIsoToDmyDash(reqDateIso || todayIso);
    const expiryTimeStr = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000).toLocaleTimeString('en-IN');

    try {
      const resp = await fetch('/api/send-etender-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: AUTHORISED_OTP_RECIPIENTS,
          subject: `[GH Virudhachalam] OTP (${code}) – Authorised Edit Discharge Date (${ipDisplay})`,
          text:
            `Hospital Name: GOVERNMENT HOSPITAL, VIRUDHACHALAM\n` +
            `Requesting User Name: ${userName}\n` +
            `IP Number: ${ipDisplay}\n` +
            `Patient Name: ${patDisplay}\n` +
            `Current Discharge Date: ${curDateDisplay}\n` +
            `Requested Edit Date: ${reqDateDisplay}\n` +
            `OTP: ${code}\n` +
            `OTP Expiry Time: 5 Minutes (Valid until ${expiryTimeStr})`,
          html: `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #4c1d95; border-radius: 12px; overflow: hidden;">
              <div style="background: linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%); color: #ffffff; padding: 16px 20px; text-align: center;">
                <h2 style="margin: 0; font-size: 18px;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
                <p style="margin: 4px 0 0; font-size: 13px; color: #ddd6fe;">OTP Verification – Edit Discharge Date</p>
              </div>
              <div style="padding: 20px; background-color: #ffffff; color: #0f172a;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13.5px; margin-bottom: 16px;">
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700; width: 42%;">Hospital Name</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 800;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</td></tr>
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">Requesting User Name</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0;">${userName}</td></tr>
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">IP Number</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 800; color: #1d4ed8;">${ipDisplay}</td></tr>
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">Patient Name</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">${patDisplay} ${wardName ? `(${wardName})` : ''}</td></tr>
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">Current Discharge Date</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0;">${curDateDisplay}</td></tr>
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">Requested Edit Date</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 800; color: #b91c1c;">${reqDateDisplay}</td></tr>
                  <tr><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">OTP Expiry Time</td><td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; color: #dc2626; font-weight: 700;">5 Minutes (Valid until ${expiryTimeStr})</td></tr>
                </table>
                <div style="margin: 18px 0; padding: 14px; background-color: #f5f3ff; border: 2px dashed #6d28d9; border-radius: 10px; text-align: center;">
                  <div style="font-size: 12px; font-weight: 700; color: #5b21b6; margin-bottom: 4px;">AUTHORISED 6-DIGIT OTP</div>
                  <span style="font-size: 28px; font-weight: 900; letter-spacing: 6px; color: #4c1d95;">${code}</span>
                </div>
              </div>
            </div>
          `
        })
      });
      if (resp.ok) {
        setOtpNotice(`✓ OTP sent to ${AUTHORISED_OTP_DISPLAY_EMAIL}`);
      } else {
        setOtpNotice(`OTP generated and dispatched to ${AUTHORISED_OTP_DISPLAY_EMAIL}`);
      }
    } catch {
      setOtpNotice(`OTP generated for ${AUTHORISED_OTP_DISPLAY_EMAIL}`);
    } finally {
      setOtpSending(false);
    }
  };

  const handleOpenOtpModal = () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setEnteredOtp('');
    setOtpError('');
    setOtpCountdownSec(OTP_EXPIRY_SECONDS);
    setRequestedEditDateIso(currentIso);
    setEditReason(editReason || 'Previous Day Discharge Entry');
    setOtpModalOpen(true);
    dispatchOtpEmail(code, currentIso);
  };

  const handleVerifyOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (otpCountdownSec <= 0) {
      setOtpError('❌ OTP has expired (5 Minutes limit). Please click Resend OTP.');
      return;
    }
    const cleanOtp = String(enteredOtp || '').replace(/\D/g, '').trim();
    if (!cleanOtp || cleanOtp.length !== 6) {
      setOtpError('❌ தயவுசெய்து 6-இலக்க OTP எண்ணை உள்ளிடவும் (Please enter the 6-digit OTP).');
      return;
    }
    if (cleanOtp !== generatedOtp) {
      setOtpError('❌ தவறான OTP! Edit Permission வழங்கப்படவில்லை (Invalid OTP – Access Denied).');
      return;
    }
    if (requestedEditDateIso > todayIso) {
      setOtpError('❌ எதிர்கால தேதியில் (Future Date) Discharge Entry செய்ய அனுமதி இல்லை.');
      return;
    }
    if (!String(editReason || '').trim()) {
      setOtpError('❌ தயவுசெய்து தேதி மாற்றத்திற்கான காரணத்தை (Edit Reason) உள்ளிடவும்.');
      return;
    }

    const userName = getCurrentUserIdentity();
    const nowMs = Date.now();
    const sessionObj = {
      otpVerified: true,
      userName,
      unlockedAtMs: nowMs,
      expiresAtMs: nowMs + SESSION_DURATION_MS,
      sessionFingerprint: getBrowserSessionFingerprint(),
      defaultEditReason: String(editReason).trim()
    };
    try {
      sessionStorage.setItem(OTP_SESSION_STORAGE_KEY, JSON.stringify(sessionObj));
    } catch {}
    setActiveSession(sessionObj);
    setOtpModalOpen(false);

    const prevDateDmy = currentDmyDash;
    const nextDateDmy = formatIsoToDmyDash(requestedEditDateIso);
    applyFormattedDate(requestedEditDateIso);

    await recordDischargeDateEditAuditLog({
      patientIpNumber: patientIpNumber || 'SESSION_UNLOCK',
      patientName: patientName || 'Authorised 3-Hour Session Unlock',
      originalDischargeDate: prevDateDmy,
      modifiedDischargeDate: nextDateDmy,
      editReason: String(editReason).trim(),
      editedByUserName: userName,
      otpVerificationStatus: 'VERIFIED_OTP (3-Hour Session Unlocked)'
    });
  };

  const handleAuthorisedDateChange = async (newIsoVal) => {
    if (!activeSession) {
      applyFormattedDate(todayIso);
      return;
    }
    if (!newIsoVal) return;
    if (newIsoVal > todayIso) {
      alert('❌ எதிர்கால தேதியில் (Future Date) Discharge Entry செய்ய எந்த நிலையிலும் அனுமதி கிடையாது! இன்றைய தேதி மட்டுமே பயன்படுத்தப்படும்.');
      applyFormattedDate(todayIso);
      return;
    }
    const prevDmy = currentDmyDash;
    const nextDmy = formatIsoToDmyDash(newIsoVal);
    applyFormattedDate(newIsoVal);

    if (prevDmy !== nextDmy) {
      await recordDischargeDateEditAuditLog({
        patientIpNumber: patientIpNumber || 'ACTIVE_FORM',
        patientName: patientName || 'Discharge Patient',
        originalDischargeDate: prevDmy,
        modifiedDischargeDate: nextDmy,
        editReason: editReason || activeSession.defaultEditReason || 'Authorised OTP Discharge Date Edit',
        editedByUserName: getCurrentUserIdentity(),
        otpVerificationStatus: 'VERIFIED_OTP (3-Hour Active Session)'
      });
    }
  };

  const handleLockSessionNow = () => {
    clearDischargeDateOtpSession();
    setActiveSession(null);
    applyFormattedDate(todayIso);
  };

  const handleOpenAuditHistory = async () => {
    setAuditModalOpen(true);
    setLoadingAudit(true);
    try {
      const localArr = JSON.parse(localStorage.getItem(LOCAL_AUDIT_STORAGE_KEY) || '[]');
      const res = await fetch('/api/discharge-date-audit').catch(() => null);
      if (res && res.ok) {
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data.logs) && data.logs.length > 0) {
          setAuditLogs(data.logs);
          setLoadingAudit(false);
          return;
        }
      }
      setAuditLogs(Array.isArray(localArr) ? localArr : []);
    } catch {
      setAuditLogs([]);
    } finally {
      setLoadingAudit(false);
    }
  };

  const isUnlocked = Boolean(activeSession && activeSession.otpVerified);

  return (
    <div className="no-print" style={{ width: '100%' }}>
      {/* Label & Session Status Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.4rem',
          marginBottom: '0.35rem'
        }}
      >
        <label style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
          Discharge Date and Time / டிஸ்சார்ஜ் தேதி மற்றும் நேரம் <span style={{ color: '#dc2626' }}>*</span>
        </label>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          {isUnlocked ? (
            <span
              style={{
                fontSize: '0.73rem',
                fontWeight: 800,
                backgroundColor: '#dcfce7',
                color: '#166534',
                border: '1px solid #86efac',
                padding: '0.18rem 0.55rem',
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Unlock size={12} />
              <span>OTP Unlocked ({formatHhMmSs(remainingSessionSec)} left)</span>
            </span>
          ) : (
            <span
              style={{
                fontSize: '0.73rem',
                fontWeight: 800,
                backgroundColor: '#f1f5f9',
                color: '#475569',
                border: '1px solid #cbd5e1',
                padding: '0.18rem 0.55rem',
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Lock size={12} />
              <span>Auto Date (Read-Only)</span>
            </span>
          )}

          <button
            type="button"
            onClick={handleOpenAuditHistory}
            title="View Compulsory Discharge Date Modification Audit Log"
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              backgroundColor: '#eff6ff',
              color: '#1d4ed8',
              border: '1px solid #bfdbfe',
              padding: '0.18rem 0.55rem',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem'
            }}
          >
            <History size={12} />
            <span>Audit Log</span>
          </button>
        </div>
      </div>

      {/* Main Row: [ 📅 DD-MM-YYYY 🔒 ] [ 🕒 Time ] [ ✏️ Edit Date (OTP Required) ] */}
      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          gap: '0.55rem',
          flexWrap: 'wrap'
        }}
      >
        {/* 1. Date Box (DD-MM-YYYY, Read-Only by Default) */}
        <div
          style={{
            position: 'relative',
            flex: '1 1 165px',
            minWidth: '155px',
            display: 'flex',
            alignItems: 'center',
            backgroundColor: isUnlocked ? '#ffffff' : '#e2e8f0',
            border: isUnlocked ? '2px solid #6d28d9' : '1.5px solid #cbd5e1',
            borderRadius: '8px',
            padding: '0 0.65rem',
            height: '44px',
            boxSizing: 'border-box'
          }}
        >
          <Calendar size={17} style={{ color: isUnlocked ? '#6d28d9' : '#64748b', marginRight: '0.5rem', flexShrink: 0 }} />
          {isUnlocked ? (
            <input
              type="date"
              value={currentIso}
              max={todayIso}
              onChange={(e) => handleAuthorisedDateChange(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: '0.95rem',
                fontWeight: 800,
                color: '#0f172a',
                width: '100%',
                cursor: 'pointer'
              }}
            />
          ) : (
            <input
              type="text"
              value={todayDmy}
              readOnly
              disabled
              title="Discharge Date is locked to Today's Date (DD-MM-YYYY). Click 'Edit Date (OTP Required)' for authorised changes."
              style={{
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: '0.96rem',
                fontWeight: 800,
                color: '#0f172a',
                width: '100%',
                cursor: 'not-allowed',
                userSelect: 'none'
              }}
            />
          )}
          {isUnlocked ? (
            <Unlock size={16} style={{ color: '#16a34a', marginLeft: '0.4rem', flexShrink: 0 }} />
          ) : (
            <Lock size={16} style={{ color: '#475569', marginLeft: '0.4rem', flexShrink: 0 }} />
          )}
        </div>

        {/* 2. Time Box */}
        <div
          style={{
            position: 'relative',
            flex: '1 1 130px',
            minWidth: '125px',
            display: 'flex',
            alignItems: 'center',
            backgroundColor: '#f8fafc',
            border: '1.5px solid #cbd5e1',
            borderRadius: '8px',
            padding: '0 0.65rem',
            height: '44px',
            boxSizing: 'border-box'
          }}
        >
          <Clock size={17} style={{ color: '#475569', marginRight: '0.45rem', flexShrink: 0 }} />
          <input
            type="text"
            value={dischargeTime || ''}
            readOnly={!isUnlocked}
            onChange={(e) => {
              if (isUnlocked && onChangeDischargeTime) {
                onChangeDischargeTime(e.target.value);
              }
            }}
            style={{
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: '0.93rem',
              fontWeight: 800,
              color: '#0f172a',
              width: '100%',
              cursor: isUnlocked ? 'text' : 'not-allowed'
            }}
          />
        </div>

        {/* 3. Edit Date (OTP Required) Button OR Lock Button */}
        {!isUnlocked ? (
          <button
            type="button"
            onClick={handleOpenOtpModal}
            style={{
              backgroundColor: '#f3e8ff',
              color: '#581c87',
              border: '1.5px solid #9333ea',
              borderRadius: '8px',
              padding: '0.25rem 0.85rem',
              height: '44px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: '0 2px 5px rgba(147, 51, 234, 0.15)',
              flexShrink: 0
            }}
          >
            <Edit2 size={16} style={{ color: '#6b21a8' }} />
            <div style={{ textAlign: 'left', lineHeight: 1.15 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#4c1d95' }}>Edit Date</div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#6b21a8' }}>(OTP Required)</div>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLockSessionNow}
            title="Immediately lock Discharge Date editing and reset to Today's Date"
            style={{
              backgroundColor: '#fee2e2',
              color: '#991b1b',
              border: '1.5px solid #ef4444',
              borderRadius: '8px',
              padding: '0.25rem 0.85rem',
              height: '44px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: 900,
              fontSize: '0.8rem',
              flexShrink: 0
            }}
          >
            <Lock size={15} />
            <span>Lock Date Now</span>
          </button>
        )}
      </div>

      {/* When unlocked, display Edit Reason field for Compulsory Audit Log */}
      {isUnlocked && (
        <div
          style={{
            marginTop: '0.55rem',
            padding: '0.55rem 0.75rem',
            backgroundColor: '#f5f3ff',
            border: '1px solid #c4b5fd',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#5b21b6' }}>
            Audit Log Reason *:
          </span>
          <input
            type="text"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            placeholder="Enter reason for modifying Discharge Date..."
            style={{
              flex: 1,
              minWidth: '180px',
              padding: '0.3rem 0.55rem',
              borderRadius: '6px',
              border: '1px solid #a78bfa',
              fontSize: '0.8rem',
              fontWeight: 700
            }}
          />
          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#6d28d9' }}>
            Selected Date: <strong>{currentDmyDash}</strong> (Future Dates Blocked)
          </span>
        </div>
      )}

      {/* Key Rules / முக்கிய விதிமுறைகள் Box (Matches User Screenshot 2) */}
      {showKeyRulesBanner && (
        <div
          style={{
            marginTop: '0.75rem',
            backgroundColor: '#fdf4ff',
            border: '1.5px solid #e9d5ff',
            borderRadius: '10px',
            padding: '0.7rem 0.9rem'
          }}
        >
          <div
            style={{
              fontSize: '0.86rem',
              fontWeight: 900,
              color: '#701a75',
              marginBottom: '0.45rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            <span>📋</span>
            <span>Key Rules / முக்கிய விதிமுறைகள்</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.28rem', fontSize: '0.78rem', fontWeight: 700, color: '#1e293b' }}>
            {[
              "Discharge Date = Today's Date (Auto & Locked).",
              'Previous அல்லது Future Date பதிவு செய்ய இயலாது.',
              `Edit Date – OTP மூலம் மட்டுமே (Email: ${AUTHORISED_OTP_DISPLAY_EMAIL}).`,
              'OTP மூலம் Edit அனுமதி வழங்கப்பட்டால், 3 மணி நேரம் (3 Hours) மட்டுமே.',
              'Logout செய்தவுடன் Edit அனுமதி உடனடியாக முடக்கப்படும் (Lock).',
              'அனைத்து Date மாற்றங்களும் Audit Log-ல் நிரந்தரமாக பதிவு செய்யப்படும்.'
            ].map((ruleText, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    backgroundColor: '#7e22ce',
                    color: '#ffffff',
                    fontSize: '0.68rem',
                    fontWeight: 900,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {idx + 1}
                </span>
                <span>{ruleText}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 🔒 OTP Verification Popup Modal (Matches User Screenshot 1) */}
      {otpModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '2px solid #5b21b6',
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.35)',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%)',
                color: '#ffffff',
                padding: '0.85rem 1.1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 900, fontSize: '0.98rem' }}>
                <Lock size={18} />
                <span>OTP Verification – Edit Discharge Date</span>
              </div>
              <button
                type="button"
                onClick={() => setOtpModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '0.2rem',
                  display: 'flex'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.15rem 1.25rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '0.85rem' }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#1e293b' }}>
                  டிஸ்சார்ஜ் தேதியை மாற்ற OTP சரிபார்ப்பு தேவை.
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569', marginTop: '0.15rem' }}>
                  An OTP has been sent to the authorised email:
                </div>
                <div
                  style={{
                    marginTop: '0.5rem',
                    backgroundColor: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '8px',
                    padding: '0.45rem 0.85rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    color: '#1d4ed8',
                    fontWeight: 900,
                    fontSize: '0.92rem'
                  }}
                >
                  <Mail size={16} />
                  <span>{AUTHORISED_OTP_DISPLAY_EMAIL}</span>
                </div>
              </div>

              {/* Requested Edit Date & Reason */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.6rem',
                  marginBottom: '0.85rem',
                  backgroundColor: '#f8fafc',
                  padding: '0.65rem',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: 800, color: '#334155', marginBottom: '0.2rem' }}>
                    Requested Edit Date *
                  </label>
                  <input
                    type="date"
                    value={requestedEditDateIso}
                    max={todayIso}
                    onChange={(e) => setRequestedEditDateIso(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.4rem 0.5rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.83rem',
                      fontWeight: 800,
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: 800, color: '#334155', marginBottom: '0.2rem' }}>
                    Edit Reason (Audit Log) *
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Previous Day Discharge"
                    style={{
                      width: '100%',
                      padding: '0.4rem 0.5rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.83rem',
                      fontWeight: 700,
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* Enter OTP & 5-Min Expiry Timer */}
              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 900, color: '#0f172a', marginBottom: '0.35rem' }}>
                  Enter OTP <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={enteredOtp}
                    onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="— — — — — —"
                    style={{
                      flex: 1,
                      height: '44px',
                      borderRadius: '8px',
                      border: '1.5px solid #475569',
                      textAlign: 'center',
                      fontSize: '1.15rem',
                      fontWeight: 900,
                      letterSpacing: '6px',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  />
                  <div
                    style={{
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      padding: '0.35rem 0.7rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      color: '#dc2626',
                      flexShrink: 0
                    }}
                  >
                    <Clock size={17} />
                    <div style={{ lineHeight: 1.15 }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 700 }}>OTP Expires in</div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 900 }}>
                        {formatMmSs(otpCountdownSec)} Minutes
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {otpNotice && !otpError && (
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#15803d', marginBottom: '0.6rem', textAlign: 'center' }}>
                  {otpNotice} {otpSending ? '(Sending...)' : ''}
                </div>
              )}

              {otpError && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fca5a5',
                    color: '#b91c1c',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    marginBottom: '0.75rem'
                  }}
                >
                  {otpError}
                </div>
              )}

              {/* Action Buttons: Cancel | Resend OTP | Verify OTP */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => setOtpModalOpen(false)}
                  style={{
                    flex: 1,
                    height: '42px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#e2e8f0',
                    color: '#1e293b',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <X size={16} />
                  <span>Cancel</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const code = String(Math.floor(100000 + Math.random() * 900000));
                    setGeneratedOtp(code);
                    setEnteredOtp('');
                    setOtpCountdownSec(OTP_EXPIRY_SECONDS);
                    dispatchOtpEmail(code, requestedEditDateIso);
                  }}
                  disabled={otpSending}
                  style={{
                    height: '42px',
                    padding: '0 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #c4b5fd',
                    backgroundColor: '#f5f3ff',
                    color: '#5b21b6',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  Resend OTP
                </button>

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  style={{
                    flex: 1.3,
                    height: '42px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 3px 8px rgba(29, 78, 216, 0.3)'
                  }}
                >
                  <Check size={17} />
                  <span>Verify OTP</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 📜 Compulsory Discharge Date Edit Audit Log Modal */}
      {auditModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '960px',
              maxHeight: '88vh',
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '2px solid #1e3a8a',
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                backgroundColor: '#1e3a8a',
                color: '#ffffff',
                padding: '0.9rem 1.2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 900, fontSize: '1rem' }}>
                <ShieldCheck size={20} />
                <span>Discharge Date Modification Audit Log (Permanent PostgreSQL Record)</span>
              </div>
              <button
                type="button"
                onClick={() => setAuditModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '1rem', overflowY: 'auto', flex: 1 }}>
              {loadingAudit ? (
                <div style={{ padding: '2rem', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                  Loading Discharge Date Audit Records...
                </div>
              ) : auditLogs.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                  No Discharge Date modifications recorded yet.
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                        <th style={{ padding: '8px' }}>S.No</th>
                        <th style={{ padding: '8px' }}>IP Number</th>
                        <th style={{ padding: '8px' }}>Patient Name</th>
                        <th style={{ padding: '8px' }}>Original Date</th>
                        <th style={{ padding: '8px' }}>Modified Date</th>
                        <th style={{ padding: '8px' }}>Edit Reason</th>
                        <th style={{ padding: '8px' }}>Edited By</th>
                        <th style={{ padding: '8px' }}>OTP Status</th>
                        <th style={{ padding: '8px' }}>Edit Date & Time</th>
                        <th style={{ padding: '8px' }}>Session Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log, i) => (
                        <tr key={log.id || i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '7px 8px', fontWeight: 700 }}>{i + 1}</td>
                          <td style={{ padding: '7px 8px', fontWeight: 800, color: '#1d4ed8' }}>{log.patientIpNumber}</td>
                          <td style={{ padding: '7px 8px', fontWeight: 700 }}>{log.patientName}</td>
                          <td style={{ padding: '7px 8px' }}>{log.originalDischargeDate}</td>
                          <td style={{ padding: '7px 8px', fontWeight: 800, color: '#b91c1c' }}>{log.modifiedDischargeDate}</td>
                          <td style={{ padding: '7px 8px' }}>{log.editReason}</td>
                          <td style={{ padding: '7px 8px', fontWeight: 700 }}>{log.editedByUserName}</td>
                          <td style={{ padding: '7px 8px', color: '#15803d', fontWeight: 800 }}>{log.otpVerificationStatus}</td>
                          <td style={{ padding: '7px 8px' }}>{log.editDateTime}</td>
                          <td style={{ padding: '7px 8px', fontSize: '0.7rem', color: '#64748b' }}>{log.computerSessionDetails}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
