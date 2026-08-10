import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Users, LogOut, FileText, Download, Calendar, ArrowRight, ClipboardCheck, Edit, X, Check, ArrowLeft, AlertCircle, Trash2 } from 'lucide-react';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';
import { RobotoRegular } from '../assets/Roboto-Regular';
import './StockDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const FILTER_COLUMNS = [
  'Bill Reg No',
  'Received Date',
  'Company Name',
  'Address',
  'Invoice No',
  'Invoice Date',
  'Amount',
  'Supply Order No',
  'Sub Head',
  'Detail Head',
  'Payment Status',
  'Paid Date',
  'Cheque/Token No'
];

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

const AssistantDashboard = ({ isUnifiedView, unifiedType, onBackToDash }) => {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [isForwardingBulk, setIsForwardingBulk] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  
  // Edit modal state
  const [editingBill, setEditingBill] = useState(null);
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    pendingPaid: 'Pending',
    paymentMode: '',
    paidInvoiceAmount: '',
    billNetAmount: '',
    paidDate: '',
    paymentChequeTokenNo: ''
  });

  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, message: '', onConfirm: null, title: '' });
  const [showPendingReportModal, setShowPendingReportModal] = useState(false);
  
  const navigate = useNavigate();
  const assistantName = isUnifiedView ? unifiedType : localStorage.getItem('assistantName');
  const assistantType = isUnifiedView ? unifiedType : localStorage.getItem('assistantType');

  useEffect(() => {
    if (!assistantName || !assistantType) {
      navigate('/assistant-login');
      return;
    }
    fetchBills();
  }, [assistantName, assistantType, navigate]);

  const fetchBills = async () => {
    setLoading(true);
    try {
      // Use the new detailed assistant tables API
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}`);
      if (response.ok) {
        const data = await response.json();
        // Filter out Paid bills completely
        const pendingOnly = data.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
        setBills(pendingOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
      } else {
        setError('Failed to load assigned tasks.');
      }
    } catch (err) {
      setError('Connection error.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/assistant-login');
  };

  const handleDownloadInvoice = (id) => {
    window.open(`${API_BASE_URL}/api/assistant-tables/${assistantType}/download/${id}`, '_blank');
  };

  const handleDownloadSupplyOrder = (id) => {
    window.open(`${API_BASE_URL}/api/assistant-tables/${assistantType}/download-supply-order/${id}`, '_blank');
  };

  const openEditModal = (bill) => {
    setEditingBill(bill);
    setEditForm({
      pendingPaid: bill.pendingPaid || 'Pending',
      paymentMode: bill.paymentMode || '',
      paidInvoiceAmount: (bill.paidInvoiceAmount !== null && bill.paidInvoiceAmount !== undefined && bill.paidInvoiceAmount !== '') ? bill.paidInvoiceAmount : (bill.amount || ''),
      billNetAmount: bill.billNetAmount || '',
      paidDate: bill.paidDate || '',
      paymentChequeTokenNo: bill.paymentChequeTokenNo || ''
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${editingBill.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      if (response.ok) {
        setEditingBill(null);
        fetchBills();
        setSuccessModal({ isOpen: true, message: 'Payment details updated successfully!' });
      } else {
        setError('Failed to update payment details');
      }
    } catch (error) {
      setError('Error updating payment details');
    }
  };

  const handleExportExcel = () => {
    const dataToExport = filteredBills.map((b, i) => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
      return {
        'Sl.No': i + 1,
        'Bill Reg No': b.billRegisterNo,
        'Status': b.status === 'REJECTED' 
          ? 'REJECTED' 
          : b.status === 'FORWARDED_TO_DISTRIBUTE' 
            ? 'Forwarded to DO' 
            : (b.paymentMode || b.paymentChequeTokenNo || b.paidDate) 
              ? 'Ready to Forward' 
              : 'Pending Update',
        'Received Date': b.receivedDate || '-',
        'Company Name': (parts[0] || '').substring(0, 20),
        'Address': parts.length > 1 ? parts.slice(1).join(', ') : '-',
        'Invoice No': b.invoiceNo || '-',
        'Invoice Date': b.invoiceDate || '-',
        'Amount': b.amount || 0,
        'Supply Order No': b.supplyOrderNo || '-',
        'Supply Order Date': b.supplyOrderDate || '-',
        'Sub Head': getSubHead(b),
        'Detail Head': getDetailHead(b),
        'Stock Book': b.stockBookName || '-',
        'Page No': b.stockBookPageNo || '-',
        'Payment Status': b.pendingPaid || 'Pending',
        'Payment Mode': b.paymentMode || '-',
        'Paid Invoice Amount': b.paidInvoiceAmount || '-',
        'Bill Net Amount': b.billNetAmount || '-',
        'Paid Date': b.paidDate || '-',
        'Cheque/Token No': b.paymentChequeTokenNo || '-'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Assistant_${assistantType}_Bills`);
    XLSX.writeFile(workbook, `Assistant_${assistantType}_Bills_Report.xlsx`);
  };

  const calculatePendingDays = (receivedDateStr) => {
    if (!receivedDateStr) return '-';
    try {
      const recDate = new Date(receivedDateStr);
      const today = new Date();
      recDate.setHours(0, 0, 0, 0);
      today.setHours(0, 0, 0, 0);
      const diffTime = today.getTime() - recDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 ? `${diffDays} days` : '0 days';
    } catch (e) {
      return '-';
    }
  };

  const getAssistantLabel = (type) => {
    if (type === 'RC') return 'Record Clerk';
    if (type === 'ASST') return 'Assistant';
    if (type === 'OS') return 'Office Superintendent (Verifier)';
    if (type === 'JAO') return 'JAO (Approver)';
    if (type === 'MO') return 'Bill Section Officer – BSO (Way-1 Final)';
    if (type === 'A1') return 'B1';
    if (type === 'A2') return 'B2';
    if (type === 'A3') return 'B3(CMCHIS)';
    if (type === 'A4') return 'Accountant';
    return type || 'Officer';
  };

  const getDescriptiveStatus = (bill) => {
    const assistantLabel = getAssistantLabel(assistantType);
    const pendingDays = calculatePendingDays(bill.receivedDate);
    const purpose = assistantType === 'A4' ? 'Payment Processing & Accounting' : 'Verification & Entry';
    return `Pending with ${assistantLabel} for ${purpose} (${pendingDays})`;
  };

  const loadLogoImg = (url) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  };

  const exportAssistantBillsPDF = (aBills, label, code, tnLogoImg, hospitalLogoImg) => {
    try {
      if (!aBills || aBills.length === 0) {
        alert("No bills available to export.");
        return;
      }

      // Helper to format date as DD/MM/YYYY
      const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(dateStr)) {
          return dateStr.replace(/-/g, '/');
        }
        try {
          const d = new Date(dateStr);
          if (isNaN(d.getTime())) return dateStr;
          const dd = String(d.getDate()).padStart(2, '0');
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const yyyy = d.getFullYear();
          return `${dd}/${mm}/${yyyy}`;
        } catch (e) {
          return dateStr;
        }
      };

      const getValidDate = (dateStr) => {
        if (!dateStr) return null;
        if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(dateStr)) {
          const parts = dateStr.split(/[-/]/);
          return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? null : d;
      };

      const getSectionName = (code, label) => {
        const cleanLabel = label ? label.replace(/[^a-zA-Z0-9\s_]/g, '').trim() : 'Pending';
        if (code === 'do-billing') return 'Billing_to_DO_to_SO_Pending';
        if (code === 'do-so-1') return 'SO_1_to_DO_to_Asst_Pending';
        if (code === 'do-so-2') return 'SO_2_to_DO_to_Asst_Pending';
        if (code === 'do-so-3') return 'SO_3_to_DO_to_Asst_Pending';
        if (code === 'do-so-4') return 'SO_4_to_DO_to_Asst_Pending';
        if (code === 'do-so-5') return 'SO_5_to_DO_to_Asst_Pending';
        if (code === 'do-ast-1') return 'Assistant_1__B1__Pending';
        if (code === 'do-ast-2') return 'Assistant_2__B2__Pending';
        if (code === 'do-ast-3') return 'Assistant_3__B3__Pending';
        if (code === 'do-ast-4') return 'Accountant__A4__Pending';
        if (code === 'ast-1') return 'Assistant_1__B1__Pending';
        if (code === 'ast-2') return 'Assistant_2__B2__Pending';
        if (code === 'ast-3') return 'Assistant_3__B3__Pending';
        if (code === 'ast-4') return 'Accountant__A4__Pending';
        if (code === 'so-1') return 'SO_1_Pending';
        if (code === 'so-2') return 'SO_2_Pending';
        if (code === 'so-3') return 'SO_3_Pending';
        if (code === 'so-4') return 'SO_4_Pending';
        if (code === 'so-5') return 'SO_5_Pending';
        return cleanLabel.replace(/\s+/g, '_');
      };

      const getParticularsDescription = (supplyTo) => {
        if (!supplyTo) return 'Supply of Medical Consumables';
        const clean = supplyTo.trim();
        let dept = clean;
        if (clean.includes('|')) {
          dept = clean.split('|')[1].trim();
        }
        
        const mapping = {
          'GOT': 'General Operation Theater (GOT)',
          'General Operation Theater': 'General Operation Theater (GOT)',
          'General Operation Theater (GOT)': 'General Operation Theater (GOT)',
          'OT': 'Operation Theater (OT)',
          'Operation Theater': 'Operation Theater (OT)',
          'Operation Theater (OT)': 'Operation Theater (OT)',
          'Minor OT': 'Minor Operation Theater (Minor OT)',
          'Minor Operation Theater (Minor OT)': 'Minor Operation Theater (Minor OT)',
          'Labour Ward': 'Labour Ward',
          'Postnatal Ward': 'Postnatal Ward',
          'Antenatal Ward': 'Antenatal Ward',
          'SNCU': 'Special Newborn Care Unit (SNCU)',
          'Special Newborn Care Unit (SNCU)': 'Special Newborn Care Unit (SNCU)',
          'NICU': 'Neonatal Intensive Care Unit (NICU)',
          'Neonatal Intensive Care Unit (NICU)': 'Neonatal Intensive Care Unit (NICU)',
          'PICU': 'Paediatric Intensive Care Unit (PICU)',
          'Paediatric Intensive Care Unit (PICU)': 'Paediatric Intensive Care Unit (PICU)',
          'ICU': 'Intensive Care Unit (ICU)',
          'Intensive Care Unit (ICU)': 'Intensive Care Unit (ICU)',
          'HDU': 'High Dependency Unit (HDU)',
          'High Dependency Unit (HDU)': 'High Dependency Unit (HDU)',
          'Dialysis Unit': 'Dialysis Unit',
          'Dialysis Unit (HD Unit)': 'Dialysis Unit (HD Unit)',
          'Emergency Ward': 'Emergency Ward',
          'Casualty': 'Casualty',
          'Casualty / Emergency': 'Casualty / Emergency',
          'Trauma Care Unit': 'Trauma Care Unit',
          'Medical Ward': 'Medical Ward',
          'Surgical Ward': 'Surgical Ward',
          'Male Ward-I': 'Male Ward-I',
          'Male Ward-II': 'Male Ward-II',
          'Female Ward-I': 'Female Ward-I',
          'Female Ward-II': 'Female Ward-II',
          'Children\'s Ward': 'Children\'s Ward',
          'Paediatric Ward': 'Paediatric Ward',
          'Orthopaedic Ward': 'Orthopaedic Ward',
          'Eye Ward': 'Eye Ward',
          'ENT Ward': 'ENT Ward',
          'Dental Unit': 'Dental Unit',
          'Burns Ward': 'Burns Ward',
          'Isolation Ward': 'Isolation Ward',
          'Observation Ward': 'Observation Ward',
          'Psychiatry Ward': 'Psychiatry Ward',
          'Tuberculosis Ward': 'Tuberculosis Ward',
          'Blood Bank': 'Blood Bank',
          'Clinical Laboratory': 'Clinical Laboratory',
          'Microbiology Laboratory': 'Microbiology Laboratory',
          'Biochemistry Laboratory': 'Biochemistry Laboratory',
          'Pathology Laboratory': 'Pathology Laboratory',
          'Radiology Department': 'Radiology Department',
          'X-Ray Unit': 'X-Ray Unit',
          'CT Scan Unit': 'CT Scan Unit',
          'Ultrasound Unit': 'Ultrasound Unit',
          'Central Sterile Supply Department (CSSD)': 'Central Sterile Supply Department (CSSD)',
          'Housekeeping': 'Housekeeping',
          'Laundry': 'Laundry',
          'Kitchen': 'Kitchen',
          'Medical Records Department (MRD)': 'Medical Records Department (MRD)',
          'Reception / Registration': 'Reception / Registration',
          'Stores': 'Stores',
          'Pharmacy': 'Pharmacy',
          'Physiotherapy Unit': 'Physiotherapy Unit'
        };

        const matchedDept = mapping[dept] || dept;

        if (matchedDept.toLowerCase().includes('theater') || matchedDept.toLowerCase().includes('theatre')) {
          return `Supply of Surgical Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('dialysis')) {
          return `Supply of Dialysis Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('ward')) {
          return `Supply of Medical Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('pharmacy')) {
          return `Supply of Medicines to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('laboratory') || matchedDept.toLowerCase().includes('lab')) {
          return `Supply of Laboratory Reagents and Consumables to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('office') || matchedDept.toLowerCase().includes('accounts') || matchedDept.toLowerCase().includes('section')) {
          return `Supply of Office Stationery and Registers to ${matchedDept}`;
        }
        if (matchedDept.toLowerCase().includes('housekeeping') || matchedDept.toLowerCase().includes('laundry')) {
          return `Supply of Cleaning Consumables to ${matchedDept}`;
        }
        return `Supply of Medical Consumables to ${matchedDept}`;
      };

      const getPendingDaysStr = (invoiceDateStr) => {
        if (!invoiceDateStr) return '-';
        try {
          let invDate;
          if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(invoiceDateStr)) {
            const parts = invoiceDateStr.split(/[-/]/);
            invDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
          } else {
            invDate = new Date(invoiceDateStr);
          }
          if (isNaN(invDate.getTime())) return '-';
          const today = new Date();
          invDate.setHours(0, 0, 0, 0);
          today.setHours(0, 0, 0, 0);
          const diffTime = today.getTime() - invDate.getTime();
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
          return diffDays >= 0 ? `${diffDays}d` : '0d';
        } catch (e) {
          return '-';
        }
      };

      // ── Sorting Bills ───────────────────────────────────────────────────────
      const sortedBills = [...aBills].sort((a, b) => {
        const partsA = a.companyNameAndAddress ? a.companyNameAndAddress.split(', ') : [''];
        const compA = (partsA[0] || '').toUpperCase();
        const partsB = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
        const compB = (partsB[0] || '').toUpperCase();
        
        if (compA !== compB) {
          return compA.localeCompare(compB);
        }
        
        const dateA = getValidDate(a.invoiceDate) || new Date(0);
        const dateB = getValidDate(b.invoiceDate) || new Date(0);
        if (dateA.getTime() !== dateB.getTime()) {
          return dateA.getTime() - dateB.getTime();
        }
        
        const brA = a.billRegisterNo || '';
        const brB = b.billRegisterNo || '';
        return brA.localeCompare(brB, undefined, {numeric: true});
      });

      // ── Grouping Bills by Company ───────────────────────────────────────────
      const companies = [];
      const companyMap = new Map();
      
      sortedBills.forEach(b => {
        const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
        const compName = parts[0] || 'Unknown Company';
        
        if (!companyMap.has(compName)) {
          const compObj = {
            name: compName,
            totalAmount: 0,
            oldestDate: b.invoiceDate || b.receivedDate || '',
            latestDate: b.invoiceDate || b.receivedDate || '',
            bills: []
          };
          companyMap.set(compName, compObj);
          companies.push(compObj);
        }
        
        const compObj = companyMap.get(compName);
        compObj.bills.push(b);
        compObj.totalAmount += parseFloat(b.amount || 0);
        
        const currDateStr = b.invoiceDate || b.receivedDate || '';
        const currDate = getValidDate(currDateStr);
        if (currDate) {
          const oldest = getValidDate(compObj.oldestDate);
          if (!oldest || currDate < oldest) {
            compObj.oldestDate = currDateStr;
          }
          const latest = getValidDate(compObj.latestDate);
          if (!latest || currDate > latest) {
            compObj.latestDate = currDateStr;
          }
        }
      });
      
      companies.sort((a, b) => a.name.localeCompare(b.name));
      const grandTotal = companies.reduce((sum, c) => sum + c.totalAmount, 0);

      // Find overall oldest and latest dates
      let overallOldest = null;
      let overallLatest = null;
      aBills.forEach(b => {
        const currDate = getValidDate(b.invoiceDate);
        if (currDate) {
          if (!overallOldest || currDate < overallOldest) overallOldest = currDate;
          if (!overallLatest || currDate > overallLatest) overallLatest = currDate;
        }
      });
      const oldestStr = overallOldest ? formatDate(overallOldest) : '-';
      const latestStr = overallLatest ? formatDate(overallLatest) : '-';

      // ── Create jsPDF Document ────────────────────────────────────────────────
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.addFileToVFS('Roboto-Regular.ttf', RobotoRegular);
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'italic');
      doc.setFont('Roboto');
      const todayFormatted = formatDate(new Date());
      const sectionName = getSectionName(code, label);
      const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

      // ── First Page: Report Header Double-Border Banner ───────────────────────
      doc.setDrawColor(15, 23, 42); // dark blue
      doc.setLineWidth(0.4);
      doc.rect(14, 8, 182, 20); // main box
      doc.rect(14.5, 8.5, 181, 19); // inner nested box for double border look!

      // Add Logos if loaded successfully
      if (hospitalLogoImg) {
        doc.addImage(hospitalLogoImg, 'JPEG', 16, 10.5, 15, 15);
      }

      doc.setFontSize(13);
      doc.setFont("Roboto", "bold");
      doc.setTextColor(30, 58, 138); // Navy blue
      doc.text("GOVERNMENT HOSPITAL VIRUDHACHALAM", 105, 16, { align: 'center' });
      
      doc.setFontSize(11);
      doc.setTextColor(185, 28, 28); // Dark red
      doc.text("PENDING BILLS REPORT", 105, 22, { align: 'center' });

      // Metadata Table Box below top banner
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.35);
      doc.rect(14, 30, 182, 16);

      doc.setFont("Roboto", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      
      // Column 1
      doc.text("Section", 17, 34.5);
      doc.text("Report Date", 17, 39.5);
      doc.text("Total Pending Bills", 17, 44.5);
      
      doc.setFont("Roboto", "normal");
      doc.text(`: ${sectionName}`, 52, 34.5);
      doc.text(`: ${todayFormatted}`, 52, 39.5);
      doc.text(`: ${aBills.length}`, 52, 44.5);
      
      // Column 2
      doc.setFont("Roboto", "bold");
      doc.text("Report Time", 115, 34.5);
      doc.text("Printed By", 115, 39.5);
      doc.text("Total Companies", 115, 44.5);
      
      doc.setFont("Roboto", "normal");
      doc.text(`: ${timeStr}`, 143, 34.5);
      doc.text(`: ${assistantName || 'Assistant'}`, 143, 39.5);
      doc.text(`: ${companies.length}`, 143, 44.5);

      // Stat cards rendering function
      const drawCard = (x, y, w, h, bg, border, cardLabel, cardValue, labelColor, valColor) => {
        doc.setFillColor(bg[0], bg[1], bg[2]);
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.setLineWidth(0.25);
        doc.roundedRect(x, y, w, h, 1, 1, "FD");
        
        doc.setFont("Roboto", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(labelColor[0], labelColor[1], labelColor[2]);
        doc.text(cardLabel, x + w / 2, y + 4.5, { align: 'center' });
        
        doc.setFontSize(8.5);
        doc.setTextColor(valColor[0], valColor[1], valColor[2]);
        doc.text(cardValue, x + w / 2, y + 10.5, { align: 'center' });
      };

      // Draw 5 Stat Cards side-by-side
      drawCard(14, 48, 32, 14, [255, 247, 237], [254, 215, 170], "TOTAL BILLS", `${aBills.length}`, [194, 65, 12], [15, 23, 42]);
      drawCard(48.5, 48, 32, 14, [239, 246, 255], [219, 234, 254], "TOTAL COMPANIES", `${companies.length}`, [29, 78, 216], [15, 23, 42]);
      drawCard(83, 48, 44, 14, [240, 253, 244], [220, 252, 231], "TOTAL PENDING AMOUNT", `₹ ${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [21, 128, 61], [15, 23, 42]);
      drawCard(129.5, 48, 32, 14, [254, 242, 242], [254, 226, 226], "PENDING FROM", oldestStr, [185, 28, 28], [15, 23, 42]);
      drawCard(164, 48, 32, 14, [250, 245, 255], [243, 232, 255], "PENDING TO", latestStr, [107, 33, 168], [15, 23, 42]);

      // COMPANY WISE SUMMARY Title Header Box
      doc.setFillColor(15, 23, 42); // Navy/Slate background
      doc.rect(14, 64, 182, 6, "F");
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text("COMPANY WISE SUMMARY", 105, 68.2, { align: 'center' });

      // Summary Table starting at Y=70
      const abstractHeaders = [["S.No", "Company Name", "Total Bills", "Total Amount (₹)", "Pending From", "Pending To"]];
      const abstractData = companies.map((c, idx) => [
        idx + 1,
        c.name,
        c.bills.length,
        `₹ ${c.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
        formatDate(c.oldestDate),
        formatDate(c.latestDate)
      ]);
      
      abstractData.push([
        "",
        "Total Companies",
        companies.length,
        "",
        "",
        ""
      ]);
      abstractData.push([
        "",
        "Total Pending Bills",
        aBills.length,
        "",
        "",
        ""
      ]);
      abstractData.push([
        "",
        "Grand Total Amount",
        "",
        `₹ ${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
        "",
        ""
      ]);

      autoTable(doc, {
        head: abstractHeaders,
        body: abstractData,
        startY: 70,
        margin: { left: 14, right: 14, bottom: 25 },
        theme: 'grid',
        headStyles: { fillColor: [238, 242, 255], textColor: [55, 48, 163], fontStyle: 'bold', fontSize: 9.5, lineWidth: 0.15, lineColor: [203, 213, 225] },
        styles: { fontSize: 9, cellPadding: 3, textColor: [51, 65, 85], font: 'Roboto' },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 62, halign: 'left' },
          2: { cellWidth: 22, halign: 'center' },
          3: { cellWidth: 34, halign: 'right' },
          4: { cellWidth: 26, halign: 'center' },
          5: { cellWidth: 26, halign: 'center' }
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: function (data) {
          if (data.row.index === abstractData.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = [255, 255, 255];
            data.cell.styles.fillColor = [15, 23, 42]; // Dark Blue for Grand Total
          } else if (data.row.index >= abstractData.length - 3) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = [30, 41, 59];
            data.cell.styles.fillColor = [238, 242, 255]; // Light Blue for summaries
          }
        }
      });

      // ── Rotating Palette colors for Company Detailed Section Tables ──────────
      const compColors = [
        { primary: [107, 33, 168], light: [250, 245, 255] }, // Purple
        { primary: [13, 148, 136], light: [240, 253, 244] }, // Teal
        { primary: [194, 65, 12], light: [255, 247, 237] },  // Orange
        { primary: [29, 78, 216], light: [239, 246, 255] },  // Blue
        { primary: [185, 28, 28], light: [254, 242, 242] }   // Red
      ];

      // ── Pages 2+: Company-wise Detailed Reports ──────────────────────────────
      companies.forEach((c, compIdx) => {
        doc.addPage();
        const compColor = compColors[compIdx % compColors.length];
        
        let cumulativeSum = 0;
        const bodyData = c.bills.map((b, idx) => {
          const amt = parseFloat(b.amount || 0);
          cumulativeSum += amt;
          const subHead = getSubHead(b);
          const detailHead = getDetailHead(b);
          return [
            idx + 1,
            b.billRegisterNo ? b.billRegisterNo.split('-').pop() : '-',
            b.invoiceNo || '-',
            formatDate(b.invoiceDate),
            subHead,
            detailHead,
            `₹ ${amt.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
            `₹ ${cumulativeSum.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
            getPendingDaysStr(b.invoiceDate)
          ];
        });

        // Add Company Total row
        bodyData.push([
          "",
          "",
          "",
          "",
          "",
          `Total Bills : ${c.bills.length}`,
          "Company Total :",
          `₹ ${c.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
          ""
        ]);

        let lastDrawnRowIndex = -1;
        let pageTotals = {};

        autoTable(doc, {
          head: [["S.No", "BR No", "Invoice No", "Invoice Date", "Sub Head", "Detail Head", "Amount (₹)", "Running Total (₹)", "Pending Days"]],
          body: bodyData,
          startY: 33,
          margin: { top: 33, bottom: 25, left: 14, right: 14 },
          theme: 'grid',
          headStyles: { fillColor: compColor.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9.5, lineWidth: 0.1, lineColor: [203, 213, 225] },
          styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [51, 65, 85], font: 'Roboto' },
          columnStyles: {
            0: { cellWidth: 13, halign: 'center' },
            1: { cellWidth: 14, halign: 'center' },
            2: { cellWidth: 20, halign: 'center' },
            3: { cellWidth: 25, halign: 'center' },
            4: { cellWidth: 18, halign: 'left' },
            5: { cellWidth: 18, halign: 'left' },
            6: { cellWidth: 22, halign: 'right' },
            7: { cellWidth: 26, halign: 'right' },
            8: { cellWidth: 26, halign: 'center' }
          },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          didParseCell: function (data) {
            if (data.row.index === bodyData.length - 1) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.textColor = [255, 255, 255];
              data.cell.styles.fillColor = compColor.primary; // solid color theme total background
            }
          },
          willDrawCell: function (data) {
            if (data.section === 'body') {
              lastDrawnRowIndex = data.row.index;
              if (data.column.index === 0) {
                const pageNum = doc.internal.getNumberOfPages();
                const rawRow = c.bills[data.row.index];
                if (rawRow) {
                  const amt = parseFloat(rawRow.amount || 0);
                  pageTotals[pageNum] = (pageTotals[pageNum] || 0) + amt;
                }
              }
            }
          },
          didDrawPage: function (data) {
            // Draw Company Name & Detailed Header at the top
            doc.setFont("Roboto", "bold");
            doc.setFontSize(10.5);
            doc.setTextColor(compColor.primary[0], compColor.primary[1], compColor.primary[2]);
            doc.text(`Company Name : ${c.name}`, 14, 12);
            
            doc.setFont("Roboto", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(51, 65, 85);
            doc.text(`Total Bills : ${c.bills.length}   |   Pending From : ${formatDate(c.oldestDate)}   |   Pending To : ${formatDate(c.latestDate)}`, 14, 17);
            
            // Draw Page Total Background
            const pageNum = doc.internal.getNumberOfPages();
            const pTotal = pageTotals[pageNum] || 0;
            
            doc.setFillColor(254, 249, 195); // Light Yellow bg for Page Total
            doc.rect(14, 270, 182, 6, "F");
            
            doc.setFontSize(9);
            doc.setFont("Roboto", "bold");
            doc.setTextColor(133, 77, 14); // Dark Yellow text
            doc.text(`Page Total : ₹ ${pTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, 16, 274.5);
            
            if (lastDrawnRowIndex < bodyData.length - 1) {
              doc.setFont("Roboto", "italic");
              doc.setFontSize(8);
              doc.setTextColor(100, 116, 139);
              doc.text("Continued on Next Page...", 14, 279);
            }
          }
        });
      });

      // ── Draw Grand Total Block at the End ──────────────────────────────────
      let finalY = doc.lastAutoTable.finalY || 30;
      if (finalY > 240) {
        doc.addPage();
        finalY = 20;
      } else {
        finalY += 10;
      }
      
      doc.setFillColor(15, 23, 42); // Dark Blue
      doc.rect(14, finalY, 182, 14, "F");
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text("Grand Total Amount", 18, finalY + 9);
      doc.text(`₹ ${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, 192, finalY + 9, { align: 'right' });

      // ── Draw Prepared By, Circular Stamp and Notes Block ──────────────────
      finalY = finalY + 18;
      if (finalY > 230) {
        doc.addPage();
        finalY = 20;
      }
      
      // Outer border box around the entire signatures/footer block
      doc.setDrawColor(203, 213, 225); // light grey
      doc.setLineWidth(0.3);
      doc.rect(14, finalY, 182, 34);
      
      // Left Part: Prepared By & Printed Date/Time
      doc.setFont("Roboto", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      
      doc.text("Prepared By", 18, finalY + 8);
      doc.text("Printed Date", 18, finalY + 16);
      doc.text("Printed Time", 18, finalY + 24);
      
      doc.setFont("Roboto", "normal");
      doc.text(`: ${assistantName || 'Assistant'}`, 40, finalY + 8);
      doc.text(`: ${todayFormatted}`, 40, finalY + 16);
      doc.text(`: ${timeStr}`, 40, finalY + 24);
      
      // Middle Part: Circular Stamp
      const stampX = 102;
      const stampY = finalY + 17;
      doc.setDrawColor(30, 58, 138); // blue
      doc.setLineWidth(0.4);
      doc.circle(stampX, stampY, 13, "S"); // outer circle
      doc.circle(stampX, stampY, 10.5, "S"); // inner circle
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(4.5);
      doc.setTextColor(30, 58, 138);
      doc.text("GOVERNMENT HOSPITAL", stampX, stampY - 2.5, { align: 'center' });
      doc.text("VIRUDHACHALAM", stampX, stampY + 3.5, { align: 'center' });
      
      // Right Part: Note Box
      doc.setFillColor(255, 251, 235); // light yellow (#fffbeb)
      doc.setDrawColor(245, 158, 11); // amber border (#f59e0b)
      doc.setLineWidth(0.3);
      doc.rect(125, finalY + 4, 66, 26, "FD");
      
      doc.setFont("Roboto", "bold");
      doc.setFontSize(8);
      doc.setTextColor(180, 83, 9); // amber dark (#b45309)
      doc.text("Note:", 128, finalY + 10);
      
      doc.setFont("Roboto", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text("• This report contains all pending bills as on date.", 128, finalY + 14);
      doc.text("• Pending Days calculated from Invoice Date.", 128, finalY + 18);
      doc.text("• Amounts are shown in Indian Rupees (₹).", 128, finalY + 22);

      // ── Post-processing: Add Page Numbers & Footer ────────────────────────────
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8.5);
        doc.setFont("Roboto", "normal");
        doc.setTextColor(100, 116, 139);
        
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(14, 282, 196, 282);
        
        doc.text("Government Hospital, Virudhachalam", 14, 287);
        doc.text("Pending Bills Report", 14, 291);
        
        doc.text(`Generated on : ${todayFormatted} ${timeStr}`, 196, 287, { align: 'right' });
        doc.text(`Page ${i} of ${totalPages}`, 196, 291, { align: 'right' });
      }

      doc.save(`${sectionName}_Report.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("Error generating PDF: " + err.message + "\n" + err.stack);
    }
  };

  const handleExportPendingPDF = async () => {
    const pendingBillsList = bills.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
    const loadLogoWithTimeout = (url) => {
      return Promise.race([
        loadLogoImg(url),
        new Promise(r => setTimeout(() => r(null), 1000))
      ]);
    };
    const tnLogo = await loadLogoWithTimeout('/tn_logo.png');
    const hospitalLogo = await loadLogoWithTimeout('/new_logo.jpg');
    const label = `Assistant ${getAssistantLabel(assistantType)} Pending Bills`;
    const code = `ast-${assistantType.replace('A', '')}`;
    exportAssistantBillsPDF(pendingBillsList, label, code, tnLogo, hospitalLogo);
  };

  const handleExportPendingReport = () => {
    const pendingBillsList = bills.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
    const dataToExport = pendingBillsList.map((b, i) => {
      return {
        'Sl.No': i + 1,
        'Bill Register No': b.billRegisterNo || '-',
        'Company Name': (b.companyNameAndAddress || '').substring(0, 20),
        'Invoice No': b.invoiceNo || '-',
        'Invoice Date': b.invoiceDate || '-',
        'Bill Amount': parseFloat(b.amount) || 0,
        'Current Status': getDescriptiveStatus(b),
        'Pending With': `Assistant ${getAssistantLabel(assistantType)}`,
        'Number of Pending Days': calculatePendingDays(b.receivedDate)
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Pending_Report_${assistantType}`);
    XLSX.writeFile(workbook, `Assistant_${assistantType}_Pending_Report.xlsx`);
  };

  const openBulkEditModal = () => {
    setIsBulkEditing(true);
    setEditForm({
      pendingPaid: 'Pending',
      paymentMode: '',
      paidInvoiceAmount: '',
      billNetAmount: '',
      paidDate: '',
      paymentChequeTokenNo: ''
    });
  };

  const handleBulkEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      await Promise.all(
        Array.from(selectedBills).map(id =>
          fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(editForm)
          })
        )
      );
      setIsBulkEditing(false);
      setSelectedBills(new Set());
      fetchBills();
      alert('Bulk update completed successfully!');
    } catch (error) {
      alert('Error updating payment details in bulk');
      setLoading(false);
    }
  };

  const handleForwardToDistribute = async (bill) => {
    if (!bill.paymentMode && !bill.paidInvoiceAmount && !bill.billNetAmount) {
      alert('Please fill in at least the payment details (Payment Mode, Amount) before forwarding to Distribute Officer.');
      return;
    }
    if (window.confirm(`Forward bill ${bill.billRegisterNo} to Distribute Officer for approval?`)) {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/assistant-tables/${assistantType}/${bill.id}/forward-to-distribute`,
          { method: 'POST' }
        );
        const data = await response.json();
        if (data.success) {
          alert('Bill forwarded to Distribute Officer for approval!');
          fetchBills();
          if (selectedBills.has(bill.id)) {
            const newSelected = new Set(selectedBills);
            newSelected.delete(bill.id);
            setSelectedBills(newSelected);
          }
        } else {
          alert(data.message || 'Failed to forward bill');
        }
      } catch (err) {
        alert('Connection error');
      }
    }
  };

  const addFilter = () => {
    setFilters([...filters, { column: 'All Columns', value: '' }]);
  };

  const removeFilter = (index) => {
    const newFilters = filters.filter((_, i) => i !== index);
    setFilters(newFilters.length ? newFilters : [{ column: 'All Columns', value: '' }]);
  };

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

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    setFilters(newFilters);
  };

  const filteredBills = bills.filter(bill => {
    return filters.every(filter => {
      const searchColumn = filter.column;
      const query = filter.value ? filter.value.toLowerCase().trim() : '';
      if (!query) return true;

      const checkMatch = (val) => {
        if (val == null) return false;
        return val.toString().toLowerCase().includes(query);
      };

      if (searchColumn === 'All Columns') {
        return (
          checkMatch(bill.billRegisterNo) ||
          checkMatch(bill.receivedDate) ||
          checkMatch(bill.companyNameAndAddress) ||
          checkMatch(bill.invoiceNo) ||
          checkMatch(bill.invoiceDate) ||
          checkMatch(bill.supplyOrderNo) ||
          checkMatch(getSubHead(bill)) ||
          checkMatch(getDetailHead(bill)) ||
          checkMatch(bill.pendingPaid) ||
          checkMatch(bill.paidDate) ||
          checkMatch(bill.paymentChequeTokenNo)
        );
      }

      const valueToCheck = (() => {
        switch (searchColumn) {
          case 'Bill Reg No': return bill.billRegisterNo;
          case 'Received Date': return bill.receivedDate;
          case 'Company Name': return bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ')[0] : null;
          case 'Address': return bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ').slice(1).join(', ') : null;
          case 'Invoice No': return bill.invoiceNo;
          case 'Invoice Date': return bill.invoiceDate;
          case 'Amount': return bill.amount;
          case 'Supply Order No': return bill.supplyOrderNo;
          case 'Sub Head': return getSubHead(bill);
          case 'Detail Head': return getDetailHead(bill);
          case 'Payment Status': return bill.pendingPaid || 'Pending';
          case 'Paid Date': return bill.paidDate;
          case 'Cheque/Token No': return bill.paymentChequeTokenNo;
          default: return null;
        }
      })();

      return checkMatch(valueToCheck);
    });
  });

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(filteredBills.map(b => b.id)));
    } else {
      setSelectedBills(new Set());
    }
  };

  const handleSelectBill = (id) => {
    const newSelected = new Set(selectedBills);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedBills(newSelected);
  };

  const handleStageForward = async (bill) => {
    let nextStage = 'ASSISTANT';
    if (assistantType === 'RC') nextStage = 'ASSISTANT';
    else if (assistantType === 'ASST') nextStage = 'OS_VERIFIER';
    else if (assistantType === 'OS') nextStage = 'JAO_APPROVER';
    else if (assistantType === 'JAO') {
      nextStage = bill.workflowType === 'WAY_1' ? 'MEDICAL_OFFICER' : 'PAID_CLOSED';
    }
    else if (assistantType === 'MO') nextStage = 'PAID_CLOSED';

    if (!window.confirm(`Forward bill ${bill.billRegisterNo || bill.id} to ${nextStage}?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/forward`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bill.id, targetStage: nextStage })
      });
      const data = await res.json();
      if (data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `Forwarded to ${nextStage}` });
        fetchBills();
      } else {
        setError(data.message || 'Failed to forward bill');
      }
    } catch (e) {
      setError('Connection error forwarding bill');
    }
  };

  const handleStageReturn = async (bill) => {
    let prevStage = 'RECORD_CLERK';
    if (assistantType === 'ASST') prevStage = 'RECORD_CLERK';
    else if (assistantType === 'OS') prevStage = 'ASSISTANT';
    else if (assistantType === 'JAO') prevStage = 'OS_VERIFIER';
    else if (assistantType === 'MO') prevStage = 'JAO_APPROVER';

    const reason = window.prompt(`Reason for returning bill ${bill.billRegisterNo || bill.id} to ${prevStage}:`);
    if (reason === null) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/workflow/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bill.id, previousStage: prevStage, returnReason: reason })
      });
      const data = await res.json();
      if (data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `Returned to ${prevStage}` });
        fetchBills();
      } else {
        setError(data.message || 'Failed to return bill');
      }
    } catch (e) {
      setError('Connection error returning bill');
    }
  };

  const handleBulkForwardToDistribute = async () => {
    if (selectedBills.size === 0) return;

    // Validate that all selected bills have some payment info updated
    for (const id of selectedBills) {
      const bill = bills.find(b => b.id === id);
      if (bill && !bill.paymentMode && !bill.paidInvoiceAmount && !bill.billNetAmount) {
        alert(`Bill ${bill.billRegisterNo} is missing payment details. Please update it before forwarding.`);
        return;
      }
    }

    if (!window.confirm(`Forward ${selectedBills.size} bill(s) to Distribute Officer for approval?`)) return;

    setIsForwardingBulk(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/bulk-forward`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedBills) })
      });
      const data = await response.json();
      if (response.ok) {
        setIsBulkEditing(false);
        setSelectedBills(new Set());
        fetchBills();
        setSuccessModal({ isOpen: true, message: `Successfully updated ${selectedBills.size} bills!` });
      } else {
        setError('Failed to bulk update payment details');
      }
    } catch (error) {
      setError('Error during bulk update');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBill = (bill) => {
    const displayNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
    setConfirmModal({
      isOpen: true,
      title: 'Delete Bill',
      message: `Are you sure you want to permanently delete Bill Register No. "${displayNo}"? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ regNos: [bill.billRegisterNo] })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setSuccessModal({ isOpen: true, message: data.message || 'Bill deleted successfully!' });
            fetchBills();
          } else {
            setError(data.message || 'Failed to delete bill');
          }
        } catch (err) {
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
      message: `Are you sure you want to permanently delete the ${selectedBills.size} selected bill(s)? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ regNos: selectedRegNos })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setSelectedBills(new Set());
            setSuccessModal({ isOpen: true, message: data.message || `${selectedBills.size} bill(s) deleted successfully!` });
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

  return (
    <div className={isUnifiedView ? "unified-view-container" : "stock-dashboard-wrapper"}>
      {!isUnifiedView && (
        <aside className="stock-sidebar">
          <div className="stock-sidebar-header">
            <div className="stock-brand-icon" style={{ color: '#be185d' }}>
              <Users size={28} />
            </div>
            <h2>Assistant Portal</h2>
          </div>
          
          <div className="officer-profile">
            <div className="profile-avatar" style={{ backgroundColor: '#fce7f3', color: '#be185d' }}>
              {assistantType || 'A'}
            </div>
            <div className="profile-info">
              <p className="profile-name">{assistantName || 'Assistant'}</p>
              <p className="profile-role">Assistant {assistantType}</p>
            </div>
          </div>

          <div className="stock-sidebar-nav">
            <button className="stock-nav-item active">
              <ClipboardCheck size={20} />
              My Tasks
            </button>
          </div>
          
          <div className="stock-sidebar-footer">
            <button className="btn btn-outline btn-block" onClick={handleLogout}>
              <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Logout
            </button>
          </div>
        </aside>
      )}

      <main className="stock-main-content" style={isUnifiedView ? { margin: 0, padding: 0 } : {}}>
        <header className="stock-topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {isUnifiedView && onBackToDash && (
              <button className="btn btn-outline" onClick={onBackToDash} style={{ marginRight: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
                <ArrowLeft size={16} /> Back to Dashboard
              </button>
            )}
            <div className="topbar-title">
              Task Overview
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => setShowPendingReportModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #ca8a04', backgroundColor: '#fefce8', color: '#854d0e', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
            >
              <FileText size={16} /> Pending REPORT
            </button>
            <button
              onClick={handleExportExcel}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #10b981', backgroundColor: '#ecfdf5', color: '#059669', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
            >
              <Download size={16} /> Export Excel
            </button>
          </div>
        </header>

        <div className="stock-content-area">
          <div className="stock-page-header">
            <h1>Assigned Bills ({assistantType} Register)</h1>
            <p>Complete the payment details for the forwarded bills.</p>
          </div>

          {/* Stats bar */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
            <div style={{ backgroundColor: '#fdf2f8', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #fbcfe8' }}>
              <div style={{ fontSize: '1.25rem' }}>📁</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#831843', lineHeight: 1 }}>{bills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#be185d' }}>Total Bills</div>
              </div>
            </div>
            <div style={{ backgroundColor: '#eff6ff', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #bfdbfe' }}>
              <div style={{ fontSize: '1.25rem' }}>🔄</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e3a8a', lineHeight: 1 }}>{bills.filter(b => b.status === 'FORWARDED_TO_DISTRIBUTE' || b.paymentMode || b.paymentChequeTokenNo || b.paidDate).length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#2563eb' }}>Process</div>
              </div>
            </div>
            <div style={{ backgroundColor: '#fefce8', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #fef08a' }}>
              <div style={{ fontSize: '1.25rem' }}>⏳</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{bills.filter(b => b.status !== 'FORWARDED_TO_DISTRIBUTE' && !b.paymentMode && !b.paymentChequeTokenNo && !b.paidDate).length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#ca8a04' }}>Pending</div>
              </div>
            </div>
            <div style={{ backgroundColor: '#fff1f2', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #fecdd3' }}>
              <div style={{ fontSize: '1.25rem' }}>💰</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                  ₹{bills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Pending Amount</div>
              </div>
            </div>
          </div>

          {error && <div className="error-alert">{error}</div>}

          {/* Bulk Action Toolbar */}
          {selectedBills.size > 0 && (
            <div style={{ backgroundColor: '#fdf2f8', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #fbcfe8' }}>
              <div style={{ fontWeight: '600', color: '#831843' }}>
                {selectedBills.size} bill(s) selected
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  onClick={openBulkEditModal}
                  style={{ backgroundColor: '#059669', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem', border: 'none', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  <Edit size={16} />
                  Bulk Update ({selectedBills.size})
                </button>
                <button
                  onClick={handleBulkForwardToDistribute}
                  style={{ backgroundColor: '#be185d', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem', border: 'none', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  <ArrowRight size={16} />
                  {isForwardingBulk ? 'Forwarding...' : 'Bulk Forward for Approval'}
                </button>
                <button
                  onClick={handleBulkDelete}
                  style={{ backgroundColor: '#dc2626', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem', border: 'none', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  <Trash2 size={16} />
                  Bulk Delete ({selectedBills.size})
                </button>
                <button
                  onClick={() => setSelectedBills(new Set())}
                  style={{ backgroundColor: 'transparent', color: '#831843', border: '1px solid #fbcfe8', padding: '0.5rem 1rem', borderRadius: '0.25rem', cursor: 'pointer', fontWeight: '600' }}
                >
                  Clear Selection
                </button>
              </div>
            </div>
          )}

          <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', maxWidth: '700px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#be185d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                Advanced Filters
              </h3>
            </div>

            {filters.map((filter, index) => (
              <div key={index} style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder={`Search by ${filter.column}...`}
                  value={filter.value}
                  onChange={(e) => updateFilter(index, 'value', e.target.value)}
                  list={filter.column === 'Company Name' ? 'assistant-company-suggestions' : undefined}
                  style={{ flexGrow: 1, padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', minWidth: '150px' }}
                />
                {filter.column === 'Company Name' && (
                  <datalist id="assistant-company-suggestions">
                    {uniqueCompanies.map(c => <option key={c} value={c} />)}
                  </datalist>
                )}
                <select
                  value={filter.column}
                  onChange={(e) => updateFilter(index, 'column', e.target.value)}
                  style={{ padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', backgroundColor: 'white', minWidth: '150px' }}
                >
                  <option value="All Columns">All Columns</option>
                  {FILTER_COLUMNS.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
                {filters.length > 1 && (
                  <button
                    onClick={() => removeFilter(index)}
                    style={{ padding: '0.75rem', borderRadius: '0.5rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                    title="Remove Filter"
                  >
                    X
                  </button>
                )}
              </div>
            ))}
            <div>
              <button
                onClick={addFilter}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.5rem', border: '1px dashed #be185d', backgroundColor: 'transparent', color: '#be185d', cursor: 'pointer', fontWeight: '500', fontSize: '0.9rem' }}
              >
                + Add Filter
              </button>
            </div>
          </div>

          <div className="table-responsive" style={{ backgroundColor: 'white', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflowX: 'auto', paddingBottom: '1rem' }}>
            {loading ? (
              <div className="loading-state" style={{ padding: '2rem', textAlign: 'center' }}>Loading your tasks...</div>
            ) : bills.length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
                <ClipboardCheck size={48} className="empty-icon" style={{ color: '#be185d', margin: '0 auto 1rem' }} />
                <h3>No Tasks Assigned</h3>
                <p>You have no pending bills to process at this time.</p>
              </div>
            ) : (
              <table className="table table-bordered table-hover" style={{ width: 'max-content', borderCollapse: 'collapse', textAlign: 'left', minWidth: '100%' }}>
                <thead style={{ backgroundColor: '#fdf2f8', borderBottom: '2px solid #fbcfe8' }}>
                  <tr>
                    <th style={{ padding: '0.75rem', width: '40px' }}>
                      <input 
                        type="checkbox" 
                        checked={filteredBills.length > 0 && selectedBills.size === filteredBills.length}
                        onChange={handleSelectAll}
                        style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#be185d' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Sl.No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Bill Register No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Status</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Received Date</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Company Name</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Address</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Invoice No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Invoice Date</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Amount</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order Date</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Sub Head</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Detail Head</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Stock Book Name</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Stock Book Page No</th>
                    <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem', borderLeft: '2px solid #34d399' }}>Payment Mode</th>
                    <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Paid Invoice Amount</th>
                    <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Bill Net Amount</th>
                    <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Paid Date</th>
                    <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Payment Cheque/Token No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem', position: 'sticky', right: 0, backgroundColor: '#fdf2f8', zIndex: 1 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBills.map((bill, index) => {
                    const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
                    const cName = parts[0] || '-';
                    const cAddr = parts.length > 1 ? parts.slice(1).join(', ') : '-';
                    return (
                    <tr key={bill.id} style={{ borderBottom: '1px solid #fbcfe8', fontSize: '0.9rem', backgroundColor: selectedBills.has(bill.id) ? '#fdf2f8' : 'transparent' }}>
                      <td style={{ padding: '0.75rem' }}>
                        <input 
                          type="checkbox" 
                          checked={selectedBills.has(bill.id)}
                          onChange={() => handleSelectBill(bill.id)}
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#be185d' }}
                        />
                      </td>
                      <td style={{ padding: '0.75rem' }}>{index + 1}</td>
                      <td style={{ padding: '0.75rem', fontWeight: '600' }}>{formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id)}</td>
                      <td style={{ padding: '0.75rem' }}>
                        {bill.status === 'REJECTED' ? (
                          <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ❌ Rejected
                          </span>
                        ) : bill.status === 'FORWARDED_TO_DISTRIBUTE' ? (
                          <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ✓ Forwarded to DO
                          </span>
                        ) : (bill.paymentMode || bill.paymentChequeTokenNo || bill.paidDate) ? (
                          <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            📋 Ready to Forward
                          </span>
                        ) : (
                          <span style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ⏳ Pending Update
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.receivedDate}</td>
                      <td style={{ padding: '0.75rem', maxWidth: '130px' }}>{cName?.length > 25 ? cName.substring(0, 25) + '...' : cName}</td>
                      <td style={{ padding: '0.75rem', maxWidth: '180px' }}>{cAddr}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.invoiceNo}</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.invoiceDate}</td>
                      <td style={{ padding: '0.75rem', fontWeight: 'bold' }}>{bill.amount}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.supplyOrderNo}</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.supplyOrderDate}</td>
                      <td style={{ padding: '0.75rem' }}>{getSubHead(bill)}</td>
                      <td style={{ padding: '0.75rem' }}>{getDetailHead(bill)}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.stockBookName}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.stockBookPageNo}</td>
                      
                      {/* Payment Details Columns */}
                      <td style={{ padding: '0.75rem', borderLeft: '2px solid #a7f3d0' }}>{bill.paymentMode || '-'}</td>
                      <td style={{ padding: '0.75rem' }}>{ (bill.paidInvoiceAmount !== null && bill.paidInvoiceAmount !== undefined && bill.paidInvoiceAmount !== '') ? bill.paidInvoiceAmount : (bill.amount || '-') }</td>
                      <td style={{ padding: '0.75rem' }}>{ bill.billNetAmount || '-' }</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.paidDate || '-'}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.paymentChequeTokenNo || '-'}</td>
                      
                      <td style={{ padding: '0.75rem', position: 'sticky', right: 0, backgroundColor: '#fff', borderLeft: '1px solid #f3f4f6', zIndex: 1 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          <button 
                            className="btn-download" 
                            onClick={() => openEditModal(bill)}
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                          >
                            <Edit size={14} /> Update
                          </button>
                          <button 
                            onClick={() => handleStageForward(bill)}
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                          >
                            <ArrowRight size={13} /> {assistantType === 'RC' ? 'Forward to Assistant' : assistantType === 'ASST' ? 'Forward to OS' : assistantType === 'OS' ? 'Forward to JAO' : assistantType === 'JAO' ? (bill.workflowType === 'WAY_1' ? 'Forward to BSO' : 'Approve & Pay') : 'Final Approve'}
                          </button>
                          {assistantType !== 'RC' && (
                            <button 
                              onClick={() => handleStageReturn(bill)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#d97706', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                              <ArrowLeft size={13} /> Return
                            </button>
                          )}
                          <button 
                            onClick={() => handleDeleteBill(bill)}
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </td>

                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      {/* Edit Modal */}
      {(editingBill || isBulkEditing) && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.5rem', width: '90%', maxWidth: '500px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: 0, color: '#1e293b' }}>
                {isBulkEditing ? `Bulk Update ${selectedBills.size} Bills` : 'Update Payment Details'}
              </h3>
              <button onClick={() => { setEditingBill(null); setIsBulkEditing(false); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={isBulkEditing ? handleBulkEditSubmit : handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Payment Status (Auto)</label>
                <input 
                  type="text"
                  value={editForm.pendingPaid} 
                  readOnly
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#475569', cursor: 'not-allowed' }}
                />
                <p style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.25rem' }}>* Status updates automatically based on workflow.</p>
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Payment Mode</label>
                <select 
                  value={editForm.paymentMode} 
                  onChange={(e) => setEditForm({...editForm, paymentMode: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', backgroundColor: 'white' }}
                >
                  <option value="">Select Mode...</option>
                  <option value="NEFT">NEFT</option>
                  <option value="IFHRM">IFHRM</option>
                  <option value="CMCHIS">CMCHIS</option>
                  <option value="SNA-CEMONCE">SNA-CEMONCE</option>
                  <option value="SNATAEI">SNATAEI</option>
                  <option value="SNA-SNCU">SNA-SNCU</option>
                  <option value="KAVAKALP">KAVAKALP</option>
                  <option value="NQAS">NQAS</option>
                  <option value="BMW">BMW</option>
                  <option value="LAKSHAYA">LAKSHAYA</option>
                  <option value="JSY-ADMIN">JSY-ADMIN</option>
                  <option value="CMCHIS-NK48">CMCHIS-NK48</option>
                  <option value="OTHERS">OTHERS</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Paid Invoice Amount</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editForm.paidInvoiceAmount} 
                    onChange={(e) => setEditForm({...editForm, paidInvoiceAmount: e.target.value})}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Bill Net Amount</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editForm.billNetAmount} 
                    onChange={(e) => setEditForm({...editForm, billNetAmount: e.target.value})}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Paid Date</label>
                <input 
                  type="date" 
                  value={editForm.paidDate} 
                  onChange={(e) => setEditForm({...editForm, paidDate: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>Payment Cheque / Token No</label>
                <input 
                  type="text" 
                  value={editForm.paymentChequeTokenNo} 
                  onChange={(e) => setEditForm({...editForm, paymentChequeTokenNo: e.target.value})}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1' }}
                />
              </div>
              
              <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => { setEditingBill(null); setIsBulkEditing(false); }} style={{ padding: '0.5rem 1rem', border: '1px solid #cbd5e1', borderRadius: '0.25rem', background: 'white', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit"  style={{ padding: '0.5rem 1rem', border: 'none', borderRadius: '0.25rem', background: '#059669', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Check size={16} /> {isBulkEditing ? `Update ${selectedBills.size} Bills` : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pending Report Modal */}
      {showPendingReportModal && (() => {
        const pendingBillsList = bills.filter(b => b.pendingPaid !== 'Paid' && b.pendingPaid !== 'paid');
        const totalAmount = pendingBillsList.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);
        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.5rem', width: '95%', maxWidth: '1100px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ margin: 0, color: '#854d0e', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileText size={20} /> Pending Report - {getAssistantLabel(assistantType)}
                </h3>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <button onClick={handleExportPendingReport} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', borderRadius: '0.25rem', border: 'none', backgroundColor: '#059669', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>
                    <Download size={14} /> Export Report to Excel
                  </button>
                  <button onClick={handleExportPendingPDF} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', borderRadius: '0.25rem', border: 'none', backgroundColor: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>
                    <FileText size={14} /> Export Report to PDF
                  </button>
                  <button onClick={() => setShowPendingReportModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                    <X size={20} />
                  </button>
                </div>
              </div>
              
              <div style={{ overflowY: 'auto', flexGrow: 1, border: '1px solid #e2e8f0', borderRadius: '0.5rem' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead style={{ backgroundColor: '#fefce8', position: 'sticky', top: 0, zIndex: 1 }}>
                    <tr>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Register No</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Company Name & Address</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Invoice No</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Invoice Date</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a', textAlign: 'right' }}>Bill Amount</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Status</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Pending With</th>
                      <th style={{ padding: '0.75rem', color: '#854d0e', borderBottom: '2px solid #fef08a' }}>Pending Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingBillsList.length === 0 ? (
                      <tr>
                        <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No pending bills found.</td>
                      </tr>
                    ) : (
                      pendingBillsList.map((b, idx) => {
                        return (
                          <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                            <td style={{ padding: '0.75rem', fontWeight: '500' }}>{b.billRegisterNo || '-'}</td>
                            <td style={{ padding: '0.75rem', fontSize: '0.85rem' }}>{b.companyNameAndAddress || '-'}</td>
                            <td style={{ padding: '0.75rem' }}>{b.invoiceNo || '-'}</td>
                            <td style={{ padding: '0.75rem' }}>{b.invoiceDate || '-'}</td>
                            <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>₹{parseFloat(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style={{ padding: '0.75rem' }}>{getDescriptiveStatus(b)}</td>
                            <td style={{ padding: '0.75rem' }}>Assistant {getAssistantLabel(assistantType)}</td>
                            <td style={{ padding: '0.75rem' }}>{calculatePendingDays(b.receivedDate)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              
              <div style={{ marginTop: '1rem', backgroundColor: '#fefce8', padding: '1rem', borderRadius: '0.5rem', display: 'flex', justifyContent: 'space-between', border: '1px solid #fef08a' }}>
                <div style={{ fontWeight: '600', color: '#854d0e' }}>
                  Total Bills: {pendingBillsList.length}
                </div>
                <div style={{ fontWeight: '700', color: '#854d0e', fontSize: '1.1rem' }}>
                  Total Amount: ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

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
    </div>
  );
};

export default AssistantDashboard;
