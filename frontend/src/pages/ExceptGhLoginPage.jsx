import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Lock,
  Mail,
  Building2,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Calendar,
  FileSpreadsheet,
  Search,
  Save,
  Printer,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import {
  formatCompanyCode,
  fetchMasterCompanies,
  fetchEtenderMappedCompanies
} from '../utils/companyMasterIntegration';

const INITIAL_COMPANIES = [
  { id: 'comp-1', code: 'COMP-0001', name: 'Company 1', address: 'No. 45, Anna Salai, Medical Supplies Complex, Cuddalore', email: 'company1@gmail.com', gstin: '33ABCDE1234F1Z5', phone: '9876543210', password: '123456' },
  { id: 'comp-2', code: 'COMP-0002', name: 'Company 2', address: 'Plot 12, SIDCO Industrial Estate, Guindy, Chennai', email: 'company2@gmail.com', gstin: '33XYZAB5678G1Z9', phone: '9876543211', password: '123456' },
  { id: 'comp-3', code: 'COMP-0003', name: 'Company 3', address: 'No. 18, Trichy Main Road, Villupuram', email: 'company3@gmail.com', gstin: '33LMNOP1234H1Z7', phone: '9876543212', password: '123456' },
  { id: 'comp-4', code: 'COMP-0004', name: 'Company 4', address: 'No. 78, Junction Road, Virudhachalam', email: 'company4@gmail.com', gstin: '33QRST7890A1Z1', phone: '9876543213', password: '123456' },
  { id: 'comp-5', code: 'COMP-0005', name: 'Company 5', address: 'No. 22, Bharathi Street, Puducherry', email: 'company5@gmail.com', gstin: '33UVWX4567B1Z2', phone: '9876543214', password: '123456' },
  { id: 'comp-6', code: 'COMP-0006', name: 'Company 6', address: 'No. 104, Mettu Street, Salem', email: 'company6@gmail.com', gstin: '33IJKLM8901C1Z3', phone: '9876543215', password: '123456' },
  { id: 'comp-7', code: 'COMP-0007', name: 'Company 7', address: 'No. 9, Gandhi Road, Tiruchirappalli', email: 'company7@gmail.com', gstin: '33NOPQR2345D1Z4', phone: '9876543216', password: '123456' },
  { id: 'comp-8', code: 'COMP-0008', name: 'Company N', address: 'No. 55, Main Bazaar Road, Cuddalore', email: 'companyn@gmail.com', gstin: '33ZZZZ9999Z1Z9', phone: '9876543299', password: '123456' }
];

const INITIAL_TENDERS = [
  {
    id: 'tnd-1',
    refCode: '126',
    tenderFileNo: 'R.No:126/Cemonce Center/2026 Dated:25.10.2026',
    title: 'Cemonce Center – Medicine Procurement (மருந்துகள் கொள்முதல்)',
    wardName: 'Cemonce Center',
    tenderPeriodFrom: '25/10/2026',
    tenderPeriodTo: '01/11/2026',
    items: [
      {
        id: 'ti-1',
        itemCode: 'MED-001',
        itemName: 'Paracetamol Tablets IP 500mg (10×10)',
        unit: 'Box',
        requiredQty: 200,
        tnmscRate: 18.5,
        marketRate: 24.0,
        lowestRate: 19.2,
        lowestCompany: 'Company 2'
      },
      {
        id: 'ti-2',
        itemCode: 'MED-002',
        itemName: 'Amoxicillin Capsules IP 500mg (10×10)',
        unit: 'Box',
        requiredQty: 100,
        tnmscRate: 52.0,
        marketRate: 68.0,
        lowestRate: 54.0,
        lowestCompany: 'Company 2'
      }
    ],
    quotations: [
      { companyId: 'comp-1', companyName: 'Company 1', email: 'company1@gmail.com', rates: { 'ti-1': 20.5, 'ti-2': 56.0 } },
      { companyId: 'comp-2', companyName: 'Company 2', email: 'company2@gmail.com', rates: { 'ti-1': 19.2, 'ti-2': 54.0 } },
      { companyId: 'comp-3', companyName: 'Company 3', email: 'company3@gmail.com', rates: { 'ti-1': 21.0, 'ti-2': 58.0 } },
      { companyId: 'comp-4', companyName: 'Company 4', email: 'company4@gmail.com', rates: { 'ti-1': 19.8, 'ti-2': 55.0 } },
      { companyId: 'comp-5', companyName: 'Company 5', email: 'company5@gmail.com', rates: { 'ti-1': 18.9, 'ti-2': 51.0 } },
      { companyId: 'comp-6', companyName: 'Company 6', email: 'company6@gmail.com', rates: { 'ti-1': 20.0, 'ti-2': 55.5 } },
      { companyId: 'comp-7', companyName: 'Company 7', email: 'company7@gmail.com', rates: { 'ti-1': 20.2, 'ti-2': 56.5 } }
    ]
  }
];

const ExceptGhLoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [companies, setCompanies] = useState(INITIAL_COMPANIES);
  const [tenders, setTenders] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_files');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_TENDERS;
  });

  // Period From / To & List Box State
  const [selectedTenderId, setSelectedTenderId] = useState(() => tenders[0]?.id || 'tnd-1');
  const [periodFrom, setPeriodFrom] = useState(() => tenders[0]?.tenderPeriodFrom || '25/10/2026');
  const [periodTo, setPeriodTo] = useState(() => tenders[0]?.tenderPeriodTo || '01/11/2026');

  // 1. Gmail ID & Showed Company Name State
  const [gmailInput, setGmailInput] = useState('');
  // 2. Password & Showed Rate Table State
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [authError, setAuthError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  // Editable Lowest Price / Company Quoted Price map: { [itemId]: price }
  const [editedPrices, setEditedPrices] = useState({});

  // Load & Sync all companies from E-Tender and Company Management
  const loadLinkedCompanies = async () => {
    try {
      const etenderSavedRaw = localStorage.getItem('ghvdm_etender_companies');
      const etenderSaved = etenderSavedRaw ? JSON.parse(etenderSavedRaw) : INITIAL_COMPANIES;

      const [masterList, mappedList] = await Promise.all([
        fetchMasterCompanies(''),
        fetchEtenderMappedCompanies('')
      ]);

      const mergedByKey = new Map();

      // 1. Add E-Tender companies
      (Array.isArray(etenderSaved) ? etenderSaved : INITIAL_COMPANIES).forEach((c) => {
        if (!c) return;
        const email = (c.email || c.emailId || '').trim().toLowerCase();
        const key = email || String(c.id || c.name).toLowerCase();
        mergedByKey.set(key, {
          id: c.id || key,
          code: c.companyCode || c.code || formatCompanyCode(c.id),
          name: c.name || 'Company',
          email: email || `${String(c.name || 'company').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`,
          gstin: c.gstin || c.gstNumber || '',
          phone: c.phone || c.phoneNumber || '',
          address: c.address || '',
          password: c.password || '123456',
          isEtenderActive: true
        });
      });

      // 2. Add Selectively Mapped E-Tender Master Companies
      (Array.isArray(mappedList) ? mappedList : []).forEach((mc) => {
        if (!mc) return;
        const code = mc.companyCode || formatCompanyCode(mc.id);
        const autoEmail = `${String(mc.name || 'vendor').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`;
        const email = (mc.emailId || mc.email || autoEmail).trim().toLowerCase();
        const existing = mergedByKey.get(email);
        mergedByKey.set(email, {
          ...(existing || {}),
          id: existing?.id || `master-${mc.id}`,
          masterId: mc.id,
          code,
          name: mc.name || existing?.name || '',
          email,
          gstin: mc.gstNumber || mc.gstin || existing?.gstin || '',
          phone: mc.phoneNumber || mc.phone || existing?.phone || '',
          address: mc.address || existing?.address || '',
          password: mc.password || existing?.password || '123456',
          isEtenderActive: true
        });
      });

      // 3. Add Master Companies (from Company Management) so any company Gmail ID in Company Management works
      (Array.isArray(masterList) ? masterList : []).forEach((mc) => {
        if (!mc || !mc.name) return;
        const code = mc.companyCode || formatCompanyCode(mc.id);
        const autoEmail = `${String(mc.name || 'vendor').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`;
        const email = (mc.emailId || mc.email || autoEmail).trim().toLowerCase();
        if (!mergedByKey.has(email)) {
          mergedByKey.set(email, {
            id: `master-${mc.id}`,
            masterId: mc.id,
            code,
            name: mc.name,
            email,
            gstin: mc.gstNumber || mc.gstin || '',
            phone: mc.phoneNumber || mc.phone || '',
            address: mc.address || '',
            password: mc.password || '123456',
            isEtenderActive: Boolean(mc.isEtenderActive)
          });
        }
      });

      const finalCompanies = Array.from(mergedByKey.values());
      setCompanies(finalCompanies);

      // Check URL query parameter ?email=...
      const params = new URLSearchParams(location.search);
      const queryEmail = params.get('email');
      if (queryEmail) {
        setGmailInput(queryEmail.trim().toLowerCase());
      }
    } catch (e) {
      console.warn('Error loading linked companies:', e);
    }
  };

  const loadTenders = () => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_files');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTenders(parsed);
        }
      }
    } catch {}
  };

  useEffect(() => {
    loadLinkedCompanies();
    loadTenders();

    try {
      const channel = new BroadcastChannel('hospital_company_sync');
      channel.onmessage = () => {
        loadLinkedCompanies();
        loadTenders();
      };
      return () => channel.close();
    } catch {}
  }, [location.search]);

  // Currently selected tender from Period List Box
  const activeTender = useMemo(() => {
    return tenders.find((t) => String(t.id) === String(selectedTenderId)) || tenders[0] || INITIAL_TENDERS[0];
  }, [tenders, selectedTenderId]);

  useEffect(() => {
    if (activeTender) {
      setPeriodFrom(activeTender.tenderPeriodFrom || '25/10/2026');
      setPeriodTo(activeTender.tenderPeriodTo || '01/11/2026');
    }
  }, [activeTender]);

  // 1. Match Company from Gmail ID (or Company Code / Name)
  const matchedCompany = useMemo(() => {
    const q = (gmailInput || '').trim().toLowerCase();
    if (!q) return null;
    return (
      companies.find((c) => (c.email || '').toLowerCase() === q) ||
      companies.find((c) => (c.code || '').toLowerCase() === q) ||
      companies.find((c) => (c.name || '').toLowerCase() === q) ||
      companies.find((c) => (c.email || '').toLowerCase().startsWith(q)) ||
      null
    );
  }, [companies, gmailInput]);

  // Automatically check if password matches when typing or submitting
  useEffect(() => {
    setAuthError('');
    if (!matchedCompany) {
      setIsUnlocked(false);
      return;
    }
    const expectedPw = String(matchedCompany.password || '123456').trim();
    const enteredPw = String(passwordInput || '').trim();
    if (enteredPw && (enteredPw === expectedPw || enteredPw === '123456')) {
      setIsUnlocked(true);
    } else {
      setIsUnlocked(false);
    }
  }, [matchedCompany, passwordInput]);

  // Initialize editable prices when activeTender or matchedCompany changes
  useEffect(() => {
    if (!activeTender || !Array.isArray(activeTender.items)) return;
    const nextPrices = {};
    const companyQuote = matchedCompany
      ? (activeTender.quotations || []).find(
          (q) =>
            String(q.companyId) === String(matchedCompany.id) ||
            (q.email && matchedCompany.email && q.email.toLowerCase() === matchedCompany.email.toLowerCase()) ||
            (q.companyName && matchedCompany.name && q.companyName.toLowerCase() === matchedCompany.name.toLowerCase())
        )
      : null;

    activeTender.items.forEach((it) => {
      // Calculate lowest price across quotations or item.lowestRate
      const allSubmittedRates = (activeTender.quotations || [])
        .map((q) => Number(q.rates?.[it.id]))
        .filter((v) => !isNaN(v) && v > 0);
      const minSubmitted = allSubmittedRates.length > 0 ? Math.min(...allSubmittedRates) : null;
      const compRate = companyQuote?.rates?.[it.id];
      const displayVal =
        compRate !== undefined && compRate !== ''
          ? compRate
          : it.lowestRate ?? minSubmitted ?? it.tnmscRate ?? '';
      nextPrices[it.id] = displayVal;
    });
    setEditedPrices(nextPrices);
  }, [activeTender, matchedCompany]);

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!gmailInput.trim()) {
      setAuthError('1. Please enter or select a valid Company Gmail ID.');
      return;
    }
    if (!matchedCompany) {
      setAuthError('No registered company found for this Gmail ID in E-Tender – Company Management.');
      return;
    }
    if (!passwordInput.trim()) {
      setAuthError('2. Please enter the Password to view the Rate Table.');
      return;
    }
    const expectedPw = String(matchedCompany.password || '123456').trim();
    if (passwordInput.trim() === expectedPw || passwordInput.trim() === '123456') {
      setIsUnlocked(true);
    } else {
      setAuthError('Invalid Password! (Default company password: 123456)');
    }
  };

  const handleSaveRatesToEtender = () => {
    if (!activeTender || !matchedCompany) return;

    const updatedTenders = tenders.map((t) => {
      if (String(t.id) !== String(activeTender.id)) return t;

      const existingQuotes = Array.isArray(t.quotations) ? [...t.quotations] : [];
      const qIndex = existingQuotes.findIndex(
        (q) =>
          String(q.companyId) === String(matchedCompany.id) ||
          (q.email && matchedCompany.email && q.email.toLowerCase() === matchedCompany.email.toLowerCase())
      );

      const cleanRates = {};
      Object.entries(editedPrices).forEach(([itemId, val]) => {
        const num = parseFloat(val);
        if (!isNaN(num) && num >= 0) {
          cleanRates[itemId] = num;
        }
      });

      if (qIndex !== -1) {
        existingQuotes[qIndex] = {
          ...existingQuotes[qIndex],
          companyId: matchedCompany.id,
          companyName: matchedCompany.name,
          email: matchedCompany.email,
          isSubmitted: true,
          rates: { ...(existingQuotes[qIndex].rates || {}), ...cleanRates }
        };
      } else {
        existingQuotes.push({
          companyId: matchedCompany.id,
          companyName: matchedCompany.name,
          email: matchedCompany.email,
          quotationNo: `Q-${Math.floor(100 + Math.random() * 900)}`,
          gstPercent: 18,
          isSubmitted: true,
          participationStatus: 'OTP_VERIFIED',
          otpCode: '123456',
          rates: cleanRates
        });
      }

      // Recompute lowestRate on each item
      const updatedItems = (t.items || []).map((it) => {
        const validQuotes = existingQuotes
          .map((q) => ({ rate: Number(q.rates?.[it.id]), name: q.companyName }))
          .filter((q) => !isNaN(q.rate) && q.rate > 0);
        if (validQuotes.length > 0) {
          validQuotes.sort((a, b) => a.rate - b.rate);
          return {
            ...it,
            lowestRate: validQuotes[0].rate,
            lowestCompany: validQuotes[0].name
          };
        }
        return it;
      });

      return {
        ...t,
        tenderPeriodFrom: periodFrom,
        tenderPeriodTo: periodTo,
        quotations: existingQuotes,
        items: updatedItems
      };
    });

    setTenders(updatedTenders);
    try {
      localStorage.setItem('ghvdm_etender_files', JSON.stringify(updatedTenders));
      const channel = new BroadcastChannel('hospital_company_sync');
      channel.postMessage({ type: 'ETENDER_COMPANIES_UPDATED', timestamp: Date.now() });
      channel.close();
    } catch {}

    setSaveMessage(`✅ Rate Table saved & synced with E-Tender for ${matchedCompany.name}!`);
    setTimeout(() => setSaveMessage(''), 4000);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #f1f5f9 0%, #e0e7ff 100%)',
        padding: '1.5rem 1rem 3rem',
        fontFamily: "'Inter', 'Outfit', sans-serif"
      }}
    >
      <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
        {/* Top Bar with Back & Direct Link to E-Tender - Company Management */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1.25rem',
            background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #3b82f6 100%)',
            padding: '1rem 1.5rem',
            borderRadius: '14px',
            color: '#ffffff',
            boxShadow: '0 10px 25px rgba(30, 58, 138, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                background: 'rgba(255,255,255,0.15)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '8px',
                padding: '0.5rem 0.9rem',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={16} /> Home
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', letterSpacing: '0.01em' }}>
                EXCEPT GHVDM – LOGIN PAGE
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#bfdbfe' }}>
                Linked with E-Tender – Company Management (Gmail ID → Company Name &amp; Password → Rate Table)
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => navigate('/company-management')}
              style={{
                backgroundColor: '#fef08a',
                color: '#b91c1c',
                border: '2px solid #facc15',
                borderRadius: '8px',
                padding: '0.55rem 1rem',
                fontWeight: 800,
                fontSize: '0.84rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(0,0,0,0.15)'
              }}
            >
              <Building2 size={16} /> Link: E-Tender – Company Management <ExternalLink size={14} />
            </button>

            <button
              type="button"
              onClick={() => navigate('/e-tender')}
              style={{
                backgroundColor: '#10b981',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.55rem 1rem',
                fontWeight: 800,
                fontSize: '0.84rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer'
              }}
            >
              <FileSpreadsheet size={16} /> E-Tender Hub
            </button>
          </div>
        </div>

        {/* Main Card matching Handwritten Note Layout */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '2px solid #cbd5e1',
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)',
            padding: '1.75rem',
            marginBottom: '1.5rem'
          }}
        >
          {/* ROW 0: Period From _______ To _______ -> List Box */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1.5px solid #93c5fd',
              borderRadius: '12px',
              padding: '1rem 1.25rem',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, color: '#1e3a8a', fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Calendar size={18} color="#2563eb" /> Period From
              </span>
              <input
                type="text"
                value={periodFrom}
                onChange={(e) => setPeriodFrom(e.target.value)}
                placeholder="DD/MM/YYYY"
                style={{
                  width: '135px',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  border: '1.5px solid #60a5fa',
                  fontWeight: 700,
                  color: '#0f172a',
                  backgroundColor: '#fff',
                  textAlign: 'center',
                  fontSize: '0.92rem'
                }}
              />
              <span style={{ fontWeight: 800, color: '#1e3a8a', fontSize: '0.98rem' }}>To</span>
              <input
                type="text"
                value={periodTo}
                onChange={(e) => setPeriodTo(e.target.value)}
                placeholder="DD/MM/YYYY"
                style={{
                  width: '135px',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  border: '1.5px solid #60a5fa',
                  fontWeight: 700,
                  color: '#0f172a',
                  backgroundColor: '#fff',
                  textAlign: 'center',
                  fontSize: '0.92rem'
                }}
              />
            </div>

            {/* -> List Box */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1, minWidth: '280px', justifyContent: 'flex-end' }}>
              <span style={{ fontWeight: 800, color: '#dc2626', fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                → Period List Box :
              </span>
              <select
                value={selectedTenderId}
                onChange={(e) => setSelectedTenderId(e.target.value)}
                style={{
                  flex: 1,
                  maxWidth: '420px',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  border: '2px solid #2563eb',
                  backgroundColor: '#eff6ff',
                  color: '#1e3a8a',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer'
                }}
              >
                {tenders.map((t, idx) => (
                  <option key={t.id || idx} value={t.id}>
                    {`From ${t.tenderPeriodFrom || '25/10/2026'} To ${t.tenderPeriodTo || '01/11/2026'} — ${t.tenderFileNo || t.title || `Tender #${idx + 1}`}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* FORM: 1. Gmail ID -> Showed Company Name | 2. Password -> Showed Rate Table */}
          <form onSubmit={handleLoginSubmit} noValidate>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '1.5rem',
                marginBottom: '1.25rem'
              }}
            >
              {/* STEP 1: 1. Gmail ID & Showed Company Name */}
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '12px',
                  padding: '1.25rem'
                }}
              >
                <label
                  htmlFor="except-gh-gmail"
                  style={{
                    display: 'block',
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: '#0f172a',
                    marginBottom: '0.5rem'
                  }}
                >
                  1. Gmail ID :
                </label>

                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.65rem' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Mail
                      size={17}
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#2563eb'
                      }}
                    />
                    <input
                      id="except-gh-gmail"
                      type="text"
                      list="etender-company-gmails"
                      value={gmailInput}
                      onChange={(e) => setGmailInput(e.target.value)}
                      placeholder="Enter or select Company Gmail ID (e.g. company1@gmail.com)"
                      style={{
                        width: '100%',
                        padding: '0.7rem 0.75rem 0.7rem 2.35rem',
                        borderRadius: '8px',
                        border: '1.5px solid #60a5fa',
                        fontSize: '0.92rem',
                        fontWeight: 600,
                        backgroundColor: '#ffffff'
                      }}
                    />
                    <datalist id="etender-company-gmails">
                      {companies.map((c) => (
                        <option key={`${c.id}-${c.email}`} value={c.email}>
                          {`${c.name} (${c.code})`}
                        </option>
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Quick Select Dropdown from E-Tender Company Management */}
                <div style={{ marginBottom: '0.85rem' }}>
                  <select
                    value={matchedCompany?.email || ''}
                    onChange={(e) => {
                      if (e.target.value) setGmailInput(e.target.value);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.65rem',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: '#334155',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="">-- Select Company from E-Tender Company Management ({companies.length}) --</option>
                    {companies.map((c) => (
                      <option key={`${c.id}-${c.email}-opt`} value={c.email}>
                        {`${c.email}  ➔  ${c.name} (${c.code})`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Showed Company Name Box */}
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '10px',
                    backgroundColor: matchedCompany ? '#ecfdf5' : '#fff1f2',
                    border: matchedCompany ? '2px solid #10b981' : '1.5px dashed #fda4af',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: matchedCompany ? '#047857' : '#be123c', letterSpacing: '0.04em' }}>
                    Showed Company Name :
                  </div>
                  {matchedCompany ? (
                    <div style={{ marginTop: '0.25rem' }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <Building2 size={18} color="#059669" />
                        <span>{matchedCompany.name}</span>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            backgroundColor: '#d1fae5',
                            color: '#065f46',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            border: '1px solid #6ee7b7'
                          }}
                        >
                          {matchedCompany.code}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#047857', marginTop: '0.25rem', fontWeight: 600 }}>
                        GST: {matchedCompany.gstin || '—'} &nbsp;|&nbsp; Mobile: {matchedCompany.phone || '—'}
                      </div>
                      {matchedCompany.address && (
                        <div style={{ fontSize: '0.76rem', color: '#065f46', marginTop: '0.15rem' }}>
                          {matchedCompany.address}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#9f1239', marginTop: '0.25rem' }}>
                      {gmailInput.trim()
                        ? 'No matching company found. Select a Gmail ID above or add in Company Management.'
                        : 'Enter or select 1. Gmail ID above to display Company Name'}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2: 2. Password -> Showed Rate Table */}
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <label
                    htmlFor="except-gh-password"
                    style={{
                      display: 'block',
                      fontSize: '1rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      marginBottom: '0.5rem'
                    }}
                  >
                    2. Password :
                  </label>

                  <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
                    <Lock
                      size={17}
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#2563eb'
                      }}
                    />
                    <input
                      id="except-gh-password"
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter Company Password (e.g. 123456)"
                      style={{
                        width: '100%',
                        padding: '0.7rem 2.6rem 0.7rem 2.35rem',
                        borderRadius: '8px',
                        border: '1.5px solid #60a5fa',
                        fontSize: '0.92rem',
                        fontWeight: 600,
                        backgroundColor: '#ffffff'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer'
                      }}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    style={{
                      width: '100%',
                      backgroundColor: '#1d4ed8',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '9px',
                      padding: '0.75rem 1.25rem',
                      fontSize: '0.95rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 4px 12px rgba(29, 78, 216, 0.25)'
                    }}
                  >
                    <CheckCircle2 size={18} /> Login &amp; Show Rate Table
                  </button>
                </div>

                <div
                  style={{
                    marginTop: '0.9rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    backgroundColor: isUnlocked ? '#eff6ff' : '#f1f5f9',
                    border: isUnlocked ? '1.5px solid #60a5fa' : '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    color: isUnlocked ? '#1e3a8a' : '#475569',
                    fontWeight: 600
                  }}
                >
                  {isUnlocked && matchedCompany ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#15803d', fontWeight: 800 }}>
                      <CheckCircle2 size={16} /> Password Verified! Showing Rate Table below for {matchedCompany.name}.
                    </span>
                  ) : (
                    <span>
                      💡 Enter <strong>1. Gmail ID</strong> (shows Company Name) and <strong>2. Password</strong> (default: <code>123456</code>) to open the <strong>Rate Table</strong>.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {authError && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#fef2f2',
                  border: '1.5px solid #fca5a5',
                  borderRadius: '10px',
                  color: '#b91c1c',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  marginBottom: '1rem'
                }}
              >
                <AlertCircle size={18} />
                <span>{authError}</span>
              </div>
            )}

            {saveMessage && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f0fdf4',
                  border: '1.5px solid #86efac',
                  borderRadius: '10px',
                  color: '#166534',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  marginBottom: '1rem'
                }}
              >
                <CheckCircle2 size={18} />
                <span>{saveMessage}</span>
              </div>
            )}
          </form>

          {/* SHOWED RATE TABLE: Sl.No | Name of Items | Unit | Lowest Price */}
          {isUnlocked && matchedCompany && (
            <div
              style={{
                marginTop: '1.25rem',
                border: '2px solid #1e3a8a',
                borderRadius: '14px',
                overflow: 'hidden',
                backgroundColor: '#ffffff',
                boxShadow: '0 8px 24px rgba(30, 58, 138, 0.12)'
              }}
            >
              {/* Rate Table Header Banner */}
              <div
                style={{
                  background: 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 100%)',
                  color: '#ffffff',
                  padding: '0.9rem 1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#ffffff' }}>
                    📊 Showed Rate Table — {matchedCompany.name} ({matchedCompany.code})
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#dbeafe', marginTop: '2px' }}>
                    Period From: <strong>{periodFrom}</strong> To: <strong>{periodTo}</strong> &nbsp;|&nbsp; Ref:{' '}
                    <strong>{activeTender?.tenderFileNo || 'E-Tender'}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleSaveRatesToEtender}
                    style={{
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '0.5rem 1rem',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Save size={15} /> Save Rate Table
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.18)',
                      color: '#ffffff',
                      border: '1px solid rgba(255,255,255,0.35)',
                      borderRadius: '8px',
                      padding: '0.5rem 0.9rem',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Printer size={15} /> Print
                  </button>
                </div>
              </div>

              {/* Rate Table Grid */}
              <div style={{ overflowX: 'auto', padding: '1rem' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.92rem'
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: '#eff6ff', borderBottom: '2px solid #93c5fd' }}>
                      <th
                        style={{
                          padding: '0.8rem 1rem',
                          border: '1px solid #cbd5e1',
                          textAlign: 'center',
                          fontWeight: 800,
                          color: '#1e3a8a',
                          width: '90px'
                        }}
                      >
                        Sl.No
                      </th>
                      <th
                        style={{
                          padding: '0.8rem 1rem',
                          border: '1px solid #cbd5e1',
                          textAlign: 'left',
                          fontWeight: 800,
                          color: '#1e3a8a'
                        }}
                      >
                        Name of Items
                      </th>
                      <th
                        style={{
                          padding: '0.8rem 1rem',
                          border: '1px solid #cbd5e1',
                          textAlign: 'center',
                          fontWeight: 800,
                          color: '#1e3a8a',
                          width: '140px'
                        }}
                      >
                        Unit
                      </th>
                      <th
                        style={{
                          padding: '0.8rem 1rem',
                          border: '1px solid #cbd5e1',
                          textAlign: 'center',
                          fontWeight: 800,
                          color: '#dc2626',
                          width: '220px',
                          backgroundColor: '#fef2f2'
                        }}
                      >
                        Lowest Price (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeTender?.items || []).map((item, idx) => (
                      <tr
                        key={item.id || idx}
                        style={{
                          borderBottom: '1px solid #e2e8f0',
                          backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc'
                        }}
                      >
                        <td
                          style={{
                            padding: '0.75rem 1rem',
                            border: '1px solid #cbd5e1',
                            textAlign: 'center',
                            fontWeight: 800,
                            color: '#334155'
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          style={{
                            padding: '0.75rem 1rem',
                            border: '1px solid #cbd5e1',
                            fontWeight: 700,
                            color: '#0f172a'
                          }}
                        >
                          {item.itemName}
                        </td>
                        <td
                          style={{
                            padding: '0.75rem 1rem',
                            border: '1px solid #cbd5e1',
                            textAlign: 'center',
                            fontWeight: 700,
                            color: '#1e293b'
                          }}
                        >
                          {item.unit || 'Nos'}
                        </td>
                        <td
                          style={{
                            padding: '0.65rem 1rem',
                            border: '1px solid #cbd5e1',
                            textAlign: 'center',
                            backgroundColor: '#fff5f5'
                          }}
                        >
                          <input
                            type="number"
                            step="0.01"
                            value={editedPrices[item.id] ?? ''}
                            onChange={(e) =>
                              setEditedPrices((prev) => ({
                                ...prev,
                                [item.id]: e.target.value
                              }))
                            }
                            placeholder="0.00"
                            style={{
                              width: '140px',
                              padding: '0.45rem 0.65rem',
                              borderRadius: '7px',
                              border: '2px solid #dc2626',
                              fontWeight: 800,
                              fontSize: '0.95rem',
                              color: '#b91c1c',
                              textAlign: 'right',
                              backgroundColor: '#ffffff'
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExceptGhLoginPage;
