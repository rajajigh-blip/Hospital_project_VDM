import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import * as XLSX from 'xlsx';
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
  ExternalLink,
  ShieldCheck,
  KeyRound,
  Download,
  Clock,
  X
} from 'lucide-react';
import {
  formatCompanyCode,
  fetchMasterCompanies,
  fetchEtenderMappedCompanies,
  getCompaniesForReferenceNumber,
  computeEmailOtpSha256Browser,
  markEtenderEmailVerified,
  EMAIL_OTP_EXPIRY_MS
} from '../utils/companyMasterIntegration';

const VENDOR_DRAFT_STORAGE_KEY = 'ghvdm_etender_vendor_drafts_v1';
const CONFIDENTIAL_VAULT_STORAGE_KEY = 'ghvdm_etender_confidential_vault_v2';
const COMPANY_SAME_OTP_STORAGE_KEY = 'ghvdm_etender_same_company_otp_v1';
const OTP_AUDIT_LOG_STORAGE_KEY = 'ghvdm_etender_otp_audit_logs_v1';

const INITIAL_COMPANIES = [
  { id: 'comp-1', code: 'SANJAY_MED', name: 'SANJAY MEDICAL AGENCY VRIDHACHALAM', address: 'No. 45, Cuddalore Main Road, Virudhachalam', email: 'sanjaymedical@gmail.com', gstin: '33ABCDE1234F1Z5', phone: '9876543210' },
  { id: 'comp-2', code: 'MEDI_SAGAR', name: 'MEDI SAGAR', address: 'Plot 12, Medical Complex, SIDCO, Trichy', email: 'medisagar@gmail.com', gstin: '33XYZAB5678G1Z9', phone: '9876543211' },
  { id: 'comp-3', code: 'SRI_RAJAIYAN', name: 'SRI RAJAIYAN AGENCIES, TRICHY', address: 'No. 18, Hospital Road, Cantonment, Trichy', email: 'rajaji05022001@gmail.com', aliasEmails: ['srirajaiyan@gmail.com', 'rajaji05022001@gmail.com'], gstin: '33AABCS9101C1Z3', phone: '9443210987' },
  { id: 'comp-4', code: 'RELIANCE_INST', name: 'RELIANCE INSTRUMENTS CORPORATION', address: 'No. 78, Mount Road, Guindy, Chennai', email: 'relianceinst@gmail.com', gstin: '33QRST7890A1Z1', phone: '9876543213' },
  { id: 'comp-5', code: 'LAKSHMI_AGENCY', name: 'LAKSHMI AGENCY', address: 'No. 22, Bharathi Street, Puducherry', email: 'lakshmiagency@gmail.com', gstin: '33UVWX4567B1Z2', phone: '9876543214' },
  { id: 'comp-6', code: 'VIBHA_HEALTHCARE', name: 'VIBHA HEALTHCARE', address: 'No. 104, Junction Main Road, Salem', email: 'vibhahealthcare@gmail.com', gstin: '33IJKLM8901C1Z3', phone: '9876543215' },
  { id: 'comp-7', code: 'SRIRAM_PHARMA', name: 'SRIRAM PHARMA', address: 'No. 9, Bazaar Street, Villupuram', email: 'srirampharma@gmail.com', gstin: '33NOPQR2345D1Z4', phone: '9876543216' }
];

const INITIAL_TENDERS = [
  {
    id: 'tnd-1',
    refCode: '001',
    tenderFileNo: 'R.No:001/Cemonce Center/2026 Dated:29-10-2026',
    originalRefNo: 'R.No:001/Cemonce Center/2026 Dated:29-10-2026',
    title: 'Cemonce Center – Medicine Procurement (மருந்துகள் கொள்முதல்)',
    wardName: 'Cemonce Center',
    reqDate: '29-10-2026',
    quarterPeriod: 'Quarter 4',
    tenderOpeningStatus: 'Opened',
    tenderPeriodFrom: '29/10/2026',
    tenderPeriodTo: '05/11/2026',
    tenderOpeningDate: '30/10/2026',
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
        lowestCompany: 'MEDI SAGAR'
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
        lowestCompany: 'MEDI SAGAR'
      }
    ],
    quotations: [
      {
        companyId: 'comp-1',
        companyName: 'SANJAY MEDICAL AGENCY VRIDHACHALAM',
        email: 'sanjaymedical@gmail.com',
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpVerificationStatus: 'Verified',
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'SUBMITTED – VERIFIED',
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        rates: { 'ti-1': 20.5, 'ti-2': 56.0 }
      },
      {
        companyId: 'comp-2',
        companyName: 'MEDI SAGAR',
        email: 'medisagar@gmail.com',
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpVerificationStatus: 'Verified',
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'SUBMITTED – VERIFIED',
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        rates: { 'ti-1': 19.2, 'ti-2': 54.0 }
      },
      {
        companyId: 'comp-3',
        companyName: 'SRI RAJAIYAN AGENCIES, TRICHY',
        email: 'srirajaiyan@gmail.com',
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpVerificationStatus: 'Verified',
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'SUBMITTED – VERIFIED',
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        rates: { 'ti-1': 21.0, 'ti-2': 58.0 }
      },
      {
        companyId: 'comp-4',
        companyName: 'RELIANCE INSTRUMENTS CORPORATION',
        email: 'relianceinst@gmail.com',
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpVerificationStatus: 'Verified',
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'SUBMITTED – VERIFIED',
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        rates: { 'ti-1': 19.8, 'ti-2': 55.0 }
      },
      {
        // Section 4 & 5 Example: LAKSHMI AGENCY has draft rate 18.90 & 51.00, but OTP Verification is Pending -> Excluded from Comparative Statement & L1!
        companyId: 'comp-5',
        companyName: 'LAKSHMI AGENCY',
        email: 'lakshmiagency@gmail.com',
        isSubmitted: false,
        quotationReceivedStatus: 'Not Received',
        otpVerificationStatus: 'Pending',
        participationStatus: 'PENDING_OTP',
        submissionStatus: 'SAVED – OTP VERIFICATION PENDING',
        quotationRateVisibility: 'Locked',
        lockedStatus: false,
        draftRates: { 'ti-1': 18.9, 'ti-2': 51.0 },
        rates: {}
      },
      {
        companyId: 'comp-6',
        companyName: 'VIBHA HEALTHCARE',
        email: 'vibhahealthcare@gmail.com',
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpVerificationStatus: 'Verified',
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'SUBMITTED – VERIFIED',
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        rates: { 'ti-1': 20.0, 'ti-2': 55.5 }
      },
      {
        companyId: 'comp-7',
        companyName: 'SRIRAM PHARMA',
        email: 'srirampharma@gmail.com',
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpVerificationStatus: 'Verified',
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'SUBMITTED – VERIFIED',
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        rates: { 'ti-1': 20.2, 'ti-2': 56.5 }
      }
    ]
  }
];

