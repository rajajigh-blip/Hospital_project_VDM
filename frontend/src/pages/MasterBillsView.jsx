import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Download, ArrowLeft, RefreshCw, Edit2, Check, X, Trash2, AlertCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatDateToDMY = (dateStr) => {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  const parts = str.split(/[-/.]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return `${parts[0]}-${parts[1]}-${parts[2]}`;
  }
  return str;
};

const formatDateDot = (dateStr) => {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(str)) {
    const parts = str.substring(0, 10).split('-');
    const day = parseInt(parts[2], 10);
    const month = parseInt(parts[1], 10);
    return `${day}.${month}.${parts[0]}`;
  }
  if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/.test(str)) {
    const parts = str.substring(0, 10).split(/[-/.]/);
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    return `${day}.${month}.${parts[2]}`;
  }
  return str;
};

const getDashboardShortName = (bill) => {
  if (!bill) return 'NBE';
  
  const candidate = [
    bill.sourceStockOfficer,
    bill.targetStockOfficer,
    bill.stockOfficerName,
    bill.rdFrom,
    bill.lastReceivedFrom,
    bill.returnedFrom,
    bill.returnedBy,
    bill.returnFrom,
    bill.sourceAssistant,
    bill.assistantTypeSource,
    bill.assignedAssistant,
    bill.forwardedSection,
    bill.billForwardTo,
    bill.currentStage,
    bill.billStatus,
    bill.status
  ].filter(Boolean).map(s => String(s).trim());

  for (const raw of candidate) {
    if (/SO[-_ ]?1|STOCK[-_ ]?OFFICER[-_ ]?1/i.test(raw)) return 'SO1';
    if (/SO[-_ ]?2|STOCK[-_ ]?OFFICER[-_ ]?2/i.test(raw)) return 'SO2';
    if (/SO[-_ ]?3|STOCK[-_ ]?OFFICER[-_ ]?3/i.test(raw)) return 'SO3';
    if (/SO[-_ ]?4|STOCK[-_ ]?OFFICER[-_ ]?4/i.test(raw)) return 'SO4';
    if (/SO[-_ ]?5|STOCK[-_ ]?OFFICER[-_ ]?5/i.test(raw)) return 'SO5';
    if (/RECORD[-_ ]?CLERK|RECORD[-_ ]?CLER|\bRC\b/i.test(raw)) return 'RC';
    if (/\bA[-_ ]?1\b|ASSISTANT[-_ ]?1\b/i.test(raw)) return 'A1';
    if (/\bA[-_ ]?2\b|ASSISTANT[-_ ]?2\b/i.test(raw)) return 'A2';
    if (/\bA[-_ ]?3\b|ASSISTANT[-_ ]?3\b|ASSI3TANT/i.test(raw)) return 'A3';
    if (/CMCHIS|\bA[-_ ]?4\b|ASSISTANT[-_ ]?4\b/i.test(raw)) return 'CMCHIS';
    if (/SUPERINTENDENT|OFFICE[-_ ]?SUPERINTENDENT|\bOS\b/i.test(raw)) return 'OS';
    if (/JUNIOR[-_ ]?(?:ACCOUNT|ACCOUTN|ADMINISTRATIVE)[-_ ]?OFFICER|\bJAO\b/i.test(raw)) return 'JAO';
    if (/BILL[-_ ]?SECTION|\bBSO\b/i.test(raw)) return 'BSO';
  }

  return 'NBE';
};

const formatStatusRdDate = (bill) => {
  if (!bill) return '—';
  const candidates = [
    bill.receivedDate,
    bill.stockOfficerRdDate,
    bill.recordClerkRdDate,
    bill.rdDate,
    bill.lastReceivedDate,
    bill.invoiceDate,
    bill.supplyOrderDate,
    bill.createdAt ? String(bill.createdAt).substring(0, 10) : null
  ];

  let dateStr = '';
  for (const d of candidates) {
    if (d && typeof d === 'string' && d.trim() !== '' && d.trim().toUpperCase() !== 'NIL' && d.trim().toUpperCase() !== 'NULL') {
      dateStr = d.trim();
      break;
    }
  }

  const shortName = getDashboardShortName(bill);
  if (dateStr) {
    const formattedDate = formatDateDot(dateStr);
    return `${formattedDate}-${shortName}`;
  }
  return `NIL-${shortName}`;
};

const formatAmountInRupees = (amt) => {
  if (amt == null) return '';
  return '₹' + Math.round(Number(amt) || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

const getBillYear = (receivedDate, invoiceDate, regNo) => {
  if (receivedDate) {
    const str = String(receivedDate).trim();
    if (/^\d{4}-/.test(str)) return str.substring(0, 4);
    if (/-|\//.test(str)) {
      const parts = str.split(/[-/]/);
      if (parts[2] && parts[2].length === 4) return parts[2];
      if (parts[0] && parts[0].length === 4) return parts[0];
    }
  }
  if (invoiceDate) {
    const str = String(invoiceDate).trim();
    if (/^\d{4}-/.test(str)) return str.substring(0, 4);
    if (/-|\//.test(str)) {
      const parts = str.split(/[-/]/);
      if (parts[2] && parts[2].length === 4) return parts[2];
      if (parts[0] && parts[0].length === 4) return parts[0];
    }
  }
  if (regNo && String(regNo).includes('-')) {
    const yearPart = String(regNo).split('-')[0].trim();
    if (/^\d{4}$/.test(yearPart)) return yearPart;
  }
  return String(new Date().getFullYear());
};

const extractBills = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.content)) return data.content;
  if (Array.isArray(data._embedded?.newBillDetails)) return data._embedded.newBillDetails;
  if (Array.isArray(data._embedded?.newBillDetailList)) return data._embedded.newBillDetailList;
  if (Array.isArray(data._embedded?.bills)) return data._embedded.bills;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.data?.content)) return data.data.content;
  return [];
};

const compareBillsInOrder = (a, b) => {
  const yearA = parseInt(getBillYear(a.receivedDate, a.invoiceDate, a.billRegisterNo), 10);
  const yearB = parseInt(getBillYear(b.receivedDate, b.invoiceDate, b.billRegisterNo), 10);
  if (yearA !== yearB) return yearB - yearA;

  const dateA = a.receivedDate || a.invoiceDate || '';
  const dateB = b.receivedDate || b.invoiceDate || '';
  if (dateA !== dateB) {
    if (dateA && dateB) return dateB.localeCompare(dateA);
    if (dateA) return 1;
    if (dateB) return -1;
  }

  const seqA = getNumericSeq(a.billRegisterNo);
  const seqB = getNumericSeq(b.billRegisterNo);
  if (seqA !== seqB) return seqB - seqA;

  return (b.id || 0) - (a.id || 0);
};

