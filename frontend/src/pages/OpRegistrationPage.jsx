import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Printer,
  QrCode,
  CheckCircle2,
  User,
  Calendar,
  Clock,
  MapPin,
  Settings,
  FileText,
  ArrowLeft,
  Smartphone,
  Monitor,
  Send,
  RefreshCw,
  Trash2,
  Eye,
  X,
  Check,
  Sparkles
} from 'lucide-react';

const STORAGE_KEY = 'ghvdm_op_registrations_v1';
const COUNTER_KEY = 'ghvdm_op_counter_v1';
const PRINTER_SETTINGS_KEY = 'ghvdm_op_printer_epson_l6460';

const DEFAULT_DEMO_PATIENTS = [
  {
    id: 'demo-1',
    opNo: 'OP-2026-561',
    name: 'Rajamurukan',
    age: '53',
    gender: 'Male',
    address: 'Virudhachalam',
    date: '14/11/2026',
    time: '03:30 PM',
    printed: true
  },
  {
    id: 'demo-2',
    opNo: 'OP-2026-562',
    name: 'Lakshmi',
    age: '46',
    gender: 'Female',
    address: 'Virudhachalam',
    date: '14/11/2026',
    time: '03:31 PM',
    printed: true
  },
  {
    id: 'demo-3',
    opNo: 'OP-2026-563',
    name: 'Kumaravel',
    age: '60',
    gender: 'Male',
    address: 'Cuddalore Main Road',
    date: '14/11/2026',
    time: '03:32 PM',
    printed: true
  },
  {
    id: 'demo-4',
    opNo: 'OP-2026-564',
    name: 'Revathi',
    age: '28',
    gender: 'Female',
    address: 'Pennadam Road',
    date: '14/11/2026',
    time: '03:33 PM',
    printed: true
  }
];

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

/* Hospital Building SVG Illustration matching the top-right of each OP Slip */
const HospitalBuildingGraphic = () => (
  <svg width="78" height="48" viewBox="0 0 120 74" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ borderRadius: '6px', overflow: 'hidden', flexShrink: 0 }}>
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#bae6fd" />
      </linearGradient>
    </defs>
    <rect width="120" height="74" fill="url(#skyGrad)" />
    {/* Perspective hospital main block */}
    <polygon points="15,28 70,12 70,64 15,66" fill="#f8fafc" stroke="#64748b" strokeWidth="1" />
    <polygon points="70,12 110,24 110,64 70,64" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
    {/* Roof trim */}
    <polygon points="13,26 70,9 112,22 112,25 70,13 13,29" fill="#0284c7" />
    {/* Red Cross badge on building */}
    <circle cx="68" cy="20" r="5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
    <rect x="66.8" y="17" width="2.4" height="6" fill="#dc2626" />
    <rect x="65" y="18.8" width="6" height="2.4" fill="#dc2626" />
    {/* Windows Floor 1 & 2 */}
    <rect x="22" y="30" width="8" height="9" rx="1" fill="#0369a1" />
    <rect x="35" y="27" width="8" height="10" rx="1" fill="#0369a1" />
    <rect x="48" y="24" width="9" height="11" rx="1" fill="#0369a1" />
    <rect x="22" y="44" width="8" height="10" rx="1" fill="#0369a1" />
    <rect x="35" y="42" width="8" height="11" rx="1" fill="#0369a1" />
    <rect x="48" y="40" width="9" height="12" rx="1" fill="#0369a1" />
    {/* Right wing windows */}
    <rect x="76" y="26" width="8" height="10" rx="1" fill="#0284c7" />
    <rect x="88" y="29" width="7" height="10" rx="1" fill="#0284c7" />
    <rect x="98" y="31" width="6" height="9" rx="1" fill="#0284c7" />
    <rect x="76" y="41" width="8" height="11" rx="1" fill="#0284c7" />
    <rect x="88" y="43" width="7" height="10" rx="1" fill="#0284c7" />
    <rect x="98" y="45" width="6" height="9" rx="1" fill="#0284c7" />
    {/* Entrance canopy */}
    <rect x="56" y="52" width="18" height="12" fill="#0f172a" />
    <rect x="53" y="49" width="24" height="4" rx="1" fill="#0284c7" />
    {/* Green trees & lawn */}
    <circle cx="12" cy="60" r="8" fill="#15803d" />
    <circle cx="20" cy="62" r="6" fill="#16a34a" />
    <circle cx="108" cy="60" r="8" fill="#15803d" />
    <circle cx="98" cy="62" r="6" fill="#16a34a" />
    <rect x="0" y="63" width="120" height="11" fill="#16a34a" />
  </svg>
);

