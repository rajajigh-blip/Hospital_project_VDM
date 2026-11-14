import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Printer,
  CheckCircle2,
  ArrowLeft,
  Send,
  RefreshCw
} from 'lucide-react';

const STORAGE_KEY = 'ghvdm_op_live_registrations_v2';
const COUNTER_KEY = 'ghvdm_op_live_counter_v2';

const SLIP_THEMES = [
  {
    // Slip 1: Blue
    border: '#0284c7',
    headerBg: 'linear-gradient(135deg, #0369a1 0%, #1d4ed8 65%, #0284c7 100%)',
    wavePrimary: '#0284c7',
    waveSecondary: '#38bdf8',
    pillBg: '#eff6ff',
    pillBorder: '#93c5fd',
    iconColor: '#0284c7',
    badgeBg: '#e0f2fe'
  },
  {
    // Slip 2: Green
    border: '#16a34a',
    headerBg: 'linear-gradient(135deg, #065f46 0%, #15803d 65%, #16a34a 100%)',
    wavePrimary: '#16a34a',
    waveSecondary: '#4ade80',
    pillBg: '#f0fdf4',
    pillBorder: '#86efac',
    iconColor: '#15803d',
    badgeBg: '#dcfce7'
  },
  {
    // Slip 3: Purple
    border: '#7c3aed',
    headerBg: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 65%, #7c3aed 100%)',
    wavePrimary: '#7c3aed',
    waveSecondary: '#a78bfa',
    pillBg: '#f5f3ff',
    pillBorder: '#c4b5fd',
    iconColor: '#6d28d9',
    badgeBg: '#ede9fe'
  },
  {
    // Slip 4: Pink / Magenta
    border: '#db2777',
    headerBg: 'linear-gradient(135deg, #831843 0%, #be185d 65%, #db2777 100%)',
    wavePrimary: '#db2777',
    waveSecondary: '#f472b6',
    pillBg: '#fdf2f8',
    pillBorder: '#f9a8d4',
    iconColor: '#be185d',
    badgeBg: '#fce7f3'
  }
];

const formatTodayDDMMYYYY = () => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const formatNowTime12h = () => {
  const now = new Date();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
};

/* Hospital Building SVG Illustration for the top-right of each printed OP Slip */
const HospitalBuildingGraphic = () => (
  <svg width="78" height="48" viewBox="0 0 120 74" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ borderRadius: '6px', overflow: 'hidden', flexShrink: 0 }}>
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#bae6fd" />
      </linearGradient>
    </defs>
    <rect width="120" height="74" fill="url(#skyGrad)" />
    <polygon points="15,28 70,12 70,64 15,66" fill="#f8fafc" stroke="#64748b" strokeWidth="1" />
    <polygon points="70,12 110,24 110,64 70,64" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
    <polygon points="13,26 70,9 112,22 112,25 70,13 13,29" fill="#0284c7" />
    <circle cx="68" cy="20" r="5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
    <rect x="66.8" y="17" width="2.4" height="6" fill="#dc2626" />
    <rect x="65" y="18.8" width="6" height="2.4" fill="#dc2626" />
    <rect x="22" y="30" width="8" height="9" rx="1" fill="#0369a1" />
    <rect x="35" y="27" width="8" height="10" rx="1" fill="#0369a1" />
    <rect x="48" y="24" width="9" height="11" rx="1" fill="#0369a1" />
    <rect x="22" y="44" width="8" height="10" rx="1" fill="#0369a1" />
    <rect x="35" y="42" width="8" height="11" rx="1" fill="#0369a1" />
    <rect x="48" y="40" width="9" height="12" rx="1" fill="#0369a1" />
    <rect x="76" y="26" width="8" height="10" rx="1" fill="#0284c7" />
    <rect x="88" y="29" width="7" height="10" rx="1" fill="#0284c7" />
    <rect x="98" y="31" width="6" height="9" rx="1" fill="#0284c7" />
    <rect x="76" y="41" width="8" height="11" rx="1" fill="#0284c7" />
    <rect x="88" y="43" width="7" height="10" rx="1" fill="#0284c7" />
    <rect x="98" y="45" width="6" height="9" rx="1" fill="#0284c7" />
    <rect x="56" y="52" width="18" height="12" fill="#0f172a" />
    <rect x="53" y="49" width="24" height="4" rx="1" fill="#0284c7" />
    <circle cx="12" cy="60" r="8" fill="#15803d" />
    <circle cx="20" cy="62" r="6" fill="#16a34a" />
    <circle cx="108" cy="60" r="8" fill="#15803d" />
    <circle cx="98" cy="62" r="6" fill="#16a34a" />
    <rect x="0" y="63" width="120" height="11" fill="#16a34a" />
  </svg>
);

