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
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const parts = str.substring(0, 10).split('-');
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  if (/^\d{2}[-/.]\d{2}[-/.]\d{4}/.test(str)) {
    const parts = str.substring(0, 10).split(/[-/.]/);
    return `${parts[0]}.${parts[1]}.${parts[2]}`;
  }
  return str;
};

const getDashboardShortName = (bill) => {
  if (!bill) return 'NBE';
  
  const candidate = [
    bill.rdFrom,
    bill.lastReceivedFrom,
    bill.returnedFrom,
    bill.returnedBy,
    bill.returnFrom,
    bill.sourceAssistant,
    bill.assistantTypeSource,
    bill.targetStockOfficer,
    bill.billForwardTo,
    bill.currentStage,
    bill.billStatus,
    bill.status
  ].filter(Boolean).map(s => String(s).trim());

  for (const raw of candidate) {
    if (/SO[-_ ]?1|STOCK[-_ ]?OFFICER[-_ ]?1/i.test(raw)) return 'SO-1';
    if (/SO[-_ ]?2|STOCK[-_ ]?OFFICER[-_ ]?2/i.test(raw)) return 'SO-2';
    if (/SO[-_ ]?3|STOCK[-_ ]?OFFICER[-_ ]?3/i.test(raw)) return 'SO-3';
    if (/SO[-_ ]?4|STOCK[-_ ]?OFFICER[-_ ]?4/i.test(raw)) return 'SO-4';
    if (/SO[-_ ]?5|STOCK[-_ ]?OFFICER[-_ ]?5/i.test(raw)) return 'SO-5';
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
  let dateStr = bill.receivedDate || bill.rdDate || bill.lastReceivedDate || (bill.createdAt ? String(bill.createdAt).substring(0, 10) : '') || bill.invoiceDate || '';
  let formattedDate = '';
  if (dateStr) {
    formattedDate = formatDateDot(dateStr);
  } else {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    formattedDate = `${dd}.${mm}.${yyyy}`;
  }
  const shortName = getDashboardShortName(bill);
  return `${formattedDate}-${shortName}`;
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
  const parts = str.split(/[-/\s]+/).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i].replace(/\D/g, '');
    if (p && !/^\d{4}$/.test(p)) {
      let num = parseInt(p, 10);
      if (!isNaN(num)) {
        if (num > 1000000) num -= 1000000;
        return num;
      }
    }
  }
  return 0;
};

const formatBillRegisterNo = (regNo, receivedDate, invoiceDate, fallbackId) => {
  const year = getBillYear(receivedDate, invoiceDate, regNo);
  if (!regNo) {
    return fallbackId != null ? `${year}-${fallbackId}` : '—';
  }
  let str = String(regNo).trim();
  const parts = str.split(/[-/\s]+/).filter(Boolean);
  
  let seq = null;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i].replace(/\D/g, '');
    if (p && p !== String(year)) {
      const val = parseInt(p, 10);
      if (!isNaN(val)) {
        seq = val;
        break;
      }
    }
  }
  
  if (seq != null && !isNaN(seq) && seq > 0) {
    if (seq > 1000000) seq -= 1000000;
    return `${year}-${seq}`;
  }
  
  if (fallbackId != null) {
    return `${year}-${fallbackId}`;
  }
  return `${year}-1`;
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

