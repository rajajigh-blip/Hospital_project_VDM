import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  Home,
  Rocket,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Pill,
  FileSpreadsheet,
  Building2,
  CheckCircle2,
  Plus,
  Search,
  Eye,
  EyeOff,
  MoreVertical,
  ArrowRight,
  ChevronRight,
  Mail,
  FileText,
  BarChart3,
  ClipboardCheck,
  Award,
  ShoppingCart,
  CheckSquare,
  ArrowLeft,
  Send,
  KeyRound,
  Lock,
  Unlock,
  Save,
  Image as ImageIcon,
  Printer,
  Download,
  Database,
  RefreshCw,
  Trash2,
  Edit3,
  AlertCircle,
  Trophy,
  RotateCcw,
  Calendar,
  Check,
  X
} from 'lucide-react';
import CompanyManagementPage from './CompanyManagementPage';
import { WARD_MASTER_14_DETAILS } from '../utils/activePatientsHelper';
import {
  formatCompanyCode,
  fetchMasterCompanies,
  fetchEtenderMappedCompanies,
  addCompanyToEtender,
  removeCompanyFromEtender,
  matchesCompanySearch,
  isCompanyInEtenderLocal,
  getCompaniesForReferenceNumber,
  addCompanyToReferenceNumber,
  removeCompanyFromReferenceNumber,
  saveAndLockCompaniesToReferenceNumber,
  unlockCompaniesForReferenceNumber,
  saveLocalCompanyOverride,
  isEtenderEmailVerified,
  getEtenderEmailOtpSession,
  sendEtenderEmailVerificationOtp,
  verifyEtenderEmailOtp,
  invalidateCompanyEmailVerification,
  getCompanyEmailVerificationRecord
} from '../utils/companyMasterIntegration';

// Government Hospital, Vridhachalam – Complete 23 Ward Name List (Existing Ward Code + Full Ward Name)
const HOSPITAL_WARD_MASTER_OPTIONS = [
  { slNo: 1, shortCode: 'M1', fullWardName: 'Male Ward – 1', value: 'Male Ward – 1 (M1)', label: '1. Male Ward – 1 (M1)' },
  { slNo: 2, shortCode: 'M2', fullWardName: 'Male Ward – 2', value: 'Male Ward – 2 (M2)', label: '2. Male Ward – 2 (M2)' },
  { slNo: 3, shortCode: 'F1', fullWardName: 'Female Ward – 1', value: 'Female Ward – 1 (F1)', label: '3. Female Ward – 1 (F1)' },
  { slNo: 4, shortCode: 'F2', fullWardName: 'Female Ward – 2', value: 'Female Ward – 2 (F2)', label: '4. Female Ward – 2 (F2)' },
  { slNo: 5, shortCode: 'LWD', fullWardName: 'Labour Ward', value: 'Labour Ward (LWD)', label: '5. Labour Ward (LWD)' },
  { slNo: 6, shortCode: 'PS1', fullWardName: 'Post Surgical Ward – 1', value: 'Post Surgical Ward – 1 (PS1)', label: '6. Post Surgical Ward – 1 (PS1)' },
  { slNo: 7, shortCode: 'PS2', fullWardName: 'Post Surgical Ward – 2', value: 'Post Surgical Ward – 2 (PS2)', label: '7. Post Surgical Ward – 2 (PS2)' },
  { slNo: 8, shortCode: 'SNCU', fullWardName: 'Special Newborn Care Unit', value: 'Special Newborn Care Unit (SNCU)', label: '8. Special Newborn Care Unit (SNCU)' },
  { slNo: 9, shortCode: 'CH-F', fullWardName: 'Children Ward – Female', value: 'Children Ward – Female (CH-F)', label: '9. Children Ward – Female (CH-F)' },
  { slNo: 10, shortCode: 'EYE M', fullWardName: 'Eye Ward – Male', value: 'Eye Ward – Male (EYE M)', label: '10. Eye Ward – Male (EYE M)' },
  { slNo: 11, shortCode: 'EYE F', fullWardName: 'Eye Ward – Female', value: 'Eye Ward – Female (EYE F)', label: '11. Eye Ward – Female (EYE F)' },
  { slNo: 12, shortCode: 'Ortho 1', fullWardName: 'Orthopaedic Ward – 1', value: 'Orthopaedic Ward – 1 (Ortho 1)', label: '12. Orthopaedic Ward – 1 (Ortho 1)' },
  { slNo: 13, shortCode: '500-M', fullWardName: '500 Bed Ward – Male', value: '500 Bed Ward – Male (500-M)', label: '13. 500 Bed Ward – Male (500-M)' },
  { slNo: 14, shortCode: '500-F', fullWardName: '500 Bed Ward – Female', value: '500 Bed Ward – Female (500-F)', label: '14. 500 Bed Ward – Female (500-F)' },
  { slNo: 15, shortCode: 'CH-M', fullWardName: 'Children Ward – Male', value: 'Children Ward – Male (CH-M)', label: '15. Children Ward – Male (CH-M)' },
  { slNo: 16, shortCode: 'HD-M', fullWardName: 'Haemodialysis Unit – Male', value: 'Haemodialysis Unit – Male (HD-M)', label: '16. Haemodialysis Unit – Male (HD-M)' },
  { slNo: 17, shortCode: 'HD-F', fullWardName: 'Haemodialysis Unit – Female', value: 'Haemodialysis Unit – Female (HD-F)', label: '17. Haemodialysis Unit – Female (HD-F)' },
  { slNo: 18, shortCode: 'AE-M', fullWardName: 'Accident & Emergency Ward – Male', value: 'Accident & Emergency Ward – Male (AE-M)', label: '18. Accident & Emergency Ward – Male (AE-M)' },
  { slNo: 19, shortCode: 'AE-F', fullWardName: 'Accident & Emergency Ward – Female', value: 'Accident & Emergency Ward – Female (AE-F)', label: '19. Accident & Emergency Ward – Female (AE-F)' },
  { slNo: 20, shortCode: 'Fever-M', fullWardName: 'Fever Ward – Male', value: 'Fever Ward – Male (Fever-M)', label: '20. Fever Ward – Male (Fever-M)' },
  { slNo: 21, shortCode: 'Fever-F', fullWardName: 'Fever Ward – Female', value: 'Fever Ward – Female (Fever-F)', label: '21. Fever Ward – Female (Fever-F)' },
  { slNo: 22, shortCode: 'Fever-CH-M', fullWardName: 'Fever Children Ward – Male', value: 'Fever Children Ward – Male (Fever-CH-M)', label: '22. Fever Children Ward – Male (Fever-CH-M)' },
  { slNo: 23, shortCode: 'Fever-CH-F', fullWardName: 'Fever Children Ward – Female', value: 'Fever Children Ward – Female (Fever-CH-F)', label: '23. Fever Children Ward – Female (Fever-CH-F)' },
  { slNo: 24, shortCode: 'Cemonce Center', fullWardName: 'Cemonce Center', value: 'Cemonce Center', label: '24. Cemonce Center' },
];

// Initial Selective E-Tender Onboarded Companies matching Hospital E-Tender Register
const INITIAL_COMPANIES = [
  {
    id: 'comp-1',
    code: 'SANJAY_MED',
    name: 'SANJAY MEDICAL AGENCY VRIDHACHALAM',
    address: 'No. 45, Cuddalore Main Road',
    cityStatePin: 'Virudhachalam, Tamil Nadu – 606001',
    email: 'sanjaymedical@gmail.com',
    gstin: '33ABCDE1234F1Z5',
    phone: '9876543210',
    username: 'sanjaymedical@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-2',
    code: 'MEDI_SAGAR',
    name: 'MEDI SAGAR',
    address: 'Plot 12, Medical Complex, SIDCO',
    cityStatePin: 'Trichy, Tamil Nadu – 620001',
    email: 'medisagar@gmail.com',
    gstin: '33XYZAB5678G1Z9',
    phone: '9876543211',
    username: 'medisagar@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-3',
    code: 'SRI_RAJAIYAN',
    name: 'SRI RAJAIYAN AGENCIES, TRICHY',
    address: 'No. 18, Hospital Road, Cantonment',
    cityStatePin: 'Trichy, Tamil Nadu – 620001',
    email: 'srirajaiyan@gmail.com',
    gstin: '33LMNOP1234H1Z7',
    phone: '9876543212',
    username: 'srirajaiyan@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-4',
    code: 'RELIANCE_INST',
    name: 'RELIANCE INSTRUMENTS CORPORATION',
    address: 'No. 78, Mount Road, Guindy',
    cityStatePin: 'Chennai, Tamil Nadu – 600032',
    email: 'relianceinst@gmail.com',
    gstin: '33QRST7890A1Z1',
    phone: '9876543213',
    username: 'relianceinst@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-5',
    code: 'LAKSHMI_AGENCY',
    name: 'LAKSHMI AGENCY',
    address: 'No. 22, Bharathi Street',
    cityStatePin: 'Puducherry – 605001',
    email: 'lakshmiagency@gmail.com',
    gstin: '33UVWX4567B1Z2',
    phone: '9876543214',
    username: 'lakshmiagency@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-6',
    code: 'VIBHA_HEALTHCARE',
    name: 'VIBHA HEALTHCARE',
    address: 'No. 104, Junction Main Road',
    cityStatePin: 'Salem, Tamil Nadu – 636004',
    email: 'vibhahealthcare@gmail.com',
    gstin: '33IJKLM8901C1Z3',
    phone: '9876543215',
    username: 'vibhahealthcare@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-7',
    code: 'SRIRAM_PHARMA',
    name: 'SRIRAM PHARMA',
    address: 'No. 9, Bazaar Street',
    cityStatePin: 'Villupuram, Tamil Nadu – 605602',
    email: 'srirampharma@gmail.com',
    gstin: '33NOPQR2345D1Z4',
    phone: '9876543216',
    username: 'srirampharma@gmail.com',
    password: '123456',
    status: 'Active',
  },
];

const INITIAL_MASTER_ITEMS = [
  { id: 'm1', itemCode: 'MED-001', itemName: 'Paracetamol Tablets IP 500mg (10x10)', unit: 'Box', category: 'Medicine', tnmscRate: 18.5, marketRate: 24.0, availableStock: 120 },
  { id: 'm2', itemCode: 'MED-002', itemName: 'Amoxicillin Capsules IP 500mg (10x10)', unit: 'Box', category: 'Medicine', tnmscRate: 52.0, marketRate: 68.0, availableStock: 45 },
  { id: 'm3', itemCode: 'SUR-001', itemName: 'Disposable Syringe with Needle 5ml', unit: 'Nos', category: 'Medicine', tnmscRate: 3.2, marketRate: 5.5, availableStock: 500 },
  { id: 'm4', itemCode: 'DIA-001', itemName: 'Dialyzer F6 Polysulfone Membrane', unit: 'Nos', category: 'Medicine', tnmscRate: 480.0, marketRate: 650.0, availableStock: 15 },
  { id: 'm5', itemCode: 'REP-001', itemName: 'ECG Machine Sensor & Lead Calibration', unit: 'Nos', category: 'Equipment Repair', tnmscRate: 4500.0, marketRate: 6000.0, availableStock: 0 },
];

// Section 1 & 2: Quarter Selection & Quotation Period – Automatic Date Mapping Options
const QUARTER_PERIOD_OPTIONS = [
  {
    slNo: 1,
    quarter: 'Quarter 1',
    quarterCode: 'Q1',
    quarterLabel: 'Quarter 1 (Q1)',
    periodFrom: '01/04/2026',
    periodTo: '30/06/2026',
    periodDisplay: '01/04/2026 to 30/06/2026',
    displayName: '01/04/2026 to 30/06/2026',
    monthsText: 'April, May, June 2026',
  },
  {
    slNo: 2,
    quarter: 'Quarter 2',
    quarterCode: 'Q2',
    quarterLabel: 'Quarter 2 (Q2)',
    periodFrom: '01/07/2026',
    periodTo: '30/09/2026',
    periodDisplay: '01/07/2026 to 30/09/2026',
    displayName: '01/07/2026 to 30/09/2026',
    monthsText: 'July, August, September 2026',
  },
  {
    slNo: 3,
    quarter: 'Quarter 3',
    quarterCode: 'Q3',
    quarterLabel: 'Quarter 3 (Q3)',
    periodFrom: '01/10/2026',
    periodTo: '31/12/2026',
    periodDisplay: '01/10/2026 to 31/12/2026',
    displayName: '01/10/2026 to 31/12/2026',
    monthsText: 'October, November, December 2026',
  },
  {
    slNo: 4,
    quarter: 'Quarter 4',
    quarterCode: 'Q4',
    quarterLabel: 'Quarter 4 (Q4)',
    periodFrom: '01/01/2027',
    periodTo: '31/03/2027',
    periodDisplay: '01/01/2027 to 31/03/2027',
    displayName: '01/01/2027 to 31/03/2027',
    monthsText: 'January, February, March 2027',
  },
];

const getQuarterOptionByKey = (qKey) => {
  if (!qKey) return null;
  const norm = String(qKey).trim().toUpperCase();
  return (
    QUARTER_PERIOD_OPTIONS.find(
      (o) =>
        o.quarter.toUpperCase() === norm ||
        o.quarterCode.toUpperCase() === norm ||
        o.quarterLabel.toUpperCase() === norm ||
        o.periodDisplay.toUpperCase() === norm
    ) || null
  );
};

const getQuarterFullLabel = (qKey) => {
  const opt = getQuarterOptionByKey(qKey);
  return opt ? opt.quarterLabel : String(qKey || 'Not Selected');
};

const getQuarterPeriodRange = (qKey) => {
  const opt = getQuarterOptionByKey(qKey);
  return opt ? opt.periodDisplay : '';
};

const getQuarterCodeShort = (qKey) => {
  const opt = getQuarterOptionByKey(qKey);
  return opt ? opt.quarterCode : '';
};

const MAX_OTP_RETRY_LIMIT = 5;
const CONFIDENTIAL_VAULT_STORAGE_KEY = 'ghvdm_etender_confidential_vault_v2';

// Obfuscated/Encrypted Client-Side Vault for Offline/Static Fallback alongside Server AES-256-GCM Vault
const encodeVaultPayload = (obj) => {
  try {
    const json = JSON.stringify(obj);
    const bytes = encodeURIComponent(json);
    return btoa(bytes.split('').reverse().join(''));
  } catch {
    return '';
  }
};

const decodeVaultPayload = (cipher) => {
  if (!cipher) return null;
  try {
    const rev = atob(cipher);
    const json = decodeURIComponent(rev.split('').reverse().join(''));
    return JSON.parse(json);
  } catch {
    return null;
  }
};

const getVaultEntryKey = (tenderId, quarterPeriod, companyId) =>
  `${String(tenderId || '').trim()}::${String(quarterPeriod || 'Quarter 4').trim()}::${String(companyId || '').trim()}`;

// Deterministic initial 6-digit company-specific OTP generator bound to (tenderId, quarterPeriod, companyId)
const computeBoundCompanyOtp = (tenderId, quarterPeriod, companyId) => {
  const seed = `${tenderId || 'tnd-1'}|${quarterPeriod || 'Quarter 4'}|${companyId || 'comp-1'}|GHVDM_OTP_2026`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sixDigit = 100000 + (Math.abs(hash) % 900000);
  return String(sixDigit);
};

const INITIAL_CONFIDENTIAL_VAULT = {};

const INITIAL_TENDERS = [];

const ETENDER_CLEAN_RESET_VERSION_KEY = 'ghvdm_etender_clean_reset_2026_11_01_v2';
const ETENDER_LOCAL_STORAGE_KEYS_TO_RESET = [
  'ghvdm_etender_files',
  'ghvdm_etender_companies',
  'ghvdm_etender_company_mappings_v1',
  'ghvdm_ref_company_links_v1',
  CONFIDENTIAL_VAULT_STORAGE_KEY,
  'ghvdm_etender_emails',
  'ghvdm_indent_email_dispatch_v1',
  'ghvdm_indent_audit_trail_v1',
  'ghvdm_16col_approved_rate_backup_v1',
  'ghvdm_wmo_locked_indent_ref_v1',
  'ghvdm_wmo_locked_quotation_ref_v1',
  'ghvdm_etender_quotation_serial_v1',
  'ghvdm_etender_global_serial_v1',
  'ghvdm_etender_indent_serial_v1',
];

const executeEtenderSelectiveReset = (force = false) => {
  try {
    if (!force && localStorage.getItem(ETENDER_CLEAN_RESET_VERSION_KEY) === 'COMPLETED') {
      return false;
    }
    // 1. Pre-reset backup snapshot of E-Tender keys only
    const backupSnapshot = {
      backupAt: new Date().toISOString(),
      keys: {},
    };
    ETENDER_LOCAL_STORAGE_KEYS_TO_RESET.forEach((k) => {
      const val = localStorage.getItem(k);
      if (val !== null) {
        backupSnapshot.keys[k] = val;
      }
    });
    try {
      localStorage.setItem('ghvdm_etender_pre_reset_backup_snapshot_v1', JSON.stringify(backupSnapshot));
    } catch {}

    // 2. Erase all E-Tender trial keys while keeping Shared Company Master & other Hospital modules 100% untouched
    ETENDER_LOCAL_STORAGE_KEYS_TO_RESET.forEach((k) => {
      localStorage.removeItem(k);
    });
    localStorage.setItem(ETENDER_CLEAN_RESET_VERSION_KEY, 'COMPLETED');

    // 3. Trigger Backend SQL selective cleanup for E-Tender tables only
    const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
    fetch(`${apiBase}/api/tenders/etender/reset-trial-data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).catch(() => {});
    fetch('/api/tenders/etender/reset-trial-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).catch(() => {});

    return true;
  } catch {
    return false;
  }
};

// Automatically execute one-time E-Tender Trial Data Erasure before component state initializes
executeEtenderSelectiveReset(false);

export default function ETenderSystemPage() {
  const navigate = useNavigate();
  const companyNameInputRef = useRef(null);
  const taLetterPreviewRef = useRef(null);
  const taWmoLetterRef = useRef(null); // Tender Assistant: A4 Requirement Letter (PDF render source)

  // Helper to format an E-Tender active company & link canonical IDs so quotations stay matched
  const toActiveEtenderCompany = (mc) => {
    if (!mc) return null;
    const normName = String(mc.name || mc.companyName || '').trim().toUpperCase().replace(/\s+/g, ' ');
    const def = INITIAL_COMPANIES.find(
      (ic) => String(ic.name || '').trim().toUpperCase().replace(/\s+/g, ' ') === normName
    );
    const rawMasterId = mc.masterId ?? mc.companyId ?? mc.id;
    const cleanIdStr = String(rawMasterId || '').replace(/^comp-/, '').replace(/^master-/, '');
    const code = mc.companyCode || mc.code || formatCompanyCode(cleanIdStr || rawMasterId);
    const fallbackEmail =
      mc.emailId ||
      mc.email ||
      def?.email ||
      `${normName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`;
    return {
      id: def?.id || mc.vendorId || (String(mc.id || '').startsWith('comp-') ? mc.id : `comp-${cleanIdStr}`),
      masterId: Number(cleanIdStr) || rawMasterId,
      code,
      companyCode: code,
      name: mc.name || def?.name || normName,
      address: mc.address || def?.address || '',
      cityStatePin: mc.cityStatePin || def?.cityStatePin || '',
      email: fallbackEmail,
      gstin: mc.gstNumber || mc.gstin || def?.gstin || '',
      phone: mc.phoneNumber || mc.phone || def?.phone || '',
      username: fallbackEmail,
      password: mc.password || def?.password || '123456',
      status: 'Active',
      isActive: true,
      isEtenderActive: true,
      fromMaster: true,
    };
  };

  // Strictly load ONLY companies that are currently active in the E-Tender Added Companies List
  const [companies, setCompanies] = useState(() => {
    try {
      const mappingsRaw = localStorage.getItem('ghvdm_etender_company_mappings_v1');
      if (mappingsRaw) {
        const parsedMappings = JSON.parse(mappingsRaw);
        if (Array.isArray(parsedMappings)) {
          const activeOnly = parsedMappings
            .filter((m) => m && m.isActive !== false && m.status !== 'Inactive')
            .map(toActiveEtenderCompany)
            .filter(Boolean);
          const byName = new Map();
          activeOnly.forEach((c) => byName.set(String(c.name).trim().toUpperCase(), c));
          return Array.from(byName.values());
        }
      }
      const saved = localStorage.getItem('ghvdm_etender_companies');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const activeSaved = parsed
            .filter((c) => c && c.isActive !== false && c.status !== 'Inactive')
            .map(toActiveEtenderCompany)
            .filter(Boolean);
          const byName = new Map();
          activeSaved.forEach((c) => byName.set(String(c.name).trim().toUpperCase(), c));
          return Array.from(byName.values());
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  // Confidential Encrypted/Encoded Vault for Quotation Rates & Company-Bound OTPs
  const [confidentialVault, setConfidentialVault] = useState(() => {
    try {
      const saved = localStorage.getItem(CONFIDENTIAL_VAULT_STORAGE_KEY);
      if (!saved) return INITIAL_CONFIDENTIAL_VAULT;
      return { ...INITIAL_CONFIDENTIAL_VAULT, ...JSON.parse(saved) };
    } catch {
      return INITIAL_CONFIDENTIAL_VAULT;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CONFIDENTIAL_VAULT_STORAGE_KEY, JSON.stringify(confidentialVault));
    } catch (e) {}
  }, [confidentialVault]);

  const readVaultEntry = (tenderId, quarterPeriod, companyId) => {
    const key = getVaultEntryKey(tenderId, quarterPeriod, companyId);
    return decodeVaultPayload(confidentialVault[key]);
  };

  const writeVaultEntry = (tenderId, quarterPeriod, companyId, entryObj) => {
    const key = getVaultEntryKey(tenderId, quarterPeriod, companyId);
    const encoded = encodeVaultPayload(entryObj);
    setConfidentialVault((prev) => ({
      ...prev,
      [key]: encoded,
    }));
  };

  const [tenders, setTenders] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_files');
      if (!saved) return INITIAL_TENDERS;
      const parsed = JSON.parse(saved);
      const mappedList = parsed.map((t, idx) => {
        // Migrate any legacy PENDING_CMO status directly to PENDING_PHARMACIST without losing data
        const migratedStatus = t.status === 'PENDING_CMO' ? 'PENDING_PHARMACIST' : (t.status || 'PENDING_PHARMACIST');
        const isForwardedByPharmacist =
          typeof t.chiefPharmacistForwarded === 'boolean'
            ? t.chiefPharmacistForwarded
            : migratedStatus !== 'PENDING_PHARMACIST';
        const extractedWard =
          t.wardName ||
          (t.tenderFileNo?.match(/R\.No:\d+\/([^/]+)\//)?.[1]) ||
          (t.title?.includes('–') ? t.title.split('–')[0].trim() : 'Cemonce Center');
        const isIndentEntry =
          Boolean(t.isIndentRequisition) ||
          /INDENT/i.test(String(t.indentRefNo || t.originalRefNo || t.tenderFileNo || ''));
        const isPreTenderAssistantStage =
          !isIndentEntry &&
          t.id !== 'tnd-1' &&
          (migratedStatus === 'WARD_PENDING' || migratedStatus === 'DRAFT' || migratedStatus === 'PENDING_PHARMACIST' || migratedStatus === 'PHARMACIST_PENDING');
        const defaultQuarter =
          t.id === 'tnd-1'
            ? t.quarterPeriod || 'Quarter 3'
            : isIndentEntry
            ? t.quarterPeriod || 'Quarter 4'
            : isPreTenderAssistantStage
            ? ''
            : t.quarterPeriod || '';
        const openingStatus = t.tenderOpeningStatus || (isPreTenderAssistantStage ? 'Not Opened' : 'Opened');
        // Redact any unverified quotation rates from client state so rates are never exposed before OTP verification
        const rawQuotations = isPreTenderAssistantStage ? [] : (t.quotations || []);
        const sanitizedQuotations = rawQuotations.map((q) => {
          const isVerified = q.participationStatus === 'OTP_VERIFIED' || q.otpVerificationStatus === 'Verified';
          const isAllowedToDisclose = isVerified && openingStatus === 'Opened';
          const matchedDef = INITIAL_COMPANIES.find((ic) => ic.id === q.companyId || ic.email === q.email);
          const realName = (q.companyName && /^Company\s+\d+/i.test(q.companyName.trim()) && matchedDef)
            ? matchedDef.name
            : (q.companyName || matchedDef?.name || 'Company');
          const realEmail = (q.email && /^company\d+@/i.test(q.email.trim()) && matchedDef)
            ? matchedDef.email
            : (q.email || matchedDef?.email || '');

          return {
            ...q,
            companyName: realName,
            email: realEmail,
            quarterPeriod: q.quarterPeriod || defaultQuarter,
            emailDispatchStatus: q.emailDispatchStatus || (q.isSubmitted ? 'Sent' : 'Pending'),
            emailSentDate: q.emailSentDate || (q.isSubmitted ? '25-10-2026' : ''),
            emailDeliveryStatus: q.emailDeliveryStatus || (q.isSubmitted ? 'Delivered' : 'Unknown'),
            quotationReceivedStatus: q.quotationReceivedStatus || (q.isSubmitted ? 'Received' : 'Not Received'),
            otpDispatchStatus: q.otpDispatchStatus || (q.isSubmitted ? 'Sent' : 'Not Sent'),
            otpVerificationStatus: isVerified ? 'Verified' : (q.otpVerificationStatus === 'Failed' ? 'Failed' : 'Pending'),
            quotationRateVisibility: isAllowedToDisclose ? 'Available' : 'Locked',
            rates: isAllowedToDisclose ? (q.rates || {}) : {},
          };
        });
        return {
          ...t,
          items: (t.items || []).map((it) => {
            if (isPreTenderAssistantStage) {
              return {
                ...it,
                quarter: '',
                approvedCompany: null,
                lowestCompany: null,
                approvedRate: null,
                lowestRate: null,
                tnmscRate: migratedStatus === 'WARD_PENDING' || migratedStatus === 'DRAFT' ? 0 : Number(it.tnmscRate || 0),
                oldRate: migratedStatus === 'WARD_PENDING' || migratedStatus === 'DRAFT' ? 0 : Number(it.oldRate || 0),
                marketRate: migratedStatus === 'WARD_PENDING' || migratedStatus === 'DRAFT' ? 0 : Number(it.marketRate || 0),
                approvedRatesByQuarter: {},
              };
            }
            return {
              ...it,
              lowestCompany: (it.lowestCompany && /^Company\s+\d+/i.test(it.lowestCompany.trim()))
                ? null
                : it.lowestCompany,
            };
          }),
          status: migratedStatus,
          chiefPharmacistForwarded: isForwardedByPharmacist,
          forwardedByPharmacistAt: t.forwardedByPharmacistAt || (isForwardedByPharmacist ? '25-10-2026 15:00:00' : null),
          forwardedByPharmacistUser: t.forwardedByPharmacistUser || (isForwardedByPharmacist ? 'Chief Pharmacist (GH Virudhachalam)' : null),
          quarterPeriod: defaultQuarter,
          tenderOpeningStatus: openingStatus,
          wardName: extractedWard,
          doctorName: t.doctorName || 'Dr. R. Karthikeyan, MBBS',
          requirementDate:
            t.requirementDate ||
            (t.tenderFileNo?.match(/Dated:(\d{2}\.\d{2}\.\d{4})/)?.[1]?.replace(/\./g, '/')) ||
            '25/10/2026',
          originalRefNo: t.originalRefNo || t.tenderFileNo,
          pharmacistNote: t.pharmacistNote ?? t.remarks ?? '',
          uploadedFileName: t.uploadedFileName || '',
          selectedItemIds: Array.isArray(t.selectedItemIds) ? t.selectedItemIds : (t.items || []).map((it) => it.id),
          selectedCompanyIds: Array.isArray(t.selectedCompanyIds)
            ? t.selectedCompanyIds
            : (t.quotations || []).map((q) => q.companyId),
          tenderPeriodFrom: t.tenderPeriodFrom || '25/10/2026',
          tenderPeriodTo: t.tenderPeriodTo || '01/11/2026',
          tenderOpeningDate:
            t.tenderOpeningDate && t.tenderOpeningDate.includes('T')
              ? '26/10/2026'
              : t.tenderOpeningDate || '26/10/2026',
          letterTemplateType: t.letterTemplateType || 'MEDICINE',
          isLocked: Boolean(t.isLocked),
          lockHistory: Array.isArray(t.lockHistory) ? t.lockHistory : [],
          taForwardedToSuperintendent: t.taForwardedToSuperintendent !== undefined ? Boolean(t.taForwardedToSuperintendent) : ['PENDING_SUPERINTENDENT', 'PENDING_JAO', 'PO_GENERATED', 'APPROVED', 'COMPLETED'].includes(migratedStatus),
          supForwardedToJAO: t.supForwardedToJAO !== undefined ? Boolean(t.supForwardedToJAO) : ['PENDING_JAO', 'PO_GENERATED', 'APPROVED', 'COMPLETED'].includes(migratedStatus),
          jaoApproved: t.jaoApproved !== undefined ? Boolean(t.jaoApproved) : ['PO_GENERATED', 'APPROVED', 'COMPLETED'].includes(migratedStatus),
          jaoApprovedDate: t.jaoApprovedDate || null,
          jaoApprovedBy: t.jaoApprovedBy || null,
          jaoApprovedRates: Array.isArray(t.jaoApprovedRates) ? t.jaoApprovedRates : [],
          companyDispatches: t.companyDispatches || {},
          quotations: sanitizedQuotations,
          quotationsByQuarter: t.quotationsByQuarter || {},
          dispatchesByQuarter: t.dispatchesByQuarter || {},
          refCode:
            t.refCode ||
            (t.tenderFileNo?.match(/R\.No:(\d+)/)?.[1] ||
              t.tenderFileNo?.match(/\/(\d{3})\b/)?.[1] ||
              String(126 + idx)),
        };
      });
      const hasIndentSeed = mappedList.some(
        (t) => t && (t.isIndentRequisition || /INDENT/i.test(String(t.indentRefNo || t.originalRefNo || t.tenderFileNo || '')))
      );
      const defaultIndentSeed = INITIAL_TENDERS.find((t) => t.id === 'tnd-indent-1');
      return !hasIndentSeed && defaultIndentSeed ? [...mappedList, defaultIndentSeed] : mappedList;
    } catch {
      return INITIAL_TENDERS;
    }
  });

  const [masterItems, setMasterItems] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_master_items');
      return saved ? JSON.parse(saved) : INITIAL_MASTER_ITEMS;
    } catch {
      return INITIAL_MASTER_ITEMS;
    }
  });

  const [emailLogs, setEmailLogs] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_emails');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('ghvdm_etender_companies', JSON.stringify(companies));
  }, [companies]);

  useEffect(() => {
    localStorage.setItem('ghvdm_etender_files', JSON.stringify(tenders));
  }, [tenders]);

  useEffect(() => {
    localStorage.setItem('ghvdm_etender_master_items', JSON.stringify(masterItems));
  }, [masterItems]);

  useEffect(() => {
    localStorage.setItem('ghvdm_etender_emails', JSON.stringify(emailLogs));
  }, [emailLogs]);

  // Active Sub-View ('HUB' = Image 2 Main Screen, or specific dashboard/portal)
  const [activeView, setActiveView] = useState('HUB');
  const [showApprovedItemModal, setShowApprovedItemModal] = useState(false);
  const [approvedItemSearch, setApprovedItemSearch] = useState('');
  // Ward Dashboard – Requirement Type Selection ('INDENT_PREP' | 'NEW_REQ') persisted in localStorage
  const [wmoSubTab, setWmoSubTab] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_wmo_selected_req_type');
      return saved === 'NEW_REQ' || saved === 'INDENT_PREP' ? saved : 'INDENT_PREP';
    } catch {
      return 'INDENT_PREP';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ghvdm_wmo_selected_req_type', wmoSubTab);
    } catch {}
  }, [wmoSubTab]);

  // Persistent, Immutable Draft Reference Numbers for Indent vs Quotation (generated ONLY when that option is selected / new entry started)
  const [wmoLockedIndentRef, setWmoLockedIndentRef] = useState(() => {
    try {
      const raw = localStorage.getItem('ghvdm_wmo_locked_indent_ref_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [wmoLockedQuotationRef, setWmoLockedQuotationRef] = useState(() => {
    try {
      const raw = localStorage.getItem('ghvdm_wmo_locked_quotation_ref_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [indentSearchName, setIndentSearchName] = useState('');
  const [indentSearchCompany, setIndentSearchCompany] = useState('ALL');
  const [indentSearchUnit, setIndentSearchUnit] = useState('ALL');
  const [indentSelectedWard, setIndentSelectedWard] = useState('Male Ward – 1 (M1)');
  const [indentCategoryFilter, setIndentCategoryFilter] = useState('ALL'); // 'ALL' | 'MEDICINES' | 'SURGICAL' | 'EQUIPMENT' | 'TENDER_TABLE'
  // New Entry starts with an empty requisition list (no default pre-populated items)
  const [indentCartItems, setIndentCartItems] = useState([]);

  // Real-time Multi-Tab Synchronisation for Workflow Auto-Lock & JAO Final Approval
  const [refMappingRefreshTick, setRefMappingRefreshTick] = useState(0);
  useEffect(() => {
    const handleStorageSync = (e) => {
      if (e.key === 'ghvdm_etender_files' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setTenders(parsed);
        } catch {}
      }
      if (
        !e.key ||
        e.key === 'ghvdm_ref_company_links_v1' ||
        e.key === 'ghvdm_etender_active_companies_v1' ||
        e.key === 'ghvdm_company_master_overrides_v1'
      ) {
        setRefMappingRefreshTick((t) => t + 1);
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);
  const [showApprovedRateTable, setShowApprovedRateTable] = useState(false);
  const [selectedCompanyForPortal, setSelectedCompanyForPortal] = useState(null);
  const [bannerMsg, setBannerMsg] = useState('');

  // Company Registration Form State (Matching Image 2 Left Panel + Address/City-State-PIN)
  const [compName, setCompName] = useState('');
  const [compAddress, setCompAddress] = useState('');
  const [compCityStatePin, setCompCityStatePin] = useState('');
  const [compEmail, setCompEmail] = useState('');
  const [compGst, setCompGst] = useState('');
  const [compMobile, setCompMobile] = useState('');
  const [compUsername, setCompUsername] = useState('');
  const [compPassword, setCompPassword] = useState('123456');
  const [showCompPassword, setShowCompPassword] = useState(false);
  const [compOtp, setCompOtp] = useState('');
  const [generatedCompOtp, setGeneratedCompOtp] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);

  // Billing Register Company Master Selective Onboarding State
  const [billingMasterCompanies, setBillingMasterCompanies] = useState([]);
  const [masterSearchInput, setMasterSearchInput] = useState('');
  const [confirmAddMasterComp, setConfirmAddMasterComp] = useState(null);
  const [showMasterSearchModal, setShowMasterSearchModal] = useState(false);

  // Strictly resolve companies mapped ONLY to a specific Tender's Reference Number (bound to Ref.No + Database ID)
  const getMappedCompaniesForTender = (tenderObj, fallbackGlobalList = companies) => {
    if (!tenderObj) return [];
    const refNo = tenderObj.originalRefNo || tenderObj.tenderFileNo || '';
    if (!refNo) return [];
    const refInfo = getCompaniesForReferenceNumber(refNo, fallbackGlobalList, tenderObj.id);
    if (!refInfo || !Array.isArray(refInfo.companies)) return [];
    const dedupedByName = new Map();
    refInfo.companies.forEach((mc) => {
      if (!mc || mc.isActive === false || mc.status === 'Inactive') return;
      const formatted = toActiveEtenderCompany(mc);
      if (!formatted) return;
      const normKey = String(formatted.name || formatted.id || '').trim().toUpperCase().replace(/\s+/g, ' ');
      if (normKey && !dedupedByName.has(normKey)) {
        dedupedByName.set(normKey, formatted);
      }
    });
    return Array.from(dedupedByName.values());
  };

  const syncEtenderCompaniesWithMaster = async () => {
    try {
      const [masterList, mappedList] = await Promise.all([
        fetchMasterCompanies(''),
        fetchEtenderMappedCompanies('')
      ]);
      setBillingMasterCompanies(Array.isArray(masterList) ? masterList : []);

      if (Array.isArray(mappedList)) {
        const dedupedByName = new Map();
        mappedList.forEach((mc) => {
          if (!mc || mc.isActive === false || mc.status === 'Inactive') return;
          const formatted = toActiveEtenderCompany(mc);
          if (!formatted) return;
          const normKey = String(formatted.name || '').trim().toUpperCase().replace(/\s+/g, ' ');
          if (normKey && !dedupedByName.has(normKey)) {
            dedupedByName.set(normKey, formatted);
          }
        });

        const strictActiveList = Array.from(dedupedByName.values());
        setCompanies(strictActiveList);
        setRefMappingRefreshTick((t) => t + 1);

        // Synchronise selectedCompanyIds on tenders strictly from each tender's Reference Number mapping
        setTenders((prevTenders) =>
          prevTenders.map((t) => {
            const refNo = t.originalRefNo || t.tenderFileNo || '';
            const refInfo = getCompaniesForReferenceNumber(refNo, strictActiveList, t.id);
            const mappedForThisRef = (refInfo.companies || [])
              .map(toActiveEtenderCompany)
              .filter(Boolean);
            const mappedCompIds = mappedForThisRef.map((c) => c.id);
            return {
              ...t,
              selectedCompanyIds: mappedCompIds,
              refLinkedCompanies: refInfo.companies || [],
              refCompaniesLocked: Boolean(refInfo.locked),
            };
          })
        );
      }
    } catch (e) {
      console.error('Error syncing E-Tender companies with Master:', e);
    }
  };

  useEffect(() => {
    syncEtenderCompaniesWithMaster();
    try {
      const channel = new BroadcastChannel('hospital_company_sync');
      channel.onmessage = (event) => {
        if (
          event.data?.type === 'COMPANIES_UPDATED' ||
          event.data?.type === 'ETENDER_COMPANIES_UPDATED' ||
          event.data?.type === 'COMPANY_APPROVED'
        ) {
          syncEtenderCompaniesWithMaster();
          try {
            const latestTendersRaw = localStorage.getItem('ghvdm_etender_files');
            if (latestTendersRaw) {
              const latestParsed = JSON.parse(latestTendersRaw);
              if (Array.isArray(latestParsed) && latestParsed.length > 0) {
                setTenders(latestParsed);
              }
            }
          } catch {}
        }
      };
      return () => channel.close();
    } catch (e) {}
  }, []);

  // Portal Login / Staff Registration State
  const [loginEmail, setLoginEmail] = useState('Admin');
  const [loginPassword, setLoginPassword] = useState('123456');
  const [regRole, setRegRole] = useState('Ward Medical Officer');
  const [regStaffName, setRegStaffName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPassword, setRegPassword] = useState('123456');
  const [regConfirmPassword, setRegConfirmPassword] = useState('123456');

  // WMO New Requirement Form State
  const [wmoTitle, setWmoTitle] = useState('');
  const [wmoWardName, setWmoWardName] = useState('Male Ward – 1 (M1)');
  const [wmoDoctorName, setWmoDoctorName] = useState(() => {
    try {
      return localStorage.getItem('ghvdm_wmo_doctor_name') || 'Dr. R. Karthikeyan, MBBS, MD';
    } catch {
      return 'Dr. R. Karthikeyan, MBBS, MD';
    }
  });
  useEffect(() => {
    try {
      if (wmoDoctorName && wmoDoctorName.trim()) {
        localStorage.setItem('ghvdm_wmo_doctor_name', wmoDoctorName.trim());
      }
    } catch {}
  }, [wmoDoctorName]);

  const [wmoFormLocked, setWmoFormLocked] = useState(false);
  const [wmoCategory, setWmoCategory] = useState('Medicine Procurement (மருந்துகள் கொள்முதல்)');
  const [wmoCustomCategory, setWmoCustomCategory] = useState('');
  const [showCategoryList, setShowCategoryList] = useState(false);
  const [generatedSeqNo, setGeneratedSeqNo] = useState('001');
  const [generatedAutoNo, setGeneratedAutoNo] = useState('');
  const [generatedIndentSeqNo, setGeneratedIndentSeqNo] = useState('001');
  const [generatedIndentAutoNo, setGeneratedIndentAutoNo] = useState('');
  const [wmoUploadedFile, setWmoUploadedFile] = useState(null);
  const wmoFileInputRef = useRef(null);
  // Quotation Side Manual Dates & Quotation Slot (Quarter 1-4 selection removed from Ward MO Quotation Side)
  const [wmoTenderOpenDate, setWmoTenderOpenDate] = useState('05-11-2026');
  const [wmoQuotationSubDate, setWmoQuotationSubDate] = useState('04-11-2026');
  const [wmoQuotationRecDate, setWmoQuotationRecDate] = useState('04-11-2026');
  const [wmoSelectedQuotationSlot, setWmoSelectedQuotationSlot] = useState('Quotation 1');
  // Blank initial row for New Entry (no pre-populated default Paracetamol / Amoxicillin items)
  const [wmoRows, setWmoRows] = useState([
    { batchNo: 'B-001-01', itemName: '', unit: 'Box', availableStock: 0, requiredQty: 1, tnmscRate: 0, marketRate: 0 },
  ]);
  const [wmoExpandedRefId, setWmoExpandedRefId] = useState(null);
  const [wmoActiveSuggestRowIdx, setWmoActiveSuggestRowIdx] = useState(null);
  const [wmoSuggestHighlightIdx, setWmoSuggestHighlightIdx] = useState(0);
  const [wmoLastSavedId, setWmoLastSavedId] = useState(null);
  const [pharmacistShowLetter, setPharmacistShowLetter] = useState(false);
  const [taShowWmoLetter, setTaShowWmoLetter] = useState(false);
  const [activeUtilityPanel, setActiveUtilityPanel] = useState(null); // 'STATUS' | 'MASTER' | 'AUDIT' | 'BACKUP' | null
  const [taShowStatusPanel, setTaShowStatusPanel] = useState(false); // Tender Assistant sidebar: Overall Tender Status tracker
  const [taShowLetterMenu, setTaShowLetterMenu] = useState(false); // Tender Assistant sidebar: Requirement Letter options
  const [taLetterTypeChoice, setTaLetterTypeChoice] = useState('REQUIREMENT'); // Tender Assistant sidebar Letter Type: 'REQUIREMENT' | 'QUOTATION'
  const [taShowQuotationLetter, setTaShowQuotationLetter] = useState(false); // Tender Assistant: quotation letter View pop-up
  const [taDownloadingWmo, setTaDownloadingWmo] = useState(false); // Tender Assistant: Requirement Letter PDF in progress
  const [selectedTenderId, setSelectedTenderId] = useState(tenders[0]?.id || '');

  // Tender Assistant Dashboard State (Modals, Selected Letter Preview Company, New Item / Resend / Lock / Delete)
  const [taPreviewCompanyId, setTaPreviewCompanyId] = useState(companies[0]?.id || 'comp-1');
  const [taLockModalOpen, setTaLockModalOpen] = useState(false);
  const [taUnlockModalOpen, setTaUnlockModalOpen] = useState(false);
  const [taUnlockReason, setTaUnlockReason] = useState('');
  const [taDeleteModalOpen, setTaDeleteModalOpen] = useState(false);
  const [taDeleteMode, setTaDeleteMode] = useState('SELECTED_ITEMS'); // 'SELECTED_ITEMS' | 'TENDER_RECORD'
  const [taDeleteReason, setTaDeleteReason] = useState('');
  const [taEmailConfirmModalOpen, setTaEmailConfirmModalOpen] = useState(false);
  const [taResendModalCompany, setTaResendModalCompany] = useState(null);
  const [taResendReason, setTaResendReason] = useState('');
  const [taOtpModalOpen, setTaOtpModalOpen] = useState(false);
  const [taNewItemName, setTaNewItemName] = useState('');
  const [taNewItemUnit, setTaNewItemUnit] = useState('Box');
  const [taNewItemStock, setTaNewItemStock] = useState(0);
  const [taNewItemQty, setTaNewItemQty] = useState(100);
  const [taNewItemRate, setTaNewItemRate] = useState(0);
  const [taNewItemOldRate, setTaNewItemOldRate] = useState(0);
  const [taNewItemWorkDetails, setTaNewItemWorkDetails] = useState('');
  const [taDownloadingPdf, setTaDownloadingPdf] = useState(false);
  const [taDownloadingImg, setTaDownloadingImg] = useState(false);
  // Company Selection Checkbox state for Quotation/OTP modal (null = all currently included are checked)
  const [taModalSelectedCompIds, setTaModalSelectedCompIds] = useState(null);

  // Registered Requirement Reference Numbers Filter State ('QUOTATION' | 'INDENT' | 'ALL') — Default: 'QUOTATION'
  const [wmoReqListFilter, setWmoReqListFilter] = useState('QUOTATION');

  // Default Chief Pharmacist Declaration / Remarks for Indian Preparation (Indent Verification)
  const DEFAULT_CP_TNMS_DECLARATION =
    'The above-mentioned medicines and medical consumables are not available in TNMS (Tamil Nadu Medical Services) on the date of verification and cannot be procured or supplied through any other available source.';

  // Additional Email ID Configuration for Tender Assistant (Indian Preparation & Official Notifications)
  const [taAdditionalEmailsConfig, setTaAdditionalEmailsConfig] = useState(() => {
    const defaults = {
      hospitalEmail: 'viruthachalamgh@gmail.com',
      additionalEmail1: 'vridhachalamgh@gmail.com',
      additionalEmail2: 'store.ghvdm@gmail.com',
      additionalEmail3: 'ccsmo.ghvdm@gmail.com',
      superintendentEmail: 'superintendent.ghvdm@gmail.com',
      wmoCcEmail: 'wardmo.ghvdm@gmail.com',
      chiefPharmacistCcEmail: 'ghvdmpharmacist@gmail.com',
    };
    try {
      const raw = localStorage.getItem('ghvdm_etender_additional_emails_v1');
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  });

  const handleSaveAdditionalEmailsConfig = () => {
    try {
      localStorage.setItem('ghvdm_etender_additional_emails_v1', JSON.stringify(taAdditionalEmailsConfig));
    } catch {}
    showToast('✓ Additional Email IDs (1, 2, 3) & Official CC Email Configuration saved in Database!');
  };

  // Indian Preparation (Indent) – Email Dispatch Status Logs (with Duplicate Prevention & Retry Support)
  const [indentEmailDispatchLogs, setIndentEmailDispatchLogs] = useState(() => {
    try {
      const raw = localStorage.getItem('ghvdm_indent_email_dispatch_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ghvdm_indent_email_dispatch_v1', JSON.stringify(indentEmailDispatchLogs));
    } catch {}
  }, [indentEmailDispatchLogs]);

  // Indian Preparation (Indent) – Complete Workflow Audit Trail
  const [indentAuditTrail, setIndentAuditTrail] = useState(() => {
    try {
      const raw = localStorage.getItem('ghvdm_indent_audit_trail_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ghvdm_indent_audit_trail_v1', JSON.stringify(indentAuditTrail));
    } catch {}
  }, [indentAuditTrail]);

  const appendIndentAuditLog = (actionCode, refNo, actor, details) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const entry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`,
      actionCode,
      refNo: refNo || '—',
      actor: actor || loginEmail || 'Official',
      details: details || '',
    };
    setIndentAuditTrail((prev) => [entry, ...prev]);
  };

  // Tender Assistant – Indian Preparation UI State (without affecting existing Quotation UI)
  const [taIndentReqTableExpanded, setTaIndentReqTableExpanded] = useState(true);
  const [taIndentSendCompanyOpen, setTaIndentSendCompanyOpen] = useState(false);
  const [taIndentSelectedCompanyTab, setTaIndentSelectedCompanyTab] = useState('ALL');
  const [taDownloadingIndentPdf, setTaDownloadingIndentPdf] = useState(false);

  // Resolve a Ward Master Entry from any Ward Code or Full Ward Name (identifies old records by Ward Code without changing existing codes)
  const resolveWardMasterEntry = (wardStr) => {
    const s = String(wardStr || '').trim();
    if (!s) return HOSPITAL_WARD_MASTER_OPTIONS[0];
    const norm = s.toLowerCase().replace(/[-–—]/g, '-').replace(/\s+/g, ' ').trim();
    const parenMatch = s.match(/\(([^)]+)\)/);
    const parenCode = parenMatch && parenMatch[1] ? parenMatch[1].trim().toLowerCase() : '';
    const found = HOSPITAL_WARD_MASTER_OPTIONS.find((w) => {
      const codeLow = w.shortCode.toLowerCase();
      const fullLow = w.fullWardName.toLowerCase().replace(/[-–—]/g, '-').replace(/\s+/g, ' ');
      const valLow = w.value.toLowerCase().replace(/[-–—]/g, '-').replace(/\s+/g, ' ');
      return (
        codeLow === norm ||
        (parenCode && codeLow === parenCode) ||
        fullLow === norm ||
        valLow === norm
      );
    });
    return found || null;
  };

  // Extract Existing Ward Code (Preserves exact Existing Code in Database: M1, M2, F1, F2, LWD, PS1, PS2, SNCU, CH-F, EYE M, EYE F, Ortho 1, 500-M, 500-F, CH-M, HD-M, HD-F, AE-M, AE-F, Fever-M, Fever-F, Fever-CH-M, Fever-CH-F)
  const extractWardCode = (wardStr) => {
    const s = String(wardStr || '').trim();
    if (!s) return 'M1';
    const matched = resolveWardMasterEntry(s);
    if (matched) return matched.shortCode;
    const parenMatch = s.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1]) return parenMatch[1].trim();
    return s;
  };

  // Resolve Full Ward Name for Dashboard, Reports, and PDF Letters (while preserving Ward Code in Database)
  const resolveFullWardName = (wardStr, fallbackCode = '') => {
    const matched = resolveWardMasterEntry(wardStr) || resolveWardMasterEntry(fallbackCode);
    if (matched) return matched.fullWardName;
    const s = String(wardStr || fallbackCode || '').trim();
    if (!s) return 'Male Ward – 1';
    return s.replace(/\s*\([^)]+\)\s*$/, '').trim() || s;
  };

  // Identify whether a record is an Indent Requisition or Quotation Requirement based on Reference Number / flag
  const isIndentRecord = (t) => {
    if (!t) return false;
    const ref = String(t.indentRefNo || t.originalRefNo || t.tenderFileNo || '');
    return Boolean(t.isIndentRequisition || /INDENT/i.test(ref));
  };

  // 1. Separate Auto Serial Number Generator for QUOTATION Side (R.No:001/QUOTATION/<Ward Name>/2026)
  const getNextWardSerialNumber = (_wardStr, list = tenders) => {
    const yyyy = String(new Date().getFullYear());
    let maxSerial = 0;
    try {
      const persistedMax = parseInt(localStorage.getItem('ghvdm_etender_quotation_serial_v1') || localStorage.getItem('ghvdm_etender_global_serial_v1') || '0', 10);
      if (!isNaN(persistedMax) && persistedMax > 0 && persistedMax < 100) {
        maxSerial = persistedMax;
      }
    } catch {}
    (list || []).forEach((t) => {
      if (!t || t.isIndentRequisition) return;
      const ref = String(t.originalRefNo || t.tenderFileNo || '');
      const m = ref.match(/R\s*\.?\s*(?:No)?\s*[:.]?\s*(\d+)/i);
      if (m) {
        const seqVal = parseInt(m[1], 10);
        if (!isNaN(seqVal) && seqVal < 100 && seqVal > maxSerial) {
          maxSerial = seqVal;
        }
      } else if (t.refCode) {
        const seqVal = parseInt(t.refCode, 10);
        if (!isNaN(seqVal) && seqVal < 100 && seqVal > maxSerial) {
          maxSerial = seqVal;
        }
      }
    });
    return String(maxSerial + 1).padStart(3, '0');
  };

  // 2. Separate Auto Serial Number Generator for INDENT Preparation Side (R.No:001/Indent/<Ward Name>/2026)
  const getNextIndentSerialNumber = (_wardStr, list = tenders) => {
    let maxSerial = 0;
    try {
      const persistedIndentMax = parseInt(localStorage.getItem('ghvdm_etender_indent_serial_v1') || '0', 10);
      if (!isNaN(persistedIndentMax) && persistedIndentMax > 0 && persistedIndentMax < 100) {
        maxSerial = persistedIndentMax;
      }
    } catch {}
    (list || []).forEach((t) => {
      if (!t) return;
      const ref = String(t.indentRefNo || t.originalRefNo || t.tenderFileNo || '');
      if (t.isIndentRequisition || /\/Indent\//i.test(ref)) {
        const m = ref.match(/R\s*\.?\s*(?:No)?\s*[:.]?\s*(\d+)/i);
        if (m) {
          const seqVal = parseInt(m[1], 10);
          if (!isNaN(seqVal) && seqVal < 100 && seqVal > maxSerial) {
            maxSerial = seqVal;
          }
        }
      }
    });
    return String(maxSerial + 1).padStart(3, '0');
  };

  // Helper: Format Quotation Reference Number -> R.No:001/Quotation/<Ward Name>/2026 Dated:DD-MM-YYYY
  const getFormattedRefLine = (seqNum, wardStr) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const wardCode = extractWardCode(wardStr || wmoWardName || indentSelectedWard || 'Cemonce Center');
    const rawSeq = seqNum !== undefined && seqNum !== null && String(seqNum) !== '126'
      ? String(seqNum)
      : (wmoLockedQuotationRef?.seqNum || getNextWardSerialNumber(wardCode, tenders));
    const paddedSeq = String(rawSeq).padStart(3, '0');
    const datePart = wmoLockedQuotationRef?.dateStr || `${dd}-${mm}-${yyyy}`;
    return `R.No:${paddedSeq}/Quotation/${wardCode}/${yyyy} Dated:${datePart}`;
  };

  // Helper: Format Indent Reference Number -> R.No:001/Indent/<Ward Name>/2026 Dated:DD-MM-YYYY
  const getFormattedIndentRefLine = (seqNum, wardStr) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const wardCode = extractWardCode(wardStr || indentSelectedWard || wmoWardName || 'Cemonce Center');
    const rawSeq = seqNum !== undefined && seqNum !== null && String(seqNum) !== '126'
      ? String(seqNum)
      : (wmoLockedIndentRef?.seqNum || getNextIndentSerialNumber(wardCode, tenders));
    const paddedSeq = String(rawSeq).padStart(3, '0');
    const datePart = wmoLockedIndentRef?.dateStr || `${dd}-${mm}-${yyyy}`;
    return `R.No:${paddedSeq}/Indent/${wardCode}/${yyyy} Dated:${datePart}`;
  };

  // Allocate & Persist a New Locked Indent Reference Number ONLY when starting a new Indent entry
  const allocateLockedIndentRef = (wardStr, list = tenders) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const dateStr = `${dd}-${mm}-${yyyy}`;
    const rawWard = wardStr || indentSelectedWard || wmoWardName || 'Male Ward – 1 (M1)';
    const wardCode = extractWardCode(rawWard);
    const fullWardName = resolveFullWardName(rawWard, wardCode);
    const seqNum = getNextIndentSerialNumber(wardCode, list);
    const refNo = `R.No:${seqNum}/Indent/${wardCode}/${yyyy}`;
    const fullLine = `${refNo} Dated:${dateStr}`;
    const obj = { seqNum, wardCode, fullWardName, year: yyyy, dateStr, refNo, fullLine };
    setWmoLockedIndentRef(obj);
    setGeneratedIndentSeqNo(seqNum);
    setGeneratedIndentAutoNo(fullLine);
    try {
      localStorage.setItem('ghvdm_wmo_locked_indent_ref_v1', JSON.stringify(obj));
      localStorage.setItem('ghvdm_etender_indent_serial_v1', String(parseInt(seqNum, 10) || 1));
    } catch {}
    return obj;
  };

  // Allocate & Persist a New Locked Quotation Reference Number ONLY when starting a new Quotation entry
  const allocateLockedQuotationRef = (wardStr, list = tenders) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const dateStr = `${dd}-${mm}-${yyyy}`;
    const rawWard = wardStr || wmoWardName || indentSelectedWard || 'Male Ward – 1 (M1)';
    const wardCode = extractWardCode(rawWard);
    const fullWardName = resolveFullWardName(rawWard, wardCode);
    const seqNum = getNextWardSerialNumber(wardCode, list);
    const refNo = `R.No:${seqNum}/Quotation/${wardCode}/${yyyy}`;
    const fullLine = `${refNo} Dated:${dateStr}`;
    const obj = { seqNum, wardCode, fullWardName, year: yyyy, dateStr, refNo, fullLine };
    setWmoLockedQuotationRef(obj);
    setGeneratedSeqNo(seqNum);
    setGeneratedAutoNo(fullLine);
    try {
      localStorage.setItem('ghvdm_wmo_locked_quotation_ref_v1', JSON.stringify(obj));
      localStorage.setItem('ghvdm_etender_quotation_serial_v1', String(parseInt(seqNum, 10) || 1));
      localStorage.setItem('ghvdm_etender_global_serial_v1', String(parseInt(seqNum, 10) || 1));
    } catch {}
    return obj;
  };

  // Automatically ensure ONLY the currently selected Requirement Type has a locked Reference Number (never generate for the unselected option)
  useEffect(() => {
    if (wmoSubTab === 'INDENT_PREP') {
      if (!wmoLockedIndentRef || !wmoLockedIndentRef.seqNum) {
        allocateLockedIndentRef(indentSelectedWard || wmoWardName || 'Male Ward – 1 (M1)', tenders);
      }
    } else if (wmoSubTab === 'NEW_REQ') {
      setWmoReqListFilter('QUOTATION');
      if (!wmoLockedQuotationRef || !wmoLockedQuotationRef.seqNum) {
        allocateLockedQuotationRef(wmoWardName || indentSelectedWard || 'Male Ward – 1 (M1)', tenders);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wmoSubTab]);

  const CATEGORY_OPTIONS = [
    'Medicine Procurement (மருந்துகள் கொள்முதல்)',
    'Medical Equipment Repair (மருத்துவ உபகரணங்கள் பழுதுபார்த்தல்)',
    'Electrical Equipment Repair (மின் சாதனங்கள் பழுதுபார்த்தல்)',
    'Pipeline Repair (பைப் லைன் சரிசெய்தல்)',
    'Others (மற்றவை)',
  ];

  const isOthersCategorySelected = (val) => {
    const v = String(val || '').trim().toLowerCase();
    return v === 'others' || v === 'others (மற்றவை)' || v.startsWith('others') || v.includes('மற்றவை');
  };

  const resolveEffectiveWmoCategory = (catVal = wmoCategory, customVal = wmoCustomCategory) => {
    if (isOthersCategorySelected(catVal)) {
      const cleanCustom = String(customVal || '').trim();
      return cleanCustom || 'Others (மற்றவை)';
    }
    return String(catVal || 'Medicine Procurement (மருந்துகள் கொள்முதல்)').trim();
  };

  // Normalize category string to one of the 4 keys or custom
  const resolveCategoryKey = (val) => {
    const v = (val || '').toLowerCase();
    if (isOthersCategorySelected(v)) return 'CUSTOM';
    if (v.includes('medical equipment') || v.includes('மருத்துவ உபகரண')) return 'Medical Equipment Repair';
    if (v.includes('electrical') || v.includes('மின் சாதன')) return 'Electrical Equipment Repair';
    if (v.includes('pipeline') || v.includes('பைப் லைன்')) return 'Pipeline Repair';
    if (v.includes('medicine') || v.includes('மருந்து') || !v.trim()) return 'Medicine Procurement';
    return 'CUSTOM';
  };

  // Helper: Generate Official Tamil Letter Data for the 4 Categories
  const getOfficialLetterDetails = (categoryValue, rowsList) => {
    const catKey = resolveCategoryKey(categoryValue);
    const validRows = (rowsList || []).filter((r) => r.itemName && r.itemName.trim() !== '');
    const defaultFallbacks = {
      'Medicine Procurement': ['Paracetamol Tablets IP 500mg (10×10)', 'Amoxicillin Capsules IP 500mg'],
      'Medical Equipment Repair': ['Oxygen Concentrator', 'Suction Machine'],
      'Electrical Equipment Repair': ['AC', 'Refrigerator'],
      'Pipeline Repair': ['Water Supply Pipe Line', 'Drainage Pipe Line'],
    };
    const fallbackPair = defaultFallbacks[catKey] || defaultFallbacks['Medicine Procurement'];

    let itemPairText = '';
    if (validRows.length >= 2) {
      itemPairText = `${validRows[0].itemName.trim()} மற்றும் ${validRows[1].itemName.trim()}`;
    } else if (validRows.length === 1) {
      itemPairText = validRows[0].itemName.trim();
    } else {
      itemPairText = `${fallbackPair[0]} மற்றும் ${fallbackPair[1]}`;
    }

    const tableRows =
      validRows.length > 0
        ? validRows.map((r, idx) => ({
            slNo: idx + 1,
            batchNo: r.batchNo || `B-${generatedSeqNo || 126}-${String(idx + 1).padStart(2, '0')}`,
            itemName: r.itemName.trim(),
            unit: String(r.unit || '1 No').trim(),
            requiredQty: String(r.requiredQty ?? 1).replace(/[^0-9.]/g, '') || String(r.requiredQty ?? 1),
          }))
        : [
            {
              slNo: 1,
              batchNo: `B-${generatedSeqNo || 126}-01`,
              itemName: fallbackPair[0],
              unit: catKey === 'Medicine Procurement' ? 'Box' : catKey === 'Pipeline Repair' ? 'Job' : '1 No',
              requiredQty: catKey === 'Medicine Procurement' ? '200' : '1',
            },
            {
              slNo: 2,
              batchNo: `B-${generatedSeqNo || 126}-02`,
              itemName: fallbackPair[1],
              unit: catKey === 'Medicine Procurement' ? 'Box' : catKey === 'Pipeline Repair' ? 'Job' : '1 No',
              requiredQty: catKey === 'Medicine Procurement' ? '100' : '1',
            },
          ];

    if (catKey === 'Medical Equipment Repair') {
      return {
        badgeTitle: '2. மருத்துவ உபகரணங்கள் பழுதுநீக்கம் கடிதம்',
        badgeBg: '#dcfce7',
        badgeColor: '#14532d',
        subject: `அரசு மருத்துவமனை, விருத்தாசலம் – ${itemPairText} உள்ளிட்ட மருத்துவ உபகரணங்கள் பழுதடைந்துள்ளதால், பழுதுநீக்கம் செய்து பயன்பாட்டிற்குக் கொண்டுவரக் கோருதல் – தொடர்பாக.`,
        paragraphs: [
          `அரசு மருத்துவமனை, விருத்தாசலம் – எமது வார்டில் சிகிச்சை பெற்று வரும் நோயாளிகளின் அவசர மருத்துவப் பயன்பாட்டிற்காக உள்ள ${itemPairText} உள்ளிட்ட மருத்துவ உபகரணங்கள் தற்போது பழுதடைந்து செயல்படாத நிலையில் உள்ளன.`,
          `எனவே, நோயாளிகளின் உயிர்காக்கும் மருத்துவச் சிகிச்சை தடையின்றி நடைபெற, கீழ்க்கண்ட மருத்துவ உபகரணங்களை விரைந்து பழுதுநீக்கம் செய்து மீண்டும் பயன்பாட்டிற்குக் கொண்டுவர நடவடிக்கை எடுக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.`,
        ],
        attachmentLabel: 'பழுதடைந்த மருத்துவ உபகரணங்களின் பட்டியல்.',
        tableRows,
      };
    }

    if (catKey === 'Electrical Equipment Repair') {
      return {
        badgeTitle: '3. மின் சாதனங்கள் பழுதுநீக்கம் கடிதம்',
        badgeBg: '#fef3c7',
        badgeColor: '#78350f',
        subject: `அரசு மருத்துவமனை, விருத்தாசலம் – ${itemPairText} உள்ளிட்ட மின் சாதனங்கள் பழுதடைந்துள்ளதால், பழுதுநீக்கம் செய்யக் கோருதல் – தொடர்பாக.`,
        paragraphs: [
          `அரசு மருத்துவமனை, விருத்தாசலம் – எமது வார்டில் பயன்பாட்டில் உள்ள ${itemPairText} உள்ளிட்ட மின் சாதனங்கள் தற்போது பழுதடைந்து செயல்படாத நிலையில் உள்ளன.`,
          `எனவே, நோயாளிகள் மற்றும் மருத்துவப் பணியாளர்களின் நலன் கருதியும், வார்டுப் பணிகள் தடையின்றி நடைபெறவும், கீழ்க்கண்ட மின் சாதனங்களை விரைந்து பழுதுநீக்கம் செய்து பயன்பாட்டிற்குக் கொண்டுவர நடவடிக்கை எடுக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.`,
        ],
        attachmentLabel: 'பழுதடைந்த மின் சாதனங்களின் பட்டியல்.',
        tableRows,
      };
    }

    if (catKey === 'Pipeline Repair') {
      return {
        badgeTitle: '4. பைப் லைன் சரிசெய்தல் கடிதம்',
        badgeBg: '#fce7f3',
        badgeColor: '#831843',
        subject: `அரசு மருத்துவமனை, விருத்தாசலம் – ${itemPairText} உள்ளிட்ட பைப் லைன் தொடர்பான பழுதுகளைச் சரிசெய்யக் கோருதல் – தொடர்பாக.`,
        paragraphs: [
          `அரசு மருத்துவமனை, விருத்தாசலம் – எமது வார்டு பகுதியில் உள்ள ${itemPairText} உள்ளிட்ட பைப் லைன் இணைப்புகளில் பழுது ஏற்பட்டுள்ளதால், குடிநீர் மற்றும் கழிவுநீர் வெளியேற்றத்தில் சிரமம் ஏற்பட்டுள்ளது.`,
          `எனவே, மருத்துவமனை சுகாதாரம் மற்றும் நோயாளிகளின் நலன் கருதி, கீழ்க்காணும் பைப் லைன் தொடர்பான பழுதுகளை உடனடியாகச் சரிசெய்து தருமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.`,
        ],
        attachmentLabel: 'பைப் லைன் பழுதுகள் மற்றும் தேவையான பொருட்களின் பட்டியல்.',
        tableRows,
      };
    }

    if (catKey === 'CUSTOM') {
      return {
        badgeTitle: `${categoryValue} கடிதம்`,
        badgeBg: '#e0e7ff',
        badgeColor: '#1e1b4b',
        subject: `அரசு மருத்துவமனை, விருத்தாசலம் – ${itemPairText} உள்ளிட்ட (${categoryValue}) தேவைகளை நிறைவேற்றக் கோருதல் – தொடர்பாக.`,
        paragraphs: [
          `அரசு மருத்துவமனை, விருத்தாசலம் – எமது வார்டில் நோயாளிகளின் சிகிச்சை மற்றும் வார்டுப் பயன்பாட்டிற்காகத் தேவைப்படும் ${itemPairText} உள்ளிட்ட (${categoryValue}) பணிகள் / பொருட்களை விரைந்து ஏற்பாடு செய்து தருமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.`,
        ],
        attachmentLabel: 'தேவையான பொருட்களின் பட்டியல்.',
        tableRows,
      };
    }

    // Default: 1. Medicine Procurement
    return {
      badgeTitle: '1. மருந்துகள் கொள்முதல் கடிதம்',
      badgeBg: '#dbeafe',
      badgeColor: '#1e3a8a',
      subject: `அரசு மருத்துவமனை, விருத்தாசலம் – ${itemPairText} உள்ளிட்ட மருந்துகள் மருந்தகப் பிரிவில் இருப்பு இல்லாததால், உள்ளூர் கொள்முதல் மூலம் வாங்கக் கோருதல் – தொடர்பாக.`,
      paragraphs: [
        `வணக்கம். அரசு மருத்துவமனை, விருத்தாசலம் – எமது வார்டில் உள்நோயாளிகளாகச் சிகிச்சை பெற்று வரும் நோயாளிகளுக்குத் தேவையான ${itemPairText} உள்ளிட்ட மருந்துகள் தற்போது மருத்துவமனை மருந்தகப் பிரிவில் இருப்பு இல்லாததால், நோயாளிகளின் அவசர மருத்துவச் சிகிச்சைக்காகக் கீழ்க்காணும் மருந்துகளை உள்ளூர் கொள்முதல் (Local Purchase) மூலம் வாங்கி வழங்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.`,
      ],
      attachmentLabel: 'தேவையான மருந்துகளின் பட்டியல்.',
      tableRows,
    };
  };

  // Persist updated Medical Officer Name to Database (localStorage + all active Ward MO records)
  const handleUpdateWmoDoctorName = (newNameStr = wmoDoctorName) => {
    const cleanName = String(newNameStr || '').trim();
    if (!cleanName) {
      alert('Please enter the Medical Officer Name (Dr. ...) to update.');
      return;
    }
    setWmoDoctorName(cleanName);
    try {
      localStorage.setItem('ghvdm_wmo_doctor_name', cleanName);
    } catch {}
    setTenders((prev) => {
      const next = prev.map((t) => ({
        ...t,
        doctorName: cleanName,
      }));
      try {
        localStorage.setItem('ghvdm_etender_files', JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast(`✓ Medical Officer Name updated in Database: ${cleanName}`);
  };

  // Trigger Printable / Downloadable Official Quotation / Requirement Letter Window
  // Always uses the latest updated Medical Officer Name from state / localStorage and Full Ward Name
  const handleDownloadLetter = (customTender = null) => {
    const isCustom = customTender && typeof customTender === 'object' && Array.isArray(customTender.items);
    const effectiveLiveCat = resolveEffectiveWmoCategory(wmoCategory, wmoCustomCategory);
    const targetCategory = isCustom ? (customTender.category || effectiveLiveCat) : effectiveLiveCat;
    const targetRows = isCustom ? customTender.items : wmoRows;
    const letter = getOfficialLetterDetails(targetCategory, targetRows);
    const rawWard = isCustom
      ? (customTender.fullWardName || customTender.wardName || customTender.wardCode || wmoWardName)
      : (wmoWardName || indentSelectedWard);
    const wardLine = resolveFullWardName(rawWard);
    const wardShort = extractWardCode(rawWard);
    const latestStoredDoctor = (() => {
      try {
        return localStorage.getItem('ghvdm_wmo_doctor_name') || '';
      } catch {
        return '';
      }
    })();
    const doctorLine =
      wmoDoctorName.trim() ||
      latestStoredDoctor.trim() ||
      (isCustom ? customTender.doctorName?.trim() : '') ||
      '________________________';

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const seqRaw = isCustom
      ? (customTender.refCode || wmoLockedQuotationRef?.seqNum || generatedSeqNo || getNextWardSerialNumber(wardShort, tenders))
      : (wmoLockedQuotationRef?.seqNum || generatedSeqNo || getNextWardSerialNumber(wardShort, tenders));
    const paddedSeq = String(seqRaw || '001').padStart(3, '0');
    const quotationRefHeader =
      (isCustom && customTender.originalRefNo ? String(customTender.originalRefNo).split(/\s+Dated:/i)[0] : '') ||
      wmoLockedQuotationRef?.refNo ||
      `R.No:${paddedSeq}/Quotation/${wardLine}/${yyyy}`;
    const quotationDateHeader = `Dated: ${wmoLockedQuotationRef?.dateStr || `${dd}-${mm}-${yyyy}`}`;
    const attachedFileName = isCustom
      ? (customTender.uploadedFileName || '')
      : (wmoUploadedFile?.name || '');
    const htmlContent = `<!DOCTYPE html>
<html lang="ta">
<head>
  <meta charset="UTF-8" />
  <title>${letter.badgeTitle} - GH Virudhachalam</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body {
      font-family: 'Noto Sans Tamil', 'Latha', 'Vijaya', 'Arial Unicode MS', sans-serif;
      color: #0f172a;
      line-height: 1.65;
      margin: 0;
      padding: 20px;
      background: #f8fafc;
    }
    .page-box {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #334155;
      padding: 26px 30px;
      box-sizing: border-box;
    }
    .top-badge {
      display: block;
      width: fit-content;
      margin: 0 auto 12px auto;
      padding: 6px 26px;
      border-radius: 8px;
      background: ${letter.badgeBg};
      color: ${letter.badgeColor};
      font-weight: 800;
      font-size: 18px;
      text-align: center;
      white-space: nowrap;
    }
    .hosp-title {
      text-align: center;
      font-weight: 800;
      font-size: 16px;
      margin-bottom: 18px;
    }
    .addr-grid {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 16px;
      font-size: 14px;
    }
    .addr-box {
      width: 48%;
    }
    .addr-heading {
      font-weight: 800;
      margin-bottom: 4px;
    }
    .salutation-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 16px;
      margin: 12px 0 12px 0;
    }
    .salutation {
      font-weight: 800;
      font-size: 14px;
      white-space: nowrap;
    }
    .ref-line {
      flex: 1;
      text-align: center;
      font-weight: 900;
      font-size: 14.5px;
      color: #b91c1c;
      border: 1.5px solid #16a34a;
      background: #f0fdf4;
      border-radius: 8px;
      padding: 6px 12px;
      white-space: nowrap;
    }
    .subject {
      margin-left: 28px;
      margin-bottom: 14px;
      font-weight: 800;
      font-size: 14.5px;
    }
    .body-para {
      text-indent: 36px;
      font-size: 14px;
      margin-bottom: 10px;
      text-align: justify;
    }
    .attach-line {
      font-size: 14px;
      margin: 14px 0 10px 0;
    }
    .quotation-table {
      width: 100%;
      table-layout: auto;
      border-collapse: collapse;
      font-size: 13px;
      margin-top: 10px;
    }
    .quotation-table th,
    .quotation-table td {
      border: 1px solid #475569;
      padding: 7px 10px;
      white-space: nowrap !important;
      word-break: keep-all !important;
      overflow-wrap: normal !important;
      vertical-align: middle !important;
    }
    .quotation-table th {
      background: #dbeafe;
      color: #1e3a8a;
      font-weight: 800;
      text-align: center;
    }
    .quotation-table .col-sl {
      width: 1%;
      text-align: center;
    }
    .quotation-table .col-batch {
      width: 1%;
      text-align: center;
    }
    .quotation-table .item-name {
      white-space: nowrap !important;
      width: auto;
      text-align: left;
    }
    .quotation-table .col-unit {
      width: 1%;
      text-align: center;
    }
    .quotation-table .col-qty {
      width: 1%;
      text-align: center;
    }
    .sign-row {
      display: flex;
      justify-content: flex-end;
      margin-top: 26px;
    }
    .sign-block {
      text-align: center;
      font-size: 14px;
      font-weight: 700;
      padding-bottom: 4px;
    }
    .action-bar {
      max-width: 820px;
      margin: 0 auto 14px auto;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      padding: 8px 16px;
      border-radius: 6px;
      border: none;
      font-weight: 700;
      cursor: pointer;
      font-size: 13px;
    }
    .btn-print { background: #1d4ed8; color: #fff; }
    @media print {
      body { background: #fff; padding: 0; }
      .action-bar { display: none !important; }
      .page-box { border: 1.5px solid #000; max-width: 100%; width: 100%; padding: 20px 22px; }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <button class="btn btn-print" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="page-box" id="quotationPageBox">
    <div class="top-badge">${letter.badgeTitle}</div>
    <div class="hosp-title">அரசு மருத்துவமனை, விருத்தாசலம், கடலூர் மாவட்டம்.</div>

    <div class="addr-grid">
      <div class="addr-box">
        <div class="addr-heading">அனுப்புநர் (From),</div>
        <div><strong>${doctorLine}</strong></div>
        <div>Ward Medical Officer,</div>
        <div>வார்டு பெயர் (Ward Name): <strong>${wardLine}</strong></div>
        <div>அரசு மருத்துவமனை, விருத்தாசலம்.</div>
      </div>
      <div class="addr-box">
        <div class="addr-heading">பெறுநர் (To),</div>
        <div>முதன்மைக் குடிமை மருத்துவ அலுவலர் (Chief Civil Surgeon Medical Officer),</div>
        <div>அரசு மருத்துவமனை,</div>
        <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
      </div>
    </div>

    <div class="salutation-row">
      <span class="salutation">மதிப்பிற்குரிய ஐயா,</span>
      <div class="ref-line">
        <div>${quotationRefHeader}</div>
        <div style="color: #166534; font-size: 13.5px; margin-top: 2px;">${quotationDateHeader}</div>
      </div>
    </div>

    <div class="subject">
      பொருள்: ${letter.subject}
    </div>

    ${letter.paragraphs.map((p) => `<div class="body-para">${p}</div>`).join('')}

    <div class="attach-line"><strong>இணைப்பு:</strong> ${letter.attachmentLabel}${attachedFileName ? ` (Uploaded File: ${attachedFileName})` : ''}</div>

    <table class="quotation-table" id="quotationItemsTable">
      <thead>
        <tr>
          <th class="col-sl">Sl. No.</th>
          <th class="col-batch">Batch No.</th>
          <th class="item-name">Name of the Items</th>
          <th class="col-unit">Unit</th>
          <th class="col-qty">Required Qty</th>
        </tr>
      </thead>
      <tbody>
        ${letter.tableRows
          .map(
            (row) => `<tr>
          <td class="col-sl" style="font-weight: 700;">${row.slNo}</td>
          <td class="col-batch" style="font-weight: 700; color: #b91c1c;">${row.batchNo}</td>
          <td class="item-name" style="font-weight: 700;">${row.itemName}</td>
          <td class="col-unit" style="font-weight: 700;">${row.unit}</td>
          <td class="col-qty" style="font-weight: 700;">${row.requiredQty}</td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="sign-row">
      <div class="sign-block">
        <div>இப்படிக்கு,</div>
        <div style="margin-top: 24px;"><strong>${doctorLine}</strong></div>
        <div style="margin-top: 4px;">Ward Medical Officer (${wardLine})</div>
      </div>
    </div>
  </div>
  <script>
    function autoFitQuotationTable() {
      var box = document.getElementById('quotationPageBox');
      var tbl = document.getElementById('quotationItemsTable');
      if (!box || !tbl) return;
      var availWidth = box.clientWidth - 60;
      var fontSize = 13;
      while (tbl.scrollWidth > availWidth && fontSize > 9.5) {
        fontSize -= 0.5;
        tbl.style.fontSize = fontSize + 'px';
        var cells = tbl.querySelectorAll('th, td');
        for (var i = 0; i < cells.length; i++) {
          cells[i].style.padding = fontSize < 11.5 ? '5px 6px' : '6px 8px';
        }
      }
    }
    window.onload = function() {
      autoFitQuotationTable();
      window.addEventListener('resize', autoFitQuotationTable);
      window.addEventListener('beforeprint', autoFitQuotationTable);
      setTimeout(function() {
        autoFitQuotationTable();
        window.print();
      }, 250);
    };
  </script>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=900,height=800');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(htmlContent);
      printWin.document.close();
    } else {
      // Fallback direct HTML download if popup blocked
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${targetCategory.replace(/\s+/g, '_')}_Letter.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast(`Official Quotation Letter generated (${quotationRefHeader} | ${quotationDateHeader})!`);
  };

  // Official Indent Letter – Local Purchase (உள்ளூர் கொள்முதல் கடிதம்) for Indent Preparation Side
  // Format: R.No:001/Indent/<Ward Name>/2026 | Dated: DD-MM-YYYY (with Approved Rate & Estimated Amount)
  const handleDownloadIndentLocalPurchaseLetter = (customItems = null, customTender = null) => {
    const itemsList = Array.isArray(customItems) && customItems.length > 0 ? customItems : indentCartItems;
    const rawWard = (customTender && (customTender.fullWardName || customTender.wardName || customTender.wardCode)) || indentSelectedWard || wmoWardName || 'Male Ward – 1';
    const wardLine = resolveFullWardName(rawWard);
    const wardShort = extractWardCode(rawWard);
    const latestStoredDoctor = (() => {
      try {
        return localStorage.getItem('ghvdm_wmo_doctor_name') || '';
      } catch {
        return '';
      }
    })();
    const doctorLine = wmoDoctorName.trim() || latestStoredDoctor.trim() || 'Dr. R. Karthikeyan, MBBS, MD';
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const seqNum = wmoLockedIndentRef?.seqNum || generatedIndentSeqNo || getNextIndentSerialNumber(wardShort, tenders);
    const paddedSeq = String(seqNum || '001').padStart(3, '0');
    const indentRefHeader = wmoLockedIndentRef?.refNo || `R.No:${paddedSeq}/Indent/${wardShort}/${yyyy}`;
    const indentDateHeader = `Dated: ${wmoLockedIndentRef?.dateStr || `${dd}-${mm}-${yyyy}`}`;
    const totalAmt = (itemsList || []).reduce(
      (s, it) => s + Number(it.approvedRate || 0) * Number(it.requiredQty || 1),
      0
    );

    const htmlContent = `<!DOCTYPE html>
<html lang="ta">
<head>
  <meta charset="UTF-8" />
  <title>WARD INDENT REQUISITION LETTER - ${indentRefHeader}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body {
      font-family: 'Noto Sans Tamil', 'Latha', 'Arial Unicode MS', sans-serif;
      color: #0f172a;
      line-height: 1.65;
      margin: 0;
      padding: 20px;
      background: #f8fafc;
    }
    .page-box {
      max-width: 840px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #1e3a8a;
      padding: 26px 28px;
      box-sizing: border-box;
    }
    .top-badge {
      display: block;
      width: fit-content;
      margin: 0 auto 18px auto;
      padding: 7px 28px;
      border-radius: 8px;
      background: #dbeafe;
      color: #1e3a8a;
      font-weight: 900;
      font-size: 17px;
      text-align: center;
      white-space: nowrap;
    }
    .addr-grid {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 16px;
      font-size: 14px;
    }
    .addr-box { width: 48%; }
    .ref-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f0fdf4;
      border: 1.5px solid #16a34a;
      border-radius: 8px;
      padding: 8px 14px;
      margin: 14px 0;
      font-weight: 900;
      font-size: 14.5px;
      color: #14532d;
      white-space: nowrap;
    }
    table.items-table {
      width: 100%;
      table-layout: auto;
      border-collapse: collapse;
      font-size: 13px;
      margin-top: 12px;
    }
    table.items-table th,
    table.items-table td {
      border: 1px solid #475569;
      padding: 7px 9px;
      white-space: nowrap !important;
      word-break: keep-all !important;
      overflow-wrap: normal !important;
      vertical-align: middle !important;
    }
    table.items-table th {
      background: #eff6ff;
      color: #1e3a8a;
      font-weight: 800;
    }
    table.items-table th.col-sl,
    table.items-table td.col-sl {
      width: 1%;
      text-align: center;
    }
    table.items-table th.col-item,
    table.items-table td.col-item {
      width: auto;
      text-align: left;
      white-space: nowrap !important;
    }
    table.items-table th.col-unit,
    table.items-table td.col-unit {
      width: 1%;
      text-align: center;
    }
    table.items-table th.col-qty,
    table.items-table td.col-qty {
      width: 1%;
      text-align: right;
    }
    table.items-table th.col-rate,
    table.items-table td.col-rate {
      width: 1%;
      text-align: right;
    }
    table.items-table th.col-amt,
    table.items-table td.col-amt {
      width: 1%;
      text-align: right;
    }
    .action-bar {
      max-width: 840px;
      margin: 0 auto 12px auto;
      display: flex;
      justify-content: flex-end;
    }
    .btn-print {
      padding: 8px 18px;
      border-radius: 6px;
      border: none;
      background: #1d4ed8;
      color: #fff;
      font-weight: 800;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .action-bar { display: none !important; }
      .page-box { border: 1.5px solid #000; max-width: 100%; width: 100%; padding: 20px 22px; }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <button class="btn-print" onclick="window.print()">Print / Save Indent Letter as PDF</button>
  </div>
  <div class="page-box" id="indentPageBox">
    <div class="top-badge">WARD INDENT REQUISITION LETTER</div>
    <div class="addr-grid">
      <div class="addr-box">
        <div style="font-weight:800; margin-bottom:4px;">From:</div>
        <div><strong>${doctorLine}</strong></div>
        <div>Ward Medical Officer,</div>
        <div>Ward Name: <strong>${wardLine}</strong>,</div>
        <div>Government Hospital, Vridhachalam.</div>
      </div>
      <div class="addr-box">
        <div style="font-weight:800; margin-bottom:4px;">To:</div>
        <div>The Chief Civil Surgeon Medical Officer,</div>
        <div>Government Hospital,</div>
        <div>Vridhachalam.</div>
      </div>
    </div>
    <div class="ref-row">
      <span>${indentRefHeader}</span>
      <span>${indentDateHeader}</span>
    </div>
    <div style="font-weight:800; font-size:14.5px; margin-bottom:12px;">
      பொருள்: அரசு மருத்துவமனை, விருத்தாசலம் – உள்ளூர் கொள்முதல் (Local Purchase) – மருந்துகள் மற்றும் தேவையான மருத்துவ உபகரணங்களை உள்ளூர் கொள்முதல் மூலம் வாங்குதல் – தொடர்பாக.
    </div>
    <div style="font-weight:800; font-size:14px; margin-bottom:8px;">மதிப்பிற்குரிய ஐயா,</div>
    <p style="text-indent:32px; font-size:14px; text-align:justify; margin:0 0 10px 0;">
      விருத்தாசலம் அரசு மருத்துவமனையில் உள்ள <strong>${wardLine}</strong> வார்டில், நோயாளிகளின் சிகிச்சைக்குத் தேவையான கீழ்க்கண்ட மருந்துகள் மற்றும் மருத்துவ உபகரணங்கள் மிகவும் அவசரமாகத் தேவைப்படுகின்றன.
    </p>
    <p style="text-indent:32px; font-size:14px; text-align:justify; margin:0 0 12px 0;">
      மேற்கண்ட பொருட்கள் TNMSC மற்றும் இதர மருத்துவமனைகளில் கிடைக்காத காரணத்தால், நோயாளிகளின் சிகிச்சை பாதிக்கப்படாமல் இருக்கவும், மருத்துவமனையின் அவசரத் தேவையைக் கருத்தில் கொண்டும், ஏற்கனவே டெண்டர் மூலம் விலை நிர்ணயம் செய்யப்பட்ட பட்டியலிலுள்ள பொருட்களை உள்ளூர் கொள்முதல் (Local Purchase) மூலம் உடனடியாக வாங்கிட அனுமதி வழங்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.
    </p>
    <div style="font-weight:800; font-size:14px;">இணைப்பு: தேவையான பொருட்களின் பட்டியல் (Auto-Matched Current Quarter Approved Rate).</div>
    <table class="items-table" id="indentItemsTable">
      <thead>
        <tr>
          <th class="col-sl">Sl.No.</th>
          <th class="col-item">Item Name</th>
          <th class="col-unit">Unit</th>
          <th class="col-qty">Required Qty</th>
          <th class="col-rate">Approved Rate (₹)</th>
          <th class="col-amt">Estimated Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${
          (itemsList || []).length === 0
            ? `<tr><td colspan="6" style="text-align:center; padding:12px; white-space:nowrap;">No items selected yet.</td></tr>`
            : (itemsList || [])
                .map((it, i) => {
                  const rate = Number(it.approvedRate || 0);
                  const qty = Number(it.requiredQty || 1);
                  const amt = rate * qty;
                  return `<tr>
              <td class="col-sl" style="font-weight:800;">${i + 1}</td>
              <td class="col-item" style="font-weight:700;">${it.itemName}</td>
              <td class="col-unit">${it.unit || 'Box'}</td>
              <td class="col-qty" style="font-weight:800;">${qty}</td>
              <td class="col-rate" style="font-weight:800;">₹${rate.toFixed(2)}</td>
              <td class="col-amt" style="font-weight:900; color:#14532d;">₹${amt.toFixed(2)}</td>
            </tr>`;
                })
                .join('')
        }
        <tr style="background:#f0fdf4; font-weight:900;">
          <td colspan="5" style="text-align:right; white-space:nowrap;">Total Estimated Amount (₹):</td>
          <td class="col-amt" style="color:#14532d;">₹${totalAmt.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
    <div style="display:flex; justify-content:flex-end; margin-top:28px;">
      <div style="text-align:center; font-size:14px; font-weight:800;">
        <div>இப்படிக்கு,</div>
        <div style="margin-top:26px;"><strong>${doctorLine}</strong></div>
        <div>Ward Medical Officer (${wardLine})</div>
        <div>Government Hospital, Vridhachalam.</div>
      </div>
    </div>
  </div>
  <script>
    function autoFitIndentTable() {
      var box = document.getElementById('indentPageBox');
      var tbl = document.getElementById('indentItemsTable');
      if (!box || !tbl) return;
      var availWidth = box.clientWidth - 56;
      var fontSize = 13;
      while (tbl.scrollWidth > availWidth && fontSize > 9.5) {
        fontSize -= 0.5;
        tbl.style.fontSize = fontSize + 'px';
        var cells = tbl.querySelectorAll('th, td');
        for (var i = 0; i < cells.length; i++) {
          cells[i].style.padding = fontSize < 11.5 ? '5px 6px' : '6px 8px';
        }
      }
    }
    window.onload = function() {
      autoFitIndentTable();
      window.addEventListener('resize', autoFitIndentTable);
      window.addEventListener('beforeprint', autoFitIndentTable);
      setTimeout(function() {
        autoFitIndentTable();
        window.print();
      }, 250);
    };
  </script>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=900,height=800');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(htmlContent);
      printWin.document.close();
    }
    showToast(`✓ Official Indent Letter (Local Purchase) generated: ${indentRefHeader} | ${indentDateHeader}`);
  };

  // Resolve Company Full Details (Name, Address, Email ID, Verified Status) from Company Management by Company Name
  const resolveCompanyDetailsByName = (compNameStr) => {
    const rawName = String(compNameStr || 'MEDI SAGAR').trim();
    const norm = rawName.toUpperCase().replace(/\s+/g, ' ');
    const found =
      (companies || []).find((c) => String(c.name || '').trim().toUpperCase().replace(/\s+/g, ' ') === norm) ||
      (billingMasterCompanies || []).find((c) => String(c.name || '').trim().toUpperCase().replace(/\s+/g, ' ') === norm) ||
      (INITIAL_COMPANIES || []).find((c) => String(c.name || '').trim().toUpperCase().replace(/\s+/g, ' ') === norm) ||
      (companies || []).find((c) => norm.includes(String(c.name || '').trim().toUpperCase()) || String(c.name || '').trim().toUpperCase().includes(norm)) ||
      (INITIAL_COMPANIES || []).find((c) => norm.includes(String(c.name || '').trim().toUpperCase()) || String(c.name || '').trim().toUpperCase().includes(norm));

    if (found) {
      const addrLine1 = found.address || found.streetAddress || 'Authorized Medical Distributor';
      const addrLine2 = found.cityStatePin || found.city || 'Tamil Nadu';
      const fullAddr = addrLine2 && !addrLine1.includes(addrLine2) ? `${addrLine1}, ${addrLine2}` : addrLine1;
      const emailAddr = found.email || found.emailId || `${norm.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16)}@gmail.com`;
      return {
        companyName: found.name || rawName,
        companyAddress: fullAddr,
        companyEmail: emailAddr,
        gstin: found.gstin || '',
        status: 'Verified',
      };
    }
    const slug = norm.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'vendor';
    return {
      companyName: rawName,
      companyAddress: 'Authorized Medical & Surgical Distributor, Tamil Nadu',
      companyEmail: `${slug}.agency@gmail.com`,
      gstin: '',
      status: 'Verified',
    };
  };

  // Resolve Company Email ID from Active Companies / Master Companies by Company Name
  const resolveCompanyEmailByName = (compNameStr) => {
    return resolveCompanyDetailsByName(compNameStr).companyEmail;
  };

  // Deduplicate Indent Requirement Items (Removes any duplicate / repeated item entries while preserving original order & values)
  const getDeduplicatedIndentItems = (tenderObj) => {
    if (!tenderObj || !Array.isArray(tenderObj.items)) return [];
    const activeItems = tenderObj.items.filter((it) => !it.removedByPharmacist && String(it.itemName || '').trim() !== '');
    const seen = new Map();
    activeItems.forEach((it, idx) => {
      const compName = String(it.approvedCompany || it.lowestCompany || it.companyName || 'MEDI SAGAR').trim();
      const key = `${String(it.itemName || '').trim().toUpperCase().replace(/\s+/g, ' ')}::${String(it.unit || '').trim().toUpperCase()}::${compName.toUpperCase()}`;
      const baseRate = Number(it.tnmscRate || it.marketRate || it.rate || it.approvedRate || it.lowestRate || 0);
      const appRate = Number(it.approvedRate || it.lowestRate || it.tnmscRate || it.rate || 0);
      const qty = Number(it.requiredQty || 1);
      if (!seen.has(key)) {
        seen.set(key, {
          ...it,
          originalSlNo: seen.size + 1,
          itemName: String(it.itemName || '').trim(),
          requiredQty: qty,
          unit: it.unit || 'Nos',
          rate: baseRate > 0 ? baseRate : appRate,
          approvedRate: appRate,
          companyName: compName,
          approvedCompany: compName,
          supplyDetails: it.remarks || it.workDetails || 'Immediate Ward Supply as per Approved Rate',
        });
      }
    });
    return Array.from(seen.values()).map((item, i) => ({
      ...item,
      originalSlNo: i + 1,
    }));
  };

  // Group Indian Preparation (Indent) Verified & Deduplicated Items by Contracted Company Name
  const getIndentCompanyWiseGroups = (tenderObj) => {
    if (!tenderObj) return [];
    const dedupedItems = getDeduplicatedIndentItems(tenderObj);
    const map = {};
    dedupedItems.forEach((it) => {
      const compInfo = resolveCompanyDetailsByName(it.companyName || it.approvedCompany || it.lowestCompany || 'MEDI SAGAR');
      const compKey = compInfo.companyName.toUpperCase();
      if (!map[compKey]) {
        map[compKey] = {
          companyName: compInfo.companyName,
          companyAddress: compInfo.companyAddress,
          companyEmail: compInfo.companyEmail,
          status: compInfo.status || 'Verified',
          items: [],
          totalAmount: 0,
        };
      }
      const rate = Number(it.approvedRate || 0);
      const qty = Number(it.requiredQty || 1);
      map[compKey].items.push({
        ...it,
        approvedRate: rate,
        rate: Number(it.rate || rate),
        requiredQty: qty,
        companyName: compInfo.companyName,
      });
      map[compKey].totalAmount += rate * qty;
    });
    return Object.values(map);
  };

  // Build Official Company-Wise Indent Letter HTML (Exact PROCEEDINGS / OFFICIAL COMMUNICATION Format)
  const buildIndentOfficialLettersHtml = (tenderObj, companyGroupsList) => {
    const rawRef = (tenderObj?.indentRefNo || tenderObj?.originalRefNo || tenderObj?.tenderFileNo || 'R.No:001/INDENT/2026').split(/\s+Dated:/i)[0];
    const rawDate = tenderObj?.requisitionDate || toDashFormat(tenderObj?.requirementDate) || getBritishDateNow();
    const formattedSlashDate = String(rawDate).replace(/-/g, '/');
    const wardLine = resolveFullWardName(tenderObj?.fullWardName || tenderObj?.wardName, tenderObj?.wardCode);

    const pagesHtml = (companyGroupsList || [])
      .map(
        (cg, pageIdx) => `
      <div class="page-box" style="${pageIdx > 0 ? 'page-break-before: always; margin-top: 24px;' : ''}">
        <div class="proc-heading">PROCEEDINGS / OFFICIAL COMMUNICATION</div>

        <div class="from-to-grid">
          <div class="addr-block">
            <div class="addr-label">From</div>
            <div style="font-weight:800;">Dr. P. Saminathan, M.B.B.S., D.C.H.,</div>
            <div>Chief Civil Surgeon &amp; Medical Officer,</div>
            <div>Government Hospital,</div>
            <div>Vridhachalam, Cuddalore District.</div>
          </div>

          <div class="addr-block">
            <div class="addr-label">To</div>
            <div style="font-weight:800;">${cg.companyName},</div>
            <div>${cg.companyAddress || 'Authorized Medical Distributor, Tamil Nadu'}.</div>
            <div style="margin-top:3px; font-size:12.5px; color:#1e3a8a;"><strong>Email:</strong> ${cg.companyEmail}</div>
          </div>
        </div>

        <div class="kdis-row">
          <div><strong>K.Dis.No.:</strong> ${rawRef}</div>
          <div><strong>Date:</strong> ${formattedSlashDate}</div>
        </div>

        <div style="font-weight:800; font-size:14px; margin-bottom:8px;">Sir/Madam,</div>

        <div class="sub-ref-block">
          <div style="margin-bottom:6px;">
            <strong>Sub:</strong> Government Hospital, Vridhachalam – Procurement of Medicines and Medical Consumables – Request for immediate supply of approved items as per the accepted quotation and approved rates – Regarding.
          </div>
          <div>
            <strong>Ref:</strong> Approved Rate / Quotation Agreement with your Company (Ward: ${wardLine}).
          </div>
        </div>

        <p class="body-p">
          With reference to the subject and reference cited above, the following medicines and medical consumables required for Government Hospital, Vridhachalam, are to be supplied by your company as per the approved quotation and agreed rates.
        </p>
        <p class="body-p">
          You are therefore requested to arrange for the immediate supply of the following items to Government Hospital, Vridhachalam, as per the approved rates and agreed terms and conditions.
        </p>

        <div style="font-weight:800; font-size:13.5px; color:#0b3558; margin:12px 0 6px 0;">
          Details of Required Items:
        </div>

        <table class="quotation-table">
          <thead>
            <tr>
              <th style="width:1%; text-align:center;">Sl.No</th>
              <th class="item-name">Name of Items</th>
              <th style="width:1%; text-align:center;">Quantity</th>
              <th style="width:1%; text-align:center;">Unit</th>
              <th style="width:1%; text-align:right;">Approved Rate</th>
            </tr>
          </thead>
          <tbody>
            ${cg.items
              .map(
                (it, idx) => `<tr>
              <td style="text-align:center; font-weight:800;">${idx + 1}</td>
              <td class="item-name">${it.itemName}</td>
              <td style="text-align:center; font-weight:800;">${it.requiredQty}</td>
              <td style="text-align:center;">${it.unit}</td>
              <td style="text-align:right; font-weight:800; color:#14532d;">₹${Number(it.approvedRate || 0).toFixed(2)}</td>
            </tr>`
              )
              .join('')}
          </tbody>
        </table>

        <p class="body-p" style="margin-top:12px;">
          You are requested to ensure the timely supply of all the above-mentioned items without delay, in accordance with the approved rates and applicable terms and conditions.
        </p>
        <p class="body-p">
          Your cooperation in ensuring the uninterrupted availability of essential medicines and medical consumables for patient care is highly appreciated.
        </p>

        <div class="sign-Copy-grid">
          <div class="copy-to-box">
            <div style="font-weight:800; color:#0b3558; margin-bottom:3px;">Copy to:</div>
            <div>1. The Chief Pharmacist, Government Hospital, Vridhachalam.</div>
            <div>2. The concerned Ward Medical Officer (${wardLine}), Government Hospital, Vridhachalam.</div>
          </div>
          <div class="sign-box">
            <div style="font-weight:700; margin-bottom:28px;">Yours faithfully,</div>
            <div style="font-weight:900; color:#0b3558;">Chief Civil Surgeon &amp; Medical Officer</div>
            <div>Government Hospital,</div>
            <div>Vridhachalam, Cuddalore District.</div>
          </div>
        </div>
      </div>`
      )
      .join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>INDENT LETTER - ${rawRef}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body {
      font-family: 'Times New Roman', Georgia, serif;
      color: #0f172a;
      line-height: 1.5;
      margin: 0;
      padding: 20px;
      background: #f1f5f9;
    }
    .page-box {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #0b3558;
      padding: 26px 32px;
      box-sizing: border-box;
    }
    .proc-heading {
      text-align: center;
      font-size: 17px;
      font-weight: 900;
      color: #0b3558;
      text-decoration: underline;
      letter-spacing: 0.03em;
      margin-bottom: 16px;
    }
    .from-to-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      font-size: 13.5px;
      margin-bottom: 14px;
    }
    .addr-label {
      font-weight: 900;
      color: #0b3558;
      margin-bottom: 3px;
    }
    .kdis-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f0fdf4;
      border: 1.5px solid #16a34a;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 13.5px;
      color: #0f172a;
      margin-bottom: 12px;
    }
    .sub-ref-block {
      background: #eff6ff;
      border: 1px solid #93c5fd;
      border-radius: 6px;
      padding: 9px 14px;
      font-size: 13.5px;
      margin-bottom: 12px;
    }
    .body-p {
      text-indent: 28px;
      font-size: 13.5px;
      text-align: justify;
      margin: 0 0 8px 0;
    }
    table.quotation-table {
      width: 100%;
      table-layout: auto;
      border-collapse: collapse;
      font-size: 13px;
      margin-top: 6px;
    }
    table.quotation-table th,
    table.quotation-table td {
      border: 1px solid #334155;
      padding: 6px 10px;
      white-space: nowrap !important;
      word-break: keep-all !important;
      overflow-wrap: normal !important;
      vertical-align: middle !important;
    }
    table.quotation-table th {
      background: #dbeafe;
      color: #0b3558;
      font-weight: 800;
    }
    table.quotation-table .item-name {
      white-space: nowrap !important;
      width: auto;
      text-align: left;
      font-weight: 700;
    }
    .sign-Copy-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      margin-top: 24px;
      font-size: 13.5px;
    }
    .copy-to-box {
      font-size: 13px;
      line-height: 1.45;
    }
    .sign-box {
      text-align: center;
      min-width: 240px;
    }
    .action-bar {
      max-width: 820px;
      margin: 0 auto 12px auto;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn-print {
      padding: 8px 18px;
      border-radius: 6px;
      border: none;
      background: #1d4ed8;
      color: #fff;
      font-weight: 800;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .action-bar { display: none !important; }
      .page-box { border: 1.5px solid #000; max-width: 100%; width: 100%; }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <button class="btn-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
  </div>
  ${pagesHtml}
  <script>
    function fitAllTables() {
      var boxes = document.querySelectorAll('.page-box');
      boxes.forEach(function(box) {
        var tbl = box.querySelector('table.quotation-table');
        if (!tbl) return;
        var avail = box.clientWidth - 64;
        var fs = 13;
        while (tbl.scrollWidth > avail && fs > 8.5) {
          fs -= 0.5;
          tbl.style.fontSize = fs + 'px';
        }
      });
    }
    window.onload = fitAllTables;
  </script>
</body>
</html>`;
  };

  // Preview or Print Company-Wise Official Indent Letter (Single Company or All Companies)
  const handleOpenCompanyIndentEmailLetterWindow = (tenderObj, companyGroupOrAll = null, autoPrint = false) => {
    if (!tenderObj) return;
    const allGroups = getIndentCompanyWiseGroups(tenderObj);
    const targetGroups = Array.isArray(companyGroupOrAll)
      ? companyGroupOrAll
      : companyGroupOrAll
      ? [companyGroupOrAll]
      : allGroups;
    if (targetGroups.length === 0) {
      alert('No company items available to preview.');
      return;
    }
    const htmlContent = buildIndentOfficialLettersHtml(tenderObj, targetGroups);
    const win = window.open('', '_blank', 'width=940,height=820');
    if (win) {
      win.document.open();
      win.document.write(htmlContent);
      win.document.close();
      if (autoPrint) {
        setTimeout(() => {
          try {
            win.focus();
            win.print();
          } catch {}
        }, 350);
      }
    }
  };

  // Download Company-Wise Official Indent Letter as A4 PDF (Single Company or All Companies)
  const handleDownloadIndentCompanyLetterPdf = async (tenderObj, companyGroupOrAll = null) => {
    if (!tenderObj || taDownloadingIndentPdf) return;
    const allGroups = getIndentCompanyWiseGroups(tenderObj);
    const targetGroups = Array.isArray(companyGroupOrAll)
      ? companyGroupOrAll
      : companyGroupOrAll
      ? [companyGroupOrAll]
      : allGroups;
    if (targetGroups.length === 0) {
      alert('No company items available to download.');
      return;
    }
    setTaDownloadingIndentPdf(true);
    try {
      const rawRef = (tenderObj.indentRefNo || tenderObj.originalRefNo || tenderObj.tenderFileNo || 'Indent').split(/\s+Dated:/i)[0];
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;

      for (let i = 0; i < targetGroups.length; i += 1) {
        const singleHtml = buildIndentOfficialLettersHtml(tenderObj, [targetGroups[i]]);
        const container = document.createElement('div');
        container.style.position = 'fixed';
        container.style.left = '-10000px';
        container.style.top = '0';
        container.style.width = '794px';
        container.style.background = '#ffffff';
        container.innerHTML = singleHtml;
        document.body.appendChild(container);
        const actionBar = container.querySelector('.action-bar');
        if (actionBar) actionBar.remove();
        const pageBox = container.querySelector('.page-box') || container;

        // eslint-disable-next-line no-await-in-loop
        const canvas = await html2canvas(pageBox, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        });
        document.body.removeChild(container);

        const imgData = canvas.toDataURL('image/png');
        const availW = pageW - margin * 2;
        const availH = pageH - margin * 2;
        let renderW = availW;
        let renderH = (canvas.height * renderW) / canvas.width;
        if (renderH > availH) {
          renderH = availH;
          renderW = (canvas.width * renderH) / canvas.height;
        }
        const offsetX = (pageW - renderW) / 2;
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', offsetX, margin, renderW, renderH);
      }

      const compSuffix = targetGroups.length === 1 ? `_${targetGroups[0].companyName.replace(/[^a-zA-Z0-9]/g, '_')}` : '_All_Companies';
      pdf.save(`Indent_Letter_${rawRef.replace(/[^a-zA-Z0-9_-]/g, '_')}${compSuffix}.pdf`);
      showToast(`✓ Downloaded Official Indent Letter PDF (${targetGroups.length} Company Letter${targetGroups.length > 1 ? 's' : ''})!`);
    } catch (err) {
      console.error('Error generating Indent PDF:', err);
      handleOpenCompanyIndentEmailLetterWindow(tenderObj, targetGroups, true);
    } finally {
      setTaDownloadingIndentPdf(false);
    }
  };

  // Send Individual Company Requirement Email (with Duplicate Prevention & Retry Support)
  const handleSendSingleIndentCompanyEmail = (tenderObj, companyGroup, isRetry = false) => {
    if (!tenderObj || !companyGroup) return;
    const refNo = tenderObj.indentRefNo || tenderObj.originalRefNo || tenderObj.tenderFileNo;
    const alreadyDelivered = indentEmailDispatchLogs.some(
      (log) =>
        log.tenderId === tenderObj.id &&
        log.recipientType === 'COMPANY' &&
        log.companyName === companyGroup.companyName &&
        log.deliveryStatus === 'Delivered'
    );
    if (alreadyDelivered && !isRetry) {
      alert(`⚠️ Duplicate Email Prevented: Requirement email for "${companyGroup.companyName}" under Reference Number "${refNo}" has already been delivered.`);
      return;
    }

    const now = new Date();
    const sentDate = getBritishDateNow();
    const sentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const newLog = {
      id: `idisp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenderId: tenderObj.id,
      refNo,
      sentDate,
      sentTime,
      recipientType: 'COMPANY',
      companyName: companyGroup.companyName,
      emailId: companyGroup.companyEmail,
      itemsCount: companyGroup.items.length,
      deliveryStatus: 'Delivered',
    };

    setIndentEmailDispatchLogs((prev) => [
      newLog,
      ...prev.filter(
        (l) => !(l.tenderId === tenderObj.id && l.recipientType === 'COMPANY' && l.companyName === companyGroup.companyName && l.deliveryStatus === 'Failed')
      ),
    ]);

    setEmailLogs((prev) => [
      {
        id: `e-ind-${Date.now()}`,
        sentAt: `${sentDate} ${sentTime}`,
        event: isRetry ? 'INDENT_COMPANY_EMAIL_RETRY' : 'INDENT_COMPANY_EMAIL_SENT',
        to: companyGroup.companyEmail,
        tenderNo: refNo,
        refNo,
        subject: `[GH Vridhachalam] Approved Rate Supply Requirement – ${refNo} (${companyGroup.companyName} – ${companyGroup.items.length} Items)`,
        status: 'Sent',
      },
      ...prev,
    ]);

    appendIndentAuditLog(
      isRetry ? 'COMPANY_EMAIL_RETRY' : 'COMPANY_EMAIL_DISPATCH',
      refNo,
      'Tender Assistant',
      `${isRetry ? 'Retried & delivered' : 'Dispatched'} individual company requirement email to ${companyGroup.companyName} (${companyGroup.companyEmail}) for ${companyGroup.items.length} item(s).`
    );

    showToast(`✓ Requirement Email sent to ${companyGroup.companyName} (${companyGroup.companyEmail})!`);
  };

  // Step 7: Forward to Companies & Hospital Superintendent (All 5 Email Dispatches + Duplicate Prevention + Audit Trail)
  const handleForwardIndentToCompaniesAndSuperintendent = (tenderObj) => {
    if (!tenderObj) return;
    const refNo = tenderObj.indentRefNo || tenderObj.originalRefNo || tenderObj.tenderFileNo;

    // Duplicate Email Rule: Prevent sending duplicate bulk emails for the same Reference Number
    if (tenderObj.indentEmailsDispatched) {
      alert(
        `🔒 Duplicate Email Prevention Active:\nEmails for Reference Number "${refNo}" have already been sent to Companies, Superintendent, Ward MO (CC), Chief Pharmacist (CC), and Hospital Additional Email IDs.\n\nUse the individual "Retry" button in the Email Dispatch Log if any specific delivery needs retry.`
      );
      return;
    }

    const companyGroups = getIndentCompanyWiseGroups(tenderObj);
    if (companyGroups.length === 0) {
      alert('No verified items available to forward.');
      return;
    }

    const now = new Date();
    const sentDate = getBritishDateNow();
    const sentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const newDispatchEntries = [];

    // 1. Individual Company Requirement Emails (Each company receives ONLY its own items)
    companyGroups.forEach((cg, idx) => {
      newDispatchEntries.push({
        id: `idisp-comp-${Date.now()}-${idx}`,
        tenderId: tenderObj.id,
        refNo,
        sentDate,
        sentTime,
        recipientType: 'COMPANY',
        companyName: cg.companyName,
        emailId: cg.companyEmail,
        itemsCount: cg.items.length,
        deliveryStatus: 'Delivered',
      });
    });

    // 2. Hospital Superintendent (Full Requirement Details)
    newDispatchEntries.push({
      id: `idisp-sup-${Date.now()}`,
      tenderId: tenderObj.id,
      refNo,
      sentDate,
      sentTime,
      recipientType: 'SUPERINTENDENT',
      companyName: 'Hospital Superintendent (Full Requirement)',
      emailId: taAdditionalEmailsConfig.superintendentEmail || 'superintendent.ghvdm@gmail.com',
      itemsCount: (tenderObj.items || []).filter((it) => !it.removedByPharmacist).length,
      deliveryStatus: 'Delivered',
    });

    // 3. Ward Medical Officer (CC Copy)
    newDispatchEntries.push({
      id: `idisp-wmo-${Date.now()}`,
      tenderId: tenderObj.id,
      refNo,
      sentDate,
      sentTime,
      recipientType: 'WARD_MO_CC',
      companyName: `Ward Medical Officer CC (${tenderObj.doctorName || 'WMO'})`,
      emailId: taAdditionalEmailsConfig.wmoCcEmail || 'wardmo.ghvdm@gmail.com',
      itemsCount: (tenderObj.items || []).filter((it) => !it.removedByPharmacist).length,
      deliveryStatus: 'Delivered',
    });

    // 4. Chief Pharmacist (CC Copy)
    newDispatchEntries.push({
      id: `idisp-cp-${Date.now()}`,
      tenderId: tenderObj.id,
      refNo,
      sentDate,
      sentTime,
      recipientType: 'CHIEF_PHARMACIST_CC',
      companyName: 'Chief Pharmacist CC',
      emailId: taAdditionalEmailsConfig.chiefPharmacistCcEmail || 'ghvdmpharmacist@gmail.com',
      itemsCount: (tenderObj.items || []).filter((it) => !it.removedByPharmacist).length,
      deliveryStatus: 'Delivered',
    });

    // 5. Government Hospital, Vridhachalam Official Email + Additional Email IDs 1, 2, 3
    const additionalRecipients = [
      { label: 'Government Hospital, Vridhachalam', email: taAdditionalEmailsConfig.hospitalEmail || 'viruthachalamgh@gmail.com' },
      { label: 'Additional Email ID 1', email: taAdditionalEmailsConfig.additionalEmail1 },
      { label: 'Additional Email ID 2', email: taAdditionalEmailsConfig.additionalEmail2 },
      { label: 'Additional Email ID 3', email: taAdditionalEmailsConfig.additionalEmail3 },
    ].filter((r) => r.email && String(r.email).trim() !== '');

    additionalRecipients.forEach((addRec, aIdx) => {
      newDispatchEntries.push({
        id: `idisp-add-${Date.now()}-${aIdx}`,
        tenderId: tenderObj.id,
        refNo,
        sentDate,
        sentTime,
        recipientType: 'HOSPITAL_ADDITIONAL_CC',
        companyName: addRec.label,
        emailId: String(addRec.email).trim(),
        itemsCount: (tenderObj.items || []).filter((it) => !it.removedByPharmacist).length,
        deliveryStatus: 'Delivered',
      });
    });

    setIndentEmailDispatchLogs((prev) => [...newDispatchEntries, ...prev]);

    // Update Tender State: Mark dispatched & forward to Superintendent Dashboard
    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderObj.id) return t;
        return {
          ...t,
          status: 'PENDING_SUPERINTENDENT',
          workflowStatus: 'SUPERINTENDENT_PENDING',
          taForwardedToSuperintendent: true,
          taForwardedAt: `${sentDate} ${sentTime}`,
          indentForwardedToSendCompany: true,
          indentEmailsDispatched: true,
          indentEmailsDispatchedAt: `${sentDate} ${sentTime}`,
        };
      })
    );

    const allEmailsSummary = newDispatchEntries.map((d) => d.emailId).join(', ');
    setEmailLogs((prev) => [
      {
        id: `e-ind-all-${Date.now()}`,
        sentAt: `${sentDate} ${sentTime}`,
        event: 'INDENT_FORWARD_COMPANIES_AND_SUPERINTENDENT',
        to: allEmailsSummary,
        tenderNo: refNo,
        refNo,
        subject: `[GH Vridhachalam] Indian Preparation Dispatched to ${companyGroups.length} Companies, Superintendent, WMO CC, CP CC & Additional Emails – ${refNo}`,
        status: 'Sent',
      },
      ...prev,
    ]);

    appendIndentAuditLog(
      'TA_FORWARDED_TO_COMPANIES_AND_SUPERINTENDENT',
      refNo,
      'Tender Assistant',
      `Sent individual emails to ${companyGroups.length} companies (${companyGroups.map((c) => c.companyName).join(', ')}), full requirement to Hospital Superintendent, CC to WMO & Chief Pharmacist, and copies to GH Vridhachalam (${allEmailsSummary}).`
    );

    showToast(
      `✓ Dispatched ${companyGroups.length} Company Emails + Superintendent + WMO CC + Chief Pharmacist CC + Hospital Additional Emails for ${refNo}!`
    );
  };

  // Vendor Quotation Form State & Per-Company OTP Entry State
  const [vendorRates, setVendorRates] = useState({});
  const [vendorOtpInput, setVendorOtpInput] = useState('');
  const [vendorSelectedQuarter, setVendorSelectedQuarter] = useState('Quarter 4');
  const [taCompanyOtpInputs, setTaCompanyOtpInputs] = useState({});
  const [taOtpStatusMessages, setTaOtpStatusMessages] = useState({});

  const showToast = (msg) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(''), 4500);
  };

  // Send OTP for Company Registration (strictly sent to Email only, never displayed on screen)
  const handleSendCompanyOtp = () => {
    if (!compEmail || !compEmail.includes('@')) {
      alert('Please enter a valid Company Gmail ID first.');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedCompOtp(code);
    setCompOtp('');
    fetch('/api/send-vendor-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registeredEmail: compEmail.trim(),
        companyName: compName.trim() || 'Registered Vendor',
        tenderReferenceNo: 'Company Registration Verification',
        otpCode: code,
        stage: 'LOGIN_OTP',
      }),
    }).catch(() => {});
    showToast(`✓ 6-Digit Verification OTP sent to Registered Email ID: ${compEmail.trim()}. Please check your email and type the OTP.`);
  };

  // Register New Company
  const handleRegisterCompany = (e) => {
    e.preventDefault();
    if (!compName.trim() || !compEmail.trim() || !compGst.trim() || !compMobile.trim()) {
      alert('Please fill all mandatory fields (*)');
      return;
    }
    if (!compOtp.trim()) {
      alert('Please verify Gmail OTP before registering.');
      return;
    }

    const newCompany = {
      id: `comp-${Date.now()}`,
      code: `COMPANY_${companies.length + 1}`,
      name: compName.trim(),
      address: compAddress.trim(),
      cityStatePin: compCityStatePin.trim(),
      email: compEmail.trim().toLowerCase(),
      gstin: compGst.trim().toUpperCase(),
      phone: compMobile.trim(),
      username: (compUsername || compEmail).trim().toLowerCase(),
      password: compPassword || '123456',
      status: 'Active',
    };

    addCompanyToEtender(
      {
        id: Date.now(),
        name: newCompany.name,
        address: newCompany.address,
        emailId: newCompany.email,
        gstNumber: newCompany.gstin,
        phoneNumber: newCompany.phone,
        password: newCompany.password,
      },
      'E-Tender Hub'
    ).then(() => syncEtenderCompaniesWithMaster());
    setCompanies([...companies, newCompany]);
    showToast(`Company "${newCompany.name}" registered & added to E-Tender Added Companies List!`);
    handleClearCompanyForm();
  };

  const handleClearCompanyForm = () => {
    setCompName('');
    setCompAddress('');
    setCompCityStatePin('');
    setCompEmail('');
    setCompGst('');
    setCompMobile('');
    setCompUsername('');
    setCompPassword('123456');
    setCompOtp('');
    setGeneratedCompOtp('');
  };

  const handleDeleteCompany = async (id) => {
    const target = companies.find((c) => c.id === id);
    if (target) {
      await removeCompanyFromEtender(target.masterId ?? target.companyId ?? target.code ?? target.name ?? target.id);
    }
    setCompanies((prev) => prev.filter((c) => c.id !== id));
    setOpenMenuId(null);
    showToast('Company removed / deactivated from E-Tender registry (Billing Master record preserved).');
  };

  const handleConfirmSelectiveAddFromMaster = async () => {
    if (!confirmAddMasterComp) return;
    const comp = confirmAddMasterComp;
    const result = await addCompanyToEtender(comp, 'E-Tender System');
    if (result.alreadyAdded) {
      showToast(`⚠️ "${comp.name}" is already added to E-Tender!`);
    } else if (result.success) {
      await syncEtenderCompaniesWithMaster();
      showToast(`✅ "${comp.name}" (${comp.companyCode || formatCompanyCode(comp.id)}) selectively added to E-Tender!`);
    }
    setConfirmAddMasterComp(null);
  };

  const filteredMasterSearchResults = billingMasterCompanies.filter((c) =>
    matchesCompanySearch(c, masterSearchInput)
  );

  const filteredCompanies = companies.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.code || '').toLowerCase().includes(q) ||
      (c.companyCode || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.gstin || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q)
    );
  });

  // ── DATE & REFERENCE NUMBER HELPERS (DYNAMIC YEAR & BRITISH DD-MM-YYYY / DD/MM/YYYY) ──
  function getBritishDateNow() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function getBritishDateTimeNow() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`;
  }

  function toDashFormat(val) {
    if (!val) return getBritishDateNow();
    const s = String(val).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s.replace(/\//g, '-');
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const [yyyy, mm, dd] = s.slice(0, 10).split('-');
      return `${dd}-${mm}-${yyyy}`;
    }
    return s;
  }

  function toSlashFormat(val) {
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s.replace(/-/g, '/');
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const [yyyy, mm, dd] = s.slice(0, 10).split('-');
      return `${dd}/${mm}/${yyyy}`;
    }
    return s;
  }

  function toIsoDateFormat(val) {
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return '';
  }

  function parseDashboardDate(val) {
    if (!val) return null;
    const s = String(val).trim();
    const m = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (m) {
      const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      if (!isNaN(d.getTime())) return d;
    }
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
      const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  }

  function computeRateSubmissionLastDate(lastDateStr, fallback = '04-11-2026') {
    const d = parseDashboardDate(lastDateStr);
    if (!d) return fallback;
    const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    const dd = String(prev.getDate()).padStart(2, '0');
    const mm = String(prev.getMonth() + 1).padStart(2, '0');
    const yyyy = prev.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  // Section 2: Forwarding Dependency from Chief Pharmacist Dashboard (while keeping input columns visible on empty state)
  const isForwardedByChiefPharmacist = (t) =>
    Boolean(t && !t.isDeleted && (t.chiefPharmacistForwarded || t.isPlaceholderTender || t.status !== 'PENDING_PHARMACIST'));

  // Centralized Workflow Stage (1 = WARD_PENDING, 2 = PHARMACIST_PENDING, 3 = ASSISTANT_PENDING, 4 = SUPERINTENDENT_PENDING, 5 = JAO_PENDING, 6 = APPROVED)
  const getCentralWorkflowStage = (t) => {
    if (!t) return 1;
    if (Boolean(t.jaoApproved) || ['APPROVED', 'PO_GENERATED', 'COMPLETED'].includes(t.status) || t.workflowStatus === 'APPROVED') return 6;
    if (Boolean(t.supForwardedToJAO) || ['PENDING_JAO', 'JAO_PENDING'].includes(t.status) || t.workflowStatus === 'JAO_PENDING') return 5;
    if (Boolean(t.taForwardedToSuperintendent) || ['PENDING_SUPERINTENDENT', 'SUPERINTENDENT_PENDING'].includes(t.status) || t.workflowStatus === 'SUPERINTENDENT_PENDING') return 4;
    if (Boolean(t.chiefPharmacistForwarded) || ['QUOTATION_CALL', 'ASSISTANT_PENDING'].includes(t.status) || t.workflowStatus === 'ASSISTANT_PENDING') return 3;
    if (t.forwardedToPharmacist !== false && (['PENDING_PHARMACIST', 'PHARMACIST_PENDING'].includes(t.status) || t.workflowStatus === 'PHARMACIST_PENDING' || Boolean(t.forwardedToPharmacist))) return 2;
    return 1;
  };

  const getCentralWorkflowStatusCode = (t) => {
    const stage = getCentralWorkflowStage(t);
    if (stage === 6) return 'APPROVED';
    if (stage === 5) return 'JAO_PENDING';
    if (stage === 4) return 'SUPERINTENDENT_PENDING';
    if (stage === 3) return 'ASSISTANT_PENDING';
    if (stage === 2) return 'PHARMACIST_PENDING';
    return 'WARD_PENDING';
  };

  const allNonDeletedTenders = tenders.filter((t) => !t.isDeleted);
  // Once JAO Approved (stage === 6), auto-remove from ALL pending dashboards (Ward MO, Chief Pharmacist, Tender Assistant, Superintendent, JAO Pending)
  const nonApprovedActiveTenders = allNonDeletedTenders.filter((t) => getCentralWorkflowStage(t) < 6);
  const wmoTendersList = nonApprovedActiveTenders;
  const pharmacistTendersList = nonApprovedActiveTenders.filter((t) => getCentralWorkflowStage(t) >= 2);
  const forwardedTendersList = nonApprovedActiveTenders.filter((t) => getCentralWorkflowStage(t) >= 3);
  const superintendentTendersList = nonApprovedActiveTenders.filter((t) => getCentralWorkflowStage(t) >= 4);
  const jaoTendersList = nonApprovedActiveTenders.filter((t) => getCentralWorkflowStage(t) === 5);
  const approvedTendersList = allNonDeletedTenders.filter((t) => getCentralWorkflowStage(t) === 6);

  const defaultTemplateDate = getBritishDateNow();
  const defaultTemplateRef =
    wmoLockedQuotationRef?.fullLine || `R.No:001/Quotation/M1/2026 Dated:${defaultTemplateDate}`;
  const emptyTemplateTender = {
    id: 'tnd-template-001',
    isPlaceholderTender: true,
    refCode: wmoLockedQuotationRef?.seqNum || '001',
    tenderFileNo: defaultTemplateRef,
    originalRefNo: defaultTemplateRef,
    quotationRefNo: defaultTemplateRef,
    title: 'Male Ward – 1 (M1) – Medicine Procurement (மருந்துகள் கொள்முதல்)',
    wardCode: 'M1',
    fullWardName: 'Male Ward – 1',
    wardName: 'Male Ward – 1',
    doctorName: wmoDoctorName || 'Dr. R. Karthikeyan, MBBS, MD',
    category: 'Medicine Procurement (மருந்துகள் கொள்முதல்)',
    letterTemplateType: 'MEDICINE_PROCUREMENT',
    requisitionDate: defaultTemplateDate,
    requirementDate: defaultTemplateDate,
    tenderOpenDate: wmoTenderOpenDate || defaultTemplateDate,
    tenderLastDate: wmoQuotationSubDate || defaultTemplateDate,
    quotationSubmissionLastDate: wmoQuotationSubDate || defaultTemplateDate,
    quotationReceivedDate: wmoQuotationRecDate || defaultTemplateDate,
    tenderOpeningDate: toSlashFormat(wmoTenderOpenDate || defaultTemplateDate),
    tenderOpeningStatus: 'Not Opened',
    quarterPeriod: 'Quarter 3',
    quotationPeriodRange: '01/10/2026 to 31/12/2026',
    status: 'QUOTATION_CALL',
    workflowStatus: 'ASSISTANT_PENDING',
    forwardedToPharmacist: true,
    chiefPharmacistForwarded: true,
    selectedItemIds: ['ti-template-1'],
    items: [
      {
        id: 'ti-template-1',
        batchNo: 'B-001-01',
        itemName: '',
        unit: 'Box',
        availableStock: 0,
        requiredQty: 1,
        tnmscRate: 0,
        oldRate: 0,
        marketRate: 0,
        workDetails: '',
      },
    ],
    quotations: [],
    quotationsByQuarter: {},
    dispatchesByQuarter: {},
    companyDispatches: {},
  };

  const baseActiveTendersList =
    activeView === 'WARD_MO'
      ? wmoTendersList
      : activeView === 'PHARMACIST'
      ? pharmacistTendersList.length > 0
        ? pharmacistTendersList
        : nonApprovedActiveTenders
      : activeView === 'TENDER_ASST'
      ? forwardedTendersList.length > 0
        ? forwardedTendersList
        : nonApprovedActiveTenders
      : activeView === 'SUPERINTENDENT'
      ? superintendentTendersList.length > 0
        ? superintendentTendersList
        : nonApprovedActiveTenders
      : activeView === 'JAO' || activeView === 'HIGHER_OFFICIAL'
      ? jaoTendersList.length > 0
        ? jaoTendersList
        : nonApprovedActiveTenders
      : nonApprovedActiveTenders;

  const activeTendersList = baseActiveTendersList.length > 0 ? baseActiveTendersList : [emptyTemplateTender];
  const activeTender =
    activeTendersList.find((t) => t.id === selectedTenderId) || activeTendersList[0] || emptyTemplateTender;

  // Section 1, 2, 4, 5, 6, 7 & 9: Quarter Selection, Automatic Quotation Period Mapping & Strict Quarter-Wise Rate Isolation
  const getQuarterDisplayName = (qKey) => {
    const opt = getQuarterOptionByKey(qKey);
    return opt ? opt.periodDisplay : '';
  };

  // Validate that Quarter Selection and Quotation Period match each other
  const validateQuarterAndPeriodMatch = (qKey, periodRangeStr) => {
    const opt = getQuarterOptionByKey(qKey);
    if (!opt) {
      return {
        valid: false,
        expectedPeriod: '',
        error: 'Validation Error: Please select a valid Quarter (Quarter 1 to Quarter 4).',
      };
    }
    const normActual = String(periodRangeStr || '').trim().replace(/-/g, '/');
    const normExpected = String(opt.periodDisplay || '').trim().replace(/-/g, '/');
    if (normActual && normActual !== normExpected) {
      return {
        valid: false,
        expectedPeriod: opt.periodDisplay,
        error: `Validation Error: Selected Quarter (${opt.quarterLabel}) requires Quotation Period "${opt.periodDisplay}", but "${periodRangeStr}" was selected. Mismatched Quarter and Quotation Period are not allowed.`,
      };
    }
    return {
      valid: true,
      expectedPeriod: opt.periodDisplay,
      quarterOption: opt,
      error: '',
    };
  };

  // Strictly isolated Quarter Quotations: NEVER copy rates from one Quarter into another Quarter!
  const getQuarterQuotations = (tender, quarterKey) => {
    if (!tender || !quarterKey) return [];
    const opt = getQuarterOptionByKey(quarterKey);
    const canonicalQ = opt ? opt.quarter : quarterKey;
    if (tender.quotationsByQuarter && Array.isArray(tender.quotationsByQuarter[canonicalQ])) {
      return tender.quotationsByQuarter[canonicalQ];
    }
    if (tender.quotationsByQuarter && Array.isArray(tender.quotationsByQuarter[quarterKey])) {
      return tender.quotationsByQuarter[quarterKey];
    }
    // Only use top-level quotations if they explicitly match canonicalQ
    if ((tender.quarterPeriod || '') === canonicalQ) {
      return (tender.quotations || []).filter((q) => q.quarterPeriod === canonicalQ);
    }
    return [];
  };

  const getQuarterDispatches = (tender, quarterKey) => {
    if (!tender || !quarterKey) return {};
    const opt = getQuarterOptionByKey(quarterKey);
    const canonicalQ = opt ? opt.quarter : quarterKey;
    if (tender.dispatchesByQuarter && tender.dispatchesByQuarter[canonicalQ]) {
      return tender.dispatchesByQuarter[canonicalQ];
    }
    if (tender.dispatchesByQuarter && tender.dispatchesByQuarter[quarterKey]) {
      return tender.dispatchesByQuarter[quarterKey];
    }
    if ((tender.quarterPeriod || '') === canonicalQ) {
      return tender.companyDispatches || {};
    }
    return {};
  };

  // Resolve 4-State Quarter-Wise Rate Status for an Item in a Specific Quarter (Q1, Q2, Q3, Q4)
  // 1. Tender Not Called -> ₹0.00
  // 2. Tender Called, Company Response Not Received -> ₹0.00
  // 3. Company Submitted, Pending Verification / Approval -> Not Approved
  // 4. Company Submitted & Approved -> Actual Quoted Rate
  const resolveItemQuarterRateStatus = (tender, item, quarterKey) => {
    const opt = getQuarterOptionByKey(quarterKey);
    const canonicalQ = opt ? opt.quarter : quarterKey;
    const qCode = opt ? opt.quarterCode : String(quarterKey || 'Q1');
    const periodFrom = opt ? opt.periodFrom : '';
    const periodTo = opt ? opt.periodTo : '';
    const periodDisplay = opt ? opt.periodDisplay : '';

    if (!tender || !item) {
      return {
        quarter: canonicalQ,
        quarterCode: qCode,
        periodFrom,
        periodTo,
        periodDisplay,
        quotedRate: 0,
        displayValue: '₹0.00',
        displayRateText: '₹0.00',
        statusCode: 'TENDER_NOT_CALLED',
        submissionStatus: 'TENDER_NOT_CALLED',
        taVerificationStatus: 'NOT_APPROVED',
        statusBadge: 'Tender Not Called',
        statusLabel: 'Tender Not Called',
        isZeroPlaceholder: true,
        isApproved: false,
        companyName: '—',
        approvedCompany: '—',
        companyId: '—',
        companySubmissionDate: '—',
        approvalDate: '—',
        approvedBy: '—',
      };
    }

    const qQuotes = getQuarterQuotations(tender, canonicalQ);
    const qDispatches = getQuarterDispatches(tender, canonicalQ);

    // Check if Tender Assistant has explicitly approved a rate for this item in this specific quarter
    const approvedQuotesWithRate = qQuotes.filter((q) => {
      const isSub = q.quotationReceivedStatus === 'Received' || Boolean(q.isSubmitted);
      const isApp = q.taVerificationStatus === 'APPROVED';
      const rVal = Number(q.rates?.[item.id]);
      return isSub && isApp && !isNaN(rVal) && rVal > 0;
    });

    if (approvedQuotesWithRate.length > 0) {
      let minQ = approvedQuotesWithRate[0];
      approvedQuotesWithRate.forEach((cand) => {
        if (Number(cand.rates[item.id]) < Number(minQ.rates[item.id])) {
          minQ = cand;
        }
      });
      const rateNum = Number(minQ.rates[item.id]);
      const vendorName = minQ.companyName || 'Approved Vendor';
      return {
        quarter: canonicalQ,
        quarterCode: qCode,
        periodFrom: minQ.quotationPeriodFrom || periodFrom,
        periodTo: minQ.quotationPeriodTo || periodTo,
        periodDisplay,
        quotedRate: rateNum,
        displayValue: `₹${rateNum.toFixed(2)}`,
        displayRateText: `₹${rateNum.toFixed(2)}`,
        statusCode: 'APPROVED',
        submissionStatus: 'SUBMITTED',
        taVerificationStatus: 'APPROVED',
        statusBadge: 'Approved',
        statusLabel: 'Approved',
        isZeroPlaceholder: false,
        isApproved: true,
        companyName: vendorName,
        approvedCompany: vendorName,
        companyId: minQ.companyId || '—',
        companySubmissionDate: minQ.companySubmissionDate || minQ.emailSentDate || '—',
        approvalDate: minQ.approvalDate || '—',
        approvedBy: minQ.approvedBy || 'Tender Assistant',
      };
    }

    // Also check item-level approvedRatesByQuarter map if present for this exact quarterCode
    const itemQuarterApproved = item.approvedRatesByQuarter?.[qCode];
    if (
      itemQuarterApproved &&
      itemQuarterApproved.taVerificationStatus === 'APPROVED' &&
      Number(itemQuarterApproved.quotedRate) > 0
    ) {
      const rateNum = Number(itemQuarterApproved.quotedRate);
      const vendorName = itemQuarterApproved.companyName || 'Approved Vendor';
      return {
        quarter: canonicalQ,
        quarterCode: qCode,
        periodFrom,
        periodTo,
        periodDisplay,
        quotedRate: rateNum,
        displayValue: `₹${rateNum.toFixed(2)}`,
        displayRateText: `₹${rateNum.toFixed(2)}`,
        statusCode: 'APPROVED',
        submissionStatus: 'SUBMITTED',
        taVerificationStatus: 'APPROVED',
        statusBadge: 'Approved',
        statusLabel: 'Approved',
        isZeroPlaceholder: false,
        isApproved: true,
        companyName: vendorName,
        approvedCompany: vendorName,
        companyId: itemQuarterApproved.companyId || '—',
        companySubmissionDate: itemQuarterApproved.companySubmissionDate || '—',
        approvalDate: itemQuarterApproved.approvalDate || '—',
        approvedBy: itemQuarterApproved.approvedBy || 'Tender Assistant',
      };
    }

    // Check if any company has submitted a quotation in this quarter that is Pending Verification / Approval
    const submittedPendingQuotes = qQuotes.filter(
      (q) => q.quotationReceivedStatus === 'Received' || Boolean(q.isSubmitted)
    );
    if (submittedPendingQuotes.length > 0) {
      const vendorNames = submittedPendingQuotes.map((q) => q.companyName).join(', ');
      return {
        quarter: canonicalQ,
        quarterCode: qCode,
        periodFrom,
        periodTo,
        periodDisplay,
        quotedRate: 0,
        displayValue: 'Not Approved',
        displayRateText: 'Not Approved',
        statusCode: 'SUBMITTED_PENDING_APPROVAL',
        submissionStatus: 'SUBMITTED',
        taVerificationStatus: 'PENDING',
        statusBadge: 'Pending Verification (Not Approved)',
        statusLabel: 'Not Approved',
        isZeroPlaceholder: false,
        isApproved: false,
        companyName: vendorNames,
        approvedCompany: 'Not Approved',
        companyId: submittedPendingQuotes[0]?.companyId || '—',
        companySubmissionDate: submittedPendingQuotes[0]?.companySubmissionDate || 'Submitted',
        approvalDate: '—',
        approvedBy: '—',
      };
    }

    // Check if Tender was called (Quotation Emails Sent) in this quarter, but no company response received
    const hasEmailSentInQuarter =
      Object.values(qDispatches || {}).some((d) => d?.status === 'Sent') ||
      qQuotes.some((q) => q.emailDispatchStatus === 'Sent');
    if (hasEmailSentInQuarter) {
      return {
        quarter: canonicalQ,
        quarterCode: qCode,
        periodFrom,
        periodTo,
        periodDisplay,
        quotedRate: 0,
        displayValue: '₹0.00',
        displayRateText: '₹0.00',
        statusCode: 'NOT_RECEIVED',
        submissionStatus: 'NOT_RECEIVED',
        taVerificationStatus: 'NOT_APPROVED',
        statusBadge: 'Quotation Not Received (₹0.00)',
        statusLabel: 'Quotation Not Received',
        isZeroPlaceholder: true,
        isApproved: false,
        companyName: '—',
        approvedCompany: 'Quotation Not Received',
        companyId: '—',
        companySubmissionDate: 'Not Received',
        approvalDate: '—',
        approvedBy: '—',
      };
    }

    // Otherwise: Tender Not Called in this Quarter -> Display ₹0.00
    return {
      quarter: canonicalQ,
      quarterCode: qCode,
      periodFrom,
      periodTo,
      periodDisplay,
      quotedRate: 0,
      displayValue: '₹0.00',
      displayRateText: '₹0.00',
      statusCode: 'TENDER_NOT_CALLED',
      submissionStatus: 'TENDER_NOT_CALLED',
      taVerificationStatus: 'NOT_APPROVED',
      statusBadge: 'Tender Not Called (₹0.00)',
      statusLabel: 'Tender Not Called',
      isZeroPlaceholder: true,
      isApproved: false,
      companyName: '—',
      approvedCompany: 'Tender Not Called',
      companyId: '—',
      companySubmissionDate: 'Tender Not Called',
      approvalDate: '—',
      approvedBy: '—',
    };
  };

  // Build 11-Field Database Record for every Quotation Rate entry (Section 7)
  const build11FieldQuotationRateRecords = (tender, quarterKey) => {
    if (!tender) return [];
    const opt = getQuarterOptionByKey(quarterKey || tender.quarterPeriod || 'Quarter 3');
    const canonicalQ = opt ? opt.quarter : quarterKey || 'Quarter 3';
    const qCode = opt ? opt.quarterCode : 'Q3';
    const periodFrom = opt ? opt.periodFrom : tender.tenderPeriodFrom || '01/10/2026';
    const periodTo = opt ? opt.periodTo : tender.tenderPeriodTo || '31/12/2026';
    const qQuotes = getQuarterQuotations(tender, canonicalQ);
    const qDispatches = getQuarterDispatches(tender, canonicalQ);
    const mappedComps = getMappedCompaniesForTender(tender);
    const openingOk = isTenderEligibleForOpening(tender);

    const records = [];
    (tender.items || []).forEach((item) => {
      mappedComps.forEach((comp) => {
        const quote = qQuotes.find((q) => String(q.companyId) === String(comp.id)) || {};
        const dispatch = qDispatches?.[comp.id];
        const isEmailSent = quote.emailDispatchStatus === 'Sent' || dispatch?.status === 'Sent';
        const isSubmitted = quote.quotationReceivedStatus === 'Received' || Boolean(quote.isSubmitted);
        const isOtpVerified =
          quote.otpVerificationStatus === 'Verified' || quote.participationStatus === 'OTP_VERIFIED';
        const isRateUnlocked =
          openingOk && isSubmitted && isOtpVerified && quote.quotationRateVisibility === 'Available';
        const rawRate = isRateUnlocked ? Number(quote.rates?.[item.id]) : 0;
        const validQuotedRate = !isNaN(rawRate) && rawRate > 0 ? rawRate : 0;

        let submissionStatus = 'TENDER_NOT_CALLED';
        if (isSubmitted) {
          submissionStatus = 'SUBMITTED';
        } else if (isEmailSent) {
          submissionStatus = 'NOT_RECEIVED';
        }

        let taVerificationStatus = 'NOT_APPROVED';
        if (isSubmitted) {
          if (quote.taVerificationStatus === 'APPROVED' && validQuotedRate > 0) {
            taVerificationStatus = 'APPROVED';
          } else if (isRateUnlocked && validQuotedRate > 0) {
            taVerificationStatus = 'VERIFIED';
          } else {
            taVerificationStatus = 'PENDING';
          }
        }

        records.push({
          // 1. Item ID
          itemId: item.itemCode || item.id,
          itemInternalId: item.id,
          itemName: item.itemName,
          // 2. Company ID
          companyId: comp.code || comp.id,
          companyInternalId: comp.id,
          companyName: comp.name,
          // 3. Quarter ID (Q1, Q2, Q3, Q4)
          quarterId: qCode,
          quarterLabel: opt ? opt.quarterLabel : canonicalQ,
          // 4. Quotation Period From Date
          quotationPeriodFrom: quote.quotationPeriodFrom || periodFrom,
          // 5. Quotation Period To Date
          quotationPeriodTo: quote.quotationPeriodTo || periodTo,
          // 6. Quoted Rate (₹0.00 when Not Called / Not Received)
          quotedRate: isSubmitted && isRateUnlocked ? validQuotedRate : 0,
          // 7. Company Submission Date
          companySubmissionDate: isSubmitted ? (quote.companySubmissionDate || quote.emailSentDate || 'Submitted') : '—',
          // 8. Submission Status
          submissionStatus,
          // 9. Tender Assistant Verification Status
          taVerificationStatus,
          // 10. Approval Date
          approvalDate: taVerificationStatus === 'APPROVED' ? (quote.approvalDate || getBritishDateNow()) : '—',
          // 11. Approved By
          approvedBy: taVerificationStatus === 'APPROVED' ? (quote.approvedBy || 'Tender Assistant') : '—',
          isZeroPlaceholder: !isSubmitted || validQuotedRate <= 0,
        });
      });
    });
    return records;
  };

  // Section 4 & 5B: Check if Tender Opening Conditions are satisfied
  const isTenderEligibleForOpening = (tender) => {
    if (!tender || !isForwardedByChiefPharmacist(tender)) return false;
    const openingStatus = tender.tenderOpeningStatus || 'Not Opened';
    if (openingStatus !== 'Opened') return false;
    const openDateObj = parseDashboardDate(tender.tenderOpeningDate);
    if (openDateObj) {
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);
      if (todayEnd < openDateObj) return false;
    }
    return true;
  };

  // Tender Assistant Dashboard Date Entry State (DD-MM-YYYY), Quotation Period Range & Quotation & Email Two-Tab State
  const [taOpenDateStr, setTaOpenDateStr] = useState('30-10-2026');
  const [taLastDateStr, setTaLastDateStr] = useState('05-11-2026');
  const [taSelectedPeriodRange, setTaSelectedPeriodRange] = useState('01/10/2026 to 31/12/2026');
  const [taQuarterMismatchError, setTaQuarterMismatchError] = useState('');
  const [taQuotationEmailTab, setTaQuotationEmailTab] = useState('EMAIL_SEND'); // 'EMAIL_SEND' | 'EMAIL'
  const [taEmailSubjectInput, setTaEmailSubjectInput] = useState('');
  const [taEmailContentInput, setTaEmailContentInput] = useState('');
  const [taCompanyQuotePdfModalOpen, setTaCompanyQuotePdfModalOpen] = useState(false);
  const [taSelectedCompanyQuotePdfId, setTaSelectedCompanyQuotePdfId] = useState(null);
  const [taSealedRateDraftInputs, setTaSealedRateDraftInputs] = useState({});
  const taCompanyQuotePdfRef = useRef(null);
  const taComparativePdfRef = useRef(null);

  // Dashboard – Email Registration & 6-Digit OTP Verification State (5-Min Expiry, Single-Use, Hashed)
  const [taEmailRegCompanyId, setTaEmailRegCompanyId] = useState('');
  const [taEmailRegInput, setTaEmailRegInput] = useState('');
  const [taEmailRegOtpInput, setTaEmailRegOtpInput] = useState('');
  const [taEmailRegOtpSending, setTaEmailRegOtpSending] = useState(false);
  const [taEmailRegStatusMsg, setTaEmailRegStatusMsg] = useState(null);
  const [taEmailRegRemainingSec, setTaEmailRegRemainingSec] = useState(0);
  const [taVerifiedEmailTick, setTaVerifiedEmailTick] = useState(0);

  useEffect(() => {
    if (taEmailRegRemainingSec <= 0) return;
    const timer = setInterval(() => {
      setTaEmailRegRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [taEmailRegRemainingSec]);

  useEffect(() => {
    if (!activeTender) return;
    const openVal = toDashFormat(activeTender.tenderOpenDate || activeTender.tenderOpeningDate || '30-10-2026') || '30-10-2026';
    const lastVal = toDashFormat(activeTender.tenderLastDate || '05-11-2026') || '05-11-2026';
    const mappedPeriodRange =
      activeTender.quotationPeriodRange ||
      getQuarterPeriodRange(activeTender.quarterPeriod) ||
      '';
    setTaOpenDateStr(openVal);
    setTaLastDateStr(lastVal);
    setTaSelectedPeriodRange(mappedPeriodRange);
    setTaQuarterMismatchError('');

    const qOpt = getQuarterOptionByKey(activeTender.quarterPeriod || 'Quarter 3') || QUARTER_PERIOD_OPTIONS[2];
    const refNo = activeTender.originalRefNo || activeTender.tenderFileNo || getOfficialRefNo(activeTender);
    const itemsListStr = (activeTender.items || [])
      .filter((it) => !it.removedByPharmacist)
      .map((it, idx) => `${idx + 1}. ${it.itemName} | Unit: ${it.unit} | Required Qty: ${it.requiredQty}`)
      .join('\n');
    setTaEmailSubjectInput(
      `[GH Virudhachalam] Calling for Quotation – ${refNo} | Quarter: ${qOpt.quarterLabel} (${qOpt.periodDisplay})`
    );
    setTaEmailContentInput(
      `Dear Authorized Vendor / Supplier,\n\nGovernment Hospital, Virudhachalam invites sealed / online quotations for the following requirement:\n\nReference Number: ${refNo}\nWard: ${activeTender.wardName || 'General'}\nQuotation Quarter: ${qOpt.quarterLabel}\nQuotation Period: ${qOpt.periodDisplay}\nQuotation Submission Last Date: ${lastVal}\nTender Open Date: ${openVal}\n\nRequired Items:\n${itemsListStr}\n\nPlease submit your confidential quotation rates through the Vendor Portal on or before ${lastVal}.\n\nChief Civil Surgeon Medical Officer,\nGovernment Hospital, Virudhachalam.`
    );
  }, [
    activeTender?.id,
    activeTender?.tenderOpenDate,
    activeTender?.tenderOpeningDate,
    activeTender?.tenderLastDate,
    activeTender?.quarterPeriod,
    activeTender?.quotationPeriodRange,
  ]);

  const taAutoRateSubmissionLastDate = useMemo(() => {
    return computeRateSubmissionLastDate(taLastDateStr, '04-11-2026');
  }, [taLastDateStr]);

  // Handler when Tender Assistant manually selects a Quarter -> Automatically maps Quotation Period!
  const handleSelectQuarterAndAutoMapPeriod = (selectedQuarterVal) => {
    if (!activeTender) return;
    setTaQuarterMismatchError('');
    const opt = getQuarterOptionByKey(selectedQuarterVal);
    if (!opt) {
      setTaSelectedPeriodRange('');
      updateActiveTender((t) => ({
        ...t,
        quarterPeriod: '',
        quotationPeriodRange: '',
      }));
      return;
    }

    setTaSelectedPeriodRange(opt.periodDisplay);
    updateActiveTender((t) => {
      const qQuotes = getQuarterQuotations(t, opt.quarter);
      const qDispatches = getQuarterDispatches(t, opt.quarter);
      return {
        ...t,
        quarterPeriod: opt.quarter,
        quotationPeriodRange: opt.periodDisplay,
        tenderPeriodFrom: opt.periodFrom,
        tenderPeriodTo: opt.periodTo,
        quotations: qQuotes,
        companyDispatches: qDispatches,
      };
    });

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: opt.quarter,
        quotationPeriodRange: opt.periodDisplay,
        tenderPeriodFrom: opt.periodFrom,
        tenderPeriodTo: opt.periodTo,
      }),
    }).catch(() => {});

    showToast(
      `✓ Selected ${opt.quarterLabel} → Automatically mapped Quotation Period: ${opt.periodDisplay} (Isolated rates loaded for ${opt.quarterCode} only).`
    );
  };

  // Handler when Quotation Period List Box is changed -> Validates match with Quarter Selection
  const handleSelectQuotationPeriodRange = (selectedPeriodDisplay) => {
    if (!activeTender) return;
    const currentQ = activeTender.quarterPeriod || '';
    const matchedOpt = QUARTER_PERIOD_OPTIONS.find((o) => o.periodDisplay === selectedPeriodDisplay);
    if (!matchedOpt) {
      setTaSelectedPeriodRange('');
      return;
    }

    if (currentQ && currentQ !== matchedOpt.quarter) {
      const currentOpt = getQuarterOptionByKey(currentQ);
      const errMsg = `⚠️ Quarter & Quotation Period Mismatch: Selected Quarter is "${currentOpt?.quarterLabel || currentQ}" (${currentOpt?.periodDisplay}), which does not match Quotation Period "${selectedPeriodDisplay}" (${matchedOpt.quarterLabel}). Quarter and Quotation Period must match!`;
      setTaQuarterMismatchError(errMsg);
      alert(errMsg);
      return;
    }

    // If no Quarter was selected yet or it matches, set both cleanly
    setTaQuarterMismatchError('');
    setTaSelectedPeriodRange(matchedOpt.periodDisplay);
    handleSelectQuarterAndAutoMapPeriod(matchedOpt.quarter);
  };

  // Button Functionality: "Quotation Received – Add to This List?" -> Marks company quotation as Received and opens its Official Quotation PDF (with Rates Hidden until Tender Open)
  const handleAddCompanyQuotationToListAndOpenPdf = (comp) => {
    if (!activeTender) return;
    const mappedComps = getMappedCompaniesForTender(activeTender);
    const targetComp = comp || mappedComps.find((c) => c.id === taSelectedCompanyQuotePdfId) || mappedComps[0];
    if (!targetComp) {
      alert('No companies are linked to this Reference Number yet. Please link companies in the Company Management Dashboard.');
      return;
    }

    const activeQuarter = activeTender.quarterPeriod || 'Quarter 3';
    const opt = getQuarterOptionByKey(activeQuarter) || QUARTER_PERIOD_OPTIONS[2];
    const canonicalQ = opt.quarter;
    const dateNow = getBritishDateNow();

    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== activeTender.id) return t;
        const currQQuotes = getQuarterQuotations(t, canonicalQ);
        const exists = currQQuotes.some((q) => String(q.companyId) === String(targetComp.id));
        const vaultEntry = readVaultEntry(t.id, canonicalQ, targetComp.id);
        const baseQuote = exists
          ? currQQuotes.find((q) => String(q.companyId) === String(targetComp.id))
          : {
              companyId: targetComp.id,
              companyName: targetComp.name,
              email: targetComp.email,
              quarterPeriod: canonicalQ,
              quotationPeriodFrom: opt.periodFrom,
              quotationPeriodTo: opt.periodTo,
              rates: {},
            };

        const mergedRates = { ...(vaultEntry?.rates || {}), ...(baseQuote.rates || {}) };
        const updatedQuote = {
          ...baseQuote,
          companyId: targetComp.id,
          companyName: targetComp.name,
          email: targetComp.email,
          quarterPeriod: canonicalQ,
          quotationPeriodFrom: opt.periodFrom,
          quotationPeriodTo: opt.periodTo,
          isSubmitted: true,
          submissionStatus: 'SUBMITTED',
          quotationReceivedStatus: 'Received',
          companySubmissionDate: baseQuote.companySubmissionDate || dateNow,
          emailDispatchStatus: baseQuote.emailDispatchStatus === 'Sent' ? 'Sent' : 'Sent',
          emailSentDate: baseQuote.emailSentDate || dateNow,
          emailDeliveryStatus: 'Delivered',
          otpDispatchStatus: 'Sent',
          otpVerificationStatus: baseQuote.otpVerificationStatus === 'Verified' ? 'Verified' : 'Pending',
          // Rate remains Hidden (Locked) until verified/accepted and Tender is Opened
          quotationRateVisibility:
            baseQuote.taVerificationStatus === 'APPROVED' && t.tenderOpeningStatus === 'Opened'
              ? 'Available'
              : 'Locked',
          taVerificationStatus:
            baseQuote.taVerificationStatus === 'APPROVED'
              ? 'APPROVED'
              : baseQuote.taVerificationStatus === 'VERIFIED'
              ? 'VERIFIED'
              : 'PENDING',
          isZeroPlaceholder: false,
          rates: mergedRates,
        };

        const nextQQuotes = exists
          ? currQQuotes.map((q) => (String(q.companyId) === String(targetComp.id) ? updatedQuote : q))
          : [...currQQuotes, updatedQuote];

        const nextQuotationsByQuarter = {
          ...(t.quotationsByQuarter || {}),
          [canonicalQ]: nextQQuotes,
        };

        return {
          ...t,
          quarterPeriod: t.quarterPeriod || canonicalQ,
          quotationPeriodRange: t.quotationPeriodRange || opt.periodDisplay,
          quotationsByQuarter: nextQuotationsByQuarter,
          quotations: nextQQuotes,
        };
      })
    );

    setTaSelectedCompanyQuotePdfId(targetComp.id);
    setTaCompanyQuotePdfModalOpen(true);
    showToast(`✓ Quotation Received from ${targetComp.name} added to list! Opening Official Company Quotation PDF...`);
  };

  const handleOpenCompanyQuotationPdfModal = (comp = null) => {
    if (!activeTender) return;
    const mappedComps = getMappedCompaniesForTender(activeTender);
    const targetComp = comp || mappedComps.find((c) => c.id === taSelectedCompanyQuotePdfId) || mappedComps[0] || null;
    if (targetComp) {
      setTaSelectedCompanyQuotePdfId(targetComp.id);
    }
    setTaCompanyQuotePdfModalOpen(true);
  };

  const handleSaveSealedCompanyRatesInModal = (comp) => {
    if (!activeTender || !comp) return;
    const activeQuarter = activeTender.quarterPeriod || 'Quarter 3';
    const opt = getQuarterOptionByKey(activeQuarter) || QUARTER_PERIOD_OPTIONS[2];
    const canonicalQ = opt.quarter;
    const draftForComp = taSealedRateDraftInputs[comp.id] || {};
    const existingVault = readVaultEntry(activeTender.id, canonicalQ, comp.id);
    const qQuotes = getQuarterQuotations(activeTender, canonicalQ);
    const existingQuote = qQuotes.find((q) => String(q.companyId) === String(comp.id));
    const mergedRates = { ...(existingVault?.rates || {}), ...(existingQuote?.rates || {}), ...draftForComp };

    const hasValidRate = Object.values(mergedRates).some((v) => v !== undefined && v !== '' && Number(v) > 0);
    if (!hasValidRate) {
      alert('Please enter a valid quoted rate (₹) for at least one item to seal in the company quotation.');
      return;
    }

    const companySpecificOtp = existingVault?.otp || computeBoundCompanyOtp(activeTender.id, canonicalQ, comp.id);
    writeVaultEntry(activeTender.id, canonicalQ, comp.id, {
      ...(existingVault || {}),
      rates: mergedRates,
      otp: companySpecificOtp,
      submittedAt: getBritishDateTimeNow(),
    });

    updateQuarterCompanyRecord(activeTender.id, canonicalQ, comp, (q) => ({
      ...q,
      quarterPeriod: canonicalQ,
      quotationPeriodFrom: opt.periodFrom,
      quotationPeriodTo: opt.periodTo,
      isSubmitted: true,
      submissionStatus: 'SUBMITTED',
      quotationReceivedStatus: 'Received',
      companySubmissionDate: q.companySubmissionDate || getBritishDateNow(),
      isZeroPlaceholder: false,
      rates: mergedRates,
    }));

    showToast(`✓ Sealed Quotation Rates recorded for ${comp.name} (Rates remain Hidden until Tender Opening).`);
  };

  const handleOpenTenderForComparison = () => {
    if (!activeTender) return;
    const activeQuarter = activeTender.quarterPeriod || 'Quarter 3';
    const qQuotes = getQuarterQuotations(activeTender, activeQuarter);
    const acceptedQuotes = qQuotes.filter(
      (q) => (q.isSubmitted || q.quotationReceivedStatus === 'Received') && q.taVerificationStatus === 'APPROVED'
    );
    if (acceptedQuotes.length === 0) {
      alert('Please verify and accept at least one company quotation ("Verify & Accept Rate") before opening the tender for Comparative Statement.');
      return;
    }

    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== activeTender.id) return t;
        const currQQuotes = getQuarterQuotations(t, activeQuarter).map((q) =>
          q.taVerificationStatus === 'APPROVED'
            ? { ...q, quotationRateVisibility: 'Available', otpVerificationStatus: 'Verified' }
            : q
        );
        const nextQuotationsByQuarter = {
          ...(t.quotationsByQuarter || {}),
          [activeQuarter]: currQQuotes,
        };
        return {
          ...t,
          tenderOpeningStatus: 'Opened',
          comparativeStatementCompleted: true,
          quotationsByQuarter: nextQuotationsByQuarter,
          quotations: currQQuotes,
        };
      })
    );
    showToast(`✓ Comparative Statement Completed & Tender Opened! Quoted Rates and Lowest Rate (L1) are now revealed.`);
  };

  // Section 6: Tender Assistant Explicitly Verifies & Accepts a Company's Quotation Rate for the Selected Quarter ONLY
  const handleApproveCompanyRateForQuarter = (comp) => {
    if (!activeTender || !comp) return;
    const activeQuarter = activeTender.quarterPeriod || 'Quarter 3';
    const opt = getQuarterOptionByKey(activeQuarter) || QUARTER_PERIOD_OPTIONS[2];
    const canonicalQ = opt ? opt.quarter : activeQuarter;
    const qCode = opt ? opt.quarterCode : 'Q3';
    const periodFrom = opt ? opt.periodFrom : activeTender.tenderPeriodFrom || '01/10/2026';
    const periodTo = opt ? opt.periodTo : activeTender.tenderPeriodTo || '31/12/2026';

    const qQuotes = getQuarterQuotations(activeTender, canonicalQ);
    const quoteRec = qQuotes.find((q) => String(q.companyId) === String(comp.id));
    const vaultEntry = readVaultEntry(activeTender.id, canonicalQ, comp.id);
    const draftForComp = taSealedRateDraftInputs[comp.id] || {};
    const mergedCompRates = {
      ...(vaultEntry?.rates || {}),
      ...(quoteRec?.rates || {}),
      ...draftForComp,
    };

    if (!quoteRec || (!quoteRec.isSubmitted && quoteRec.quotationReceivedStatus !== 'Received')) {
      alert(`Cannot Accept Rate: ${comp.name} has not submitted a quotation for ${opt?.quarterLabel || canonicalQ}. Click "Quotation Received – Add to This List?" first.`);
      return;
    }

    const approvalDateStr = getBritishDateNow();
    const approvedByStr = loginEmail || 'Tender Assistant';

    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== activeTender.id) return t;
        const currQQuotes = getQuarterQuotations(t, canonicalQ);
        const nextQQuotes = currQQuotes.map((q) => {
          if (String(q.companyId) !== String(comp.id)) return q;
          const vEntry = readVaultEntry(t.id, canonicalQ, comp.id);
          const unlockedRates = {
            ...(vEntry?.rates || {}),
            ...(q.rates || {}),
            ...mergedCompRates,
          };
          return {
            ...q,
            quarterPeriod: canonicalQ,
            quotationPeriodFrom: periodFrom,
            quotationPeriodTo: periodTo,
            isSubmitted: true,
            quotationReceivedStatus: 'Received',
            submissionStatus: 'SUBMITTED',
            otpVerificationStatus: 'Verified',
            participationStatus: 'OTP_VERIFIED',
            quotationRateVisibility: 'Available',
            taVerificationStatus: 'APPROVED',
            approvalDate: approvalDateStr,
            approvedBy: approvedByStr,
            isZeroPlaceholder: false,
            rates: unlockedRates,
          };
        });

        const nextQuotationsByQuarter = {
          ...(t.quotationsByQuarter || {}),
          [canonicalQ]: nextQQuotes,
        };

        // Recompute Accepted L1 per item for this specific Quarter ONLY (excluding non-submitted / ₹0.00 companies)
        const approvedForQ = nextQQuotes.filter(
          (q) =>
            (q.isSubmitted || q.quotationReceivedStatus === 'Received') &&
            q.taVerificationStatus === 'APPROVED' &&
            q.quotationRateVisibility === 'Available'
        );

        const nextItems = (t.items || []).map((item) => {
          let minRate = null;
          let minComp = null;
          let winners = [];
          approvedForQ.forEach((q) => {
            const r = Number(q.rates?.[item.id]);
            if (!isNaN(r) && r > 0) {
              if (minRate === null || r < minRate) {
                minRate = r;
                minComp = q;
                winners = [q.companyName];
              } else if (r === minRate) {
                winners.push(q.companyName);
              }
            }
          });

          const nextApprovedRatesByQuarter = { ...(item.approvedRatesByQuarter || {}) };
          if (minRate !== null && minComp) {
            nextApprovedRatesByQuarter[qCode] = {
              itemId: item.itemCode || item.id,
              companyId: minComp.companyId,
              companyName: winners.length > 1 ? `TIE: ${winners.join(' & ')}` : minComp.companyName,
              quarterId: qCode,
              quotationPeriodFrom: periodFrom,
              quotationPeriodTo: periodTo,
              quotedRate: minRate,
              companySubmissionDate: minComp.companySubmissionDate || minComp.emailSentDate || approvalDateStr,
              submissionStatus: 'SUBMITTED',
              taVerificationStatus: 'APPROVED',
              approvalDate: approvalDateStr,
              approvedBy: approvedByStr,
            };
          }

          return {
            ...item,
            approvedRatesByQuarter: nextApprovedRatesByQuarter,
            lowestRate: minRate !== null ? minRate : item.lowestRate,
            lowestCompany:
              minRate !== null
                ? winners.length > 1
                  ? `TIE: ${winners.join(' & ')}`
                  : winners[0]
                : item.lowestCompany,
            isTie: winners.length > 1,
          };
        });

        // Automatically mark Comparative Statement Completed & Tender Opened when all received quotations are accepted
        const receivedForQ = nextQQuotes.filter((q) => q.isSubmitted || q.quotationReceivedStatus === 'Received');
        const allReceivedAccepted =
          receivedForQ.length > 0 && receivedForQ.every((q) => q.taVerificationStatus === 'APPROVED');

        return {
          ...t,
          quarterPeriod: t.quarterPeriod || canonicalQ,
          quotationPeriodRange: t.quotationPeriodRange || opt.periodDisplay,
          comparativeStatementCompleted: approvedForQ.length > 0 ? true : t.comparativeStatementCompleted,
          tenderOpeningStatus: allReceivedAccepted ? 'Opened' : t.tenderOpeningStatus,
          items: nextItems,
          quotationsByQuarter: nextQuotationsByQuarter,
          quotations: nextQQuotes,
        };
      })
    );

    showToast(
      `✓ Verified & Accepted ${comp.name}'s Quotation Rate for ${opt?.quarterLabel || canonicalQ} (${periodFrom} to ${periodTo})! Added to Comparative Statement.`
    );
  };

  // Verify & Accept all received company quotations in the currently selected Quarter
  const handleApproveAllVerifiedRatesForQuarter = () => {
    if (!activeTender) return;
    const activeQuarter = activeTender.quarterPeriod || 'Quarter 3';
    const opt = getQuarterOptionByKey(activeQuarter) || QUARTER_PERIOD_OPTIONS[2];
    const canonicalQ = opt ? opt.quarter : activeQuarter;
    const qQuotes = getQuarterQuotations(activeTender, canonicalQ);
    const receivedQuotes = qQuotes.filter(
      (q) => q.isSubmitted || q.quotationReceivedStatus === 'Received'
    );
    if (receivedQuotes.length === 0) {
      handleOpenCompanyQuotationPdfModal();
      return;
    }
    receivedQuotes.forEach((q) => {
      handleApproveCompanyRateForQuarter({ id: q.companyId, name: q.companyName, email: q.email });
    });
  };

  const handleSaveTenderDatesInAssistant = () => {
    if (!activeTender) return;
    const activeQuarter = activeTender.quarterPeriod;
    const currentPeriodRange = activeTender.quotationPeriodRange || getQuarterPeriodRange(activeQuarter);
    const qMatch = validateQuarterAndPeriodMatch(activeQuarter, currentPeriodRange);
    if (!qMatch.valid) {
      setTaQuarterMismatchError(qMatch.error);
      alert(qMatch.error);
      return;
    }
    setTaQuarterMismatchError('');

    const dOpen = parseDashboardDate(taOpenDateStr);
    const dLast = parseDashboardDate(taLastDateStr);
    if (!dOpen || !dLast) {
      alert('Please select valid Tender Open Date and Tender Last Date (DD-MM-YYYY).');
      return;
    }
    if (dLast.getTime() < dOpen.getTime()) {
      alert('Tender Last Date must be on or after Tender Open Date.');
      return;
    }
    const openFormatted = toDashFormat(taOpenDateStr);
    const lastFormatted = toDashFormat(taLastDateStr);
    const rateSubFormatted = computeRateSubmissionLastDate(lastFormatted, '04-11-2026');
    const qOpt = qMatch.quarterOption;

    const nextTenders = tenders.map((t) => {
      if (t.id !== activeTender.id) return t;
      return {
        ...t,
        quarterPeriod: qOpt.quarter,
        quotationPeriodRange: qOpt.periodDisplay,
        tenderPeriodFrom: qOpt.periodFrom,
        tenderPeriodTo: qOpt.periodTo,
        tenderOpenDate: openFormatted,
        tenderOpeningDate: toSlashFormat(openFormatted),
        tenderLastDate: lastFormatted,
        rateSubmissionLastDate: rateSubFormatted,
      };
    });

    setTenders(nextTenders);
    try {
      localStorage.setItem('ghvdm_etender_files', JSON.stringify(nextTenders));
      const channel = new BroadcastChannel('hospital_company_sync');
      channel.postMessage({
        type: 'TENDER_DATES_UPDATED',
        tenderId: activeTender.id,
        tenderOpenDate: openFormatted,
        tenderLastDate: lastFormatted,
        rateSubmissionLastDate: rateSubFormatted,
        timestamp: Date.now(),
      });
      channel.close();
    } catch {}

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenderOpeningDate: openFormatted,
        tenderPeriodTo: lastFormatted,
      }),
    }).catch(() => {});

    showToast(
      `✓ Tender Dates Saved & Synchronised to Company Login Page! Open: ${openFormatted} | Last: ${lastFormatted} | Rate Submission Last: ${rateSubFormatted}`
    );
  };

  // ── WARD MEDICAL OFFICER: PREPARATION WORK PERIOD + QUARTERLY DUPLICATE ITEM RESTRICTION (IST + DYNAMIC YEAR CALCULATION) ──
  const [wmoDuplicateItemWarning, setWmoDuplicateItemWarning] = useState(null);
  const [wmoPrepPeriodWarning, setWmoPrepPeriodWarning] = useState(null);
  const [showQuarterlyScheduleTable, setShowQuarterlyScheduleTable] = useState(false);

  // Get current date components in Indian Standard Time (IST - Asia/Kolkata, UTC+5:30)
  const getCurrentIstDateParts = () => {
    const now = new Date();
    try {
      const istParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now);
      const year = Number(istParts.find((p) => p.type === 'year')?.value || now.getFullYear());
      const month = Number(istParts.find((p) => p.type === 'month')?.value || now.getMonth() + 1);
      const day = Number(istParts.find((p) => p.type === 'day')?.value || now.getDate());
      return {
        year,
        month,
        day,
        ddMmYyyy: `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`,
      };
    } catch {
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const day = now.getDate();
      return {
        year,
        month,
        day,
        ddMmYyyy: `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`,
      };
    }
  };

  // Convert DD-MM-YYYY string to comparable IST timestamp (start of day or end of day in IST)
  const parseDdMmYyyyToIstMs = (ddMmYyyyStr, isEndOfDay = false) => {
    const dObj = parseDashboardDate(ddMmYyyyStr);
    if (!dObj) return 0;
    const yyyy = dObj.getFullYear();
    const mm = String(dObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dObj.getDate()).padStart(2, '0');
    const timePart = isEndOfDay ? 'T23:59:59.999+05:30' : 'T00:00:00.000+05:30';
    return new Date(`${yyyy}-${mm}-${dd}${timePart}`).getTime();
  };

  // Dynamic Year Calculation for any Quarter (Q1..Q4) and any Tender Year (automatically adapts every year)
  const buildDynamicQuarterConfig = (quarterCode, tenderYear) => {
    const y = Number(tenderYear) || getCurrentIstDateParts().year;
    if (quarterCode === 'Q1') {
      return {
        id: `Q1_${y}`,
        quarterCode: 'Q1',
        tenderYear: y,
        shortTitle: `Q1 ${y}`,
        bannerHeading: `Q1 – January to March ${y}`,
        label: `Q1 (Jan–Mar ${y})`,
        prepPeriodRange: `10-12-${y - 1} to 31-12-${y - 1}`,
        prepStart: `10-12-${y - 1}`,
        prepEnd: `31-12-${y - 1}`,
        tenderPeriodShort: `Jan–Mar ${y}`,
        tenderPeriodRange: `01-01-${y} to 31-03-${y}`,
        tenderStart: `01-01-${y}`,
        tenderEnd: `31-03-${y}`,
        restrictionUntil: `31-03-${y}`,
        eligibleAgainFrom: `01-04-${y}`,
      };
    }
    if (quarterCode === 'Q2') {
      return {
        id: `Q2_${y}`,
        quarterCode: 'Q2',
        tenderYear: y,
        shortTitle: `Q2 ${y}`,
        bannerHeading: `Q2 – April to June ${y}`,
        label: `Q2 (Apr–Jun ${y})`,
        prepPeriodRange: `10-03-${y} to 31-03-${y}`,
        prepStart: `10-03-${y}`,
        prepEnd: `31-03-${y}`,
        tenderPeriodShort: `Apr–Jun ${y}`,
        tenderPeriodRange: `01-04-${y} to 30-06-${y}`,
        tenderStart: `01-04-${y}`,
        tenderEnd: `30-06-${y}`,
        restrictionUntil: `30-06-${y}`,
        eligibleAgainFrom: `01-07-${y}`,
      };
    }
    if (quarterCode === 'Q3') {
      return {
        id: `Q3_${y}`,
        quarterCode: 'Q3',
        tenderYear: y,
        shortTitle: `Q3 ${y}`,
        bannerHeading: `Q3 – July to September ${y}`,
        label: `Q3 (Jul–Sep ${y})`,
        prepPeriodRange: `10-06-${y} to 30-06-${y}`,
        prepStart: `10-06-${y}`,
        prepEnd: `30-06-${y}`,
        tenderPeriodShort: `Jul–Sep ${y}`,
        tenderPeriodRange: `01-07-${y} to 30-09-${y}`,
        tenderStart: `01-07-${y}`,
        tenderEnd: `30-09-${y}`,
        restrictionUntil: `30-09-${y}`,
        eligibleAgainFrom: `01-10-${y}`,
      };
    }
    return {
      id: `Q4_${y}`,
      quarterCode: 'Q4',
      tenderYear: y,
      shortTitle: `Q4 ${y}`,
      bannerHeading: `Q4 – October to December ${y}`,
      label: `Q4 (Oct–Dec ${y})`,
      prepPeriodRange: `10-09-${y} to 30-09-${y}`,
      prepStart: `10-09-${y}`,
      prepEnd: `30-09-${y}`,
      tenderPeriodShort: `Oct–Dec ${y}`,
      tenderPeriodRange: `01-10-${y} to 31-12-${y}`,
      tenderStart: `01-10-${y}`,
      tenderEnd: `31-12-${y}`,
      restrictionUntil: `31-12-${y}`,
      eligibleAgainFrom: `01-01-${y + 1}`,
    };
  };

  // Build Final Quarterly Schedule dynamically starting from Q4 of baseYear through Q4 of (baseYear + 1)
  const buildDynamicQuarterlyScheduleList = (baseYear = getCurrentIstDateParts().year) => {
    const y = Number(baseYear) || 2026;
    return [
      buildDynamicQuarterConfig('Q4', y),
      buildDynamicQuarterConfig('Q1', y + 1),
      buildDynamicQuarterConfig('Q2', y + 1),
      buildDynamicQuarterConfig('Q3', y + 1),
      buildDynamicQuarterConfig('Q4', y + 1),
    ];
  };

  // Automatic Quarter Detection based on IST Date:
  // Determines both the Running Tender Quarter and the Upcoming/Active Preparation Quarter
  const detectAutomaticQuarterFromIst = (istParts = getCurrentIstDateParts()) => {
    const { year, month } = istParts;
    if (month >= 10 && month <= 12) {
      return {
        runningQuarter: buildDynamicQuarterConfig('Q4', year),
        preparationQuarter: buildDynamicQuarterConfig('Q1', year + 1),
      };
    }
    if (month >= 1 && month <= 3) {
      return {
        runningQuarter: buildDynamicQuarterConfig('Q1', year),
        preparationQuarter: buildDynamicQuarterConfig('Q2', year),
      };
    }
    if (month >= 4 && month <= 6) {
      return {
        runningQuarter: buildDynamicQuarterConfig('Q2', year),
        preparationQuarter: buildDynamicQuarterConfig('Q3', year),
      };
    }
    return {
      runningQuarter: buildDynamicQuarterConfig('Q3', year),
      preparationQuarter: buildDynamicQuarterConfig('Q4', year),
    };
  };

  const istLiveClock = getCurrentIstDateParts();
  const autoDetectedQuarters = detectAutomaticQuarterFromIst(istLiveClock);
  const dynamicQuarterlySchedule = buildDynamicQuarterlyScheduleList(istLiveClock.year);

  // Selected Target Preparation Quarter ID & IST Validation Date (defaults to Auto-Detected Preparation Quarter's Active Start Date so Banner matches Q1 – January to March 2027 & allows testing all phases)
  const [selectedPrepQuarterId, setSelectedPrepQuarterId] = useState(() => autoDetectedQuarters.preparationQuarter.id);
  const [wmoIstValidationDateStr, setWmoIstValidationDateStr] = useState(() => {
    const liveMs = parseDdMmYyyyToIstMs(istLiveClock.ddMmYyyy, false);
    const pStartMs = parseDdMmYyyyToIstMs(autoDetectedQuarters.preparationQuarter.prepStart, false);
    const pEndMs = parseDdMmYyyyToIstMs(autoDetectedQuarters.preparationQuarter.prepEnd, true);
    if (liveMs >= pStartMs && liveMs <= pEndMs) {
      return istLiveClock.ddMmYyyy;
    }
    return autoDetectedQuarters.preparationQuarter.prepStart;
  });

  const activePreparationQuarterConfig =
    dynamicQuarterlySchedule.find((q) => q.id === selectedPrepQuarterId) ||
    autoDetectedQuarters.preparationQuarter;

  // Validate whether the IST Date is within the Target Quarter's Preparation Work Period
  const validateQuarterlyPreparationPeriod = (
    targetQConfig = activePreparationQuarterConfig,
    checkDateDdMmYyyy = wmoIstValidationDateStr
  ) => {
    const checkMs = parseDdMmYyyyToIstMs(checkDateDdMmYyyy, false);
    const startMs = parseDdMmYyyyToIstMs(targetQConfig.prepStart, false);
    const endMs = parseDdMmYyyyToIstMs(targetQConfig.prepEnd, true);

    if (checkMs < startMs) {
      return {
        isAllowed: false,
        statusKey: 'BEFORE_PREPARATION',
        statusBadge: 'Preparation Period Not Started',
        quarterHeading: targetQConfig.bannerHeading,
        messageTa: `Preparation Period (${targetQConfig.prepStart} to ${targetQConfig.prepEnd}) தொடங்குவதற்கு முன்பு அடுத்த காலாண்டுக்கான (${targetQConfig.shortTitle}) புதிய Requirement Entry அனுமதிக்கப்படாது.`,
        messageEn: `New Requirement Entry for ${targetQConfig.bannerHeading} is not allowed before Preparation Start (${targetQConfig.prepStart}).`,
        config: targetQConfig,
      };
    }
    if (checkMs > endMs) {
      return {
        isAllowed: false,
        statusKey: 'ENDED_PREPARATION',
        statusBadge: 'Preparation Period Ended',
        quarterHeading: targetQConfig.bannerHeading,
        messageTa: `${targetQConfig.shortTitle} காலாண்டுக்கான Preparation Period (${targetQConfig.prepEnd}) முடிவடைந்துவிட்டதால் புதிய Requirement Preparation நிறுத்தப்பட்டுள்ளது.`,
        messageEn: `Preparation Period for ${targetQConfig.bannerHeading} ended on ${targetQConfig.prepEnd}. New Requirement Preparation is closed.`,
        config: targetQConfig,
      };
    }
    return {
      isAllowed: true,
      statusKey: 'ACTIVE_PREPARATION',
      statusBadge: 'Preparation Period Active',
      quarterHeading: targetQConfig.bannerHeading,
      messageTa: `${targetQConfig.bannerHeading} காலாண்டுக்கான Preparation Period செயல்பாட்டில் உள்ளது (${targetQConfig.prepStart} to ${targetQConfig.prepEnd}).`,
      messageEn: `Preparation Period Active for ${targetQConfig.bannerHeading} (${targetQConfig.prepStart} to ${targetQConfig.prepEnd}).`,
      config: targetQConfig,
    };
  };

  const activePrepValidationStatus = validateQuarterlyPreparationPeriod(
    activePreparationQuarterConfig,
    wmoIstValidationDateStr
  );

  const getCurrentActiveQuarterConfig = () => {
    return activePreparationQuarterConfig;
  };

  // Canonical Item ID Registry (Empty after Trial Data Reset; duplicate check is driven strictly by active approved tenders in database)
  const CANONICAL_APPROVED_TENDER_ITEMS_DB = [];

  const resolveCanonicalItemId = (itemInput) => {
    if (!itemInput) return '';
    if (typeof itemInput === 'object' && itemInput.itemId && String(itemInput.itemId).startsWith('ITEM-')) {
      return String(itemInput.itemId).trim().toUpperCase();
    }
    const rawName = typeof itemInput === 'string' ? itemInput : (itemInput.itemName || '');
    const norm = String(rawName).trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm) return '';

    const baseNorm = norm.replace(/\s*\(10[×x]10\)\s*$/i, '').trim();
    const matchedCanonical = CANONICAL_APPROVED_TENDER_ITEMS_DB.find(
      (c) => c.aliases.includes(norm) || c.aliases.includes(baseNorm) || c.itemName.toLowerCase() === norm || c.itemName.toLowerCase() === baseNorm
    );
    if (matchedCanonical) return matchedCanonical.itemId;

    return `ITEM-${baseNorm.replace(/[^a-z0-9]+/g, '-').toUpperCase()}`;
  };

  // Validate whether an item is already approved / PO issued / supplied in the active quarter tender (Cross-Ward, Item-ID based, IST date validated, excludes Draft & Rejected)
  const checkDuplicateApprovedTenderItem = (itemCandidate) => {
    const resolvedId = resolveCanonicalItemId(itemCandidate);
    if (!resolvedId) return { isDuplicate: false };

    const activeQConfig = getCurrentActiveQuarterConfig();
    const endOfQuarterIstMs = parseDdMmYyyyToIstMs(activeQConfig.restrictionUntil, true);
    const currentValidationIstMs = parseDdMmYyyyToIstMs(wmoIstValidationDateStr, false);

    // Rule 5: அடுத்த காலாண்டு தொடங்கியதும் (IST Date > restrictionUntil / >= eligibleAgainFrom) மீண்டும் பரிந்துரைக்க அனுமதிக்க வேண்டும்
    if (endOfQuarterIstMs > 0 && currentValidationIstMs > endOfQuarterIstMs) {
      return { isDuplicate: false };
    }

    // 1. Check Canonical Approved Tender Items DB for Current Quarter (Approved Rate + PO / Supply Status)
    const dbMatch = CANONICAL_APPROVED_TENDER_ITEMS_DB.find(
      (rec) =>
        rec.itemId === resolvedId &&
        Number(rec.approvedRate) > 0 &&
        (rec.poStatus === 'PO_ISSUED' || rec.supplyStatus === 'SUPPLIED')
    );
    if (dbMatch) {
      return {
        isDuplicate: true,
        itemId: dbMatch.itemId,
        itemName: typeof itemCandidate === 'object' && itemCandidate.itemName ? itemCandidate.itemName : dbMatch.itemName,
        tenderRefNo: dbMatch.tenderRefNo,
        quarterLabel: activeQConfig.bannerHeading,
        tenderPeriodRange: activeQConfig.tenderPeriodRange,
        restrictionUntil: activeQConfig.restrictionUntil,
        eligibleAgainFrom: activeQConfig.eligibleAgainFrom,
        approvedCompany: dbMatch.approvedCompany,
        approvedRate: dbMatch.approvedRate,
        supplyStatus: 'Approved Rate / PO Issued / Supplied',
      };
    }

    // 2. Check dynamic tenders in state (Cross-Ward; ONLY Approved / PO Generated / Supplied tenders; strictly ignore Draft or Rejected tenders)
    for (const t of tenders || []) {
      if (!t || t.isDeleted) continue;
      const st = String(t.status || '').toUpperCase();
      const wf = String(t.workflowStatus || '').toUpperCase();
      // Do NOT restrict items that are in Draft (WARD_PENDING) or Rejected/Cancelled status
      if (st === 'WARD_PENDING' || st === 'DRAFT' || st === 'REJECTED' || st === 'CANCELLED') continue;
      if (wf === 'WARD_PENDING' || wf === 'DRAFT' || wf === 'REJECTED' || wf === 'CANCELLED') continue;

      const isApprovedOrPoOrSupplied =
        st === 'APPROVED' ||
        st === 'PO_GENERATED' ||
        st === 'COMPLETED' ||
        wf === 'APPROVED' ||
        Boolean(t.jaoApproved) ||
        Boolean(t.purchaseOrder) ||
        Boolean(t.itemsIssuedCompleted);

      if (!isApprovedOrPoOrSupplied) continue;

      const matchedItem = (t.items || []).find((it) => resolveCanonicalItemId(it) === resolvedId);
      if (matchedItem) {
        return {
          isDuplicate: true,
          itemId: resolvedId,
          itemName: matchedItem.itemName || (typeof itemCandidate === 'string' ? itemCandidate : itemCandidate.itemName),
          tenderRefNo: t.originalRefNo || t.tenderFileNo || 'Current Quarter Tender',
          quarterLabel: activeQConfig.bannerHeading,
          tenderPeriodRange: activeQConfig.tenderPeriodRange,
          restrictionUntil: activeQConfig.restrictionUntil,
          eligibleAgainFrom: activeQConfig.eligibleAgainFrom,
          approvedCompany: matchedItem.lowestCompany || 'Approved Vendor',
          approvedRate: matchedItem.lowestRate || matchedItem.approvedRate || matchedItem.tnmscRate || 0,
          supplyStatus: 'Approved / PO Issued',
        };
      }
    }

    return { isDuplicate: false };
  };

  // Tender Period From/To fields were removed (Quarter selection is used instead); only Opening Date is validated.
  function validateTenderDates(_fromStr, _toStr, openStr) {
    const dOpen = parseDashboardDate(openStr);
    if (!dOpen) {
      return { valid: false, error: 'Please enter a valid Tender Opening Date (DD/MM/YYYY).' };
    }
    return { valid: true, error: '' };
  }

  function getOfficialRefNo(tender) {
    const year = new Date().getFullYear();
    if (!tender) return `R.No. 126/Tender/${year}`;
    const code =
      tender.refCode ||
      tender.tenderFileNo?.match(/R\.No:(\d+)/)?.[1] ||
      tender.tenderFileNo?.match(/\/(\d{3})\b/)?.[1] ||
      '126';
    return `R.No. ${code}/Tender/${year}`;
  }

  const updateActiveTender = (updater) => {
    if (!activeTender) return;
    setTenders((prev) => {
      const exists = prev.some((t) => t.id === activeTender.id);
      if (!exists) {
        const { isPlaceholderTender, ...cleanBase } = activeTender;
        const updated = typeof updater === 'function' ? updater(cleanBase) : { ...cleanBase, ...updater };
        return [updated, ...prev];
      }
      return prev.map((t) => {
        if (t.id !== activeTender.id) return t;
        return typeof updater === 'function' ? updater(t) : { ...t, ...updater };
      });
    });
  };

  // Create / Save Requirement & Generate Auto Number (Stage 1 - Ward Medical Officer -> Chief Pharmacist)
  const buildNewWmoTender = (forwardImmediately = false) => {
    const rawWard = wmoWardName || indentSelectedWard || 'Male Ward – 1 (M1)';
    const wardCode = extractWardCode(rawWard);
    const fullWardName = resolveFullWardName(rawWard, wardCode);
    const lockedQuote =
      wmoLockedQuotationRef && wmoLockedQuotationRef.seqNum
        ? wmoLockedQuotationRef
        : allocateLockedQuotationRef(rawWard, tenders);
    const seqNum = lockedQuote.seqNum;
    const formattedRef = lockedQuote.fullLine || getFormattedRefLine(seqNum, wardCode);
    const effectiveCategory = resolveEffectiveWmoCategory(wmoCategory, wmoCustomCategory);
    const autoTitle = fullWardName
      ? `${fullWardName} (${wardCode}) – ${effectiveCategory}`
      : wmoTitle.trim() || `${effectiveCategory} Requirement`;

    const catKey = resolveCategoryKey(effectiveCategory);
    const defaultLetterType =
      catKey === 'Medical Equipment Repair' || catKey === 'Electrical Equipment Repair' || catKey === 'Pipeline Repair'
        ? 'REPAIR_RECTIFICATION'
        : 'MEDICINE';

    const now = new Date();
    const nextWeek = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);
    const fmtSlash = (d) =>
      `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const fmtDash = (d) =>
      `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;

    // Ward Medical Officer Stage: Save ONLY Requirement fields (Reference Number, Ward Name, Doctor Name, Item Name, Unit, Required Quantity, Requirement Date, Requirement Type).
    // Strictly DO NOT populate Approved Rate, Quarter, or Company Name at this stage.
    const newItems = (wmoRows || [])
      .filter((r) => r && r.itemName && String(r.itemName).trim() !== '')
      .map((r, idx) => ({
        id: `ti-${Date.now()}-${idx}`,
        itemId: resolveCanonicalItemId(r),
        batchNo: r.batchNo || `B-${seqNum}-${String(idx + 1).padStart(2, '0')}`,
        itemName: String(r.itemName).trim(),
        unit: r.unit || 'Box',
        availableStock: Number(r.availableStock || 0),
        requiredQty: Number(r.requiredQty || 1),
        requirementDate: fmtSlash(now),
        requirementType: 'QUOTATION',
        workDetails: catKey === 'Medicine Procurement' ? 'Supply as per hospital requirement' : 'Repair / Rectification & Service',
        quarter: '',
        approvedCompany: null,
        lowestCompany: null,
        approvedRate: null,
        lowestRate: null,
        tnmscRate: 0,
        oldRate: 0,
        marketRate: 0,
        approvedRatesByQuarter: {},
        isTie: false,
      }));

    // Strictly start a new Requirement Reference Number with 0 linked companies (do NOT copy companies from other Reference Numbers)
    const newQuotations = [];

    const openDash = fmtDash(now);
    const lastDash = fmtDash(nextWeek);
    const rateSubDash = computeRateSubmissionLastDate(lastDash, '04-11-2026');

    return {
      seqNum,
      formattedRef,
      autoTitle,
      now,
      tenderObj: {
        id: `tnd-${Date.now()}`,
        refCode: String(seqNum),
        isIndentRequisition: false,
        quotationRefNo: formattedRef,
        tenderFileNo: formattedRef,
        originalRefNo: formattedRef,
        title: autoTitle,
        wardCode,
        fullWardName,
        wardName: fullWardName,
        doctorName: wmoDoctorName.trim() || 'Duty Medical Officer',
        requirementDate: fmtSlash(now),
        uploadedFileName: wmoUploadedFile?.name || '',
        category: effectiveCategory,
        status: forwardImmediately ? 'PENDING_PHARMACIST' : 'WARD_PENDING',
        workflowStatus: forwardImmediately ? 'PHARMACIST_PENDING' : 'WARD_PENDING',
        forwardedToPharmacist: forwardImmediately,
        // Strictly false until Chief Pharmacist verifies and forwards to Tender Assistant
        chiefPharmacistForwarded: false,
        forwardedByPharmacistAt: null,
        forwardedByPharmacistUser: null,
        quarterPeriod: '',
        tenderOpeningStatus: 'Not Opened',
        createdAt: now.toISOString(),
        dateRequestWMO: now.toISOString(),
        tenderOpenDate: openDash,
        tenderLastDate: lastDash,
        rateSubmissionLastDate: rateSubDash,
        tenderPeriodFrom: fmtSlash(now),
        tenderPeriodTo: fmtSlash(nextWeek),
        tenderOpeningDate: fmtSlash(now),
        selectedItemIds: newItems.map((it) => it.id),
        selectedCompanyIds: [],
        refLinkedCompanies: [],
        refCompaniesLocked: false,
        letterTemplateType: defaultLetterType,
        pharmacistNote: '',
        remarks: '',
        isLocked: false,
        lockHistory: [],
        companyDispatches: {},
        quotationsByQuarter: {},
        dispatchesByQuarter: {},
        items: newItems,
        quotations: newQuotations,
        purchaseOrder: null,
      },
    };
  };

  const handleNewWmoEntry = () => {
    setWmoFormLocked(false);
    setWmoLastSavedId(null);
    setGeneratedAutoNo('');
    setWmoExpandedRefId(null);
    setWmoDuplicateItemWarning(null);
    const nextQuoteRefObj = allocateLockedQuotationRef(wmoWardName || indentSelectedWard || 'Cemonce Center', tenders);
    const nextSeq = nextQuoteRefObj.seqNum;
    setWmoRows([
      {
        batchNo: `B-${nextSeq}-01`,
        itemId: '',
        itemName: '',
        unit: 'Box',
        availableStock: 0,
        requiredQty: 1,
        tnmscRate: 0,
        marketRate: 0,
      },
    ]);
    showToast(`✓ New Quotation Entry started (${nextQuoteRefObj.refNo})`);
  };

  const handleCreateRequirement = (e) => {
    if (e && e.preventDefault) e.preventDefault();

    // Mandatory Quarterly Preparation Work Period Validation (IST)
    const prepCheck = validateQuarterlyPreparationPeriod();
    if (!prepCheck.isAllowed) {
      setWmoPrepPeriodWarning(prepCheck);
      showToast(`⚠️ ${prepCheck.statusBadge}: ${prepCheck.messageTa}`);
      return;
    }
    setWmoPrepPeriodWarning(null);

    if (!wmoWardName.trim()) {
      alert('Please select a Ward Name from the Ward Name List Box.');
      return;
    }
    if (!wmoDoctorName.trim()) {
      alert('Please enter the Doctor Name before saving.');
      return;
    }
    if (isOthersCategorySelected(wmoCategory) && !String(wmoCustomCategory || '').trim()) {
      alert('Please type the custom Category name in the Others (மற்றவை) input box.');
      return;
    }
    try {
      localStorage.setItem('ghvdm_wmo_doctor_name', wmoDoctorName.trim());
    } catch {}
    const validRows = (wmoRows || []).filter((r) => r.itemName && r.itemName.trim() !== '');
    if (validRows.length === 0) {
      alert('Please enter at least 1 Item Name and Required Quantity.');
      return;
    }

    // Mandatory Duplicate Approved Tender Item Check on Save (Item ID + Current Quarter + Cross-Ward)
    for (const row of validRows) {
      const dupCheck = checkDuplicateApprovedTenderItem(row);
      if (dupCheck.isDuplicate) {
        setWmoDuplicateItemWarning(dupCheck);
        return;
      }
    }

    // Prevent duplicate tender records if the user clicks Save repeatedly on the same locked form
    if (wmoLastSavedId && tenders.some((t) => t.id === wmoLastSavedId)) {
      const existing = tenders.find((t) => t.id === wmoLastSavedId);
      setWmoFormLocked(true);
      showToast(`🔒 Requirement already saved & locked under Reference Number: ${existing?.tenderFileNo}`);
      return;
    }
    const { seqNum, formattedRef, tenderObj } = buildNewWmoTender(false);
    try {
      localStorage.setItem('ghvdm_etender_quotation_serial_v1', String(parseInt(seqNum, 10) || 1));
      localStorage.setItem('ghvdm_etender_global_serial_v1', String(parseInt(seqNum, 10) || 1));
    } catch {}
    setGeneratedSeqNo(seqNum);
    setGeneratedAutoNo(formattedRef);
    setWmoLastSavedId(tenderObj.id);
    setWmoFormLocked(true);
    setTenders([tenderObj, ...tenders]);
    setSelectedTenderId(tenderObj.id);
    fetch('/api/tenders/etender/requirements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requirementId: tenderObj.id,
        originalRequirementRefNo: tenderObj.originalRefNo,
        wardName: tenderObj.wardName,
        doctorName: tenderObj.doctorName,
        category: tenderObj.category,
        items: tenderObj.items,
        chiefPharmacistForwarded: false,
      }),
    }).catch(() => {});
    showToast(`🔒 Saved & Form Auto-Locked! Reference Number: ${formattedRef}`);
  };

  const handleForwardWmoToPharmacist = (targetId = null) => {
    // Mandatory Quarterly Preparation Work Period Validation (IST)
    const prepCheck = validateQuarterlyPreparationPeriod();
    if (!prepCheck.isAllowed) {
      setWmoPrepPeriodWarning(prepCheck);
      showToast(`⚠️ ${prepCheck.statusBadge}: ${prepCheck.messageTa}`);
      return;
    }
    setWmoPrepPeriodWarning(null);

    const idToForward = targetId || wmoLastSavedId;
    if (idToForward && tenders.some((t) => t.id === idToForward)) {
      const target = tenders.find((t) => t.id === idToForward);
      // Mandatory Duplicate Approved Tender Item Check on Forward to Chief Pharmacist
      for (const it of target?.items || []) {
        const dupCheck = checkDuplicateApprovedTenderItem(it);
        if (dupCheck.isDuplicate) {
          setWmoDuplicateItemWarning(dupCheck);
          return;
        }
      }

      const nextList = tenders.map((t) =>
        t.id === idToForward
          ? {
              ...t,
              doctorName: wmoDoctorName.trim() || t.doctorName,
              status: 'PENDING_PHARMACIST',
              workflowStatus: 'PHARMACIST_PENDING',
              forwardedToPharmacist: true,
              chiefPharmacistForwarded: false,
              isWmoLocked: true,
              dateRequestWMO: new Date().toISOString(),
            }
          : t
      );
      setTenders(nextList);
      setSelectedTenderId(idToForward);
      setEmailLogs((prev) => [
        {
          id: `e-${Date.now()}`,
          sentAt: getBritishDateTimeNow(),
          event: 'WMO_FORWARD_TO_PHARMACIST',
          to: 'ghvdmpharmacist@gmail.com',
          tenderNo: target?.tenderFileNo || '',
          refNo: target?.originalRefNo || target?.tenderFileNo || '',
          subject: `[GHVDM] Requirement Forwarded to Chief Pharmacist – ${target?.tenderFileNo || ''}`,
          status: 'Sent',
        },
        ...prev,
      ]);
      // Reset form to a blank page and allocate the next Quotation Reference Number ONLY now for the new entry
      const nextQuoteRefObj = allocateLockedQuotationRef(wmoWardName || indentSelectedWard || 'Cemonce Center', nextList);
      const nextSeqAfter = nextQuoteRefObj.seqNum;
      setWmoFormLocked(false);
      setWmoLastSavedId(null);
      setGeneratedAutoNo('');
      setGeneratedSeqNo(nextSeqAfter);
      setWmoRows([
        {
          batchNo: `B-${nextSeqAfter}-01`,
          itemId: '',
          itemName: '',
          unit: 'Box',
          availableStock: 0,
          requiredQty: 1,
          tnmscRate: 0,
          marketRate: 0,
        },
      ]);
      showToast(`✓ Forwarded to Chief Pharmacist (${target?.tenderFileNo || ''})! Next Quotation Entry ready (${nextQuoteRefObj.refNo}).`);
      return;
    }

    // If not saved yet, validate & save + lock + forward immediately to Chief Pharmacist
    if (!wmoWardName.trim() || !wmoDoctorName.trim()) {
      alert('Please select Ward Name and enter Doctor Name before forwarding to the Chief Pharmacist.');
      return;
    }
    if (isOthersCategorySelected(wmoCategory) && !String(wmoCustomCategory || '').trim()) {
      alert('Please type the custom Category name in the Others (மற்றவை) input box before forwarding.');
      return;
    }
    try {
      localStorage.setItem('ghvdm_wmo_doctor_name', wmoDoctorName.trim());
    } catch {}
    const validRows = (wmoRows || []).filter((r) => r.itemName && r.itemName.trim() !== '');
    if (validRows.length === 0) {
      alert('Please enter at least 1 Item Name and Required Quantity before forwarding.');
      return;
    }
    // Mandatory Duplicate Approved Tender Item Check before Forwarding to Chief Pharmacist
    for (const row of validRows) {
      const dupCheck = checkDuplicateApprovedTenderItem(row);
      if (dupCheck.isDuplicate) {
        setWmoDuplicateItemWarning(dupCheck);
        return;
      }
    }

    const { seqNum, formattedRef, autoTitle, now, tenderObj } = buildNewWmoTender(true);
    try {
      localStorage.setItem('ghvdm_etender_quotation_serial_v1', String(parseInt(seqNum, 10) || 1));
      localStorage.setItem('ghvdm_etender_global_serial_v1', String(parseInt(seqNum, 10) || 1));
    } catch {}
    const updatedList = [{ ...tenderObj, isWmoLocked: true }, ...tenders];
    setTenders(updatedList);
    setSelectedTenderId(tenderObj.id);
    fetch('/api/tenders/etender/requirements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requirementId: tenderObj.id,
        originalRequirementRefNo: tenderObj.originalRefNo,
        wardName: tenderObj.wardName,
        doctorName: tenderObj.doctorName,
        category: tenderObj.category,
        items: tenderObj.items,
        chiefPharmacistForwarded: false,
      }),
    }).catch(() => {});
    setEmailLogs((prev) => [
      {
        id: `e-${Date.now()}`,
        sentAt: getBritishDateTimeNow(),
        event: 'WMO_FORWARD_TO_PHARMACIST',
        to: 'ghvdmpharmacist@gmail.com',
        tenderNo: formattedRef,
        refNo: `R.No. ${seqNum}/Tender/${now.getFullYear()}`,
        subject: `[GHVDM] Requirement Forwarded to Chief Pharmacist – ${formattedRef} (${autoTitle})`,
        status: 'Sent',
      },
      ...prev,
    ]);
    // Reset form to a blank page and allocate the next Quotation Reference Number ONLY now for the new entry
    const nextQuoteRefObj = allocateLockedQuotationRef(wmoWardName || indentSelectedWard || 'Cemonce Center', updatedList);
    const nextSeqAfter = nextQuoteRefObj.seqNum;
    setWmoFormLocked(false);
    setWmoLastSavedId(null);
    setGeneratedAutoNo('');
    setGeneratedSeqNo(nextSeqAfter);
    setWmoRows([
      {
        batchNo: `B-${nextSeqAfter}-01`,
        itemId: '',
        itemName: '',
        unit: 'Box',
        availableStock: 0,
        requiredQty: 1,
        tnmscRate: 0,
        marketRate: 0,
      },
    ]);
    showToast(`✓ Forwarded to Chief Pharmacist Dashboard (${formattedRef})! Next Quotation Entry ready (${nextQuoteRefObj.refNo}).`);
  };

  // Workflow Status Update Helper (Enforces Centralized Workflow Status, Auto-Lock & Atomic JAO Approval)
  const updateTenderStatus = (tenderId, nextStatus, roleNote, emailEvent = null, emailTo = 'viruthachalamgh@gmail.com') => {
    const targetTender = tenders.find((t) => t.id === tenderId);
    if (!targetTender) return;

    const currentStage = getCentralWorkflowStage(targetTender);
    if (currentStage >= 6) {
      alert('🔒 AUTO-LOCKED: This tender file has already been JAO Approved and cannot be modified.');
      return;
    }

    const nowFormatted = getBritishDateTimeNow();
    const forwardingUser = loginEmail || 'Chief Pharmacist (GH Virudhachalam)';

    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderId) return t;
        const updated = {
          ...t,
          status: nextStatus,
          remarks: roleNote || t.remarks,
          pharmacistNote: nextStatus === 'QUOTATION_CALL' ? (roleNote ?? t.pharmacistNote ?? '') : t.pharmacistNote,
        };
        const historyEntry = {
          stage: nextStatus,
          at: nowFormatted,
          by: loginEmail || activeView || 'Official',
          note: roleNote || '',
        };
        updated.approvalHistory = [...(Array.isArray(t.approvalHistory) ? t.approvalHistory : []), historyEntry];

        if (nextStatus === 'PENDING_PHARMACIST' || nextStatus === 'PHARMACIST_PENDING') {
          updated.workflowStatus = 'PHARMACIST_PENDING';
          updated.forwardedToPharmacist = true;
          updated.wmoLockedAt = nowFormatted;
          updated.dateRequestWMO = new Date().toISOString();
          updated.chiefPharmacistForwarded = false;
        }
        if (nextStatus === 'QUOTATION_CALL' || nextStatus === 'ASSISTANT_PENDING') {
          updated.workflowStatus = 'ASSISTANT_PENDING';
          updated.forwardedToPharmacist = true;
          updated.dateRequestPharmacist = updated.dateRequestPharmacist || new Date().toISOString();
          updated.chiefPharmacistForwarded = true;
          updated.forwardedByPharmacistAt = updated.forwardedByPharmacistAt || nowFormatted;
          updated.forwardedByPharmacistUser = updated.forwardedByPharmacistUser || forwardingUser;
          // Preserve quarterPeriod if already set (or for Indent records), but do NOT force a default Quarter on Quotation requirements before Tender Assistant selection
          updated.quarterPeriod = updated.quarterPeriod || (updated.isIndentRequisition ? 'Quarter 4' : '');
        }
        if (nextStatus === 'PENDING_SUPERINTENDENT' || nextStatus === 'SUPERINTENDENT_PENDING') {
          updated.workflowStatus = 'SUPERINTENDENT_PENDING';
          updated.forwardedToPharmacist = true;
          updated.chiefPharmacistForwarded = true;
          updated.taForwardedToSuperintendent = true;
          updated.taForwardedAt = nowFormatted;
        }
        if (nextStatus === 'PENDING_JAO' || nextStatus === 'JAO_PENDING') {
          updated.workflowStatus = 'JAO_PENDING';
          updated.dateSuperintendent = new Date().toISOString();
          updated.forwardedToPharmacist = true;
          updated.chiefPharmacistForwarded = true;
          updated.taForwardedToSuperintendent = true;
          updated.supForwardedToJAO = true;
          updated.supForwardedAt = nowFormatted;
        }
        if (nextStatus === 'PO_GENERATED' || nextStatus === 'APPROVED') {
          updated.workflowStatus = 'APPROVED';
          updated.status = 'APPROVED';
          updated.isLocked = true;
          updated.forwardedToPharmacist = true;
          updated.chiefPharmacistForwarded = true;
          updated.taForwardedToSuperintendent = true;
          updated.supForwardedToJAO = true;
          updated.jaoApproved = true;
          updated.jaoApprovedDate = getBritishDateNow();
          updated.jaoApprovedBy = loginEmail || 'JAO (GH Virudhachalam)';
          const activeItems = (t.items || []).filter((it) => !it.removedByPharmacist);
          updated.jaoApprovedRates = activeItems.map((it) => ({
            itemId: it.id,
            batchNo: it.batchNo,
            itemName: it.itemName,
            unit: it.unit,
            requiredQty: it.requiredQty,
            lowestCompany: it.lowestCompany || it.approvedCompany || null,
            lowestRate: it.lowestRate ?? it.approvedRate ?? null,
            approvedRate: it.approvedRate ?? it.lowestRate ?? null,
          }));
          updated.dateTenderApproved = new Date().toISOString();
          updated.purchaseOrder = {
            poNumber: `GHVDM/PO/${new Date().getFullYear()}/${String(prev.length).padStart(3, '0')}`,
            awardedCompany: t.items[0]?.lowestCompany || t.items[0]?.approvedCompany || 'Approved Vendor',
            orderType: t.category?.includes('Repair') ? 'REPAIR_WORK_ORDER' : 'PURCHASE_ORDER',
            issuedAt: getBritishDateNow(),
          };
        }
        return updated;
      })
    );

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(tenderId)}/workflow-transition`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalRequirementRefNo: targetTender.originalRefNo || targetTender.tenderFileNo,
        wardName: targetTender.wardName,
        doctorName: targetTender.doctorName,
        category: targetTender.category,
        targetStage: nextStatus === 'PO_GENERATED' ? 'APPROVED' : nextStatus,
        actor: forwardingUser,
        remarks: roleNote,
        items: targetTender.items,
        approvedDate: getBritishDateNow(),
        approvedBy: loginEmail || 'JAO (GH Virudhachalam)',
        approvedRates: (targetTender.items || []).map((it) => ({
          itemId: it.id,
          batchNo: it.batchNo,
          itemName: it.itemName,
          lowestCompany: it.lowestCompany || it.approvedCompany || null,
          lowestRate: it.lowestRate ?? it.approvedRate ?? null,
          approvedRate: it.approvedRate ?? it.lowestRate ?? null,
        })),
      }),
    }).catch(() => {});

    if (nextStatus === 'QUOTATION_CALL') {
      fetch(`/api/tenders/etender/requirements/${encodeURIComponent(tenderId)}/forward-to-assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalRequirementRefNo: targetTender.originalRefNo || targetTender.tenderFileNo,
          wardName: targetTender.wardName,
          doctorName: targetTender.doctorName,
          category: targetTender.category,
          pharmacistRecommendation: roleNote,
          forwardedByUser: forwardingUser,
          items: targetTender.items,
        }),
      }).catch(() => {});
    }

    if (emailEvent) {
      setEmailLogs((prev) => [
        {
          id: `e-${Date.now()}`,
          sentAt: nowFormatted,
          event: emailEvent,
          to: emailTo,
          tenderNo: targetTender?.tenderFileNo || tenderId,
          refNo: getOfficialRefNo(targetTender),
          subject: `[GHVDM ${emailEvent}] ${targetTender?.tenderFileNo || ''} (Forwarded by ${forwardingUser})`,
          status: 'Sent',
        },
        ...prev,
      ]);
    }
    showToast(`✓ Status updated: ${nextStatus === 'QUOTATION_CALL' ? 'Verified & Forwarded to Tender Assistant Dashboard' : nextStatus}`);
  };

  // Section 8: Calculate Comparative Statement (L1 & Ties ONLY among OTP_VERIFIED & Rate-Available companies for the selected Quarter Period)
  const handleCalculateComparative = (tenderId) => {
    const target = tenders.find((t) => t.id === tenderId);
    if (!target) return;
    if (!isForwardedByChiefPharmacist(target)) {
      alert('Access Denied: Requirement has not been forwarded by the Chief Pharmacist Dashboard.');
      return;
    }
    if (target.isLocked) {
      alert('This tender record is locked. Unlock with authorisation before modifying comparative statement calculations.');
      return;
    }
    const activeQuarter = target.quarterPeriod;
    if (!activeQuarter || !QUARTER_PERIOD_OPTIONS.some((o) => o.quarter === activeQuarter)) {
      alert('Validation Error: Please select a Quarter Period (Quarter 1 to Quarter 4) before generating the Comparative Statement.');
      return;
    }
    if (!isTenderEligibleForOpening(target)) {
      alert('Confidentiality Lock Active: Comparative Statement (L1) cannot be calculated before Tender Opening conditions are satisfied (Tender Opening Status must be "Opened" and Opening Date reached).');
      return;
    }

    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderId) return t;
        const mappedForTender = getMappedCompaniesForTender(t);
        const activeNameSet = new Set(
          mappedForTender
            .filter((c) => c.status === 'Active' && c.isActive !== false)
            .map((c) => String(c.name || '').trim().toUpperCase().replace(/\s+/g, ' '))
        );
        const activeIdSet = new Set(
          mappedForTender.filter((c) => c.status === 'Active' && c.isActive !== false).map((c) => String(c.id))
        );
        const quarterQuotes = getQuarterQuotations(t, activeQuarter);
        const eligibleQuotes = quarterQuotes.filter(
          (q) =>
            (activeIdSet.has(String(q.companyId)) ||
              activeNameSet.has(String(q.companyName || '').trim().toUpperCase().replace(/\s+/g, ' '))) &&
            (q.participationStatus === 'OTP_VERIFIED' || q.otpVerificationStatus === 'Verified') &&
            (q.isSubmitted || q.quotationReceivedStatus === 'Received') &&
            q.quotationRateVisibility === 'Available'
        );
        const updatedItems = t.items.map((item) => {
          let minRate = null;
          let winners = [];
          eligibleQuotes.forEach((q) => {
            const rawVal = q.rates?.[item.id];
            // Never treat missing, null, empty, or <= 0 rate as a valid quotation
            if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
              const r = Number(rawVal);
              if (!isNaN(r) && r > 0) {
                if (minRate === null || r < minRate) {
                  minRate = r;
                  winners = [q.companyName];
                } else if (r === minRate) {
                  winners.push(q.companyName);
                }
              }
            }
          });
          return {
            ...item,
            lowestRate: minRate,
            lowestCompany:
              minRate === null
                ? 'No Verified Quote'
                : winners.length > 1
                ? `TIE: ${winners.join(' & ')}`
                : winners[0],
            isTie: winners.length > 1,
          };
        });
        return { ...t, items: updatedItems };
      })
    );

    setEmailLogs((prev) => [
      {
        id: `e-comp-${Date.now()}`,
        sentAt: getBritishDateTimeNow(),
        event: 'COMPARATIVE_STATEMENT_GENERATED',
        to: 'viruthachalamgh@gmail.com',
        tenderNo: target.tenderFileNo,
        refNo: getOfficialRefNo(target),
        subject: `[GHVDM] Comparative Statement Generated – ${target.tenderFileNo}`,
        status: 'Sent',
      },
      ...prev,
    ]);
    showToast('Comparative Statement generated from eligible OTP-verified quotations!');
  };

  // ── TENDER ASSISTANT: ITEM & COMPANY SELECTION, SAVE, LOCK, UNLOCK, DELETE, EMAILS & DOWNLOADS ──
  const getSelectedItemsForTender = (t) => {
    if (!t) return [];
    const selIds = Array.isArray(t.selectedItemIds) ? t.selectedItemIds : t.items.map((it) => it.id);
    return t.items.filter((it) => selIds.includes(it.id));
  };

  const handleToggleItemCheckbox = (itemId) => {
    if (!activeTender || activeTender.isLocked) return;
    const current = Array.isArray(activeTender.selectedItemIds)
      ? activeTender.selectedItemIds
      : activeTender.items.map((it) => it.id);
    const exists = current.includes(itemId);
    const next = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
    updateActiveTender({ selectedItemIds: next });
  };

  const handleToggleAllItemsCheckbox = () => {
    if (!activeTender || activeTender.isLocked) return;
    const allIds = activeTender.items.map((it) => it.id);
    const current = Array.isArray(activeTender.selectedItemIds) ? activeTender.selectedItemIds : allIds;
    const allSelected = allIds.length > 0 && allIds.every((id) => current.includes(id));
    updateActiveTender({ selectedItemIds: allSelected ? [] : allIds });
  };

  const handleToggleCompanyCheckbox = (compId) => {
    if (!activeTender || activeTender.isLocked) return;
    const activeIds = companies.filter((c) => c.status === 'Active').map((c) => c.id);
    const current = Array.isArray(activeTender.selectedCompanyIds) ? activeTender.selectedCompanyIds : activeIds;
    const exists = current.includes(compId);
    const next = exists ? current.filter((id) => id !== compId) : [...current, compId];
    updateActiveTender({ selectedCompanyIds: next });
  };

  const handleToggleAllCompaniesCheckbox = () => {
    if (!activeTender || activeTender.isLocked) return;
    const activeIds = companies.filter((c) => c.status === 'Active').map((c) => c.id);
    const current = Array.isArray(activeTender.selectedCompanyIds) ? activeTender.selectedCompanyIds : activeIds;
    const allSelected = activeIds.length > 0 && activeIds.every((id) => current.includes(id));
    updateActiveTender({ selectedCompanyIds: allSelected ? [] : activeIds });
  };

  const handleSaveTenderDetails = () => {
    if (!activeTender) return;
    if (activeTender.isLocked) {
      alert('This tender is locked and cannot be modified without authorised unlock.');
      return;
    }
    const dateCheck = validateTenderDates(
      activeTender.tenderPeriodFrom,
      activeTender.tenderPeriodTo,
      activeTender.tenderOpeningDate
    );
    if (!dateCheck.valid) {
      alert(dateCheck.error);
      return;
    }
    updateActiveTender({
      savedAt: getBritishDateTimeNow(),
    });
    showToast(`Saved tender dates, ${getSelectedItemsForTender(activeTender).length} selected items & company selections for ${activeTender.tenderFileNo}!`);
  };

  const handleConfirmSaveAndLock = () => {
    if (!activeTender) return;
    const dateCheck = validateTenderDates(
      activeTender.tenderPeriodFrom,
      activeTender.tenderPeriodTo,
      activeTender.tenderOpeningDate
    );
    if (!dateCheck.valid) {
      alert(dateCheck.error);
      setTaLockModalOpen(false);
      return;
    }
    const selItems = getSelectedItemsForTender(activeTender);
    if (selItems.length < 2) {
      alert('Validation Error: Please select at least 2 items before locking the tender.');
      setTaLockModalOpen(false);
      return;
    }

    const nowStr = getBritishDateTimeNow();
    updateActiveTender((t) => {
      const updatedDispatches = { ...(t.companyDispatches || {}) };
      (t.selectedCompanyIds || []).forEach((cid) => {
        if (updatedDispatches[cid]) {
          updatedDispatches[cid] = { ...updatedDispatches[cid], previousStatus: updatedDispatches[cid].status, status: 'Locked' };
        }
      });
      return {
        ...t,
        isLocked: true,
        lockedAt: nowStr,
        lockedBy: loginEmail || 'Tender Assistant',
        companyDispatches: updatedDispatches,
        lockHistory: [
          ...(t.lockHistory || []),
          { action: 'LOCKED', timestamp: nowStr, by: loginEmail || 'Tender Assistant', reason: 'Tender details & selected items locked' },
        ],
      };
    });

    setEmailLogs((prev) => [
      {
        id: `e-lock-${Date.now()}`,
        sentAt: nowStr,
        event: 'TENDER_LOCKED',
        to: 'viruthachalamgh@gmail.com',
        tenderNo: activeTender.tenderFileNo,
        refNo: getOfficialRefNo(activeTender),
        subject: `[GHVDM Audit] Tender Locked by ${loginEmail || 'Tender Assistant'} (${selItems.length} items)`,
        status: 'Locked',
      },
      ...prev,
    ]);
    setTaLockModalOpen(false);
    showToast(`Tender ${activeTender.tenderFileNo} saved and locked!`);
  };

  const handleConfirmAuthorisedUnlock = () => {
    if (!activeTender) return;
    if (!taUnlockReason.trim()) {
      alert('Please enter an authorisation reason to unlock this tender.');
      return;
    }
    const nowStr = getBritishDateTimeNow();
    updateActiveTender((t) => {
      const updatedDispatches = { ...(t.companyDispatches || {}) };
      Object.keys(updatedDispatches).forEach((cid) => {
        if (updatedDispatches[cid]?.status === 'Locked') {
          updatedDispatches[cid] = {
            ...updatedDispatches[cid],
            status: updatedDispatches[cid].previousStatus || 'Sent',
          };
        }
      });
      return {
        ...t,
        isLocked: false,
        companyDispatches: updatedDispatches,
        lockHistory: [
          ...(t.lockHistory || []),
          { action: 'UNLOCKED', timestamp: nowStr, by: loginEmail || 'Higher Official / JAO', reason: taUnlockReason.trim() },
        ],
      };
    });

    setEmailLogs((prev) => [
      {
        id: `e-unlock-${Date.now()}`,
        sentAt: nowStr,
        event: 'TENDER_AUTHORISED_UNLOCK',
        to: 'viruthachalamgh@gmail.com',
        tenderNo: activeTender.tenderFileNo,
        refNo: getOfficialRefNo(activeTender),
        subject: `[GHVDM Audit] Authorised Unlock – Reason: ${taUnlockReason.trim()}`,
        status: 'Sent',
      },
      ...prev,
    ]);
    setTaUnlockReason('');
    setTaUnlockModalOpen(false);
    showToast(`Tender ${activeTender.tenderFileNo} unlocked with audit trail recorded!`);
  };

  const handleConfirmDeleteAction = () => {
    if (!activeTender) return;
    if (activeTender.isLocked) {
      alert('Cannot delete items or records while the tender is locked.');
      setTaDeleteModalOpen(false);
      return;
    }
    if (!taDeleteReason.trim()) {
      alert('Please enter a reason for deletion (recorded in audit history).');
      return;
    }
    const nowStr = getBritishDateTimeNow();

    if (taDeleteMode === 'SELECTED_ITEMS') {
      const selIds = activeTender.selectedItemIds || [];
      if (selIds.length === 0) {
        alert('No items are selected for deletion.');
        return;
      }
      if (selIds.length === activeTender.items.length) {
        alert('Cannot delete all items from a tender. Keep at least 1 item or use Soft-Delete Tender Record.');
        return;
      }
      const deletedNames = activeTender.items
        .filter((it) => selIds.includes(it.id))
        .map((it) => it.itemName)
        .join(', ');
      const remainingItems = activeTender.items.filter((it) => !selIds.includes(it.id));
      updateActiveTender({
        items: remainingItems,
        selectedItemIds: remainingItems.map((it) => it.id),
      });
      setEmailLogs((prev) => [
        {
          id: `e-del-item-${Date.now()}`,
          sentAt: nowStr,
          event: 'ITEM_DELETED',
          to: 'viruthachalamgh@gmail.com',
          tenderNo: activeTender.tenderFileNo,
          refNo: getOfficialRefNo(activeTender),
          subject: `[Audit] Deleted Items (${deletedNames}) – Reason: ${taDeleteReason.trim()}`,
          status: 'Recorded',
        },
        ...prev,
      ]);
      showToast(`Deleted selected item(s) from ${activeTender.tenderFileNo}. Audit history preserved.`);
    } else {
      // Soft-delete tender record so historical email dispatch and audit logs remain intact
      const remainingTenders = tenders.filter((t) => t.id !== activeTender.id && !t.isDeleted);
      setTenders((prev) =>
        prev.map((t) =>
          t.id === activeTender.id
            ? { ...t, isDeleted: true, deletedAt: nowStr, deletedReason: taDeleteReason.trim() }
            : t
        )
      );
      if (remainingTenders.length > 0) {
        setSelectedTenderId(remainingTenders[0].id);
      }
      setEmailLogs((prev) => [
        {
          id: `e-del-tnd-${Date.now()}`,
          sentAt: nowStr,
          event: 'TENDER_SOFT_DELETED',
          to: 'viruthachalamgh@gmail.com',
          tenderNo: activeTender.tenderFileNo,
          refNo: getOfficialRefNo(activeTender),
          subject: `[Audit] Tender Soft-Deleted – Reason: ${taDeleteReason.trim()}`,
          status: 'Archived',
        },
        ...prev,
      ]);
      showToast(`Tender ${activeTender.tenderFileNo} archived (soft-deleted). Historical logs preserved.`);
    }

    setTaDeleteReason('');
    setTaDeleteModalOpen(false);
  };

  // ── OFFICIAL QUOTATION LETTER & TENDER OPENING LETTER GENERATOR (SECTIONS 2, 3, 4, 7, 8, 9, 10) ──
  const getQuotationLetterData = (tender, companyObj) => {
    const refNo = getOfficialRefNo(tender);
    const letterDate = getBritishDateNow();
    const qOpt = getQuarterOptionByKey(tender?.quarterPeriod || 'Quarter 3') || QUARTER_PERIOD_OPTIONS[2];
    const quarterLabel = qOpt.quarterLabel;
    const periodFrom = qOpt.periodFrom;
    const periodTo = qOpt.periodTo;
    const quotationPeriodDisplay = qOpt.periodDisplay;
    const openingDate = toDashFormat(tender?.tenderOpeningDate || '28/10/2026');
    const selectedItems = getSelectedItemsForTender(tender);
    const firstItem = selectedItems[0]?.itemName || '[First Selected Item]';
    const secondItem = selectedItems[1]?.itemName || '[Second Selected Item]';
    const templateType = tender?.letterTemplateType || 'MEDICINE';

    const comp = companyObj || companies[0] || {
      name: 'Registered Vendor',
      address: '',
      cityStatePin: '',
      email: '',
      gstin: '',
    };

    if (templateType === 'TENDER_OPENING') {
      return {
        templateType: 'TENDER_OPENING',
        badgeLabel: 'TENDER OPENING LETTER',
        accentBorder: '#0b3558',
        subBoxBg: '#eff6ff',
        subBoxBorder: '#1e3a8a',
        refNo,
        letterDate,
        quarterLabel,
        quotationPeriodDisplay,
        periodFrom,
        periodTo,
        openingDate,
        company: comp,
        selectedItems,
        isValidSelection: selectedItems.length >= 1,
        validationMessage:
          selectedItems.length < 1 ? 'Please select at least 1 item for the Tender Opening Letter.' : '',
        subject: `Government Hospital, Virudhachalam – Tender Opening Notice & OTP Verification for Tender File ${tender?.tenderFileNo || ''} [${quarterLabel}: ${quotationPeriodDisplay}] (${firstItem}${selectedItems.length > 1 ? ` and ${secondItem}` : ''}) – Reg.`,
        bodyParagraphs: [
          `With reference to the quotation call under ${refNo} for Government Hospital, Virudhachalam for Quotation Quarter: ${quarterLabel} (Quotation Period: ${quotationPeriodDisplay}), this is to inform that the sealed / electronic quotations received will be opened on the scheduled Tender Opening Date: ${openingDate}.`,
          `All participating registered companies / vendors are requested to keep their registered Gmail ID (${comp.email || 'registered email'}) active to receive and verify the Opening Day OTP for unlocking their submitted quotation rates in the presence of the Hospital Tender Committee.`,
        ],
        tableThirdColHeader: 'Unit',
        tableFourthColHeader: 'Required Quantity',
        terms: [
          `Quotation Quarter: ${quarterLabel} | Quotation Period: ${quotationPeriodDisplay}.`,
          `Tender Opening Date is scheduled on ${openingDate} at Government Hospital, Virudhachalam.`,
          `Only quotations submitted for ${quarterLabel} (${quotationPeriodDisplay}) and verified & approved by the Tender Assistant will be added to the Approved Rate Table for ${quarterLabel}.`,
          `The Chief Civil Surgeon Medical Officer reserves the right to postpone or cancel the tender opening with recorded administrative reasons.`,
        ],
        enclosureText: 'List of Tender Items & Participating Registered Vendors.',
      };
    }

    if (templateType === 'MEDICAL_EQUIPMENT') {
      return {
        templateType: 'MEDICAL_EQUIPMENT',
        badgeLabel: 'Letter 2 – Medical Equipment Supply Quotation',
        accentBorder: '#15803d',
        subBoxBg: '#f0fdf4',
        subBoxBorder: '#16a34a',
        refNo,
        letterDate,
        quarterLabel,
        quotationPeriodDisplay,
        periodFrom,
        periodTo,
        openingDate,
        company: comp,
        selectedItems,
        isValidSelection: selectedItems.length >= 2,
        validationMessage:
          selectedItems.length < 2
            ? 'Validation Required: Please select at least two (2) items in the Comparative Statement table to generate the Quotation Request Letter.'
            : '',
        subject: `Government Hospital, Virudhachalam – Calling for Quotation for Supply of Medical Equipment [${quarterLabel}: ${quotationPeriodDisplay}] – ${firstItem} and ${secondItem} – Reg.`,
        bodyParagraphs: [
          `Quotations are invited from eligible and authorized firms for the supply of the following medical equipment required for Government Hospital, Virudhachalam for Quotation Quarter: ${quarterLabel} (Quotation Period: ${quotationPeriodDisplay}). The quotation should be submitted in a sealed cover so as to reach this office on or before the last date mentioned. The rates should be quoted as per the technical specifications, warranty requirements and quantities given below.`,
        ],
        tableThirdColHeader: 'Unit',
        tableFourthColHeader: 'Required Quantity',
        terms: [
          `Quotation Quarter: ${quarterLabel} | Quotation Period: ${quotationPeriodDisplay}.`,
          `Rates should be inclusive of all taxes, packing, installation and delivery charges at Government Hospital, Virudhachalam.`,
          `The brand name, make, model, technical specifications, warranty period, AMC details and after-sales service details should be clearly mentioned.`,
          `The quotation should be valid for ${quarterLabel} (${quotationPeriodDisplay}).`,
          `The medical equipment should be supplied and installed as per the requirement and within the stipulated time.`,
          `The undersigned reserves the right to accept or reject any or all the quotations without assigning any reason.`,
          `The sealed quotation should be superscribed as "Quotation for Supply of Medical Equipment – ${quarterLabel}".`,
        ],
        enclosureText: 'List of Medical Equipment required.',
      };
    }

    if (templateType === 'REPAIR_RECTIFICATION') {
      return {
        templateType: 'REPAIR_RECTIFICATION',
        badgeLabel: 'Letter 3 – Repair and Rectification Quotation',
        accentBorder: '#c2410c',
        subBoxBg: '#fff7ed',
        subBoxBorder: '#ea580c',
        refNo,
        letterDate,
        quarterLabel,
        quotationPeriodDisplay,
        periodFrom,
        periodTo,
        openingDate,
        company: comp,
        selectedItems,
        isValidSelection: selectedItems.length >= 2,
        validationMessage:
          selectedItems.length < 2
            ? 'Validation Required: Please select at least two (2) items in the Comparative Statement table to generate the Quotation Request Letter.'
            : '',
        subject: `Government Hospital, Virudhachalam – Calling for Quotation for Repair / Rectification [${quarterLabel}: ${quotationPeriodDisplay}] of ${firstItem} and ${secondItem} – Reg.`,
        bodyParagraphs: [
          `Quotations are invited from authorized service providers for the repair and rectification works of the following equipment / installations in Government Hospital, Virudhachalam for Quotation Quarter: ${quarterLabel} (Quotation Period: ${quotationPeriodDisplay}). The quotation should be submitted in a sealed cover so as to reach this office on or before the last date mentioned. The rates should be quoted for the specific repair / rectification works detailed below.`,
        ],
        tableThirdColHeader: 'Unit',
        tableFourthColHeader: 'Work Details',
        terms: [
          `Quotation Quarter: ${quarterLabel} | Quotation Period: ${quotationPeriodDisplay}.`,
          `Rates should be inclusive of all taxes, labour charges, spares and service charges at Government Hospital, Virudhachalam.`,
          `Detailed estimate, spare parts cost, service conditions and warranty period for the repaired items should be clearly mentioned.`,
          `The quotation should be valid for ${quarterLabel} (${quotationPeriodDisplay}).`,
          `The repair / rectification works should be completed as per the requirement and within the stipulated time.`,
          `The undersigned reserves the right to accept or reject any or all the quotations without assigning any reason.`,
          `The sealed quotation should be superscribed as "Quotation for Repair & Rectification Works – ${quarterLabel}".`,
        ],
        enclosureText: 'List of Equipment / Works for Repair & Rectification.',
      };
    }

    // Default: Letter 1 – Medicine Procurement Quotation
    return {
      templateType: 'MEDICINE',
      badgeLabel: 'Letter 1 – Medicine Procurement Quotation',
      accentBorder: '#1d4ed8',
      subBoxBg: '#eff6ff',
      subBoxBorder: '#2563eb',
      refNo,
      letterDate,
      quarterLabel,
      quotationPeriodDisplay,
      periodFrom,
      periodTo,
      openingDate,
      company: comp,
      selectedItems,
      isValidSelection: selectedItems.length >= 2,
      validationMessage:
        selectedItems.length < 2
          ? 'Validation Required: Please select at least two (2) items in the Comparative Statement table to generate the Quotation Request Letter.'
          : '',
      subject: `Government Hospital, Virudhachalam – Calling for Quotation for Supply of Medicines [${quarterLabel}: ${quotationPeriodDisplay}] – ${firstItem} and ${secondItem} – Reg.`,
      bodyParagraphs: [
        `Quotations are invited from eligible and authorized suppliers for the supply of the following medicines required for Government Hospital, Virudhachalam for Quotation Quarter: ${quarterLabel} (Quotation Period: ${quotationPeriodDisplay}). The quotation should be submitted in a sealed cover so as to reach this office on or before the last date mentioned. The rates should be quoted as per the specifications and quantities given below.`,
      ],
      tableThirdColHeader: 'Unit',
      tableFourthColHeader: 'Required Quantity',
      terms: [
        `Quotation Quarter: ${quarterLabel} | Quotation Period: ${quotationPeriodDisplay}.`,
        `Rates should be inclusive of all taxes, packing, forwarding and delivery charges at Government Hospital, Virudhachalam.`,
        `The brand name, manufacturer, expiry period and packing details should be clearly mentioned.`,
        `The quotation should be valid for ${quarterLabel} (${quotationPeriodDisplay}).`,
        `The medicines should be supplied as per the requirement and within the stipulated time.`,
        `The undersigned reserves the right to accept or reject any or all the quotations without assigning any reason.`,
        `The sealed quotation should be superscribed as "Quotation for Supply of Medicines – ${quarterLabel}".`,
      ],
      enclosureText: 'List of Medicines required.',
    };
  };

  // ── SECTION 3, 4 & 5: COMPANY-WISE QUOTATION EMAIL DISPATCH, CONFIDENTIAL VAULT SUBMISSION, SAME-OTP RESEND & PROCEED VERIFICATION ──
  const handleInitiateSendQuotationEmails = () => {
    if (!activeTender) {
      alert('Please select a Tender File Forwarded by Chief Pharmacist first.');
      return;
    }
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Access Denied: A tender requirement cannot initiate Quotation Call until it has been verified and forwarded by the Chief Pharmacist Dashboard.');
      return;
    }
    const selItems = getSelectedItemsForTender(activeTender);
    if (selItems.length < 1) {
      alert('Validation Error: Please select at least one item in the Comparative Statement table before opening Quotation & Email.');
      return;
    }
    setTaQuotationEmailTab('EMAIL_SEND');
    setTaEmailConfirmModalOpen(true);
  };

  // Helper to update a company's quotation & dispatch state within a specific Quarter Period without mixing quarters or auto-filling rates
  const updateQuarterCompanyRecord = (tenderId, quarterKey, companyObj, quoteUpdater, dispatchUpdater = null) => {
    const qOpt = getQuarterOptionByKey(quarterKey);
    const canonicalQ = qOpt ? qOpt.quarter : quarterKey;
    const periodFrom = qOpt ? qOpt.periodFrom : '01/10/2026';
    const periodTo = qOpt ? qOpt.periodTo : '31/12/2026';

    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderId) return t;
        const currentQuarterQuotes = getQuarterQuotations(t, canonicalQ);
        const existsInQuarter = currentQuarterQuotes.some((q) => q.companyId === companyObj.id);
        const baseQuote = existsInQuarter
          ? currentQuarterQuotes.find((q) => q.companyId === companyObj.id)
          : {
              companyId: companyObj.id,
              companyName: companyObj.name,
              email: companyObj.email,
              quotationNo: '',
              quarterPeriod: canonicalQ,
              quotationPeriodFrom: periodFrom,
              quotationPeriodTo: periodTo,
              gstPercent: 18,
              isSubmitted: false,
              submissionStatus: 'NOT_RECEIVED',
              companySubmissionDate: null,
              emailDispatchStatus: 'Pending',
              emailSentDate: '',
              emailDeliveryStatus: 'Unknown',
              quotationReceivedStatus: 'Not Received',
              otpDispatchStatus: 'Not Sent',
              otpVerificationStatus: 'Pending',
              quotationRateVisibility: 'Locked',
              participationStatus: 'INVITED',
              taVerificationStatus: 'NOT_APPROVED',
              approvalDate: null,
              approvedBy: null,
              isZeroPlaceholder: true,
              rates: {},
            };
        const updatedQuote = typeof quoteUpdater === 'function' ? quoteUpdater(baseQuote, t) : { ...baseQuote, ...quoteUpdater };
        const nextQuarterQuotes = existsInQuarter
          ? currentQuarterQuotes.map((q) => (q.companyId === companyObj.id ? updatedQuote : q))
          : [...currentQuarterQuotes, updatedQuote];

        const nextQuotationsByQuarter = {
          ...(t.quotationsByQuarter || {}),
          [canonicalQ]: nextQuarterQuotes,
        };

        const currentQuarterDispatches = getQuarterDispatches(t, canonicalQ);
        const existingDispatch = currentQuarterDispatches[companyObj.id] || {};
        const nextDispatch = dispatchUpdater
          ? typeof dispatchUpdater === 'function'
            ? dispatchUpdater(existingDispatch, t)
            : { ...existingDispatch, ...dispatchUpdater }
          : existingDispatch;

        const nextDispatchesByQuarter = {
          ...(t.dispatchesByQuarter || {}),
          [canonicalQ]: {
            ...currentQuarterDispatches,
            ...(dispatchUpdater ? { [companyObj.id]: nextDispatch } : {}),
          },
        };

        // Keep top-level quotations synced ONLY if the active quarter matches canonicalQ
        const isActiveQuarter = (t.quarterPeriod || 'Quarter 3') === canonicalQ;
        const sentDateFromDispatch =
          nextDispatch && nextDispatch.status === 'Sent' && nextDispatch.sentDate ? nextDispatch.sentDate : null;
        return {
          ...t,
          ...(sentDateFromDispatch ? { quotationEmailSentDate: sentDateFromDispatch } : {}),
          quotationsByQuarter: nextQuotationsByQuarter,
          dispatchesByQuarter: nextDispatchesByQuarter,
          quotations: isActiveQuarter ? nextQuarterQuotes : t.quotations,
          companyDispatches: isActiveQuarter ? nextDispatchesByQuarter[canonicalQ] : t.companyDispatches,
        };
      })
    );
  };

  // Dashboard – Email Registration & 6-Digit OTP Verification Handlers (5-Min Expiry, Single-Use, Hashed, Bound to Company ID + Email ID)
  const handleTaSelectCompanyForEmailOtp = (comp) => {
    if (!comp) return;
    const emailNorm = String(comp.email || comp.emailId || '').trim().toLowerCase();
    const cid = String(comp.id || comp.code || 'global');
    setTaEmailRegCompanyId(cid);
    setTaEmailRegInput(emailNorm);
    setTaEmailRegOtpInput('');
    setTaEmailRegStatusMsg(null);
    const sess = getEtenderEmailOtpSession(emailNorm, cid);
    setTaEmailRegRemainingSec(sess ? sess.remainingSeconds : 0);
  };

  const handleTaSendEmailVerificationOtp = async (isResend = false, overrideEmail = null, overrideCompId = null) => {
    const emailNorm = String(overrideEmail !== null ? overrideEmail : (taEmailRegInput || '')).trim().toLowerCase();
    if (!emailNorm || !emailNorm.includes('@')) {
      setTaEmailRegStatusMsg({
        type: 'error',
        text: '⚠️ Please enter a valid Email ID before clicking Send 6-Digit OTP.',
      });
      return;
    }
    const mappedComps = activeTender ? getMappedCompaniesForTender(activeTender) : companies;
    const effectiveCompId = String(overrideCompId !== null ? overrideCompId : (taEmailRegCompanyId || mappedComps[0]?.id || 'global'));
    const targetComp =
      mappedComps.find((c) => String(c.id) === effectiveCompId) ||
      companies.find((c) => String(c.id) === effectiveCompId);
    setTaEmailRegOtpSending(true);
    setTaEmailRegStatusMsg(null);
    try {
      // Condition 1 & 2: Reset verification status to PENDING (email_verified = false) before dispatching OTP
      invalidateCompanyEmailVerification(effectiveCompId, emailNorm);
      const result = await sendEtenderEmailVerificationOtp({
        companyId: effectiveCompId,
        email: emailNorm,
        companyName: targetComp?.name || 'E-Tender Vendor',
        companyCode: targetComp?.companyCode || formatCompanyCode(targetComp?.id),
        refNumber: activeTender ? getOfficialRefNo(activeTender) : 'Email Registration & Verification',
      });
      setTaEmailRegOtpInput('');
      setTaEmailRegRemainingSec(result.validitySeconds || 300);
      setTaVerifiedEmailTick((t) => t + 1);
      setTaEmailRegStatusMsg({
        type: 'info',
        text: isResend
          ? `🔄 New 6-Digit OTP sent to ${emailNorm} for ${targetComp?.name || effectiveCompId} (Valid for 5 minutes, Max 5 attempts). Verification Status: PENDING (email_verified = false).`
          : `📧 6-Digit OTP sent to ${emailNorm} for ${targetComp?.name || effectiveCompId} (Valid for 5 minutes, Max 5 attempts). Verification Status: PENDING (email_verified = false).`,
      });
      showToast(`📧 6-Digit OTP sent to ${emailNorm} (Valid for 5 minutes).`);
    } catch (err) {
      setTaEmailRegStatusMsg({
        type: 'error',
        text: `❌ Failed to send 6-Digit OTP: ${err?.message || 'Unable to send OTP email'}`,
      });
    } finally {
      setTaEmailRegOtpSending(false);
    }
  };

  const handleTaVerifyEmailOtp = async () => {
    const emailNorm = String(taEmailRegInput || '').trim().toLowerCase();
    const mappedComps = activeTender ? getMappedCompaniesForTender(activeTender) : companies;
    const effectiveCompId = String(taEmailRegCompanyId || mappedComps[0]?.id || 'global');
    const result = await verifyEtenderEmailOtp(emailNorm, taEmailRegOtpInput, effectiveCompId);
    setTaVerifiedEmailTick((t) => t + 1);
    if (!result.verified) {
      setTaEmailRegStatusMsg({
        type: 'error',
        text: `❌ ${result.error} — Email ID change & E-Tender Email Sending are BLOCKED when OTP is invalid or expired.`,
      });
      showToast(`❌ ${result.error}`);
      return;
    }

    // OTP Verified -> update company email for this exact Company ID
    if (effectiveCompId && effectiveCompId !== 'global') {
      const compIdStr = String(effectiveCompId);
      setCompanies((prev) =>
        prev.map((c) =>
          String(c.id) === compIdStr ? { ...c, email: emailNorm, emailId: emailNorm } : c
        )
      );
      setTenders((prev) =>
        prev.map((t) => ({
          ...t,
          linkedCompanies: Array.isArray(t.linkedCompanies)
            ? t.linkedCompanies.map((lc) =>
                String(lc.id) === compIdStr ? { ...lc, email: emailNorm, emailId: emailNorm } : lc
              )
            : t.linkedCompanies,
        }))
      );
      const existingComp = companies.find((c) => String(c.id) === compIdStr);
      if (existingComp) {
        saveLocalCompanyOverride({
          ...existingComp,
          id: existingComp.id,
          email: emailNorm,
          emailId: emailNorm,
        });
      }
    }

    setTaEmailRegRemainingSec(0);
    setTaEmailRegOtpInput('');
    setTaVerifiedEmailTick((t) => t + 1);
    setTaEmailRegStatusMsg({
      type: 'success',
      text: `✅ Email Verified (${emailNorm}) for Company ID ${effectiveCompId}! verification_status = VERIFIED, email_verified = true. Email Sending is now Enabled.`,
    });
    showToast(`✅ Email Verified (${emailNorm})! E-Tender Email Sending is now Enabled.`);
  };

  // Section 3 & Step 1: Send Quotation Email to a SINGLE Company (NEVER auto-fills rates; includes Quotation Quarter & Quotation Period)
  // Final Mandatory Rule: IF email_verified = TRUE AND verified email matches the current Company Email ID (for that exact Company ID) -> ALLOW EMAIL SENDING. ELSE -> BLOCK EMAIL SENDING.
  const handleSendSingleCompanyQuotationEmail = (comp) => {
    if (!activeTender || !comp) return;
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Cannot send quotation email: Requirement has not been forwarded by the Chief Pharmacist.');
      return;
    }
    const recipientEmail = String(comp.email || comp.emailId || '').trim().toLowerCase();
    const compIdNorm = String(comp.id || comp.code || '').trim().toLowerCase();
    if (!recipientEmail || !recipientEmail.includes('@')) {
      handleTaSelectCompanyForEmailOtp(comp);
      setTaQuotationEmailTab('EMAIL');
      alert(`Cannot send E-Tender Email to "${comp.name}": Please register a valid Email ID and complete 6-Digit OTP Verification first.`);
      return;
    }

    const verRec = getCompanyEmailVerificationRecord(comp.id, recipientEmail);
    const isStrictlyVerifiedForCompanyAndEmail = Boolean(
      verRec &&
      verRec.email_verified === true &&
      verRec.verification_status === 'VERIFIED' &&
      String(verRec.company_id || '').trim().toLowerCase() === compIdNorm &&
      String(verRec.company_email || '').trim().toLowerCase() === recipientEmail &&
      isEtenderEmailVerified(recipientEmail, comp.id)
    );

    if (!isStrictlyVerifiedForCompanyAndEmail) {
      handleTaSelectCompanyForEmailOtp(comp);
      setTaQuotationEmailTab('EMAIL');
      setTaEmailRegStatusMsg({
        type: 'error',
        text: `⚠️ E-Tender Email Sending BLOCKED: Company "${comp.name}" (ID: ${comp.id}) with Email "${recipientEmail}" has verification_status = PENDING (email_verified = false). Click "Send 6-Digit OTP", enter the 6-digit OTP within 5 minutes, and click "Verify OTP" to Enable Email Sending.`,
      });
      alert(
        `⚠️ Email Not Verified for Company "${comp.name}" (${recipientEmail}):\n\nMandatory Rule: IF email_verified = TRUE AND verified email matches the current Company Email ID → ALLOW EMAIL SENDING. ELSE → BLOCK EMAIL SENDING.\n\nPlease click "Send 6-Digit OTP" for ${comp.name} (${recipientEmail}), enter the 6-digit OTP, and click "Verify OTP".`
      );
      return;
    }
    const activeQuarter = activeTender.quarterPeriod;
    const qOpt = getQuarterOptionByKey(activeQuarter);
    if (!qOpt) {
      alert('Please select a Quarter Selection (Quarter 1 to Quarter 4) in the Email Send tab before sending quotation emails.');
      setTaQuotationEmailTab('EMAIL_SEND');
      return;
    }
    const currentPeriodRange = activeTender.quotationPeriodRange || qOpt.periodDisplay;
    const qMatch = validateQuarterAndPeriodMatch(qOpt.quarter, currentPeriodRange);
    if (!qMatch.valid) {
      alert(qMatch.error);
      setTaQuotationEmailTab('EMAIL_SEND');
      return;
    }

    const dateNow = getBritishDateNow();
    const timeNow = new Date().toTimeString().slice(0, 8);
    const fullTimestamp = `${dateNow} ${timeNow}`;
    const refNo = getOfficialRefNo(activeTender);
    const letterInfo = getQuotationLetterData(activeTender, comp);
    const selItems = getSelectedItemsForTender(activeTender);
    const emailSubjectToUse =
      (taEmailSubjectInput || '').trim() ||
      `[Quotation Quarter: ${qOpt.quarterLabel} | Quotation Period: ${qOpt.periodDisplay}] ${letterInfo.subject}`;
    const emailContentToUse =
      (taEmailContentInput || '').trim() ||
      (letterInfo.bodyParagraphs || []).join('\n\n');

    updateQuarterCompanyRecord(
      activeTender.id,
      qOpt.quarter,
      comp,
      (q) => ({
        ...q,
        quarterPeriod: qOpt.quarter,
        quotationPeriodFrom: qOpt.periodFrom,
        quotationPeriodTo: qOpt.periodTo,
        emailDispatchStatus: 'Sent',
        emailSentDate: dateNow,
        emailDeliveryStatus: 'Delivered',
        // Stop Automatic Rate Filling: if company has not submitted in this quarter, keep rate empty (₹0.00 / NOT_RECEIVED / NOT_APPROVED)
        submissionStatus: q.isSubmitted ? 'SUBMITTED' : 'NOT_RECEIVED',
        taVerificationStatus: q.isSubmitted ? q.taVerificationStatus || 'PENDING' : 'NOT_APPROVED',
        isZeroPlaceholder: !q.isSubmitted,
        rates: q.isSubmitted ? q.rates || {} : {},
      }),
      (d) => ({
        ...d,
        tenderId: activeTender.id,
        quarterPeriod: qOpt.quarter,
        quarterLabel: qOpt.quarterLabel,
        quotationPeriodRange: qOpt.periodDisplay,
        companyId: comp.id,
        companyName: comp.name,
        email: recipientEmail,
        selectedItemIds: selItems.map((it) => it.id),
        refNumber: refNo,
        subject: emailSubjectToUse,
        content: emailContentToUse,
        status: 'Sent',
        deliveryStatus: 'Delivered',
        sentDate: dateNow,
        sentTime: timeNow,
        initiatedBy: loginEmail || 'Tender Assistant',
      })
    );

    fetch('/api/send-etender-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyId: comp.id,
        company_id: comp.id,
        toEmail: recipientEmail,
        companyEmail: recipientEmail,
        company_email: recipientEmail,
        companyName: comp.name,
        subject: emailSubjectToUse,
        content: emailContentToUse,
        refNumber: refNo,
        quarterLabel: qOpt.quarterLabel,
        quotationPeriod: qOpt.periodDisplay,
        emailVerified: true,
        email_verified: true,
        verification_status: 'VERIFIED',
        verified_at: verRec?.verified_at || null,
        verificationProof: verRec?.verificationProof || null,
      }),
    }).catch(() => {});

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/send-quotation-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: qOpt.quarter,
        quarterLabel: qOpt.quarterLabel,
        quotationPeriod: qOpt.periodDisplay,
        quotationPeriodFrom: qOpt.periodFrom,
        quotationPeriodTo: qOpt.periodTo,
        companyId: comp.id,
        companyName: comp.name,
        registeredEmail: recipientEmail,
        subject: emailSubjectToUse,
        content: emailContentToUse,
        sentByUser: loginEmail || 'Tender Assistant',
      }),
    }).catch(() => {});

    setEmailLogs((prev) => [
      {
        id: `e-q-${Date.now()}-${comp.id}`,
        sentAt: fullTimestamp,
        event: `QUOTATION_INVITATION (${qOpt.quarterLabel} | ${qOpt.periodDisplay})`,
        to: `${comp.name} <${recipientEmail}>`,
        companyName: comp.name,
        companyEmail: recipientEmail,
        quarterLabel: qOpt.quarterLabel,
        quotationPeriod: qOpt.periodDisplay,
        tenderNo: activeTender.tenderFileNo,
        refNo,
        subject: emailSubjectToUse,
        content: emailContentToUse,
        status: 'Sent',
        initiatedBy: loginEmail || 'Tender Assistant',
      },
      ...prev,
    ]);

    showToast(
      `✓ Quotation Email Sent to Verified Email ${comp.name} (${recipientEmail}) — Quotation Quarter: ${qOpt.quarterLabel} | Quotation Period: ${qOpt.periodDisplay}.`
    );
  };

  // Section 4, 6 & 7: Vendor Submits Confidential Quotation -> Sealed in Vault & Generates 1 Bound OTP (Status: Pending TA Verification & Approval)
  const handleVendorSubmitConfidentialQuotation = (targetComp, quarterKey) => {
    if (!activeTender || !targetComp) return;
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Quotation cannot be submitted for an unforwarded requirement.');
      return;
    }
    const qOpt = getQuarterOptionByKey(quarterKey || activeTender.quarterPeriod || 'Quarter 3') || QUARTER_PERIOD_OPTIONS[2];
    const qKey = qOpt.quarter;
    const hasAnyRate = Object.values(vendorRates || {}).some((v) => v !== undefined && v !== '' && Number(v) > 0);
    if (!hasAnyRate) {
      alert('Please enter a valid unit rate (₹) for at least one item before submitting your confidential quotation.');
      return;
    }

    const existingVault = readVaultEntry(activeTender.id, qKey, targetComp.id);
    const companySpecificOtp = existingVault?.otp || computeBoundCompanyOtp(activeTender.id, qKey, targetComp.id);
    const mergedRates = { ...(existingVault?.rates || {}), ...vendorRates };

    writeVaultEntry(activeTender.id, qKey, targetComp.id, {
      rates: mergedRates,
      otp: companySpecificOtp,
      resendCount: existingVault?.resendCount || 0,
      attemptCount: 0,
      verified: false,
      submittedAt: getBritishDateTimeNow(),
    });

    const dateNow = getBritishDateNow();
    updateQuarterCompanyRecord(
      activeTender.id,
      qKey,
      targetComp,
      (q) => ({
        ...q,
        quarterPeriod: qKey,
        quotationPeriodFrom: qOpt.periodFrom,
        quotationPeriodTo: qOpt.periodTo,
        isSubmitted: true,
        submissionStatus: 'SUBMITTED',
        companySubmissionDate: dateNow,
        emailDispatchStatus: 'Sent',
        emailSentDate: q.emailSentDate || dateNow,
        emailDeliveryStatus: 'Delivered',
        quotationReceivedStatus: 'Received',
        otpDispatchStatus: 'Sent',
        otpVerificationStatus: 'Pending',
        // Crucial Requirement 4 & 6: Rate remains Locked until OTP verification and Pending Approval until TA approves!
        quotationRateVisibility: 'Locked',
        participationStatus: 'PENDING_OTP',
        taVerificationStatus: 'PENDING',
        approvalDate: null,
        approvedBy: null,
        isZeroPlaceholder: false,
        rates: {},
      })
    );

    fetch('/api/send-vendor-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registeredEmail: targetComp.email,
        companyName: targetComp.name,
        tenderReferenceNo: getOfficialRefNo(activeTender),
        otpCode: companySpecificOtp,
        stage: 'RATE_SUBMISSION_OTP',
      }),
    }).catch(() => {});

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/submit-quotation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: qKey,
        quotationPeriodFrom: qOpt.periodFrom,
        quotationPeriodTo: qOpt.periodTo,
        companyId: targetComp.id,
        companyName: targetComp.name,
        registeredEmail: targetComp.email,
        rates: mergedRates,
      }),
    }).catch(() => {});

    setEmailLogs((prev) => [
      {
        id: `e-sub-otp-${Date.now()}-${targetComp.id}`,
        sentAt: getBritishDateTimeNow(),
        event: `QUOTATION_RECEIVED_OTP_SENT (${qOpt.quarterLabel})`,
        to: `${targetComp.name} <${targetComp.email}>`,
        tenderNo: activeTender.tenderFileNo,
        refNo: getOfficialRefNo(activeTender),
        subject: `[Confidential Vault] Quotation Received (${qOpt.quarterLabel}: ${qOpt.periodDisplay}) & OTP Dispatched to ${targetComp.email}`,
        status: 'Sent',
      },
      ...prev,
    ]);

    showToast(
      `✓ Confidential Quotation Submitted by ${targetComp.name} for ${qOpt.quarterLabel} (${qOpt.periodDisplay}). Status: Pending Tender Assistant Verification & Approval!`
    );
  };

  // Section 5B: Resend OTP -> Retains and resends the EXACT SAME OTP instead of generating a new one
  const handleResendSameCompanyOtp = (comp) => {
    if (!activeTender || !comp) return;
    const activeQuarter = activeTender.quarterPeriod || 'Quarter 3';
    const quarterQuotes = getQuarterQuotations(activeTender, activeQuarter);
    const quoteRec = quarterQuotes.find((q) => q.companyId === comp.id);

    if (!quoteRec || (quoteRec.quotationReceivedStatus !== 'Received' && !quoteRec.isSubmitted)) {
      alert(`Cannot Resend OTP: Quotation has not been received from ${comp.name} for ${activeQuarter} (${getQuarterDisplayName(activeQuarter)}). OTP is generated only after quotation submission.`);
      return;
    }
    if (activeTender.tenderOpeningStatus === 'Closed') {
      alert('Tender is Closed. OTP resend is disabled.');
      return;
    }

    const existingVault = readVaultEntry(activeTender.id, activeQuarter, comp.id) || {
      rates: {},
      otp: computeBoundCompanyOtp(activeTender.id, activeQuarter, comp.id),
      resendCount: 0,
      attemptCount: 0,
      verified: false,
    };

    const nextResendCount = (existingVault.resendCount || 0) + 1;
    // Retain the exact same OTP (`existingVault.otp`) and reset retry lockout if any
    writeVaultEntry(activeTender.id, activeQuarter, comp.id, {
      ...existingVault,
      otp: existingVault.otp,
      resendCount: nextResendCount,
      attemptCount: 0,
      lastResentAt: getBritishDateTimeNow(),
    });

    updateQuarterCompanyRecord(activeTender.id, activeQuarter, comp, (q) => ({
      ...q,
      otpDispatchStatus: 'Sent',
      otpResendCount: nextResendCount,
      otpVerificationStatus: q.otpVerificationStatus === 'Verified' ? 'Verified' : 'Pending',
    }));

    fetch('/api/send-vendor-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registeredEmail: comp.email,
        companyName: comp.name,
        tenderReferenceNo: getOfficialRefNo(activeTender),
        otpCode: existingVault.otp,
        stage: 'RESEND_OTP',
      }),
    }).catch(() => {});

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/resend-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: activeQuarter,
        companyId: comp.id,
        requestedByUser: loginEmail || 'Tender Assistant',
      }),
    }).catch(() => {});

    // Log resend audit event without exposing the OTP value
    setEmailLogs((prev) => [
      {
        id: `e-otp-resend-${Date.now()}-${comp.id}`,
        sentAt: getBritishDateTimeNow(),
        event: `OTP_RESEND_SAME_RETAINED (${activeQuarter})`,
        to: `${comp.name} <${comp.email}>`,
        tenderNo: activeTender.tenderFileNo,
        refNo: getOfficialRefNo(activeTender),
        subject: `[Audit: Resend #${nextResendCount}] Same Company-Specific OTP Resent to ${comp.email} (${activeQuarter})`,
        status: 'Sent',
      },
      ...prev,
    ]);

    setTaOtpStatusMessages((prev) => ({
      ...prev,
      [`${activeTender.id}::${activeQuarter}::${comp.id}`]: {
        type: 'info',
        text: `Same OTP resent to ${comp.email} (Resend #${nextResendCount}). Existing OTP retained unchanged.`,
      },
    }));
    showToast(`✓ Resent the SAME OTP to ${comp.name} (${comp.email}) — Resend #${nextResendCount} recorded!`);
  };

  // Section 4 (Steps 5 & 6) & Section 5C: Validate Company-Bound OTP & Opening Conditions (Verify Only; Rate Approval is a separate explicit TA action)
  const handleVerifyCompanyOtpOnly = (comp) => {
    if (!activeTender || !comp) return false;
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Access Denied: Requirement has not been forwarded by the Chief Pharmacist.');
      return false;
    }
    const activeQuarter = activeTender.quarterPeriod;
    const qOpt = getQuarterOptionByKey(activeQuarter);
    if (!qOpt) {
      alert('Please select a Quarter Period first.');
      return false;
    }

    const msgKey = `${activeTender.id}::${qOpt.quarter}::${comp.id}`;
    const enteredOtp = String(taCompanyOtpInputs[comp.id] || '').trim();
    if (!enteredOtp) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: { type: 'error', text: 'Please enter the 6-digit company-specific OTP before clicking Verify OTP.' },
      }));
      return false;
    }

    const quarterQuotes = getQuarterQuotations(activeTender, qOpt.quarter);
    const quoteRec = quarterQuotes.find((q) => q.companyId === comp.id);
    if (!quoteRec || (quoteRec.quotationReceivedStatus !== 'Received' && !quoteRec.isSubmitted)) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: { type: 'error', text: `Quotation has not been received from ${comp.name} for ${qOpt.quarterLabel}.` },
      }));
      return false;
    }

    const vaultEntry = readVaultEntry(activeTender.id, qOpt.quarter, comp.id);
    const expectedOtp = vaultEntry?.otp || computeBoundCompanyOtp(activeTender.id, qOpt.quarter, comp.id);
    const currentAttempts = vaultEntry?.attemptCount || 0;

    if (currentAttempts >= MAX_OTP_RETRY_LIMIT) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: {
          type: 'error',
          text: `Retry limit (${MAX_OTP_RETRY_LIMIT}) exceeded for ${comp.name}. Rate remains Locked. Click "Resend OTP" to reset retry counter.`,
        },
      }));
      return false;
    }

    // Check if entered OTP belongs to this exact company, tender, and quarter
    if (enteredOtp !== expectedOtp) {
      const nextAttempts = currentAttempts + 1;
      writeVaultEntry(activeTender.id, qOpt.quarter, comp.id, {
        ...(vaultEntry || { rates: {}, otp: expectedOtp, resendCount: 0 }),
        attemptCount: nextAttempts,
        verified: false,
      });

      updateQuarterCompanyRecord(activeTender.id, qOpt.quarter, comp, (q) => ({
        ...q,
        otpVerificationStatus: 'Failed',
        quotationRateVisibility: 'Locked',
        participationStatus: 'PENDING_OTP',
        taVerificationStatus: 'PENDING',
        rates: {},
      }));

      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: {
          type: 'error',
          text: `Invalid OTP for ${comp.name} (Attempt ${nextAttempts}/${MAX_OTP_RETRY_LIMIT}). One company's OTP cannot unlock another company's quotation. Rate remains Locked.`,
        },
      }));
      return false;
    }

    // OTP matches! Now validate Tender Opening Date & Tender Opening Status ("Opened") conditions
    if (!isTenderEligibleForOpening(activeTender)) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: {
          type: 'warning',
          text: `OTP is valid, but Tender Opening conditions are NOT satisfied (Tender Opening Status is "${activeTender.tenderOpeningStatus || 'Not Opened'}" / Opening Date: ${activeTender.tenderOpeningDate}). Quotation rate remains strictly Locked until authorised Tender Opening.`,
        },
      }));
      return false;
    }

    // Both OTP Verification AND Tender Opening conditions are satisfied -> Unlock Rate for TA Verification (Pending Approval until TA clicks Accept / Approve)
    const unlockedRates = vaultEntry?.rates || {};
    const verifiedAtStr = getBritishDateTimeNow();

    writeVaultEntry(activeTender.id, qOpt.quarter, comp.id, {
      ...(vaultEntry || { rates: unlockedRates, otp: expectedOtp, resendCount: 0 }),
      attemptCount: 0,
      verified: true,
      verifiedAt: verifiedAtStr,
      verifiedBy: loginEmail || 'Tender Assistant',
    });

    updateQuarterCompanyRecord(activeTender.id, qOpt.quarter, comp, (q) => ({
      ...q,
      quotationPeriodFrom: qOpt.periodFrom,
      quotationPeriodTo: qOpt.periodTo,
      submissionStatus: 'SUBMITTED',
      otpVerificationStatus: 'Verified',
      quotationRateVisibility: 'Available',
      participationStatus: 'OTP_VERIFIED',
      taVerificationStatus: q.taVerificationStatus === 'APPROVED' ? 'APPROVED' : 'VERIFIED',
      verifiedAt: verifiedAtStr,
      verifiedBy: loginEmail || 'Tender Assistant',
      isZeroPlaceholder: false,
      rates: unlockedRates,
    }));

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: activeQuarter,
        companyId: comp.id,
        otp: enteredOtp,
        verifiedByUser: loginEmail || 'Tender Assistant',
      }),
    }).catch(() => {});

    setEmailLogs((prev) => [
      {
        id: `e-otp-ver-${Date.now()}-${comp.id}`,
        sentAt: verifiedAtStr,
        event: `OTP_VERIFIED_RATE_UNLOCKED (${activeQuarter})`,
        to: `${comp.name} <${comp.email}>`,
        tenderNo: activeTender.tenderFileNo,
        refNo: getOfficialRefNo(activeTender),
        subject: `[Audit] OTP Verified & Quotation Rate Unlocked for ${comp.name} (${activeQuarter}) by ${loginEmail || 'Tender Assistant'}`,
        status: 'Verified',
      },
      ...prev,
    ]);

    setTaOtpStatusMessages((prev) => ({
      ...prev,
      [msgKey]: {
        type: 'success',
        text: `✓ OTP Verified! Authorised Quotation Rate for ${comp.name} (${activeQuarter}) is now Available in the Comparative Statement.`,
      },
    }));
    showToast(`✓ OTP Verified for ${comp.name}! Quotation Rate is now Available in the Comparative Statement (${activeQuarter}).`);
    return true;
  };

  // Section 4 & 5: Proceed with Company (Action triggered after OTP verification)
  const handleProceedWithCompany = (comp) => {
    if (!activeTender) return;
    setTaEmailConfirmModalOpen(false);
    setTaOtpModalOpen(false);
    handleCalculateComparative(activeTender.id);
    showToast(`✓ Proceeded with ${comp.name}. Comparative Statement updated with verified rates!`);
  };

  const handleVerifyCompanyOtpAndProceed = (comp) => {
    const success = handleVerifyCompanyOtpOnly(comp);
    if (success) {
      handleProceedWithCompany(comp);
    }
  };

  // Modal Table Company Selection & Removal Handlers (Strictly Scoped to Selected Reference Number)
  const handleToggleModalCompanySelect = (compId) => {
    if (!activeTender) return;
    const activeComps = getMappedCompaniesForTender(activeTender);
    const current = activeComps.map((c) => c.id);
    setTaModalSelectedCompIds((prev) => {
      const base = prev !== null ? prev : current;
      if (base.includes(compId)) {
        return base.filter((id) => id !== compId);
      } else {
        return [...base, compId];
      }
    });
  };

  const handleToggleAllModalCompaniesSelect = (allIds) => {
    if (!activeTender) return;
    setTaModalSelectedCompIds((prev) => {
      const base = prev !== null ? prev : allIds;
      const allSelected = allIds.length > 0 && allIds.every((id) => base.includes(id));
      return allSelected ? [] : allIds;
    });
  };

  const handleRemoveCompanyFromModal = () => {
    alert('ACCESS DENIED: நிறுவனங்களை Add அல்லது Remove செய்யும் உரிமை Company Management Dashboard-க்கு மட்டுமே உள்ளது.');
  };

  const handleAddCompanyBackToModal = () => {
    alert('ACCESS DENIED: நிறுவனங்களை Add அல்லது Remove செய்யும் உரிமை Company Management Dashboard-க்கு மட்டுமே உள்ளது.');
  };

  const handleConfirmSendQuotationEmails = () => {
    if (!activeTender) return;
    const activeComps = getMappedCompaniesForTender(activeTender);
    const selCompIds = activeComps.map((c) => c.id);
    const targetCompIds = taModalSelectedCompIds !== null ? taModalSelectedCompIds : selCompIds;
    const eligibleCompanies = activeComps.filter(
      (c) => targetCompIds.includes(c.id) && c.status === 'Active' && c.email && c.email.includes('@')
    );
    if (eligibleCompanies.length === 0) {
      alert('Please select at least one company linked to this Reference Number with a valid email address.');
      return;
    }
    // Final Mandatory Rule: IF email_verified = TRUE AND verified email matches the current Company Email ID (for that exact Company ID) -> ALLOW EMAIL SENDING. ELSE -> BLOCK EMAIL SENDING.
    const verifiedCompanies = eligibleCompanies.filter((c) => {
      const rec = getCompanyEmailVerificationRecord(c.id, c.email);
      return Boolean(
        rec &&
        rec.email_verified === true &&
        rec.verification_status === 'VERIFIED' &&
        String(rec.company_id || '').trim().toLowerCase() === String(c.id || '').trim().toLowerCase() &&
        String(rec.company_email || '').trim().toLowerCase() === String(c.email || '').trim().toLowerCase() &&
        isEtenderEmailVerified(c.email, c.id)
      );
    });
    const unverifiedCompanies = eligibleCompanies.filter((c) => !verifiedCompanies.includes(c));
    if (verifiedCompanies.length === 0) {
      if (unverifiedCompanies[0]) {
        handleTaSelectCompanyForEmailOtp(unverifiedCompanies[0]);
      }
      setTaQuotationEmailTab('EMAIL');
      alert(
        `⚠️ Verified Email ID-க்கு மட்டுமே E-Tender Emails அனுப்பப்பட வேண்டும்.\n\nFinal Mandatory Rule: IF email_verified = TRUE AND verified email matches the current Company Email ID → ALLOW EMAIL SENDING. ELSE → BLOCK EMAIL SENDING.\n\nNone of the selected companies have a Verified Email ID for their current Company ID & Email ID. Please use "Send 6-Digit OTP" → "Enter OTP" → "Verify OTP" first.`
      );
      return;
    }
    verifiedCompanies.forEach((comp) => handleSendSingleCompanyQuotationEmail(comp));
    if (unverifiedCompanies.length > 0) {
      showToast(
        `✓ Sent to ${verifiedCompanies.length} Verified Email ID(s). Blocked ${unverifiedCompanies.length} unverified email(s) (${unverifiedCompanies.map((u) => u.name).join(', ')}) — verify their 6-Digit OTP to enable sending.`
      );
    }
  };

  const handleConfirmAuthorisedResend = () => {
    if (!activeTender || !taResendModalCompany) return;
    if (!taResendReason.trim()) {
      alert('Please enter an authorisation reason for resending the quotation request.');
      return;
    }
    handleSendSingleCompanyQuotationEmail(taResendModalCompany);
    setTaResendReason('');
    setTaResendModalCompany(null);
  };

  // ── OPENING DAY OTP WORKFLOW (SECTION 15) ──
  const handleDispatchOpeningOtpEmails = () => {
    if (!activeTender) return;
    const dateCheck = validateTenderDates(
      activeTender.tenderPeriodFrom,
      activeTender.tenderPeriodTo,
      activeTender.tenderOpeningDate
    );
    if (!dateCheck.valid) {
      alert(dateCheck.error);
      return;
    }
    const mappedComps = getMappedCompaniesForTender(activeTender);
    const selCompIds = mappedComps.map((c) => c.id);
    const eligibleCompanies = mappedComps.filter((c) => c.status === 'Active');
    const fullTimestamp = getBritishDateTimeNow();
    const refNo = getOfficialRefNo(activeTender);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toLocaleTimeString();

    updateActiveTender((t) => ({
      ...t,
      status: 'OPENING_OTP_STAGE',
      otpDispatchedAt: fullTimestamp,
      otpExpiresAt: expiresAt,
      quotations: (t.quotations || []).map((q) =>
        selCompIds.includes(q.companyId)
          ? { ...q, otpSentAt: fullTimestamp, otpExpiresAt: expiresAt, otpRetries: q.otpRetries || 0 }
          : q
      ),
    }));

    const otpAuditLogs = eligibleCompanies.map((comp) => ({
      id: `e-otp-${Date.now()}-${comp.id}`,
      sentAt: fullTimestamp,
      event: 'OPENING_DAY_OTP',
      to: `${comp.name} <${comp.email}>`,
      tenderNo: activeTender.tenderFileNo,
      refNo,
      subject: `[GHVDM Opening Day OTP] Verification Token Dispatched (Opening Date: ${toDashFormat(activeTender.tenderOpeningDate)})`,
      status: 'Sent',
    }));

    setEmailLogs((prev) => [...otpAuditLogs, ...prev]);
    showToast(`Opening Day OTP dispatched securely to ${eligibleCompanies.length} participating companies!`);
  };

  // ── DOWNLOAD PDF, IMAGE & EXCEL (SECTIONS 16, 17, 18) ──
  // ── A4 PDF EXPORT WITH CLEAN PAGE BREAKS (no print dialog) ──
  // Renders the element to a canvas and slices it into A4 pages, choosing each break on a blank
  // (or least-inked) pixel row near the page bottom so text lines / table rows are not cut in half.
  const downloadElementAsA4Pdf = async (element, fileName) => {
    const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const usableW = pageW - margin * 2;
    const usableH = pageH - margin * 2;
    const pxPerMm = canvas.width / usableW;
    const pageHpx = Math.floor(usableH * pxPerMm);
    const ctx = canvas.getContext('2d');

    const findBreakRow = (target) => {
      const minY = Math.max(0, target - Math.floor(pageHpx * 0.25));
      const x0 = Math.floor(canvas.width * 0.06);
      const x1 = Math.ceil(canvas.width * 0.94);
      const rowW = x1 - x0;
      const data = ctx.getImageData(x0, minY, rowW, target - minY).data;
      let best = target;
      let bestDark = Infinity;
      for (let r = target - minY - 1; r >= 0; r--) {
        let dark = 0;
        const base = r * rowW * 4;
        for (let i = 0; i < rowW; i += 2) {
          const o = base + i * 4;
          if (data[o] + data[o + 1] + data[o + 2] < 600) dark++;
        }
        if (dark === 0) return minY + r;
        if (dark < bestDark) {
          bestDark = dark;
          best = minY + r;
        }
      }
      return best;
    };

    let y = 0;
    let firstPage = true;
    while (y < canvas.height - 2) {
      let end = Math.min(y + pageHpx, canvas.height);
      if (end < canvas.height) end = findBreakRow(end);
      if (end <= y + 20) end = Math.min(y + pageHpx, canvas.height);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = end - y;
      const sctx = slice.getContext('2d');
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, slice.width, slice.height);
      sctx.drawImage(canvas, 0, y, canvas.width, end - y, 0, 0, canvas.width, end - y);
      if (!firstPage) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, usableW, (end - y) / pxPerMm);
      firstPage = false;
      y = end;
    }
    pdf.save(fileName);
  };

  // Ward Medical Officer's original Requirement Letter → direct A4 PDF download (no print window)
  const handleDownloadRequirementLetterPdf = async () => {
    if (!activeTender || !taWmoLetterRef.current) return;
    try {
      setTaDownloadingWmo(true);
      const safeRef = String(activeTender.originalRefNo || activeTender.tenderFileNo || activeTender.refCode || '126').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadElementAsA4Pdf(taWmoLetterRef.current, `GHVDM_Requirement_Letter_${safeRef}.pdf`);
      showToast('Downloaded Requirement Letter as A4 PDF.');
    } catch (err) {
      console.error('Requirement letter PDF error:', err);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setTaDownloadingWmo(false);
    }
  };

  const handleDownloadCompanyQuotationPdfFile = async (comp) => {
    if (!activeTender || !taCompanyQuotePdfRef.current) return;
    try {
      const safeComp = String(comp?.name || 'Company').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeRef = String(activeTender.originalRefNo || activeTender.tenderFileNo || activeTender.refCode || '001').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadElementAsA4Pdf(taCompanyQuotePdfRef.current, `GHVDM_Company_Quotation_${safeComp}_${safeRef}.pdf`);
      showToast(`✓ Downloaded Company Quotation PDF for ${comp?.name || 'Company'}!`);
    } catch (err) {
      console.error('Company Quotation PDF error:', err);
      alert('Failed to generate Company Quotation PDF. Please try again.');
    }
  };

  const handleDownloadComparativeStatementPdf = async () => {
    if (!activeTender || !taComparativePdfRef.current) return;
    try {
      const safeRef = String(activeTender.originalRefNo || activeTender.tenderFileNo || activeTender.refCode || '001').replace(/[^a-zA-Z0-9_-]/g, '_');
      const qCode = getQuarterCodeShort(activeTender.quarterPeriod || 'Quarter 3');
      await downloadElementAsA4Pdf(taComparativePdfRef.current, `GHVDM_Comparative_Statement_${safeRef}_${qCode}.pdf`);
      showToast(`✓ Downloaded Comparative Statement (PDF) for ${activeTender.tenderFileNo}!`);
    } catch (err) {
      console.error('Comparative Statement PDF error:', err);
      alert('Failed to generate Comparative Statement PDF. Please try again.');
    }
  };

  const handleDownloadLetterPdf = async () => {
    if (!activeTender) return;
    const previewComp = companies.find((c) => c.id === taPreviewCompanyId) || companies[0];
    const letterData = getQuotationLetterData(activeTender, previewComp);
    if (!letterData.isValidSelection) {
      alert(letterData.validationMessage);
      return;
    }
    const dateCheck = validateTenderDates(
      activeTender.tenderPeriodFrom,
      activeTender.tenderPeriodTo,
      activeTender.tenderOpeningDate
    );
    if (!dateCheck.valid) {
      alert(dateCheck.error);
      return;
    }
    if (!taLetterPreviewRef.current) return;

    try {
      setTaDownloadingPdf(true);
      const safeComp = (previewComp?.name || 'Company').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeRef = (activeTender.refCode || '126').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadElementAsA4Pdf(taLetterPreviewRef.current, `GHVDM_${letterData.templateType}_RNo_${safeRef}_${safeComp}.pdf`);
      showToast(`Downloaded high-quality A4 PDF for ${previewComp?.name}!`);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setTaDownloadingPdf(false);
    }
  };

  const handleDownloadLetterImage = async () => {
    if (!activeTender) return;
    const previewComp = companies.find((c) => c.id === taPreviewCompanyId) || companies[0];
    const letterData = getQuotationLetterData(activeTender, previewComp);
    if (!letterData.isValidSelection) {
      alert(letterData.validationMessage);
      return;
    }
    const dateCheck = validateTenderDates(
      activeTender.tenderPeriodFrom,
      activeTender.tenderPeriodTo,
      activeTender.tenderOpeningDate
    );
    if (!dateCheck.valid) {
      alert(dateCheck.error);
      return;
    }
    if (!taLetterPreviewRef.current) return;

    try {
      setTaDownloadingImg(true);
      const canvas = await html2canvas(taLetterPreviewRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const safeComp = (previewComp?.name || 'Company').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeRef = (activeTender.refCode || '126').replace(/[^a-zA-Z0-9_-]/g, '_');
      link.download = `GHVDM_${letterData.templateType}_RNo_${safeRef}_${safeComp}.png`;
      link.href = dataUrl;
      link.click();
      showToast(`Downloaded high-resolution PNG image for ${previewComp?.name}!`);
    } catch (err) {
      console.error('Image generation error:', err);
      alert('Failed to generate Image.');
    } finally {
      setTaDownloadingImg(false);
    }
  };

  const handleDownloadSelectedItemsExcel = () => {
    if (!activeTender) return;
    const selectedItems = getSelectedItemsForTender(activeTender);
    if (selectedItems.length === 0) {
      alert('Please select at least 1 item in the Comparative Statement table to export to Excel.');
      return;
    }

    // Section 18: Exactly 4 columns: 1. Sl. No., 2. Item Name, 3. Unit, 4. Required Quantity
    const worksheetRows = selectedItems.map((item, idx) => ({
      'Sl. No.': idx + 1,
      'Item Name': item.itemName,
      Unit: item.unit,
      'Required Quantity': Number(item.requiredQty),
    }));

    const ws = XLSX.utils.json_to_sheet(worksheetRows, {
      header: ['Sl. No.', 'Item Name', 'Unit', 'Required Quantity'],
    });
    ws['!cols'] = [{ wch: 10 }, { wch: 45 }, { wch: 14 }, { wch: 20 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Selected Tender Items');
    const safeRef = (activeTender.refCode || '126').replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `GHVDM_Tender_Selected_Items_RNo_${safeRef}.xlsx`);
    showToast(`Downloaded Excel workbook with ${selectedItems.length} selected item(s)!`);
  };

  // 9 Workflow Steps (Direct: Ward Medical Officer -> Chief Pharmacist -> Tender Assistant)
  const workflowSteps = [
    { num: '01', title: 'Requirement Entry', role: 'Ward Medical Officer', color: '#2563eb', bg: '#eff6ff', view: 'WARD_MO', icon: FileText },
    { num: '02', title: 'Stock & Recommendation', role: 'Chief Pharmacist', color: '#d97706', bg: '#fffbeb', view: 'PHARMACIST', icon: Pill },
    { num: '03', title: 'Tender Preparation', role: 'Tender Assistant', color: '#7c3aed', bg: '#f5f3ff', view: 'TENDER_ASST', icon: FileSpreadsheet },
    { num: '04', title: 'Quotation Received', role: 'Vendor Portal (1-7)', color: '#db2777', bg: '#fdf2f8', view: 'VENDOR_PORTAL', icon: Mail },
    { num: '05', title: 'Comparative Statement', role: 'L1 Rate Evaluation', color: '#0284c7', bg: '#f0f9ff', view: 'TENDER_ASST', icon: BarChart3 },
    { num: '06', title: 'Superintendent Verification', role: 'Superintendent', color: '#dc2626', bg: '#fef2f2', view: 'SUPERINTENDENT', icon: Building2 },
    { num: '07', title: 'Final Approval', role: 'JAO', color: '#15803d', bg: '#f0fdf4', view: 'JAO', icon: ShieldCheck },
    { num: '08', title: 'Purchase Order / Repair Work Order', role: 'Order Dispatch', color: '#4f46e5', bg: '#eef2ff', view: 'JAO', icon: Award },
    { num: '09', title: 'Completion & Closure', role: 'File Closed', color: '#0d9488', bg: '#f0fdfa', view: 'JAO', icon: CheckSquare },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', fontFamily: "'Inter', 'Segoe UI', sans-serif", paddingBottom: '2rem' }}>
      {/* ── TOP HEADER BANNER (EXACT MATCH TO IMAGE 2) ── */}
      <header
        style={{
          background: 'linear-gradient(90deg, #0b3558 0%, #134e7e 65%, #1b6ca8 100%)',
          color: '#ffffff',
          padding: '0.75rem 1.5rem',
          boxShadow: '0 4px 15px rgba(0,0,0,0.18)',
          position: 'relative',
        }}
      >
        <div
          style={{
            maxWidth: '1440px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          {/* Left: Tamil Nadu Emblem + Back to Main Portal */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              onClick={() => (activeView === 'HUB' ? navigate('/departments') : setActiveView('HUB'))}
              title="Back"
              style={{
                background: 'rgba(255,255,255,0.15)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '8px',
                padding: '0.45rem 0.75rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.8rem',
                fontWeight: '700',
              }}
            >
              <ArrowLeft size={16} />
              {activeView === 'HUB' ? 'Main Portal' : 'E-Tender Hub'}
            </button>
            <img
              src="/new_logo.jpg"
              alt="Tamil Nadu Govt Logo"
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                border: '3px solid #ffffff',
                backgroundColor: '#ffffff',
                objectFit: 'contain',
                boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
              }}
            />
          </div>

          {/* Center: Hospital Title & White Pill "Tender Management System" */}
          <div style={{ textAlign: 'center', flex: 1 }}>
            <h1
              style={{
                margin: 0,
                color: '#ffffff',
                fontSize: 'clamp(1.35rem, 2.5vw, 2.1rem)',
                fontWeight: '900',
                letterSpacing: '0.03em',
                fontFamily: 'Georgia, serif',
                textShadow: '0 2px 4px rgba(0,0,0,0.3)',
              }}
            >
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </h1>
            <p
              style={{
                margin: '0.2rem 0 0.55rem',
                fontSize: '0.95rem',
                fontWeight: '700',
                letterSpacing: '0.08em',
                color: '#e2e8f0',
              }}
            >
              CUDDALORE DISTRICT
            </p>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <div
                onClick={() => setActiveView('HUB')}
                style={{
                  display: 'inline-block',
                  backgroundColor: '#ffffff',
                  color: '#0b3558',
                  padding: '0.35rem 2.25rem',
                  borderRadius: '999px',
                  fontWeight: '800',
                  fontSize: '1.15rem',
                  boxShadow: '0 3px 10px rgba(0,0,0,0.2)',
                  cursor: 'pointer',
                }}
              >
                Tender Management System
              </div>
              <button
                type="button"
                title="E-Tender Module-ல் உள்ள அனைத்து பழைய Trial Data-வையும் நீக்கி புதிய Testing (Empty – New Testing) தொடங்கவும் (மற்ற Hospital Modules 100% பாதுகாக்கப்படும்)"
                onClick={() => {
                  const ok = window.confirm(
                    '⚠️ E-TENDER TRIAL DATA RESET CONFIRMATION\n\n' +
                    'அனைத்து E-Tender Dashboard-களிலும் உள்ள பழைய Trial Data (Requirement Letters, Quotations, Comparative Statements, Supply Orders, Linked Companies) முழுமையாக நீக்கப்பட்டு "Empty – New Testing" நிலைக்கு மாற்றப்படும்.\n\n' +
                    '✅ பாதுகாப்பு உறுதிமொழி:\n' +
                    '• Company Master (122 Companies)\n' +
                    '• Patient Admission / Discharge / Summary\n' +
                    '• Hospital Accounts / Bill Register / Stores / Pharmacy\n' +
                    'ஆகிய மற்ற எந்த பகுதியும் பாதிக்கப்படாது (100% Untouched).\n\n' +
                    'Reset செய்ய தொடரலாமா?'
                  );
                  if (ok) {
                    executeEtenderSelectiveReset(true);
                    window.location.reload();
                  }
                }}
                style={{
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: '2px solid #fecaca',
                  padding: '0.32rem 0.9rem',
                  borderRadius: '999px',
                  fontWeight: '800',
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(220,38,38,0.35)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Trash2 size={14} /> Reset E-Tender Trial Data
              </button>
            </div>
          </div>

          {/* Right: Hospital Building Visual Banner */}
          <div
            style={{
              background: 'linear-gradient(180deg, #bae6fd 0%, #f1f5f9 65%, #cbd5e1 100%)',
              borderRadius: '10px',
              border: '2px solid rgba(255,255,255,0.7)',
              padding: '0.5rem 1rem',
              minWidth: '230px',
              textAlign: 'center',
              boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #94a3b8',
                borderRadius: '4px',
                padding: '0.25rem 0.5rem',
                display: 'inline-block',
                marginBottom: '0.25rem',
              }}
            >
              <div style={{ fontSize: '0.6rem', fontWeight: '900', color: '#0f172a', letterSpacing: '0.03em' }}>
                GOVERNMENT HOSPITAL
              </div>
              <div style={{ fontSize: '0.55rem', fontWeight: '800', color: '#1e3a8a' }}>VIRUDHACHALAM</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginTop: '2px' }}>
              <span style={{ width: '18px', height: '22px', backgroundColor: '#334155', borderRadius: '2px' }} />
              <span style={{ width: '28px', height: '22px', backgroundColor: '#0284c7', borderRadius: '2px' }} />
              <span style={{ width: '18px', height: '22px', backgroundColor: '#334155', borderRadius: '2px' }} />
            </div>
          </div>
        </div>
      </header>

      {/* Notification Toast */}
      {bannerMsg && (
        <div
          style={{
            maxWidth: '1400px',
            margin: '0.75rem auto 0',
            backgroundColor: '#065f46',
            color: '#ffffff',
            padding: '0.75rem 1.25rem',
            borderRadius: '10px',
            fontWeight: '700',
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 4px 12px rgba(6,95,70,0.25)',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={18} /> {bannerMsg}
          </span>
          <button
            onClick={() => setBannerMsg('')}
            style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── MAIN BODY CONTAINER ── */}
      <div style={{ maxWidth: '1440px', margin: '1rem auto', padding: '0 1rem' }}>

        {activeView === 'HUB' ? (
          <>
            {/* ── ROW 1: 4 TOP PORTAL CARDS ── */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '1rem',
                marginBottom: '1rem',
              }}
            >
              {/* Card 1: முதன்மை Portal (All Roles) */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #eef6ff 0%, #dbeafe 100%)',
                  border: '1px solid #bfdbfe',
                  borderRadius: '14px',
                  padding: '1.1rem 1.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.1rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                }}
              >
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: '0 4px 10px rgba(29,78,216,0.3)',
                  }}
                >
                  <Home size={34} />
                </div>
                <div style={{ flex: 1 }}>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#0f172a' }}>
                    முதன்மை Portal (All Roles)
                  </h2>
                  <p style={{ margin: '0.2rem 0 0.65rem', fontSize: '0.82rem', color: '#334155', lineHeight: 1.35 }}>
                    Login for all users<br />Access your dashboard
                  </p>
                  <button
                    onClick={() => setActiveView('PORTAL_LOGIN')}
                    style={{
                      backgroundColor: '#1d4ed8',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '0.48rem 1.4rem',
                      fontSize: '0.85rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      width: '100%',
                      justifyContent: 'center',
                    }}
                  >
                    Go to Portal <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              {/* Card 2: Higher Official (CCSMO) */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)',
                  border: '1px solid #fecdd3',
                  borderRadius: '14px',
                  padding: '1.1rem 1.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.1rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                }}
              >
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: '0 4px 10px rgba(220,38,38,0.3)',
                  }}
                >
                  <ShieldCheck size={34} />
                </div>
                <div style={{ flex: 1 }}>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#0f172a' }}>
                    Higher Official (CCSMO)
                  </h2>
                  <p style={{ margin: '0.2rem 0 0.65rem', fontSize: '0.82rem', color: '#334155', lineHeight: 1.35 }}>
                    Overall monitoring, approvals<br />and reports (rajaji.gh@gmail.com)
                  </p>
                  <button
                    onClick={() => setActiveView('HIGHER_OFFICIAL')}
                    style={{
                      backgroundColor: '#b91c1c',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '0.48rem 1.4rem',
                      fontSize: '0.85rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      width: '100%',
                      justifyContent: 'center',
                    }}
                  >
                    Open Dashboard <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              {/* Card 3: Dedicated Company Management Card (Centralized Master & Selective E-Tender Onboarding) */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%)',
                  border: '1.5px solid #5eead4',
                  borderRadius: '14px',
                  padding: '1.1rem 1.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.1rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                }}
              >
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    backgroundColor: '#0d9488',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: '0 4px 10px rgba(13,148,136,0.3)',
                  }}
                >
                  <Building2 size={34} />
                </div>
                <div style={{ flex: 1 }}>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#0f172a' }}>
                    Company Management
                  </h2>
                  <p style={{ margin: '0.2rem 0 0.65rem', fontSize: '0.82rem', color: '#334155', lineHeight: 1.35 }}>
                    Search Billing Master (`COMP-XXXX`),<br />Selective E-Tender Onboarding & Edit
                  </p>
                  <button
                    onClick={() => setActiveView('COMPANY_MANAGEMENT')}
                    style={{
                      backgroundColor: '#0f766e',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '0.48rem 1.4rem',
                      fontSize: '0.85rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      width: '100%',
                      justifyContent: 'center',
                    }}
                  >
                    Open Company Management <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>

            {/* ── ROW 2: 5 OFFICIAL ROLE CARDS (DIRECT WMO -> PHARMACIST -> TENDER ASSISTANT) ── */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '0.85rem',
                marginBottom: '1.2rem',
              }}
            >
              {[
                {
                  id: 'WARD_MO',
                  title: 'Ward Medical Officer',
                  desc: 'Register new Medicine / Repair Requirement',
                  bg: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
                  border: '#bfdbfe',
                  btnBg: '#0284c7',
                  iconBg: '#bfdbfe',
                  iconColor: '#1d4ed8',
                  icon: Stethoscope,
                },
                {
                  id: 'PHARMACIST',
                  title: 'Chief Pharmacist',
                  desc: 'Verify requirement, stock, TNMSC rate & add recommendation',
                  bg: 'linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%)',
                  border: '#fde68a',
                  btnBg: '#d97706',
                  iconBg: '#fde68a',
                  iconColor: '#b45309',
                  icon: Pill,
                },
                {
                  id: 'TENDER_ASST',
                  title: 'Tender Assistant',
                  desc: 'Create tender file, send quotation requests',
                  bg: 'linear-gradient(180deg, #f5f3ff 0%, #ede9fe 100%)',
                  border: '#ddd6fe',
                  btnBg: '#5b21b6',
                  iconBg: '#ddd6fe',
                  iconColor: '#6d28d9',
                  icon: FileSpreadsheet,
                },
                {
                  id: 'SUPERINTENDENT',
                  title: 'Hospital Superintendent',
                  desc: 'Verify tender file and comparative statement',
                  bg: 'linear-gradient(180deg, #fff1f2 0%, #ffe4e6 100%)',
                  border: '#fecdd3',
                  btnBg: '#be123c',
                  iconBg: '#fecdd3',
                  iconColor: '#be123c',
                  icon: Building2,
                },
                {
                  id: 'JAO',
                  title: 'JAO – Final Approval',
                  desc: 'Final administrative approval',
                  bg: 'linear-gradient(180deg, #ecfdf5 0%, #d1fae5 100%)',
                  border: '#a7f3d0',
                  btnBg: '#166534',
                  iconBg: '#a7f3d0',
                  iconColor: '#15803d',
                  icon: CheckCircle2,
                },
              ].map((roleCard) => {
                const IconComp = roleCard.icon;
                return (
                  <div
                    key={roleCard.id}
                    style={{
                      background: roleCard.bg,
                      border: `1px solid ${roleCard.border}`,
                      borderRadius: '14px',
                      padding: '1rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          width: '54px',
                          height: '54px',
                          borderRadius: '50%',
                          backgroundColor: roleCard.iconBg,
                          color: roleCard.iconColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          margin: '0 auto 0.65rem',
                        }}
                      >
                        <IconComp size={28} />
                      </div>
                      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#0f172a' }}>
                        {roleCard.title}
                      </h3>
                      {roleCard.subtitle && (
                        <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>
                          {roleCard.subtitle}
                        </div>
                      )}
                      <p style={{ margin: '0.4rem 0 0.85rem', fontSize: '0.78rem', color: '#334155', lineHeight: 1.35 }}>
                        {roleCard.desc}
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveView(roleCard.id)}
                      style={{
                        backgroundColor: roleCard.btnBg,
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.48rem 0.75rem',
                        fontSize: '0.82rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem',
                        width: '100%',
                      }}
                    >
                      Open Dashboard <ArrowRight size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            {false && (
              <>
                {/* ── SECTION 3: COMPANY / VENDOR MANAGEMENT ── */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '2px solid #93c5fd',
                borderRadius: '16px',
                padding: '1.25rem',
                marginBottom: '1.25rem',
                boxShadow: '0 4px 14px rgba(0,0,0,0.05)',
              }}
            >
              {/* Section Header Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  borderBottom: '1px solid #e2e8f0',
                  paddingBottom: '0.85rem',
                  marginBottom: '1.1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '12px',
                      backgroundColor: '#1d4ed8',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Building2 size={26} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '900', color: '#0f172a', fontFamily: 'Georgia, serif' }}>
                        Company / Vendor Management
                      </h2>
                      <span
                        style={{
                          backgroundColor: '#0f766e',
                          color: '#ffffff',
                          padding: '0.3rem 0.9rem',
                          borderRadius: '999px',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                        }}
                      >
                        <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>∞</span> Add as many companies as required
                      </span>
                    </div>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#475569' }}>
                      Register and manage all tender participating companies / vendors
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setShowMasterSearchModal(!showMasterSearchModal)}
                    style={{
                      backgroundColor: '#0f766e',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '0.6rem 1.15rem',
                      fontSize: '0.86rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 3px 8px rgba(15,118,110,0.25)',
                    }}
                  >
                    <Search size={17} /> {showMasterSearchModal ? 'Hide Master Search' : 'Search & Add from Billing Master'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView('COMPANY_MANAGEMENT')}
                    style={{
                      backgroundColor: '#4f46e5',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '0.6rem 1.15rem',
                      fontSize: '0.86rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 3px 8px rgba(79,70,229,0.25)',
                    }}
                  >
                    <Building2 size={17} /> Company Management Page
                  </button>

                  <button
                    onClick={() => navigate('/except-gh-login')}
                    style={{
                      backgroundColor: '#d8b4fe',
                      color: '#b91c1c',
                      border: '2px solid #c084fc',
                      borderRadius: '10px',
                      padding: '0.6rem 1.15rem',
                      fontSize: '0.86rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 3px 8px rgba(168,85,247,0.25)',
                    }}
                  >
                    <Lock size={16} /> Except GHVDM Login Page
                  </button>

                  <button
                    onClick={() => companyNameInputRef.current?.focus()}
                    style={{
                      backgroundColor: '#1d4ed8',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '0.6rem 1.35rem',
                      fontSize: '0.9rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 3px 8px rgba(29,78,216,0.25)',
                    }}
                  >
                    <Plus size={18} /> Add Company
                  </button>
                </div>
              </div>

              {/* Selective Company Onboarding Panel from Billing Register Company Master */}
              {showMasterSearchModal && (
                <div
                  style={{
                    backgroundColor: '#f0fdfa',
                    border: '2px solid #5eead4',
                    borderRadius: '12px',
                    padding: '1.15rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: '#0f172a' }}>
                        🔍 Selective Onboarding from Billing Register Company Master ({billingMasterCompanies.length} Master Records)
                      </h3>
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#0f766e', fontWeight: '600' }}>
                        Billing Register companies are not automatically synced. Search by Name, Company Code (`COMP-XXXX`), GST, Gmail ID, or Phone and confirm to add to E-Tender.
                      </p>
                    </div>
                    <div style={{ position: 'relative', minWidth: '320px', flex: 1, maxWidth: '460px' }}>
                      <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#0f766e' }} />
                      <input
                        type="text"
                        value={masterSearchInput}
                        onChange={(e) => setMasterSearchInput(e.target.value)}
                        placeholder="Search Master by Name, Code (COMP-0001), GST, Gmail ID, or Phone..."
                        style={{
                          width: '100%',
                          padding: '0.55rem 0.75rem 0.55rem 2.1rem',
                          borderRadius: '8px',
                          border: '1.5px solid #14b8a6',
                          fontSize: '0.84rem',
                          backgroundColor: '#ffffff',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ maxHeight: '260px', overflowY: 'auto', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                      <thead style={{ position: 'sticky', top: 0, backgroundColor: '#f8fafc', borderBottom: '1px solid #cbd5e1' }}>
                        <tr>
                          <th style={{ padding: '0.6rem 0.85rem' }}>Code</th>
                          <th style={{ padding: '0.6rem 0.85rem' }}>Company Name</th>
                          <th style={{ padding: '0.6rem 0.85rem' }}>Gmail ID / Email</th>
                          <th style={{ padding: '0.6rem 0.85rem' }}>GST / Phone</th>
                          <th style={{ padding: '0.6rem 0.85rem' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMasterSearchResults.slice(0, 50).map((mc) => {
                          const alreadyInEtender =
                            Boolean(mc.isEtenderActive) ||
                            isCompanyInEtenderLocal(mc.id) ||
                            companies.some((ec) => Number(ec.masterId) === Number(mc.id));
                          return (
                            <tr key={mc.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '0.55rem 0.85rem', fontWeight: '800', color: '#4f46e5' }}>
                                {mc.companyCode || formatCompanyCode(mc.id)}
                              </td>
                              <td style={{ padding: '0.55rem 0.85rem', fontWeight: '700', color: '#0f172a' }}>
                                {mc.name}
                                {mc.address && <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '400' }}>{mc.address}</div>}
                              </td>
                              <td style={{ padding: '0.55rem 0.85rem', color: '#2563eb' }}>{mc.emailId || '—'}</td>
                              <td style={{ padding: '0.55rem 0.85rem' }}>
                                <div>{mc.gstNumber || '—'}</div>
                                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{mc.phoneNumber || '—'}</div>
                              </td>
                              <td style={{ padding: '0.55rem 0.85rem' }}>
                                {alreadyInEtender ? (
                                  <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.22rem 0.6rem', borderRadius: '999px', fontWeight: '800', fontSize: '0.74rem' }}>
                                    ✓ Already Added
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmAddMasterComp(mc)}
                                    style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '700', fontSize: '0.76rem', cursor: 'pointer' }}
                                  >
                                    + Add to E-Tender
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {filteredMasterSearchResults.length === 0 && (
                          <tr>
                            <td colSpan="5" style={{ padding: '1.5rem', textAlign: 'center', color: '#94a3b8' }}>
                              No matching companies in Billing Register Master.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Confirmation Prompt Modal before adding Master Company to E-Tender */}
              {confirmAddMasterComp && (
                <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '500px', width: '100%', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
                    <div style={{ padding: '1rem 1.35rem', background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)', color: 'white', fontWeight: '800', fontSize: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Confirm Add Company to E-Tender</span>
                      <button onClick={() => setConfirmAddMasterComp(null)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.1rem' }}>✕</button>
                    </div>
                    <div style={{ padding: '1.25rem 1.35rem', fontSize: '0.88rem', color: '#334155' }}>
                      <p style={{ marginTop: 0 }}>Are you sure you want to selectively add this company to the <strong>E-Tender System</strong>?</p>
                      <div style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.85rem', display: 'grid', gap: '0.35rem' }}>
                        <div><strong>Company Code:</strong> <span style={{ color: '#4f46e5', fontWeight: '800' }}>{confirmAddMasterComp.companyCode || formatCompanyCode(confirmAddMasterComp.id)}</span></div>
                        <div><strong>Company Name:</strong> <span style={{ fontWeight: '700' }}>{confirmAddMasterComp.name}</span></div>
                        <div><strong>Gmail ID:</strong> {confirmAddMasterComp.emailId || '—'}</div>
                        <div><strong>GST Number:</strong> {confirmAddMasterComp.gstNumber || '—'}</div>
                        <div><strong>Phone Number:</strong> {confirmAddMasterComp.phoneNumber || '—'}</div>
                        <div><strong>Address:</strong> {confirmAddMasterComp.address || '—'}</div>
                      </div>
                    </div>
                    <div style={{ padding: '0.85rem 1.35rem', backgroundColor: '#f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                      <button
                        type="button"
                        onClick={() => setConfirmAddMasterComp(null)}
                        style={{ padding: '0.5rem 1.1rem', backgroundColor: 'white', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmSelectiveAddFromMaster}
                        style={{ padding: '0.5rem 1.25rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}
                      >
                        ✓ Confirm Add
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 2-Column Layout: Left = Add New Company Form | Right = Registered Companies Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
                  gap: '1.25rem',
                  alignItems: 'start',
                }}
              >
                {/* Left Column: Add New Company / Vendor */}
                <form
                  onSubmit={handleRegisterCompany}
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '12px',
                    padding: '1.1rem',
                  }}
                >
                  <h3 style={{ margin: '0 0 0.85rem', fontSize: '1rem', fontWeight: '800', color: '#0f172a' }}>
                    Add New Company / Vendor
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        Company Name <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        ref={companyNameInputRef}
                        type="text"
                        placeholder="Enter company name"
                        value={compName}
                        onChange={(e) => setCompName(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        Gmail ID <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="email"
                        placeholder="Enter company Gmail ID"
                        value={compEmail}
                        onChange={(e) => {
                          setCompEmail(e.target.value);
                          setCompUsername(e.target.value);
                        }}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  {/* Company Full Address & City, State, PIN Code */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        Company Full Address
                      </label>
                      <input
                        type="text"
                        placeholder="Street / Building / Industrial Estate"
                        value={compAddress}
                        onChange={(e) => setCompAddress(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        City, State, PIN Code
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Cuddalore, Tamil Nadu – 607001"
                        value={compCityStatePin}
                        onChange={(e) => setCompCityStatePin(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        GST No. <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Enter GST number"
                        value={compGst}
                        onChange={(e) => setCompGst(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        Mobile Number <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        placeholder="Enter mobile number"
                        value={compMobile}
                        onChange={(e) => setCompMobile(e.target.value.replace(/\D/g, ''))}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        Username <span style={{ color: '#dc2626' }}>*</span>{' '}
                        <span style={{ fontWeight: '400', color: '#64748b', fontSize: '0.7rem' }}>(Gmail ID will be used)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Enter Gmail ID"
                        value={compUsername}
                        onChange={(e) => setCompUsername(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                        Password <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          type={showCompPassword ? 'text' : 'password'}
                          placeholder="Enter password"
                          value={compPassword}
                          onChange={(e) => setCompPassword(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.5rem 2rem 0.5rem 0.65rem',
                            borderRadius: '7px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.82rem',
                            boxSizing: 'border-box',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCompPassword(!showCompPassword)}
                          style={{
                            position: 'absolute',
                            right: '6px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: '#64748b',
                            cursor: 'pointer',
                          }}
                        >
                          {showCompPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Gmail OTP Verification */}
                  <div style={{ marginBottom: '0.9rem' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                      Gmail OTP Verification <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="Enter 6 digit OTP"
                        value={compOtp}
                        onChange={(e) => setCompOtp(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '0.5rem 0.65rem',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleSendCompanyOtp}
                        style={{
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '7px',
                          padding: '0.5rem 1rem',
                          fontSize: '0.82rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Send OTP
                      </button>
                    </div>
                  </div>

                  {/* Submit & Clear Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
                    <button
                      type="submit"
                      style={{
                        backgroundColor: '#15803d',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.55rem 1.35rem',
                        fontSize: '0.85rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <CheckCircle2 size={16} /> Register Company
                    </button>
                    <button
                      type="button"
                      onClick={handleClearCompanyForm}
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        padding: '0.55rem 1.2rem',
                        fontSize: '0.85rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      Clear
                    </button>
                  </div>
                </form>

                {/* Right Column: Registered Companies / Vendors Grid */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#0f172a' }}>
                      Registered Companies / Vendors
                    </h3>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flex: 1, maxWidth: '420px' }}>
                      <div style={{ position: 'relative', flex: 1 }}>
                        <Search
                          size={15}
                          style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
                        />
                        <input
                          type="text"
                          placeholder="Search name, code (COMP-XXXX), GST, Gmail or mobile..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.45rem 0.65rem 0.45rem 2rem',
                            borderRadius: '7px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.8rem',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        style={{
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '7px',
                          padding: '0.45rem 1rem',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                        }}
                      >
                        Search
                      </button>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', fontSize: '0.78rem', fontWeight: '700', color: '#334155', marginBottom: '0.6rem' }}>
                    Total : {filteredCompanies.length} Companies
                  </div>

                  {/* 3x3 Company Cards Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))',
                      gap: '0.75rem',
                    }}
                  >
                    {filteredCompanies.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => {
                          setSelectedCompanyForPortal(c);
                          setActiveView('VENDOR_PORTAL');
                        }}
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #cbd5e1',
                          borderRadius: '10px',
                          padding: '0.75rem',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.65rem',
                          position: 'relative',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '8px',
                            backgroundColor: '#1d4ed8',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px',
                          }}
                        >
                          <Building2 size={20} />
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                            <div>
                              <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '800', color: '#1e3a8a' }}>
                                {c.name}
                              </h4>
                              {(c.companyCode || c.code) && (
                                <span style={{ display: 'inline-block', marginTop: '2px', backgroundColor: '#eef2ff', color: '#4f46e5', fontSize: '0.66rem', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', border: '1px solid #c7d2fe' }}>
                                  {c.companyCode || c.code}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(openMenuId === c.id ? null : c.id);
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: '#64748b',
                                cursor: 'pointer',
                                padding: '2px',
                              }}
                            >
                              <MoreVertical size={15} />
                            </button>
                          </div>

                          <div style={{ fontSize: '0.76rem', color: '#334155', marginTop: '2px', wordBreak: 'break-all' }}>
                            {c.email}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '2px' }}>
                            GST : {c.gstin}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginTop: '4px',
                            }}
                          >
                            <span style={{ fontSize: '0.74rem', fontWeight: '600', color: '#1e293b' }}>
                              Mobile : {c.phone}
                            </span>
                            <span
                              style={{
                                backgroundColor: '#dcfce7',
                                color: '#15803d',
                                border: '1px solid #86efac',
                                borderRadius: '999px',
                                padding: '0.1rem 0.55rem',
                                fontSize: '0.68rem',
                                fontWeight: '800',
                              }}
                            >
                              {c.status}
                            </span>
                          </div>
                        </div>

                        {/* Context Menu */}
                        {openMenuId === c.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              position: 'absolute',
                              top: '32px',
                              right: '8px',
                              backgroundColor: '#ffffff',
                              border: '1px solid #cbd5e1',
                              borderRadius: '8px',
                              boxShadow: '0 6px 16px rgba(0,0,0,0.12)',
                              zIndex: 20,
                              overflow: 'hidden',
                              minWidth: '150px',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCompanyForPortal(c);
                                setOpenMenuId(null);
                                setActiveView('VENDOR_PORTAL');
                              }}
                              style={{
                                width: '100%',
                                padding: '0.5rem 0.75rem',
                                textAlign: 'left',
                                fontSize: '0.78rem',
                                fontWeight: '700',
                                color: '#1d4ed8',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                              }}
                            >
                              Open Vendor Portal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCompany(c.id)}
                              style={{
                                width: '100%',
                                padding: '0.5rem 0.75rem',
                                textAlign: 'left',
                                fontSize: '0.78rem',
                                fontWeight: '700',
                                color: '#dc2626',
                                background: 'none',
                                border: 'none',
                                borderTop: '1px solid #f1f5f9',
                                cursor: 'pointer',
                              }}
                            >
                              Remove Company
                            </button>
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Dashed "+ Add as many companies as required" Card */}
                    <div
                      onClick={() => companyNameInputRef.current?.focus()}
                      style={{
                        backgroundColor: '#f8fafc',
                        border: '2px dashed #93c5fd',
                        borderRadius: '10px',
                        padding: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.6rem',
                        cursor: 'pointer',
                        minHeight: '88px',
                        color: '#1d4ed8',
                        fontWeight: '800',
                        fontSize: '0.84rem',
                      }}
                    >
                      <div
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Plus size={16} />
                      </div>
                      <span>Add as many companies<br />as required</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── SECTION 4: TENDER WORKFLOW – FROM REQUIREMENT TO CLOSURE (EXACT MATCH TO IMAGE 2) ── */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                overflow: 'hidden',
                border: '1px solid #cbd5e1',
                boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0b3558 0%, #164e78 100%)',
                  color: '#ffffff',
                  padding: '0.6rem 1.25rem',
                  fontSize: '0.95rem',
                  fontWeight: '800',
                }}
              >
                Tender Workflow – From Requirement to Closure
              </div>

              <div
                style={{
                  padding: '1rem',
                  display: 'flex',
                  alignItems: 'stretch',
                  justifyContent: 'space-between',
                  gap: '0.35rem',
                  overflowX: 'auto',
                }}
              >
                {workflowSteps.map((step, idx) => {
                  const StepIcon = step.icon;
                  return (
                    <React.Fragment key={step.num}>
                      <div
                        onClick={() => setActiveView(step.view)}
                        style={{
                          backgroundColor: step.bg,
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '0.65rem 0.5rem',
                          minWidth: '112px',
                          flex: 1,
                          textAlign: 'center',
                          cursor: 'pointer',
                          position: 'relative',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            top: '6px',
                            left: '6px',
                            backgroundColor: step.color,
                            color: '#ffffff',
                            borderRadius: '999px',
                            fontSize: '0.65rem',
                            fontWeight: '800',
                            padding: '2px 6px',
                          }}
                        >
                          {step.num}
                        </span>
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            backgroundColor: '#ffffff',
                            color: step.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0.85rem auto 0.4rem',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.06)',
                          }}
                        >
                          <StepIcon size={20} />
                        </div>
                        <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#0f172a', lineHeight: 1.25 }}>
                          {step.title}
                        </div>
                        {step.role && (
                          <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: '3px' }}>{step.role}</div>
                        )}
                      </div>
                      {idx < workflowSteps.length - 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', color: '#94a3b8' }}>
                          <ChevronRight size={18} />
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
              </>
            )}
          </>
        ) : (
          /* ── SUB-VIEWS WHEN ANY CARD BUTTON IS CLICKED ── */
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', padding: '1.5rem', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
            {/* Top Sub-navigation Bar (Tabs removed as requested; keeping only Back button & Dashboard Title) */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button
                  onClick={() => setActiveView('HUB')}
                  style={{
                    backgroundColor: '#0b3558',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.5rem 1rem',
                    fontSize: '0.82rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <ArrowLeft size={15} /> Back to E-Tender Hub
                </button>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '900', color: '#0f172a' }}>
                  {activeView === 'PORTAL_LOGIN' && 'முதன்மை Portal (Login & Staff Registration)'}
                  {activeView === 'HIGHER_OFFICIAL' && 'Higher Official (CCSMO) Executive Dashboard – rajaji.gh@gmail.com'}
                  {activeView === 'WARD_MO' && '01. Ward Medical Officer Dashboard – Requirement Entry'}
                  {activeView === 'PHARMACIST' && '02. Chief Pharmacist Dashboard – Requirement Verification, Stock Check & Recommendation'}
                  {activeView === 'TENDER_ASST' && 'Tender Assistant Dashboard'}
                  {activeView === 'VENDOR_PORTAL' && `Company Vendor Portal – ${selectedCompanyForPortal?.name || 'SANJAY MEDICAL AGENCY VRIDHACHALAM'}`}
                  {activeView === 'SUPERINTENDENT' && '06. Hospital Superintendent Dashboard – Comparative Statement Review'}
                  {activeView === 'JAO' && 'JAO Final Approval'}
                  {activeView === 'COMPANY_MANAGEMENT' && '🏢 Centralized Company Management & Selective E-Tender Onboarding'}
                </h2>
              </div>
            </div>

            {activeView === 'COMPANY_MANAGEMENT' && (
              <CompanyManagementPage embedded={true} onBack={() => setActiveView('HUB')} />
            )}

            {/* 1. PORTAL LOGIN & TENDER REGISTRATION VIEW */}
            {activeView === 'PORTAL_LOGIN' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
                {/* Left: Role Login */}
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem', backgroundColor: '#f8fafc' }}>
                  <h3 style={{ marginTop: 0, color: '#0b3558', fontWeight: '800' }}>Official & Vendor Login</h3>
                  <p style={{ fontSize: '0.8rem', color: '#475569' }}>
                    Test Password for all roles & companies: <strong>123456</strong> (Higher Official CCSMO: <strong>rajaji.gh@gmail.com</strong>)
                  </p>
                  <div style={{ marginBottom: '0.85rem' }}>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Username / Email</label>
                    <input
                      type="text"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Password</label>
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      const em = loginEmail.toLowerCase();
                      if (em.includes('company')) {
                        const found = companies.find((c) => c.email.toLowerCase() === em) || companies[0];
                        setSelectedCompanyForPortal(found);
                        setActiveView('VENDOR_PORTAL');
                      } else if (em.includes('rajaji') || em === 'admin') {
                        setActiveView('HIGHER_OFFICIAL');
                      } else {
                        setActiveView('WARD_MO');
                      }
                      showToast(`Logged in as ${loginEmail}`);
                    }}
                    style={{ width: '100%', backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.65rem', fontWeight: '800', cursor: 'pointer' }}
                  >
                    Sign In to Dashboard
                  </button>
                </div>

                {/* Right: TENDER Registration (Staff / Nurse) */}
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem', backgroundColor: '#ffffff' }}>
                  <div style={{ backgroundColor: '#0b3558', color: '#fff', padding: '0.75rem', borderRadius: '8px', textAlign: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900' }}>TENDER Registration</h3>
                    <div style={{ fontSize: '0.75rem', color: '#bfdbfe' }}>Government Hospital, Virudhachalam (Approval Required)</div>
                  </div>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Designation / Dashboard Role *</label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value)}
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    >
                      <option value="Ward Medical Officer">1. Ward Medical Officer</option>
                      <option value="Chief Pharmacist">2. Chief Pharmacist</option>
                      <option value="Tender Assistant">3. Tender Assistant</option>
                      <option value="Superintendent">4. Superintendent</option>
                      <option value="JAO – Final Approval">5. JAO – Final Approval</option>
                    </select>
                  </div>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>
                      Staff Name / Staff Nurse Name (செவிலியர் பெயர்) *
                    </label>
                    <input
                      type="text"
                      placeholder="Enter staff nurse name / செவிலியர் பெயர்"
                      value={regStaffName}
                      onChange={(e) => setRegStaffName(e.target.value)}
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Mobile Number (10 digits) *</label>
                    <input
                      type="text"
                      maxLength={10}
                      placeholder="9999999999"
                      value={regMobile}
                      onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, ''))}
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', marginBottom: '0.85rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Password *</label>
                      <input
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Confirm Password *</label>
                      <input
                        type="password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (regMobile.length !== 10) {
                        alert('Mobile number must be 10 digits.');
                        return;
                      }
                      showToast(`Registration submitted for ${regStaffName} (${regRole})!`);
                    }}
                    style={{ width: '100%', backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.65rem', fontWeight: '800', cursor: 'pointer' }}
                  >
                    Submit Registration for Approval
                  </button>
                </div>
              </div>
            )}

            {/* 2. WARD MEDICAL OFFICER VIEW */}
            {activeView === 'WARD_MO' && (() => {
              const currentLetter = getOfficialLetterDetails(wmoCategory, wmoRows);
              const wardDisplay = wmoWardName.trim() ? wmoWardName.trim() : indentSelectedWard;
              const doctorDisplay = wmoDoctorName.trim() ? wmoDoctorName.trim() : '________________________';
              const catKey = resolveCategoryKey(wmoCategory);
              const activeWardCode = extractWardCode(wmoWardName || indentSelectedWard);
              const nextIndentSeq = wmoLockedIndentRef?.seqNum || (wmoSubTab === 'INDENT_PREP' ? getNextIndentSerialNumber(activeWardCode, tenders) : '');
              const nextWardSeq = wmoLockedQuotationRef?.seqNum || (wmoSubTab === 'NEW_REQ' ? getNextWardSerialNumber(activeWardCode, tenders) : '');
              const liveIndentRefLine =
                wmoLockedIndentRef?.fullLine ||
                (wmoSubTab === 'INDENT_PREP' ? getFormattedIndentRefLine(nextIndentSeq, activeWardCode) : '');
              const liveRefLine =
                wmoLockedQuotationRef?.fullLine ||
                (wmoSubTab === 'NEW_REQ' ? getFormattedRefLine(nextWardSeq, activeWardCode) : '');
              const currentAutoQuarterKey = autoDetectedQuarters?.runningQuarter?.quarterCode || 'Q4';

              // Approved Item List (From Tender) dynamically populated ONLY from actually approved tenders in database (Empty after Trial Data Reset)
              const approvedCatalogItems = (() => {
                const map = new Map();
                (tenders || []).forEach((t) => {
                  if (!t || t.isDeleted || t.isIndentRequisition) return;
                  const isApprovedTender =
                    Boolean(t.jaoApproved) ||
                    ['APPROVED', 'PO_GENERATED', 'COMPLETED'].includes(String(t.status || '').toUpperCase()) ||
                    String(t.workflowStatus || '').toUpperCase() === 'APPROVED';
                  (t.items || []).forEach((it, idx) => {
                    if (!it || !it.itemName) return;
                    const q1Stat = resolveItemQuarterRateStatus(t, it, 'Quarter 1');
                    const q2Stat = resolveItemQuarterRateStatus(t, it, 'Quarter 2');
                    const q3Stat = resolveItemQuarterRateStatus(t, it, 'Quarter 3');
                    const q4Stat = resolveItemQuarterRateStatus(t, it, 'Quarter 4');
                    const activeStat = resolveItemQuarterRateStatus(t, it, t.quarterPeriod || 'Quarter 3');
                    const effectiveRate = Number(
                      activeStat.isApproved
                        ? activeStat.quotedRate
                        : it.approvedRate || it.lowestRate || 0
                    );
                    const effectiveComp =
                      activeStat.isApproved && activeStat.companyName && activeStat.companyName !== '—'
                        ? activeStat.companyName
                        : it.approvedCompany || it.lowestCompany || '';
                    if (!isApprovedTender && !activeStat.isApproved && effectiveRate <= 0) return;
                    const key = `${String(it.itemName).trim().toLowerCase()}::${String(it.unit || 'Box').trim().toLowerCase()}`;
                    const catRaw = String(t.category || '').toUpperCase();
                    const itemCategory = catRaw.includes('SURGICAL')
                      ? 'SURGICAL'
                      : catRaw.includes('EQUIPMENT')
                      ? 'EQUIPMENT'
                      : 'MEDICINES';
                    map.set(key, {
                      id: it.id || `cat-dyn-${idx}`,
                      tenderCode: t.refCode || '001',
                      itemCategory,
                      itemName: it.itemName,
                      unit: it.unit || 'Box',
                      approvedCompany: effectiveComp || 'Approved Vendor',
                      approvedRate: effectiveRate,
                      qRates: {
                        Q1: { rate: q1Stat.isApproved ? q1Stat.quotedRate : effectiveRate, company: q1Stat.isApproved ? q1Stat.companyName : effectiveComp },
                        Q2: { rate: q2Stat.isApproved ? q2Stat.quotedRate : effectiveRate, company: q2Stat.isApproved ? q2Stat.companyName : effectiveComp },
                        Q3: { rate: q3Stat.isApproved ? q3Stat.quotedRate : effectiveRate, company: q3Stat.isApproved ? q3Stat.companyName : effectiveComp },
                        Q4: { rate: q4Stat.isApproved ? q4Stat.quotedRate : effectiveRate, company: q4Stat.isApproved ? q4Stat.companyName : effectiveComp },
                      },
                    });
                  });
                });
                return Array.from(map.values());
              })();

              const filteredIndentCatalog = approvedCatalogItems.filter((it) => {
                const matchName = !indentSearchName.trim() || it.itemName.toLowerCase().includes(indentSearchName.toLowerCase());
                const matchComp = indentSearchCompany === 'ALL' || it.approvedCompany === indentSearchCompany;
                const matchUnit = indentSearchUnit === 'ALL' || it.unit.toLowerCase().includes(indentSearchUnit.toLowerCase());
                const matchCat =
                  indentCategoryFilter === 'ALL' ||
                  indentCategoryFilter === 'TENDER_TABLE' ||
                  it.itemCategory === indentCategoryFilter;
                return matchName && matchComp && matchUnit && matchCat;
              });
              const totalIndentAmount = indentCartItems.reduce((sum, it) => sum + Number(it.approvedRate || 0) * Number(it.requiredQty || 0), 0);

              return (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.25rem' }}>
                  {/* Top Requirement Type Selection List Box (Dropdown Selection) + Active Option Reference Number ONLY */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', backgroundColor: '#0b3558', color: '#fff', padding: '1rem 1.25rem', borderRadius: '12px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem' }}>
                      {/* Single List Box (Dropdown Selection): Requirement Type Selection */}
                      <div style={{ flex: '1 1 380px', maxWidth: '560px' }}>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '900', color: '#bae6fd', marginBottom: '5px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          Requirement Type Selection *
                        </label>
                        <select
                          value={wmoSubTab}
                          onChange={(e) => {
                            const selectedType = e.target.value;
                            setWmoSubTab(selectedType);
                            if (selectedType === 'INDENT_PREP') {
                              if (!wmoLockedIndentRef || !wmoLockedIndentRef.seqNum) {
                                allocateLockedIndentRef(indentSelectedWard || wmoWardName || 'Cemonce Center', tenders);
                              }
                            } else if (selectedType === 'NEW_REQ') {
                              if (!wmoLockedQuotationRef || !wmoLockedQuotationRef.seqNum) {
                                allocateLockedQuotationRef(wmoWardName || indentSelectedWard || 'Cemonce Center', tenders);
                              }
                            }
                          }}
                          style={{
                            width: '100%',
                            padding: '0.6rem 0.9rem',
                            borderRadius: '8px',
                            border: '2px solid #60a5fa',
                            fontWeight: '900',
                            fontSize: '0.92rem',
                            color: '#0b3558',
                            backgroundColor: '#ffffff',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                          }}
                        >
                          <option value="INDENT_PREP">📋 1. Indian Preparation (Indent – Approved Items Local Purchase)</option>
                          <option value="NEW_REQ">➕ 2. Quotation Preparation – New Requirement Entry</option>
                        </select>
                      </div>

                      {/* ONLY the Selected Option's Auto Reference Number is Generated & Displayed */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        {wmoSubTab === 'INDENT_PREP' ? (
                          <div
                            style={{
                              backgroundColor: '#dcfce7',
                              color: '#14532d',
                              padding: '0.5rem 1rem',
                              borderRadius: '8px',
                              fontSize: '0.86rem',
                              fontWeight: '900',
                              border: '2px solid #22c55e',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                            }}
                          >
                            <span>
                              Indent Reference Number:{' '}
                              <strong>
                                {wmoLockedIndentRef?.refNo || `R.No:${nextIndentSeq || '001'}/Indent/${activeWardCode}/${new Date().getFullYear()}`}
                              </strong>
                            </span>
                            <span style={{ fontSize: '0.78rem', color: '#166534' }}>
                              Dated: <strong>{wmoLockedIndentRef?.dateStr || getBritishDateNow()}</strong> (Locked in Database)
                            </span>
                          </div>
                        ) : (
                          <div
                            style={{
                              backgroundColor: '#fef3c7',
                              color: '#92400e',
                              padding: '0.5rem 1rem',
                              borderRadius: '8px',
                              fontSize: '0.86rem',
                              fontWeight: '900',
                              border: '2px solid #f59e0b',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                            }}
                          >
                            <span>
                              Quotation Reference Number:{' '}
                              <strong>
                                {wmoLockedQuotationRef?.refNo || `R.No:${nextWardSeq || '001'}/Quotation/${activeWardCode}/${new Date().getFullYear()}`}
                              </strong>
                            </span>
                            <span style={{ fontSize: '0.78rem', color: '#78350f' }}>
                              Dated: <strong>{wmoLockedQuotationRef?.dateStr || getBritishDateNow()}</strong> (Locked in Database)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Common Ward Name List Box (All 15+ Wards) & Medical Officer Name Update Bar */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem', backgroundColor: 'rgba(255,255,255,0.08)', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.18)' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#bae6fd', marginBottom: '3px' }}>
                          Ward Name List Box * ({HOSPITAL_WARD_MASTER_OPTIONS.length} Active Hospital Wards)
                        </label>
                        <select
                          value={indentSelectedWard}
                          onChange={(e) => {
                            setIndentSelectedWard(e.target.value);
                            setWmoWardName(e.target.value);
                          }}
                          style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1.5px solid #93c5fd', fontWeight: '800', fontSize: '0.84rem', color: '#0b3558', backgroundColor: '#ffffff' }}
                        >
                          {HOSPITAL_WARD_MASTER_OPTIONS.map((wOpt) => (
                            <option key={wOpt.shortCode} value={wOpt.value}>
                              {wOpt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#bae6fd', marginBottom: '3px' }}>
                          Ward Medical Officer Name (Type &amp; Update to Save in Database &amp; Letters) *
                        </label>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input
                            type="text"
                            placeholder="Dr. Name (மருத்துவ அலுவலர் பெயர்)"
                            value={wmoDoctorName}
                            onChange={(e) => setWmoDoctorName(e.target.value)}
                            style={{ flex: 1, padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1.5px solid #93c5fd', fontWeight: '800', fontSize: '0.84rem', color: '#0f172a', backgroundColor: '#ffffff' }}
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateWmoDoctorName(wmoDoctorName)}
                            style={{ backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.45rem 0.85rem', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                          >
                            💾 Update Name
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {wmoSubTab === 'INDENT_PREP' && (
                    <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                      {/* Top Indent Banner: Auto Reference Number, Auto-Matched Quarter Rate & Official Local Purchase Letter */}
                      <div style={{ backgroundColor: '#f0fdf4', border: '2px solid #16a34a', borderRadius: '10px', padding: '0.85rem 1.1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                        <div>
                          <div style={{ fontSize: '0.76rem', fontWeight: '900', color: '#166534', textTransform: 'uppercase' }}>
                            Indent Preparation (Local Purchase) — Auto Reference Number &amp; Current Quarter Rate Match
                          </div>
                          <div style={{ fontSize: '1rem', fontWeight: '900', color: '#0f172a', marginTop: '2px' }}>
                            {wmoLockedIndentRef?.refNo || `R.No:${nextIndentSeq || '001'}/Indent/${activeWardCode}/${new Date().getFullYear()}`}{' '}
                            | Dated: {wmoLockedIndentRef?.dateStr || getBritishDateNow()} •{' '}
                            <span style={{ color: '#1d4ed8' }}>
                              Auto-Matched Quarter: {currentAutoQuarterKey} ({getQuarterDisplayName(`Quarter ${currentAutoQuarterKey.replace('Q', '')}`)})
                            </span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setIndentCartItems([]);
                              const nextObj = allocateLockedIndentRef(indentSelectedWard || wmoWardName || 'Cemonce Center', tenders);
                              showToast(`✓ New Indent Entry started (${nextObj.refNo} | Dated: ${nextObj.dateStr})!`);
                            }}
                            style={{ backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '0.5rem 1rem', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                          >
                            <Plus size={15} /> New Entry (Blank Page)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadIndentLocalPurchaseLetter()}
                            style={{ backgroundColor: '#0b3558', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '0.5rem 1.1rem', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Download size={15} /> Download / Print Indent Letter (Local Purchase)
                          </button>
                        </div>
                      </div>

                      {/* Category Selection (5 Options + Others Custom Typing Box) */}
                      <div style={{ maxWidth: '580px' }}>
                        <div style={{ position: 'relative' }}>
                          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px', color: '#0f172a' }}>
                            Category * <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>(Select or Type)</span>
                          </label>
                          <div style={{ display: 'flex', position: 'relative' }}>
                            <select
                              value={
                                CATEGORY_OPTIONS.includes(wmoCategory)
                                  ? wmoCategory
                                  : isOthersCategorySelected(wmoCategory) || Boolean(wmoCustomCategory)
                                  ? 'Others (மற்றவை)'
                                  : CATEGORY_OPTIONS[0]
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                setWmoCategory(val);
                                if (!isOthersCategorySelected(val)) {
                                  setWmoCustomCategory('');
                                }
                              }}
                              style={{
                                width: '100%',
                                padding: '0.55rem 0.75rem',
                                borderRadius: '8px',
                                border: '1.5px solid #cbd5e1',
                                boxSizing: 'border-box',
                                fontWeight: '700',
                                fontSize: '0.84rem',
                                color: '#0f172a',
                                backgroundColor: '#ffffff',
                                cursor: 'pointer',
                              }}
                            >
                              {CATEGORY_OPTIONS.map((opt, idx) => (
                                <option key={opt} value={opt}>
                                  {idx + 1}. {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          {isOthersCategorySelected(wmoCategory) && (
                            <div style={{ marginTop: '0.55rem' }}>
                              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px', color: '#1e3a8a' }}>
                                Enter Custom Category Name (Others – மற்றவை) *
                              </label>
                              <input
                                type="text"
                                required
                                placeholder="Type required Category name here..."
                                value={wmoCustomCategory}
                                onChange={(e) => setWmoCustomCategory(e.target.value)}
                                style={{
                                  width: '100%',
                                  padding: '0.55rem 0.75rem',
                                  borderRadius: '8px',
                                  border: '1.5px solid #2563eb',
                                  boxSizing: 'border-box',
                                  fontWeight: '700',
                                  fontSize: '0.84rem',
                                  color: '#0f172a',
                                  backgroundColor: '#ffffff',
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 1. Search Approved Items */}
                      <div style={{ border: '1px solid #cbd5e1', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
                        <div style={{ backgroundColor: '#0284c7', color: '#ffffff', padding: '0.55rem 1rem', fontWeight: '900', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Search size={16} /> Search Approved Items
                        </div>
                        <div style={{ padding: '0.85rem 1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', marginBottom: '3px', color: '#0f172a' }}>Item Name</label>
                            <input
                              type="text"
                              placeholder="🔍 Search item name..."
                              value={indentSearchName}
                              onChange={(e) => setIndentSearchName(e.target.value)}
                              style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', marginBottom: '3px', color: '#0f172a' }}>Company Name</label>
                            <select
                              value={indentSearchCompany}
                              onChange={(e) => setIndentSearchCompany(e.target.value)}
                              style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                            >
                              <option value="ALL">All Companies</option>
                              <option value="MEDI SAGAR">MEDI SAGAR</option>
                              <option value="SRI RAJAIYAN AGENCIES">SRI RAJAIYAN AGENCIES</option>
                              <option value="VIBHA HEALTHCARE">VIBHA HEALTHCARE</option>
                              <option value="LAKSHMI AGENCY">LAKSHMI AGENCY</option>
                              <option value="RELIANCE INSTRUMENTS">RELIANCE INSTRUMENTS</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', marginBottom: '3px', color: '#0f172a' }}>Unit</label>
                            <select
                              value={indentSearchUnit}
                              onChange={(e) => setIndentSearchUnit(e.target.value)}
                              style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                            >
                              <option value="ALL">All Units</option>
                              <option value="Box">Box</option>
                              <option value="Bottle">Bottle</option>
                              <option value="Pcs">Pcs</option>
                              <option value="Vial">Vial</option>
                              <option value="No">No</option>
                            </select>
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => showToast(`Showing ${filteredIndentCatalog.length} matching approved items.`)}
                              style={{ width: '100%', backgroundColor: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.5rem 1rem', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                            >
                              <Search size={14} /> Search
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* 2. Approved Item List (From Tender Table) — Auto-Matched Current Quarter Approved Rate */}
                      <div style={{ border: '1px solid #86efac', borderRadius: '10px', overflow: 'hidden' }}>
                        <div style={{ backgroundColor: '#dcfce7', padding: '0.6rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span style={{ fontWeight: '900', fontSize: '0.92rem', color: '#14532d' }}>
                            📋 Approved Item List (From Tender Table — Auto-Matched {currentAutoQuarterKey} Rate by Letter Date)
                          </span>
                          <span style={{ backgroundColor: '#ffffff', color: '#166534', border: '1px solid #86efac', borderRadius: '6px', padding: '3px 12px', fontSize: '0.79rem', fontWeight: '800' }}>
                            Total Approved Items: {filteredIndentCatalog.length}
                          </span>
                        </div>
                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#e2e8f0', color: '#0f172a' }}>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '55px' }}>Sl.No.</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'left' }}>Item Name</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '120px' }}>Category</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '95px' }}>Unit</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#dcfce7', color: '#14532d', width: '165px' }}>
                                  Current Approved Rate (₹)
                                  <div style={{ fontSize: '0.68rem', fontWeight: '700' }}>(Auto-Matched {currentAutoQuarterKey})</div>
                                </th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', backgroundColor: '#eff6ff', color: '#1e3a8a', width: '175px' }}>
                                  Approved Company
                                </th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '105px' }}>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredIndentCatalog.length === 0 ? (
                                <tr>
                                  <td colSpan={7} style={{ padding: '1.15rem', textAlign: 'center', color: '#64748b', fontWeight: '700', backgroundColor: '#f8fafc' }}>
                                    Approved Item List காலியாக உள்ளது (Empty – New Testing). புதிய Quotation Requirement பதிவு செய்து Rate Approval முடிந்தவுடன் இங்கே தானாகக் காட்டப்படும்.
                                  </td>
                                </tr>
                              ) : (
                                filteredIndentCatalog.map((item, idx) => {
                                  const autoQInfo = item.qRates?.[currentAutoQuarterKey] || item.qRates?.Q1 || { rate: item.approvedRate, company: item.approvedCompany };
                                  return (
                                    <tr key={item.id} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                                      <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{idx + 1}</td>
                                      <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{item.itemName}</td>
                                      <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', fontSize: '0.75rem', color: '#475569', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                        {item.itemCategory}
                                      </td>
                                      <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{item.unit}</td>
                                      <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#14532d', backgroundColor: '#f0fdf4', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                        ₹{Number(autoQInfo.rate || item.approvedRate).toFixed(2)}
                                      </td>
                                      <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                        {item.approvedCompany || autoQInfo.company}
                                      </td>
                                      <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (indentCartItems.some((c) => c.itemName === item.itemName && c.unit === item.unit)) {
                                              showToast('Item already in Selected Items for Requisition.');
                                              return;
                                            }
                                            setIndentCartItems((prev) => [
                                              ...prev,
                                              {
                                                id: `ind-${Date.now()}`,
                                                itemName: item.itemName,
                                                unit: item.unit,
                                                quarter: currentAutoQuarterKey,
                                                approvedCompany: item.approvedCompany || autoQInfo.company,
                                                approvedRate: Number(autoQInfo.rate || item.approvedRate),
                                                requiredQty: 100,
                                                remarks: 'For ward use',
                                                batchNo: `B-${nextIndentSeq}-${String(prev.length + 1).padStart(2, '0')}`,
                                                tnmscRate: Number(autoQInfo.rate || item.approvedRate),
                                                qRates: item.qRates,
                                              },
                                            ]);
                                          }}
                                          style={{ backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 14px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}
                                        >
                                          + Add
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* 3. Selected Items for Requisition (Auto-Matched Approved Rate & Estimated Amount) */}
                      <div style={{ border: '1.5px solid #fde68a', borderRadius: '10px', overflow: 'hidden' }}>
                        <div style={{ backgroundColor: '#fef3c7', padding: '0.65rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span style={{ fontWeight: '900', fontSize: '0.92rem', color: '#92400e' }}>📄 Selected Items for Requisition (Indent Local Purchase)</span>
                          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                            <span style={{ backgroundColor: '#fff', border: '1px solid #fca5a5', padding: '3px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '800', color: '#b91c1c' }}>
                              Total Items : {indentCartItems.length}
                            </span>
                            <span style={{ backgroundColor: '#fff', border: '1px solid #93c5fd', padding: '3px 14px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '900', color: '#0369a1' }}>
                              Total Estimated Amount : ₹ {totalIndentAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'center', color: '#0f172a' }}>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '50px' }}>Sl.No</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'left' }}>Item Name</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '105px' }}>Unit</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '140px' }}>Approved Rate (₹)</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '125px' }}>Required Qty *</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '155px' }}>Company Name</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '145px' }}>Estimated Amount (₹)</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Required Supply Details</th>
                                <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '95px' }}>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {indentCartItems.length === 0 ? (
                                <tr>
                                  <td colSpan={9} style={{ padding: '1.25rem', textAlign: 'center', color: '#64748b', fontWeight: '700', backgroundColor: '#f8fafc' }}>
                                    Selected Items for Requisition பட்டியல் காலியாக உள்ளது (Blank Page). புதிய கோரிக்கைக்கு மேலே உள்ள Approved Item List-லிருந்து &quot;+ Add&quot; அழுத்திப் பொருட்களைச் சேர்க்கவும்.
                                  </td>
                                </tr>
                              ) : (
                                indentCartItems.map((cItem, idx) => (
                                  <tr key={cItem.id} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{idx + 1}</td>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{cItem.itemName}</td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{cItem.unit}</td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#14532d', backgroundColor: '#f0fdf4', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                      ₹{Number(cItem.approvedRate).toFixed(2)}
                                    </td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                      <input
                                        type="number"
                                        min="1"
                                        value={cItem.requiredQty}
                                        onChange={(e) => {
                                          const v = Number(e.target.value || 1);
                                          setIndentCartItems((prev) => prev.map((p, i) => (i === idx ? { ...p, requiredQty: v } : p)));
                                        }}
                                        style={{ width: '100%', padding: '4px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', boxSizing: 'border-box' }}
                                      />
                                    </td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                      {cItem.approvedCompany}
                                    </td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#0f172a' }}>
                                      ₹{(Number(cItem.approvedRate) * Number(cItem.requiredQty)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                      <input
                                        type="text"
                                        value={cItem.remarks || ''}
                                        onChange={(e) => {
                                          const v = e.target.value;
                                          setIndentCartItems((prev) => prev.map((p, i) => (i === idx ? { ...p, remarks: v } : p)));
                                        }}
                                        style={{ width: '100%', padding: '4px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                                      />
                                    </td>
                                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                      <button
                                        type="button"
                                        onClick={() => setIndentCartItems((prev) => prev.filter((_, i) => i !== idx))}
                                        style={{ backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '6px', padding: '4px 10px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                                      >
                                        🗑 Remove
                                      </button>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Bottom Action Buttons for Indent Preparation */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setIndentCartItems([])}
                            style={{ backgroundColor: '#fff', color: '#0f172a', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '0.55rem 1.15rem', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                          >
                            ↻ Clear All (Blank Page)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (indentCartItems.length === 0) { alert('Please add at least one item.'); return; }
                              if (isOthersCategorySelected(wmoCategory) && !String(wmoCustomCategory || '').trim()) {
                                alert('தயவுசெய்து "Others (மற்றவை)" பிரிவுக்கான Category பெயரைத் தட்டச்சு செய்யவும் (Please type the Custom Category Name).');
                                return;
                              }
                              const effectiveIndentCategory = resolveEffectiveWmoCategory(wmoCategory, wmoCustomCategory);
                              const wardCode = extractWardCode(indentSelectedWard);
                              const fullWardName = resolveFullWardName(indentSelectedWard, wardCode);
                              const lockedInd =
                                wmoLockedIndentRef && wmoLockedIndentRef.seqNum
                                  ? wmoLockedIndentRef
                                  : allocateLockedIndentRef(indentSelectedWard, tenders);
                              const seqNum = lockedInd.seqNum;
                              const dateStr = lockedInd.dateStr || getBritishDateNow();
                              const formattedRef = lockedInd.fullLine || getFormattedIndentRefLine(seqNum, wardCode);
                              try {
                                localStorage.setItem('ghvdm_etender_indent_serial_v1', String(parseInt(seqNum, 10) || 1));
                              } catch {}
                              const newTender = {
                                id: `tnd-${Date.now()}`,
                                refCode: String(seqNum),
                                isIndentRequisition: true,
                                indentRefNo: formattedRef,
                                wardCode,
                                fullWardName,
                                requisitionDate: dateStr,
                                tenderFileNo: formattedRef,
                                originalRefNo: formattedRef,
                                title: `${fullWardName} (${wardCode}) – Local Purchase Indent Requisition`,
                                wardName: fullWardName,
                                doctorName: wmoDoctorName.trim() || 'Dr. R. Karthikeyan, MBBS, MD',
                                requirementDate: dateStr.replace(/-/g, '/'),
                                category: effectiveIndentCategory,
                                status: 'WARD_PENDING',
                                workflowStatus: 'WARD_PENDING',
                                requisitionWorkflowStatus: 'DRAFT',
                                forwardedToPharmacist: false,
                                chiefPharmacistForwarded: false,
                                taForwardedToSuperintendent: false,
                                supForwardedToJAO: false,
                                jaoApproved: false,
                                itemsIssuedCompleted: false,
                                pharmacistNote: DEFAULT_CP_TNMS_DECLARATION,
                                remarks: DEFAULT_CP_TNMS_DECLARATION,
                                quarterPeriod: `Quarter ${currentAutoQuarterKey.replace('Q', '')}`,
                                tenderOpeningStatus: 'Opened',
                                tenderOpeningDate: '26/10/2026',
                                items: indentCartItems.map((it, i) => ({
                                  id: `ti-${Date.now()}-${i}`,
                                  batchNo: it.batchNo || `B-${seqNum}-0${i + 1}`,
                                  itemName: it.itemName,
                                  unit: it.unit,
                                  quarter: it.quarter || currentAutoQuarterKey,
                                  availableStock: 0,
                                  requiredQty: Number(it.requiredQty || 1),
                                  issuedQty: Number(it.requiredQty || 1),
                                  issueStatus: 'Pending',
                                  approvedRate: Number(it.approvedRate || 0),
                                  tnmscRate: Number(it.approvedRate || 0),
                                  marketRate: Number(it.approvedRate || 0),
                                  lowestRate: Number(it.approvedRate || 0),
                                  approvedCompany: it.approvedCompany,
                                  lowestCompany: it.approvedCompany,
                                  remarks: it.remarks || '',
                                })),
                                quotations: [],
                                companyDispatches: {},
                              };
                              setGeneratedIndentSeqNo(seqNum);
                              setGeneratedIndentAutoNo(formattedRef);
                              setTenders((prev) => [newTender, ...prev]);
                              setSelectedTenderId(newTender.id);
                              setWmoExpandedRefId(newTender.id);
                              setWmoReqListFilter('INDENT');
                              appendIndentAuditLog(
                                'WMO_INDENT_DRAFT_SAVED',
                                formattedRef,
                                wmoDoctorName.trim() || 'Ward Medical Officer',
                                `Saved Indian Preparation Draft for Ward "${fullWardName}" with ${indentCartItems.length} Approved Rate item(s).`
                              );
                              showToast(`✓ Indent Draft Saved with Immutable Reference Number: ${formattedRef}`);
                            }}
                            style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.25rem', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                          >
                            💾 Save Draft
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (indentCartItems.length === 0) {
                              alert('Selected Items for Requisition பட்டியல் காலியாக உள்ளது. முதலில் பொருட்களை "+ Add" மூலம் சேர்க்கவும்.');
                              return;
                            }
                            if (isOthersCategorySelected(wmoCategory) && !String(wmoCustomCategory || '').trim()) {
                              alert('தயவுசெய்து "Others (மற்றவை)" பிரிவுக்கான Category பெயரைத் தட்டச்சு செய்யவும் (Please type the Custom Category Name).');
                              return;
                            }
                            const effectiveIndentCategory = resolveEffectiveWmoCategory(wmoCategory, wmoCustomCategory);
                            const wardCode = extractWardCode(indentSelectedWard);
                            const fullWardName = resolveFullWardName(indentSelectedWard, wardCode);
                            const lockedInd =
                              wmoLockedIndentRef && wmoLockedIndentRef.seqNum
                                ? wmoLockedIndentRef
                                : allocateLockedIndentRef(indentSelectedWard, tenders);
                            const seqNum = lockedInd.seqNum;
                            const dateStr = lockedInd.dateStr || getBritishDateNow();
                            const formattedRef = lockedInd.fullLine || getFormattedIndentRefLine(seqNum, wardCode);
                            try {
                              localStorage.setItem('ghvdm_etender_indent_serial_v1', String(parseInt(seqNum, 10) || 1));
                            } catch {}
                            const newTender = {
                              id: `tnd-${Date.now()}`,
                              refCode: String(seqNum),
                              isIndentRequisition: true,
                              indentRefNo: formattedRef,
                              wardCode,
                              fullWardName,
                              requisitionDate: dateStr,
                              tenderFileNo: formattedRef,
                              originalRefNo: formattedRef,
                              title: `${fullWardName} (${wardCode}) – Local Purchase Indent Requisition`,
                              wardName: fullWardName,
                              doctorName: wmoDoctorName.trim() || 'Dr. R. Karthikeyan, MBBS, MD',
                              requirementDate: dateStr.replace(/-/g, '/'),
                              category: effectiveIndentCategory,
                              status: 'PENDING_PHARMACIST',
                              workflowStatus: 'PHARMACIST_PENDING',
                              requisitionWorkflowStatus: 'FORWARDED',
                              forwardedToPharmacist: true,
                              chiefPharmacistForwarded: false,
                              taForwardedToSuperintendent: false,
                              supForwardedToJAO: false,
                              jaoApproved: false,
                              itemsIssuedCompleted: false,
                              pharmacistNote: DEFAULT_CP_TNMS_DECLARATION,
                              remarks: DEFAULT_CP_TNMS_DECLARATION,
                              quarterPeriod: `Quarter ${currentAutoQuarterKey.replace('Q', '')}`,
                              tenderOpeningStatus: 'Opened',
                              tenderOpeningDate: '26/10/2026',
                              items: indentCartItems.map((it, i) => ({
                                id: `ti-${Date.now()}-${i}`,
                                batchNo: it.batchNo || `B-${seqNum}-0${i + 1}`,
                                itemName: it.itemName,
                                unit: it.unit,
                                quarter: it.quarter || currentAutoQuarterKey,
                                availableStock: 0,
                                requiredQty: Number(it.requiredQty || 1),
                                issuedQty: Number(it.requiredQty || 1),
                                issueStatus: 'Pending',
                                approvedRate: Number(it.approvedRate || 0),
                                tnmscRate: Number(it.approvedRate || 0),
                                marketRate: Number(it.approvedRate || 0),
                                lowestRate: Number(it.approvedRate || 0),
                                approvedCompany: it.approvedCompany,
                                lowestCompany: it.approvedCompany,
                                remarks: it.remarks || '',
                              })),
                              quotations: [],
                              companyDispatches: {},
                            };
                            const updatedIndentList = [newTender, ...tenders];
                            setTenders(updatedIndentList);
                            setSelectedTenderId(newTender.id);
                            setWmoExpandedRefId(newTender.id);
                            setWmoReqListFilter('INDENT');
                            appendIndentAuditLog(
                              'WMO_FORWARDED_TO_CP',
                              formattedRef,
                              wmoDoctorName.trim() || 'Ward Medical Officer',
                              `Forwarded Indian Preparation Requirement (${indentCartItems.length} items) from Ward "${fullWardName}" to Chief Pharmacist Dashboard.`
                            );
                            // Clear Selected Items table to Blank Page and allocate next Indent Reference Number ONLY now for the next entry
                            setIndentCartItems([]);
                            const nextIndentObj = allocateLockedIndentRef(indentSelectedWard, updatedIndentList);
                            fetch('/api/tenders/etender/requirements', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                requirementId: newTender.id,
                                originalRequirementRefNo: newTender.originalRefNo,
                                wardCode: newTender.wardCode,
                                fullWardName: newTender.fullWardName,
                                wardName: newTender.wardName,
                                doctorName: newTender.doctorName,
                                category: newTender.category,
                                items: newTender.items,
                                chiefPharmacistForwarded: false,
                              }),
                            }).catch(() => {});
                            showToast(`✓ Forwarded to Chief Pharmacist under ${formattedRef}! Next Indent Entry ready (${nextIndentObj.refNo}).`);
                          }}
                          style={{ backgroundColor: '#6d28d9', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.6rem 1.5rem', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', boxShadow: '0 4px 10px rgba(109,40,217,0.3)' }}
                        >
                          <Send size={15} /> Forward to Chief Pharmacist
                        </button>
                      </div>
                    </div>
                  )}

                  {wmoSubTab === 'NEW_REQ' && (
                  <form onSubmit={handleCreateRequirement} style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900', color: '#0f172a' }}>
                          Quotation Side – New Medicine / Equipment Requirement Entry
                        </h3>
                      </div>

                      {/* Center: Upload File: pdf/Image */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <input
                          ref={wmoFileInputRef}
                          type="file"
                          accept=".pdf,image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setWmoUploadedFile(file);
                              showToast(`Uploaded: ${file.name}`);
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => wmoFileInputRef.current?.click()}
                          style={{
                            backgroundColor: '#ffffff',
                            color: '#b91c1c',
                            border: '2px solid #dc2626',
                            borderRadius: '8px',
                            padding: '0.45rem 1rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                          }}
                        >
                          <FileText size={15} /> Upload File: pdf/Image
                        </button>
                        {wmoUploadedFile && (
                          <span style={{ fontSize: '0.76rem', fontWeight: '700', color: '#15803d', backgroundColor: '#dcfce7', padding: '4px 8px', borderRadius: '6px', border: '1px solid #86efac' }}>
                            ✓ {wmoUploadedFile.name}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDownloadLetter()}
                        style={{
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.55rem 1.2rem',
                          fontSize: '0.84rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          boxShadow: '0 2px 6px rgba(29, 78, 216, 0.3)',
                        }}
                      >
                        <Download size={16} /> Download Quotation Letter
                      </button>
                    </div>

                    {/* Category Selection Only (5 Options + Others Custom Typing Box) */}
                    <div style={{ marginBottom: '1rem', maxWidth: '580px' }}>
                      <div style={{ position: 'relative' }}>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px', color: '#0f172a' }}>
                          Category * <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>(Select or Type)</span>
                        </label>
                        <div style={{ display: 'flex', position: 'relative' }}>
                          <select
                            disabled={wmoFormLocked}
                            value={
                              CATEGORY_OPTIONS.includes(wmoCategory)
                                ? wmoCategory
                                : isOthersCategorySelected(wmoCategory) || Boolean(wmoCustomCategory)
                                ? 'Others (மற்றவை)'
                                : CATEGORY_OPTIONS[0]
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              setWmoCategory(val);
                              if (!isOthersCategorySelected(val)) {
                                setWmoCustomCategory('');
                              }
                            }}
                            style={{
                              width: '100%',
                              padding: '0.55rem 0.75rem',
                              borderRadius: '8px',
                              border: '1.5px solid #cbd5e1',
                              boxSizing: 'border-box',
                              fontWeight: '700',
                              fontSize: '0.84rem',
                              color: '#0f172a',
                              backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff',
                              cursor: wmoFormLocked ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {CATEGORY_OPTIONS.map((opt, idx) => (
                              <option key={opt} value={opt}>
                                {idx + 1}. {opt}
                              </option>
                            ))}
                          </select>
                        </div>

                        {isOthersCategorySelected(wmoCategory) && (
                          <div style={{ marginTop: '0.55rem' }}>
                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px', color: '#1e3a8a' }}>
                              Enter Custom Category Name (Others – மற்றவை) *
                            </label>
                            <input
                              type="text"
                              required
                              disabled={wmoFormLocked}
                              placeholder="Type required Category name here..."
                              value={wmoCustomCategory}
                              onChange={(e) => setWmoCustomCategory(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '0.55rem 0.75rem',
                                borderRadius: '8px',
                                border: '1.5px solid #2563eb',
                                boxSizing: 'border-box',
                                fontWeight: '700',
                                fontSize: '0.84rem',
                                color: '#0f172a',
                                backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Mandatory Quarterly Duplicate Tender Item Warning Banner / Modal */}
                    {wmoDuplicateItemWarning && (
                      <div
                        style={{
                          backgroundColor: '#fef2f2',
                          border: '2px solid #dc2626',
                          borderRadius: '10px',
                          padding: '0.9rem 1.1rem',
                          marginBottom: '0.9rem',
                          boxShadow: '0 8px 20px rgba(220, 38, 38, 0.16)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                          <div style={{ fontSize: '0.95rem', fontWeight: '900', color: '#991b1b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>🚫 Duplicate Tender Item – Not Allowed</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setWmoDuplicateItemWarning(null)}
                            style={{
                              backgroundColor: '#fee2e2',
                              color: '#991b1b',
                              border: '1px solid #fca5a5',
                              borderRadius: '6px',
                              padding: '2px 8px',
                              fontSize: '0.75rem',
                              fontWeight: '900',
                              cursor: 'pointer',
                            }}
                          >
                            ✕ Dismiss
                          </button>
                        </div>
                        <div style={{ fontSize: '0.84rem', fontWeight: '800', color: '#7f1d1d', marginTop: '0.45rem', lineHeight: 1.55 }}>
                          இந்தப் பொருள் ஏற்கனவே நடப்பு காலாண்டு டெண்டரில் அங்கீகரிக்கப்பட்டுள்ளது.
                          <br />
                          அடுத்த காலாண்டு தொடங்கும் வரை இந்தப் பொருளை மீண்டும் டெண்டர் தேவைக்காகப் பரிந்துரைக்க முடியாது.
                        </div>
                        <div
                          style={{
                            marginTop: '0.6rem',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                            gap: '0.5rem',
                            backgroundColor: '#ffffff',
                            border: '1px solid #fecaca',
                            borderRadius: '8px',
                            padding: '0.55rem 0.75rem',
                            fontSize: '0.79rem',
                            fontWeight: '800',
                            color: '#0f172a',
                          }}
                        >
                          <div>
                            <span style={{ color: '#64748b' }}>Item: </span>
                            <span style={{ color: '#b91c1c', fontWeight: '900' }}>{wmoDuplicateItemWarning.itemName}</span>
                            <span style={{ color: '#475569', fontSize: '0.72rem', marginLeft: '4px' }}>({wmoDuplicateItemWarning.itemId})</span>
                          </div>
                          <div>
                            <span style={{ color: '#64748b' }}>Current Quarter: </span>
                            <span style={{ color: '#1e3a8a' }}>{wmoDuplicateItemWarning.quarterLabel}</span>
                          </div>
                          <div>
                            <span style={{ color: '#64748b' }}>Restriction Until: </span>
                            <span style={{ color: '#dc2626' }}>{wmoDuplicateItemWarning.restrictionUntil}</span>
                          </div>
                          <div>
                            <span style={{ color: '#64748b' }}>Eligible Again From: </span>
                            <span style={{ color: '#15803d', fontWeight: '900', backgroundColor: '#dcfce7', padding: '1px 6px', borderRadius: '4px' }}>
                              {wmoDuplicateItemWarning.eligibleAgainFrom}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Table for New Requirement Entry */}
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', marginBottom: '0.85rem', backgroundColor: '#fff' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left' }}>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '55px', textAlign: 'center' }}>Sl. No.</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '125px', textAlign: 'center', color: '#b91c1c' }}>Batch No</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>
                            {catKey === 'Medicine Procurement' ? 'Medicine / Item Name *' : 'Equipment / Repair Item Name *'}
                          </th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '100px' }}>Unit</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px' }}>Available Stock</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px' }}>Required Qty *</th>
                          {wmoRows.length > 1 && <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '50px', textAlign: 'center' }}>Del</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {wmoRows.map((r, i) => {
                          const rowBatch = r.batchNo || `B-${nextWardSeq}-${String(i + 1).padStart(2, '0')}`;
                          return (
                            <tr key={i}>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#0f172a', backgroundColor: '#f8fafc' }}>
                                {i + 1}
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="text"
                                  disabled={wmoFormLocked}
                                  value={rowBatch}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].batchNo = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box', fontWeight: '700', color: '#b91c1c', textAlign: 'center', backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1', position: 'relative' }}>
                                {(() => {
                                  // Combine Master Items + Approved Tender Items + Hospital Medicine Master Directory
                                  const masterMedicinePool = [
                                    { itemName: 'Amoxicillin Capsules IP 500mg', unit: 'Box (10×10)', availableStock: 45, tnmscRate: 54.0, marketRate: 68.0 },
                                    { itemName: 'Amoxicillin Capsules IP 500mg (10×10)', unit: 'Box', availableStock: 45, tnmscRate: 52.0, marketRate: 68.0 },
                                    { itemName: 'Albendazole Tablets IP 400mg', unit: 'Box (10×10)', availableStock: 80, tnmscRate: 14.5, marketRate: 20.0 },
                                    { itemName: 'Azithromycin Tablets IP 500mg', unit: 'Box (10×3)', availableStock: 60, tnmscRate: 42.0, marketRate: 58.0 },
                                    { itemName: 'Atorvastatin Tablets IP 10mg', unit: 'Box (10×10)', availableStock: 90, tnmscRate: 18.0, marketRate: 25.0 },
                                    { itemName: 'Paracetamol Tablets IP 500mg', unit: 'Box (10×10)', availableStock: 120, tnmscRate: 19.2, marketRate: 24.0 },
                                    { itemName: 'Paracetamol Tablets IP 500mg (10×10)', unit: 'Box', availableStock: 120, tnmscRate: 18.5, marketRate: 24.0 },
                                    { itemName: 'Pantoprazole Tablets IP 40mg', unit: 'Box (10×10)', availableStock: 110, tnmscRate: 22.0, marketRate: 30.0 },
                                    { itemName: 'Syringe 5ml', unit: 'Pcs', availableStock: 200, tnmscRate: 2.5, marketRate: 4.0 },
                                    { itemName: 'Surgical Gloves (M)', unit: 'Box (100)', availableStock: 25, tnmscRate: 450.0, marketRate: 520.0 },
                                    { itemName: 'ORS Powder Sachet', unit: 'Box (50)', availableStock: 30, tnmscRate: 5.5, marketRate: 8.0 },
                                    { itemName: 'IV Cannula 18G', unit: 'Pcs', availableStock: 60, tnmscRate: 12.3, marketRate: 18.0 },
                                    { itemName: 'IV Cannula 20G', unit: 'Pcs', availableStock: 75, tnmscRate: 12.3, marketRate: 18.0 },
                                    { itemName: 'Normal Saline 100 ml', unit: 'Bottle', availableStock: 75, tnmscRate: 28.5, marketRate: 35.0 },
                                    { itemName: 'Normal Saline 500 ml', unit: 'Bottle', availableStock: 95, tnmscRate: 31.0, marketRate: 40.0 },
                                    { itemName: 'Ringer Lactate 500 ml', unit: 'Bottle', availableStock: 40, tnmscRate: 32.0, marketRate: 42.0 },
                                    { itemName: 'Dextrose 5% (DNS) 500 ml', unit: 'Bottle', availableStock: 50, tnmscRate: 30.0, marketRate: 38.0 },
                                    { itemName: 'Cefotaxime Injection IP 1g', unit: 'Vial', availableStock: 65, tnmscRate: 16.5, marketRate: 24.0 },
                                    { itemName: 'Ceftriaxone Injection IP 1g', unit: 'Vial', availableStock: 70, tnmscRate: 18.0, marketRate: 26.0 },
                                    { itemName: 'Ciprofloxacin Tablets IP 500mg', unit: 'Box (10×10)', availableStock: 85, tnmscRate: 34.0, marketRate: 45.0 },
                                    { itemName: 'Metformin Tablets IP 500mg', unit: 'Box (10×10)', availableStock: 150, tnmscRate: 15.0, marketRate: 22.0 },
                                    { itemName: 'Metronidazole Tablets IP 400mg', unit: 'Box (10×10)', availableStock: 95, tnmscRate: 16.0, marketRate: 22.0 },
                                    { itemName: 'Diclofenac Sodium Injection 75mg', unit: 'Ampoule', availableStock: 110, tnmscRate: 4.5, marketRate: 7.5 },
                                    { itemName: 'Ranitidine Injection IP 50mg/2ml', unit: 'Ampoule', availableStock: 80, tnmscRate: 3.8, marketRate: 6.0 },
                                    { itemName: 'Disposable Mask', unit: 'Box (50)', availableStock: 100, tnmscRate: 65.0, marketRate: 90.0 },
                                    { itemName: 'Gauze Piece', unit: 'Pcs', availableStock: 500, tnmscRate: 3.2, marketRate: 5.0 },
                                    { itemName: 'Cotton Roll 500g', unit: 'Roll', availableStock: 35, tnmscRate: 140.0, marketRate: 180.0 },
                                    { itemName: 'B.P. Apparatus Digital', unit: 'No', availableStock: 5, tnmscRate: 1850.0, marketRate: 2400.0 },
                                    { itemName: 'Oxygen Concentrator', unit: 'No', availableStock: 2, tnmscRate: 32000.0, marketRate: 38000.0 },
                                    { itemName: 'Suction Machine', unit: 'No', availableStock: 3, tnmscRate: 8500.0, marketRate: 11000.0 },
                                    ...approvedCatalogItems.map((ac) => ({
                                      itemName: ac.itemName,
                                      unit: ac.unit,
                                      availableStock: ac.availableStock ?? 50,
                                      tnmscRate: ac.approvedRate || 0,
                                      marketRate: ac.approvedRate || 0,
                                    })),
                                    ...(masterItems || []).map((mi) => ({
                                      itemName: mi.itemName,
                                      unit: mi.unit || 'Box',
                                      availableStock: mi.availableStock ?? 0,
                                      tnmscRate: mi.tnmscRate || 0,
                                      marketRate: mi.marketRate || 0,
                                    })),
                                  ];

                                  // Deduplicate by lowercase itemName
                                  const seenNames = new Set();
                                  const uniqueSuggestCatalog = [];
                                  masterMedicinePool.forEach((mItem) => {
                                    const clean = String(mItem.itemName || '').trim();
                                    if (!clean) return;
                                    const key = clean.toLowerCase();
                                    if (!seenNames.has(key)) {
                                      seenNames.add(key);
                                      uniqueSuggestCatalog.push(mItem);
                                    }
                                  });

                                  const typedQuery = String(r.itemName || '').trim();
                                  const qLower = typedQuery.toLowerCase();

                                  // Prioritize prefix matches (starts with typed letters) followed by substring matches
                                  const prefixMatches = [];
                                  const substringMatches = [];
                                  if (qLower.length > 0) {
                                    uniqueSuggestCatalog.forEach((entry) => {
                                      const nameLow = entry.itemName.toLowerCase();
                                      if (nameLow.startsWith(qLower)) {
                                        prefixMatches.push(entry);
                                      } else if (nameLow.includes(qLower)) {
                                        substringMatches.push(entry);
                                      }
                                    });
                                  }
                                  const matchingSuggestions = [...prefixMatches, ...substringMatches];
                                  const isDropdownOpen = wmoActiveSuggestRowIdx === i && typedQuery.length > 0;

                                  const applySelectedSuggestion = (selItem) => {
                                    const prepCheck = validateQuarterlyPreparationPeriod();
                                    if (!prepCheck.isAllowed) {
                                      setWmoPrepPeriodWarning(prepCheck);
                                      setWmoActiveSuggestRowIdx(null);
                                      showToast(`⚠️ ${prepCheck.statusBadge}: ${prepCheck.messageTa}`);
                                      return;
                                    }
                                    setWmoPrepPeriodWarning(null);
                                    const dupCheck = checkDuplicateApprovedTenderItem(selItem);
                                    if (dupCheck.isDuplicate) {
                                      setWmoDuplicateItemWarning(dupCheck);
                                      const copy = [...wmoRows];
                                      copy[i] = {
                                        ...copy[i],
                                        itemId: '',
                                        itemName: '',
                                      };
                                      setWmoRows(copy);
                                      setWmoActiveSuggestRowIdx(null);
                                      setWmoSuggestHighlightIdx(0);
                                      showToast(
                                        `⚠️ Duplicate Tender Item – Not Allowed: ${dupCheck.itemName} (${dupCheck.itemId}). Eligible Again From: ${dupCheck.eligibleAgainFrom}`
                                      );
                                      return;
                                    }
                                    setWmoDuplicateItemWarning(null);
                                    const copy = [...wmoRows];
                                    copy[i] = {
                                      ...copy[i],
                                      itemId: resolveCanonicalItemId(selItem),
                                      itemName: selItem.itemName,
                                      unit: selItem.unit || copy[i].unit || 'Box',
                                      availableStock: selItem.availableStock !== undefined ? selItem.availableStock : copy[i].availableStock,
                                      // Strictly do NOT auto-populate Rate, Quarter, or Company at Ward Medical Officer Requirement Generation Stage
                                      tnmscRate: 0,
                                      marketRate: 0,
                                      approvedRate: null,
                                      lowestRate: null,
                                      lowestCompany: null,
                                      quarter: '',
                                    };
                                    setWmoRows(copy);
                                    setWmoActiveSuggestRowIdx(null);
                                    setWmoSuggestHighlightIdx(0);
                                  };

                                  const renderHighlightedName = (fullName, queryStr) => {
                                    if (!queryStr) return fullName;
                                    const idxMatch = fullName.toLowerCase().indexOf(queryStr.toLowerCase());
                                    if (idxMatch === -1) return fullName;
                                    const before = fullName.slice(0, idxMatch);
                                    const matchPart = fullName.slice(idxMatch, idxMatch + queryStr.length);
                                    const after = fullName.slice(idxMatch + queryStr.length);
                                    return (
                                      <>
                                        {before}
                                        <span style={{ backgroundColor: '#fef08a', color: '#854d0e', fontWeight: '900', padding: '0 2px', borderRadius: '2px' }}>
                                          {matchPart}
                                        </span>
                                        {after}
                                      </>
                                    );
                                  };

                                  return (
                                    <div style={{ position: 'relative', width: '100%' }}>
                                      <input
                                        type="text"
                                        required
                                        disabled={wmoFormLocked}
                                        autoComplete="off"
                                        placeholder=""
                                        value={r.itemName}
                                        onFocus={() => {
                                          if (String(r.itemName || '').trim().length > 0) {
                                            setWmoActiveSuggestRowIdx(i);
                                            setWmoSuggestHighlightIdx(0);
                                          }
                                        }}
                                        onBlur={() => {
                                          setTimeout(() => {
                                            setWmoActiveSuggestRowIdx((prev) => (prev === i ? null : prev));
                                            const typedVal = String(wmoRows[i]?.itemName || '').trim();
                                            if (typedVal) {
                                              const dupCheck = checkDuplicateApprovedTenderItem({
                                                itemId: wmoRows[i]?.itemId,
                                                itemName: typedVal,
                                              });
                                              if (dupCheck.isDuplicate) {
                                                setWmoDuplicateItemWarning(dupCheck);
                                                setWmoRows((prevRows) => {
                                                  const next = [...prevRows];
                                                  if (next[i]) {
                                                    next[i] = { ...next[i], itemId: '', itemName: '' };
                                                  }
                                                  return next;
                                                });
                                                showToast(
                                                  `⚠️ Duplicate Tender Item – Not Allowed: ${dupCheck.itemName}. Eligible Again From: ${dupCheck.eligibleAgainFrom}`
                                                );
                                              }
                                            }
                                          }, 180);
                                        }}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          const copy = [...wmoRows];
                                          copy[i].itemName = val;
                                          setWmoRows(copy);
                                          if (val.trim().length > 0) {
                                            setWmoActiveSuggestRowIdx(i);
                                            setWmoSuggestHighlightIdx(0);
                                          } else {
                                            setWmoActiveSuggestRowIdx(null);
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if (!isDropdownOpen) return;
                                          if (e.key === 'ArrowDown') {
                                            e.preventDefault();
                                            if (matchingSuggestions.length > 0) {
                                              setWmoSuggestHighlightIdx((prev) => (prev + 1) % matchingSuggestions.length);
                                            }
                                          } else if (e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            if (matchingSuggestions.length > 0) {
                                              setWmoSuggestHighlightIdx((prev) => (prev - 1 + matchingSuggestions.length) % matchingSuggestions.length);
                                            }
                                          } else if (e.key === 'Enter') {
                                            if (matchingSuggestions.length > 0) {
                                              e.preventDefault();
                                              const chosen = matchingSuggestions[wmoSuggestHighlightIdx] || matchingSuggestions[0];
                                              if (chosen) applySelectedSuggestion(chosen);
                                            }
                                          } else if (e.key === 'Escape') {
                                            setWmoActiveSuggestRowIdx(null);
                                          }
                                        }}
                                        style={{
                                          width: '100%',
                                          padding: '6px 8px',
                                          border: isDropdownOpen ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                          borderRadius: '4px',
                                          boxSizing: 'border-box',
                                          fontWeight: '700',
                                          color: '#0f172a',
                                          backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff',
                                        }}
                                      />

                                      {isDropdownOpen && (
                                        <div
                                          style={{
                                            position: 'absolute',
                                            top: '100%',
                                            left: 0,
                                            right: 0,
                                            zIndex: 60,
                                            backgroundColor: '#ffffff',
                                            border: '1.5px solid #2563eb',
                                            borderRadius: '8px',
                                            marginTop: '3px',
                                            maxHeight: '230px',
                                            overflowY: 'auto',
                                            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.18)',
                                          }}
                                        >
                                          {matchingSuggestions.length === 0 ? (
                                            <div
                                              style={{
                                                padding: '0.65rem 0.85rem',
                                                fontSize: '0.8rem',
                                                fontWeight: '800',
                                                color: '#dc2626',
                                                backgroundColor: '#fef2f2',
                                                textAlign: 'center',
                                              }}
                                            >
                                              No matching medicines found
                                            </div>
                                          ) : (
                                            matchingSuggestions.map((sug, sIdx) => {
                                              const isHighlighted = sIdx === wmoSuggestHighlightIdx;
                                              return (
                                                <div
                                                  key={sug.itemName + sIdx}
                                                  onMouseDown={(e) => {
                                                    e.preventDefault();
                                                    applySelectedSuggestion(sug);
                                                  }}
                                                  onTouchStart={() => applySelectedSuggestion(sug)}
                                                  onMouseEnter={() => setWmoSuggestHighlightIdx(sIdx)}
                                                  style={{
                                                    padding: '0.5rem 0.75rem',
                                                    fontSize: '0.81rem',
                                                    fontWeight: '700',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: '0.5rem',
                                                    borderBottom: sIdx < matchingSuggestions.length - 1 ? '1px solid #f1f5f9' : 'none',
                                                    backgroundColor: isHighlighted ? '#eff6ff' : '#ffffff',
                                                    color: isHighlighted ? '#1d4ed8' : '#0f172a',
                                                  }}
                                                >
                                                  <span>{renderHighlightedName(sug.itemName, typedQuery)}</span>
                                                  <span
                                                    style={{
                                                      fontSize: '0.7rem',
                                                      fontWeight: '800',
                                                      color: '#475569',
                                                      backgroundColor: '#f1f5f9',
                                                      padding: '2px 7px',
                                                      borderRadius: '4px',
                                                      whiteSpace: 'nowrap',
                                                    }}
                                                  >
                                                    {sug.unit} | Stock: {sug.availableStock ?? 0}
                                                  </span>
                                                </div>
                                              );
                                            })
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="text"
                                  disabled={wmoFormLocked}
                                  value={r.unit}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].unit = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box', backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="number"
                                  disabled={wmoFormLocked}
                                  value={r.availableStock}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].availableStock = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box', backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="number"
                                  required
                                  disabled={wmoFormLocked}
                                  value={r.requiredQty}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].requiredQty = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box', backgroundColor: wmoFormLocked ? '#e2e8f0' : '#ffffff' }}
                                />
                              </td>
                              {wmoRows.length > 1 && (
                                <td style={{ padding: '6px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                  <button
                                    type="button"
                                    disabled={wmoFormLocked}
                                    onClick={() => setWmoRows(wmoRows.filter((_, idx) => idx !== i))}
                                    style={{ background: wmoFormLocked ? '#e2e8f0' : '#fee2e2', color: wmoFormLocked ? '#94a3b8' : '#dc2626', border: 'none', borderRadius: '4px', padding: '4px 8px', cursor: wmoFormLocked ? 'not-allowed' : 'pointer', fontWeight: '800' }}
                                  >
                                    ✕
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <button
                        type="button"
                        disabled={wmoFormLocked}
                        onClick={() =>
                          setWmoRows([
                            ...wmoRows,
                            {
                              batchNo: `B-${nextWardSeq}-${String(wmoRows.length + 1).padStart(2, '0')}`,
                              itemName: '',
                              unit: catKey === 'Medicine Procurement' ? 'Box' : catKey === 'Pipeline Repair' ? 'Job' : 'No',
                              availableStock: 0,
                              requiredQty: catKey === 'Medicine Procurement' ? 100 : 1,
                              tnmscRate: 0,
                              marketRate: 0,
                            },
                          ])
                        }
                        style={{ backgroundColor: wmoFormLocked ? '#e2e8f0' : '#e0f2fe', color: wmoFormLocked ? '#64748b' : '#0369a1', border: '1px solid #7dd3fc', borderRadius: '8px', padding: '0.5rem 1rem', fontWeight: '700', cursor: wmoFormLocked ? 'not-allowed' : 'pointer' }}
                      >
                        + Add Item Row
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={handleNewWmoEntry}
                          style={{
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.6rem 1.25rem',
                            fontSize: '0.88rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3)',
                          }}
                        >
                          <Plus size={16} /> New Entry
                        </button>

                        <button
                          type="submit"
                          disabled={wmoFormLocked}
                          style={{
                            backgroundColor: wmoFormLocked ? '#94a3b8' : '#15803d',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.6rem 1.6rem',
                            fontSize: '0.9rem',
                            fontWeight: '800',
                            cursor: wmoFormLocked ? 'not-allowed' : 'pointer',
                            boxShadow: '0 2px 6px rgba(21, 128, 61, 0.3)',
                          }}
                        >
                          {wmoFormLocked ? '🔒 Saved & Locked' : 'Save'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleForwardWmoToPharmacist()}
                          style={{
                            backgroundColor: '#d97706',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.6rem 1.35rem',
                            fontSize: '0.88rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            boxShadow: '0 2px 6px rgba(217, 119, 6, 0.35)',
                          }}
                        >
                          Forward to Chief Pharmacist <ArrowRight size={16} />
                        </button>
                      </div>
                    </div>
                  </form>
                  )}

                  {/* Section 3: Registered Requirement Reference Numbers Table with Filter (Quotation Default / Indent / All) */}
                  {(() => {
                    const filteredRegisteredRequisitions = allNonDeletedTenders.filter((tItem) => {
                      const isInd = isIndentRecord(tItem);
                      if (wmoReqListFilter === 'QUOTATION') return !isInd;
                      if (wmoReqListFilter === 'INDENT') return isInd;
                      return true;
                    });
                    const countQuotation = allNonDeletedTenders.filter((t) => !isIndentRecord(t)).length;
                    const countIndent = allNonDeletedTenders.filter((t) => isIndentRecord(t)).length;

                    return (
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '900', color: '#0f172a' }}>
                              Registered Requirement Reference Numbers (Click Reference Number to Open Requirement List)
                            </h4>
                            <div style={{ fontSize: '0.76rem', fontWeight: '700', color: '#475569', marginTop: '2px' }}>
                              Showing:{' '}
                              <strong style={{ color: '#1d4ed8' }}>
                                {wmoReqListFilter === 'QUOTATION'
                                  ? 'Quotation Reference Numbers Only (Default)'
                                  : wmoReqListFilter === 'INDENT'
                                  ? 'Indent Reference Numbers Only'
                                  : 'All Reference Numbers (Quotation + Indent)'}
                              </strong>
                            </div>
                          </div>

                          {/* Filter Options: Quotation (Default), Indent, All */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#334155' }}>Filter:</span>
                            {[
                              { key: 'QUOTATION', label: `Quotation (${countQuotation})` },
                              { key: 'INDENT', label: `Indent (${countIndent})` },
                              { key: 'ALL', label: `All (${allNonDeletedTenders.length})` },
                            ].map((fOpt) => {
                              const active = wmoReqListFilter === fOpt.key;
                              return (
                                <button
                                  key={fOpt.key}
                                  type="button"
                                  onClick={() => setWmoReqListFilter(fOpt.key)}
                                  style={{
                                    backgroundColor: active ? '#1d4ed8' : '#f1f5f9',
                                    color: active ? '#ffffff' : '#0f172a',
                                    border: `1.5px solid ${active ? '#1d4ed8' : '#cbd5e1'}`,
                                    borderRadius: '8px',
                                    padding: '5px 12px',
                                    fontSize: '0.78rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {fOpt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#0b3558', color: '#ffffff', textAlign: 'left' }}>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', width: '60px', textAlign: 'center' }}>Sl. No.</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Reference Number</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', textAlign: 'center' }}>Type</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', textAlign: 'center' }}>Ward Name</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', textAlign: 'center' }}>Date</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', textAlign: 'center' }}>No. of Items</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', textAlign: 'center' }}>Status</th>
                                <th style={{ padding: '8px 10px', border: '1px solid #334155', textAlign: 'center', width: '210px' }}>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredRegisteredRequisitions.length === 0 ? (
                                <tr>
                                  <td colSpan={8} style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontWeight: '700' }}>
                                    No {wmoReqListFilter === 'QUOTATION' ? 'Quotation' : wmoReqListFilter === 'INDENT' ? 'Indent' : ''} records found.
                                  </td>
                                </tr>
                              ) : (
                                filteredRegisteredRequisitions.map((tItem, idx) => {
                                  const isExpanded = wmoExpandedRefId === tItem.id;
                                  const isInd = isIndentRecord(tItem);
                                  const refText = (tItem.originalRefNo || tItem.tenderFileNo || '').replace(/\s+Dated:/, ' Dated:');
                                  const itemLetter = getOfficialLetterDetails(tItem.category, tItem.items);
                                  const stageRank = getCentralWorkflowStage(tItem);
                                  const isCompleted = Boolean(tItem.itemsIssuedCompleted) || tItem.requisitionWorkflowStatus === 'COMPLETED' || tItem.status === 'COMPLETED';
                                  const isWmoAutoLocked = stageRank >= 2 || isCompleted;
                                  const wardFullDisplay = resolveFullWardName(tItem.fullWardName || tItem.wardName, tItem.wardCode);
                                  const dateFormatted = tItem.requisitionDate || toDashFormat(tItem.requirementDate);
                                  const itemsCountVal = (tItem.items || []).length;
                                  const statusBadgeLabel = isCompleted
                                    ? 'Completed'
                                    : stageRank >= 6
                                    ? 'JAO Approved'
                                    : stageRank >= 2
                                    ? 'Forwarded to Chief Pharmacist'
                                    : 'Draft';

                                  return (
                                    <React.Fragment key={tItem.id}>
                                      <tr
                                        style={{
                                          backgroundColor: isCompleted ? '#f0fdf4' : isExpanded ? '#eff6ff' : idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                                          cursor: 'pointer',
                                        }}
                                        onClick={() => setWmoExpandedRefId(isExpanded ? null : tItem.id)}
                                      >
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{idx + 1}</td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', fontWeight: '900', color: '#166534', whiteSpace: 'nowrap' }}>
                                          <span style={{ textDecoration: 'underline', cursor: 'pointer' }}>{refText}</span>
                                        </td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              padding: '2px 9px',
                                              borderRadius: '999px',
                                              fontSize: '0.72rem',
                                              fontWeight: '900',
                                              backgroundColor: isInd ? '#dcfce7' : '#fef3c7',
                                              color: isInd ? '#14532d' : '#92400e',
                                              border: isInd ? '1px solid #86efac' : '1px solid #fcd34d',
                                            }}
                                          >
                                            {isInd ? 'Indent' : 'Quotation'}
                                          </span>
                                        </td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                                          {wardFullDisplay}
                                        </td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                          {dateFormatted}
                                        </td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#1e3a8a' }}>
                                          {itemsCountVal}
                                        </td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              padding: '3px 10px',
                                              borderRadius: '999px',
                                              fontSize: '0.74rem',
                                              fontWeight: '900',
                                              backgroundColor: isCompleted ? '#dcfce7' : isWmoAutoLocked ? '#fef3c7' : '#e0f2fe',
                                              color: isCompleted ? '#166534' : isWmoAutoLocked ? '#92400e' : '#0369a1',
                                              border: isCompleted ? '1px solid #86efac' : isWmoAutoLocked ? '1px solid #fcd34d' : '1px solid #7dd3fc',
                                            }}
                                          >
                                            {isCompleted ? '✓ Completed' : statusBadgeLabel}
                                          </span>
                                        </td>
                                        <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                            <button
                                              type="button"
                                              onClick={() => setWmoExpandedRefId(isExpanded ? null : tItem.id)}
                                              style={{
                                                backgroundColor: '#1d4ed8',
                                                color: '#fff',
                                                border: 'none',
                                                borderRadius: '6px',
                                                padding: '5px 10px',
                                                fontSize: '0.75rem',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                              }}
                                            >
                                              {isExpanded ? '▲ Hide Details' : 'View Details'}
                                            </button>
                                            {!isWmoAutoLocked && (
                                              <button
                                                type="button"
                                                onClick={() => handleForwardWmoToPharmacist(tItem.id)}
                                                style={{
                                                  backgroundColor: '#d97706',
                                                  color: '#fff',
                                                  border: 'none',
                                                  borderRadius: '6px',
                                                  padding: '5px 10px',
                                                  fontSize: '0.74rem',
                                                  fontWeight: '800',
                                                  cursor: 'pointer',
                                                }}
                                              >
                                                Forward →
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>

                                      {isExpanded && (
                                        <tr>
                                          <td colSpan={8} style={{ padding: '1rem', backgroundColor: isWmoAutoLocked ? '#f8fafc' : '#ffffff', border: '2px solid #16a34a' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                              <div style={{ fontSize: '0.86rem', fontWeight: '900', color: '#0f172a' }}>
                                                Requirement Item Details for <span style={{ color: '#166534' }}>{refText}</span> — Ward: <strong>{wardFullDisplay}</strong> — Doctor: <strong>{tItem.doctorName || 'Duty Medical Officer'}</strong>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (isInd) {
                                                    handleDownloadIndentLocalPurchaseLetter(tItem.items, tItem);
                                                  } else {
                                                    handleDownloadLetter(tItem);
                                                  }
                                                }}
                                                style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                              >
                                                <Download size={14} /> Download / Print Official {isInd ? 'Indent' : 'Quotation'} Letter
                                              </button>
                                            </div>

                                            {(() => {
                                              const isQuotationRateApproved =
                                                !isInd &&
                                                (Boolean(tItem.jaoApproved) ||
                                                  ['APPROVED', 'PO_GENERATED', 'COMPLETED'].includes(String(tItem.status || '').toUpperCase()));
                                              const reqTypeDisplay = isInd
                                                ? 'Indent Preparation (Local Purchase)'
                                                : tItem.category || 'Quotation Requirement';

                                              if (!isInd && !isQuotationRateApproved) {
                                                // Ward Medical Officer Requirement Generation Stage:
                                                // Display ONLY Requirement fields (Sl.No, Batch No, Item Name, Unit, Required Qty, Requirement Date, Requirement Type, Status).
                                                // Strictly DO NOT display or auto-populate Approved Rate, Quarter, or Company Name.
                                                return (
                                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', marginBottom: '0.65rem', backgroundColor: '#ffffff' }}>
                                                    <thead>
                                                      <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left', color: '#0f172a' }}>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '55px' }}>Sl.No.</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '115px', color: '#b91c1c' }}>Batch No</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Unit</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Required Qty</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Requirement Date</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Requirement Type</th>
                                                        <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Status</th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {(tItem.items || []).map((it, iIdx) => {
                                                        const itemIssued = isCompleted || it.issueStatus === 'Issued';
                                                        const rowBatchDisplay =
                                                          it.batchNo || `B-${tItem.refCode || '001'}-${String(iIdx + 1).padStart(2, '0')}`;
                                                        return (
                                                          <tr key={it.id || iIdx}>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                              {iIdx + 1}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#b91c1c', whiteSpace: 'nowrap' }}>
                                                              {rowBatchDisplay}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                                              {it.itemName}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                              {it.unit}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                              {it.requiredQty}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                                              {dateFormatted}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', color: '#1e3a8a', whiteSpace: 'nowrap' }}>
                                                              {reqTypeDisplay}
                                                            </td>
                                                            <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: itemIssued ? '#166534' : isWmoAutoLocked ? '#b45309' : '#0369a1', whiteSpace: 'nowrap' }}>
                                                              {itemIssued ? '✓ Issued (Completed)' : statusBadgeLabel}
                                                            </td>
                                                          </tr>
                                                        );
                                                      })}
                                                    </tbody>
                                                  </table>
                                                );
                                              }

                                              return (
                                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', marginBottom: '0.65rem', backgroundColor: '#ffffff' }}>
                                                  <thead>
                                                    <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left', color: '#0f172a' }}>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '55px' }}>Sl.No.</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Unit</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Quarter</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Company</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Required Qty</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Approved Rate</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Issued Qty</th>
                                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Status</th>
                                                    </tr>
                                                  </thead>
                                                  <tbody>
                                                    {(tItem.items || []).map((it, iIdx) => {
                                                      const itemIssued = isCompleted || it.issueStatus === 'Issued';
                                                      const actualQuarter = it.quarter || tItem.quarterPeriod || '—';
                                                      const actualCompany = it.approvedCompany || it.lowestCompany || '—';
                                                      const actualRateNum = Number(it.approvedRate ?? it.lowestRate ?? 0);
                                                      return (
                                                        <tr key={it.id || iIdx}>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap' }}>{iIdx + 1}</td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700', whiteSpace: 'nowrap' }}>{it.itemName}</td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', whiteSpace: 'nowrap' }}>{it.unit}</td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap' }}>{actualQuarter}</td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#1e3a8a', whiteSpace: 'nowrap' }}>{actualCompany}</td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', whiteSpace: 'nowrap' }}>{it.requiredQty}</td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                            {actualRateNum > 0 ? `₹${actualRateNum.toFixed(2)}` : '—'}
                                                          </td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: itemIssued ? '#166534' : '#64748b', whiteSpace: 'nowrap' }}>
                                                            {itemIssued ? (it.issuedQty ?? it.requiredQty) : (it.issuedQty ?? '—')}
                                                          </td>
                                                          <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: itemIssued ? '#166534' : isWmoAutoLocked ? '#b45309' : '#0369a1', whiteSpace: 'nowrap' }}>
                                                            {itemIssued ? '✓ Issued (Completed)' : statusBadgeLabel}
                                                          </td>
                                                        </tr>
                                                      );
                                                    })}
                                                  </tbody>
                                                </table>
                                              );
                                            })()}

                                            <div style={{ fontSize: '0.8rem', color: '#334155', backgroundColor: '#f8fafc', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                                              <strong>பொருள்:</strong> {itemLetter.subject}
                                            </div>
                                          </td>
                                        </tr>
                                      )}
                                    </React.Fragment>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            {/* 3. VENDOR PORTAL VIEW (COMPANY 1 TO N) – CONFIDENTIAL QUOTATION SUBMISSION & REGISTERED EMAIL OTP INBOX */}
            {activeView === 'VENDOR_PORTAL' && (() => {
              const vendorTender =
                forwardedTendersList.find((t) => t.id === selectedTenderId) ||
                forwardedTendersList[0] ||
                activeTender;
              const vendorMappedCompanies = getMappedCompaniesForTender(vendorTender);
              const targetComp =
                (selectedCompanyForPortal && vendorMappedCompanies.find((c) => c.id === selectedCompanyForPortal.id)) ||
                vendorMappedCompanies[0] ||
                null;
              const activeQuarterKey = vendorSelectedQuarter || vendorTender?.quarterPeriod || 'Quarter 4';
              const quarterQuotes = vendorTender ? getQuarterQuotations(vendorTender, activeQuarterKey) : [];
              const compQuote = quarterQuotes.find((q) => q.companyId === targetComp?.id);
              const vaultEntry = vendorTender && targetComp
                ? readVaultEntry(vendorTender.id, activeQuarterKey, targetComp.id)
                : null;
              const isSubmittedForQuarter =
                Boolean(compQuote && (compQuote.quotationReceivedStatus === 'Received' || compQuote.isSubmitted));

              return (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2.2fr', gap: '1.25rem' }}>
                  <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', backgroundColor: '#f8fafc' }}>
                    <h4 style={{ marginTop: 0, color: '#0b3558' }}>
                      Linked Companies for {vendorTender ? (vendorTender.originalRefNo || vendorTender.tenderFileNo) : 'Selected Ref.No'} ({vendorMappedCompanies.length})
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {vendorMappedCompanies.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setSelectedCompanyForPortal(c);
                            setVendorRates({});
                          }}
                          style={{
                            padding: '0.6rem 0.75rem',
                            borderRadius: '8px',
                            border: targetComp?.id === c.id ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                            backgroundColor: targetComp?.id === c.id ? '#eff6ff' : '#fff',
                            textAlign: 'left',
                            cursor: 'pointer',
                            fontWeight: '700',
                            fontSize: '0.82rem',
                          }}
                        >
                          <div>{c.name}</div>
                          <div style={{ fontSize: '0.73rem', color: '#1d4ed8', fontWeight: '600' }}>{c.email}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem', backgroundColor: '#ffffff' }}>
                    {!vendorTender ? (
                      <div style={{ padding: '1rem', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', color: '#92400e', fontWeight: '700' }}>
                        No forwarded tender requirements are currently open for quotation submission.
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
                          <div>
                            <h3 style={{ margin: 0, color: '#0b3558' }}>
                              Designated Quotation Submission Portal – {targetComp?.name}
                            </h3>
                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#475569' }}>
                              Registered Email ID: <strong style={{ color: '#1d4ed8' }}>{targetComp?.email}</strong>
                            </p>
                          </div>
                          <span
                            style={{
                              backgroundColor: '#fef2f2',
                              color: '#991b1b',
                              border: '1px solid #fecaca',
                              padding: '4px 10px',
                              borderRadius: '6px',
                              fontSize: '0.74rem',
                              fontWeight: '800',
                            }}
                          >
                            🔒 Rate Confidentiality Active (Hidden Until OTP Verification)
                          </span>
                        </div>

                        {/* Select Forwarded Tender & Quarter Period */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.85rem', marginBottom: '1rem', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                          <div>
                            <label style={{ fontSize: '0.76rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                              Select Forwarded Tender Requirement:
                            </label>
                            <select
                              value={vendorTender.id}
                              onChange={(e) => setSelectedTenderId(e.target.value)}
                              style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: '800', fontSize: '0.8rem' }}
                            >
                              {forwardedTendersList.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.tenderFileNo} – {t.wardName}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label style={{ fontSize: '0.76rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                              Select Quarter Period:
                            </label>
                            <select
                              value={activeQuarterKey}
                              onChange={(e) => setVendorSelectedQuarter(e.target.value)}
                              style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1.5px solid #1d4ed8', fontWeight: '800', fontSize: '0.8rem', backgroundColor: '#eff6ff', color: '#1e3a8a' }}
                            >
                              {QUARTER_PERIOD_OPTIONS.map((opt) => (
                                <option key={opt.quarter} value={opt.quarter}>
                                  {opt.quarter} — {opt.displayName}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', marginBottom: '1rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item</th>
                              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Req Qty</th>
                              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Confidential Unit Rate (₹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {vendorTender.items.map((it) => (
                              <tr key={it.id}>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{it.itemName}</td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1' }}>{it.requiredQty} {it.unit}</td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1' }}>
                                  <input
                                    type="number"
                                    step="0.01"
                                    placeholder={vaultEntry?.rates?.[it.id] ? `Sealed (₹${vaultEntry.rates[it.id]})` : 'Enter confidential rate'}
                                    value={vendorRates[it.id] || ''}
                                    onChange={(e) => setVendorRates({ ...vendorRates, [it.id]: e.target.value })}
                                    style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', width: '165px', fontWeight: '700' }}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem' }}>
                          <button
                            type="button"
                            onClick={() => handleVendorSubmitConfidentialQuotation(targetComp, activeQuarterKey)}
                            style={{ backgroundColor: '#d97706', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.65rem 1.3rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Lock size={15} /> Submit Confidential Quotation ({activeQuarterKey})
                          </button>

                          <span style={{ fontSize: '0.78rem', fontWeight: '700', color: isSubmittedForQuarter ? '#15803d' : '#64748b' }}>
                            Quotation Status ({activeQuarterKey}):{' '}
                            <strong>{isSubmittedForQuarter ? '✓ Received (Rate Sealed in Vault)' : 'Not Received'}</strong>
                          </span>
                        </div>

                        {/* Company's Own Registered Email Inbox (Displays the OTP sent ONLY to this company's email address) */}
                        <div style={{ backgroundColor: '#eff6ff', border: '1.5px solid #93c5fd', borderRadius: '10px', padding: '0.9rem 1rem' }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: '900', color: '#1e3a8a', marginBottom: '0.4rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                            <span>📧 Company Registered Email Inbox ({targetComp?.email})</span>
                            <span style={{ fontSize: '0.73rem', color: '#475569' }}>
                              Period: {activeQuarterKey} ({getQuarterDisplayName(activeQuarterKey)})
                            </span>
                          </div>
                          {isSubmittedForQuarter && vaultEntry?.otp ? (
                            <div style={{ fontSize: '0.79rem', color: '#0f172a', lineHeight: 1.5 }}>
                              <div>
                                <strong>Subject:</strong> [CONFIDENTIAL OTP] Quotation Rate Opening Key – {vendorTender.tenderFileNo} ({activeQuarterKey})
                              </div>
                              <div style={{ marginTop: '4px' }}>
                                Your quotation rate is encrypted and hidden from the Tender Assistant Dashboard. Provide this Company-Specific One-Time Password (OTP) to the authorised Tender Assistant on the Tender Opening Date (<strong>{vendorTender.tenderOpeningDate}</strong>):
                              </div>
                              <div style={{ marginTop: '6px', display: 'inline-flex', alignItems: 'center', gap: '10px', backgroundColor: '#ffffff', border: '1.5px dashed #1d4ed8', padding: '4px 12px', borderRadius: '6px' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#475569' }}>Company-Specific OTP:</span>
                                <strong style={{ fontSize: '1rem', letterSpacing: '0.12em', color: '#1e3a8a' }}>{vaultEntry.otp}</strong>
                                {vaultEntry.resendCount > 0 && (
                                  <span style={{ fontSize: '0.7rem', color: '#b45309', fontWeight: '800' }}>
                                    (Same OTP Retained — Resent {vaultEntry.resendCount}×)
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                              No OTP generated yet for {activeQuarterKey}. Submit your quotation above to trigger automatic company-specific OTP generation to {targetComp?.email}.
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 4. TENDER ASSISTANT DASHBOARD (04–06) – FULL SPECIFICATION IMPLEMENTATION */}
            {activeView === 'TENDER_ASST' && !activeTender && (
              <div
                style={{
                  backgroundColor: '#fffbeb',
                  border: '2px solid #f59e0b',
                  borderRadius: '12px',
                  padding: '1.5rem',
                  color: '#92400e',
                }}
              >
                <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem', fontWeight: '900' }}>
                  🔒 Workflow Dependency Active: Awaiting Forwarding from Chief Pharmacist Dashboard
                </h3>
                <p style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: '#78350f', lineHeight: 1.5 }}>
                  In accordance with hospital tender security rules, a tender requirement must not appear as an active, actionable record in the Tender Assistant Dashboard until it has been verified and forwarded by the Chief Pharmacist Dashboard.
                </p>
                <div style={{ backgroundColor: '#ffffff', border: '1px solid #fcd34d', borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.82rem', fontWeight: '800', color: '#0f172a' }}>
                  Required Workflow: Ward Medical Officer Requirement → Chief Pharmacist Dashboard → Chief Pharmacist Verification and Recommendation → Forward to Tender Assistant → Tender Assistant Dashboard → Quotation Call
                </div>
              </div>
            )}

            {activeView === 'TENDER_ASST' && activeTender && (() => {
              // ── DEDICATED INDENT LETTER PREPARATION PAGE (WHEN AN INDENT REFERENCE NUMBER IS SELECTED) ──
              // Hides all 11 Quotation sections (Overall Tender Status, Tender Period Quarter Selection, Quotation & Email,
              // Approved Rate List, Forward to Superintendent, Letter Type Dropdown, Tender Date Entry & Synchronisation,
              // Quotation Submission Last Date, Tender Open Date, Tender Quotation Quarter, Comparative Statement)
              if (isIndentRecord(activeTender)) {
                const rawRefStr = (activeTender.indentRefNo || activeTender.originalRefNo || activeTender.tenderFileNo || 'R.No:001/INDENT/2026').split(/\s+Dated:/i)[0];
                const wardDisplayStr = resolveFullWardName(activeTender.fullWardName || activeTender.wardName, activeTender.wardCode);
                const rawIndentDate = activeTender.requisitionDate || toDashFormat(activeTender.requirementDate) || getBritishDateNow();
                const slashIndentDate = String(rawIndentDate).replace(/-/g, '/');
                const dedupedIndentItems = getDeduplicatedIndentItems(activeTender);
                const indentCompanyGroups = getIndentCompanyWiseGroups(activeTender);
                const isLetterViewOpen = Boolean(
                  taIndentSendCompanyOpen || activeTender.indentForwardedToSendCompany || activeTender.indentEmailsDispatched
                );
                const selectedCompanyGroup =
                  taIndentSelectedCompanyTab === 'ALL'
                    ? null
                    : indentCompanyGroups.find((cg) => cg.companyName === taIndentSelectedCompanyTab) || null;
                const displayedCompanyGroups = selectedCompanyGroup ? [selectedCompanyGroup] : indentCompanyGroups;
                const dispatchLogsForRef = indentEmailDispatchLogs.filter(
                  (l) => l.tenderId === activeTender.id || l.refNo === rawRefStr || l.refNo === (activeTender.indentRefNo || activeTender.originalRefNo)
                );

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', maxWidth: '1220px', margin: '0 auto' }}>
                    {/* Reference Number Selection Bar (Allows switching between INDENT and QUOTATION Reference Numbers) */}
                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '1.5px solid #f59e0b',
                        borderRadius: '10px',
                        padding: '0.85rem 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <label style={{ fontSize: '0.9rem', fontWeight: '900', color: '#0f2942', whiteSpace: 'nowrap' }}>
                        Select Requirement Reference Number <span style={{ color: '#dc2626' }}>*</span> :
                      </label>
                      <select
                        value={activeTender.id}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          setSelectedTenderId(e.target.value);
                          setTaIndentSelectedCompanyTab('ALL');
                        }}
                        style={{
                          flex: 1,
                          minWidth: '280px',
                          padding: '0.55rem 0.85rem',
                          borderRadius: '8px',
                          border: '2px solid #16a34a',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontWeight: '800',
                          fontSize: '0.86rem',
                        }}
                      >
                        <option value="">Select Reference Number</option>
                        {activeTendersList.map((t) => {
                          const rLabel = (t.indentRefNo || t.originalRefNo || t.tenderFileNo || '').split(/\s+Dated:/i)[0];
                          const dLabel = t.requisitionDate || toDashFormat(t.requirementDate);
                          const isInd = isIndentRecord(t);
                          return (
                            <option key={t.id} value={t.id}>
                              {`${rLabel} — [${isInd ? 'INDENT' : 'QUOTATION'}] Ward: ${resolveFullWardName(t.fullWardName || t.wardName, t.wardCode)} | Date: ${dLabel} | Items: ${(t.items || []).filter((i) => !i.removedByPharmacist).length}`}
                            </option>
                          );
                        })}
                      </select>
                      <span
                        style={{
                          backgroundColor: '#dcfce7',
                          color: '#14532d',
                          border: '1.5px solid #16a34a',
                          borderRadius: '999px',
                          padding: '4px 12px',
                          fontSize: '0.76rem',
                          fontWeight: '900',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ✓ INDENT MODE ACTIVE
                      </span>
                    </div>

                    {/* MAIN DEDICATED INDENT LETTER PREPARATION CARD (COMPONENTS 1 TO 14) */}
                    <div
                      style={{
                        backgroundColor: '#ffffff',
                        border: '2px solid #0b3558',
                        borderRadius: '14px',
                        overflow: 'hidden',
                        boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
                      }}
                    >
                      {/* 1. Page Heading: INDENT LETTER PREPARATION */}
                      <div
                        style={{
                          background: 'linear-gradient(90deg, #0b3558 0%, #1e3a8a 100%)',
                          color: '#ffffff',
                          padding: '1rem 1.35rem',
                          textAlign: 'center',
                          borderBottom: '2px solid #1d4ed8',
                        }}
                      >
                        <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', letterSpacing: '0.04em' }}>
                          INDENT LETTER PREPARATION
                        </h2>
                        <div style={{ fontSize: '0.8rem', color: '#bfdbfe', fontWeight: '700', marginTop: '3px' }}>
                          Government Hospital, Vridhachalam — Approved Rate Local Purchase Indent Workflow
                        </div>
                      </div>

                      <div style={{ padding: '1.25rem 1.4rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                        {/* 2. Reference Number (Auto Display) & 3. Ward Name & Indent Date (Auto Display) */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                            gap: '0.9rem',
                            backgroundColor: '#f0fdf4',
                            border: '1.5px solid #16a34a',
                            borderRadius: '10px',
                            padding: '0.9rem 1.15rem',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>
                              Reference Number (Auto Display)
                            </div>
                            <div style={{ fontSize: '1.02rem', fontWeight: '900', color: '#0b3558', marginTop: '2px' }}>
                              {rawRefStr}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>
                              Ward Name (Auto Display)
                            </div>
                            <div style={{ fontSize: '1.02rem', fontWeight: '900', color: '#0f172a', marginTop: '2px' }}>
                              {wardDisplayStr}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>
                              Indent Date (Auto Display)
                            </div>
                            <div style={{ fontSize: '1.02rem', fontWeight: '900', color: '#14532d', marginTop: '2px' }}>
                              {slashIndentDate}
                            </div>
                          </div>
                        </div>

                        {/* 4. Requirement Table – Original Table Only (Sl.No | Name of Items | Quantity | Unit | Rate | Approved Rate | Name of the Company) */}
                        <div style={{ border: '1.5px solid #cbd5e1', borderRadius: '10px', overflow: 'hidden' }}>
                          <div
                            style={{
                              backgroundColor: '#f1f5f9',
                              padding: '0.65rem 1rem',
                              fontWeight: '900',
                              fontSize: '0.88rem',
                              color: '#0b3558',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '0.5rem',
                              borderBottom: '1px solid #cbd5e1',
                            }}
                          >
                            <span>📋 Requirement Table (Forwarded by Ward Medical Officer via Chief Pharmacist)</span>
                            <span style={{ fontSize: '0.78rem', color: '#15803d', fontWeight: '800' }}>
                              Total Items: {dedupedIndentItems.length} | Companies: {indentCompanyGroups.length}
                            </span>
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                              <thead>
                                <tr style={{ backgroundColor: '#dbeafe', color: '#0b3558' }}>
                                  <th style={{ padding: '8px 10px', border: '1px solid #94a3b8', width: '60px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                    Sl.No
                                  </th>
                                  <th style={{ padding: '8px 12px', border: '1px solid #94a3b8', textAlign: 'left', whiteSpace: 'nowrap' }}>
                                    Name of Items
                                  </th>
                                  <th style={{ padding: '8px 10px', border: '1px solid #94a3b8', width: '100px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                    Quantity
                                  </th>
                                  <th style={{ padding: '8px 10px', border: '1px solid #94a3b8', width: '90px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                    Unit
                                  </th>
                                  <th style={{ padding: '8px 10px', border: '1px solid #94a3b8', width: '120px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                    Rate
                                  </th>
                                  <th style={{ padding: '8px 10px', border: '1px solid #94a3b8', width: '135px', textAlign: 'right', backgroundColor: '#dcfce7', color: '#14532d', whiteSpace: 'nowrap' }}>
                                    Approved Rate
                                  </th>
                                  <th style={{ padding: '8px 12px', border: '1px solid #94a3b8', textAlign: 'left', backgroundColor: '#eff6ff', color: '#1e3a8a', whiteSpace: 'nowrap' }}>
                                    Name of the Company
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {dedupedIndentItems.map((it, idx) => (
                                  <tr key={it.id || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                      {idx + 1}
                                    </td>
                                    <td style={{ padding: '7px 12px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                                      {it.itemName}
                                    </td>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '900', color: '#0f172a', whiteSpace: 'nowrap' }}>
                                      {it.requiredQty}
                                    </td>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                      {it.unit}
                                    </td>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700', color: '#334155', whiteSpace: 'nowrap' }}>
                                      ₹{Number(it.rate || it.approvedRate || 0).toFixed(2)}
                                    </td>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#14532d', backgroundColor: '#f0fdf4', whiteSpace: 'nowrap' }}>
                                      ₹{Number(it.approvedRate || 0).toFixed(2)}
                                    </td>
                                    <td style={{ padding: '7px 12px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff', whiteSpace: 'nowrap' }}>
                                      {it.companyName}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* 5. Single Primary Button: INDENT LETTER VIEW */}
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '0.25rem 0' }}>
                          <button
                            type="button"
                            onClick={() => {
                              const nextState = !isLetterViewOpen;
                              setTaIndentSendCompanyOpen(nextState);
                              if (nextState && !activeTender.indentForwardedToSendCompany) {
                                updateActiveTender({ indentForwardedToSendCompany: true });
                              }
                            }}
                            style={{
                              backgroundColor: '#1d4ed8',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '10px',
                              padding: '0.75rem 2.2rem',
                              fontSize: '0.96rem',
                              fontWeight: '900',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.6rem',
                              boxShadow: '0 4px 12px rgba(29, 78, 216, 0.3)',
                              letterSpacing: '0.03em',
                            }}
                          >
                            <FileText size={18} /> INDENT LETTER VIEW ({indentCompanyGroups.length} Company Letters)
                          </button>
                        </div>

                        {/* When INDENT LETTER VIEW is clicked / active: Show Components 6 to 14 */}
                        {isLetterViewOpen && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            {/* 6. Company-Wise Letter Preview (PROCEEDINGS / OFFICIAL COMMUNICATION) */}
                            <div style={{ border: '2px solid #1e3a8a', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#f8fafc' }}>
                              <div
                                style={{
                                  backgroundColor: '#0b3558',
                                  color: '#ffffff',
                                  padding: '0.7rem 1.1rem',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: '0.6rem',
                                }}
                              >
                                <div style={{ fontWeight: '900', fontSize: '0.9rem' }}>
                                  📄 Company-Wise Indent Letter Preview (Separate Official Letter per Company)
                                </div>
                                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    onClick={() => setTaIndentSelectedCompanyTab('ALL')}
                                    style={{
                                      backgroundColor: taIndentSelectedCompanyTab === 'ALL' ? '#16a34a' : '#1e3a8a',
                                      color: '#ffffff',
                                      border: '1px solid #93c5fd',
                                      borderRadius: '6px',
                                      padding: '4px 11px',
                                      fontSize: '0.76rem',
                                      fontWeight: '800',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    All Companies ({indentCompanyGroups.length})
                                  </button>
                                  {indentCompanyGroups.map((cg, idx) => (
                                    <button
                                      key={cg.companyName}
                                      type="button"
                                      onClick={() => setTaIndentSelectedCompanyTab(cg.companyName)}
                                      style={{
                                        backgroundColor: taIndentSelectedCompanyTab === cg.companyName ? '#16a34a' : '#1e3a8a',
                                        color: '#ffffff',
                                        border: '1px solid #93c5fd',
                                        borderRadius: '6px',
                                        padding: '4px 11px',
                                        fontSize: '0.76rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {idx + 1}. {cg.companyName} ({cg.items.length})
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Official Letter Cards for Each Company */}
                              <div style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {displayedCompanyGroups.map((cg) => (
                                  <div
                                    key={cg.companyName}
                                    style={{
                                      maxWidth: '820px',
                                      width: '100%',
                                      margin: '0 auto',
                                      backgroundColor: '#ffffff',
                                      border: '2px solid #0b3558',
                                      borderRadius: '6px',
                                      padding: '1.75rem 2rem',
                                      boxSizing: 'border-box',
                                      fontFamily: "'Times New Roman', Georgia, serif",
                                      color: '#0f172a',
                                      lineHeight: 1.55,
                                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
                                    }}
                                  >
                                    <div
                                      style={{
                                        textAlign: 'center',
                                        fontSize: '1.08rem',
                                        fontWeight: '900',
                                        color: '#0b3558',
                                        textDecoration: 'underline',
                                        letterSpacing: '0.03em',
                                        marginBottom: '1rem',
                                      }}
                                    >
                                      PROCEEDINGS / OFFICIAL COMMUNICATION
                                    </div>

                                    <div
                                      style={{
                                        display: 'grid',
                                        gridTemplateColumns: '1fr 1fr',
                                        gap: '1.5rem',
                                        fontSize: '0.9rem',
                                        marginBottom: '0.9rem',
                                      }}
                                    >
                                      <div>
                                        <div style={{ fontWeight: '900', color: '#0b3558', marginBottom: '2px' }}>From</div>
                                        <div style={{ fontWeight: '800' }}>Dr. P. Saminathan, M.B.B.S., D.C.H.,</div>
                                        <div>Chief Civil Surgeon &amp; Medical Officer,</div>
                                        <div>Government Hospital,</div>
                                        <div>Vridhachalam, Cuddalore District.</div>
                                      </div>

                                      <div>
                                        <div style={{ fontWeight: '900', color: '#0b3558', marginBottom: '2px' }}>To</div>
                                        <div style={{ fontWeight: '800' }}>{cg.companyName},</div>
                                        <div>{cg.companyAddress}.</div>
                                        <div style={{ fontSize: '0.82rem', color: '#1d4ed8', marginTop: '2px' }}>
                                          <strong>Email:</strong> {cg.companyEmail}
                                        </div>
                                      </div>
                                    </div>

                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        backgroundColor: '#f0fdf4',
                                        border: '1.5px solid #16a34a',
                                        borderRadius: '6px',
                                        padding: '0.45rem 0.9rem',
                                        fontSize: '0.9rem',
                                        marginBottom: '0.85rem',
                                      }}
                                    >
                                      <div>
                                        <strong>K.Dis.No.:</strong> {rawRefStr}
                                      </div>
                                      <div>
                                        <strong>Date:</strong> {slashIndentDate}
                                      </div>
                                    </div>

                                    <div style={{ fontWeight: '800', fontSize: '0.92rem', marginBottom: '0.5rem' }}>
                                      Sir/Madam,
                                    </div>

                                    <div
                                      style={{
                                        backgroundColor: '#eff6ff',
                                        border: '1px solid #93c5fd',
                                        borderRadius: '6px',
                                        padding: '0.6rem 0.9rem',
                                        fontSize: '0.88rem',
                                        marginBottom: '0.8rem',
                                      }}
                                    >
                                      <div style={{ marginBottom: '4px' }}>
                                        <strong>Sub:</strong> Government Hospital, Vridhachalam – Procurement of Medicines and Medical Consumables – Request for immediate supply of approved items as per the accepted quotation and approved rates – Regarding.
                                      </div>
                                      <div>
                                        <strong>Ref:</strong> Approved Rate / Quotation Agreement with your Company.
                                      </div>
                                    </div>

                                    <p style={{ textIndent: '1.8rem', margin: '0 0 0.55rem 0', fontSize: '0.88rem', textAlign: 'justify' }}>
                                      With reference to the subject and reference cited above, the following medicines and medical consumables required for Government Hospital, Vridhachalam, are to be supplied by your company as per the approved quotation and agreed rates.
                                    </p>
                                    <p style={{ textIndent: '1.8rem', margin: '0 0 0.7rem 0', fontSize: '0.88rem', textAlign: 'justify' }}>
                                      You are therefore requested to arrange for the immediate supply of the following items to Government Hospital, Vridhachalam, as per the approved rates and agreed terms and conditions.
                                    </p>

                                    <div style={{ fontWeight: '800', fontSize: '0.9rem', color: '#0b3558', marginBottom: '0.4rem' }}>
                                      Details of Required Items:
                                    </div>

                                    <div style={{ overflowX: 'auto', marginBottom: '0.85rem' }}>
                                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                        <thead>
                                          <tr style={{ backgroundColor: '#dbeafe', color: '#0b3558' }}>
                                            <th style={{ border: '1px solid #334155', padding: '6px 8px', width: '55px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                              Sl.No
                                            </th>
                                            <th style={{ border: '1px solid #334155', padding: '6px 10px', textAlign: 'left', whiteSpace: 'nowrap' }}>
                                              Name of Items
                                            </th>
                                            <th style={{ border: '1px solid #334155', padding: '6px 8px', width: '95px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                              Quantity
                                            </th>
                                            <th style={{ border: '1px solid #334155', padding: '6px 8px', width: '85px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                              Unit
                                            </th>
                                            <th style={{ border: '1px solid #334155', padding: '6px 10px', width: '130px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                              Approved Rate
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {cg.items.map((it, idx) => (
                                            <tr key={it.id || idx}>
                                              <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                {idx + 1}
                                              </td>
                                              <td style={{ border: '1px solid #475569', padding: '6px 10px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                {it.itemName}
                                              </td>
                                              <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                {it.requiredQty}
                                              </td>
                                              <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                {it.unit}
                                              </td>
                                              <td style={{ border: '1px solid #475569', padding: '6px 10px', textAlign: 'right', fontWeight: '800', color: '#14532d', whiteSpace: 'nowrap' }}>
                                                ₹{Number(it.approvedRate || 0).toFixed(2)}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>

                                    <p style={{ textIndent: '1.8rem', margin: '0 0 0.55rem 0', fontSize: '0.88rem', textAlign: 'justify' }}>
                                      You are requested to ensure the timely supply of all the above-mentioned items without delay, in accordance with the approved rates and applicable terms and conditions.
                                    </p>
                                    <p style={{ textIndent: '1.8rem', margin: '0 0 1.2rem 0', fontSize: '0.88rem', textAlign: 'justify' }}>
                                      Your cooperation in ensuring the uninterrupted availability of essential medicines and medical consumables for patient care is highly appreciated.
                                    </p>

                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-end',
                                        flexWrap: 'wrap',
                                        gap: '1rem',
                                        fontSize: '0.86rem',
                                      }}
                                    >
                                      <div>
                                        <div style={{ fontWeight: '800', color: '#0b3558', marginBottom: '2px' }}>Copy to:</div>
                                        <div>The Chief Pharmacist, Government Hospital, Vridhachalam.</div>
                                        <div>The concerned Ward Medical Officer, Government Hospital, Vridhachalam.</div>
                                      </div>

                                      <div style={{ textAlign: 'center', minWidth: '240px' }}>
                                        <div style={{ fontWeight: '700', marginBottom: '1.8rem' }}>Yours faithfully,</div>
                                        <div style={{ fontWeight: '900', color: '#0b3558' }}>
                                          Chief Civil Surgeon &amp; Medical Officer
                                        </div>
                                        <div>Government Hospital,</div>
                                        <div>Vridhachalam, Cuddalore District.</div>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* 7. Company Email Details Table (Sl.No | Company Name | Email ID | Status) */}
                            <div style={{ border: '1.5px solid #cbd5e1', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
                              <div
                                style={{
                                  backgroundColor: '#eff6ff',
                                  padding: '0.65rem 1rem',
                                  fontWeight: '900',
                                  fontSize: '0.88rem',
                                  color: '#1e3a8a',
                                  borderBottom: '1px solid #cbd5e1',
                                }}
                              >
                                📧 Company Email Selection &amp; Auto Fetch (From Company Management)
                              </div>
                              <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                                  <thead>
                                    <tr style={{ backgroundColor: '#f8fafc', color: '#0f172a' }}>
                                      <th style={{ padding: '8px 10px', border: '1px solid #cbd5e1', width: '65px', textAlign: 'center' }}>
                                        Sl.No
                                      </th>
                                      <th style={{ padding: '8px 12px', border: '1px solid #cbd5e1', textAlign: 'left' }}>
                                        Company Name
                                      </th>
                                      <th style={{ padding: '8px 12px', border: '1px solid #cbd5e1', textAlign: 'left' }}>
                                        Email ID
                                      </th>
                                      <th style={{ padding: '8px 12px', border: '1px solid #cbd5e1', width: '210px', textAlign: 'center' }}>
                                        Status
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {indentCompanyGroups.map((cg, idx) => {
                                      const sentLog = dispatchLogsForRef.find(
                                        (l) => l.recipientType === 'COMPANY' && l.companyName === cg.companyName
                                      );
                                      const isDelivered = sentLog?.deliveryStatus === 'Delivered';
                                      return (
                                        <tr key={cg.companyName} style={{ backgroundColor: isDelivered ? '#f0fdf4' : '#ffffff' }}>
                                          <td style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>
                                            {idx + 1}
                                          </td>
                                          <td style={{ padding: '8px 12px', border: '1px solid #cbd5e1', fontWeight: '900', color: '#0b3558' }}>
                                            {cg.companyName}
                                          </td>
                                          <td style={{ padding: '8px 12px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#1d4ed8' }}>
                                            {cg.companyEmail}
                                          </td>
                                          <td style={{ padding: '8px 12px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                            <span
                                              style={{
                                                backgroundColor: '#dcfce7',
                                                color: '#166534',
                                                border: '1px solid #86efac',
                                                borderRadius: '999px',
                                                padding: '3px 12px',
                                                fontSize: '0.76rem',
                                                fontWeight: '800',
                                              }}
                                            >
                                              ✓ {isDelivered ? `Verified • Email Sent (${sentLog.sentDate})` : 'Verified'}
                                            </span>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            {/* 8, 9, 10. Additional Email Option (3 Text Boxes: Additional Email ID 1, 2, 3) */}
                            <div
                              style={{
                                border: '1.5px solid #cbd5e1',
                                borderRadius: '10px',
                                backgroundColor: '#f8fafc',
                                padding: '0.9rem 1.1rem',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: '0.5rem',
                                  marginBottom: '0.7rem',
                                }}
                              >
                                <div style={{ fontSize: '0.86rem', fontWeight: '900', color: '#0b3558' }}>
                                  ➕ Additional Email Option (Send Copy of Indent Letters to Additional Email IDs)
                                </div>
                                <button
                                  type="button"
                                  onClick={handleSaveAdditionalEmailsConfig}
                                  style={{
                                    backgroundColor: '#16a34a',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '5px 12px',
                                    fontSize: '0.76rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                  }}
                                >
                                  💾 Save Additional Email IDs
                                </button>
                              </div>
                              <div
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                                  gap: '0.8rem',
                                }}
                              >
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#1e3a8a', marginBottom: '4px' }}>
                                    Additional Email ID 1
                                  </label>
                                  <input
                                    type="email"
                                    placeholder="Enter Additional Email ID 1"
                                    value={taAdditionalEmailsConfig.additionalEmail1}
                                    onChange={(e) =>
                                      setTaAdditionalEmailsConfig((p) => ({ ...p, additionalEmail1: e.target.value }))
                                    }
                                    style={{
                                      width: '100%',
                                      padding: '7px 10px',
                                      borderRadius: '6px',
                                      border: '1.5px solid #93c5fd',
                                      fontSize: '0.82rem',
                                      fontWeight: '700',
                                      boxSizing: 'border-box',
                                    }}
                                  />
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#1e3a8a', marginBottom: '4px' }}>
                                    Additional Email ID 2
                                  </label>
                                  <input
                                    type="email"
                                    placeholder="Enter Additional Email ID 2"
                                    value={taAdditionalEmailsConfig.additionalEmail2}
                                    onChange={(e) =>
                                      setTaAdditionalEmailsConfig((p) => ({ ...p, additionalEmail2: e.target.value }))
                                    }
                                    style={{
                                      width: '100%',
                                      padding: '7px 10px',
                                      borderRadius: '6px',
                                      border: '1.5px solid #93c5fd',
                                      fontSize: '0.82rem',
                                      fontWeight: '700',
                                      boxSizing: 'border-box',
                                    }}
                                  />
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#1e3a8a', marginBottom: '4px' }}>
                                    Additional Email ID 3
                                  </label>
                                  <input
                                    type="email"
                                    placeholder="Enter Additional Email ID 3"
                                    value={taAdditionalEmailsConfig.additionalEmail3}
                                    onChange={(e) =>
                                      setTaAdditionalEmailsConfig((p) => ({ ...p, additionalEmail3: e.target.value }))
                                    }
                                    style={{
                                      width: '100%',
                                      padding: '7px 10px',
                                      borderRadius: '6px',
                                      border: '1.5px solid #93c5fd',
                                      fontSize: '0.82rem',
                                      fontWeight: '700',
                                      boxSizing: 'border-box',
                                    }}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* 11, 12, 13, 14. Action Buttons: Preview Letter | Download PDF | Send Email | Print Letter */}
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '0.85rem',
                                backgroundColor: '#eff6ff',
                                border: '1.5px solid #93c5fd',
                                borderRadius: '10px',
                                padding: '0.95rem 1.2rem',
                              }}
                            >
                              {/* 11. Preview Letter */}
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenCompanyIndentEmailLetterWindow(activeTender, displayedCompanyGroups, false)
                                }
                                style={{
                                  backgroundColor: '#0b3558',
                                  color: '#ffffff',
                                  border: 'none',
                                  borderRadius: '8px',
                                  padding: '0.65rem 1.35rem',
                                  fontSize: '0.86rem',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                }}
                              >
                                <Eye size={16} /> Preview Letter
                              </button>

                              {/* 12. Download PDF */}
                              <button
                                type="button"
                                disabled={taDownloadingIndentPdf}
                                onClick={() =>
                                  handleDownloadIndentCompanyLetterPdf(activeTender, displayedCompanyGroups)
                                }
                                style={{
                                  backgroundColor: '#1e3a8a',
                                  color: '#ffffff',
                                  border: 'none',
                                  borderRadius: '8px',
                                  padding: '0.65rem 1.35rem',
                                  fontSize: '0.86rem',
                                  fontWeight: '900',
                                  cursor: taDownloadingIndentPdf ? 'wait' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                }}
                              >
                                <Download size={16} />{' '}
                                {taDownloadingIndentPdf ? 'Generating PDF...' : 'Download PDF'}
                              </button>

                              {/* 13. Send Email */}
                              <button
                                type="button"
                                onClick={() => handleForwardIndentToCompaniesAndSuperintendent(activeTender)}
                                style={{
                                  backgroundColor: activeTender.indentEmailsDispatched ? '#15803d' : '#1d4ed8',
                                  color: '#ffffff',
                                  border: 'none',
                                  borderRadius: '8px',
                                  padding: '0.65rem 1.45rem',
                                  fontSize: '0.86rem',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  boxShadow: '0 3px 8px rgba(29, 78, 216, 0.28)',
                                }}
                              >
                                <Send size={16} />{' '}
                                {activeTender.indentEmailsDispatched ? '✓ Email Sent' : 'Send Email'}
                              </button>

                              {/* 14. Print Letter */}
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenCompanyIndentEmailLetterWindow(activeTender, displayedCompanyGroups, true)
                                }
                                style={{
                                  backgroundColor: '#7c3aed',
                                  color: '#ffffff',
                                  border: 'none',
                                  borderRadius: '8px',
                                  padding: '0.65rem 1.35rem',
                                  fontSize: '0.86rem',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                }}
                              >
                                <Printer size={16} /> Print Letter
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              const activeQuarter = activeTender.quarterPeriod || '';
              const activeQuarterDisplay = getQuarterDisplayName(activeQuarter);
              const quarterQuotes = getQuarterQuotations(activeTender, activeQuarter || 'Quarter 4');
              const quarterDispatches = getQuarterDispatches(activeTender, activeQuarter || 'Quarter 4');
              const openingEligible = isTenderEligibleForOpening(activeTender);

              const wmoRequirementLetterDate = toDashFormat(
                activeTender.requirementDate || activeTender.dateRequestWMO || getBritishDateNow()
              );
              const cpForwardedDate = toDashFormat(
                activeTender.dateForwardedCP || activeTender.requirementDate || getBritishDateNow()
              );
              const sentDispatchesList = Object.values(quarterDispatches || {}).filter(
                (d) => d && d.status === 'Sent' && d.sentDate
              );
              const sentQuotesList = (quarterQuotes || []).filter((q) => q && q.emailSentDate);
              const quotationEmailSentDate = activeTender.quotationEmailSentDate
                ? toDashFormat(activeTender.quotationEmailSentDate)
                : sentDispatchesList.length > 0
                ? toDashFormat(sentDispatchesList[0].sentDate)
                : sentQuotesList.length > 0
                ? toDashFormat(sentQuotesList[0].emailSentDate)
                : 'Pending Email Send';

              const selectedItems = getSelectedItemsForTender(activeTender);
              const allItemIds = activeTender.items.map((it) => it.id);
              const currentSelectedItemIds = Array.isArray(activeTender.selectedItemIds)
                ? activeTender.selectedItemIds
                : allItemIds;
              const isAllItemsSelected =
                allItemIds.length > 0 && allItemIds.every((id) => currentSelectedItemIds.includes(id));

              const activeRefNoStr = activeTender.originalRefNo || activeTender.tenderFileNo || '';
              const activeRefMappingInfo = getCompaniesForReferenceNumber(activeRefNoStr, companies, activeTender.id);
              const activeCompanies = getMappedCompaniesForTender(activeTender);
              const activeCompanyIdSet = new Set(activeCompanies.map((c) => c.id));
              const activeCompanyNameSet = new Set(
                activeCompanies.map((c) => String(c.name || '').trim().toUpperCase().replace(/\s+/g, ' '))
              );
              const currentSelectedCompIds = activeCompanies.map((c) => c.id);
              const isAllCompaniesSelected = activeCompanies.length > 0;

              const allMasterCandidateCompanies = (() => {
                const map = new Map();
                [
                  ...companies,
                  ...(Array.isArray(billingMasterCompanies)
                    ? billingMasterCompanies.map(toActiveEtenderCompany).filter(Boolean)
                    : []),
                ].forEach((c) => {
                  if (!c) return;
                  const k = String(c.name || c.id || '').trim().toUpperCase().replace(/\s+/g, ' ');
                  if (k && !map.has(k)) map.set(k, c);
                });
                return Array.from(map.values());
              })();
              const unlinkedCandidateCompanies = allMasterCandidateCompanies.filter((c) => {
                const normN = String(c.name || '').trim().toUpperCase().replace(/\s+/g, ' ');
                return !activeCompanyIdSet.has(c.id) && !activeCompanyNameSet.has(normN);
              });

              const previewCompany =
                activeCompanies.find((c) => c.id === taPreviewCompanyId) ||
                activeCompanies[0] ||
                null;

              const letterData = getQuotationLetterData(activeTender, previewCompany);
              const dateValidation = validateTenderDates(
                activeTender.tenderPeriodFrom,
                activeTender.tenderPeriodTo,
                activeTender.tenderOpeningDate
              );

              // Dynamic columns for Comparative Statement partitioned by the selected Quarter Period (Strictly Active E-Tender Companies Only)
              const dynamicCompanyColumns = activeCompanies.map((comp) => {
                const compNormName = String(comp.name || '').trim().toUpperCase().replace(/\s+/g, ' ');
                const quoteObj = activeQuarter
                  ? quarterQuotes.find(
                      (q) =>
                        String(q.companyId) === String(comp.id) ||
                        (comp.masterId != null && String(q.companyId) === String(comp.masterId)) ||
                        String(q.companyName || '').trim().toUpperCase().replace(/\s+/g, ' ') === compNormName ||
                        (q.email && comp.email && q.email.toLowerCase() === comp.email.toLowerCase())
                    )
                  : null;
                return {
                  company: comp,
                  quote: quoteObj || {
                    companyId: comp.id,
                    companyName: comp.name,
                    email: comp.email,
                    quarterPeriod: activeQuarter,
                    isSubmitted: false,
                    emailDispatchStatus: 'Pending',
                    emailDeliveryStatus: 'Unknown',
                    quotationReceivedStatus: 'Not Received',
                    otpDispatchStatus: 'Not Sent',
                    otpVerificationStatus: 'Pending',
                    quotationRateVisibility: 'Locked',
                    participationStatus: 'INVITED',
                    rates: {},
                  },
                };
              });

              const unforwardedCount = allNonDeletedTenders.length - forwardedTendersList.length;

              return (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'flex-start' }}>
                  {/* ── LEFT SIDEBAR: OVERALL TENDER STATUS & ON-DEMAND ACTION BUTTONS ── */}
                  <aside
                    style={{
                      flex: '0 0 250px',
                      maxWidth: '100%',
                      position: 'sticky',
                      top: '1rem',
                      background: 'linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%)',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      padding: '0.9rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.7rem',
                      boxShadow: '0 2px 8px rgba(15,23,42,0.06)',
                    }}
                  >
                    {/* 1. Overall Tender Status (click to open / close the Workflow Tracker) */}
                    <button
                      type="button"
                      onClick={() => setTaShowStatusPanel(!taShowStatusPanel)}
                      style={{
                        width: '100%',
                        backgroundColor: taShowStatusPanel ? '#1d4ed8' : '#eff6ff',
                        color: taShowStatusPanel ? '#ffffff' : '#1e3a8a',
                        border: `1.5px solid ${taShowStatusPanel ? '#1d4ed8' : '#93c5fd'}`,
                        borderRadius: '8px',
                        padding: '0.6rem 0.75rem',
                        fontSize: '0.82rem',
                        fontWeight: '900',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.4rem',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <span>📊 Overall Tender Status</span>
                      <span>{taShowStatusPanel ? '▲' : '▼'}</span>
                    </button>

                    {/* 2. Quotation & Email (+) (Opens Two-Tab Quotation & Email Window: 1. Email Send & 2. Email) */}
                    <button
                      type="button"
                      disabled={activeTender.isLocked}
                      onClick={handleInitiateSendQuotationEmails}
                      style={{
                        width: '100%',
                        backgroundColor: activeTender.isLocked ? '#94a3b8' : '#1d4ed8',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.68rem 0.75rem',
                        fontSize: '0.85rem',
                        fontWeight: '900',
                        cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        boxShadow: '0 2px 6px rgba(29,78,216,0.28)',
                      }}
                      title="Open Quotation & Email (+) Window (Tab 1: Email Send Date & Quarter Entry | Tab 2: Email & Company Selection)"
                    >
                      <Send size={15} />
                      <span>Quotation &amp; Email</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: '900', lineHeight: 1 }}>+</span>
                    </button>

                    {/* 3. Quote Received – Add to This List? (Opens Company Quotation PDF & Rate Acceptance Modal) */}
                    <button
                      type="button"
                      onClick={() => handleOpenCompanyQuotationPdfModal()}
                      style={{
                        width: '100%',
                        backgroundColor: '#7c3aed',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.62rem 0.75rem',
                        fontSize: '0.8rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        boxShadow: '0 2px 5px rgba(124,58,237,0.25)',
                        lineHeight: 1.25,
                      }}
                      title="Identify received company quotations, open Company Quotation PDF (with Hidden Rate before Tender Open), and Verify & Accept Rate"
                    >
                      <FileText size={15} />
                      <span>Quote Received – Add to This List?</span>
                    </button>

                    {/* 4. Comparative Statement / 16-Col Rate List */}
                    <button
                      type="button"
                      onClick={() => setShowApprovedItemModal(true)}
                      style={{
                        width: '100%',
                        backgroundColor: '#6d28d9',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.6rem 0.75rem',
                        fontSize: '0.8rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        boxShadow: '0 2px 5px rgba(109,40,217,0.25)',
                      }}
                    >
                      <BarChart3 size={15} /> Comparative Statement
                    </button>

                    {/* 5. Forward to Superintendent Dashboard */}
                    <button
                      type="button"
                      disabled={activeTender.isLocked || getCentralWorkflowStage(activeTender) >= 4}
                      onClick={() => {
                        updateTenderStatus(
                          activeTender.id,
                          'PENDING_SUPERINTENDENT',
                          'Comparative Statement prepared and forwarded by Tender Assistant to Hospital Superintendent',
                          'TA_FORWARD_SUPERINTENDENT'
                        );
                        showToast('✓ Forwarded to Hospital Superintendent Dashboard!');
                      }}
                      style={{
                        width: '100%',
                        backgroundColor: activeTender.isLocked
                          ? '#94a3b8'
                          : activeTender.taForwardedToSuperintendent || ['PENDING_SUPERINTENDENT', 'PENDING_JAO', 'PO_GENERATED', 'APPROVED', 'COMPLETED'].includes(activeTender.status)
                          ? '#15803d'
                          : '#d97706',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.65rem 0.75rem',
                        fontSize: '0.82rem',
                        fontWeight: '800',
                        cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        boxShadow: '0 2px 6px rgba(217,119,6,0.3)',
                      }}
                    >
                      <ArrowRight size={16} />{' '}
                      {getCentralWorkflowStage(activeTender) >= 4
                        ? '🔒 Locked – Forwarded to Superintendent'
                        : 'Forward to Superintendent →'}
                    </button>

                    {/* 6. Letter Type (List Box): Requirement Letter + Quotation Letters, with matching action buttons */}
                    <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', backgroundColor: '#ffffff', padding: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: '800', color: '#0b3558' }}>
                        Letter Type
                      </label>
                      <select
                        value={taLetterTypeChoice === 'REQUIREMENT' ? 'REQUIREMENT' : (activeTender.letterTemplateType || 'MEDICINE')}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === 'REQUIREMENT') {
                            setTaLetterTypeChoice('REQUIREMENT');
                          } else {
                            setTaLetterTypeChoice('QUOTATION');
                            updateActiveTender({ letterTemplateType: v });
                          }
                        }}
                        style={{
                          width: '100%',
                          padding: '0.48rem 0.55rem',
                          borderRadius: '8px',
                          border: '2px solid #1d4ed8',
                          fontWeight: '800',
                          fontSize: '0.78rem',
                          backgroundColor: '#eff6ff',
                          color: '#1e3a8a',
                        }}
                      >
                        <option value="REQUIREMENT">Requirement Letter</option>
                        <option value="MEDICINE">Medicine</option>
                        <option value="MEDICAL_EQUIPMENT">Equipment</option>
                        <option value="REPAIR_RECTIFICATION">Repair</option>
                        <option value="TENDER_OPENING">Tender Opening</option>
                      </select>

                      {taLetterTypeChoice === 'REQUIREMENT' ? (
                        <>
                          {/* Ward Medical Officer's original Requirement Letter: View + A4 PDF download (no print) */}
                          <button
                            type="button"
                            onClick={() => setTaShowWmoLetter(true)}
                            style={{
                              width: '100%',
                              backgroundColor: '#0b3558',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '0.5rem 0.7rem',
                              fontSize: '0.78rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                            }}
                          >
                            <Eye size={14} /> View Letter
                          </button>
                          <button
                            type="button"
                            disabled={taDownloadingWmo}
                            onClick={handleDownloadRequirementLetterPdf}
                            style={{
                              width: '100%',
                              backgroundColor: '#1e3a8a',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '0.5rem 0.7rem',
                              fontSize: '0.78rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                            }}
                          >
                            <Download size={14} /> {taDownloadingWmo ? 'Generating PDF...' : 'Download PDF'}
                          </button>
                        </>
                      ) : (
                        <>
                      <button
                        type="button"
                        disabled={!letterData.isValidSelection}
                        onClick={() => setTaShowQuotationLetter(true)}
                        style={{
                          width: '100%',
                          backgroundColor: !letterData.isValidSelection ? '#94a3b8' : '#0b3558',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.5rem 0.7rem',
                          fontSize: '0.78rem',
                          fontWeight: '800',
                          cursor: !letterData.isValidSelection ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                        }}
                      >
                        <Eye size={14} /> View Letter
                      </button>
                      <button
                        type="button"
                        disabled={taDownloadingPdf || !letterData.isValidSelection}
                        onClick={handleDownloadLetterPdf}
                        style={{
                          width: '100%',
                          backgroundColor: !letterData.isValidSelection ? '#94a3b8' : '#1e3a8a',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.5rem 0.7rem',
                          fontSize: '0.78rem',
                          fontWeight: '800',
                          cursor: !letterData.isValidSelection ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                        }}
                      >
                        <Download size={14} /> {taDownloadingPdf ? 'Generating PDF...' : 'Download PDF'}
                      </button>

                      <button
                        type="button"
                        disabled={taDownloadingImg || !letterData.isValidSelection}
                        onClick={handleDownloadLetterImage}
                        style={{
                          width: '100%',
                          backgroundColor: !letterData.isValidSelection ? '#94a3b8' : '#7c3aed',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.5rem 0.7rem',
                          fontSize: '0.78rem',
                          fontWeight: '800',
                          cursor: !letterData.isValidSelection ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                        }}
                      >
                        <ImageIcon size={14} /> {taDownloadingImg ? 'Generating Image...' : 'Download Image'}
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadSelectedItemsExcel}
                        style={{
                          width: '100%',
                          backgroundColor: '#15803d',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.5rem 0.7rem',
                          fontSize: '0.78rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                        }}
                      >
                        <FileSpreadsheet size={14} /> Download Excel
                      </button>

                      {!letterData.isValidSelection && (
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#b91c1c', lineHeight: 1.35 }}>
                          {letterData.validationMessage}
                        </div>
                      )}
                        </>
                      )}
                    </div>
                  </aside>

                  {/* ── MAIN CONTENT COLUMN ── */}
                  <div style={{ flex: '1 1 640px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
                  {/* ── OVERALL TENDER STATUS & WORKFLOW TRACKER (OPENS ONLY WHEN SIDEBAR BUTTON IS CLICKED) ── */}
                  {taShowStatusPanel && (
                    <div style={{ backgroundColor: '#ffffff', border: '2px solid #1d4ed8', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 4px 12px rgba(29,78,216,0.1)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '900', color: '#1e3a8a' }}>
                          📊 Overall Tender Status &amp; Workflow Tracker ({activeTendersList.length} Records)
                        </h3>
                        <button
                          type="button"
                          onClick={() => setTaShowStatusPanel(false)}
                          style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
                        >
                          ✕ Close Status
                        </button>
                      </div>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#eff6ff', textAlign: 'left', color: '#1e3a8a' }}>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Reference Number</th>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Date</th>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Ward &amp; Doctor</th>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Category</th>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Items</th>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Current Workflow Status</th>
                              <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeTendersList.map((t) => (
                              <tr key={t.id} style={{ backgroundColor: t.id === activeTender.id ? '#f0f9ff' : 'transparent' }}>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#166534' }}>
                                  {t.originalRefNo || t.tenderFileNo}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                  {t.requirementDate || toSlashFormat(t.dateRequestWMO)}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                  <strong>{t.wardName || 'General Ward'}</strong> ({t.doctorName || 'MO'})
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{t.category}</td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{t.items?.length || 0}</td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#1d4ed8' }}>{t.status}</td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                  {t.id === activeTender.id ? (
                                    <span style={{ fontSize: '0.74rem', fontWeight: '800', color: '#15803d' }}>● Currently Open</span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedTenderId(t.id);
                                        if (t.status === 'PENDING_PHARMACIST') setActiveView('PHARMACIST');
                                        setTaShowStatusPanel(false);
                                      }}
                                      style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '6px', padding: '4px 10px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                                    >
                                      Open Stage →
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* ── MANDATORY REFERENCE NUMBER LIST BOX (CLEAN MAIN DASHBOARD) ── */}
                  <div
                    style={{
                      backgroundColor: '#fffbeb',
                      border: '1.5px solid #fde68a',
                      borderRadius: '10px',
                      padding: '0.85rem 1rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                      <label style={{ fontSize: '0.88rem', fontWeight: '900', color: '#0f2942', whiteSpace: 'nowrap' }}>
                        Select Requirement Reference Number <span style={{ color: '#dc2626' }}>*</span> :
                      </label>
                      <select
                        value={activeTender.id}
                        onChange={(e) => {
                          if (!e.target.value) {
                            alert('Please Select a Requirement Reference Number');
                            return;
                          }
                          setSelectedTenderId(e.target.value);
                          setTaIndentSelectedCompanyTab('ALL');
                        }}
                        style={{
                          flex: 1,
                          minWidth: '280px',
                          padding: '0.55rem 0.85rem',
                          borderRadius: '8px',
                          border: '2px solid #2563eb',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontWeight: '800',
                          fontSize: '0.86rem',
                        }}
                      >
                        <option value="">Select Reference Number</option>
                        {activeTendersList.map((t) => {
                          const rLabel = (t.indentRefNo || t.originalRefNo || t.tenderFileNo || '').replace(/\s+Dated:/, ' Dated:');
                          const dLabel = t.requisitionDate || toDashFormat(t.requirementDate);
                          const isInd = isIndentRecord(t);
                          const mappedCount = isInd ? getIndentCompanyWiseGroups(t).length : getMappedCompaniesForTender(t).length;
                          return (
                            <option key={t.id} value={t.id}>
                              {`${rLabel} — [${isInd ? 'INDENT' : 'QUOTATION'}] Ward: ${t.wardName || 'Cemonce Center'} | Date: ${dLabel} | Items: ${(t.items || []).length} | Companies: ${mappedCount} | Status: ${getCentralWorkflowStatusCode(t)}`}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {/* Reference-Number-Scoped Read-Only Company Mapping Strip for Tender Assistant */}
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '10px',
                      padding: '0.75rem 1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#1e3a8a' }}>
                          🏢 Companies Linked to This Reference Number ({activeCompanies.length}):
                        </span>
                        <span
                          style={{
                            backgroundColor: activeRefMappingInfo.locked ? '#dcfce7' : '#eff6ff',
                            color: activeRefMappingInfo.locked ? '#166534' : '#1e40af',
                            border: `1px solid ${activeRefMappingInfo.locked ? '#86efac' : '#93c5fd'}`,
                            padding: '2px 10px',
                            borderRadius: '999px',
                            fontSize: '0.74rem',
                            fontWeight: '800',
                          }}
                        >
                          {activeRefMappingInfo.locked ? '🔒 Locked in Company Management' : '🔒 Read-Only (Managed in Company Management)'}
                        </span>
                      </div>
                    </div>

                    {activeCompanies.length === 0 ? (
                      <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#dc2626', backgroundColor: '#fef2f2', padding: '8px 12px', borderRadius: '6px', border: '1px dashed #fca5a5' }}>
                        ⚠️ No companies are linked to this Reference Number ({activeRefNoStr}) yet. Companies can only be added or removed in the Company Management Dashboard.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {activeCompanies.map((comp) => (
                          <button
                            type="button"
                            key={comp.id}
                            onClick={() => handleOpenCompanyQuotationPdfModal(comp)}
                            title={`Click to view ${comp.name}'s Official Quotation PDF`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              backgroundColor: '#eff6ff',
                              color: '#1e3a8a',
                              border: '1px solid #93c5fd',
                              borderRadius: '999px',
                              padding: '4px 12px',
                              fontSize: '0.75rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                            }}
                          >
                            <span>{comp.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ── PROCUREMENT WORKFLOW STATUS BAR & 5 ACTION BUTTONS (EXACT MATCH TO DESIGN) ── */}
                  {(() => {
                    const receivedCompaniesCount = dynamicCompanyColumns.filter(
                      ({ quote }) =>
                        quote.submissionStatus === 'SUBMITTED' ||
                        quote.quotationReceivedStatus === 'Received' ||
                        Boolean(quote.isSubmitted)
                    ).length;
                    const acceptedCompaniesCount = dynamicCompanyColumns.filter(
                      ({ quote }) =>
                        (quote.submissionStatus === 'SUBMITTED' ||
                          quote.quotationReceivedStatus === 'Received' ||
                          Boolean(quote.isSubmitted)) &&
                        quote.taVerificationStatus === 'APPROVED'
                    ).length;
                    const isComparativeCompleted =
                      Boolean(activeTender.comparativeStatementCompleted) || acceptedCompaniesCount > 0;
                    const isTenderOpenedForComparison =
                      activeTender.tenderOpeningStatus === 'Opened' ||
                      (openingEligible && acceptedCompaniesCount > 0);

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {/* Workflow Status Strip */}
                        <div
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #cbd5e1',
                            borderRadius: '10px',
                            padding: '0.6rem 0.9rem',
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                            fontSize: '0.78rem',
                          }}
                        >
                          <span style={{ fontWeight: '900', color: '#0f172a', marginRight: '4px' }}>
                            Procurement Workflow Status :
                          </span>

                          {/* 1. Requirement Received */}
                          <span
                            style={{
                              backgroundColor: '#15803d',
                              color: '#ffffff',
                              padding: '4px 11px',
                              borderRadius: '999px',
                              fontWeight: '800',
                              fontSize: '0.74rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            ✓ Requirement Received
                          </span>

                          <span style={{ color: '#64748b', fontWeight: '900' }}>→</span>

                          {/* 2. Quotations Received */}
                          <span
                            onClick={() => handleOpenCompanyQuotationPdfModal()}
                            style={{
                              backgroundColor: receivedCompaniesCount > 0 ? '#15803d' : '#d97706',
                              color: '#ffffff',
                              padding: '4px 11px',
                              borderRadius: '999px',
                              fontWeight: '800',
                              fontSize: '0.74rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Click to view / add received company quotations"
                          >
                            ✓ Quotations Received ({receivedCompaniesCount} / {activeCompanies.length})
                          </span>

                          <span style={{ color: '#64748b', fontWeight: '900' }}>→</span>

                          {/* 3. Comparative Statement Completed */}
                          <span
                            style={{
                              backgroundColor: isComparativeCompleted ? '#15803d' : '#64748b',
                              color: '#ffffff',
                              padding: '4px 11px',
                              borderRadius: '999px',
                              fontWeight: '800',
                              fontSize: '0.74rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            ✓ Comparative Statement Completed
                          </span>

                          <span style={{ color: '#64748b', fontWeight: '900' }}>→</span>

                          {/* 4. Tender Opened */}
                          <button
                            type="button"
                            onClick={handleOpenTenderForComparison}
                            style={{
                              backgroundColor: isTenderOpenedForComparison ? '#1d4ed8' : '#475569',
                              color: '#ffffff',
                              border: 'none',
                              padding: '4px 12px',
                              borderRadius: '999px',
                              fontWeight: '800',
                              fontSize: '0.74rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Click to Open Tender & Reveal Quoted Rates after verifying company quotations"
                          >
                            ✓ Tender Opened
                          </button>

                          {/* Opening Date Badge */}
                          <span
                            style={{
                              marginLeft: 'auto',
                              backgroundColor: '#e0f2fe',
                              color: '#0369a1',
                              border: '1px solid #7dd3fc',
                              padding: '4px 11px',
                              borderRadius: '8px',
                              fontWeight: '800',
                              fontSize: '0.75rem',
                            }}
                          >
                            Opening Date: {toSlashFormat(activeTender.tenderOpeningDate)}
                          </span>
                        </div>

                        {/* 5 Action Buttons Bar */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.6rem',
                          }}
                        >
                          {/* 1. View Company Quotations (PDF) */}
                          <button
                            type="button"
                            onClick={() => handleOpenCompanyQuotationPdfModal()}
                            style={{
                              backgroundColor: '#f5f3ff',
                              color: '#5b21b6',
                              border: '1.5px solid #8b5cf6',
                              borderRadius: '8px',
                              padding: '0.5rem 0.95rem',
                              fontSize: '0.79rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <FileText size={15} color="#6d28d9" />
                            <span>View Company Quotations (PDF)</span>
                            <span style={{ fontSize: '0.7rem' }}>▼</span>
                          </button>

                          {/* 2. Verify & Accept Rate */}
                          <button
                            type="button"
                            disabled={activeTender.isLocked}
                            onClick={() => handleOpenCompanyQuotationPdfModal()}
                            style={{
                              backgroundColor: '#15803d',
                              color: '#ffffff',
                              border: '1.5px solid #166534',
                              borderRadius: '8px',
                              padding: '0.5rem 1.05rem',
                              fontSize: '0.79rem',
                              fontWeight: '900',
                              cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: '0 2px 5px rgba(21,128,61,0.25)',
                            }}
                          >
                            <Check size={15} />
                            <span>Verify &amp; Accept Rate</span>
                          </button>

                          {/* 3. Company-wise Quotation Letter */}
                          <button
                            type="button"
                            onClick={() => setTaShowQuotationLetter(true)}
                            style={{
                              backgroundColor: '#eff6ff',
                              color: '#1e3a8a',
                              border: '1.5px solid #3b82f6',
                              borderRadius: '8px',
                              padding: '0.5rem 0.95rem',
                              fontSize: '0.79rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <FileText size={15} color="#1d4ed8" />
                            <span>Company-wise Quotation Letter</span>
                          </button>

                          {/* 4. Comparative Statement (PDF) */}
                          <button
                            type="button"
                            onClick={handleDownloadComparativeStatementPdf}
                            style={{
                              backgroundColor: '#eff6ff',
                              color: '#1e3a8a',
                              border: '1.5px solid #3b82f6',
                              borderRadius: '8px',
                              padding: '0.5rem 0.95rem',
                              fontSize: '0.79rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <BarChart3 size={15} color="#dc2626" />
                            <span>Comparative Statement (PDF)</span>
                          </button>

                          {/* 5. Selected Items Letter */}
                          <button
                            type="button"
                            onClick={() => setTaShowWmoLetter(true)}
                            style={{
                              backgroundColor: '#eff6ff',
                              color: '#1e3a8a',
                              border: '1.5px solid #3b82f6',
                              borderRadius: '8px',
                              padding: '0.5rem 0.95rem',
                              fontSize: '0.79rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <FileSpreadsheet size={15} color="#1d4ed8" />
                            <span>Selected Items Letter</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* ── SECTION 3: COMPARATIVE STATEMENT WITH ITEM CHECKBOXES, COMPANY ACCEPTANCE STATUS & RED CIRCLE L1 HIGHLIGHT ── */}
                  <div
                    ref={taComparativePdfRef}
                    style={{
                      border: getCentralWorkflowStage(activeTender) >= 4 ? '2px solid #94a3b8' : '1px solid #cbd5e1',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      backgroundColor: getCentralWorkflowStage(activeTender) >= 4 ? '#f1f5f9' : '#ffffff',
                      opacity: getCentralWorkflowStage(activeTender) >= 4 ? 0.68 : 1,
                      pointerEvents: getCentralWorkflowStage(activeTender) >= 4 ? 'none' : 'auto',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#0b3558',
                        color: '#ffffff',
                        padding: '0.75rem 1rem',
                        fontWeight: '800',
                        fontSize: '0.88rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontSize: '0.94rem', fontWeight: '900' }}>
                          Comparative Statement – {activeTender.tenderFileNo} ({activeTender.title})
                        </span>
                        <span style={{ backgroundColor: '#6d28d9', color: '#ffffff', padding: '4px 12px', borderRadius: '999px', fontWeight: '800', fontSize: '0.77rem' }}>
                          {activeQuarter ? `${getQuarterFullLabel(activeQuarter)} (${getQuarterPeriodRange(activeQuarter)})` : 'Quarter Not Selected'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.77rem', flexWrap: 'wrap' }}>
                        <span style={{ backgroundColor: 'rgba(255,255,255,0.15)', padding: '3px 10px', borderRadius: '999px', fontWeight: '800' }}>
                          Selected Items: {selectedItems.length} / {activeTender.items.length}
                        </span>
                        <span style={{ color: '#fde047', fontWeight: '800' }}>
                          Opening Date: {toSlashFormat(activeTender.tenderOpeningDate)} ({activeTender.tenderOpeningStatus || 'Not Opened'})
                        </span>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f1f5f9', color: '#0f172a' }}>
                            {/* 1. Select – Checkbox + Select All */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', minWidth: '72px' }}>
                              <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', cursor: activeTender.isLocked ? 'not-allowed' : 'pointer' }}>
                                <input
                                  type="checkbox"
                                  disabled={activeTender.isLocked}
                                  checked={isAllItemsSelected}
                                  onChange={handleToggleAllItemsCheckbox}
                                  style={{ width: '16px', height: '16px', cursor: activeTender.isLocked ? 'not-allowed' : 'pointer' }}
                                />
                                <span style={{ fontSize: '0.66rem', fontWeight: '800', color: '#1e3a8a' }}>Select All</span>
                              </label>
                            </th>
                            {/* 2. Sl. No. */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '50px' }}>Sl. No.</th>
                            {/* 3. Item Name */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'left', minWidth: '210px' }}>Item Name</th>
                            {/* 4. Unit */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', width: '70px' }}>Unit</th>
                            {/* 5. Available Stock */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', width: '85px' }}>Available Stock</th>
                            {/* 6. Required Qty */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', width: '90px' }}>Required Qty</th>
                            {/* 7. TNMSC Rate (₹) */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', width: '95px' }}>TNMSC Rate (₹)</th>
                            {/* 7B. Old Rate (₹) */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', width: '95px', backgroundColor: '#fffbeb', color: '#92400e' }}>Old Rate (₹)</th>
                            {/* 8. Dynamic Company Quotation Columns (Clean Company Name + Verification / Acceptance Status, No Standalone "Approved" Label) */}
                            {dynamicCompanyColumns.map(({ company, quote }) => {
                              const isTenderNotCalled =
                                quote.submissionStatus === 'TENDER_NOT_CALLED' ||
                                quote.emailDispatchStatus === 'Not Called' ||
                                quote.quotationReceivedStatus === 'Tender Not Called';
                              const isSubmitted =
                                !isTenderNotCalled &&
                                (quote.submissionStatus === 'SUBMITTED' ||
                                  quote.quotationReceivedStatus === 'Received' ||
                                  Boolean(quote.isSubmitted));
                              const isOtpVerified =
                                quote.otpVerificationStatus === 'Verified' || quote.participationStatus === 'OTP_VERIFIED';
                              const isTaApproved = quote.taVerificationStatus === 'APPROVED';

                              return (
                                <th
                                  key={company.id}
                                  style={{
                                    padding: '8px',
                                    border: '1px solid #cbd5e1',
                                    backgroundColor: isTaApproved
                                      ? '#dcfce7'
                                      : isSubmitted
                                      ? '#fffbeb'
                                      : '#f8fafc',
                                    minWidth: '130px',
                                    textAlign: 'center',
                                  }}
                                >
                                  <div
                                    onClick={() => handleOpenCompanyQuotationPdfModal(company)}
                                    style={{ fontWeight: '900', color: '#0f172a', cursor: 'pointer', fontSize: '0.75rem' }}
                                    title={`Click to view ${company.name}'s Quotation PDF`}
                                  >
                                    {company.name}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: '0.63rem',
                                      fontWeight: '800',
                                      color: isTaApproved
                                        ? '#15803d'
                                        : isSubmitted
                                        ? '#b45309'
                                        : '#64748b',
                                      marginTop: '3px',
                                    }}
                                  >
                                    {isTenderNotCalled || !isSubmitted
                                      ? '₹0.00 – Not Received'
                                      : isTaApproved
                                      ? 'Accepted'
                                      : isOtpVerified
                                      ? 'Verified'
                                      : '🔒 Submitted – Pending Verification'}
                                  </div>
                                  {isSubmitted && !isTaApproved && !activeTender.isLocked && (
                                    <button
                                      type="button"
                                      onClick={() => handleApproveCompanyRateForQuarter(company)}
                                      style={{
                                        marginTop: '4px',
                                        backgroundColor: '#15803d',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '4px',
                                        padding: '2px 7px',
                                        fontSize: '0.63rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                      }}
                                      title={`Verify and Accept ${company.name}'s quotation rate`}
                                    >
                                      ✓ Accept / Approve Rate
                                    </button>
                                  )}
                                </th>
                              );
                            })}
                            {/* 9. Lowest Rate (L1) */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dcfce7', color: '#166534', minWidth: '95px', textAlign: 'center' }}>
                              Lowest Rate (L1)
                            </th>
                            {/* 10. Lowest Company */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dcfce7', color: '#166534', minWidth: '120px', textAlign: 'center' }}>
                              Lowest Company
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeTender.items.map((item, idx) => {
                            const isChecked = currentSelectedItemIds.includes(item.id);
                            const isTenderOpenedForRow =
                              activeTender.tenderOpeningStatus === 'Opened' || openingEligible;
                            // Compute L1 dynamically for the active Quarter Period ONLY from ACCEPTED company quotations (excluding ₹0.00 / non-submitted)
                            let quarterItemMinRate = null;
                            let quarterItemWinners = [];
                            if (isTenderOpenedForRow && activeQuarter) {
                              dynamicCompanyColumns.forEach(({ company, quote }) => {
                                const isTenderNotCalled =
                                  quote.submissionStatus === 'TENDER_NOT_CALLED' ||
                                  quote.emailDispatchStatus === 'Not Called' ||
                                  quote.quotationReceivedStatus === 'Tender Not Called';
                                const isSub =
                                  !isTenderNotCalled &&
                                  (quote.submissionStatus === 'SUBMITTED' ||
                                    quote.quotationReceivedStatus === 'Received' ||
                                    Boolean(quote.isSubmitted));
                                const isTaApproved = quote.taVerificationStatus === 'APPROVED';
                                if (isSub && isTaApproved && !quote.isZeroPlaceholder) {
                                  const rVal = Number(quote.rates?.[item.id]);
                                  if (!isNaN(rVal) && rVal > 0) {
                                    if (quarterItemMinRate === null || rVal < quarterItemMinRate) {
                                      quarterItemMinRate = rVal;
                                      quarterItemWinners = [company.name];
                                    } else if (rVal === quarterItemMinRate) {
                                      quarterItemWinners.push(company.name);
                                    }
                                  }
                                }
                              });
                            }

                            return (
                              <tr
                                key={item.id}
                                style={{
                                  backgroundColor: isChecked ? '#ffffff' : '#f8fafc',
                                  opacity: isChecked ? 1 : 0.62,
                                }}
                              >
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    disabled={activeTender.isLocked}
                                    checked={isChecked}
                                    onChange={() => handleToggleItemCheckbox(item.id)}
                                    style={{ width: '16px', height: '16px', cursor: activeTender.isLocked ? 'not-allowed' : 'pointer' }}
                                  />
                                </td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>
                                  {idx + 1}
                                </td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1' }}>
                                  {!activeTender.isLocked ? (
                                    <input
                                      type="text"
                                      placeholder="Enter Item Name..."
                                      value={item.itemName || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it) => (it.id === item.id ? { ...it, itemName: val } : it)),
                                        }));
                                      }}
                                      style={{
                                        width: '100%',
                                        padding: '4px 7px',
                                        fontSize: '0.8rem',
                                        fontWeight: '800',
                                        color: '#0f172a',
                                        borderRadius: '5px',
                                        border: '1px solid #cbd5e1',
                                        backgroundColor: '#ffffff',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  ) : (
                                    <div style={{ fontWeight: '800', color: '#0f172a' }}>{item.itemName}</div>
                                  )}
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '3px', alignItems: 'center' }}>
                                    {(item.batchNo || item.itemCode) && (
                                      <span style={{ fontSize: '0.68rem', fontWeight: '700', color: '#b91c1c', backgroundColor: '#fef2f2', padding: '1px 6px', borderRadius: '4px', border: '1px solid #fecaca' }}>
                                        {item.batchNo || item.itemCode}
                                      </span>
                                    )}
                                    {!isChecked && (
                                      <span style={{ fontSize: '0.66rem', fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', padding: '1px 6px', borderRadius: '4px' }}>
                                        Unselected (Excluded from Quotation)
                                      </span>
                                    )}
                                  </div>
                                  {activeTender.letterTemplateType === 'REPAIR_RECTIFICATION' && (
                                    <div style={{ marginTop: '5px' }}>
                                      <input
                                        type="text"
                                        disabled={activeTender.isLocked}
                                        placeholder="Enter actual repair / rectification work details..."
                                        value={item.workDetails || ''}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          updateActiveTender((t) => ({
                                            ...t,
                                            items: t.items.map((it) => (it.id === item.id ? { ...it, workDetails: val } : it)),
                                          }));
                                        }}
                                        style={{
                                          width: '100%',
                                          padding: '3px 6px',
                                          fontSize: '0.73rem',
                                          borderRadius: '4px',
                                          border: '1px solid #fdba74',
                                          backgroundColor: '#fff7ed',
                                          boxSizing: 'border-box',
                                        }}
                                      />
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '600' }}>
                                  {!activeTender.isLocked ? (
                                    <input
                                      type="text"
                                      placeholder="Unit"
                                      value={item.unit || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it) => (it.id === item.id ? { ...it, unit: val } : it)),
                                        }));
                                      }}
                                      style={{
                                        width: '68px',
                                        padding: '4px 6px',
                                        fontSize: '0.78rem',
                                        fontWeight: '700',
                                        textAlign: 'center',
                                        borderRadius: '5px',
                                        border: '1px solid #cbd5e1',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  ) : (
                                    item.unit
                                  )}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>
                                  {!activeTender.isLocked ? (
                                    <input
                                      type="number"
                                      value={item.availableStock ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it) => (it.id === item.id ? { ...it, availableStock: val } : it)),
                                        }));
                                      }}
                                      style={{
                                        width: '78px',
                                        padding: '4px 6px',
                                        fontSize: '0.78rem',
                                        fontWeight: '700',
                                        textAlign: 'right',
                                        borderRadius: '5px',
                                        border: '1px solid #cbd5e1',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  ) : (
                                    item.availableStock
                                  )}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', color: '#0f172a' }}>
                                  {!activeTender.isLocked ? (
                                    <input
                                      type="number"
                                      value={item.requiredQty ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it) => (it.id === item.id ? { ...it, requiredQty: val } : it)),
                                        }));
                                      }}
                                      style={{
                                        width: '78px',
                                        padding: '4px 6px',
                                        fontSize: '0.78rem',
                                        fontWeight: '800',
                                        textAlign: 'right',
                                        color: '#0f172a',
                                        borderRadius: '5px',
                                        border: '1px solid #cbd5e1',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  ) : (
                                    item.requiredQty
                                  )}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: Number(item.tnmscRate || 0) > 0 ? 'right' : 'center', fontWeight: '800', color: '#1e3a8a' }}>
                                  {!activeTender.isLocked ? (
                                    <input
                                      type="number"
                                      step="0.01"
                                      placeholder="0.00"
                                      value={item.tnmscRate ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it) => (it.id === item.id ? { ...it, tnmscRate: val } : it)),
                                        }));
                                      }}
                                      style={{
                                        width: '86px',
                                        padding: '4px 6px',
                                        fontSize: '0.78rem',
                                        fontWeight: '800',
                                        textAlign: 'right',
                                        color: '#1e3a8a',
                                        borderRadius: '5px',
                                        border: '1px solid #93c5fd',
                                        backgroundColor: '#eff6ff',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  ) : Number(item.tnmscRate || 0) > 0 ? (
                                    `₹${Number(item.tnmscRate).toFixed(2)}`
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: Number(item.oldRate ?? item.marketRate ?? 0) > 0 ? 'right' : 'center', fontWeight: '800', color: '#b45309', backgroundColor: '#fffbeb' }}>
                                  {!activeTender.isLocked ? (
                                    <input
                                      type="number"
                                      step="0.01"
                                      placeholder="0.00"
                                      value={item.oldRate ?? item.marketRate ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it) =>
                                            it.id === item.id ? { ...it, oldRate: val, marketRate: val } : it
                                          ),
                                        }));
                                      }}
                                      style={{
                                        width: '86px',
                                        padding: '4px 6px',
                                        fontSize: '0.78rem',
                                        fontWeight: '800',
                                        textAlign: 'right',
                                        color: '#b45309',
                                        borderRadius: '5px',
                                        border: '1px solid #fcd34d',
                                        backgroundColor: '#ffffff',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  ) : Number(item.oldRate ?? item.marketRate ?? 0) > 0 ? (
                                    `₹${Number(item.oldRate ?? item.marketRate).toFixed(2)}`
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                {dynamicCompanyColumns.map(({ company, quote }) => {
                                  const isTenderNotCalled =
                                    quote.submissionStatus === 'TENDER_NOT_CALLED' ||
                                    quote.emailDispatchStatus === 'Not Called' ||
                                    quote.quotationReceivedStatus === 'Tender Not Called';
                                  const isSubmitted =
                                    !isTenderNotCalled &&
                                    (quote.submissionStatus === 'SUBMITTED' ||
                                      quote.quotationReceivedStatus === 'Received' ||
                                      Boolean(quote.isSubmitted));
                                  const isOtpVerified =
                                    quote.otpVerificationStatus === 'Verified' || quote.participationStatus === 'OTP_VERIFIED';
                                  const isTaApproved = quote.taVerificationStatus === 'APPROVED';
                                  const rawRate = isSubmitted ? quote.rates?.[item.id] : 0;
                                  const hasValidNumber =
                                    rawRate !== undefined && rawRate !== null && String(rawRate).trim() !== '' && Number(rawRate) > 0;
                                  const isL1 =
                                    isTenderOpenedForRow &&
                                    isSubmitted &&
                                    isTaApproved &&
                                    hasValidNumber &&
                                    quarterItemMinRate !== null &&
                                    Number(rawRate) === Number(quarterItemMinRate);

                                  return (
                                    <td
                                      key={company.id}
                                      style={{
                                        padding: '8px',
                                        border: '1px solid #cbd5e1',
                                        textAlign: 'center',
                                        fontWeight: isL1 ? '900' : '700',
                                        backgroundColor: isSubmitted && !isTaApproved
                                          ? '#fffbeb'
                                          : !isSubmitted
                                          ? '#f8fafc'
                                          : '#ffffff',
                                        color: '#0f172a',
                                      }}
                                    >
                                      {isTenderNotCalled || !isSubmitted ? (
                                        <div>
                                          <div style={{ fontWeight: '800', color: '#64748b', fontSize: '0.78rem' }}>
                                            ₹0.00 – Not Received
                                          </div>
                                        </div>
                                      ) : !isTaApproved ? (
                                        <div style={{ textAlign: 'center' }}>
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              backgroundColor: isOtpVerified ? '#eff6ff' : '#fef3c7',
                                              color: isOtpVerified ? '#1d4ed8' : '#92400e',
                                              border: `1px solid ${isOtpVerified ? '#93c5fd' : '#fcd34d'}`,
                                              borderRadius: '4px',
                                              padding: '2px 6px',
                                              fontSize: '0.67rem',
                                              fontWeight: '800',
                                            }}
                                          >
                                            {isOtpVerified ? 'Verified' : '🔒 Submitted – Pending Verification'}
                                          </span>
                                        </div>
                                      ) : !isTenderOpenedForRow ? (
                                        <div style={{ textAlign: 'center' }}>
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              backgroundColor: '#f1f5f9',
                                              color: '#475569',
                                              border: '1px solid #cbd5e1',
                                              borderRadius: '6px',
                                              padding: '2px 8px',
                                              fontSize: '0.72rem',
                                              fontWeight: '800',
                                            }}
                                          >
                                            🔒 Hidden
                                          </span>
                                        </div>
                                      ) : !hasValidNumber ? (
                                        <div style={{ fontWeight: '800', color: '#64748b', fontSize: '0.78rem' }}>
                                          ₹0.00 – Not Received
                                        </div>
                                      ) : isL1 ? (
                                        /* REQUIREMENT 6: ONLY THE LOWEST QUOTED RATE (L1) IS HIGHLIGHTED IN A RED ROUND CIRCLE */
                                        <span
                                          style={{
                                            display: 'inline-block',
                                            border: '2px solid #dc2626',
                                            backgroundColor: '#fee2e2',
                                            color: '#b91c1c',
                                            fontWeight: '900',
                                            fontSize: '0.84rem',
                                            borderRadius: '999px',
                                            padding: '2px 12px',
                                            boxShadow: '0 1px 3px rgba(220,38,38,0.2)',
                                          }}
                                          title={`Lowest Rate (L1) – ${company.name}`}
                                        >
                                          ₹{Number(rawRate).toFixed(2)}
                                        </span>
                                      ) : (
                                        <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#0f172a' }}>
                                          ₹{Number(rawRate).toFixed(2)}
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}
                                <td
                                  style={{
                                    padding: '8px',
                                    border: '1px solid #cbd5e1',
                                    textAlign: 'center',
                                    fontWeight: '900',
                                    backgroundColor: '#dcfce7',
                                    color: quarterItemMinRate !== null && quarterItemMinRate > 0 ? '#15803d' : '#64748b',
                                  }}
                                >
                                  {quarterItemMinRate !== null && quarterItemMinRate > 0
                                    ? `₹${Number(quarterItemMinRate).toFixed(2)}`
                                    : '-'}
                                </td>
                                <td
                                  style={{
                                    padding: '8px',
                                    border: '1px solid #cbd5e1',
                                    textAlign: 'center',
                                    fontWeight: '900',
                                    backgroundColor: '#f0fdf4',
                                    color: quarterItemWinners.length > 0 ? '#0f172a' : '#64748b',
                                  }}
                                >
                                  {quarterItemWinners.length > 1
                                    ? `TIE: ${quarterItemWinners.join(' & ')}`
                                    : quarterItemWinners[0] || '-'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Quick Add Item Row (When Unlocked) so Tenders with 1 Item can easily have >= 2 Items */}
                    {!activeTender.isLocked && (
                      <div
                        style={{
                          padding: '0.75rem 1rem',
                          backgroundColor: '#f8fafc',
                          borderTop: '1px solid #e2e8f0',
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <span style={{ fontSize: '0.76rem', fontWeight: '800', color: '#334155' }}>+ Add Item to Tender:</span>
                        <input
                          type="text"
                          placeholder="Item Name (e.g. Amoxicillin Capsules IP 500mg)"
                          value={taNewItemName}
                          onChange={(e) => setTaNewItemName(e.target.value)}
                          style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem', minWidth: '220px' }}
                        />
                        <input
                          type="text"
                          placeholder="Unit"
                          value={taNewItemUnit}
                          onChange={(e) => setTaNewItemUnit(e.target.value)}
                          style={{ padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem', width: '65px' }}
                        />
                        <input
                          type="number"
                          placeholder="Stock"
                          value={taNewItemStock}
                          onChange={(e) => setTaNewItemStock(e.target.value)}
                          style={{ padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem', width: '75px' }}
                        />
                        <input
                          type="number"
                          placeholder="Req Qty"
                          value={taNewItemQty}
                          onChange={(e) => setTaNewItemQty(e.target.value)}
                          style={{ padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem', width: '80px' }}
                        />
                        <input
                          type="number"
                          step="0.01"
                          placeholder="TNMSC ₹"
                          value={taNewItemRate}
                          onChange={(e) => setTaNewItemRate(e.target.value)}
                          style={{ padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem', width: '85px' }}
                        />
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Old Rate ₹"
                          value={taNewItemOldRate}
                          onChange={(e) => setTaNewItemOldRate(e.target.value)}
                          style={{ padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #fcd34d', backgroundColor: '#fffbeb', fontSize: '0.78rem', width: '85px' }}
                        />
                        <input
                          type="text"
                          placeholder="Work Details (for Repair)"
                          value={taNewItemWorkDetails}
                          onChange={(e) => setTaNewItemWorkDetails(e.target.value)}
                          style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem', minWidth: '150px' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!taNewItemName.trim()) {
                              alert('Please enter an Item Name.');
                              return;
                            }
                            const existingNonEmpty = (activeTender.items || []).filter(
                              (it) => !(it.id === 'ti-template-1' && !String(it.itemName || '').trim())
                            );
                            const nextIdx = existingNonEmpty.length + 1;
                            const newItemObj = {
                              id: `ti-${Date.now()}`,
                              batchNo: `B-${activeTender.refCode || '001'}-${String(nextIdx).padStart(2, '0')}`,
                              itemName: taNewItemName.trim(),
                              unit: taNewItemUnit.trim() || 'Nos',
                              availableStock: Number(taNewItemStock || 0),
                              requiredQty: Number(taNewItemQty || 1),
                              tnmscRate: Number(taNewItemRate || 0),
                              oldRate: Number(taNewItemOldRate || 0),
                              marketRate: Number(taNewItemOldRate || 0),
                              workDetails: taNewItemWorkDetails.trim() || 'As per specification',
                              lowestRate: null,
                              lowestCompany: null,
                              isTie: false,
                            };
                            updateActiveTender((t) => {
                              const cleanedItems = (t.items || []).filter(
                                (it) => !(it.id === 'ti-template-1' && !String(it.itemName || '').trim())
                              );
                              const updatedItems = [...cleanedItems, newItemObj];
                              return {
                                ...t,
                                items: updatedItems,
                                selectedItemIds: updatedItems.map((i) => i.id),
                              };
                            });
                            setTaNewItemName('');
                            setTaNewItemWorkDetails('');
                            showToast(`Added "${newItemObj.itemName}" to ${activeTender.tenderFileNo}!`);
                          }}
                          style={{
                            backgroundColor: '#1d4ed8',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.42rem 0.85rem',
                            fontSize: '0.78rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                          }}
                        >
                          + Add Item
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ── NOTES BOX (EXACT MATCH TO SCREENSHOT DESIGN) ── */}
                  <div
                    style={{
                      backgroundColor: '#fffbeb',
                      border: '1.5px solid #fde68a',
                      borderRadius: '12px',
                      padding: '0.9rem 1.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1.25rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '1.25rem',
                        fontWeight: '900',
                        color: '#b91c1c',
                        paddingRight: '1.15rem',
                        borderRight: '2px solid #fca5a5',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Notes :
                    </div>
                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: '1.1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        color: '#1e293b',
                        listStyleType: 'disc',
                      }}
                    >
                      <li>
                        All companies&apos; quotations can be viewed using <strong>&quot;View Company Quotations (PDF)&quot;</strong>.
                      </li>
                      <li>
                        Use <strong>&quot;Verify &amp; Accept Rate&quot;</strong> after checking each quotation.
                      </li>
                      <li>
                        The <strong>&quot;Comparative Statement (PDF)&quot;</strong> shows the final rate comparison of all companies.
                      </li>
                      <li>
                        The lowest rate (L1) is highlighted in <strong style={{ color: '#dc2626' }}>red circle</strong> and the corresponding company is shown in <strong>&quot;Lowest Company&quot;</strong>.
                      </li>
                      <li>
                        Only after completing the comparative statement, the tender will be opened (Opening Date: <strong>{toSlashFormat(activeTender.tenderOpeningDate)}</strong>).
                      </li>
                    </ul>
                  </div>

                  {/* ── SECTION 3A: QUARTER-WISE RATE ISOLATION TABLE (Q1, Q2, Q3, Q4) & 11-FIELD DATABASE RECORD VIEW ── */}
                  {(() => {
                    const activeQKey = activeQuarter || 'Quarter 3';
                    const dbRecordsForQuarter = build11FieldQuotationRateRecords(activeTender, activeQKey);
                    return (
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #6d28d9',
                          borderRadius: '12px',
                          overflow: 'hidden',
                          boxShadow: '0 2px 8px rgba(109,40,217,0.08)',
                        }}
                      >
                        <div
                          style={{
                            backgroundColor: '#4c1d95',
                            color: '#ffffff',
                            padding: '0.65rem 1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: '900', fontSize: '0.88rem' }}>
                              📊 Quarter-wise Rate Isolation Table (Q1, Q2, Q3, Q4) – Zero Value (₹0.00) &amp; Approved Rate Verification
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#ddd6fe', marginTop: '2px' }}>
                              Rule: Tender Not Called → ₹0.00 | Response Not Received → ₹0.00 | Submitted &amp; Not Approved → Not Approved | Approved → Actual Quoted Rate (Selected Quarter Only)
                            </div>
                          </div>
                          <span
                            style={{
                              backgroundColor: '#ddd6fe',
                              color: '#4c1d95',
                              borderRadius: '999px',
                              padding: '3px 10px',
                              fontSize: '0.73rem',
                              fontWeight: '900',
                            }}
                          >
                            Active: {getQuarterFullLabel(activeQKey)} ({getQuarterPeriodRange(activeQKey)})
                          </span>
                        </div>

                        <div style={{ overflowX: 'auto', padding: '0.75rem 1rem' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#f5f3ff', color: '#4c1d95' }}>
                                <th style={{ padding: '7px 10px', border: '1px solid #c4b5fd', textAlign: 'center', width: '50px' }}>Sl.No.</th>
                                <th style={{ padding: '7px 10px', border: '1px solid #c4b5fd', textAlign: 'left' }}>Item Name</th>
                                <th style={{ padding: '7px 10px', border: '1px solid #c4b5fd', textAlign: 'center', backgroundColor: activeQKey === 'Quarter 1' ? '#ede9fe' : '#f5f3ff' }}>
                                  <div>Q1 (01/04/2026 to 30/06/2026)</div>
                                </th>
                                <th style={{ padding: '7px 10px', border: '1px solid #c4b5fd', textAlign: 'center', backgroundColor: activeQKey === 'Quarter 2' ? '#ede9fe' : '#f5f3ff' }}>
                                  <div>Q2 (01/07/2026 to 30/09/2026)</div>
                                </th>
                                <th style={{ padding: '7px 10px', border: '1px solid #c4b5fd', textAlign: 'center', backgroundColor: activeQKey === 'Quarter 3' ? '#ede9fe' : '#f5f3ff' }}>
                                  <div>Q3 (01/10/2026 to 31/12/2026)</div>
                                </th>
                                <th style={{ padding: '7px 10px', border: '1px solid #c4b5fd', textAlign: 'center', backgroundColor: activeQKey === 'Quarter 4' ? '#ede9fe' : '#f5f3ff' }}>
                                  <div>Q4 (01/01/2027 to 31/03/2027)</div>
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {(activeTender.items || []).map((it, idx) => {
                                const q1Stat = resolveItemQuarterRateStatus(activeTender, it, 'Quarter 1');
                                const q2Stat = resolveItemQuarterRateStatus(activeTender, it, 'Quarter 2');
                                const q3Stat = resolveItemQuarterRateStatus(activeTender, it, 'Quarter 3');
                                const q4Stat = resolveItemQuarterRateStatus(activeTender, it, 'Quarter 4');
                                const renderQuarterCell = (qStat, qName) => {
                                  const isApproved = qStat.statusCode === 'APPROVED';
                                  const isPending = qStat.statusCode === 'SUBMITTED_PENDING_APPROVAL';
                                  return (
                                    <td
                                      key={qName}
                                      style={{
                                        padding: '7px 10px',
                                        border: '1px solid #cbd5e1',
                                        textAlign: 'center',
                                        backgroundColor: isApproved
                                          ? '#f0fdf4'
                                          : isPending
                                          ? '#fffbeb'
                                          : '#f8fafc',
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontWeight: '900',
                                          fontSize: '0.83rem',
                                          color: isApproved
                                            ? '#15803d'
                                            : isPending
                                            ? '#b45309'
                                            : '#64748b',
                                        }}
                                      >
                                        {qStat.displayRateText}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: '0.64rem',
                                          fontWeight: '700',
                                          color: isApproved
                                            ? '#166534'
                                            : isPending
                                            ? '#92400e'
                                            : '#94a3b8',
                                          marginTop: '2px',
                                        }}
                                      >
                                        {isApproved
                                          ? `✓ Approved (${qStat.approvedCompany || 'L1'})`
                                          : qStat.statusLabel}
                                      </div>
                                    </td>
                                  );
                                };
                                return (
                                  <tr key={it.id}>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{idx + 1}</td>
                                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0f172a' }}>{it.itemName}</td>
                                    {renderQuarterCell(q1Stat, 'Quarter 1')}
                                    {renderQuarterCell(q2Stat, 'Quarter 2')}
                                    {renderQuarterCell(q3Stat, 'Quarter 3')}
                                    {renderQuarterCell(q4Stat, 'Quarter 4')}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* 11-Field Quotation Rate Database Record Inspector for Selected Quarter */}
                        <details style={{ borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', padding: '0.55rem 1rem' }}>
                          <summary style={{ cursor: 'pointer', fontSize: '0.78rem', fontWeight: '900', color: '#1e3a8a' }}>
                            🗄️ View 11-Field Database Records for {getQuarterFullLabel(activeQKey)} ({dbRecordsForQuarter.length} Item × Company Rate Records)
                          </summary>
                          <div style={{ overflowX: 'auto', marginTop: '0.6rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem', backgroundColor: '#ffffff' }}>
                              <thead>
                                <tr style={{ backgroundColor: '#eff6ff', color: '#1e3a8a' }}>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>1. Item ID</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>2. Company ID</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>3. Quarter ID</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>4. Period From</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>5. Period To</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1', textAlign: 'right' }}>6. Quoted Rate</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>7. Submission Date</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>8. Submission Status</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>9. TA Verification Status</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>10. Approval Date</th>
                                  <th style={{ padding: '5px 7px', border: '1px solid #cbd5e1' }}>11. Approved By</th>
                                </tr>
                              </thead>
                              <tbody>
                                {dbRecordsForQuarter.map((rec, rIdx) => (
                                  <tr key={`${rec.itemId}-${rec.companyId}-${rIdx}`}>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{rec.itemId} ({rec.itemName})</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{rec.companyId} ({rec.companyName})</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#4c1d95' }}>{rec.quarterId}</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{rec.quotationPeriodFrom}</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{rec.quotationPeriodTo}</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: rec.taVerificationStatus === 'APPROVED' ? '#15803d' : '#64748b' }}>
                                      ₹{Number(rec.quotedRate || 0).toFixed(2)}
                                      {rec.isZeroPlaceholder ? ' (Zero Placeholder)' : ''}
                                    </td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{rec.companySubmissionDate}</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{rec.submissionStatus}</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: rec.taVerificationStatus === 'APPROVED' ? '#15803d' : rec.taVerificationStatus === 'NOT_APPROVED' ? '#b91c1c' : '#b45309' }}>
                                      {rec.taVerificationStatus}
                                    </td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{rec.approvalDate}</td>
                                    <td style={{ padding: '4px 7px', border: '1px solid #cbd5e1' }}>{rec.approvedBy}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      </div>
                    );
                  })()}

                  {/* ── AUTO-LOCK BANNER WHEN FORWARDED TO SUPERINTENDENT ── */}
                  {getCentralWorkflowStage(activeTender) >= 4 && (
                    <div
                      style={{
                        backgroundColor: '#fef2f2',
                        border: '2px solid #dc2626',
                        borderRadius: '10px',
                        padding: '0.75rem 1.15rem',
                        color: '#991b1b',
                        fontWeight: '900',
                        fontSize: '0.86rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                      }}
                    >
                      <span>🔒 LOCKED – FORWARDED TO SUPERINTENDENT (Tender Assistant Table Dimmed & Editing Disabled)</span>
                      <span style={{ backgroundColor: '#fee2e2', padding: '3px 10px', borderRadius: '6px', fontSize: '0.78rem' }}>
                        Workflow Status: {getCentralWorkflowStatusCode(activeTender)}
                      </span>
                    </div>
                  )}

                  {/* ── SECTION 3B: COMPANY-WISE LETTER LIST (DRAFT) & SECTION 4: FORWARD TO SUPERINTENDENT ── */}
                  {(() => {
                    const isTaStageLocked = activeTender.isLocked || getCentralWorkflowStage(activeTender) >= 4;
                    const groupedByCompany = {};
                    (activeTender.items || []).forEach((it) => {
                      if (!currentSelectedItemIds.includes(it.id)) return;
                      const compName = it.lowestCompany && !it.lowestCompany.includes('Pending') ? it.lowestCompany : 'MEDI SAGAR';
                      if (!groupedByCompany[compName]) {
                        groupedByCompany[compName] = { companyName: compName, itemsCount: 0, totalAmount: 0, items: [] };
                      }
                      const unitRate = Number(it.lowestRate || it.tnmscRate || 19.2);
                      const qty = Number(it.requiredQty || 1);
                      groupedByCompany[compName].itemsCount += 1;
                      groupedByCompany[compName].totalAmount += unitRate * qty;
                      groupedByCompany[compName].items.push(it);
                    });
                    const companyDraftRows = Object.values(groupedByCompany);

                    return (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem',
                          opacity: isTaStageLocked ? 0.68 : 1,
                        }}
                      >
                        <div style={{ border: '1.5px solid #fde68a', borderRadius: '12px', overflow: 'hidden', backgroundColor: isTaStageLocked ? '#f1f5f9' : '#ffffff' }}>
                          <div style={{ backgroundColor: '#fef3c7', padding: '0.65rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <span style={{ fontWeight: '900', fontSize: '0.9rem', color: '#92400e' }}>
                              ③ Company-wise Letter List (Draft)
                            </span>
                            <span style={{ fontSize: '0.76rem', fontWeight: '800', color: '#b45309' }}>
                              {isTaStageLocked
                                ? '🔒 LOCKED – FORWARDED TO SUPERINTENDENT'
                                : 'Letters will be in PENDING status until approval from Superintendent & JAO'}
                            </span>
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                              <thead>
                                <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left', color: '#0f172a' }}>
                                  <th style={{ padding: '7px 10px', border: '1px solid #cbd5e1', width: '55px', textAlign: 'center' }}>Sl.No.</th>
                                  <th style={{ padding: '7px 10px', border: '1px solid #cbd5e1' }}>Company Name</th>
                                  <th style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>No. of Items</th>
                                  <th style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Total Amount (₹)</th>
                                  <th style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Letter Status</th>
                                  <th style={{ padding: '7px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {companyDraftRows.map((cRow, idx) => (
                                  <tr key={cRow.companyName}>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{idx + 1}</td>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0f172a' }}>{cRow.companyName}</td>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{cRow.itemsCount}</td>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#15803d' }}>
                                      {cRow.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                      <span style={{ backgroundColor: isTaStageLocked ? '#fee2e2' : '#fef3c7', color: isTaStageLocked ? '#991b1b' : '#92400e', border: '1px solid #fde68a', padding: '2px 10px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '800' }}>
                                        {isTaStageLocked ? '🔒 Forwarded' : 'Pending for Approval'}
                                      </span>
                                    </td>
                                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                      <div style={{ display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                        <button
                                          type="button"
                                          onClick={() => setTaShowQuotationLetter(true)}
                                          style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #93c5fd', borderRadius: '6px', padding: '4px 10px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                                        >
                                          👁 Preview (Pending)
                                        </button>
                                        <button
                                          type="button"
                                          onClick={handleDownloadLetterPdf}
                                          style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '6px', padding: '4px 10px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                                        >
                                          📄 Draft PDF (Pending)
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* 4. Forward to Superintendent Bar */}
                        <div style={{ backgroundColor: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: '12px', padding: '0.85rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <span style={{ fontWeight: '900', fontSize: '0.92rem', color: '#991b1b' }}>
                            ④ Forward to Superintendent
                          </span>
                          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button
                              type="button"
                              disabled={isTaStageLocked}
                              onClick={() => {
                                updateTenderStatus(
                                  activeTender.id,
                                  'PENDING_SUPERINTENDENT',
                                  'Comparative Statement & Company-wise Draft Letters forwarded to Hospital Superintendent',
                                  'TA_FORWARD_SUPERINTENDENT'
                                );
                                showToast('🔒 Forwarded to Superintendent & Auto-Locked in Tender Assistant Dashboard!');
                              }}
                              style={{
                                backgroundColor: isTaStageLocked ? '#94a3b8' : '#dc2626',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '0.55rem 1.25rem',
                                fontSize: '0.83rem',
                                fontWeight: '900',
                                cursor: isTaStageLocked ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                              }}
                            >
                              {isTaStageLocked ? '🔒 Locked – Forwarded to Superintendent' : '↗ Forward to Superintendent'}
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadLetterPdf}
                              style={{ backgroundColor: '#6d28d9', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.15rem', fontSize: '0.82rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                              📄 Generate Consolidated Cover Letter (PDF)
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadSelectedItemsExcel}
                              style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.15rem', fontSize: '0.82rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                              📥 Download Excel
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* ── SECTION 5: THREE LETTER TEMPLATES + TENDER OPENING LETTER & DOWNLOAD ROW (PDF, IMAGE, EXCEL) ── */}
                  {/* Quotation letter preview: off-screen by default (render source for Download PDF / Image); shown as a pop-up on "View Letter" */}
                  <div
                    aria-hidden={!taShowQuotationLetter}
                    onClick={() => setTaShowQuotationLetter(false)}
                    style={
                      taShowQuotationLetter
                        ? { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.55)', zIndex: 9000, overflowY: 'auto', padding: '4vh 1rem' }
                        : { position: 'absolute', left: '-10000px', top: 0, width: '794px', pointerEvents: 'none' }
                    }
                  >
                    <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '794px', margin: '0 auto' }}>
                      {taShowQuotationLetter && (
                        <div style={{ backgroundColor: '#0b3558', color: '#ffffff', padding: '0.65rem 1rem', borderRadius: '10px 10px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.88rem' }}>📄 {letterData.badgeLabel || 'Quotation Letter'} – {activeTender.originalRefNo || activeTender.tenderFileNo}</strong>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              type="button"
                              disabled={taDownloadingPdf || !letterData.isValidSelection}
                              onClick={handleDownloadLetterPdf}
                              style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Download size={13} /> {taDownloadingPdf ? 'Generating PDF...' : 'Download PDF (A4)'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTaShowQuotationLetter(false)}
                              style={{ backgroundColor: '#f1f5f9', color: '#0f172a', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                              ✕ Close
                            </button>
                          </div>
                        </div>
                      )}

                    {/* Validation Message if fewer than 2 items are selected */}
                    {!letterData.isValidSelection ? (
                      <div
                        style={{
                          backgroundColor: '#fef2f2',
                          border: '2px solid #f87171',
                          borderRadius: '10px',
                          padding: '1.25rem',
                          color: '#991b1b',
                          fontWeight: '800',
                          fontSize: '0.88rem',
                          textAlign: 'center',
                        }}
                      >
                        <AlertCircle size={22} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
                        {letterData.validationMessage}
                      </div>
                    ) : (
                      /* OFFICIAL A4 PORTRAIT HOSPITAL LETTER PREVIEW (NO LOGO / EMBLEM) */
                      <div
                        ref={taLetterPreviewRef}
                        style={{
                          maxWidth: '794px',
                          margin: '0 auto',
                          backgroundColor: '#ffffff',
                          border: `2.5px solid ${letterData.accentBorder}`,
                          borderRadius: '4px',
                          padding: '2.2rem 2.5rem',
                          boxSizing: 'border-box',
                          color: '#0f172a',
                          fontFamily: "'Times New Roman', Georgia, serif",
                          lineHeight: 1.5,
                          boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
                        }}
                      >
                        {/* 1. Mandatory Official Hospital Letterhead (NO Emblem or Government Logo) */}
                        <div
                          style={{
                            textAlign: 'center',
                            borderBottom: `2px solid ${letterData.accentBorder}`,
                            paddingBottom: '0.65rem',
                            marginBottom: '0.85rem',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '1.35rem',
                              fontWeight: '900',
                              color: '#0b3558',
                              letterSpacing: '0.03em',
                            }}
                          >
                            GOVERNMENT HOSPITAL, VIRUDHACHALAM
                          </div>
                          <div
                            style={{
                              fontSize: '1rem',
                              fontWeight: '800',
                              color: '#1e3a8a',
                              letterSpacing: '0.04em',
                              marginTop: '2px',
                            }}
                          >
                            CUDDALORE DISTRICT – 606001
                          </div>
                        </div>

                        {/* 2. Reference Number & Date Row (DD-MM-YYYY) */}
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            fontSize: '0.92rem',
                            fontWeight: '800',
                            color: '#0b3558',
                            marginBottom: '0.85rem',
                          }}
                        >
                          <div>{letterData.refNo}</div>
                          <div>Dated: {letterData.letterDate}</div>
                        </div>

                        {/* 3. Official Sender (From) & Dynamic Company Recipient (To) */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '1.5rem',
                            fontSize: '0.9rem',
                            marginBottom: '0.9rem',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: '800', color: '#0b3558', marginBottom: '2px' }}>From</div>
                            <div style={{ fontWeight: '700' }}>The Chief Civil Surgeon Medical Officer,</div>
                            <div>Government Hospital,</div>
                            <div>Virudhachalam – 606001,</div>
                            <div>Cuddalore District.</div>
                          </div>

                          <div>
                            <div style={{ fontWeight: '800', color: '#0b3558', marginBottom: '2px' }}>To</div>
                            <div style={{ fontWeight: '800' }}>M/s. {letterData.company.name}</div>
                            {letterData.company.address && <div>{letterData.company.address}</div>}
                            {letterData.company.cityStatePin && <div>{letterData.company.cityStatePin}</div>}
                            <div>
                              <strong>Email ID:</strong> {letterData.company.email}
                            </div>
                            {letterData.company.gstin && (
                              <div>
                                <strong>GST No.:</strong> {letterData.company.gstin}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 4. Salutation */}
                        <div style={{ fontSize: '0.92rem', fontWeight: '700', marginBottom: '0.55rem' }}>Sir,</div>

                        {/* 5. Bordered Subject Box with First Two Selected Items */}
                        <div
                          style={{
                            backgroundColor: letterData.subBoxBg,
                            border: `1.5px solid ${letterData.subBoxBorder}`,
                            borderRadius: '6px',
                            padding: '0.6rem 0.9rem',
                            marginBottom: '0.85rem',
                            fontSize: '0.9rem',
                            fontWeight: '800',
                            color: '#0f172a',
                          }}
                        >
                          <span style={{ color: '#0b3558', marginRight: '6px' }}>Sub:</span>
                          {letterData.subject}
                        </div>

                        {/* 6. Body Paragraphs */}
                        {letterData.bodyParagraphs.map((para, pIdx) => (
                          <p
                            key={pIdx}
                            style={{
                              textIndent: '2rem',
                              margin: '0 0 0.75rem 0',
                              fontSize: '0.88rem',
                              textAlign: 'justify',
                            }}
                          >
                            {para}
                          </p>
                        ))}

                        {/* 7. Bordered Quotation Quarter & Quotation Period Section (Mandatory Period Display) */}
                        <div
                          style={{
                            backgroundColor: letterData.subBoxBg,
                            border: `1.5px solid ${letterData.subBoxBorder}`,
                            borderRadius: '6px',
                            padding: '0.55rem 0.9rem',
                            marginBottom: '0.9rem',
                            textAlign: 'center',
                            fontWeight: '800',
                            fontSize: '0.9rem',
                            color: '#0b3558',
                            lineHeight: 1.5,
                          }}
                        >
                          <div>Quotation Quarter: {letterData.quarterLabel}</div>
                          <div>Quotation Period: {letterData.quotationPeriodDisplay}</div>
                          {letterData.templateType === 'TENDER_OPENING' && (
                            <div style={{ color: '#b91c1c', marginTop: '2px' }}>
                              Tender Opening Date: {letterData.openingDate}
                            </div>
                          )}
                        </div>

                        {/* 8. Selected Items Table (Strictly 4 Columns: Sl. No. | Name of the Items | Unit | Required Quantity or Work Details) */}
                        <table
                          style={{
                            width: '100%',
                            tableLayout: 'auto',
                            borderCollapse: 'collapse',
                            fontSize: '0.84rem',
                            marginBottom: '1rem',
                          }}
                        >
                          <thead>
                            <tr style={{ backgroundColor: '#dbeafe', color: '#0b3558' }}>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 8px', width: '1%', textAlign: 'center', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                Sl. No.
                              </th>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 10px', width: 'auto', textAlign: 'left', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                Name of the Items
                              </th>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 8px', width: '1%', textAlign: 'center', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                {letterData.tableThirdColHeader}
                              </th>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 10px', width: '1%', textAlign: 'center', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                {letterData.tableFourthColHeader}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {letterData.selectedItems.map((it, sIdx) => (
                              <tr key={it.id}>
                                <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                  {sIdx + 1}
                                </td>
                                <td style={{ border: '1px solid #475569', padding: '6px 10px', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                  {it.itemName}
                                </td>
                                <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                  {it.unit}
                                </td>
                                <td style={{ border: '1px solid #475569', padding: '6px 10px', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                  {letterData.templateType === 'REPAIR_RECTIFICATION'
                                    ? it.workDetails || 'Repair / Service as required'
                                    : it.requiredQty}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {/* 9. Terms and Conditions */}
                        <div style={{ marginBottom: '1.1rem', fontSize: '0.84rem' }}>
                          <div
                            style={{
                              fontWeight: '800',
                              textDecoration: 'underline',
                              color: '#0b3558',
                              marginBottom: '4px',
                            }}
                          >
                            Terms and Conditions:
                          </div>
                          <ol style={{ margin: 0, paddingLeft: '1.25rem', lineHeight: 1.45 }}>
                            {letterData.terms.map((term, tIdx) => (
                              <li key={tIdx} style={{ marginBottom: '3px' }}>
                                {term}
                              </li>
                            ))}
                          </ol>
                        </div>

                        {/* 10. Signature Block, Enclosures & Copy To */}
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-end',
                            marginTop: '1.25rem',
                            fontSize: '0.86rem',
                          }}
                        >
                          <div>
                            <div style={{ marginBottom: '6px' }}>
                              <strong>Encl:</strong> {letterData.enclosureText}
                            </div>
                            <div style={{ fontWeight: '800', color: '#0b3558' }}>Copy to:</div>
                            <div>1. The Store Officer, Government Hospital, Virudhachalam.</div>
                            <div>2. Office Copy.</div>
                          </div>

                          <div style={{ textAlign: 'center', minWidth: '250px' }}>
                            <div style={{ marginBottom: '4px' }}>Thanking you,</div>
                            <div style={{ marginBottom: '1.8rem' }}>Yours faithfully,</div>
                            <div style={{ fontWeight: '900', color: '#0b3558' }}>
                              Chief Civil Surgeon Medical Officer,
                            </div>
                            <div>Government Hospital,</div>
                            <div>Virudhachalam – 606001.</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  </div>

                  {/* ── REQUIREMENT LETTER (A4): off-screen render source for Download PDF; shown as a pop-up on "View Letter" ── */}
                  {(() => {
                    const wmoLetter = getOfficialLetterDetails(activeTender.category, activeTender.items);
                    const doctorLine = activeTender.doctorName?.trim() || '________________________';
                    const wardLine = resolveFullWardName(activeTender.fullWardName || activeTender.wardName, activeTender.wardCode);
                    const refDateLine = activeTender.originalRefNo || activeTender.tenderFileNo;
                    const attachedFileName = activeTender.uploadedFileName || '';
                    return (
                      <div
                        aria-hidden={!taShowWmoLetter}
                        onClick={() => setTaShowWmoLetter(false)}
                        style={
                          taShowWmoLetter
                            ? { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.55)', zIndex: 9000, overflowY: 'auto', padding: '4vh 1rem' }
                            : { position: 'absolute', left: '-10000px', top: 0, width: '794px', pointerEvents: 'none' }
                        }
                      >
                        <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '794px', margin: '0 auto' }}>
                          {taShowWmoLetter && (
                            <div style={{ backgroundColor: '#0b3558', color: '#ffffff', padding: '0.65rem 1rem', borderRadius: '10px 10px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.88rem' }}>📄 Requirement Letter – {refDateLine}</strong>
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button
                                  type="button"
                                  disabled={taDownloadingWmo}
                                  onClick={handleDownloadRequirementLetterPdf}
                                  style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                >
                                  <Download size={13} /> {taDownloadingWmo ? 'Generating PDF...' : 'Download PDF (A4)'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTaShowWmoLetter(false)}
                                  style={{ backgroundColor: '#f1f5f9', color: '#0f172a', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
                                >
                                  ✕ Close
                                </button>
                              </div>
                            </div>
                          )}
                          <div
                            ref={taWmoLetterRef}
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              backgroundColor: '#ffffff',
                              border: '2px solid #334155',
                              padding: '28px 34px',
                              color: '#0f172a',
                              lineHeight: 1.65,
                              fontFamily: "'Noto Sans Tamil', 'Latha', 'Vijaya', 'Arial Unicode MS', sans-serif",
                            }}
                          >
                            <div style={{ width: 'fit-content', margin: '0 auto 12px', padding: '6px 26px', borderRadius: '8px', backgroundColor: wmoLetter.badgeBg, color: wmoLetter.badgeColor, fontWeight: '800', fontSize: '18px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              {wmoLetter.badgeTitle}
                            </div>
                            <div style={{ textAlign: 'center', fontWeight: '800', fontSize: '16px', marginBottom: '18px' }}>
                              அரசு மருத்துவமனை, விருத்தாசலம், கடலூர் மாவட்டம்.
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '24px', marginBottom: '16px', fontSize: '14px' }}>
                              <div style={{ width: '48%' }}>
                                <div style={{ fontWeight: '800', marginBottom: '4px' }}>அனுப்புநர்,</div>
                                <div>மருத்துவ அலுவலர்: {doctorLine}</div>
                                <div>வார்டு பெயர்: {wardLine}</div>
                                <div>அரசு மருத்துவமனை,</div>
                                <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
                              </div>
                              <div style={{ width: '48%' }}>
                                <div style={{ fontWeight: '800', marginBottom: '4px' }}>பெறுநர்,</div>
                                <div>முதன்மைக் குடிமை மருத்துவ அலுவலர்,</div>
                                <div>அரசு மருத்துவமனை,</div>
                                <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', margin: '12px 0' }}>
                              <span style={{ fontWeight: '800', fontSize: '14px', whiteSpace: 'nowrap' }}>ஐயா,</span>
                              <span style={{ flex: 1, textAlign: 'center', fontWeight: '800', fontSize: '14px', color: '#b91c1c', borderBottom: '1.5px solid #16a34a', paddingBottom: '2px', whiteSpace: 'nowrap' }}>
                                {refDateLine}
                              </span>
                            </div>

                            <div style={{ marginLeft: '28px', marginBottom: '14px', fontWeight: '800', fontSize: '14.5px' }}>
                              பொருள்: {wmoLetter.subject}
                            </div>

                            {wmoLetter.paragraphs.map((p, idx) => (
                              <div key={idx} style={{ textIndent: '36px', fontSize: '14px', marginBottom: '10px', textAlign: 'justify' }}>
                                {p}
                              </div>
                            ))}

                            <div style={{ fontSize: '14px', margin: '14px 0 10px' }}>
                              <strong>இணைப்பு:</strong> {wmoLetter.attachmentLabel}
                              {attachedFileName ? ` (Uploaded File: ${attachedFileName})` : ''}
                            </div>

                            <table style={{ width: '100%', tableLayout: 'auto', borderCollapse: 'collapse', fontSize: '13px', marginTop: '10px' }}>
                              <thead>
                                <tr>
                                  <th style={{ width: '1%', border: '1px solid #475569', padding: '6px 9px', backgroundColor: '#dbeafe', fontWeight: '800', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>Sl. No.</th>
                                  <th style={{ width: '1%', border: '1px solid #475569', padding: '6px 9px', backgroundColor: '#dbeafe', fontWeight: '800', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>Batch No.</th>
                                  <th style={{ width: 'auto', border: '1px solid #475569', padding: '6px 10px', backgroundColor: '#dbeafe', fontWeight: '800', textAlign: 'left', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>Name of the Items</th>
                                  <th style={{ width: '1%', border: '1px solid #475569', padding: '6px 9px', backgroundColor: '#dbeafe', fontWeight: '800', textAlign: 'center', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>Unit</th>
                                  <th style={{ width: '1%', border: '1px solid #475569', padding: '6px 9px', backgroundColor: '#dbeafe', fontWeight: '800', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>Required Qty</th>
                                </tr>
                              </thead>
                              <tbody>
                                {wmoLetter.tableRows.map((row) => (
                                  <tr key={row.slNo}>
                                    <td style={{ border: '1px solid #475569', padding: '6px 9px', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{row.slNo}</td>
                                    <td style={{ border: '1px solid #475569', padding: '6px 9px', textAlign: 'center', fontWeight: '700', color: '#b91c1c', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{row.batchNo}</td>
                                    <td style={{ border: '1px solid #475569', padding: '6px 10px', fontWeight: '700', textAlign: 'left', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{row.itemName}</td>
                                    <td style={{ border: '1px solid #475569', padding: '6px 9px', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{row.unit}</td>
                                    <td style={{ border: '1px solid #475569', padding: '6px 9px', textAlign: 'center', fontWeight: '700', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{row.requiredQty}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
                              <div style={{ textAlign: 'center', fontSize: '14px', fontWeight: '700', paddingBottom: '4px' }}>
                                <div>இப்படிக்கு,</div>
                                <div style={{ marginTop: '24px' }}>மருத்துவ அலுவலர்: {doctorLine}</div>
                                <div style={{ marginTop: '4px' }}>வார்டு பெயர்: {wardLine}</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* ── CONFIRMATION & WORKFLOW MODALS FOR TENDER ASSISTANT ── */}
                  {/* 1. Section 3, 4, 5 & 6: Send Quotation Emails – Company-Wise Display, OTP Entry, Same-OTP Resend & Proceed Modal */}
                  {(taEmailConfirmModalOpen || taOtpModalOpen) && (
                    <div
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15,23,42,0.62)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '14px',
                          maxWidth: '1380px',
                          width: '96vw',
                          maxHeight: '92vh',
                          overflowY: 'auto',
                          padding: '1.35rem 1.5rem',
                          boxShadow: '0 18px 42px rgba(0,0,0,0.32)',
                          border: '2px solid #1e3a8a',
                        }}
                      >
                        {/* Modal Top Header */}
                        {(() => {
                          const availableToAddCompanies = unlinkedCandidateCompanies;
                          const displayedModalCompanies = activeCompanies;
                          const modalCheckedIds =
                            taModalSelectedCompIds !== null ? taModalSelectedCompIds : currentSelectedCompIds;
                          const isAllModalChecked =
                            displayedModalCompanies.length > 0 &&
                            displayedModalCompanies.every((c) => modalCheckedIds.includes(c.id));
                          const checkedEligibleCount = displayedModalCompanies.filter((c) =>
                            modalCheckedIds.includes(c.id)
                          ).length;

                          const previouslySentEmailsForTender = (() => {
                            const refNo = getOfficialRefNo(activeTender);
                            const fromLogs = (emailLogs || []).filter(
                              (log) =>
                                (log.refNo === refNo || log.tenderNo === activeTender.tenderFileNo) &&
                                String(log.event || '').includes('QUOTATION_INVITATION')
                            );
                            if (fromLogs.length > 0) return fromLogs;
                            return Object.values(quarterDispatches || {})
                              .filter((d) => d && d.status === 'Sent')
                              .map((d, idx) => ({
                                id: `disp-${d.companyId || idx}`,
                                sentAt: `${toDashFormat(d.sentDate || getBritishDateNow())} ${d.sentTime || ''}`.trim(),
                                companyName: d.companyName || '',
                                companyEmail: d.email || '',
                                to: `${d.companyName || ''} <${d.email || ''}>`,
                                quarterLabel: d.quarterLabel || getQuarterFullLabel(activeQuarter || 'Quarter 3'),
                                quotationPeriod: d.quotationPeriodRange || activeQuarterDisplay || '',
                                subject:
                                  d.subject ||
                                  `[Quotation Quarter: ${getQuarterFullLabel(activeQuarter || 'Quarter 3')}] Quotation Request (${refNo})`,
                                status: d.deliveryStatus || d.status || 'Sent',
                              }));
                          })();

                          return (
                            <>
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'flex-start',
                                  gap: '1rem',
                                  flexWrap: 'wrap',
                                  borderBottom: '2px solid #e2e8f0',
                                  paddingBottom: '0.85rem',
                                  marginBottom: '0.95rem',
                                }}
                              >
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                                    <h3 style={{ margin: 0, color: '#0b3558', fontSize: '1.12rem', fontWeight: '900' }}>
                                      Quotation &amp; Email + — Tender Dates, Quarter Selection &amp; Company Email Dispatch
                                    </h3>
                                    <span
                                      style={{
                                        backgroundColor: activeQuarter ? '#6d28d9' : '#b91c1c',
                                        color: '#ffffff',
                                        padding: '3px 10px',
                                        borderRadius: '999px',
                                        fontSize: '0.75rem',
                                        fontWeight: '800',
                                      }}
                                    >
                                      {activeQuarter ? `${getQuarterFullLabel(activeQuarter)} (${activeQuarterDisplay})` : 'Quarter Not Selected'}
                                    </span>
                                    <span
                                      style={{
                                        backgroundColor: '#dcfce7',
                                        color: '#166534',
                                        border: '1px solid #86efac',
                                        padding: '2px 9px',
                                        borderRadius: '6px',
                                        fontSize: '0.73rem',
                                        fontWeight: '800',
                                      }}
                                    >
                                      ✓ Forwarded by Chief Pharmacist
                                    </span>
                                  </div>
                                  <p style={{ margin: '4px 0 0', fontSize: '0.79rem', color: '#475569' }}>
                                    Tender Ref: <strong>{activeTender.tenderFileNo}</strong> ({getOfficialRefNo(activeTender)}) | Period:{' '}
                                    <strong>
                                      {activeQuarter ? `${getQuarterFullLabel(activeQuarter)} — ${activeQuarterDisplay}` : 'Select Quarter in Email Send Tab'}
                                    </strong>{' '}
                                    | Scheduled Opening Date: <strong>{toDashFormat(activeTender.tenderOpeningDate)}</strong>
                                  </p>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTaEmailConfirmModalOpen(false);
                                      setTaOtpModalOpen(false);
                                    }}
                                    style={{
                                      background: '#f1f5f9',
                                      border: '1px solid #cbd5e1',
                                      cursor: 'pointer',
                                      color: '#475569',
                                      padding: '5px',
                                      borderRadius: '7px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                    title="Close Modal"
                                  >
                                    <X size={18} />
                                  </button>
                                </div>
                              </div>

                              {/* ── TWO-TAB NAVIGATION BAR AT TOP OF QUOTATION & EMAIL (+) WINDOW ── */}
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.65rem',
                                  marginBottom: '1rem',
                                  backgroundColor: '#f1f5f9',
                                  padding: '6px',
                                  borderRadius: '10px',
                                  border: '1px solid #cbd5e1',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => setTaQuotationEmailTab('EMAIL_SEND')}
                                  style={{
                                    flex: 1,
                                    padding: '0.65rem 1.2rem',
                                    borderRadius: '8px',
                                    border: taQuotationEmailTab === 'EMAIL_SEND' ? '2px solid #1e3a8a' : '1px solid transparent',
                                    backgroundColor: taQuotationEmailTab === 'EMAIL_SEND' ? '#0b3558' : '#ffffff',
                                    color: taQuotationEmailTab === 'EMAIL_SEND' ? '#ffffff' : '#334155',
                                    fontWeight: '900',
                                    fontSize: '0.88rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    boxShadow: taQuotationEmailTab === 'EMAIL_SEND' ? '0 3px 10px rgba(11,53,88,0.25)' : 'none',
                                    transition: 'all 0.15s ease',
                                  }}
                                >
                                  <Calendar size={16} /> 1. Email Send (Tender Dates &amp; Quarter Selection)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTaQuotationEmailTab('EMAIL')}
                                  style={{
                                    flex: 1,
                                    padding: '0.65rem 1.2rem',
                                    borderRadius: '8px',
                                    border: taQuotationEmailTab === 'EMAIL' ? '2px solid #1d4ed8' : '1px solid transparent',
                                    backgroundColor: taQuotationEmailTab === 'EMAIL' ? '#1d4ed8' : '#ffffff',
                                    color: taQuotationEmailTab === 'EMAIL' ? '#ffffff' : '#334155',
                                    fontWeight: '900',
                                    fontSize: '0.88rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    boxShadow: taQuotationEmailTab === 'EMAIL' ? '0 3px 10px rgba(29,78,216,0.25)' : 'none',
                                    transition: 'all 0.15s ease',
                                  }}
                                >
                                  <Send size={16} /> 2. Email (Company Selection, Email Content &amp; Status)
                                </button>
                              </div>

                              {/* ══════════════════════════════════════════════════════════════════════════════
                                  TAB 1: EMAIL SEND TAB (All 8 Required Date & Quarter Items on the Same Page)
                                 ══════════════════════════════════════════════════════════════════════════════ */}
                              {taQuotationEmailTab === 'EMAIL_SEND' && (
                                <div
                                  style={{
                                    backgroundColor: '#f8fafc',
                                    borderRadius: '12px',
                                    padding: '1.15rem 1.25rem',
                                    border: '1.5px solid #cbd5e1',
                                    marginBottom: '0.5rem',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: '0.6rem',
                                      marginBottom: '1rem',
                                      paddingBottom: '0.65rem',
                                      borderBottom: '1px solid #e2e8f0',
                                    }}
                                  >
                                    <div>
                                      <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '900', color: '#0b3558', display: 'flex', alignItems: 'center', gap: '7px' }}>
                                        <Calendar size={17} color="#1d4ed8" /> Email Send – Tender Date Entry, Quarter Selection &amp; Quotation Period
                                      </h4>
                                      <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '3px' }}>
                                        Configure all 7 workflow dates and quarter period settings below, then click <strong>Save Tender Dates</strong>.
                                      </div>
                                    </div>
                                    <span
                                      style={{
                                        backgroundColor: activeQuarter ? '#ede9fe' : '#fef2f2',
                                        color: activeQuarter ? '#5b21b6' : '#b91c1c',
                                        border: `1px solid ${activeQuarter ? '#c4b5fd' : '#fecaca'}`,
                                        borderRadius: '8px',
                                        padding: '4px 10px',
                                        fontSize: '0.74rem',
                                        fontWeight: '800',
                                      }}
                                    >
                                      {activeQuarter
                                        ? `✓ Selected: ${getQuarterFullLabel(activeQuarter)} (${activeQuarterDisplay})`
                                        : '⚠ Please Select Quarter (Q1–Q4)'}
                                    </span>
                                  </div>

                                  <div
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                                      gap: '0.9rem',
                                      alignItems: 'stretch',
                                    }}
                                  >
                                    {/* 1. WMO Requirement Letter Date (Auto) */}
                                    <div
                                      style={{
                                        backgroundColor: '#f0fdf4',
                                        border: '1px solid #bbf7d0',
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#166534', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>1. WMO Requirement Letter Date</span>
                                        <span style={{ backgroundColor: '#dcfce7', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem' }}>Auto Fetched</span>
                                      </div>
                                      <input
                                        type="text"
                                        readOnly
                                        value={wmoRequirementLetterDate}
                                        style={{
                                          width: '100%',
                                          boxSizing: 'border-box',
                                          padding: '7px 10px',
                                          borderRadius: '6px',
                                          border: '1px solid #86efac',
                                          backgroundColor: '#ffffff',
                                          color: '#14532d',
                                          fontWeight: '800',
                                          fontSize: '0.84rem',
                                          cursor: 'not-allowed',
                                        }}
                                      />
                                    </div>

                                    {/* 2. CP Forwarded Date (Auto) */}
                                    <div
                                      style={{
                                        backgroundColor: '#f0fdf4',
                                        border: '1px solid #bbf7d0',
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#166534', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>2. CP Forwarded Date</span>
                                        <span style={{ backgroundColor: '#dcfce7', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem' }}>Auto Fetched</span>
                                      </div>
                                      <input
                                        type="text"
                                        readOnly
                                        value={cpForwardedDate}
                                        style={{
                                          width: '100%',
                                          boxSizing: 'border-box',
                                          padding: '7px 10px',
                                          borderRadius: '6px',
                                          border: '1px solid #86efac',
                                          backgroundColor: '#ffffff',
                                          color: '#14532d',
                                          fontWeight: '800',
                                          fontSize: '0.84rem',
                                          cursor: 'not-allowed',
                                        }}
                                      />
                                    </div>

                                    {/* 3. Quotation Email Sent Date (Auto Updated After Sending Email) */}
                                    <div
                                      style={{
                                        backgroundColor: quotationEmailSentDate === 'Pending Email Send' ? '#fff7ed' : '#f0fdf4',
                                        border: `1px solid ${quotationEmailSentDate === 'Pending Email Send' ? '#fed7aa' : '#bbf7d0'}`,
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontSize: '0.73rem',
                                          fontWeight: '800',
                                          color: quotationEmailSentDate === 'Pending Email Send' ? '#9a3412' : '#166534',
                                          marginBottom: '5px',
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                        }}
                                      >
                                        <span>3. Quotation Email Sent Date</span>
                                        <span
                                          style={{
                                            backgroundColor: quotationEmailSentDate === 'Pending Email Send' ? '#ffedd5' : '#dcfce7',
                                            padding: '1px 6px',
                                            borderRadius: '4px',
                                            fontSize: '0.65rem',
                                          }}
                                        >
                                          Auto Updated
                                        </span>
                                      </div>
                                      <input
                                        type="text"
                                        readOnly
                                        value={quotationEmailSentDate}
                                        style={{
                                          width: '100%',
                                          boxSizing: 'border-box',
                                          padding: '7px 10px',
                                          borderRadius: '6px',
                                          border: `1px solid ${quotationEmailSentDate === 'Pending Email Send' ? '#fdba74' : '#86efac'}`,
                                          backgroundColor: '#ffffff',
                                          color: quotationEmailSentDate === 'Pending Email Send' ? '#c2410c' : '#14532d',
                                          fontWeight: '800',
                                          fontSize: '0.84rem',
                                          cursor: 'not-allowed',
                                        }}
                                      />
                                    </div>

                                    {/* 4. Quotation Submission Last Date (Date Selection - Strictly DD-MM-YYYY) */}
                                    <div
                                      style={{
                                        backgroundColor: '#eff6ff',
                                        border: '1.5px solid #93c5fd',
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#1e3a8a', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>4. Quotation Submission Last Date *</span>
                                        <span style={{ backgroundColor: '#dbeafe', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem' }}>
                                          DD-MM-YYYY
                                        </span>
                                      </div>
                                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                        <input
                                          type="text"
                                          disabled={activeTender.isLocked}
                                          placeholder="DD-MM-YYYY"
                                          value={taLastDateStr}
                                          onChange={(e) => setTaLastDateStr(e.target.value.replace(/\//g, '-'))}
                                          onBlur={(e) => {
                                            const formatted = toDashFormat(e.target.value);
                                            if (formatted) setTaLastDateStr(formatted);
                                          }}
                                          style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '6px 34px 6px 9px',
                                            borderRadius: '6px',
                                            border: '1.5px solid #2563eb',
                                            backgroundColor: '#ffffff',
                                            color: '#0f172a',
                                            fontWeight: '800',
                                            fontSize: '0.84rem',
                                          }}
                                        />
                                        <div
                                          style={{
                                            position: 'absolute',
                                            right: '6px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '24px',
                                            height: '24px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            pointerEvents: activeTender.isLocked ? 'none' : 'auto',
                                          }}
                                          title="Pick Date (DD-MM-YYYY)"
                                        >
                                          <Calendar size={15} color="#1e3a8a" style={{ pointerEvents: 'none' }} />
                                          <input
                                            type="date"
                                            disabled={activeTender.isLocked}
                                            value={toIsoDateFormat(taLastDateStr)}
                                            onChange={(e) => {
                                              if (e.target.value) setTaLastDateStr(toDashFormat(e.target.value));
                                            }}
                                            onClick={(e) => {
                                              try {
                                                if (e.currentTarget.showPicker) e.currentTarget.showPicker();
                                              } catch {}
                                            }}
                                            style={{
                                              position: 'absolute',
                                              inset: 0,
                                              width: '100%',
                                              height: '100%',
                                              opacity: 0,
                                              cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                            }}
                                          />
                                        </div>
                                      </div>
                                    </div>

                                    {/* 5. Tender Open Date (Date Selection - Strictly DD-MM-YYYY) */}
                                    <div
                                      style={{
                                        backgroundColor: '#eff6ff',
                                        border: '1.5px solid #93c5fd',
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#1e3a8a', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>5. Tender Open Date *</span>
                                        <span style={{ backgroundColor: '#dbeafe', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem' }}>
                                          DD-MM-YYYY
                                        </span>
                                      </div>
                                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                        <input
                                          type="text"
                                          disabled={activeTender.isLocked}
                                          placeholder="DD-MM-YYYY"
                                          value={taOpenDateStr}
                                          onChange={(e) => setTaOpenDateStr(e.target.value.replace(/\//g, '-'))}
                                          onBlur={(e) => {
                                            const formatted = toDashFormat(e.target.value);
                                            if (formatted) setTaOpenDateStr(formatted);
                                          }}
                                          style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '6px 34px 6px 9px',
                                            borderRadius: '6px',
                                            border: '1.5px solid #2563eb',
                                            backgroundColor: '#ffffff',
                                            color: '#0f172a',
                                            fontWeight: '800',
                                            fontSize: '0.84rem',
                                          }}
                                        />
                                        <div
                                          style={{
                                            position: 'absolute',
                                            right: '6px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '24px',
                                            height: '24px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            pointerEvents: activeTender.isLocked ? 'none' : 'auto',
                                          }}
                                          title="Pick Date (DD-MM-YYYY)"
                                        >
                                          <Calendar size={15} color="#1e3a8a" style={{ pointerEvents: 'none' }} />
                                          <input
                                            type="date"
                                            disabled={activeTender.isLocked}
                                            value={toIsoDateFormat(taOpenDateStr)}
                                            onChange={(e) => {
                                              if (e.target.value) setTaOpenDateStr(toDashFormat(e.target.value));
                                            }}
                                            onClick={(e) => {
                                              try {
                                                if (e.currentTarget.showPicker) e.currentTarget.showPicker();
                                              } catch {}
                                            }}
                                            style={{
                                              position: 'absolute',
                                              inset: 0,
                                              width: '100%',
                                              height: '100%',
                                              opacity: 0,
                                              cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                            }}
                                          />
                                        </div>
                                      </div>
                                    </div>

                                    {/* 6. Quarter Selection (Manual Dropdown Q1 - Q4) */}
                                    <div
                                      style={{
                                        backgroundColor: '#f5f3ff',
                                        border: '1.5px solid #c4b5fd',
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#4c1d95', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>6. Quarter Selection *</span>
                                        <span style={{ backgroundColor: '#ede9fe', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem' }}>
                                          Manual Selection
                                        </span>
                                      </div>
                                      <select
                                        value={activeQuarter || ''}
                                        onChange={(e) => handleSelectQuarterAndAutoMapPeriod(e.target.value)}
                                        style={{
                                          width: '100%',
                                          boxSizing: 'border-box',
                                          padding: '7px 9px',
                                          borderRadius: '6px',
                                          border: '1.5px solid #6d28d9',
                                          backgroundColor: '#ffffff',
                                          color: '#3b0764',
                                          fontWeight: '800',
                                          fontSize: '0.83rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        <option value="">-- Select Quarter (Q1–Q4) --</option>
                                        {QUARTER_PERIOD_OPTIONS.map((qOpt) => (
                                          <option key={qOpt.quarter} value={qOpt.quarter}>
                                            {qOpt.quarterLabel}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    {/* 7. Quotation Period (Automatically Mapped According to Selected Quarter) */}
                                    <div
                                      style={{
                                        backgroundColor: '#f5f3ff',
                                        border: '1.5px solid #c4b5fd',
                                        borderRadius: '9px',
                                        padding: '0.7rem 0.85rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.73rem', fontWeight: '800', color: '#4c1d95', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>7. Quotation Period *</span>
                                        <span style={{ backgroundColor: '#ede9fe', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem' }}>
                                          Auto Date Mapped
                                        </span>
                                      </div>
                                      <select
                                        value={taSelectedPeriodRange || activeQuarterDisplay || ''}
                                        onChange={(e) => handleSelectQuotationPeriodRange(e.target.value)}
                                        style={{
                                          width: '100%',
                                          boxSizing: 'border-box',
                                          padding: '7px 9px',
                                          borderRadius: '6px',
                                          border: '1.5px solid #6d28d9',
                                          backgroundColor: '#ffffff',
                                          color: '#3b0764',
                                          fontWeight: '800',
                                          fontSize: '0.81rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        <option value="">-- Auto-Mapped Quotation Period --</option>
                                        {QUARTER_PERIOD_OPTIONS.map((qOpt) => (
                                          <option key={qOpt.periodDisplay} value={qOpt.periodDisplay}>
                                            {qOpt.periodDisplay} ({qOpt.code})
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    {/* 8. Save Tender Dates Button */}
                                    <div
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'flex-end',
                                        gap: '6px',
                                      }}
                                    >
                                      <button
                                        type="button"
                                        disabled={activeTender.isLocked}
                                        onClick={handleSaveTenderDatesInAssistant}
                                        style={{
                                          width: '100%',
                                          padding: '10px 12px',
                                          borderRadius: '8px',
                                          border: 'none',
                                          backgroundColor: activeTender.isLocked ? '#94a3b8' : '#1d4ed8',
                                          color: '#ffffff',
                                          fontWeight: '900',
                                          fontSize: '0.84rem',
                                          cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                          boxShadow: '0 2px 6px rgba(29,78,216,0.28)',
                                        }}
                                      >
                                        💾 Save Tender Dates
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setTaQuotationEmailTab('EMAIL')}
                                        style={{
                                          width: '100%',
                                          padding: '7px 12px',
                                          borderRadius: '8px',
                                          border: '1.5px solid #0b3558',
                                          backgroundColor: '#ffffff',
                                          color: '#0b3558',
                                          fontWeight: '800',
                                          fontSize: '0.78rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        Next: Go to Email Tab →
                                      </button>
                                    </div>
                                  </div>

                                  {taQuarterMismatchError && (
                                    <div
                                      style={{
                                        marginTop: '0.9rem',
                                        padding: '0.55rem 0.85rem',
                                        borderRadius: '8px',
                                        fontSize: '0.8rem',
                                        fontWeight: '800',
                                        backgroundColor: '#fef2f2',
                                        color: '#991b1b',
                                        border: '1px solid #fecaca',
                                      }}
                                    >
                                      {taQuarterMismatchError}
                                    </div>
                                  )}

                                  {/* Modal Footer inside Email Send Tab */}
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: '0.75rem',
                                      marginTop: '1.15rem',
                                      paddingTop: '0.85rem',
                                      borderTop: '1px solid #cbd5e1',
                                    }}
                                  >
                                    <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                                       Quarter Selection maps automatically: <strong>Q1</strong> (01/04/2026 to 30/06/2026), <strong>Q2</strong> (01/07/2026 to 30/09/2026), <strong>Q3</strong> (01/10/2026 to 31/12/2026), <strong>Q4</strong> (01/01/2027 to 31/03/2027).
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.6rem' }}>
                                      <button
                                        type="button"
                                        onClick={() => setTaQuotationEmailTab('EMAIL')}
                                        style={{
                                          padding: '0.52rem 1.2rem',
                                          borderRadius: '8px',
                                          border: 'none',
                                          backgroundColor: '#15803d',
                                          color: '#ffffff',
                                          fontWeight: '800',
                                          fontSize: '0.82rem',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                        }}
                                      >
                                        <Send size={14} /> Open Email Tab →
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setTaEmailConfirmModalOpen(false);
                                          setTaOtpModalOpen(false);
                                        }}
                                        style={{
                                          padding: '0.52rem 1.2rem',
                                          borderRadius: '8px',
                                          border: 'none',
                                          backgroundColor: '#0b3558',
                                          color: '#ffffff',
                                          fontWeight: '800',
                                          fontSize: '0.8rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        Close Window
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* ══════════════════════════════════════════════════════════════════════════════
                                  TAB 2: EMAIL TAB (Company Selection, Email Address, Subject, Content, Send, Status & Previously Sent Details)
                                 ══════════════════════════════════════════════════════════════════════════════ */}
                              {taQuotationEmailTab === 'EMAIL' && (
                                <>
                                  {/* ══════════════════════════════════════════════════════════════════════════════
                                      DASHBOARD – EMAIL REGISTRATION & 6-DIGIT OTP VERIFICATION
                                      Workflow: Dashboard – Email Registration -> Send 6-Digit OTP -> Enter OTP -> Verify OTP -> Email Verified -> Enable Email Sending
                                     ══════════════════════════════════════════════════════════════════════════════ */}
                                  <div
                                    style={{
                                      backgroundColor: '#eff6ff',
                                      border: '1.5px solid #60a5fa',
                                      borderRadius: '10px',
                                      padding: '0.9rem 1.1rem',
                                      marginBottom: '0.95rem',
                                    }}
                                    data-tick={taVerifiedEmailTick}
                                  >
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        gap: '0.5rem',
                                        marginBottom: '0.6rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.86rem', fontWeight: '900', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <KeyRound size={15} color="#dc2626" /> Dashboard – Email Registration &amp; 6-Digit OTP Verification (Mandatory Before Email Sending)
                                      </div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', backgroundColor: '#dbeafe', color: '#1e40af', padding: '3px 8px', borderRadius: '999px', border: '1px solid #93c5fd' }}>
                                          1. Email Registration → 2. Send 6-Digit OTP → 3. Enter OTP → 4. Verify OTP → 5. Email Verified → 6. Enable Email Sending
                                        </span>
                                        {taEmailRegInput && isEtenderEmailVerified(taEmailRegInput, taEmailRegCompanyId || displayedModalCompanies[0]?.id || 'global') ? (
                                          <span style={{ fontSize: '0.73rem', fontWeight: '900', backgroundColor: '#dcfce7', color: '#166534', padding: '3px 9px', borderRadius: '999px', border: '1px solid #86efac' }}>
                                            ✓ Email Verified (VERIFIED • Email Sending Enabled)
                                          </span>
                                        ) : taEmailRegInput ? (
                                          <span style={{ fontSize: '0.73rem', fontWeight: '900', backgroundColor: '#fef3c7', color: '#92400e', padding: '3px 9px', borderRadius: '999px', border: '1px solid #fcd34d' }}>
                                            ⚠️ Status: PENDING (OTP Verification Required)
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem', alignItems: 'end' }}>
                                      <div>
                                        <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '800', color: '#1e293b', marginBottom: '4px' }}>
                                          Select Company *
                                        </label>
                                        <select
                                          value={taEmailRegCompanyId}
                                          onChange={(e) => {
                                            const cid = e.target.value;
                                            setTaEmailRegCompanyId(cid);
                                            const found = displayedModalCompanies.find((c) => String(c.id) === String(cid));
                                            if (found) {
                                              handleTaSelectCompanyForEmailOtp(found);
                                            }
                                          }}
                                          style={{
                                            width: '100%',
                                            padding: '7px 10px',
                                            borderRadius: '7px',
                                            border: '1.5px solid #93c5fd',
                                            fontSize: '0.8rem',
                                            fontWeight: '700',
                                            backgroundColor: '#ffffff',
                                            color: '#0f172a',
                                          }}
                                        >
                                          <option value="">-- Select Company or Enter New Email ID --</option>
                                          {displayedModalCompanies.map((c) => (
                                            <option key={c.id} value={c.id}>
                                              {c.name} ({c.email || 'No Email'}) {isEtenderEmailVerified(c.email, c.id) ? '✓ VERIFIED' : '⚠️ PENDING'}
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div>
                                        <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: '800', color: '#1e293b', marginBottom: '4px' }}>
                                          1. Register / Update Email ID *
                                        </label>
                                        <input
                                          type="email"
                                          value={taEmailRegInput}
                                          onChange={(e) => {
                                            const val = e.target.value.trim().toLowerCase();
                                            const cid = taEmailRegCompanyId || displayedModalCompanies[0]?.id || 'global';
                                            if (val !== String(taEmailRegInput || '').trim().toLowerCase()) {
                                              // Condition 2: Email ID Modification resets previous verification status to PENDING
                                              invalidateCompanyEmailVerification(cid, val);
                                              setTaVerifiedEmailTick((t) => t + 1);
                                            }
                                            setTaEmailRegInput(val);
                                            setTaEmailRegStatusMsg(null);
                                            const sess = getEtenderEmailOtpSession(val, cid);
                                            setTaEmailRegRemainingSec(sess ? sess.remainingSeconds : 0);
                                          }}
                                          placeholder="Enter Company Email ID (e.g. vendor@gmail.com)"
                                          style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '7px 10px',
                                            borderRadius: '7px',
                                            border: '1.5px solid #60a5fa',
                                            fontSize: '0.81rem',
                                            fontWeight: '700',
                                            backgroundColor: '#ffffff',
                                            color: '#0f172a',
                                          }}
                                        />
                                      </div>

                                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                        <button
                                          type="button"
                                          disabled={taEmailRegOtpSending || !taEmailRegInput}
                                          onClick={() => handleTaSendEmailVerificationOtp(false)}
                                          style={{
                                            padding: '7px 12px',
                                            borderRadius: '7px',
                                            border: 'none',
                                            backgroundColor: taEmailRegOtpSending || !taEmailRegInput ? '#94a3b8' : '#1d4ed8',
                                            color: '#ffffff',
                                            fontWeight: '800',
                                            fontSize: '0.78rem',
                                            cursor: taEmailRegOtpSending || !taEmailRegInput ? 'not-allowed' : 'pointer',
                                            whiteSpace: 'nowrap',
                                          }}
                                        >
                                          {taEmailRegOtpSending ? 'Sending...' : '📧 Send 6-Digit OTP'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={taEmailRegOtpSending || !taEmailRegInput}
                                          onClick={() => handleTaSendEmailVerificationOtp(true)}
                                          style={{
                                            padding: '7px 11px',
                                            borderRadius: '7px',
                                            border: '1.5px solid #1d4ed8',
                                            backgroundColor: '#ffffff',
                                            color: '#1d4ed8',
                                            fontWeight: '800',
                                            fontSize: '0.77rem',
                                            cursor: taEmailRegOtpSending || !taEmailRegInput ? 'not-allowed' : 'pointer',
                                            whiteSpace: 'nowrap',
                                          }}
                                        >
                                          🔄 Resend OTP
                                        </button>
                                      </div>

                                      <div>
                                        <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', fontWeight: '800', color: '#1e293b', marginBottom: '4px' }}>
                                          <span>2. Enter 6-Digit OTP *</span>
                                          <span style={{ color: taEmailRegRemainingSec > 0 ? '#dc2626' : '#64748b' }}>
                                            {taEmailRegRemainingSec > 0
                                              ? `⏱️ ${String(Math.floor(taEmailRegRemainingSec / 60)).padStart(2, '0')}:${String(taEmailRegRemainingSec % 60).padStart(2, '0')} (5-Min Expiry)`
                                              : '⏱️ 5-Min Validity'}
                                          </span>
                                        </label>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                          <input
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={6}
                                            value={taEmailRegOtpInput}
                                            onChange={(e) => setTaEmailRegOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                            placeholder="6-Digit OTP"
                                            style={{
                                              width: '100%',
                                              boxSizing: 'border-box',
                                              padding: '7px 10px',
                                              borderRadius: '7px',
                                              border: '1.5px solid #60a5fa',
                                              fontSize: '0.84rem',
                                              fontWeight: '900',
                                              letterSpacing: '0.16em',
                                              backgroundColor: '#ffffff',
                                              color: '#0f172a',
                                            }}
                                          />
                                          <button
                                            type="button"
                                            disabled={String(taEmailRegOtpInput || '').length !== 6}
                                            onClick={handleTaVerifyEmailOtp}
                                            style={{
                                              padding: '7px 13px',
                                              borderRadius: '7px',
                                              border: 'none',
                                              backgroundColor: String(taEmailRegOtpInput || '').length === 6 ? '#15803d' : '#94a3b8',
                                              color: '#ffffff',
                                              fontWeight: '900',
                                              fontSize: '0.78rem',
                                              cursor: String(taEmailRegOtpInput || '').length === 6 ? 'pointer' : 'not-allowed',
                                              whiteSpace: 'nowrap',
                                            }}
                                          >
                                            ✅ Verify OTP
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    {taEmailRegStatusMsg && (
                                      <div
                                        style={{
                                          marginTop: '0.6rem',
                                          padding: '6px 10px',
                                          borderRadius: '7px',
                                          fontSize: '0.77rem',
                                          fontWeight: '800',
                                          backgroundColor:
                                            taEmailRegStatusMsg.type === 'success'
                                              ? '#dcfce7'
                                              : taEmailRegStatusMsg.type === 'error'
                                              ? '#fee2e2'
                                              : '#dbeafe',
                                          color:
                                            taEmailRegStatusMsg.type === 'success'
                                              ? '#166534'
                                              : taEmailRegStatusMsg.type === 'error'
                                              ? '#991b1b'
                                              : '#1e40af',
                                          border: `1px solid ${
                                            taEmailRegStatusMsg.type === 'success'
                                              ? '#86efac'
                                              : taEmailRegStatusMsg.type === 'error'
                                              ? '#fca5a5'
                                              : '#93c5fd'
                                          }`,
                                        }}
                                      >
                                        {taEmailRegStatusMsg.text}
                                      </div>
                                    )}
                                  </div>

                                  {/* Email Compose Panel: Subject, Content & Send Email Button */}
                                  <div
                                    style={{
                                      backgroundColor: '#f8fafc',
                                      border: '1.5px solid #cbd5e1',
                                      borderRadius: '10px',
                                      padding: '0.9rem 1.1rem',
                                      marginBottom: '0.95rem',
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        gap: '0.5rem',
                                        marginBottom: '0.65rem',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.86rem', fontWeight: '900', color: '#0b3558' }}>
                                        ✉️ Email Subject &amp; Email Content (Sent to Selected Companies)
                                      </div>
                                      <div style={{ fontSize: '0.75rem', color: '#475569', fontWeight: '700' }}>
                                        Selected Companies: <strong>{checkedEligibleCount} / {displayedModalCompanies.length}</strong> | Quarter:{' '}
                                        <strong style={{ color: '#6d28d9' }}>
                                          {activeQuarter ? `${getQuarterFullLabel(activeQuarter)} (${activeQuarterDisplay})` : 'Not Selected'}
                                        </strong>
                                      </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.65rem' }}>
                                      <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#1e293b', marginBottom: '4px' }}>
                                          Email Subject *
                                        </label>
                                        <input
                                          type="text"
                                          value={taEmailSubjectInput}
                                          onChange={(e) => setTaEmailSubjectInput(e.target.value)}
                                          placeholder="Enter Quotation Invitation Email Subject"
                                          style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '7px 10px',
                                            borderRadius: '7px',
                                            border: '1.5px solid #94a3b8',
                                            fontSize: '0.81rem',
                                            fontWeight: '700',
                                            color: '#0f172a',
                                            backgroundColor: '#ffffff',
                                          }}
                                        />
                                      </div>
                                      <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#1e293b', marginBottom: '4px' }}>
                                          Email Content *
                                        </label>
                                        <textarea
                                          rows={3}
                                          value={taEmailContentInput}
                                          onChange={(e) => setTaEmailContentInput(e.target.value)}
                                          placeholder="Enter Quotation Invitation Email Content"
                                          style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '7px 10px',
                                            borderRadius: '7px',
                                            border: '1.5px solid #94a3b8',
                                            fontSize: '0.79rem',
                                            fontWeight: '600',
                                            color: '#0f172a',
                                            backgroundColor: '#ffffff',
                                            resize: 'vertical',
                                          }}
                                        />
                                      </div>
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.7rem' }}>
                                      <label
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '7px',
                                          fontSize: '0.8rem',
                                          fontWeight: '800',
                                          color: '#0b3558',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isAllModalChecked}
                                          onChange={() =>
                                            handleToggleAllModalCompaniesSelect(displayedModalCompanies.map((c) => c.id))
                                          }
                                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#1d4ed8' }}
                                        />
                                        Company Selection: Select All Companies ({displayedModalCompanies.length})
                                      </label>

                                      <button
                                        type="button"
                                        disabled={activeTender.isLocked || checkedEligibleCount === 0}
                                        onClick={handleConfirmSendQuotationEmails}
                                        style={{
                                          padding: '0.52rem 1.2rem',
                                          borderRadius: '8px',
                                          border: 'none',
                                          backgroundColor:
                                            activeTender.isLocked || checkedEligibleCount === 0 ? '#94a3b8' : '#1d4ed8',
                                          color: '#ffffff',
                                          fontWeight: '900',
                                          fontSize: '0.82rem',
                                          cursor:
                                            activeTender.isLocked || checkedEligibleCount === 0
                                              ? 'not-allowed'
                                              : 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          boxShadow: '0 2px 6px rgba(29,78,216,0.28)',
                                        }}
                                      >
                                        <Send size={14} /> Send Email ({checkedEligibleCount} Selected)
                                      </button>
                                    </div>
                                  </div>

                                  {/* Section 3 Required Company-Wise Table with Checkbox, Verified & Proceed (Remove column strictly removed) */}
                                  <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px' }}>
                                    <table style={{ width: '100%', minWidth: '1320px', borderCollapse: 'collapse', fontSize: '0.79rem' }}>
                                      <thead>
                                        <tr style={{ backgroundColor: '#0b3558', color: '#ffffff', textAlign: 'left' }}>
                                          {/* 1. Selection Checkbox Column */}
                                          <th style={{ padding: '9px 8px', border: '1px solid #1e3a8a', width: '48px', minWidth: '48px', textAlign: 'center' }}>
                                            <input
                                              type="checkbox"
                                              checked={isAllModalChecked}
                                              onChange={() =>
                                                handleToggleAllModalCompaniesSelect(displayedModalCompanies.map((c) => c.id))
                                              }
                                              title="Select / Deselect All Companies"
                                              style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#1d4ed8' }}
                                            />
                                          </th>
                                          {/* 2. Sl. No. */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', width: '55px', minWidth: '55px', textAlign: 'center' }}>
                                            Sl. No.
                                          </th>
                                          {/* 3. Company Name */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '175px' }}>
                                            Company Name
                                          </th>
                                          {/* 4. Company Email Address */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '185px' }}>
                                            Company Email Address
                                          </th>
                                          {/* 5. Send Email & Email Sending Status */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '195px' }}>
                                            <div>Send Email &amp; Status</div>
                                            <div style={{ fontSize: '0.68rem', color: '#bae6fd', fontWeight: '700' }}>
                                              &quot;Sent&quot; with date dd-mm-yyyy / Received Status
                                            </div>
                                          </th>
                                          {/* 6. Quotation Received Status */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '155px' }}>
                                            Quotation Received Status
                                          </th>
                                          {/* 7. One-Time Password */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '235px' }}>
                                            One-Time Password
                                          </th>
                                          {/* 8. Verified Button Column */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '125px', textAlign: 'center' }}>
                                            Verified
                                          </th>
                                          {/* 9. Proceed Button Column */}
                                          <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '125px', textAlign: 'center' }}>
                                            Proceed
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {displayedModalCompanies.length === 0 ? (
                                          <tr>
                                            <td colSpan={9} style={{ padding: '16px', textAlign: 'center', color: '#b91c1c', fontWeight: '800', backgroundColor: '#fef2f2' }}>
                                              ⚠ No companies are linked to this Reference Number ({getOfficialRefNo(activeTender)}) yet. Please link companies in the Company Management Dashboard.
                                            </td>
                                          </tr>
                                        ) : (
                                          displayedModalCompanies.map((comp, idx) => {
                                            const dispatchRec = quarterDispatches?.[comp.id];
                                            const quoteObj = (quarterQuotes || []).find((q) => q.companyId === comp.id) || {};
                                            const vaultEntry = readVaultEntry(activeTender.id, activeQuarter || 'Quarter 4', comp.id);

                                            const isSubmitted =
                                              quoteObj.quotationReceivedStatus === 'Received' || Boolean(quoteObj.isSubmitted);
                                            const emailDispatchStatus =
                                              quoteObj.emailDispatchStatus ||
                                              dispatchRec?.status ||
                                              (isSubmitted ? 'Sent' : 'Pending');
                                            const emailSentDate = toDashFormat(
                                              quoteObj.emailSentDate || dispatchRec?.sentDate || getBritishDateNow()
                                            );
                                            const emailDeliveryStatus =
                                              quoteObj.emailDeliveryStatus ||
                                              dispatchRec?.deliveryStatus ||
                                              (emailDispatchStatus === 'Sent' ? 'Delivered' : 'Unknown');
                                            const quotationReceivedStatus = isSubmitted ? 'Received' : 'Not Received';
                                            const otpDispatchStatus =
                                              quoteObj.otpDispatchStatus || (isSubmitted ? 'Sent' : 'Not Sent');
                                            const otpVerificationStatus =
                                              quoteObj.otpVerificationStatus ||
                                              (quoteObj.participationStatus === 'OTP_VERIFIED' ? 'Verified' : 'Pending');
                                            const isRateAvailable =
                                              openingEligible &&
                                              isSubmitted &&
                                              otpVerificationStatus === 'Verified' &&
                                              quoteObj.quotationRateVisibility === 'Available';
                                            const quotationRateVisibility = isRateAvailable ? 'Available' : 'Locked';

                                            const msgKey = `${activeTender.id}::${activeQuarter}::${comp.id}`;
                                            const rowStatusMsg = taOtpStatusMessages[msgKey];
                                            const isCompChecked = modalCheckedIds.includes(comp.id);
                                            const isOtpVerified = otpVerificationStatus === 'Verified';
                                            const isTenderOpened =
                                              activeTender.tenderOpeningStatus === 'Opened' ||
                                              Boolean(activeTender.comparativeStatementCompleted) ||
                                              activeTender.isTenderOpened === true ||
                                              isRateAvailable;

                                            return (
                                              <tr
                                                key={comp.id}
                                                style={{
                                                  backgroundColor: isRateAvailable
                                                    ? '#f0fdf4'
                                                    : isSubmitted
                                                    ? '#fffbeb'
                                                    : '#ffffff',
                                                  borderBottom: '1px solid #cbd5e1',
                                                }}
                                              >
                                                {/* 1. Selection Checkbox */}
                                                <td
                                                  style={{
                                                    padding: '9px 8px',
                                                    border: '1px solid #cbd5e1',
                                                    textAlign: 'center',
                                                    width: '48px',
                                                    minWidth: '48px',
                                                  }}
                                                >
                                                  <input
                                                    type="checkbox"
                                                    checked={isCompChecked}
                                                    onChange={() => handleToggleModalCompanySelect(comp.id)}
                                                    title={`Select ${comp.name}`}
                                                    style={{
                                                      width: '16px',
                                                      height: '16px',
                                                      cursor: 'pointer',
                                                      accentColor: '#1d4ed8',
                                                    }}
                                                  />
                                                </td>

                                                {/* 2. Sl. No. */}
                                                <td
                                                  style={{
                                                    padding: '9px 10px',
                                                    border: '1px solid #cbd5e1',
                                                    textAlign: 'center',
                                                    fontWeight: '800',
                                                    width: '55px',
                                                    minWidth: '55px',
                                                  }}
                                                >
                                                  {idx + 1}
                                                </td>

                                                {/* 3. Company Name */}
                                                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                                                  <div style={{ fontWeight: '800', color: '#0f172a' }}>{comp.name}</div>
                                                  <div style={{ fontSize: '0.69rem', color: '#64748b' }}>
                                                    ID: {comp.id} | {activeQuarter || 'Quarter Not Selected'}
                                                  </div>
                                                </td>

                                                {/* 4. Company Email Address */}
                                                <td
                                                  style={{
                                                    padding: '9px 10px',
                                                    border: '1px solid #cbd5e1',
                                                    fontWeight: '700',
                                                    color: '#1d4ed8',
                                                  }}
                                                  data-tick={taVerifiedEmailTick}
                                                >
                                                  <div>{comp.email}</div>
                                                  <div style={{ marginTop: '3px' }}>
                                                    {isEtenderEmailVerified(comp.email, comp.id) ? (
                                                      <span
                                                        style={{
                                                          display: 'inline-block',
                                                          backgroundColor: '#dcfce7',
                                                          color: '#15803d',
                                                          border: '1px solid #86efac',
                                                          padding: '1px 7px',
                                                          borderRadius: '999px',
                                                          fontSize: '0.67rem',
                                                          fontWeight: '800',
                                                        }}
                                                      >
                                                        ✓ Email Verified (VERIFIED • Sending Enabled)
                                                      </span>
                                                    ) : (
                                                      <button
                                                        type="button"
                                                        onClick={() => handleTaSelectCompanyForEmailOtp(comp)}
                                                        style={{
                                                          backgroundColor: '#fef3c7',
                                                          color: '#b45309',
                                                          border: '1px solid #fcd34d',
                                                          padding: '2px 7px',
                                                          borderRadius: '5px',
                                                          fontSize: '0.67rem',
                                                          fontWeight: '800',
                                                          cursor: 'pointer',
                                                        }}
                                                      >
                                                        🔑 Status: PENDING — Verify 6-Digit OTP
                                                      </button>
                                                    )}
                                                  </div>
                                                  <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: '2px' }}>
                                                    Delivery:{' '}
                                                    <strong
                                                      style={{
                                                        color: emailDeliveryStatus === 'Delivered' ? '#15803d' : '#64748b',
                                                      }}
                                                    >
                                                      {emailDeliveryStatus}
                                                    </strong>
                                                  </div>
                                                </td>

                                                {/* 5. Send -பட்டன் / "Sent" with date dd-mm-yyyy / Received Status */}
                                                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }} data-tick={taVerifiedEmailTick}>
                                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                      <button
                                                        type="button"
                                                        disabled={activeTender.isLocked || !isEtenderEmailVerified(comp.email, comp.id)}
                                                        onClick={() => handleSendSingleCompanyQuotationEmail(comp)}
                                                        title={
                                                          isEtenderEmailVerified(comp.email, comp.id)
                                                            ? 'Send E-Tender Quotation Email to Verified Email ID'
                                                            : 'Verify 6-Digit OTP for this Company ID & Email ID first to Enable Email Sending'
                                                        }
                                                        style={{
                                                          backgroundColor: !isEtenderEmailVerified(comp.email, comp.id)
                                                            ? '#94a3b8'
                                                            : emailDispatchStatus === 'Sent'
                                                            ? '#15803d'
                                                            : '#1d4ed8',
                                                          color: '#ffffff',
                                                          border: 'none',
                                                          borderRadius: '6px',
                                                          padding: '5px 11px',
                                                          fontSize: '0.75rem',
                                                          fontWeight: '800',
                                                          cursor:
                                                            activeTender.isLocked || !isEtenderEmailVerified(comp.email, comp.id)
                                                              ? 'not-allowed'
                                                              : 'pointer',
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          gap: '4px',
                                                        }}
                                                      >
                                                        <Send size={12} />{' '}
                                                        {!isEtenderEmailVerified(comp.email, comp.id)
                                                          ? 'Verify OTP First'
                                                          : emailDispatchStatus === 'Sent'
                                                          ? 'Send Again'
                                                          : 'Send Email'}
                                                      </button>

                                                      {emailDispatchStatus === 'Sent' ? (
                                                        <span
                                                          style={{
                                                            backgroundColor: '#dcfce7',
                                                            color: '#166534',
                                                            border: '1px solid #86efac',
                                                            borderRadius: '6px',
                                                            padding: '3px 8px',
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                          }}
                                                        >
                                                          Sent {emailSentDate}
                                                        </span>
                                                      ) : (
                                                        <span
                                                          style={{
                                                            backgroundColor: '#fef3c7',
                                                            color: '#92400e',
                                                            border: '1px solid #fcd34d',
                                                            borderRadius: '6px',
                                                            padding: '3px 8px',
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                          }}
                                                        >
                                                          Pending
                                                        </span>
                                                      )}
                                                    </div>

                                                    <div style={{ fontSize: '0.69rem', color: '#334155' }}>
                                                      Email Sending Status: <strong>{emailDispatchStatus}</strong> | Received:{' '}
                                                      <strong
                                                        style={{
                                                          color: isSubmitted ? '#15803d' : '#b45309',
                                                        }}
                                                      >
                                                        {isSubmitted ? 'Received' : 'Pending'}
                                                      </strong>
                                                    </div>
                                                  </div>
                                                </td>

                                                {/* 6. Quotation Received Status + Quotation Received – Add to This List? Button */}
                                                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', minWidth: '210px' }}>
                                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <span
                                                      style={{
                                                        display: 'inline-block',
                                                        backgroundColor:
                                                          quoteObj.taVerificationStatus === 'APPROVED'
                                                            ? '#dcfce7'
                                                            : isOtpVerified
                                                            ? '#eff6ff'
                                                            : isSubmitted
                                                            ? '#fef3c7'
                                                            : '#fef2f2',
                                                        color:
                                                          quoteObj.taVerificationStatus === 'APPROVED'
                                                            ? '#166534'
                                                            : isOtpVerified
                                                            ? '#1d4ed8'
                                                            : isSubmitted
                                                            ? '#92400e'
                                                            : '#b91c1c',
                                                        border: `1px solid ${
                                                          quoteObj.taVerificationStatus === 'APPROVED'
                                                            ? '#86efac'
                                                            : isOtpVerified
                                                            ? '#93c5fd'
                                                            : isSubmitted
                                                            ? '#fde68a'
                                                            : '#fecaca'
                                                        }`,
                                                        borderRadius: '999px',
                                                        padding: '3px 10px',
                                                        fontSize: '0.73rem',
                                                        fontWeight: '800',
                                                        width: 'fit-content',
                                                      }}
                                                    >
                                                      {quoteObj.taVerificationStatus === 'APPROVED'
                                                        ? '✓ Accepted'
                                                        : isOtpVerified
                                                        ? '✓ Verified'
                                                        : isSubmitted
                                                        ? '🔒 Submitted – Pending Verification'
                                                        : 'Quotation Not Received'}
                                                    </span>
                                                    <button
                                                      type="button"
                                                      disabled={activeTender.isLocked}
                                                      onClick={() => handleAddCompanyQuotationToListAndOpenPdf(comp)}
                                                      style={{
                                                        backgroundColor: isSubmitted ? '#1d4ed8' : '#7c3aed',
                                                        color: '#ffffff',
                                                        border: 'none',
                                                        borderRadius: '6px',
                                                        padding: '5px 9px',
                                                        fontSize: '0.71rem',
                                                        fontWeight: '800',
                                                        cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '4px',
                                                        boxShadow: '0 2px 4px rgba(0,0,0,0.12)',
                                                      }}
                                                      title="Add received company quotation to this list and open Company Quotation PDF Letter"
                                                    >
                                                      <FileText size={12} />{' '}
                                                      {isSubmitted
                                                        ? '📄 View Quotation PDF'
                                                        : 'Quotation Received – Add to This List?'}
                                                    </button>
                                                    <div style={{ fontSize: '0.68rem', color: '#475569' }}>
                                                      OTP Dispatch: <strong>{otpDispatchStatus}</strong> | Rate:{' '}
                                                      <strong
                                                        style={{
                                                          color: isTenderOpened ? '#15803d' : '#b91c1c',
                                                        }}
                                                      >
                                                        {isTenderOpened ? '🔓 Opened' : '🔒 Hidden'}
                                                      </strong>
                                                    </div>
                                                  </div>
                                                </td>

                                                {/* 7. One-Time Password (Enter OTP + Same-OTP Resend OTP) */}
                                                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                      <input
                                                        type="text"
                                                        maxLength={6}
                                                        disabled={!isSubmitted || activeTender.isLocked}
                                                        placeholder={isSubmitted ? 'Enter OTP' : 'Await Quotation'}
                                                        value={taCompanyOtpInputs[comp.id] || ''}
                                                        onChange={(e) =>
                                                          setTaCompanyOtpInputs((prev) => ({
                                                            ...prev,
                                                            [comp.id]: e.target.value.replace(/\D/g, '').slice(0, 6),
                                                          }))
                                                        }
                                                        style={{
                                                          width: '108px',
                                                          padding: '5px 8px',
                                                          borderRadius: '6px',
                                                          border:
                                                            otpVerificationStatus === 'Verified'
                                                              ? '2px solid #16a34a'
                                                              : otpVerificationStatus === 'Failed'
                                                              ? '2px solid #dc2626'
                                                              : '1.5px solid #6d28d9',
                                                          fontWeight: '800',
                                                          fontSize: '0.8rem',
                                                          letterSpacing: '0.1em',
                                                          textAlign: 'center',
                                                          backgroundColor: !isSubmitted ? '#f1f5f9' : '#ffffff',
                                                        }}
                                                      />

                                                      <button
                                                        type="button"
                                                        disabled={!isSubmitted || activeTender.isLocked}
                                                        onClick={() => handleResendSameCompanyOtp(comp)}
                                                        title="Resends the exact same company-specific OTP to the company's registered email without generating a new OTP"
                                                        style={{
                                                          backgroundColor: !isSubmitted ? '#e2e8f0' : '#f5f3ff',
                                                          color: !isSubmitted ? '#94a3b8' : '#6d28d9',
                                                          border: `1px solid ${!isSubmitted ? '#cbd5e1' : '#c4b5fd'}`,
                                                          borderRadius: '6px',
                                                          padding: '5px 8px',
                                                          fontSize: '0.71rem',
                                                          fontWeight: '800',
                                                          cursor: !isSubmitted || activeTender.isLocked ? 'not-allowed' : 'pointer',
                                                          whiteSpace: 'nowrap',
                                                        }}
                                                      >
                                                        ↻ Resend OTP
                                                      </button>
                                                    </div>

                                                    <div style={{ fontSize: '0.68rem', display: 'flex', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
                                                      <span>
                                                        Verification:{' '}
                                                        <strong
                                                          style={{
                                                            color:
                                                              otpVerificationStatus === 'Verified'
                                                                ? '#15803d'
                                                                : otpVerificationStatus === 'Failed'
                                                                ? '#dc2626'
                                                                : '#b45309',
                                                          }}
                                                        >
                                                          {otpVerificationStatus}
                                                        </strong>
                                                      </span>
                                                      {(vaultEntry?.resendCount || quoteObj.otpResendCount) > 0 && (
                                                        <span style={{ color: '#6d28d9', fontWeight: '700' }}>
                                                          Same OTP Resent: {vaultEntry?.resendCount || quoteObj.otpResendCount}×
                                                        </span>
                                                      )}
                                                    </div>

                                                    {rowStatusMsg && (
                                                      <div
                                                        style={{
                                                          fontSize: '0.68rem',
                                                          fontWeight: '700',
                                                          padding: '3px 6px',
                                                          borderRadius: '4px',
                                                          backgroundColor:
                                                            rowStatusMsg.type === 'success'
                                                              ? '#dcfce7'
                                                              : rowStatusMsg.type === 'warning'
                                                              ? '#fef3c7'
                                                              : rowStatusMsg.type === 'info'
                                                              ? '#eff6ff'
                                                              : '#fef2f2',
                                                          color:
                                                            rowStatusMsg.type === 'success'
                                                              ? '#166534'
                                                              : rowStatusMsg.type === 'warning'
                                                              ? '#92400e'
                                                              : rowStatusMsg.type === 'info'
                                                              ? '#1e40af'
                                                              : '#b91c1c',
                                                        }}
                                                      >
                                                        {rowStatusMsg.text}
                                                      </div>
                                                    )}
                                                  </div>
                                                </td>

                                                {/* 8. Verified Button Column (Dedicated column) */}
                                                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', textAlign: 'center', minWidth: '125px' }}>
                                                  {isOtpVerified ? (
                                                    <button
                                                      type="button"
                                                      style={{
                                                        backgroundColor: '#15803d',
                                                        color: '#ffffff',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        padding: '6px 12px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '800',
                                                        cursor: 'default',
                                                        width: '100%',
                                                        whiteSpace: 'nowrap',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '4px',
                                                        boxShadow: '0 2px 4px rgba(21, 128, 61, 0.25)',
                                                      }}
                                                      title="OTP verification successful"
                                                    >
                                                      <Check size={14} /> Verified
                                                    </button>
                                                  ) : (
                                                    <button
                                                      type="button"
                                                      disabled={
                                                        !isSubmitted ||
                                                        activeTender.isLocked ||
                                                        !(taCompanyOtpInputs[comp.id] || '').trim()
                                                      }
                                                      onClick={() => handleVerifyCompanyOtpOnly(comp)}
                                                      title={
                                                        !isSubmitted
                                                          ? 'Quotation must be received first'
                                                          : !(taCompanyOtpInputs[comp.id] || '').trim()
                                                          ? 'Enter 6-digit OTP first'
                                                          : 'Click to verify entered OTP'
                                                      }
                                                      style={{
                                                        backgroundColor:
                                                          !isSubmitted ||
                                                          activeTender.isLocked ||
                                                          !(taCompanyOtpInputs[comp.id] || '').trim()
                                                            ? '#cbd5e1'
                                                            : '#2563eb',
                                                        color:
                                                          !isSubmitted ||
                                                          activeTender.isLocked ||
                                                          !(taCompanyOtpInputs[comp.id] || '').trim()
                                                            ? '#64748b'
                                                            : '#ffffff',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        padding: '6px 12px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '800',
                                                        cursor:
                                                          !isSubmitted ||
                                                          activeTender.isLocked ||
                                                          !(taCompanyOtpInputs[comp.id] || '').trim()
                                                            ? 'not-allowed'
                                                            : 'pointer',
                                                        width: '100%',
                                                        whiteSpace: 'nowrap',
                                                        transition: 'all 0.15s ease',
                                                      }}
                                                    >
                                                      Verify OTP
                                                    </button>
                                                  )}
                                                </td>

                                                {/* 9. Proceed / Verify & Accept Rate Column (Dedicated column) */}
                                                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', textAlign: 'center', minWidth: '150px' }}>
                                                  {quoteObj.taVerificationStatus === 'APPROVED' ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleProceedWithCompany(comp)}
                                                        style={{
                                                          backgroundColor: '#15803d',
                                                          color: '#ffffff',
                                                          border: 'none',
                                                          borderRadius: '8px',
                                                          padding: '6px 12px',
                                                          fontSize: '0.76rem',
                                                          fontWeight: '800',
                                                          cursor: 'pointer',
                                                          width: '100%',
                                                          whiteSpace: 'nowrap',
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '4px',
                                                          boxShadow: '0 2px 5px rgba(21,128,61,0.3)',
                                                        }}
                                                        title={`Quotation verified & accepted in ${getQuarterFullLabel(activeQuarter)}. Click to open Comparative Statement.`}
                                                      >
                                                        <Check size={14} /> Accepted ({getQuarterCodeShort(activeQuarter || 'Quarter 3')})
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleOpenCompanyQuotationPdfModal(comp)}
                                                        style={{
                                                          backgroundColor: '#eff6ff',
                                                          color: '#1d4ed8',
                                                          border: '1px solid #93c5fd',
                                                          borderRadius: '6px',
                                                          padding: '4px 8px',
                                                          fontSize: '0.69rem',
                                                          fontWeight: '800',
                                                          cursor: 'pointer',
                                                          width: '100%',
                                                        }}
                                                      >
                                                        📄 Quotation PDF
                                                      </button>
                                                    </div>
                                                  ) : (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                      <button
                                                        type="button"
                                                        disabled={!isSubmitted || activeTender.isLocked}
                                                        onClick={() => handleApproveCompanyRateForQuarter(comp)}
                                                        title={
                                                          isSubmitted
                                                            ? `Verify & Accept ${comp.name}'s submitted quotation rate in ${getQuarterFullLabel(activeQuarter)} ONLY`
                                                            : 'Company must submit its quotation first (Non-submitted rates remain ₹0.00)'
                                                        }
                                                        style={{
                                                          backgroundColor:
                                                            isSubmitted && !activeTender.isLocked ? '#16a34a' : '#e2e8f0',
                                                          color:
                                                            isSubmitted && !activeTender.isLocked ? '#ffffff' : '#94a3b8',
                                                          border: isSubmitted ? 'none' : '1px solid #cbd5e1',
                                                          borderRadius: '7px',
                                                          padding: '5px 10px',
                                                          fontSize: '0.73rem',
                                                          fontWeight: '800',
                                                          cursor:
                                                            isSubmitted && !activeTender.isLocked ? 'pointer' : 'not-allowed',
                                                          width: '100%',
                                                          whiteSpace: 'nowrap',
                                                        }}
                                                      >
                                                        ✓ Verify &amp; Accept Rate
                                                      </button>
                                                      <button
                                                        type="button"
                                                        disabled={!isOtpVerified || activeTender.isLocked}
                                                        onClick={() => handleProceedWithCompany(comp)}
                                                        style={{
                                                          backgroundColor:
                                                            isOtpVerified && !activeTender.isLocked ? '#7c3aed' : '#f1f5f9',
                                                          color:
                                                            isOtpVerified && !activeTender.isLocked ? '#ffffff' : '#94a3b8',
                                                          border: isOtpVerified ? 'none' : '1px solid #cbd5e1',
                                                          borderRadius: '7px',
                                                          padding: '4px 10px',
                                                          fontSize: '0.71rem',
                                                          fontWeight: '800',
                                                          cursor:
                                                            isOtpVerified && !activeTender.isLocked ? 'pointer' : 'not-allowed',
                                                          width: '100%',
                                                          whiteSpace: 'nowrap',
                                                        }}
                                                      >
                                                        Proceed
                                                      </button>
                                                    </div>
                                                  )}
                                                </td>
                                              </tr>
                                            );
                                          })
                                        )}
                                      </tbody>
                                    </table>
                                  </div>

                                  {/* Previously Sent Email Details Section */}
                                  <div
                                    style={{
                                      marginTop: '1rem',
                                      backgroundColor: '#f8fafc',
                                      border: '1.5px solid #cbd5e1',
                                      borderRadius: '10px',
                                      padding: '0.85rem 1.05rem',
                                    }}
                                  >
                                    <div style={{ fontSize: '0.84rem', fontWeight: '900', color: '#0b3558', marginBottom: '0.55rem' }}>
                                      📋 Previously Sent Email Details ({previouslySentEmailsForTender.length})
                                    </div>
                                    {previouslySentEmailsForTender.length === 0 ? (
                                      <div style={{ fontSize: '0.76rem', color: '#64748b', fontStyle: 'italic' }}>
                                        No quotation emails have been sent for this Reference Number ({getOfficialRefNo(activeTender)}) yet.
                                      </div>
                                    ) : (
                                      <div style={{ overflowX: 'auto', maxHeight: '190px', overflowY: 'auto' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                                          <thead>
                                            <tr style={{ backgroundColor: '#e2e8f0', color: '#1e293b', textAlign: 'left' }}>
                                              <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', width: '50px', textAlign: 'center' }}>Sl.No</th>
                                              <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}>Sent Date &amp; Time</th>
                                              <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Company &amp; Email Address</th>
                                              <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Email Subject</th>
                                              <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', width: '110px', textAlign: 'center' }}>Email Sending Status</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {previouslySentEmailsForTender.map((logItem, sIdx) => (
                                              <tr key={logItem.id || sIdx} style={{ backgroundColor: '#ffffff' }}>
                                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700' }}>{sIdx + 1}</td>
                                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap', fontWeight: '700', color: '#334155' }}>
                                                  {logItem.sentAt}
                                                </td>
                                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#1d4ed8' }}>
                                                  {logItem.to}
                                                </td>
                                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', color: '#0f172a' }}>
                                                  {logItem.subject}
                                                </td>
                                                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                                  <span
                                                    style={{
                                                      backgroundColor: '#dcfce7',
                                                      color: '#166534',
                                                      border: '1px solid #86efac',
                                                      padding: '2px 8px',
                                                      borderRadius: '999px',
                                                      fontWeight: '800',
                                                      fontSize: '0.7rem',
                                                    }}
                                                  >
                                                    ✓ {logItem.status || 'Sent'}
                                                  </span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>

                                  {/* Modal Footer */}
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: '0.75rem',
                                      marginTop: '1rem',
                                      paddingTop: '0.85rem',
                                      borderTop: '1px solid #e2e8f0',
                                    }}
                                  >
                                    <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                                      Use the <strong>Checkbox</strong> to select companies for bulk quotation dispatch, or use individual{' '}
                                      <strong>Send Email</strong>, <strong>Verify OTP</strong>, and <strong>Proceed</strong> buttons per row.
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        onClick={() => setTaQuotationEmailTab('EMAIL_SEND')}
                                        style={{
                                          padding: '0.5rem 1rem',
                                          borderRadius: '8px',
                                          border: '1px solid #cbd5e1',
                                          backgroundColor: '#f8fafc',
                                          color: '#334155',
                                          fontWeight: '800',
                                          fontSize: '0.78rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        ← Back to Email Send Tab
                                      </button>
                                      <button
                                        type="button"
                                        disabled={activeTender.isLocked || checkedEligibleCount === 0}
                                        onClick={handleConfirmSendQuotationEmails}
                                        style={{
                                          padding: '0.5rem 1rem',
                                          borderRadius: '8px',
                                          border: '1px solid #1d4ed8',
                                          backgroundColor: checkedEligibleCount > 0 ? '#eff6ff' : '#f1f5f9',
                                          color: checkedEligibleCount > 0 ? '#1d4ed8' : '#94a3b8',
                                          fontWeight: '800',
                                          fontSize: '0.78rem',
                                          cursor: activeTender.isLocked || checkedEligibleCount === 0 ? 'not-allowed' : 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                        }}
                                      >
                                        <Send size={13} /> Send Email ({checkedEligibleCount} Selected)
                                      </button>
                                      <button
                                        type="button"
                                        disabled={activeTender.isLocked}
                                        onClick={() => {
                                          handleCalculateComparative(activeTender.id);
                                          setTaEmailConfirmModalOpen(false);
                                          setTaOtpModalOpen(false);
                                        }}
                                        style={{
                                          padding: '0.55rem 1.25rem',
                                          borderRadius: '8px',
                                          border: 'none',
                                          backgroundColor: activeTender.isLocked ? '#94a3b8' : '#15803d',
                                          color: '#ffffff',
                                          fontWeight: '900',
                                          fontSize: '0.82rem',
                                          cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          boxShadow: '0 3px 8px rgba(21,128,61,0.3)',
                                        }}
                                      >
                                        <BarChart3 size={14} /> Proceed (Generate Comparative Statement)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setTaEmailConfirmModalOpen(false);
                                          setTaOtpModalOpen(false);
                                        }}
                                        style={{
                                          padding: '0.5rem 1.2rem',
                                          borderRadius: '8px',
                                          border: 'none',
                                          backgroundColor: '#0b3558',
                                          color: '#ffffff',
                                          fontWeight: '800',
                                          fontSize: '0.8rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        Close Window
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* 1B. Company Quotation PDF – Official Letter Format & Verification Modal */}
                  {taCompanyQuotePdfModalOpen && (
                    <div
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15,23,42,0.65)',
                        zIndex: 1010,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          maxWidth: '1150px',
                          width: '100%',
                          padding: '1.25rem 1.4rem',
                          boxShadow: '0 22px 48px rgba(0,0,0,0.35)',
                          maxHeight: '94vh',
                          overflowY: 'auto',
                        }}
                      >
                        {(() => {
                          const linkedCompaniesForModal = getMappedCompaniesForTender(activeTender);
                          const selectedCompany =
                            linkedCompaniesForModal.find((c) => c.id === taSelectedCompanyQuotePdfId) ||
                            linkedCompaniesForModal[0] ||
                            null;
                          const selectedCompEntry = selectedCompany
                            ? dynamicCompanyColumns.find((dc) => String(dc.company.id) === String(selectedCompany.id))
                            : null;
                          const selectedQuoteObj = selectedCompEntry?.quote || {};
                          const isSelectedSubmitted =
                            selectedQuoteObj.submissionStatus === 'SUBMITTED' ||
                            selectedQuoteObj.quotationReceivedStatus === 'Received' ||
                            Boolean(selectedQuoteObj.isSubmitted) ||
                            selectedQuoteObj.submitted === true;
                          const isSelectedVerified =
                            selectedQuoteObj.otpVerificationStatus === 'Verified' ||
                            selectedQuoteObj.otpVerificationStatus === 'VERIFIED' ||
                            selectedQuoteObj.participationStatus === 'OTP_VERIFIED' ||
                            selectedQuoteObj.taVerificationStatus === 'VERIFIED' ||
                            selectedQuoteObj.taVerificationStatus === 'APPROVED';
                          const isSelectedAccepted = selectedQuoteObj.taVerificationStatus === 'APPROVED';
                          const isTenderOpenedNow =
                            activeTender.tenderOpeningStatus === 'Opened' ||
                            Boolean(activeTender.comparativeStatementCompleted) ||
                            activeTender.isTenderOpened === true ||
                            activeTender.isComparativeCalculated === true ||
                            activeTender.status === 'COMPARATIVE_DONE' ||
                            activeTender.status === 'FORWARDED_TO_SUPT' ||
                            activeTender.status === 'APPROVED_BY_DEAN';
                          const activeTenderPeriodStr =
                            activeTender.quotationPeriodRange ||
                            getQuarterPeriodRange(activeQuarter || 'Quarter 3') ||
                            '01/10/2026 to 31/12/2026';
                          const getCleanUnitOnly = (it) => String(it?.unit || '1 No').trim();
                          const getCleanNumericQtyOnly = (val) =>
                            String(val ?? 1).replace(/[^0-9.]/g, '') || String(val ?? 1);

                          return (
                            <>
                              {/* Modal Header */}
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: '0.75rem',
                                  borderBottom: '2px solid #cbd5e1',
                                  paddingBottom: '0.85rem',
                                  marginBottom: '1rem',
                                }}
                              >
                                <div>
                                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: '900', color: '#0b3558' }}>
                                    📄 Company Quotation PDF – Official Quotation Letter &amp; Rate Verification
                                  </h3>
                                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '3px', fontWeight: '700' }}>
                                    Reference Number: <strong style={{ color: '#1d4ed8' }}>{getOfficialRefNo(activeTender)}</strong> | Ward:{' '}
                                    <strong>{activeTender.wardName}</strong> | Quarter:{' '}
                                    <strong style={{ color: '#6d28d9' }}>{getQuarterFullLabel(activeQuarter || 'Quarter 3')}</strong>
                                  </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                                  <span
                                    style={{
                                      backgroundColor: isTenderOpenedNow ? '#dcfce7' : '#fef2f2',
                                      color: isTenderOpenedNow ? '#166534' : '#b91c1c',
                                      border: `1.5px solid ${isTenderOpenedNow ? '#86efac' : '#fecaca'}`,
                                      padding: '5px 12px',
                                      borderRadius: '999px',
                                      fontSize: '0.75rem',
                                      fontWeight: '900',
                                    }}
                                  >
                                    {isTenderOpenedNow
                                      ? `🔓 Tender Opened (${toSlashFormat(activeTender.tenderOpeningDate || '26/10/2026')}) – Quoted Rates Visible`
                                      : '🔒 Before Tender Opening – Quoted Rates Hidden in PDF'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setTaCompanyQuotePdfModalOpen(false)}
                                    style={{
                                      border: '1px solid #cbd5e1',
                                      background: '#f8fafc',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      fontSize: '0.82rem',
                                      fontWeight: '800',
                                      padding: '5px 12px',
                                      color: '#334155',
                                    }}
                                  >
                                    ✕ Close
                                  </button>
                                </div>
                              </div>

                              {/* Company-wise Quotation List & Status Selector Strip */}
                              <div
                                style={{
                                  backgroundColor: '#f8fafc',
                                  border: '1.5px solid #cbd5e1',
                                  borderRadius: '10px',
                                  padding: '0.85rem 1rem',
                                  marginBottom: '1rem',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '0.5rem',
                                    marginBottom: '0.65rem',
                                  }}
                                >
                                  <div style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0b3558' }}>
                                    🏢 Company-wise Quotation List ({linkedCompaniesForModal.length} Linked Companies) — Click a Company to View Its Quotation PDF:
                                  </div>
                                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    {selectedCompany && (
                                      <button
                                        type="button"
                                        disabled={activeTender.isLocked}
                                        onClick={() => handleAddCompanyQuotationToListAndOpenPdf(selectedCompany)}
                                        style={{
                                          backgroundColor: isSelectedSubmitted ? '#15803d' : '#7c3aed',
                                          color: '#ffffff',
                                          border: 'none',
                                          borderRadius: '7px',
                                          padding: '6px 12px',
                                          fontSize: '0.76rem',
                                          fontWeight: '900',
                                          cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          boxShadow: '0 2px 5px rgba(124,58,237,0.25)',
                                        }}
                                      >
                                        <FileText size={13} />{' '}
                                        {isSelectedSubmitted
                                          ? '✓ Quotation Received (Added to List)'
                                          : 'Quotation Received – Add to This List?'}
                                      </button>
                                    )}
                                    {selectedCompany && (
                                      <button
                                        type="button"
                                        disabled={!isSelectedSubmitted || activeTender.isLocked}
                                        onClick={() => handleApproveCompanyRateForQuarter(selectedCompany)}
                                        style={{
                                          backgroundColor: isSelectedAccepted
                                            ? '#15803d'
                                            : isSelectedSubmitted
                                            ? '#16a34a'
                                            : '#cbd5e1',
                                          color: isSelectedSubmitted ? '#ffffff' : '#64748b',
                                          border: 'none',
                                          borderRadius: '7px',
                                          padding: '6px 12px',
                                          fontSize: '0.76rem',
                                          fontWeight: '900',
                                          cursor: !isSelectedSubmitted || activeTender.isLocked ? 'not-allowed' : 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                        }}
                                      >
                                        <Check size={13} />{' '}
                                        {isSelectedAccepted ? '✓ Rate Accepted for Comparative Statement' : 'Verify & Accept Rate'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={activeTender.isLocked}
                                      onClick={handleOpenTenderForComparison}
                                      style={{
                                        backgroundColor: isTenderOpenedNow ? '#1d4ed8' : '#0b3558',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '7px',
                                        padding: '6px 12px',
                                        fontSize: '0.76rem',
                                        fontWeight: '900',
                                        cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                      }}
                                    >
                                      {isTenderOpenedNow
                                        ? '🔓 Tender Opened (Rates Visible)'
                                        : '🔓 Complete Comparative Statement & Open Tender'}
                                    </button>
                                  </div>
                                </div>

                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                  {linkedCompaniesForModal.map((comp, idx) => {
                                    const colEntry = dynamicCompanyColumns.find((dc) => String(dc.company.id) === String(comp.id));
                                    const qObj = colEntry?.quote || {};
                                    const sub =
                                      qObj.submissionStatus === 'SUBMITTED' ||
                                      qObj.quotationReceivedStatus === 'Received' ||
                                      Boolean(qObj.isSubmitted) ||
                                      qObj.submitted === true;
                                    const ver =
                                      qObj.otpVerificationStatus === 'Verified' ||
                                      qObj.otpVerificationStatus === 'VERIFIED' ||
                                      qObj.participationStatus === 'OTP_VERIFIED' ||
                                      qObj.taVerificationStatus === 'VERIFIED' ||
                                      qObj.taVerificationStatus === 'APPROVED';
                                    const acc = qObj.taVerificationStatus === 'APPROVED';
                                    const isActiveComp = selectedCompany?.id === comp.id;

                                    let statusText = 'Quotation Not Received';
                                    let badgeBg = '#fef2f2';
                                    let badgeColor = '#b91c1c';
                                    if (acc) {
                                      statusText = '✓ Accepted';
                                      badgeBg = '#dcfce7';
                                      badgeColor = '#166534';
                                    } else if (ver) {
                                      statusText = '✓ Verified';
                                      badgeBg = '#eff6ff';
                                      badgeColor = '#1d4ed8';
                                    } else if (sub) {
                                      statusText = '🔒 Submitted – Pending Verification';
                                      badgeBg = '#fef3c7';
                                      badgeColor = '#92400e';
                                    }

                                    return (
                                      <button
                                        key={comp.id}
                                        type="button"
                                        onClick={() => handleOpenCompanyQuotationPdfModal(comp)}
                                        style={{
                                          backgroundColor: isActiveComp ? '#0b3558' : '#ffffff',
                                          color: isActiveComp ? '#ffffff' : '#0f172a',
                                          border: isActiveComp ? '2px solid #0b3558' : '1.5px solid #cbd5e1',
                                          borderRadius: '8px',
                                          padding: '6px 11px',
                                          fontSize: '0.75rem',
                                          fontWeight: '800',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          boxShadow: isActiveComp ? '0 3px 8px rgba(11,53,88,0.25)' : 'none',
                                        }}
                                      >
                                        <span>
                                          {idx + 1}. {comp.name}
                                        </span>
                                        <span
                                          style={{
                                            backgroundColor: badgeBg,
                                            color: badgeColor,
                                            padding: '2px 7px',
                                            borderRadius: '999px',
                                            fontSize: '0.67rem',
                                            fontWeight: '900',
                                          }}
                                        >
                                          {statusText}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {selectedCompany ? (
                                <>
                                  {/* Action Bar Above PDF */}
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: '0.65rem',
                                      backgroundColor: '#eff6ff',
                                      border: '1px solid #bfdbfe',
                                      borderRadius: '8px',
                                      padding: '0.65rem 0.95rem',
                                      marginBottom: '1rem',
                                    }}
                                  >
                                    <div style={{ fontSize: '0.79rem', color: '#1e3a8a', fontWeight: '700' }}>
                                      Viewing Quotation PDF for: <strong>{selectedCompany.name}</strong> — Status:{' '}
                                      <strong
                                        style={{
                                          color: isSelectedAccepted
                                            ? '#15803d'
                                            : isSelectedVerified
                                            ? '#1d4ed8'
                                            : isSelectedSubmitted
                                            ? '#b45309'
                                            : '#dc2626',
                                        }}
                                      >
                                        {isSelectedAccepted
                                          ? 'Accepted (Included in Comparative Statement)'
                                          : isSelectedVerified
                                          ? 'Verified (Click "Verify & Accept Rate" to Include in Comparative Statement)'
                                          : isSelectedSubmitted
                                          ? 'Quotation Received – Pending Verification'
                                          : 'Quotation Not Received (₹0.00 – Excluded from L1)'}
                                      </strong>
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadCompanyQuotationPdfFile(selectedCompany)}
                                        style={{
                                          backgroundColor: '#1d4ed8',
                                          color: '#ffffff',
                                          border: 'none',
                                          borderRadius: '7px',
                                          padding: '6px 12px',
                                          fontSize: '0.76rem',
                                          fontWeight: '800',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                        }}
                                      >
                                        <Download size={13} /> Download Company Quotation PDF
                                      </button>
                                    </div>
                                  </div>

                                  {/* OFFICIAL COMPANY QUOTATION PDF LETTER FORMAT */}
                                  <div
                                    ref={taCompanyQuotePdfRef}
                                    style={{
                                      backgroundColor: '#ffffff',
                                      border: '2px solid #0b3558',
                                      borderRadius: '10px',
                                      padding: '1.75rem 2rem',
                                      color: '#0f172a',
                                      fontFamily: "'Inter', 'Noto Sans Tamil', sans-serif",
                                      boxShadow: '0 4px 16px rgba(15,23,42,0.08)',
                                    }}
                                  >
                                    {/* Top Letterhead Banner */}
                                    <div
                                      style={{
                                        textAlign: 'center',
                                        borderBottom: '2px solid #0b3558',
                                        paddingBottom: '0.85rem',
                                        marginBottom: '1.15rem',
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: 'inline-block',
                                          backgroundColor: '#e0e7ff',
                                          color: '#1e3a8a',
                                          padding: '4px 18px',
                                          borderRadius: '999px',
                                          fontSize: '0.82rem',
                                          fontWeight: '900',
                                          marginBottom: '6px',
                                        }}
                                      >
                                        COMPANY QUOTATION LETTER (விலைப்புள்ளி கடிதம்)
                                      </div>
                                      <h2 style={{ margin: '4px 0 2px 0', fontSize: '1.2rem', fontWeight: '900', color: '#0b3558' }}>
                                        {selectedCompany.name}
                                      </h2>
                                      <div style={{ fontSize: '0.82rem', color: '#334155', fontWeight: '600' }}>
                                        {selectedCompany.address || 'Registered Medical & Hospital Supplier'}
                                      </div>
                                      <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '2px' }}>
                                        Contact: {selectedCompany.phone || 'N/A'} | Email: {selectedCompany.email || 'N/A'} | GST No:{' '}
                                        {selectedCompany.gstNo || 'N/A'}
                                      </div>
                                    </div>

                                    {/* From & To Address Grid */}
                                    <div
                                      style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                                        gap: '1.25rem',
                                        marginBottom: '1.1rem',
                                        fontSize: '0.86rem',
                                        lineHeight: 1.55,
                                      }}
                                    >
                                      <div
                                        style={{
                                          backgroundColor: '#f8fafc',
                                          border: '1px solid #cbd5e1',
                                          borderRadius: '8px',
                                          padding: '0.75rem 1rem',
                                        }}
                                      >
                                        <div style={{ fontWeight: '900', color: '#0b3558', marginBottom: '4px' }}>
                                          From (அனுப்புநர்):
                                        </div>
                                        <div style={{ fontWeight: '800', color: '#0f172a' }}>{selectedCompany.name}</div>
                                        <div style={{ color: '#334155' }}>
                                          {selectedCompany.address || 'Authorized Medical & Equipment Supplier'}
                                        </div>
                                        <div style={{ color: '#334155', fontSize: '0.8rem', marginTop: '3px' }}>
                                          Phone: <strong>{selectedCompany.phone || '—'}</strong> | Email:{' '}
                                          <strong>{selectedCompany.email || '—'}</strong>
                                        </div>
                                        <div style={{ color: '#334155', fontSize: '0.8rem' }}>
                                          GSTIN: <strong>{selectedCompany.gstNo || '—'}</strong>
                                        </div>
                                      </div>

                                      <div
                                        style={{
                                          backgroundColor: '#f8fafc',
                                          border: '1px solid #cbd5e1',
                                          borderRadius: '8px',
                                          padding: '0.75rem 1rem',
                                        }}
                                      >
                                        <div style={{ fontWeight: '900', color: '#0b3558', marginBottom: '4px' }}>
                                          To (பெறுநர்):
                                        </div>
                                        <div style={{ fontWeight: '800', color: '#0f172a' }}>
                                          The Chief Civil Surgeon Medical Officer,
                                        </div>
                                        <div style={{ color: '#334155', fontWeight: '700' }}>
                                          Government Hospital, Vridhachalam,
                                        </div>
                                        <div style={{ color: '#334155' }}>Cuddalore District.</div>
                                        <div style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
                                          (முதன்மைக் குடிமை மருத்துவ அலுவலர், அரசு மருத்துவமனை, விருத்தாசலம், கடலூர் மாவட்டம்)
                                        </div>
                                      </div>
                                    </div>

                                    {/* Subject & Reference Box */}
                                    <div
                                      style={{
                                        backgroundColor: '#f0fdf4',
                                        border: '1.5px solid #86efac',
                                        borderRadius: '8px',
                                        padding: '0.75rem 1rem',
                                        marginBottom: '1rem',
                                        fontSize: '0.86rem',
                                      }}
                                    >
                                      <div style={{ marginBottom: '5px' }}>
                                        <strong style={{ color: '#0b3558' }}>Subject (பொருள்):</strong>{' '}
                                        <strong style={{ color: '#0f172a' }}>
                                          Submission of Quotation – விலைப்புள்ளி வழங்குதல் ({activeTender.category || 'Hospital Requirement'}).
                                        </strong>
                                      </div>
                                      <div style={{ marginBottom: '5px' }}>
                                        <strong style={{ color: '#0b3558' }}>Reference (பார்வை):</strong>{' '}
                                        <strong style={{ color: '#b91c1c' }}>
                                          Ward Medical Officer Requirement Letter {getOfficialRefNo(activeTender)}
                                        </strong>
                                      </div>
                                      <div
                                        style={{
                                          display: 'flex',
                                          flexWrap: 'wrap',
                                          gap: '1.25rem',
                                          fontSize: '0.81rem',
                                          color: '#166534',
                                          fontWeight: '700',
                                          marginTop: '4px',
                                        }}
                                      >
                                        <span>Ward Name: {activeTender.wardName}</span>
                                        <span>
                                          Quotation Quarter: {getQuarterFullLabel(activeQuarter || 'Quarter 3')} (
                                          {activeTenderPeriodStr})
                                        </span>
                                        <span>
                                          Quotation Submission Date:{' '}
                                          {selectedQuoteObj.companySubmissionDate ||
                                            selectedQuoteObj.submittedAt ||
                                            activeTender.quotationReceivedDate ||
                                            wmoRequirementLetterDate ||
                                            '01-11-2026'}
                                        </span>
                                      </div>
                                    </div>

                                    <p style={{ fontSize: '0.85rem', lineHeight: 1.6, color: '#1e293b', margin: '0 0 0.9rem 0' }}>
                                      மதிப்பிற்குரிய ஐயா, பார்வையில் காணும் விருத்தாசலம் அரசு மருத்துவமனை கடித எண்{' '}
                                      <strong>{getOfficialRefNo(activeTender)}</strong> ({activeTender.wardName})-ன்படி கோரப்பட்டுள்ள
                                      பொருட்களுக்கான எங்கள் நிறுவனத்தின் விலைப்புள்ளியை (Quotation Rate) கீழ்க்காணும் பட்டியலில்
                                      பணிவுடன் சமர்ப்பிக்கிறோம்.
                                    </p>

                                    {/* 5-Column Quotation Details Table: Sl.No. | Name of Items | Unit | Required Qty | Rate (₹) */}
                                    <table
                                      style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: '0.85rem',
                                        marginBottom: '1.15rem',
                                      }}
                                    >
                                      <thead>
                                        <tr style={{ backgroundColor: '#dbeafe', color: '#1e3a8a' }}>
                                          <th
                                            style={{
                                              border: '1.5px solid #475569',
                                              padding: '8px 10px',
                                              textAlign: 'center',
                                              width: '65px',
                                              fontWeight: '900',
                                            }}
                                          >
                                            Sl.No.
                                          </th>
                                          <th
                                            style={{
                                              border: '1.5px solid #475569',
                                              padding: '8px 12px',
                                              textAlign: 'left',
                                              fontWeight: '900',
                                            }}
                                          >
                                            Name of Items
                                          </th>
                                          <th
                                            style={{
                                              border: '1.5px solid #475569',
                                              padding: '8px 10px',
                                              textAlign: 'center',
                                              width: '110px',
                                              fontWeight: '900',
                                            }}
                                          >
                                            Unit
                                          </th>
                                          <th
                                            style={{
                                              border: '1.5px solid #475569',
                                              padding: '8px 10px',
                                              textAlign: 'center',
                                              width: '130px',
                                              fontWeight: '900',
                                            }}
                                          >
                                            Required Qty
                                          </th>
                                          <th
                                            style={{
                                              border: '1.5px solid #475569',
                                              padding: '8px 12px',
                                              textAlign: 'center',
                                              width: '175px',
                                              fontWeight: '900',
                                            }}
                                          >
                                            Rate (₹)
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {(activeTender.items || []).map((item, idx) => {
                                          const itemUnitClean = getCleanUnitOnly(item);
                                          const itemQtyOnly = getCleanNumericQtyOnly(item.requiredQty);
                                          const vaultForComp = readVaultEntry(
                                            activeTender.id,
                                            activeQuarter || 'Quarter 3',
                                            selectedCompany.id
                                          );
                                          const rawRate = Number(
                                            selectedQuoteObj.rates?.[item.id] ??
                                              vaultForComp?.rates?.[item.id] ??
                                              taSealedRateDraftInputs[selectedCompany.id]?.[item.id] ??
                                              0
                                          );
                                          const hasValidRate = isSelectedSubmitted && rawRate > 0;

                                          return (
                                            <tr key={item.id || idx} style={{ backgroundColor: '#ffffff' }}>
                                              <td
                                                style={{
                                                  border: '1px solid #475569',
                                                  padding: '8px 10px',
                                                  textAlign: 'center',
                                                  fontWeight: '800',
                                                }}
                                              >
                                                {idx + 1}
                                              </td>
                                              <td
                                                style={{
                                                  border: '1px solid #475569',
                                                  padding: '8px 12px',
                                                  fontWeight: '800',
                                                  color: '#0f172a',
                                                }}
                                              >
                                                {item.itemName}
                                                {item.batchNo ? (
                                                  <span
                                                    style={{
                                                      marginLeft: '8px',
                                                      fontSize: '0.73rem',
                                                      color: '#b91c1c',
                                                      fontWeight: '700',
                                                    }}
                                                  >
                                                    ({item.batchNo})
                                                  </span>
                                                ) : null}
                                              </td>
                                              <td
                                                style={{
                                                  border: '1px solid #475569',
                                                  padding: '8px 10px',
                                                  textAlign: 'center',
                                                  fontWeight: '800',
                                                  color: '#1e293b',
                                                }}
                                              >
                                                {itemUnitClean}
                                              </td>
                                              <td
                                                style={{
                                                  border: '1px solid #475569',
                                                  padding: '8px 10px',
                                                  textAlign: 'center',
                                                  fontWeight: '900',
                                                  color: '#0f172a',
                                                }}
                                              >
                                                {itemQtyOnly}
                                              </td>
                                              <td
                                                style={{
                                                  border: '1px solid #475569',
                                                  padding: '8px 12px',
                                                  textAlign: 'center',
                                                  fontWeight: '900',
                                                  backgroundColor: !isSelectedSubmitted
                                                    ? '#fef2f2'
                                                    : isTenderOpenedNow
                                                    ? '#f0fdf4'
                                                    : '#fef3c7',
                                                }}
                                              >
                                                {!isSelectedSubmitted ? (
                                                  <span style={{ color: '#b91c1c', fontSize: '0.78rem', fontWeight: '800' }}>
                                                    ₹0.00 (Not Received)
                                                  </span>
                                                ) : isTenderOpenedNow ? (
                                                  <span style={{ color: '#15803d', fontSize: '0.9rem', fontWeight: '900' }}>
                                                    {hasValidRate ? `₹${rawRate.toFixed(2)}` : '₹0.00'}
                                                  </span>
                                                ) : (
                                                  <span
                                                    style={{
                                                      display: 'inline-block',
                                                      backgroundColor: '#fde68a',
                                                      color: '#92400e',
                                                      border: '1px solid #f59e0b',
                                                      borderRadius: '999px',
                                                      padding: '2px 12px',
                                                      fontSize: '0.78rem',
                                                      fontWeight: '900',
                                                    }}
                                                    title="Quoted Rate is kept hidden until Comparative Statement is completed and Tender is Opened"
                                                  >
                                                    🔒 Hidden
                                                  </span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>

                                    {/* Signature Footer inside Official Company Letter */}
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-end',
                                        flexWrap: 'wrap',
                                        gap: '1rem',
                                        marginTop: '1.25rem',
                                        paddingTop: '0.85rem',
                                        borderTop: '1px dashed #cbd5e1',
                                        fontSize: '0.82rem',
                                      }}
                                    >
                                      <div>
                                        <div>
                                          <strong>Quotation Status:</strong>{' '}
                                          {isSelectedAccepted
                                            ? 'Verified & Accepted'
                                            : isSelectedVerified
                                            ? 'Verified'
                                            : isSelectedSubmitted
                                            ? 'Quotation Received'
                                            : 'Quotation Not Received'}
                                        </div>
                                        <div style={{ color: '#475569', marginTop: '2px' }}>
                                          <strong>Rate Visibility:</strong>{' '}
                                          {isTenderOpenedNow
                                            ? `Opened on ${toSlashFormat(activeTender.tenderOpeningDate || '26/10/2026')}`
                                            : 'Hidden until Comparative Statement & Tender Opening'}
                                        </div>
                                      </div>
                                      <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontWeight: '700', color: '#334155', marginBottom: '18px' }}>
                                          இப்படிக்கு / Yours faithfully,
                                        </div>
                                        <div style={{ fontWeight: '900', color: '#0b3558' }}>For {selectedCompany.name}</div>
                                        <div style={{ fontSize: '0.76rem', color: '#475569' }}>Authorised Signatory</div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Sealed Quotation Rate Entry Box (For Offline/Sealed Envelope Quotations Received by Tender Assistant) */}
                                  {!activeTender.isLocked && (
                                    <div
                                      style={{
                                        marginTop: '1rem',
                                        backgroundColor: '#f8fafc',
                                        border: '1.5px solid #cbd5e1',
                                        borderRadius: '10px',
                                        padding: '0.9rem 1.1rem',
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          flexWrap: 'wrap',
                                          gap: '0.5rem',
                                          marginBottom: '0.6rem',
                                        }}
                                      >
                                        <div style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0b3558' }}>
                                          📝 Record / Update Sealed Quotation Rates for {selectedCompany.name} (Kept Hidden in PDF Until Tender Opening):
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => handleSaveSealedCompanyRatesInModal(selectedCompany)}
                                          style={{
                                            backgroundColor: '#7c3aed',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '7px',
                                            padding: '6px 14px',
                                            fontSize: '0.76rem',
                                            fontWeight: '900',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          💾 Save Sealed Quotation Rates
                                        </button>
                                      </div>
                                      <div
                                        style={{
                                          display: 'grid',
                                          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                                          gap: '0.65rem',
                                        }}
                                      >
                                        {(activeTender.items || []).map((item, idx) => (
                                          <div
                                            key={item.id || idx}
                                            style={{
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                              gap: '0.5rem',
                                              backgroundColor: '#ffffff',
                                              border: '1px solid #cbd5e1',
                                              borderRadius: '7px',
                                              padding: '6px 10px',
                                              fontSize: '0.78rem',
                                            }}
                                          >
                                            <span style={{ fontWeight: '800', color: '#0f172a' }}>
                                              {idx + 1}. {item.itemName} ({getCleanUnitOnly(item)})
                                            </span>
                                            <input
                                              type={isTenderOpenedNow ? 'number' : 'password'}
                                              step="0.01"
                                              min="0"
                                              placeholder="Rate ₹"
                                              value={
                                                taSealedRateDraftInputs[selectedCompany.id]?.[item.id] ??
                                                selectedQuoteObj.rates?.[item.id] ??
                                                ''
                                              }
                                              onChange={(e) =>
                                                setTaSealedRateDraftInputs((prev) => ({
                                                  ...prev,
                                                  [selectedCompany.id]: {
                                                    ...(prev[selectedCompany.id] || {}),
                                                    [item.id]: e.target.value,
                                                  },
                                                }))
                                              }
                                              style={{
                                                width: '95px',
                                                padding: '4px 8px',
                                                borderRadius: '6px',
                                                border: '1.5px solid #94a3b8',
                                                fontWeight: '800',
                                                textAlign: 'right',
                                              }}
                                            />
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontWeight: '700' }}>
                                  No companies are linked to this Reference Number yet.
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* 2. Authorised Resend Modal */}
                  {taResendModalCompany && (
                    <div
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15,23,42,0.55)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          maxWidth: '480px',
                          width: '100%',
                          padding: '1.35rem',
                          boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
                        }}
                      >
                        <h3 style={{ margin: '0 0 0.5rem', color: '#b45309', fontSize: '1rem', fontWeight: '900' }}>
                          Authorised Resend – {taResendModalCompany.name}
                        </h3>
                        <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: '#475569' }}>
                          Recipient: <strong>{taResendModalCompany.email}</strong>. Enter an authorisation reason to record in the dispatch audit history:
                        </p>
                        <input
                          type="text"
                          placeholder="Reason for resend (e.g. Revised validity dates / Vendor request)"
                          value={taResendReason}
                          onChange={(e) => setTaResendReason(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem', boxSizing: 'border-box' }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                          <button
                            type="button"
                            onClick={() => setTaResendModalCompany(null)}
                            style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: '700', cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmAuthorisedResend}
                            style={{ padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', background: '#d97706', color: '#fff', fontWeight: '800', cursor: 'pointer' }}
                          >
                            Confirm Authorised Resend
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4. Save & Lock Confirmation Modal */}
                  {taLockModalOpen && (
                    <div
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15,23,42,0.55)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          maxWidth: '460px',
                          width: '100%',
                          padding: '1.35rem',
                          boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
                        }}
                      >
                        <h3 style={{ margin: '0 0 0.5rem', color: '#b45309', fontSize: '1.02rem', fontWeight: '900' }}>
                          Confirm Save & Lock Tender
                        </h3>
                        <p style={{ margin: '0 0 1rem', fontSize: '0.82rem', color: '#334155' }}>
                          Are you sure you want to lock <strong>{activeTender.tenderFileNo}</strong> with {selectedItems.length} selected item(s)? Once locked, dates, item selections, and company selections cannot be modified without an Authorised Unlock.
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                          <button
                            type="button"
                            onClick={() => setTaLockModalOpen(false)}
                            style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: '700', cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmSaveAndLock}
                            style={{ padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', background: '#d97706', color: '#fff', fontWeight: '800', cursor: 'pointer' }}
                          >
                            🔒 Confirm Save & Lock
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 5. Authorised Unlock Modal */}
                  {taUnlockModalOpen && (
                    <div
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15,23,42,0.55)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          maxWidth: '460px',
                          width: '100%',
                          padding: '1.35rem',
                          boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
                        }}
                      >
                        <h3 style={{ margin: '0 0 0.5rem', color: '#4f46e5', fontSize: '1.02rem', fontWeight: '900' }}>
                          Authorised Unlock – Audit Trail Required
                        </h3>
                        <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: '#475569' }}>
                          Enter the official authorisation reason to unlock <strong>{activeTender.tenderFileNo}</strong>:
                        </p>
                        <input
                          type="text"
                          placeholder="Enter authorisation reason (e.g. Approved by CCSMO / JAO for date extension)"
                          value={taUnlockReason}
                          onChange={(e) => setTaUnlockReason(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem', boxSizing: 'border-box' }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                          <button
                            type="button"
                            onClick={() => setTaUnlockModalOpen(false)}
                            style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: '700', cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmAuthorisedUnlock}
                            style={{ padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', background: '#4f46e5', color: '#fff', fontWeight: '800', cursor: 'pointer' }}
                          >
                            ✓ Authorise Unlock
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 6. Delete Confirmation Modal */}
                  {taDeleteModalOpen && (
                    <div
                      style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15,23,42,0.55)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          maxWidth: '480px',
                          width: '100%',
                          padding: '1.35rem',
                          boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
                        }}
                      >
                        <h3 style={{ margin: '0 0 0.5rem', color: '#dc2626', fontSize: '1.02rem', fontWeight: '900' }}>
                          Confirm Deletion (Audit History Preserved)
                        </h3>
                        <div style={{ marginBottom: '0.75rem', fontSize: '0.8rem' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px', fontWeight: '700', cursor: 'pointer' }}>
                            <input
                              type="radio"
                              name="taDeleteMode"
                              checked={taDeleteMode === 'SELECTED_ITEMS'}
                              onChange={() => setTaDeleteMode('SELECTED_ITEMS')}
                            />
                            Delete only explicitly selected item(s) ({selectedItems.length} selected)
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', cursor: 'pointer' }}>
                            <input
                              type="radio"
                              name="taDeleteMode"
                              checked={taDeleteMode === 'TENDER_RECORD'}
                              onChange={() => setTaDeleteMode('TENDER_RECORD')}
                            />
                            Soft-Delete / Archive current tender record ({activeTender.tenderFileNo})
                          </label>
                        </div>
                        <input
                          type="text"
                          placeholder="Mandatory reason for deletion (recorded in audit trail)"
                          value={taDeleteReason}
                          onChange={(e) => setTaDeleteReason(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem', boxSizing: 'border-box' }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                          <button
                            type="button"
                            onClick={() => setTaDeleteModalOpen(false)}
                            style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: '700', cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmDeleteAction}
                            style={{ padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', background: '#dc2626', color: '#fff', fontWeight: '800', cursor: 'pointer' }}
                          >
                            Confirm Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  </div>
                </div>
              );
            })()}

            {/* 4B. CHIEF PHARMACIST DASHBOARD (STAGE 2: WARD MEDICAL OFFICER -> CHIEF PHARMACIST -> TENDER ASSISTANT) */}
            {activeView === 'PHARMACIST' && !activeTender && (
              <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '2rem', textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 0.5rem', color: '#0b3558', fontWeight: '800' }}>
                  தற்போது Chief Pharmacist சரிபார்ப்புக்கு எந்தப் பதிவும் நிலுவையில் இல்லை.
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                  Ward Medical Officer Forward செய்யும் புதிய பதிவுகள் இங்கு காண்பிக்கப்படும். (JAO Approved செய்யப்பட்ட பதிவுகள் தானாகவே Approved Item List-க்கு மாற்றப்பட்டுவிட்டன).
                </p>
              </div>
            )}
            {activeView === 'PHARMACIST' && activeTender && (() => {
              const wmoLetter = getOfficialLetterDetails(activeTender.category, activeTender.items);
              const refNumberDisplay = activeTender.originalRefNo || activeTender.tenderFileNo;
              const isPharmacistStageLocked =
                !activeTender.isPlaceholderTender && getCentralWorkflowStage(activeTender) >= 3;
              const selectedPharmacistItems = (activeTender.items || []).filter((it) => !it.removedByPharmacist);
              const removedPharmacistItems = (activeTender.items || []).filter((it) => it.removedByPharmacist);
              const wardForRef = activeTender.wardName || 'Cemonce Center';
              const dateForRef = toDashFormat(activeTender.requisitionDate || activeTender.requirementDate || getBritishDateNow());
              const isIndentRecord =
                Boolean(activeTender.isIndentRequisition) || String(refNumberDisplay || '').includes('/Indent/');
              const totalPharmacistSelectedAmount = selectedPharmacistItems.reduce(
                (s, it) =>
                  s +
                  Number(isIndentRecord ? (it.approvedRate || it.tnmscRate || 0) : (it.tnmscRate || 0)) *
                    Number(it.requiredQty || 1),
                0
              );
              const singleAutoRefDisplay = isIndentRecord
                ? activeTender.indentRefNo || refNumberDisplay || `R.No:001/Indent/${wardForRef}/2026 Dated:${dateForRef}`
                : activeTender.quotationRefNo || refNumberDisplay || `R.No:001/Quotation/${wardForRef}/2026 Dated:${dateForRef}`;

              // Separate Active Pending Requirements (Stage 2) vs Forwarded History (Stage >= 3)
              const cpPendingOnlyList = activeTendersList.filter((t) => getCentralWorkflowStage(t) === 2);
              const cpForwardedHistoryList = activeTendersList.filter((t) => getCentralWorkflowStage(t) >= 3);
              const hideIndentItemsAfterForward = isIndentRecord && isPharmacistStageLocked;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Compact Top Bar: Single Active Requirement Reference Number (Indent OR Quotation) + Requirement Switcher + Letter Actions */}
                  <div
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '12px',
                      padding: '1rem 1.25rem',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: isIndentRecord ? '#f0fdf4' : '#eff6ff',
                        border: `1.5px solid ${isIndentRecord ? '#16a34a' : '#2563eb'}`,
                        borderRadius: '10px',
                        padding: '0.6rem 1rem',
                        marginBottom: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: '900',
                          color: isIndentRecord ? '#14532d' : '#1e3a8a',
                          textTransform: 'uppercase',
                        }}
                      >
                        {isIndentRecord
                          ? '📋 Indian / Indent Preparation Reference Number (Immutable):'
                          : '➕ Quotation Side Reference Number (Immutable):'}
                      </span>
                      <span
                        style={{
                          fontSize: '0.88rem',
                          fontWeight: '900',
                          color: isIndentRecord ? '#166534' : '#1d4ed8',
                          backgroundColor: isIndentRecord ? '#dcfce7' : '#dbeafe',
                          padding: '4px 12px',
                          borderRadius: '6px',
                        }}
                      >
                        {singleAutoRefDisplay}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        borderBottom: '1px solid #e2e8f0',
                        paddingBottom: '0.75rem',
                        marginBottom: '0.85rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: '260px' }}>
                        <select
                          value={activeTender.id}
                          onChange={(e) => {
                            if (e.target.value) setSelectedTenderId(e.target.value);
                          }}
                          style={{
                            flex: 1,
                            padding: '0.45rem 0.75rem',
                            borderRadius: '8px',
                            border: '1.5px solid #2563eb',
                            fontWeight: '800',
                            fontSize: '0.82rem',
                            backgroundColor: '#ffffff',
                            color: '#0f172a',
                          }}
                        >
                          {cpPendingOnlyList.length > 0 && (
                            <optgroup label="Pending Verification (Active Pending List)">
                              {cpPendingOnlyList.map((t) => {
                                const rLabel = (t.originalRefNo || t.tenderFileNo || '').replace(/\s+Dated:/, ' Dated:');
                                return (
                                  <option key={t.id} value={t.id}>
                                    {`${rLabel} — Ward: ${t.wardName || 'Ward'}`}
                                  </option>
                                );
                              })}
                            </optgroup>
                          )}
                          {cpForwardedHistoryList.length > 0 && (
                            <optgroup label="Pending History (Forwarded to Tender Assistant – Locked)">
                              {cpForwardedHistoryList.map((t) => {
                                const rLabel = (t.originalRefNo || t.tenderFileNo || '').replace(/\s+Dated:/, ' Dated:');
                                return (
                                  <option key={t.id} value={t.id}>
                                    {`🔒 ${rLabel} (Forwarded – Reference Number Only)`}
                                  </option>
                                );
                              })}
                            </optgroup>
                          )}
                        </select>
                      </div>

                      {!hideIndentItemsAfterForward && (
                        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setPharmacistShowLetter(!pharmacistShowLetter)}
                            style={{
                              backgroundColor: '#0b3558',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '0.46rem 0.9rem',
                              fontSize: '0.79rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                            }}
                          >
                            {pharmacistShowLetter ? '▲ Hide Original Requirement Letter' : '▼ View Original Requirement Letter'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isIndentRecord
                                ? handleDownloadIndentLocalPurchaseLetter(activeTender.items, activeTender)
                                : handleDownloadLetter(activeTender)
                            }
                            style={{
                              backgroundColor: '#1d4ed8',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '0.46rem 0.9rem',
                              fontSize: '0.79rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                            }}
                          >
                            <Download size={14} /> Download / Print Original Requirement Letter
                          </button>
                        </div>
                      )}
                    </div>

                    {/* When an Indian Preparation Requirement is Forwarded to Tender Assistant, hide the Item List and show ONLY the Locked Reference Number */}
                    {hideIndentItemsAfterForward ? (
                      <div
                        style={{
                          backgroundColor: '#fef2f2',
                          border: '2px solid #dc2626',
                          borderRadius: '10px',
                          padding: '1.15rem 1.25rem',
                          color: '#991b1b',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem',
                        }}
                      >
                        <div style={{ fontWeight: '900', fontSize: '0.95rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span>🔒 Forwarded to Tender Assistant — Requirement Item List Hidden (Reference Number Locked)</span>
                          <span style={{ backgroundColor: '#fee2e2', padding: '3px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '900' }}>
                            {singleAutoRefDisplay}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#7f1d1d', fontWeight: '700' }}>
                          இந்த Indian Preparation Requirement List சரிபார்க்கப்பட்டு Tender Assistant Dashboard-க்கு அனுப்பப்பட்டுவிட்டது. விதிமுறைப்படி அனுப்பப்பட்ட Item List மீண்டும் Pending List-ல் காட்டப்படாது மற்றும் இதில் எந்த மாற்றமும் செய்ய முடியாது.
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Optional Expandable Original Requirement Letter Preview */}
                        {pharmacistShowLetter && (
                          <div
                            style={{
                              backgroundColor: '#ffffff',
                              border: '2px solid #475569',
                              borderRadius: '10px',
                              padding: '1.25rem 1.5rem',
                              marginBottom: '1rem',
                            }}
                          >
                            <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  backgroundColor: wmoLetter.badgeBg,
                                  color: wmoLetter.badgeColor,
                                  fontWeight: '900',
                                  fontSize: '0.95rem',
                                  padding: '4px 18px',
                                  borderRadius: '8px',
                                }}
                              >
                                {isIndentRecord ? 'WARD INDENT REQUISITION LETTER' : wmoLetter.badgeTitle}
                              </span>
                            </div>
                            <div style={{ textAlign: 'center', fontWeight: '800', fontSize: '0.9rem', color: '#0f172a', marginBottom: '0.65rem' }}>
                              அரசு மருத்துவமனை, விருத்தாசலம், கடலூர் மாவட்டம்.
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.82rem', marginBottom: '0.65rem' }}>
                              <div>
                                <strong>அனுப்புநர்:</strong> மருத்துவ அலுவலர் ({activeTender.doctorName || '—'}), வார்டு: {activeTender.wardName || '—'}
                              </div>
                              <div>
                                <strong>பெறுநர்:</strong> முதன்மைக் குடிமை மருத்துவ அலுவலர் / தலைமை மருந்தாளுநர், அரசு மருத்துவமனை, விருத்தாசலம்.
                              </div>
                            </div>
                            <div style={{ fontWeight: '800', fontSize: '0.84rem', color: '#b91c1c', textAlign: 'center', borderBottom: '1.5px solid #16a34a', paddingBottom: '3px', marginBottom: '0.6rem' }}>
                              {refNumberDisplay}
                            </div>
                            <div style={{ fontWeight: '800', fontSize: '0.84rem', marginBottom: '0.5rem', color: '#0f172a' }}>
                              பொருள்: {wmoLetter.subject}
                            </div>
                            {wmoLetter.paragraphs.map((p, idx) => (
                              <p key={idx} style={{ textIndent: '1.5rem', fontSize: '0.82rem', lineHeight: 1.55, margin: '0 0 0.5rem 0', color: '#1e293b' }}>
                                {p}
                              </p>
                            ))}
                          </div>
                        )}

                        {/* Chief Pharmacist Instruction Banner */}
                        <div
                          style={{
                            backgroundColor: '#fef3c7',
                            border: '1.5px solid #f59e0b',
                            borderRadius: '8px',
                            padding: '0.6rem 0.9rem',
                            marginBottom: '0.75rem',
                            fontSize: '0.84rem',
                            fontWeight: '800',
                            color: '#92400e',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                          }}
                        >
                          <span>
                            {isIndentRecord
                              ? '💊 Chief Pharmacist Verification (Indian Preparation): Verify Approved Items, Remove Unnecessary Items & Confirm TNMS Non-Availability Remarks'
                              : '💊 Chief Pharmacist Work: Fill TNMSC Rate (₹) and Old Rate (₹) (பழைய கொள்முதல் விலை) & Verify Stock'}
                          </span>
                          <span style={{ backgroundColor: '#ffffff', padding: '3px 10px', borderRadius: '6px', border: '1px solid #fcd34d', color: '#b45309', fontSize: '0.78rem' }}>
                            Mandatory before forwarding to Tender Assistant
                          </span>
                        </div>

                        {/* Requirement Items Table (Batch Number, Item Name, Unit, Available Stock, Required Quantity, TNMSC Rate, Old Rate) */}
                        <div style={{ overflowX: 'auto', opacity: isPharmacistStageLocked ? 0.65 : 1, pointerEvents: isPharmacistStageLocked ? 'none' : 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', backgroundColor: isPharmacistStageLocked ? '#f1f5f9' : '#ffffff' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left' }}>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '55px', textAlign: 'center' }}>Sl. No.</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '125px', textAlign: 'center', color: '#b91c1c' }}>Batch Number</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '85px', textAlign: 'center' }}>Unit</th>
                                {isIndentRecord && (
                                  <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '155px', textAlign: 'center', backgroundColor: '#eff6ff', color: '#1e3a8a' }}>
                                    Company Name
                                  </th>
                                )}
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px', textAlign: 'right' }}>Available Stock</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px', textAlign: 'right' }}>Required Quantity</th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '155px', textAlign: 'right', backgroundColor: '#dbeafe', color: '#1e3a8a' }}>
                                  {isIndentRecord ? 'Approved Rate (₹)' : 'TNMSC Rate (₹) *'}
                                  <br />
                                  <span style={{ fontSize: '0.68rem', fontWeight: '700' }}>
                                    {isIndentRecord ? '(From Approved Table)' : '(Chief Pharmacist Fill)'}
                                  </span>
                                </th>
                                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '155px', textAlign: 'right', backgroundColor: '#fef3c7', color: '#92400e' }}>
                                  Old Rate (₹) *<br />
                                  <span style={{ fontSize: '0.68rem', fontWeight: '700' }}>(பழைய விலை - Chief Pharmacist Fill)</span>
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {(activeTender.items || []).map((item, idx) => (
                                <tr key={item.id || idx}>
                                  <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', backgroundColor: '#f8fafc' }}>
                                    {idx + 1}
                                  </td>
                                  <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#b91c1c', backgroundColor: '#fef2f2' }}>
                                    {item.batchNo || `B-${activeTender.refCode || 126}-${String(idx + 1).padStart(2, '0')}`}
                                  </td>
                                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#0f172a' }}>
                                    <input
                                      type="text"
                                      placeholder="Enter Item Name..."
                                      value={item.itemName || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it, i) => (i === idx ? { ...it, itemName: val } : it)),
                                        }));
                                      }}
                                      style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #94a3b8', fontWeight: '700', color: '#0f172a', boxSizing: 'border-box' }}
                                    />
                                  </td>
                                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '600' }}>
                                    <input
                                      type="text"
                                      placeholder="Unit"
                                      value={item.unit || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it, i) => (i === idx ? { ...it, unit: val } : it)),
                                        }));
                                      }}
                                      style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #94a3b8', textAlign: 'center', fontWeight: '600', boxSizing: 'border-box' }}
                                    />
                                  </td>
                                  {isIndentRecord && (
                                    <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                                      {item.approvedCompany || item.lowestCompany || 'MEDI SAGAR'}
                                    </td>
                                  )}
                                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                    <input
                                      type="number"
                                      value={item.availableStock ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it, i) => (i === idx ? { ...it, availableStock: val } : it)),
                                        }));
                                      }}
                                      style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #94a3b8', textAlign: 'right', fontWeight: '700', boxSizing: 'border-box' }}
                                    />
                                  </td>
                                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>
                                    <input
                                      type="number"
                                      value={item.requiredQty ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it, i) => (i === idx ? { ...it, requiredQty: val } : it)),
                                        }));
                                      }}
                                      style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #94a3b8', textAlign: 'right', fontWeight: '800', color: '#15803d', boxSizing: 'border-box' }}
                                    />
                                  </td>
                                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#eff6ff' }}>
                                    <input
                                      type="number"
                                      step="0.01"
                                      placeholder="Enter TNMSC Rate"
                                      value={item.tnmscRate ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it, i) => (i === idx ? { ...it, tnmscRate: val } : it)),
                                        }));
                                      }}
                                      style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1.5px solid #2563eb', textAlign: 'right', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#ffffff', boxSizing: 'border-box' }}
                                    />
                                  </td>
                                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#fffbeb' }}>
                                    <input
                                      type="number"
                                      step="0.01"
                                      placeholder="Enter Old Rate"
                                      value={item.oldRate ?? item.marketRate ?? 0}
                                      onChange={(e) => {
                                        const val = Number(e.target.value || 0);
                                        updateActiveTender((t) => ({
                                          ...t,
                                          items: t.items.map((it, i) =>
                                            i === idx ? { ...it, oldRate: val, marketRate: val } : it
                                          ),
                                        }));
                                      }}
                                      style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1.5px solid #d97706', textAlign: 'right', fontWeight: '800', color: '#92400e', backgroundColor: '#ffffff', boxSizing: 'border-box' }}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>

                  {!hideIndentItemsAfterForward && (
                    <>
                      {/* 2B. Selected Items to Forward & Removed Items Summary (Matching Chief Pharmacist Screenshot) */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                          gap: '1rem',
                          opacity: isPharmacistStageLocked ? 0.65 : 1,
                        }}
                      >
                        {/* Selected Items to Forward */}
                        <div style={{ border: '1.5px solid #86efac', borderRadius: '10px', overflow: 'hidden', backgroundColor: isPharmacistStageLocked ? '#f1f5f9' : '#ffffff' }}>
                          <div style={{ backgroundColor: '#dcfce7', padding: '0.6rem 1rem', fontWeight: '900', fontSize: '0.86rem', color: '#166534' }}>
                            ② Selected Items to Forward / அனுப்ப தேர்ந்தெடுக்கப்பட்ட பொருட்கள் (மொத்தம் : {selectedPharmacistItems.length})
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                              <thead>
                                <tr style={{ backgroundColor: '#f0fdf4', textAlign: 'left' }}>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Sl.No.</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Unit</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Req Qty</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Rate (₹)</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Amount (₹)</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedPharmacistItems.map((it, idx) => (
                                  <tr key={it.id || idx}>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{idx + 1}</td>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{it.itemName}</td>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{it.unit}</td>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800' }}>{it.requiredQty}</td>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>
                                      ₹{Number(isIndentRecord ? (it.approvedRate || it.tnmscRate || 0) : (it.tnmscRate || 0)).toFixed(2)}
                                    </td>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800' }}>
                                      ₹{(
                                        Number(isIndentRecord ? (it.approvedRate || it.tnmscRate || 0) : (it.tnmscRate || 0)) *
                                        Number(it.requiredQty || 1)
                                      ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>
                                    <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                      <button
                                        type="button"
                                        disabled={isPharmacistStageLocked}
                                        onClick={() => {
                                          updateActiveTender((t) => ({
                                            ...t,
                                            items: t.items.map((row) => (row.id === it.id ? { ...row, removedByPharmacist: true, removeReason: 'Available in Hospital Stock / DMS' } : row)),
                                          }));
                                        }}
                                        style={{ backgroundColor: isPharmacistStageLocked ? '#94a3b8' : '#dc2626', color: '#fff', border: 'none', borderRadius: '5px', padding: '3px 8px', fontSize: '0.72rem', fontWeight: '800', cursor: isPharmacistStageLocked ? 'not-allowed' : 'pointer' }}
                                      >
                                        🗑 Remove
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div style={{ padding: '0.55rem 1rem', backgroundColor: '#f8fafc', borderTop: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#1e3a8a', fontSize: '0.88rem' }}>
                            Total Amount : ₹ {totalPharmacistSelectedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>

                        {/* Removed Items (Not Available / Available in Stock) */}
                        <div style={{ border: '1.5px solid #fca5a5', borderRadius: '10px', overflow: 'hidden', backgroundColor: isPharmacistStageLocked ? '#f1f5f9' : '#ffffff' }}>
                          <div style={{ backgroundColor: '#fee2e2', padding: '0.6rem 1rem', fontWeight: '900', fontSize: '0.86rem', color: '#991b1b' }}>
                            ③ Removed Items (Available in Stock) / நீக்கப்பட்ட பொருட்கள் (மொத்தம் : {removedPharmacistItems.length})
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                              <thead>
                                <tr style={{ backgroundColor: '#fef2f2', textAlign: 'left' }}>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Sl.No.</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Unit</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Requested Qty</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Reason</th>
                                  <th style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Restore</th>
                                </tr>
                              </thead>
                              <tbody>
                                {removedPharmacistItems.length === 0 ? (
                                  <tr>
                                    <td colSpan={6} style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontStyle: 'italic' }}>
                                      நீக்கப்பட்ட பொருட்கள் எதுவும் இல்லை.
                                    </td>
                                  </tr>
                                ) : (
                                  removedPharmacistItems.map((it, idx) => (
                                    <tr key={it.id || idx}>
                                      <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{idx + 1}</td>
                                      <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{it.itemName}</td>
                                      <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{it.unit}</td>
                                      <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>{it.requiredQty}</td>
                                      <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', color: '#991b1b', fontWeight: '700' }}>{it.removeReason || 'Available in Hospital Stock / DMS'}</td>
                                      <td style={{ padding: '5px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                        <button
                                          type="button"
                                          disabled={isPharmacistStageLocked}
                                          onClick={() => {
                                            updateActiveTender((t) => ({
                                              ...t,
                                              items: t.items.map((row) => (row.id === it.id ? { ...row, removedByPharmacist: false } : row)),
                                            }));
                                          }}
                                          style={{ backgroundColor: isPharmacistStageLocked ? '#94a3b8' : '#15803d', color: '#fff', border: 'none', borderRadius: '5px', padding: '3px 8px', fontSize: '0.72rem', fontWeight: '800', cursor: isPharmacistStageLocked ? 'not-allowed' : 'pointer' }}
                                        >
                                          + Restore
                                        </button>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>

                      {/* 4. Chief Pharmacist Verification & Recommendation Note + Save & Forward to Tender Assistant */}
                      <div
                        style={{
                          backgroundColor: isPharmacistStageLocked ? '#f1f5f9' : '#ffffff',
                          border: isPharmacistStageLocked ? '1.5px solid #94a3b8' : '1.5px solid #f59e0b',
                          borderRadius: '12px',
                          padding: '1.15rem 1.25rem',
                          opacity: isPharmacistStageLocked ? 0.68 : 1,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                          <label style={{ fontSize: '0.88rem', fontWeight: '900', color: '#92400e' }}>
                            ④ Chief Pharmacist Remarks / Default Declaration (முதன்மை மருந்தாளுநர் கருத்து):
                          </label>
                          {!isPharmacistStageLocked && (
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveTender({
                                  pharmacistNote: DEFAULT_CP_TNMS_DECLARATION,
                                  remarks: DEFAULT_CP_TNMS_DECLARATION,
                                })
                              }
                              style={{
                                backgroundColor: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #93c5fd',
                                borderRadius: '6px',
                                padding: '3px 10px',
                                fontSize: '0.74rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                              }}
                            >
                              ↺ Reset to Default TNMS Declaration
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={3}
                          disabled={isPharmacistStageLocked}
                          placeholder={DEFAULT_CP_TNMS_DECLARATION}
                          value={
                            activeTender.pharmacistNote ??
                            activeTender.remarks ??
                            (isIndentRecord ? DEFAULT_CP_TNMS_DECLARATION : '')
                          }
                          onChange={(e) =>
                            updateActiveTender({
                              pharmacistNote: e.target.value,
                              remarks: e.target.value,
                            })
                          }
                          style={{
                            width: '100%',
                            padding: '0.65rem 0.85rem',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.85rem',
                            fontWeight: '600',
                            boxSizing: 'border-box',
                            marginBottom: '0.9rem',
                            backgroundColor: isPharmacistStageLocked ? '#e2e8f0' : '#ffffff',
                          }}
                        />

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => {
                                const header = ['Sl.No', 'Batch No', 'Item Name', 'Unit', 'Required Qty', 'TNMSC Rate', 'Old Rate'];
                                const rows = selectedPharmacistItems.map((it, i) => [i + 1, it.batchNo, it.itemName, it.unit, it.requiredQty, it.tnmscRate, it.oldRate ?? it.marketRate ?? 0]);
                                const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
                                const wb = XLSX.utils.book_new();
                                XLSX.utils.book_append_sheet(wb, ws, 'Selected Items');
                                XLSX.writeFile(wb, `Pharmacist_Selected_Items_${activeTender.refCode || '126'}.xlsx`);
                              }}
                              style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.15rem', fontSize: '0.82rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                              📥 Download Excel (Selected)
                            </button>
                          </div>

                          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              disabled={isPharmacistStageLocked}
                              onClick={() => {
                                const note =
                                  activeTender.pharmacistNote ||
                                  activeTender.remarks ||
                                  (isIndentRecord
                                    ? DEFAULT_CP_TNMS_DECLARATION
                                    : 'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது.');
                                updateActiveTender({ pharmacistNote: note, remarks: note });
                                showToast(`✓ Chief Pharmacist verification note saved for ${refNumberDisplay}`);
                              }}
                              style={{
                                backgroundColor: isPharmacistStageLocked ? '#94a3b8' : '#15803d',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '0.6rem 1.4rem',
                                fontSize: '0.86rem',
                                fontWeight: '800',
                                cursor: isPharmacistStageLocked ? 'not-allowed' : 'pointer',
                              }}
                            >
                              Save
                            </button>

                            <button
                              type="button"
                              disabled={isPharmacistStageLocked}
                              onClick={() => {
                                const note =
                                  activeTender.pharmacistNote ||
                                  activeTender.remarks ||
                                  (isIndentRecord
                                    ? DEFAULT_CP_TNMS_DECLARATION
                                    : 'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது. உள்ளூர் கொள்முதல் மூலம் வாங்கப் பரிந்துரைக்கப்படுகிறது.');
                                const currentId = activeTender.id;
                                updateTenderStatus(
                                  currentId,
                                  'QUOTATION_CALL',
                                  note,
                                  'PHARMACIST_FORWARD_TO_TENDER_ASST'
                                );
                                if (isIndentRecord) {
                                  appendIndentAuditLog(
                                    'CP_VERIFIED_AND_FORWARDED_TO_TA',
                                    singleAutoRefDisplay,
                                    'Chief Pharmacist',
                                    `Verified ${selectedPharmacistItems.length} item(s) (${removedPharmacistItems.length} removed) with TNMS Declaration and forwarded to Tender Assistant Dashboard.`
                                  );
                                }
                                const nextPending = cpPendingOnlyList.find((t) => t.id !== currentId);
                                if (nextPending) {
                                  setSelectedTenderId(nextPending.id);
                                }
                                showToast('🔒 Forwarded to Tender Assistant! Item List hidden from Pending List & moved to Pending History (Reference Number Only).');
                              }}
                              style={{
                                backgroundColor: isPharmacistStageLocked ? '#94a3b8' : '#7c3aed',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '0.6rem 1.6rem',
                                fontSize: '0.88rem',
                                fontWeight: '800',
                                cursor: isPharmacistStageLocked ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                              }}
                            >
                              {isPharmacistStageLocked ? '🔒 Forwarded to Tender Assistant' : '↗ Forwarded to Tender Assistant'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Chief Pharmacist – Pending History (Reference Number Only – Locked, Item List Hidden) */}
                  {cpForwardedHistoryList.length > 0 && (
                    <div
                      style={{
                        backgroundColor: '#f8fafc',
                        border: '1.5px solid #cbd5e1',
                        borderRadius: '12px',
                        padding: '0.9rem 1.15rem',
                      }}
                    >
                      <div style={{ fontSize: '0.86rem', fontWeight: '900', color: '#0b3558', marginBottom: '0.55rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <span>📜 Chief Pharmacist – Pending History (Forwarded to Tender Assistant — Reference Number Only)</span>
                        <span style={{ fontSize: '0.74rem', fontWeight: '800', color: '#dc2626', backgroundColor: '#fef2f2', padding: '2px 10px', borderRadius: '999px', border: '1px solid #fecaca' }}>
                          🔒 Editing Disabled &amp; Item List Hidden
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        {cpForwardedHistoryList.map((hItem) => {
                          const hRef = (hItem.indentRefNo || hItem.originalRefNo || hItem.tenderFileNo || '').replace(/\s+Dated:/, ' Dated:');
                          return (
                            <span
                              key={hItem.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: '#ffffff',
                                color: '#334155',
                                border: '1.5px solid #94a3b8',
                                borderRadius: '8px',
                                padding: '5px 12px',
                                fontSize: '0.79rem',
                                fontWeight: '800',
                              }}
                            >
                              <span>🔒 {hRef}</span>
                              <span style={{ fontSize: '0.7rem', color: '#15803d', fontWeight: '900', backgroundColor: '#dcfce7', padding: '1px 7px', borderRadius: '4px' }}>
                                Forwarded to Tender Assistant
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 5. SHARED TENDER WORKFLOW & COMPARATIVE STATEMENT TABLE FOR SUPERINTENDENT, JAO & HIGHER OFFICIAL */}
            {['SUPERINTENDENT', 'JAO', 'HIGHER_OFFICIAL'].includes(activeView) && !activeTender && (
              <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '2rem', textAlign: 'center' }}>
                {(activeView === 'JAO' || activeView === 'HIGHER_OFFICIAL') && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1rem' }}>
                    <button
                      type="button"
                      onClick={() => setShowApprovedItemModal(true)}
                      style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.15rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}
                    >
                      ✓ Approved Item List ({approvedTendersList.length})
                    </button>
                  </div>
                )}
                <h3 style={{ margin: '0 0 0.5rem', color: '#0b3558', fontWeight: '800' }}>
                  {activeView === 'SUPERINTENDENT'
                    ? 'தற்போது Superintendent சரிபார்ப்புக்கு எந்தப் பதிவும் நிலுவையில் இல்லை.'
                    : 'தற்போது JAO Pending Approval-ல் எந்தப் பதிவும் நிலுவையில் இல்லை.'}
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                  {activeView === 'SUPERINTENDENT'
                    ? 'Tender Assistant Forward செய்யும் பதிவுகள் இங்கு காண்பிக்கப்படும். (JAO Approved செய்யப்பட்ட பதிவுகள் அனைத்தும் தானாகவே Approved Item List-க்கு மாற்றப்பட்டுவிட்டன).'
                    : 'JAO Approved செய்யப்பட்ட அனைத்துப் பதிவுகளும் பழைய நிலைகளிலிருந்து நீக்கப்பட்டு "Approved Item List"-ல் சேர்க்கப்பட்டுள்ளன.'}
                </p>
              </div>
            )}

            {['SUPERINTENDENT', 'JAO', 'HIGHER_OFFICIAL'].includes(activeView) && activeTender && (() => {
              const stageRank = getCentralWorkflowStage(activeTender);
              const isSupStageLocked = activeView === 'SUPERINTENDENT' && stageRank >= 5;
              const eligibleActiveComps = getMappedCompaniesForTender(activeTender);
              const activeQuarterForSupJao = activeTender.quarterPeriod || 'Quarter 4';
              const quarterQuotesForSupJao = getQuarterQuotations(activeTender, activeQuarterForSupJao);
              const combinedQuotePool = [
                ...(Array.isArray(quarterQuotesForSupJao) ? quarterQuotesForSupJao : []),
                ...(Array.isArray(activeTender.quotations) ? activeTender.quotations : []),
              ];
              const eligibleQuotations = eligibleActiveComps.map((comp) => {
                const compNorm = String(comp.name || '').trim().toUpperCase().replace(/\s+/g, ' ');
                const foundQ = combinedQuotePool.find(
                  (q) =>
                    String(q.companyId) === String(comp.id) ||
                    (comp.masterId != null && String(q.companyId) === String(comp.masterId)) ||
                    String(q.companyName || '').trim().toUpperCase().replace(/\s+/g, ' ') === compNorm ||
                    (q.email && comp.email && q.email.toLowerCase() === comp.email.toLowerCase())
                );
                return (
                  foundQ || {
                    companyId: comp.id,
                    companyName: comp.name,
                    email: comp.email,
                    otpVerificationStatus: 'Pending',
                    quotationRateVisibility: 'Locked',
                    rates: {},
                  }
                );
              });
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Superintendent Auto-Lock Banner when already forwarded to JAO */}
                  {isSupStageLocked && (
                    <div
                      style={{
                        backgroundColor: '#fef2f2',
                        border: '2px solid #dc2626',
                        borderRadius: '10px',
                        padding: '0.75rem 1.15rem',
                        color: '#991b1b',
                        fontWeight: '900',
                        fontSize: '0.86rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                      }}
                    >
                      <span>🔒 LOCKED – FORWARDED TO JAO (Superintendent Table Dimmed & Editing Disabled)</span>
                      <span style={{ backgroundColor: '#fee2e2', padding: '3px 10px', borderRadius: '6px', fontSize: '0.78rem' }}>
                        Workflow Status: {getCentralWorkflowStatusCode(activeTender)}
                      </span>
                    </div>
                  )}

                  {/* Top-Left Approved Item List Button for JAO */}
                  {(activeView === 'JAO' || activeView === 'HIGHER_OFFICIAL') && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <button
                        type="button"
                        onClick={() => setShowApprovedItemModal(true)}
                        style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.2rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem', boxShadow: '0 2px 6px rgba(21,128,61,0.25)' }}
                      >
                        ✓ Approved Item List ({approvedTendersList.length})
                      </button>
                    </div>
                  )}

                  {/* Tender Selector & Action Bar */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
                    <div style={{ flex: 1, minWidth: '300px' }}>
                      <label style={{ fontSize: '0.84rem', fontWeight: '900', color: '#1e3a8a', display: 'block', marginBottom: '4px' }}>
                        → Reference Number List Box * :
                      </label>
                      <select
                        value={activeTender.id}
                        onChange={(e) => {
                          if (!e.target.value) {
                            alert('Please Select a Requirement Reference Number');
                            return;
                          }
                          setSelectedTenderId(e.target.value);
                        }}
                        style={{ width: '100%', padding: '0.5rem 0.8rem', borderRadius: '8px', border: '2px solid #2563eb', backgroundColor: '#eff6ff', color: '#1e3a8a', fontWeight: '800', fontSize: '0.86rem' }}
                      >
                        <option value="">-- Select Requirement Reference Number --</option>
                        {activeTendersList.map((t) => {
                          const rLabel = (t.originalRefNo || t.tenderFileNo || '').replace(/\s+Dated:/, ' Dated:');
                          const dLabel = t.requisitionDate || toDashFormat(t.requirementDate);
                          return (
                            <option key={t.id} value={t.id}>
                              {`${rLabel} — Ward: ${t.wardName || 'Cemonce Center'} | Date: ${dLabel} | Items: ${(t.items || []).length} | Status: ${getCentralWorkflowStatusCode(t)}`}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Role-Specific Action Buttons */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                      {activeView === 'SUPERINTENDENT' && (
                        <button
                          type="button"
                          disabled={isSupStageLocked}
                          onClick={() => {
                            updateTenderStatus(activeTender.id, 'PENDING_JAO', 'Comparative statement verified by Superintendent and forwarded to JAO');
                            showToast('🔒 Verified & Forwarded to JAO! Superintendent Table is now Auto-Locked.');
                          }}
                          style={{
                            backgroundColor: isSupStageLocked ? '#94a3b8' : '#be123c',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.55rem 1.15rem',
                            fontWeight: '800',
                            cursor: isSupStageLocked ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {isSupStageLocked
                            ? '🔒 Locked – Forwarded to JAO'
                            : '✓ Verified & Forward to JAO'}
                        </button>
                      )}

                      {(activeView === 'JAO' || activeView === 'HIGHER_OFFICIAL') && (
                        <button
                          type="button"
                          onClick={() => {
                            updateTenderStatus(activeTender.id, 'APPROVED', 'Final Rate & Tender Approved by JAO', 'TENDER_APPROVED');
                            setShowApprovedItemModal(true);
                            showToast('✓ JAO APPROVED! Record removed from all pending dashboards and added to Tender Approved List.');
                          }}
                          style={{
                            backgroundColor: '#15803d',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.6rem 1.35rem',
                            fontWeight: '900',
                            cursor: 'pointer',
                            fontSize: '0.88rem',
                            boxShadow: '0 4px 10px rgba(21,128,61,0.3)',
                          }}
                        >
                          ✓ JAO APPROVED
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Comparative Statement Table (DIMMED + LOCKED when Superintendent has forwarded to JAO) */}
                  <div
                    style={{
                      overflowX: 'auto',
                      border: isSupStageLocked ? '2px solid #94a3b8' : '1px solid #cbd5e1',
                      borderRadius: '12px',
                      opacity: isSupStageLocked ? 0.65 : 1,
                      backgroundColor: isSupStageLocked ? '#f1f5f9' : '#ffffff',
                    }}
                  >
                    <div style={{ backgroundColor: '#0b3558', color: '#fff', padding: '0.65rem 1rem', fontWeight: '800', fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span>Comparative Statement – {activeTender.tenderFileNo} ({activeTender.title})</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: '700', backgroundColor: isSupStageLocked ? '#dc2626' : 'rgba(255,255,255,0.15)', padding: '3px 10px', borderRadius: '6px' }}>
                          {isSupStageLocked ? '🔒 LOCKED – FORWARDED TO JAO' : `Status: ${getCentralWorkflowStatusCode(activeTender)}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const header = ['Sl', 'Item Name', 'Unit', 'Avail Stock', 'Req Qty', 'TNMSC Rate', 'Old Rate', ...eligibleQuotations.map((q) => q.companyName), 'Lowest Rate (L1)', 'Lowest Company'];
                            const rows = activeTender.items.map((item, idx) => {
                              const qRates = eligibleQuotations.map((q) => {
                                const isV = (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') && q.quotationRateVisibility === 'Available';
                                return isV ? (q.rates && q.rates[item.id] ? q.rates[item.id] : '-') : 'Locked';
                              });
                              return [idx + 1, item.itemName, item.unit, item.availableStock, item.requiredQty, item.tnmscRate, item.oldRate ?? item.marketRate ?? 0, ...qRates, item.lowestRate || '-', item.lowestCompany || '-'];
                            });
                            const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
                            const wb = XLSX.utils.book_new();
                            XLSX.utils.book_append_sheet(wb, ws, 'Comparative Statement');
                            XLSX.writeFile(wb, 'Comparative_Statement_' + (activeTender.refCode || 'tender') + '.xlsx');
                          }}
                          style={{ backgroundColor: '#166534', color: '#fff', border: 'none', borderRadius: '6px', padding: '0.35rem 0.8rem', fontWeight: '800', cursor: 'pointer', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          📥 Download Excel
                        </button>
                      </div>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f1f5f9' }}>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Sl</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Unit</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Avail Stock</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Req Qty</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>TNMSC Rate</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fffbeb', color: '#92400e' }}>Old Rate</th>
                          {eligibleQuotations.map((q) => {
                            const isVerified =
                              (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
                              q.quotationRateVisibility === 'Available';
                            return (
                              <th key={q.companyId} style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: isVerified ? '#eff6ff' : '#fffbeb' }}>
                                <div>{q.companyName}</div>
                                <span style={{ fontSize: '0.65rem', color: isVerified ? '#15803d' : '#b45309' }}>
                                  {isVerified ? '✓ OTP Verified' : '🔒 Locked / Pending OTP'}
                                </span>
                              </th>
                            );
                          })}
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dcfce7', color: '#166534' }}>Lowest Rate (L1)</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dcfce7', color: '#166534' }}>Lowest Company</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeTender.items.map((item, idx) => {
                          let rowMinRate = null;
                          let rowWinners = [];
                          eligibleQuotations.forEach((q) => {
                            const isVer =
                              (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
                              q.quotationRateVisibility === 'Available';
                            if (isVer) {
                              const rVal = Number(q.rates?.[item.id]);
                              if (!isNaN(rVal) && rVal > 0) {
                                if (rowMinRate === null || rVal < rowMinRate) {
                                  rowMinRate = rVal;
                                  rowWinners = [q.companyName];
                                } else if (rVal === rowMinRate) {
                                  rowWinners.push(q.companyName);
                                }
                              }
                            }
                          });
                          return (
                            <tr key={item.id}>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{idx + 1}</td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{item.itemName}</td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{item.unit}</td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>{item.availableStock}</td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700' }}>{item.requiredQty}</td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>₹{item.tnmscRate}</td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700', color: '#92400e', backgroundColor: '#fffbeb' }}>₹{item.oldRate ?? item.marketRate ?? 0}</td>
                              {eligibleQuotations.map((q) => {
                                const isVerified =
                                  (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
                                  q.quotationRateVisibility === 'Available';
                                const rate = isVerified ? q.rates?.[item.id] : null;
                                const isL1 = isVerified && rate && rowMinRate !== null && Number(rate) === Number(rowMinRate);
                                return (
                                  <td
                                    key={q.companyId}
                                    style={{
                                      padding: '8px',
                                      border: '1px solid #cbd5e1',
                                      textAlign: 'right',
                                      fontWeight: isL1 ? '900' : '500',
                                      backgroundColor: isL1 ? '#bbf7d0' : !isVerified ? '#fffbeb' : '#fff',
                                      color: !isVerified ? '#b91c1c' : '#0f172a',
                                    }}
                                  >
                                    {!isVerified ? '🔒 Locked' : rate ? `₹${rate}` : '—'}
                                  </td>
                                );
                              })}
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', backgroundColor: '#f0fdf4', color: '#15803d' }}>
                                {rowMinRate !== null ? `₹${Number(rowMinRate).toFixed(2)}` : '—'}
                              </td>
                              <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontWeight: '800', backgroundColor: '#f0fdf4', color: '#166534' }}>
                                {rowWinners.length > 1 ? `TIE: ${rowWinners.join(' & ')}` : rowWinners[0] || 'Pending'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* ===== 16-COLUMN APPROVED RATE LIST EXCEL & QUARTER-WISE BACKUP STORAGE MODAL ===== */}
            {showApprovedItemModal && (() => {
              const build16ColRows = () => {
                let savedBackup = [];
                try {
                  const raw = localStorage.getItem('ghvdm_16col_approved_rate_backup_v1');
                  if (raw) savedBackup = JSON.parse(raw) || [];
                } catch {}

                const liveRows = (tenders || []).flatMap((t) =>
                  (t.items || []).map((item) => {
                    const qKey = t.quarterPeriod || 'Quarter 3';
                    const q1Stat = resolveItemQuarterRateStatus(t, item, 'Quarter 1');
                    const q2Stat = resolveItemQuarterRateStatus(t, item, 'Quarter 2');
                    const q3Stat = resolveItemQuarterRateStatus(t, item, 'Quarter 3');
                    const q4Stat = resolveItemQuarterRateStatus(t, item, 'Quarter 4');
                    const activeStat = resolveItemQuarterRateStatus(t, item, qKey);
                    const tnmscVal = Number(item.tnmscRate || 0).toFixed(2);
                    const oldVal = Number(item.oldRate || item.marketRate || 0).toFixed(2);
                    const compQ1Val = q1Stat.statusCode === 'APPROVED' ? Number(q1Stat.quotedRate).toFixed(2) : '0.00';
                    const compQ2Val = q2Stat.statusCode === 'APPROVED' ? Number(q2Stat.quotedRate).toFixed(2) : '0.00';
                    const compQ3Val = q3Stat.statusCode === 'APPROVED' ? Number(q3Stat.quotedRate).toFixed(2) : '0.00';
                    const compQ4Val = q4Stat.statusCode === 'APPROVED' ? Number(q4Stat.quotedRate).toFixed(2) : '0.00';
                    const activeApprovedVal =
                      activeStat.statusCode === 'APPROVED'
                        ? Number(activeStat.quotedRate).toFixed(2)
                        : q3Stat.statusCode === 'APPROVED'
                        ? Number(q3Stat.quotedRate).toFixed(2)
                        : q1Stat.statusCode === 'APPROVED'
                        ? Number(q1Stat.quotedRate).toFixed(2)
                        : '0.00';
                    return {
                      itemName: item.itemName || '—',
                      unit: item.unit || 'Box',
                      approvedRate: activeApprovedVal,
                      tnmscQ1: item.tnmscRateQ1 || tnmscVal,
                      tnmscQ2: item.tnmscRateQ2 || tnmscVal,
                      tnmscQ3: item.tnmscRateQ3 || tnmscVal,
                      tnmscQ4: item.tnmscRateQ4 || tnmscVal,
                      oldQ1: item.oldRateQ1 || oldVal,
                      oldQ2: item.oldRateQ2 || oldVal,
                      oldQ3: item.oldRateQ3 || oldVal,
                      oldQ4: item.oldRateQ4 || oldVal,
                      compQ1: compQ1Val,
                      compQ2: compQ2Val,
                      compQ3: compQ3Val,
                      compQ4: compQ4Val,
                      q1StatusLabel: q1Stat.statusLabel,
                      q2StatusLabel: q2Stat.statusLabel,
                      q3StatusLabel: q3Stat.statusLabel,
                      q4StatusLabel: q4Stat.statusLabel,
                    };
                  })
                );

                const map = new Map();
                [...savedBackup, ...liveRows].forEach((r) => {
                  if (r && r.itemName) map.set(r.itemName.toLowerCase(), r);
                });
                return Array.from(map.values());
              };

              const all16Rows = build16ColRows();
              const q = approvedItemSearch.toLowerCase();
              const filtered16Rows = q
                ? all16Rows.filter((r) => r.itemName.toLowerCase().includes(q) || String(r.unit || '').toLowerCase().includes(q))
                : all16Rows;

              const header16 = [
                '1. Sl.No.',
                '2. Item Name',
                '3. Unit',
                '4. Approved Rate',
                '5. TNMSC Rate Q1',
                '6. TNMSC Rate Q2',
                '7. TNMSC Rate Q3',
                '8. TNMSC Rate Q4',
                '9. Old Rate Q1',
                '10. Old Rate Q2',
                '11. Old Rate Q3',
                '12. Old Rate Q4',
                '13. Company Rate Q1',
                '14. Company Rate Q2',
                '15. Company Rate Q3',
                '16. Company Rate Q4',
              ];

              return (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                  <div style={{ backgroundColor: '#fff', borderRadius: '14px', width: '98vw', maxWidth: '1440px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.35)', overflow: 'hidden' }}>
                    {/* Modal Header */}
                    <div style={{ backgroundColor: '#4c1d95', color: '#fff', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900' }}>
                          🏆 Approved Rate List – 16-Column Excel Table &amp; Quarter-Wise Backup Storage (Q1–Q4)
                        </h2>
                        <div style={{ fontSize: '0.76rem', color: '#ddd6fe', marginTop: '2px' }}>
                          TNMSC Rate (Q1–Q4) | Old Rate (Q1–Q4) | Company Rate (Q1–Q4) — Permanent Quarter-Wise Backup &amp; Excel Export
                        </div>
                      </div>
                      <button type="button" onClick={() => { setShowApprovedItemModal(false); setApprovedItemSearch(''); }} style={{ backgroundColor: 'transparent', border: '2px solid rgba(255,255,255,0.6)', color: '#fff', borderRadius: '8px', padding: '4px 12px', fontWeight: '800', cursor: 'pointer', fontSize: '0.88rem' }}>✕ Close</button>
                    </div>

                    {/* Modal Toolbar */}
                    <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', backgroundColor: '#f8fafc' }}>
                      <input
                        type="text"
                        placeholder="🔍 Search by Item Name or Unit..."
                        value={approvedItemSearch}
                        onChange={(e) => setApprovedItemSearch(e.target.value)}
                        style={{ flex: 1, minWidth: '220px', padding: '0.48rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.83rem' }}
                      />
                      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              localStorage.setItem('ghvdm_16col_approved_rate_backup_v1', JSON.stringify(all16Rows));
                              showToast(`✓ Quarter-Wise 16-Column Backup Saved Permanently (${all16Rows.length} items)!`);
                            } catch {}
                          }}
                          style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.48rem 1rem', fontWeight: '800', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                        >
                          💾 Save Quarter-Wise Backup
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const rowsAoa = all16Rows.map((r, i) => [
                              i + 1,
                              r.itemName,
                              r.unit,
                              r.approvedRate,
                              r.tnmscQ1,
                              r.tnmscQ2,
                              r.tnmscQ3,
                              r.tnmscQ4,
                              r.oldQ1,
                              r.oldQ2,
                              r.oldQ3,
                              r.oldQ4,
                              r.compQ1,
                              r.compQ2,
                              r.compQ3,
                              r.compQ4,
                            ]);
                            const ws = XLSX.utils.aoa_to_sheet([header16, ...rowsAoa]);
                            const wb = XLSX.utils.book_new();
                            XLSX.utils.book_append_sheet(wb, ws, 'Approved_Rate_16Col_Q1_Q4');
                            XLSX.writeFile(wb, 'Approved_Rate_List_16_Column_Quarter_Wise.xlsx');
                            showToast('✓ 16-Column Approved Rate List Excel Downloaded!');
                          }}
                          style={{ backgroundColor: '#166534', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.48rem 1rem', fontWeight: '800', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          📥 Download 16-Column Excel (.xlsx)
                        </button>
                      </div>
                    </div>

                    {/* Modal Body — 16-Column Table */}
                    <div style={{ overflow: 'auto', flex: 1, padding: '1rem 1.25rem' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                        <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                          <tr style={{ backgroundColor: '#f3e8ff', color: '#4c1d95' }}>
                            {header16.map((h, idx) => (
                              <th
                                key={idx}
                                style={{
                                  padding: '8px 7px',
                                  border: '1px solid #c4b5fd',
                                  whiteSpace: 'nowrap',
                                  backgroundColor:
                                    idx >= 4 && idx <= 7
                                      ? '#e0f2fe'
                                      : idx >= 8 && idx <= 11
                                      ? '#fef3c7'
                                      : idx >= 12
                                      ? '#dcfce7'
                                      : '#f3e8ff',
                                }}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filtered16Rows.map((r, i) => (
                            <tr key={i} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>{i + 1}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#0f172a' }}>{r.itemName}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700' }}>{r.unit}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '900', color: '#15803d', backgroundColor: '#f0fdf4' }}>₹{r.approvedRate}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#f0f9ff' }}>₹{r.tnmscQ1}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#f0f9ff' }}>₹{r.tnmscQ2}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#f0f9ff' }}>₹{r.tnmscQ3}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#f0f9ff' }}>₹{r.tnmscQ4}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#fffbeb' }}>₹{r.oldQ1}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#fffbeb' }}>₹{r.oldQ2}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#fffbeb' }}>₹{r.oldQ3}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', backgroundColor: '#fffbeb' }}>₹{r.oldQ4}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', backgroundColor: Number(r.compQ1) > 0 ? '#f0fdf4' : '#f8fafc', color: Number(r.compQ1) > 0 ? '#166534' : '#64748b' }}>
                                <div>₹{r.compQ1}</div>
                                <div style={{ fontSize: '0.6rem', color: Number(r.compQ1) > 0 ? '#15803d' : '#94a3b8' }}>{r.q1StatusLabel || (Number(r.compQ1) > 0 ? 'Approved' : '₹0.00')}</div>
                              </td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', backgroundColor: Number(r.compQ2) > 0 ? '#f0fdf4' : '#f8fafc', color: Number(r.compQ2) > 0 ? '#166534' : '#64748b' }}>
                                <div>₹{r.compQ2}</div>
                                <div style={{ fontSize: '0.6rem', color: Number(r.compQ2) > 0 ? '#15803d' : '#94a3b8' }}>{r.q2StatusLabel || (Number(r.compQ2) > 0 ? 'Approved' : '₹0.00')}</div>
                              </td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', backgroundColor: Number(r.compQ3) > 0 ? '#f0fdf4' : '#f8fafc', color: Number(r.compQ3) > 0 ? '#166534' : '#64748b' }}>
                                <div>₹{r.compQ3}</div>
                                <div style={{ fontSize: '0.6rem', color: Number(r.compQ3) > 0 ? '#15803d' : '#94a3b8' }}>{r.q3StatusLabel || (Number(r.compQ3) > 0 ? 'Approved' : '₹0.00')}</div>
                              </td>
                              <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', backgroundColor: Number(r.compQ4) > 0 ? '#f0fdf4' : '#f8fafc', color: Number(r.compQ4) > 0 ? '#166534' : '#64748b' }}>
                                <div>₹{r.compQ4}</div>
                                <div style={{ fontSize: '0.6rem', color: Number(r.compQ4) > 0 ? '#15803d' : '#94a3b8' }}>{r.q4StatusLabel || (Number(r.compQ4) > 0 ? 'Approved' : '₹0.00')}</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
