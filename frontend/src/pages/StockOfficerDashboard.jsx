import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { Package, LogOut, FileText, Download, Calendar, IndianRupee, ArrowLeft, AlertCircle, Check, Trash2, RotateCcw, History } from 'lucide-react';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';
import { ReturnForCorrectionModal } from '../components/ReturnForCorrectionModal';
import { BillAuditTrailModal } from '../components/BillAuditTrailModal';
import ReceivedBillsSection, { getDashboardReceivedDate, formatDateDisplay } from '../components/dashboard/ReceivedBillsSection';
import './StockDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatDateDDMMYYYY = (dateVal) => {
  if (!dateVal || dateVal === 'N/A' || dateVal === '—') return dateVal || '—';
  const s = String(dateVal).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const parts = s.split('T')[0].split('-');
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) return s;
  if (/^\d{2}-\d{2}-\d{4}/.test(s)) {
    const parts = s.split('-');
    return `${parts[0]}/${parts[1]}/${parts[2]}`;
  }
  const dateObj = new Date(s);
  if (dateObj && !isNaN(dateObj.getTime())) {
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const yyyy = dateObj.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  return s;
};

const FILTER_COLUMNS = [
  'Bill Register No',
  'Company Name',
  'Address',
  'Invoice No',
  'Invoice Date',
  'Amount',
  'Supply Order No',
  'Supply Order Date',
  'Sub Head',
  'Detail Head',
  'Bill Forward To'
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

const extractShortBRNo = (bill) => {
  if (!bill) return '';
  const full = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
  if (full.includes('-')) {
    const parts = full.split('-');
    return parts[parts.length - 1];
  }
  return full;
};

const getSubHead = (bill) => {
  if (!bill || !bill.supplyTo) return 'General';
  const val = bill.supplyTo.trim();
  if (val.includes('|')) {
    return val.split('|')[0].trim();
  }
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

const StockOfficerDashboard = ({ isUnifiedView, unifiedType, onBackToDash }) => {
  const [bills, setBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBills, setSelectedBills] = useState(new Set());
  const allBillsRaw = useRef([]); // stores full (non-deduped) list for bulk expand
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [bulkStockBookName, setBulkStockBookName] = useState('');
  const [bulkPageNo, setBulkPageNo] = useState('');
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [currentView, setCurrentView] = useState('pending'); // 'pending' or 'paid'

  const topScrollRef = useRef(null);
  const tableContainerRef = useRef(null);

  const handleTopScroll = () => {
    if (topScrollRef.current && tableContainerRef.current) {
      tableContainerRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleTableScroll = () => {
    if (topScrollRef.current && tableContainerRef.current) {
      topScrollRef.current.scrollLeft = tableContainerRef.current.scrollLeft;
    }
  };

  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, message: '', onConfirm: null, title: '' });
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [auditModal, setAuditModal] = useState({ isOpen: false, billRegisterNo: '', billDetails: null });
  
  const navigate = useNavigate();
  
  const resolvedOfficerType = useMemo(() => {
    if (isUnifiedView && unifiedType) {
      const m = String(unifiedType).match(/\d+/);
      return m ? `SO-${m[0]}` : unifiedType;
    }
    const stored = localStorage.getItem('stockOfficerType') || localStorage.getItem('stockOfficerName');
    if (stored) {
      const m = String(stored).match(/\d+/);
      return m ? `SO-${m[0]}` : stored;
    }
    const token = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(decodeURIComponent(
          window.atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
        ));
        if (payload.sub) {
          const m = payload.sub.match(/stock(\d)/i);
          if (m) return `SO-${m[1]}`;
        }
      } catch (e) {}
    }
    return 'SO-1';
  }, [isUnifiedView, unifiedType]);

  const soNum = String(resolvedOfficerType).replace(/\D+/g, '') || '1';
  const officerType = `SO-${soNum}`;
  const officerName = `Stock Officer-${soNum}`;
  const soDashboardTitle = `Stock Officer-${soNum} Dashboard`;

  useEffect(() => {
    document.title = soDashboardTitle;
  }, [soDashboardTitle]);

  const getCoreCompanyName = (name) => {
    if (!name) return "";
    let clean = name.split(",")[0];
    clean = clean.toLowerCase()
                 .replace(/\b(private|limited|pvt|ltd|co|company|corp|corporation)\b/g, " ")
                 .replace(/[^a-z0-9\s]/g, " ")
                 .replace(/\s+/g, " ")
                 .trim();
    const words = clean.split(" ");
    if (words.length >= 2) {
        return words[0] + " " + words[1];
    } else if (words.length === 1) {
        return words[0];
    }
    return "";
  };

  const fetchAssignedBills = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      
      const response = await fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/${officerType}`, { headers });
      if (response.ok) {
        const rawData = await response.json();
        const data = Array.isArray(rawData) ? rawData : (rawData.content || []);
        
        const uniqueBills = [];
        const seenKeys = new Set();
        const sortedData = data.sort((a, b) => (b.id || 0) - (a.id || 0));
        allBillsRaw.current = sortedData; // keep full raw list for bulk expand
        for (const bill of sortedData) {
          if (!bill) continue;
          if (bill.status && (bill.status.startsWith('FORWARDED') || bill.status === 'REJECTED')) {
            continue;
          }
          const inv = bill.invoiceNo ? bill.invoiceNo.trim().toLowerCase() : "";
          const comp = bill.companyNameAndAddress || "";
          const core = getCoreCompanyName(comp);
          const key = `${core}|${inv}`;
          if (inv && core) {
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              uniqueBills.push(bill);
            }
          } else {
            uniqueBills.push(bill);
          }
        }
        setBills(uniqueBills);
      } else {
        setError('Failed to load bills.');
      }

      const responsePaid = await fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/${officerType}/paid`, { headers });
      if (responsePaid.ok) {
        const rawPaidData = await responsePaid.json();
        const paidData = Array.isArray(rawPaidData) ? rawPaidData : (rawPaidData.content || []);
        
        const uniquePaid = [];
        const seenPaidKeys = new Set();
        const sortedPaid = paidData.sort((a, b) => (b.id || 0) - (a.id || 0));
        for (const bill of sortedPaid) {
          const inv = bill.invoiceNo ? bill.invoiceNo.trim().toLowerCase() : "";
          const comp = bill.companyNameAndAddress || "";
          const core = getCoreCompanyName(comp);
          const key = `${core}|${inv}`;
          if (inv && core) {
            if (!seenPaidKeys.has(key)) {
              seenPaidKeys.add(key);
              uniquePaid.push(bill);
            }
          } else {
            uniquePaid.push(bill);
          }
        }
        setPaidBills(uniquePaid);
      }
    } catch (err) {
      setError('Connection error.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!officerType) {
      navigate('/');
      return;
    }
    fetchAssignedBills();
  }, [officerType, navigate]);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/');
  };

  // Duplicate Invoice Groups Calculation
  const duplicateGroups = useMemo(() => {
    const map = {};
    const list = Array.isArray(bills) ? bills : [];
    list.forEach(bill => {
      if (bill && bill.invoiceNo && String(bill.invoiceNo).trim()) {
        const inv = String(bill.invoiceNo).trim().toLowerCase();
        if (!map[inv]) {
          map[inv] = {
            invoiceNo: String(bill.invoiceNo).trim(),
            bills: []
          };
        }
        map[inv].bills.push(bill);
      }
    });

    const groups = [];
    Object.keys(map).forEach(inv => {
      if (map[inv].bills.length > 1) {
        map[inv].bills.sort((a, b) => (a.id || 0) - (b.id || 0));
        groups.push(map[inv]);
      }
    });

    return groups;
  }, [bills]);

  const totalDuplicateRecordsCount = useMemo(() => {
    return (duplicateGroups || []).reduce((acc, g) => acc + (g?.bills?.length || 0), 0);
  }, [duplicateGroups]);

  const handleBulkProcessAction = async (action) => {
    if (selectedBills.size === 0) return;
    if (action === 'RECORD_CLERK') {
      if (!bulkStockBookName.trim() || !bulkPageNo.trim()) {
        alert("Please enter Stock Book Name and Page No before forwarding to Record Clerk.");
        setShowBulkPanel(true);
        return;
      }
    }

    setIsProcessingBulk(true);
    try {
      const selectedIds = Array.from(selectedBills);
      const selectedList = bills.filter(b => selectedBills.has(b.id));

      const payload = {
        ids: selectedIds,
        operation: action,
        stockBookName: bulkStockBookName,
        pageNo: bulkPageNo
      };

      // Optimistically remove from pending bills state for instant response
      setBills(prev => prev.filter(b => !selectedBills.has(b.id)));
      setSelectedBills(new Set());
      setBulkStockBookName('');
      setBulkPageNo('');
      setShowBulkPanel(false);

      const token = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
      const res = await fetch(`${API_BASE_URL}/api/stock-officer-bills/forward-bills`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      let data;
      try {
        data = await res.json();
      } catch (parseErr) {
        data = null;
      }

      if (res.ok && data && data.success) {
        setSuccessModal({ isOpen: true, message: data.message || `Successfully forwarded ${selectedIds.length} bill(s) to Record Clerk!` });
        fetchAssignedBills();
      } else if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          alert('Your session has expired or access was denied. Please log in again.');
          localStorage.clear();
          navigate('/stock-login');
          return;
        }
        const errorMsg = (data && data.message) ? data.message : `Server returned HTTP ${res.status}. Please contact the administrator.`;
        alert(`Error (${res.status}): ${errorMsg}`);
        fetchAssignedBills();
      } else {
        alert((data && data.message) || 'Failed to process action');
        fetchAssignedBills();
      }
    } catch (err) {
      alert('Error processing action: ' + (err.message || err));
    } finally {
      setIsProcessingBulk(false);
    }
  };

  const handleReturnForCorrectionSubmit = async ({ reasons, remarks, returnTo, attachment }) => {
    if (selectedBills.size === 0) return;
    const selectedList = bills.filter(b => selectedBills.has(b.id) || selectedBills.has(String(b.id)) || selectedBills.has(Number(b.id)));
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
    const selectedIds = selectedList.map(b => b.id).filter(Boolean);

    const formData = new FormData();
    selectedRegNos.forEach(r => formData.append('regNos', r));
    selectedIds.forEach(id => formData.append('ids', id));
    formData.append('reasons', reasons);
    formData.append('remarks', remarks);
    formData.append('returnTo', returnTo);
    formData.append('fromRole', officerType || 'Stock Officer');
    formData.append('fromUserName', officerName || officerType);
    if (attachment) {
      formData.append('attachment', attachment);
    }

    const token = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    const res = await fetch(`${API_BASE_URL}/api/bills/workflow/return-for-correction`, {
      method: 'POST',
      headers,
      body: formData
    });

    const data = await res.json();
    if (res.ok && data.success) {
      const returnedRegSet = new Set(selectedRegNos.map(r => r.toUpperCase()));
      const returnedIdSet = new Set(selectedBills);
      setBills(prev => prev.filter(b => !returnedIdSet.has(b.id) && !returnedIdSet.has(String(b.id)) && !returnedIdSet.has(Number(b.id)) && !returnedRegSet.has((b.billRegisterNo || '').toUpperCase())));
      setSelectedBills(new Set());
      setSuccessModal({
        isOpen: true,
        message: data.message || `${selectedBills.size} bill(s) returned for correction successfully!`
      });
      fetchAssignedBills();
    } else {
      throw new Error(data.message || 'Failed to return bills for correction');
    }
  };

  const handleBulkDelete = () => {
    if (selectedBills.size === 0) return;
    const selectedList = bills.filter(b => selectedBills.has(b.id) || selectedBills.has(String(b.id)) || selectedBills.has(Number(b.id)));
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
    const selectedIds = selectedList.map(b => b.id).filter(Boolean);

    setConfirmModal({
      isOpen: true,
      title: 'Bulk Delete Bills',
      message: `Are you sure you want to permanently delete the ${selectedBills.size} selected bill(s)? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const delToken = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(delToken ? { 'Authorization': `Bearer ${delToken}` } : {})
            },
            body: JSON.stringify({
              regNos: selectedRegNos,
              ids: selectedIds,
              deletedBy: officerName || officerType,
              deletedFromStage: 'STOCK_OFFICER',
              deleteReason: `Deleted from ${officerType} Dashboard`
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            const deletedRegSet = new Set(selectedRegNos.map(r => r.toUpperCase()));
            const deletedIdSet = new Set(selectedBills);
            setBills(prev => prev.filter(b => !deletedIdSet.has(b.id) && !deletedIdSet.has(String(b.id)) && !deletedIdSet.has(Number(b.id)) && !deletedRegSet.has((b.billRegisterNo || '').toUpperCase())));
            setSelectedBills(new Set());
            setSuccessModal({ isOpen: true, message: data.message || `${selectedBills.size} bill(s) deleted successfully!` });
            fetchAssignedBills();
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

  const downloadDirectPdfFile = (title, headers, rows, filename) => {
    try {
      const doc = new jsPDF('l', 'mm', 'a4');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 12);
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text(title, 14, 18);

      const tableOptions = {
        startY: 22,
        head: [headers],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [55, 48, 163], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 7.5, cellPadding: 2 },
        alternateRowStyles: { fillColor: [248, 250, 252] }
      };

      if (typeof doc.autoTable === 'function') {
        doc.autoTable(tableOptions);
      }
      doc.save(filename);
    } catch (err) {
      console.error("PDF Export Error:", err);
      handleExportExcel();
    }
  };

  const handleExportExcel = () => {
    const reportData = bills.map((b, idx) => ({
      'S.No': idx + 1,
      'Bill Register No': formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id),
      'Status': b.status || 'Pending',
      'Received Date': b.receivedDate || '',
      'Company Name': b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      'Address': b.companyNameAndAddress ? b.companyNameAndAddress.split(',').slice(1).join(', ').trim() : '',
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Supply Order No': b.supplyOrderNo || 'N/A',
      'Supply Order Date': b.supplyOrderDate || 'N/A',
      'Sub Head': getSubHead(b),
      'Detail Head': getDetailHead(b)
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, "Assigned Bills");
    XLSX.writeFile(wb, `Stock_Officer_${officerType}_Assigned_Bills.xlsx`);
  };

  const handleDuplicateExcelDownload = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const reportData = allDuplicateBills.map((b, idx) => ({
      'S.No': idx + 1,
      'Bill Register No': formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id),
      'Status': b.status || 'Pending',
      'Received Date': b.receivedDate || '',
      'Company Name': b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      'Address': b.companyNameAndAddress ? b.companyNameAndAddress.split(',').slice(1).join(', ').trim() : '',
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Supply Order No': b.supplyOrderNo || 'N/A',
      'Sub Head': getSubHead(b),
      'Detail Head': getDetailHead(b)
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, "Duplicate Bills");
    XLSX.writeFile(wb, `Duplicate_Bills_Report_${duplicateGroups.length}_Groups.xlsx`);
  };

  const handleDuplicatePdfDownload = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const headers = ['S.No', 'BR No', 'Status', 'Company Name', 'Invoice No', 'Invoice Date', 'Amount (INR)', 'Sub Head', 'Detail Head'];
    const rows = allDuplicateBills.map((b, i) => [
      i + 1,
      formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id),
      b.status || 'Pending',
      b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(parseFloat(b.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      getSubHead(b),
      getDetailHead(b)
    ]);
    downloadDirectPdfFile(`Stock Officer Duplicate Bills Report (${duplicateGroups.length} Groups)`, headers, rows, `Stock_Officer_Duplicate_Bills_${duplicateGroups.length}_Groups.pdf`);
  };

  const handleDeleteAllDuplicates = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const selectedRegNos = allDuplicateBills.map(b => b.billRegisterNo).filter(Boolean);
    if (selectedRegNos.length === 0) return;

    setConfirmModal({
      isOpen: true,
      title: 'Delete All Duplicate Bills',
      message: `Are you sure you want to permanently delete ALL ${selectedRegNos.length} duplicate bill(s) across ${duplicateGroups.length} groups? This action cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const dupToken = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(dupToken ? { 'Authorization': `Bearer ${dupToken}` } : {})
            },
            body: JSON.stringify({
              regNos: selectedRegNos,
              deletedBy: officerName || officerType,
              deletedFromStage: 'STOCK_OFFICER',
              deleteReason: `Duplicate bills cleanup from ${officerType}`
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setSelectedBills(new Set());
            setSuccessModal({ isOpen: true, message: data.message || `${selectedRegNos.length} duplicate bill(s) deleted successfully!` });
            fetchAssignedBills();
          } else {
            setError(data.message || 'Failed to delete duplicate bills');
          }
        } catch (err) {
          setError('Error deleting duplicate bills');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleDeleteSingleBill = (bill) => {
    if (!bill) return;
    const regNo = bill.billRegisterNo;
    const deleterName = prompt(`பில்லை நீக்குபவரின் பெயர் மற்றும் பதவி (Name & Role):`, officerName || officerType || 'Stock Officer');
    if (deleterName === null) return;
    const reason = prompt(`நீக்குவதற்கான காரணம் (Reason for deletion):`, 'Deleted by Stock Officer');
    if (reason === null) return;

    setConfirmModal({
      isOpen: true,
      title: 'Delete Bill (பில் நீக்குதல்)',
      message: `Are you sure you want to delete Bill Register No. "${regNo}"? It will be moved to the JAO Deleted Bills section with your identity logged.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setLoading(true);
        try {
          const dupToken = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(dupToken ? { 'Authorization': `Bearer ${dupToken}` } : {})
            },
            body: JSON.stringify({
              ids: bill.id ? [bill.id] : undefined,
              regNos: regNo ? [regNo] : undefined,
              deletedBy: deleterName.trim() || officerName || officerType || 'Stock Officer',
              deletedFromStage: officerType || 'STOCK_OFFICER',
              deleteReason: reason.trim() || 'Deleted by Stock Officer'
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setSuccessModal({ isOpen: true, message: data.message || `Bill ${regNo} deleted successfully and sent to JAO Deleted Bills archive.` });
            fetchAssignedBills();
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

  const addFilter = () => {
    setFilters([...filters, { column: 'All Columns', value: '' }]);
  };

  const removeFilter = (index) => {
    const newFilters = filters.filter((_, i) => i !== index);
    setFilters(newFilters.length ? newFilters : [{ column: 'All Columns', value: '' }]);
  };

  const uniqueCompanies = useMemo(() => {
    const companies = new Set();
    const sourceBills = currentView === 'paid' ? paidBills : bills;
    sourceBills.forEach(b => {
      if (b.companyNameAndAddress) {
        const name = b.companyNameAndAddress.split(',')[0].trim();
        if (name) companies.add(name);
      }
    });
    return Array.from(companies).sort();
  }, [bills, paidBills, currentView]);

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const filteredBills = useMemo(() => {
    const sourceBills = currentView === 'paid' ? paidBills : bills;
    const duplicateInvoices = new Set(duplicateGroups.map(g => g.invoiceNo.toLowerCase()));
    return sourceBills.filter(bill => {
      if (showDuplicatesOnly) {
        const inv = bill.invoiceNo ? String(bill.invoiceNo).trim().toLowerCase() : '';
        if (!inv || !duplicateInvoices.has(inv)) {
          return false;
        }
      }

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
            checkMatch(bill.amount) ||
            checkMatch(bill.supplyOrderNo) ||
            checkMatch(bill.supplyOrderDate) ||
            checkMatch(getSubHead(bill)) ||
            checkMatch(getDetailHead(bill)) ||
            checkMatch(bill.billForwardTo)
          );
        }

        const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
        const cName = parts[0] || '';
        const cAddr = parts.length > 1 ? parts.slice(1).join(', ') : '';

        const valueToCheck = (() => {
          switch (searchColumn) {
            case 'Bill Register No': return bill.billRegisterNo;
            case 'Received Date': return bill.receivedDate;
            case 'Company Name': return cName;
            case 'Address': return cAddr;
            case 'Invoice No': return bill.invoiceNo;
            case 'Invoice Date': return bill.invoiceDate;
            case 'Amount': return bill.amount;
            case 'Supply Order No': return bill.supplyOrderNo;
            case 'Supply Order Date': return bill.supplyOrderDate;
            case 'Sub Head': return getSubHead(bill);
            case 'Detail Head': return getDetailHead(bill);
            case 'Bill Forward To': return bill.billForwardTo;
            default: return null;
          }
        })();

        return checkMatch(valueToCheck);
      });
    });
  }, [bills, paidBills, currentView, showDuplicatesOnly, duplicateGroups, filters]);

  const billsWithStats = useMemo(() => {
    let sum = 0;
    return filteredBills.map(b => {
      sum += (parseFloat(b.amount) || 0);
      const baseDateStr = b.invoiceDate || b.receivedDate;
      let baseDate = null;
      if (baseDateStr) {
        if (typeof baseDateStr === 'string' && /^\d{2}[-/]\d{2}[-/]\d{4}$/.test(baseDateStr.trim())) {
          const parts = baseDateStr.trim().split(/[-/]/);
          baseDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        } else {
          baseDate = new Date(baseDateStr);
        }
        if (isNaN(baseDate.getTime())) baseDate = null;
      }
      let daysPending = '-';
      if (baseDate) {
        const isPaid = b.status === 'PAID_CLOSED' || b.pendingPaid === 'Paid';
        const endDate = isPaid && b.paidDate ? new Date(b.paidDate) : new Date();
        baseDate.setHours(0, 0, 0, 0);
        endDate.setHours(0, 0, 0, 0);
        const diffTime = Math.max(0, endDate.getTime() - baseDate.getTime());
        daysPending = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + " days";
      }
      return {
        ...b,
        runningTotal: sum,
        daysPending
      };
    });
  }, [filteredBills]);

  const totalPages = Math.ceil(filteredBills.length / pageSize) || 1;
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedBills = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return billsWithStats.slice(start, start + pageSize);
  }, [billsWithStats, safeCurrentPage, pageSize]);

  const handleSelectAll = () => {
    if (selectedBills.size === filteredBills.length) {
      setSelectedBills(new Set());
    } else {
      setSelectedBills(new Set(filteredBills.map(b => b.id)));
    }
  };

  const toggleSelectBill = (id) => {
    setSelectedBills(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteStockBill = async (bill) => {
    if (!bill) return;
    const regNo = bill.billRegisterNo || `ID-${bill.id}`;
    const confirmed = window.confirm(`⚠️ Bill "${regNo}" (${bill.companyNameAndAddress || 'Bill'}) - ஐ நீக்க விரும்புகிறீர்களா?\n\n(Are you sure you want to delete this bill? It will be moved to JAO Dashboard Recycle Bin with deleter tracking.)`);
    if (!confirmed) return;

    const personName = window.prompt("Delete செய்பவர் பெயர் / பதவி (Enter deleter name/role):", `${officerName || 'Stock Officer'} (${officerType || 'SO'})`);
    if (personName === null) return;

    const reason = window.prompt("நீக்குவதற்கான காரணம் (Reason for deletion):", `Deleted from Stock Officer (${officerType})`);
    if (reason === null) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: [bill.id].filter(Boolean),
          regNos: [bill.billRegisterNo].filter(Boolean),
          deletedBy: (personName && personName.trim()) ? personName.trim() : `${officerName || 'Stock Officer'} (${officerType || 'SO'})`,
          deletedFromStage: officerType || 'STOCK_OFFICER',
          deleteReason: (reason && reason.trim()) ? reason.trim() : 'Deleted by Stock Officer'
        })
      });

      if (res.ok) {
        setSuccessModal({
          isOpen: true,
          message: `✓ Bill "${regNo}" வெற்றிகரமாக நீக்கப்பட்டு JAO Dashboard Recycle Bin-க்கு மாற்றப்பட்டது.`
        });
        fetchBills();
      } else {
        alert('Failed to delete bill.');
      }
    } catch (err) {
      console.error('Delete error:', err);
      alert('Error deleting bill: ' + err.message);
    }
  };

  const getHeaderTitle = () => {
    return soDashboardTitle;
  };

  return (
    <div className="stock-dashboard-container" style={{ width: '100vw', maxWidth: '100%', minHeight: '100vh', margin: 0, padding: 0, backgroundColor: '#f8fafc', overflowX: 'hidden' }}>
      {/* Top Navbar */}
      {!isUnifiedView && (
        <header className="stock-top-nav" style={{ width: '100%', maxWidth: '100%', margin: 0, padding: '0.75rem 2rem', backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.4rem' }}>🏛️</span> Government Hospital Virudhachalam
            </h2>
            <span style={{ backgroundColor: '#fef3c7', color: '#b45309', padding: '0.2rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: '700', border: '1px solid #fde68a' }}>
              📦 Inventory System
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f1f5f9', padding: '0.35rem 0.75rem', borderRadius: '2rem' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: '#ea580c', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.85rem' }}>
                {officerType.charAt(0)}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
                <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e293b' }}>{officerName}</span>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{officerType}</span>
              </div>
            </div>

            <button style={{ padding: '0.45rem 0.9rem', backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #ffedd5', borderRadius: '0.375rem', fontWeight: '700', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
              <FileText size={15} /> My Assigned Bills
            </button>

            <button
              onClick={handleLogout}
              style={{ padding: '0.45rem 0.9rem', backgroundColor: '#ffffff', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: '0.375rem', fontWeight: '700', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        </header>
      )}

      {/* Main Content (100% Full Width Layout - Filling empty sidebar space) */}
      <main className="stock-main-content" style={{ margin: 0, padding: 0, width: '100%', maxWidth: '100%' }}>
        <div className="stock-content-area" style={{ paddingTop: '1rem', width: '100%', maxWidth: '100%' }}>
          
          {/* Top Page Header Line: Title + Right Action Buttons (Image 16 AFTER) */}
          <div className="stock-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.75rem' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.6rem', color: '#0f172a', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {isUnifiedView && onBackToDash && (
                  <button className="btn btn-outline" onClick={onBackToDash} style={{ padding: '0.35rem 0.75rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <ArrowLeft size={16} /> Back
                  </button>
                )}
                {getHeaderTitle()}
              </h1>
              <p style={{ margin: '0.2rem 0 0 0', color: '#64748b', fontSize: '0.88rem' }}>Manage the items and bills forwarded to your department.</p>
            </div>

            {/* Action Buttons Row (Image 16 AFTER) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', position: 'relative' }}>
              <button
                onClick={handleExportExcel}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #10b981', backgroundColor: '#ecfdf5', color: '#059669', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
              >
                <Download size={16} /> Export Excel
              </button>

              <button
                onClick={() => setShowBulkPanel(!showBulkPanel)}
                disabled={isProcessingBulk || selectedBills.size === 0}
                style={{
                  padding: '0.55rem 1.1rem',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.375rem',
                  fontWeight: '700',
                  cursor: (isProcessingBulk || selectedBills.size === 0) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.88rem',
                  opacity: (isProcessingBulk || selectedBills.size === 0) ? 0.7 : 1
                }}
              >
                <span style={{ fontSize: '1rem' }}>➔</span> Forward to Record Clerk <span style={{ fontSize: '0.75rem' }}>{showBulkPanel ? '▲' : '▼'}</span>
              </button>

              {showBulkPanel && selectedBills.size > 0 && (
                <div style={{
                  position: 'absolute',
                  right: 0,
                  top: '115%',
                  zIndex: 100,
                  backgroundColor: 'white',
                  border: '1.5px solid #93c5fd',
                  borderRadius: '0.75rem',
                  padding: '1.25rem',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2)',
                  width: '320px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.92rem', color: '#1e293b' }}>
                      Bulk Action Panel ({selectedBills.size} selected)
                    </span>
                    <button
                      onClick={() => setShowBulkPanel(false)}
                      style={{ border: 'none', background: 'none', color: '#64748b', fontWeight: 'bold', cursor: 'pointer', fontSize: '1rem' }}
                    >
                      ✕
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', margin: 0 }}>
                      Stock Book Name <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Main Stock Book Vol-1"
                      value={bulkStockBookName}
                      onChange={(e) => setBulkStockBookName(e.target.value)}
                      style={{ padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem' }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', margin: 0 }}>
                      Page No <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Page 45"
                      value={bulkPageNo}
                      onChange={(e) => setBulkPageNo(e.target.value)}
                      style={{ padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem' }}
                    />
                  </div>

                  <button
                    onClick={() => { setShowBulkPanel(false); handleBulkProcessAction('RECORD_CLERK'); }}
                    disabled={isProcessingBulk}
                    style={{
                      padding: '0.6rem',
                      backgroundColor: '#2563eb',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.375rem',
                      fontWeight: '700',
                      fontSize: '0.9rem',
                      cursor: 'pointer'
                    }}
                  >
                    ➔ Forward to Record Clerk
                  </button>
                </div>
              )}

            </div>
          </div>

          {/* Stats Bar */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
            {/* Pending Bills */}
            <div 
              onClick={() => { setCurrentView('pending'); setShowDuplicatesOnly(false); setCurrentPage(1); }}
              style={{ 
                flex: '1 1 200px', 
                backgroundColor: '#fefce8', 
                borderRadius: '0.6rem', 
                padding: '0.75rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.75rem', 
                border: currentView === 'pending' ? '2.5px solid #ca8a04' : '1.5px solid #fef08a', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: currentView === 'pending' ? '0 4px 12px rgba(202, 138, 4, 0.15)' : 'none',
                transform: currentView === 'pending' ? 'scale(1.02)' : 'none'
              }}
            >
              <div style={{ fontSize: '1.25rem' }}>⏳</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{bills.length}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#ca8a04' }}>Pending Bills</div>
              </div>
            </div>

            {/* Pending Amount */}
            <div 
              onClick={() => { setCurrentView('pending'); setShowDuplicatesOnly(false); setCurrentPage(1); }}
              style={{ 
                flex: '1 1 200px', 
                backgroundColor: '#fff1f2', 
                borderRadius: '0.6rem', 
                padding: '0.75rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.75rem', 
                border: currentView === 'pending' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: currentView === 'pending' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
                transform: currentView === 'pending' ? 'scale(1.02)' : 'none'
              }}
            >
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

          {/* Sub-Header Statistics & Duplicate Toggle Row (Image 16 AFTER) */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', backgroundColor: 'white', padding: '0.75rem 1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', fontWeight: '700', fontSize: '0.92rem' }}>
              <span>Total Bills: <span style={{ color: '#1d4ed8' }}>{bills.length}</span></span>
              <span>Total Amount: <span style={{ color: '#1d4ed8' }}>₹{bills.reduce((acc, b) => acc + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></span>
              
              <button 
                onClick={handleSelectAll} 
                style={{ padding: '0.4rem 0.85rem', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #93c5fd', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
              >
                ✓ Select All ({bills.length})
              </button>
              
              <span style={{ color: '#2563eb', fontWeight: '700', fontSize: '0.88rem' }}>
                {selectedBills.size} item(s) selected
              </span>
            </div>
          </div>

          {/* RECEIVED BILLS - Dashboard Specific Section */}
          <ReceivedBillsSection
            bills={bills}
            dashboardKey={officerType}
            dashboardTitle={`Stock Officer - ${officerType ? officerType.replace(/\D+/g, '') : '1'}`}
          />

          {/* Filter Section */}
          <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1rem', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '700' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                Advanced Filters
              </h3>
            </div>

            {filters.map((filter, index) => (
              <div key={index} style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder={`Search by ${filter.column}...`}
                  value={filter.value}
                  onChange={(e) => updateFilter(index, 'value', e.target.value)}
                  list={filter.column === 'Company Name' ? 'stock-company-suggestions' : undefined}
                  style={{ flexGrow: 1, padding: '0.45rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem' }}
                />
                {filter.column === 'Company Name' && (
                  <datalist id="stock-company-suggestions">
                    {uniqueCompanies.map(c => <option key={c} value={c} />)}
                  </datalist>
                )}
                <select
                  value={filter.column}
                  onChange={(e) => updateFilter(index, 'column', e.target.value)}
                  style={{ padding: '0.45rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', backgroundColor: 'white', fontWeight: '600' }}
                >
                  <option value="All Columns">All Columns</option>
                  {FILTER_COLUMNS.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
                {filters.length > 1 && (
                  <button
                    onClick={() => removeFilter(index)}
                    style={{ padding: '0.45rem 0.75rem', borderRadius: '0.375rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                    title="Remove Filter"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* If showDuplicatesOnly is TRUE: Render Grouped Duplicate View (Image 16 AFTER Exact Match) */}
          {showDuplicatesOnly ? (
            <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', padding: '1.25rem', border: '2px solid #fde047', marginBottom: '1.5rem', width: '100%' }}>
              
              {/* Duplicate Banner Header & 4 Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingBottom: '0.75rem', borderBottom: '2px solid #fef08a', marginBottom: '1.25rem' }}>
                <div>
                  <h2 style={{ margin: 0, color: '#854d0e', fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '800' }}>
                    🔍 Duplicate Bills Only (Invoice No)
                    <span style={{ backgroundColor: '#ca8a04', color: 'white', borderRadius: '9999px', padding: '0.1rem 0.6rem', fontSize: '0.82rem', fontWeight: '800' }}>
                      {duplicateGroups.length}
                    </span>
                  </h2>
                  <span style={{ fontSize: '0.82rem', color: '#a16207', fontWeight: '600' }}>
                    (Showing groups of same Invoice Number. Only duplicate groups are shown)
                  </span>
                </div>

                {/* 4 Action Buttons matching Image 16 AFTER */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    onClick={handleDuplicateExcelDownload}
                    style={{ padding: '0.5rem 0.9rem', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    title="Download all displayed duplicate records"
                  >
                    📥 Download ({duplicateGroups.length})
                  </button>

                  <button
                    onClick={handleDuplicateExcelDownload}
                    style={{ padding: '0.5rem 0.9rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    title="Direct Excel file download (No print dialog)"
                  >
                    📊 Excel Download
                  </button>

                  <button
                    onClick={handleDuplicatePdfDownload}
                    style={{ padding: '0.5rem 0.9rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    title="Direct PDF file download (No print dialog)"
                  >
                    📄 PDF Download
                  </button>
                </div>
              </div>

              {/* Render Duplicate Group Cards (Image 16 AFTER) */}
              {duplicateGroups.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  <h3>No duplicate bills found for Invoice No.</h3>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {duplicateGroups.map((group, gIdx) => (
                    <div key={gIdx} style={{ border: '1.5px solid #fecdd3', borderRadius: '0.6rem', overflow: 'hidden', backgroundColor: '#fff1f2', boxShadow: '0 2px 4px rgba(0,0,0,0.03)' }}>
                      
                      {/* Group Header Card */}
                      <div style={{ padding: '0.6rem 1rem', backgroundColor: '#ffe4e6', borderBottom: '1px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span style={{ fontWeight: '800', color: '#9f1239', fontSize: '1rem' }}>
                            Duplicate ({group.bills.map(b => extractShortBRNo(b)).join(', ')})
                          </span>
                          <span style={{ padding: '0.15rem 0.55rem', backgroundColor: '#fecdd3', color: '#881337', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                            Count: {group.bills.length}
                          </span>
                        </div>

                        <span style={{ padding: '0.15rem 0.55rem', backgroundColor: '#eff6ff', color: '#1d4ed8', borderRadius: '0.375rem', fontSize: '0.8rem', fontWeight: '800' }}>
                          Invoice No: {group.invoiceNo}
                        </span>
                      </div>

                      {/* Group Full Width Table */}
                      <div style={{ overflowX: 'auto', backgroundColor: 'white' }}>
                        <table className="table table-bordered table-hover" style={{ width: '100%', margin: 0, borderCollapse: 'collapse', textAlign: 'left' }}>
                          <thead style={{ backgroundColor: '#f8fafc' }}>
                            <tr>
                              <th style={{ width: '40px', padding: '0.6rem', textAlign: 'center' }}>
                                <input
                                  type="checkbox"
                                  checked={group.bills.every(b => selectedBills.has(b.id))}
                                  onChange={(e) => {
                                    const next = new Set(selectedBills);
                                    if (e.target.checked) {
                                      group.bills.forEach(b => next.add(b.id));
                                    } else {
                                      group.bills.forEach(b => next.delete(b.id));
                                    }
                                    setSelectedBills(next);
                                  }}
                                  style={{ width: '15px', height: '15px', accentColor: '#4f46e5', cursor: 'pointer' }}
                                />
                              </th>
                              <th style={{ padding: '0.6rem' }}>Bill Reg No</th>
                              <th style={{ padding: '0.6rem' }}>Status</th>
                              <th style={{ padding: '0.6rem' }}>Received Date</th>
                              <th style={{ padding: '0.6rem' }}>Company Name</th>
                              <th style={{ padding: '0.6rem' }}>Address</th>
                              <th style={{ padding: '0.6rem' }}>Invoice No</th>
                              <th style={{ padding: '0.6rem' }}>Invoice Date</th>
                              <th style={{ padding: '0.6rem' }}>Supply Order No</th>
                              <th style={{ padding: '0.6rem' }}>Supply Order Date</th>
                              <th style={{ padding: '0.6rem' }}>Sub Head</th>
                              <th style={{ padding: '0.6rem' }}>Detail Head</th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.bills.map(b => (
                              <tr
                                key={b.id}
                                style={{ backgroundColor: selectedBills.has(b.id) ? '#eff6ff' : 'white', cursor: 'pointer' }}
                                onClick={() => toggleSelectBill(b.id)}
                              >
                                <td style={{ textAlign: 'center', padding: '0.6rem' }} onClick={e => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={selectedBills.has(b.id)}
                                    onChange={() => toggleSelectBill(b.id)}
                                    style={{ width: '15px', height: '15px', accentColor: '#4f46e5', cursor: 'pointer' }}
                                  />
                                </td>
                                <td style={{ fontWeight: '700', color: '#1e293b', padding: '0.6rem' }}>
                                  {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                                </td>
                                <td style={{ padding: '0.6rem' }}>
                                  <span style={{ padding: '0.15rem 0.55rem', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: '700', backgroundColor: '#dcfce7', color: '#166534', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                    ● {b.status || 'Pending Verification'}
                                  </span>
                                </td>
                                <td style={{ padding: '0.6rem', fontSize: '0.85rem' }}>📅 {formatDateDisplay(getDashboardReceivedDate(b, officerType))}</td>
                                <td style={{ fontWeight: '600', padding: '0.6rem', fontSize: '0.88rem' }}>{b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || '—')}</td>
                                <td style={{ fontSize: '0.82rem', color: '#64748b', padding: '0.6rem' }}>{b.companyNameAndAddress ? b.companyNameAndAddress.split(',').slice(1).join(', ').trim() : '—'}</td>
                                <td style={{ fontWeight: '700', color: '#1d4ed8', padding: '0.6rem', fontSize: '0.88rem' }}>{b.invoiceNo || '—'}</td>
                                <td style={{ padding: '0.6rem', fontSize: '0.85rem' }}>{formatDateDDMMYYYY(b.invoiceDate)}</td>
                                <td style={{ padding: '0.6rem', fontSize: '0.85rem' }}>{b.supplyOrderNo || 'N/A'}</td>
                                <td style={{ padding: '0.6rem', fontSize: '0.85rem' }}>{formatDateDDMMYYYY(b.supplyOrderDate)}</td>
                                <td style={{ padding: '0.6rem', fontSize: '0.85rem' }}>{getSubHead(b)}</td>
                                <td style={{ padding: '0.6rem', fontSize: '0.85rem' }}>{getDetailHead(b)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Grouped Summary Footer Bar matching Image 16 AFTER */}
              <div style={{ marginTop: '1.25rem', padding: '0.85rem 1.25rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', fontWeight: '800', fontSize: '0.95rem' }}>
                <span style={{ color: '#b91c1c' }}>
                  Total Duplicate Groups (Invoice Numbers) : {duplicateGroups.length}
                </span>
                <span style={{ color: '#1e293b' }}>
                  Total Duplicate Records : {totalDuplicateRecordsCount}
                </span>
              </div>
            </div>
          ) : (
            /* Normal Table View */
            <>
              {filteredBills.length > 0 && !loading && (
                <div
                  ref={topScrollRef}
                  onScroll={handleTopScroll}
                  style={{ overflowX: 'auto', overflowY: 'hidden', height: '14px', marginBottom: '6px', backgroundColor: '#f1f5f9', borderRadius: '4px' }}
                >
                  <div style={{ width: '1600px', height: '1px' }} />
                </div>
              )}

              <div
                ref={tableContainerRef}
                onScroll={handleTableScroll}
                className="table-responsive"
                style={{ backgroundColor: 'white', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflowX: 'auto', paddingBottom: '1rem' }}
              >
                {loading ? (
                  <div className="loading-state" style={{ padding: '2rem', textAlign: 'center' }}>Loading your bills...</div>
                ) : bills.length === 0 ? (
                  <div className="empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
                    <Package size={48} className="empty-icon" style={{ margin: '0 auto 1rem', color: '#6366f1' }} />
                    <h3>No Bills Assigned</h3>
                    <p>You have no bills forwarded to you at this time.</p>
                  </div>
                ) : filteredBills.length === 0 ? (
                  <div className="empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
                    <Package size={48} className="empty-icon" style={{ margin: '0 auto 1rem', color: '#6366f1' }} />
                    <h3>No Matching Bills Found</h3>
                    <p>Try adjusting your search filters.</p>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div style={{ fontSize: '0.88rem', color: '#475569', fontWeight: '600' }}>
                        Showing {((safeCurrentPage - 1) * pageSize) + 1} to {Math.min(safeCurrentPage * pageSize, filteredBills.length)} of {filteredBills.length} bills
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          onClick={() => setCurrentPage(1)}
                          disabled={safeCurrentPage === 1}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === 1 ? '#f1f5f9' : 'white', cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="First Page"
                        >
                          |&lt;&lt;
                        </button>
                        
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                          disabled={safeCurrentPage === 1}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === 1 ? '#f1f5f9' : 'white', cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="Previous Page"
                        >
                          &lt;
                        </button>
                        
                        <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e293b', padding: '0 0.5rem' }}>
                          Page {safeCurrentPage} of {totalPages}
                        </span>
                        
                        <button
                          onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                          disabled={safeCurrentPage === totalPages}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === totalPages ? '#f1f5f9' : 'white', cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="Next Page"
                        >
                          &gt;
                        </button>
                        
                        <button
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={safeCurrentPage === totalPages}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === totalPages ? '#f1f5f9' : 'white', cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="Last Page"
                        >
                          &gt;&gt;|
                        </button>

                        <select
                          value={pageSize}
                          onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                          style={{ marginLeft: '0.5rem', padding: '0.35rem 0.5rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', fontSize: '0.85rem', backgroundColor: 'white', fontWeight: '600' }}
                        >
                          <option value={10}>10 / page</option>
                          <option value={25}>25 / page</option>
                          <option value={50}>50 / page</option>
                          <option value={100}>100 / page</option>
                        </select>
                      </div>
                    </div>

                    <table className="table table-bordered table-hover" style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                        <tr>
                          <th style={{ padding: '1rem', width: '40px' }}>
                            <input 
                              type="checkbox" 
                              checked={paginatedBills.length > 0 && paginatedBills.every(b => selectedBills.has(b.id))}
                              onChange={handleSelectAll}
                              style={{ width: '16px', height: '16px', accentColor: '#3b82f6', cursor: 'pointer' }}
                            />
                          </th>
                          <th style={{ padding: '1rem' }}>Bill Reg No</th>
                          <th style={{ padding: '1rem' }}>Status</th>
                          <th style={{ padding: '1rem' }}>Received Date</th>
                          <th style={{ padding: '1rem' }}>Company Name</th>
                          <th style={{ padding: '1rem' }}>Address</th>
                          <th style={{ padding: '1rem' }}>Invoice No</th>
                          <th style={{ padding: '1rem' }}>Invoice Date</th>
                          <th style={{ padding: '1rem', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>Invoice Amount (₹)</th>
                          <th style={{ padding: '1rem', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>Running Total (₹)</th>
                          <th style={{ padding: '1rem', color: '#9f1239', backgroundColor: '#fff1f2' }}>No. of Days Pending</th>
                          <th style={{ padding: '1rem' }}>Supply Order No</th>
                          <th style={{ padding: '1rem' }}>Supply Order Date</th>
                          <th style={{ padding: '1rem' }}>Sub Head</th>
                          <th style={{ padding: '1rem' }}>Detail Head</th>
                          <th style={{ padding: '1rem', textAlign: 'center' }}>History / Audit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedBills.map((bill) => {
                          const displayRegNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
                          const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
                          const companyName = parts[0] || '—';
                          const address = parts.length > 1 ? parts.slice(1).join(', ') : '—';
                          const isSelected = selectedBills.has(bill.id);

                          return (
                            <tr 
                              key={bill.id}
                              style={{ backgroundColor: isSelected ? '#eff6ff' : 'transparent', cursor: 'pointer' }}
                              onClick={() => toggleSelectBill(bill.id)}
                            >
                              <td style={{ padding: '1rem' }} onClick={(e) => e.stopPropagation()}>
                                <input 
                                  type="checkbox" 
                                  checked={isSelected}
                                  onChange={() => toggleSelectBill(bill.id)}
                                  style={{ width: '16px', height: '16px', accentColor: '#3b82f6', cursor: 'pointer' }}
                                />
                              </td>
                              <td style={{ padding: '1rem', fontWeight: '700', color: '#1e293b' }}>
                                {displayRegNo}
                              </td>
                              <td style={{ padding: '1rem' }}>
                                <span style={{ padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.8rem', fontWeight: '600', backgroundColor: '#dcfce7', color: '#166534', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                  ● {bill.status || 'Pending Verification'}
                                </span>
                              </td>
                              <td style={{ padding: '1rem' }}>📅 {formatDateDisplay(getDashboardReceivedDate(bill, officerType))}</td>
                              <td style={{ padding: '1rem', fontWeight: '600' }}>{companyName}</td>
                              <td style={{ padding: '1rem', fontSize: '0.88rem', color: '#64748b' }}>{address}</td>
                              <td style={{ padding: '1rem', fontWeight: '600', color: '#1d4ed8' }}>{bill.invoiceNo || '—'}</td>
                              <td style={{ padding: '1rem' }}>{formatDateDDMMYYYY(bill.invoiceDate)}</td>
                              <td style={{ padding: '1rem', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                                ₹{(bill.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td style={{ padding: '1rem', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                                ₹{(bill.runningTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td style={{ padding: '1rem', fontWeight: '800', color: '#9f1239', backgroundColor: '#fff1f2' }}>
                                📅 {bill.daysPending}
                              </td>
                              <td style={{ padding: '1rem' }}>{bill.supplyOrderNo || 'N/A'}</td>
                              <td style={{ padding: '1rem' }}>{formatDateDDMMYYYY(bill.supplyOrderDate)}</td>
                              <td style={{ padding: '1rem' }}>{getSubHead(bill)}</td>
                              <td style={{ padding: '1rem' }}>{getDetailHead(bill)}</td>
                              <td style={{ padding: '1rem', textAlign: 'center', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => setAuditModal({ isOpen: true, billRegisterNo: bill.billRegisterNo, billDetails: bill })}
                                    style={{
                                      padding: '0.35rem 0.65rem',
                                      backgroundColor: '#f1f5f9',
                                      color: '#475569',
                                      border: '1px solid #cbd5e1',
                                      borderRadius: '0.375rem',
                                      fontSize: '0.78rem',
                                      fontWeight: '600',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem'
                                    }}
                                    title="View Correction History / Audit Trail"
                                  >
                                    <History size={13} color="#4f46e5" />
                                    Audit Trail
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSingleBill(bill)}
                                    style={{
                                      padding: '0.35rem 0.65rem',
                                      backgroundColor: '#fee2e2',
                                      color: '#dc2626',
                                      border: '1px solid #fca5a5',
                                      borderRadius: '0.375rem',
                                      fontSize: '0.78rem',
                                      fontWeight: '700',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem'
                                    }}
                                    title="Delete Bill & route to JAO Deleted Bills"
                                  >
                                    <Trash2 size={13} color="#dc2626" />
                                    நீக்கு
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div style={{ fontSize: '0.88rem', color: '#475569', fontWeight: '600' }}>
                        Showing {((safeCurrentPage - 1) * pageSize) + 1} to {Math.min(safeCurrentPage * pageSize, filteredBills.length)} of {filteredBills.length} bills
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          onClick={() => setCurrentPage(1)}
                          disabled={safeCurrentPage === 1}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === 1 ? '#f1f5f9' : 'white', cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="First Page"
                        >
                          |&lt;&lt;
                        </button>
                        
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                          disabled={safeCurrentPage === 1}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === 1 ? '#f1f5f9' : 'white', cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="Previous Page"
                        >
                          &lt;
                        </button>
                        
                        <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e293b', padding: '0 0.5rem' }}>
                          Page {safeCurrentPage} of {totalPages}
                        </span>
                        
                        <button
                          onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                          disabled={safeCurrentPage === totalPages}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === totalPages ? '#f1f5f9' : 'white', cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="Next Page"
                        >
                          &gt;
                        </button>
                        
                        <button
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={safeCurrentPage === totalPages}
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', backgroundColor: safeCurrentPage === totalPages ? '#f1f5f9' : 'white', cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer', fontWeight: '700', fontSize: '0.85rem' }}
                          title="Last Page"
                        >
                          &gt;&gt;|
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

        </div>
      </main>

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

      {/* Return for Correction Modal */}
      <ReturnForCorrectionModal
        isOpen={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        onSubmit={handleReturnForCorrectionSubmit}
        selectedCount={selectedBills.size}
        defaultReturnTo="BILL_ENTRY"
        fromRole={`${officerName || officerType}`}
      />

      {/* Bill Audit Trail History Modal */}
      <BillAuditTrailModal
        isOpen={auditModal.isOpen}
        onClose={() => setAuditModal({ isOpen: false, billRegisterNo: '', billDetails: null })}
        billRegisterNo={auditModal.billRegisterNo}
        billDetails={auditModal.billDetails}
      />
    </div>
  );
};

export default StockOfficerDashboard;
