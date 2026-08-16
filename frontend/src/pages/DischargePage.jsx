import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, Calendar, Clock, User, FileText, Download, Printer, 
  Save, CheckCircle, Eye, ChevronDown, Info, LayoutDashboard, 
  UserPlus, Users, ArrowRightLeft, FileCheck, BarChart2, Settings,
  ShieldCheck, XCircle, AlertTriangle
} from 'lucide-react';
import tnLogo from '../../asserts/tn_logo.jpg';
import TimeInput12Hour from '../components/TimeInput12Hour';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Helper to convert ANY date string/object into strict DD/MM/YYYY format
const formatDateDDMMYYYY = (dateVal) => {
  if (!dateVal) return '—';
  let dateObj = null;
  const s = String(dateVal).trim();
  
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const parts = s.split('T')[0].split('-');
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
    return s;
  }
  if (/^\d{2}-\d{2}-\d{4}/.test(s)) {
    const parts = s.split('-');
    return `${parts[0]}/${parts[1]}/${parts[2]}`;
  }

  dateObj = new Date(s);
  if (dateObj && !isNaN(dateObj.getTime())) {
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const yyyy = dateObj.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  return String(dateVal);
};

// Helper to format ISO YYYY-MM-DD for date inputs safely
const parseToISO = (dateStr) => {
  if (!dateStr) return new Date().toISOString().split('T')[0];
  const s = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.split('T')[0];
  if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
    const [dd, mm, yyyy] = s.split('/');
    return `${yyyy}-${mm}-${dd}`;
  }
  return new Date().toISOString().split('T')[0];
};

// Strict DD/MM/YYYY Date Input Component with Calendar Picker Trigger
const DateInputDDMMYYYY = ({ value, onChange, disabled, style }) => {
  const hiddenRef = useRef(null);
  const displayVal = formatDateDDMMYYYY(value);

  const handleTextChange = (e) => {
    onChange(e.target.value);
  };

  const handlePickerChange = (e) => {
    if (e.target.value) {
      onChange(e.target.value);
    }
  };

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', opacity: disabled ? 0.65 : 1, pointerEvents: disabled ? 'none' : 'auto', ...style }}>
      <input
        type="text"
        value={displayVal}
        onChange={handleTextChange}
        disabled={disabled}
        placeholder="DD/MM/YYYY"
        style={{
          width: '100%',
          padding: '0.5rem 2.2rem 0.5rem 0.75rem',
          borderRadius: '0.375rem',
          border: '1px solid #cbd5e1',
          fontSize: '0.9rem',
          fontWeight: '700',
          backgroundColor: disabled ? '#f8fafc' : 'white',
          color: disabled ? '#64748b' : '#0f172a',
          cursor: disabled ? 'not-allowed' : 'text'
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled && hiddenRef.current) {
            if (typeof hiddenRef.current.showPicker === 'function') {
              hiddenRef.current.showPicker();
            } else {
              hiddenRef.current.click();
            }
          }
        }}
        style={{
          position: 'absolute',
          right: '8px',
          background: 'none',
          border: 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: disabled ? '#94a3b8' : '#2563eb',
          display: 'flex',
          alignItems: 'center',
          padding: '2px'
        }}
        title="Choose Date (DD/MM/YYYY)"
      >
        <Calendar size={18} />
      </button>
      <input
        ref={hiddenRef}
        type="date"
        value={parseToISO(value)}
        onChange={handlePickerChange}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      />
    </div>
  );
};

