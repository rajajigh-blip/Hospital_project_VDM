import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useParams } from 'react-router-dom';
import {
  FileEdit, BarChart3, Database, BookOpen, User, Briefcase,
  Building2, BedDouble, Save, RotateCcw, CheckCircle, AlertTriangle,
  Copy, QrCode, FileDown, FileSpreadsheet, Search, ExternalLink, RefreshCw
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import tnLogo from '../../asserts/tn_logo.jpg';

const DEPARTMENTS_LIST = [
  'Administration',
  'Accounts',
  'Accounts / Billing',
  'Stores',
  'Stores / Central Store',
  'CMCHIS',
  'Laboratory',
  'Pharmacy',
  'Nursing',
  'Medical Records (MRD)',
  'Casualty / Emergency',
  'Operation Theatre (OT)',
  'Radiology / X-Ray',
  'Blood Bank',
  'OPD / IPD',
  'Dental',
  'Ophthalmology',
  'Physiotherapy',
  'Sanitation / Housekeeping',
  'Dietary / Kitchen'
];

const WARDS_LIST = [
  'M1 Ward',
  'M2 Ward',
  'F1 Ward',
  'F2 Ward',
  'Labour Ward',
  'Male Medical Ward - 1',
  'Male Medical Ward - 2',
  'Female Medical Ward - 1',
  'Female Medical Ward - 2',
  'Male Surgical Ward',
  'Female Surgical Ward',
  'Maternity / Labour Ward',
  'Post-Natal Ward',
  'Paediatric Ward',
  'SNCU / NICU',
  'ICU / Emergency Ward',
  'Orthopaedic Ward',
  'Isolation / Fever Ward',
  'Dialysis Unit',
  'De-addiction Ward'
];

const DESIGNATIONS_LIST = [
  'Medical Officer',
  'Chief Pharmacist',
  'Pharmacist',
  'Nursing Superintendent',
  'Nursing Officer',
  'Staff Nurse',
  'Office Superintendent',
  'Junior Administrative Officer (JAO)',
  'Store Keeper',
  'Accountant',
  'Assistant',
  'Junior Assistant',
  'Lab Technician',
  'Radiographer',
  'Record Clerk',
  'Hospital Worker',
  'Other'
];

const LOCAL_MIRROR_KEY = 'ghvdm_rr_register_receiving_entries_v1';

const formatDateDMY = (val) => {
  if (!val) return '—';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.substring(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return s;
};

const RegisterInventoryInputPage = () => {
  const [searchParams] = useSearchParams();
  const { deptSlug } = useParams();

  // Only 3 Tabs: INPUT | REPORTS | DB_FILE
  const [activeTab, setActiveTab] = useState('INPUT');

  // Pre-fill from Department / Ward Link or QR Code URL params
  const urlTypeParam = (searchParams.get('type') || '').toUpperCase();
  const urlDeptParam = searchParams.get('dept') || (deptSlug ? decodeURIComponent(deptSlug).replace(/-/g, ' ') : '');

  const [recordType, setRecordType] = useState(urlTypeParam === 'WARD' ? 'WARD' : 'DEPARTMENT');
  const [employeeName, setEmployeeName] = useState('');
  const [designation, setDesignation] = useState('');
  const [departmentOrWard, setDepartmentOrWard] = useState(urlDeptParam || '');
  const [registerName, setRegisterName] = useState('');
  const [totalPages, setTotalPages] = useState('');
  const [inlineSearch, setInlineSearch] = useState('');

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ type: '', text: '' });
  const [copiedKey, setCopiedKey] = useState('');

  // Report Filters
  const [reportTypeFilter, setReportTypeFilter] = useState('ALL');
  const [reportDeptFilter, setReportDeptFilter] = useState('ALL');
  const [reportSearch, setReportSearch] = useState('');

  // QR / Department Link Generator state
  const [qrLinkType, setQrLinkType] = useState('DEPARTMENT');
  const [qrSelectedDept, setQrSelectedDept] = useState('');

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast({ type: '', text: '' }), 4200);
  };

  const fetchMasterRecords = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/record-room-inventory');
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.records)) {
          setRecords(data.records);
          localStorage.setItem(LOCAL_MIRROR_KEY, JSON.stringify(data.records));
          return;
        }
      }
    } catch {
      // Fallback to local mirror if offline
    } finally {
      setLoading(false);
    }
    try {
      const local = JSON.parse(localStorage.getItem(LOCAL_MIRROR_KEY) || '[]');
      if (Array.isArray(local)) setRecords(local);
    } catch {}
  };

  useEffect(() => {
    fetchMasterRecords();
  }, []);

  // Sync URL params if changed
  useEffect(() => {
    if (urlTypeParam === 'WARD') setRecordType('WARD');
    else if (urlTypeParam === 'DEPARTMENT') setRecordType('DEPARTMENT');
    if (urlDeptParam) setDepartmentOrWard(urlDeptParam);
  }, [urlTypeParam, urlDeptParam]);

  const currentDropdownOptions = recordType === 'WARD' ? WARDS_LIST : DEPARTMENTS_LIST;

  const baseOrigin = typeof window !== 'undefined' && window.location.origin.includes('ghvdm.org')
    ? 'https://www.ghvdm.org'
    : (typeof window !== 'undefined' ? window.location.origin : 'https://www.ghvdm.org');

  const activeQrUrl = useMemo(() => {
    if (qrSelectedDept) {
      return `${baseOrigin}/register-input?type=${qrLinkType}&dept=${encodeURIComponent(qrSelectedDept)}`;
    }
    return `${baseOrigin}/register-input`;
  }, [baseOrigin, qrLinkType, qrSelectedDept]);

  const qrImageSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=${encodeURIComponent(activeQrUrl)}`;

  const handleCopyLink = (text, key) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const handleClear = () => {
    setEmployeeName('');
    setDesignation('');
    if (!urlDeptParam) setDepartmentOrWard('');
    setRegisterName('');
    setTotalPages('');
  };

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!employeeName.trim()) {
      showToast('error', 'பணியாளர் பெயர் (Employee Name) உள்ளிடவும்.');
      return;
    }
    if (!designation.trim()) {
      showToast('error', 'பதவி (Designation) தேர்ந்தெடுக்கவும்.');
      return;
    }
    if (!departmentOrWard.trim()) {
      showToast('error', 'பிரிவு / வார்டு (Department / Ward) தேர்ந்தெடுக்கவும்.');
      return;
    }
    if (!registerName.trim()) {
      showToast('error', 'பதிவேட்டின் பெயர் (Register Name) உள்ளிடவும்.');
      return;
    }
    const parsedPages = parseInt(String(totalPages || '').trim(), 10);
    if (!/^\d+$/.test(String(totalPages || '').trim()) || isNaN(parsedPages) || parsedPages < 1) {
      showToast('error', 'பதிவேட்டின் மொத்த பக்கங்கள் (Total Pages) குறைந்தபட்சம் 1 முழு எண்ணாக உள்ளிடவும்.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        recordType,
        employeeName: employeeName.trim(),
        submittedBy: employeeName.trim(),
        designation: designation.trim(),
        departmentOrWard: departmentOrWard.trim(),
        department: departmentOrWard.trim(),
        registerName: registerName.trim(),
        totalPages: parsedPages,
        receivedDate: new Date().toISOString().slice(0, 10),
        retentionPeriod: '5 Years',
        source: 'REGISTER_INPUT'
      };

      const res = await fetch('/api/record-room-inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        const savedRec = data.record || { id: Date.now(), refNo: `RR/${new Date().getFullYear()}/${String(records.length + 1).padStart(4, '0')}`, ...payload };
        const updated = [...records, savedRec];
        setRecords(updated);
        localStorage.setItem(LOCAL_MIRROR_KEY, JSON.stringify(updated));
        showToast('success', `வெற்றிகரமாக Master Database-ல் சேமிக்கப்பட்டது! (${savedRec.refNo} • ${parsedPages} Pages)`);
        handleClear();
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast('error', errData.error || 'Master Database-ல் சேமிப்பதில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.');
      }
    } catch {
      showToast('error', 'இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.');
    } finally {
      setSaving(false);
    }
  };

  // Inline List / Report Filter (Below Input Form)
  const filteredInlineRecords = useMemo(() => {
    const q = inlineSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const hay = `${r.refNo} ${r.employeeName || r.submittedBy} ${r.designation} ${r.departmentOrWard || r.department} ${r.registerName} ${r.totalPages || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [records, inlineSearch]);

  // Filtered Reports
  const filteredReports = useMemo(() => {
    return records.filter((r) => {
      if (reportTypeFilter !== 'ALL' && (r.recordType || 'DEPARTMENT') !== reportTypeFilter) return false;
      if (reportDeptFilter !== 'ALL' && (r.departmentOrWard || r.department) !== reportDeptFilter) return false;
      if (reportSearch.trim()) {
        const q = reportSearch.trim().toLowerCase();
        const hay = `${r.refNo} ${r.employeeName || r.submittedBy} ${r.designation} ${r.departmentOrWard || r.department} ${r.registerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, reportTypeFilter, reportDeptFilter, reportSearch]);

  const distinctSavedDepts = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.departmentOrWard || r.department).filter(Boolean))).sort();
  }, [records]);

  // Exports
  const handleDownloadExcel = (sourceList = null) => {
    const list = Array.isArray(sourceList) ? sourceList : filteredReports;
    if (list.length === 0) {
      showToast('error', 'பதிவிறக்கம் செய்ய எந்தப் பதிவும் இல்லை.');
      return;
    }
    const rows = list.map((r, i) => ({
      'S.No': i + 1,
      'Employee Name': r.employeeName || r.submittedBy || '',
      'Designation': r.designation || '',
      'Department / Ward': r.departmentOrWard || r.department || '',
      'Register Name': r.registerName || '',
      'Total Pages': Number(r.totalPages) || 0,
      'Ref. No.': r.refNo || '',
      'Record Type': r.recordType === 'WARD' ? 'Ward-wise' : 'Department-wise',
      'Date': formatDateDMY(r.receivedDate || r.createdAt)
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Register_Inventory');
    XLSX.writeFile(wb, `GHVDM_Register_Inventory_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleDownloadPDF = (sourceList = null) => {
    const list = Array.isArray(sourceList) ? sourceList : filteredReports;
    if (list.length === 0) {
      showToast('error', 'பதிவிறக்கம் செய்ய எந்தப் பதிவும் இல்லை.');
      return;
    }
    const doc = new jsPDF('l', 'mm', 'a4');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 148.5, 13, { align: 'center' });
    doc.setFontSize(11);
    doc.text('Register Inventory - Master Database Report', 148.5, 19, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Generated Date: ${formatDateDMY(new Date().toISOString().slice(0, 10))} | Total Entries: ${list.length}`, 148.5, 24.5, { align: 'center' });

    autoTable(doc, {
      startY: 28,
      head: [['S.No', 'Employee Name', 'Designation', 'Department / Ward', 'Register Name', 'Total Pages', 'Ref. No.', 'Date']],
      body: list.map((r, i) => [
        i + 1,
        r.employeeName || r.submittedBy || '',
        r.designation || '',
        r.departmentOrWard || r.department || '',
        r.registerName || '',
        Number(r.totalPages) || 0,
        r.refNo || '',
        formatDateDMY(r.receivedDate || r.createdAt)
      ]),
      styles: { fontSize: 8.5, cellPadding: 2, textColor: [0, 0, 0] },
      headStyles: { fillColor: [11, 28, 54], textColor: [255, 255, 255], fontStyle: 'bold' }
    });
    doc.save(`GHVDM_Register_Inventory_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleDownloadSqlBackup = () => {
    window.open('/api/record-room-inventory?format=sql', '_blank');
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), total: records.length, records }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GHVDM_Record_Room_Master_DB_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inputStyle = {
    width: '100%',
    padding: '0.62rem 0.85rem',
    borderRadius: '0.5rem',
    border: '1.5px solid #cbd5e1',
    fontSize: '0.95rem',
    fontWeight: 600,
    color: '#0f172a',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box',
    outline: 'none'
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#f1f5f9', fontFamily: "'Segoe UI', Roboto, Arial, sans-serif" }}>
      {/* TOP HEADER BAR (Matches Screenshot) */}
      <header
        style={{
          background: 'linear-gradient(90deg, #071b44 0%, #0d2b6b 100%)',
          color: '#ffffff',
          padding: '0.7rem 1.35rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          borderBottom: '3px solid #facc15'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <img
            src={tnLogo}
            alt="TN Govt Emblem"
            style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #facc15', backgroundColor: '#ffffff' }}
          />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 900, letterSpacing: '0.01em' }}>
              Government Hospital, Virudhachalam
            </h1>
            <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#e2e8f0' }}>
              அரசு மருத்துவமனை, விருத்தாசலம்
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <div style={{ backgroundColor: '#facc15', color: '#0b1c36', fontWeight: 900, fontSize: '1.15rem', padding: '0.32rem 1.25rem', borderRadius: '0.6rem', boxShadow: '0 3px 10px rgba(0,0,0,0.25)' }}>
            Register Inventory – Input
          </div>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#fef08a', marginTop: '0.2rem' }}>
            பதிவேட்டு விவரப் பதிவு (உள்ளீடு)
          </div>
        </div>
      </header>

      {/* BODY: LEFT SIDEBAR (ONLY 3 ITEMS + QR CARD) + MAIN CONTENT */}
      <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap' }}>
        <aside
          style={{
            width: '245px',
            minWidth: '245px',
            backgroundColor: '#071b44',
            color: '#ffffff',
            padding: '1.1rem 0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            boxSizing: 'border-box'
          }}
        >
          {/* ONLY 3 MENU ITEMS */}
          <button
            type="button"
            onClick={() => setActiveTab('INPUT')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.7rem',
              width: '100%',
              textAlign: 'left',
              padding: '0.8rem 0.9rem',
              borderRadius: '0.65rem',
              border: 'none',
              cursor: 'pointer',
              background: activeTab === 'INPUT' ? 'linear-gradient(90deg, #0284c7 0%, #2563eb 100%)' : 'rgba(255,255,255,0.05)',
              color: '#ffffff',
              fontWeight: 800,
              boxShadow: activeTab === 'INPUT' ? '0 4px 12px rgba(2,132,199,0.4)' : 'none'
            }}
          >
            <FileEdit size={22} style={{ minWidth: '22px' }} />
            <div>
              <div style={{ fontSize: '0.92rem', lineHeight: 1.2 }}>Register Inventory Input</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>பதிவேடு விவரப் பதிவு</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('REPORTS'); fetchMasterRecords(); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.7rem',
              width: '100%',
              textAlign: 'left',
              padding: '0.8rem 0.9rem',
              borderRadius: '0.65rem',
              border: 'none',
              cursor: 'pointer',
              background: activeTab === 'REPORTS' ? 'linear-gradient(90deg, #0284c7 0%, #2563eb 100%)' : 'rgba(255,255,255,0.05)',
              color: '#ffffff',
              fontWeight: 800
            }}
          >
            <BarChart3 size={22} style={{ minWidth: '22px' }} />
            <div>
              <div style={{ fontSize: '0.92rem', lineHeight: 1.2 }}>Reports</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>அறிக்கைகள் ({records.length})</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('DB_FILE')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.7rem',
              width: '100%',
              textAlign: 'left',
              padding: '0.8rem 0.9rem',
              borderRadius: '0.65rem',
              border: 'none',
              cursor: 'pointer',
              background: activeTab === 'DB_FILE' ? 'linear-gradient(90deg, #0284c7 0%, #2563eb 100%)' : 'rgba(255,255,255,0.05)',
              color: '#ffffff',
              fontWeight: 800
            }}
          >
            <Database size={22} style={{ minWidth: '22px' }} />
            <div>
              <div style={{ fontSize: '0.92rem', lineHeight: 1.2 }}>DB File (Backup)</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>தரவுத்தள கோப்பு</div>
            </div>
          </button>

          {/* SCAN & OPEN QR CODE CARD */}
          <div
            style={{
              marginTop: 'auto',
              backgroundColor: '#ffffff',
              borderRadius: '0.85rem',
              padding: '0.9rem 0.75rem',
              textAlign: 'center',
              color: '#0f172a',
              boxShadow: '0 6px 18px rgba(0,0,0,0.25)'
            }}
          >
            <div style={{ fontSize: '1rem', fontWeight: 900, color: '#b91c1c', marginBottom: '0.45rem' }}>
              Scan &amp; Open
            </div>
            <img
              src={qrImageSrc}
              alt="Scan QR Code to open Register Inventory Input"
              style={{ width: '148px', height: '148px', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}
            />
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1e293b', marginTop: '0.45rem' }}>
              Or Open Link
            </div>
            <button
              type="button"
              onClick={() => handleCopyLink(activeQrUrl, 'sidebar')}
              style={{
                marginTop: '0.3rem',
                width: '100%',
                padding: '0.35rem 0.5rem',
                borderRadius: '0.4rem',
                border: '1px solid #bfdbfe',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontWeight: 800,
                fontSize: '0.76rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.3rem',
                wordBreak: 'break-all'
              }}
              title="Click to copy link"
            >
              <Copy size={12} />
              <span>{copiedKey === 'sidebar' ? 'Copied!' : (qrSelectedDept ? `.../${qrSelectedDept}` : 'ghvdm.org/register-input')}</span>
            </button>
          </div>
        </aside>

        {/* RIGHT MAIN CONTENT */}
        <main style={{ flex: 1, padding: '1.15rem 1.35rem', minWidth: '300px', boxSizing: 'border-box' }}>
          {toast.text && (
            <div
              style={{
                marginBottom: '0.9rem',
                padding: '0.7rem 1rem',
                borderRadius: '0.55rem',
                fontWeight: 800,
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: toast.type === 'success' ? '#dcfce7' : '#fee2e2',
                color: toast.type === 'success' ? '#14532d' : '#991b1b',
                border: `1.5px solid ${toast.type === 'success' ? '#22c55e' : '#ef4444'}`
              }}
            >
              {toast.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
              <span>{toast.text}</span>
            </div>
          )}

          {/* TAB 1: REGISTER INVENTORY – INPUT FORM */}
          {activeTab === 'INPUT' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <section
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '0.95rem',
                  border: '2px solid #93c5fd',
                  overflow: 'hidden',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)'
                }}
              >
                <div style={{ padding: '0.95rem 1.25rem', borderBottom: '1.5px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.85rem', background: 'linear-gradient(90deg, #f8fafc 0%, #eff6ff 100%)' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '0.7rem', backgroundColor: '#1e3a8a', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <BookOpen size={25} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, color: '#071b44' }}>
                      Register Inventory – Input Form
                    </h2>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#1e3a8a' }}>
                      பதிவேட்டு விவரப் பதிவு படிவம்
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSave} style={{ padding: '1.25rem' }}>
                  {/* Record Type Selector (Department-wise | Ward-wise) */}
                  <div
                    style={{
                      backgroundColor: '#f5f3ff',
                      border: '1.5px solid #ddd6fe',
                      borderRadius: '0.8rem',
                      padding: '0.8rem 1rem',
                      marginBottom: '1.15rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ fontWeight: 900, color: '#071b44', fontSize: '0.95rem', minWidth: '130px' }}>
                      Record Type /<br />பதிவு வகை <span style={{ color: '#dc2626' }}>*</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => { setRecordType('DEPARTMENT'); setDepartmentOrWard(''); }}
                      style={{
                        flex: 1,
                        minWidth: '200px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.65rem 1rem',
                        borderRadius: '0.7rem',
                        border: recordType === 'DEPARTMENT' ? '2px solid #7c3aed' : '1.5px solid #cbd5e1',
                        backgroundColor: recordType === 'DEPARTMENT' ? '#ede9fe' : '#ffffff',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <span style={{ width: '20px', height: '20px', borderRadius: '50%', border: `2px solid ${recordType === 'DEPARTMENT' ? '#2563eb' : '#64748b'}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {recordType === 'DEPARTMENT' && <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#2563eb' }} />}
                      </span>
                      <Building2 size={24} style={{ color: '#6d28d9' }} />
                      <div>
                        <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#0f172a' }}>Department-wise</div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#4c1d95' }}>பிரிவு வாரியாக</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setRecordType('WARD'); setDepartmentOrWard(''); }}
                      style={{
                        flex: 1,
                        minWidth: '200px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.65rem 1rem',
                        borderRadius: '0.7rem',
                        border: recordType === 'WARD' ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                        backgroundColor: recordType === 'WARD' ? '#dcfce7' : '#ffffff',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <span style={{ width: '20px', height: '20px', borderRadius: '50%', border: `2px solid ${recordType === 'WARD' ? '#16a34a' : '#64748b'}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {recordType === 'WARD' && <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#16a34a' }} />}
                      </span>
                      <BedDouble size={24} style={{ color: '#15803d' }} />
                      <div>
                        <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#0f172a' }}>Ward-wise</div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#14532d' }}>வார்டு வாரியாக</div>
                      </div>
                    </button>
                  </div>

                  {/* Row 1: Employee Name & Designation */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontWeight: 800, fontSize: '0.9rem', color: '#071b44', marginBottom: '0.35rem' }}>
                        Employee Name / பணியாளர் பெயர் <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <User size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#1d4ed8' }} />
                        <input
                          type="text"
                          value={employeeName}
                          onChange={(e) => setEmployeeName(e.target.value)}
                          placeholder="Enter Employee Name..."
                          style={{ ...inputStyle, paddingLeft: '2.4rem' }}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontWeight: 800, fontSize: '0.9rem', color: '#071b44', marginBottom: '0.35rem' }}>
                        Designation / பதவி <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <Briefcase size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#1d4ed8' }} />
                        <select
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          style={{ ...inputStyle, paddingLeft: '2.4rem' }}
                          required
                        >
                          <option value="">Select Designation...</option>
                          {DESIGNATIONS_LIST.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Department / Ward */}
                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', fontWeight: 800, fontSize: '0.9rem', color: '#071b44', marginBottom: '0.35rem' }}>
                      Department / Ward / பிரிவு / வார்டு <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Building2 size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#1d4ed8' }} />
                      <select
                        value={departmentOrWard}
                        onChange={(e) => setDepartmentOrWard(e.target.value)}
                        style={{ ...inputStyle, paddingLeft: '2.4rem' }}
                        required
                      >
                        <option value="">Select {recordType === 'WARD' ? 'Ward' : 'Department'}...</option>
                        {currentDropdownOptions.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                        {departmentOrWard && !currentDropdownOptions.includes(departmentOrWard) && (
                          <option value={departmentOrWard}>{departmentOrWard}</option>
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Row 3: Register Name & Total Pages (Mandatory Whole Number >= 1) */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.2rem', alignItems: 'start' }}>
                    <div>
                      <label style={{ display: 'block', fontWeight: 800, fontSize: '0.9rem', color: '#071b44', marginBottom: '0.35rem' }}>
                        Register Name / பதிவேட்டின் பெயர் <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <BookOpen size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#1d4ed8' }} />
                        <input
                          type="text"
                          value={registerName}
                          onChange={(e) => setRegisterName(e.target.value)}
                          placeholder="Enter Register Name..."
                          style={{ ...inputStyle, paddingLeft: '2.4rem' }}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontWeight: 800, fontSize: '0.9rem', color: '#071b44', marginBottom: '0.35rem' }}>
                        Total Pages / பதிவேட்டின் மொத்த பக்கங்கள் <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <div style={{ position: 'relative', flex: '1 1 140px' }}>
                          <BookOpen size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#1d4ed8' }} />
                          <input
                            type="number"
                            min="1"
                            step="1"
                            inputMode="numeric"
                            value={totalPages}
                            onChange={(e) => {
                              const digitsOnly = String(e.target.value || '').replace(/[^0-9]/g, '');
                              setTotalPages(digitsOnly);
                            }}
                            onKeyDown={(e) => {
                              if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                            }}
                            placeholder="e.g. 500"
                            style={{ ...inputStyle, paddingLeft: '2.4rem', fontWeight: 900 }}
                            required
                          />
                        </div>
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1e3a8a', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.45rem', padding: '0.35rem 0.6rem', lineHeight: 1.35 }}>
                          <div>• முழு எண் மட்டும் (Whole Number Only)</div>
                          <div>• குறைந்தபட்சம் 1 பக்கம் (Minimum 1 Page)</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save / Clear Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      disabled={saving}
                      style={{
                        minWidth: '200px',
                        padding: '0.7rem 1.8rem',
                        borderRadius: '0.6rem',
                        border: 'none',
                        background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '1rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        cursor: saving ? 'not-allowed' : 'pointer',
                        boxShadow: '0 4px 12px rgba(21, 128, 61, 0.35)'
                      }}
                    >
                      <Save size={18} /> {saving ? 'சேமிக்கிறது...' : 'Save / சேமிக்க'}
                    </button>

                    <button
                      type="button"
                      onClick={handleClear}
                      style={{
                        minWidth: '200px',
                        padding: '0.7rem 1.8rem',
                        borderRadius: '0.6rem',
                        border: '2px solid #ef4444',
                        backgroundColor: '#ffffff',
                        color: '#dc2626',
                        fontWeight: 900,
                        fontSize: '1rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        cursor: 'pointer'
                      }}
                    >
                      <RotateCcw size={18} /> Clear / நீக்க
                    </button>
                  </div>
                </form>
              </section>

              {/* REGISTER INVENTORY – LIST / REPORT (BELOW INPUT FORM) */}
              <section
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '0.95rem',
                  border: '2px solid #93c5fd',
                  overflow: 'hidden',
                  boxShadow: '0 6px 20px rgba(15, 23, 42, 0.06)'
                }}
              >
                <div style={{ padding: '0.8rem 1.15rem', borderBottom: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <div style={{ width: '34px', height: '34px', borderRadius: '0.5rem', backgroundColor: '#1e3a8a', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <BarChart3 size={18} />
                    </div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#071b44' }}>
                      Register Inventory – List / Report / பதிவேடு பட்டியல் ({filteredInlineRecords.length})
                    </h3>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', flex: '1 1 320px', justifyContent: 'flex-end' }}>
                    <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: '340px' }}>
                      <Search size={15} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                      <input
                        type="text"
                        value={inlineSearch}
                        onChange={(e) => setInlineSearch(e.target.value)}
                        placeholder="Search by Employee / Register / Department..."
                        style={{ ...inputStyle, padding: '0.42rem 0.7rem 0.42rem 2.1rem', fontSize: '0.84rem' }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadExcel(filteredInlineRecords)}
                      style={{ padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#15803d', color: '#ffffff', fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap' }}
                    >
                      <FileSpreadsheet size={15} /> Excel Download
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPDF(filteredInlineRecords)}
                      style={{ padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap' }}
                    >
                      <FileDown size={15} /> PDF Download
                    </button>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#153263', color: '#ffffff' }}>
                        <th style={{ padding: '0.6rem 0.5rem', border: '1px solid #cbd5e1', textAlign: 'center', width: '64px' }}>S.No</th>
                        <th style={{ padding: '0.6rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left' }}>Employee Name</th>
                        <th style={{ padding: '0.6rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left' }}>Designation</th>
                        <th style={{ padding: '0.6rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left' }}>Department / Ward</th>
                        <th style={{ padding: '0.6rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left' }}>Register Name</th>
                        <th style={{ padding: '0.6rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'center', width: '130px' }}>Total Pages</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr><td colSpan={6} style={{ padding: '1.4rem', textAlign: 'center', fontWeight: 700, color: '#475569' }}>Loading Master Database...</td></tr>
                      ) : filteredInlineRecords.length === 0 ? (
                        <tr><td colSpan={6} style={{ padding: '1.4rem', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>பதிவுகள் எதுவும் இல்லை.</td></tr>
                      ) : (
                        filteredInlineRecords.map((r, i) => (
                          <tr key={r.id || i} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                            <td style={{ padding: '0.52rem 0.5rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 800, color: '#0f172a' }}>{i + 1}</td>
                            <td style={{ padding: '0.52rem 0.75rem', border: '1px solid #e2e8f0', fontWeight: 700, color: '#0f172a' }}>{r.employeeName || r.submittedBy || '—'}</td>
                            <td style={{ padding: '0.52rem 0.75rem', border: '1px solid #e2e8f0', fontWeight: 600, color: '#1e293b' }}>{r.designation || '—'}</td>
                            <td style={{ padding: '0.52rem 0.75rem', border: '1px solid #e2e8f0', fontWeight: 700, color: '#1e3a8a' }}>{r.departmentOrWard || r.department || '—'}</td>
                            <td style={{ padding: '0.52rem 0.75rem', border: '1px solid #e2e8f0', fontWeight: 700, color: '#0f172a' }}>{r.registerName || '—'}</td>
                            <td style={{ padding: '0.52rem 0.75rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 900, color: '#0f172a' }}>{Number(r.totalPages) || 0}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* DEPARTMENT / WARD UNIQUE LINK & QR CODE GENERATOR */}
              <section style={{ backgroundColor: '#ffffff', borderRadius: '0.9rem', border: '1.5px solid #cbd5e1', padding: '1rem 1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 900, color: '#071b44', fontSize: '0.96rem', marginBottom: '0.65rem' }}>
                  <QrCode size={18} style={{ color: '#1d4ed8' }} />
                  <span>Department / Ward தனிப்பட்ட Link &amp; QR Code (ஒவ்வொரு பிரிவுக்கும் தனி Link)</span>
                </div>
                <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    value={qrLinkType}
                    onChange={(e) => { setQrLinkType(e.target.value); setQrSelectedDept(''); }}
                    style={{ ...inputStyle, width: '175px', padding: '0.48rem 0.65rem', fontSize: '0.86rem' }}
                  >
                    <option value="DEPARTMENT">Department-wise</option>
                    <option value="WARD">Ward-wise</option>
                  </select>
                  <select
                    value={qrSelectedDept}
                    onChange={(e) => setQrSelectedDept(e.target.value)}
                    style={{ ...inputStyle, width: '250px', padding: '0.48rem 0.65rem', fontSize: '0.86rem' }}
                  >
                    <option value="">All (General Link)</option>
                    {(qrLinkType === 'WARD' ? WARDS_LIST : DEPARTMENTS_LIST).map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(activeQrUrl, 'deptLink')}
                    style={{ padding: '0.5rem 1rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <Copy size={14} /> {copiedKey === 'deptLink' ? 'Link Copied!' : 'Copy Department Link'}
                  </button>
                  <a
                    href={activeQrUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ padding: '0.5rem 0.9rem', borderRadius: '0.45rem', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 800, fontSize: '0.84rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <ExternalLink size={14} /> Open Link
                  </a>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: REPORTS (அறிக்கைகள்) */}
          {activeTab === 'REPORTS' && (
            <section style={{ backgroundColor: '#ffffff', borderRadius: '0.95rem', border: '2px solid #93c5fd', padding: '1.2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#071b44' }}>
                    Reports (அறிக்கைகள்) — Master Database ({filteredReports.length})
                  </h2>
                  <div style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 600 }}>
                    அனைத்து Department மற்றும் Ward பதிவேட்டு விவரங்கள்
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <button type="button" onClick={fetchMasterRecords} style={{ padding: '0.48rem 0.9rem', borderRadius: '0.45rem', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <RefreshCw size={14} /> Refresh
                  </button>
                  <button type="button" onClick={() => handleDownloadPDF(filteredReports)} style={{ padding: '0.48rem 1rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <FileDown size={15} /> PDF
                  </button>
                  <button type="button" onClick={() => handleDownloadExcel(filteredReports)} style={{ padding: '0.48rem 1rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#15803d', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <FileSpreadsheet size={15} /> Excel
                  </button>
                </div>
              </div>

              {/* Filter Row */}
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
                <select value={reportTypeFilter} onChange={(e) => setReportTypeFilter(e.target.value)} style={{ ...inputStyle, width: '180px', padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}>
                  <option value="ALL">All Types</option>
                  <option value="DEPARTMENT">Department-wise</option>
                  <option value="WARD">Ward-wise</option>
                </select>
                <select value={reportDeptFilter} onChange={(e) => setReportDeptFilter(e.target.value)} style={{ ...inputStyle, width: '220px', padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}>
                  <option value="ALL">All Departments / Wards</option>
                  {distinctSavedDepts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                  <Search size={15} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="text"
                    value={reportSearch}
                    onChange={(e) => setReportSearch(e.target.value)}
                    placeholder="Search Employee / Register / Department / Ref No..."
                    style={{ ...inputStyle, padding: '0.45rem 0.7rem 0.45rem 2.1rem', fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#071b44', color: '#ffffff' }}>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Sl. No.</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Ref. No.</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Type</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Department / Ward</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Register Name</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Total Pages</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Employee Name</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Designation</th>
                      <th style={{ padding: '0.55rem', border: '1px solid #cbd5e1' }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={9} style={{ padding: '1.5rem', textAlign: 'center', fontWeight: 700, color: '#475569' }}>Loading Master Database...</td></tr>
                    ) : filteredReports.length === 0 ? (
                      <tr><td colSpan={9} style={{ padding: '1.5rem', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>பதிவுகள் எதுவும் இல்லை.</td></tr>
                    ) : (
                      filteredReports.map((r, i) => (
                        <tr key={r.id || i} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700 }}>{i + 1}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 800, color: '#1d4ed8', whiteSpace: 'nowrap' }}>{r.refNo}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700 }}>
                            <span style={{ padding: '0.18rem 0.5rem', borderRadius: '999px', fontSize: '0.76rem', backgroundColor: r.recordType === 'WARD' ? '#dcfce7' : '#ede9fe', color: r.recordType === 'WARD' ? '#14532d' : '#5b21b6' }}>
                              {r.recordType === 'WARD' ? 'Ward-wise' : 'Department-wise'}
                            </span>
                          </td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', fontWeight: 700 }}>{r.departmentOrWard || r.department}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', fontWeight: 700 }}>{r.registerName}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 900, color: '#0f172a' }}>{Number(r.totalPages) || 0}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', fontWeight: 600 }}>{r.employeeName || r.submittedBy}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0' }}>{r.designation}</td>
                          <td style={{ padding: '0.5rem', border: '1px solid #e2e8f0', textAlign: 'center', whiteSpace: 'nowrap' }}>{formatDateDMY(r.receivedDate || r.createdAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: DB FILE (BACKUP / DOWNLOAD) */}
          {activeTab === 'DB_FILE' && (
            <section style={{ backgroundColor: '#ffffff', borderRadius: '0.95rem', border: '2px solid #93c5fd', padding: '1.5rem', maxWidth: '680px' }}>
              <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.25rem', fontWeight: 900, color: '#071b44' }}>
                DB File (Database Backup / Download)
              </h2>
              <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', color: '#475569', fontWeight: 600 }}>
                Record Room Master Database-ல் உள்ள அனைத்து <strong>{records.length}</strong> பதிவேட்டு விவரங்களையும் SQL, JSON அல்லது Excel வடிவில் Backup பதிவிறக்கம் செய்யவும்.
              </p>
              <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleDownloadSqlBackup}
                  style={{ padding: '0.7rem 1.35rem', borderRadius: '0.55rem', border: 'none', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <Database size={17} /> Download SQL DB File (.sql)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJsonBackup}
                  style={{ padding: '0.7rem 1.35rem', borderRadius: '0.55rem', border: 'none', backgroundColor: '#0284c7', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <FileDown size={17} /> Download JSON Backup (.json)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  style={{ padding: '0.7rem 1.35rem', borderRadius: '0.55rem', border: 'none', backgroundColor: '#15803d', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <FileSpreadsheet size={17} /> Download Excel (.xlsx)
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};

export default RegisterInventoryInputPage;