/* Single 1/4 A4 OP Slip Component matching Image 2 (media_1794674872689_f111ef22.jpg) */
const OpSlipCard = ({ slip, index, compact = false }) => {
  const theme = SLIP_THEMES[index % 4];
  const isMale = !slip?.gender || slip?.gender.toLowerCase().startsWith('m') || slip?.gender === 'ஆண்';

  if (!slip) {
    return (
      <div
        className="op-slip-card op-slip-empty"
        style={{
          border: `2.5px dashed ${theme.border}`,
          borderRadius: compact ? '12px' : '16px',
          background: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: compact ? '210px' : '460px',
          padding: '1rem',
          color: '#64748b',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            background: theme.badgeBg,
            color: theme.iconColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 900,
            fontSize: '1.1rem',
            marginBottom: '0.5rem'
          }}
        >
          #{index + 1}
        </div>
        <div style={{ fontWeight: 800, color: '#334155', fontSize: compact ? '0.82rem' : '0.95rem' }}>
          OP சீட்டு #{index + 1} காத்திருக்கிறது
        </div>
        <div style={{ fontSize: compact ? '0.72rem' : '0.82rem', color: '#64748b', marginTop: '0.2rem' }}>
          Waiting for Patient #{index + 1} Registration...
        </div>
      </div>
    );
  }

  return (
    <div
      className="op-slip-card"
      style={{
        border: `3px solid ${theme.border}`,
        borderRadius: compact ? '12px' : '16px',
        background: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: compact ? '215px' : '485px',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: compact ? '0 3px 10px rgba(15, 23, 42, 0.08)' : '0 6px 18px rgba(15, 23, 42, 0.1)'
      }}
    >
      {/* Top Section: Header + Patient Details */}
      <div>
        {/* Official Banner Header with TN Emblem, Hospital Title & Building Graphic */}
        <div
          style={{
            background: theme.headerBg,
            padding: compact ? '0.45rem 0.55rem 0.65rem' : '0.65rem 0.85rem 0.9rem',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: compact ? '0.35rem' : '0.6rem',
            position: 'relative'
          }}
        >
          {/* Left: Official Tamil Nadu Emblem */}
          <div
            style={{
              width: compact ? '40px' : '58px',
              height: compact ? '40px' : '58px',
              borderRadius: '50%',
              background: '#ffffff',
              padding: '2px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(0,0,0,0.22)',
              border: '1.5px solid #fde047'
            }}
          >
            <img
              src="/new_logo.jpg"
              alt="Emblem of Tamil Nadu"
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                objectFit: 'contain'
              }}
            />
          </div>

          {/* Center: Hospital Name & District Pill */}
          <div style={{ flex: 1, textAlign: 'center', minWidth: 0 }}>
            <div
              style={{
                fontSize: compact ? '0.66rem' : '0.92rem',
                fontWeight: 900,
                letterSpacing: '0.3px',
                lineHeight: 1.18,
                color: '#ffffff',
                textShadow: '0 1px 2px rgba(0,0,0,0.3)'
              }}
            >
              GOVERNMENT HOSPITAL,
              <br />
              VIRUDHACHALAM
            </div>
            <div
              style={{
                display: 'inline-block',
                marginTop: compact ? '0.2rem' : '0.3rem',
                background: '#e0f2fe',
                color: '#0f172a',
                fontWeight: 900,
                fontSize: compact ? '0.52rem' : '0.68rem',
                padding: compact ? '0.1rem 0.45rem' : '0.16rem 0.7rem',
                borderRadius: '999px',
                letterSpacing: '0.4px'
              }}
            >
              CUDDALORE DISTRICT
            </div>
          </div>

          {/* Right: Hospital Building Illustration */}
          {!compact ? (
            <HospitalBuildingGraphic />
          ) : (
            <div style={{ transform: 'scale(0.68)', transformOrigin: 'right center', marginLeft: '-18px' }}>
              <HospitalBuildingGraphic />
            </div>
          )}

          {/* Curved Yellow/Theme Accent Strip at bottom of header */}
          <svg
            viewBox="0 0 400 18"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              bottom: -1,
              left: 0,
              width: '100%',
              height: compact ? '8px' : '12px'
            }}
          >
            <path d="M0,18 Q200,0 400,12 L400,18 L0,18 Z" fill="#facc15" />
            <path d="M0,18 Q210,5 400,15 L400,18 L0,18 Z" fill="#ffffff" />
          </svg>
        </div>

        {/* Patient Metadata Rows */}
        <div
          style={{
            padding: compact ? '0.4rem 0.5rem' : '0.65rem 0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: compact ? '0.3rem' : '0.45rem'
          }}
        >
          {/* Row 1: OP No (Red) + Date & Time */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: compact ? '0.3rem' : '0.45rem'
            }}
          >
            {/* OP Number Pill */}
            <div
              style={{
                flex: '1.05',
                border: `1.5px solid ${theme.pillBorder}`,
                background: '#ffffff',
                borderRadius: '999px',
                padding: compact ? '0.2rem 0.45rem' : '0.32rem 0.7rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                whiteSpace: 'nowrap'
              }}
            >
              <span
                style={{
                  fontWeight: 900,
                  color: '#1e293b',
                  fontSize: compact ? '0.65rem' : '0.88rem'
                }}
              >
                OP No :
              </span>
              <span
                style={{
                  fontWeight: 900,
                  color: '#dc2626',
                  fontSize: compact ? '0.72rem' : '1.02rem',
                  letterSpacing: '0.2px'
                }}
              >
                {slip.opNo}
              </span>
            </div>

            {/* Date & Time Pill */}
            <div
              style={{
                flex: '1.15',
                border: `1.5px solid ${theme.pillBorder}`,
                background: '#ffffff',
                borderRadius: '999px',
                padding: compact ? '0.2rem 0.45rem' : '0.32rem 0.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: compact ? '0.25rem' : '0.4rem',
                whiteSpace: 'nowrap',
                color: '#0f172a',
                fontWeight: 800,
                fontSize: compact ? '0.58rem' : '0.78rem'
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
              padding: compact ? '0.22rem 0.55rem' : '0.38rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: compact ? '0.35rem' : '0.5rem'
            }}
          >
            <span
              style={{
                width: compact ? '16px' : '22px',
                height: compact ? '16px' : '22px',
                borderRadius: '50%',
                background: theme.iconColor,
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: compact ? '0.58rem' : '0.75rem',
                flexShrink: 0
              }}
            >
              👤
            </span>
            <span
              style={{
                fontWeight: 800,
                color: '#1e293b',
                fontSize: compact ? '0.66rem' : '0.92rem'
              }}
            >
              Name :
            </span>
            <span
              style={{
                fontWeight: 900,
                color: '#0f172a',
                fontSize: compact ? '0.76rem' : '1.08rem',
                letterSpacing: '0.2px',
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
              padding: compact ? '0.22rem 0.55rem' : '0.36rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: compact ? '0.35rem' : '0.5rem' }}>
              <span style={{ fontSize: compact ? '0.68rem' : '0.9rem' }}>🗓️</span>
              <span
                style={{
                  fontWeight: 800,
                  color: '#1e293b',
                  fontSize: compact ? '0.66rem' : '0.9rem'
                }}
              >
                Age &nbsp;&nbsp;&nbsp;:
              </span>
              <span
                style={{
                  fontWeight: 900,
                  color: '#0f172a',
                  fontSize: compact ? '0.72rem' : '0.98rem'
                }}
              >
                {slip.age} Years
              </span>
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
                fontSize: compact ? '0.68rem' : '0.95rem'
              }}
            >
              <span
                style={{
                  color: isMale ? '#0284c7' : '#db2777',
                  fontSize: compact ? '0.78rem' : '1.1rem',
                  fontWeight: 900
                }}
              >
                {isMale ? '♂' : '♀'}
              </span>
              <span>{isMale ? 'Male' : 'Female'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Blank Prescription / Clinical Notes Space */}
      <div
        style={{
          flex: 1,
          minHeight: compact ? '46px' : '195px',
          padding: compact ? '0.25rem 0.6rem' : '0.5rem 0.9rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start'
        }}
      >
        {slip.address && !compact && (
          <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
            📍 Address: {slip.address}
          </div>
        )}
      </div>

      {/* Bottom Curved Wave Ribbon */}
      <div style={{ width: '100%', height: compact ? '16px' : '28px', position: 'relative' }}>
        <svg
          viewBox="0 0 400 36"
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          <path
            d="M0,6 Q110,34 200,34 Q290,34 400,6 L400,36 L0,36 Z"
            fill={theme.waveSecondary}
            opacity="0.55"
          />
          <path
            d="M0,14 Q120,36 200,36 Q280,36 400,14 L400,36 L0,36 Z"
            fill={theme.wavePrimary}
          />
        </svg>
      </div>
    </div>
  );
};

const OpRegistrationPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Check URL query for ?view=mobile (when scanned via QR code)
  const searchParams = new URLSearchParams(location.search);
  const initialViewMode = searchParams.get('view') === 'mobile' ? 'MOBILE' : 'COMPUTER';

  const [uiMode, setUiMode] = useState(initialViewMode);

  // Patient list state (persisted in localStorage)
  const [patients, setPatients] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_DEMO_PATIENTS;
  });

  // OP Number sequential counter (starts after 564 so next is OP-2026-565)
  const [opCounter, setOpCounter] = useState(() => {
    try {
      const saved = localStorage.getItem(COUNTER_KEY);
      if (saved) return parseInt(saved, 10) || 564;
    } catch (e) {}
    return 564;
  });

  // Epson L6460 Printer Configuration state
  const [printerConfig, setPrinterConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(PRINTER_SETTINGS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      printerName: 'Epson L6460',
      connectionType: 'Wi-Fi / USB Network Direct',
      paperSize: 'A4 (210mm × 297mm)',
      layout: '4 OP Slips per A4 Sheet (1/4 Size - 2×2 Grid)',
      colorMode: 'Color (High-Speed EcoTank)',
      autoPrintEvery4: true
    };
  });

  // Form fields for new OP Registration
  const [nameInput, setNameInput] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [genderInput, setGenderInput] = useState('Male');
  const [addressInput, setAddressInput] = useState('');
  const [formError, setFormError] = useState('');

  // Last registered patient for Step 3 confirmation box
  const [lastRegistered, setLastRegistered] = useState(() => {
    return DEFAULT_DEMO_PATIENTS[0];
  });

  // Batch selection (each batch = 4 patients = 1 A4 Sheet)
  const totalBatches = Math.max(1, Math.ceil(patients.length / 4));
  const [selectedBatchIndex, setSelectedBatchIndex] = useState(() => Math.max(0, Math.ceil(patients.length / 4) - 1));

  // Auto-print status banner & Epson L6460 modal
  const [autoPrintNotification, setAutoPrintNotification] = useState(null);
  const [showEpsonModal, setShowEpsonModal] = useState(false);

  // Refs for Enter key navigation
  const nameRef = useRef(null);
  const ageRef = useRef(null);
  const addressRef = useRef(null);
  const submitBtnRef = useRef(null);

  // Persist patients and counter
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

  useEffect(() => {
    try {
      localStorage.setItem(PRINTER_SETTINGS_KEY, JSON.stringify(printerConfig));
    } catch (e) {}
  }, [printerConfig]);

  // Listen for cross-tab OP registrations (e.g. mobile tab submitting while computer dashboard is open)
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (Array.isArray(updated)) {
            setPatients(updated);
            const newestBatchIdx = Math.max(0, Math.ceil(updated.length / 4) - 1);
            setSelectedBatchIndex(newestBatchIdx);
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

  // Trigger actual browser print on Epson L6460 A4 4-slip sheet
  const triggerA4Print = () => {
    window.print();
  };

  // Handle New Patient Registration
  const handleRegisterSubmit = (e) => {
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
    const nextNum = opCounter + 1;
    const year = new Date().getFullYear();
    const newOpNo = `OP-${year}-${nextNum}`;

    const newPatient = {
      id: `op-${Date.now()}`,
      opNo: newOpNo,
      name: trimmedName,
      age: trimmedAge,
      gender: genderInput,
      address: addressInput.trim(),
      date: formatTodayDDMMYYYY(),
      time: formatNowTime12h(),
      printed: false
    };

    const updatedList = [...patients, newPatient];
    const newTotalCount = updatedList.length;
    const newBatchIdx = Math.ceil(newTotalCount / 4) - 1;
    const countInThisBatch = newTotalCount - newBatchIdx * 4;

    // STRICT 4-PATIENT AUTO PRINT RULE:
    // Only when the 4th patient in a batch is registered (countInThisBatch === 4),
    // mark all 4 slips in this batch as printed and trigger Auto Print on Epson L6460!
    if (countInThisBatch === 4) {
      for (let i = newBatchIdx * 4; i < newBatchIdx * 4 + 4; i++) {
        if (updatedList[i]) {
          updatedList[i] = { ...updatedList[i], printed: true };
        }
      }
    }

    setPatients(updatedList);
    setOpCounter(nextNum);
    setLastRegistered(newPatient);
    setSelectedBatchIndex(newBatchIdx);

    // Clear form for next patient
    setNameInput('');
    setAgeInput('');
    setAddressInput('');
    setTimeout(() => nameRef.current?.focus(), 50);

    if (countInThisBatch === 4 && printerConfig.autoPrintEvery4) {
      setAutoPrintNotification({
        batchNumber: newBatchIdx + 1,
        printer: printerConfig.printerName,
        opRange: `${updatedList[newBatchIdx * 4].opNo} – ${newOpNo}`
      });
      setShowEpsonModal(true);
      // Automatically open print dialog after rendering the 4th slip
      setTimeout(() => {
        window.print();
      }, 600);
    } else {
      setAutoPrintNotification(null);
    }
  };

  // Start a new empty 4-patient batch for live testing
  const handleStartFreshBatch = () => {
    setPatients([]);
    setSelectedBatchIndex(0);
    setAutoPrintNotification(null);
    setNameInput('');
    setAgeInput('');
    setAddressInput('');
    setTimeout(() => nameRef.current?.focus(), 50);
  };

  // Restore the 4 sample patients from the reference image
  const handleLoadSampleBatch = () => {
    setPatients(DEFAULT_DEMO_PATIENTS);
    setSelectedBatchIndex(0);
    setLastRegistered(DEFAULT_DEMO_PATIENTS[0]);
    setAutoPrintNotification({
      batchNumber: 1,
      printer: 'Epson L6460',
      opRange: 'OP-2026-561 – OP-2026-564'
    });
  };

  const qrTargetUrl = 'https://www.ghvdm.org/op-registration?view=mobile';
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(qrTargetUrl)}`;

  return (
    <div className="op-reg-page-root" style={{ minHeight: '100vh', background: '#eef2f6', fontFamily: "'Segoe UI', Roboto, 'Noto Sans Tamil', sans-serif" }}>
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
      <div className="no-print" style={{ maxWidth: '1680px', margin: '0 auto', padding: '0.65rem 1rem 2rem' }}>
        {/* TOP ROYAL BLUE HEADER BANNER (Matches Image 1) */}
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
                width: '56px',
                height: '56px',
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
                  fontSize: 'clamp(1.1rem, 2vw, 1.55rem)',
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
                  fontSize: 'clamp(0.88rem, 1.4vw, 1.15rem)',
                  fontWeight: 800,
                  color: '#e0f2fe',
                  letterSpacing: '0.3px'
                }}
              >
                Government Hospital, Virudhachalam
              </div>
            </div>
          </div>

          {/* Center: Dual Mode Tick Box Selector (Mobile Mode | Computer Mode) + Printer Badge */}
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

            {/* Epson L6460 Printer Quick-Open Button */}
            <button
              type="button"
              onClick={() => setShowEpsonModal(true)}
              style={{
                background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                color: '#ffffff',
                border: '2px solid #86efac',
                borderRadius: '11px',
                padding: '0.48rem 0.9rem',
                fontWeight: 800,
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                boxShadow: '0 4px 12px rgba(22, 163, 74, 0.35)'
              }}
            >
              <Printer size={17} />
              <span>Printer: Epson L6460</span>
            </button>
          </div>

          {/* Right: White Pill Title Box (வெளிநோயாளர் பதிவு (OP) / OP Registration & OP Slip Printing System) */}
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
            <div style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0b2e6b' }}>
              வெளிநோயாளர் பதிவு (OP)
            </div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1e3a8a' }}>
              OP Registration &amp; OP Slip Printing System
            </div>
          </div>
        </header>

        {/* MOBILE MODE VIEW (Dedicated Full-Screen Smartphone Self-Registration View) */}
        {uiMode === 'MOBILE' ? (
          <div style={{ maxWidth: '460px', margin: '1.25rem auto' }}>
            <div
              style={{
                background: '#0f172a',
                borderRadius: '32px',
                padding: '12px',
                boxShadow: '0 20px 45px rgba(15, 23, 42, 0.35)',
                border: '4px solid #334155'
              }}
            >
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '22px',
                  overflow: 'hidden'
                }}
              >
                {/* Mobile Header */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, #0b2e6b 0%, #1d4ed8 100%)',
                    padding: '1rem',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem'
                  }}
                >
                  <img
                    src="/new_logo.jpg"
                    alt="TN Emblem"
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      padding: '2px',
                      objectFit: 'contain'
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '1rem', fontWeight: 900 }}>GH Virudhachalam</div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#bae6fd' }}>
                      OP Registration (வெளிநோயாளர் பதிவு)
                    </div>
                  </div>
                </div>

                {/* Mobile Form Body */}
                <form onSubmit={handleRegisterSubmit} style={{ padding: '1.2rem' }}>
                  {formError && (
                    <div
                      style={{
                        background: '#fef2f2',
                        border: '1.5px solid #f87171',
                        color: '#b91c1c',
                        padding: '0.6rem 0.8rem',
                        borderRadius: '10px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        marginBottom: '0.85rem'
                      }}
                    >
                      ⚠️ {formError}
                    </div>
                  )}

                  <div style={{ marginBottom: '0.9rem' }}>
                    <label style={{ display: 'block', fontWeight: 800, fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.35rem' }}>
                      👤 பெயர் / Name <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      ref={nameRef}
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="நோயாளி பெயர் / Enter Patient Name"
                      style={{
                        width: '100%',
                        padding: '0.75rem 0.9rem',
                        borderRadius: '10px',
                        border: '2px solid #cbd5e1',
                        fontSize: '1rem',
                        fontWeight: 800,
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.9rem' }}>
                    <div>
                      <label style={{ display: 'block', fontWeight: 800, fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.35rem' }}>
                        🗓️ வயது / Age <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        ref={ageRef}
                        type="number"
                        min="1"
                        max="130"
                        value={ageInput}
                        onChange={(e) => setAgeInput(e.target.value)}
                        placeholder="e.g. 53"
                        style={{
                          width: '100%',
                          padding: '0.75rem 0.85rem',
                          borderRadius: '10px',
                          border: '2px solid #cbd5e1',
                          fontSize: '1rem',
                          fontWeight: 800,
                          color: '#0f172a',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontWeight: 800, fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.35rem' }}>
                        ⚧ பாலினம் / Gender <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        value={genderInput}
                        onChange={(e) => setGenderInput(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.75rem 0.65rem',
                          borderRadius: '10px',
                          border: '2px solid #cbd5e1',
                          fontSize: '0.95rem',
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

                  <div style={{ marginBottom: '1.1rem' }}>
                    <label style={{ display: 'block', fontWeight: 800, fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.35rem' }}>
                      📍 முகவரி / Address (விருப்பம்)
                    </label>
                    <input
                      ref={addressRef}
                      type="text"
                      value={addressInput}
                      onChange={(e) => setAddressInput(e.target.value)}
                      placeholder="ஊர் / முகவரி (Optional)"
                      style={{
                        width: '100%',
                        padding: '0.75rem 0.9rem',
                        borderRadius: '10px',
                        border: '2px solid #cbd5e1',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    style={{
                      width: '100%',
                      background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '12px',
                      padding: '0.85rem 1rem',
                      fontSize: '1.05rem',
                      fontWeight: 900,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 6px 16px rgba(22, 163, 74, 0.35)'
                    }}
                  >
                    <Send size={20} />
                    <span>பதிவு செய் / Submit</span>
                  </button>
                </form>

                {/* Step 3 Mobile Confirmation Box */}
                {lastRegistered && (
                  <div
                    style={{
                      margin: '0 1.2rem 1.2rem',
                      background: '#f0fdf4',
                      border: '2px solid #4ade80',
                      borderRadius: '14px',
                      padding: '0.85rem',
                      textAlign: 'center'
                    }}
                  >
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        color: '#15803d',
                        fontWeight: 900,
                        fontSize: '1.02rem'
                      }}
                    >
                      <CheckCircle2 size={20} />
                      <span>பதிவு வெற்றி!</span>
                    </div>
                    <div style={{ marginTop: '0.35rem', fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                      OP No : <span style={{ color: '#dc2626' }}>{lastRegistered.opNo}</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 700, marginTop: '0.2rem' }}>
                      {lastRegistered.name} ({lastRegistered.age} Y / {lastRegistered.gender}) • Batch Status: {currentBatchCount} / 4
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* COMPUTER MODE: COMPLETE 3-COLUMN WORKFLOW + MONITOR + EPSON L6460 + 4-SLIP A4 PREVIEW (Matches Image 1 & Image 2) */
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '285px minmax(0, 1fr) 340px',
              gap: '1rem',
              marginTop: '0.9rem',
              alignItems: 'start'
            }}
          >
            {/* ================= LEFT COLUMN: 3-STEP QR & MOBILE REGISTRATION ================= */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
              {/* STEP 1: QR Code Scan Card */}
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                  border: '2px solid #c4b5fd',
                  borderRadius: '16px',
                  padding: '0.8rem',
                  textAlign: 'center',
                  boxShadow: '0 4px 12px rgba(109, 40, 217, 0.08)'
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
                  <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '0.95rem', textAlign: 'left', lineHeight: 1.25 }}>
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
                    style={{ width: '132px', height: '132px', display: 'block' }}
                  />
                </div>
                <div style={{ fontSize: '0.7rem', color: '#4c1d95', fontWeight: 700, marginTop: '0.35rem' }}>
                  📱 Scan for Mobile Self-Registration
                </div>
              </div>

              {/* Purple Down Arrow */}
              <div style={{ color: '#6d28d9', fontSize: '1.4rem', fontWeight: 900, lineHeight: 1 }}>⬇</div>

              {/* STEP 2: Mobile Phone Registration Card */}
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                  border: '2px solid #c4b5fd',
                  borderRadius: '16px',
                  padding: '0.8rem',
                  boxShadow: '0 4px 12px rgba(109, 40, 217, 0.08)'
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
                  <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '0.95rem', lineHeight: 1.25 }}>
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
                        <div style={{ fontSize: '0.78rem', fontWeight: 900 }}>GH Virudhachalam</div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#bae6fd' }}>OP Registration</div>
                      </div>
                    </div>

                    {/* Phone Form */}
                    <form onSubmit={handleRegisterSubmit} style={{ padding: '0.65rem' }}>
                      {formError && (
                        <div
                          style={{
                            background: '#fef2f2',
                            border: '1px solid #f87171',
                            color: '#b91c1c',
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            marginBottom: '0.45rem'
                          }}
                        >
                          {formError}
                        </div>
                      )}

                      <div style={{ marginBottom: '0.5rem' }}>
                        <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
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
                            padding: '0.45rem 0.6rem',
                            borderRadius: '8px',
                            border: '1.5px solid #94a3b8',
                            fontSize: '0.85rem',
                            fontWeight: 800,
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', marginBottom: '0.5rem' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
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
                              padding: '0.45rem 0.5rem',
                              borderRadius: '8px',
                              border: '1.5px solid #94a3b8',
                              fontSize: '0.85rem',
                              fontWeight: 800,
                              color: '#0f172a',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
                            ⚧ Gender <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <select
                            value={genderInput}
                            onChange={(e) => setGenderInput(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.45rem 0.35rem',
                              borderRadius: '8px',
                              border: '1.5px solid #94a3b8',
                              fontSize: '0.8rem',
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

                      <div style={{ marginBottom: '0.6rem' }}>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.2rem' }}>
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
                            padding: '0.42rem 0.6rem',
                            borderRadius: '8px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <button
                        ref={submitBtnRef}
                        type="submit"
                        style={{
                          width: '100%',
                          background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '10px',
                          padding: '0.52rem',
                          fontWeight: 900,
                          fontSize: '0.85rem',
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
                          <div style={{ fontSize: '0.72rem' }}>Submit</div>
                        </div>
                      </button>
                    </form>
                  </div>
                </div>
              </div>

              {/* Purple Down Arrow */}
              <div style={{ color: '#6d28d9', fontSize: '1.4rem', fontWeight: 900, lineHeight: 1 }}>⬇</div>

              {/* STEP 3: OP Number Confirmation Card */}
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 100%)',
                  border: '2px solid #c4b5fd',
                  borderRadius: '16px',
                  padding: '0.75rem',
                  boxShadow: '0 4px 12px rgba(109, 40, 217, 0.08)'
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
                  <div style={{ fontWeight: 900, color: '#1e1b4b', fontSize: '0.88rem', lineHeight: 1.25 }}>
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
                    padding: '0.6rem',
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
                      fontSize: '0.92rem'
                    }}
                  >
                    <CheckCircle2 size={18} />
                    <span>பதிவு வெற்றி!</span>
                  </div>
                  <div
                    style={{
                      marginTop: '0.3rem',
                      background: '#ffffff',
                      borderRadius: '8px',
                      padding: '0.35rem 0.5rem',
                      border: '1px solid #bbf7d0',
                      fontWeight: 900,
                      fontSize: '0.96rem',
                      color: '#0f172a'
                    }}
                  >
                    OP No : <span style={{ color: '#dc2626' }}>{lastRegistered?.opNo || 'OP-2026-561'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= CENTER COLUMN: COMPUTER MONITOR DASHBOARD + EPSON L6460 PRINTER + A4 4-SLIP SHEET ================= */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {/* Desktop Computer Monitor Frame */}
              <div
                style={{
                  width: '100%',
                  background: '#1e293b',
                  borderRadius: '20px',
                  padding: '12px 12px 18px',
                  boxShadow: '0 16px 36px rgba(15, 23, 42, 0.28)',
                  border: '4px solid #334155'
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
                      padding: '0.55rem 0.9rem',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <img
                        src="/new_logo.jpg"
                        alt="TN Emblem"
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: '#ffffff',
                          padding: '2px',
                          objectFit: 'contain'
                        }}
                      />
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>
                          அரசு மருத்துவமனை, விருத்தாசலம்
                        </div>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#dbeafe' }}>
                          Government Hospital, Virudhachalam
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div
                        style={{
                          background: '#ffffff',
                          color: '#0b2e6b',
                          padding: '0.32rem 0.85rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '0.86rem',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                        }}
                      >
                        OP Registration Dashboard
                      </div>
                    </div>
                  </div>

                  {/* Monitor Batch Controls Bar */}
                  <div
                    style={{
                      background: '#f1f5f9',
                      padding: '0.4rem 0.85rem',
                      borderBottom: '1px solid #cbd5e1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      fontSize: '0.78rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: '#334155' }}>
                      <span>📄 A4 Sheet Batch:</span>
                      {Array.from({ length: totalBatches }).map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedBatchIndex(idx)}
                          style={{
                            background: safeBatchIdx === idx ? '#1d4ed8' : '#ffffff',
                            color: safeBatchIdx === idx ? '#ffffff' : '#1e293b',
                            border: '1.5px solid #93c5fd',
                            borderRadius: '6px',
                            padding: '0.18rem 0.55rem',
                            fontWeight: 800,
                            fontSize: '0.74rem',
                            cursor: 'pointer'
                          }}
                        >
                          Sheet #{idx + 1} ({patients.slice(idx * 4, idx * 4 + 4).length}/4)
                        </button>
                      ))}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <button
                        type="button"
                        onClick={handleStartFreshBatch}
                        style={{
                          background: '#ffffff',
                          color: '#0369a1',
                          border: '1.5px solid #7dd3fc',
                          borderRadius: '6px',
                          padding: '0.2rem 0.55rem',
                          fontWeight: 800,
                          fontSize: '0.73rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem'
                        }}
                        title="Clear and test registering 1, 2, 3, and 4 patients one by one"
                      >
                        <RefreshCw size={12} />
                        <span>New 0/4 Batch</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLoadSampleBatch}
                        style={{
                          background: '#ffffff',
                          color: '#15803d',
                          border: '1.5px solid #86efac',
                          borderRadius: '6px',
                          padding: '0.2rem 0.55rem',
                          fontWeight: 800,
                          fontSize: '0.73rem',
                          cursor: 'pointer'
                        }}
                      >
                        Load 4/4 Demo
                      </button>
                    </div>
                  </div>

                  {/* Monitor OP Table */}
                  <div style={{ padding: '0.55rem 0.75rem' }}>
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: '0.88rem'
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            background: 'linear-gradient(90deg, #0b2e6b 0%, #1e40af 100%)',
                            color: '#ffffff'
                          }}
                        >
                          <th style={{ padding: '0.48rem 0.5rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>Sl.No</th>
                          <th style={{ padding: '0.48rem 0.6rem', textAlign: 'left', border: '1px solid #cbd5e1' }}>OP No.</th>
                          <th style={{ padding: '0.48rem 0.6rem', textAlign: 'left', border: '1px solid #cbd5e1' }}>Patient Name</th>
                          <th style={{ padding: '0.48rem 0.5rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>Age</th>
                          <th style={{ padding: '0.48rem 0.5rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>Time</th>
                          <th style={{ padding: '0.48rem 0.5rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>Print</th>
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
                                  : slotIdx % 2 === 0
                                  ? '#ffffff'
                                  : '#f8fafc',
                                fontWeight: 800,
                                color: '#0f172a'
                              }}
                            >
                              <td style={{ padding: '0.48rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                                {slotIdx + 1}
                              </td>
                              <td
                                style={{
                                  padding: '0.48rem 0.6rem',
                                  border: '1px solid #cbd5e1',
                                  color: p ? '#0f172a' : '#94a3b8',
                                  fontWeight: 900
                                }}
                              >
                                {p ? p.opNo : `Waiting (#${slotIdx + 1})`}
                              </td>
                              <td
                                style={{
                                  padding: '0.48rem 0.6rem',
                                  border: '1px solid #cbd5e1',
                                  color: p ? '#0f172a' : '#94a3b8',
                                  fontWeight: 900
                                }}
                              >
                                {p ? p.name : '—'}
                              </td>
                              <td style={{ padding: '0.48rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                                {p ? `${p.age}/${genderShort}` : '—'}
                              </td>
                              <td style={{ padding: '0.48rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                                {p ? p.time : '—'}
                              </td>
                              <td style={{ padding: '0.48rem', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                                {p ? (
                                  isBatchFull || p.printed ? (
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        width: '22px',
                                        height: '22px',
                                        borderRadius: '50%',
                                        background: '#16a34a',
                                        color: '#ffffff',
                                        fontSize: '0.78rem',
                                        fontWeight: 900
                                      }}
                                      title="Auto Printed on Epson L6460"
                                    >
                                      ✓
                                    </span>
                                  ) : (
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        color: '#d97706',
                                        fontWeight: 800
                                      }}
                                      title="Waiting for 4th patient to auto-print"
                                    >
                                      ⏳ {currentBatchCount}/4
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

                    {/* Monitor Bottom Status Bar: Registered Count (4 / 4) + Auto Print Started Banner */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'stretch',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        marginTop: '0.6rem',
                        flexWrap: 'wrap'
                      }}
                    >
                      {/* Registered Count Box */}
                      <div
                        style={{
                          flex: '1',
                          background: '#f8fafc',
                          border: '2px solid #cbd5e1',
                          borderRadius: '10px',
                          padding: '0.45rem 0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ lineHeight: 1.2 }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a' }}>
                            பதிவு எண்ணிக்கை /
                          </div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155' }}>
                            Registered Count :
                          </div>
                        </div>
                        <div
                          style={{
                            fontSize: '1.45rem',
                            fontWeight: 900,
                            color: isBatchFull ? '#15803d' : '#d97706',
                            background: isBatchFull ? '#dcfce7' : '#fef3c7',
                            padding: '0.2rem 0.7rem',
                            borderRadius: '8px',
                            border: `1.5px solid ${isBatchFull ? '#4ade80' : '#fcd34d'}`
                          }}
                        >
                          {currentBatchCount} / 4
                        </div>
                      </div>

                      {/* Auto Print Status Box */}
                      <div
                        style={{
                          flex: '1.25',
                          background: isBatchFull ? '#f0fdf4' : '#fffbeb',
                          border: `2px solid ${isBatchFull ? '#22c55e' : '#f59e0b'}`,
                          borderRadius: '10px',
                          padding: '0.45rem 0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.55rem'
                        }}
                      >
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            background: isBatchFull ? '#16a34a' : '#d97706',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <Printer size={20} />
                        </div>
                        {isBatchFull ? (
                          <div style={{ lineHeight: 1.22 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#14532d' }}>
                              தானாக அச்சிடல் தொடங்குகிறது...
                            </div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 900, color: '#15803d' }}>
                              Auto Print Started... (Epson L6460)
                            </div>
                          </div>
                        ) : (
                          <div style={{ lineHeight: 1.22 }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#92400e' }}>
                              4 நோயாளிகள் முடிந்ததும் Auto Print ஆகும்
                            </div>
                            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#b45309' }}>
                              Waiting for {4 - currentBatchCount} more patient(s) to Auto Print
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Monitor Stand Neck + Purple Down Arrow into Epson L6460 Printer */}
              <div
                style={{
                  width: '120px',
                  height: '26px',
                  background: 'linear-gradient(180deg, #334155 0%, #475569 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  position: 'relative',
                  zIndex: 2
                }}
              >
                <div
                  style={{
                    background: '#6d28d9',
                    color: '#ffffff',
                    borderRadius: '50%',
                    width: '28px',
                    height: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 900,
                    fontSize: '1.05rem',
                    border: '2px solid #ffffff',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                  }}
                >
                  ⬇
                </div>
              </div>

              {/* EPSON L6460 PRINTER BODY UNIT */}
              <div
                style={{
                  width: '92%',
                  background: 'linear-gradient(180deg, #475569 0%, #1e293b 45%, #0f172a 100%)',
                  borderRadius: '20px 20px 10px 10px',
                  padding: '0.7rem 1.2rem 0.85rem',
                  color: '#ffffff',
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.35)',
                  border: '2px solid #64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  position: 'relative',
                  zIndex: 1
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      background: isBatchFull ? '#22c55e' : '#facc15',
                      boxShadow: `0 0 10px ${isBatchFull ? '#22c55e' : '#facc15'}`
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 900, letterSpacing: '0.6px', color: '#f8fafc' }}>
                      EPSON L6460 — EcoTank A4 Auto-Printer
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700 }}>
                      A4 Sheet • 4 OP Slips (1/4 Size) • Auto-Print on 4/4 Patients
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowEpsonModal(true)}
                    style={{
                      background: 'rgba(255,255,255,0.12)',
                      color: '#ffffff',
                      border: '1px solid rgba(255,255,255,0.3)',
                      borderRadius: '8px',
                      padding: '0.35rem 0.7rem',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                  >
                    <Settings size={14} />
                    <span>Epson L6460 Modal</span>
                  </button>

                  <button
                    type="button"
                    onClick={triggerA4Print}
                    style={{
                      background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                      color: '#ffffff',
                      border: '1.5px solid #93c5fd',
                      borderRadius: '8px',
                      padding: '0.35rem 0.85rem',
                      fontSize: '0.78rem',
                      fontWeight: 900,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Printer size={14} />
                    <span>Print A4 Sheet (4 Slips)</span>
                  </button>
                </div>
              </div>

              {/* EMERGING A4 SHEET WITH 4 OP SLIPS (1/4 SIZE EACH — 2×2 GRID) */}
              <div
                style={{
                  width: '96%',
                  background: '#ffffff',
                  borderRadius: '0 0 18px 18px',
                  padding: '0.9rem',
                  boxShadow: '0 18px 40px rgba(15, 23, 42, 0.18)',
                  border: '2px solid #cbd5e1',
                  borderTop: '6px solid #0f172a',
                  marginTop: '-4px'
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.75rem'
                  }}
                >
                  {[0, 1, 2, 3].map((slotIdx) => (
                    <OpSlipCard
                      key={slotIdx}
                      slip={currentBatchPatients[slotIdx] || null}
                      index={slotIdx}
                      compact={true}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* ================= RIGHT COLUMN: PRINTING RULE & KEY BENEFITS (Matches Image 1) ================= */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Card 1: அச்சிடும் விதிமுறை / Printing Rule */}
              <div
                style={{
                  background: '#ffffff',
                  border: '2.5px solid #60a5fa',
                  borderRadius: '18px',
                  padding: '0.9rem',
                  boxShadow: '0 8px 20px rgba(37, 99, 235, 0.1)'
                }}
              >
                {/* Header Pill */}
                <div
                  style={{
                    background: 'linear-gradient(90deg, #0b2e6b 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    borderRadius: '12px',
                    padding: '0.6rem 0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    marginBottom: '0.75rem'
                  }}
                >
                  <Settings size={26} />
                  <div style={{ lineHeight: 1.2 }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 900 }}>அச்சிடும் விதிமுறை /</div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#dbeafe' }}>Printing Rule</div>
                  </div>
                </div>

                {/* Yellow Highlight Banner */}
                <div
                  style={{
                    background: '#fef08a',
                    border: '2px solid #facc15',
                    borderRadius: '12px',
                    padding: '0.55rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    marginBottom: '0.85rem'
                  }}
                >
                  <Printer size={22} style={{ color: '#1d4ed8', flexShrink: 0 }} />
                  <span style={{ fontWeight: 900, color: '#991b1b', fontSize: '0.9rem' }}>
                    Auto Print (Only for 4 Patients)
                  </span>
                </div>

                {/* 3 Rule Points */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                    <span
                      style={{
                        background: '#16a34a',
                        color: '#ffffff',
                        borderRadius: '6px',
                        width: '22px',
                        height: '22px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}
                    >
                      ✓
                    </span>
                    <span style={{ lineHeight: 1.4 }}>
                      நான்கு (4) நோயாளிகள் பதிவு முடிந்ததும் மட்டுமே, OP சீட்டுகள் தானாக (Auto) அச்சிடப்படும்.
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                    <span
                      style={{
                        background: '#16a34a',
                        color: '#ffffff',
                        borderRadius: '6px',
                        width: '22px',
                        height: '22px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}
                    >
                      ✓
                    </span>
                    <span style={{ lineHeight: 1.4 }}>
                      1, 2 அல்லது 3 பேருக்கு பதிவு செய்தால் அச்சிடல் தானாக நடைபெறாது.
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                    <span
                      style={{
                        background: '#16a34a',
                        color: '#ffffff',
                        borderRadius: '6px',
                        width: '22px',
                        height: '22px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}
                    >
                      ✓
                    </span>
                    <span style={{ lineHeight: 1.4 }}>
                      4-வது நபர் பதிவு ஆனவுடன், A4 தாளில் 4 சீட்டுகள் (1/4) தானாக அச்சிடப்படும்.
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: முக்கிய நன்மைகள் / Key Benefits */}
              <div
                style={{
                  background: '#ffffff',
                  border: '2.5px solid #c084fc',
                  borderRadius: '18px',
                  padding: '0.9rem',
                  boxShadow: '0 8px 20px rgba(124, 58, 237, 0.1)'
                }}
              >
                {/* Header Pill */}
                <div
                  style={{
                    background: 'linear-gradient(90deg, #6d28d9 0%, #9333ea 100%)',
                    color: '#ffffff',
                    borderRadius: '12px',
                    padding: '0.6rem 0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    marginBottom: '0.85rem'
                  }}
                >
                  <FileText size={24} />
                  <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>
                    முக்கிய நன்மைகள் / Key Benefits
                  </div>
                </div>

                {/* 5 Benefit Points */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                  {[
                    'விரைவு பதிவு (பெயர் & வயது மட்டும்)',
                    'மொபைல் வழியாக நோயாளி தானே பதிவு செய்யலாம்.',
                    '4 பதிவுகளுக்கு மட்டுமே Auto Print – காகிதம் சேமிப்பு.',
                    'OP எண், பெயர், வயது, தேதி & நேரம் உடனடியாக அச்சிடப்படும்.',
                    'கணினி Dashboard-ல் அனைத்து பதிவுகளும் காண முடியும்.'
                  ].map((benefit, bIdx) => (
                    <div key={bIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                      <span
                        style={{
                          background: '#16a34a',
                          color: '#ffffff',
                          borderRadius: '6px',
                          width: '22px',
                          height: '22px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: '2px'
                        }}
                      >
                        ✓
                      </span>
                      <span style={{ lineHeight: 1.4 }}>{benefit}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FULL-SIZE A4 1/4 OP SLIP DESIGN SHOWCASE SECTION (Matches Image 2: media_1794674872689_f111ef22.jpg) */}
        <div
          style={{
            marginTop: '1.75rem',
            background: '#ffffff',
            borderRadius: '20px',
            padding: '1.25rem',
            border: '2px solid #cbd5e1',
            boxShadow: '0 10px 30px rgba(15, 23, 42, 0.08)'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '1rem',
              paddingBottom: '0.75rem',
              borderBottom: '2px solid #e2e8f0'
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#0b2e6b' }}>
                🖨️ Modern OP சீட்டு – A4 Sheet 1/4 Print Design (Epson L6460)
              </h2>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', fontWeight: 700, color: '#475569' }}>
                தமிழ்நாடு அரசின் அதிகாரப்பூர்வ சின்னம் (Emblem of Tamil Nadu) நான்கு OP சீட்டுகளிலும் இணைக்கப்பட்டுள்ளது • 1 A4 Sheet = 4 OP Slips (Blue, Green, Purple, Pink)
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={() => setShowEpsonModal(true)}
                style={{
                  background: '#0f172a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '0.55rem 1rem',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <Settings size={16} />
                <span>Epson L6460 Printer Setup</span>
              </button>

              <button
                type="button"
                onClick={triggerA4Print}
                style={{
                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '0.55rem 1.15rem',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  boxShadow: '0 4px 14px rgba(22, 163, 74, 0.3)'
                }}
              >
                <Printer size={18} />
                <span>Print A4 Sheet (4 OP Slips)</span>
              </button>
            </div>
          </div>

          {/* 2×2 Grid of Full-Resolution 1/4 A4 OP Slips */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
              gap: '1.15rem'
            }}
          >
            {[0, 1, 2, 3].map((slotIdx) => (
              <OpSlipCard
                key={slotIdx}
                slip={currentBatchPatients[slotIdx] || null}
                index={slotIdx}
                compact={false}
              />
            ))}
          </div>
        </div>
      </div>

      {/* DEDICATED PRINT-READY A4 CONTAINER (2×2 GRID = 4 OP SLIPS ON 1 A4 SHEET) */}
      <div
        id="epson-l6460-a4-print-sheet"
        style={{
          display: 'none'
        }}
      >
        {[0, 1, 2, 3].map((slotIdx) => (
          <OpSlipCard
            key={slotIdx}
            slip={currentBatchPatients[slotIdx] || null}
            index={slotIdx}
            compact={false}
          />
        ))}
      </div>

      {/* EPSON L6460 PRINTER MODAL */}
      {showEpsonModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem'
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '620px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px rgba(15, 23, 42, 0.4)',
              border: '2px solid #1d4ed8'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                background: 'linear-gradient(90deg, #0b2e6b 0%, #1d4ed8 100%)',
                color: '#ffffff',
                padding: '1rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: '#ffffff',
                    color: '#0b2e6b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Printer size={26} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900 }}>
                    Printer Model: Epson L6460
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#dbeafe', fontWeight: 700 }}>
                    Government Hospital, Virudhachalam — A4 (1/4) 4-Slip Auto Print Configuration
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowEpsonModal(false)}
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  width: '34px',
                  height: '34px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.25rem' }}>
              {autoPrintNotification && (
                <div
                  style={{
                    background: '#f0fdf4',
                    border: '2px solid #22c55e',
                    borderRadius: '12px',
                    padding: '0.75rem 1rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem'
                  }}
                >
                  <CheckCircle2 size={24} style={{ color: '#16a34a', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 900, color: '#14532d', fontSize: '0.92rem' }}>
                      4/4 நோயாளிகள் பதிவு முடிந்தது! தானாக அச்சிடல் தொடங்குகிறது...
                    </div>
                    <div style={{ fontWeight: 800, color: '#15803d', fontSize: '0.8rem' }}>
                      Auto Print Triggered on {autoPrintNotification.printer} • Batch #{autoPrintNotification.batchNumber} ({autoPrintNotification.opRange})
                    </div>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.85rem',
                  marginBottom: '1rem'
                }}
              >
                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 800 }}>PRINTER MODEL</div>
                  <div style={{ fontSize: '1.05rem', color: '#0f172a', fontWeight: 900, marginTop: '0.2rem' }}>
                    🖨️ Epson L6460 (EcoTank)
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 800 }}>PAPER &amp; SLIP LAYOUT</div>
                  <div style={{ fontSize: '0.95rem', color: '#0f172a', fontWeight: 900, marginTop: '0.2rem' }}>
                    📄 A4 Sheet — 4 Slips (1/4 Size)
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 800 }}>AUTO PRINT TRIGGER RULE</div>
                  <div style={{ fontSize: '0.9rem', color: '#15803d', fontWeight: 900, marginTop: '0.2rem' }}>
                    ✅ Every 4 Patients Only (4/4)
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 800 }}>CURRENT BATCH STATUS</div>
                  <div
                    style={{
                      fontSize: '0.98rem',
                      color: isBatchFull ? '#15803d' : '#d97706',
                      fontWeight: 900,
                      marginTop: '0.2rem'
                    }}
                  >
                    {currentBatchCount} / 4 Registered {isBatchFull ? '(Ready to Print)' : '(Waiting)'}
                  </div>
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  background: '#eff6ff',
                  border: '1.5px solid #93c5fd',
                  padding: '0.7rem 0.9rem',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  fontWeight: 800,
                  color: '#1e3a8a',
                  fontSize: '0.86rem',
                  marginBottom: '1.1rem'
                }}
              >
                <input
                  type="checkbox"
                  checked={printerConfig.autoPrintEvery4}
                  onChange={(e) =>
                    setPrinterConfig((prev) => ({ ...prev, autoPrintEvery4: e.target.checked }))
                  }
                  style={{ width: '18px', height: '18px', accentColor: '#1d4ed8' }}
                />
                <span>
                  Enable Automatic Print on <strong>Epson L6460</strong> as soon as 4th Patient is registered (4/4)
                </span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowEpsonModal(false)}
                  style={{
                    background: '#f1f5f9',
                    color: '#334155',
                    border: '1.5px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.6rem 1.1rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerA4Print();
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '0.6rem 1.3rem',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 14px rgba(22, 163, 74, 0.35)'
                  }}
                >
                  <Printer size={18} />
                  <span>Print Now on Epson L6460</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OpRegistrationPage;