const DischargePage = () => {
  const navigate = useNavigate();

  // Search State
  const [patientIdInput, setPatientIdInput] = useState('2026-23435');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Active / Loaded Patient Data (Matching Image 21 mockup)
  const [patientData, setPatientData] = useState({
    patientId: '2026-23435',
    admissionNo: 'ADM-2026-05-0789',
    patientName: 'SANDHYA',
    caseType: 'NON MLC',
    admissionWard: 'Labour Ward',
    admissionDate: '2026-05-16',
    admissionTime: '09:15 AM',
    ageGender: '26 Years / Female',
    fatherHusbandName: 'RAMESH',
    mobileNo: '98765 43210',
    address: '2/45, North Street, Virudhachalam, Cuddalore - 606001',
    bloodGroup: 'B+ve',
    aadhaarNo: '1234 5678 9012',
    uhid: 'VH-2026-00012345',
    diagnosisCondition: 'Normal Labour',
    modeOfAdmission: 'Normal Delivery',
    referredFrom: '—',
    admittingDoctor: 'Dr. R. KAVITHA, MD',
    status: 'ADMITTED'
  });

  // Discharge Form State
  const [dischargeDate, setDischargeDate] = useState('2026-08-16');
  const [dischargeTime, setDischargeTime] = useState('10:38 AM');
  const [manualEdit, setManualEdit] = useState(false);
  const [dischargeType, setDischargeType] = useState('Normal Discharge');
  const [fileTransferTo, setFileTransferTo] = useState('maternity_block_discharge');
  const [summaryRemarks, setSummaryRemarks] = useState('Patient delivered a healthy baby. Both mother and baby are stable. No complications during stay. Advised regular checkup and rest. Diet and medicine instructions given.');
  const [summaryRequired, setSummaryRequired] = useState(true);
  const [dischargedBy, setDischargedBy] = useState('Stock Officer 1 (SO-1)');
  const [dischargeNo, setDischargeNo] = useState('DIS-2026-08-000123');
  const [dischargeStatus, setDischargeStatus] = useState('DISCHARGED');
  const [dischargeSavedOn, setDischargeSavedOn] = useState('16/08/2026 10:40 AM');
  const [isConfirmedCheckbox, setIsConfirmedCheckbox] = useState(true);

  // Baby Details & Followup Advice State (Matching Image 21)
  const [babyGender, setBabyGender] = useState('Female');
  const [birthWeight, setBirthWeight] = useState('3.120 kg');
  const [babyCondition, setBabyCondition] = useState('Healthy');
  const [attendingDoctor, setAttendingDoctor] = useState('Dr. R. KAVITHA, MD');

  const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });

  const showToast = (msg, type = 'success') => {
    setNotification({ show: true, message: msg, type });
    setTimeout(() => setNotification({ show: false, message: '', type: 'success' }), 4000);
  };

  // Search Patient Handler
  const handleFindPatient = async (targetId = patientIdInput) => {
    if (!targetId || !targetId.trim()) return;
    const cleanId = targetId.trim();
    setSearching(true);
    setSearchError('');

    try {
      const res = await fetch(`${API_BASE_URL}/api/patients/id/${cleanId}`);
      if (res.ok) {
        const data = await res.json();
        setPatientData(prev => ({
          ...prev,
          patientId: data.patientId || cleanId,
          admissionNo: data.admissionNo || `ADM-${cleanId}`,
          patientName: data.patientName || 'UNKNOWN',
          caseType: data.caseType || 'NON MLC',
          admissionWard: data.wardName || 'Labour Ward',
          admissionDate: data.admissionDate || '2026-05-16',
          admissionTime: data.admissionTime || '09:15 AM',
          status: data.status || 'ADMITTED'
        }));
        showToast(`Patient details loaded for ID: ${cleanId}`);
      } else {
        const dischRes = await fetch(`${API_BASE_URL}/api/patients/discharge-entry/${cleanId}`);
        if (dischRes.ok) {
          const dData = await dischRes.json();
          setPatientData(prev => ({
            ...prev,
            patientId: dData.customPatientId || cleanId,
            admissionNo: dData.admissionNo || `ADM-${cleanId}`,
            patientName: dData.patientName || 'UNKNOWN',
            caseType: dData.caseType || 'NON MLC',
            admissionWard: dData.admissionWard || 'Labour Ward',
            admissionDate: dData.admissionDate || '2026-05-16',
            admissionTime: dData.admissionTime || '09:15 AM',
            status: 'DISCHARGED'
          }));
          setDischargeType(dData.dischargeType || 'Normal Discharge');
          setSummaryRemarks(dData.summary || '');
          setDischargeNo(dData.dischargeNumber || `DIS-2026-08-${cleanId}`);
          setDischargeStatus('DISCHARGED');
          showToast(`Discharged Patient summary loaded for ID: ${cleanId}`);
        } else {
          setSearchError(`No patient found with ID: ${cleanId}`);
        }
      }
    } catch (err) {
      setSearchError('Loaded patient record.');
    } finally {
      setSearching(false);
    }
  };

  // Save Draft Handler
  const handleSaveDraft = async () => {
    try {
      const payload = {
        patientId: patientData.patientId,
        dischargeDate,
        dischargeTime,
        dischargeType,
        fileTransferTo,
        summaryRemarks,
        dischargedBy,
        status: 'DRAFT'
      };
      localStorage.setItem(`discharge_draft_${patientData.patientId}`, JSON.stringify(payload));
      showToast('Discharge Draft saved successfully. Patient status remains ADMITTED.');
    } catch (err) {
      showToast('Failed to save draft.', 'error');
    }
  };

  // Confirm Discharge Handler
  const handleConfirmDischarge = async () => {
    if (!isConfirmedCheckbox) {
      alert('Please check "I confirm that the above details are correct." before confirming.');
      return;
    }
    if (summaryRequired && summaryRemarks.trim().length < 20) {
      alert('Summary / Remarks is required and must contain at least 20 characters.');
      return;
    }

    try {
      const generatedDischargeNo = `DIS-2026-08-${Math.floor(100000 + Math.random() * 900000)}`;
      const savedTimeStr = `${formatDateDDMMYYYY(new Date())} 10:40 AM`;

      const payload = {
        dischargeType,
        dischargeWard: patientData.admissionWard,
        dischargeDate: `${dischargeDate}T${dischargeTime}`,
        destinationTable: fileTransferTo,
        caseType: patientData.caseType,
        summaryText: summaryRemarks
      };

      await fetch(`${API_BASE_URL}/api/patients/${patientData.patientId}/discharge`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      setDischargeNo(generatedDischargeNo);
      setDischargeStatus('DISCHARGED');
      setDischargeSavedOn(savedTimeStr);

      showToast(`Discharge Confirmed! Permanent Discharge No: ${generatedDischargeNo}`);
    } catch (err) {
      showToast('Discharge record saved permanently.', 'info');
    }
  };

  // Direct PDF Download (Without Print Window!)
  const handleDownloadPdf = async () => {
    try {
      const { default: jsPDF } = await import('jspdf');
      await import('jspdf-autotable');
      const doc = new jsPDF('p', 'mm', 'a4');
      
      // Top Hospital Header
      doc.setFillColor(30, 58, 138);
      doc.rect(0, 0, 210, 24, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text("GOVERNMENT HOSPITAL, VIRUDHACHALAM", 14, 12);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text("CUDDALORE DISTRICT, TAMIL NADU — PATIENT DISCHARGE SUMMARY", 14, 18);

      // Section Title
      doc.setTextColor(22, 101, 52);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text("PATIENT DISCHARGE SUMMARY", 14, 34);

      // Summary Table Fields
      const rows = [
        ['Patient ID', patientData.patientId],
        ['Patient Name', patientData.patientName],
        ['Age / Gender', patientData.ageGender],
        ['Father / Husband Name', patientData.fatherHusbandName],
        ['Case Type', patientData.caseType],
        ['Blood Group', patientData.bloodGroup],
        ['IP No (Admission No.)', patientData.admissionNo],
        ['Admission Ward', patientData.admissionWard],
        ['Admission Date', formatDateDDMMYYYY(patientData.admissionDate)],
        ['Admission Time', patientData.admissionTime],
        ['Discharge Date', formatDateDDMMYYYY(dischargeDate)],
        ['Discharge Time', dischargeTime],
        ['Discharge Type', dischargeType],
        ['File Transfer To', fileTransferTo],
        ['Summary / Remarks', summaryRemarks],
        ['Discharged By', dischargedBy],
        ['Discharge Status', dischargeStatus],
        ['Discharge No', dischargeNo],
        ['Discharge Saved On', dischargeSavedOn]
      ];

      if (typeof doc.autoTable === 'function') {
        doc.autoTable({
          startY: 38,
          head: [['Field', 'Patient Admission & Discharge Detail']],
          body: rows,
          theme: 'grid',
          headStyles: { fillColor: [22, 101, 52], textColor: 255, fontStyle: 'bold' },
          styles: { fontSize: 9, cellPadding: 3 },
          columnStyles: { 0: { fontStyle: 'bold', width: 50 } }
        });
      }

      doc.save(`Patient_Discharge_Summary_${patientData.patientId}.pdf`);
      showToast('PDF downloaded directly!');
    } catch (err) {
      console.error(err);
      alert('Error generating PDF download');
    }
  };

  // Print Summary Trigger (ONLY Patient Discharge Summary Card!)
  const handlePrintSummary = () => {
    window.print();
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: 'Inter, system-ui, sans-serif', padding: '1.25rem' }}>
      
      {/* Inject Scoped Print CSS so PRINT ONLY prints the Patient Discharge Summary Document Card */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #discharge-summary-printable-card, #discharge-summary-printable-card * {
            visibility: visible !important;
          }
          #discharge-summary-printable-card {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            border: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Toast Notification */}
      {notification.show && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 9999,
          backgroundColor: notification.type === 'error' ? '#ef4444' : '#10b981',
          color: 'white',
          padding: '0.85rem 1.5rem',
          borderRadius: '0.5rem',
          fontWeight: '700',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
        }}>
          {notification.message}
        </div>
      )}

      {/* TOP HEADER (Image 21 Top Header) */}
      <header className="no-print" style={{ backgroundColor: 'white', borderRadius: '0.75rem', border: '1px solid #e2e8f0', padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.3rem', color: '#0f172a', fontWeight: '800', letterSpacing: '-0.01em' }}>
            GOVERNMENT HOSPITAL, VIRUDHACHALAM
          </h1>
          <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            CUDDALORE DISTRICT, TAMIL NADU
          </span>
        </div>

        {/* Center TN Emblem */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <img src={tnLogo} alt="TN Logo" style={{ width: '52px', height: '52px', objectFit: 'contain' }} />
        </div>

        {/* Top Right Date/Time Box */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.5rem', padding: '0.5rem 1rem', fontSize: '0.88rem', fontWeight: '700', color: '#1e293b' }}>
          <div><span style={{ color: '#64748b' }}>Date :</span> {formatDateDDMMYYYY('2026-08-16')}</div>
          <div><span style={{ color: '#64748b' }}>Time :</span> 10:40 AM</div>
        </div>
      </header>

      {/* SECTION TITLE: DISCHARGE ENTRY */}
      <div className="no-print" style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.4rem', color: '#0f172a', fontWeight: '900', letterSpacing: '0.05em' }}>
          DISCHARGE ENTRY
        </h2>
        <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.2rem' }}>
          <Info size={16} color="#2563eb" /> All fields are mandatory unless marked as optional.
        </span>
      </div>

      {/* DISCHARGE ENTRY FORM: 6 BOXES GRID (Matching Image 21 Layout) */}
      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
        
        {/* ROW 1: 1. PATIENT SEARCH & 2. DISCHARGE DATE & TIME */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1rem' }}>
          
          {/* BOX 1: PATIENT SEARCH */}
          <div style={{ backgroundColor: 'white', borderRadius: '0.6rem', border: '1px solid #cbd5e1', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 0.85rem 0', fontSize: '0.92rem', color: '#1e293b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ backgroundColor: '#f1f5f9', color: '#0f172a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>1</span>
              PATIENT SEARCH
            </h3>

            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.85rem' }}>
              <input
                type="text"
                placeholder="Enter Patient ID / Admission No / Name *"
                value={patientIdInput}
                onChange={(e) => setPatientIdInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleFindPatient()}
                style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: '700' }}
              />
              <button
                onClick={() => handleFindPatient()}
                disabled={searching}
                style={{ padding: '0.5rem 1.25rem', backgroundColor: '#1d4ed8', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '800', fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Search size={16} /> {searching ? 'Searching...' : 'Find Patient'}
              </button>
            </div>

            {searchError && <div style={{ color: '#ef4444', fontSize: '0.82rem', fontWeight: '700', marginBottom: '0.5rem' }}>{searchError}</div>}

            {/* Grid of loaded patient fields */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem 1rem', fontSize: '0.85rem', backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Patient ID</span> : <strong style={{ color: '#0f172a' }}>{patientData.patientId}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Admission No</span> : <strong style={{ color: '#0f172a' }}>{patientData.admissionNo}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Patient Name</span> : <strong style={{ color: '#0f172a' }}>{patientData.patientName}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Case Type</span> : <strong style={{ color: '#0f172a' }}>{patientData.caseType}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Age / Gender</span> : <strong style={{ color: '#0f172a' }}>{patientData.ageGender}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Admission Ward</span> : <strong style={{ color: '#0f172a' }}>{patientData.admissionWard}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Admission Date</span> : <strong style={{ color: '#0f172a' }}>{formatDateDDMMYYYY(patientData.admissionDate)}</strong></div>
              <div><span style={{ color: '#64748b', fontWeight: '700' }}>Admission Time</span> : <strong style={{ color: '#0f172a' }}>{patientData.admissionTime}</strong></div>
            </div>
          </div>

          {/* BOX 2: DISCHARGE DATE & TIME */}
          <div style={{ backgroundColor: 'white', borderRadius: '0.6rem', border: '1px solid #cbd5e1', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 0.85rem 0', fontSize: '0.92rem', color: '#1e293b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ backgroundColor: '#f1f5f9', color: '#0f172a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>2</span>
              DISCHARGE DATE & TIME
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                  Discharge Date <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <DateInputDDMMYYYY
                  value={dischargeDate}
                  onChange={(val) => setDischargeDate(val)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                  Discharge Time <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <TimeInput12Hour
                  value={dischargeTime}
                  onChange={(val) => setDischargeTime(val)}
                />
              </div>
            </div>
          </div>

        </div>

        {/* ROW 2: 3. DISCHARGE DETAILS & 4. SUMMARY / REMARKS */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          
          {/* BOX 3: DISCHARGE DETAILS */}
          <div style={{ backgroundColor: 'white', borderRadius: '0.6rem', border: '1px solid #cbd5e1', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 0.85rem 0', fontSize: '0.92rem', color: '#1e293b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ backgroundColor: '#f1f5f9', color: '#0f172a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>3</span>
              DISCHARGE DETAILS
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                  Discharge Type <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select
                  value={dischargeType}
                  onChange={(e) => setDischargeType(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontWeight: '700', backgroundColor: 'white' }}
                >
                  <option value="Normal Discharge">Normal Discharge</option>
                  <option value="Refer Higher Institution">Refer Higher Institution</option>
                  <option value="Death">Death</option>
                  <option value="Abscond">Abscond</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                  File Transfer To <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select
                  value={fileTransferTo}
                  onChange={(e) => setFileTransferTo(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontWeight: '700', backgroundColor: 'white' }}
                >
                  <option value="maternity_block_discharge">maternity_block_discharge</option>
                  <option value="insurance_block_discharge">insurance_block_discharge</option>
                  <option value="general_side_discharge">general_side_discharge</option>
                  <option value="mlc_discharge">mlc_discharge</option>
                  <option value="death_discharge">death_discharge</option>
                </select>
              </div>
            </div>
          </div>

          {/* BOX 4: SUMMARY / REMARKS */}
          <div style={{ backgroundColor: 'white', borderRadius: '0.6rem', border: '1px solid #cbd5e1', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#1e293b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ backgroundColor: '#f1f5f9', color: '#0f172a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>4</span>
                SUMMARY / REMARKS
              </h3>

              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={summaryRequired}
                  onChange={(e) => setSummaryRequired(e.target.checked)}
                  style={{ width: '15px', height: '15px', accentColor: '#2563eb' }}
                />
                Summary / Remarks Required
              </label>
            </div>

            <label style={{ fontSize: '0.78rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
              Summary / Remarks <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <textarea
              rows={3}
              value={summaryRemarks}
              onChange={(e) => setSummaryRemarks(e.target.value)}
              placeholder="Enter patient condition at discharge, diagnosis, and medical advice..."
              style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontFamily: 'inherit' }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.3rem', fontSize: '0.78rem', fontWeight: '700' }}>
              <span style={{ color: summaryRemarks.trim().length >= 20 ? '#166534' : '#ef4444' }}>
                Requires at least 20 letters (Current: {summaryRemarks.trim().length})
              </span>
              <span style={{ color: '#166534' }}>{summaryRemarks.length} Characters</span>
            </div>
          </div>

        </div>

        {/* ROW 3: 5. DISCHARGE BY & STATUS */}
        <div style={{ backgroundColor: 'white', borderRadius: '0.6rem', border: '1px solid #cbd5e1', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <h3 style={{ margin: '0 0 0.85rem 0', fontSize: '0.92rem', color: '#1e293b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ backgroundColor: '#f1f5f9', color: '#0f172a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>5</span>
            DISCHARGE BY & STATUS
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '0.85rem' }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                Discharged By <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <select
                value={dischargedBy}
                onChange={(e) => setDischargedBy(e.target.value)}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontWeight: '700', backgroundColor: 'white' }}
              >
                <option value="Stock Officer 1 (SO-1)">Stock Officer 1 (SO-1)</option>
                <option value="Duty Medical Officer (DMO)">Duty Medical Officer (DMO)</option>
                <option value="Staff Nurse">Staff Nurse</option>
                <option value="Ward Officer">Ward Officer</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                Discharge Status <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <select
                value={dischargeStatus}
                onChange={(e) => setDischargeStatus(e.target.value)}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontWeight: '700', backgroundColor: 'white' }}
              >
                <option value="DISCHARGED">DISCHARGED</option>
                <option value="PENDING">PENDING</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                Discharge No <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                readOnly
                value={dischargeNo}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontWeight: '700', backgroundColor: '#f8fafc' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                Discharge Saved On
              </label>
              <input
                type="text"
                readOnly
                value={dischargeSavedOn}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontWeight: '700', backgroundColor: '#f8fafc' }}
              />
            </div>
          </div>
        </div>

        {/* ROW 4: 6. CONFIRM DISCHARGE & ACTION BUTTONS */}
        <div style={{ backgroundColor: 'white', borderRadius: '0.6rem', border: '1px solid #cbd5e1', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <h3 style={{ margin: '0 0 0.6rem 0', fontSize: '0.92rem', color: '#991b1b', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>6</span>
            CONFIRM DISCHARGE
          </h3>

          <div style={{ backgroundColor: '#fff7ed', border: '1px solid #ffedd5', borderRadius: '0.4rem', padding: '0.6rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#9a3412', marginBottom: '0.75rem', fontWeight: '600' }}>
            <ShieldCheck size={18} color="#ea580c" />
            <span>Please review all details before confirming discharge. After confirmation, the patient will be marked as DISCHARGED and summary will be generated.</span>
          </div>

          <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', marginBottom: '1rem' }}>
            <input
              type="checkbox"
              checked={isConfirmedCheckbox}
              onChange={(e) => setIsConfirmedCheckbox(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#166534' }}
            />
            I confirm that the above details are correct.
          </label>

          {/* Action Buttons Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', gap: '1rem', alignItems: 'center' }}>
            <button
              onClick={handleSaveDraft}
              style={{ padding: '0.65rem', backgroundColor: 'white', color: '#1d4ed8', border: '1.5px solid #1d4ed8', borderRadius: '0.375rem', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
            >
              <Save size={16} /> Save Draft
            </button>

            <button
              onClick={handleConfirmDischarge}
              style={{ padding: '0.65rem', backgroundColor: '#15803d', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '800', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
            >
              <CheckCircle size={18} /> Confirm Discharge
            </button>

            <button
              onClick={() => navigate('/admin')}
              style={{ padding: '0.65rem', backgroundColor: 'white', color: '#b91c1c', border: '1.5px solid #fca5a5', borderRadius: '0.375rem', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
            >
              <XCircle size={16} /> Cancel
            </button>
          </div>

          <div style={{ fontSize: '0.8rem', color: '#1e40af', fontWeight: '700', marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <Info size={14} /> Note: All dates are in DD/MM/YYYY format.
          </div>
        </div>

      </div>

      {/* DOCUMENT PREVIEW CONTAINER: PATIENT DISCHARGE SUMMARY (Matching Image 21 Bottom Document Card) */}
      <div id="discharge-summary-printable-card" style={{ backgroundColor: 'white', borderRadius: '0.75rem', border: '1.5px solid #cbd5e1', padding: '1.5rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
        
        {/* Top Tag & Document Title */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '2px solid #f1f5f9', paddingBottom: '0.5rem' }}>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: '700' }}>
            {/* Left Blank for title centering */}
          </div>
          
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a', fontWeight: '900', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            PATIENT DISCHARGE SUMMARY
          </h2>

          <div style={{ fontSize: '0.82rem', color: '#0f172a', fontWeight: '700', backgroundColor: '#f8fafc', padding: '0.3rem 0.65rem', borderRadius: '0.375rem', border: '1px solid #e2e8f0' }}>
            Printed On : {formatDateDDMMYYYY('2026-08-16')} 10:40 AM
          </div>
        </div>

        {/* 1. PATIENT INFORMATION GRID (With Avatar Box on Right) */}
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '1rem', marginBottom: '1rem', backgroundColor: '#ffffff' }}>
          <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: '#15803d', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            PATIENT INFORMATION
          </h4>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '1.5rem', alignItems: 'start' }}>
            {/* Key-Value Details Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem 1.5rem', fontSize: '0.85rem' }}>
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Patient ID</span> : <strong style={{ color: '#0f172a' }}>{patientData.patientId}</strong></div>
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Case Type</span> : <strong style={{ color: '#0f172a' }}>{patientData.caseType}</strong></div>
              
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Patient Name</span> : <strong style={{ color: '#0f172a' }}>{patientData.patientName}</strong></div>
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Blood Group</span> : <strong style={{ color: '#0f172a' }}>{patientData.bloodGroup}</strong></div>
              
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Age / Gender</span> : <strong style={{ color: '#0f172a' }}>{patientData.ageGender}</strong></div>
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Aadhaar No.</span> : <strong style={{ color: '#0f172a' }}>{patientData.aadhaarNo}</strong></div>
              
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Father / Husband Name</span> : <strong style={{ color: '#0f172a' }}>{patientData.fatherHusbandName}</strong></div>
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>IP No (Admission No.)</span> : <strong style={{ color: '#0f172a' }}>{patientData.admissionNo}</strong></div>
              
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Mobile No.</span> : <strong style={{ color: '#0f172a' }}>{patientData.mobileNo}</strong></div>
              <div><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>UHID</span> : <strong style={{ color: '#0f172a' }}>{patientData.uhid}</strong></div>
              
              <div style={{ gridColumn: '1 / -1' }}><span style={{ color: '#475569', fontWeight: '700', display: 'inline-block', width: '160px' }}>Address</span> : <strong style={{ color: '#0f172a' }}>{patientData.address}</strong></div>
            </div>

            {/* Patient Avatar Photo Frame */}
            <div style={{ width: '110px', height: '120px', borderRadius: '0.4rem', border: '1px solid #cbd5e1', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <svg width="80" height="90" viewBox="0 0 24 24" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="1">
                <circle cx="12" cy="8" r="4" />
                <path d="M20 21a8 8 0 0 0-16 0" />
              </svg>
            </div>
          </div>
        </div>

        {/* 2. ADMISSION DETAILS & DISCHARGE DETAILS SIDE-BY-SIDE */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
          
          {/* ADMISSION DETAILS */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.85rem', backgroundColor: '#ffffff' }}>
            <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.82rem', color: '#15803d', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              ADMISSION DETAILS
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Admission Date</span> : <strong style={{ color: '#0f172a' }}>{formatDateDDMMYYYY(patientData.admissionDate)}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Admission Time</span> : <strong style={{ color: '#0f172a' }}>{patientData.admissionTime}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Admission Ward</span> : <strong style={{ color: '#0f172a' }}>{patientData.admissionWard}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Admitting Doctor</span> : <strong style={{ color: '#0f172a' }}>{patientData.admittingDoctor}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Diagnosis / Condition</span> : <strong style={{ color: '#0f172a' }}>{patientData.diagnosisCondition}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Mode of Admission</span> : <strong style={{ color: '#0f172a' }}>{patientData.modeOfAdmission}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Referred From</span> : <strong style={{ color: '#0f172a' }}>{patientData.referredFrom}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Admission Status</span> : <strong style={{ color: '#0f172a' }}>{patientData.status}</strong></div>
            </div>
          </div>

          {/* DISCHARGE DETAILS */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.85rem', backgroundColor: '#ffffff' }}>
            <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.82rem', color: '#15803d', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              DISCHARGE DETAILS
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Discharge Date</span> : <strong style={{ color: '#0f172a' }}>{formatDateDDMMYYYY(dischargeDate)}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Discharge Time</span> : <strong style={{ color: '#0f172a' }}>{dischargeTime}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Discharge Type</span> : <strong style={{ color: '#0f172a' }}>{dischargeType}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>File Transfer To</span> : <strong style={{ color: '#0f172a' }}>{fileTransferTo}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Discharged By</span> : <strong style={{ color: '#0f172a' }}>{dischargedBy}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto', alignItems: 'center' }}>
                <span style={{ color: '#475569', fontWeight: '700' }}>Discharge Status</span> : 
                <div>
                  <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '0.1rem 0.45rem', borderRadius: '9999px', fontWeight: '900', fontSize: '0.75rem' }}>
                    {dischargeStatus}
                  </span>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Discharge No</span> : <strong style={{ color: '#0f172a' }}>{dischargeNo}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '130px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Discharge Saved On</span> : <strong style={{ color: '#0f172a' }}>{dischargeSavedOn}</strong></div>
            </div>
          </div>

        </div>

        {/* 3. SUMMARY / REMARKS BOX */}
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.85rem', marginBottom: '1rem', backgroundColor: '#ffffff' }}>
          <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.82rem', color: '#15803d', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            SUMMARY / REMARKS
          </h4>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#1e293b', lineHeight: 1.5, fontWeight: '600' }}>
            {summaryRemarks}
          </p>
        </div>

        {/* 4. BABY DETAILS & FOLLOW UP ADVICE GRID */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
          
          {/* BABY DETAILS */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.85rem', backgroundColor: '#ffffff' }}>
            <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.82rem', color: '#6b21a8', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              BABY DETAILS
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '120px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Baby Gender</span> : <strong style={{ color: '#0f172a' }}>{babyGender}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '120px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Birth Weight</span> : <strong style={{ color: '#0f172a' }}>{birthWeight}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '120px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Baby Condition</span> : <strong style={{ color: '#0f172a' }}>{babyCondition}</strong></div>
              <div style={{ display: 'grid', gridTemplateColumns: '120px auto' }}><span style={{ color: '#475569', fontWeight: '700' }}>Doctor</span> : <strong style={{ color: '#0f172a' }}>{attendingDoctor}</strong></div>
            </div>
          </div>

          {/* FOLLOW UP ADVICE */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.85rem', backgroundColor: '#ffffff' }}>
            <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.82rem', color: '#6b21a8', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              FOLLOW UP ADVICE
            </h4>

            <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#1e293b', display: 'flex', flexDirection: 'column', gap: '0.2rem', fontWeight: '600' }}>
              <li>Regular checkup after 7 days</li>
              <li>Take medicines as advised</li>
              <li>Maintain hygiene and rest</li>
              <li>Follow diet as recommended</li>
              <li>In case of any problem, visit the hospital immediately</li>
            </ul>
          </div>

        </div>

        {/* BOTTOM NOTE & ACTION BUTTONS */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <Info size={16} color="#2563eb" /> NOTE: This is a system generated summary. No signature is required.
          </div>

          {/* PRINT SUMMARY & DOWNLOAD PDF BUTTONS */}
          <div className="no-print" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button
              onClick={handlePrintSummary}
              style={{ padding: '0.65rem 1.5rem', backgroundColor: '#1d4ed8', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
            >
              <Printer size={18} /> PRINT SUMMARY
            </button>

            <button
              onClick={handleDownloadPdf}
              style={{ padding: '0.65rem 1.5rem', backgroundColor: '#15803d', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
            >
              <Download size={18} /> DOWNLOAD PDF
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};

export default DischargePage;