const formatBritishDateTime = (d = new Date()) => {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`;
};

// Format any date string (DD/MM/YYYY, YYYY-MM-DD, DD-MM-YYYY) strictly to DD-MM-YYYY
const toDashDateFormat = (val, fallback = '30-10-2026') => {
  if (!val) return fallback;
  const s = String(val).trim();
  const m1 = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (m1) return `${m1[1]}-${m1[2]}-${m1[3]}`;
  const m2 = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m2) return `${m2[3]}-${m2[2]}-${m2[1]}`;
  return fallback;
};

// Parse DD-MM-YYYY / DD/MM/YYYY / YYYY-MM-DD into a Date object
const parseDdMmYyyy = (val) => {
  if (!val) return null;
  const s = String(val).trim();
  const m1 = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (m1) {
    const d = new Date(Number(m1[3]), Number(m1[2]) - 1, Number(m1[1]));
    return isNaN(d.getTime()) ? null : d;
  }
  const m2 = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m2) {
    const d = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
};

// Calculate Rate Submission Last Date = 1 day before Tender Last Date (DD-MM-YYYY)
const computeRateSubmissionLastDate = (lastDateStr, fallback = '04-11-2026') => {
  const d = parseDdMmYyyy(lastDateStr);
  if (!d) return fallback;
  const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  const dd = String(prev.getDate()).padStart(2, '0');
  const mm = String(prev.getMonth() + 1).padStart(2, '0');
  const yyyy = prev.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

// Generate a 6-digit OTP that is never '123456'
const generateSixDigitOtpCode = () => {
  let code = String(Math.floor(100000 + Math.random() * 900000));
  while (code === '123456') {
    code = String(Math.floor(100000 + Math.random() * 900000));
  }
  return code;
};

const normalizeCompanyNameKey = (name) =>
  String(name || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');

const normalizeTenderRefRecord = (t, idx = 0) => {
  if (!t || typeof t !== 'object') return t;
  const rawRef = String(t.originalRefNo || t.tenderFileNo || '').trim();
  const isLegacy126 = rawRef.includes('R.No:126/Cemonce Center/2026');
  const normalizedRef = isLegacy126
    ? 'R.No:001/Cemonce Center/2026 Dated:29-10-2026'
    : (rawRef || `R.No:${String(idx + 1).padStart(3, '0')}/${t.wardName || 'Cemonce Center'}/2026 Dated:29-10-2026`).replace(/\s+Dated:/, ' Dated:');
  const openDt = toDashDateFormat(t.tenderOpenDate || t.tenderOpeningDate || '30-10-2026', '30-10-2026');
  const lastDt = toDashDateFormat(t.tenderLastDate || t.tenderPeriodTo || '05-11-2026', '05-11-2026');
  const rateSubLastDt = toDashDateFormat(
    t.rateSubmissionLastDate || computeRateSubmissionLastDate(lastDt, '04-11-2026'),
    computeRateSubmissionLastDate(lastDt, '04-11-2026')
  );
  return {
    ...t,
    refCode: isLegacy126 ? '001' : (t.refCode || String(idx + 1).padStart(3, '0')),
    originalRefNo: normalizedRef,
    tenderFileNo: normalizedRef,
    tenderOpenDate: openDt,
    tenderOpeningDate: openDt.replace(/-/g, '/'),
    tenderLastDate: lastDt,
    rateSubmissionLastDate: rateSubLastDt,
    tenderPeriodFrom: isLegacy126 ? '29/10/2026' : (t.tenderPeriodFrom || '29/10/2026'),
    tenderPeriodTo: lastDt.replace(/-/g, '/')
  };
};

const ExceptGhLoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [companies, setCompanies] = useState([]);
  const [masterBillingCompanies, setMasterBillingCompanies] = useState([]);
  const [companyFilterQuery, setCompanyFilterQuery] = useState('');

  const [tenders, setTenders] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_files');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((t, i) => normalizeTenderRefRecord(t, i));
        }
      }
    } catch {}
    return INITIAL_TENDERS.map((t, i) => normalizeTenderRefRecord(t, i));
  });

  // Vendor Drafts & Pending OTP Sessions stored separately so unverified rates never leak to Comparative Statement
  const [vendorDrafts, setVendorDrafts] = useState(() => {
    try {
      const raw = localStorage.getItem(VENDOR_DRAFT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const saveVendorDrafts = (nextDrafts) => {
    setVendorDrafts(nextDrafts);
    try {
      localStorage.setItem(VENDOR_DRAFT_STORAGE_KEY, JSON.stringify(nextDrafts));
    } catch {}
  };

  // Persistent Same-OTP Store per (tenderId__companyId) so Stage 1 Login OTP, Stage 2 Rate Submission OTP, and Resend OTP ALWAYS use the exact same 6-digit OTP!
  const [sameOtpStore, setSameOtpStore] = useState(() => {
    try {
      const raw = localStorage.getItem(COMPANY_SAME_OTP_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const saveSameOtpStore = (updaterOrNextStore) => {
    setSameOtpStore((prev) => {
      const nextStore =
        typeof updaterOrNextStore === 'function'
          ? updaterOrNextStore(prev)
          : { ...(prev || {}), ...(updaterOrNextStore || {}) };
      try {
        localStorage.setItem(COMPANY_SAME_OTP_STORAGE_KEY, JSON.stringify(nextStore));
      } catch {}
      return nextStore;
    });
  };

  // Audit Logs for Login OTP Verification & Rate Submission OTP Verification
  const [auditLogs, setAuditLogs] = useState(() => {
    try {
      const raw = localStorage.getItem(OTP_AUDIT_LOG_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const appendAuditLog = (entry) => {
    setAuditLogs((prev) => {
      const next = [{ id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...entry }, ...prev].slice(0, 100);
      try {
        localStorage.setItem(OTP_AUDIT_LOG_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Reference Number List Box State
  const [selectedTenderId, setSelectedTenderId] = useState('');
  const [refSyncTick, setRefSyncTick] = useState(0);

  // 1. Gmail ID & Showed Company Name State
  const [gmailInput, setGmailInput] = useState('');
  // Stage 1: Login Email OTP Verification State (replaces old Password field)
  const [loginOtpInput, setLoginOtpInput] = useState('');
  const [loginOtpSentNotice, setLoginOtpSentNotice] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [authError, setAuthError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  // Editable Lowest Price / Company Quoted Price map: { [itemId]: price }
  const [editedPrices, setEditedPrices] = useState({});

  // Stage 2: Email OTP Verification Modal State (Rate Submission Confirmation)
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpSuccessMsg, setOtpSuccessMsg] = useState('');
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load & Sync ONLY Active E-Tender Added Companies (Strict Eligibility Synchronization)
  const loadLinkedCompanies = async () => {
    try {
      const [masterList, mappedList] = await Promise.all([
        fetchMasterCompanies(''),
        fetchEtenderMappedCompanies('')
      ]);

      setMasterBillingCompanies(Array.isArray(masterList) ? masterList : []);

      // Strictly include ONLY companies that are currently active in the "E-Tender Added Companies List"
      const mergedByName = new Map();

      (Array.isArray(mappedList) ? mappedList : []).forEach((mc) => {
        if (!mc || mc.isActive === false || mc.status === 'Inactive') return;
        const normName = normalizeCompanyNameKey(mc.name || mc.companyName || '');
        if (!normName) return;

        const defaultDef = INITIAL_COMPANIES.find(
          (ic) => normalizeCompanyNameKey(ic.name) === normName
        );
        const code = mc.companyCode || mc.code || formatCompanyCode(mc.id);
        const autoEmail = `${normName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`;
        const primaryEmail = (mc.emailId || mc.email || defaultDef?.email || autoEmail).trim().toLowerCase();
        const existing = mergedByName.get(normName);

        const aliasEmails = Array.from(
          new Set([
            ...(existing?.aliasEmails || []),
            ...(defaultDef?.aliasEmails || []),
            primaryEmail,
            defaultDef?.email ? defaultDef.email.toLowerCase() : null
          ].filter(Boolean))
        );

        mergedByName.set(normName, {
          id: defaultDef?.id || mc.vendorId || `comp-${mc.id}`,
          masterId: mc.id,
          code,
          companyCode: code,
          name: mc.name || defaultDef?.name || normName,
          email: primaryEmail,
          aliasEmails,
          gstin: mc.gstNumber || mc.gstin || defaultDef?.gstin || '',
          phone: mc.phoneNumber || mc.phone || defaultDef?.phone || '',
          address: mc.address || defaultDef?.address || '',
          isActive: true,
          isEtenderActive: true
        });
      });

      const finalCompanies = Array.from(mergedByName.values());
      setCompanies(finalCompanies);

      // Check URL query parameters ?ref=... and ?email=...
      const params = new URLSearchParams(location.search);
      const queryEmail = params.get('email');
      if (queryEmail) {
        setGmailInput(queryEmail.trim().toLowerCase());
      }
      setRefSyncTick((t) => t + 1);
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
          const normList = parsed.map((t, i) => normalizeTenderRefRecord(t, i));
          setTenders(normList);
          const params = new URLSearchParams(location.search);
          const queryRef = params.get('ref');
          if (queryRef) {
            const matchedT = normList.find(
              (t) =>
                String(t.id) === String(queryRef) ||
                String(t.originalRefNo || '').trim() === String(queryRef).trim() ||
                String(t.tenderFileNo || '').trim() === String(queryRef).trim()
            );
            if (matchedT) {
              setSelectedTenderId(matchedT.id);
            }
          }
        }
      }
    } catch {}
    setRefSyncTick((t) => t + 1);
  };

  useEffect(() => {
    loadLinkedCompanies();
    loadTenders();

    const handleStorageChange = () => {
      loadLinkedCompanies();
      loadTenders();
    };
    window.addEventListener('storage', handleStorageChange);

    try {
      const channel = new BroadcastChannel('hospital_company_sync');
      channel.onmessage = () => {
        loadLinkedCompanies();
        loadTenders();
      };
      return () => {
        window.removeEventListener('storage', handleStorageChange);
        channel.close();
      };
    } catch {
      return () => window.removeEventListener('storage', handleStorageChange);
    }
  }, [location.search]);

  // Currently selected tender from Reference Number List Box (strictly null if none selected)
  const activeTender = useMemo(() => {
    if (!selectedTenderId) return null;
    return tenders.find((t) => String(t.id) === String(selectedTenderId)) || null;
  }, [tenders, selectedTenderId]);

  // Section 2: Tender Open Date, Tender Last Date & Rate Submission Last Date (1 day before Tender Last Date) in DD-MM-YYYY
  const tenderOpenDate = useMemo(() => {
    return toDashDateFormat(activeTender?.tenderOpenDate || activeTender?.tenderOpeningDate || '30-10-2026', '30-10-2026');
  }, [activeTender]);

  const tenderLastDate = useMemo(() => {
    return toDashDateFormat(activeTender?.tenderLastDate || activeTender?.tenderPeriodTo || '05-11-2026', '05-11-2026');
  }, [activeTender]);

  const rateSubmissionLastDate = useMemo(() => {
    const computed = computeRateSubmissionLastDate(tenderLastDate, '04-11-2026');
    return toDashDateFormat(activeTender?.rateSubmissionLastDate || computed, computed);
  }, [activeTender, tenderLastDate]);

  // Check if Rate Submission Last Date has ended (after 23:59:59 of Rate Submission Last Date)
  const isRateSubmissionExpired = useMemo(() => {
    const d = parseDdMmYyyy(rateSubmissionLastDate);
    if (!d) return false;
    const deadlineEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
    return nowTick > deadlineEnd.getTime();
  }, [rateSubmissionLastDate, nowTick]);

  const periodFrom = activeTender?.tenderPeriodFrom || tenderOpenDate.replace(/-/g, '/');
  const periodTo = activeTender?.tenderPeriodTo || tenderLastDate.replace(/-/g, '/');

  // Strict Per-Reference-Number Company Mapping:
  // Shows ONLY companies linked to the selected Reference Number in Company Management.
  const companiesForActiveRef = useMemo(() => {
    if (!activeTender) return [];
    const refNo = activeTender.originalRefNo || activeTender.tenderFileNo || '';
    if (!refNo) return [];
    const refInfo = getCompaniesForReferenceNumber(refNo, companies, activeTender.id);
    const refRawList = Array.isArray(refInfo.companies) ? refInfo.companies : [];
    if (refRawList.length === 0) return [];

    const mergedByName = new Map();
    refRawList.forEach((rc) => {
      if (!rc || rc.isActive === false || rc.status === 'Inactive') return;
      const normName = normalizeCompanyNameKey(rc.name || rc.companyName || '');
      if (!normName) return;

      const matchedGlobal = companies.find((c) => normalizeCompanyNameKey(c.name) === normName);
      const matchedMaster = masterBillingCompanies.find(
        (mc) => normalizeCompanyNameKey(mc.name || mc.companyName || '') === normName
      );
      const defaultDef = INITIAL_COMPANIES.find(
        (ic) => normalizeCompanyNameKey(ic.name) === normName
      );

      const masterId = rc.id ?? rc.companyId ?? matchedGlobal?.masterId ?? matchedMaster?.id;
      const code =
        rc.companyCode ||
        rc.code ||
        matchedGlobal?.code ||
        matchedMaster?.companyCode ||
        formatCompanyCode(masterId);
      const autoEmail = `${normName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`;
      const primaryEmail = (
        rc.emailId ||
        rc.email ||
        matchedGlobal?.email ||
        matchedMaster?.emailId ||
        matchedMaster?.email ||
        defaultDef?.email ||
        autoEmail
      )
        .trim()
        .toLowerCase();

      const aliasEmails = Array.from(
        new Set(
          [
            ...(matchedGlobal?.aliasEmails || []),
            ...(defaultDef?.aliasEmails || []),
            primaryEmail,
            rc.email ? String(rc.email).toLowerCase() : null,
            rc.emailId ? String(rc.emailId).toLowerCase() : null,
            defaultDef?.email ? defaultDef.email.toLowerCase() : null
          ].filter(Boolean)
        )
      );

      if (!mergedByName.has(normName)) {
        mergedByName.set(normName, {
          id: defaultDef?.id || matchedGlobal?.id || rc.vendorId || `comp-${masterId}`,
          masterId,
          code,
          companyCode: code,
          name: rc.name || matchedGlobal?.name || defaultDef?.name || normName,
          email: primaryEmail,
          aliasEmails,
          gstin: rc.gstNumber || rc.gstin || matchedGlobal?.gstin || matchedMaster?.gstNumber || defaultDef?.gstin || '',
          phone: rc.phoneNumber || rc.phone || matchedGlobal?.phone || matchedMaster?.phoneNumber || defaultDef?.phone || '',
          address: rc.address || matchedGlobal?.address || matchedMaster?.address || defaultDef?.address || '',
          isActive: true,
          isEtenderActive: true
        });
      }
    });

    return Array.from(mergedByName.values());
  }, [companies, masterBillingCompanies, activeTender, refSyncTick]);

  // Filtered Companies for Company List Filter (scoped strictly to companiesForActiveRef)
  const filteredCompanies = useMemo(() => {
    const q = (companyFilterQuery || '').trim().toLowerCase();
    if (!q) return companiesForActiveRef;
    return companiesForActiveRef.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.aliasEmails || []).some((em) => em.toLowerCase().includes(q)) ||
        (c.gstin || '').toLowerCase().includes(q)
    );
  }, [companiesForActiveRef, companyFilterQuery]);

  // 1. Match Company strictly from companiesForActiveRef (ONLY companies linked to the selected Reference Number!)
  const matchedCompany = useMemo(() => {
    if (!activeTender) return null;
    const q = (gmailInput || '').trim().toLowerCase();
    if (!q) return null;
    return (
      companiesForActiveRef.find((c) => (c.email || '').toLowerCase() === q) ||
      companiesForActiveRef.find((c) => (c.aliasEmails || []).some((em) => em.toLowerCase() === q)) ||
      companiesForActiveRef.find((c) => (c.code || '').toLowerCase() === q) ||
      companiesForActiveRef.find((c) => (c.name || '').toLowerCase() === q) ||
      companiesForActiveRef.find((c) => (c.email || '').toLowerCase().startsWith(q)) ||
      companiesForActiveRef.find((c) => (c.name || '').toLowerCase().includes(q)) ||
      null
    );
  }, [activeTender, companiesForActiveRef, gmailInput]);

  // Current company's quotation & draft record for the active tender
  const draftKey = useMemo(() => {
    if (!activeTender || !matchedCompany) return '';
    return `${activeTender.id}__${matchedCompany.id}`;
  }, [activeTender, matchedCompany]);

  const currentCompanyQuote = useMemo(() => {
    if (!activeTender || !matchedCompany) return null;
    return (
      (activeTender.quotations || []).find(
        (q) =>
          String(q.companyId) === String(matchedCompany.id) ||
          normalizeCompanyNameKey(q.companyName) === normalizeCompanyNameKey(matchedCompany.name) ||
          (q.email && matchedCompany.email && q.email.toLowerCase() === matchedCompany.email.toLowerCase()) ||
          (q.email && (matchedCompany.aliasEmails || []).includes(q.email.toLowerCase()))
      ) || null
    );
  }, [activeTender, matchedCompany]);

  const currentDraftRecord = useMemo(() => {
    if (!draftKey) return null;
    return vendorDrafts[draftKey] || null;
  }, [vendorDrafts, draftKey]);

  const currentSameOtpEntry = useMemo(() => {
    if (!draftKey) return null;
    return sameOtpStore[draftKey] || null;
  }, [sameOtpStore, draftKey]);

  // Dispatch Email OTP to Registered Email via Vercel Serverless SMTP API (with Backend fallback).
  // Server generates the 6-digit OTP, emails it, and returns ONLY { salt, otpHash, expiresAt } (5-min expiry, no plaintext OTP, bound to companyId + email).
  const dispatchOtpToRegisteredEmail = async (registeredEmail, companyName, tenderRefNo, stage, companyId = 'global') => {
    if (!registeredEmail) return null;
    const payload = JSON.stringify({
      companyId,
      company_id: companyId,
      registeredEmail,
      companyName,
      tenderReferenceNo: tenderRefNo,
      stage
    });
    const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
    try {
      const res = await fetch('/api/send-vendor-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && data.sent && data.otpHash && data.salt) {
          return {
            otpHash: data.otpHash,
            salt: data.salt,
            expiresAt: Number(data.expiresAt) || Date.now() + EMAIL_OTP_EXPIRY_MS
          };
        }
      }
    } catch {}
    try {
      const res2 = await fetch(`${apiBase}/api/tenders/etender/send-vendor-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      });
      if (res2.ok) {
        const data2 = await res2.json().catch(() => null);
        if (data2 && data2.otpHash && data2.salt) {
          return {
            otpHash: data2.otpHash,
            salt: data2.salt,
            expiresAt: Number(data2.expiresAt) || Date.now() + EMAIL_OTP_EXPIRY_MS
          };
        }
      }
    } catch {}
    return null;
  };

  // Stage 1: Automatically send Login OTP to Registered Email when Company is selected
  useEffect(() => {
    setAuthError('');
    setLoginOtpInput('');
    setIsUnlocked(false);

    if (!selectedTenderId || !activeTender || !matchedCompany || !draftKey) {
      setLoginOtpSentNotice('');
      return;
    }

    let cancelled = false;
    const nowStr = formatBritishDateTime(new Date());
    const fallbackExpiresAtMs = Date.now() + EMAIL_OTP_EXPIRY_MS; // 5 minutes validity

    dispatchOtpToRegisteredEmail(
      matchedCompany.email,
      matchedCompany.name,
      activeTender.originalRefNo || activeTender.tenderFileNo,
      'LOGIN_OTP',
      matchedCompany.id
    ).then((otpMeta) => {
      if (cancelled) return;
      saveSameOtpStore((prevStore) => {
        const nextOtpEntry = {
          ...(prevStore?.[draftKey] || {}),
          company_id: matchedCompany.id,
          company_name: matchedCompany.name,
          registered_email: matchedCompany.email,
          tender_id: activeTender.id,
          tender_reference_no: activeTender.originalRefNo || activeTender.tenderFileNo,
          otp_hash: otpMeta?.otpHash || '',
          otp_salt: otpMeta?.salt || '',
          login_otp_sent_at: nowStr,
          login_otp_expires_at: otpMeta?.expiresAt || fallbackExpiresAtMs,
          login_otp_used: false,
          login_otp_verified: false,
          login_otp_verified_at: null
        };
        delete nextOtpEntry.otp_code;
        return {
          ...(prevStore || {}),
          [draftKey]: nextOtpEntry
        };
      });
    });

    setLoginOtpSentNotice(`📧 6-Digit Login OTP sent to Registered Email ID: ${matchedCompany.email} (Valid for 5 minutes)`);
    return () => {
      cancelled = true;
    };
  }, [selectedTenderId, activeTender?.id, matchedCompany?.id]);

  // Is Stage 2 OTP verified (Final Rate Submitted)?
  const isRateSubmittedVerified = useMemo(() => {
    if (
      currentDraftRecord?.otp_verification_status === 'Verified' ||
      currentDraftRecord?.submission_status === 'OTP VERIFIED – RATE SUBMITTED' ||
      currentDraftRecord?.submission_status === 'SUBMITTED – VERIFIED'
    ) {
      return true;
    }
    if (
      currentCompanyQuote?.otpVerificationStatus === 'Verified' ||
      currentCompanyQuote?.participationStatus === 'OTP_VERIFIED' ||
      currentCompanyQuote?.submissionStatus === 'OTP VERIFIED – RATE SUBMITTED' ||
      currentCompanyQuote?.submissionStatus === 'SUBMITTED – VERIFIED'
    ) {
      return true;
    }
    return false;
  }, [currentDraftRecord, currentCompanyQuote]);

  // Rate Table Lock: Locked immediately once "Save & Lock & OTP" is clicked (even in Draft Pending OTP state) OR when verified OR when submission deadline passed!
  const isRateTableLocked = useMemo(() => {
    if (isRateSubmissionExpired) return true;
    if (isRateSubmittedVerified) return true;
    if (currentDraftRecord?.locked_status || currentDraftRecord?.lockedStatus) return true;
    if (currentCompanyQuote?.lockedStatus) return true;
    return false;
  }, [isRateSubmissionExpired, isRateSubmittedVerified, currentDraftRecord, currentCompanyQuote]);

  const currentQuotationStatusText = useMemo(() => {
    if (isRateSubmittedVerified) return 'OTP VERIFIED – RATE SUBMITTED';
    if (
      currentDraftRecord?.otp_verification_status === 'Pending' ||
      currentCompanyQuote?.otpVerificationStatus === 'Pending' ||
      currentCompanyQuote?.submissionStatus === 'SAVED – OTP VERIFICATION PENDING'
    ) {
      return 'SAVED – OTP VERIFICATION PENDING';
    }
    return 'DRAFT (NOT SUBMITTED)';
  }, [isRateSubmittedVerified, currentDraftRecord, currentCompanyQuote]);

  // Initialize editable prices strictly for the selected Reference Number (activeTender) so requirements never mix
  useEffect(() => {
    if (!activeTender || !Array.isArray(activeTender.items)) {
      setEditedPrices({});
      return;
    }
    const nextPrices = {};

    activeTender.items.forEach((it) => {
      // Calculate lowest price across OTP-VERIFIED quotations only for THIS Reference Number (Section 4 & 5)
      const allVerifiedRates = (activeTender.quotations || [])
        .filter(
          (q) =>
            (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
            q.quotationRateVisibility !== 'Locked'
        )
        .map((q) => Number(q.rates?.[it.id]))
        .filter((v) => !isNaN(v) && v > 0);
      const minVerified = allVerifiedRates.length > 0 ? Math.min(...allVerifiedRates) : null;

      // Priority: 1. Vendor's saved draft rate -> 2. Vendor's verified rate -> 3. Draft rate on quote -> 4. Item lowestRate / TNMSC rate
      const draftRate = currentDraftRecord?.draftRates?.[it.id];
      const quoteDraftRate = currentCompanyQuote?.draftRates?.[it.id];
      const verifiedRate = currentCompanyQuote?.rates?.[it.id];

      const displayVal =
        draftRate !== undefined && draftRate !== ''
          ? draftRate
          : quoteDraftRate !== undefined && quoteDraftRate !== ''
          ? quoteDraftRate
          : verifiedRate !== undefined && verifiedRate !== ''
          ? verifiedRate
          : it.lowestRate ?? minVerified ?? it.tnmscRate ?? '';
      nextPrices[it.id] = displayVal;
    });
    setEditedPrices(nextPrices);
  }, [activeTender, matchedCompany, currentDraftRecord, currentCompanyQuote]);

  // Stage 1: Resend Login OTP (Generates a new 6-digit OTP on the server with 5-minute validity)
  const handleResendLoginOtp = async () => {
    setAuthError('');
    if (!selectedTenderId || !activeTender || !matchedCompany || !draftKey) {
      setAuthError('Please select a Requirement Reference Number and Company first.');
      return;
    }
    const nowStr = formatBritishDateTime(new Date());
    const fallbackExpiresAtMs = Date.now() + EMAIL_OTP_EXPIRY_MS;

    const otpMeta = await dispatchOtpToRegisteredEmail(
      matchedCompany.email,
      matchedCompany.name,
      activeTender.originalRefNo || activeTender.tenderFileNo,
      'LOGIN_OTP',
      matchedCompany.id
    );

    const nextOtpEntry = {
      ...(currentSameOtpEntry || {}),
      company_id: matchedCompany.id,
      company_name: matchedCompany.name,
      registered_email: matchedCompany.email,
      tender_id: activeTender.id,
      tender_reference_no: activeTender.originalRefNo || activeTender.tenderFileNo,
      otp_hash: otpMeta?.otpHash || '',
      otp_salt: otpMeta?.salt || '',
      login_otp_sent_at: nowStr,
      login_otp_expires_at: otpMeta?.expiresAt || fallbackExpiresAtMs,
      login_otp_used: false,
      login_otp_verified: false
    };
    delete nextOtpEntry.otp_code;
    saveSameOtpStore({
      ...sameOtpStore,
      [draftKey]: nextOtpEntry
    });

    setLoginOtpInput('');
    setIsUnlocked(false);
    setLoginOtpSentNotice(`🔄 6-Digit Login OTP resent to Registered Email ID: ${matchedCompany.email} (Valid for 5 minutes)`);
  };

  // Stage 1: Verify Login OTP & Open Rate Table (5-min expiry, Single-Use, Salted SHA-256 Hash check)
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!selectedTenderId || !activeTender) {
      setIsUnlocked(false);
      setAuthError('Please Select a Requirement Reference Number from the Reference Number List Box.');
      return;
    }
    if (!gmailInput.trim() || !matchedCompany) {
      setIsUnlocked(false);
      setAuthError('1. Please select a valid Company from the E-Tender Added Companies list.');
      return;
    }

    const enteredCode = String(loginOtpInput || '').trim();
    if (!enteredCode || enteredCode.length !== 6) {
      setIsUnlocked(false);
      setAuthError('2. Please enter the 6-digit Login OTP sent to the Registered Email ID.');
      return;
    }

    if (currentSameOtpEntry?.login_otp_used) {
      setIsUnlocked(false);
      setAuthError('⚠️ This 6-digit OTP has already been used once (One-Time Use only). Please click "Resend OTP" to get a new 6-digit OTP.');
      return;
    }

    const expiresAt = Number(currentSameOtpEntry?.login_otp_expires_at || 0);
    if (!expiresAt || Date.now() > expiresAt) {
      setIsUnlocked(false);
      setAuthError('⏰ Login OTP has expired (5-minute validity limit)! Please click "Resend OTP".');
      return;
    }

    const storedHash = currentSameOtpEntry?.otp_hash || '';
    const storedSalt = currentSameOtpEntry?.otp_salt || '';
    if (!storedHash || !storedSalt) {
      setIsUnlocked(false);
      setAuthError('⚠️ Please click "Resend OTP" to receive a 6-digit OTP in your Registered Email inbox.');
      return;
    }

    const computedHash = await computeEmailOtpSha256Browser(
      enteredCode,
      storedSalt,
      matchedCompany.email,
      expiresAt,
      matchedCompany.id
    );

    if (!computedHash || computedHash !== storedHash) {
      setIsUnlocked(false);
      setAuthError('❌ Invalid Login OTP! Please open your email inbox and enter the valid 6-digit OTP.');
      return;
    }

    // Stage 1 Login OTP Verified (mark single-use OTP as used and mark email as verified)!
    const verifiedAtStr = formatBritishDateTime(new Date());
    markEtenderEmailVerified(matchedCompany.email, matchedCompany.id);
    const updatedEntry = {
      ...(currentSameOtpEntry || {}),
      login_otp_used: true,
      login_otp_verified: true,
      login_otp_verified_at: verifiedAtStr
    };
    delete updatedEntry.otp_code;
    saveSameOtpStore({
      ...sameOtpStore,
      [draftKey]: updatedEntry
    });

    appendAuditLog({
      event: 'STAGE_1_LOGIN_OTP_VERIFIED',
      companyId: matchedCompany.id,
      companyName: matchedCompany.name,
      registeredEmail: matchedCompany.email,
      tenderRefNo: activeTender.originalRefNo || activeTender.tenderFileNo,
      timestamp: verifiedAtStr,
      status: 'Login OTP Verified – Rate Table Opened'
    });

    setIsUnlocked(true);
  };

  // Stage 2: Save & Lock & OTP Button Click -> Save Draft + Lock Rate Table + Send 6-Digit OTP (5-Min Expiry) + Open Verification Popup
  const handleSaveAndLockAndSendOtp = async () => {
    if (!activeTender || !matchedCompany) return;

    // Deadline Validation: Block Rate Submission after Rate Submission Last Date
    if (isRateSubmissionExpired) {
      setAuthError(
        `⛔ Rate Submission Closed! Rate Submission Last Date (${rateSubmissionLastDate}) has expired. Rate submission is not allowed after the deadline.`
      );
      return;
    }

    if (isRateSubmittedVerified) {
      setSaveMessage(`🔒 Rate Table is already verified & submitted (OTP VERIFIED – RATE SUBMITTED) for ${matchedCompany.name}.`);
      setTimeout(() => setSaveMessage(''), 4500);
      return;
    }

    // If already saved & locked in Draft state (awaiting Stage 2 OTP), send a new 6-digit OTP (5-min expiry) and open the verification window
    if (isRateTableLocked && currentDraftRecord?.otp_verification_status === 'Pending') {
      const nowStr = formatBritishDateTime(new Date());
      const otpMeta = await dispatchOtpToRegisteredEmail(
        matchedCompany.email,
        matchedCompany.name,
        activeTender.originalRefNo || activeTender.tenderFileNo,
        'RATE_SUBMISSION_OTP',
        matchedCompany.id
      );
      const updatedDraft = {
        ...currentDraftRecord,
        otp_hash: otpMeta?.otpHash || '',
        otp_salt: otpMeta?.salt || '',
        otp_expires_at: otpMeta?.expiresAt || Date.now() + EMAIL_OTP_EXPIRY_MS,
        otp_used: false,
        otp_attempts: 0,
        locked_status: true,
        lockedStatus: true,
        saved_at: currentDraftRecord.saved_at || nowStr
      };
      delete updatedDraft.otp_code;
      saveVendorDrafts({
        ...vendorDrafts,
        [draftKey]: updatedDraft
      });
      setEnteredOtp('');
      setOtpError('');
      setOtpSuccessMsg(`📧 6-Digit OTP sent to Registered Email ID: ${matchedCompany.email} (Valid for 5 minutes)`);
      setOtpModalOpen(true);
      return;
    }

    const cleanRates = {};
    Object.entries(editedPrices).forEach(([itemId, val]) => {
      const num = parseFloat(val);
      if (!isNaN(num) && num > 0) {
        cleanRates[itemId] = num;
      }
    });

    if (Object.keys(cleanRates).length === 0) {
      setAuthError('Please enter valid rates (> 0) in the Rate Table before clicking Save & Lock & OTP.');
      return;
    }

    const savedAtStr = formatBritishDateTime(new Date());
    const otpMeta = await dispatchOtpToRegisteredEmail(
      matchedCompany.email,
      matchedCompany.name,
      activeTender.originalRefNo || activeTender.tenderFileNo,
      'RATE_SUBMISSION_OTP',
      matchedCompany.id
    );
    const expiresAtMs = otpMeta?.expiresAt || Date.now() + EMAIL_OTP_EXPIRY_MS; // 5 minutes validity

    // 1. Save Draft in Vendor Drafts store AND immediately lock Rate Table (locked_status: true) — store ONLY salted SHA-256 hash
    const draftPayload = {
      company_id: matchedCompany.id,
      company_name: matchedCompany.name,
      registered_email: matchedCompany.email,
      tender_id: activeTender.id,
      tender_reference_no: activeTender.originalRefNo || activeTender.tenderFileNo,
      quotation_period: `From ${periodFrom} To ${periodTo}`,
      period_from: periodFrom,
      period_to: periodTo,
      tender_open_date: tenderOpenDate,
      tender_last_date: tenderLastDate,
      rate_submission_last_date: rateSubmissionLastDate,
      rate_table_data: cleanRates,
      draftRates: cleanRates,
      saved_at: savedAtStr,
      otp_hash: otpMeta?.otpHash || '',
      otp_salt: otpMeta?.salt || '',
      otp_expires_at: expiresAtMs,
      otp_used: false,
      otp_attempts: 0,
      max_attempts: 5,
      otp_verification_status: 'Pending',
      otp_verified_at: null,
      submission_status: 'SAVED – OTP VERIFICATION PENDING',
      submitted_at: null,
      locked_status: true,
      lockedStatus: true
    };

    const nextDrafts = {
      ...vendorDrafts,
      [draftKey]: draftPayload
    };
    saveVendorDrafts(nextDrafts);

    const updatedSameEntry = {
      ...(currentSameOtpEntry || {}),
      otp_hash: otpMeta?.otpHash || '',
      otp_salt: otpMeta?.salt || '',
      rate_otp_sent_at: savedAtStr
    };
    delete updatedSameEntry.otp_code;
    saveSameOtpStore({
      ...sameOtpStore,
      [draftKey]: updatedSameEntry
    });

    // 2. Update confidential vault without exposing rates or plaintext OTP
    try {
      const quarterKey = activeTender.quarterPeriod || 'Quarter 4';
      const vaultKey = `${activeTender.id}__${quarterKey}__${matchedCompany.id}`;
      const existingVaultRaw = localStorage.getItem(CONFIDENTIAL_VAULT_STORAGE_KEY);
      const existingVault = existingVaultRaw ? JSON.parse(existingVaultRaw) : {};
      const encodedEntry = btoa(
        unescape(
          encodeURIComponent(
            JSON.stringify({
              rates: cleanRates,
              otpHash: otpMeta?.otpHash || '',
              generatedAt: savedAtStr
            })
          )
        )
      );
      existingVault[vaultKey] = encodedEntry;
      localStorage.setItem(CONFIDENTIAL_VAULT_STORAGE_KEY, JSON.stringify(existingVault));
    } catch {}

    // 3. Update tender quotation entry to DRAFT / OTP VERIFICATION PENDING with lockedStatus: true & rates: {} (excluded from Comparative Statement until OTP verified)
    const updatedTenders = tenders.map((t) => {
      if (String(t.id) !== String(activeTender.id)) return t;
      const existingQuotes = Array.isArray(t.quotations) ? [...t.quotations] : [];
      const qIndex = existingQuotes.findIndex(
        (q) =>
          String(q.companyId) === String(matchedCompany.id) ||
          normalizeCompanyNameKey(q.companyName) === normalizeCompanyNameKey(matchedCompany.name) ||
          (q.email && matchedCompany.email && q.email.toLowerCase() === matchedCompany.email.toLowerCase())
      );

      const pendingQuoteObj = {
        ...(qIndex !== -1 ? existingQuotes[qIndex] : {}),
        companyId: matchedCompany.id,
        companyName: matchedCompany.name,
        email: matchedCompany.email,
        tenderReferenceNo: t.originalRefNo || t.tenderFileNo,
        quotationPeriod: `From ${periodFrom} To ${periodTo}`,
        quarterPeriod: t.quarterPeriod || 'Quarter 4',
        isSubmitted: false,
        quotationReceivedStatus: 'Pending OTP Verification',
        rateTableSaveStatus: 'SAVED',
        savedAt: savedAtStr,
        otpDispatchStatus: 'Sent',
        otpVerificationStatus: 'Pending',
        participationStatus: 'PENDING_OTP',
        submissionStatus: 'SAVED – OTP VERIFICATION PENDING',
        quotationStatus: 'SAVED – OTP VERIFICATION PENDING',
        quotationRateVisibility: 'Locked',
        lockedStatus: true,
        draftRates: cleanRates,
        // CRITICAL: Keep `rates` empty until Stage 2 OTP is verified!
        rates: {}
      };

      if (qIndex !== -1) {
        existingQuotes[qIndex] = pendingQuoteObj;
      } else {
        existingQuotes.push(pendingQuoteObj);
      }

      // Recompute lowestRate ONLY among Verified companies (excluding this Pending company!)
      const updatedItems = (t.items || []).map((it) => {
        const verifiedQuotes = existingQuotes
          .filter(
            (q) =>
              (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
              q.quotationRateVisibility === 'Available'
          )
          .map((q) => ({ rate: Number(q.rates?.[it.id]), name: q.companyName }))
          .filter((q) => !isNaN(q.rate) && q.rate > 0);

        if (verifiedQuotes.length > 0) {
          verifiedQuotes.sort((a, b) => a.rate - b.rate);
          return {
            ...it,
            lowestRate: verifiedQuotes[0].rate,
            lowestCompany: verifiedQuotes[0].name
          };
        }
        return it;
      });

      const activeQ = t.quarterPeriod || 'Quarter 4';
      const nextQuotationsByQuarter = {
        ...(t.quotationsByQuarter || {}),
        [activeQ]: existingQuotes
      };

      return {
        ...t,
        tenderPeriodFrom: periodFrom,
        tenderPeriodTo: periodTo,
        quotations: existingQuotes,
        quotationsByQuarter: nextQuotationsByQuarter,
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

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/submit-quotation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: activeTender.quarterPeriod || 'Quarter 4',
        companyId: matchedCompany.id,
        companyName: matchedCompany.name,
        registeredEmail: matchedCompany.email,
        rates: cleanRates
      })
    }).catch(() => {});

    appendAuditLog({
      event: 'RATE_SAVED_LOCKED_DRAFT_OTP_SENT',
      companyId: matchedCompany.id,
      companyName: matchedCompany.name,
      registeredEmail: matchedCompany.email,
      tenderRefNo: activeTender.originalRefNo || activeTender.tenderFileNo,
      timestamp: savedAtStr,
      status: 'SAVED – OTP VERIFICATION PENDING (Rate Table Locked)'
    });

    // Open Email OTP Verification Popup
    setEnteredOtp('');
    setOtpError('');
    setOtpSuccessMsg(`📧 6-Digit OTP has been sent to Registered Email ID: ${matchedCompany.email} (Valid for 5 minutes)`);
    setOtpModalOpen(true);
    setSaveMessage(
      `📝 Rate Table saved in Draft Status & Locked (SAVED – OTP VERIFICATION PENDING). Verify Email OTP to complete Rate Submission.`
    );
  };

  // Stage 2: Resend OTP (Generates a new 6-Digit OTP on the server with 5-minute validity)
  const handleResendOtp = async () => {
    if (!currentDraftRecord || !matchedCompany) return;
    const nowStr = formatBritishDateTime(new Date());
    const otpMeta = await dispatchOtpToRegisteredEmail(
      matchedCompany.email,
      matchedCompany.name,
      activeTender?.originalRefNo || activeTender?.tenderFileNo || 'E-Tender',
      'RESEND_OTP',
      matchedCompany.id
    );
    const nextRecord = {
      ...currentDraftRecord,
      otp_hash: otpMeta?.otpHash || '',
      otp_salt: otpMeta?.salt || '',
      otp_expires_at: otpMeta?.expiresAt || Date.now() + EMAIL_OTP_EXPIRY_MS,
      otp_used: false,
      otp_attempts: 0,
      saved_at: nowStr
    };
    delete nextRecord.otp_code;
    saveVendorDrafts({
      ...vendorDrafts,
      [draftKey]: nextRecord
    });
    setEnteredOtp('');
    setOtpError('');
    setOtpSuccessMsg(`🔄 6-Digit OTP resent to Registered Email ID: ${matchedCompany.email} (Valid for 5 minutes)!`);
  };

  // Stage 2: Verify OTP -> Confirm Rate Submission (Status: OTP VERIFIED – RATE SUBMITTED) & Disclose to Comparative Statement
  const handleVerifyOtpSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setOtpError('');
    setOtpSuccessMsg('');

    if (!activeTender || !matchedCompany || !currentDraftRecord) {
      setOtpError('No pending draft found for verification. Please click Save & Lock & OTP first.');
      return;
    }

    if (isRateSubmissionExpired) {
      setOtpError(`⛔ Rate Submission Last Date (${rateSubmissionLastDate}) has passed. Rate submission is no longer allowed.`);
      return;
    }

    const trimmedOtp = String(enteredOtp || '').trim();
    if (!trimmedOtp || trimmedOtp.length !== 6) {
      setOtpError('Please enter the 6-digit OTP sent to your registered Email ID.');
      return;
    }

    if (currentDraftRecord.otp_used) {
      setOtpError('⚠️ This 6-digit OTP has already been used once (One-Time Use only). Please click "Resend OTP".');
      return;
    }

    // Check attempt limit
    const attemptsUsed = Number(currentDraftRecord.otp_attempts || 0);
    const maxAttempts = Number(currentDraftRecord.max_attempts || 5);
    if (attemptsUsed >= maxAttempts) {
      setOtpError('Maximum OTP retry attempts (5) exceeded. Please click "Resend OTP" to resend your OTP.');
      return;
    }

    // Check 5-minute expiry time
    const expiresAt = Number(currentDraftRecord.otp_expires_at || 0);
    if (!expiresAt || Date.now() > expiresAt) {
      setOtpError('⏰ OTP has expired (5-minute validity limit)! Quotation remains in DRAFT / OTP PENDING state. Please click "Resend OTP".');
      return;
    }

    const storedHash = currentDraftRecord.otp_hash || '';
    const storedSalt = currentDraftRecord.otp_salt || '';
    const computedHash = await computeEmailOtpSha256Browser(
      trimmedOtp,
      storedSalt,
      matchedCompany.email,
      expiresAt,
      matchedCompany.id
    );

    // Validate OTP match against the salted SHA-256 hash
    if (!storedHash || !computedHash || computedHash !== storedHash) {
      const nextAttempts = attemptsUsed + 1;
      saveVendorDrafts({
        ...vendorDrafts,
        [draftKey]: {
          ...currentDraftRecord,
          otp_attempts: nextAttempts
        }
      });
      setOtpError(
        `❌ Invalid OTP! Quotation remains in DRAFT / OTP PENDING state and will NOT appear in Comparative Statement. (Attempts used: ${nextAttempts}/${maxAttempts})`
      );
      return;
    }

    // OTP IS VALID! Mark single-use OTP as used, mark email as Verified, and complete Official Quotation Submission
    const verifiedAtStr = formatBritishDateTime(new Date());
    const verifiedRates = currentDraftRecord.rate_table_data || currentDraftRecord.draftRates || {};
    markEtenderEmailVerified(matchedCompany.email, matchedCompany.id);

    const verifiedDraftRecord = {
      ...currentDraftRecord,
      otp_used: true,
      otp_verification_status: 'Verified',
      otp_verified_at: verifiedAtStr,
      submission_status: 'OTP VERIFIED – RATE SUBMITTED',
      submitted_at: verifiedAtStr,
      locked_status: true,
      lockedStatus: true
    };
    delete verifiedDraftRecord.otp_code;
    saveVendorDrafts({
      ...vendorDrafts,
      [draftKey]: verifiedDraftRecord
    });

    const updatedTenders = tenders.map((t) => {
      if (String(t.id) !== String(activeTender.id)) return t;

      const existingQuotes = Array.isArray(t.quotations) ? [...t.quotations] : [];
      const qIndex = existingQuotes.findIndex(
        (q) =>
          String(q.companyId) === String(matchedCompany.id) ||
          normalizeCompanyNameKey(q.companyName) === normalizeCompanyNameKey(matchedCompany.name) ||
          (q.email && matchedCompany.email && q.email.toLowerCase() === matchedCompany.email.toLowerCase())
      );

      const verifiedQuoteObj = {
        ...(qIndex !== -1 ? existingQuotes[qIndex] : {}),
        companyId: matchedCompany.id,
        companyName: matchedCompany.name,
        email: matchedCompany.email,
        tenderReferenceNo: t.originalRefNo || t.tenderFileNo,
        quotationPeriod: `From ${periodFrom} To ${periodTo}`,
        quarterPeriod: t.quarterPeriod || 'Quarter 4',
        quotationNo: (qIndex !== -1 && existingQuotes[qIndex].quotationNo) || `Q-${Math.floor(100 + Math.random() * 900)}`,
        gstPercent: 18,
        rateTableSaveStatus: 'SAVED',
        savedAt: currentDraftRecord.saved_at || verifiedAtStr,
        isSubmitted: true,
        quotationReceivedStatus: 'Received',
        otpDispatchStatus: 'Sent',
        otpVerificationStatus: 'Verified',
        otpVerifiedAt: verifiedAtStr,
        participationStatus: 'OTP_VERIFIED',
        submissionStatus: 'OTP VERIFIED – RATE SUBMITTED',
        quotationStatus: 'OTP VERIFIED – RATE SUBMITTED',
        submittedAt: verifiedAtStr,
        quotationRateVisibility: 'Available',
        lockedStatus: true,
        draftRates: verifiedRates,
        rates: verifiedRates
      };

      if (qIndex !== -1) {
        existingQuotes[qIndex] = verifiedQuoteObj;
      } else {
        existingQuotes.push(verifiedQuoteObj);
      }

      // Recompute Lowest Rate (L1) ONLY among OTP-VERIFIED companies
      const updatedItems = (t.items || []).map((it) => {
        const validVerifiedQuotes = existingQuotes
          .filter(
            (q) =>
              (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
              (q.isSubmitted || q.quotationReceivedStatus === 'Received') &&
              q.quotationRateVisibility === 'Available'
          )
          .map((q) => ({ rate: Number(q.rates?.[it.id]), name: q.companyName }))
          .filter((q) => !isNaN(q.rate) && q.rate > 0);

        if (validVerifiedQuotes.length > 0) {
          validVerifiedQuotes.sort((a, b) => a.rate - b.rate);
          const minR = validVerifiedQuotes[0].rate;
          const winners = validVerifiedQuotes.filter((vq) => vq.rate === minR).map((vq) => vq.name);
          return {
            ...it,
            lowestRate: minR,
            lowestCompany: winners.length > 1 ? `TIE: ${winners.join(' & ')}` : winners[0],
            isTie: winners.length > 1
          };
        }
        return it;
      });

      const activeQ = t.quarterPeriod || 'Quarter 4';
      const nextQuotationsByQuarter = {
        ...(t.quotationsByQuarter || {}),
        [activeQ]: existingQuotes
      };

      return {
        ...t,
        tenderPeriodFrom: periodFrom,
        tenderPeriodTo: periodTo,
        quotations: existingQuotes,
        quotationsByQuarter: nextQuotationsByQuarter,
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

    appendAuditLog({
      event: 'STAGE_2_RATE_SUBMISSION_OTP_VERIFIED',
      companyId: matchedCompany.id,
      companyName: matchedCompany.name,
      registeredEmail: matchedCompany.email,
      tenderRefNo: activeTender.originalRefNo || activeTender.tenderFileNo,
      timestamp: verifiedAtStr,
      status: 'OTP VERIFIED – RATE SUBMITTED (Included in Comparative Statement)'
    });

    setOtpModalOpen(false);
    setSaveMessage(
      `✅ OTP Verified Successfully! Status: OTP VERIFIED – RATE SUBMITTED (${verifiedAtStr}). Rate Table is LOCKED and now displayed in Comparative Statement.`
    );
  };

  // Excel Download Handler for Rate Table
  const handleDownloadRateTableExcel = () => {
    if (!activeTender || !matchedCompany) return;
    const refNo = activeTender.originalRefNo || activeTender.tenderFileNo || 'E-Tender';
    const headerInfo = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM – VENDOR QUOTATION RATE TABLE'],
      ['Company Name', matchedCompany.name, 'Company Code', matchedCompany.code],
      ['Registered Email ID', matchedCompany.email, 'GSTIN', matchedCompany.gstin || '—'],
      ['Tender Reference Number', refNo, 'Tender Open Date', tenderOpenDate],
      ['Tender Last Date', tenderLastDate, 'Rate Submission Last Date', rateSubmissionLastDate],
      ['Quotation Status', currentQuotationStatusText, 'Locked Status', isRateTableLocked ? 'LOCKED' : 'UNLOCKED / DRAFT'],
      []
    ];
    const tableHeaders = ['Sl.No', 'Name of Items', 'Unit', 'Quoted Lowest Price (₹)', 'Quotation Status'];
    const rows = (activeTender.items || []).map((item, idx) => [
      idx + 1,
      item.itemName,
      item.unit || 'Nos',
      editedPrices[item.id] !== undefined && editedPrices[item.id] !== '' ? Number(editedPrices[item.id]) : '',
      currentQuotationStatusText
    ]);

    const ws = XLSX.utils.aoa_to_sheet([...headerInfo, tableHeaders, ...rows]);
    ws['!cols'] = [{ wch: 10 }, { wch: 44 }, { wch: 15 }, { wch: 24 }, { wch: 32 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Vendor_Rate_Table');
    const safeComp = String(matchedCompany.code || matchedCompany.name || 'Vendor').replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `Rate_Table_${safeComp}_${activeTender.refCode || '126'}.xlsx`);
  };

  const remainingSeconds = useMemo(() => {
    if (!currentDraftRecord?.otp_expires_at) return 0;
    return Math.max(0, Math.floor((Number(currentDraftRecord.otp_expires_at) - nowTick) / 1000));
  }, [currentDraftRecord, nowTick]);

  const loginOtpRemainingSeconds = useMemo(() => {
    if (!currentSameOtpEntry?.login_otp_expires_at) return 0;
    return Math.max(0, Math.floor((Number(currentSameOtpEntry.login_otp_expires_at) - nowTick) / 1000));
  }, [currentSameOtpEntry, nowTick]);

  const formatCountdown = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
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
      <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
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
                Linked with E-Tender – Company Management (Gmail ID → Email Login OTP → Rate Table → Save &amp; Lock &amp; OTP)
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

        {/* Main Card */}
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
          {/* ROW 0: Single Mandatory Dropdown List Box — Select Requirement Reference Number * + Tender Date Details */}
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1.5px solid #cbd5e1',
              borderRadius: '12px',
              padding: '1rem 1.25rem',
              marginBottom: '1.25rem',
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
            }}
          >
            <label
              htmlFor="except-gh-ref-select"
              style={{
                display: 'block',
                fontWeight: 800,
                color: '#0f172a',
                fontSize: '1.05rem',
                marginBottom: '0.55rem'
              }}
            >
              Select Requirement Reference Number <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              id="except-gh-ref-select"
              value={selectedTenderId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedTenderId(nextId);
                setGmailInput('');
                setLoginOtpInput('');
                setLoginOtpSentNotice('');
                setCompanyFilterQuery('');
                setIsUnlocked(false);
                setSaveMessage('');
                setAuthError('');
              }}
              style={{
                width: '100%',
                padding: '0.78rem 1rem',
                borderRadius: '10px',
                border: '2px solid #3b82f6',
                backgroundColor: '#ffffff',
                color: selectedTenderId ? '#0f172a' : '#64748b',
                fontWeight: 700,
                fontSize: '0.96rem',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="">Select Reference Number</option>
              {tenders.map((t, idx) => {
                const refLabel = (
                  t.originalRefNo ||
                  t.tenderFileNo ||
                  `R.No:${String(idx + 1).padStart(3, '0')}/${t.wardName || 'Cemonce Center'}/2026 Dated:29-10-2026`
                ).replace(/\s+Dated:/, ' Dated:');
                const wardLabel = t.wardName || 'Cemonce Center';
                const dateMatch = refLabel.match(/Dated\s*:\s*([0-9./-]+)/i);
                const dateLabel = t.reqDate || (dateMatch ? dateMatch[1] : (t.tenderPeriodFrom || '29-10-2026'));
                const itemsCount = Array.isArray(t.items) ? t.items.length : 0;
                const refLinkedCount = getCompaniesForReferenceNumber(refLabel, companies, t.id).companies.length;
                return (
                  <option key={t.id || idx} value={t.id}>
                    {`${refLabel} — Ward: ${wardLabel} | Date: ${dateLabel} | Items: ${itemsCount} (${refLinkedCount} Linked Co.)`}
                  </option>
                );
              })}
            </select>

            {/* Section 2: Tender Open Date, Tender Last Date & Rate Submission Last Date (Synchronised from Tender Assistant Dashboard) */}
            <div
              style={{
                marginTop: '0.9rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.85rem',
                backgroundColor: '#f8fafc',
                border: '1.5px solid #bfdbfe',
                borderRadius: '10px',
                padding: '0.85rem 1rem'
              }}
            >
              <div
                style={{
                  backgroundColor: '#eff6ff',
                  border: '1px solid #93c5fd',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
              >
                <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Calendar size={13} color="#2563eb" /> Tender Open Date
                </span>
                <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', letterSpacing: '0.02em' }}>
                  {tenderOpenDate}
                </span>
              </div>

              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
              >
                <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#991b1b', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Calendar size={13} color="#dc2626" /> Tender Last Date
                </span>
                <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#b91c1c', letterSpacing: '0.02em' }}>
                  {tenderLastDate}
                </span>
              </div>

              <div
                style={{
                  backgroundColor: isRateSubmissionExpired ? '#fee2e2' : '#ecfdf5',
                  border: isRateSubmissionExpired ? '1.5px solid #ef4444' : '1.5px solid #6ee7b7',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
              >
                <span style={{ fontSize: '0.74rem', fontWeight: 800, color: isRateSubmissionExpired ? '#991b1b' : '#065f46', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={13} color={isRateSubmissionExpired ? '#dc2626' : '#059669'} /> Rate Submission Last Date
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.05rem', fontWeight: 900, color: isRateSubmissionExpired ? '#b91c1c' : '#047857', letterSpacing: '0.02em' }}>
                    {rateSubmissionLastDate}
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: '999px',
                      backgroundColor: isRateSubmissionExpired ? '#dc2626' : '#d1fae5',
                      color: isRateSubmissionExpired ? '#ffffff' : '#065f46'
                    }}
                  >
                    {isRateSubmissionExpired ? 'Closed (Expired)' : '1 Day Before Last Date'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* FORM: 1. Gmail ID & Company List Filter | 2. Login – Email OTP Verification (Stage 1) */}
          <form onSubmit={handleLoginSubmit} noValidate>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: '1.5rem',
                marginBottom: '1.25rem'
              }}
            >
              {/* STEP 1: 1. Gmail ID, Company List Filter & Showed Company Name */}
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

                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.6rem' }}>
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
                      placeholder="Auto-fetched from E-Tender Added Companies (e.g. rajaji05022001@gmail.com)"
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '0.68rem 0.75rem 0.68rem 2.35rem',
                        borderRadius: '8px',
                        border: '1.5px solid #60a5fa',
                        fontSize: '0.92rem',
                        fontWeight: 600,
                        backgroundColor: '#ffffff'
                      }}
                    />
                    <datalist id="etender-company-gmails">
                      {filteredCompanies.map((c) => (
                        <option key={`${c.id}-${c.email}`} value={c.email}>
                          {`${c.name} (${c.code})`}
                        </option>
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Company List Filter Input + Deduplicated Company Select Dropdown */}
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '9px',
                    padding: '0.6rem 0.75rem',
                    marginBottom: '0.85rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#1e3a8a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Search size={13} color="#2563eb" /> E-Tender Added Companies Filter :
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#15803d', backgroundColor: '#dcfce7', padding: '1px 8px', borderRadius: '999px', border: '1px solid #86efac' }}>
                      ✓ Linked Active Companies: {filteredCompanies.length} / {companiesForActiveRef.length}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={companyFilterQuery}
                    onChange={(e) => setCompanyFilterQuery(e.target.value)}
                    placeholder="🔍 Filter E-Tender Added Companies by Name, Code, or Email..."
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '0.42rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #93c5fd',
                      backgroundColor: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      marginBottom: '0.45rem'
                    }}
                  />
                  <select
                    value={matchedCompany?.email || ''}
                    onChange={(e) => {
                      if (e.target.value) setGmailInput(e.target.value);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.65rem',
                      borderRadius: '7px',
                      border: '1.5px solid #3b82f6',
                      backgroundColor: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="">
                      {!activeTender
                        ? '-- Select Requirement Reference Number First --'
                        : filteredCompanies.length === 0
                        ? '-- No Companies Linked to This Reference Number (0) --'
                        : `-- E-Tender Added Companies List (${filteredCompanies.length}) --`}
                    </option>
                    {filteredCompanies.map((c) => (
                      <option key={`${c.id}-unique-opt`} value={c.email}>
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
                      <div style={{ fontSize: '1.12rem', fontWeight: 900, color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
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
                      {!activeTender
                        ? 'Please select a Requirement Reference Number above first.'
                        : companiesForActiveRef.length === 0
                        ? `No companies are linked to Reference Number "${activeTender.originalRefNo || activeTender.tenderFileNo}". Link & Save & Lock companies in Company Management first.`
                        : gmailInput.trim()
                        ? 'No matching company found for this Reference Number. Select a linked Gmail ID above or link in Company Management.'
                        : 'Select Company from E-Tender Added Companies above to auto-fetch Gmail ID & send Login OTP'}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2: Stage 1 Login – Email OTP Verification (Password Field Removed -> Enter Login OTP Added) */}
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
                  {/* REGISTERED EMAIL ID Box */}
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #fecaca',
                      borderRadius: '9px',
                      padding: '0.55rem 0.85rem',
                      marginBottom: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.4rem'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 900, color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        REGISTERED EMAIL ID
                      </div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#dc2626', marginTop: '1px' }}>
                        {matchedCompany?.email || 'Select Company from E-Tender Added Companies'}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 900,
                        padding: '3px 10px',
                        borderRadius: '999px',
                        backgroundColor: isUnlocked ? '#dcfce7' : '#fef9c3',
                        color: isUnlocked ? '#15803d' : '#b45309',
                        border: isUnlocked ? '1px solid #86efac' : '1px solid #fde047'
                      }}
                    >
                      {isUnlocked ? '✓ Login OTP Verified' : 'OTP Pending'}
                    </span>
                  </div>

                  {/* Dispatched Login OTP Notice & Expiry Countdown (OTP sent strictly to Email only, never displayed on screen) */}
                  {matchedCompany && (currentSameOtpEntry?.otp_hash || currentSameOtpEntry?.login_otp_sent_at) && (
                    <div
                      style={{
                        backgroundColor: '#eff6ff',
                        border: '1.5px dashed #3b82f6',
                        borderRadius: '9px',
                        padding: '0.5rem 0.8rem',
                        marginBottom: '0.7rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#1e3a8a' }}>
                          📧 Login OTP Sent to Registered Email ({matchedCompany.email})
                        </div>
                        <div style={{ fontSize: '0.71rem', color: loginOtpRemainingSeconds > 60 ? '#15803d' : '#dc2626', fontWeight: 700, marginTop: '2px' }}>
                          <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '3px' }} />
                          OTP Validity: {formatCountdown(loginOtpRemainingSeconds)}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Enter Login OTP Label + Resend OTP */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.45rem' }}>
                    <label
                      htmlFor="except-gh-login-otp"
                      style={{
                        fontSize: '0.96rem',
                        fontWeight: 800,
                        color: '#0f172a'
                      }}
                    >
                      2. Enter Login OTP :
                    </label>
                    <button
                      type="button"
                      onClick={handleResendLoginOtp}
                      disabled={!matchedCompany}
                      style={{
                        backgroundColor: matchedCompany ? '#eff6ff' : '#f1f5f9',
                        color: matchedCompany ? '#1d4ed8' : '#94a3b8',
                        border: '1.5px solid #93c5fd',
                        borderRadius: '7px',
                        padding: '3px 10px',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        cursor: matchedCompany ? 'pointer' : 'not-allowed',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <RefreshCw size={13} /> Resend OTP
                    </button>
                  </div>

                  {/* Enter 6-digit OTP Input */}
                  <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
                    <KeyRound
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
                      id="except-gh-login-otp"
                      type="text"
                      maxLength={6}
                      value={loginOtpInput}
                      onChange={(e) => setLoginOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit OTP"
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '0.7rem 1rem 0.7rem 2.35rem',
                        borderRadius: '8px',
                        border: '1.5px solid #60a5fa',
                        fontSize: '1rem',
                        fontWeight: 800,
                        letterSpacing: '0.18em',
                        backgroundColor: '#ffffff',
                        color: '#0f172a'
                      }}
                    />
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
                    <CheckCircle2 size={18} /> Verify OTP &amp; Login
                  </button>

                  {/* Quotation & Stage 2 OTP Status Badge inside Step 2 */}
                  {matchedCompany && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        padding: '0.65rem 0.9rem',
                        borderRadius: '9px',
                        backgroundColor: isRateSubmittedVerified
                          ? '#dcfce7'
                          : currentQuotationStatusText.includes('PENDING')
                          ? '#fef9c3'
                          : '#f8fafc',
                        border: isRateSubmittedVerified
                          ? '1.5px solid #22c55e'
                          : currentQuotationStatusText.includes('PENDING')
                          ? '1.5px solid #eab308'
                          : '1px solid #cbd5e1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}
                    >
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                        Quotation Status:{' '}
                        <span
                          style={{
                            color: isRateSubmittedVerified
                              ? '#15803d'
                              : currentQuotationStatusText.includes('PENDING')
                              ? '#b45309'
                              : '#475569'
                          }}
                        >
                          {currentQuotationStatusText}
                        </span>
                      </div>
                      {currentDraftRecord?.otp_verification_status === 'Pending' && !isRateSubmittedVerified && (
                        <button
                          type="button"
                          onClick={() => {
                            setOtpError('');
                            setOtpModalOpen(true);
                          }}
                          style={{
                            backgroundColor: '#eab308',
                            color: '#0f172a',
                            border: '1px solid #ca8a04',
                            borderRadius: '6px',
                            padding: '3px 10px',
                            fontSize: '0.74rem',
                            fontWeight: 900,
                            cursor: 'pointer'
                          }}
                        >
                          🔑 Verify Pending OTP
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    marginTop: '0.85rem',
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
                      <CheckCircle2 size={16} /> Login OTP Verified! Showing Rate Table below for {matchedCompany.name}.
                    </span>
                  ) : loginOtpSentNotice ? (
                    <span style={{ color: '#1e3a8a', fontWeight: 700 }}>{loginOtpSentNotice}</span>
                  ) : (
                    <span>
                      💡 Select Company in <strong>1. Gmail ID</strong> to receive the 6-digit OTP on Registered Email, then click <strong>Verify OTP &amp; Login</strong> to open the <strong>Rate Table</strong>.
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
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  padding: '0.8rem 1rem',
                  backgroundColor: isRateSubmittedVerified ? '#f0fdf4' : '#fefce8',
                  border: isRateSubmittedVerified ? '1.5px solid #86efac' : '1.5px solid #fde047',
                  borderRadius: '10px',
                  color: isRateSubmittedVerified ? '#166534' : '#854d0e',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  marginBottom: '1rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CheckCircle2 size={18} />
                  <span>{saveMessage}</span>
                </div>
                {!isRateSubmittedVerified && currentDraftRecord?.otp_verification_status === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => setOtpModalOpen(true)}
                    style={{
                      backgroundColor: '#facc15',
                      color: '#0f172a',
                      border: '1.5px solid #ca8a04',
                      borderRadius: '7px',
                      padding: '4px 12px',
                      fontWeight: 900,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    Open OTP Verification Popup
                  </button>
                )}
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#ffffff' }}>
                      📊 Showed Rate Table — {matchedCompany.name} ({matchedCompany.code})
                    </h3>
                    <span
                      style={{
                        backgroundColor: isRateSubmittedVerified ? '#22c55e' : '#facc15',
                        color: isRateSubmittedVerified ? '#ffffff' : '#0f172a',
                        padding: '2px 10px',
                        borderRadius: '999px',
                        fontSize: '0.73rem',
                        fontWeight: 900
                      }}
                    >
                      {currentQuotationStatusText}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#dbeafe', marginTop: '3px' }}>
                    Reference Number: <strong>{activeTender?.originalRefNo || activeTender?.tenderFileNo || 'E-Tender'}</strong> &nbsp;|&nbsp; Ward: <strong>{activeTender?.wardName || 'Cemonce Center'}</strong> &nbsp;|&nbsp; Items: <strong>{Array.isArray(activeTender?.items) ? activeTender.items.length : 0}</strong>
                  </div>
                  <div style={{ fontSize: '0.79rem', color: '#fef08a', fontWeight: 800, marginTop: '3px' }}>
                    Tender Open Date: <strong>{tenderOpenDate}</strong> &nbsp;|&nbsp; Tender Last Date: <strong>{tenderLastDate}</strong> &nbsp;|&nbsp; Rate Submission Last Date: <strong>{rateSubmissionLastDate}</strong>
                  </div>
                </div>

                {/* Rate Submission Last Date Badge + YELLOW Save & Lock & OTP Button + EXCEL DOWNLOAD Button */}
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span
                    style={{
                      backgroundColor: isRateSubmissionExpired ? '#dc2626' : 'rgba(255,255,255,0.16)',
                      color: '#ffffff',
                      border: '1px solid rgba(255,255,255,0.4)',
                      borderRadius: '8px',
                      padding: '0.48rem 0.75rem',
                      fontSize: '0.78rem',
                      fontWeight: 800
                    }}
                  >
                    Rate Submission Last Date: {rateSubmissionLastDate}
                  </span>

                  <button
                    type="button"
                    disabled={isRateSubmissionExpired || isRateSubmittedVerified}
                    onClick={handleSaveAndLockAndSendOtp}
                    style={{
                      backgroundColor: isRateSubmissionExpired
                        ? '#94a3b8'
                        : isRateSubmittedVerified
                        ? '#fde047'
                        : '#facc15',
                      color: '#0f172a',
                      border: '2px solid #ca8a04',
                      borderRadius: '8px',
                      padding: '0.55rem 1.15rem',
                      fontWeight: 900,
                      fontSize: '0.86rem',
                      cursor: isRateSubmissionExpired || isRateSubmittedVerified ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 4px 12px rgba(250, 204, 21, 0.35)'
                    }}
                  >
                    <Lock size={15} />
                    {isRateSubmissionExpired
                      ? 'Submission Closed'
                      : isRateSubmittedVerified
                      ? 'Locked (OTP VERIFIED – RATE SUBMITTED)'
                      : 'Save & Lock & OTP'}
                  </button>

                  {!isRateSubmittedVerified && currentDraftRecord?.otp_verification_status === 'Pending' && !isRateSubmissionExpired && (
                    <button
                      type="button"
                      onClick={() => setOtpModalOpen(true)}
                      style={{
                        backgroundColor: '#fef08a',
                        color: '#854d0e',
                        border: '2px solid #eab308',
                        borderRadius: '8px',
                        padding: '0.52rem 0.9rem',
                        fontWeight: 900,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <KeyRound size={15} /> Enter OTP
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadRateTableExcel}
                    style={{
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      border: '1.5px solid #86efac',
                      borderRadius: '8px',
                      padding: '0.55rem 1rem',
                      fontWeight: 800,
                      fontSize: '0.83rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Download size={15} /> EXCEL DOWNLOAD
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.18)',
                      color: '#ffffff',
                      border: '1px solid rgba(255,255,255,0.35)',
                      borderRadius: '8px',
                      padding: '0.52rem 0.85rem',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                  >
                    <Printer size={14} /> Print
                  </button>
                </div>
              </div>

              {/* Confidentiality & OTP Rule Notice Bar */}
              <div
                style={{
                  backgroundColor: isRateSubmissionExpired
                    ? '#fef2f2'
                    : isRateSubmittedVerified
                    ? '#f0fdf4'
                    : '#fffbeb',
                  borderBottom: '1px solid #cbd5e1',
                  padding: '0.55rem 1.25rem',
                  fontSize: '0.79rem',
                  fontWeight: 700,
                  color: isRateSubmissionExpired
                    ? '#b91c1c'
                    : isRateSubmittedVerified
                    ? '#166534'
                    : '#92400e',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}
              >
                <span>
                  {isRateSubmissionExpired
                    ? `⛔ Rate Submission Closed: Rate Submission Last Date (${rateSubmissionLastDate}) has passed. No company can submit or modify rates after the deadline.`
                    : isRateSubmittedVerified
                    ? `🔒 Official Submission Complete (Status: OTP VERIFIED – RATE SUBMITTED at ${currentDraftRecord?.otp_verified_at || currentCompanyQuote?.otpVerifiedAt || 'Verified'}). Rate Table is locked and included in Comparative Statement.`
                    : isRateTableLocked
                    ? `🔒 Rate Table Saved in Draft & Locked (${currentDraftRecord?.saved_at || ''}). Please verify the 6-digit OTP sent to ${matchedCompany.email} to confirm Rate Submission.`
                    : `⚠️ Security Rule: Clicking "Save & Lock & OTP" saves rates in Draft state, locks the Rate Table, and sends the 6-digit OTP to ${matchedCompany.email}. Rates will NOT appear in the Comparative Statement until Email OTP is verified.`}
                </span>
                <span>Registered Email: {matchedCompany.email}</span>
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
                          backgroundColor: isRateTableLocked
                            ? '#f8fafc'
                            : idx % 2 === 0
                            ? '#ffffff'
                            : '#f8fafc'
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
                            backgroundColor: isRateTableLocked ? '#f1f5f9' : '#fff5f5'
                          }}
                        >
                          <input
                            type="number"
                            step="0.01"
                            disabled={isRateTableLocked}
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
                              border: isRateTableLocked ? '2px solid #94a3b8' : '2px solid #dc2626',
                              fontWeight: 800,
                              fontSize: '0.95rem',
                              color: isRateTableLocked ? '#475569' : '#b91c1c',
                              textAlign: 'right',
                              backgroundColor: isRateTableLocked ? '#e2e8f0' : '#ffffff',
                              cursor: isRateTableLocked ? 'not-allowed' : 'text'
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Audit Log Section for OTP Verification & Rate Submission Timestamps */}
              <div
                style={{
                  borderTop: '1.5px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  padding: '0.85rem 1.25rem',
                  fontSize: '0.78rem'
                }}
              >
                <div style={{ fontWeight: 900, color: '#1e3a8a', marginBottom: '0.4rem' }}>
                  🛡️ OTP Verification &amp; Rate Submission Audit Log ({matchedCompany.name}):
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', color: '#334155', fontWeight: 700 }}>
                  <span>
                    1. Login OTP Verified At:{' '}
                    <strong style={{ color: '#0f172a' }}>
                      {currentSameOtpEntry?.login_otp_verified_at || 'Verified in Current Session'}
                    </strong>
                  </span>
                  <span>
                    2. Draft Saved &amp; Locked At:{' '}
                    <strong style={{ color: '#0f172a' }}>
                      {currentDraftRecord?.saved_at || currentCompanyQuote?.savedAt || '—'}
                    </strong>
                  </span>
                  <span>
                    3. Rate Submission OTP Verified At:{' '}
                    <strong style={{ color: isRateSubmittedVerified ? '#15803d' : '#b45309' }}>
                      {currentDraftRecord?.otp_verified_at || currentCompanyQuote?.otpVerifiedAt || 'Pending Verification'}
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2 & 3: EMAIL OTP VERIFICATION POPUP MODAL */}
      {otpModalOpen && matchedCompany && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.68)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '580px',
              width: '100%',
              border: '3px solid #eab308',
              boxShadow: '0 24px 50px rgba(0, 0, 0, 0.35)',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                background: 'linear-gradient(90deg, #0f172a 0%, #1e3a8a 100%)',
                color: '#ffffff',
                padding: '1rem 1.35rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <ShieldCheck size={22} color="#facc15" />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 900, color: '#ffffff' }}>
                    Email OTP Verification – Vendor Rate Table
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: '#fde047', fontWeight: 700 }}>
                    Status: SAVED – OTP VERIFICATION PENDING
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpModalOpen(false)}
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  border: 'none',
                  color: '#ffffff',
                  borderRadius: '8px',
                  padding: '5px',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body: Required Details from Section 3 */}
            <form onSubmit={handleVerifyOtpSubmit} style={{ padding: '1.35rem' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.9rem 1rem',
                  marginBottom: '1rem',
                  fontSize: '0.85rem',
                  display: 'grid',
                  gap: '0.45rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ color: '#475569', fontWeight: 700 }}>Company Name:</span>
                  <span style={{ color: '#0f172a', fontWeight: 900, textAlign: 'right' }}>
                    {matchedCompany.name} ({matchedCompany.code})
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ color: '#475569', fontWeight: 700 }}>Registered Email ID:</span>
                  <span style={{ color: '#1d4ed8', fontWeight: 800, textAlign: 'right' }}>{matchedCompany.email}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ color: '#475569', fontWeight: 700 }}>Tender Reference Number:</span>
                  <span style={{ color: '#b91c1c', fontWeight: 800, textAlign: 'right' }}>
                    {activeTender?.originalRefNo || activeTender?.tenderFileNo}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ color: '#475569', fontWeight: 700 }}>Ward Name:</span>
                  <span style={{ color: '#0f172a', fontWeight: 800, textAlign: 'right' }}>
                    {activeTender?.wardName || 'Cemonce Center'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ color: '#475569', fontWeight: 700 }}>Quotation Status:</span>
                  <span
                    style={{
                      backgroundColor: '#fef9c3',
                      color: '#854d0e',
                      border: '1px solid #fde047',
                      padding: '1px 8px',
                      borderRadius: '6px',
                      fontWeight: 900,
                      fontSize: '0.76rem'
                    }}
                  >
                    SAVED – OTP VERIFICATION PENDING
                  </span>
                </div>
              </div>

              {/* Registered Email OTP Dispatch Notification Box (OTP sent strictly to Email only, never displayed on screen) */}
              {(currentDraftRecord?.otp_hash || currentDraftRecord?.saved_at) && (
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px dashed #3b82f6',
                    borderRadius: '10px',
                    padding: '0.75rem 1rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#1e3a8a' }}>
                      📧 6-Digit OTP Dispatched to Registered Email ID: {matchedCompany.email}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '2px' }}>
                      Please open your email inbox, view the 6-digit OTP, and type it below to confirm &amp; lock your Rate Table:
                    </div>
                  </div>
                </div>
              )}

              {/* Expiry Timer & Attempts Info */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#475569',
                  marginBottom: '0.5rem'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: remainingSeconds > 60 ? '#15803d' : '#dc2626' }}>
                  <Clock size={14} /> OTP Expiry Time: {formatCountdown(remainingSeconds)}
                </span>
                <span>
                  Attempts Remaining: {Math.max(0, Number(currentDraftRecord?.max_attempts || 5) - Number(currentDraftRecord?.otp_attempts || 0))} / {currentDraftRecord?.max_attempts || 5}
                </span>
              </div>

              {/* Enter OTP Field */}
              <div style={{ marginBottom: '1rem' }}>
                <label
                  htmlFor="vendor-otp-input"
                  style={{ display: 'block', fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.4rem' }}
                >
                  Enter OTP (6 Digits) :
                </label>
                <input
                  id="vendor-otp-input"
                  type="text"
                  maxLength={6}
                  value={enteredOtp}
                  onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit Email OTP"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.75rem 1rem',
                    fontSize: '1.2rem',
                    fontWeight: 900,
                    letterSpacing: '0.25em',
                    textAlign: 'center',
                    borderRadius: '10px',
                    border: '2px solid #2563eb',
                    backgroundColor: '#ffffff',
                    color: '#0f172a'
                  }}
                />
              </div>

              {otpError && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1.5px solid #fca5a5',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    color: '#b91c1c',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    marginBottom: '0.9rem'
                  }}
                >
                  {otpError}
                </div>
              )}

              {otpSuccessMsg && !otpError && (
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '1.5px solid #86efac',
                    borderRadius: '8px',
                    padding: '0.6rem 0.85rem',
                    color: '#166534',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    marginBottom: '0.9rem'
                  }}
                >
                  {otpSuccessMsg}
                </div>
              )}

              {/* Verify OTP & Resend OTP Buttons */}
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  style={{
                    flex: 2,
                    backgroundColor: '#facc15',
                    color: '#0f172a',
                    border: '2px solid #ca8a04',
                    borderRadius: '10px',
                    padding: '0.75rem 1.2rem',
                    fontSize: '0.95rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    boxShadow: '0 4px 12px rgba(250, 204, 21, 0.35)'
                  }}
                >
                  <CheckCircle2 size={18} /> Verify OTP &amp; Lock Rate Table
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  style={{
                    flex: 1,
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '10px',
                    padding: '0.75rem 1rem',
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <RefreshCw size={15} /> Resend OTP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExceptGhLoginPage;