const MasterBillsView = ({ onBackToDash }) => {
  const [bills, setBills] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [activeStatsFilter, setActiveStatsFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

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
      const res = await fetch(`${API_BASE_URL}/api/bills/master?page=${pageIdx}&size=${itemsPerPage}&_t=${timestamp}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        console.log("MASTER BILLS RAW RESPONSE:", data);
        const arr = extractBills(data);
        console.log("MASTER BILLS EXTRACTED:", arr);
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
    const selectableBills = displayBills.filter(b => !isBillForwarded(b));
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

  const getFilteredBills = () => bills.filter(bill =>
    filters.every(filter => {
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
        'Payment Status': bill.pendingPaid || 'Pending',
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
    })
  ).filter(bill => {
    if (activeStatsFilter === 'forwarded') {
      return !!bill.billForwardTo && !['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(bill.billStatus);
    } else if (activeStatsFilter === 'forward_to_stock') {
      return !bill.billForwardTo || ['REJECTED_BY_STOCK','REJECTED_BY_DISTRIBUTE'].includes(bill.billStatus);
    } else if (activeStatsFilter === 'approved') {
      return bill.billStatus === 'APPROVED';
    } else if (activeStatsFilter === 'rejected') {
      return bill.billStatus && bill.billStatus.startsWith('REJECTED');
    } else if (activeStatsFilter === 'paid') {
      return bill.pendingPaid === 'Paid';
    } else if (activeStatsFilter === 'process') {
      return bill.pendingPaid === 'Process';
    }
    return true;
  });

  const calculatePendingDays = (bill) => {
    if (bill.pendingPaid === 'Paid' || bill.status === 'PAID_CLOSED' || bill.paidDate) {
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
    '22: Batch No.',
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
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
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
            <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: '800', color: '#1e293b' }}>MASTER FILE – Permanent Record</h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>Complete 28-Column Master File Register (Col 1 to 28 • A to AB)</p>
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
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
                        {b.receivedDate ? `${formatDateDot(b.receivedDate)}-NBE` : 'NIL-NBE'}
                      </span>
                    </td>

                    {/* 17: Status-Stock officer (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#f0fdf4', color: '#166534' }}>
                        {b.stockOfficerRdDate ? `${formatDateDot(b.stockOfficerRdDate)}-${b.targetStockOfficer || 'SO'}` : (b.rdDate && /SO/i.test(b.rdFrom || '') ? `${formatDateDot(b.rdDate)}-${b.rdFrom}` : '—')}
                      </span>
                    </td>

                    {/* 18: Status-Record clerk (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#ecfeff', color: '#0e7490' }}>
                        {b.recordClerkRdDate ? `${formatDateDot(b.recordClerkRdDate)}-RC` : (b.rdDate && /RC/i.test(b.rdFrom || '') ? `${formatDateDot(b.rdDate)}-RC` : '—')}
                      </span>
                    </td>

                    {/* 19: Status-Assistant (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#faf5ff', color: '#6b21a8' }}>
                        {b.assistantRdDate ? `${formatDateDot(b.assistantRdDate)}-${b.sourceAssistant || 'A1'}` : (b.rdDate && /A\d|CMCHIS/i.test(b.rdFrom || '') ? `${formatDateDot(b.rdDate)}-${b.rdFrom}` : '—')}
                      </span>
                    </td>

                    {/* 20: Status-superintendent (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#fff7ed', color: '#c2410c' }}>
                        {b.superintendentRdDate ? `${formatDateDot(b.superintendentRdDate)}-OS` : (b.rdDate && /OS/i.test(b.rdFrom || '') ? `${formatDateDot(b.rdDate)}-OS` : '—')}
                      </span>
                    </td>

                    {/* 21: Status-JAO (Rd) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>
                      <span style={{ padding: '0.2rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.75rem', fontWeight: '600', backgroundColor: '#fdf2f8', color: '#be185d' }}>
                        {b.jaoRdDate ? `${formatDateDot(b.jaoRdDate)}-JAO` : (b.rdDate && /JAO/i.test(b.rdFrom || '') ? `${formatDateDot(b.rdDate)}-JAO` : '—')}
                      </span>
                    </td>

                    {/* 22: Batch No. */}
                    <td style={tdStyle({ whiteSpace: 'nowrap', fontWeight: '600' })}>{b.batchNo || b.superintendentBatchNo || '—'}</td>

                    {/* 23: Batch Amount ₹ */}
                    <td style={tdStyle({ fontWeight: '700', color: '#2563eb', whiteSpace: 'nowrap' })}>
                      {b.batchAmount ? formatAmountInRupees(b.batchAmount) : (b.superintendentBatchAmount ? formatAmountInRupees(b.superintendentBatchAmount) : (b.batchNo ? formatAmountInRupees(b.amount) : '—'))}
                    </td>

                    {/* 24: Paid Date (DD/MM/YYYY) */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>{formatDateToDMY(b.paidDate) || '—'}</td>

                    {/* 25: Cheque / Token No. */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })}>{b.paymentChequeTokenNo || '—'}</td>

                    {/* 26: Stage / Status */}
                    <td style={tdStyle()}>
                      {(() => {
                        const s = b.billStatus || 'PENDING';
                        const cfg = {
                          'REGISTERING':               { bg: '#fef3c7', color: '#92400e', label: '📝 Bill Register' },
                          'PENDING':                   { bg: '#dcfce7', color: '#14532d', label: '🏢 Distribute' },
                          'FORWARDED_TO_STOCK_OFFICER': { bg: '#dbeafe', color: '#1e40af', label: b.billForwardTo ? `📦 Stock (${b.billForwardTo})` : '📦 Stock' },
                          'REJECTED_BY_STOCK':         { bg: '#fee2e2', color: '#991b1b', label: '⚠️ Rejected by Stock' },
                          'FORWARDED_TO_DISTRIBUTE':   { bg: '#ede9fe', color: '#5b21b6', label: '🏢 Distribute' },
                          'APPROVED':                  { bg: '#dcfce7', color: '#14532d', label: '✅ Accounts / Paid' },
                          'REJECTED_BY_DISTRIBUTE':    { bg: '#fee2e2', color: '#991b1b', label: '❌ Rejected by DO' },
                        }[s] || { bg: '#f1f5f9', color: '#475569', label: s };
                        return <span style={{ backgroundColor: cfg.bg, color: cfg.color, padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>{cfg.label}</span>;
                      })()}
                    </td>

                    {/* 27: Actions */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })} onClick={e => e.stopPropagation()}>
                      <button onClick={(e) => handleEditClick(e, b)} style={{ padding: '0.3rem 0.6rem', backgroundColor: '#e0e7ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: '600' }}>
                        <Edit2 size={12} /> Edit
                      </button>
                    </td>

                    {/* 28: Delete */}
                    <td style={tdStyle({ whiteSpace: 'nowrap' })} onClick={e => e.stopPropagation()}>
                      <button onClick={(e) => handleDeleteBill(e, b)} style={{ padding: '0.3rem 0.6rem', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: '600' }} title="Delete Bill">
                        <Trash2 size={12} /> Delete
                      </button>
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
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Sub Head *</label>
                <select 
                  value={editFormData.selectedSubHead || ''} 
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditFormData(prev => ({
                      ...prev,
                      selectedSubHead: val,
                      selectedDetailHead: '',
                      supplyTo: val
                    }));
                  }} 
                  required 
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '0.3rem', backgroundColor: 'white' }}
                >
                  <option value="">Select Sub Head...</option>
                  {SUB_HEADS.map(sh => (
                    <option key={sh} value={sh}>{sh}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>Detail Head *</label>
                <select 
                  value={editFormData.selectedDetailHead || ''} 
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditFormData(prev => ({
                      ...prev,
                      selectedDetailHead: val,
                      supplyTo: prev.selectedSubHead ? `${prev.selectedSubHead} | ${val}` : val
                    }));
                  }} 
                  required 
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
