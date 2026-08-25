import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Users, LogOut, FileText, Download, Calendar, ArrowRight, ClipboardCheck, Edit, X, Check, ArrowLeft, AlertCircle, Trash2, CheckCircle, BarChart2, List, Eye, Lock, PackageCheck, FolderSearch, UserCheck2, ShieldCheck, Scale, ChevronRight, RefreshCw } from 'lucide-react';
import { SuccessModal, ConfirmModal } from '../components/UIComponents';
import { LiveReportModal } from '../components/LiveReportModal';
import { RobotoRegular } from '../assets/Roboto-Regular';
import './StockDashboard.css';
import './DepartmentsPage.css';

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

const getPushedBackBillKeys = (role) => {
  try {
    const raw = localStorage.getItem(`pushed_back_keys_${role}`) || '[]';
    return new Set(JSON.parse(raw));
  } catch (e) {
    return new Set();
  }
};

const savePushedBackBillKeys = (role, set) => {
  try {
    localStorage.setItem(`pushed_back_keys_${role}`, JSON.stringify(Array.from(set)));
  } catch (e) {}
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

const CompanyMultiSelectDropdown = ({ companies = [], selectedCompanies = [], onChange, placeholder = "Search by Company Name..." }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const filtered = useMemo(() => {
    if (!search.trim()) return companies;
    const s = search.toLowerCase().trim();
    return companies.filter(c => c && c.toLowerCase().includes(s));
  }, [companies, search]);

  const isAllSelected = filtered.length > 0 && filtered.every(c => selectedCompanies.includes(c));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      const filteredSet = new Set(filtered);
      onChange(selectedCompanies.filter(c => !filteredSet.has(c)));
    } else {
      const newSet = new Set([...selectedCompanies, ...filtered]);
      onChange(Array.from(newSet));
    }
  };

  const toggleCompany = (comp) => {
    if (selectedCompanies.includes(comp)) {
      onChange(selectedCompanies.filter(c => c !== comp));
    } else {
      onChange([...selectedCompanies, comp]);
    }
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', flexGrow: 1, minWidth: '220px' }}>
      {/* Dropdown Trigger Box */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.45rem 0.75rem',
          borderRadius: '0.4rem',
          border: selectedCompanies.length > 0 ? '1.5px solid #be185d' : '1px solid #cbd5e1',
          backgroundColor: selectedCompanies.length > 0 ? '#fdf2f8' : '#ffffff',
          cursor: 'pointer',
          minHeight: '38px',
          gap: '0.5rem',
          userSelect: 'none',
          boxShadow: isOpen ? '0 0 0 2px rgba(190, 24, 93, 0.2)' : 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
          {selectedCompanies.length === 0 ? (
            <span style={{ color: '#94a3b8', fontSize: '0.88rem' }}>{placeholder}</span>
          ) : selectedCompanies.length === 1 ? (
            <span style={{ color: '#be185d', fontWeight: '700', fontSize: '0.88rem' }}>{selectedCompanies[0]}</span>
          ) : (
            <span style={{ backgroundColor: '#be185d', color: 'white', padding: '0.15rem 0.6rem', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: '800' }}>
              ✓ {selectedCompanies.length} Companies Selected
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          {selectedCompanies.length > 0 && (
            <span
              onClick={(e) => { e.stopPropagation(); onChange([]); }}
              title="Clear Selection"
              style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '1rem', padding: '0 0.2rem', cursor: 'pointer' }}
            >
              ✕
            </span>
          )}
          <span style={{ color: '#64748b', fontSize: '0.75rem', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>
            ▼
          </span>
        </div>
      </div>

      {/* Dropdown Panel Menu */}
      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          left: 0,
          right: 0,
          backgroundColor: '#ffffff',
          borderRadius: '0.5rem',
          border: '1.5px solid #e2e8f0',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          zIndex: 1050,
          minWidth: '300px',
          maxHeight: '380px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Inner Search Box */}
          <div style={{ padding: '0.6rem 0.75rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ color: '#94a3b8' }}>🔍</span>
            <input
              type="text"
              placeholder="Search Company Name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                fontSize: '0.88rem',
                color: '#1e293b',
                fontWeight: '500'
              }}
            />
            {search && (
              <span onClick={() => setSearch('')} style={{ cursor: 'pointer', color: '#94a3b8', fontSize: '0.85rem' }}>✕</span>
            )}
          </div>

          {/* Select All & Action Bar */}
          <div style={{
            padding: '0.5rem 0.75rem',
            borderBottom: '1px solid #f1f5f9',
            backgroundColor: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
            fontWeight: '700'
          }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: '#1e293b' }}>
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                style={{ width: '16px', height: '16px', accentColor: '#be185d', cursor: 'pointer' }}
              />
              <span>Select All ({filtered.length})</span>
            </label>
            {selectedCompanies.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                style={{ border: 'none', backgroundColor: 'transparent', color: '#ef4444', cursor: 'pointer', fontWeight: '700', fontSize: '0.8rem' }}
              >
                Clear ({selectedCompanies.length})
              </button>
            )}
          </div>

          {/* Company Items List */}
          <div style={{ overflowY: 'auto', maxHeight: '240px', padding: '0.3rem 0' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                No companies match "{search}"
              </div>
            ) : (
              filtered.map(comp => {
                const isChecked = selectedCompanies.includes(comp);
                return (
                  <label
                    key={comp}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      padding: '0.45rem 0.75rem',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      color: isChecked ? '#be185d' : '#334155',
                      fontWeight: isChecked ? '700' : '500',
                      backgroundColor: isChecked ? '#fdf2f8' : 'transparent',
                      transition: 'background-color 0.1s'
                    }}
                    onMouseEnter={(e) => {
                      if (!isChecked) e.currentTarget.style.backgroundColor = '#f8fafc';
                    }}
                    onMouseLeave={(e) => {
                      if (!isChecked) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCompany(comp)}
                      style={{ width: '16px', height: '16px', accentColor: '#be185d', cursor: 'pointer', flexShrink: 0 }}
                    />
                    <span style={{ wordBreak: 'break-word', lineHeight: 1.25 }}>{comp}</span>
                  </label>
                );
              })
            )}
          </div>

          {/* Footer Summary */}
          <div style={{
            padding: '0.45rem 0.75rem',
            borderTop: '1px solid #f1f5f9',
            backgroundColor: '#f8fafc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.8rem'
          }}>
            <span style={{ color: '#64748b', fontWeight: '600' }}>
              {selectedCompanies.length} of {companies.length} selected
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                backgroundColor: '#be185d',
                color: 'white',
                border: 'none',
                borderRadius: '0.3rem',
                padding: '0.25rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const AssistantDashboard = ({ isUnifiedView, unifiedType, onBackToDash }) => {
  const [bills, setBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [forwardedBills, setForwardedBills] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [activeTab, setActiveTab] = useState('tasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [isForwardingBulk, setIsForwardingBulk] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '', selectedCompanies: [] }]);
  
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
  const [isSavedInModal, setIsSavedInModal] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, message: '', onConfirm: null, title: '' });
  const [showPendingReportModal, setShowPendingReportModal] = useState(false);
  const [showLiveReportModal, setShowLiveReportModal] = useState(false);
  const getLocalDeletedBills = () => {
    try {
      const stored = localStorage.getItem('hospital_deleted_bills');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  };

  const saveLocalDeletedBills = (billsList) => {
    try {
      localStorage.setItem('hospital_deleted_bills', JSON.stringify(billsList));
    } catch (e) {}
  };

  const [rowTargetAssistants, setRowTargetAssistants] = useState({});
  const [bulkTargetAssistant, setBulkTargetAssistant] = useState('A1');
  const [modalError, setModalError] = useState('');
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [destinationModal, setDestinationModal] = useState({
    isOpen: false,
    actionType: 'FORWARD', // 'FORWARD' or 'PUSHBACK'
    billsToMove: [],
    selectedTargetStage: 'A1',
    reason: ''
  });
  const [pipelineStats, setPipelineStats] = useState({});
  const [deletedBills, setDeletedBills] = useState(() => getLocalDeletedBills());
  const [viewingDeletedBill, setViewingDeletedBill] = useState(null);

  useEffect(() => {
    const fetchPipelineStats = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/bills/workflow/pipeline-stats`);
        if (res.ok) {
          const data = await res.json();
          setPipelineStats(data || {});
        }
      } catch (err) {
        console.error('Error fetching pipeline stats:', err);
      }
    };
    fetchPipelineStats();
    const interval = setInterval(fetchPipelineStats, 10000);
    return () => clearInterval(interval);
  }, []);
  
  const navigate = useNavigate();
  // Support both old localStorage keys (assistantType/assistantName) and new unified login keys (assistantRole/assistantName)
  const assistantName = isUnifiedView ? unifiedType : (localStorage.getItem('assistantName') || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole'));
  const assistantType = isUnifiedView ? unifiedType : (localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC');
  const [selectedAsstTab, setSelectedAsstTab] = useState(
    assistantType === 'A2' || assistantType === 'S2' ? 'A2' :
    assistantType === 'A3' || assistantType === 'CMCHIS-1' ? 'A3' : 'A1'
  );

  const getAssistantWiseStats = (asstKey) => {
    const asstPending = bills.filter(b => b.assistantTypeSource === asstKey || b.sourceAssistant === asstKey);
    const pendingCount = asstPending.length;
    const pendingSum = asstPending.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

    const asstForwarded = forwardedBills.filter(b => b.assistantTypeSource === asstKey || b.sourceAssistant === asstKey);
    const forwardedCount = asstForwarded.length;
    const forwardedSum = asstForwarded.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

    const asstPaid = paidBills.filter(b => b.assistantTypeSource === asstKey || b.sourceAssistant === asstKey);
    const paidCount = asstPaid.length;
    const paidSum = asstPaid.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);

    return { pendingCount, pendingSum, forwardedCount, forwardedSum, paidCount, paidSum };
  };

  useEffect(() => {
    if (!assistantType) {
      navigate('/');
      return;
    }
    fetchBills();
  }, [assistantName, assistantType, selectedAsstTab, navigate]);

  const fetchBills = async (overrideType) => {
    setLoading(true);
    setError(''); // Clear any previous error state
    try {
      const activeRole = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
      const typeToFetch = overrideType || (['ASST', 'A1', 'A2', 'A3', 'S1', 'S2', 'CMCHIS-1'].includes(activeRole) ? selectedAsstTab : activeRole);
      // Use the detailed assistant tables API
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${typeToFetch}`);
      if (response.ok) {
        const rawData = await response.json();
        const data = Array.isArray(rawData) ? rawData : (rawData.content || []);
        
        const activeRole = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
        const pushedBackKeys = getPushedBackBillKeys(activeRole);

        // Filter out Paid / Closed bills, returned bills, and bills forwarded away from this stage
        const pendingOnly = data.filter(b => {
          const isPaid = b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED';
          if (isPaid) return false;

          // Exclude bills that have been returned/pushed back
          if (b.status === 'RETURNED_TO_RC' || b.status === 'RETURNED' || b.status === 'RETURNED_TO_ASSISTANT' || (b.status && b.status.includes('RETURNED'))) return false;

          // Exclude if locally marked as pushed back / returned in this dashboard
          const bReg = b.billRegisterNo ? String(b.billRegisterNo).trim() : null;
          const bId = b.id != null ? String(b.id) : null;
          if ((bReg && pushedBackKeys.has(bReg)) || (bId && pushedBackKeys.has(bId))) {
            return false;
          }

          const stUpper = (b.status || '').toUpperCase();
          if (typeToFetch === 'RC') {
            const rcForwarded = stUpper.startsWith('FORWARDED_TO_A') || stUpper.includes('DISTRIBUTE') || stUpper.includes('JAO') || stUpper.includes('FORWARD');
            return !rcForwarded;
          } else if (['A1', 'A2', 'A3', 'A4', 'ASST', 'S1', 'S2', 'CMCHIS-1'].includes(typeToFetch)) {
            const asstForwarded = stUpper.includes('DISTRIBUTE') || stUpper.includes('JAO') || stUpper.includes('FORWARD') || stUpper.includes('VERIFIER');
            return !asstForwarded;
          } else if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(typeToFetch)) {
            const osForwarded = stUpper.includes('JAO') || stUpper.includes('APPROVE');
            return !osForwarded;
          } else if (['JAO', 'JAO_APPROVER'].includes(typeToFetch)) {
            return true;
          }
          return true;
        });

        const paidOnly = data.filter(b => 
          b.status === 'PAID_CLOSED' || 
          b.pendingPaid === 'Paid' || 
          b.pendingPaid === 'paid'
        );

        const forwardedOnly = data.filter(b => 
          b.status === 'FORWARDED_TO_JAO' && 
          b.status !== 'PAID_CLOSED' && 
          b.pendingPaid !== 'Paid' && 
          b.pendingPaid !== 'paid'
        );

        setBills(pendingOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setForwardedBills(forwardedOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        setAllBills(data.sort((a, b) => (b.id || 0) - (a.id || 0)));

        // Centralized Paid Bills Master List
        try {
          const jaoRes = await fetch(`${API_BASE_URL}/api/assistant-tables/JAO`);
          if (jaoRes.ok) {
            const jaoRaw = await jaoRes.json();
            const jaoData = Array.isArray(jaoRaw) ? jaoRaw : (jaoRaw.content || []);
            const allPaidMap = new Map();
            jaoData.forEach(b => {
              const isPaid = b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED';
              if (isPaid) {
                const key = (b.billRegisterNo && String(b.billRegisterNo).trim()) ? String(b.billRegisterNo).trim() : String(b.id);
                allPaidMap.set(key, b);
              }
            });
            paidOnly.forEach(b => {
              const key = (b.billRegisterNo && String(b.billRegisterNo).trim()) ? String(b.billRegisterNo).trim() : String(b.id);
              if (!allPaidMap.has(key)) allPaidMap.set(key, b);
            });
            setPaidBills(Array.from(allPaidMap.values()).sort((a, b) => (b.id || 0) - (a.id || 0)));
          } else {
            setPaidBills(paidOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
          }
        } catch (e) {
          setPaidBills(paidOnly.sort((a, b) => (b.id || 0) - (a.id || 0)));
        }

        // Always fetch deleted bills for all dashboards with local cache fallback
        const local = getLocalDeletedBills();
        try {
          const delRes = await fetch(`${API_BASE_URL}/api/deleted-bills`);
          if (delRes.ok) {
            const delData = await delRes.json();
            let serverBills = Array.isArray(delData) ? delData : (delData?.deletedBills || []);
            const map = new Map();
            const getBillKey = (b, idx) => {
              if (b.billRegisterNo && String(b.billRegisterNo).trim()) return 'reg_' + String(b.billRegisterNo).trim();
              if (b.id != null && !String(b.id).startsWith('del_')) return 'id_' + String(b.id);
              if (b.invoiceNo && String(b.invoiceNo).trim()) return 'inv_' + String(b.invoiceNo).trim();
              return 'item_' + idx;
            };

            serverBills.forEach((b, i) => {
              const k = getBillKey(b, i);
              map.set(k, b);
            });
            local.forEach((b, i) => {
              const k = getBillKey(b, 'local_' + i);
              if (!map.has(k)) map.set(k, b);
            });
            const merged = Array.from(map.values()).sort((a, b) => new Date(b.deletedAt || 0) - new Date(a.deletedAt || 0));
            setDeletedBills(merged);
            saveLocalDeletedBills(merged);
          } else {
            if (local.length > 0) setDeletedBills(local);
          }
        } catch (e) {
          console.warn('Error loading deleted bills, using local cache:', e);
          if (local.length > 0) setDeletedBills(local);
        }
      } else {
        setError('Failed to load assigned tasks.');
      }
    } catch (err) {
      setError('Connection error loading bills.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/');
  };

  const handleDownloadInvoice = (id) => {
    window.open(`${API_BASE_URL}/api/assistant-tables/${assistantType}/download/${id}`, '_blank');
  };

  const handleDownloadSupplyOrder = (id) => {
    window.open(`${API_BASE_URL}/api/assistant-tables/${assistantType}/download-supply-order/${id}`, '_blank');
  };

  const validateMandatoryPaymentFields = () => {
    if (!editForm.paymentMode || editForm.paymentMode.trim() === '') {
      setModalError('Payment Mode is mandatory. Please select a Payment Mode.');
      return false;
    }
    if (!editForm.paidDate || editForm.paidDate.trim() === '') {
      setModalError('Paid Date is mandatory. Please select a Paid Date.');
      return false;
    }
    if (!editForm.paymentChequeTokenNo || editForm.paymentChequeTokenNo.trim() === '') {
      setModalError('Payment Cheque / Token No is mandatory. Please enter Payment Cheque / Token No.');
      return false;
    }
    setModalError('');
    return true;
  };

  const isBillPaymentLocked = (b) => {
    if (!b) return false;
    return Boolean(
      (b.paymentMode && String(b.paymentMode).trim() !== '') ||
      (b.paidDate && String(b.paidDate).trim() !== '') ||
      (b.paymentChequeTokenNo && String(b.paymentChequeTokenNo).trim() !== '') ||
      b.pendingPaid === 'Process' ||
      b.pendingPaid === 'Paid' ||
      b.pendingPaid === 'paid' ||
      b.status === 'FORWARDED_TO_DISTRIBUTE' ||
      b.status === 'FORWARDED_TO_JAO' ||
      b.status === 'PAID_CLOSED'
    );
  };

  const openEditModal = (bill) => {
    setEditingBill(bill);
    setIsBulkEditing(false);
    setModalError('');
    setIsSavedInModal(isBillPaymentLocked(bill));
    setSaveSuccessMsg('');
    setEditForm({
      pendingPaid: bill.pendingPaid || 'Pending',
      paymentMode: bill.paymentMode || '',
      paidInvoiceAmount: (bill.paidInvoiceAmount !== null && bill.paidInvoiceAmount !== undefined && bill.paidInvoiceAmount !== '') ? bill.paidInvoiceAmount : (bill.amount || ''),
      billNetAmount: (bill.billNetAmount !== null && bill.billNetAmount !== undefined && bill.billNetAmount !== '') ? bill.billNetAmount : (bill.amount || ''),
      paidDate: bill.paidDate || '',
      paymentChequeTokenNo: bill.paymentChequeTokenNo || ''
    });
  };

  const handleEditSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!validateMandatoryPaymentFields()) return false;
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${editingBill.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      if (response.ok) {
        setIsSavedInModal(true);
        setSaveSuccessMsg('✅ Saved Successfully! Click "Forwarded" to send bill to Verifier.');
        setModalError('');
        fetchBills();
        return true;
      } else {
        setModalError('Failed to update payment details');
        return false;
      }
    } catch (error) {
      setModalError('Error updating payment details');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = () => {
    if (activeTab === 'deleted') {
      const deletedDataToExport = (deletedBills || []).map((b, i) => {
        const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(', ') : [''];
        return {
          'Sl.No': i + 1,
          'Bill Reg No': b.billRegisterNo || '-',
          'Deleted Date & Time': b.deletedAt ? new Date(b.deletedAt).toLocaleString('en-IN') : '-',
          'Deleted By': b.deletedBy || '-',
          'Deleted From Stage': b.deletedFromStage || '-',
          'Company Name': parts[0] || '-',
          'Address': parts.length > 1 ? parts.slice(1).join(', ') : '-',
          'Invoice No': b.invoiceNo || '-',
          'Invoice Date': b.invoiceDate || '-',
          'Invoice Amount (₹)': b.amount || 0,
          'Supply Order No': b.supplyOrderNo || '-',
          'Supply Order Date': b.supplyOrderDate || '-',
          'Delete Reason': b.deleteReason || '-'
        };
      });
      const worksheet = XLSX.utils.json_to_sheet(deletedDataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, `Deleted_Bills_Report`);
      XLSX.writeFile(workbook, `Deleted_Bills_Report_${assistantType || 'Portal'}.xlsx`);
      return;
    }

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
    if (type === 'ASST') return 'Bill Assistant';
    if (type === 'OS' || type === 'OS_VERIFIER' || type === 'SD' || type === 'DO') return 'Office Superintendent (Verifier)';
    if (type === 'JAO' || type === 'JAO_APPROVER') return 'JAO (Approver)';
    if (type === 'MO') return 'Bill Section Officer – BSO (Way-1 Final)';
    if (type === 'A1' || type === 'S1') return 'Bill Assistant-1 (S1)';
    if (type === 'A2' || type === 'S2') return 'Bill Assistant-2 (S2)';
    if (type === 'A3' || type === 'CMCHIS-1') return 'Bill CMCHIS-1 (CMCHIS-1)';
    if (type === 'A4') return 'Accountant';
    return type || 'Officer';
  };

  const getReceivedFromStatus = (bill, currentRole) => {
    if (!bill) return 'Rd from Previous Stage';

    if (currentRole === 'RC') {
      const so = String(bill.targetStockOfficer || bill.stockOfficer || bill.billForwardTo || '').toUpperCase();
      if (so.includes('2') || so.includes('SO-2') || so.includes('OFFICER-2')) return 'Rd from SO-2';
      if (so.includes('3') || so.includes('SO-3') || so.includes('OFFICER-3')) return 'Rd from SO-3';
      if (so.includes('4') || so.includes('SO-4') || so.includes('OFFICER-4')) return 'Rd from SO-4';
      if (so.includes('5') || so.includes('SO-5') || so.includes('OFFICER-5')) return 'Rd from SO-5';
      return 'Rd from SO-1';
    }

    if (['A1', 'A2', 'A3', 'A4', 'ASST', 'S1', 'S2', 'CMCHIS-1'].includes(currentRole)) {
      return 'Rd from RC';
    }

    if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(currentRole)) {
      const src = String(bill.assistantTypeSource || bill.sourceAssistant || bill.targetAssistant || '').toUpperCase();
      if (src === 'A1' || src === 'S1' || src.includes('A1') || src.includes('S1') || src.includes('B1') || src.includes('ASSISTANT-1') || src.includes('ASST-1')) {
        return 'Rd from S1';
      }
      if (src === 'A2' || src === 'S2' || src.includes('A2') || src.includes('S2') || src.includes('B2') || src.includes('ASSISTANT-2') || src.includes('ASST-2')) {
        return 'Rd from S2';
      }
      if (src === 'A3' || src === 'CMCHIS-1' || src.includes('A3') || src.includes('B3') || src.includes('ASSISTANT-3') || src.includes('ASST-3') || src.includes('CMCHIS')) {
        return 'Rd from CMCHIS-1';
      }
      if (src === 'A4' || src.includes('A4') || src.includes('ACCOUNTANT')) {
        return 'Rd from A4';
      }

      // Check paymentMode or supplyTo
      const pm = String(bill.paymentMode || '').toUpperCase();
      const st = String(bill.supplyTo || '').toUpperCase();
      if (pm.includes('CMCHIS') || st.includes('CMCHIS')) {
        return 'Rd from CMCHIS-1';
      }
      if (pm.includes('IFHRM') || pm.includes('NEFT')) {
        return 'Rd from S1';
      }

      return 'Rd from S1';
    }

    if (['JAO', 'JAO_APPROVER'].includes(currentRole)) {
      return 'Rd from OS';
    }

    if (currentRole === 'MO') {
      return 'Rd from JAO';
    }

    return 'Rd from Previous Stage';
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
    setEditingBill(null);
    setModalError('');
    setIsSavedInModal(false);
    setSaveSuccessMsg('');
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const totalSum = selectedList.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0);
    const formattedSum = totalSum > 0 ? totalSum.toFixed(2) : '';
    const firstBill = selectedList[0] || {};
    setEditForm({
      pendingPaid: firstBill.pendingPaid || 'Pending',
      paymentMode: firstBill.paymentMode || '',
      paidInvoiceAmount: (firstBill.paidInvoiceAmount !== null && firstBill.paidInvoiceAmount !== undefined && firstBill.paidInvoiceAmount !== '') ? firstBill.paidInvoiceAmount : formattedSum,
      billNetAmount: (firstBill.billNetAmount !== null && firstBill.billNetAmount !== undefined && firstBill.billNetAmount !== '') ? firstBill.billNetAmount : formattedSum,
      paidDate: firstBill.paidDate || '',
      paymentChequeTokenNo: firstBill.paymentChequeTokenNo || ''
    });
  };

  const handleBulkEditSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!validateMandatoryPaymentFields()) return false;
    try {
      setLoading(true);
      const selectedList = bills.filter(b => selectedBills.has(b.id));
      const regNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
      const res = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/bulk-update-payment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedBills),
          regNos: regNos,
          ...editForm,
          paidInvoiceAmount: editForm.paidInvoiceAmount !== '' ? editForm.paidInvoiceAmount : undefined,
          billNetAmount: editForm.billNetAmount !== '' ? editForm.billNetAmount : undefined
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update payment details');
      }
      setIsSavedInModal(true);
      setSaveSuccessMsg(`✅ Saved Successfully for ${selectedBills.size} bill(s)! Click "Forward to Superintendent" to send.`);
      setModalError('');
      fetchBills();
      return true;
    } catch (error) {
      setModalError(error.message || 'Error updating payment details in bulk');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndForward = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!validateMandatoryPaymentFields()) return;

    try {
      setLoading(true);
      const activeRole = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
      const keysSet = getPushedBackBillKeys(activeRole);

      if (isBulkEditing) {
        const selectedList = bills.filter(b => selectedBills.has(b.id));
        selectedList.forEach(item => {
          if (item.billRegisterNo) keysSet.add(String(item.billRegisterNo).trim());
          if (item.id != null) keysSet.add(String(item.id));
        });
        savePushedBackBillKeys(activeRole, keysSet);

        // 1. Instantly remove from view
        const moveIdSet = new Set(selectedList.map(b => b.id));
        setBills(prev => prev.filter(b => !moveIdSet.has(b.id) && !keysSet.has(String(b.billRegisterNo || '').trim())));
        setAllBills(prev => prev.filter(b => !moveIdSet.has(b.id) && !keysSet.has(String(b.billRegisterNo || '').trim())));

        const regNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
        const updateRes = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/bulk-update-payment`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids: Array.from(selectedBills),
            regNos: regNos,
            ...editForm,
            paidInvoiceAmount: editForm.paidInvoiceAmount !== '' ? editForm.paidInvoiceAmount : undefined,
            billNetAmount: editForm.billNetAmount !== '' ? editForm.billNetAmount : undefined
          })
        });

        if (!updateRes.ok) {
          const errData = await updateRes.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to save payment details');
        }

        const itemsPayload = selectedList.map(b => ({
          id: b.id,
          billRegisterNo: b.billRegisterNo || '',
          sourceAssistant: assistantType
        }));
        
        const moveRes = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids: itemsPayload,
            targetStage: 'OS',
            action: 'FORWARD',
            reason: 'Payment details entered and forwarded to Superintendent',
            sourceAssistant: assistantType
          })
        });

        if (!moveRes.ok) {
          const errData = await moveRes.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to forward bills to Superintendent');
        }

        setIsBulkEditing(false);
        setEditingBill(null);
        setIsSavedInModal(false);
        setSaveSuccessMsg('');
        setModalError('');
        setSelectedBills(new Set());
        setSuccessModal({ isOpen: true, message: 'Forwarded Successfully to Superintendent!' });
        fetchBills();
      } else if (editingBill) {
        if (editingBill.billRegisterNo) keysSet.add(String(editingBill.billRegisterNo).trim());
        if (editingBill.id != null) keysSet.add(String(editingBill.id));
        savePushedBackBillKeys(activeRole, keysSet);

        // 1. Instantly remove from view
        setBills(prev => prev.filter(b => b.id !== editingBill.id && !keysSet.has(String(b.billRegisterNo || '').trim())));
        setAllBills(prev => prev.filter(b => b.id !== editingBill.id && !keysSet.has(String(b.billRegisterNo || '').trim())));

        const putRes = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/${editingBill.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editForm)
        });

        if (!putRes.ok) {
          const errData = await putRes.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to save payment details');
        }

        const moveRes = await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids: [{ id: editingBill.id, billRegisterNo: editingBill.billRegisterNo || '', sourceAssistant: assistantType }],
            targetStage: 'OS',
            action: 'FORWARD',
            reason: 'Payment details entered and forwarded to Superintendent',
            sourceAssistant: assistantType
          })
        });

        if (!moveRes.ok) {
          const errData = await moveRes.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to forward bill to Superintendent');
        }

        setEditingBill(null);
        setIsBulkEditing(false);
        setIsSavedInModal(false);
        setSaveSuccessMsg('');
        setModalError('');
        setSelectedBills(new Set());
        setSuccessModal({ isOpen: true, message: 'Forwarded Successfully to Superintendent!' });
        fetchBills();
      }
    } catch (err) {
      console.error(err);
      setModalError(err.message || 'Error forwarding bill to Superintendent');
    } finally {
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

  const currentSourceBills = (() => {
    if (activeTab === 'deleted') return deletedBills || [];
    if (activeTab === 'paid') return paidBills || [];
    if (activeTab === 'forwarded') return forwardedBills || [];
    if (activeTab === 'all') return allBills || [];
    return bills || [];
  })();

  const uniqueCompanies = useMemo(() => {
    const companies = new Set();
    currentSourceBills.forEach(b => {
      if (b && b.companyNameAndAddress) {
        const name = b.companyNameAndAddress.split(',')[0].trim();
        if (name) companies.add(name);
      }
    });
    return Array.from(companies).sort((a, b) => a.localeCompare(b));
  }, [currentSourceBills]);

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    if (field === 'selectedCompanies') {
      newFilters[index].value = Array.isArray(value) ? value.join(', ') : value;
    }
    if (field === 'column' && value === 'Company Name' && !newFilters[index].selectedCompanies) {
      newFilters[index].selectedCompanies = [];
    }
    setFilters(newFilters);
  };

  const filteredBills = currentSourceBills.filter(bill => {
    return filters.every(filter => {
      const searchColumn = filter.column;
      const query = filter.value ? filter.value.toLowerCase().trim() : '';

      if (searchColumn === 'Company Name') {
        const selectedList = filter.selectedCompanies && filter.selectedCompanies.length > 0
          ? filter.selectedCompanies
          : (filter.value ? filter.value.split(',').map(s => s.trim()).filter(Boolean) : []);
        if (selectedList.length > 0) {
          const compName = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(',')[0].trim().toLowerCase() : '';
          return selectedList.some(sel => {
            const s = sel.toLowerCase().trim();
            return compName === s || compName.includes(s) || s.includes(compName);
          });
        }
        if (!query) return true;
        return (bill.companyNameAndAddress || '').toLowerCase().includes(query);
      }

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
          checkMatch(bill.deletedBy) ||
          checkMatch(bill.deletedFromStage) ||
          checkMatch(bill.deleteReason) ||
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

  // Compute duplicate invoice numbers
  const duplicateInvoiceData = useMemo(() => {
    const invoiceCount = {};
    currentSourceBills.forEach(b => {
      const inv = b.invoiceNo ? b.invoiceNo.trim() : '';
      if (inv) {
        invoiceCount[inv] = (invoiceCount[inv] || 0) + 1;
      }
    });
    const duplicateInvoices = new Set(Object.keys(invoiceCount).filter(k => invoiceCount[k] > 1));
    const count = currentSourceBills.filter(b => b.invoiceNo && duplicateInvoices.has(b.invoiceNo.trim())).length;
    return { duplicateInvoices, count };
  }, [currentSourceBills]);

  // Apply duplicate filter if active
  const finalFilteredBills = showDuplicatesOnly
    ? filteredBills.filter(b => b.invoiceNo && duplicateInvoiceData.duplicateInvoices.has(b.invoiceNo.trim()))
    : filteredBills;

  const billsWithStats = useMemo(() => {
    let sum = 0;
    return finalFilteredBills.map(b => {
      sum += (parseFloat(b.amount) || 0);
      const receivedDate = b.receivedDate ? new Date(b.receivedDate) : null;
      let daysPending = '-';
      if (receivedDate) {
        const isPaid = b.pendingPaid === 'Paid' || b.pendingPaid === 'paid' || b.status === 'PAID_CLOSED';
        const endDate = isPaid && b.paidDate ? new Date(b.paidDate) : new Date();
        const diffTime = Math.abs(endDate - receivedDate);
        daysPending = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + " days";
      }
      return {
        ...b,
        runningTotal: sum,
        daysPending
      };
    });
  }, [finalFilteredBills]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(finalFilteredBills.map(b => b.id)));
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

  const executeDirectForward = async (billsToMove, targetStage = 'OS', reason = 'Forwarded to Next Level') => {
    if (!billsToMove || billsToMove.length === 0) return;

    const count = billsToMove.length;
    const itemsPayload = billsToMove.map(b => ({
      id: b.id,
      billRegisterNo: b.billRegisterNo
    }));

    const activeRole = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
    const keysSet = getPushedBackBillKeys(activeRole);
    itemsPayload.forEach(item => {
      if (item.billRegisterNo) keysSet.add(String(item.billRegisterNo).trim());
      if (item.id != null) keysSet.add(String(item.id));
    });
    savePushedBackBillKeys(activeRole, keysSet);

    // 1. Instantly remove from view
    const moveIdSet = new Set(billsToMove.map(b => b.id));
    setBills(prev => prev.filter(b => !moveIdSet.has(b.id) && !keysSet.has(String(b.billRegisterNo || '').trim())));
    setAllBills(prev => prev.filter(b => !moveIdSet.has(b.id) && !keysSet.has(String(b.billRegisterNo || '').trim())));
    setSelectedBills(new Set());

    // 2. Display Forwarded Successfully message
    setSuccessModal({ isOpen: true, message: `Forwarded Successfully! (${count} bill(s) moved to ${targetStage})` });

    // 3. Call backend universal move API
    try {
      await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: itemsPayload,
          targetStage: targetStage,
          action: 'FORWARD',
          reason: reason,
          sourceAssistant: activeRole
        })
      });
      fetchBills();
    } catch (e) {
      console.error('Error moving bills:', e);
      fetchBills();
    }
  };

  const handleStageForward = (bill) => {
    let defaultTarget = 'OS';
    if (assistantType === 'RC') defaultTarget = rowTargetAssistants[bill.id] || 'A1';
    else if (['A1', 'A2', 'A3', 'A4', 'ASST'].includes(assistantType)) defaultTarget = 'OS';
    else if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)) defaultTarget = 'JAO';
    else if (['JAO', 'JAO_APPROVER'].includes(assistantType)) defaultTarget = 'JAO';

    executeDirectForward([bill], defaultTarget, `Forwarded to ${defaultTarget}`);
  };

  const handleStageReturn = (bill) => {
    let defaultTarget = 'RC';
    if (assistantType === 'RC') defaultTarget = 'BILLING_ENTRY';
    else if (assistantType === 'ASST') defaultTarget = 'RC';
    else if (['A1', 'A2', 'A3', 'A4'].includes(assistantType)) defaultTarget = 'RC';
    else if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)) {
      const src = String(bill.assistantTypeSource || bill.sourceAssistant || 'A1').toUpperCase();
      if (src.includes('A2') || src.includes('S2')) defaultTarget = 'A2';
      else if (src.includes('A3') || src.includes('CMCHIS')) defaultTarget = 'A3';
      else defaultTarget = 'A1';
    } else if (['JAO', 'JAO_APPROVER', 'MO'].includes(assistantType)) {
      defaultTarget = 'OS';
    }

    setDestinationModal({
      isOpen: true,
      actionType: 'PUSHBACK',
      billsToMove: [bill],
      selectedTargetStage: defaultTarget,
      reason: ''
    });
  };

  const handleBulkForwardToDistribute = () => {
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    const targets = selectedList.length > 0 ? selectedList : finalFilteredBills;
    if (targets.length === 0) {
      alert("Please select at least one bill to forward.");
      return;
    }

    let defaultTarget = 'OS';
    if (assistantType === 'RC') defaultTarget = bulkTargetAssistant || 'A1';
    else if (['A1', 'A2', 'A3', 'A4', 'ASST'].includes(assistantType)) defaultTarget = 'OS';
    else if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)) defaultTarget = 'JAO';
    else if (['JAO', 'JAO_APPROVER'].includes(assistantType)) defaultTarget = 'JAO';

    executeDirectForward(targets, defaultTarget, `Bulk forwarded to ${defaultTarget}`);
  };

  const handleBulkReturn = () => {
    const selectedList = bills.filter(b => selectedBills.has(b.id));
    if (selectedList.length === 0) {
      alert("Please select at least one bill to push back.");
      return;
    }

    let defaultTarget = 'RC';
    if (assistantType === 'RC') defaultTarget = 'BILLING_ENTRY';
    else if (['A1', 'A2', 'A3', 'A4', 'ASST'].includes(assistantType)) defaultTarget = 'RC';
    else if (['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)) defaultTarget = 'A1';
    else if (['JAO', 'JAO_APPROVER', 'MO'].includes(assistantType)) defaultTarget = 'OS';

    setDestinationModal({
      isOpen: true,
      actionType: 'PUSHBACK',
      billsToMove: selectedList,
      selectedTargetStage: defaultTarget,
      reason: ''
    });
  };

  const handleConfirmDestinationMove = async () => {
    const { actionType, billsToMove, selectedTargetStage, reason } = destinationModal;
    if (!billsToMove || billsToMove.length === 0) {
      setDestinationModal({ isOpen: false, actionType: 'FORWARD', billsToMove: [], selectedTargetStage: 'A1', reason: '' });
      return;
    }

    const count = billsToMove.length;
    const itemsPayload = billsToMove.map(b => ({
      id: b.id,
      billRegisterNo: b.billRegisterNo
    }));

    const activeRole = assistantType || localStorage.getItem('assistantType') || localStorage.getItem('assistantRole') || 'RC';
    const keysSet = getPushedBackBillKeys(activeRole);
    itemsPayload.forEach(item => {
      if (item.billRegisterNo) keysSet.add(String(item.billRegisterNo).trim());
      if (item.id != null) keysSet.add(String(item.id));
    });
    savePushedBackBillKeys(activeRole, keysSet);

    // 1. Instantly remove from view
    const moveIdSet = new Set(billsToMove.map(b => b.id));
    setBills(prev => prev.filter(b => !moveIdSet.has(b.id) && !keysSet.has(String(b.billRegisterNo || '').trim())));
    setAllBills(prev => prev.filter(b => !moveIdSet.has(b.id) && !keysSet.has(String(b.billRegisterNo || '').trim())));
    setSelectedBills(new Set());

    // 2. Close modal & display exact requested success message
    setDestinationModal({ isOpen: false, actionType: 'FORWARD', billsToMove: [], selectedTargetStage: 'A1', reason: '' });
    const successMsg = actionType === 'PUSHBACK' ? 'Pushback Successfully' : 'Forwarded Successfully';
    setSuccessModal({ isOpen: true, message: `${successMsg}! (${count} bill(s) moved to ${selectedTargetStage})` });

    if (selectedTargetStage === 'BILLING_ENTRY') {
      try {
        const stored = JSON.parse(localStorage.getItem('local_billing_entry_pushed_bills') || '[]');
        const updated = [...billsToMove, ...stored.filter(s => !billsToMove.some(m => m.billRegisterNo === s.billRegisterNo || m.id === s.id))];
        localStorage.setItem('local_billing_entry_pushed_bills', JSON.stringify(updated));
      } catch (e) {}
    }

    // 3. Call backend universal move API
    try {
      await fetch(`${API_BASE_URL}/api/bills/workflow/move-bills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: itemsPayload,
          targetStage: selectedTargetStage,
          action: actionType,
          reason: reason || `${actionType} to ${selectedTargetStage}`,
          sourceAssistant: activeRole
        })
      });
      fetchBills();
    } catch (e) {
      console.error('Error moving bills:', e);
      fetchBills();
    }
  };

  const handleBulkPaid = async () => {
    if (selectedBills.size === 0) return;

    if (!window.confirm(`Mark Payment Status of ${selectedBills.size} selected bill(s) as "Paid"?`)) return;

    try {
      setLoading(true);
      const nowStr = new Date().toISOString().split('T')[0];
      const selectedList = bills.filter(b => selectedBills.has(b.id));
      const regNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);

      const res = await fetch(`${API_BASE_URL}/api/assistant-tables/${assistantType}/bulk-update-payment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedBills),
          regNos: regNos,
          pendingPaid: 'Paid',
          paidDate: nowStr
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update payment status');
      }

      setSelectedBills(new Set());
      setSuccessModal({ isOpen: true, message: `${selectedBills.size} bill(s) Payment Status updated to "Paid" successfully!` });
      fetchBills();
    } catch (e) {
      setError(e.message || 'Error updating payment status to Paid');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBill = (bill) => {
    const displayNo = formatBillRegisterNo(bill.billRegisterNo, bill.receivedDate, bill.invoiceDate, bill.id);
    setConfirmModal({
      isOpen: true,
      title: 'Delete Bill',
      message: `Are you sure you want to delete Bill Register No. "${displayNo}"? It will be safely routed to Superintendent / JAO Dashboard.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));

        // 1. Immediately create deleted record and save to local storage and state
        const newEntry = {
          ...bill,
          id: bill.id || ('del_' + Date.now()),
          billRegisterNo: bill.billRegisterNo || '',
          receivedDate: bill.receivedDate || '',
          companyNameAndAddress: bill.companyNameAndAddress || '',
          invoiceNo: bill.invoiceNo || '',
          invoiceDate: bill.invoiceDate || '',
          amount: bill.amount || 0,
          supplyOrderNo: bill.supplyOrderNo || '',
          supplyOrderDate: bill.supplyOrderDate || '',
          deletedAt: new Date().toISOString(),
          deletedBy: assistantName || assistantType || 'Officer',
          deletedFromStage: assistantType || 'Dashboard',
          deleteReason: `Deleted from ${assistantType} Dashboard`
        };
        const currentLocal = getLocalDeletedBills();
        const updatedDeleted = [newEntry, ...currentLocal.filter(ex => ex.billRegisterNo !== bill.billRegisterNo && ex.id !== bill.id)];
        setDeletedBills(updatedDeleted);
        saveLocalDeletedBills(updatedDeleted);

        // 2. Remove from active bills immediately
        setBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));
        setAllBills(prev => prev.filter(b => b.id !== bill.id && b.billRegisterNo !== bill.billRegisterNo));

        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              regNos: bill.billRegisterNo ? [bill.billRegisterNo] : [],
              ids: bill.id ? [bill.id] : [],
              deletedBy: assistantName || assistantType,
              deletedFromStage: assistantType,
              deleteReason: `Deleted from ${assistantType} Dashboard`
            })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.message || 'Failed to delete bill');
          }
          const deleteSuccessMsg = showDuplicatesOnly ? 'Duplicate Record Deleted Successfully' : 'Deleted Successfully';
          setSuccessModal({ isOpen: true, message: data.message ? `${deleteSuccessMsg}! (${data.message})` : `${deleteSuccessMsg}!` });
          fetchBills();
        } catch (err) {
          console.error('Delete error:', err);
          setError(err.message || 'Error deleting bill');
        }
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedBills.size === 0) return;
    const pool = [...billsWithStats, ...finalFilteredBills, ...allBills, ...bills];
    const poolMap = new Map();
    pool.forEach(b => {
      if (b && b.id != null) poolMap.set(b.id, b);
    });

    const selectedList = Array.from(selectedBills).map(id => poolMap.get(id)).filter(Boolean);
    const selectedRegNos = selectedList.map(b => b.billRegisterNo).filter(Boolean);
    const selectedIds = Array.from(selectedBills);

    setConfirmModal({
      isOpen: true,
      title: 'Bulk Delete Bills',
      message: `Are you sure you want to delete the ${selectedBills.size} selected bill(s)? They will be routed to Superintendent / JAO Dashboard.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));

        // 1. Immediately create deleted records and save to local storage and state
        const newEntries = selectedList.map(b => ({
          ...b,
          id: b.id || ('del_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4)),
          billRegisterNo: b.billRegisterNo || '',
          receivedDate: b.receivedDate || '',
          companyNameAndAddress: b.companyNameAndAddress || '',
          invoiceNo: b.invoiceNo || '',
          invoiceDate: b.invoiceDate || '',
          amount: b.amount || 0,
          supplyOrderNo: b.supplyOrderNo || '',
          supplyOrderDate: b.supplyOrderDate || '',
          deletedAt: new Date().toISOString(),
          deletedBy: assistantName || assistantType || 'Officer',
          deletedFromStage: assistantType || 'Dashboard',
          deleteReason: `Bulk deleted from ${assistantType} Dashboard`
        }));

        const currentLocal = getLocalDeletedBills();
        const updatedDeleted = [...newEntries, ...currentLocal.filter(ex => !selectedList.some(s => s.billRegisterNo === ex.billRegisterNo || s.id === ex.id))];
        setDeletedBills(updatedDeleted);
        saveLocalDeletedBills(updatedDeleted);

        // 2. Remove from active bills immediately
        setBills(prev => prev.filter(b => !selectedBills.has(b.id)));
        setAllBills(prev => prev.filter(b => !selectedBills.has(b.id)));
        setSelectedBills(new Set());

        try {
          const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              regNos: selectedRegNos,
              ids: selectedIds,
              deletedBy: assistantName || assistantType,
              deletedFromStage: assistantType,
              deleteReason: `Bulk deleted from ${assistantType} Dashboard`
            })
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.message || 'Failed to delete bills');
          }
          const bulkDeleteSuccessMsg = showDuplicatesOnly ? 'Duplicate Record Deleted Successfully' : 'Deleted Successfully';
          setSuccessModal({ isOpen: true, message: `${bulkDeleteSuccessMsg}! (${selectedIds.length} bill(s) moved to Deleted Archive)` });
          fetchBills();
        } catch (err) {
          console.error('Bulk delete error:', err);
          setError(err.message || 'Error deleting bills');
        }
      }
    });
  };

  const handleRestoreDeletedBill = (delBill) => {
    const displayNo = delBill.billRegisterNo || delBill.id;
    setConfirmModal({
      isOpen: true,
      title: 'Restore Deleted Bill',
      message: `Are you sure you want to restore Bill Register No. "${displayNo}" back to active workflow?`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));

        const updated = deletedBills.filter(b => (b.billRegisterNo ? b.billRegisterNo !== delBill.billRegisterNo : b.id !== delBill.id));
        setDeletedBills(updated);
        saveLocalDeletedBills(updated);
        if (viewingDeletedBill) setViewingDeletedBill(null);

        try {
          const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore/${delBill.id}`, {
            method: 'POST'
          });
          const data = await res.json();
          setSuccessModal({ isOpen: true, message: data.message || 'Bill restored successfully to active dashboard!' });
          fetchBills();
        } catch (err) {
          console.warn('Restore network notice:', err);
          setSuccessModal({ isOpen: true, message: 'Bill restored successfully.' });
        }
      }
    });
  };

  const handlePermanentDeleteDeletedBill = (delBill) => {
    const displayNo = delBill.billRegisterNo || delBill.id;
    setConfirmModal({
      isOpen: true,
      title: 'Permanent Delete from Archive',
      message: `Are you sure you want to permanently erase Bill Register No. "${displayNo}" from the archive? This cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));

        const updated = deletedBills.filter(b => (b.billRegisterNo ? b.billRegisterNo !== delBill.billRegisterNo : b.id !== delBill.id));
        setDeletedBills(updated);
        saveLocalDeletedBills(updated);
        if (viewingDeletedBill) setViewingDeletedBill(null);

        try {
          const res = await fetch(`${API_BASE_URL}/api/deleted-bills/${delBill.id}`, {
            method: 'DELETE'
          });
          const data = await res.json();
          setSuccessModal({ isOpen: true, message: data.message || 'Bill permanently removed from archive.' });
          fetchBills();
        } catch (err) {
          console.warn('Purge network notice:', err);
          setSuccessModal({ isOpen: true, message: 'Bill permanently removed.' });
        }
      }
    });
  };

  const handlePushBackDeletedBill = (delBill) => {
    const displayNo = delBill.billRegisterNo || delBill.id;
    const reason = window.prompt(`Enter reason for pushing back Bill Register No. "${displayNo}" to Billing Entry:`, 'Pushed back from Deleted Bills to Billing Entry');
    if (reason === null) return;

    setConfirmModal({
      isOpen: true,
      title: 'Push Back to Billing Entry',
      message: `Are you sure you want to push back Bill Register No. "${displayNo}" to Billing Entry Dashboard?`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));

        const updated = deletedBills.filter(b => (b.billRegisterNo ? b.billRegisterNo !== delBill.billRegisterNo : b.id !== delBill.id));
        setDeletedBills(updated);
        saveLocalDeletedBills(updated);
        if (viewingDeletedBill) setViewingDeletedBill(null);

        try {
          const res = await fetch(`${API_BASE_URL}/api/deleted-bills/push-back/${delBill.id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason: reason })
          });
          const data = await res.json();
          setSuccessModal({ isOpen: true, message: data.message || 'Bill pushed back to Billing Entry successfully!' });
          fetchBills();
        } catch (err) {
          console.warn('Push back network notice:', err);
          setSuccessModal({ isOpen: true, message: 'Bill pushed back to Billing Entry successfully.' });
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
            <h2>
              {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                ? 'Superintendent (Distribute Officer) Portal'
                : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                ? 'JAO Portal (Approver)'
                : 'Assistant Portal'}
            </h2>
          </div>
          
          <div className="officer-profile">
            <div className="profile-avatar" style={{ backgroundColor: '#fce7f3', color: '#be185d' }}>
              {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                ? 'SD'
                : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                ? 'JAO'
                : (assistantType || 'A')}
            </div>
            <div className="profile-info">
              <p className="profile-name">
                {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                  ? 'Superintendent (DO)'
                  : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                  ? 'Assistant - JAO'
                  : (assistantName || 'Assistant')}
              </p>
              <p className="profile-role">
                {assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                  ? 'Distribute Officer'
                  : assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
                  ? 'Assistant JAO'
                  : `Assistant ${assistantType}`}
              </p>
            </div>
          </div>

          <div className="stock-sidebar-nav" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <button 
              className={`stock-nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
              onClick={() => setActiveTab('tasks')}
            >
              <ClipboardCheck size={18} />
              <span>{assistantType === 'JAO' || assistantType === 'JAO_APPROVER' ? 'என் பணிகள்' : 'My Tasks'}</span>
            </button>

            <button 
              className={`stock-nav-item ${activeTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveTab('pending')}
              style={{ color: activeTab === 'pending' ? '#be185d' : '#831843', fontWeight: activeTab === 'pending' ? '700' : '600' }}
            >
              <FileText size={18} />
              <span>Pending list</span>
            </button>

            {assistantType !== 'RC' && (
              <button 
                className={`stock-nav-item ${activeTab === 'paid' ? 'active' : ''}`}
                onClick={() => setActiveTab('paid')}
                style={{ color: activeTab === 'paid' ? '#be185d' : '#831843', fontWeight: activeTab === 'paid' ? '700' : '600' }}
              >
                <CheckCircle size={18} />
                <span>Paid/closed bill list</span>
              </button>
            )}

            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <>
                <button 
                  className={`stock-nav-item ${activeTab === 'forwarded' ? 'active' : ''}`}
                  onClick={() => setActiveTab('forwarded')}
                  style={{ color: activeTab === 'forwarded' ? '#be185d' : '#831843', fontWeight: activeTab === 'forwarded' ? '700' : '600' }}
                >
                  <ArrowRight size={18} />
                  <span>Forwarded to JAO</span>
                </button>

                <button 
                  className={`stock-nav-item ${activeTab === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveTab('all')}
                  style={{ color: activeTab === 'all' ? '#be185d' : '#831843', fontWeight: activeTab === 'all' ? '700' : '600' }}
                >
                  <List size={18} />
                  <span>All Bills (அனைத்தும்)</span>
                </button>
              </>
            )}

            <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
              <div style={{ padding: '0.3rem 0.75rem', fontSize: '0.85rem', fontWeight: '800', color: '#be185d', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileText size={16} /> Report
              </div>
              <button 
                onClick={() => setShowPendingReportModal(true)}
                style={{ background: 'none', border: 'none', padding: '0.4rem 0.75rem 0.4rem 1.75rem', fontSize: '0.85rem', color: '#831843', fontWeight: '600', cursor: 'pointer', display: 'block', textAlign: 'left', width: '100%' }}
              >
                • Pending list
              </button>
              {assistantType !== 'RC' && (
                <button 
                  onClick={handleExportExcel}
                  style={{ background: 'none', border: 'none', padding: '0.4rem 0.75rem 0.4rem 1.75rem', fontSize: '0.85rem', color: '#831843', fontWeight: '600', cursor: 'pointer', display: 'block', textAlign: 'left', width: '100%' }}
                >
                  • Paid list
                </button>
              )}
            </div>
          </div>
          
          <div className="stock-sidebar-footer">
            <button className="btn btn-outline btn-block" onClick={handleLogout}>
              <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Logout
            </button>
          </div>
        </aside>
      )}

      <main className="stock-main-content" style={isUnifiedView ? { margin: 0, padding: 0 } : {}}>
        <header className="stock-topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1.25rem', backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', minHeight: '60px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {isUnifiedView && onBackToDash && (
              <button className="btn btn-outline" onClick={onBackToDash} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 0.85rem' }}>
                <ArrowLeft size={16} /> Back to Dashboard
              </button>
            )}
            <h1 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
              {assistantType === 'RC'
                ? 'Dashboard: Record Clerk Section'
                : (assistantType === 'JAO' || assistantType === 'JAO_APPROVER')
                ? 'Dashboard: JAO (Approver) Section'
                : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO')
                ? 'Dashboard: Office Superintendent (Verifier) Section'
                : (assistantType === 'A1' || assistantType === 'S1' || assistantType === 'ASST')
                ? 'Dashboard: Bill Assistant-1 (S1) Section'
                : (assistantType === 'A2' || assistantType === 'S2')
                ? 'Dashboard: Bill Assistant-2 (S2) Section'
                : (assistantType === 'A3' || assistantType === 'CMCHIS-1')
                ? 'Dashboard: Bill CMCHIS-1 (CMCHIS-1) Section'
                : assistantType === 'A4'
                ? 'Dashboard: Accountant Section'
                : `Dashboard: ${assistantType} Section`}
            </h1>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button
              onClick={() => setShowLiveReportModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #0f172a', backgroundColor: '#0f172a', color: '#ffffff', cursor: 'pointer', fontWeight: '800', fontSize: '0.85rem', boxShadow: '0 2px 5px rgba(15,23,42,0.2)' }}
              title="Open Hospital Live Pipeline Report"
            >
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block', boxShadow: '0 0 6px #22c55e' }}></span>
              LIVE REPORT
            </button>
            <button
              onClick={() => setShowPendingReportModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #ca8a04', backgroundColor: '#fefce8', color: '#854d0e', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
            >
              <FileText size={16} /> Pending REPORT
            </button>
            {assistantType !== 'RC' && (
              <button
                onClick={handleExportExcel}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #10b981', backgroundColor: '#ecfdf5', color: '#059669', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
              >
                <Download size={16} /> Export Excel
              </button>
            )}
            <button
              onClick={handleLogout}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', borderRadius: '0.4rem', border: '1.5px solid #ef4444', backgroundColor: '#fef2f2', color: '#dc2626', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
              title="Logout"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>

        <div className="stock-content-area" style={{ padding: '1.25rem' }}>

          {/* Stats Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            {/* Pending Bills Card */}
            <div 
              onClick={() => { setActiveTab('pending'); setShowDuplicatesOnly(false); }}
              style={{ 
                backgroundColor: '#fefce8', 
                borderRadius: '0.6rem', 
                padding: '0.85rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.85rem', 
                border: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '2.5px solid #ca8a04' : '1.5px solid #fef08a', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '0 4px 12px rgba(202, 138, 4, 0.15)' : '0 1px 3px rgba(0,0,0,0.05)',
                transform: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? 'scale(1.02)' : 'none'
              }}
            >
              <div style={{ fontSize: '1.5rem' }}>⏳</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{bills.length}</div>
                <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#ca8a04', marginTop: '0.2rem' }}>Pending Bills</div>
              </div>
            </div>

            {/* Pending Amount Card */}
            <div 
              onClick={() => { setActiveTab('pending'); setShowDuplicatesOnly(false); }}
              style={{ 
                backgroundColor: '#fff1f2', 
                borderRadius: '0.6rem', 
                padding: '0.85rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.85rem', 
                border: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '0 4px 12px rgba(225, 29, 72, 0.15)' : '0 1px 3px rgba(0,0,0,0.05)',
                transform: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? 'scale(1.02)' : 'none'
              }}
            >
              <div style={{ fontSize: '1.5rem' }}>💰</div>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                  ₹{bills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#e11d48', marginTop: '0.2rem' }}>Pending Amount</div>
              </div>
            </div>

            {/* Duplicate Bills Card */}
            <div 
              onClick={() => setShowDuplicatesOnly(!showDuplicatesOnly)}
              style={{ 
                backgroundColor: showDuplicatesOnly ? '#fef3c7' : '#fffbeb', 
                borderRadius: '0.6rem', 
                padding: '0.85rem 1.25rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.85rem', 
                border: showDuplicatesOnly ? '2.5px solid #b45309' : '1.5px solid #fde68a', 
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: showDuplicatesOnly ? '0 4px 12px rgba(180, 83, 9, 0.15)' : '0 1px 3px rgba(0,0,0,0.05)',
                transform: showDuplicatesOnly ? 'scale(1.02)' : 'none'
              }}
            >
              <div style={{ fontSize: '1.5rem' }}>🔍</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#92400e', lineHeight: 1 }}>{duplicateInvoiceData.count}</div>
                <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#b45309', marginTop: '0.2rem' }}>Duplicate Bills (Invoice No)</div>
              </div>
            </div>

            {/* Forwarded Bills (OS only) */}
            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <div 
                onClick={() => { setActiveTab('forwarded'); setShowDuplicatesOnly(false); }}
                style={{ 
                  backgroundColor: '#eff6ff', 
                  borderRadius: '0.6rem', 
                  padding: '0.85rem 1.25rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.85rem', 
                  border: activeTab === 'forwarded' ? '2.5px solid #2563eb' : '1.5px solid #bfdbfe', 
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: activeTab === 'forwarded' ? '0 4px 12px rgba(37, 99, 235, 0.15)' : 'none',
                  transform: activeTab === 'forwarded' ? 'scale(1.02)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.5rem' }}>➔</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e3a8a', lineHeight: 1 }}>{forwardedBills.length}</div>
                  <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#2563eb', marginTop: '0.2rem' }}>Forwarded to JAO</div>
                </div>
              </div>
            )}

            {/* Paid / Completed Bills (Hidden for Record Clerk) */}
            {!['RC', 'RECORD_CLERK', 'Record Clerk', 'Record_Clerk'].includes(assistantType) && !String(assistantType || '').toLowerCase().includes('record') && (
              <div 
                onClick={() => { setActiveTab('paid'); setShowDuplicatesOnly(false); }}
                style={{ 
                  backgroundColor: '#ecfdf5', 
                  borderRadius: '0.6rem', 
                  padding: '0.85rem 1.25rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.85rem', 
                  border: activeTab === 'paid' ? '2.5px solid #10b981' : '1.5px solid #a7f3d0', 
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{ fontSize: '1.5rem' }}>✅</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#065f46', lineHeight: 1 }}>{paidBills.length}</div>
                  <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#059669', marginTop: '0.2rem' }}>Paid / Completed Bills</div>
                </div>
              </div>
            )}

            {/* Deleted Bills (Superintendent & JAO Dashboards) */}
            {['JAO', 'JAO_APPROVER', 'OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
              <div 
                onClick={() => { setActiveTab('deleted'); setShowDuplicatesOnly(false); }}
                style={{ 
                  backgroundColor: '#fff1f2', 
                  borderRadius: '0.6rem', 
                  padding: '0.85rem 1.25rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.85rem', 
                  border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: activeTab === 'deleted' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
                  transform: activeTab === 'deleted' ? 'scale(1.02)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.5rem' }}>🗑️</div>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>{deletedBills.length}</div>
                  <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#e11d48', marginTop: '0.2rem' }}>Deleted bills</div>
                </div>
              </div>
            )}
          </div>

          {error && <div className="error-alert" style={{ marginBottom: '1rem' }}>{error}</div>}

          {/* Unified Action & Filter Command Bar */}
          <div style={{ 
            backgroundColor: '#ffffff', 
            borderRadius: '0.75rem', 
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)', 
            padding: '1rem 1.25rem', 
            marginBottom: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem'
          }}>
            {/* Top Row: Quick Tabs & Bulk Action Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
              {/* Quick Tab Selector */}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  onClick={() => { setActiveTab('pending'); setShowDuplicatesOnly(false); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.5rem 0.9rem',
                    borderRadius: '0.4rem',
                    border: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '2px solid #ef4444' : '1px solid #e2e8f0',
                    backgroundColor: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '#fef2f2' : '#f8fafc',
                    color: (activeTab === 'pending' || activeTab === 'tasks') && !showDuplicatesOnly ? '#991b1b' : '#475569',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span>
                  Pending List ({bills.length})
                </button>

                {!['RC', 'RECORD_CLERK', 'Record Clerk', 'Record_Clerk'].includes(assistantType) && !String(assistantType || '').toLowerCase().includes('record') && (
                  <button
                    onClick={() => { setActiveTab('paid'); setShowDuplicatesOnly(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.5rem 0.9rem',
                      borderRadius: '0.4rem',
                      border: activeTab === 'paid' ? '2px solid #10b981' : '1px solid #e2e8f0',
                      backgroundColor: activeTab === 'paid' ? '#ecfdf5' : '#f8fafc',
                      color: activeTab === 'paid' ? '#065f46' : '#475569',
                      fontWeight: '700',
                      cursor: 'pointer',
                      fontSize: '0.85rem'
                    }}
                  >
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }}></span>
                    Paid Bills ({paidBills.length})
                  </button>
                )}

                {['JAO', 'JAO_APPROVER', 'OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
                  <button
                    onClick={() => { setActiveTab('deleted'); setShowDuplicatesOnly(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.5rem 0.9rem',
                      borderRadius: '0.4rem',
                      border: activeTab === 'deleted' ? '2px solid #e11d48' : '1px solid #e2e8f0',
                      backgroundColor: activeTab === 'deleted' ? '#fff1f2' : '#f8fafc',
                      color: activeTab === 'deleted' ? '#9f1239' : '#475569',
                      fontWeight: '700',
                      cursor: 'pointer',
                      fontSize: '0.85rem'
                    }}
                  >
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#e11d48', display: 'inline-block' }}></span>
                    Deleted Bills ({deletedBills.length})
                  </button>
                )}

                {duplicateInvoiceData.count > 0 && (
                  <button
                    onClick={() => setShowDuplicatesOnly(!showDuplicatesOnly)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.5rem 0.9rem',
                      borderRadius: '0.4rem',
                      border: showDuplicatesOnly ? '2px solid #b45309' : '1px solid #e2e8f0',
                      backgroundColor: showDuplicatesOnly ? '#fef3c7' : '#f8fafc',
                      color: showDuplicatesOnly ? '#92400e' : '#475569',
                      fontWeight: '700',
                      cursor: 'pointer',
                      fontSize: '0.85rem'
                    }}
                  >
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#b45309', display: 'inline-block' }}></span>
                    Duplicate Invoices ({duplicateInvoiceData.count})
                  </button>
                )}
              </div>

              {/* Bulk Action Buttons on Right */}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {assistantType === 'RC' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#fdf2f8', padding: '0.3rem 0.6rem', borderRadius: '0.4rem', border: '1px solid #fbcfe8' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#831843' }}>Target Assistant:</span>
                    <select
                      value={bulkTargetAssistant}
                      onChange={(e) => setBulkTargetAssistant(e.target.value)}
                      style={{ 
                        padding: '0.35rem 0.6rem', 
                        fontSize: '0.84rem', 
                        borderRadius: '0.35rem', 
                        border: '1.5px solid #be185d', 
                        backgroundColor: '#ffffff', 
                        color: '#be185d', 
                        fontWeight: '800', 
                        cursor: 'pointer'
                      }}
                    >
                      <option value="A1">Bill Assistant-1 (S1)</option>
                      <option value="A2">Bill Assistant-2 (S2)</option>
                      <option value="A3">Bill CMCHIS-1 (CMCHIS-1)</option>
                    </select>
                  </div>
                )}

                {/* Forward Button */}
                <button
                  onClick={() => {
                    if (['A1', 'A2', 'A3', 'A4', 'ASST'].includes(assistantType)) {
                      const selectedList = bills.filter(b => selectedBills.has(b.id));
                      const targets = selectedList.length > 0 ? selectedList : finalFilteredBills;
                      if (targets.length === 0) {
                        alert('Please select at least one bill to forward to Superintendent.');
                        return;
                      }
                      if (targets.length === 1) {
                        openEditModal(targets[0]);
                      } else {
                        setSelectedBills(new Set(targets.map(b => b.id)));
                        openBulkEditModal();
                      }
                      return;
                    }
                    handleBulkForwardToDistribute(false);
                  }}
                  disabled={selectedBills.size === 0 && finalFilteredBills.length === 0}
                  style={{ 
                    backgroundColor: (selectedBills.size > 0 || finalFilteredBills.length > 0) ? '#1d4ed8' : '#cbd5e1', 
                    color: 'white', 
                    padding: '0.5rem 1.1rem', 
                    borderRadius: '0.4rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: (selectedBills.size > 0 || finalFilteredBills.length > 0) ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem',
                    fontSize: '0.88rem',
                    boxShadow: '0 2px 4px rgba(29, 78, 216, 0.2)'
                  }}
                >
                  <ArrowRight size={16} />
                  {isForwardingBulk ? 'Processing...' : (
                    assistantType === 'RC' ? `Bulk Forward (${selectedBills.size > 0 ? selectedBills.size : finalFilteredBills.length})` :
                    (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO') ? `Bulk Forward to JAO (${selectedBills.size > 0 ? selectedBills.size : finalFilteredBills.length})` :
                    (assistantType === 'JAO' || assistantType === 'JAO_APPROVER') ? `Bulk Approve & Pay (${selectedBills.size > 0 ? selectedBills.size : finalFilteredBills.length})` :
                    `Bulk Forward to Superintendent (${selectedBills.size > 0 ? selectedBills.size : finalFilteredBills.length})`
                  )}
                </button>

                {/* Bulk Push Back / Return Button */}
                <button
                  onClick={handleBulkReturn}
                  disabled={selectedBills.size === 0 || isForwardingBulk}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#d97706' : '#f1f5f9', 
                    color: selectedBills.size > 0 ? 'white' : '#94a3b8', 
                    padding: '0.5rem 1rem', 
                    borderRadius: '0.4rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: (selectedBills.size > 0 && !isForwardingBulk) ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem', 
                    fontSize: '0.88rem', 
                    boxShadow: selectedBills.size > 0 ? '0 2px 4px rgba(217, 119, 6, 0.2)' : 'none' 
                  }}
                  title="Push back / return selected bills"
                >
                  <ArrowLeft size={16} />
                  {assistantType === 'RC' ? `Push Back to Billing Portal (${selectedBills.size})` : `Push Back Selected (${selectedBills.size})`}
                </button>

                {/* Bulk Delete */}
                <button
                  onClick={handleBulkDelete}
                  disabled={selectedBills.size === 0}
                  style={{ 
                    backgroundColor: selectedBills.size > 0 ? '#dc2626' : '#f1f5f9', 
                    color: selectedBills.size > 0 ? 'white' : '#94a3b8', 
                    padding: '0.5rem 0.9rem', 
                    borderRadius: '0.4rem', 
                    border: 'none', 
                    fontWeight: '700', 
                    cursor: selectedBills.size > 0 ? 'pointer' : 'not-allowed', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.4rem',
                    fontSize: '0.88rem'
                  }}
                >
                  <Trash2 size={16} />
                  Delete ({selectedBills.size})
                </button>
              </div>
            </div>

            {/* Divider */}
            <div style={{ height: '1px', backgroundColor: '#f1f5f9', width: '100%' }} />

            {/* Bottom Row: Select All Checkbox on Left & Inline Filters on Right */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
              {/* Select All Checkbox */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '700', color: '#1e293b', cursor: 'pointer', fontSize: '0.88rem' }}>
                  <input 
                    type="checkbox"
                    checked={finalFilteredBills.length > 0 && selectedBills.size === finalFilteredBills.length}
                    onChange={handleSelectAll}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#be185d' }}
                  />
                  Select All Bills ({finalFilteredBills.length})
                </label>
                {selectedBills.size > 0 && (
                  <span style={{ backgroundColor: '#be185d', color: 'white', padding: '0.15rem 0.6rem', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '700' }}>
                    {selectedBills.size} Selected
                  </span>
                )}
                {selectedBills.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedBills(new Set())}
                    style={{ border: 'none', backgroundColor: 'transparent', color: '#ef4444', cursor: 'pointer', fontWeight: '700', fontSize: '0.8rem' }}
                  >
                    ✕ Clear Selection
                  </button>
                )}
              </div>

              {/* Inline Filters Bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#be185d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                  Filter:
                </span>

                {filters.map((filter, index) => (
                  <div key={index} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    {filter.column === 'Company Name' ? (
                      <CompanyMultiSelectDropdown
                        companies={uniqueCompanies}
                        selectedCompanies={filter.selectedCompanies || (filter.value ? filter.value.split(',').map(s => s.trim()).filter(Boolean) : [])}
                        onChange={(newSelected) => updateFilter(index, 'selectedCompanies', newSelected)}
                        placeholder="Search or Select Company..."
                      />
                    ) : (
                      <input
                        type="text"
                        placeholder={`Search by ${filter.column}...`}
                        value={filter.value}
                        onChange={(e) => updateFilter(index, 'value', e.target.value)}
                        style={{ padding: '0.45rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', minWidth: '180px' }}
                      />
                    )}
                    <select
                      value={filter.column}
                      onChange={(e) => updateFilter(index, 'column', e.target.value)}
                      style={{ padding: '0.45rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', backgroundColor: 'white', fontWeight: '600' }}
                    >
                      <option value="All Columns">All Columns</option>
                      {FILTER_COLUMNS.map(col => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                    {filters.length > 1 && (
                      <button
                        onClick={() => removeFilter(index)}
                        style={{ padding: '0.45rem 0.6rem', borderRadius: '0.4rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                        title="Remove Filter"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}

                <button
                  onClick={addFilter}
                  style={{ padding: '0.45rem 0.75rem', borderRadius: '0.4rem', border: '1px dashed #be185d', backgroundColor: '#fdf2f8', color: '#be185d', cursor: 'pointer', fontWeight: '700', fontSize: '0.82rem' }}
                >
                  + Add Filter
                </button>
              </div>
            </div>
          </div>

          {/* Section Header Card */}
          {activeTab === 'deleted' ? (
            <div style={{ backgroundColor: '#fff1f2', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#e11d48', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#9f1239', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நீக்கப்பட்ட பில்கள் பட்டியல் (Deleted Bills Archive)
                    <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {deletedBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#be123c', fontWeight: '600' }}>
                    அனைத்து டாஷ்போர்டுகளிலிருந்தும் நீக்கப்பட்ட பில்கள். மேற்பார்வையிடவும் மற்றும் தேவைப்பட்டால் மீட்டெடுக்கவும்.
                  </p>
                </div>
              </div>
              <div style={{ fontWeight: '800', color: '#9f1239', fontSize: '0.95rem' }}>
                மொத்த நீக்கப்பட்ட தொகை: ₹{deletedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          ) : activeTab === 'paid' ? (
            <div style={{ backgroundColor: '#ecfdf5', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #a7f3d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#10b981', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    செலுத்தப்பட்ட/ முடிக்கப்பட்ட பில்கள் பட்டியல்
                    <span style={{ backgroundColor: '#10b981', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {paidBills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#047857', fontWeight: '600' }}>
                    அங்கீகரிக்கப்பட்ட, செலுத்தப்பட்ட அல்லது முடிக்கப்பட்ட பில்கள்.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ backgroundColor: '#fdf2f8', padding: '1rem 1.25rem', borderRadius: '0.6rem', marginBottom: '1rem', border: '1.5px solid #fbcfe8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#be185d', color: 'white', padding: '0.5rem', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#831843', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நிலுவையில் உள்ள பில்கள் பட்டியல்
                    <span style={{ backgroundColor: '#be185d', color: 'white', fontSize: '0.8rem', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontWeight: '700' }}>
                      {bills.length}
                    </span>
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.82rem', color: '#9d174d', fontWeight: '600' }}>
                    அங்கீகாரம் / பணம் செலுத்தப்பட வேண்டிய பில்கள்.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="table-responsive" style={{ backgroundColor: 'white', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflowX: 'auto', paddingBottom: '1rem' }}>
            {loading ? (
              <div className="loading-state" style={{ padding: '2rem', textAlign: 'center' }}>Loading your tasks...</div>
            ) : (activeTab === 'deleted' ? deletedBills : activeTab === 'paid' ? paidBills : bills).length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
                <ClipboardCheck size={48} className="empty-icon" style={{ color: activeTab === 'deleted' ? '#e11d48' : activeTab === 'paid' ? '#10b981' : '#be185d', margin: '0 auto 1rem' }} />
                <h3>
                  {activeTab === 'deleted'
                    ? 'No Deleted Bills Found'
                    : activeTab === 'paid'
                    ? 'No Paid / Closed Bills Found'
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                      ? 'No Bills Available / No Bills Assigned for Verification'
                      : 'No Tasks Assigned')}
                </h3>
                <p>
                  {activeTab === 'deleted'
                    ? 'There are no deleted bills in the archive.'
                    : activeTab === 'paid'
                    ? 'There are no completed or paid bills to display.'
                    : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO'
                      ? 'You have no bills for verification at this time.'
                  : 'You have no pending bills to process at this time.')}
                </p>
              </div>
            ) : activeTab === 'deleted' ? (
              <table className="table table-bordered table-hover" style={{ width: 'max-content', borderCollapse: 'collapse', textAlign: 'left', minWidth: '100%' }}>
                <thead style={{ backgroundColor: '#fff1f2', borderBottom: '2px solid #fecdd3' }}>
                  <tr>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Sl.No</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Bill Register No</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Deleted Date & Time</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Deleted By / Stage</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Company Name</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Address</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Invoice No</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Invoice Date</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', backgroundColor: '#ffe4e6', fontWeight: '700', fontSize: '0.85rem' }}>Invoice Amount (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Supply Order No & Date</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem' }}>Reason / Notes</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', fontWeight: '700', fontSize: '0.85rem', position: 'sticky', right: 0, backgroundColor: '#fff1f2', zIndex: 1 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {billsWithStats.map((bill, index) => {
                    const parts = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(', ') : [''];
                    const cName = parts[0] || '-';
                    const cAddr = parts.length > 1 ? parts.slice(1).join(', ') : '-';
                    return (
                      <tr key={bill.id || index} style={{ borderBottom: '1px solid #fecdd3', fontSize: '0.9rem', backgroundColor: index % 2 === 0 ? '#fff' : '#fff5f5' }}>
                        <td style={{ padding: '0.75rem' }}>{index + 1}</td>
                        <td style={{ padding: '0.75rem', fontWeight: '700', color: '#9f1239' }}>{bill.billRegisterNo || '-'}</td>
                        <td style={{ padding: '0.75rem', whiteSpace: 'nowrap', fontSize: '0.82rem', color: '#64748b' }}>
                          {bill.deletedAt ? new Date(bill.deletedAt).toLocaleString('en-IN') : '-'}
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.2rem 0.5rem', borderRadius: '0.3rem', fontSize: '0.78rem', fontWeight: '700' }}>
                            {bill.deletedBy || 'User'} ({bill.deletedFromStage || 'Dashboard'})
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', maxWidth: '150px' }}>{cName}</td>
                        <td style={{ padding: '0.75rem', maxWidth: '180px' }}>{cAddr}</td>
                        <td style={{ padding: '0.75rem', fontWeight: '600' }}>{bill.invoiceNo || '-'}</td>
                        <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.invoiceDate || '-'}</td>
                        <td style={{ padding: '0.75rem', fontWeight: '800', color: '#9f1239', backgroundColor: '#ffe4e6' }}>
                          ₹{(parseFloat(bill.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '0.75rem', whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                          {bill.supplyOrderNo || '-'} {bill.supplyOrderDate ? `(${bill.supplyOrderDate})` : ''}
                        </td>
                        <td style={{ padding: '0.75rem', fontSize: '0.82rem', color: '#475569' }}>
                          {bill.deleteReason || 'Deleted from dashboard'}
                        </td>
                        <td style={{ padding: '0.75rem', position: 'sticky', right: 0, backgroundColor: index % 2 === 0 ? '#fff' : '#fff5f5', zIndex: 1 }}>
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'nowrap' }}>
                            <button
                              onClick={() => setViewingDeletedBill(bill)}
                              style={{ padding: '0.3rem 0.6rem', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Open & Inspect Full Bill Details"
                            >
                              <Eye size={13} /> View
                            </button>
                            <button
                              onClick={() => handlePushBackDeletedBill(bill)}
                              style={{ padding: '0.3rem 0.6rem', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Push Back to Billing Entry Dashboard"
                            >
                              ↩️ Push Back
                            </button>
                            <button
                              onClick={() => handleRestoreDeletedBill(bill)}
                              style={{ padding: '0.3rem 0.6rem', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Restore Bill to Active Workflow"
                            >
                              <RefreshCw size={13} /> Restore
                            </button>
                            <button
                              onClick={() => handlePermanentDeleteDeletedBill(bill)}
                              style={{ padding: '0.3rem 0.6rem', backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecdd3', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                              title="Permanently Purge from Archive"
                            >
                              <Trash2 size={13} /> Purge
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="table table-bordered table-hover" style={{ width: 'max-content', borderCollapse: 'collapse', textAlign: 'left', minWidth: '100%' }}>
                <thead style={{ backgroundColor: '#fdf2f8', borderBottom: '2px solid #fbcfe8' }}>
                  <tr>
                    <th style={{ padding: '0.75rem', width: '40px' }}>
                      <input 
                        type="checkbox" 
                        checked={finalFilteredBills.length > 0 && selectedBills.size === finalFilteredBills.length}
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
                    <th style={{ padding: '0.75rem', color: '#1e3a8a', backgroundColor: '#eff6ff', fontWeight: '600', fontSize: '0.85rem' }}>Invoice Amount (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#1e3a8a', backgroundColor: '#eff6ff', fontWeight: '600', fontSize: '0.85rem' }}>Running Total (₹)</th>
                    <th style={{ padding: '0.75rem', color: '#9f1239', backgroundColor: '#fff1f2', fontWeight: '600', fontSize: '0.85rem' }}>No. of Days Pending</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order No</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Supply Order Date</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Sub Head</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Detail Head</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Stock Book Name</th>
                    <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem' }}>Stock Book Page No</th>
                    {assistantType !== 'RC' && (
                      <>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem', borderLeft: '2px solid #34d399' }}>Payment Status (Auto)</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Payment Mode</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Paid Invoice Amount</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Bill Gross Amount</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Paid Date</th>
                        <th style={{ padding: '0.75rem', color: '#047857', fontWeight: '600', fontSize: '0.85rem' }}>Payment Cheque/Token No</th>
                      </>
                    )}
                    {assistantType !== 'JAO' && assistantType !== 'JAO_APPROVER' && (
                      <th style={{ padding: '0.75rem', color: '#831843', fontWeight: '600', fontSize: '0.85rem', position: 'sticky', right: 0, backgroundColor: '#fdf2f8', zIndex: 1 }}>Action</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {billsWithStats.map((bill, index) => {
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
                        ) : (
                          <span style={{ backgroundColor: '#ecfdf5', color: '#065f46', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            📨 {getReceivedFromStatus(bill, assistantType)}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.receivedDate}</td>
                      <td style={{ padding: '0.75rem', maxWidth: '130px' }}>{cName?.length > 25 ? cName.substring(0, 25) + '...' : cName}</td>
                      <td style={{ padding: '0.75rem', maxWidth: '180px' }}>{cAddr}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.invoiceNo}</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.invoiceDate}</td>
                      <td style={{ padding: '0.75rem', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                        ₹{(parseFloat(bill.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '0.75rem', fontWeight: '800', color: '#1e3a8a', backgroundColor: '#eff6ff' }}>
                        ₹{(bill.runningTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '0.75rem', fontWeight: '800', color: '#9f1239', backgroundColor: '#fff1f2' }}>
                        📅 {bill.daysPending}
                      </td>
                      <td style={{ padding: '0.75rem' }}>{bill.supplyOrderNo}</td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.supplyOrderDate}</td>
                      <td style={{ padding: '0.75rem' }}>{getSubHead(bill)}</td>
                      <td style={{ padding: '0.75rem' }}>{getDetailHead(bill)}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.stockBookName}</td>
                      <td style={{ padding: '0.75rem' }}>{bill.stockBookPageNo}</td>
                      
                      {/* Payment Details Columns */}
                      {assistantType !== 'RC' && (
                        <>
                          <td style={{ padding: '0.75rem', borderLeft: '2px solid #a7f3d0' }}>
                            <span style={{ 
                              backgroundColor: (bill.pendingPaid === 'Paid' || bill.status === 'PAID_CLOSED') ? '#dcfce7' : (bill.paymentMode || bill.paidDate || bill.pendingPaid === 'Process') ? '#e0f2fe' : '#fef3c7', 
                              color: (bill.pendingPaid === 'Paid' || bill.status === 'PAID_CLOSED') ? '#15803d' : (bill.paymentMode || bill.paidDate || bill.pendingPaid === 'Process') ? '#0369a1' : '#92400e', 
                              padding: '0.25rem 0.6rem', 
                              borderRadius: '9999px', 
                              fontSize: '0.75rem', 
                              fontWeight: '700', 
                              whiteSpace: 'nowrap' 
                            }}>
                              {bill.pendingPaid || 'Pending'}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem' }}>{bill.paymentMode || '-'}</td>
                          <td style={{ padding: '0.75rem' }}>{ (bill.paidInvoiceAmount !== null && bill.paidInvoiceAmount !== undefined && bill.paidInvoiceAmount !== '') ? bill.paidInvoiceAmount : (bill.amount || '-') }</td>
                          <td style={{ padding: '0.75rem' }}>{ bill.billNetAmount || '-' }</td>
                          <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>{bill.paidDate || '-'}</td>
                          <td style={{ padding: '0.75rem' }}>{bill.paymentChequeTokenNo || '-'}</td>
                        </>
                      )}
                      
                      {assistantType !== 'JAO' && assistantType !== 'JAO_APPROVER' && (
                        <td style={{ padding: '0.75rem', position: 'sticky', right: 0, backgroundColor: '#fff', borderLeft: '1px solid #f3f4f6', zIndex: 1 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                            {assistantType === 'RC' && (
                              <select 
                                value={rowTargetAssistants[bill.id] || 'A1'}
                                onChange={(e) => setRowTargetAssistants(prev => ({ ...prev, [bill.id]: e.target.value }))}
                                style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem', borderRadius: '0.25rem', border: '1.5px solid #4f46e5', backgroundColor: '#f5f3ff', color: '#3730a3', fontWeight: '700', cursor: 'pointer' }}
                              >
                                <option value="A1">Bill Assistant-1 (S1)</option>
                                <option value="A2">Bill Assistant-2 (S2)</option>
                                <option value="A3">Bill CMCHIS-1 (CMCHIS-1)</option>
                              </select>
                            )}
                            {assistantType === 'RC' && (
                              <button 
                                onClick={() => handleStageForward(bill)}
                                style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                              >
                                <ArrowRight size={13} /> Forward to Assistant
                              </button>
                            )}
                            {assistantType !== 'RC' && (
                              <button 
                                onClick={() => openEditModal(bill)}
                                style={{ 
                                  padding: '0.4rem 0.75rem', 
                                  fontSize: '0.8rem', 
                                  backgroundColor: (isBillPaymentLocked(bill) || ['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)) ? '#0284c7' : '#059669', 
                                  color: 'white', 
                                  border: 'none', 
                                  borderRadius: '0.25rem', 
                                  display: 'flex', 
                                  alignItems: 'center', 
                                  gap: '0.25rem', 
                                  cursor: 'pointer', 
                                  whiteSpace: 'nowrap' 
                                }}
                              >
                                {(isBillPaymentLocked(bill) || ['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)) ? (
                                  <><Eye size={13} /> View Details</>
                                ) : (
                                  <><Edit size={13} /> Enter Payment Details</>
                                )}
                              </button>
                            )}
                            {['A1', 'A2', 'A3', 'A4', 'ASST'].includes(assistantType) && isBillPaymentLocked(bill) && (
                              <button 
                                onClick={() => handleStageForward(bill)}
                                style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#1d4ed8', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                              >
                                <ArrowRight size={13} /> Forward to Superintendent
                              </button>
                            )}
                            {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) && (
                              <button 
                                onClick={() => handleStageForward(bill)}
                                style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#1d4ed8', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                              >
                                <ArrowRight size={13} /> Forward to JAO
                              </button>
                            )}
                            <button 
                              onClick={() => handleStageReturn(bill)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#d97706', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                              <ArrowLeft size={13} /> {assistantType === 'RC' ? 'Push Back to Billing' : 'Return'}
                            </button>
                            <button 
                              onClick={() => handleDeleteBill(bill)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        </td>
                      )}

                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      {/* Edit / View Modal */}
      {(editingBill || isBulkEditing) && (() => {
        const isCurrentModalLocked = (() => {
          if (['OS', 'OS_VERIFIER', 'SD', 'DO', 'JAO', 'JAO_APPROVER'].includes(assistantType)) return true;
          if (editingBill) return isBillPaymentLocked(editingBill);
          if (isBulkEditing) {
            const selectedList = bills.filter(b => selectedBills.has(b.id));
            return selectedList.length > 0 && selectedList.some(isBillPaymentLocked);
          }
          return false;
        })();

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.5rem', width: '90%', maxWidth: '500px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h3 style={{ margin: 0, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
                  {isCurrentModalLocked ? (
                    ['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType) ? (
                      <>👔 Superintendent View — Payment Details</>
                    ) : ['JAO', 'JAO_APPROVER'].includes(assistantType) ? (
                      <>⚖️ JAO View — Payment Details</>
                    ) : (
                      <>🔒 Payment Details (Locked)</>
                    )
                  ) : (
                    isBulkEditing ? `📝 Enter Payment Details (${selectedBills.size} Bills)` : '📝 Enter Payment Details (First Time Entry)'
                  )}
                </h3>
                <button onClick={() => { setEditingBill(null); setIsBulkEditing(false); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                  <X size={20} />
                </button>
              </div>

              {/* Status Notice Banner */}
              {isCurrentModalLocked ? (
                <div style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '1.5px solid #86efac', padding: '0.65rem 0.9rem', borderRadius: '0.375rem', fontSize: '0.85rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Lock size={16} />
                  <span>
                    {['OS', 'OS_VERIFIER', 'SD', 'DO'].includes(assistantType)
                      ? 'Superintendent View: Payment details recorded by Assistant are Read-Only.'
                      : ['JAO', 'JAO_APPROVER'].includes(assistantType)
                      ? 'JAO View: Payment details are Read-Only.'
                      : 'Payment details are locked. Once submitted, details cannot be modified.'}
                  </span>
                </div>
              ) : (
                <div style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '1.5px solid #93c5fd', padding: '0.65rem 0.9rem', borderRadius: '0.375rem', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Edit size={16} />
                  <span>First Time Entry: Enter payment details once. After saving, details will be permanently locked.</span>
                </div>
              )}
              
              {saveSuccessMsg && (
                <div style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '1.5px solid #86efac', padding: '0.65rem 0.9rem', borderRadius: '0.375rem', fontSize: '0.88rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>{saveSuccessMsg}</span>
                </div>
              )}
              
              {modalError && (
                <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: '0.375rem', fontSize: '0.85rem', fontWeight: '600', marginBottom: '1rem', border: '1.5px solid #fca5a5', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>⚠️</span> {modalError}
                </div>
              )}
              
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
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                    Payment Mode {!isCurrentModalLocked && <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>}
                  </label>
                  <select 
                    disabled={isCurrentModalLocked}
                    value={editForm.paymentMode} 
                    onChange={(e) => setEditForm({...editForm, paymentMode: e.target.value})}
                    style={{ 
                      width: '100%', 
                      padding: '0.5rem', 
                      borderRadius: '0.25rem', 
                      border: '1px solid #cbd5e1', 
                      backgroundColor: isCurrentModalLocked ? '#f1f5f9' : 'white',
                      cursor: isCurrentModalLocked ? 'not-allowed' : 'pointer',
                      color: isCurrentModalLocked ? '#334155' : 'inherit',
                      fontWeight: isCurrentModalLocked ? '600' : 'normal'
                    }}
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

                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                    Bill Gross Amount {!isCurrentModalLocked && <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>}
                  </label>
                  <input 
                    type="number" 
                    step="0.01"
                    disabled={isCurrentModalLocked}
                    readOnly={isCurrentModalLocked}
                    value={editForm.billNetAmount ?? ''} 
                    onChange={(e) => setEditForm({...editForm, billNetAmount: e.target.value, paidInvoiceAmount: e.target.value})}
                    placeholder="Enter Bill Gross Amount"
                    style={{ 
                      width: '100%', 
                      padding: '0.5rem', 
                      borderRadius: '0.25rem', 
                      border: '1px solid #cbd5e1', 
                      backgroundColor: isCurrentModalLocked ? '#f1f5f9' : 'white', 
                      color: isCurrentModalLocked ? '#334155' : 'inherit', 
                      fontWeight: '600', 
                      cursor: isCurrentModalLocked ? 'not-allowed' : 'text' 
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                    Paid Date {!isCurrentModalLocked && <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>}
                  </label>
                  <input 
                    type="date" 
                    disabled={isCurrentModalLocked}
                    readOnly={isCurrentModalLocked}
                    value={editForm.paidDate} 
                    onChange={(e) => setEditForm({...editForm, paidDate: e.target.value})}
                    style={{ 
                      width: '100%', 
                      padding: '0.5rem', 
                      borderRadius: '0.25rem', 
                      border: '1px solid #cbd5e1', 
                      backgroundColor: isCurrentModalLocked ? '#f1f5f9' : 'white',
                      cursor: isCurrentModalLocked ? 'not-allowed' : 'text',
                      color: isCurrentModalLocked ? '#334155' : 'inherit',
                      fontWeight: isCurrentModalLocked ? '600' : 'normal'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500', color: '#475569' }}>
                    Payment Cheque / Token No {!isCurrentModalLocked && <span style={{ color: '#dc2626', fontWeight: 'bold' }}>*</span>}
                  </label>
                  <input 
                    type="text" 
                    disabled={isCurrentModalLocked}
                    readOnly={isCurrentModalLocked}
                    value={editForm.paymentChequeTokenNo} 
                    onChange={(e) => setEditForm({...editForm, paymentChequeTokenNo: e.target.value})}
                    placeholder={isCurrentModalLocked ? '-' : 'Enter Cheque / Token No'}
                    style={{ 
                      width: '100%', 
                      padding: '0.5rem', 
                      borderRadius: '0.25rem', 
                      border: '1px solid #cbd5e1', 
                      backgroundColor: isCurrentModalLocked ? '#f1f5f9' : 'white',
                      cursor: isCurrentModalLocked ? 'not-allowed' : 'text',
                      color: isCurrentModalLocked ? '#334155' : 'inherit',
                      fontWeight: isCurrentModalLocked ? '600' : 'normal'
                    }}
                  />
                </div>
                
                <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ border: '1px solid #f97316', padding: '0.75rem', borderRadius: '0.5rem', display: 'flex', gap: '0.65rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', backgroundColor: '#fff7ed' }}>
                    {!isCurrentModalLocked && (
                      <button 
                        type="submit" 
                        style={{ flex: 1, padding: '0.6rem 0.85rem', border: 'none', borderRadius: '0.25rem', background: '#059669', color: 'white', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontSize: '0.88rem' }}
                      >
                        <Check size={16} /> {isBulkEditing ? `Save & Lock (${selectedBills.size})` : 'Save & Lock'}
                      </button>
                    )}

                    {['A1', 'A2', 'A3', 'A4', 'ASST'].includes(assistantType) && (
                      <button 
                        type="button" 
                        onClick={handleSaveAndForward}
                        style={{ 
                          flex: 1, 
                          padding: '0.6rem 0.85rem', 
                          border: 'none', 
                          borderRadius: '0.25rem', 
                          background: '#1d4ed8', 
                          color: 'white', 
                          cursor: 'pointer', 
                          fontWeight: '700', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center', 
                          gap: '0.35rem', 
                          fontSize: '0.88rem',
                          boxShadow: '0 2px 4px rgba(29, 78, 216, 0.25)'
                        }}
                      >
                        <ArrowRight size={16} /> Forwarded to Superintendent
                      </button>
                    )}

                    <button 
                      type="button" 
                      onClick={() => { setEditingBill(null); setIsBulkEditing(false); setModalError(''); }} 
                      style={{ padding: '0.6rem 1rem', border: '1px solid #cbd5e1', borderRadius: '0.25rem', background: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem', color: '#334155' }}
                    >
                      {isCurrentModalLocked ? 'Close View' : 'Cancel'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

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

      {/* Viewing Deleted Bill Details Modal */}
      {viewingDeletedBill && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.6rem', width: '90%', maxWidth: '750px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1.5px solid #fecdd3', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ backgroundColor: '#fee2e2', color: '#e11d48', padding: '0.4rem', borderRadius: '0.35rem' }}>
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, color: '#9f1239', fontSize: '1.2rem', fontWeight: '800' }}>
                    Deleted Bill Details / நீக்கப்பட்ட பில் விவரம்
                  </h3>
                  <span style={{ fontSize: '0.82rem', color: '#be123c', fontWeight: '600' }}>
                    Reg No: {viewingDeletedBill.billRegisterNo || '-'}
                  </span>
                </div>
              </div>
              <button onClick={() => setViewingDeletedBill(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>BILL REGISTER NO</label>
                <div style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.95rem' }}>{viewingDeletedBill.billRegisterNo || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>RECEIVED DATE</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.receivedDate || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>COMPANY NAME & ADDRESS</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.companyNameAndAddress || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>INVOICE NO & DATE</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.invoiceNo || '-'} ({viewingDeletedBill.invoiceDate || '-'})</div>
              </div>
              <div style={{ backgroundColor: '#fff1f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1.5px solid #fecdd3' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#be123c', display: 'block' }}>BILL AMOUNT</label>
                <div style={{ fontWeight: '800', color: '#9f1239', fontSize: '1.1rem' }}>
                  ₹{parseFloat(viewingDeletedBill.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>SUPPLY ORDER NO & DATE</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.supplyOrderNo || '-'} ({viewingDeletedBill.supplyOrderDate || '-'})</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>SUPPLY TO / DETAIL HEAD</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{getDetailHead(viewingDeletedBill)}</div>
              </div>
              <div style={{ backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fca5a5' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#b91c1c', display: 'block' }}>DELETED DATE & TIME</label>
                <div style={{ fontWeight: '600', color: '#991b1b' }}>{viewingDeletedBill.deletedAt ? new Date(viewingDeletedBill.deletedAt).toLocaleString('en-IN') : '-'}</div>
              </div>
              <div style={{ backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fca5a5' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#b91c1c', display: 'block' }}>DELETED BY / FROM STAGE</label>
                <div style={{ fontWeight: '600', color: '#991b1b' }}>{viewingDeletedBill.deletedBy || '-'} ({viewingDeletedBill.deletedFromStage || '-'})</div>
              </div>
              {viewingDeletedBill.deleteReason && (
                <div style={{ backgroundColor: '#fff7ed', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fdba74', gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#c2410c', display: 'block' }}>DELETE REASON</label>
                  <div style={{ fontWeight: '600', color: '#9a3412' }}>{viewingDeletedBill.deleteReason}</div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
              {viewingDeletedBill.attachedInvoiceName && (
                <a
                  href={`${API_BASE_URL}/api/deleted-bills/download/${viewingDeletedBill.id}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem', borderRadius: '0.35rem', backgroundColor: '#3b82f6', color: 'white', textDecoration: 'none', fontWeight: '600', fontSize: '0.85rem' }}
                >
                  <FileText size={15} /> Download Invoice
                </a>
              )}
              {viewingDeletedBill.attachedSupplyOrderName && (
                <a
                  href={`${API_BASE_URL}/api/deleted-bills/download-supply-order/${viewingDeletedBill.id}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem', borderRadius: '0.35rem', backgroundColor: '#8b5cf6', color: 'white', textDecoration: 'none', fontWeight: '600', fontSize: '0.85rem' }}
                >
                  <FileText size={15} /> Download Supply Order
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  const b = viewingDeletedBill;
                  setViewingDeletedBill(null);
                  handlePushBackDeletedBill(b);
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#2563eb', color: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
                title="Push Back directly to Billing Entry Dashboard"
              >
                ↩️ Push Back to Billing Entry
              </button>
              <button
                type="button"
                onClick={() => {
                  const b = viewingDeletedBill;
                  setViewingDeletedBill(null);
                  handleRestoreDeletedBill(b);
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#059669', color: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
              >
                <RefreshCw size={15} /> Restore Bill to Active
              </button>
              <button
                type="button"
                onClick={() => {
                  const b = viewingDeletedBill;
                  setViewingDeletedBill(null);
                  handlePermanentDeleteDeletedBill(b);
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#dc2626', color: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
              >
                <Trash2 size={15} /> Permanently Purge
              </button>
              <button
                type="button"
                onClick={() => setViewingDeletedBill(null)}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.35rem', border: '1px solid #cbd5e1', backgroundColor: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem', color: '#334155' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Select Destination Dashboard Modal */}
      {destinationModal.isOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          backdropFilter: 'blur(3px)',
          padding: '1rem'
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '0.75rem',
            padding: '1.75rem',
            maxWidth: '520px',
            width: '100%',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
            border: destinationModal.actionType === 'PUSHBACK' ? '2px solid #f59e0b' : '2px solid #3b82f6',
            animation: 'fadeIn 0.2s ease-out'
          }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.5rem' }}>
                  {destinationModal.actionType === 'PUSHBACK' ? '↩️' : '🚀'}
                </span>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: destinationModal.actionType === 'PUSHBACK' ? '#b45309' : '#1e40af' }}>
                  {destinationModal.actionType === 'PUSHBACK' ? 'Pushback to Select Dashboard' : 'Forward to Select Dashboard'}
                </h3>
              </div>
              <button 
                onClick={() => setDestinationModal({ isOpen: false, actionType: 'FORWARD', billsToMove: [], selectedTargetStage: 'A1', reason: '' })}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.2rem', padding: '0.2rem' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Selected Bills Count Notice */}
            <div style={{
              backgroundColor: destinationModal.actionType === 'PUSHBACK' ? '#fffbeb' : '#eff6ff',
              border: destinationModal.actionType === 'PUSHBACK' ? '1px solid #fde68a' : '1px solid #bfdbfe',
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              marginBottom: '1.25rem',
              fontSize: '0.9rem',
              color: destinationModal.actionType === 'PUSHBACK' ? '#92400e' : '#1e40af',
              fontWeight: '700'
            }}>
              Selected Bills: {destinationModal.billsToMove.length} bill(s)
            </div>

            {/* Destination Selector List */}
            <label style={{ display: 'block', fontWeight: '700', fontSize: '0.88rem', color: '#334155', marginBottom: '0.6rem' }}>
              Select Target Destination Dashboard / Stage:
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem', maxHeight: '240px', overflowY: 'auto' }}>
              {[
                { id: 'BILLING_ENTRY', label: 'Billing Entry (புதிய பில் பதிவு)', icon: '📝', desc: 'Initial bill entry & registration stage' },
                { id: 'RC', label: 'Record Clerk (RC Section)', icon: '📄', desc: 'Record Clerk section & inward distribution' },
                { id: 'A1', label: 'Bill Assistant-1 (Assistant-1 / S1)', icon: '👨‍💼', desc: 'Standard & government purchase bills' },
                { id: 'A2', label: 'Bill Assistant-2 (Assistant-2 / S2)', icon: '👨‍💼', desc: 'Special & dietary purchase bills' },
                { id: 'A3', label: 'Bill CMCHIS-1 (CMCHIS Section)', icon: '👨‍💼', desc: 'CMCHIS trust & insurance bills' },
                { id: 'OS', label: 'Office Superintendent (OS)', icon: '📋', desc: 'Superintendent verification & audit sanction stage' }
              ].map(dest => (
                <label 
                  key={dest.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.45rem',
                    border: destinationModal.selectedTargetStage === dest.id 
                      ? (destinationModal.actionType === 'PUSHBACK' ? '2px solid #d97706' : '2px solid #2563eb')
                      : '1px solid #e2e8f0',
                    backgroundColor: destinationModal.selectedTargetStage === dest.id 
                      ? (destinationModal.actionType === 'PUSHBACK' ? '#fff7ed' : '#eff6ff')
                      : '#f8fafc',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <input 
                    type="radio" 
                    name="destinationStage" 
                    value={dest.id} 
                    checked={destinationModal.selectedTargetStage === dest.id}
                    onChange={() => setDestinationModal(prev => ({ ...prev, selectedTargetStage: dest.id }))}
                    style={{ cursor: 'pointer', accentColor: destinationModal.actionType === 'PUSHBACK' ? '#d97706' : '#2563eb' }}
                  />
                  <span style={{ fontSize: '1.2rem' }}>{dest.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '700', fontSize: '0.88rem', color: '#1e293b' }}>{dest.label}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{dest.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {/* Optional Reason / Remarks Input */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontWeight: '700', fontSize: '0.85rem', color: '#334155', marginBottom: '0.4rem' }}>
                {destinationModal.actionType === 'PUSHBACK' ? 'Reason for Pushback (Optional):' : 'Forward Remarks (Optional):'}
              </label>
              <input 
                type="text"
                value={destinationModal.reason}
                onChange={(e) => setDestinationModal(prev => ({ ...prev, reason: e.target.value }))}
                placeholder={destinationModal.actionType === 'PUSHBACK' ? 'e.g. Returned for correction / re-verification' : 'e.g. Forwarded for processing'}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.4rem',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.88rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setDestinationModal({ isOpen: false, actionType: 'FORWARD', billsToMove: [], selectedTargetStage: 'A1', reason: '' })}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '0.4rem',
                  border: '1px solid #cbd5e1',
                  backgroundColor: 'white',
                  color: '#475569',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '0.88rem'
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDestinationMove}
                style={{
                  padding: '0.55rem 1.25rem',
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: destinationModal.actionType === 'PUSHBACK' ? '#d97706' : '#2563eb',
                  color: 'white',
                  fontWeight: '700',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <Check size={16} />
                {destinationModal.actionType === 'PUSHBACK' ? `Pushback (${destinationModal.billsToMove.length})` : `Forward (${destinationModal.billsToMove.length})`}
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

      {/* Live Pipeline Report Modal */}
      <LiveReportModal
        isOpen={showLiveReportModal}
        onClose={() => setShowLiveReportModal(false)}
        roleTitle={
          assistantType === 'JAO' || assistantType === 'JAO_APPROVER'
            ? 'JAO (APPROVER) LEVEL'
            : (assistantType === 'OS' || assistantType === 'OS_VERIFIER' || assistantType === 'SD' || assistantType === 'DO')
            ? 'OS / SUPERINTENDENT LEVEL'
            : `${assistantType} LEVEL`
        }
      />
    </div>
  );
};

export default AssistantDashboard;