const getNumericSeq = (regNo) => {
  if (!regNo) return 0;
  let str = String(regNo).trim();
  const matchYear = str.match(/^(\d{4})-(.*)$/);
  if (matchYear) {
    const rem = matchYear[2].trim();
    const parsed = parseInt(rem, 10);
    if (!isNaN(parsed)) {
      if (parsed > 1000000) return parsed - 1000000;
      return parsed;
    }
  }
  const matchDirect = str.match(/^(-?\d+)$/);
  if (matchDirect) {
    const parsed = parseInt(matchDirect[1], 10);
    if (!isNaN(parsed)) return parsed;
  }
  const matchTrailing = str.match(/(-?\d+)$/);
  if (matchTrailing) {
    const parsed = parseInt(matchTrailing[1], 10);
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
};

const formatBillRegisterNo = (regNo, receivedDate, invoiceDate, fallbackId) => {
  if (regNo && typeof regNo === 'string' && regNo.trim()) {
    return regNo.trim();
  }
  const year = getBillYear(receivedDate, invoiceDate, regNo);
  if (!regNo) {
    return fallbackId != null ? `${year}-${fallbackId}` : '—';
  }
  let str = String(regNo).trim();
  const seq = getNumericSeq(str);
  if (seq !== 0 || str.includes('0')) {
    if (seq < 0) return `${year}--${Math.abs(seq)}`;
    return `${year}-${seq}`;
  }
  if (fallbackId != null) {
    return `${year}-${fallbackId}`;
  }
  return `${year}-1`;
};

const formatBatchNumber = (batchNo) => {
  if (!batchNo || typeof batchNo !== 'string') return batchNo || '';
  let trimmed = batchNo.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—' || trimmed === 'null') return '';

  const exactMatch = trimmed.match(/^Batch No:\s*(\d+)\/(\d{4})-([A-Za-z0-9_]+)/i);
  if (exactMatch) {
    return `Batch No:${exactMatch[1]}/${exactMatch[2]}-${exactMatch[3].toUpperCase()}`;
  }
  const slashMatch = trimmed.match(/^(\d+)\/(\d{4})-([A-Za-z0-9_]+)/i);
  if (slashMatch) {
    return `Batch No:${slashMatch[1]}/${slashMatch[2]}-${slashMatch[3].toUpperCase()}`;
  }
  const legacyMatch = trimmed.match(/^([A-Za-z0-9_]+)(?:-Batch No\.|\/|-)(\d+)(?:\/(\d{4}))?/i);
  if (legacyMatch) {
    const [, rawPrefix, seq, yr] = legacyMatch;
    const currentYear = yr || new Date().getFullYear();
    return `Batch No:${seq}/${currentYear}-${rawPrefix.toUpperCase()}`;
  }
  return trimmed.startsWith('Batch No:') ? trimmed : `Batch No:${trimmed}`;
};

const SUB_HEADS = [
  'CeMONC',
  'TAEI',
  'SNCU',
  'NQAS',
  'LAQSHYA',
  'CMCHIS',
  'Biomedical Waste',
  'General'
];

const DETAIL_HEADS_MAP = {
  'CeMONC': [
    'CeMONC',
    'General Operation Theater (GOT)',
    'Operation Theater (OT)',
    'Labour Ward',
    'Postnatal Ward',
    'High Dependency Unit (HDU)',
    'Intensive Care Unit (ICU)'
  ],
  'TAEI': [
    'Trauma Care Unit',
    'Orthopaedic Ward',
    'Casualty / Emergency',
    'Male Ward-I',
    'Male Ward-II',
    'Female Ward-I',
    'Female Ward-II',
    'Outpatient Department (OPD)'
  ],
  'SNCU': [
    'Special Newborn Care Unit (SNCU)',
    'Neonatal Intensive Care Unit (NICU)',
    'Paediatric Intensive Care Unit (PICU)',
    'Paediatric Ward',
    'Children\'s Ward'
  ],
  'NQAS': [
    'Central Sterile Supply Department (CSSD)',
    'Housekeeping',
    'Laundry',
    'Kitchen',
    'Medical Records Department (MRD)',
    'Reception / Registration',
    'Stores'
  ],
  'LAQSHYA': [
    'Labour Ward',
    'Postnatal Ward'
  ],
  'CMCHIS': [
    'Dialysis Unit (HD Unit)',
    'Medical Ward',
    'Surgical Ward',
    'Blood Bank',
    'Laboratory',
    'Radiology Department',
    'Ultrasound Unit',
    'X-Ray Unit',
    'Pharmacy',
    'Physiotherapy Unit',
    'Eye Department (Ophthalmology)',
    'ENT Department',
    'Dental Unit'
  ],
  'Biomedical Waste': [
    'Biomedical Department'
  ],
  'Biomedical Waste (BMW)': [
    'Biomedical Department'
  ],
  'General': [
    'General',
    'Office',
    'MRD Section',
    'Male Ward-I',
    'Male Ward-II',
    'Female Ward-I',
    'Female Ward-II',
    'Outpatient Department (OPD)',
    'Non-Communicable Disease (NCD) Clinic'
  ]
};

const FILTER_COLUMNS = [
  'Bill Register No',
  'Received Date',
  'Company Name',
  'Address',
  'Invoice No',
  'Invoice Date',
  'Amount',
  'Supply Order No',
  'Supply Order Date',
  'Sub Head',
  'Detail Head',
  'Forwarded To',
  'Stock Book',
  'Page No',
  'Payment Status',
  'Payment Mode',
  'Cheque/Token',
  'Where the Bills In',
];

const thStyle = (extra = {}) => ({
  padding: '0.85rem 1rem',
  fontWeight: '600',
  fontSize: '0.82rem',
  whiteSpace: 'nowrap',
  textAlign: 'left',
  ...extra,
});

const tdStyle = (extra = {}) => ({
  padding: '0.75rem 1rem',
  fontSize: '0.88rem',
  verticalAlign: 'middle',
  ...extra,
});

const getSubHead = (bill) => {
  if (!bill || !bill.supplyTo) return 'General';
  const val = bill.supplyTo.trim();
  if (val.includes('|')) {
    return val.split('|')[0].trim();
  }
  
  // Fallback / mapping for older bills:
  const pm = bill.paymentMode ? bill.paymentMode.trim().toUpperCase() : '';
  if (pm.includes('CEMONC') || val.toUpperCase().includes('CEMONC')) return 'CeMONC';
  if (pm.includes('TAEI') || val.toUpperCase().includes('TAEI')) return 'TAEI';
  if (pm.includes('SNCU') || val.toUpperCase().includes('SNCU')) return 'SNCU';
  if (pm.includes('CMCHIS') || val.toUpperCase().includes('CMCHIS')) return 'CMCHIS';
  if (pm === 'BMW' || val.toUpperCase() === 'BMW' || val.toUpperCase().includes('BIOMEDICAL')) return 'Biomedical Waste';
  
  return val || 'General';
};

const DEPT_MAP = {
  'GOT': 'General Operation Theater (GOT)',
  'OT': 'Operation Theater (OT)',
  'MINOR OT': 'Minor Operation Theater (Minor OT)',
  'LABOUR WARD': 'Labour Ward',
  'POSTNATAL WARD': 'Postnatal Ward',
  'ANTENATAL WARD': 'Antenatal Ward',
  'SNCU': 'Special Newborn Care Unit (SNCU)',
  'NICU': 'Neonatal Intensive Care Unit (NICU)',
  'PICU': 'Paediatric Intensive Care Unit (PICU)',
  'ICU': 'Intensive Care Unit (ICU)',
  'HDU': 'High Dependency Unit (HDU)',
  'DIALYSIS UNIT': 'Dialysis Unit',
  'EMERGENCY WARD': 'Emergency Ward',
  'CASUALTY': 'Casualty',
  'TRAUMA CARE UNIT': 'Trauma Care Unit',
  'MEDICAL WARD': 'Medical Ward',
  'SURGICAL WARD': 'Surgical Ward',
  'MALE WARD-I': 'Male Ward-I',
  'MALE WARD-II': 'Male Ward-II',
  'FEMALE WARD-I': 'Female Ward-I',
  'FEMALE WARD-II': 'Female Ward-II',
  'CHILDREN\'S WARD': 'Children\'s Ward',
  'PAEDIATRIC WARD': 'Paediatric Ward',
  'ORTHOPAEDIC WARD': 'Orthopaedic Ward',
  'EYE WARD': 'Eye Ward',
  'ENT WARD': 'ENT Ward',
  'DENTAL UNIT': 'Dental Unit',
  'BURNS WARD': 'Burns Ward',
  'ISOLATION WARD': 'Isolation Ward',
  'OBSERVATION WARD': 'Observation Ward',
  'PSYCHIATRY WARD': 'Psychiatry Ward',
  'TUBERCULOSIS WARD': 'Tuberculosis Ward',
  'BLOOD BANK': 'Blood Bank',
  'CLINICAL LABORATORY': 'Clinical Laboratory',
  'MICROBIOLOGY LABORATORY': 'Microbiology Laboratory',
  'BIOCHEMISTRY LABORATORY': 'Biochemistry Laboratory',
  'PATHOLOGY LABORATORY': 'Pathology Laboratory',
  'RADIOLOGY DEPARTMENT': 'Radiology Department',
  'X-RAY UNIT': 'X-Ray Unit',
  'CT SCAN UNIT': 'CT Scan Unit',
  'ULTRASOUND UNIT': 'Ultrasound Unit',
  'CSSD': 'Central Sterile Supply Department (CSSD)',
  'HOUSEKEEPING': 'Housekeeping',
  'LAUNDRY': 'Laundry',
  'KITCHEN': 'Kitchen',
  'MRD': 'Medical Records Department (MRD)',
  'RECEPTION': 'Reception / Registration',
  'STORES': 'Stores',
  'BIOMEDICAL': 'Biomedical Department',
  'ADMIN': 'Administrative Office',
  'ACCOUNTS': 'Accounts Section',
  'OPD': 'Outpatient Department (OPD)',
  'NCD': 'Non-Communicable Disease (NCD) Clinic'
};

const getCleanDetailHead = (val) => {
  if (!val) return '—';
  const clean = val.trim().toUpperCase();
  if (DEPT_MAP[clean]) return DEPT_MAP[clean];
  
  // If not found in map, find a partial match or return Sentence Case
  for (const [key, name] of Object.entries(DEPT_MAP)) {
    if (clean.includes(key) || key.includes(clean)) {
      return name;
    }
  }
  return val;
};

const getDetailHead = (bill) => {
  if (!bill || !bill.supplyTo) return '—';
  const val = bill.supplyTo.trim();
  if (val.includes('|')) {
    return val.split('|')[1].trim();
  }
  return getCleanDetailHead(val);
};

export const getBillSectionKey = (b) => {
  if (!b) return 'A1';
  
  // 1. Direct explicit section fields
  const directSources = [
    b.targetAssistant,
    b.assignedAssistant,
    b.assistantTypeSource,
    b.sourceAssistant,
    b.assistantType,
    b.currentStage,
    b.billSection
  ].filter(Boolean).map(s => String(s).toUpperCase().trim());

  for (const src of directSources) {
    if (src === 'CMCHIS' || src === 'A4' || src === 'ASSISTANT 4' || src === 'ASSISTANT_4' || src === 'BILL_CMCHIS') return 'CMCHIS';
    if (src === 'A3' || src === 'B3' || src === 'ASSISTANT 3' || src === 'ASSISTANT_3' || src === 'BILL_SECTION_3') return 'A3';
    if (src === 'A2' || src === 'B2' || src === 'ASSISTANT 2' || src === 'ASSISTANT_2' || src === 'BILL_SECTION_2') return 'A2';
    if (src === 'A1' || src === 'B1' || src === 'ASSISTANT 1' || src === 'ASSISTANT_1' || src === 'BILL_SECTION_1') return 'A1';
  }

  // 2. Search all textual fields
  const raw = [
    b.targetAssistant,
    b.assignedAssistant,
    b.assistantTypeSource,
    b.sourceAssistant,
    b.assistantType,
    b.currentStage,
    b.status,
    b.billStatus,
    b.supplyTo,
    b.subHead,
    b.detailHead,
    b.department
  ].filter(Boolean).map(s => String(s).toUpperCase()).join(' ');

  if (raw.includes('CMCHIS') || raw.includes('A4') || raw.includes('ASSISTANT 4') || raw.includes('ASSISTANT_4') || raw.includes('BILL_CMCHIS')) return 'CMCHIS';
  if (raw.includes('A3') || raw.includes('B3') || raw.includes('ASSISTANT 3') || raw.includes('ASSISTANT_3') || raw.includes('BILL_SECTION_3')) return 'A3';
  if (raw.includes('A2') || raw.includes('B2') || raw.includes('ASSISTANT 2') || raw.includes('ASSISTANT_2') || raw.includes('BILL_SECTION_2')) return 'A2';
  if (raw.includes('A1') || raw.includes('B1') || raw.includes('ASSISTANT 1') || raw.includes('ASSISTANT_1') || raw.includes('BILL_SECTION_1')) return 'A1';

  // 3. Fallback based on SubHead schemes
  if (b.subHead) {
    const sh = String(b.subHead).toUpperCase();
    if (sh.includes('CMCHIS')) return 'CMCHIS';
    if (sh.includes('SNCU') || sh.includes('NQAS')) return 'A3';
    if (sh.includes('TAEI') || sh.includes('LAQSHYA')) return 'A2';
    if (sh.includes('CEMONC') || sh.includes('BIOMEDICAL') || sh.includes('GENERAL')) return 'A1';
  }

  return 'A1';
};

export const isBillPaid = (b) => {
  if (!b) return false;
  const p = String(b.pendingPaid || '').trim().toUpperCase();
  const s = String(b.status || '').trim().toUpperCase();
  const bs = String(b.billStatus || '').trim().toUpperCase();
  const cs = String(b.currentStage || '').trim().toUpperCase();
  const pd = String(b.paidDate || '').trim().toUpperCase();

  if (p === 'PAID') return true;
  if (s === 'PAID_CLOSED' || s === 'PAID' || s === 'APPROVED') return true;
  if (bs === 'PAID' || bs === 'PAID_CLOSED' || bs === 'APPROVED') return true;
  if (cs === 'PAID_CLOSED' || cs === 'PAID') return true;
  if (pd && pd !== '' && pd !== '-' && pd !== 'NULL' && pd !== 'UNDEFINED') return true;

  return false;
};

const MasterBillsView = ({ onBackToDash, initialSection = 'ALL', isAssistantView = false, userRole = '' }) => {
  const [bills, setBills] = useState([]);
  const [selectedSection, setSelectedSection] = useState(initialSection || 'ALL');
  const [activeMasterTab, setActiveMasterTab] = useState('active_master'); // 'active_master' | 'paid_list' | 'audit_history'
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [activeStatsFilter, setActiveStatsFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Sync selectedSection when initialSection prop changes
  useEffect(() => {
    if (initialSection) {
      setSelectedSection(initialSection);
    }
  }, [initialSection]);

  // Wait, I should trigger fetchBills when currentPage changes.
  useEffect(() => {
    fetchBills();
  }, [currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, activeStatsFilter]);

  const PaginationControls = ({ totalPages }) => {
    if (totalPages <= 1) return null;
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid #c7d2fe', backgroundColor: '#eef2ff' }}>
        <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => Math.max(1, p - 1))} style={{ padding: '0.4rem 0.8rem', borderRadius: '0.4rem', border: '1px solid #818cf8', backgroundColor: currentPage === 1 ? '#e0e7ff' : 'white', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', color: '#3730a3' }}>Previous</button>
        <span style={{ fontSize: '0.9rem', color: '#3730a3', fontWeight: '600' }}>Page {currentPage} of {totalPages}</span>
        <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} style={{ padding: '0.4rem 0.8rem', borderRadius: '0.4rem', border: '1px solid #818cf8', backgroundColor: currentPage === totalPages ? '#e0e7ff' : 'white', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', color: '#3730a3' }}>Next</button>
      </div>
    );
  };
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [bulkStockOfficer, setBulkStockOfficer] = useState('');
  const [bulkForwarding, setBulkForwarding] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [bulkTargetAssistant, setBulkTargetAssistant] = useState('AUTO');

  const defaultOfficers = ['Stock officer-1', 'Stock officer-2', 'Stock officer-3', 'Stock officer-4', 'Stock officer-5'];
  const allOfficers = [...new Set([...defaultOfficers, ...bills.map(b => b.billForwardTo).filter(Boolean)])];

  const [editingBillId, setEditingBillId] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, message: '', onConfirm: null, title: '' });

  const [showClearAuth, setShowClearAuth] = useState(false);
  const [clearPasscode, setClearPasscode] = useState('');
  const [clearError, setClearError] = useState('');
  const [clearLoading, setClearLoading] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [requestingCode, setRequestingCode] = useState(false);
  const [passcodeSent, setPasscodeSent] = useState(false);

  const handleEditClick = (e, bill) => {
    e.stopPropagation();
    setEditingBillId(bill.id);
    const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
    const initialSubHead = getSubHead(bill);
    const initialDetailHead = getDetailHead(bill);
    setEditFormData({
      billRegisterNo: bill.billRegisterNo || '',
      receivedDate: bill.receivedDate || '',
      companyName: parts[0] || '',
      address: parts.length > 1 ? parts.slice(1).join(', ') : '',
      invoiceNo: bill.invoiceNo || '',
      invoiceDate: bill.invoiceDate || '',
      amount: bill.amount || '',
      supplyOrderNo: bill.supplyOrderNo || '',
      supplyOrderDate: bill.supplyOrderDate || '',
      supplyTo: bill.supplyTo || '',
      billForwardTo: bill.billForwardTo || '',
      selectedSubHead: initialSubHead,
      selectedDetailHead: initialDetailHead
    });
  };

  const handleEditChange = (e) => {
    let { name, value } = e.target;
    if (name === 'amount') {
      value = value.replace(/[^\d]/g, '');
    }
    setEditFormData(prev => {
      const updated = { ...prev, [name]: value };
      
      if (name === 'invoiceDate' && value) {
        // value is YYYY-MM-DD from <input type="date">
        const parts = value.split('-');
        if (parts.length === 3) {
          const year = parts[0];
          if (!prev.invoiceNo || prev.invoiceNo.trim() === '') {
            updated.invoiceNo = `${year}-`;
          } else if (/^\d{4}-/.test(prev.invoiceNo.trim())) {
            const suffix = prev.invoiceNo.trim().replace(/^\d{4}-/, '').replace(/\D/g, '');
            updated.invoiceNo = `${year}-${suffix}`;
          } else {
            const suffix = prev.invoiceNo.trim().replace(/\D/g, '');
            updated.invoiceNo = `${year}-${suffix}`;
          }
        }
      } else if (name === 'invoiceNo') {
        const dateVal = prev.invoiceDate || '';
        const parts = dateVal.split('-');
        const year = (parts.length === 3) ? parts[0] : ''; // YYYY from YYYY-MM-DD
        
        if (year) {
          const expectedPrefix = `${year}-`;
          const rawValue = value.replace(/^\d{4}-/, '').replace(/\D/g, '');
          updated.invoiceNo = `${year}-${rawValue}`;
        } else {
          updated.invoiceNo = value.replace(/\D/g, '');
        }
      }
      
      return updated;
    });
  };

  const handleCancelEdit = (e) => {
    e.stopPropagation();
    setEditingBillId(null);
    setEditFormData({});
  };

  const handleSaveEdit = async (e) => {
    e.stopPropagation();
    
    // Validate invoiceDate and invoiceNo format
    if (!editFormData.invoiceDate) {
      setError('Invoice Date is required.');
      return;
    }
    const dateParts = editFormData.invoiceDate.split('-');
    if (dateParts.length !== 3) {
      setError('Invoice Date is invalid.');
      return;
    }
    const year = dateParts[0]; // date input returns YYYY-MM-DD
    const expectedPrefix = `${year}-`;
    if (!editFormData.invoiceNo || !editFormData.invoiceNo.startsWith(expectedPrefix)) {
      setError(`Invoice No must start with the invoice year prefix "${expectedPrefix}".`);
      return;
    }
    const suffix = editFormData.invoiceNo.substring(expectedPrefix.length);
    if (!suffix) {
      setError('Invoice No cannot be empty after the separator.');
      return;
    }
    if (!/^\d+$/.test(suffix)) {
      setError('Invoice No must contain only numbers after the year separator.');
      return;
    }

    // Check duplicate invoice number
    const companyName = editFormData.companyName || '';
    const duplicateBill = bills.find(b => 
      b.id !== editingBillId && 
      b.invoiceNo && 
      b.invoiceNo.trim().toLowerCase() === editFormData.invoiceNo.trim().toLowerCase() && 
      b.companyNameAndAddress && 
      b.companyNameAndAddress.split(', ')[0].trim().toLowerCase() === companyName.trim().toLowerCase()
    );
    if (duplicateBill) {
      const compParts = duplicateBill.companyNameAndAddress ? duplicateBill.companyNameAndAddress.split(', ') : [''];
      const compName = compParts[0] || '—';
      setError(`Duplicate Invoice Number Found!
This Invoice Number has already been registered.

Company Name: ${compName}
Invoice Number: ${duplicateBill.invoiceNo}
Invoice Date: ${formatDateToDMY(duplicateBill.invoiceDate)}
Amount: ${formatAmountInRupees(duplicateBill.amount)}
Bill Register No.: ${duplicateBill.billRegisterNo}

Please verify the Invoice Number before proceeding.`);
      return;
    }

    // Prefix Bill Register No if it lacks a year
    const currentYear = new Date().getFullYear().toString();
    let regNo = editFormData.billRegisterNo;
    if (regNo && !/^\d{4}-/.test(regNo)) {
      regNo = `${currentYear}-${regNo}`;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...editFormData,
        billRegisterNo: regNo,
        companyNameAndAddress: [editFormData.companyName, editFormData.address].filter(Boolean).join(', '),
      };
      const res = await fetch(`${API_BASE_URL}/api/bills/${editingBillId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setEditingBillId(null);
        fetchBills();
        setSuccessModal({ isOpen: true, message: 'Bill updated successfully!' });
      } else {
        setError(data.message || 'Failed to update bill');
      }
    } catch (err) {
      setError('Error updating bill');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBill = (e, bill) => {
    e.stopPropagation();
    const bBatchNo = bill.batchNo && String(bill.batchNo).trim() !== '' && String(bill.batchNo).trim() !== '-' && String(bill.batchNo).trim() !== 'null' && String(bill.batchNo).trim() !== '—' ? String(bill.batchNo).trim() : null;
    if (bBatchNo) {
      alert(`🔒 தொகுதி எண் "${bBatchNo}" இல் உள்ள பில்லை நீக்க அனுமதி இல்லை! தொகுதி முழுமையாக மட்டுமே செயல்படுத்தப்பட வேண்டும்.\n(This bill belongs to Batch "${bBatchNo}". Deleting individual bills from an active batch is strictly prohibited!)`);
      return;
    }
    const displayNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
    setConfirmModal({
      isOpen: true,
      title: 'Delete Bill',
      message: `Are you sure you want to permanently delete Bill Register No. "${displayNo}"? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const regNo = bill.billRegisterNo;
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              regNos: [regNo],
              deletedBy: 'Master Bills Admin',
              deletedFromStage: 'MASTER_VIEW',
              deleteReason: 'Deleted from Master Bills View'
            })
          });
          const data = await res.json();
          if (data.success) {
            setSuccessModal({ isOpen: true, message: data.message || 'Bill deleted and routed to Superintendent/JAO successfully!' });
            // Safely remove the bill from the local state
            setBills(prev => prev.filter(b => b.id !== bill.id));
            setAllBills(prev => prev.filter(b => b.id !== bill.id));
          } else {
            setError(data.message || 'Failed to delete bill');
          }
        } catch (err) {
          console.error("Delete error:", err);
          setError('Error deleting bill');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedBills.size === 0) return;
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const batchedBill = selectedList.find(b => b.batchNo && String(b.batchNo).trim() !== '' && String(b.batchNo).trim() !== '-' && String(b.batchNo).trim() !== 'null' && String(b.batchNo).trim() !== '—');
    if (batchedBill) {
      alert(`🔒 தேர்ந்தெடுக்கப்பட்ட பில்களில் தொகுதி எண் "${batchedBill.batchNo}" உள்ள பில்கள் உள்ளன. தொகுப்பில் உள்ள பில்களை நீக்க அனுமதி இல்லை!\n(Selected bills contain bills from an active Batch "${batchedBill.batchNo}". Deleting individual bills from an active batch is strictly prohibited!)`);
      return;
    }
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);

    setConfirmModal({
      isOpen: true,
      title: 'Bulk Delete Bills',
      message: `Are you sure you want to delete the ${selectedBills.size} selected bill(s)? They will be routed to Superintendent / JAO Dashboard.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              regNos: selectedRegNos,
              deletedBy: 'Master Bills Admin',
              deletedFromStage: 'MASTER_VIEW',
              deleteReason: 'Bulk deleted from Master Bills View'
            })
          });
          const data = await res.json();
          if (data.success) {
            setSelectedBills(new Set());
            setSuccessModal({ isOpen: true, message: data.message || `${selectedBills.size} bill(s) deleted and routed to Superintendent/JAO successfully!` });
            fetchBills();
          } else {
            setError(data.message || 'Failed to bulk delete bills');
          }
        } catch (err) {
          setError('Error deleting selected bills');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const fetchBills = async () => {
    setLoading(true);
    setError('');
    try {
      const timestamp = new Date().getTime();
      const pageIdx = currentPage - 1;
      const [res, rRC, rA1, rA2, rA3, rA4, rOS, rJAO] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/bills/master?page=${pageIdx}&size=${itemsPerPage}&_t=${timestamp}`, { cache: 'no-store' }),
        fetch(`${API_BASE_URL}/api/assistant-tables/RC?_t=${timestamp}`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A1?_t=${timestamp}`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A2?_t=${timestamp}`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A3?_t=${timestamp}`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A4?_t=${timestamp}`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/OS?_t=${timestamp}`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/JAO?_t=${timestamp}`).then(r => r.ok ? r.json() : [])
      ]);

      if (res.status === 'fulfilled' && res.value.ok) {
        const data = await res.value.json();
        let arr = extractBills(data);

        const PERMANENT_DELETED_REGS = new Set([
          '2023-1', '2023-2', '2023-3', '2023-4', '2023-5', '2023-6',
          '2023-411', '2023-409', '2023-416', '2023-417', '2023-410', '2023-404',
          '2026-9999', 'TEST HOSPITAL SERVICES',
          '2001-1', '2080-1', '2001-2', '2025-1', '2026-1',
          '2001|5', '2025-20806', '2026-20018'
        ]);
        const PERMANENT_DELETED_IDS = new Set([
          1, 2, 3, 4, 5, 6, 8, 9, '1', '2', '3', '4', '5', '6', '8', '9',
          28, 29, 30, '28', '29', '30'
        ]);

        arr = arr.filter(b => {
          if (!b) return false;
          const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : '';
          const inv = b.invoiceNo ? String(b.invoiceNo).trim() : '';
          const id = b.id != null ? b.id : '';
          const batch = b.batchNo ? String(b.batchNo).trim() : '';
          if (batch && (batch.includes('CMCHIS-25-10') || batch.includes('25/2026-CMCHIS'))) return false;
          return !PERMANENT_DELETED_REGS.has(reg) && !PERMANENT_DELETED_REGS.has(inv) && !PERMANENT_DELETED_IDS.has(id);
        });

        const getList = (settled) => {
          if (!settled || settled.status !== 'fulfilled') return [];
          const v = settled.value;
          return Array.isArray(v) ? v : (v?.content || []);
        };

        const rcList = getList(rRC);
        const a1List = getList(rA1);
        const a2List = getList(rA2);
        const a3List = getList(rA3);
        const a4List = getList(rA4);
        const osList = getList(rOS);
        const jaoList = getList(rJAO);

        const workflowMap = new Map();
        [...rcList, ...a1List, ...a2List, ...a3List, ...a4List, ...osList, ...jaoList].forEach(wb => {
          if (!wb) return;
          const regKey = wb.billRegisterNo ? String(wb.billRegisterNo).trim() : null;
          const idKey = wb.id != null ? String(wb.id) : null;
          if (regKey && !workflowMap.has(`reg_${regKey}`)) workflowMap.set(`reg_${regKey}`, wb);
          if (idKey && !workflowMap.has(`id_${idKey}`)) workflowMap.set(`id_${idKey}`, wb);
          if (wb.batchNo) {
            if (regKey) workflowMap.set(`reg_${regKey}`, { ...(workflowMap.get(`reg_${regKey}`) || {}), ...wb });
            if (idKey) workflowMap.set(`id_${idKey}`, { ...(workflowMap.get(`id_${idKey}`) || {}), ...wb });
          }
        });

        arr = arr.map(b => {
          const regKey = b.billRegisterNo ? String(b.billRegisterNo).trim() : null;
          const idKey = b.id != null ? String(b.id) : null;
          const matched = (regKey && workflowMap.get(`reg_${regKey}`)) || (idKey && workflowMap.get(`id_${idKey}`)) || {};
          return {
            ...matched,
            ...b,
            batchNo: b.batchNo || matched.batchNo || null,
            batchAmount: b.batchAmount || matched.batchAmount || matched.grossAmount || (b.batchNo ? b.amount : null),
            subHead: b.subHead || matched.subHead || null,
            grossAmount: b.grossAmount || matched.grossAmount || null,
            operatingDate: b.operatingDate || matched.operatingDate || null,
            paidDate: b.paidDate || matched.paidDate || null,
            paymentChequeTokenNo: b.paymentChequeTokenNo || matched.paymentChequeTokenNo || matched.paymentRef || null,
            targetAssistant: b.targetAssistant || matched.targetAssistant || null,
            sourceAssistant: b.sourceAssistant || matched.sourceAssistant || matched.assistantTypeSource || null,
            status: matched.status || b.status || b.billStatus || null
          };
        });

        setBills(arr.sort(compareBillsInOrder));
        setTotalPages(data.totalPages || 1);
        setTotalElements(data.totalElements || 0);
      } else {
        setError('Failed to load master bills.');
      }
    } catch {
      setError('Connection error. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleClearAll = () => {
    setShowClearAuth(true);
    setClearPasscode('');
    setClearError('');
    setClearLoading(false);
    setIsShaking(false);
    requestClearPasscode();
  };

  const requestClearPasscode = async () => {
    setRequestingCode(true);
    setPasscodeSent(false);
    setClearError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/clear-all/request-passcode`, {
        method: 'POST'
      });
      if (!res.ok) {
        let errMsg = `Server returned status ${res.status}: ${res.statusText}`;
        try {
          const data = await res.json();
          if (data && data.message) errMsg = data.message;
        } catch (_) {}
        setClearError(errMsg);
        return;
      }
      const data = await res.json();
      if (data.success) {
        setPasscodeSent(true);
      } else {
        setClearError(data.message || 'Failed to send security code to rajaji.gh@gmail.com');
      }
    } catch (err) {
      setClearError(`Connection error: ${err.message || 'Failed to connect to server'}. Please check if the backend is running at ${API_BASE_URL}.`);
    } finally {
      setRequestingCode(false);
    }
  };

  const performClearAll = async (e) => {
    if (e) e.preventDefault();
    if (!clearPasscode.trim()) return;
    setClearLoading(true);
    setClearError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/clear-all?passcode=${encodeURIComponent(clearPasscode.trim())}`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        let errMsg = `Server returned status ${res.status}: ${res.statusText}`;
        try {
          const data = await res.json();
          if (data && data.message) errMsg = data.message;
        } catch (_) {}
        setClearError(errMsg);
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 500);
        return;
      }
      const data = await res.json();
      if (data.success) {
        setShowClearAuth(false);
        setClearPasscode('');
        setSuccessModal({ isOpen: true, message: "All bill data has been permanently cleared successfully." });
        fetchBills();
      } else {
        setClearError(data.message || "Failed to clear data.");
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 500);
      }
    } catch (err) {
      setClearError(`Connection error: ${err.message || 'Failed to connect to server'}`);
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
    } finally {
      setClearLoading(false);
    }
  };

  const isBillForwarded = (b) => {
    if (!b) return false;
    const cleanForwardTo = b.billForwardTo ? b.billForwardTo.trim().toLowerCase() : '';
    const isActuallyForwarded = cleanForwardTo !== '' && cleanForwardTo !== 'null' && cleanForwardTo !== 'undefined' && cleanForwardTo !== 'distribute officer';
    return isActuallyForwarded && !['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(b.billStatus);
  };

  const toggleBillSelect = (id) => {
    setSelectedBills(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const currentDisplay = getFilteredBills();
    const selectableBills = currentDisplay.filter(b => !isBillForwarded(b));
    const selectableIds = selectableBills.map(b => b.id);
    const allSelected = selectableIds.length > 0 && selectableIds.every(id => selectedBills.has(id));

    if (allSelected) {
      setSelectedBills(prev => {
        const next = new Set(prev);
        selectableIds.forEach(id => next.delete(id));
        return next;
      });
    } else {
      setSelectedBills(prev => {
        const next = new Set(prev);
        selectableIds.forEach(id => next.add(id));
        return next;
      });
    }
  };

  const handleBulkForward = async () => {
    if (selectedBills.size === 0) { alert('Please select at least one bill.'); return; }
    if (!bulkStockOfficer) { alert('Please select a Stock Officer to forward to.'); return; }
    if (!window.confirm(`Forward ${selectedBills.size} bill(s) to "${bulkStockOfficer}"?`)) return;
    setBulkForwarding(true);
    const forwardedIds = new Set(selectedBills);
    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/bulk-forward`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...forwardedIds], stockOfficer: bulkStockOfficer }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        setBills(prev => prev.filter(b => !forwardedIds.has(b.id)));
        setSelectedBills(new Set());
        setBulkStockOfficer('');
        fetchBills();
      } else {
        alert(data.message || 'Failed to forward bills');
      }
    } catch (err) {
      alert('Connection error');
    } finally {
      setBulkForwarding(false);
    }
  };

  const handleAutoSplitAndForward = async (billsToRoute = null) => {
    let targetBills = billsToRoute;
    if (!targetBills || targetBills.length === 0) {
      if (selectedSection !== 'ALL') {
        targetBills = bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b));
      } else {
        targetBills = bills.filter(b => !isBillPaid(b));
      }
    }

    if (targetBills.length === 0) {
      alert('அனுப்புவதற்கு பில்கள் எதுவும் இல்லை! (No pending bills to forward)');
      return;
    }

    const groups = {
      A1: [],
      A2: [],
      A3: [],
      CMCHIS: []
    };

    targetBills.forEach(b => {
      const sec = getBillSectionKey(b);
      if (groups[sec]) groups[sec].push(b);
      else groups.A1.push(b);
    });

    const countsDesc = [];
    if (groups.A1.length) countsDesc.push(`• Assistant 1 (B1): ${groups.A1.length} பில்கள்`);
    if (groups.A2.length) countsDesc.push(`• Assistant 2 (B2): ${groups.A2.length} பில்கள்`);
    if (groups.A3.length) countsDesc.push(`• Assistant 3 (B3): ${groups.A3.length} பில்கள்`);
    if (groups.CMCHIS.length) countsDesc.push(`• CMCHIS (A4): ${groups.CMCHIS.length} பில்கள்`);

    if (countsDesc.length === 0) {
      alert('அனுப்புவதற்கு பில்கள் எதுவும் இல்லை!');
      return;
    }

    const confirmMsg = `பில்களை பிரித்து அந்தந்த சம்மந்தப்பட்ட Assistant Dashboards-க்கு அனுப்பவா?\n\n${countsDesc.join('\n')}\n\nமொத்தம்: ${targetBills.length} பில்கள்`;
    if (!window.confirm(confirmMsg)) return;

    setIsRouting(true);
    try {
      const results = [];
      for (const [sec, secBills] of Object.entries(groups)) {
        if (secBills.length === 0) continue;
        const ids = secBills.map(b => b.id).filter(Boolean);
        const regNos = secBills.map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : '').filter(Boolean);

        const res = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids,
            regNos,
            targetStage: sec === 'CMCHIS' ? 'A4' : sec,
            action: 'FORWARD',
            sourceAssistant: 'MASTER',
            reason: `Auto-split & routed to ${sec} Dashboard from Master View`
          })
        });
        const data = await res.json();
        if (data && data.success) {
          results.push(`${sec === 'CMCHIS' ? 'CMCHIS (A4)' : sec}: ${secBills.length}`);
        }
      }

      try {
        const bc = new BroadcastChannel('hospital_sync_channel');
        bc.postMessage({ type: 'BILLS_ROUTED_TO_ASSISTANTS' });
      } catch (e) {}

      setSuccessModal({
        isOpen: true,
        message: `✅ பில்கள் பிரிக்கப்பட்டு சம்மந்தப்பட்ட Assistant Dashboards-க்கு வெற்றிகரமாக அனுப்பப்பட்டன!\n\n${results.join(', ')}`
      });
      setSelectedBills(new Set());
      await fetchBills();
    } catch (err) {
      console.error('Error auto routing bills:', err);
      setError('பில்களை அனுப்புவதில் பிழை ஏற்பட்டது. (Error routing bills)');
    } finally {
      setIsRouting(false);
    }
  };

  const handleForwardSection = async (sec) => {
    const secBills = bills.filter(b => getBillSectionKey(b) === sec && !isBillPaid(b));
    if (secBills.length === 0) {
      alert(`இந்த பிரிவில் (${sec}) அனுப்புவதற்கு காத்திருப்பு பில்கள் எதுவும் இல்லை!`);
      return;
    }

    const secName = sec === 'A1' ? 'Assistant 1 (B1)' :
                    sec === 'A2' ? 'Assistant 2 (B2)' :
                    sec === 'A3' ? 'Assistant 3 (B3)' : 'CMCHIS (A4)';

    if (!window.confirm(`${secBills.length} பில்களை "${secName}" Dashboard-க்கு அனுப்பவா?`)) return;

    setIsRouting(true);
    try {
      const ids = secBills.map(b => b.id).filter(Boolean);
      const regNos = secBills.map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : '').filter(Boolean);

      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids,
          regNos,
          targetStage: sec === 'CMCHIS' ? 'A4' : sec,
          action: 'FORWARD',
          sourceAssistant: 'MASTER',
          reason: `Forwarded to ${secName} Dashboard from Master View`
        })
      });
      const data = await res.json();
      if (data && data.success) {
        try {
          const bc = new BroadcastChannel('hospital_sync_channel');
          bc.postMessage({ type: 'BILLS_ROUTED_TO_ASSISTANTS', targetAssistant: sec });
        } catch (e) {}

        setSuccessModal({
          isOpen: true,
          message: `✅ ${secBills.length} பில்கள் வெற்றிகரமாக ${secName} Dashboard-க்கு அனுப்பப்பட்டன!`
        });
        setSelectedBills(new Set());
        await fetchBills();
      } else {
        setError(data.message || 'Failed to forward bills');
      }
    } catch (err) {
      console.error('Error forwarding section bills:', err);
      setError('Connection error');
    } finally {
      setIsRouting(false);
    }
  };

  const handleBulkForwardToAssistant = async (targetSec = 'AUTO') => {
    if (selectedBills.size === 0) {
      alert('தயவுசெய்து பில்களை தேர்ந்தெடுக்கவும்! (Please select bills)');
      return;
    }

    const selectedList = bills.filter(b => selectedBills.has(b.id));
    if (targetSec === 'AUTO') {
      await handleAutoSplitAndForward(selectedList);
      return;
    }

    const secName = targetSec === 'A1' ? 'Assistant 1 (B1)' :
                    targetSec === 'A2' ? 'Assistant 2 (B2)' :
                    targetSec === 'A3' ? 'Assistant 3 (B3)' : 'CMCHIS (A4)';

    if (!window.confirm(`தேர்ந்தெடுக்கப்பட்ட ${selectedList.length} பில்களை "${secName}" Dashboard-க்கு அனுப்பவா?`)) return;

    setIsRouting(true);
    try {
      const ids = selectedList.map(b => b.id).filter(Boolean);
      const regNos = selectedList.map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : '').filter(Boolean);

      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids,
          regNos,
          targetStage: targetSec === 'CMCHIS' ? 'A4' : targetSec,
          action: 'FORWARD',
          sourceAssistant: 'MASTER',
          reason: `Bulk forwarded to ${secName} Dashboard`
        })
      });
      const data = await res.json();
      if (data && data.success) {
        try {
          const bc = new BroadcastChannel('hospital_sync_channel');
          bc.postMessage({ type: 'BILLS_ROUTED_TO_ASSISTANTS', targetAssistant: targetSec });
        } catch (e) {}

        setSuccessModal({
          isOpen: true,
          message: `✅ ${selectedList.length} பில்கள் வெற்றிகரமாக ${secName} Dashboard-க்கு அனுப்பப்பட்டன!`
        });
        setSelectedBills(new Set());
        await fetchBills();
      } else {
        setError(data.message || 'Failed to forward bills');
      }
    } catch (err) {
      console.error('Error in bulk forward:', err);
      setError('Connection error');
    } finally {
      setIsRouting(false);
    }
  };

  const handleSingleForwardToAssistant = async (bill) => {
    const sec = getBillSectionKey(bill);
    const secName = sec === 'A1' ? 'Assistant 1 (B1)' :
                    sec === 'A2' ? 'Assistant 2 (B2)' :
                    sec === 'A3' ? 'Assistant 3 (B3)' : 'CMCHIS (A4)';

    const displayNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
    if (!window.confirm(`பில் "${displayNo}" ஐ "${secName}" Dashboard-க்கு அனுப்பவா?`)) return;

    setIsRouting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: bill.id ? [bill.id] : [],
          regNos: bill.billRegisterNo ? [String(bill.billRegisterNo).trim()] : [],
          targetStage: sec === 'CMCHIS' ? 'A4' : sec,
          action: 'FORWARD',
          sourceAssistant: 'MASTER',
          reason: `Forwarded to ${secName} Dashboard`
        })
      });
      const data = await res.json();
      if (data && data.success) {
        try {
          const bc = new BroadcastChannel('hospital_sync_channel');
          bc.postMessage({ type: 'BILLS_ROUTED_TO_ASSISTANTS', targetAssistant: sec });
        } catch (e) {}

        setSuccessModal({
          isOpen: true,
          message: `✅ பில் "${displayNo}" வெற்றிகரமாக ${secName} Dashboard-க்கு அனுப்பப்பட்டது!`
        });
        await fetchBills();
      } else {
        setError(data.message || 'Failed to forward bill');
      }
    } catch (err) {
      console.error('Error forwarding single bill:', err);
      setError('Connection error');
    } finally {
      setIsRouting(false);
    }
  };

  const exportSpecificBills = (billsList, filename) => {
    // 1. Group bills by company
    const groups = {};
    billsList.forEach(b => {
      const cKey = b.companyNameAndAddress || 'Unknown Company';
      if (!groups[cKey]) {
        groups[cKey] = [];
      }
      groups[cKey].push(b);
    });

    // 2. Build the AOA sheet data
    const aoaData = [];

    // Helper to format date
    const formatDateStr = (dateStr) => {
      if (!dateStr) return '';
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    };

    const abstractRows = [];
    let companySl = 1;

    Object.keys(groups).forEach(companyKey => {
      const companyBills = groups[companyKey];

      // Sort company bills by invoiceNo ascending, then invoiceDate
      companyBills.sort((a, b) => {
        const invCompare = (a.invoiceNo || '').localeCompare(b.invoiceNo || '', undefined, {numeric: true, sensitivity: 'base'});
        if (invCompare !== 0) return invCompare;
        return (a.invoiceDate || '').localeCompare(b.invoiceDate || '');
      });

      // Add Company Title Row
      aoaData.push([`Title: ${companyKey}`]);
      
      // Add Headers Row
      aoaData.push([
        'Sl.No',
        'Company Name',
        'Bill Register No',
        'Invoice No',
        'Date',
        'Sub Head',
        'Detail Head',
        'Amount',
        'Running Total Amount'
      ]);

      let runningTotal = 0;
      let minDate = null;
      let maxDate = null;

      companyBills.forEach((b, index) => {
        const amt = parseFloat(b.amount) || 0;
        runningTotal += amt;

        // Date range calculation for Abstract
        const dateVal = b.invoiceDate || b.receivedDate;
        if (dateVal) {
          const dObj = new Date(dateVal);
          if (!isNaN(dObj.getTime())) {
            if (!minDate || dObj < minDate) minDate = dObj;
            if (!maxDate || dObj > maxDate) maxDate = dObj;
          }
        }

        aoaData.push([
          index + 1,
          companyKey.substring(0, 20),
          b.billRegisterNo || '',
          b.invoiceNo || '',
          b.invoiceDate || '',
          getSubHead(b),
          getDetailHead(b),
          amt,
          runningTotal
        ]);
      });

      // Prepare Abstract Row for this company
      const periodStr = (minDate && maxDate) 
        ? `${formatDateStr(minDate)} to ${formatDateStr(maxDate)}`
        : '-';
      
      abstractRows.push([
        companySl++,
        companyKey.substring(0, 20),
        periodStr,
        runningTotal
      ]);

      // Add a couple of empty rows for spacing between companies
      aoaData.push([]);
      aoaData.push([]);
    });

    // 3. Add the Abstract Report at the bottom
    aoaData.push(['Abstract Report']);
    aoaData.push([
      'Sl.No',
      'Company Name',
      'Period From and Upto',
      'Amount'
    ]);

    abstractRows.forEach(row => {
      aoaData.push(row);
    });

    // 4. Create and Save Workbook
    const worksheet = XLSX.utils.aoa_to_sheet(aoaData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, filename.substring(0, 30));
    XLSX.writeFile(workbook, `${filename}_Report.xlsx`);
  };

  const handleExportAllBills = () => {
    exportSpecificBills(bills, "All_Filtered_Bills");
  };

  const handleExportPendingBills = () => {
    const pending = bills.filter(b => !b.pendingPaid || b.pendingPaid === 'Pending');
    exportSpecificBills(pending, "Pending_Pay_Bills");
  };

  const handleExportPaidBills = () => {
    const paid = bills.filter(b => b.pendingPaid === 'Paid');
    exportSpecificBills(paid, "Paid_Bills");
  };

  // ── Filter helpers ──────────────────────────────────────────────────────────
  const uniqueCompanies = useMemo(() => {
    const companies = new Set();
    bills.forEach(b => {
      if (b.companyNameAndAddress) {
        const name = b.companyNameAndAddress.split(',')[0].trim();
        if (name) companies.add(name);
      }
    });
    return Array.from(companies).sort();
  }, [bills]);

  const addFilter = () => setFilters([...filters, { column: 'All Columns', value: '' }]);

  const removeFilter = (i) => {
    const next = filters.filter((_, idx) => idx !== i);
    setFilters(next.length ? next : [{ column: 'All Columns', value: '' }]);
  };

  const updateFilter = (i, field, val) => {
    const next = [...filters];
    next[i][field] = val;
    setFilters(next);
  };

  const getFilteredBills = () => bills.filter(bill => {
    // 1. Section filtering (ALL or Assistant 1, Assistant 2, Assistant 3, CMCHIS)
    if (selectedSection && selectedSection !== 'ALL') {
      const bSec = getBillSectionKey(bill);
      if (bSec !== selectedSection) return false;
    }

    // 2. Sub-tab filtering (Active Master [Pending] vs Paid List vs Audit History [All])
    if (activeMasterTab === 'active_master') {
      if (isBillPaid(bill)) return false;
    } else if (activeMasterTab === 'paid_list') {
      if (!isBillPaid(bill)) return false;
    }

    // 3. Stats quick filter
    if (activeStatsFilter === 'forwarded') {
      if (!bill.billForwardTo || ['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(bill.billStatus)) return false;
    } else if (activeStatsFilter === 'forward_to_stock') {
      if (bill.billForwardTo && !['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(bill.billStatus)) return false;
    } else if (activeStatsFilter === 'approved') {
      if (bill.billStatus !== 'APPROVED') return false;
    } else if (activeStatsFilter === 'rejected') {
      if (!bill.billStatus || !bill.billStatus.startsWith('REJECTED')) return false;
    } else if (activeStatsFilter === 'paid') {
      if (!isBillPaid(bill)) return false;
    } else if (activeStatsFilter === 'process') {
      if (bill.pendingPaid !== 'Process') return false;
    }

    // 4. Advanced search filters
    return filters.every(filter => {
      const q = filter.value ? filter.value.toLowerCase().trim() : '';
      if (!q) return true;
      const m = v => v != null && v.toString().toLowerCase().includes(q);
      
      const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
      const cName = parts[0] || '';
      const cAddr = parts.length > 1 ? parts.slice(1).join(', ') : '';

      // Smart company name match to avoid "TEST" query matching "TEST2"
      const companyNameMatch = (() => {
        const cLower = cName.toLowerCase();
        if (cLower === q) return true;
        const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const escapedQ = escapeRegExp(q);
        const hasExactCompany = bills.some(billItem => {
          if (!billItem) return false;
          const p = billItem.companyNameAndAddress ? billItem.companyNameAndAddress.split(', ') : [''];
          return (p[0] || '').toLowerCase().trim() === q;
        });
        if (hasExactCompany) {
          return new RegExp('\\b' + escapedQ + '\\b', 'i').test(cName);
        }
        return cLower.includes(q);
      })();

      if (filter.column === 'All Columns') {
        return (
          m(bill.billRegisterNo) || m(bill.receivedDate) ||
          companyNameMatch || m(cAddr) || m(bill.invoiceNo) ||
          m(bill.invoiceDate) || m(bill.amount) ||
          m(bill.supplyOrderNo) || m(bill.supplyOrderDate) ||
          m(getSubHead(bill)) || m(getDetailHead(bill)) || m(bill.billForwardTo)
        );
      }
      
      if (filter.column === 'Company Name') {
        return companyNameMatch;
      }

      const map = {
        'Bill Register No': bill.billRegisterNo,
        'Received Date': bill.receivedDate,
        'Address': cAddr,
        'Invoice No': bill.invoiceNo,
        'Invoice Date': bill.invoiceDate,
        'Amount': bill.amount,
        'Supply Order No': bill.supplyOrderNo,
        'Supply Order Date': bill.supplyOrderDate,
        'Sub Head': getSubHead(bill),
        'Detail Head': getDetailHead(bill),
        'Forwarded To': bill.billForwardTo,
        'Stock Book': bill.stockBookName,
        'Page No': bill.stockBookPageNo,
        'Payment Status': bill.pendingPaid || (isBillPaid(bill) ? 'Paid' : 'Pending'),
        'Payment Mode': bill.paymentMode,
        'Cheque/Token': bill.paymentChequeTokenNo,
        'Where the Bills In': (() => {
          const s = bill.billStatus || 'PENDING';
          if (s === 'REGISTERING') return 'Bill Register Section';
          if (s === 'PENDING') return 'Distribute Section';
          if (s === 'FORWARDED_TO_STOCK_OFFICER') return bill.billForwardTo ? `Stock Section (${bill.billForwardTo})` : 'Stock Section';
          if (s === 'REJECTED_BY_STOCK') return 'Distribute Section (Rejected by Stock)';
          if (s === 'FORWARDED_TO_DISTRIBUTE') return 'Distribute Section (From Stock)';
          if (s === 'APPROVED') return 'Accounts / Completed Section';
          if (s === 'REJECTED_BY_DISTRIBUTE') return 'Distribute Section (Rejected by DO)';
          return s;
        })(),
        'Bill Status': bill.billStatus,
      };
      return m(map[filter.column] ?? null);
    });
  });

  const calculatePendingDays = (bill) => {
    if (isBillPaid(bill)) {
      return 'Paid';
    }
    const dateStr = bill.invoiceDate || bill.receivedDate || bill.createdAt;
    if (!dateStr) return '0 Days';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '0 Days';
    const now = new Date();
    const diffDays = Math.max(0, Math.floor((now - d) / (1000 * 60 * 60 * 24)));
    return `${diffDays} Days`;
  };

  const getSubNo = (bill) => {
    if (bill.invoiceSubNo) return bill.invoiceSubNo;
    if (bill.invoiceNo && typeof bill.invoiceNo === 'string' && bill.invoiceNo.includes('/')) {
      return bill.invoiceNo.split('/')[0];
    }
    return '—';
  };

  const displayBills = getFilteredBills();

  let cumulativeTotal = 0;
  const displayBillsWithRunning = displayBills.map(b => {
    const amt = Math.round(parseFloat(b.amount) || 0);
    cumulativeTotal += amt;
    return {
      ...b,
      runningTotalAmount: cumulativeTotal
    };
  });

  const MASTER_28_COLUMNS = [
    '1: Master Fields (Sl.No)',
    '2: Bill Reg No. / BR No.',
    '3: Received Date (DD/MM/YYYY or NIL)',
    '4: Company Name',
    '5: Address',
    '6: Invoice sub No',
    '7: Invoice No',
    '8: Invoice Date (DD/MM/YYYY)',
    '9: Invoice Amount (₹)',
    '10: Running Total (₹)',
    '11: Pending Days',
    '12: Supply Order No.',
    '13: Supply Order Date (DD/MM/YYYY)',
    '14: Sub Head',
    '15: Detail Head',
    '16: Status-Billing entry (Rd)',
    '17: Status-Stock officer (Rd)',
    '18: Status-Record clerk (Rd)',
    '19: Status-Assistant (Rd)',
    '20: Status-superintendent (Rd)',
    '21: Status-JAO (Rd)',
    '22: Batch No. (தொகுதி எண்)',
    '23: Batch Amount ₹',
    '24: Paid Date (DD/MM/YYYY)',
    '25: Cheque / Token No.',
    '26: Stage / Status',
    '27: Actions',
    '28: Delete'
  ];

  return (
    <div style={{ padding: '1.5rem', height: '100%', overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {onBackToDash && (
          <button
            onClick={onBackToDash}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #6366f1', backgroundColor: 'transparent', color: '#4f46e5', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
          >
            <ArrowLeft size={15} /> Back
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <BookOpen size={24} style={{ color: '#4f46e5' }} />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: '800', color: '#1e293b' }}>
              {isAssistantView 
                ? (selectedSection === 'A1' ? 'ASSISTANT 1 (B1) MASTER FILE' :
                   selectedSection === 'A2' ? 'ASSISTANT 2 (B2) MASTER FILE' :
                   selectedSection === 'A3' ? 'ASSISTANT 3 (B3) MASTER FILE' :
                   selectedSection === 'CMCHIS' ? 'CMCHIS (A4) MASTER FILE' : 'SECTION MASTER FILE')
                : 'JAO LEVEL MASTER – Permanent Record'}
            </h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
              Complete 28-Column Master File Register (Col 1 to 28 • A to AB)
            </p>
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={handleClearAll}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #ef4444', backgroundColor: '#fef2f2', color: '#dc2626', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
          >
            <Trash2 size={14} /> Clear All Data
          </button>
          <button
            onClick={handleExportPendingBills}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #fde68a', backgroundColor: '#fefce8', color: '#854d0e', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
          >
            <Download size={14} /> Export Pending
          </button>
          <button
            onClick={handleExportPaidBills}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #a7f3d0', backgroundColor: '#ecfdf5', color: '#059669', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
          >
            <Download size={14} /> Export Paid
          </button>
          <button
            onClick={handleExportAllBills}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #c7d2fe', backgroundColor: '#eef2ff', color: '#3730a3', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
          >
            <Download size={14} /> Export All
          </button>
          <button
            onClick={fetchBills}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #6366f1', backgroundColor: '#eef2ff', color: '#4f46e5', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* SECTION TABS: JAO Central Master vs Assistant 1, 2, 3, CMCHIS */}
      {!isAssistantView ? (
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', backgroundColor: '#f8fafc', padding: '0.6rem', borderRadius: '0.6rem', border: '1.5px solid #e2e8f0', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              onClick={() => setSelectedSection('ALL')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                borderRadius: '0.4rem',
                border: selectedSection === 'ALL' ? '2.5px solid #4f46e5' : '1px solid #cbd5e1',
                backgroundColor: selectedSection === 'ALL' ? '#4f46e5' : '#ffffff',
                color: selectedSection === 'ALL' ? '#ffffff' : '#334155',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '0.85rem',
                boxShadow: selectedSection === 'ALL' ? '0 3px 8px rgba(79, 70, 229, 0.25)' : 'none'
              }}
            >
              🏢 JAO Central Master (அனைத்து பிரிவுகளும்)
              <span style={{ backgroundColor: selectedSection === 'ALL' ? '#ffffff' : '#e0e7ff', color: selectedSection === 'ALL' ? '#4f46e5' : '#3730a3', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
                {bills.length}
              </span>
            </button>

            <button
              onClick={() => setSelectedSection('A1')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                borderRadius: '0.4rem',
                border: selectedSection === 'A1' ? '2.5px solid #0284c7' : '1px solid #cbd5e1',
                backgroundColor: selectedSection === 'A1' ? '#0284c7' : '#ffffff',
                color: selectedSection === 'A1' ? '#ffffff' : '#334155',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '0.85rem',
                boxShadow: selectedSection === 'A1' ? '0 3px 8px rgba(2, 132, 199, 0.25)' : 'none'
              }}
            >
              👤 Assistant 1 (B1) Master
              <span style={{ backgroundColor: selectedSection === 'A1' ? '#ffffff' : '#e0f2fe', color: selectedSection === 'A1' ? '#0284c7' : '#0369a1', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
                {bills.filter(b => getBillSectionKey(b) === 'A1').length}
              </span>
            </button>

            <button
              onClick={() => setSelectedSection('A2')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                borderRadius: '0.4rem',
                border: selectedSection === 'A2' ? '2.5px solid #0d9488' : '1px solid #cbd5e1',
                backgroundColor: selectedSection === 'A2' ? '#0d9488' : '#ffffff',
                color: selectedSection === 'A2' ? '#ffffff' : '#334155',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '0.85rem',
                boxShadow: selectedSection === 'A2' ? '0 3px 8px rgba(13, 148, 136, 0.25)' : 'none'
              }}
            >
              👤 Assistant 2 (B2) Master
              <span style={{ backgroundColor: selectedSection === 'A2' ? '#ffffff' : '#ccfbf1', color: selectedSection === 'A2' ? '#0d9488' : '#0f766e', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
                {bills.filter(b => getBillSectionKey(b) === 'A2').length}
              </span>
            </button>

            <button
              onClick={() => setSelectedSection('A3')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                borderRadius: '0.4rem',
                border: selectedSection === 'A3' ? '2.5px solid #d97706' : '1px solid #cbd5e1',
                backgroundColor: selectedSection === 'A3' ? '#d97706' : '#ffffff',
                color: selectedSection === 'A3' ? '#ffffff' : '#334155',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '0.85rem',
                boxShadow: selectedSection === 'A3' ? '0 3px 8px rgba(217, 119, 6, 0.25)' : 'none'
              }}
            >
              👤 Assistant 3 (B3) Master
              <span style={{ backgroundColor: selectedSection === 'A3' ? '#ffffff' : '#fef3c7', color: selectedSection === 'A3' ? '#d97706' : '#b45309', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
                {bills.filter(b => getBillSectionKey(b) === 'A3').length}
              </span>
            </button>

            <button
              onClick={() => setSelectedSection('CMCHIS')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                borderRadius: '0.4rem',
                border: selectedSection === 'CMCHIS' ? '2.5px solid #7c3aed' : '1px solid #cbd5e1',
                backgroundColor: selectedSection === 'CMCHIS' ? '#7c3aed' : '#ffffff',
                color: selectedSection === 'CMCHIS' ? '#ffffff' : '#334155',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '0.85rem',
                boxShadow: selectedSection === 'CMCHIS' ? '0 3px 8px rgba(124, 58, 237, 0.25)' : 'none'
              }}
            >
              🏥 CMCHIS (A4) Master
              <span style={{ backgroundColor: selectedSection === 'CMCHIS' ? '#ffffff' : '#ede9fe', color: selectedSection === 'CMCHIS' ? '#7c3aed' : '#6d28d9', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
                {bills.filter(b => getBillSectionKey(b) === 'CMCHIS').length}
              </span>
            </button>
          </div>

          {/* Master "Auto-Split & Send to Dashboards" Button */}
          <button
            onClick={() => handleAutoSplitAndForward()}
            disabled={isRouting}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.55rem 1.15rem',
              borderRadius: '0.5rem',
              border: 'none',
              background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
              color: '#ffffff',
              cursor: isRouting ? 'wait' : 'pointer',
              fontWeight: '800',
              fontSize: '0.88rem',
              boxShadow: '0 3px 10px rgba(16, 185, 129, 0.35)',
              whiteSpace: 'nowrap'
            }}
            title="பில்களை பிரித்து அந்தந்த சம்மந்தப்பட்ட Assistant Dashboard-க்கு அனுப்பவும்"
          >
            {isRouting ? '⏳ அனுப்புகிறது...' : '🚀 பிரித்து சம்மந்தப்பட்ட Dashboard-க்கு அனுப்பவும்'}
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', backgroundColor: '#eef2ff', padding: '0.75rem 1.25rem', borderRadius: '0.6rem', border: '1.5px solid #c7d2fe' }}>
          <BookOpen size={20} color="#4f46e5" />
          <div>
            <div style={{ fontWeight: '800', color: '#3730a3', fontSize: '1rem' }}>
              {selectedSection === 'A1' ? 'Assistant 1 (B1) Master File Register' :
               selectedSection === 'A2' ? 'Assistant 2 (B2) Master File Register' :
               selectedSection === 'A3' ? 'Assistant 3 (B3) Master File Register' :
               selectedSection === 'CMCHIS' ? 'CMCHIS (A4) Master File Register' : 'Section Master File Register'}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#6366f1' }}>
              இந்த பிரிவுக்காக ஒதுக்கப்பட்ட பில்களின் நிரந்தர மாஸ்டர் பதிவு (28 Columns)
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED SECTION ACTION & ROUTING BAR */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '1rem',
        backgroundColor: selectedSection === 'A1' ? '#f0f9ff' :
                         selectedSection === 'A2' ? '#f0fdfa' :
                         selectedSection === 'A3' ? '#fffbeb' :
                         selectedSection === 'CMCHIS' ? '#faf5ff' : '#f8fafc',
        padding: '0.75rem 1.25rem',
        borderRadius: '0.6rem',
        border: `1.5px solid ${
          selectedSection === 'A1' ? '#bae6fd' :
          selectedSection === 'A2' ? '#99f6e4' :
          selectedSection === 'A3' ? '#fde68a' :
          selectedSection === 'CMCHIS' ? '#e9d5ff' : '#cbd5e1'
        }`,
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.25rem' }}>
            {selectedSection === 'A1' ? '👤' :
             selectedSection === 'A2' ? '👤' :
             selectedSection === 'A3' ? '👤' :
             selectedSection === 'CMCHIS' ? '🏥' : '🏢'}
          </span>
          <div>
            <div style={{ fontWeight: '800', color: '#1e293b', fontSize: '0.95rem' }}>
              {selectedSection === 'ALL' ? '🏢 JAO Central Master — பில்களை பிரித்து அனுப்பும் பகுதி' :
               selectedSection === 'A1' ? '👤 Assistant 1 (B1) Master — பில்கள் பதிவு' :
               selectedSection === 'A2' ? '👤 Assistant 2 (B2) Master — பில்கள் பதிவு' :
               selectedSection === 'A3' ? '👤 Assistant 3 (B3) Master — பில்கள் பதிவு' :
               '🏥 CMCHIS (A4) Master — பில்கள் பதிவு'}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
              {selectedSection === 'ALL'
                ? `மொத்தம் ${bills.filter(b => !isBillPaid(b)).length} பில்கள் காத்திருப்பில் உள்ளன. பில்களை பிரித்து அந்தந்த Assistant Dashboard-களுக்கு அனுப்பலாம்.`
                : `இந்த பிரிவில் ${bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b)).length} பில்கள் காத்திருப்பில் உள்ளன.`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {selectedSection === 'ALL' ? (
            <>
              <button
                onClick={() => handleForwardSection('A1')}
                disabled={isRouting || bills.filter(b => getBillSectionKey(b) === 'A1' && !isBillPaid(b)).length === 0}
                style={{ padding: '0.45rem 0.85rem', borderRadius: '0.4rem', border: '1px solid #0284c7', backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                title="Forward all Assistant 1 bills to B1 Dashboard"
              >
                👤 B1 Dashboard ({bills.filter(b => getBillSectionKey(b) === 'A1' && !isBillPaid(b)).length})
              </button>
              <button
                onClick={() => handleForwardSection('A2')}
                disabled={isRouting || bills.filter(b => getBillSectionKey(b) === 'A2' && !isBillPaid(b)).length === 0}
                style={{ padding: '0.45rem 0.85rem', borderRadius: '0.4rem', border: '1px solid #0d9488', backgroundColor: '#ccfbf1', color: '#0f766e', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                title="Forward all Assistant 2 bills to B2 Dashboard"
              >
                👤 B2 Dashboard ({bills.filter(b => getBillSectionKey(b) === 'A2' && !isBillPaid(b)).length})
              </button>
              <button
                onClick={() => handleForwardSection('A3')}
                disabled={isRouting || bills.filter(b => getBillSectionKey(b) === 'A3' && !isBillPaid(b)).length === 0}
                style={{ padding: '0.45rem 0.85rem', borderRadius: '0.4rem', border: '1px solid #d97706', backgroundColor: '#fef3c7', color: '#b45309', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                title="Forward all Assistant 3 bills to B3 Dashboard"
              >
                👤 B3 Dashboard ({bills.filter(b => getBillSectionKey(b) === 'A3' && !isBillPaid(b)).length})
              </button>
              <button
                onClick={() => handleForwardSection('CMCHIS')}
                disabled={isRouting || bills.filter(b => getBillSectionKey(b) === 'CMCHIS' && !isBillPaid(b)).length === 0}
                style={{ padding: '0.45rem 0.85rem', borderRadius: '0.4rem', border: '1px solid #7c3aed', backgroundColor: '#ede9fe', color: '#6d28d9', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                title="Forward all CMCHIS bills to CMCHIS (A4) Dashboard"
              >
                🏥 CMCHIS (A4) Dashboard ({bills.filter(b => getBillSectionKey(b) === 'CMCHIS' && !isBillPaid(b)).length})
              </button>
              <button
                onClick={() => handleAutoSplitAndForward()}
                disabled={isRouting || bills.filter(b => !isBillPaid(b)).length === 0}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.5rem 1.1rem',
                  borderRadius: '0.45rem',
                  border: 'none',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontWeight: '800',
                  fontSize: '0.85rem',
                  cursor: isRouting ? 'wait' : 'pointer',
                  boxShadow: '0 2px 6px rgba(5, 150, 105, 0.3)'
                }}
              >
                {isRouting ? '⏳ அனுப்புகிறது...' : '🚀 அனைத்தையும் பிரித்து Dashboard-க்கு அனுப்பவும்'}
              </button>
            </>
          ) : (
            <button
              onClick={() => handleForwardSection(selectedSection)}
              disabled={isRouting || bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b)).length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 1.25rem',
                borderRadius: '0.45rem',
                border: 'none',
                backgroundColor: bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b)).length === 0 ? '#94a3b8' :
                  selectedSection === 'A1' ? '#0284c7' :
                  selectedSection === 'A2' ? '#0d9488' :
                  selectedSection === 'A3' ? '#d97706' : '#7c3aed',
                color: '#ffffff',
                fontWeight: '800',
                fontSize: '0.88rem',
                cursor: (isRouting || bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b)).length === 0) ? 'not-allowed' : 'pointer',
                boxShadow: bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b)).length === 0 ? 'none' : '0 3px 8px rgba(0,0,0,0.2)'
              }}
            >
              {isRouting ? '⏳ அனுப்புகிறது...' : `📤 ${selectedSection === 'CMCHIS' ? 'CMCHIS (A4)' : selectedSection === 'A1' ? 'Assistant 1 (B1)' : selectedSection === 'A2' ? 'Assistant 2 (B2)' : 'Assistant 3 (B3)'} Dashboard-க்கு அனுப்பவும் (${bills.filter(b => getBillSectionKey(b) === selectedSection && !isBillPaid(b)).length})`}
            </button>
          )}
        </div>
      </div>

      {/* MASTER SUB-TABS: Active Master / Paid List / Audit History */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
        <button
          onClick={() => setActiveMasterTab('active_master')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.5rem 1.1rem',
            borderRadius: '0.4rem',
            border: 'none',
            backgroundColor: activeMasterTab === 'active_master' ? '#eff6ff' : 'transparent',
            color: activeMasterTab === 'active_master' ? '#1d4ed8' : '#64748b',
            borderBottom: activeMasterTab === 'active_master' ? '3px solid #2563eb' : 'none',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '0.9rem'
          }}
        >
          📋 Active Master (Pending Bills)
          <span style={{ backgroundColor: activeMasterTab === 'active_master' ? '#2563eb' : '#e2e8f0', color: activeMasterTab === 'active_master' ? '#ffffff' : '#475569', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
            {bills.filter(b => (selectedSection === 'ALL' || getBillSectionKey(b) === selectedSection) && !isBillPaid(b)).length}
          </span>
        </button>

        <button
          onClick={() => setActiveMasterTab('paid_list')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.5rem 1.1rem',
            borderRadius: '0.4rem',
            border: 'none',
            backgroundColor: activeMasterTab === 'paid_list' ? '#f0fdf4' : 'transparent',
            color: activeMasterTab === 'paid_list' ? '#15803d' : '#64748b',
            borderBottom: activeMasterTab === 'paid_list' ? '3px solid #16a34a' : 'none',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '0.9rem'
          }}
        >
          💰 Paid List (Completed Payment Records)
          <span style={{ backgroundColor: activeMasterTab === 'paid_list' ? '#16a34a' : '#e2e8f0', color: activeMasterTab === 'paid_list' ? '#ffffff' : '#475569', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
            {bills.filter(b => (selectedSection === 'ALL' || getBillSectionKey(b) === selectedSection) && isBillPaid(b)).length}
          </span>
        </button>

        <button
          onClick={() => setActiveMasterTab('audit_history')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.5rem 1.1rem',
            borderRadius: '0.4rem',
            border: 'none',
            backgroundColor: activeMasterTab === 'audit_history' ? '#fdf2f8' : 'transparent',
            color: activeMasterTab === 'audit_history' ? '#be185d' : '#64748b',
            borderBottom: activeMasterTab === 'audit_history' ? '3px solid #db2777' : 'none',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '0.9rem'
          }}
        >
          🏛️ Permanent Master Record (Audit History)
          <span style={{ backgroundColor: activeMasterTab === 'audit_history' ? '#db2777' : '#e2e8f0', color: activeMasterTab === 'audit_history' ? '#ffffff' : '#475569', fontSize: '0.75rem', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '800' }}>
            {bills.filter(b => (selectedSection === 'ALL' || getBillSectionKey(b) === selectedSection)).length}
          </span>
        </button>
      </div>

      {/* Stats bar */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <div 
          onClick={() => setActiveStatsFilter('all')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#eef2ff', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'all' ? '2.5px solid #4f46e5' : '1.5px solid #c7d2fe', boxShadow: activeStatsFilter === 'all' ? '0 4px 12px rgba(79,70,229,0.15)' : 'none' }}
        >
          <BookOpen size={20} color="#4f46e5" />
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#3730a3', lineHeight: 1 }}>{totalElements}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#6366f1' }}>Total Bills</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('forwarded')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#f0fdf4', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'forwarded' ? '2.5px solid #16a34a' : '1.5px solid #bbf7d0', boxShadow: activeStatsFilter === 'forwarded' ? '0 4px 12px rgba(22,163,74,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>📤</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#14532d', lineHeight: 1 }}>{bills.filter(b => !!b.billForwardTo && !['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(b.billStatus)).length}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#16a34a' }}>Forwarded</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('forward_to_stock')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#f0fdf4', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'forward_to_stock' ? '2.5px solid #16a34a' : '1.5px solid #86efac', boxShadow: activeStatsFilter === 'forward_to_stock' ? '0 4px 12px rgba(22,163,74,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>🟢</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#14532d', lineHeight: 1 }}>{bills.filter(b => !b.billForwardTo || ['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(b.billStatus)).length}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#16a34a' }}>Forward to Stock Officer</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('approved')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#f0fdf4', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'approved' ? '2.5px solid #16a34a' : '1.5px solid #86efac', boxShadow: activeStatsFilter === 'approved' ? '0 4px 12px rgba(22,163,74,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>✅</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#14532d', lineHeight: 1 }}>{bills.filter(b => b.billStatus === 'APPROVED').length}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#16a34a' }}>Approved</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('rejected')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#fef2f2', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'rejected' ? '2.5px solid #dc2626' : '1.5px solid #fca5a5', boxShadow: activeStatsFilter === 'rejected' ? '0 4px 12px rgba(220,38,38,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>❌</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#7f1d1d', lineHeight: 1 }}>{bills.filter(b => b.billStatus && b.billStatus.startsWith('REJECTED')).length}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#dc2626' }}>Rejected</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('paid')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#f0fdf4', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'paid' ? '2.5px solid #16a34a' : '1.5px solid #86efac', boxShadow: activeStatsFilter === 'paid' ? '0 4px 12px rgba(22,163,74,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>💰</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#14532d', lineHeight: 1 }}>{bills.filter(b => b.pendingPaid === 'Paid').length}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#16a34a' }}>Paid</div>
          </div>
        </div>

        <div 
          onClick={() => setActiveStatsFilter('pending_pay')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#fefce8', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'pending_pay' ? '2.5px solid #ca8a04' : '1.5px solid #fef08a', boxShadow: activeStatsFilter === 'pending_pay' ? '0 4px 12px rgba(202,138,4,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>⏳</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{bills.filter(b => b.billStatus !== 'APPROVED').length}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#ca8a04' }}>Pending Pay</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('pending_pay')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#fff1f2', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'pending_pay' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', boxShadow: activeStatsFilter === 'pending_pay' ? '0 4px 12px rgba(225,29,72,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>💰</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
              ₹{Math.round(bills.filter(b => b.billStatus !== 'APPROVED').reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0)).toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Pending Amount</div>
          </div>
        </div>
        <div 
          onClick={() => setActiveStatsFilter('all')}
          style={{ cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#eef2ff', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeStatsFilter === 'all' ? '2.5px solid #6366f1' : '1.5px solid #c7d2fe', boxShadow: activeStatsFilter === 'all' ? '0 4px 12px rgba(99,102,241,0.15)' : 'none' }}
        >
          <div style={{ fontSize: '1.25rem' }}>💵</div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#3730a3', lineHeight: 1 }}>
              ₹{Math.round(bills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0)).toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#6366f1' }}>Total Bill Amount</div>
          </div>
        </div>
      </div>

      {/* Advanced Filters */}
      <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', maxWidth: '700px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
          <span style={{ fontWeight: '700', fontSize: '0.9rem', color: '#1e293b' }}>Advanced Filters</span>
        </div>
        {filters.map((filter, idx) => (
          <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder={`Search by ${filter.column}...`}
              value={filter.value}
              onChange={e => updateFilter(idx, 'value', e.target.value)}
              list={filter.column === 'Company Name' ? 'company-suggestions' : undefined}
              style={{ flexGrow: 1, padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', minWidth: '150px', outline: 'none' }}
            />
            {filter.column === 'Company Name' && (
              <datalist id="company-suggestions">
                {uniqueCompanies.map(c => <option key={c} value={c} />)}
              </datalist>
            )}
            <select
              value={filter.column}
              onChange={e => updateFilter(idx, 'column', e.target.value)}
              style={{ padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', backgroundColor: 'white', minWidth: '150px' }}
            >
              <option value="All Columns">All Columns</option>
              {FILTER_COLUMNS.map(col => <option key={col} value={col}>{col}</option>)}
            </select>
            {filters.length > 1 && (
              <button onClick={() => removeFilter(idx)} style={{ padding: '0.5rem 0.65rem', borderRadius: '0.4rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem' }}>✕</button>
            )}
          </div>
        ))}
        <button onClick={addFilter} style={{ padding: '0.35rem 0.85rem', borderRadius: '0.4rem', border: '1px dashed #6366f1', backgroundColor: 'transparent', color: '#4f46e5', cursor: 'pointer', fontWeight: '600', fontSize: '0.82rem', marginTop: '0.25rem' }}>
          + Add Filter
        </button>
      </div>

      {/* Error */}
      {error && <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', fontWeight: '600' }}>{error}</div>}

      {/* Bulk Action Bar */}
      {selectedBills.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.85rem 1.25rem', backgroundColor: '#eef2ff', border: '2px solid #6366f1', borderRadius: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: '700', color: '#3730a3', fontSize: '0.9rem' }}>✓ {selectedBills.size} bill{selectedBills.size > 1 ? 's' : ''} selected</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginLeft: 'auto', flexWrap: 'wrap' }}>
            {/* Quick Auto-Split to Respective Assistant Dashboards */}
            <button
              onClick={() => handleBulkForwardToAssistant('AUTO')}
              disabled={isRouting}
              style={{
                padding: '0.5rem 1.15rem',
                backgroundColor: '#059669',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '700',
                fontSize: '0.88rem',
                cursor: isRouting ? 'wait' : 'pointer',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 6px rgba(5, 150, 105, 0.3)'
              }}
              title="தேர்ந்தெடுக்கப்பட்ட பில்களை அவற்றின் பிரிவுக்கேற்ப அந்தந்த Assistant Dashboard-க்கு அனுப்பவும்"
            >
              {isRouting ? '⏳ அனுப்புகிறது...' : `🚀 பிரித்து Dashboard-க்கு அனுப்பவும் (${selectedBills.size})`}
            </button>

            {/* Target Assistant Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <select
                value={bulkTargetAssistant}
                onChange={e => setBulkTargetAssistant(e.target.value)}
                style={{ padding: '0.5rem 0.8rem', border: '2px solid #059669', borderRadius: '0.5rem', fontSize: '0.88rem', outline: 'none', backgroundColor: 'white', color: '#065f46', fontWeight: '700', cursor: 'pointer' }}
              >
                <option value="AUTO">🎯 Auto (Respective Section)</option>
                <option value="A1">👤 Assistant 1 (B1)</option>
                <option value="A2">👤 Assistant 2 (B2)</option>
                <option value="A3">👤 Assistant 3 (B3)</option>
                <option value="CMCHIS">🏥 CMCHIS (A4)</option>
              </select>
              <button
                onClick={() => handleBulkForwardToAssistant(bulkTargetAssistant)}
                disabled={isRouting}
                style={{ padding: '0.5rem 0.9rem', backgroundColor: '#047857', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.88rem', cursor: isRouting ? 'wait' : 'pointer', whiteSpace: 'nowrap' }}
              >
                {isRouting ? '...' : '➡️ Send'}
              </button>
            </div>

            <div style={{ width: '2px', height: '24px', backgroundColor: '#c7d2fe', margin: '0 0.2rem' }} />

            <label style={{ fontWeight: '700', color: '#4338ca', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>📤 Forward to Stock Officer:</label>
            <select
              value={bulkStockOfficer}
              onChange={e => setBulkStockOfficer(e.target.value)}
              style={{ padding: '0.5rem 1rem', border: '2px solid #6366f1', borderRadius: '0.5rem', fontSize: '0.88rem', minWidth: '200px', outline: 'none', backgroundColor: 'white', color: '#1e293b', fontWeight: '600', cursor: 'pointer' }}
            >
              <option value="">— Select Stock Officer —</option>
              <option value="Stock officer-1">Stock Officer 1</option>
              <option value="Stock officer-2">Stock Officer 2</option>
              <option value="Stock officer-3">Stock Officer 3</option>
              <option value="Stock officer-4">Stock Officer 4</option>
              <option value="Stock officer-5">Stock Officer 5</option>
            </select>
            <button onClick={handleBulkForward}  style={{ padding: '0.5rem 1.25rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.88rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {bulkForwarding ? '⏳ Forwarding...' : '📤 Forward Bills'}
            </button>
            <button onClick={handleBulkDelete} style={{ padding: '0.5rem 1.25rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', fontSize: '0.88rem', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Trash2 size={16} /> Delete Selected ({selectedBills.size})
            </button>
            <button onClick={() => setSelectedBills(new Set())} style={{ padding: '0.5rem 0.9rem', backgroundColor: '#fff', color: '#64748b', border: '1.5px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>Clear</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            <RefreshCw size={32} style={{ color: '#6366f1', marginBottom: '0.5rem', animation: 'spin 1s linear infinite' }} />
            <p>Loading master bills...</p>
          </div>
        ) : displayBillsWithRunning.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
            <BookOpen size={48} style={{ color: '#c7d2fe', marginBottom: '0.75rem' }} />
            <h3 style={{ color: '#475569' }}>{bills.length === 0 ? 'No Bills Registered Yet' : 'No Results Found'}</h3>
            <p>{bills.length === 0 ? 'Bills submitted through the Bill Register section will appear here.' : 'Try adjusting your filter criteria.'}</p>
          </div>
        ) : (
          <table style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead style={{ backgroundColor: '#eef2ff', borderBottom: '2px solid #c7d2fe' }}>
              <tr>
                <th style={thStyle({ color: '#3730a3', width: '44px' })}>
                  <input
                    type="checkbox"
                    checked={(() => {
                      const selectable = displayBillsWithRunning.filter(b => !isBillForwarded(b));
                      return selectable.length > 0 && selectable.every(b => selectedBills.has(b.id));
                    })()}
                    onChange={toggleSelectAll}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#4f46e5' }}
                  />
                </th>
                {MASTER_28_COLUMNS.map(h => (
                  <th key={h} style={thStyle({ color: '#3730a3' })}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayBillsWithRunning.map((b, i) => {
                const forwarded = isBillForwarded(b);
                const isChecked = selectedBills.has(b.id);
                const displayRegNo = formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id);
                const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
                const companyName = parts[0] || '—';
                const address = parts.length > 1 ? parts.slice(1).join(', ') : '—';
                const invoiceSubNo = getSubNo(b);
                const pendingDays = calculatePendingDays(b);

                return (
                  <tr key={b.id} onClick={() => { if (!forwarded) toggleBillSelect(b.id); }} style={{ borderBottom: '1px solid #e0e7ff', backgroundColor: isChecked ? '#eef2ff' : (i % 2 === 0 ? '#fff' : '#fafafe'), cursor: forwarded ? 'default' : 'pointer', transition: 'background 0.12s', opacity: forwarded ? 0.8 : 1 }}>
                    {/* Checkbox */}
                    <td style={tdStyle()} onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={isChecked} disabled={forwarded} onChange={() => { if (!forwarded) toggleBillSelect(b.id); }} style={{ width: '16px', height: '16px', cursor: forwarded ? 'not-allowed' : 'pointer', accentColor: '#4f46e5', opacity: forwarded ? 0.5 : 1 }} />
                    </td>

                    {/* 1: Master Fields (Sl.No) */}
                    <td style={tdStyle({ color: '#94a3b8', fontWeight: '700' })}>{(currentPage - 1) * itemsPerPage + i + 1}</td>

                    {/* 2: Bill Reg No. / BR No. */}
                    <td style={tdStyle({ fontWeight: '700', whiteSpace: 'nowrap' })}>
                      <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '0.25rem 0.55rem', borderRadius: '0.35rem', fontFamily: 'monospace', fontSize: '0.85rem' }}>{displayRegNo}</span>
                    </td>

                    {/* 3: Received Date (DD/MM/YYYY or NIL) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>{formatDateToDMY(b.receivedDate) || 'NIL'}</td>

                    {/* 4: Company Name */}
                    <td style={{ ...tdStyle(), maxWidth: '170px', fontWeight: '600' }}>{companyName}</td>

                    {/* 5: Address */}
                    <td style={{ ...tdStyle(), maxWidth: '200px', fontSize: '0.82rem', color: '#64748b' }}>{address}</td>

                    {/* 6: Invoice sub No */}
                    <td style={tdStyle({ textAlign: 'center' })}>{invoiceSubNo}</td>

                    {/* 7: Invoice No */}
                    <td style={tdStyle({ fontWeight: '600', fontFamily: 'monospace' })}>{b.invoiceNo || '—'}</td>

                    {/* 8: Invoice Date (DD/MM/YYYY) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>{formatDateToDMY(b.invoiceDate) || '—'}</td>

                    {/* 9: Invoice Amount (₹) */}
                    <td style={tdStyle({ fontWeight: '700', color: '#059669', whiteSpace: 'nowrap' })}>
                      {formatAmountInRupees(b.amount)}
                    </td>

                    {/* 10: Running Total (₹) */}
                    <td style={tdStyle({ fontWeight: '800', color: '#4338ca', whiteSpace: 'nowrap' })}>
                      {formatAmountInRupees(b.runningTotalAmount)}
                    </td>

                    {/* 11: Pending Days */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        backgroundColor: pendingDays === 'Paid' ? '#dcfce7' : (parseInt(pendingDays, 10) > 30 ? '#fee2e2' : '#fef9c3'),
                        color: pendingDays === 'Paid' ? '#166534' : (parseInt(pendingDays, 10) > 30 ? '#991b1b' : '#854d0e')
                      }}>
                        {pendingDays}
                      </span>
                    </td>

                    {/* 12: Supply Order No. */}
                    <td style={tdStyle()}>{b.supplyOrderNo || '—'}</td>

                    {/* 13: Supply Order Date (DD/MM/YYYY) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>{formatDateToDMY(b.supplyOrderDate) || '—'}</td>

                    {/* 14: Sub Head */}
                    <td style={tdStyle()}>{getSubHead(b)}</td>

                    {/* 15: Detail Head */}
                    <td style={tdStyle()}>{getDetailHead(b)}</td>

                    {/* 16: Status-Billing entry (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#f1f5f9', color: '#334155' }}>
                        {b.receivedDate ? `${formatDateDot(b.receivedDate)}-NBE` : (b.createdAt ? `${formatDateDot(b.createdAt)}-NBE` : 'NIL-NBE')}
                      </span>
                    </td>

                    {/* 17: Status-Stock officer (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#f0fdf4', color: '#166534' }}>
                        {(() => {
                          const soDate = b.stockOfficerRdDate || b.receivedDate || b.createdAt;
                          const soTag = (b.targetStockOfficer || b.billForwardTo || (/SO/i.test(b.rdFrom || '') ? b.rdFrom : 'SO1')).replace(/[^a-zA-Z0-9]/g, '');
                          return soDate ? `${formatDateDot(soDate)}-${soTag}` : `NIL-${soTag}`;
                        })()}
                      </span>
                    </td>

                    {/* 18: Status-Record clerk (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#ecfeff', color: '#0e7490' }}>
                        {(() => {
                          const rcDate = b.recordClerkRdDate || b.receivedDate || b.createdAt;
                          return rcDate ? `${formatDateDot(rcDate)}-RC` : 'NIL-RC';
                        })()}
                      </span>
                    </td>

                    {/* 19: Status-Assistant (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#faf5ff', color: '#6b21a8' }}>
                        {(() => {
                          const st = String(b.billStatus || b.status || '').toUpperCase();
                          let asstTag = b.assistantTypeSource || b.sourceAssistant || b.targetAssistant;
                          if (!asstTag) {
                            if (st.includes('A2') || st.includes('B2')) asstTag = 'B2';
                            else if (st.includes('A3') || st.includes('B3')) asstTag = 'B3';
                            else if (st.includes('A4') || st.includes('CMCHIS')) asstTag = 'CMCHIS';
                            else asstTag = 'B1';
                          }
                          if (asstTag === 'A1') asstTag = 'B1';
                          if (asstTag === 'A2') asstTag = 'B2';
                          if (asstTag === 'A3') asstTag = 'B3';
                          if (asstTag === 'A4') asstTag = 'CMCHIS';
                          const asstDate = b.assistantRdDate || b.receivedDate || b.createdAt;
                          return asstDate ? `${formatDateDot(asstDate)}-${asstTag}` : `NIL-${asstTag}`;
                        })()}
                      </span>
                    </td>

                    {/* 20: Status-superintendent (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#fff7ed', color: '#c2410c' }}>
                        {(() => {
                          const st = String(b.billStatus || b.status || '').toUpperCase();
                          const hasOs = st.includes('OS') || st.includes('SUPERINTENDENT') || st.includes('DISTRIBUTE') || st.includes('JAO') || st.includes('PAID') || b.batchNo || b.superintendentBatchNo;
                          if (hasOs) {
                            const osDate = b.superintendentRdDate || b.receivedDate || b.createdAt;
                            return osDate ? `${formatDateDot(osDate)}-OS` : 'NIL-OS';
                          }
                          return '—';
                        })()}
                      </span>
                    </td>

                    {/* 21: Status-JAO (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#fdf2f8', color: '#be185d' }}>
                        {(() => {
                          const st = String(b.billStatus || b.status || '').toUpperCase();
                          const isPaid = b.status === 'PAID_CLOSED' || b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || st === 'APPROVED' || st === 'PAID' || st === 'PAID_CLOSED';
                          const hasJao = st.includes('JAO') || isPaid;
                          if (hasJao) {
                            const jaoDate = b.jaoRdDate || b.paidDate || b.operatingDate || b.receivedDate || b.createdAt;
                            return jaoDate ? `${formatDateDot(jaoDate)}-JAO` : 'NIL-JAO';
                          }
                          return '—';
                        })()}
                      </span>
                    </td>

                    {/* 22: Batch No. (தொகுதி எண்) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap', fontWeight: '600' })}>
                      {(b.batchNo || b.superintendentBatchNo) ? (
                        <span style={{ padding: '0.2rem 0.5rem', borderRadius: '0.3rem', backgroundColor: '#eff6ff', color: '#1e40af', fontWeight: '800', fontSize: '0.8rem', border: '1px solid #bfdbfe' }}>
                          🏷️ {formatBatchNumber(b.batchNo || b.superintendentBatchNo)}
                        </span>
                      ) : '—'}
                    </td>

                    {/* 23: Batch Amount ₹ */}
                    <td style={tdStyle({ fontWeight: '700', color: '#2563eb', whiteSpace: 'nowrap' })}>
                      {b.batchAmount ? formatAmountInRupees(b.batchAmount) : (b.superintendentBatchAmount ? formatAmountInRupees(b.superintendentBatchAmount) : (b.grossAmount ? formatAmountInRupees(b.grossAmount) : (b.batchNo ? formatAmountInRupees(b.amount) : '—')))}
                    </td>

                    {/* 24: Paid Date (DD/MM/YYYY) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      {b.paidDate ? formatDateToDMY(b.paidDate) : ((b.status === 'PAID_CLOSED' || b.pendingPaid === 'Paid') ? (formatDateToDMY(b.operatingDate) || formatDateToDMY(b.updatedAt) || '—') : '—')}
                    </td>

                    {/* 25: Cheque / Token No. */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      {b.paymentChequeTokenNo || b.paymentRef || '—'}
                    </td>

                    {/* 26: Stage / Status */}
                    <td style={tdStyle()}>
                      {(() => {
                        const s = String(b.status || b.billStatus || 'PENDING').toUpperCase();
                        if (s === 'PAID_CLOSED' || s === 'APPROVED' || s === 'PAID' || b.pendingPaid === 'Paid') {
                          return <span style={{ backgroundColor: '#dcfce7', color: '#14532d', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>✅ Accounts / Paid</span>;
                        }
                        if (s.includes('JAO')) {
                          return <span style={{ backgroundColor: '#fdf2f8', color: '#be185d', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>⚖️ JAO Approver</span>;
                        }
                        if (s.includes('DISTRIBUTE') || s.includes('OS') || s.includes('SUPERINTENDENT')) {
                          return <span style={{ backgroundColor: '#fff7ed', color: '#c2410c', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>🏛️ Superintendent (OS)</span>;
                        }
                        if (s.includes('A1') || s.includes('B1')) {
                          return <span style={{ backgroundColor: '#faf5ff', color: '#6b21a8', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>📋 Assistant (B1)</span>;
                        }
                        if (s.includes('A2') || s.includes('B2')) {
                          return <span style={{ backgroundColor: '#faf5ff', color: '#6b21a8', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>📋 Assistant (B2)</span>;
                        }
                        if (s.includes('A3') || s.includes('B3')) {
                          return <span style={{ backgroundColor: '#faf5ff', color: '#6b21a8', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>📋 Assistant (B3)</span>;
                        }
                        if (s.includes('A4') || s.includes('CMCHIS')) {
                          return <span style={{ backgroundColor: '#faf5ff', color: '#6b21a8', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>📋 CMCHIS</span>;
                        }
                        if (s.includes('STOCK')) {
                          return <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>📦 Stock Officer</span>;
                        }
                        if (s.includes('RECORD') || s.includes('RC')) {
                          return <span style={{ backgroundColor: '#ecfeff', color: '#0e7490', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>🗂️ Record Clerk</span>;
                        }
                        return <span style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>📝 Bill Register</span>;
                      })()}
                    </td>

                    {/* 27: Actions */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })} onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button onClick={(e) => handleEditClick(e, b)} style={{ padding: '0.3rem 0.55rem', backgroundColor: '#e0e7ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', fontWeight: '600' }}>
                          <Edit2 size={12} /> Edit
                        </button>
                        {!isBillPaid(b) && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleSingleForwardToAssistant(b); }}
                            disabled={isRouting}
                            style={{ padding: '0.3rem 0.55rem', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', borderRadius: '0.3rem', cursor: isRouting ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', fontWeight: '700' }}
                            title={`Forward to ${getBillSectionKey(b) === 'CMCHIS' ? 'CMCHIS (A4)' : getBillSectionKey(b)} Dashboard`}
                          >
                            📤 {getBillSectionKey(b) === 'CMCHIS' ? 'CMCHIS' : getBillSectionKey(b)}
                          </button>
                        )}
                      </div>
                    </td>

                    {/* 28: Delete */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })} onClick={e => e.stopPropagation()}>
                      {b.batchNo && String(b.batchNo).trim() !== '' && String(b.batchNo).trim() !== '-' && String(b.batchNo).trim() !== 'null' && String(b.batchNo).trim() !== '—' ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.25rem 0.5rem', backgroundColor: '#f1f5f9', color: '#64748b', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', border: '1px solid #cbd5e1' }} title="This bill is locked inside an immutable batch. Cannot be deleted individually.">
                          🔒 In Batch
                        </span>
                      ) : (
                        <button onClick={(e) => handleDeleteBill(e, b)} style={{ padding: '0.3rem 0.6rem', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: '600' }} title="Delete Bill">
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {displayBills.length > 0 && <PaginationControls totalPages={totalPages} />}
      </div>
      {/* Edit Modal */}
      {editingBillId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.5rem', width: '100%', maxWidth: '600px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#1e293b' }}>Edit Bill Detail</h2>
              <button onClick={handleCancelEdit} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><X size={20} /></button>
            </div>
            {error && (
              <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem 1.5rem', borderBottom: '1px solid #fca5a5', fontWeight: '600', fontSize: '0.85rem', whiteSpace: 'pre-line' }}>
                {error}
              </div>
            )}
            <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Bill Register No</label>
                <input type="text" name="billRegisterNo" value={editFormData.billRegisterNo} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Received Date</label>
                <input type="date" name="receivedDate" value={editFormData.receivedDate} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Invoice No</label>
                <input type="text" name="invoiceNo" value={editFormData.invoiceNo} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Invoice Date</label>
                <input type="date" name="invoiceDate" value={editFormData.invoiceDate} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Invoice Amount (₹) * (Whole Rupees)</label>
                <input type="text" inputMode="numeric" name="amount" value={editFormData.amount} onChange={handleEditChange} placeholder="e.g. 2510" style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Company Name</label>
                <input type="text" name="companyName" value={editFormData.companyName} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Address</label>
                <textarea name="address" value={editFormData.address} onChange={handleEditChange} rows="2" style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem', resize: 'none' }}></textarea>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Supply Order No</label>
                <input type="text" name="supplyOrderNo" value={editFormData.supplyOrderNo} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Supply Order Date</label>
                <input type="date" name="supplyOrderDate" value={editFormData.supplyOrderDate} onChange={handleEditChange} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem' }} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Expenditure Head</label>
                <input type="text" value="Government Hospital" readOnly style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem', backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: '#475569', fontWeight: '500' }} />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Sub Head (Optional)</label>
                <select 
                  value={editFormData.selectedSubHead || ''} 
                  onChange={(e) => {
                    const val = e.target.value;
                    const defDetail = val === 'General' ? 'General' : '';
                    setEditFormData(prev => ({
                      ...prev,
                      selectedSubHead: val,
                      selectedDetailHead: defDetail,
                      supplyTo: val ? (defDetail ? `${val} | ${defDetail}` : val) : ''
                    }));
                  }} 
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem', backgroundColor: 'white' }}
                >
                  <option value="">Select Sub Head...</option>
                  {SUB_HEADS.map(sh => (
                    <option key={sh} value={sh}>{sh}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Detail Head (Optional)</label>
                <select 
                  value={editFormData.selectedDetailHead || ''} 
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditFormData(prev => ({
                      ...prev,
                      selectedDetailHead: val,
                      supplyTo: prev.selectedSubHead ? (val ? `${prev.selectedSubHead} | ${val}` : prev.selectedSubHead) : val
                    }));
                  }} 
                  disabled={!editFormData.selectedSubHead}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem', backgroundColor: 'white' }}
                >
                  <option value="">Select Detail Head...</option>
                  {editFormData.selectedSubHead && DETAIL_HEADS_MAP[editFormData.selectedSubHead]?.map(dh => (
                    <option key={dh} value={dh}>{dh}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', backgroundColor: '#f8fafc', borderRadius: '0 0 0.5rem 0.5rem' }}>
              <button onClick={handleCancelEdit} style={{ padding: '0.5rem 1rem', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '600' }}>Cancel</button>
              <button onClick={handleSaveEdit}  style={{ padding: '0.5rem 1.5rem', border: 'none', backgroundColor: '#4f46e5', color: 'white', borderRadius: '0.3rem', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {isSaving ? 'Saving...' : <><Check size={16} /> Save Changes</>}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Success Modal */}
      <SuccessModal 
        isOpen={successModal.isOpen} 
        message={successModal.message} 
        onClose={() => setSuccessModal({ isOpen: false, message: '' })} 
      />

      {/* Confirm Modal */}
      <ConfirmModal 
        isOpen={confirmModal.isOpen} 
        title={confirmModal.title}
        message={confirmModal.message} 
        onConfirm={confirmModal.onConfirm} 
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })} 
      />

      {/* Clear All Authorization Modal */}
      {showClearAuth && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)', padding: '1rem' }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '1rem',
            width: '90%',
            maxWidth: '450px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            animation: 'modalSlideUp 0.3s ease-out',
            border: '2px solid #fee2e2',
            overflow: 'hidden'
          }}>
            {/* Red warning header banner */}
            <div style={{ backgroundColor: '#fee2e2', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid #fca5a5' }}>
              <div style={{ width: '40px', height: '40px', backgroundColor: '#fef2f2', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #ef4444' }}>
                <AlertCircle size={20} color="#dc2626" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#991b1b' }}>Official Authorization Required</h3>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#b91c1c', fontWeight: '600' }}>Secure Administrative Deletion Control</p>
              </div>
            </div>

            {/* Body */}
            <form onSubmit={performClearAll} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#4b5563', lineHeight: '1.5' }}>
                <strong>WARNING:</strong> This action will permanently delete all registered bills and active custody records from <strong>all database tables</strong>. This cannot be undone.
              </p>

              {requestingCode ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1.5rem 0', gap: '0.75rem' }}>
                  <RefreshCw size={24} style={{ color: '#dc2626', animation: 'spin 1s linear infinite' }} />
                  <span style={{ fontSize: '0.88rem', fontWeight: '600', color: '#dc2626', textAlign: 'center' }}>
                    Sending secure passcode to rajaji.gh@gmail.com...
                  </span>
                </div>
              ) : (
                <>
                  {passcodeSent && (
                    <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '0.35rem', padding: '0.6rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#15803d', fontSize: '0.8rem', fontWeight: '600' }}>
                      <span>✉</span>
                      <span>Secure code successfully sent to rajaji.gh@gmail.com</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#374151' }}>Enter Official Administrative Security Code</label>
                    <input
                      type="text"
                      placeholder="Enter TNGH-XXXXXX code"
                      value={clearPasscode}
                      onChange={e => {
                        setClearPasscode(e.target.value);
                        if (clearError) setClearError('');
                      }}
                      required
                      disabled={clearLoading}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '0.5rem',
                        border: clearError ? '2px solid #ef4444' : '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                        transition: 'all 0.2s',
                        animation: isShaking ? 'shake 0.4s ease-in-out' : 'none'
                      }}
                    />
                  </div>

                  {clearError && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '0.35rem', padding: '0.5rem 0.75rem', color: '#b91c1c', fontSize: '0.82rem', fontWeight: '600' }}>
                      <AlertCircle size={14} /> {clearError}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '-0.25rem' }}>
                    <button
                      type="button"
                      onClick={requestClearPasscode}
                      
                      style={{ background: 'none',
                        border: 'none',
                        color: '#4f46e5',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        padding: 0,
                        textDecoration: 'underline' }}
                    >
                      Resend Code
                    </button>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Expires in 5 minutes</span>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowClearAuth(false);
                        setClearPasscode('');
                        setClearError('');
                      }}
                      style={{ flex: 1, padding: '0.65rem', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer', fontSize: '0.88rem' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      
                      style={{ flex: 1,
                        padding: '0.65rem',
                        border: 'none',
                        backgroundColor: '#dc2626',
                        color: 'white',
                        borderRadius: '0.5rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        fontSize: '0.88rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem' }}
                    >
                      {clearLoading ? 'Verifying...' : 'Verify & Clear Data'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Animation Styles */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }
        @keyframes modalSlideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default MasterBillsView;
