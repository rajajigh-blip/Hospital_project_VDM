import React, { useState, useEffect, useRef } from 'react';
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
  X
} from 'lucide-react';
import CompanyManagementPage from './CompanyManagementPage';
import {
  formatCompanyCode,
  fetchMasterCompanies,
  fetchEtenderMappedCompanies,
  addCompanyToEtender,
  removeCompanyFromEtender,
  matchesCompanySearch,
  isCompanyInEtenderLocal
} from '../utils/companyMasterIntegration';

// Initial 8 Companies matching Image 2 (with complete Address & City/PIN for official letters)
const INITIAL_COMPANIES = [
  {
    id: 'comp-1',
    code: 'COMPANY_1',
    name: 'Company 1',
    address: 'No. 45, Anna Salai, Medical Supplies Complex',
    cityStatePin: 'Cuddalore, Tamil Nadu – 607001',
    email: 'company1@gmail.com',
    gstin: '33ABCDE1234F1Z5',
    phone: '9876543210',
    username: 'company1@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-2',
    code: 'COMPANY_2',
    name: 'Company 2',
    address: 'Plot 12, SIDCO Industrial Estate, Guindy',
    cityStatePin: 'Chennai, Tamil Nadu – 600032',
    email: 'company2@gmail.com',
    gstin: '33XYZAB5678G1Z9',
    phone: '9876543211',
    username: 'company2@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-3',
    code: 'COMPANY_3',
    name: 'Company 3',
    address: 'No. 18, Trichy Main Road, Healthcare Hub',
    cityStatePin: 'Villupuram, Tamil Nadu – 605602',
    email: 'company3@gmail.com',
    gstin: '33LMNOP1234H1Z7',
    phone: '9876543212',
    username: 'company3@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-4',
    code: 'COMPANY_4',
    name: 'Company 4',
    address: 'No. 78, Junction Road, Pharma Towers',
    cityStatePin: 'Virudhachalam, Tamil Nadu – 606001',
    email: 'company4@gmail.com',
    gstin: '33QRST7890A1Z1',
    phone: '9876543213',
    username: 'company4@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-5',
    code: 'COMPANY_5',
    name: 'Company 5',
    address: 'No. 22, Bharathi Street, Surgical Plaza',
    cityStatePin: 'Puducherry – 605001',
    email: 'company5@gmail.com',
    gstin: '33UVWX4567B1Z2',
    phone: '9876543214',
    username: 'company5@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-6',
    code: 'COMPANY_6',
    name: 'Company 6',
    address: 'No. 104, Mettu Street, BioMed Enclave',
    cityStatePin: 'Salem, Tamil Nadu – 636001',
    email: 'company6@gmail.com',
    gstin: '33IJKLM8901C1Z3',
    phone: '9876543215',
    username: 'company6@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-7',
    code: 'COMPANY_7',
    name: 'Company 7',
    address: 'No. 9, Gandhi Road, MedTech Park',
    cityStatePin: 'Tiruchirappalli, Tamil Nadu – 620001',
    email: 'company7@gmail.com',
    gstin: '33NOPQR2345D1Z4',
    phone: '9876543216',
    username: 'company7@gmail.com',
    password: '123456',
    status: 'Active',
  },
  {
    id: 'comp-8',
    code: 'COMPANY_N',
    name: 'Company N',
    address: 'No. 55, Main Bazaar Road, Medical District',
    cityStatePin: 'Cuddalore, Tamil Nadu – 607002',
    email: 'companyn@gmail.com',
    gstin: '33ZZZZ9999Z1Z9',
    phone: '9876543299',
    username: 'companyn@gmail.com',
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

// Section 1: Quarter-Based Tender Period Selection Options (Exact Month Names Only — No Years or Numerical Date Ranges)
const QUARTER_PERIOD_OPTIONS = [
  { slNo: 1, quarter: 'Quarter 1', displayName: 'January, February, March' },
  { slNo: 2, quarter: 'Quarter 2', displayName: 'April, May, June' },
  { slNo: 3, quarter: 'Quarter 3', displayName: 'July, August, September' },
  { slNo: 4, quarter: 'Quarter 4', displayName: 'October, November, December' },
];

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

const INITIAL_CONFIDENTIAL_VAULT = (() => {
  const seedEntries = {
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-1')]: {
      rates: { 'ti-1': 20.5, 'ti-2': 56.0 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-1'),
      resendCount: 0,
      attemptCount: 0,
      verified: true,
    },
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-2')]: {
      rates: { 'ti-1': 19.2, 'ti-2': 54.0 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-2'),
      resendCount: 0,
      attemptCount: 0,
      verified: true,
    },
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-3')]: {
      rates: { 'ti-1': 21.0, 'ti-2': 58.0 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-3'),
      resendCount: 0,
      attemptCount: 0,
      verified: true,
    },
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-4')]: {
      rates: { 'ti-1': 19.8, 'ti-2': 55.0 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-4'),
      resendCount: 0,
      attemptCount: 0,
      verified: true,
    },
    // Company 5 has submitted a quotation (Received), but OTP is NOT yet verified -> Rate is strictly sealed in vault!
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-5')]: {
      rates: { 'ti-1': 18.9, 'ti-2': 51.0 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-5'),
      resendCount: 0,
      attemptCount: 0,
      verified: false,
    },
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-6')]: {
      rates: { 'ti-1': 20.0, 'ti-2': 55.5 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-6'),
      resendCount: 0,
      attemptCount: 0,
      verified: true,
    },
    [getVaultEntryKey('tnd-1', 'Quarter 4', 'comp-7')]: {
      rates: { 'ti-1': 20.2, 'ti-2': 56.5 },
      otp: computeBoundCompanyOtp('tnd-1', 'Quarter 4', 'comp-7'),
      resendCount: 0,
      attemptCount: 0,
      verified: true,
    },
  };
  const encodedMap = {};
  Object.keys(seedEntries).forEach((k) => {
    encodedMap[k] = encodeVaultPayload(seedEntries[k]);
  });
  return encodedMap;
})();

const INITIAL_TENDERS = [
  {
    id: 'tnd-1',
    refCode: '126',
    tenderFileNo: 'R.No:126/Cemonce Center/2026 Dated:25.10.2026',
    originalRefNo: 'R.No:126/Cemonce Center/2026 Dated:25.10.2026',
    title: 'Cemonce Center – Medicine Procurement (மருந்துகள் கொள்முதல்)',
    wardName: 'Cemonce Center',
    doctorName: 'Dr. R. Karthikeyan, MBBS, MD',
    requirementDate: '25/10/2026',
    uploadedFileName: 'Ward_Requirement_126.pdf',
    category: 'Medicine Procurement (மருந்துகள் கொள்முதல்)',
    status: 'QUOTATION_CALL',
    chiefPharmacistForwarded: true,
    forwardedByPharmacistAt: '25-10-2026 15:00:00',
    forwardedByPharmacistUser: 'Chief Pharmacist (GH Virudhachalam)',
    quarterPeriod: 'Quarter 4',
    tenderOpeningStatus: 'Opened',
    createdAt: '2026-10-25T10:00:00Z',
    dateRequestWMO: '2026-10-25T10:00:00Z',
    dateRequestPharmacist: '2026-10-25T15:00:00Z',
    dateQuotationCall: '2026-10-25T16:30:00Z',
    tenderPeriodFrom: '25/10/2026',
    tenderPeriodTo: '01/11/2026',
    tenderOpeningDate: '26/10/2026',
    dateSuperintendent: null,
    dateTenderApproved: null,
    isLocked: false,
    lockedAt: null,
    lockedBy: null,
    lockHistory: [],
    selectedItemIds: ['ti-1', 'ti-2'],
    selectedCompanyIds: ['comp-1', 'comp-2', 'comp-3', 'comp-4', 'comp-5', 'comp-6', 'comp-7'],
    letterTemplateType: 'MEDICINE',
    pharmacistNote: 'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது. உள்ளூர் கொள்முதல் (Local Purchase) மூலம் வாங்கப் பரிந்துரைக்கப்படுகிறது.',
    remarks: 'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது. உள்ளூர் கொள்முதல் (Local Purchase) மூலம் வாங்கப் பரிந்துரைக்கப்படுகிறது.',
    items: [
      {
        id: 'ti-1',
        batchNo: 'B-126-01',
        itemCode: 'MED-001',
        itemName: 'Paracetamol Tablets IP 500mg (10×10)',
        unit: 'Box',
        availableStock: 120,
        requiredQty: 200,
        workDetails: 'Supply as per IP specification',
        tnmscRate: 18.5,
        marketRate: 24.0,
        lowestRate: 19.2,
        lowestCompany: 'Company 2',
        isTie: false,
      },
      {
        id: 'ti-2',
        batchNo: 'B-126-02',
        itemCode: 'MED-002',
        itemName: 'Amoxicillin Capsules IP 500mg (10×10)',
        unit: 'Box',
        availableStock: 45,
        requiredQty: 100,
        workDetails: 'Supply as per IP specification',
        tnmscRate: 52.0,
        marketRate: 68.0,
        lowestRate: 54.0,
        lowestCompany: 'Company 2',
        isTie: false,
      },
    ],
    quotations: [
      { companyId: 'comp-1', companyName: 'Company 1', email: 'company1@gmail.com', quotationNo: 'Q-101', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Verified', quotationRateVisibility: 'Available', participationStatus: 'OTP_VERIFIED', rates: { 'ti-1': 20.5, 'ti-2': 56.0 } },
      { companyId: 'comp-2', companyName: 'Company 2', email: 'company2@gmail.com', quotationNo: 'Q-102', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Verified', quotationRateVisibility: 'Available', participationStatus: 'OTP_VERIFIED', rates: { 'ti-1': 19.2, 'ti-2': 54.0 } },
      { companyId: 'comp-3', companyName: 'Company 3', email: 'company3@gmail.com', quotationNo: 'Q-103', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Verified', quotationRateVisibility: 'Available', participationStatus: 'OTP_VERIFIED', rates: { 'ti-1': 21.0, 'ti-2': 58.0 } },
      { companyId: 'comp-4', companyName: 'Company 4', email: 'company4@gmail.com', quotationNo: 'Q-104', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Verified', quotationRateVisibility: 'Available', participationStatus: 'OTP_VERIFIED', rates: { 'ti-1': 19.8, 'ti-2': 55.0 } },
      // Company 5 has submitted quotation, but OTP is Pending Verification -> rates object is empty ({}) in state so rate is never exposed before verification!
      { companyId: 'comp-5', companyName: 'Company 5', email: 'company5@gmail.com', quotationNo: 'Q-105', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Pending', quotationRateVisibility: 'Locked', participationStatus: 'PENDING_OTP', rates: {} },
      { companyId: 'comp-6', companyName: 'Company 6', email: 'company6@gmail.com', quotationNo: 'Q-106', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Verified', quotationRateVisibility: 'Available', participationStatus: 'OTP_VERIFIED', rates: { 'ti-1': 20.0, 'ti-2': 55.5 } },
      { companyId: 'comp-7', companyName: 'Company 7', email: 'company7@gmail.com', quotationNo: 'Q-107', quarterPeriod: 'Quarter 4', gstPercent: 18, isSubmitted: true, quotationReceivedStatus: 'Received', emailDispatchStatus: 'Sent', emailSentDate: '25-10-2026', emailDeliveryStatus: 'Delivered', otpDispatchStatus: 'Sent', otpVerificationStatus: 'Verified', quotationRateVisibility: 'Available', participationStatus: 'OTP_VERIFIED', rates: { 'ti-1': 20.2, 'ti-2': 56.5 } },
    ],
    companyDispatches: {
      'comp-1': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
      'comp-2': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
      'comp-3': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
      'comp-4': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
      'comp-5': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
      'comp-6': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
      'comp-7': { status: 'Sent', deliveryStatus: 'Delivered', sentDate: '25-10-2026', sentTime: '16:30:00', quarterPeriod: 'Quarter 4' },
    },
    quotationsByQuarter: {},
    dispatchesByQuarter: {},
    purchaseOrder: null,
  },
];

export default function ETenderSystemPage() {
  const navigate = useNavigate();
  const companyNameInputRef = useRef(null);
  const taLetterPreviewRef = useRef(null);

  // Persistent state in localStorage so user changes persist across refreshes
  const [companies, setCompanies] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_companies');
      if (!saved) return INITIAL_COMPANIES;
      const parsed = JSON.parse(saved);
      // Enrich existing default companies with address & cityStatePin if missing
      return parsed.map((c) => {
        const def = INITIAL_COMPANIES.find((ic) => ic.id === c.id || ic.email === c.email);
        return {
          ...c,
          address: c.address || def?.address || '',
          cityStatePin: c.cityStatePin || def?.cityStatePin || '',
        };
      });
    } catch {
      return INITIAL_COMPANIES;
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
      return parsed.map((t, idx) => {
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
        const defaultQuarter = t.quarterPeriod || 'Quarter 4';
        const openingStatus = t.tenderOpeningStatus || 'Opened';
        // Redact any unverified quotation rates from client state so rates are never exposed before OTP verification
        const sanitizedQuotations = (t.quotations || []).map((q) => {
          const isVerified = q.participationStatus === 'OTP_VERIFIED' || q.otpVerificationStatus === 'Verified';
          const isAllowedToDisclose = isVerified && openingStatus === 'Opened';
          return {
            ...q,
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
      return saved
        ? JSON.parse(saved)
        : [
            { id: 'e1', sentAt: '18-10-2026 10:01:12', event: 'WMO_REQUEST', to: 'ghvdmpharmacist@gmail.com, viruthachalamgh@gmail.com', tenderNo: 'GHVDM/TND/2026/001', refNo: 'R.No. 001/Tender/2026', subject: '[GHVDM] New Requirement GHVDM/TND/2026/001', status: 'Sent' },
            { id: 'e2', sentAt: '18-10-2026 15:02:40', event: 'PHARMACIST_FORWARD', to: 'viruthachalamgh@gmail.com', tenderNo: 'GHVDM/TND/2026/001', refNo: 'R.No. 001/Tender/2026', subject: '[GHVDM] Stock Verified GHVDM/TND/2026/001', status: 'Sent' },
            { id: 'e3', sentAt: '19-10-2026 09:31:05', event: 'QUOTATION_REQUEST', to: 'company1@gmail.com ... company7@gmail.com', tenderNo: 'GHVDM/TND/2026/001', refNo: 'R.No. 001/Tender/2026', subject: '[GHVDM] Quotation Call GHVDM/TND/2026/001', status: 'Sent' },
          ];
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

  const syncEtenderCompaniesWithMaster = async () => {
    try {
      const [masterList, mappedList] = await Promise.all([
        fetchMasterCompanies(''),
        fetchEtenderMappedCompanies('')
      ]);
      setBillingMasterCompanies(Array.isArray(masterList) ? masterList : []);

      if (Array.isArray(mappedList)) {
        const activeMasterIds = new Set(mappedList.map((mc) => Number(mc.id)));
        setCompanies((prev) => {
          // Keep non-master default companies + still-active master companies
          const kept = prev.filter((c) => !c.fromMaster || activeMasterIds.has(Number(c.masterId)));
          const existingMasterIds = new Set(kept.filter((c) => c.fromMaster).map((c) => Number(c.masterId)));

          const newlyMapped = mappedList
            .filter((mc) => mc && mc.id != null && !existingMasterIds.has(Number(mc.id)))
            .map((mc) => {
              const code = mc.companyCode || formatCompanyCode(mc.id);
              const fallbackEmail = mc.emailId || `${(mc.name || 'vendor').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}@gmail.com`;
              return {
                id: `master-${mc.id}`,
                masterId: mc.id,
                code,
                companyCode: code,
                name: mc.name,
                address: mc.address || '',
                cityStatePin: '',
                email: fallbackEmail,
                gstin: mc.gstNumber || '',
                phone: mc.phoneNumber || '',
                username: fallbackEmail,
                password: '123456',
                status: 'Active',
                fromMaster: true,
              };
            });

          // Also refresh updated fields (email, gst, phone, address, code) on existing master-linked companies
          const updatedKept = kept.map((c) => {
            if (!c.fromMaster) return c;
            const latest = mappedList.find((mc) => Number(mc.id) === Number(c.masterId));
            if (!latest) return c;
            const code = latest.companyCode || formatCompanyCode(latest.id);
            return {
              ...c,
              code,
              companyCode: code,
              name: latest.name || c.name,
              address: latest.address || c.address,
              email: latest.emailId || c.email,
              gstin: latest.gstNumber || c.gstin,
              phone: latest.phoneNumber || c.phone,
            };
          });

          return [...updatedKept, ...newlyMapped];
        });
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
  const [wmoWardName, setWmoWardName] = useState('');
  const [wmoDoctorName, setWmoDoctorName] = useState('');
  const [wmoCategory, setWmoCategory] = useState('Medicine Procurement (மருந்துகள் கொள்முதல்)');
  const [showCategoryList, setShowCategoryList] = useState(false);
  const [generatedSeqNo, setGeneratedSeqNo] = useState(126);
  const [generatedAutoNo, setGeneratedAutoNo] = useState('');
  const [wmoUploadedFile, setWmoUploadedFile] = useState(null);
  const wmoFileInputRef = useRef(null);
  const [wmoRows, setWmoRows] = useState([
    { batchNo: 'B-126-01', itemName: 'Paracetamol Tablets IP 500mg (10×10)', unit: 'Box', availableStock: 120, requiredQty: 200, tnmscRate: 18.5, marketRate: 24.0 },
    { batchNo: 'B-126-02', itemName: 'Amoxicillin Capsules IP 500mg (10×10)', unit: 'Box', availableStock: 45, requiredQty: 100, tnmscRate: 52.0, marketRate: 68.0 },
  ]);
  const [wmoExpandedRefId, setWmoExpandedRefId] = useState(null);
  const [wmoLastSavedId, setWmoLastSavedId] = useState(null);
  const [pharmacistShowLetter, setPharmacistShowLetter] = useState(false);
  const [taShowWmoLetter, setTaShowWmoLetter] = useState(false);
  const [activeUtilityPanel, setActiveUtilityPanel] = useState(null); // 'STATUS' | 'MASTER' | 'AUDIT' | 'BACKUP' | null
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
  const [taNewItemWorkDetails, setTaNewItemWorkDetails] = useState('');
  const [taDownloadingPdf, setTaDownloadingPdf] = useState(false);
  const [taDownloadingImg, setTaDownloadingImg] = useState(false);

  // Helper: Format R.No:126/Ward Name/2026 Dated:20.10.2026
  const getFormattedRefLine = (seqNum, wardStr) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const wName = (wardStr || '').trim() || 'Ward Name';
    return `R.No:${seqNum || 126}/${wName}/${yyyy} Dated:${dd}.${mm}.${yyyy}`;
  };

  const CATEGORY_OPTIONS = [
    'Medicine Procurement (மருந்துகள் கொள்முதல்)',
    'Medical Equipment Repair (மருத்துவ உபகரணங்கள் பழுதுநீக்கம்)',
    'Electrical Equipment Repair (மின் சாதனங்கள் பழுதுநீக்கம்)',
    'Pipeline Repair (பைப் லைன் சரிசெய்தல்)',
  ];

  // Normalize category string to one of the 4 keys or custom
  const resolveCategoryKey = (val) => {
    const v = (val || '').toLowerCase();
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
            requiredQty: `${r.requiredQty || 1} ${r.unit || 'Nos'}`,
          }))
        : [
            { slNo: 1, batchNo: `B-${generatedSeqNo || 126}-01`, itemName: fallbackPair[0], requiredQty: catKey === 'Medicine Procurement' ? '200 Box' : catKey === 'Pipeline Repair' ? '1 Job' : '1 No' },
            { slNo: 2, batchNo: `B-${generatedSeqNo || 126}-02`, itemName: fallbackPair[1], requiredQty: catKey === 'Medicine Procurement' ? '100 Box' : catKey === 'Pipeline Repair' ? '1 Job' : '1 No' },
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

  // Trigger Printable / Downloadable Official Tamil Letter Window
  const handleDownloadLetter = (customTender = null) => {
    const isCustom = customTender && typeof customTender === 'object' && Array.isArray(customTender.items);
    const targetCategory = isCustom ? (customTender.category || wmoCategory) : wmoCategory;
    const targetRows = isCustom ? customTender.items : wmoRows;
    const letter = getOfficialLetterDetails(targetCategory, targetRows);
    const wardLine = isCustom
      ? (customTender.wardName?.trim() || '________________________')
      : (wmoWardName.trim() ? wmoWardName.trim() : '________________________');
    const doctorLine = isCustom
      ? (customTender.doctorName?.trim() || '________________________')
      : (wmoDoctorName.trim() ? wmoDoctorName.trim() : '________________________');
    const refDateLine = isCustom
      ? (customTender.originalRefNo || customTender.tenderFileNo || getFormattedRefLine(customTender.refCode, customTender.wardName))
      : getFormattedRefLine(generatedSeqNo, wmoWardName);
    const attachedFileName = isCustom
      ? (customTender.uploadedFileName || '')
      : (wmoUploadedFile?.name || '');
    const htmlContent = `<!DOCTYPE html>
<html lang="ta">
<head>
  <meta charset="UTF-8" />
  <title>${letter.badgeTitle} - GH Virudhachalam</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body {
      font-family: 'Noto Sans Tamil', 'Latha', 'Vijaya', 'Arial Unicode MS', sans-serif;
      color: #0f172a;
      line-height: 1.65;
      margin: 0;
      padding: 20px;
      background: #f8fafc;
    }
    .page-box {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #334155;
      padding: 28px 34px;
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
      gap: 16px;
      margin: 12px 0 12px 0;
    }
    .salutation {
      font-weight: 800;
      font-size: 14px;
    }
    .ref-line {
      flex: 1;
      text-align: center;
      font-weight: 800;
      font-size: 14px;
      color: #b91c1c;
      border-bottom: 1.5px solid #16a34a;
      padding-bottom: 2px;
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
    .bottom-layout {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      margin-top: 10px;
    }
    table.items-table {
      width: 66%;
      border-collapse: collapse;
      font-size: 13.5px;
    }
    table.items-table th, table.items-table td {
      border: 1px solid #475569;
      padding: 6px 10px;
    }
    table.items-table th {
      background: #dbeafe;
      font-weight: 800;
      text-align: center;
    }
    .sign-block {
      width: 30%;
      text-align: center;
      font-size: 14px;
      font-weight: 700;
      padding-bottom: 4px;
    }
    .action-bar {
      max-width: 780px;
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
      .page-box { border: 1.5px solid #000; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <button class="btn btn-print" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="page-box">
    <div class="top-badge">${letter.badgeTitle}</div>
    <div class="hosp-title">அரசு மருத்துவமனை, விருத்தாசலம், கடலூர் மாவட்டம்.</div>

    <div class="addr-grid">
      <div class="addr-box">
        <div class="addr-heading">அனுப்புநர்,</div>
        <div>மருத்துவ அலுவலர்: ${doctorLine}</div>
        <div>வார்டு பெயர்: ${wardLine}</div>
        <div>அரசு மருத்துவமனை,</div>
        <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
      </div>
      <div class="addr-box">
        <div class="addr-heading">பெறுநர்,</div>
        <div>முதன்மைக் குடிமை மருத்துவ அலுவலர்,</div>
        <div>அரசு மருத்துவமனை,</div>
        <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
      </div>
    </div>

    <div class="salutation-row">
      <span class="salutation">ஐயா,</span>
      <span class="ref-line">${refDateLine}</span>
    </div>

    <div class="subject">
      பொருள்: ${letter.subject}
    </div>

    ${letter.paragraphs.map((p) => `<div class="body-para">${p}</div>`).join('')}

    <div class="attach-line"><strong>இணைப்பு:</strong> ${letter.attachmentLabel}${attachedFileName ? ` (Uploaded File: ${attachedFileName})` : ''}</div>

    <div class="bottom-layout">
      <table class="items-table">
        <thead>
          <tr>
            <th style="width: 55px;">Sl. No.</th>
            <th style="width: 95px;">Batch No</th>
            <th>Name of the Items</th>
            <th style="width: 110px;">Required Qty</th>
          </tr>
        </thead>
        <tbody>
          ${letter.tableRows
            .map(
              (row) => `<tr>
            <td style="text-align: center; font-weight: 700;">${row.slNo}</td>
            <td style="text-align: center; font-weight: 700; color: #b91c1c;">${row.batchNo}</td>
            <td style="font-weight: 600;">${row.itemName}</td>
            <td style="text-align: center; font-weight: 700;">${row.requiredQty}</td>
          </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <div class="sign-block">
        <div>இப்படிக்கு,</div>
        <div style="margin-top: 24px;">மருத்துவ அலுவலர்: ${doctorLine}</div>
        <div style="margin-top: 4px;">வார்டு பெயர்: ${wardLine}</div>
      </div>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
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
    showToast(`Official Letter generated for "${targetCategory}"!`);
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

  // Send OTP for Company Registration
  const handleSendCompanyOtp = () => {
    if (!compEmail || !compEmail.includes('@')) {
      alert('Please enter a valid Company Gmail ID first.');
      return;
    }
    const code = '123456'; // Standard test OTP or random 6-digit
    setGeneratedCompOtp(code);
    setCompOtp(code);
    showToast(`6-digit Verification OTP (${code}) sent to ${compEmail}`);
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

    setCompanies([...companies, newCompany]);
    showToast(`Company "${newCompany.name}" registered successfully with login ${newCompany.email}!`);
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
    if (target && target.fromMaster && target.masterId != null) {
      await removeCompanyFromEtender(target.masterId);
    }
    setCompanies(companies.filter((c) => c.id !== id));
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

  // Section 2: Strict Forwarding Dependency from Chief Pharmacist Dashboard
  // A requirement must NOT appear as an active, actionable record in the Tender Assistant Dashboard
  // until it has been verified and forwarded by the Chief Pharmacist Dashboard.
  const isForwardedByChiefPharmacist = (t) =>
    Boolean(t && !t.isDeleted && t.chiefPharmacistForwarded && t.status !== 'PENDING_PHARMACIST');

  const allNonDeletedTenders = tenders.filter((t) => !t.isDeleted);
  const forwardedTendersList = allNonDeletedTenders.filter(isForwardedByChiefPharmacist);
  const activeTendersList = activeView === 'TENDER_ASST' ? forwardedTendersList : allNonDeletedTenders;
  const activeTender = activeTendersList.find((t) => t.id === selectedTenderId) || activeTendersList[0] || null;

  // Section 1: Quarter-Based Helpers (Never mix quotations belonging to different quarters)
  const getQuarterDisplayName = (qKey) => {
    const found = QUARTER_PERIOD_OPTIONS.find((o) => o.quarter === qKey);
    return found ? found.displayName : '';
  };

  const getQuarterQuotations = (tender, quarterKey) => {
    if (!tender || !quarterKey) return [];
    if (tender.quotationsByQuarter && Array.isArray(tender.quotationsByQuarter[quarterKey])) {
      return tender.quotationsByQuarter[quarterKey];
    }
    // Fallback to top-level quotations only if they belong to the same quarterKey
    const defaultQ = tender.quarterPeriod || 'Quarter 4';
    if (quarterKey === defaultQ) {
      return (tender.quotations || []).filter((q) => !q.quarterPeriod || q.quarterPeriod === quarterKey);
    }
    return [];
  };

  const getQuarterDispatches = (tender, quarterKey) => {
    if (!tender || !quarterKey) return {};
    if (tender.dispatchesByQuarter && tender.dispatchesByQuarter[quarterKey]) {
      return tender.dispatchesByQuarter[quarterKey];
    }
    const defaultQ = tender.quarterPeriod || 'Quarter 4';
    if (quarterKey === defaultQ) {
      return tender.companyDispatches || {};
    }
    return {};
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

  // ── DATE & REFERENCE NUMBER HELPERS (DYNAMIC YEAR & BRITISH DD-MM-YYYY / DD/MM/YYYY) ──
  const getBritishDateNow = () => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const getBritishDateTimeNow = () => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`;
  };

  const toDashFormat = (val) => {
    if (!val) return getBritishDateNow();
    const s = String(val).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s.replace(/\//g, '-');
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const [yyyy, mm, dd] = s.slice(0, 10).split('-');
      return `${dd}-${mm}-${yyyy}`;
    }
    return s;
  };

  const toSlashFormat = (val) => {
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s.replace(/-/g, '/');
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const [yyyy, mm, dd] = s.slice(0, 10).split('-');
      return `${dd}/${mm}/${yyyy}`;
    }
    return s;
  };

  const toIsoDateFormat = (val) => {
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return '';
  };

  const parseDashboardDate = (val) => {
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
  };

  const validateTenderDates = (fromStr, toStr, openStr) => {
    const dFrom = parseDashboardDate(fromStr);
    const dTo = parseDashboardDate(toStr);
    const dOpen = parseDashboardDate(openStr);
    if (!dFrom || !dTo || !dOpen) {
      return { valid: false, error: 'Please enter valid dates (DD/MM/YYYY) for Tender Period From, Tender Period To, and Tender Opening Date.' };
    }
    if (dTo < dFrom) {
      return { valid: false, error: 'Validation Error: Tender Period To cannot be earlier than Tender Period From.' };
    }
    if (dOpen < dFrom) {
      return { valid: false, error: 'Validation Error: Tender Opening Date cannot be earlier than Tender Period From.' };
    }
    return { valid: true, error: '' };
  };

  const getOfficialRefNo = (tender) => {
    const year = new Date().getFullYear();
    if (!tender) return `R.No. 126/Tender/${year}`;
    const code =
      tender.refCode ||
      tender.tenderFileNo?.match(/R\.No:(\d+)/)?.[1] ||
      tender.tenderFileNo?.match(/\/(\d{3})\b/)?.[1] ||
      '126';
    return `R.No. ${code}/Tender/${year}`;
  };

  const updateActiveTender = (updater) => {
    if (!activeTender) return;
    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== activeTender.id) return t;
        return typeof updater === 'function' ? updater(t) : { ...t, ...updater };
      })
    );
  };

  // Create / Save Requirement & Generate Auto Number (Stage 1 - Ward Medical Officer -> Chief Pharmacist)
  const buildNewWmoTender = (forwardImmediately = false) => {
    const seqNum = 125 + tenders.length + 1;
    const formattedRef = getFormattedRefLine(seqNum, wmoWardName);
    const autoTitle = wmoWardName.trim()
      ? `${wmoWardName.trim()} – ${wmoCategory}`
      : wmoTitle.trim() || `${wmoCategory} Requirement`;

    const catKey = resolveCategoryKey(wmoCategory);
    const defaultLetterType =
      catKey === 'Medical Equipment Repair' || catKey === 'Electrical Equipment Repair' || catKey === 'Pipeline Repair'
        ? 'REPAIR_RECTIFICATION'
        : 'MEDICINE';

    const newItems = wmoRows.map((r, idx) => ({
      id: `ti-${Date.now()}-${idx}`,
      batchNo: r.batchNo || `B-${seqNum}-${String(idx + 1).padStart(2, '0')}`,
      itemName: r.itemName,
      unit: r.unit,
      availableStock: Number(r.availableStock || 0),
      requiredQty: Number(r.requiredQty || 1),
      workDetails: catKey === 'Medicine Procurement' ? 'Supply as per hospital requirement' : 'Repair / Rectification & Service',
      tnmscRate: Number(r.tnmscRate || 0),
      marketRate: Number(r.marketRate || 0),
      lowestRate: null,
      lowestCompany: null,
      isTie: false,
    }));

    const activeComps = companies.filter((c) => c.status === 'Active');
    const newQuotations = activeComps.map((c) => ({
      companyId: c.id,
      companyName: c.name,
      email: c.email,
      quotationNo: '',
      gstPercent: 18,
      isSubmitted: false,
      emailDispatchStatus: 'Pending',
      emailSentDate: '',
      emailDeliveryStatus: 'Unknown',
      quotationReceivedStatus: 'Not Received',
      otpDispatchStatus: 'Not Sent',
      otpVerificationStatus: 'Pending',
      quotationRateVisibility: 'Locked',
      participationStatus: 'INVITED',
      rates: {},
    }));

    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const openDay = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);
    const fmtSlash = (d) =>
      `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

    return {
      seqNum,
      formattedRef,
      autoTitle,
      now,
      tenderObj: {
        id: `tnd-${Date.now()}`,
        refCode: String(seqNum),
        tenderFileNo: formattedRef,
        originalRefNo: formattedRef,
        title: autoTitle,
        wardName: wmoWardName.trim() || 'General Ward',
        doctorName: wmoDoctorName.trim() || 'Duty Medical Officer',
        requirementDate: fmtSlash(now),
        uploadedFileName: wmoUploadedFile?.name || '',
        category: wmoCategory,
        status: 'PENDING_PHARMACIST',
        forwardedToPharmacist: forwardImmediately,
        // Strictly false until Chief Pharmacist verifies and forwards to Tender Assistant
        chiefPharmacistForwarded: false,
        forwardedByPharmacistAt: null,
        forwardedByPharmacistUser: null,
        quarterPeriod: '',
        tenderOpeningStatus: 'Not Opened',
        createdAt: now.toISOString(),
        dateRequestWMO: now.toISOString(),
        tenderPeriodFrom: fmtSlash(now),
        tenderPeriodTo: fmtSlash(nextWeek),
        tenderOpeningDate: fmtSlash(openDay),
        selectedItemIds: newItems.map((it) => it.id),
        selectedCompanyIds: activeComps.map((c) => c.id),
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

  const handleCreateRequirement = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    // Prevent duplicate tender records if the user clicks Save repeatedly on the same unsaved form
    if (wmoLastSavedId && tenders.some((t) => t.id === wmoLastSavedId)) {
      const existing = tenders.find((t) => t.id === wmoLastSavedId);
      showToast(`✓ Requirement already saved under Reference Number: ${existing?.tenderFileNo}`);
      return;
    }
    const { seqNum, formattedRef, tenderObj } = buildNewWmoTender(false);
    setGeneratedSeqNo(seqNum);
    setGeneratedAutoNo(formattedRef);
    setWmoLastSavedId(tenderObj.id);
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
    showToast(`✓ Saved! Reference Number Generated: ${formattedRef} (Pending Chief Pharmacist Verification)`);
  };

  const handleForwardWmoToPharmacist = (targetId = null) => {
    const idToForward = targetId || wmoLastSavedId;
    if (idToForward && tenders.some((t) => t.id === idToForward)) {
      const target = tenders.find((t) => t.id === idToForward);
      setTenders((prev) =>
        prev.map((t) =>
          t.id === idToForward
            ? {
                ...t,
                status: 'PENDING_PHARMACIST',
                forwardedToPharmacist: true,
                chiefPharmacistForwarded: false,
                dateRequestWMO: new Date().toISOString(),
              }
            : t
        )
      );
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
      showToast(`✓ Forwarded directly to Chief Pharmacist Dashboard: ${target?.tenderFileNo || ''}`);
      return;
    }

    // If not saved yet, validate & save + forward immediately to Chief Pharmacist
    if (!wmoWardName.trim() || !wmoDoctorName.trim()) {
      alert('Please enter Ward Name and Doctor Name before forwarding to the Chief Pharmacist.');
      return;
    }
    const { seqNum, formattedRef, autoTitle, now, tenderObj } = buildNewWmoTender(true);
    setGeneratedSeqNo(seqNum);
    setGeneratedAutoNo(formattedRef);
    setWmoLastSavedId(tenderObj.id);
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
    showToast(`✓ Saved & Forwarded directly to Chief Pharmacist Dashboard: ${formattedRef}`);
  };

  // Workflow Status Update Helper (Enforces Idempotent Chief Pharmacist -> Tender Assistant Forwarding)
  const updateTenderStatus = (tenderId, nextStatus, roleNote, emailEvent = null, emailTo = 'viruthachalamgh@gmail.com') => {
    const targetTender = tenders.find((t) => t.id === tenderId);
    if (!targetTender) return;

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
        if (nextStatus === 'PENDING_PHARMACIST') {
          updated.dateRequestWMO = new Date().toISOString();
          updated.chiefPharmacistForwarded = false;
        }
        if (nextStatus === 'QUOTATION_CALL') {
          updated.dateRequestPharmacist = updated.dateRequestPharmacist || new Date().toISOString();
          updated.chiefPharmacistForwarded = true;
          updated.forwardedByPharmacistAt = updated.forwardedByPharmacistAt || nowFormatted;
          updated.forwardedByPharmacistUser = updated.forwardedByPharmacistUser || forwardingUser;
          updated.quarterPeriod = updated.quarterPeriod || 'Quarter 4';
        }
        if (nextStatus === 'PENDING_JAO') updated.dateSuperintendent = new Date().toISOString();
        if (nextStatus === 'PO_GENERATED' || nextStatus === 'APPROVED') {
          updated.dateTenderApproved = new Date().toISOString();
          updated.purchaseOrder = {
            poNumber: `GHVDM/PO/${new Date().getFullYear()}/${String(prev.length).padStart(3, '0')}`,
            awardedCompany: t.items[0]?.lowestCompany || 'Company 2',
            orderType: t.category?.includes('Repair') ? 'REPAIR_WORK_ORDER' : 'PURCHASE_ORDER',
            issuedAt: getBritishDateNow(),
          };
        }
        return updated;
      })
    );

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
        const quarterQuotes = getQuarterQuotations(t, activeQuarter);
        const eligibleQuotes = quarterQuotes.filter(
          (q) =>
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
        return { ...t, items: updatedItems, status: 'PENDING_SUPERINTENDENT' };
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
    const periodFrom = toDashFormat(tender?.tenderPeriodFrom || '20/10/2026');
    const periodTo = toDashFormat(tender?.tenderPeriodTo || '27/10/2026');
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
        periodFrom,
        periodTo,
        openingDate,
        company: comp,
        selectedItems,
        isValidSelection: selectedItems.length >= 1,
        validationMessage:
          selectedItems.length < 1 ? 'Please select at least 1 item for the Tender Opening Letter.' : '',
        subject: `Government Hospital, Virudhachalam – Tender Opening Notice & OTP Verification for Tender File ${tender?.tenderFileNo || ''} (${firstItem}${selectedItems.length > 1 ? ` and ${secondItem}` : ''}) – Reg.`,
        bodyParagraphs: [
          `With reference to the quotation call under ${refNo} for Government Hospital, Virudhachalam, this is to inform that the sealed / electronic quotations received during the tender period from ${periodFrom} to ${periodTo} will be opened on the scheduled Tender Opening Date: ${openingDate}.`,
          `All participating registered companies / vendors are requested to keep their registered Gmail ID (${comp.email || 'registered email'}) active to receive and verify the Opening Day OTP for unlocking their submitted quotation rates in the presence of the Hospital Tender Committee.`,
        ],
        tableThirdColHeader: 'Unit',
        tableFourthColHeader: 'Required Quantity',
        terms: [
          `Tender Opening Date is scheduled on ${openingDate} at Government Hospital, Virudhachalam.`,
          `Only quotations submitted within the validity period (${periodFrom} to ${periodTo}) and verified via Opening Day OTP will be eligible for Comparative Statement (L1) evaluation.`,
          `Incomplete, unverified, or late quotations will be excluded from L1 calculation as per hospital procurement rules.`,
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
        subject: `Government Hospital, Virudhachalam – Calling for Quotation for Supply of Medical Equipment – ${firstItem} and ${secondItem} – Reg.`,
        bodyParagraphs: [
          `Quotations are invited from eligible and authorized firms for the supply of the following medical equipment required for Government Hospital, Virudhachalam. The quotation should be submitted in a sealed cover so as to reach this office on or before the last date mentioned. The rates should be quoted as per the technical specifications, warranty requirements and quantities given below.`,
        ],
        tableThirdColHeader: 'Unit',
        tableFourthColHeader: 'Required Quantity',
        terms: [
          `Rates should be inclusive of all taxes, packing, installation and delivery charges at Government Hospital, Virudhachalam.`,
          `The brand name, make, model, technical specifications, warranty period, AMC details and after-sales service details should be clearly mentioned.`,
          `The quotation should be valid for the period mentioned above (From ${periodFrom} to ${periodTo}).`,
          `The medical equipment should be supplied and installed as per the requirement and within the stipulated time.`,
          `The undersigned reserves the right to accept or reject any or all the quotations without assigning any reason.`,
          `The sealed quotation should be superscribed as "Quotation for Supply of Medical Equipment".`,
          `Any other relevant technical catalogue or certification, if any, may also be furnished.`,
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
        subject: `Government Hospital, Virudhachalam – Calling for Quotation for Repair / Rectification of ${firstItem} and ${secondItem} – Reg.`,
        bodyParagraphs: [
          `Quotations are invited from authorized service providers for the repair and rectification works of the following equipment / installations in Government Hospital, Virudhachalam. The quotation should be submitted in a sealed cover so as to reach this office on or before the last date mentioned. The rates should be quoted for the specific repair / rectification works detailed below.`,
        ],
        tableThirdColHeader: 'Unit',
        tableFourthColHeader: 'Work Details',
        terms: [
          `Rates should be inclusive of all taxes, labour charges, spares and service charges at Government Hospital, Virudhachalam.`,
          `Detailed estimate, spare parts cost, service conditions and warranty period for the repaired items should be clearly mentioned.`,
          `The quotation should be valid for the period mentioned above (From ${periodFrom} to ${periodTo}).`,
          `The repair / rectification works should be completed as per the requirement and within the stipulated time.`,
          `The undersigned reserves the right to accept or reject any or all the quotations without assigning any reason.`,
          `The sealed quotation should be superscribed as "Quotation for Repair & Rectification Works".`,
          `Any other relevant service certification or information, if any, may also be furnished.`,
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
      subject: `Government Hospital, Virudhachalam – Calling for Quotation for Supply of Medicines – ${firstItem} and ${secondItem} – Reg.`,
      bodyParagraphs: [
        `Quotations are invited from eligible and authorized suppliers for the supply of the following medicines required for Government Hospital, Virudhachalam. The quotation should be submitted in a sealed cover so as to reach this office on or before the last date mentioned. The rates should be quoted as per the specifications and quantities given below.`,
      ],
      tableThirdColHeader: 'Unit',
      tableFourthColHeader: 'Required Quantity',
      terms: [
        `Rates should be inclusive of all taxes, packing, forwarding and delivery charges at Government Hospital, Virudhachalam.`,
        `The brand name, manufacturer, expiry period and packing details should be clearly mentioned.`,
        `The quotation should be valid for the period mentioned above (From ${periodFrom} to ${periodTo}).`,
        `The medicines should be supplied as per the requirement and within the stipulated time.`,
        `The undersigned reserves the right to accept or reject any or all the quotations without assigning any reason.`,
        `The sealed quotation should be superscribed as "Quotation for Supply of Medicines".`,
        `Any other relevant information, if any, may also be furnished.`,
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
    const activeQuarter = activeTender.quarterPeriod;
    if (!activeQuarter || !QUARTER_PERIOD_OPTIONS.some((o) => o.quarter === activeQuarter)) {
      alert('Validation Error: Please select the applicable Quarter Period (Quarter 1 to Quarter 4) before initiating the Quotation Call.');
      return;
    }
    const selItems = getSelectedItemsForTender(activeTender);
    if (selItems.length < 1) {
      alert('Validation Error: Please select at least one item in the Comparative Statement table before initiating Quotation Call.');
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
    setTaEmailConfirmModalOpen(true);
  };

  // Helper to update a company's quotation & dispatch state within a specific Quarter Period without mixing quarters
  const updateQuarterCompanyRecord = (tenderId, quarterKey, companyObj, quoteUpdater, dispatchUpdater = null) => {
    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderId) return t;
        const currentQuarterQuotes = getQuarterQuotations(t, quarterKey);
        const existsInQuarter = currentQuarterQuotes.some((q) => q.companyId === companyObj.id);
        const baseQuote = existsInQuarter
          ? currentQuarterQuotes.find((q) => q.companyId === companyObj.id)
          : {
              companyId: companyObj.id,
              companyName: companyObj.name,
              email: companyObj.email,
              quotationNo: '',
              quarterPeriod: quarterKey,
              gstPercent: 18,
              isSubmitted: false,
              emailDispatchStatus: 'Pending',
              emailSentDate: '',
              emailDeliveryStatus: 'Unknown',
              quotationReceivedStatus: 'Not Received',
              otpDispatchStatus: 'Not Sent',
              otpVerificationStatus: 'Pending',
              quotationRateVisibility: 'Locked',
              participationStatus: 'INVITED',
              rates: {},
            };
        const updatedQuote = typeof quoteUpdater === 'function' ? quoteUpdater(baseQuote, t) : { ...baseQuote, ...quoteUpdater };
        const nextQuarterQuotes = existsInQuarter
          ? currentQuarterQuotes.map((q) => (q.companyId === companyObj.id ? updatedQuote : q))
          : [...currentQuarterQuotes, updatedQuote];

        const nextQuotationsByQuarter = {
          ...(t.quotationsByQuarter || {}),
          [quarterKey]: nextQuarterQuotes,
        };

        const currentQuarterDispatches = getQuarterDispatches(t, quarterKey);
        const existingDispatch = currentQuarterDispatches[companyObj.id] || {};
        const nextDispatch = dispatchUpdater
          ? typeof dispatchUpdater === 'function'
            ? dispatchUpdater(existingDispatch, t)
            : { ...existingDispatch, ...dispatchUpdater }
          : existingDispatch;

        const nextDispatchesByQuarter = {
          ...(t.dispatchesByQuarter || {}),
          [quarterKey]: {
            ...currentQuarterDispatches,
            ...(dispatchUpdater ? { [companyObj.id]: nextDispatch } : {}),
          },
        };

        // Keep top-level quotations synced with the currently active quarter on this tender
        const isActiveQuarter = (t.quarterPeriod || 'Quarter 4') === quarterKey;
        return {
          ...t,
          quotationsByQuarter: nextQuotationsByQuarter,
          dispatchesByQuarter: nextDispatchesByQuarter,
          quotations: isActiveQuarter ? nextQuarterQuotes : t.quotations,
          companyDispatches: isActiveQuarter ? nextDispatchesByQuarter[quarterKey] : t.companyDispatches,
        };
      })
    );
  };

  // Section 3 & Step 1: Send Quotation Email to a SINGLE Company (Never auto-sends to other companies)
  const handleSendSingleCompanyQuotationEmail = (comp) => {
    if (!activeTender || !comp) return;
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Cannot send quotation email: Requirement has not been forwarded by the Chief Pharmacist.');
      return;
    }
    const activeQuarter = activeTender.quarterPeriod;
    if (!activeQuarter || !QUARTER_PERIOD_OPTIONS.some((o) => o.quarter === activeQuarter)) {
      alert('Please select a Quarter Period (Quarter 1 to Quarter 4) before sending quotation emails.');
      return;
    }
    const dateNow = getBritishDateNow();
    const timeNow = new Date().toTimeString().slice(0, 8);
    const fullTimestamp = `${dateNow} ${timeNow}`;
    const refNo = getOfficialRefNo(activeTender);
    const letterInfo = getQuotationLetterData(activeTender, comp);
    const selItems = getSelectedItemsForTender(activeTender);

    updateQuarterCompanyRecord(
      activeTender.id,
      activeQuarter,
      comp,
      (q) => ({
        ...q,
        quarterPeriod: activeQuarter,
        emailDispatchStatus: 'Sent',
        emailSentDate: dateNow,
        emailDeliveryStatus: 'Delivered',
      }),
      (d) => ({
        ...d,
        tenderId: activeTender.id,
        quarterPeriod: activeQuarter,
        companyId: comp.id,
        companyName: comp.name,
        email: comp.email,
        selectedItemIds: selItems.map((it) => it.id),
        refNumber: refNo,
        status: 'Sent',
        deliveryStatus: 'Delivered',
        sentDate: dateNow,
        sentTime: timeNow,
        initiatedBy: loginEmail || 'Tender Assistant',
      })
    );

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/send-quotation-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: activeQuarter,
        companyId: comp.id,
        companyName: comp.name,
        registeredEmail: comp.email,
        sentByUser: loginEmail || 'Tender Assistant',
      }),
    }).catch(() => {});

    setEmailLogs((prev) => [
      {
        id: `e-q-${Date.now()}-${comp.id}`,
        sentAt: fullTimestamp,
        event: `QUOTATION_INVITATION (${activeQuarter})`,
        to: `${comp.name} <${comp.email}>`,
        tenderNo: activeTender.tenderFileNo,
        refNo,
        subject: `[${activeQuarter} – ${getQuarterDisplayName(activeQuarter)}] ${letterInfo.subject}`,
        status: 'Sent',
        initiatedBy: loginEmail || 'Tender Assistant',
      },
      ...prev,
    ]);

    showToast(`✓ Quotation Email Sent to ${comp.name} (${comp.email}) on ${dateNow} for ${activeQuarter} (${getQuarterDisplayName(activeQuarter)})!`);
  };

  // Section 4 (Steps 2 & 3) & Section 5A: Vendor Submits Confidential Quotation -> Sealed in Vault & Generates 1 Bound OTP
  const handleVendorSubmitConfidentialQuotation = (targetComp, quarterKey) => {
    if (!activeTender || !targetComp) return;
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Quotation cannot be submitted for an unforwarded requirement.');
      return;
    }
    const qKey = quarterKey || activeTender.quarterPeriod || 'Quarter 4';
    const hasAnyRate = Object.values(vendorRates || {}).some((v) => v !== undefined && v !== '' && Number(v) > 0);
    if (!hasAnyRate) {
      alert('Please enter a valid unit rate (₹) for at least one item before submitting your confidential quotation.');
      return;
    }

    const existingVault = readVaultEntry(activeTender.id, qKey, targetComp.id);
    // Section 5A & 5B: Generate OTP once for (tenderId, quarter, companyId); retain the same OTP if already generated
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
        isSubmitted: true,
        emailDispatchStatus: q.emailDispatchStatus === 'Sent' ? 'Sent' : 'Sent',
        emailSentDate: q.emailSentDate || dateNow,
        emailDeliveryStatus: 'Delivered',
        quotationReceivedStatus: 'Received',
        otpDispatchStatus: 'Sent',
        otpVerificationStatus: 'Pending',
        // Crucial Requirement 4: Rate MUST remain Locked and hidden from Tender Assistant state until OTP verification!
        quotationRateVisibility: 'Locked',
        participationStatus: 'PENDING_OTP',
        rates: {},
      })
    );

    fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}/submit-quotation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quarterPeriod: qKey,
        companyId: targetComp.id,
        companyName: targetComp.name,
        registeredEmail: targetComp.email,
        rates: mergedRates,
      }),
    }).catch(() => {});

    // Audit log records OTP dispatch event WITHOUT exposing the OTP code or quotation rate
    setEmailLogs((prev) => [
      {
        id: `e-sub-otp-${Date.now()}-${targetComp.id}`,
        sentAt: getBritishDateTimeNow(),
        event: `QUOTATION_RECEIVED_OTP_SENT (${qKey})`,
        to: `${targetComp.name} <${targetComp.email}>`,
        tenderNo: activeTender.tenderFileNo,
        refNo: getOfficialRefNo(activeTender),
        subject: `[Confidential Vault] Quotation Received & Company-Specific OTP Dispatched to ${targetComp.email} (${qKey})`,
        status: 'Sent',
      },
      ...prev,
    ]);

    showToast(`✓ Confidential Quotation Received from ${targetComp.name} (${qKey}). Rate is Locked; Company-Specific OTP sent to ${targetComp.email}!`);
  };

  // Section 5B: Resend OTP -> Retains and resends the EXACT SAME OTP instead of generating a new one
  const handleResendSameCompanyOtp = (comp) => {
    if (!activeTender || !comp) return;
    const activeQuarter = activeTender.quarterPeriod || 'Quarter 4';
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

  // Section 4 (Steps 5 & 6) & Section 5C: Validate Company-Bound OTP & Opening Conditions on "Proceed"
  const handleVerifyCompanyOtpAndProceed = (comp) => {
    if (!activeTender || !comp) return;
    if (!isForwardedByChiefPharmacist(activeTender)) {
      alert('Access Denied: Requirement has not been forwarded by the Chief Pharmacist.');
      return;
    }
    const activeQuarter = activeTender.quarterPeriod;
    if (!activeQuarter || !QUARTER_PERIOD_OPTIONS.some((o) => o.quarter === activeQuarter)) {
      alert('Please select a Quarter Period first.');
      return;
    }

    const msgKey = `${activeTender.id}::${activeQuarter}::${comp.id}`;
    const enteredOtp = String(taCompanyOtpInputs[comp.id] || '').trim();
    if (!enteredOtp) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: { type: 'error', text: 'Please enter the 6-digit company-specific OTP before clicking Proceed.' },
      }));
      return;
    }

    const quarterQuotes = getQuarterQuotations(activeTender, activeQuarter);
    const quoteRec = quarterQuotes.find((q) => q.companyId === comp.id);
    if (!quoteRec || (quoteRec.quotationReceivedStatus !== 'Received' && !quoteRec.isSubmitted)) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: { type: 'error', text: `Quotation has not been received from ${comp.name} for ${activeQuarter}.` },
      }));
      return;
    }

    const vaultEntry = readVaultEntry(activeTender.id, activeQuarter, comp.id);
    const expectedOtp = vaultEntry?.otp || computeBoundCompanyOtp(activeTender.id, activeQuarter, comp.id);
    const currentAttempts = vaultEntry?.attemptCount || 0;

    if (currentAttempts >= MAX_OTP_RETRY_LIMIT) {
      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: {
          type: 'error',
          text: `Retry limit (${MAX_OTP_RETRY_LIMIT}) exceeded for ${comp.name}. Rate remains Locked. Click "Resend OTP" to reset retry counter.`,
        },
      }));
      return;
    }

    // Check if entered OTP belongs to this exact company, tender, and quarter
    if (enteredOtp !== expectedOtp) {
      const nextAttempts = currentAttempts + 1;
      writeVaultEntry(activeTender.id, activeQuarter, comp.id, {
        ...(vaultEntry || { rates: {}, otp: expectedOtp, resendCount: 0 }),
        attemptCount: nextAttempts,
        verified: false,
      });

      updateQuarterCompanyRecord(activeTender.id, activeQuarter, comp, (q) => ({
        ...q,
        otpVerificationStatus: 'Failed',
        quotationRateVisibility: 'Locked',
        participationStatus: 'PENDING_OTP',
        rates: {},
      }));

      setTaOtpStatusMessages((prev) => ({
        ...prev,
        [msgKey]: {
          type: 'error',
          text: `Invalid OTP for ${comp.name} (Attempt ${nextAttempts}/${MAX_OTP_RETRY_LIMIT}). One company's OTP cannot unlock another company's quotation. Rate remains Locked.`,
        },
      }));
      return;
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
      return;
    }

    // Both OTP Verification AND Tender Opening conditions are satisfied -> Unlock & Disclose Rate!
    const unlockedRates = vaultEntry?.rates || {};
    const verifiedAtStr = getBritishDateTimeNow();

    writeVaultEntry(activeTender.id, activeQuarter, comp.id, {
      ...(vaultEntry || { rates: unlockedRates, otp: expectedOtp, resendCount: 0 }),
      attemptCount: 0,
      verified: true,
      verifiedAt: verifiedAtStr,
      verifiedBy: loginEmail || 'Tender Assistant',
    });

    updateQuarterCompanyRecord(activeTender.id, activeQuarter, comp, (q) => ({
      ...q,
      otpVerificationStatus: 'Verified',
      quotationRateVisibility: 'Available',
      participationStatus: 'OTP_VERIFIED',
      verifiedAt: verifiedAtStr,
      verifiedBy: loginEmail || 'Tender Assistant',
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
  };

  const handleConfirmSendQuotationEmails = () => {
    if (!activeTender) return;
    const selCompIds = Array.isArray(activeTender.selectedCompanyIds)
      ? activeTender.selectedCompanyIds
      : companies.filter((c) => c.status === 'Active').map((c) => c.id);
    const eligibleCompanies = companies.filter(
      (c) => selCompIds.includes(c.id) && c.status === 'Active' && c.email && c.email.includes('@')
    );
    eligibleCompanies.forEach((comp) => handleSendSingleCompanyQuotationEmail(comp));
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
    const selCompIds = Array.isArray(activeTender.selectedCompanyIds)
      ? activeTender.selectedCompanyIds
      : companies.filter((c) => c.status === 'Active').map((c) => c.id);
    const eligibleCompanies = companies.filter((c) => selCompIds.includes(c.id) && c.status === 'Active');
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
      const canvas = await html2canvas(taLetterPreviewRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const usableWidth = pageWidth - margin * 2;
      const imgHeight = (canvas.height * usableWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = margin;

      pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;

      while (heightLeft > 5) {
        position = heightLeft - imgHeight + margin;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
        heightLeft -= pageHeight - margin * 2;
      }

      const safeComp = (previewComp?.name || 'Company').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeRef = (activeTender.refCode || '126').replace(/[^a-zA-Z0-9_-]/g, '_');
      pdf.save(`GHVDM_${letterData.templateType}_RNo_${safeRef}_${safeComp}.pdf`);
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
        {/* ── CLICK-TO-OPEN UTILITY OPTIONS BAR: STATUS | MASTER DATA | AUDIT HISTORY | BACKUP DATA ── */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '12px',
            padding: '0.65rem 1rem',
            marginBottom: '1rem',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
          }}
        >
          <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#0b3558' }}>
            Quick Options (Click to Open / Close):
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
            {[
              { id: 'STATUS', label: '📊 Tender Status', bg: '#eff6ff', border: '#93c5fd', activeBg: '#1d4ed8', color: '#1e3a8a' },
              { id: 'MASTER', label: '📋 Master Data', bg: '#f0fdf4', border: '#86efac', activeBg: '#15803d', color: '#166534' },
              { id: 'AUDIT', label: '🕒 Audit History', bg: '#fffbeb', border: '#fde68a', activeBg: '#d97706', color: '#92400e' },
              { id: 'BACKUP', label: '💾 Backup Data', bg: '#f5f3ff', border: '#c4b5fd', activeBg: '#6d28d9', color: '#4c1d95' },
            ].map((opt) => {
              const isOpen = activeUtilityPanel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActiveUtilityPanel(isOpen ? null : opt.id)}
                  style={{
                    backgroundColor: isOpen ? opt.activeBg : opt.bg,
                    color: isOpen ? '#ffffff' : opt.color,
                    border: `1.5px solid ${isOpen ? opt.activeBg : opt.border}`,
                    borderRadius: '8px',
                    padding: '0.45rem 0.95rem',
                    fontSize: '0.8rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  {opt.label} {isOpen ? '▲' : '▼'}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── EXPANDABLE UTILITY PANELS (OPEN ONLY WHEN CLICKED) ── */}
        {activeUtilityPanel === 'STATUS' && (
          <div style={{ backgroundColor: '#ffffff', border: '2px solid #1d4ed8', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1rem', boxShadow: '0 4px 12px rgba(29,78,216,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '900', color: '#1e3a8a' }}>
                📊 Overall Tender Status & Workflow Tracker ({activeTendersList.length} Records)
              </h3>
              <button
                type="button"
                onClick={() => setActiveUtilityPanel(null)}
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
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Ward & Doctor</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Category</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Items</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Current Workflow Status</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {activeTendersList.map((t) => (
                    <tr key={t.id}>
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
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTenderId(t.id);
                            setActiveView(t.status === 'PENDING_PHARMACIST' ? 'PHARMACIST' : 'TENDER_ASST');
                            setActiveUtilityPanel(null);
                          }}
                          style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '6px', padding: '4px 10px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                        >
                          Open Stage →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeUtilityPanel === 'MASTER' && (
          <div style={{ backgroundColor: '#ffffff', border: '2px solid #15803d', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1rem', boxShadow: '0 4px 12px rgba(21,128,61,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '900', color: '#166534' }}>
                📋 Medicine & Equipment Rate Master Data ({masterItems.length} Items)
              </h3>
              <button
                type="button"
                onClick={() => setActiveUtilityPanel(null)}
                style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
              >
                ✕ Close Master Data
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f0fdf4', textAlign: 'left', color: '#166534' }}>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Item Code</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Unit</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Category</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>TNMSC Rate (₹)</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Old Rate (₹)</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>Available Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {masterItems.map((m, idx) => (
                    <tr key={m.id || idx}>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#b91c1c' }}>{m.itemCode}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{m.itemName}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{m.unit}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{m.category}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800' }}>₹{m.tnmscRate}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', color: '#92400e' }}>₹{m.oldRate ?? m.marketRate ?? 0}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>{m.availableStock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeUtilityPanel === 'AUDIT' && (
          <div style={{ backgroundColor: '#ffffff', border: '2px solid #d97706', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1rem', boxShadow: '0 4px 12px rgba(217,119,6,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '900', color: '#92400e' }}>
                🕒 Audit History & Automated Dispatch Trail ({emailLogs.length} Entries)
              </h3>
              <button
                type="button"
                onClick={() => setActiveUtilityPanel(null)}
                style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
              >
                ✕ Close Audit History
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#fffbeb', textAlign: 'left', color: '#92400e' }}>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Timestamp</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Event</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Recipients</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Subject / Reference</th>
                    <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {emailLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}>{log.sentAt}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '800', color: '#1d4ed8' }}>{log.event}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{log.to}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{log.subject}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', color: '#15803d', fontWeight: '800' }}>{log.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeUtilityPanel === 'BACKUP' && (
          <div style={{ backgroundColor: '#ffffff', border: '2px solid #6d28d9', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1rem', boxShadow: '0 4px 12px rgba(109,40,217,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: '900', color: '#4c1d95' }}>
                💾 Backup Data & Restore Master Records
              </h3>
              <button
                type="button"
                onClick={() => setActiveUtilityPanel(null)}
                style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
              >
                ✕ Close Backup
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.85rem' }}>
              <button
                type="button"
                onClick={() => {
                  const payload = {
                    exportedAt: new Date().toISOString(),
                    tenders,
                    companies,
                    masterItems,
                    emailLogs,
                  };
                  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `GHVDM_ETender_Full_Backup_${getBritishDateNow()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  showToast('✓ Full E-Tender Backup Data downloaded successfully!');
                }}
                style={{ backgroundColor: '#6d28d9', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.2rem', fontSize: '0.82rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Download size={15} /> Download Full Backup Data (.JSON)
              </button>
              <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '600' }}>
                Includes {tenders.length} Tenders, {companies.length} E-Tender Companies, {masterItems.length} Master Items & {emailLogs.length} Audit Logs.
              </span>
            </div>
          </div>
        )}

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
                  {activeView === 'TENDER_ASST' && '03–05. Tender Assistant Dashboard – Quotation Call, OTP & Comparative Statement'}
                  {activeView === 'VENDOR_PORTAL' && `04. Company Vendor Portal – ${selectedCompanyForPortal?.name || 'Company 1'}`}
                  {activeView === 'SUPERINTENDENT' && '06. Hospital Superintendent Dashboard – Comparative Statement Review'}
                  {activeView === 'JAO' && '07–09. JAO Final Approval, Purchase/Repair Order & Closure'}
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
              const wardDisplay = wmoWardName.trim() ? wmoWardName.trim() : '________________________';
              const doctorDisplay = wmoDoctorName.trim() ? wmoDoctorName.trim() : '________________________';
              const catKey = resolveCategoryKey(wmoCategory);
              const liveRefLine = getFormattedRefLine(generatedSeqNo, wmoWardName);
              return (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.25rem' }}>
                  <form onSubmit={handleCreateRequirement} style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#0f172a' }}>
                        New Medicine / Equipment Repair Requirement Entry
                      </h3>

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
                        onClick={handleDownloadLetter}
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
                        <Download size={16} /> Download Letter
                      </button>
                    </div>

                    {/* Top 3 Fields: Ward Name, Doctor Name, and Category (List Box + Typing) */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px', color: '#0f172a' }}>
                          Ward Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ward Name (வார்டு பெயர்)"
                          value={wmoWardName}
                          onChange={(e) => setWmoWardName(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box', fontWeight: '600' }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px', color: '#0f172a' }}>
                          Doctor Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Doctor Name (மருத்துவ அலுவலர் பெயர்)"
                          value={wmoDoctorName}
                          onChange={(e) => setWmoDoctorName(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box', fontWeight: '600' }}
                        />
                      </div>

                      <div style={{ position: 'relative' }}>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px', color: '#0f172a' }}>
                          Category * <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>(Select or Type)</span>
                        </label>
                        <div style={{ display: 'flex', position: 'relative' }}>
                          <input
                            type="text"
                            required
                            list="wmo-category-datalist"
                            placeholder="Select from list or type category..."
                            value={wmoCategory}
                            onChange={(e) => setWmoCategory(e.target.value)}
                            onFocus={() => setShowCategoryList(true)}
                            style={{
                              width: '100%',
                              padding: '0.55rem 2.2rem 0.55rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              boxSizing: 'border-box',
                              fontWeight: '700',
                              backgroundColor: '#ffffff',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowCategoryList(!showCategoryList)}
                            title="Show Category List"
                            style={{
                              position: 'absolute',
                              right: '4px',
                              top: '4px',
                              bottom: '4px',
                              width: '30px',
                              border: 'none',
                              background: '#f1f5f9',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontWeight: '900',
                              color: '#334155',
                              fontSize: '0.75rem',
                            }}
                          >
                            ▼
                          </button>
                          <datalist id="wmo-category-datalist">
                            {CATEGORY_OPTIONS.map((opt) => (
                              <option key={opt} value={opt} />
                            ))}
                          </datalist>
                        </div>

                        {showCategoryList && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '100%',
                              left: 0,
                              right: 0,
                              zIndex: 50,
                              backgroundColor: '#ffffff',
                              border: '1px solid #94a3b8',
                              borderRadius: '8px',
                              marginTop: '4px',
                              boxShadow: '0 8px 20px rgba(0,0,0,0.14)',
                              overflow: 'hidden',
                            }}
                          >
                            {CATEGORY_OPTIONS.map((opt) => (
                              <div
                                key={opt}
                                onClick={() => {
                                  setWmoCategory(opt);
                                  setShowCategoryList(false);
                                }}
                                style={{
                                  padding: '0.55rem 0.75rem',
                                  fontSize: '0.8rem',
                                  fontWeight: wmoCategory === opt ? '800' : '600',
                                  backgroundColor: wmoCategory === opt ? '#eff6ff' : '#ffffff',
                                  color: wmoCategory === opt ? '#1d4ed8' : '#0f172a',
                                  borderBottom: '1px solid #f1f5f9',
                                  cursor: 'pointer',
                                }}
                              >
                                {opt}
                              </div>
                            ))}
                            <div
                              onClick={() => {
                                setWmoCategory('');
                                setShowCategoryList(false);
                              }}
                              style={{
                                padding: '0.45rem 0.75rem',
                                fontSize: '0.75rem',
                                fontWeight: '700',
                                backgroundColor: '#f8fafc',
                                color: '#475569',
                                cursor: 'pointer',
                              }}
                            >
                              ✎ Clear & Type Custom Category...
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ marginBottom: '0.5rem', fontSize: '0.78rem', fontWeight: '700', color: '#92400e', backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '0.4rem 0.75rem', borderRadius: '6px' }}>
                      ℹ️ Note: <strong>TNMSC Rate (₹)</strong> and <strong>Old Rate (₹) (பழைய கொள்முதல் விலை)</strong> will be verified and filled by the <strong>Chief Pharmacist</strong>.
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', marginBottom: '1rem', backgroundColor: '#fff' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left' }}>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '65px', textAlign: 'center' }}>Sl. No.</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '135px', textAlign: 'center', color: '#b91c1c' }}>Batch No</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '105px' }}>Unit</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '135px' }}>Available Stock</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '135px' }}>Required Qty *</th>
                          {wmoRows.length > 1 && (
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '50px', textAlign: 'center' }}>Del</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {wmoRows.map((r, i) => {
                          const autoBatch = r.batchNo || `B-${generatedSeqNo}-${String(i + 1).padStart(2, '0')}`;
                          return (
                            <tr key={i}>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#0f172a', backgroundColor: '#f8fafc' }}>
                                {i + 1}
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fef2f2' }}>
                                <input
                                  type="text"
                                  value={autoBatch}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].batchNo = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  title="Auto-generated Batch No"
                                  style={{ width: '100%', padding: '4px 6px', border: '1px solid #fca5a5', borderRadius: '4px', boxSizing: 'border-box', fontWeight: '800', color: '#b91c1c', textAlign: 'center', backgroundColor: '#fff' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="text"
                                  placeholder={`Enter Item ${i + 1} Name`}
                                  value={r.itemName}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].itemName = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="text"
                                  value={r.unit}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].unit = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="number"
                                  value={r.availableStock}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].availableStock = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }}
                                />
                              </td>
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="number"
                                  value={r.requiredQty}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].requiredQty = e.target.value;
                                    setWmoRows(copy);
                                  }}
                                  style={{ width: '100%', padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }}
                                />
                              </td>
                              {wmoRows.length > 1 && (
                                <td style={{ padding: '6px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                  <button
                                    type="button"
                                    onClick={() => setWmoRows(wmoRows.filter((_, idx) => idx !== i))}
                                    title="Remove Row"
                                    style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                                  >
                                    <Trash2 size={15} />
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
                        onClick={() =>
                          setWmoRows([
                            ...wmoRows,
                            {
                              batchNo: `B-${generatedSeqNo}-${String(wmoRows.length + 1).padStart(2, '0')}`,
                              itemName: '',
                              unit: catKey === 'Medicine Procurement' ? 'Box' : catKey === 'Pipeline Repair' ? 'Job' : 'No',
                              availableStock: 0,
                              requiredQty: catKey === 'Medicine Procurement' ? 100 : 1,
                              tnmscRate: 0,
                              marketRate: 0,
                            },
                          ])
                        }
                        style={{ backgroundColor: '#e0f2fe', color: '#0369a1', border: '1px solid #7dd3fc', borderRadius: '8px', padding: '0.5rem 1rem', fontWeight: '700', cursor: 'pointer' }}
                      >
                        + Add Item Row
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        {/* Auto Number Display Box (Generated when Save is clicked) */}
                        <div
                          onClick={() => {
                            const targetId = wmoLastSavedId || activeTendersList[0]?.id;
                            if (targetId) {
                              setWmoExpandedRefId(wmoExpandedRefId === targetId ? null : targetId);
                            }
                          }}
                          title="Click Reference Number to open/close Requirement List"
                          style={{
                            backgroundColor: generatedAutoNo ? '#dcfce7' : '#ffffff',
                            border: generatedAutoNo ? '2px solid #16a34a' : '1px dashed #94a3b8',
                            borderRadius: '8px',
                            padding: '0.5rem 1rem',
                            fontSize: '0.84rem',
                            fontWeight: '800',
                            color: generatedAutoNo ? '#166534' : '#b91c1c',
                            minWidth: '240px',
                            textAlign: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          {generatedAutoNo ? `✓ ${generatedAutoNo}` : liveRefLine}
                        </div>

                        <button
                          type="submit"
                          style={{
                            backgroundColor: '#15803d',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.6rem 1.75rem',
                            fontSize: '0.9rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(21, 128, 61, 0.3)',
                          }}
                        >
                          Save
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
                          Forwarded to the Chief Pharmacist <ArrowRight size={16} />
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Clickable Reference Number List (Click any Reference Number to open its Requirement Item List & Letter) */}
                  <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem 1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: '800', color: '#0f172a' }}>
                        Registered Requirement Reference Numbers (Click Reference Number to Open Requirement List)
                      </h4>
                      <span style={{ fontSize: '0.76rem', color: '#475569', fontWeight: '700' }}>
                        Total Requirements: {activeTendersList.length}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {activeTendersList.map((tItem) => {
                        const isExpanded = wmoExpandedRefId === tItem.id;
                        const refText = tItem.originalRefNo || tItem.tenderFileNo;
                        const itemLetter = getOfficialLetterDetails(tItem.category, tItem.items);
                        return (
                          <div
                            key={tItem.id}
                            style={{
                              border: isExpanded ? '2px solid #16a34a' : '1px solid #cbd5e1',
                              borderRadius: '10px',
                              backgroundColor: isExpanded ? '#f0fdf4' : '#f8fafc',
                              overflow: 'hidden',
                            }}
                          >
                            {/* Clickable Reference Number Row */}
                            <div
                              onClick={() => setWmoExpandedRefId(isExpanded ? null : tItem.id)}
                              style={{
                                padding: '0.65rem 1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '0.75rem',
                                cursor: 'pointer',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    backgroundColor: '#dcfce7',
                                    border: '1.5px solid #16a34a',
                                    color: '#166534',
                                    padding: '0.35rem 0.85rem',
                                    borderRadius: '6px',
                                    fontWeight: '800',
                                    fontSize: '0.84rem',
                                  }}
                                >
                                  ✓ {refText}
                                </span>
                                <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#0f172a' }}>
                                  Ward: <strong>{tItem.wardName || 'General Ward'}</strong> | Doctor: <strong>{tItem.doctorName || 'Medical Officer'}</strong>
                                </span>
                                <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#1d4ed8', backgroundColor: '#eff6ff', padding: '3px 8px', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                                  {tItem.category} ({tItem.items?.length || 0} Items)
                                </span>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }} onClick={(e) => e.stopPropagation()}>
                                <span
                                  style={{
                                    fontSize: '0.75rem',
                                    fontWeight: '800',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    backgroundColor: tItem.status === 'PENDING_PHARMACIST' ? '#fef3c7' : '#dcfce7',
                                    color: tItem.status === 'PENDING_PHARMACIST' ? '#b45309' : '#15803d',
                                    border: tItem.status === 'PENDING_PHARMACIST' ? '1px solid #fde68a' : '1px solid #86efac',
                                  }}
                                >
                                  {tItem.status === 'PENDING_PHARMACIST' ? 'Forwarded to Chief Pharmacist' : tItem.status}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleForwardWmoToPharmacist(tItem.id)}
                                  style={{
                                    backgroundColor: '#d97706',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '5px 10px',
                                    fontSize: '0.76rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                  }}
                                >
                                  Forwarded to the Chief Pharmacist →
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setWmoExpandedRefId(isExpanded ? null : tItem.id)}
                                  style={{
                                    backgroundColor: '#0b3558',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '5px 10px',
                                    fontSize: '0.76rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {isExpanded ? '▲ Close List' : '▼ Open Requirement List'}
                                </button>
                              </div>
                            </div>

                            {/* Expanded Requirement Item List & Official Letter when Reference Number is clicked */}
                            {isExpanded && (
                              <div style={{ padding: '1rem', backgroundColor: '#ffffff', borderTop: '1px solid #bbf7d0' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                  <div style={{ fontSize: '0.84rem', fontWeight: '800', color: '#0f172a' }}>
                                    Requirement Item List for <span style={{ color: '#166534' }}>{refText}</span>
                                    {tItem.uploadedFileName && (
                                      <span style={{ marginLeft: '10px', color: '#b91c1c', fontSize: '0.78rem' }}>
                                        (Attached File: {tItem.uploadedFileName})
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadLetter(tItem)}
                                    style={{
                                      backgroundColor: '#1d4ed8',
                                      color: '#fff',
                                      border: 'none',
                                      borderRadius: '6px',
                                      padding: '6px 12px',
                                      fontSize: '0.78rem',
                                      fontWeight: '800',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                  >
                                    <Download size={14} /> Download / Print Original Requirement Letter
                                  </button>
                                </div>

                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                                  <thead>
                                    <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left' }}>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '60px', textAlign: 'center' }}>Sl. No.</th>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '120px', textAlign: 'center', color: '#b91c1c' }}>Batch No</th>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '90px', textAlign: 'center' }}>Unit</th>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '115px', textAlign: 'right' }}>Available Stock</th>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '115px', textAlign: 'right' }}>Required Qty</th>
                                      <th style={{ padding: '7px 8px', border: '1px solid #cbd5e1', width: '115px', textAlign: 'right' }}>TNMSC Rate (₹)</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(tItem.items || []).map((it, idx) => (
                                      <tr key={it.id || idx}>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800', color: '#b91c1c' }}>{it.batchNo}</td>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{it.itemName}</td>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{it.unit}</td>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>{it.availableStock}</td>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', color: '#15803d' }}>{it.requiredQty}</td>
                                        <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>₹{it.tnmscRate}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>

                                <div style={{ fontSize: '0.8rem', color: '#334155', backgroundColor: '#f8fafc', padding: '0.6rem 0.85rem', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                                  <strong>பொருள்:</strong> {itemLetter.subject}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 3. VENDOR PORTAL VIEW (COMPANY 1 TO N) – CONFIDENTIAL QUOTATION SUBMISSION & REGISTERED EMAIL OTP INBOX */}
            {activeView === 'VENDOR_PORTAL' && (() => {
              const vendorTender =
                forwardedTendersList.find((t) => t.id === selectedTenderId) ||
                forwardedTendersList[0] ||
                activeTender;
              const targetComp = selectedCompanyForPortal || companies[0];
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
                    <h4 style={{ marginTop: 0, color: '#0b3558' }}>Select Registered Company Login</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {companies.map((c) => (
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
              const activeQuarter = activeTender.quarterPeriod || '';
              const activeQuarterDisplay = getQuarterDisplayName(activeQuarter);
              const quarterQuotes = getQuarterQuotations(activeTender, activeQuarter || 'Quarter 4');
              const quarterDispatches = getQuarterDispatches(activeTender, activeQuarter || 'Quarter 4');
              const openingEligible = isTenderEligibleForOpening(activeTender);

              const selectedItems = getSelectedItemsForTender(activeTender);
              const allItemIds = activeTender.items.map((it) => it.id);
              const currentSelectedItemIds = Array.isArray(activeTender.selectedItemIds)
                ? activeTender.selectedItemIds
                : allItemIds;
              const isAllItemsSelected =
                allItemIds.length > 0 && allItemIds.every((id) => currentSelectedItemIds.includes(id));

              const activeCompanies = companies.filter((c) => c.status === 'Active');
              const currentSelectedCompIds = Array.isArray(activeTender.selectedCompanyIds)
                ? activeTender.selectedCompanyIds
                : activeCompanies.map((c) => c.id);
              const isAllCompaniesSelected =
                activeCompanies.length > 0 &&
                activeCompanies.every((c) => currentSelectedCompIds.includes(c.id));

              const previewCompany =
                companies.find((c) => c.id === taPreviewCompanyId) ||
                companies.find((c) => currentSelectedCompIds.includes(c.id)) ||
                companies[0];

              const letterData = getQuotationLetterData(activeTender, previewCompany);
              const dateValidation = validateTenderDates(
                activeTender.tenderPeriodFrom,
                activeTender.tenderPeriodTo,
                activeTender.tenderOpeningDate
              );

              // Dynamic columns for Comparative Statement partitioned by the selected Quarter Period
              const dynamicCompanyColumns = companies.map((comp) => {
                const quoteObj = activeQuarter
                  ? quarterQuotes.find((q) => q.companyId === comp.id)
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
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
                  {/* ── SECTION 1: TENDER SELECTION, QUARTER PERIOD DROPDOWN AND TENDER DATES ROW ── */}
                  <div
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      padding: '1.1rem 1.25rem',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        marginBottom: '0.85rem',
                        paddingBottom: '0.6rem',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            backgroundColor: '#0b3558',
                            color: '#ffffff',
                            padding: '0.3rem 0.85rem',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: '800',
                            letterSpacing: '0.02em',
                          }}
                        >
                          {getOfficialRefNo(activeTender)}
                        </span>
                        <span
                          style={{
                            backgroundColor: '#eff6ff',
                            color: '#1e3a8a',
                            border: '1px solid #bfdbfe',
                            padding: '0.28rem 0.75rem',
                            borderRadius: '6px',
                            fontSize: '0.78rem',
                            fontWeight: '700',
                          }}
                        >
                          Dated: {getBritishDateNow()}
                        </span>
                        <span
                          style={{
                            backgroundColor: '#dcfce7',
                            color: '#166534',
                            border: '1px solid #86efac',
                            padding: '0.28rem 0.75rem',
                            borderRadius: '6px',
                            fontSize: '0.76rem',
                            fontWeight: '800',
                          }}
                          title="Strict Chief Pharmacist forwarding dependency satisfied"
                        >
                          ✓ Forwarded by Chief Pharmacist ({activeTender.forwardedByPharmacistAt || 'Verified'})
                        </span>
                        {activeQuarter && (
                          <span
                            style={{
                              backgroundColor: '#ede9fe',
                              color: '#5b21b6',
                              border: '1px solid #c4b5fd',
                              padding: '0.28rem 0.75rem',
                              borderRadius: '6px',
                              fontSize: '0.76rem',
                              fontWeight: '800',
                            }}
                          >
                            {activeQuarter}: {activeQuarterDisplay}
                          </span>
                        )}
                        {activeTender.isLocked ? (
                          <span
                            style={{
                              backgroundColor: '#fef2f2',
                              color: '#b91c1c',
                              border: '1px solid #fecaca',
                              padding: '0.28rem 0.85rem',
                              borderRadius: '6px',
                              fontSize: '0.78rem',
                              fontWeight: '800',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <Lock size={14} /> LOCKED ({activeTender.lockedAt || 'Locked'})
                          </span>
                        ) : (
                          <span
                            style={{
                              backgroundColor: '#f0fdf4',
                              color: '#15803d',
                              border: '1px solid #bbf7d0',
                              padding: '0.28rem 0.85rem',
                              borderRadius: '6px',
                              fontSize: '0.78rem',
                              fontWeight: '800',
                            }}
                          >
                            ● Active / Editable
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {unforwardedCount > 0 && (
                          <span style={{ color: '#b45309', backgroundColor: '#fef3c7', padding: '2px 8px', borderRadius: '6px', border: '1px solid #fde68a', fontSize: '0.73rem' }}>
                            🔒 {unforwardedCount} Unforwarded WMO Requirement(s) Restricted
                          </span>
                        )}
                        <span>
                          Workflow Status: <strong style={{ color: '#0b3558' }}>{activeTender.status}</strong>
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
                        gap: '0.9rem',
                        alignItems: 'end',
                      }}
                    >
                      {/* 1. Select Tender File (Only Chief Pharmacist Forwarded Requirements) */}
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                          1. Select Forwarded Tender File
                        </label>
                        <select
                          value={activeTender.id}
                          onChange={(e) => setSelectedTenderId(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.55rem 0.75rem',
                            borderRadius: '8px',
                            border: '1px solid #94a3b8',
                            fontWeight: '800',
                            fontSize: '0.82rem',
                            backgroundColor: '#ffffff',
                            color: '#0f172a',
                          }}
                        >
                          {activeTendersList.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.tenderFileNo} – {t.title} [{t.status}]
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 1B. Quarter-Based Tender Period Selection List Box (Exact 4 Options, Month Names Only, No Year / No Date Ranges) */}
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#4c1d95', display: 'block', marginBottom: '4px' }}>
                          Tender Period (Quarter Selection) *
                        </label>
                        <select
                          disabled={activeTender.isLocked}
                          value={activeQuarter}
                          onChange={(e) => {
                            const selectedQ = e.target.value;
                            updateActiveTender((t) => {
                              const qQuotes = getQuarterQuotations(t, selectedQ);
                              const qDispatches = getQuarterDispatches(t, selectedQ);
                              return {
                                ...t,
                                quarterPeriod: selectedQ,
                                quotations: qQuotes,
                                companyDispatches: qDispatches,
                              };
                            });
                            fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}`, {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ quarterPeriod: selectedQ }),
                            }).catch(() => {});
                            if (selectedQ) {
                              showToast(`Selected ${selectedQ} (${getQuarterDisplayName(selectedQ)}). Displaying quotation records for ${selectedQ}.`);
                            }
                          }}
                          style={{
                            width: '100%',
                            padding: '0.55rem 0.75rem',
                            borderRadius: '8px',
                            border: '2px solid #6d28d9',
                            fontWeight: '800',
                            fontSize: '0.82rem',
                            backgroundColor: activeTender.isLocked ? '#f1f5f9' : '#f5f3ff',
                            color: '#4c1d95',
                          }}
                        >
                          <option value="">-- Select Quarter Period --</option>
                          {QUARTER_PERIOD_OPTIONS.map((opt) => (
                            <option key={opt.quarter} value={opt.quarter}>
                              {opt.slNo}. {opt.quarter} – {opt.displayName}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 2. Tender Period From (DD/MM/YYYY) */}
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                          2. Tender Period From <span style={{ color: '#64748b', fontWeight: '600' }}>(DD/MM/YYYY)</span>
                        </label>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <input
                            type="text"
                            disabled={activeTender.isLocked}
                            placeholder="DD/MM/YYYY"
                            value={activeTender.tenderPeriodFrom || ''}
                            onChange={(e) => updateActiveTender({ tenderPeriodFrom: e.target.value })}
                            style={{
                              flex: 1,
                              padding: '0.52rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              fontWeight: '700',
                              fontSize: '0.84rem',
                              backgroundColor: activeTender.isLocked ? '#f1f5f9' : '#ffffff',
                            }}
                          />
                          <input
                            type="date"
                            disabled={activeTender.isLocked}
                            value={toIsoDateFormat(activeTender.tenderPeriodFrom)}
                            onChange={(e) => {
                              if (e.target.value) {
                                updateActiveTender({ tenderPeriodFrom: toSlashFormat(e.target.value) });
                              }
                            }}
                            title="Pick date from calendar"
                            style={{
                              width: '38px',
                              height: '36px',
                              padding: '2px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                              backgroundColor: '#ffffff',
                            }}
                          />
                        </div>
                      </div>

                      {/* 3. Tender Period To (DD/MM/YYYY) */}
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                          3. Tender Period To <span style={{ color: '#64748b', fontWeight: '600' }}>(DD/MM/YYYY)</span>
                        </label>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <input
                            type="text"
                            disabled={activeTender.isLocked}
                            placeholder="DD/MM/YYYY"
                            value={activeTender.tenderPeriodTo || ''}
                            onChange={(e) => updateActiveTender({ tenderPeriodTo: e.target.value })}
                            style={{
                              flex: 1,
                              padding: '0.52rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              fontWeight: '700',
                              fontSize: '0.84rem',
                              backgroundColor: activeTender.isLocked ? '#f1f5f9' : '#ffffff',
                            }}
                          />
                          <input
                            type="date"
                            disabled={activeTender.isLocked}
                            value={toIsoDateFormat(activeTender.tenderPeriodTo)}
                            onChange={(e) => {
                              if (e.target.value) {
                                updateActiveTender({ tenderPeriodTo: toSlashFormat(e.target.value) });
                              }
                            }}
                            title="Pick date from calendar"
                            style={{
                              width: '38px',
                              height: '36px',
                              padding: '2px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                              backgroundColor: '#ffffff',
                            }}
                          />
                        </div>
                      </div>

                      {/* 4. Tender Opening Date (DD/MM/YYYY) */}
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#b91c1c', display: 'block', marginBottom: '4px' }}>
                          4. Tender Opening Date <span style={{ color: '#64748b', fontWeight: '600' }}>(DD/MM/YYYY)</span>
                        </label>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <input
                            type="text"
                            disabled={activeTender.isLocked}
                            placeholder="DD/MM/YYYY"
                            value={activeTender.tenderOpeningDate || ''}
                            onChange={(e) => updateActiveTender({ tenderOpeningDate: e.target.value })}
                            style={{
                              flex: 1,
                              padding: '0.52rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #fca5a5',
                              fontWeight: '800',
                              fontSize: '0.84rem',
                              color: '#991b1b',
                              backgroundColor: activeTender.isLocked ? '#f1f5f9' : '#fff1f2',
                            }}
                          />
                          <input
                            type="date"
                            disabled={activeTender.isLocked}
                            value={toIsoDateFormat(activeTender.tenderOpeningDate)}
                            onChange={(e) => {
                              if (e.target.value) {
                                updateActiveTender({ tenderOpeningDate: toSlashFormat(e.target.value) });
                              }
                            }}
                            title="Pick opening date from calendar"
                            style={{
                              width: '38px',
                              height: '36px',
                              padding: '2px',
                              borderRadius: '8px',
                              border: '1px solid #fca5a5',
                              cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                              backgroundColor: '#ffffff',
                            }}
                          />
                        </div>
                      </div>

                      {/* 5. Tender Opening Status (Not Opened / Opened / Closed) */}
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                          5. Tender Opening Status
                        </label>
                        <select
                          disabled={activeTender.isLocked}
                          value={activeTender.tenderOpeningStatus || 'Not Opened'}
                          onChange={(e) => {
                            const nextOpeningStatus = e.target.value;
                            updateActiveTender((t) => {
                              const qKey = t.quarterPeriod || 'Quarter 4';
                              const qQuotes = getQuarterQuotations(t, qKey).map((q) => {
                                const vEntry = readVaultEntry(t.id, qKey, q.companyId);
                                const isOtpVerified = q.otpVerificationStatus === 'Verified' || vEntry?.verified;
                                const canReveal = nextOpeningStatus === 'Opened' && isOtpVerified;
                                return {
                                  ...q,
                                  quotationRateVisibility: canReveal ? 'Available' : 'Locked',
                                  rates: canReveal ? (vEntry?.rates || q.rates || {}) : {},
                                };
                              });
                              return {
                                ...t,
                                tenderOpeningStatus: nextOpeningStatus,
                                quotations: qQuotes,
                                quotationsByQuarter: {
                                  ...(t.quotationsByQuarter || {}),
                                  [qKey]: qQuotes,
                                },
                              };
                            });
                            fetch(`/api/tenders/etender/requirements/${encodeURIComponent(activeTender.id)}`, {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ tenderOpeningStatus: nextOpeningStatus }),
                            }).catch(() => {});
                            showToast(`Tender Opening Status updated to "${nextOpeningStatus}".`);
                          }}
                          style={{
                            width: '100%',
                            padding: '0.54rem 0.7rem',
                            borderRadius: '8px',
                            border: '1.5px solid #0284c7',
                            fontWeight: '800',
                            fontSize: '0.82rem',
                            backgroundColor:
                              (activeTender.tenderOpeningStatus || 'Not Opened') === 'Opened'
                                ? '#dcfce7'
                                : (activeTender.tenderOpeningStatus || 'Not Opened') === 'Closed'
                                ? '#fee2e2'
                                : '#fef3c7',
                            color:
                              (activeTender.tenderOpeningStatus || 'Not Opened') === 'Opened'
                                ? '#166534'
                                : (activeTender.tenderOpeningStatus || 'Not Opened') === 'Closed'
                                ? '#991b1b'
                                : '#92400e',
                          }}
                        >
                          <option value="Not Opened">Not Opened (Rates Locked)</option>
                          <option value="Opened">Opened (Authorised for OTP Rate Disclosure)</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </div>
                    </div>

                    {/* ── WARD MEDICAL OFFICER ORIGINAL REQUIREMENT & CHIEF PHARMACIST RECOMMENDATION SUMMARY ── */}
                    <div
                      style={{
                        marginTop: '0.85rem',
                        backgroundColor: '#fffbeb',
                        border: '1px solid #fde68a',
                        borderRadius: '10px',
                        padding: '0.85rem 1rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.55rem' }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: '900', color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span>📋 Ward Medical Officer Requirement & Chief Pharmacist Verification</span>
                          <span style={{ backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #86efac', padding: '2px 8px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: '800' }}>
                            Original Ref No: {activeTender.originalRefNo || activeTender.tenderFileNo}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setTaShowWmoLetter(!taShowWmoLetter)}
                            style={{
                              backgroundColor: '#0b3558',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '5px 10px',
                              fontSize: '0.75rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                            }}
                          >
                            {taShowWmoLetter ? '▲ Hide Original Requirement Letter' : '▼ View Original Requirement Letter'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadLetter(activeTender)}
                            style={{
                              backgroundColor: '#1d4ed8',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '5px 10px',
                              fontSize: '0.75rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <Download size={13} /> Print / Download Original Letter
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem', fontSize: '0.79rem', color: '#1e293b' }}>
                        <div><strong>Requirement Date:</strong> {activeTender.requirementDate || toSlashFormat(activeTender.dateRequestWMO)}</div>
                        <div><strong>Ward Name:</strong> {activeTender.wardName || 'General Ward'}</div>
                        <div><strong>Doctor Name:</strong> {activeTender.doctorName || 'Medical Officer'}</div>
                        <div><strong>Category:</strong> {activeTender.category}</div>
                        <div><strong>Attached Documents:</strong> {activeTender.uploadedFileName || 'Official Requirement Letter Attached'}</div>
                      </div>

                      <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px dashed #fcd34d', fontSize: '0.8rem', color: '#78350f' }}>
                        <strong>Chief Pharmacist Recommendation Note (தலைமை மருந்தாளுநர் பரிந்துரைக் குறிப்பு):</strong>{' '}
                        <span style={{ fontWeight: '700', color: '#0f172a' }}>
                          {activeTender.pharmacistNote || activeTender.remarks || 'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது. உள்ளூர் கொள்முதல் மூலம் வாங்கப் பரிந்துரைக்கப்படுகிறது.'}
                        </span>
                      </div>

                      {taShowWmoLetter && (() => {
                        const wmoLetter = getOfficialLetterDetails(activeTender.category, activeTender.items);
                        return (
                          <div style={{ marginTop: '0.75rem', backgroundColor: '#ffffff', border: '1.5px solid #475569', borderRadius: '8px', padding: '1rem 1.25rem' }}>
                            <div style={{ textAlign: 'center', fontWeight: '800', fontSize: '0.88rem', color: '#0f172a', marginBottom: '0.35rem' }}>
                              {wmoLetter.badgeTitle} – அரசு மருத்துவமனை, விருத்தாசலம்
                            </div>
                            <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#b91c1c', textAlign: 'center', marginBottom: '0.5rem' }}>
                              {activeTender.originalRefNo || activeTender.tenderFileNo}
                            </div>
                            <div style={{ fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>
                              பொருள்: {wmoLetter.subject}
                            </div>
                            {wmoLetter.paragraphs.map((p, idx) => (
                              <p key={idx} style={{ fontSize: '0.79rem', margin: '0 0 0.4rem 0', lineHeight: 1.5, color: '#334155' }}>
                                {p}
                              </p>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                    {!dateValidation.valid && (
                      <div
                        style={{
                          marginTop: '0.75rem',
                          backgroundColor: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#b91c1c',
                          padding: '0.5rem 0.85rem',
                          borderRadius: '8px',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <AlertCircle size={16} />
                        <span>{dateValidation.error}</span>
                      </div>
                    )}

                    {/* ── SECTION 2: ACTION ROW (NO PRINT PDF BUTTON) ── */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        marginTop: '1rem',
                        paddingTop: '0.85rem',
                        borderTop: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                        <button
                          type="button"
                          disabled={activeTender.isLocked}
                          onClick={handleInitiateSendQuotationEmails}
                          style={{
                            backgroundColor: activeTender.isLocked ? '#94a3b8' : '#1d4ed8',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.58rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            boxShadow: '0 2px 5px rgba(29,78,216,0.25)',
                          }}
                        >
                          <Send size={15} /> Send Quotation Emails ({currentSelectedCompIds.length})
                        </button>

                        <button
                          type="button"
                          onClick={handleInitiateSendQuotationEmails}
                          style={{
                            backgroundColor: '#7c3aed',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.58rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            boxShadow: '0 2px 5px rgba(124,58,237,0.25)',
                          }}
                        >
                          <KeyRound size={15} /> Company OTP Verification & Proceed
                        </button>

                        <button
                          type="button"
                          disabled={activeTender.isLocked}
                          onClick={() => handleCalculateComparative(activeTender.id)}
                          style={{
                            backgroundColor: activeTender.isLocked ? '#94a3b8' : '#059669',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.58rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            boxShadow: '0 2px 5px rgba(5,150,105,0.25)',
                          }}
                        >
                          <BarChart3 size={15} /> Generate Comparative Statement
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                        <button
                          type="button"
                          disabled={activeTender.isLocked}
                          onClick={handleSaveTenderDetails}
                          style={{
                            backgroundColor: activeTender.isLocked ? '#cbd5e1' : '#0284c7',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.58rem 1.1rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                          }}
                        >
                          <Save size={15} /> Save
                        </button>

                        {!activeTender.isLocked ? (
                          <button
                            type="button"
                            onClick={() => setTaLockModalOpen(true)}
                            style={{
                              backgroundColor: '#d97706',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '0.58rem 1.1rem',
                              fontSize: '0.82rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                            }}
                          >
                            <Lock size={15} /> Save & Lock
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setTaUnlockModalOpen(true)}
                            style={{
                              backgroundColor: '#4f46e5',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '0.58rem 1.1rem',
                              fontSize: '0.82rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                            }}
                          >
                            <Unlock size={15} /> Authorised Unlock
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={activeTender.isLocked}
                          onClick={() => setTaDeleteModalOpen(true)}
                          style={{
                            backgroundColor: activeTender.isLocked ? '#cbd5e1' : '#dc2626',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.58rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                          }}
                        >
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* ── SECTION 3: COMPARATIVE STATEMENT WITH ITEM CHECKBOXES & STRICT RATE CONFIDENTIALITY ── */}
                  <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
                    <div
                      style={{
                        backgroundColor: '#0b3558',
                        color: '#ffffff',
                        padding: '0.7rem 1rem',
                        fontWeight: '800',
                        fontSize: '0.88rem',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <span>
                        Comparative Statement – {activeTender.tenderFileNo} ({activeTender.title})
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.77rem', flexWrap: 'wrap' }}>
                        <span style={{ backgroundColor: '#6d28d9', color: '#ffffff', padding: '3px 10px', borderRadius: '999px', fontWeight: '800' }}>
                          {activeQuarter ? `${activeQuarter}: ${activeQuarterDisplay}` : 'Quarter Not Selected'}
                        </span>
                        <span style={{ backgroundColor: 'rgba(255,255,255,0.15)', padding: '3px 10px', borderRadius: '999px' }}>
                          Selected Items: {selectedItems.length} / {activeTender.items.length}
                        </span>
                        <span>
                          Period: {activeTender.tenderPeriodFrom} – {activeTender.tenderPeriodTo}
                        </span>
                        <span style={{ color: '#fde047' }}>
                          Opening Date: {activeTender.tenderOpeningDate} ({activeTender.tenderOpeningStatus || 'Not Opened'})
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
                            {/* 8. Dynamic Company Quotation Columns */}
                            {dynamicCompanyColumns.map(({ company, quote }) => {
                              const isSubmitted = quote.quotationReceivedStatus === 'Received' || quote.isSubmitted;
                              const isOtpVerified = quote.otpVerificationStatus === 'Verified' || quote.participationStatus === 'OTP_VERIFIED';
                              const isRateAvailable =
                                openingEligible &&
                                isSubmitted &&
                                isOtpVerified &&
                                quote.quotationRateVisibility === 'Available';

                              return (
                                <th
                                  key={company.id}
                                  style={{
                                    padding: '8px',
                                    border: '1px solid #cbd5e1',
                                    backgroundColor: isRateAvailable ? '#eff6ff' : isSubmitted ? '#fffbeb' : '#f8fafc',
                                    minWidth: '115px',
                                  }}
                                >
                                  <div style={{ fontWeight: '800', color: '#0f172a' }}>{company.name}</div>
                                  <span
                                    style={{
                                      fontSize: '0.64rem',
                                      fontWeight: '700',
                                      color: isRateAvailable ? '#15803d' : isSubmitted ? '#b45309' : '#64748b',
                                    }}
                                  >
                                    {isRateAvailable
                                      ? '✓ OTP Verified (Available)'
                                      : isSubmitted
                                      ? '🔒 Received (Pending OTP)'
                                      : '⏳ Not Received'}
                                  </span>
                                </th>
                              );
                            })}
                            {/* 9. Lowest Rate (L1) */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dcfce7', color: '#166534', minWidth: '95px' }}>
                              Lowest Rate (L1)
                            </th>
                            {/* 10. Lowest Company */}
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dcfce7', color: '#166534', minWidth: '120px' }}>
                              Lowest Company
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeTender.items.map((item, idx) => {
                            const isChecked = currentSelectedItemIds.includes(item.id);
                            // Compute L1 dynamically for the active Quarter Period ONLY when opening conditions are met
                            let quarterItemMinRate = null;
                            let quarterItemWinners = [];
                            if (openingEligible && activeQuarter) {
                              dynamicCompanyColumns.forEach(({ company, quote }) => {
                                const isSub = quote.quotationReceivedStatus === 'Received' || quote.isSubmitted;
                                const isVer = quote.otpVerificationStatus === 'Verified' || quote.participationStatus === 'OTP_VERIFIED';
                                const isAvail = isSub && isVer && quote.quotationRateVisibility === 'Available';
                                if (isAvail) {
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
                                  <div style={{ fontWeight: '800', color: '#0f172a' }}>{item.itemName}</div>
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
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '600' }}>
                                  {item.unit}
                                </td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>
                                  {item.availableStock}
                                </td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '800', color: '#0f172a' }}>
                                  {item.requiredQty}
                                </td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700' }}>
                                  ₹{Number(item.tnmscRate || 0).toFixed(2)}
                                </td>
                                <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700', color: '#92400e', backgroundColor: '#fffbeb' }}>
                                  ₹{Number(item.oldRate ?? item.marketRate ?? 0).toFixed(2)}
                                </td>
                                {dynamicCompanyColumns.map(({ company, quote }) => {
                                  const isSubmitted = quote.quotationReceivedStatus === 'Received' || quote.isSubmitted;
                                  const isOtpVerified = quote.otpVerificationStatus === 'Verified' || quote.participationStatus === 'OTP_VERIFIED';
                                  const isRateDisclosed =
                                    openingEligible &&
                                    isSubmitted &&
                                    isOtpVerified &&
                                    quote.quotationRateVisibility === 'Available';
                                  const rawRate = isRateDisclosed ? quote.rates?.[item.id] : null;
                                  const hasValidNumber =
                                    rawRate !== undefined && rawRate !== null && String(rawRate).trim() !== '' && Number(rawRate) > 0;
                                  const isL1 =
                                    isRateDisclosed &&
                                    hasValidNumber &&
                                    quarterItemMinRate !== null &&
                                    Number(rawRate) === Number(quarterItemMinRate);

                                  return (
                                    <td
                                      key={company.id}
                                      style={{
                                        padding: '8px',
                                        border: '1px solid #cbd5e1',
                                        textAlign: 'right',
                                        fontWeight: isL1 ? '900' : '600',
                                        backgroundColor: isL1
                                          ? '#bbf7d0'
                                          : isSubmitted && !isRateDisclosed
                                          ? '#fffbeb'
                                          : '#ffffff',
                                        color: isL1 ? '#14532d' : '#0f172a',
                                      }}
                                    >
                                      {!isSubmitted ? (
                                        <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>— (Not Received)</span>
                                      ) : !isRateDisclosed ? (
                                        <div style={{ textAlign: 'center' }}>
                                          <span
                                            style={{
                                              display: 'inline-block',
                                              backgroundColor: '#fef2f2',
                                              color: '#b91c1c',
                                              border: '1px solid #fecaca',
                                              borderRadius: '4px',
                                              padding: '2px 6px',
                                              fontSize: '0.68rem',
                                              fontWeight: '800',
                                            }}
                                          >
                                            🔒 Locked
                                          </span>
                                          <div style={{ fontSize: '0.62rem', color: '#92400e', fontWeight: '700', marginTop: '2px' }}>
                                            Pending Verification
                                          </div>
                                        </div>
                                      ) : !hasValidNumber ? (
                                        <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>— (Not Quoted)</span>
                                      ) : (
                                        <div>
                                          <span>₹{Number(rawRate).toFixed(2)}</span>
                                          {isL1 && (
                                            <span
                                              style={{
                                                marginLeft: '4px',
                                                backgroundColor: '#15803d',
                                                color: '#fff',
                                                fontSize: '0.6rem',
                                                padding: '1px 4px',
                                                borderRadius: '3px',
                                              }}
                                            >
                                              L1
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                  );
                                })}
                                <td
                                  style={{
                                    padding: '8px',
                                    border: '1px solid #cbd5e1',
                                    textAlign: 'right',
                                    fontWeight: '900',
                                    backgroundColor: '#f0fdf4',
                                    color: '#15803d',
                                  }}
                                >
                                  {!openingEligible ? (
                                    <span style={{ fontSize: '0.7rem', color: '#b91c1c' }}>🔒 Locked</span>
                                  ) : quarterItemMinRate !== null && quarterItemMinRate > 0 ? (
                                    `₹${Number(quarterItemMinRate).toFixed(2)}`
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td
                                  style={{
                                    padding: '8px',
                                    border: '1px solid #cbd5e1',
                                    fontWeight: '800',
                                    backgroundColor: '#f0fdf4',
                                    color: '#166534',
                                  }}
                                >
                                  {!openingEligible
                                    ? 'Awaiting Opening'
                                    : quarterItemWinners.length > 1
                                    ? `TIE: ${quarterItemWinners.join(' & ')}`
                                    : quarterItemWinners[0] || 'Pending'}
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
                            const nextIdx = activeTender.items.length + 1;
                            const newItemObj = {
                              id: `ti-${Date.now()}`,
                              batchNo: `B-${activeTender.refCode || 126}-${String(nextIdx).padStart(2, '0')}`,
                              itemName: taNewItemName.trim(),
                              unit: taNewItemUnit.trim() || 'Nos',
                              availableStock: Number(taNewItemStock || 0),
                              requiredQty: Number(taNewItemQty || 1),
                              tnmscRate: Number(taNewItemRate || 0),
                              workDetails: taNewItemWorkDetails.trim() || 'As per specification',
                              lowestRate: null,
                              lowestCompany: null,
                              isTie: false,
                            };
                            updateActiveTender((t) => ({
                              ...t,
                              items: [...t.items, newItemObj],
                              selectedItemIds: [...(t.selectedItemIds || t.items.map((i) => i.id)), newItemObj.id],
                            }));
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

                  {/* ── SECTION 4: DYNAMIC COMPANY SELECTION AND EMAIL STATUS (UNLIMITED COMPANIES FROM MASTER) ── */}
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#f1f5f9',
                        padding: '0.75rem 1rem',
                        borderBottom: '1px solid #cbd5e1',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: '900', color: '#0f172a' }}>
                          Dynamic Company / Vendor Master Selection & Quotation Dispatch Status ({companies.length} Registered Companies)
                        </h3>
                        <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#475569' }}>
                          Select eligible companies for quotation dispatch. Click any company to preview its personalised official letter below.
                        </p>
                      </div>

                      {/* Company List Box (Quick Selector for Letter Recipient) */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#1e3a8a' }}>
                          Company List Box (Letter Recipient):
                        </label>
                        <select
                          value={previewCompany?.id || ''}
                          onChange={(e) => setTaPreviewCompanyId(e.target.value)}
                          style={{
                            padding: '0.45rem 0.75rem',
                            borderRadius: '8px',
                            border: '2px solid #1d4ed8',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            backgroundColor: '#eff6ff',
                            color: '#1e3a8a',
                          }}
                        >
                          {companies.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} – {c.email} ({c.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left', color: '#0f172a' }}>
                            <th style={{ padding: '8px 10px', borderBottom: '1px solid #cbd5e1', width: '75px', textAlign: 'center' }}>
                              <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', cursor: activeTender.isLocked ? 'not-allowed' : 'pointer' }}>
                                <input
                                  type="checkbox"
                                  disabled={activeTender.isLocked}
                                  checked={isAllCompaniesSelected}
                                  onChange={handleToggleAllCompaniesCheckbox}
                                  style={{ width: '15px', height: '15px' }}
                                />
                                <span style={{ fontSize: '0.65rem', fontWeight: '800' }}>Select All</span>
                              </label>
                            </th>
                            <th style={{ padding: '8px 10px', borderBottom: '1px solid #cbd5e1' }}>Company Name & Address</th>
                            <th style={{ padding: '8px 10px', borderBottom: '1px solid #cbd5e1' }}>Gmail ID</th>
                            <th style={{ padding: '8px 10px', borderBottom: '1px solid #cbd5e1' }}>GST No.</th>
                            <th style={{ padding: '8px 10px', borderBottom: '1px solid #cbd5e1' }}>Status</th>
                            <th style={{ padding: '8px 10px', borderBottom: '1px solid #cbd5e1' }}>Dispatch / Resend Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {companies.map((comp) => {
                            const isSelected = currentSelectedCompIds.includes(comp.id);
                            const dispatchRec = quarterDispatches?.[comp.id];
                            const quoteRec = (quarterQuotes || []).find((q) => q.companyId === comp.id);
                            const isSubmitted = quoteRec?.quotationReceivedStatus === 'Received' || quoteRec?.isSubmitted;
                            const isEmailSent = quoteRec?.emailDispatchStatus === 'Sent' || dispatchRec?.status === 'Sent' || isSubmitted;
                            const sentDateStr = quoteRec?.emailSentDate || dispatchRec?.sentDate || getBritishDateNow();

                            const currentStatus = activeTender.isLocked && dispatchRec
                              ? 'Locked'
                              : isSubmitted
                              ? 'Quotation Received'
                              : isEmailSent
                              ? 'Sent'
                              : dispatchRec?.status || 'Pending';

                            const isAlreadySent = ['Sent', 'Quotation Received', 'Locked'].includes(currentStatus);
                            const isPreviewActive = previewCompany?.id === comp.id;

                            const statusBadgeStyles = {
                              Pending: { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
                              Ready: { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' },
                              Sending: { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
                              Sent: { bg: '#dcfce7', color: '#166534', border: '#86efac' },
                              Failed: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
                              Opened: { bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
                              'Quotation Received': { bg: '#f3e8ff', color: '#6b21a8', border: '#d8b4fe' },
                              Locked: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
                            }[currentStatus] || { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' };

                            return (
                              <tr
                                key={comp.id}
                                style={{
                                  backgroundColor: isPreviewActive ? '#eff6ff' : isSelected ? '#ffffff' : '#f8fafc',
                                  borderBottom: '1px solid #e2e8f0',
                                }}
                              >
                                <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    disabled={activeTender.isLocked || comp.status !== 'Active'}
                                    checked={isSelected}
                                    onChange={() => handleToggleCompanyCheckbox(comp.id)}
                                    style={{ width: '15px', height: '15px', cursor: activeTender.isLocked ? 'not-allowed' : 'pointer' }}
                                  />
                                </td>
                                <td style={{ padding: '8px 10px' }}>
                                  <div style={{ fontWeight: '800', color: '#0f172a' }}>M/s. {comp.name}</div>
                                  <div style={{ fontSize: '0.72rem', color: '#475569' }}>
                                    {[comp.address, comp.cityStatePin].filter(Boolean).join(', ') || 'Registered Vendor'}
                                  </div>
                                </td>
                                <td style={{ padding: '8px 10px', fontWeight: '700', color: '#1d4ed8' }}>{comp.email}</td>
                                <td style={{ padding: '8px 10px', fontSize: '0.75rem', fontWeight: '700', color: '#334155' }}>
                                  {comp.gstin || '—'}
                                </td>
                                <td style={{ padding: '8px 10px' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      backgroundColor: statusBadgeStyles.bg,
                                      color: statusBadgeStyles.color,
                                      border: `1px solid ${statusBadgeStyles.border}`,
                                      padding: '2px 10px',
                                      borderRadius: '999px',
                                      fontSize: '0.72rem',
                                      fontWeight: '800',
                                    }}
                                  >
                                    {isEmailSent ? `Sent (${sentDateStr})` : currentStatus}
                                  </span>
                                  <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: '3px' }}>
                                    Quotation: <strong>{isSubmitted ? 'Received' : 'Not Received'}</strong> | OTP:{' '}
                                    <strong>{quoteRec?.otpVerificationStatus || 'Pending'}</strong>
                                  </div>
                                </td>
                                <td style={{ padding: '8px 10px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      onClick={() => setTaPreviewCompanyId(comp.id)}
                                      style={{
                                        backgroundColor: isPreviewActive ? '#1d4ed8' : '#ffffff',
                                        color: isPreviewActive ? '#ffffff' : '#1d4ed8',
                                        border: '1px solid #93c5fd',
                                        borderRadius: '6px',
                                        padding: '4px 9px',
                                        fontSize: '0.73rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {isPreviewActive ? '✓ Previewing Letter' : 'Preview Letter'}
                                    </button>

                                    <button
                                      type="button"
                                      disabled={activeTender.isLocked}
                                      onClick={() => handleSendSingleCompanyQuotationEmail(comp)}
                                      style={{
                                        backgroundColor: isEmailSent ? '#dcfce7' : '#1d4ed8',
                                        color: isEmailSent ? '#166534' : '#ffffff',
                                        border: isEmailSent ? '1px solid #86efac' : 'none',
                                        borderRadius: '6px',
                                        padding: '4px 9px',
                                        fontSize: '0.72rem',
                                        fontWeight: '800',
                                        cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                      }}
                                    >
                                      {isEmailSent ? `Sent (${sentDateStr})` : 'Send'}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => setTaEmailConfirmModalOpen(true)}
                                      style={{
                                        backgroundColor: '#f5f3ff',
                                        color: '#6d28d9',
                                        border: '1px solid #c4b5fd',
                                        borderRadius: '6px',
                                        padding: '4px 8px',
                                        fontSize: '0.72rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      Enter OTP / Proceed
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* ── SECTION 5: THREE LETTER TEMPLATES + TENDER OPENING LETTER & DOWNLOAD ROW (PDF, IMAGE, EXCEL) ── */}
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      padding: '1.25rem',
                    }}
                  >
                    {/* Top Bar: 3 Quotation Letter Templates + Tender Opening Letter & Download Row */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1rem',
                        paddingBottom: '1rem',
                        marginBottom: '1rem',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      {/* Letter Type Selector Buttons */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        {[
                          { id: 'MEDICINE', label: 'Letter 1: Medicine Procurement', color: '#1d4ed8', bg: '#eff6ff' },
                          { id: 'MEDICAL_EQUIPMENT', label: 'Letter 2: Medical Equipment Supply', color: '#15803d', bg: '#f0fdf4' },
                          { id: 'REPAIR_RECTIFICATION', label: 'Letter 3: Repair & Rectification', color: '#c2410c', bg: '#fff7ed' },
                          { id: 'TENDER_OPENING', label: 'Tender Opening Letter', color: '#0b3558', bg: '#f1f5f9' },
                        ].map((tpl) => {
                          const isCurrent = (activeTender.letterTemplateType || 'MEDICINE') === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => updateActiveTender({ letterTemplateType: tpl.id })}
                              style={{
                                backgroundColor: isCurrent ? tpl.color : tpl.bg,
                                color: isCurrent ? '#ffffff' : tpl.color,
                                border: `1.5px solid ${tpl.color}`,
                                borderRadius: '8px',
                                padding: '0.5rem 0.9rem',
                                fontSize: '0.79rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                              }}
                            >
                              {tpl.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* DOWNLOAD ROW: Download PDF, Download Image, Download Excel */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                        <button
                          type="button"
                          disabled={taDownloadingPdf || !letterData.isValidSelection}
                          onClick={handleDownloadLetterPdf}
                          style={{
                            backgroundColor: !letterData.isValidSelection ? '#94a3b8' : '#1e3a8a',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.55rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: !letterData.isValidSelection ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            boxShadow: '0 2px 5px rgba(30,58,138,0.25)',
                          }}
                        >
                          <Download size={15} /> {taDownloadingPdf ? 'Generating PDF...' : 'Download PDF'}
                        </button>

                        <button
                          type="button"
                          disabled={taDownloadingImg || !letterData.isValidSelection}
                          onClick={handleDownloadLetterImage}
                          style={{
                            backgroundColor: !letterData.isValidSelection ? '#94a3b8' : '#7c3aed',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.55rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: !letterData.isValidSelection ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            boxShadow: '0 2px 5px rgba(124,58,237,0.25)',
                          }}
                        >
                          <ImageIcon size={15} /> {taDownloadingImg ? 'Generating Image...' : 'Download Image'}
                        </button>

                        <button
                          type="button"
                          onClick={handleDownloadSelectedItemsExcel}
                          style={{
                            backgroundColor: '#15803d',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.55rem 1.05rem',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            boxShadow: '0 2px 5px rgba(21,128,61,0.25)',
                          }}
                        >
                          <FileSpreadsheet size={15} /> Download Excel
                        </button>
                      </div>
                    </div>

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

                        {/* 7. Bordered Quotation Validity Period Section (DD-MM-YYYY) */}
                        <div
                          style={{
                            backgroundColor: letterData.subBoxBg,
                            border: `1.5px solid ${letterData.subBoxBorder}`,
                            borderRadius: '6px',
                            padding: '0.5rem 0.9rem',
                            marginBottom: '0.9rem',
                            textAlign: 'center',
                            fontWeight: '800',
                            fontSize: '0.9rem',
                            color: '#0b3558',
                          }}
                        >
                          Quotation Period: From {letterData.periodFrom} to {letterData.periodTo}
                          {letterData.templateType === 'TENDER_OPENING' && (
                            <span style={{ marginLeft: '1.25rem', color: '#b91c1c' }}>
                              | Tender Opening Date: {letterData.openingDate}
                            </span>
                          )}
                        </div>

                        {/* 8. Selected Items Table (Strictly 4 Columns: Sl. No. | Name of the Items | Unit | Required Quantity or Work Details) */}
                        <table
                          style={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            fontSize: '0.86rem',
                            marginBottom: '1rem',
                          }}
                        >
                          <thead>
                            <tr style={{ backgroundColor: '#dbeafe', color: '#0b3558' }}>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 8px', width: '60px', textAlign: 'center' }}>
                                Sl. No.
                              </th>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 10px', textAlign: 'left' }}>
                                Name of the Items
                              </th>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 8px', width: '90px', textAlign: 'center' }}>
                                {letterData.tableThirdColHeader}
                              </th>
                              <th style={{ border: '1px solid #1e3a8a', padding: '6px 10px', width: '165px', textAlign: 'center' }}>
                                {letterData.tableFourthColHeader}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {letterData.selectedItems.map((it, sIdx) => (
                              <tr key={it.id}>
                                <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center', fontWeight: '700' }}>
                                  {sIdx + 1}
                                </td>
                                <td style={{ border: '1px solid #475569', padding: '6px 10px', fontWeight: '700' }}>
                                  {it.itemName}
                                </td>
                                <td style={{ border: '1px solid #475569', padding: '6px 8px', textAlign: 'center' }}>
                                  {it.unit}
                                </td>
                                <td style={{ border: '1px solid #475569', padding: '6px 10px', textAlign: 'center', fontWeight: '700' }}>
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
                          maxWidth: '1220px',
                          width: '100%',
                          maxHeight: '90vh',
                          overflowY: 'auto',
                          padding: '1.35rem 1.5rem',
                          boxShadow: '0 18px 42px rgba(0,0,0,0.32)',
                          border: '2px solid #1e3a8a',
                        }}
                      >
                        {/* Modal Top Header */}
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
                                Send Quotation Emails – Company-Wise Display, OTP Verification & Rate Disclosure
                              </h3>
                              <span
                                style={{
                                  backgroundColor: '#6d28d9',
                                  color: '#ffffff',
                                  padding: '3px 10px',
                                  borderRadius: '999px',
                                  fontSize: '0.75rem',
                                  fontWeight: '800',
                                }}
                              >
                                {activeQuarter ? `${activeQuarter} – ${activeQuarterDisplay}` : 'Select Quarter Period'}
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
                                {activeTender.tenderPeriodFrom} – {activeTender.tenderPeriodTo}
                              </strong>{' '}
                              | Scheduled Opening Date: <strong>{activeTender.tenderOpeningDate}</strong>
                            </p>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                            {/* Quick Quarter Switcher */}
                            <select
                              value={activeQuarter}
                              onChange={(e) => {
                                const selectedQ = e.target.value;
                                updateActiveTender((t) => ({
                                  ...t,
                                  quarterPeriod: selectedQ,
                                  quotations: getQuarterQuotations(t, selectedQ),
                                  companyDispatches: getQuarterDispatches(t, selectedQ),
                                }));
                              }}
                              style={{
                                padding: '0.42rem 0.65rem',
                                borderRadius: '8px',
                                border: '1.5px solid #6d28d9',
                                backgroundColor: '#f5f3ff',
                                color: '#4c1d95',
                                fontWeight: '800',
                                fontSize: '0.76rem',
                              }}
                            >
                              {QUARTER_PERIOD_OPTIONS.map((opt) => (
                                <option key={opt.quarter} value={opt.quarter}>
                                  {opt.slNo}. {opt.quarter} – {opt.displayName}
                                </option>
                              ))}
                            </select>

                            {/* Quick Tender Opening Status Control */}
                            <select
                              value={activeTender.tenderOpeningStatus || 'Not Opened'}
                              onChange={(e) => {
                                const nextOpeningStatus = e.target.value;
                                updateActiveTender((t) => {
                                  const qKey = t.quarterPeriod || 'Quarter 4';
                                  const qQuotes = getQuarterQuotations(t, qKey).map((q) => {
                                    const vEntry = readVaultEntry(t.id, qKey, q.companyId);
                                    const isOtpVerified = q.otpVerificationStatus === 'Verified' || vEntry?.verified;
                                    const canReveal = nextOpeningStatus === 'Opened' && isOtpVerified;
                                    return {
                                      ...q,
                                      quotationRateVisibility: canReveal ? 'Available' : 'Locked',
                                      rates: canReveal ? (vEntry?.rates || q.rates || {}) : {},
                                    };
                                  });
                                  return {
                                    ...t,
                                    tenderOpeningStatus: nextOpeningStatus,
                                    quotations: qQuotes,
                                    quotationsByQuarter: {
                                      ...(t.quotationsByQuarter || {}),
                                      [qKey]: qQuotes,
                                    },
                                  };
                                });
                                showToast(`Tender Opening Status updated to "${nextOpeningStatus}".`);
                              }}
                              style={{
                                padding: '0.42rem 0.65rem',
                                borderRadius: '8px',
                                border: '1.5px solid #0284c7',
                                fontWeight: '800',
                                fontSize: '0.76rem',
                                backgroundColor:
                                  (activeTender.tenderOpeningStatus || 'Not Opened') === 'Opened' ? '#dcfce7' : '#fef3c7',
                                color:
                                  (activeTender.tenderOpeningStatus || 'Not Opened') === 'Opened' ? '#166534' : '#92400e',
                              }}
                            >
                              <option value="Not Opened">Opening Status: Not Opened</option>
                              <option value="Opened">Opening Status: Opened</option>
                              <option value="Closed">Opening Status: Closed</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => {
                                setTaEmailConfirmModalOpen(false);
                                setTaOtpModalOpen(false);
                                setActiveView('VENDOR_PORTAL');
                              }}
                              style={{
                                padding: '0.42rem 0.75rem',
                                borderRadius: '8px',
                                border: '1px solid #db2777',
                                backgroundColor: '#fdf2f8',
                                color: '#be185d',
                                fontWeight: '800',
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                              }}
                            >
                              ↗ Open Vendor Portal (View Company OTP Inbox)
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setTaEmailConfirmModalOpen(false);
                                setTaOtpModalOpen(false);
                              }}
                              style={{
                                padding: '0.42rem 0.8rem',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#f8fafc',
                                color: '#0f172a',
                                fontWeight: '800',
                                fontSize: '0.78rem',
                                cursor: 'pointer',
                              }}
                            >
                              ✕ Close
                            </button>
                          </div>
                        </div>

                        {/* Confidentiality Security Banner */}
                        <div
                          style={{
                            backgroundColor: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            borderRadius: '8px',
                            padding: '0.6rem 0.9rem',
                            marginBottom: '0.9rem',
                            fontSize: '0.77rem',
                            color: '#1e3a8a',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                          }}
                        >
                          <div>
                            <strong>🔒 Quotation Rate Confidentiality Rule:</strong> Each company has its own{' '}
                            <strong>Send</strong> button. Submitted quotation rates remain strictly{' '}
                            <strong>Locked</strong> in the encrypted vault until the company-specific OTP is entered and{' '}
                            <strong>Proceed</strong> is verified under authorised Tender Opening conditions.{' '}
                            <strong>Resend OTP</strong> always retains and resends the <strong>exact same OTP</strong>.
                          </div>
                          <span
                            style={{
                              fontWeight: '800',
                              color: openingEligible ? '#15803d' : '#b91c1c',
                              backgroundColor: openingEligible ? '#dcfce7' : '#fef2f2',
                              padding: '3px 9px',
                              borderRadius: '6px',
                              border: `1px solid ${openingEligible ? '#86efac' : '#fecaca'}`,
                            }}
                          >
                            Tender Opening Status: {activeTender.tenderOpeningStatus || 'Not Opened'} (
                            {openingEligible ? 'Eligible for Rate Disclosure' : 'Rates Locked Prior to Opening'})
                          </span>
                        </div>

                        {/* Section 3 Required Company-Wise Table */}
                        <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#0b3558', color: '#ffffff', textAlign: 'left' }}>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', width: '55px', textAlign: 'center' }}>
                                  Sl. No.
                                </th>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '175px' }}>
                                  Company Name
                                </th>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '185px' }}>
                                  Email ID
                                </th>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '195px' }}>
                                  <div>Send -பட்டன்</div>
                                  <div style={{ fontSize: '0.68rem', color: '#bae6fd', fontWeight: '700' }}>
                                    &quot;Sent&quot; with date dd-mm-yyyy / Received Status
                                  </div>
                                </th>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '155px' }}>
                                  Quotation Received Status
                                </th>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '235px' }}>
                                  One-Time Password
                                </th>
                                <th style={{ padding: '9px 10px', border: '1px solid #1e3a8a', minWidth: '130px', textAlign: 'center' }}>
                                  Action
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {companies
                                .filter((c) => c.status === 'Active' && currentSelectedCompIds.includes(c.id))
                                .map((comp, idx) => {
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
                                      {/* 1. Sl. No. */}
                                      <td
                                        style={{
                                          padding: '9px 10px',
                                          border: '1px solid #cbd5e1',
                                          textAlign: 'center',
                                          fontWeight: '800',
                                        }}
                                      >
                                        {idx + 1}
                                      </td>

                                      {/* 2. Company Name */}
                                      <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                                        <div style={{ fontWeight: '800', color: '#0f172a' }}>{comp.name}</div>
                                        <div style={{ fontSize: '0.69rem', color: '#64748b' }}>
                                          ID: {comp.id} | {activeQuarter || 'Quarter 4'}
                                        </div>
                                      </td>

                                      {/* 3. Email ID */}
                                      <td
                                        style={{
                                          padding: '9px 10px',
                                          border: '1px solid #cbd5e1',
                                          fontWeight: '700',
                                          color: '#1d4ed8',
                                        }}
                                      >
                                        <div>{comp.email}</div>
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

                                      {/* 4. Send -பட்டன் / "Sent" with date dd-mm-yyyy / Received Status */}
                                      <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                            <button
                                              type="button"
                                              disabled={activeTender.isLocked}
                                              onClick={() => handleSendSingleCompanyQuotationEmail(comp)}
                                              style={{
                                                backgroundColor:
                                                  emailDispatchStatus === 'Sent' ? '#15803d' : '#1d4ed8',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '6px',
                                                padding: '5px 11px',
                                                fontSize: '0.75rem',
                                                fontWeight: '800',
                                                cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                              }}
                                            >
                                              <Send size={12} />{' '}
                                              {emailDispatchStatus === 'Sent' ? 'Send Again' : 'Send'}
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
                                            Dispatch Status: <strong>{emailDispatchStatus}</strong> | Received Status:{' '}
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

                                      {/* 5. Quotation Received Status */}
                                      <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                                        <span
                                          style={{
                                            display: 'inline-block',
                                            backgroundColor: isSubmitted ? '#dcfce7' : '#fef2f2',
                                            color: isSubmitted ? '#166534' : '#b91c1c',
                                            border: `1px solid ${isSubmitted ? '#86efac' : '#fecaca'}`,
                                            borderRadius: '999px',
                                            padding: '3px 10px',
                                            fontSize: '0.74rem',
                                            fontWeight: '800',
                                          }}
                                        >
                                          {quotationReceivedStatus}
                                        </span>
                                        <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: '4px' }}>
                                          OTP Dispatch: <strong>{otpDispatchStatus}</strong>
                                        </div>
                                        <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: '2px' }}>
                                          Rate Visibility:{' '}
                                          <strong
                                            style={{
                                              color:
                                                quotationRateVisibility === 'Available' ? '#15803d' : '#b91c1c',
                                            }}
                                          >
                                            {quotationRateVisibility === 'Available' ? '🔓 Available' : '🔒 Locked'}
                                          </strong>
                                        </div>
                                      </td>

                                      {/* 6. One-Time Password (Enter OTP + Same-OTP Resend OTP) */}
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

                                      {/* 7. Action (Proceed) */}
                                      <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                                        <button
                                          type="button"
                                          disabled={!isSubmitted || activeTender.isLocked}
                                          onClick={() => handleVerifyCompanyOtpAndProceed(comp)}
                                          style={{
                                            backgroundColor: isRateAvailable
                                              ? '#15803d'
                                              : !isSubmitted
                                              ? '#cbd5e1'
                                              : '#7c3aed',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '8px',
                                            padding: '6px 14px',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            cursor: !isSubmitted || activeTender.isLocked ? 'not-allowed' : 'pointer',
                                            width: '100%',
                                          }}
                                        >
                                          {isRateAvailable ? '✓ Verified' : 'Proceed'}
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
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
                            Need to send quotation invitations to all selected companies at once? Use individual{' '}
                            <strong>Send</strong> buttons per company above, or click bulk send on the right.
                          </div>
                          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              disabled={activeTender.isLocked}
                              onClick={handleConfirmSendQuotationEmails}
                              style={{
                                padding: '0.5rem 1rem',
                                borderRadius: '8px',
                                border: '1px solid #1d4ed8',
                                backgroundColor: '#eff6ff',
                                color: '#1d4ed8',
                                fontWeight: '800',
                                fontSize: '0.78rem',
                                cursor: activeTender.isLocked ? 'not-allowed' : 'pointer',
                              }}
                            >
                              Send to All Selected Companies ({currentSelectedCompIds.length})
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
                              Done & Return to Comparative Statement
                            </button>
                          </div>
                        </div>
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
              );
            })()}

            {/* 4B. CHIEF PHARMACIST DASHBOARD (STAGE 2: WARD MEDICAL OFFICER -> CHIEF PHARMACIST -> TENDER ASSISTANT) */}
            {activeView === 'PHARMACIST' && activeTender && (() => {
              const wmoLetter = getOfficialLetterDetails(activeTender.category, activeTender.items);
              const refNumberDisplay = activeTender.originalRefNo || activeTender.tenderFileNo;
              const reqDateDisplay = activeTender.requirementDate || toSlashFormat(activeTender.dateRequestWMO);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* 1. Requirement Selector & Status Header */}
                  <div
                    style={{
                      backgroundColor: '#fffbeb',
                      border: '1.5px solid #fde68a',
                      borderRadius: '12px',
                      padding: '1rem 1.25rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '280px' }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: '800', color: '#92400e', display: 'block', marginBottom: '4px' }}>
                        Select Requirement Forwarded by Ward Medical Officer:
                      </label>
                      <select
                        value={activeTender.id}
                        onChange={(e) => setSelectedTenderId(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.55rem 0.85rem',
                          borderRadius: '8px',
                          border: '1.5px solid #f59e0b',
                          fontWeight: '800',
                          fontSize: '0.86rem',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                        }}
                      >
                        {activeTendersList.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.originalRefNo || t.tenderFileNo} – {t.wardName || 'Ward'} ({t.category}) [{t.status}]
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          backgroundColor: '#dcfce7',
                          border: '1.5px solid #16a34a',
                          color: '#166534',
                          padding: '0.4rem 0.9rem',
                          borderRadius: '8px',
                          fontSize: '0.82rem',
                          fontWeight: '800',
                        }}
                      >
                        ✓ {refNumberDisplay}
                      </span>
                      <span
                        style={{
                          backgroundColor: activeTender.status === 'QUOTATION_CALL' ? '#dbeafe' : '#fef3c7',
                          border: '1px solid #93c5fd',
                          color: activeTender.status === 'QUOTATION_CALL' ? '#1e40af' : '#92400e',
                          padding: '0.4rem 0.85rem',
                          borderRadius: '8px',
                          fontSize: '0.78rem',
                          fontWeight: '800',
                        }}
                      >
                        Status: {activeTender.status === 'PENDING_PHARMACIST' ? 'Pending Chief Pharmacist Verification' : activeTender.status === 'QUOTATION_CALL' ? 'Forwarded to Tender Assistant' : activeTender.status}
                      </span>
                    </div>
                  </div>

                  {/* 2. Exact Ward Medical Officer Requirement Details (Preserved Unchanged) */}
                  <div
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      padding: '1.15rem 1.25rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        borderBottom: '1px solid #e2e8f0',
                        paddingBottom: '0.75rem',
                        marginBottom: '0.9rem',
                      }}
                    >
                      <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: '900', color: '#0b3558' }}>
                        Ward Medical Officer Requirement Details (வார்டு மருத்துவ அலுவலர் பதிவு செய்த விவரங்கள்)
                      </h3>
                      <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setPharmacistShowLetter(!pharmacistShowLetter)}
                          style={{
                            backgroundColor: '#0b3558',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.48rem 0.95rem',
                            fontSize: '0.8rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                          }}
                        >
                          {pharmacistShowLetter ? '▲ Hide Original Requirement Letter' : '▼ View Original Requirement Letter'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadLetter(activeTender)}
                          style={{
                            backgroundColor: '#1d4ed8',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.48rem 0.95rem',
                            fontSize: '0.8rem',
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
                    </div>

                    {/* Metadata Grid: Reference Number, Requirement Date, Ward Name, Doctor Name, Category, Attached Documents */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                        gap: '0.85rem',
                        marginBottom: '1rem',
                      }}
                    >
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748b' }}>Reference Number</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: '900', color: '#166534', marginTop: '2px' }}>{refNumberDisplay}</div>
                      </div>
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748b' }}>Requirement Date</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginTop: '2px' }}>{reqDateDisplay}</div>
                      </div>
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748b' }}>Ward Name</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginTop: '2px' }}>{activeTender.wardName || 'General Ward'}</div>
                      </div>
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748b' }}>Doctor Name</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', marginTop: '2px' }}>{activeTender.doctorName || 'Medical Officer'}</div>
                      </div>
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748b' }}>Category</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1d4ed8', marginTop: '2px' }}>{activeTender.category}</div>
                      </div>
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748b' }}>இணைக்கப்பட்ட ஆவணங்கள் (Attached Documents)</div>
                        <div style={{ fontSize: '0.83rem', fontWeight: '800', color: '#b91c1c', marginTop: '2px' }}>
                          {activeTender.uploadedFileName ? `📎 ${activeTender.uploadedFileName}` : '📎 Official Requirement Letter Attached'}
                        </div>
                      </div>
                    </div>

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
                            {wmoLetter.badgeTitle}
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
                      <span>💊 Chief Pharmacist Work: Fill TNMSC Rate (₹) and Old Rate (₹) (பழைய கொள்முதல் விலை) & Verify Stock</span>
                      <span style={{ backgroundColor: '#ffffff', padding: '3px 10px', borderRadius: '6px', border: '1px solid #fcd34d', color: '#b45309', fontSize: '0.78rem' }}>
                        Mandatory before forwarding to Tender Assistant
                      </span>
                    </div>

                    {/* Requirement Items Table (Batch Number, Item Name, Unit, Available Stock, Required Quantity, TNMSC Rate, Old Rate) */}
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', backgroundColor: '#ffffff' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left' }}>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '55px', textAlign: 'center' }}>Sl. No.</th>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '125px', textAlign: 'center', color: '#b91c1c' }}>Batch Number</th>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '85px', textAlign: 'center' }}>Unit</th>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px', textAlign: 'right' }}>Available Stock</th>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px', textAlign: 'right' }}>Required Quantity</th>
                            <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '155px', textAlign: 'right', backgroundColor: '#dbeafe', color: '#1e3a8a' }}>
                              TNMSC Rate (₹) *<br />
                              <span style={{ fontSize: '0.68rem', fontWeight: '700' }}>(Chief Pharmacist Fill)</span>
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
                              <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', fontWeight: '700', color: '#0f172a' }}>
                                {item.itemName}
                              </td>
                              <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '600' }}>
                                {item.unit}
                              </td>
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
                  </div>

                  {/* 3. Chief Pharmacist Verification & Recommendation Note + Save & Forward to Tender Assistant */}
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #f59e0b',
                      borderRadius: '12px',
                      padding: '1.15rem 1.25rem',
                      boxShadow: '0 2px 8px rgba(245, 158, 11, 0.08)',
                    }}
                  >
                    <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: '900', color: '#92400e', marginBottom: '0.5rem' }}>
                      Chief Pharmacist Verification & Recommendation Note (தலைமை மருந்தாளுநர் சரிபார்ப்பு மற்றும் பரிந்துரைக் குறிப்பு):
                    </label>
                    <textarea
                      rows={3}
                      placeholder="மருந்தக இருப்பு சரிபார்க்கப்பட்டது. உள்ளூர் கொள்முதல் (Local Purchase / E-Tender) மூலம் வாங்கப் பரிந்துரைக்கப்படுகிறது..."
                      value={activeTender.pharmacistNote ?? activeTender.remarks ?? ''}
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
                      }}
                    />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const note =
                            activeTender.pharmacistNote ||
                            activeTender.remarks ||
                            'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது.';
                          updateActiveTender({ pharmacistNote: note, remarks: note });
                          showToast(`✓ Chief Pharmacist verification & recommendation note saved for ${refNumberDisplay}`);
                        }}
                        style={{
                          backgroundColor: '#15803d',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.6rem 1.6rem',
                          fontSize: '0.88rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          boxShadow: '0 2px 6px rgba(21, 128, 61, 0.3)',
                        }}
                      >
                        Save
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const note =
                            activeTender.pharmacistNote ||
                            activeTender.remarks ||
                            'மருந்தக இருப்பு மற்றும் TNMSC விலை சரிபார்க்கப்பட்டது. உள்ளூர் கொள்முதல் மூலம் வாங்கப் பரிந்துரைக்கப்படுகிறது.';
                          updateTenderStatus(
                            activeTender.id,
                            'QUOTATION_CALL',
                            note,
                            'PHARMACIST_FORWARD_TO_TENDER_ASST'
                          );
                        }}
                        style={{
                          backgroundColor: '#d97706',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.6rem 1.6rem',
                          fontSize: '0.88rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          boxShadow: '0 2px 6px rgba(217, 119, 6, 0.35)',
                        }}
                      >
                        ✓ Forward to Tender Assistant <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 5. SHARED TENDER WORKFLOW & COMPARATIVE STATEMENT TABLE FOR SUPERINTENDENT, JAO & HIGHER OFFICIAL */}
            {['SUPERINTENDENT', 'JAO', 'HIGHER_OFFICIAL'].includes(activeView) && activeTender && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Tender Selector & Action Bar */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#475569', display: 'block' }}>Select Tender File:</label>
                    <select
                      value={activeTender.id}
                      onChange={(e) => setSelectedTenderId(e.target.value)}
                      style={{ padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '800', fontSize: '0.88rem' }}
                    >
                      {activeTendersList.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.tenderFileNo} – {t.title} [{t.status}]
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Role-Specific Action Buttons */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {activeView === 'SUPERINTENDENT' && (
                      <button
                        onClick={() => updateTenderStatus(activeTender.id, 'PENDING_JAO', 'Comparative statement verified by Superintendent')}
                        style={{ backgroundColor: '#be123c', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.1rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        ✓ Verify Comparative Statement & Forward to JAO
                      </button>
                    )}

                    {(activeView === 'JAO' || activeView === 'HIGHER_OFFICIAL') && (
                      <>
                        <button
                          onClick={() => updateTenderStatus(activeTender.id, 'PO_GENERATED', 'Final Approval & Purchase Order Issued by JAO', 'TENDER_APPROVED')}
                          style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.1rem', fontWeight: '800', cursor: 'pointer' }}
                        >
                          ✓ Grant Final Approval & Generate Purchase Order
                        </button>
                        <button
                          onClick={() => updateTenderStatus(activeTender.id, 'COMPLETED', 'Goods received and Tender Closed')}
                          style={{ backgroundColor: '#0d9488', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '800', cursor: 'pointer' }}
                        >
                          ✓ Complete & Close File
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => window.print()}
                      style={{ backgroundColor: '#0b3558', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Printer size={15} /> Print PDF
                    </button>
                  </div>
                </div>

                {/* Comparative Statement Table (7 Companies + Lowest L1 Auto-calculation) */}
                <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '12px' }}>
                  <div style={{ backgroundColor: '#0b3558', color: '#fff', padding: '0.65rem 1rem', fontWeight: '800', fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Comparative Statement – {activeTender.tenderFileNo} ({activeTender.title})</span>
                    <span>Status: {activeTender.status}</span>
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
                        {activeTender.quotations.map((q) => {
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
                      {activeTender.items.map((item, idx) => (
                        <tr key={item.id}>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{idx + 1}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{item.itemName}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{item.unit}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>{item.availableStock}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700' }}>{item.requiredQty}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>₹{item.tnmscRate}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: '700', color: '#92400e', backgroundColor: '#fffbeb' }}>₹{item.oldRate ?? item.marketRate ?? 0}</td>
                          {activeTender.quotations.map((q) => {
                            const isVerified =
                              (q.otpVerificationStatus === 'Verified' || q.participationStatus === 'OTP_VERIFIED') &&
                              q.quotationRateVisibility === 'Available';
                            const rate = isVerified ? q.rates?.[item.id] : null;
                            const isL1 = isVerified && rate && Number(rate) === Number(item.lowestRate);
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
                            {item.lowestRate ? `₹${item.lowestRate}` : '—'}
                          </td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontWeight: '800', backgroundColor: '#f0fdf4', color: '#166534' }}>
                            {item.lowestCompany || 'Pending'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Purchase Order Preview if Generated */}
                {activeTender.purchaseOrder && (
                  <div style={{ border: '2px solid #15803d', borderRadius: '12px', padding: '1.25rem', backgroundColor: '#f0fdf4' }}>
                    <h3 style={{ margin: '0 0 0.5rem', color: '#166534' }}>
                      ✓ Official {activeTender.purchaseOrder.orderType}: {activeTender.purchaseOrder.poNumber}
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#1e293b' }}>
                      Awarded L1 Supplier: <strong>{activeTender.purchaseOrder.awardedCompany}</strong> | Issue Date: {activeTender.purchaseOrder.issuedAt}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
