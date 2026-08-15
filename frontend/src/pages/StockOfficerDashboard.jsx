import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { Package, LogOut, FileText, Download, Calendar, IndianRupee, ArrowLeft, AlertCircle, Check, Trash2 } from 'lucide-react';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';
import './StockDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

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

const StockOfficerDashboard = ({ isUnifiedView, unifiedType, onBackToDash }) => {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [bulkStockBookName, setBulkStockBookName] = useState('');
  const [bulkPageNo, setBulkPageNo] = useState('');
  const [showBulkPanel, setShowBulkPanel] = useState(false);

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
  
  const navigate = useNavigate();
  
  const officerType = isUnifiedView ? unifiedType : (localStorage.getItem('stockOfficerType') || localStorage.getItem('stockOfficerName') || 'SO-1');
  const officerName = isUnifiedView ? unifiedType : (localStorage.getItem('stockOfficerName') || localStorage.getItem('stockOfficerType') || 'Stock Officer 1');

  const fetchAssignedBills = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('jwtToken') || localStorage.getItem('stockOfficerToken');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const response = await fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/${officerType}`, { headers });
      if (response.ok) {
        const rawData = await response.json();
        const data = Array.isArray(rawData) ? rawData : (rawData.content || []);
        setBills(data.sort((a, b) => (b.id || 0) - (a.id || 0)));
      } else {
        setError('Failed to load bills.');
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

  const handleDownloadInvoice = (id) => {
    window.open(`${API_BASE_URL}/api/stock-officer-bills/download/${id}`, '_blank');
  };

  const handleDownloadSupplyOrder = (id) => {
    window.open(`${API_BASE_URL}/api/stock-officer-bills/download-supply-order/${id}`, '_blank');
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

  const duplicateInvoiceNos = useMemo(() => {
    const counts = {};
    bills.forEach(b => {
      if (b.invoiceNo && String(b.invoiceNo).trim()) {
        const inv = String(b.invoiceNo).trim().toLowerCase();
        counts[inv] = (counts[inv] || 0) + 1;
      }
    });
    const dupes = new Set();
    Object.keys(counts).forEach(inv => {
      if (counts[inv] > 1) dupes.add(inv);
    });
    return dupes;
  }, [bills]);

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const filteredBills = useMemo(() => {
    return bills.filter(bill => {
      if (showDuplicatesOnly) {
        const inv = bill.invoiceNo ? String(bill.invoiceNo).trim().toLowerCase() : '';
        if (!inv || !duplicateInvoiceNos.has(inv)) {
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
  }, [bills, showDuplicatesOnly, duplicateInvoiceNos, filters]);

  const totalPages = Math.ceil(filteredBills.length / pageSize) || 1;
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedBills = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredBills.slice(start, start + pageSize);
  }, [filteredBills, safeCurrentPage, pageSize]);

  const [billInputs, setBillInputs] = useState({});

  const handleInputChange = (id, field, value) => {
    setBillInputs(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value
      }
    }));
  };

  const handleExportExcel = () => {
    const dataToExport = filteredBills.map((b, i) => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
      return {
        'Sl.No': i + 1,
        'Bill Register No': b.billRegisterNo,
        'Status': '🟢 Forward to DO',
        'Received Date': b.receivedDate || '-',
        'Company Name': parts[0] || '-',
        'Address': parts.length > 1 ? parts.slice(1).join(', ') : '-',
        'Invoice No': b.invoiceNo || '-',
        'Invoice Date': b.invoiceDate || '-',
        'Amount': b.amount || 0,
        'Supply Order No': b.supplyOrderNo || '-',
        'Supply Order Date': b.supplyOrderDate || '-',
        'Sub Head': getSubHead(b),
        'Detail Head': getDetailHead(b)
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Stock_Officer_Bills");
    XLSX.writeFile(workbook, "Stock_Officer_Bills_Report.xlsx");
  };

  const handleProcessAction = async (id, action) => {
    const inputs = billInputs[id] || {};
    if (action === 'RECORD_CLERK' || action === 'DISTRIBUTE') {
      if (!inputs.stockBookName || !inputs.stockBookName.trim()) {
        setError('Stock Book Name is a compulsory field! Please enter Stock Book Name before forwarding to Record Clerk.');
        return;
      }
      if (!inputs.pageNo || !inputs.pageNo.trim()) {
        setError('Stock Book Page Number is a compulsory field! Please enter Page No before forwarding to Record Clerk.');
        return;
      }
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-officer-bills/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          stockBookName: inputs.stockBookName ? inputs.stockBookName.trim() : '',
          pageNo: inputs.pageNo ? inputs.pageNo.trim() : ''
        })
      });
      const data = await response.json();
      if (data.success) {
        setBills(bills.filter(b => b.id !== id));
        setSuccessModal({ isOpen: true, message: `Bill ${action === 'REJECT' ? 'rejected' : 'forwarded to Record Clerk'} successfully!` });
        if (selectedBills.has(id)) {
          const newSelected = new Set(selectedBills);
          newSelected.delete(id);
          setSelectedBills(newSelected);
        }
      } else {
        setError(data.message || 'Failed to process bill');
      }
    } catch (err) {
      setError('Connection error');
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(bills.map(b => b.id)));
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

  const handleBulkProcessAction = (action) => {
    if (selectedBills.size === 0) {
      setError("Please select at least one bill using the checkboxes.");
      return;
    }

    if (action === 'RECORD_CLERK' || action === 'DISTRIBUTE') {
      const missingBills = [];
      for (const id of selectedBills) {
        const inputs = billInputs[id] || {};
        const bookName = (inputs.stockBookName && inputs.stockBookName.trim()) || (bulkStockBookName && bulkStockBookName.trim());
        const pNo = (inputs.pageNo && inputs.pageNo.trim()) || (bulkPageNo && bulkPageNo.trim());

        if (!bookName || !pNo) {
          const bill = bills.find(b => b.id === id);
          const displayNo = formatBillRegisterNo(bill?.billRegisterNo, bill?.receivedDate, bill?.invoiceDate, id);
          missingBills.push(displayNo);
        }
      }

      if (missingBills.length > 0) {
        setError(`Stock Book Name & Page Number are required! Please fill them in the Bulk Processing Panel or for the following bill(s): ${missingBills.join(', ')}`);
        return;
      }
    }

    // Build the payload
    const payloadBills = [];
    for (const id of selectedBills) {
      const inputs = billInputs[id] || {};
      const bookName = (inputs.stockBookName && inputs.stockBookName.trim()) || (bulkStockBookName && bulkStockBookName.trim()) || '';
      const pNo = (inputs.pageNo && inputs.pageNo.trim()) || (bulkPageNo && bulkPageNo.trim()) || '';

      payloadBills.push({ 
        id,
        stockBookName: bookName,
        pageNo: pNo
      });
    }

    setConfirmModal({
      isOpen: true,
      title: "Confirm Bulk Action",
      message: `Are you sure you want to ${action.toLowerCase()} ${selectedBills.size} bills?`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        setIsProcessingBulk(true);
        try {
          const response = await fetch(`${API_BASE_URL}/api/stock-officer-bills/bulk-process`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, bills: payloadBills })
          });
          const data = await response.json();
          if (data.success) {
            setSuccessModal({ isOpen: true, message: data.message });
            setSelectedBills(new Set());
            fetchAssignedBills();
          } else {
            setError(data.message || 'Failed to process bills');
          }
        } catch (err) {
          setError('Connection error');
        } finally {
          setIsProcessingBulk(false);
        }
      }
    });
  };

  return (
    <div className={isUnifiedView ? "unified-view-container" : "stock-dashboard-wrapper"}>
      {/* Sidebar */}
      {!isUnifiedView && (
        <aside className="stock-sidebar">
          <div className="stock-sidebar-header">
            <div className="stock-brand-icon">
              <Package size={28} />
            </div>
            <h2>Inventory System</h2>
          </div>
          
          <div className="officer-profile">
            <div className="profile-avatar">
              {officerName ? officerName.charAt(0).toUpperCase() : 'O'}
            </div>
            <div className="profile-info">
              <p className="profile-name">{officerName || 'Officer'}</p>
              <p className="profile-role">{officerType}</p>
            </div>
          </div>

          <div className="stock-sidebar-nav">
            <button className="stock-nav-item active">
              <FileText size={20} />
              My Assigned Bills
            </button>
          </div>
          
          <div className="stock-sidebar-footer">
            <button className="btn btn-outline btn-block" onClick={handleLogout}>
              <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Logout
            </button>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <main className="stock-main-content" style={isUnifiedView ? { margin: 0, padding: 0 } : {}}>
        <header className="stock-topbar">
          {isUnifiedView && onBackToDash && (
            <button className="btn btn-outline" onClick={onBackToDash} style={{ marginRight: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
          )}
          <div className="topbar-title">
            Dashboard Overview
          </div>
        </header>

        <div className="stock-content-area">
          <div className="stock-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1 style={{ margin: 0, marginBottom: '0.25rem' }}>Assigned Bills & Invoices</h1>
              <p style={{ margin: 0 }}>Manage the items and bills forwarded to your department.</p>
            </div>
            <button
              onClick={handleExportExcel}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.4rem', border: '1.5px solid #10b981', backgroundColor: '#ecfdf5', color: '#059669', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}
            >
              <Download size={16} /> Export Excel
            </button>
          </div>

          {error && <div className="error-alert">{error}</div>}

          {/* Bulk Action Toolbar */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginBottom: '1rem', fontWeight: '700', fontSize: '0.95rem' }}>
              <span>Total Bills: <span style={{ color: '#3b82f6' }}>{bills.length}</span></span>
              <span>Total Amount: <span style={{ color: '#3b82f6' }}>₹{bills.reduce((acc, b) => acc + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <button 
                onClick={handleSelectAll} 
                style={{ padding: '0.5rem 1rem', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #3b82f6', borderRadius: '0.25rem', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <div style={{ width: '16px', height: '16px', backgroundColor: '#3b82f6', borderRadius: '3px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '10px' }}>✓</div>
                Select All ({bills.length})
              </button>
              
              <span style={{ color: '#3b82f6', fontWeight: '600', fontSize: '0.95rem' }}>
                {selectedBills.size} item(s) selected
              </span>

              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', position: 'relative' }}>
                {/* Bulk Forward Dropdown & Processing Panel (Item 4) */}
                <button
                  onClick={() => setShowBulkPanel(!showBulkPanel)}
                  disabled={isProcessingBulk || selectedBills.size === 0}
                  style={{
                    padding: '0.6rem 1.25rem',
                    backgroundColor: '#3b82f6',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.375rem',
                    fontWeight: '700',
                    cursor: (isProcessingBulk || selectedBills.size === 0) ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    opacity: (isProcessingBulk || selectedBills.size === 0) ? 0.7 : 1
                  }}
                >
                  <span style={{ fontSize: '1.1rem' }}>➔</span> Forward to Record Clerk <span style={{ fontSize: '0.75rem', marginLeft: '0.25rem' }}>{showBulkPanel ? '▲' : '▼'}</span>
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
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2), 0 8px 10px -6px rgba(0,0,0,0.1)',
                    width: '340px',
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

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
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

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => { setShowBulkPanel(false); handleBulkProcessAction('REJECT'); }}
                          disabled={isProcessingBulk}
                          style={{
                            flex: 1,
                            padding: '0.5rem',
                            backgroundColor: '#f97316',
                            color: 'white',
                            border: 'none',
                            borderRadius: '0.375rem',
                            fontWeight: '700',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                        >
                          Reject
                        </button>

                        <button
                          onClick={() => { setShowBulkPanel(false); handleBulkDelete(); }}
                          disabled={isProcessingBulk}
                          style={{
                            flex: 1,
                            padding: '0.5rem',
                            backgroundColor: '#dc2626',
                            color: 'white',
                            border: 'none',
                            borderRadius: '0.375rem',
                            fontWeight: '700',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.2rem'
                          }}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => handleBulkProcessAction('REJECT')}
                  disabled={isProcessingBulk || selectedBills.size === 0}
                  style={{ padding: '0.6rem 1rem', backgroundColor: '#f97316', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '600', cursor: (isProcessingBulk || selectedBills.size === 0) ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', opacity: (isProcessingBulk || selectedBills.size === 0) ? 0.7 : 1 }}
                >
                  Reject
                </button>

                <button
                  onClick={handleBulkDelete}
                  disabled={isProcessingBulk || selectedBills.size === 0}
                  style={{ padding: '0.6rem 1rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '600', cursor: (isProcessingBulk || selectedBills.size === 0) ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', opacity: (isProcessingBulk || selectedBills.size === 0) ? 0.7 : 1 }}
                >
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </div>
          </div>

          {/* Filter Section */}
          <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                Advanced Filters
              </h3>

              <button
                onClick={() => { setShowDuplicatesOnly(!showDuplicatesOnly); setCurrentPage(1); }}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '0.4rem',
                  border: showDuplicatesOnly ? '2px solid #eab308' : '1.5px solid #cbd5e1',
                  backgroundColor: showDuplicatesOnly ? '#fefce8' : '#f8fafc',
                  color: showDuplicatesOnly ? '#854d0e' : '#334155',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.88rem',
                  transition: 'all 0.15s ease-in-out'
                }}
              >
                🔍 {showDuplicatesOnly ? 'Showing Duplicate Bills Only' : 'Find Duplicate Bills (Invoice No)'}
                <span style={{
                  backgroundColor: showDuplicatesOnly ? '#ca8a04' : '#64748b',
                  color: 'white',
                  borderRadius: '9999px',
                  padding: '0.1rem 0.55rem',
                  fontSize: '0.75rem',
                  fontWeight: '800'
                }}>
                  {duplicateInvoiceNos.size}
                </span>
              </button>
            </div>

            {filters.map((filter, index) => (
              <div key={index} style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder={`Search by ${filter.column}...`}
                  value={filter.value}
                  onChange={(e) => updateFilter(index, 'value', e.target.value)}
                  list={filter.column === 'Company Name' ? 'stock-company-suggestions' : undefined}
                  style={{ flexGrow: 1, padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', minWidth: '150px' }}
                />
                {filter.column === 'Company Name' && (
                  <datalist id="stock-company-suggestions">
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
                style={{ padding: '0.5rem 1rem', borderRadius: '0.5rem', border: '1px dashed #6366f1', backgroundColor: 'transparent', color: '#6366f1', cursor: 'pointer', fontWeight: '500', fontSize: '0.9rem' }}
              >
                + Add Filter
              </button>
            </div>
          </div>

          {/* Top Horizontal Scrollbar (Item 3) */}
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
                <p>{showDuplicatesOnly ? 'No duplicate bills found for Invoice No.' : 'Try adjusting your search filters.'}</p>
              </div>
            ) : (
              <>
                {/* Top Pagination Bar */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div style={{ fontSize: '0.88rem', color: '#475569', fontWeight: '600' }}>
                    Showing {((safeCurrentPage - 1) * pageSize) + 1} to {Math.min(safeCurrentPage * pageSize, filteredBills.length)} of {filteredBills.length} bills
                    {showDuplicatesOnly && <span style={{ color: '#ca8a04', marginLeft: '0.5rem' }}>(Duplicates Only)</span>}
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
                          onChange={(e) => {
                            if (e.target.checked) {
                              const nextSet = new Set(selectedBills);
                              paginatedBills.forEach(b => nextSet.add(b.id));
                              setSelectedBills(nextSet);
                            } else {
                              const nextSet = new Set(selectedBills);
                              paginatedBills.forEach(b => nextSet.delete(b.id));
                              setSelectedBills(nextSet);
                            }
                          }}
                          style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                      </th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Bill Reg No</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Status</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Received Date</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Company Name</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Address</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Invoice No</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Invoice Date</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Supply Order No</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Supply Order Date</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Sub Head</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Detail Head</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>Amount</th>
                      <th style={{ padding: '1rem', color: '#475569', fontWeight: '600', minWidth: '250px' }}>Processing Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBills.map(bill => {
                    const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
                    const companyName = parts[0] || 'N/A';
                    const address = parts.length > 1 ? parts.slice(1).join(', ') : 'N/A';
                    return (
                    <tr key={bill.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: selectedBills.has(bill.id) ? '#f0fdf4' : 'transparent' }}>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        <input 
                          type="checkbox" 
                          checked={selectedBills.has(bill.id)}
                          onChange={() => handleSelectBill(bill.id)}
                          style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top', fontWeight: 'bold', color: '#1e293b' }}>
                        {formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id)}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        <span style={{ backgroundColor: '#dcfce7', color: '#14532d', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                          🟢 Pending Verification
                        </span>
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                        <Calendar size={12} style={{marginRight:'4px'}}/> {bill.receivedDate || 'N/A'}
                      </td>
                      <td style={{ padding: '0.75rem', maxWidth: '130px' }}>
                        {companyName?.length > 25 ? companyName.substring(0, 25) + '...' : companyName}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top', maxWidth: '200px' }}>
                        {address}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        {bill.invoiceNo || 'N/A'}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                        {bill.invoiceDate || 'N/A'}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        {bill.supplyOrderNo || 'N/A'}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                        {bill.supplyOrderDate || 'N/A'}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        {getSubHead(bill)}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        {getDetailHead(bill)}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top', fontWeight: 'bold', color: '#059669' }}>
                        ₹{bill.amount ? bill.amount.toFixed(2) : '0.00'}
                      </td>
                      <td style={{ padding: '1rem', verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <input 
                              type="text" 
                              placeholder="Stock Book Name *" 
                              value={billInputs[bill.id]?.stockBookName || ''}
                              onChange={(e) => handleInputChange(bill.id, 'stockBookName', e.target.value)}
                              style={{ flex: 1, padding: '0.4rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                            />
                            <input 
                              type="text" 
                              placeholder="Page No *" 
                              value={billInputs[bill.id]?.pageNo || ''}
                              onChange={(e) => handleInputChange(bill.id, 'pageNo', e.target.value)}
                              style={{ width: '80px', padding: '0.4rem', borderRadius: '0.25rem', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                            />
                          </div>
                          
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button 
                              className="btn" 
                              style={{ flex: 1, backgroundColor: '#2563eb', color: 'white', padding: '0.4rem', fontSize: '0.85rem', fontWeight: '600', border: 'none', borderRadius: '0.25rem', cursor: 'pointer' }}
                              onClick={() => handleProcessAction(bill.id, 'RECORD_CLERK')}
                            >
                              Forward to Record Clerk
                            </button>
                            <button 
                              className="btn" 
                              style={{ backgroundColor: '#ef4444', color: 'white', padding: '0.4rem 0.75rem', fontSize: '0.85rem', border: 'none', borderRadius: '0.25rem', cursor: 'pointer' }}
                              onClick={() => handleProcessAction(bill.id, 'REJECT')}
                            >
                              Reject
                            </button>
                            <button 
                              className="btn" 
                              style={{ backgroundColor: '#dc2626', color: 'white', padding: '0.4rem 0.75rem', fontSize: '0.85rem', border: 'none', borderRadius: '0.25rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                              onClick={() => handleDeleteBill(bill)}
                              title="Delete Bill"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                            
                            {bill.attachedInvoiceName && (
                              <button 
                                className="btn-download" 
                                onClick={() => handleDownload(bill.id, bill.attachedInvoiceName)}
                                title={bill.attachedInvoiceName}
                                style={{ padding: '0.4rem', fontSize: '0.85rem', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '0.25rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <Download size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Bottom Pagination Bar */}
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
          
          {/* How to Forward Instructional Graphic */}
          <div style={{ marginTop: '2rem', backgroundColor: '#f8fafc', padding: '2rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
            <h4 style={{ color: '#1e293b', marginBottom: '1.5rem', fontSize: '1.25rem', fontWeight: '700' }}>How to Forward to Record Clerk:</h4>
            <div style={{ display: 'flex', gap: '2rem', alignItems: 'center', flexWrap: 'wrap' }}>
              
              <div style={{ flex: '1', minWidth: '300px' }}>
                <ol style={{ color: '#334155', margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '1rem', fontWeight: '500' }}>
                  <li>Select the bills using the checkboxes.</li>
                  <li>Click the "Forward to Record Clerk" button.</li>
                  <li>Selected bills will be sent to Record Clerk for further processing.</li>
                </ol>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem 2rem', backgroundColor: 'white', borderRadius: '0.75rem', border: '1px dashed #cbd5e1' }}>
                <div style={{ padding: '1rem 1.5rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.5rem', color: '#1d4ed8', fontWeight: '700', textAlign: 'center', minWidth: '150px' }}>
                  Stock Officer<br />
                  <span style={{ fontSize: '0.85rem', fontWeight: '600', opacity: 0.8 }}>(You)</span>
                </div>
                <div style={{ color: '#64748b', fontSize: '1.5rem' }}>→</div>
                <div style={{ padding: '1rem 1.5rem', backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '0.5rem', color: '#6b21a8', fontWeight: '700', textAlign: 'center', minWidth: '150px' }}>
                  Record Clerk<br />
                  <span style={{ fontSize: '0.85rem', fontWeight: '600', opacity: 0.8 }}>(Next Level)</span>
                </div>
              </div>
              
              <div style={{ padding: '1.5rem 2rem', backgroundColor: '#f8fafc', border: '1.5px dashed #94a3b8', borderRadius: '0.75rem', color: '#0f172a', minWidth: '250px' }}>
                <div style={{ fontWeight: '800', marginBottom: '0.5rem', fontSize: '1.05rem' }}>Note:</div>
                <div style={{ fontSize: '0.95rem', fontWeight: '500' }}>Only selected bills will be forwarded.</div>
              </div>

            </div>
          </div>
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
    </div>
  );
};

export default StockOfficerDashboard;