/* Single 1/4 A4 OP Slip Component (Used for Epson L6460 A4 4-Slip Printing) */
const OpSlipCard = ({ slip, index }) => {
  const theme = SLIP_THEMES[index % 4];
  const isMale = !slip?.gender || slip?.gender.toLowerCase().startsWith('m') || slip?.gender === 'ஆண்';

  if (!slip) {
    return (
      <div
        className="op-slip-card"
        style={{
          border: `2px dashed ${theme.border}`,
          borderRadius: '16px',
          background: '#ffffff',
          minHeight: '460px'
        }}
      />
    );
  }

  return (
    <div
      className="op-slip-card"
      style={{
        border: `3px solid ${theme.border}`,
        borderRadius: '16px',
        background: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '485px',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div>
        <div
          style={{
            background: theme.headerBg,
            padding: '0.65rem 0.85rem 0.9rem',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            position: 'relative'
          }}
        >
          <div
            style={{
              width: '58px',
              height: '58px',
              borderRadius: '50%',
              background: '#ffffff',
              padding: '2px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              border: '1.5px solid #fde047'
            }}
          >
            <img
              src="/new_logo.jpg"
              alt="Emblem of Tamil Nadu"
              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'contain' }}
            />
          </div>

          <div style={{ flex: 1, textAlign: 'center', minWidth: 0 }}>
            <div
              style={{
                fontSize: '0.92rem',
                fontWeight: 900,
                letterSpacing: '0.3px',
                lineHeight: 1.18,
                color: '#ffffff'
              }}
            >
              GOVERNMENT HOSPITAL,
              <br />
              VIRUDHACHALAM
            </div>
            <div
              style={{
                display: 'inline-block',
                marginTop: '0.3rem',
                background: '#e0f2fe',
                color: '#0f172a',
                fontWeight: 900,
                fontSize: '0.68rem',
                padding: '0.16rem 0.7rem',
                borderRadius: '999px',
                letterSpacing: '0.4px'
              }}
            >
              CUDDALORE DISTRICT
            </div>
          </div>

          <HospitalBuildingGraphic />

          <svg
            viewBox="0 0 400 18"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              bottom: -1,
              left: 0,
              width: '100%',
              height: '12px'
            }}
          >
            <path d="M0,18 Q200,0 400,12 L400,18 L0,18 Z" fill="#facc15" />
            <path d="M0,18 Q210,5 400,15 L400,18 L0,18 Z" fill="#ffffff" />
          </svg>
        </div>

        <div
          style={{
            padding: '0.65rem 0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          {/* Row 1: OP No (Red) + Date & Time */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <div
              style={{
                flex: '1.05',
                border: `1.5px solid ${theme.pillBorder}`,
                background: '#ffffff',
                borderRadius: '999px',
                padding: '0.32rem 0.7rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                whiteSpace: 'nowrap'
              }}
            >
              <span style={{ fontWeight: 900, color: '#1e293b', fontSize: '0.88rem' }}>OP No :</span>
              <span style={{ fontWeight: 900, color: '#dc2626', fontSize: '1.02rem' }}>{slip.opNo}</span>
            </div>

            <div
              style={{
                flex: '1.15',
                border: `1.5px solid ${theme.pillBorder}`,
                background: '#ffffff',
                borderRadius: '999px',
                padding: '0.32rem 0.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                whiteSpace: 'nowrap',
                color: '#0f172a',
                fontWeight: 800,
                fontSize: '0.78rem'
              }}
            >
              <span>📅 {slip.date}</span>
              <span style={{ color: '#94a3b8' }}>|</span>
              <span>🕒 {slip.time}</span>
            </div>
          </div>

          {/* Row 2: Patient Name in Dark Blue */}
          <div
            style={{
              border: `1.5px solid ${theme.pillBorder}`,
              background: theme.pillBg,
              borderRadius: '999px',
              padding: '0.38rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <span
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                background: theme.iconColor,
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.75rem',
                flexShrink: 0
              }}
            >
              👤
            </span>
            <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.92rem' }}>Name :</span>
            <span
              style={{
                fontWeight: 900,
                color: '#0f172a',
                fontSize: '1.08rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {slip.name}
            </span>
          </div>

          {/* Row 3: Age & Gender */}
          <div
            style={{
              border: `1.5px solid ${theme.pillBorder}`,
              background: theme.pillBg,
              borderRadius: '999px',
              padding: '0.36rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.9rem' }}>🗓️</span>
              <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.9rem' }}>Age &nbsp;&nbsp;&nbsp;:</span>
              <span style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.98rem' }}>{slip.age} Years</span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                paddingLeft: '0.6rem',
                borderLeft: `2px solid ${theme.pillBorder}`,
                fontWeight: 900,
                color: '#0f172a',
                fontSize: '0.95rem'
              }}
            >
              <span style={{ color: isMale ? '#0284c7' : '#db2777', fontSize: '1.1rem', fontWeight: 900 }}>
                {isMale ? '♂' : '♀'}
              </span>
              <span>{isMale ? 'Male' : 'Female'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Blank Prescription / Clinical Notes Space */}
      <div style={{ flex: 1, minHeight: '195px', padding: '0.5rem 0.9rem' }}>
        {slip.address && (
          <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
            📍 Address: {slip.address}
          </div>
        )}
      </div>

      {/* Bottom Curved Wave Ribbon */}
      <div style={{ width: '100%', height: '28px', position: 'relative' }}>
        <svg viewBox="0 0 400 36" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }}>
          <path d="M0,6 Q110,34 200,34 Q290,34 400,6 L400,36 L0,36 Z" fill={theme.waveSecondary} opacity="0.55" />
          <path d="M0,14 Q120,36 200,36 Q280,36 400,14 L400,36 L0,36 Z" fill={theme.wavePrimary} />
        </svg>
      </div>
    </div>
  );
};

const OpRegistrationPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const initialViewMode = searchParams.get('view') === 'mobile' ? 'MOBILE' : 'COMPUTER';
  const [uiMode, setUiMode] = useState(initialViewMode);

  // Live patient list received from Step 2 Form / QR Mobile Submissions
  const [patients, setPatients] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [opCounter, setOpCounter] = useState(() => {
    try {
      const saved = localStorage.getItem(COUNTER_KEY);
      if (saved) return parseInt(saved, 10) || 560;
    } catch (e) {}
    return 560;
  });

  // Form fields in Step 2 (Image 2)
  const [nameInput, setNameInput] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [genderInput, setGenderInput] = useState('Male');
  const [addressInput, setAddressInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 3 confirmation box state
  const [lastRegistered, setLastRegistered] = useState(null);

  // Active A4 Sheet Batch Index (4 patients per sheet)
  const totalBatches = Math.max(1, Math.ceil((patients.length || 1) / 4));
  const [selectedBatchIndex, setSelectedBatchIndex] = useState(() =>
    Math.max(0, Math.ceil((patients.length || 1) / 4) - 1)
  );

  // Track which batch indices have already triggered auto-print in this session
  const printedBatchesRef = useRef(new Set());
  const prevCountRef = useRef(patients.length);

  // Refs for Enter key navigation
  const nameRef = useRef(null);
  const ageRef = useRef(null);
  const addressRef = useRef(null);

  // Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
    } catch (e) {}
  }, [patients]);

  useEffect(() => {
    try {
      localStorage.setItem(COUNTER_KEY, String(opCounter));
    } catch (e) {}
  }, [opCounter]);

  // Poll backend `/api/op-registrations` so data submitted from ANY Mobile QR scan immediately appears in OP Registration Dashboard (Image 1)
  useEffect(() => {
    let isMounted = true;

    const fetchLiveRegistrations = async () => {
      try {
        const res = await fetch('/api/op-registrations', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && Array.isArray(data.patients)) {
          setPatients((prev) => {
            if (data.patients.length !== prev.length) {
              const latestBatchIdx = Math.max(0, Math.ceil((data.patients.length || 1) / 4) - 1);
              setSelectedBatchIndex(latestBatchIdx);
              if (data.patients.length > 0) {
                setLastRegistered(data.patients[data.patients.length - 1]);
              }
              // If a new 4th patient just arrived from Mobile QR scan, trigger Auto-Print on Computer Dashboard!
              if (
                data.patients.length > prevCountRef.current &&
                data.patients.length > 0 &&
                data.patients.length % 4 === 0 &&
                !printedBatchesRef.current.has(latestBatchIdx)
              ) {
                printedBatchesRef.current.add(latestBatchIdx);
                setTimeout(() => {
                  window.print();
                }, 500);
              }
              prevCountRef.current = data.patients.length;
              return data.patients;
            }
            return prev;
          });
        }
      } catch (err) {
        // Offline / local fallback
      }
    };

    fetchLiveRegistrations();
    const pollTimer = setInterval(fetchLiveRegistrations, 2500);
    return () => {
      isMounted = false;
      clearInterval(pollTimer);
    };
  }, []);

  // Also listen for same-device cross-tab localStorage events
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (Array.isArray(updated)) {
            setPatients(updated);
            const newestBatchIdx = Math.max(0, Math.ceil((updated.length || 1) / 4) - 1);
            setSelectedBatchIndex(newestBatchIdx);
            if (updated.length > 0) {
              setLastRegistered(updated[updated.length - 1]);
            }
          }
        } catch (err) {}
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Compute current active batch (4 patients per A4 sheet)
  const safeBatchIdx = Math.min(selectedBatchIndex, Math.max(0, totalBatches - 1));
  const currentBatchPatients = patients.slice(safeBatchIdx * 4, safeBatchIdx * 4 + 4);
  const currentBatchCount = currentBatchPatients.length;
  const isBatchFull = currentBatchCount === 4;

  // Handle Step 2 Form Submit -> Sends data to Image 1 (OP Registration Dashboard)
  const handleRegisterSubmit = async (e) => {
    if (e) e.preventDefault();
    const trimmedName = nameInput.trim();
    const trimmedAge = String(ageInput).trim();

    if (!trimmedName) {
      setFormError('தயவுசெய்து நோயாளியின் பெயரை உள்ளிடவும் / Please enter Patient Name');
      nameRef.current?.focus();
      return;
    }
    if (!trimmedAge || isNaN(Number(trimmedAge)) || Number(trimmedAge) <= 0 || Number(trimmedAge) > 130) {
      setFormError('தயவுசெய்து சரியான வயதை உள்ளிடவும் / Please enter valid Age');
      ageRef.current?.focus();
      return;
    }

    setFormError('');
    setIsSubmitting(true);

    const regDate = formatTodayDDMMYYYY();
    const regTime = formatNowTime12h();

    let updatedList = null;
    let createdPatient = null;

    // 1. Save to central PostgreSQL API so Computer Dashboard & Mobile QR stay 100% synced
    try {
      const res = await fetch('/api/op-registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          age: trimmedAge,
          gender: genderInput,
          address: addressInput.trim(),
          date: regDate,
          time: regTime
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.patients)) {
          updatedList = data.patients;
          createdPatient = data.patient || data.patients[data.patients.length - 1];
        }
      }
    } catch (err) {
      // Fallback to local state if offline
    }

    // 2. Local fallback if API didn't return
    if (!updatedList) {
      const nextNum = opCounter + 1;
      const year = new Date().getFullYear();
      const newOpNo = `OP-${year}-${nextNum}`;
      createdPatient = {
        id: `op-${Date.now()}`,
        opNo: newOpNo,
        name: trimmedName,
        age: trimmedAge,
        gender: genderInput,
        address: addressInput.trim(),
        date: regDate,
        time: regTime,
        printed: false
      };
      updatedList = [...patients, createdPatient];
      const newTotal = updatedList.length;
      if (newTotal > 0 && newTotal % 4 === 0) {
        for (let i = newTotal - 4; i < newTotal; i++) {
          updatedList[i] = { ...updatedList[i], printed: true };
        }
      }
      setOpCounter(nextNum);
    }

    const newTotalCount = updatedList.length;
    const newBatchIdx = Math.max(0, Math.ceil(newTotalCount / 4) - 1);
    const countInThisBatch = newTotalCount - newBatchIdx * 4;

    prevCountRef.current = newTotalCount;
    setPatients(updatedList);
    setLastRegistered(createdPatient);
    setSelectedBatchIndex(newBatchIdx);

    // Clear Step 2 form for next patient
    setNameInput('');
    setAgeInput('');
    setAddressInput('');
    setIsSubmitting(false);
    setTimeout(() => nameRef.current?.focus(), 50);

    // Strict 4-Patient Auto-Print Rule: Only when 4th patient is registered (4/4), trigger A4 print!
    if (countInThisBatch === 4 && !printedBatchesRef.current.has(newBatchIdx)) {
      printedBatchesRef.current.add(newBatchIdx);
      setTimeout(() => {
        window.print();
      }, 500);
    }
  };

  // Clear / Reset batch to 0/4
  const handleStartFreshBatch = async () => {
    try {
      await fetch('/api/op-registrations', { method: 'DELETE' });
    } catch (e) {}
    prevCountRef.current = 0;
    printedBatchesRef.current.clear();
    setPatients([]);
    setSelectedBatchIndex(0);
    setLastRegistered(null);
    setNameInput('');
    setAgeInput('');
    setAddressInput('');
    setTimeout(() => nameRef.current?.focus(), 50);
  };

  const qrTargetUrl = 'https://www.ghvdm.org/op-registration?view=mobile';
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(qrTargetUrl)}`;

  return (
    <div
      className="op-reg-page-root"
      style={{
        minHeight: '100vh',
        background: '#eef2f6',
        fontFamily: "'Segoe UI', Roboto, 'Noto Sans Tamil', sans-serif"
      }}
    >
      {/* Print-Only Styles: Prints ONLY the A4 4-Slip Sheet (2×2 Grid, 1/4 A4 each) on Epson L6460 */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 6mm;
          }
          body * {
            visibility: hidden !important;
          }
          #epson-l6460-a4-print-sheet,
          #epson-l6460-a4-print-sheet * {
            visibility: visible !important;
          }
          #epson-l6460-a4-print-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 198mm !important;
            height: 285mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            box-shadow: none !important;
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            grid-template-rows: 1fr 1fr !important;
            gap: 5mm !important;
            z-index: 999999 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #epson-l6460-a4-print-sheet .op-slip-card {
            height: 139mm !important;
            min-height: 139mm !important;
            max-height: 139mm !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* SCREEN UI (Hidden during print) */}
      <div className="no-print" style={{ maxWidth: '1500px', margin: '0 auto', padding: '0.75rem 1rem 2rem' }}>
        {/* TOP HEADER BANNER */}
        <header
          style={{
            background: 'linear-gradient(90deg, #0b2e6b 0%, #15459b 55%, #1e40af 100%)',
            borderRadius: '14px',
            padding: '0.65rem 1.25rem',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.85rem',
            boxShadow: '0 8px 24px rgba(11, 46, 107, 0.25)',
            border: '2px solid #1d4ed8'
          }}
        >
          {/* Left: Back Button + TN Emblem + Hospital Name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => navigate('/departments')}
              style={{
                background: 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                border: '1.5px solid rgba(255,255,255,0.35)',
                borderRadius: '10px',
                padding: '0.48rem 0.85rem',
                fontWeight: 800,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>

            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: '#ffffff',
                padding: '3px',
                boxShadow: '0 3px 10px rgba(0,0,0,0.28)',
                border: '2px solid #facc15',
                flexShrink: 0
              }}
            >
              <img
                src="/new_logo.jpg"
                alt="Tamil Nadu Emblem"
                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'contain' }}
              />
            </div>

            <div>
              <h1
                style={{
                  margin: 0,
                  fontSize: 'clamp(1.05rem, 1.9vw, 1.5rem)',
                  fontWeight: 900,
                  letterSpacing: '0.3px',
                  color: '#ffffff',
                  lineHeight: 1.2
                }}
              >
                அரசு மருத்துவமனை, விருத்தாசலம்
              </h1>
              <div
                style={{
                  fontSize: 'clamp(0.85rem, 1.3vw, 1.1rem)',
                  fontWeight: 800,
                  color: '#e0f2fe',
                  letterSpacing: '0.3px'
                }}
              >
                Government Hospital, Virudhachalam
              </div>
            </div>
          </div>

          {/* Center: Dual Mode Tick Box Selector (Mobile Mode | Computer Mode) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: '#dbeafe',
                border: '2px solid #93c5fd',
                borderRadius: '12px',
                overflow: 'hidden',
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
              }}
            >
              <label
                onClick={() => setUiMode('MOBILE')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.42rem 0.75rem',
                  cursor: 'pointer',
                  background: uiMode === 'MOBILE' ? '#eff6ff' : 'transparent',
                  borderRight: '2px solid #93c5fd'
                }}
              >
                <input
                  type="checkbox"
                  checked={uiMode === 'MOBILE'}
                  onChange={() => setUiMode('MOBILE')}
                  style={{ width: '17px', height: '17px', accentColor: '#2563eb', cursor: 'pointer' }}
                />
                <span
                  style={{
                    background: '#ffffff',
                    border: `1.5px solid ${uiMode === 'MOBILE' ? '#2563eb' : '#93c5fd'}`,
                    borderRadius: '999px',
                    padding: '0.2rem 0.65rem',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    color: '#1d4ed8',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem'
                  }}
                >
                  📱 Mobile Mode
                </span>
              </label>

              <label
                onClick={() => setUiMode('COMPUTER')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.42rem 0.75rem',
                  cursor: 'pointer',
                  background: uiMode === 'COMPUTER' ? '#f5f3ff' : 'transparent'
                }}
              >
                <input
                  type="checkbox"
                  checked={uiMode === 'COMPUTER'}
                  onChange={() => setUiMode('COMPUTER')}
                  style={{ width: '17px', height: '17px', accentColor: '#6d28d9', cursor: 'pointer' }}
                />
                <span
                  style={{
                    background: '#f3e8ff',
                    border: `1.5px solid ${uiMode === 'COMPUTER' ? '#7c3aed' : '#d8b4fe'}`,
                    borderRadius: '999px',
                    padding: '0.2rem 0.65rem',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    color: '#5b21b6',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem'
                  }}
                >
                  🖥️ Computer Mode – (1/1)
                </span>
              </label>
            </div>
          </div>

          {/* Right: White Pill Title Box */}
          <div
            style={{
              background: '#f8fafc',
              color: '#0f172a',
              borderRadius: '14px',
              padding: '0.5rem 1.15rem',
              textAlign: 'center',
              border: '2px solid #93c5fd',
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)'
            }}
          >
            <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0b2e6b' }}>
              வெளிநோயாளர் பதிவு (OP)
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e3a8a' }}>
              OP Registration &amp; OP Slip Printing System
            </div>
          </div>
        </header>

        {/* MOBILE MODE VIEW (When opened via QR Scan or Mobile Mode tickbox) */}
        {uiMode === 'MOBILE' ? (
          <div style={{ maxWidth: '440px', margin: '1.25rem auto' }}>
            <div
              style={{
                background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                border: '2px solid #c4b5fd',
                borderRadius: '20px',
                padding: '1rem',
                boxShadow: '0 10px 28px rgba(109, 40, 217, 0.12)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem' }}>
                <span
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    background: '#6d28d9',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.05rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  2
                </span>
                <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '1.05rem', lineHeight: 1.25 }}>
                  பெயர், வயது பதிவு செய்யவும்
                </div>
              </div>

              <div
                style={{
                  background: '#0f172a',
                  borderRadius: '26px',
                  padding: '10px',
                  border: '3px solid #334155',
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.3)'
                }}
              >
                <div style={{ background: '#ffffff', borderRadius: '18px', overflow: 'hidden' }}>
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #0b2e6b 0%, #1d4ed8 100%)',
                      padding: '0.85rem',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}
                  >
                    <img
                      src="/new_logo.jpg"
                      alt="TN Emblem"
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '50%',
                        background: '#ffffff',
                        padding: '2px',
                        objectFit: 'contain'
                      }}
                    />
                    <div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 900 }}>GH Virudhachalam</div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#bae6fd' }}>
                        OP Registration
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleRegisterSubmit} style={{ padding: '1rem' }}>
                    {formError && (
                      <div
                        style={{
                          background: '#fef2f2',
                          border: '1.5px solid #f87171',
                          color: '#b91c1c',
                          padding: '0.5rem 0.7rem',
                          borderRadius: '8px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          marginBottom: '0.75rem'
                        }}
                      >
                        {formError}
                      </div>
                    )}

                    <div style={{ marginBottom: '0.75rem' }}>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.3rem' }}>
                        👤 பெயர் / Name <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        ref={nameRef}
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            ageRef.current?.focus();
                          }
                        }}
                        placeholder="e.g. Rajamurukan"
                        style={{
                          width: '100%',
                          padding: '0.68rem 0.8rem',
                          borderRadius: '10px',
                          border: '1.5px solid #94a3b8',
                          fontSize: '0.95rem',
                          fontWeight: 800,
                          color: '#0f172a',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.75rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.3rem' }}>
                          🗓️ வயது / Age <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <input
                          ref={ageRef}
                          type="number"
                          min="1"
                          max="130"
                          value={ageInput}
                          onChange={(e) => setAgeInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addressRef.current?.focus();
                            }
                          }}
                          placeholder="53"
                          style={{
                            width: '100%',
                            padding: '0.68rem 0.75rem',
                            borderRadius: '10px',
                            border: '1.5px solid #94a3b8',
                            fontSize: '0.95rem',
                            fontWeight: 800,
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.3rem' }}>
                          ⚧ Gender <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <select
                          value={genderInput}
                          onChange={(e) => setGenderInput(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.68rem 0.5rem',
                            borderRadius: '10px',
                            border: '1.5px solid #94a3b8',
                            fontSize: '0.9rem',
                            fontWeight: 800,
                            color: '#0f172a',
                            background: '#ffffff',
                            boxSizing: 'border-box'
                          }}
                        >
                          <option value="Male">Male / ஆண்</option>
                          <option value="Female">Female / பெண்</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ marginBottom: '0.9rem' }}>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.3rem' }}>
                        📍 முகவரி / Address (விருப்பம்)
                      </label>
                      <input
                        ref={addressRef}
                        type="text"
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder="(விருப்பம் / Optional)"
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.8rem',
                          borderRadius: '10px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.9rem',
                          fontWeight: 700,
                          color: '#0f172a',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      style={{
                        width: '100%',
                        background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '12px',
                        padding: '0.75rem',
                        fontWeight: 900,
                        fontSize: '1rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        boxShadow: '0 4px 12px rgba(22, 163, 74, 0.3)'
                      }}
                    >
                      <Send size={18} />
                      <div style={{ lineHeight: 1.15 }}>
                        <div>பதிவு செய்</div>
                        <div style={{ fontSize: '0.82rem' }}>Submit</div>
                      </div>
                    </button>
                  </form>
                </div>
              </div>

              {/* Step 3 Confirmation */}
              <div style={{ textAlign: 'center', color: '#6d28d9', fontSize: '1.3rem', fontWeight: 900, margin: '0.4rem 0' }}>
                ⬇
              </div>

              <div
                style={{
                  background: '#f0fdf4',
                  border: '2px solid #4ade80',
                  borderRadius: '14px',
                  padding: '0.75rem',
                  textAlign: 'center'
                }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    color: '#15803d',
                    fontWeight: 900,
                    fontSize: '0.98rem'
                  }}
                >
                  <CheckCircle2 size={19} />
                  <span>பதிவு வெற்றி!</span>
                </div>
                <div
                  style={{
                    marginTop: '0.35rem',
                    background: '#ffffff',
                    borderRadius: '8px',
                    padding: '0.4rem 0.6rem',
                    border: '1px solid #bbf7d0',
                    fontWeight: 900,
                    fontSize: '1.05rem',
                    color: '#0f172a'
                  }}
                >
                  OP No : <span style={{ color: '#dc2626' }}>{lastRegistered?.opNo || '—'}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* COMPUTER MODE: LEFT = IMAGE 2 (QR + MOBILE REGISTRATION FORM), RIGHT = IMAGE 1 (OP REGISTRATION DASHBOARD RECEIVING LIVE DATA FROM IMAGE 2) */
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '320px minmax(0, 1fr)',
              gap: '1.25rem',
              marginTop: '1rem',
              alignItems: 'start'
            }}
          >
            {/* ================= LEFT COLUMN (IMAGE 2): 1. QR CODE -> 2. MOBILE INPUT FORM -> 3. OP NO CONFIRMATION ================= */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
              {/* STEP 1: QR Code Scan Card */}
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                  border: '2px solid #c4b5fd',
                  borderRadius: '16px',
                  padding: '0.85rem',
                  textAlign: 'center',
                  boxShadow: '0 4px 12px rgba(109, 40, 217, 0.08)',
                  boxSizing: 'border-box'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.55rem' }}>
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: '#6d28d9',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '1rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    1
                  </span>
                  <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '0.96rem', textAlign: 'left', lineHeight: 1.25 }}>
                    QR Code-ஐ
                    <br />
                    Scan செய்யவும்
                  </div>
                </div>

                <div
                  style={{
                    background: '#ffffff',
                    padding: '0.55rem',
                    borderRadius: '12px',
                    border: '2px solid #cbd5e1',
                    display: 'inline-block'
                  }}
                >
                  <img
                    src={qrImageUrl}
                    alt="GH Virudhachalam OP Registration QR Code"
                    style={{ width: '136px', height: '136px', display: 'block' }}
                  />
                </div>
                <div style={{ fontSize: '0.72rem', color: '#4c1d95', fontWeight: 700, marginTop: '0.35rem' }}>
                  📱 Scan for Mobile Self-Registration
                </div>
              </div>

              {/* Purple Down Arrow */}
              <div style={{ color: '#6d28d9', fontSize: '1.35rem', fontWeight: 900, lineHeight: 1 }}>⬇</div>

              {/* STEP 2: Mobile Phone Registration Card */}
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                  border: '2px solid #c4b5fd',
                  borderRadius: '16px',
                  padding: '0.85rem',
                  boxShadow: '0 4px 12px rgba(109, 40, 217, 0.08)',
                  boxSizing: 'border-box'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.65rem' }}>
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: '#6d28d9',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '1rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    2
                  </span>
                  <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '0.96rem', lineHeight: 1.25 }}>
                    பெயர், வயது
                    <br />
                    பதிவு செய்யவும்
                  </div>
                </div>

                {/* Smartphone Mockup Frame */}
                <div
                  style={{
                    background: '#0f172a',
                    borderRadius: '24px',
                    padding: '8px',
                    border: '3px solid #334155',
                    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.25)'
                  }}
                >
                  <div style={{ background: '#ffffff', borderRadius: '17px', overflow: 'hidden' }}>
                    {/* Phone Header */}
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #0b2e6b 0%, #1d4ed8 100%)',
                        padding: '0.55rem 0.65rem',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}
                    >
                      <img
                        src="/new_logo.jpg"
                        alt="Logo"
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '50%',
                          background: '#ffffff',
                          padding: '1.5px',
                          objectFit: 'contain'
                        }}
                      />
                      <div style={{ lineHeight: 1.15 }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: 900 }}>GH Virudhachalam</div>
                        <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#bae6fd' }}>OP Registration</div>
                      </div>
                    </div>

                    {/* Phone Form */}
                    <form onSubmit={handleRegisterSubmit} style={{ padding: '0.7rem' }}>
                      {formError && (
                        <div
                          style={{
                            background: '#fef2f2',
                            border: '1px solid #f87171',
                            color: '#b91c1c',
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            marginBottom: '0.45rem'
                          }}
                        >
                          {formError}
                        </div>
                      )}

                      <div style={{ marginBottom: '0.55rem' }}>
                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
                          👤 பெயர் / Name <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <input
                          ref={nameRef}
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              ageRef.current?.focus();
                            }
                          }}
                          placeholder="e.g. Rajamurukan"
                          style={{
                            width: '100%',
                            padding: '0.48rem 0.6rem',
                            borderRadius: '8px',
                            border: '1.5px solid #94a3b8',
                            fontSize: '0.88rem',
                            fontWeight: 800,
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem', marginBottom: '0.55rem' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
                            🗓️ வயது / Age <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <input
                            ref={ageRef}
                            type="number"
                            min="1"
                            max="130"
                            value={ageInput}
                            onChange={(e) => setAgeInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addressRef.current?.focus();
                              }
                            }}
                            placeholder="53"
                            style={{
                              width: '100%',
                              padding: '0.48rem 0.5rem',
                              borderRadius: '8px',
                              border: '1.5px solid #94a3b8',
                              fontSize: '0.88rem',
                              fontWeight: 800,
                              color: '#0f172a',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
                            ⚧ Gender <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <select
                            value={genderInput}
                            onChange={(e) => setGenderInput(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.48rem 0.35rem',
                              borderRadius: '8px',
                              border: '1.5px solid #94a3b8',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              color: '#0f172a',
                              background: '#ffffff',
                              boxSizing: 'border-box'
                            }}
                          >
                            <option value="Male">Male / ஆண்</option>
                            <option value="Female">Female / பெண்</option>
                          </select>
                        </div>
                      </div>

                      <div style={{ marginBottom: '0.65rem' }}>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
                          📍 முகவரி / Address (விருப்பம்)
                        </label>
                        <input
                          ref={addressRef}
                          type="text"
                          value={addressInput}
                          onChange={(e) => setAddressInput(e.target.value)}
                          placeholder="(விருப்பம் / Optional)"
                          style={{
                            width: '100%',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '8px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        style={{
                          width: '100%',
                          background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '10px',
                          padding: '0.55rem',
                          fontWeight: 900,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          boxShadow: '0 4px 10px rgba(22, 163, 74, 0.3)'
                        }}
                      >
                        <Send size={15} />
                        <div style={{ lineHeight: 1.15 }}>
                          <div>பதிவு செய்</div>
                          <div style={{ fontSize: '0.74rem' }}>Submit</div>
                        </div>
                      </button>
                    </form>
                  </div>
                </div>
              </div>

              {/* Purple Down Arrow */}
              <div style={{ color: '#6d28d9', fontSize: '1.35rem', fontWeight: 900, lineHeight: 1 }}>⬇</div>

              {/* STEP 3: OP Number Confirmation Card */}
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                  border: '2px solid #c4b5fd',
                  borderRadius: '16px',
                  padding: '0.8rem',
                  boxShadow: '0 4px 12px rgba(109, 40, 217, 0.08)',
                  boxSizing: 'border-box'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.55rem' }}>
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: '#6d28d9',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '1rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    3
                  </span>
                  <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '0.9rem', lineHeight: 1.25 }}>
                    பதிவு வெற்றியாக
                    <br />
                    OP எண் வழங்கப்படும்
                  </div>
                </div>

                <div
                  style={{
                    background: '#f0fdf4',
                    border: '2px solid #4ade80',
                    borderRadius: '12px',
                    padding: '0.65rem',
                    textAlign: 'center'
                  }}
                >
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      color: '#15803d',
                      fontWeight: 900,
                      fontSize: '0.95rem'
                    }}
                  >
                    <CheckCircle2 size={18} />
                    <span>பதிவு வெற்றி!</span>
                  </div>
                  <div
                    style={{
                      marginTop: '0.35rem',
                      background: '#ffffff',
                      borderRadius: '8px',
                      padding: '0.38rem 0.5rem',
                      border: '1px solid #bbf7d0',
                      fontWeight: 900,
                      fontSize: '0.98rem',
                      color: '#0f172a'
                    }}
                  >
                    OP No :{' '}
                    <span style={{ color: '#dc2626' }}>
                      {lastRegistered?.opNo || (patients.length > 0 ? patients[patients.length - 1].opNo : '—')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= RIGHT COLUMN (IMAGE 1): OP REGISTRATION DASHBOARD (RECEIVES LIVE DATA FROM IMAGE 2) ================= */}
            <div
              style={{
                width: '100%',
                background: '#1e293b',
                borderRadius: '20px',
                padding: '14px',
                boxShadow: '0 16px 36px rgba(15, 23, 42, 0.25)',
                border: '4px solid #334155',
                boxSizing: 'border-box'
              }}
            >
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '12px',
                  overflow: 'hidden'
                }}
              >
                {/* Monitor Top Header Bar */}
                <div
                  style={{
                    background: 'linear-gradient(90deg, #0b2e6b 0%, #1d4ed8 100%)',
                    padding: '0.7rem 1.1rem',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <img
                      src="/new_logo.jpg"
                      alt="TN Emblem"
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: '#ffffff',
                        padding: '2px',
                        objectFit: 'contain'
                      }}
                    />
                    <div>
                      <div style={{ fontSize: '1.02rem', fontWeight: 900 }}>
                        அரசு மருத்துவமனை, விருத்தாசலம்
                      </div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#dbeafe' }}>
                        Government Hospital, Virudhachalam
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#ffffff',
                      color: '#0b2e6b',
                      padding: '0.38rem 1rem',
                      borderRadius: '999px',
                      fontWeight: 900,
                      fontSize: '0.92rem',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                    }}
                  >
                    OP Registration Dashboard
                  </div>
                </div>

                {/* Monitor Batch Controls Bar */}
                <div
                  style={{
                    background: '#f1f5f9',
                    padding: '0.5rem 1rem',
                    borderBottom: '1px solid #cbd5e1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    fontSize: '0.82rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800, color: '#334155', flexWrap: 'wrap' }}>
                    <span>📄 A4 Sheet Batch:</span>
                    {Array.from({ length: totalBatches }).map((_, idx) => {
                      const batchSlice = patients.slice(idx * 4, idx * 4 + 4);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedBatchIndex(idx)}
                          style={{
                            background: safeBatchIdx === idx ? '#1d4ed8' : '#ffffff',
                            color: safeBatchIdx === idx ? '#ffffff' : '#1e293b',
                            border: '1.5px solid #93c5fd',
                            borderRadius: '6px',
                            padding: '0.22rem 0.65rem',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          Sheet #{idx + 1} ({batchSlice.length}/4)
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {currentBatchCount > 0 && (
                      <button
                        type="button"
                        onClick={() => window.print()}
                        style={{
                          background: '#16a34a',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '0.25rem 0.7rem',
                          fontWeight: 800,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}
                      >
                        <Printer size={13} />
                        <span>Print Sheet</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleStartFreshBatch}
                      style={{
                        background: '#ffffff',
                        color: '#0369a1',
                        border: '1.5px solid #7dd3fc',
                        borderRadius: '6px',
                        padding: '0.24rem 0.65rem',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      <RefreshCw size={13} />
                      <span>New 0/4 Batch</span>
                    </button>
                  </div>
                </div>

                {/* Monitor OP Table (Displays Live Data Received from Step 2 Form / QR) */}
                <div style={{ padding: '0.85rem 1rem 1rem' }}>
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '0.95rem'
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          background: 'linear-gradient(90deg, #0b2e6b 0%, #1e40af 100%)',
                          color: '#ffffff'
                        }}
                      >
                        <th style={{ padding: '0.6rem 0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', width: '70px' }}>Sl.No</th>
                        <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left', border: '1px solid #cbd5e1' }}>OP No.</th>
                        <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left', border: '1px solid #cbd5e1' }}>Patient Name</th>
                        <th style={{ padding: '0.6rem 0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', width: '100px' }}>Age</th>
                        <th style={{ padding: '0.6rem 0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', width: '130px' }}>Time</th>
                        <th style={{ padding: '0.6rem 0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', width: '95px' }}>Print</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[0, 1, 2, 3].map((slotIdx) => {
                        const p = currentBatchPatients[slotIdx];
                        const isFourthRow = slotIdx === 3 && Boolean(p);
                        const genderShort = p
                          ? p.gender?.toLowerCase().startsWith('f') || p.gender === 'பெண்'
                            ? 'F'
                            : 'M'
                          : '';
                        return (
                          <tr
                            key={slotIdx}
                            style={{
                              background: isFourthRow
                                ? '#dcfce7'
                                : p
                                ? '#f0f9ff'
                                : slotIdx % 2 === 0
                                ? '#ffffff'
                                : '#f8fafc',
                              fontWeight: 800,
                              color: '#0f172a',
                              transition: 'background 0.25s ease'
                            }}
                          >
                            <td style={{ padding: '0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', fontSize: '0.96rem' }}>
                              {slotIdx + 1}
                            </td>
                            <td
                              style={{
                                padding: '0.65rem 0.75rem',
                                border: '1px solid #cbd5e1',
                                color: p ? '#dc2626' : '#94a3b8',
                                fontWeight: 900,
                                fontSize: '0.96rem'
                              }}
                            >
                              {p ? p.opNo : `Waiting (#${slotIdx + 1})`}
                            </td>
                            <td
                              style={{
                                padding: '0.65rem 0.75rem',
                                border: '1px solid #cbd5e1',
                                color: p ? '#0f172a' : '#94a3b8',
                                fontWeight: 900,
                                fontSize: '0.98rem'
                              }}
                            >
                              {p ? p.name : '—'}
                            </td>
                            <td style={{ padding: '0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}>
                              {p ? `${p.age}/${genderShort}` : '—'}
                            </td>
                            <td style={{ padding: '0.65rem', textAlign: 'center', border: '1px solid #cbd5e1', fontSize: '0.92rem' }}>
                              {p ? p.time : '—'}
                            </td>
                            <td style={{ padding: '0.65rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                              {p ? (
                                isBatchFull || p.printed ? (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      width: '24px',
                                      height: '24px',
                                      borderRadius: '50%',
                                      background: '#16a34a',
                                      color: '#ffffff',
                                      fontSize: '0.82rem',
                                      fontWeight: 900
                                    }}
                                  >
                                    ✓
                                  </span>
                                ) : (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      width: '24px',
                                      height: '24px',
                                      borderRadius: '50%',
                                      background: '#16a34a',
                                      color: '#ffffff',
                                      fontSize: '0.82rem',
                                      fontWeight: 900
                                    }}
                                  >
                                    ✓
                                  </span>
                                )
                              ) : (
                                <span style={{ color: '#cbd5e1' }}>—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Monitor Bottom Status Bar: Registered Count (X / 4) + Auto Print Status */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'stretch',
                      justifyContent: 'space-between',
                      gap: '0.85rem',
                      marginTop: '0.85rem',
                      flexWrap: 'wrap'
                    }}
                  >
                    {/* Registered Count Box */}
                    <div
                      style={{
                        flex: '1',
                        background: '#f8fafc',
                        border: '2px solid #cbd5e1',
                        borderRadius: '12px',
                        padding: '0.6rem 0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div style={{ lineHeight: 1.25 }}>
                        <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#0f172a' }}>
                          பதிவு எண்ணிக்கை /
                        </div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#334155' }}>
                          Registered Count :
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: '1.6rem',
                          fontWeight: 900,
                          color: isBatchFull ? '#15803d' : '#d97706',
                          background: isBatchFull ? '#dcfce7' : '#fef3c7',
                          padding: '0.22rem 0.85rem',
                          borderRadius: '10px',
                          border: `1.5px solid ${isBatchFull ? '#4ade80' : '#fcd34d'}`
                        }}
                      >
                        {currentBatchCount} / 4
                      </div>
                    </div>

                    {/* Auto Print Status Box */}
                    <div
                      style={{
                        flex: '1.3',
                        background: isBatchFull ? '#f0fdf4' : '#fffbeb',
                        border: `2px solid ${isBatchFull ? '#22c55e' : '#f59e0b'}`,
                        borderRadius: '12px',
                        padding: '0.6rem 0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem'
                      }}
                    >
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '10px',
                          background: isBatchFull ? '#16a34a' : '#d97706',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        <Printer size={22} />
                      </div>
                      {isBatchFull ? (
                        <div style={{ lineHeight: 1.25 }}>
                          <div style={{ fontSize: '0.9rem', fontWeight: 900, color: '#14532d' }}>
                            தானாக அச்சிடல் தொடங்குகிறது...
                          </div>
                          <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#15803d' }}>
                            Auto Print Started... (Epson L6460)
                          </div>
                        </div>
                      ) : (
                        <div style={{ lineHeight: 1.25 }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#92400e' }}>
                            4 நோயாளிகள் முடிந்ததும் Auto Print ஆகும்
                          </div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b45309' }}>
                            Waiting for {4 - currentBatchCount} more patient(s) to Auto Print
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PRINT-ONLY A4 CONTAINER (2×2 GRID = 4 OP SLIPS ON 1 A4 SHEET FOR EPSON L6460) */}
      <div id="epson-l6460-a4-print-sheet" style={{ display: 'none' }}>
        {[0, 1, 2, 3].map((slotIdx) => (
          <OpSlipCard key={slotIdx} slip={currentBatchPatients[slotIdx] || null} index={slotIdx} />
        ))}
      </div>
    </div>
  );
};

export default OpRegistrationPage;
