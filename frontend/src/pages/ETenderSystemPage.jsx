import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Printer,
  Download,
  Database,
  RefreshCw,
  Trash2,
  Edit3,
  AlertCircle,
  Trophy,
  X
} from 'lucide-react';

// Initial 8 Companies matching Image 2
const INITIAL_COMPANIES = [
  {
    id: 'comp-1',
    code: 'COMPANY_1',
    name: 'Company 1',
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

const INITIAL_TENDERS = [
  {
    id: 'tnd-1',
    tenderFileNo: 'GHVDM/TND/2026/001',
    title: 'Emergency Medicines & Dialysis Consumables',
    category: 'Medicine',
    status: 'PENDING_SUPERINTENDENT',
    createdAt: '2026-10-18T10:00:00Z',
    dateRequestWMO: '2026-10-18T10:00:00Z',
    dateRequestCMO: '2026-10-18T12:30:00Z',
    dateRequestPharmacist: '2026-10-18T15:00:00Z',
    dateQuotationCall: '2026-10-19T09:30:00Z',
    tenderOpeningDate: '2026-10-20T11:00:00Z',
    dateSuperintendent: null,
    dateTenderApproved: null,
    remarks: 'Stock & TNMSC benchmark rates verified',
    items: [
      {
        id: 'ti-1',
        itemName: 'Paracetamol Tablets IP 500mg (10x10)',
        unit: 'Box',
        availableStock: 120,
        requiredQty: 500,
        tnmscRate: 18.5,
        marketRate: 24.0,
        lowestRate: 19.2,
        lowestCompany: 'Company 2',
        isTie: false,
      },
      {
        id: 'ti-2',
        itemName: 'Disposable Syringe with Needle 5ml',
        unit: 'Nos',
        availableStock: 500,
        requiredQty: 2000,
        tnmscRate: 3.2,
        marketRate: 5.5,
        lowestRate: 3.4,
        lowestCompany: 'Company 2',
        isTie: false,
      },
    ],
    quotations: [
      { companyId: 'comp-1', companyName: 'Company 1', email: 'company1@gmail.com', quotationNo: 'Q-101', gstPercent: 18, isSubmitted: true, participationStatus: 'OTP_VERIFIED', otpCode: '123456', rates: { 'ti-1': 20.5, 'ti-2': 3.8 } },
      { companyId: 'comp-2', companyName: 'Company 2', email: 'company2@gmail.com', quotationNo: 'Q-102', gstPercent: 18, isSubmitted: true, participationStatus: 'OTP_VERIFIED', otpCode: '123456', rates: { 'ti-1': 19.2, 'ti-2': 3.4 } },
      { companyId: 'comp-3', companyName: 'Company 3', email: 'company3@gmail.com', quotationNo: 'Q-103', gstPercent: 18, isSubmitted: true, participationStatus: 'OTP_VERIFIED', otpCode: '123456', rates: { 'ti-1': 21.0, 'ti-2': 3.9 } },
      { companyId: 'comp-4', companyName: 'Company 4', email: 'company4@gmail.com', quotationNo: 'Q-104', gstPercent: 18, isSubmitted: true, participationStatus: 'OTP_VERIFIED', otpCode: '123456', rates: { 'ti-1': 19.8, 'ti-2': 3.6 } },
      { companyId: 'comp-5', companyName: 'Company 5', email: 'company5@gmail.com', quotationNo: 'Q-105', gstPercent: 18, isSubmitted: true, participationStatus: 'DISQUALIFIED_NO_OTP', otpCode: '654321', rates: { 'ti-1': 18.9, 'ti-2': 3.3 } },
      { companyId: 'comp-6', companyName: 'Company 6', email: 'company6@gmail.com', quotationNo: 'Q-106', gstPercent: 18, isSubmitted: true, participationStatus: 'OTP_VERIFIED', otpCode: '123456', rates: { 'ti-1': 20.0, 'ti-2': 3.7 } },
      { companyId: 'comp-7', companyName: 'Company 7', email: 'company7@gmail.com', quotationNo: 'Q-107', gstPercent: 18, isSubmitted: true, participationStatus: 'OTP_VERIFIED', otpCode: '123456', rates: { 'ti-1': 20.2, 'ti-2': 3.75 } },
    ],
    purchaseOrder: null,
  },
];

export default function ETenderSystemPage() {
  const navigate = useNavigate();
  const companyNameInputRef = useRef(null);

  // Persistent state in localStorage so user changes persist across refreshes
  const [companies, setCompanies] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_companies');
      return saved ? JSON.parse(saved) : INITIAL_COMPANIES;
    } catch {
      return INITIAL_COMPANIES;
    }
  });

  const [tenders, setTenders] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_etender_files');
      return saved ? JSON.parse(saved) : INITIAL_TENDERS;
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
            { id: 'e1', sentAt: '2026-10-18 10:01', event: 'WMO_REQUEST', to: 'ghvdmpharmacist@gmail.com, viruthachalamgh@gmail.com', subject: '[GHVDM] New Requirement GHVDM/TND/2026/001', status: 'SENT' },
            { id: 'e2', sentAt: '2026-10-18 15:02', event: 'PHARMACIST_FORWARD', to: 'viruthachalamgh@gmail.com', subject: '[GHVDM] Stock Verified GHVDM/TND/2026/001', status: 'SENT' },
            { id: 'e3', sentAt: '2026-10-19 09:31', event: 'QUOTATION_REQUEST', to: 'company1@gmail.com ... company7@gmail.com', subject: '[GHVDM] Quotation Call GHVDM/TND/2026/001', status: 'SENT' },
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

  // Company Registration Form State (Matching Image 2 Left Panel)
  const [compName, setCompName] = useState('');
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
  ]);
  const [selectedTenderId, setSelectedTenderId] = useState(tenders[0]?.id || '');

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
  const handleDownloadLetter = () => {
    const letter = getOfficialLetterDetails(wmoCategory, wmoRows);
    const wardLine = wmoWardName.trim() ? wmoWardName.trim() : '________________________';
    const doctorLine = wmoDoctorName.trim() ? wmoDoctorName.trim() : '________________________';
    const refDateLine = getFormattedRefLine(generatedSeqNo, wmoWardName);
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

    <div class="attach-line"><strong>இணைப்பு:</strong> ${letter.attachmentLabel}${wmoUploadedFile ? ` (Uploaded File: ${wmoUploadedFile.name})` : ''}</div>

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
      a.download = `${wmoCategory.replace(/\s+/g, '_')}_Letter.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast(`Official Letter generated for "${wmoCategory}"!`);
  };

  // Vendor Quotation Form State
  const [vendorRates, setVendorRates] = useState({});
  const [vendorOtpInput, setVendorOtpInput] = useState('');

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
    setCompEmail('');
    setCompGst('');
    setCompMobile('');
    setCompUsername('');
    setCompPassword('123456');
    setCompOtp('');
    setGeneratedCompOtp('');
  };

  const handleDeleteCompany = (id) => {
    setCompanies(companies.filter((c) => c.id !== id));
    setOpenMenuId(null);
    showToast('Company removed from registry.');
  };

  const filteredCompanies = companies.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.gstin.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
    );
  });

  const activeTender = tenders.find((t) => t.id === selectedTenderId) || tenders[0] || null;

  // Create / Save Requirement & Generate Auto Number (Step 1 - WMO)
  const handleCreateRequirement = (e) => {
    e.preventDefault();
    const seqNum = 125 + tenders.length;
    const formattedRef = getFormattedRefLine(seqNum, wmoWardName);
    const autoTitle = wmoWardName.trim()
      ? `${wmoWardName.trim()} – ${wmoCategory}`
      : wmoTitle.trim() || `${wmoCategory} Requirement`;

    const newItems = wmoRows.map((r, idx) => ({
      id: `ti-${Date.now()}-${idx}`,
      itemName: r.itemName,
      unit: r.unit,
      availableStock: Number(r.availableStock || 0),
      requiredQty: Number(r.requiredQty || 1),
      tnmscRate: Number(r.tnmscRate || 0),
      marketRate: Number(r.marketRate || 0),
      lowestRate: null,
      lowestCompany: null,
      isTie: false,
    }));

    const newQuotations = companies.slice(0, 7).map((c) => ({
      companyId: c.id,
      companyName: c.name,
      email: c.email,
      quotationNo: '',
      gstPercent: 18,
      isSubmitted: false,
      participationStatus: 'INVITED',
      otpCode: '123456',
      rates: {},
    }));

    const newTender = {
      id: `tnd-${Date.now()}`,
      tenderFileNo: formattedRef,
      title: autoTitle,
      wardName: wmoWardName.trim(),
      doctorName: wmoDoctorName.trim(),
      uploadedFileName: wmoUploadedFile?.name || '',
      category: wmoCategory,
      status: 'PENDING_CMO',
      createdAt: new Date().toISOString(),
      dateRequestWMO: new Date().toISOString(),
      items: newItems,
      quotations: newQuotations,
      purchaseOrder: null,
    };

    setGeneratedSeqNo(seqNum);
    setGeneratedAutoNo(formattedRef);
    setTenders([newTender, ...tenders]);
    setSelectedTenderId(newTender.id);
    setEmailLogs([
      {
        id: `e-${Date.now()}`,
        sentAt: new Date().toLocaleString(),
        event: 'WMO_REQUEST',
        to: 'ghvdmpharmacist@gmail.com, viruthachalamgh@gmail.com',
        subject: `[GHVDM New Requirement] ${formattedRef} - ${autoTitle}`,
        status: 'SENT',
      },
      ...emailLogs,
    ]);
    showToast(`Saved! Auto Number Generated: ${formattedRef}`);
  };

  // Workflow Status Update Helper
  const updateTenderStatus = (tenderId, nextStatus, roleNote, emailEvent = null, emailTo = 'viruthachalamgh@gmail.com') => {
    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderId) return t;
        const updated = { ...t, status: nextStatus, remarks: roleNote };
        if (nextStatus === 'PENDING_PHARMACIST') updated.dateRequestCMO = new Date().toISOString();
        if (nextStatus === 'QUOTATION_CALL') updated.dateRequestPharmacist = new Date().toISOString();
        if (nextStatus === 'PENDING_JAO') updated.dateSuperintendent = new Date().toISOString();
        if (nextStatus === 'PO_GENERATED' || nextStatus === 'APPROVED') {
          updated.dateTenderApproved = new Date().toISOString();
          updated.purchaseOrder = {
            poNumber: `GHVDM/PO/2026/${String(prev.length).padStart(3, '0')}`,
            awardedCompany: t.items[0]?.lowestCompany || 'Company 2',
            orderType: t.category === 'Equipment Repair' ? 'REPAIR_WORK_ORDER' : 'PURCHASE_ORDER',
            issuedAt: new Date().toLocaleDateString(),
          };
        }
        return updated;
      })
    );

    if (emailEvent) {
      setEmailLogs((prev) => [
        {
          id: `e-${Date.now()}`,
          sentAt: new Date().toLocaleString(),
          event: emailEvent,
          to: emailTo,
          subject: `[GHVDM ${emailEvent}] Update for Tender File`,
          status: 'SENT',
        },
        ...prev,
      ]);
    }
    showToast(`Tender status updated to ${nextStatus}`);
  };

  // Calculate Comparative Statement (L1 & Ties among OTP_VERIFIED companies)
  const handleCalculateComparative = (tenderId) => {
    setTenders((prev) =>
      prev.map((t) => {
        if (t.id !== tenderId) return t;
        const eligibleQuotes = t.quotations.filter((q) => q.participationStatus === 'OTP_VERIFIED' && q.isSubmitted);
        const updatedItems = t.items.map((item) => {
          let minRate = null;
          let winners = [];
          eligibleQuotes.forEach((q) => {
            const r = Number(q.rates?.[item.id] || 0);
            if (r > 0) {
              if (minRate === null || r < minRate) {
                minRate = r;
                winners = [q.companyName];
              } else if (r === minRate) {
                winners.push(q.companyName);
              }
            }
          });
          return {
            ...item,
            lowestRate: minRate,
            lowestCompany: winners.length > 1 ? `TIE: ${winners.join(' & ')}` : winners[0] || 'N/A',
            isTie: winners.length > 1,
          };
        });
        return { ...t, items: updatedItems, status: 'PENDING_SUPERINTENDENT' };
      })
    );
    showToast('Comparative Statement generated from OTP-verified companies & emailed to Company 1–7!');
  };

  // 10 Workflow Steps matching Bottom Bar of Image 2
  const workflowSteps = [
    { num: '01', title: 'Requirement Entry', role: 'Ward Medical Officer', color: '#2563eb', bg: '#eff6ff', view: 'WARD_MO', icon: FileText },
    { num: '02', title: 'Verification', role: 'CCSMO', color: '#16a34a', bg: '#f0fdf4', view: 'CCSMO', icon: ClipboardCheck },
    { num: '03', title: 'Stock & Rate Check', role: 'Chief Pharmacist', color: '#d97706', bg: '#fffbeb', view: 'PHARMACIST', icon: Pill },
    { num: '04', title: 'Tender Preparation', role: 'Tender Assistant', color: '#7c3aed', bg: '#f5f3ff', view: 'TENDER_ASST', icon: FileSpreadsheet },
    { num: '05', title: 'Quotation Received', role: 'Vendor Portal (1-7)', color: '#db2777', bg: '#fdf2f8', view: 'VENDOR_PORTAL', icon: Mail },
    { num: '06', title: 'Comparative Statement', role: 'L1 Rate Evaluation', color: '#0284c7', bg: '#f0f9ff', view: 'TENDER_ASST', icon: BarChart3 },
    { num: '07', title: 'Superintendent Verification', role: 'Superintendent', color: '#dc2626', bg: '#fef2f2', view: 'SUPERINTENDENT', icon: Building2 },
    { num: '08', title: 'Final Approval', role: 'JAO', color: '#15803d', bg: '#f0fdf4', view: 'JAO', icon: ShieldCheck },
    { num: '09', title: 'Purchase Order / Repair Work Order', role: 'Order Dispatch', color: '#4f46e5', bg: '#eef2ff', view: 'JAO', icon: Award },
    { num: '10', title: 'Completion & Closure', role: 'File Closed', color: '#0d9488', bg: '#f0fdfa', view: 'JAO', icon: CheckSquare },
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
        {activeView === 'HUB' ? (
          <>
            {/* ── ROW 1: 3 TOP PORTAL CARDS (EXACT MATCH TO IMAGE 2) ── */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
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

              {/* Card 2: Direct Dashboard Hub */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
                  border: '1px solid #a7f3d0',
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
                    backgroundColor: '#059669',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: '0 4px 10px rgba(5,150,105,0.3)',
                  }}
                >
                  <Rocket size={34} />
                </div>
                <div style={{ flex: 1 }}>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#0f172a' }}>
                    Direct Dashboard Hub
                  </h2>
                  <p style={{ margin: '0.2rem 0 0.65rem', fontSize: '0.82rem', color: '#334155', lineHeight: 1.35 }}>
                    Quick access to all dashboards<br />Tender status, reports and summary
                  </p>
                  <button
                    onClick={() => setActiveView('DIRECT_HUB')}
                    style={{
                      backgroundColor: '#15803d',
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

              {/* Card 3: Higher Official (CCSMO) */}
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
            </div>

            {/* ── ROW 2: 6 OFFICIAL ROLE CARDS (EXACT MATCH TO IMAGE 2) ── */}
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
                  id: 'CCSMO',
                  title: 'CCSMO',
                  subtitle: '(Chief Medical Officer)',
                  desc: 'Verify and approve requirements',
                  bg: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
                  border: '#bbf7d0',
                  btnBg: '#15803d',
                  iconBg: '#bbf7d0',
                  iconColor: '#15803d',
                  icon: UserCheck,
                },
                {
                  id: 'PHARMACIST',
                  title: 'Chief Pharmacist',
                  desc: 'Check stock, required quantity, TNMSC / market rate',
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

            {/* ── SECTION 3: COMPANY / VENDOR MANAGEMENT (EXACT MATCH TO IMAGE 2) ── */}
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
                          placeholder="Search company name, GST, Gmail or mobile..."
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
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '800', color: '#1e3a8a' }}>
                              {c.name}
                            </h4>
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
                  {activeView === 'DIRECT_HUB' && 'Direct Dashboard Hub – Reports, Master Data & Backup'}
                  {activeView === 'HIGHER_OFFICIAL' && 'Higher Official (CCSMO) Executive Dashboard – rajaji.gh@gmail.com'}
                  {activeView === 'WARD_MO' && '01. Ward Medical Officer Dashboard – Requirement Entry'}
                  {activeView === 'CCSMO' && '02. CCSMO Dashboard – Requirement Verification & Forwarding'}
                  {activeView === 'PHARMACIST' && '03. Chief Pharmacist Dashboard – Stock & TNMSC Rate Check'}
                  {activeView === 'TENDER_ASST' && '04–06. Tender Assistant Dashboard – Quotation Call, OTP & Comparative Statement'}
                  {activeView === 'VENDOR_PORTAL' && `05. Company Vendor Portal – ${selectedCompanyForPortal?.name || 'Company 1'}`}
                  {activeView === 'SUPERINTENDENT' && '07. Hospital Superintendent Dashboard – Comparative Statement Review'}
                  {activeView === 'JAO' && '08–10. JAO Final Approval, Purchase/Repair Order & Closure'}
                </h2>
              </div>
            </div>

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
                      <option value="CCSMO">2. CCSMO</option>
                      <option value="Chief Pharmacist">3. Chief Pharmacist</option>
                      <option value="Tender Assistant">4. Tender Assistant</option>
                      <option value="Superintendent">5. Superintendent</option>
                      <option value="JAO – Final Approval">6. JAO – Final Approval</option>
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

                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', marginBottom: '1rem', backgroundColor: '#fff' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#e2e8f0', textAlign: 'left' }}>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '65px', textAlign: 'center' }}>Sl. No.</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '125px', textAlign: 'center', color: '#b91c1c' }}>Batch No</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item Name</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '95px' }}>Unit</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '120px' }}>Available Stock</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '120px' }}>Required Qty *</th>
                          <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '120px' }}>TNMSC Rate (₹)</th>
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
                              <td style={{ padding: '6px', border: '1px solid #cbd5e1' }}>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={r.tnmscRate}
                                  onChange={(e) => {
                                    const copy = [...wmoRows];
                                    copy[i].tnmscRate = e.target.value;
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
                          }}
                        >
                          {generatedAutoNo ? `✓ ${liveRefLine}` : liveRefLine}
                        </div>

                        <button
                          type="submit"
                          style={{
                            backgroundColor: '#15803d',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.6rem 2rem',
                            fontSize: '0.9rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(21, 128, 61, 0.3)',
                          }}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Live Official Tamil Letter Preview Card (Auto-updates from Ward Name, Doctor Name, Category & First 2 Items) */}
                  <div style={{ backgroundColor: '#ffffff', border: '2px solid #475569', borderRadius: '10px', padding: '1.5rem 2rem', maxWidth: '820px', margin: '0 auto', width: '100%', boxSizing: 'border-box', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', borderBottom: '1px dashed #cbd5e1', paddingBottom: '0.6rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#475569' }}>
                        கடித மாதிரி முன்னோட்டம் (Selected Category: <strong>{wmoCategory}</strong>)
                      </span>
                      <button
                        type="button"
                        onClick={handleDownloadLetter}
                        style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Download size={14} /> Download / Print Letter
                      </button>
                    </div>

                    <div style={{ textAlign: 'center', marginBottom: '0.6rem' }}>
                      <span style={{ display: 'inline-block', backgroundColor: currentLetter.badgeBg, color: currentLetter.badgeColor, fontWeight: '900', fontSize: '1rem', padding: '4px 22px', borderRadius: '8px' }}>
                        {currentLetter.badgeTitle}
                      </span>
                    </div>

                    <div style={{ textAlign: 'center', fontWeight: '800', fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.75rem' }}>
                      அரசு மருத்துவமனை, விருத்தாசலம், கடலூர் மாவட்டம்.
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', fontSize: '0.84rem', marginBottom: '0.85rem', lineHeight: 1.55 }}>
                      <div>
                        <div style={{ fontWeight: '800' }}>அனுப்புநர்,</div>
                        <div>மருத்துவ அலுவலர்: <strong>{doctorDisplay}</strong></div>
                        <div>வார்டு பெயர்: <strong>{wardDisplay}</strong></div>
                        <div>அரசு மருத்துவமனை,</div>
                        <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: '800' }}>பெறுநர்,</div>
                        <div>முதன்மைக் குடிமை மருத்துவ அலுவலர்,</div>
                        <div>அரசு மருத்துவமனை,</div>
                        <div>விருத்தாசலம், கடலூர் மாவட்டம்.</div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '1rem', marginBottom: '0.65rem' }}>
                      <span style={{ fontWeight: '800', fontSize: '0.85rem' }}>ஐயா,</span>
                      <span
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          fontWeight: '800',
                          fontSize: '0.86rem',
                          color: '#b91c1c',
                          borderBottom: '1.5px solid #16a34a',
                          paddingBottom: '2px',
                        }}
                      >
                        {liveRefLine}
                      </span>
                    </div>

                    <div style={{ marginLeft: '1.5rem', fontWeight: '800', fontSize: '0.86rem', marginBottom: '0.75rem', lineHeight: 1.55, color: '#0f172a' }}>
                      பொருள்: {currentLetter.subject}
                    </div>

                    {currentLetter.paragraphs.map((p, idx) => (
                      <p key={idx} style={{ textIndent: '2rem', fontSize: '0.84rem', lineHeight: 1.6, margin: '0 0 0.6rem 0', textAlign: 'justify', color: '#1e293b' }}>
                        {p}
                      </p>
                    ))}

                    <div style={{ fontSize: '0.84rem', margin: '0.75rem 0 0.5rem 0' }}>
                      <strong>இணைப்பு:</strong> {currentLetter.attachmentLabel}
                      {wmoUploadedFile && <span style={{ color: '#15803d', fontWeight: '700', marginLeft: '8px' }}>(Uploaded: {wmoUploadedFile.name})</span>}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
                      <table style={{ width: '65%', minWidth: '300px', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#dbeafe', textAlign: 'center' }}>
                            <th style={{ border: '1px solid #475569', padding: '5px 8px', width: '50px' }}>Sl. No.</th>
                            <th style={{ border: '1px solid #475569', padding: '5px 8px', width: '90px' }}>Batch No</th>
                            <th style={{ border: '1px solid #475569', padding: '5px 8px' }}>Name of the Items</th>
                            <th style={{ border: '1px solid #475569', padding: '5px 8px', width: '105px' }}>Required Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentLetter.tableRows.map((tr) => (
                            <tr key={tr.slNo}>
                              <td style={{ border: '1px solid #475569', padding: '5px 8px', textAlign: 'center', fontWeight: '700' }}>{tr.slNo}</td>
                              <td style={{ border: '1px solid #475569', padding: '5px 8px', textAlign: 'center', fontWeight: '700', color: '#b91c1c' }}>{tr.batchNo}</td>
                              <td style={{ border: '1px solid #475569', padding: '5px 8px', fontWeight: '600' }}>{tr.itemName}</td>
                              <td style={{ border: '1px solid #475569', padding: '5px 8px', textAlign: 'center', fontWeight: '700' }}>{tr.requiredQty}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div style={{ textAlign: 'center', fontSize: '0.84rem', fontWeight: '700', minWidth: '180px' }}>
                        <div>இப்படிக்கு,</div>
                        <div style={{ marginTop: '1.2rem' }}>மருத்துவ அலுவலர்: {doctorDisplay}</div>
                        <div style={{ marginTop: '0.2rem' }}>வார்டு பெயர்: {wardDisplay}</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 3. VENDOR PORTAL VIEW (COMPANY 1 TO N) */}
            {activeView === 'VENDOR_PORTAL' && activeTender && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.25rem' }}>
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', backgroundColor: '#f8fafc' }}>
                  <h4 style={{ marginTop: 0 }}>Select Company Login</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {companies.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setSelectedCompanyForPortal(c)}
                        style={{
                          padding: '0.6rem',
                          borderRadius: '8px',
                          border: selectedCompanyForPortal?.id === c.id ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                          backgroundColor: selectedCompanyForPortal?.id === c.id ? '#eff6ff' : '#fff',
                          textAlign: 'left',
                          cursor: 'pointer',
                          fontWeight: '700',
                          fontSize: '0.82rem',
                        }}
                      >
                        {c.name} ({c.email})
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.25rem' }}>
                  <h3 style={{ marginTop: 0 }}>
                    Confidential Quotation Entry – {(selectedCompanyForPortal || companies[0]).name}
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#475569' }}>
                    Tender File: <strong>{activeTender.tenderFileNo}</strong> – {activeTender.title}
                  </p>

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', marginBottom: '1rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                        <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Item</th>
                        <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Req Qty</th>
                        <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Your Unit Rate (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeTender.items.map((it) => (
                        <tr key={it.id}>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>{it.itemName}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1' }}>{it.requiredQty} {it.unit}</td>
                          <td style={{ padding: '8px', border: '1px solid #cbd5e1' }}>
                            <input
                              type="number"
                              step="0.01"
                              placeholder="Enter rate"
                              value={vendorRates[it.id] || ''}
                              onChange={(e) => setVendorRates({ ...vendorRates, [it.id]: e.target.value })}
                              style={{ padding: '5px', borderRadius: '6px', border: '1px solid #cbd5e1', width: '120px' }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => {
                        const targetComp = selectedCompanyForPortal || companies[0];
                        setTenders((prev) =>
                          prev.map((t) => {
                            if (t.id !== activeTender.id) return t;
                            const exists = t.quotations.some((q) => q.companyId === targetComp.id);
                            const updatedQuotes = exists
                              ? t.quotations.map((q) =>
                                  q.companyId === targetComp.id
                                    ? { ...q, isSubmitted: true, rates: { ...q.rates, ...vendorRates } }
                                    : q
                                )
                              : [
                                  ...t.quotations,
                                  {
                                    companyId: targetComp.id,
                                    companyName: targetComp.name,
                                    email: targetComp.email,
                                    isSubmitted: true,
                                    participationStatus: 'OTP_VERIFIED',
                                    otpCode: '123456',
                                    rates: vendorRates,
                                  },
                                ];
                            return { ...t, quotations: updatedQuotes };
                          })
                        );
                        showToast(`Quotation locked & submitted for ${(selectedCompanyForPortal || companies[0]).name}!`);
                      }}
                      style={{ backgroundColor: '#d97706', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.6rem 1.2rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      Lock & Submit Quotation
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="Opening OTP (123456)"
                        value={vendorOtpInput}
                        onChange={(e) => setVendorOtpInput(e.target.value)}
                        style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', width: '150px' }}
                      />
                      <button
                        onClick={() => {
                          const targetComp = selectedCompanyForPortal || companies[0];
                          setTenders((prev) =>
                            prev.map((t) =>
                              t.id !== activeTender.id
                                ? t
                                : {
                                    ...t,
                                    quotations: t.quotations.map((q) =>
                                      q.companyId === targetComp.id ? { ...q, participationStatus: 'OTP_VERIFIED' } : q
                                    ),
                                  }
                            )
                          );
                          showToast(`Opening Day OTP verified for ${targetComp.name}!`);
                        }}
                        style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '700', cursor: 'pointer' }}
                      >
                        Verify Opening OTP
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. SHARED TENDER WORKFLOW & COMPARATIVE STATEMENT TABLE FOR OFFICIAL ROLES */}
            {['CCSMO', 'PHARMACIST', 'TENDER_ASST', 'SUPERINTENDENT', 'JAO', 'HIGHER_OFFICIAL', 'DIRECT_HUB'].includes(activeView) && activeTender && (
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
                      {tenders.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.tenderFileNo} – {t.title} [{t.status}]
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Role-Specific Action Buttons */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {activeView === 'CCSMO' && (
                      <>
                        <button
                          onClick={() => updateTenderStatus(activeTender.id, 'PENDING_PHARMACIST', 'Verified by CCSMO')}
                          style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.1rem', fontWeight: '800', cursor: 'pointer' }}
                        >
                          ✓ CCSMO Approve & Forward to Pharmacist
                        </button>
                        <button
                          onClick={() => updateTenderStatus(activeTender.id, 'RETURNED_FOR_CORRECTION', 'Returned by CCSMO')}
                          style={{ backgroundColor: '#dc2626', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '700', cursor: 'pointer' }}
                        >
                          Return for Correction
                        </button>
                      </>
                    )}

                    {activeView === 'PHARMACIST' && (
                      <button
                        onClick={() => updateTenderStatus(activeTender.id, 'QUOTATION_CALL', 'Stock & TNMSC Rate Verified', 'PHARMACIST_FORWARD')}
                        style={{ backgroundColor: '#d97706', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.1rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        ✓ Verify Stock & Forward to Tender Assistant
                      </button>
                    )}

                    {activeView === 'TENDER_ASST' && (
                      <>
                        <button
                          onClick={() => updateTenderStatus(activeTender.id, 'QUOTATION_CALL', 'Quotation requests sent to 7 companies', 'QUOTATION_REQUEST', 'company1@gmail.com ... company7@gmail.com')}
                          style={{ backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '700', cursor: 'pointer' }}
                        >
                          1. Send Quotation Emails (7 Companies)
                        </button>
                        <button
                          onClick={() => updateTenderStatus(activeTender.id, 'OPENING_OTP_STAGE', 'Opening OTP dispatched to 7 companies', 'OPENING_OTP', 'company1@gmail.com ... company7@gmail.com')}
                          style={{ backgroundColor: '#7c3aed', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '700', cursor: 'pointer' }}
                        >
                          2. Send Opening Day OTP
                        </button>
                        <button
                          onClick={() => handleCalculateComparative(activeTender.id)}
                          style={{ backgroundColor: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: '800', cursor: 'pointer' }}
                        >
                          3. Generate Comparative Statement & Forward
                        </button>
                      </>
                    )}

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
                        {activeTender.quotations.map((q, idx) => (
                          <th key={q.companyId} style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: q.participationStatus === 'OTP_VERIFIED' ? '#eff6ff' : '#fef2f2' }}>
                            <div>{q.companyName}</div>
                            <span style={{ fontSize: '0.65rem', color: q.participationStatus === 'OTP_VERIFIED' ? '#15803d' : '#dc2626' }}>
                              {q.participationStatus === 'OTP_VERIFIED' ? '✓ OTP Verified' : '✗ No OTP / Ineligible'}
                            </span>
                          </th>
                        ))}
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
                          {activeTender.quotations.map((q) => {
                            const rate = q.rates?.[item.id];
                            const isVerified = q.participationStatus === 'OTP_VERIFIED';
                            const isL1 = isVerified && rate && Number(rate) === Number(item.lowestRate);
                            return (
                              <td
                                key={q.companyId}
                                style={{
                                  padding: '8px',
                                  border: '1px solid #cbd5e1',
                                  textAlign: 'right',
                                  fontWeight: isL1 ? '900' : '500',
                                  backgroundColor: isL1 ? '#bbf7d0' : !isVerified ? '#fff1f2' : '#fff',
                                  textDecoration: !isVerified ? 'line-through' : 'none',
                                  color: !isVerified ? '#94a3b8' : '#0f172a',
                                }}
                              >
                                {rate ? `₹${rate}` : '—'}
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

                {/* Email Automation Audit Log */}
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', overflow: 'hidden' }}>
                  <div style={{ backgroundColor: '#f1f5f9', padding: '0.6rem 1rem', fontWeight: '800', fontSize: '0.85rem' }}>
                    Automated Email Dispatch Audit Log (ghvdmpharmacist@gmail.com / viruthachalamgh@gmail.com / Companies)
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left' }}>
                        <th style={{ padding: '8px', borderBottom: '1px solid #cbd5e1' }}>Timestamp</th>
                        <th style={{ padding: '8px', borderBottom: '1px solid #cbd5e1' }}>Event</th>
                        <th style={{ padding: '8px', borderBottom: '1px solid #cbd5e1' }}>Recipients</th>
                        <th style={{ padding: '8px', borderBottom: '1px solid #cbd5e1' }}>Subject</th>
                        <th style={{ padding: '8px', borderBottom: '1px solid #cbd5e1' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emailLogs.map((log) => (
                        <tr key={log.id}>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{log.sentAt}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', fontWeight: '700', color: '#1d4ed8' }}>{log.event}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{log.to}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{log.subject}</td>
                          <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', color: '#15803d', fontWeight: '800' }}>{log.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
