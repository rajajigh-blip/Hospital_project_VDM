import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FileText,
  Search,
  Printer,
  Download,
  Copy,
  Check,
  RotateCcw,
  User,
  Calendar,
  Clock,
  Building2,
  Activity,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  AlertCircle,
  FolderOpen,
  Stethoscope,
  Pill,
  Clock3,
  FlaskConical,
  History,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Edit3
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NOTO_SANS_TAMIL_BASE64 } from '../utils/tamilFontBase64';
import './PatientSummaryDashboard.css';
import {
  loadPatientClinicalRecord,
  savePatientClinicalRecord,
  getPatientAuditHistory,
  formatDateStr,
  createDefaultShiftsForDay
} from '../utils/patientClinicalStorage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Helper to convert 24h "HH:mm:ss" or "HH:mm" to 12h format with AM/PM
const formatTime12 = (timeStr) => {
  if (!timeStr) return '';
  const parts = String(timeStr).trim().split(':');
  if (parts.length < 2) return timeStr;
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1];
  if (isNaN(hours)) return timeStr;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes} ${ampm}`;
};

// Helper to format ISO date YYYY-MM-DD to DD/MM/YYYY
const formatDateDDMMYYYY = (isoDateStr) => {
  if (!isoDateStr) return '';
  const parts = String(isoDateStr).trim().split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d}/${m}/${y}`;
  }
  return isoDateStr;
};

// Common Blood Tests in Hospital Inpatient Care
export const COMMON_BLOOD_TESTS = [
  'CBC / Complete Hemogram',
  'RBS / Random Blood Sugar',
  'FBS / PPBS (Fasting / Postprandial)',
  'RFT / Renal Function (Urea, Creatinine)',
  'LFT / Liver Function (Bilirubin, Enzymes)',
  'Serum Electrolytes (Na+, K+, Cl-)',
  'Blood Grouping & Rh Typing',
  'Widal Test (Typhoid)',
  'Dengue Serology (NS1 / IgM / IgG)',
  'Malaria Smear / Card Test (MP)',
  'Lipid Profile',
  'Thyroid Profile (T3, T4, TSH)',
  'Viral Serology (HIV / HBsAg / HCV / VDRL)',
  'HbA1c (Glycated Hemoglobin)',
  'Serum Amylase & Lipase',
  'Blood Culture & Sensitivity',
  'Coagulation Profile (PT / INR / APTT)',
  'Cardiac Enzymes (Troponin-I / CPK-MB)',
  'Urine Routine & Microscopy',
  'Serum Calcium & Phosphorus'
];

// Expandable Blood Test Selector Component
function BloodTestSelector({ shiftData, onUpdate }) {
  if (!shiftData.bloodTestCollected) return null;
  const selected = shiftData.selectedBloodTests || [];

  const toggleTest = (testName) => {
    let updated;
    if (selected.includes(testName)) {
      updated = selected.filter((t) => t !== testName);
    } else {
      updated = [...selected, testName];
    }
    shiftData.selectedBloodTests = updated;
    onUpdate();
  };

  const selectAll = () => {
    shiftData.selectedBloodTests = [...COMMON_BLOOD_TESTS];
    onUpdate();
  };

  const clearAll = () => {
    shiftData.selectedBloodTests = [];
    onUpdate();
  };

  return (
    <div className="summary-blood-tests-box">
      <div className="summary-blood-tests-header">
        <span className="summary-blood-tests-title">
          🩸 Select Blood Tests (அனைத்து இரத்தப் பரிசோதனை தலைப்புகள்)
        </span>
        <div className="summary-blood-tests-actions">
          <button type="button" className="summary-btn-select-all" onClick={selectAll}>
            Select All
          </button>
          <button type="button" className="summary-btn-clear-all" onClick={clearAll}>
            Clear
          </button>
        </div>
      </div>
      <div className="summary-blood-tests-grid">
        {COMMON_BLOOD_TESTS.map((testName) => {
          const isChecked = selected.includes(testName);
          return (
            <label
              key={testName}
              className={`summary-blood-test-chip ${isChecked ? 'selected' : ''}`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleTest(testName)}
              />
              <span>{testName}</span>
            </label>
          );
        })}
      </div>
      <div className="summary-blood-tests-other">
        <label className="summary-form-label" style={{ fontSize: '0.74rem', color: '#be123c', fontWeight: 600, marginBottom: '0.25rem' }}>
          Other Blood Test / குறிப்பு (Specify if any other test):
        </label>
        <input
          type="text"
          className="summary-form-input"
          placeholder="e.g. Serum Ferritin, D-Dimer, Arterial Blood Gas (ABG)..."
          value={shiftData.otherBloodTest || ''}
          onChange={(e) => {
            shiftData.otherBloodTest = e.target.value;
            onUpdate();
          }}
        />
      </div>
    </div>
  );
}

export default function PatientSummaryDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useState(new URLSearchParams(location.search));

  // Mode: 'SUMMARY' (Patient Summary Report) or 'ENTRY' (Patient summary entry)
  const [mainMode, setMainMode] = useState('SUMMARY');

  // Search & Navigation
  const [searchIp, setSearchIp] = useState(searchParams.get('ip') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [patientData, setPatientData] = useState(null);
  const [dischargeData, setDischargeData] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);

  // Sub-tabs in Entry Mode: 'SHIFTS' | 'DIAGNOSIS' | 'TREATMENT' | 'INVESTIGATIONS' | 'AUDIT'
  const [entryTab, setEntryTab] = useState('SHIFTS');

  // Clinical Records State
  const [clinicalRecord, setClinicalRecord] = useState(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(1);
  const [auditList, setAuditList] = useState([]);
  const [toastMessage, setToastMessage] = useState('');
  const [copied, setCopied] = useState(false);

  // New Investigation Form State
  const [newInv, setNewInv] = useState({
    date: formatDateStr(new Date()),
    type: 'Blood Test',
    testName: '',
    indication: '',
    result: '',
    interpretation: '',
    actionTaken: ''
  });

  // Load recent searches from sessionStorage
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('recent_summary_ips');
      if (saved) {
        setRecentSearches(JSON.parse(saved).slice(0, 5));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const recordRecentSearch = (ip) => {
    if (!ip) return;
    try {
      setRecentSearches((prev) => {
        const filtered = prev.filter((item) => item !== ip);
        const updated = [ip, ...filtered].slice(0, 5);
        sessionStorage.setItem('recent_summary_ips', JSON.stringify(updated));
        return updated;
      });
    } catch {
      // Ignore storage errors
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Perform READ-ONLY search
  const handleFindPatient = async (targetIp) => {
    const rawQuery = (targetIp !== undefined ? targetIp : searchIp).trim();
    if (!rawQuery) {
      setError('Please enter a valid Patient No. / IP No. (e.g., 2026-27272 or 27272)');
      return;
    }

    setLoading(true);
    setError('');
    setPatientData(null);
    setDischargeData(null);
    setClinicalRecord(null);

    let lookupId = rawQuery;
    if (/^\d{4,6}$/.test(rawQuery)) {
      lookupId = `2026-${rawQuery}`;
    }

    try {
      // 1. Fetch Patient Master Admission (READ-ONLY)
      let foundPatient = null;
      let res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${encodeURIComponent(lookupId)}`);
      
      if (res.ok) {
        foundPatient = await res.json();
      } else if (lookupId !== rawQuery) {
        res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${encodeURIComponent(rawQuery)}`);
        if (res.ok) {
          foundPatient = await res.json();
        }
      }

      // If still not found by direct ID, search paginated API (READ-ONLY)
      if (!foundPatient) {
        const searchRes = await fetch(`${API_BASE_URL}/api/patients/master-admissions/paginated?page=0&size=5&query=${encodeURIComponent(rawQuery)}`);
        if (searchRes.ok) {
          const pageData = await searchRes.json();
          const items = pageData?.content || [];
          if (items.length > 0) {
            foundPatient = items.find((p) => p.patientId === lookupId || p.patientId === rawQuery) || items[0];
          }
        }
      }

      if (!foundPatient) {
        setError(`No admission record found for Patient / IP No: "${rawQuery}". Please check the number and try again.`);
        setLoading(false);
        return;
      }

      setPatientData(foundPatient);
      recordRecentSearch(foundPatient.patientId || lookupId);

      // 2. Fetch Discharge Entry (READ-ONLY) if available
      let foundDischarge = null;
      try {
        const disRes = await fetch(`${API_BASE_URL}/api/patients/discharge-entry/${encodeURIComponent(foundPatient.patientId || lookupId)}`);
        if (disRes.ok) {
          foundDischarge = await disRes.json();
          setDischargeData(foundDischarge);
        } else {
          setDischargeData(null);
        }
      } catch {
        setDischargeData(null);
      }

      // 3. Initialize or load clinical record (with 3-shifts per day & discharge)
      const record = loadPatientClinicalRecord(
        foundPatient.patientId || lookupId,
        foundPatient.admissionDate,
        foundDischarge?.dischargeDate
      );

      // Pre-fill discharge if loaded from server and not already set
      if (foundDischarge && record.discharge && !record.discharge.dischargeDate) {
        record.discharge = {
          ...record.discharge,
          isDischarged: true,
          dischargeDate: foundDischarge.dischargeDate || '',
          dischargeType: foundDischarge.dischargeType || 'Normal Discharge',
          dischargeTime: foundDischarge.dischargeTime || '',
          dischargeWard: foundDischarge.dischargeWard || foundPatient.wardName || '',
          dischargeNumber: foundDischarge.dischargeNumber || '',
          conditionAtDischarge: 'Stable / Improved',
          summary: foundDischarge.summary || ''
        };
      }

      setClinicalRecord(record);
      setSelectedDayIndex(1);
      setAuditList(getPatientAuditHistory(foundPatient.patientId || lookupId));

    } catch (err) {
      console.error('Error fetching patient summary:', err);
      setError('Unable to fetch patient record from server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  // Auto-search if IP was passed in URL query param
  useEffect(() => {
    const ipParam = searchParams.get('ip');
    if (ipParam) {
      handleFindPatient(ipParam);
    }
  }, []);

  // Save clinical updates with audit log
  const handleSaveClinicalRecord = (actionDescription, updatedBy = 'Duty Nurse') => {
    if (!patientData || !clinicalRecord) return;
    const ok = savePatientClinicalRecord(patientData.patientId, clinicalRecord, actionDescription, updatedBy);
    if (ok) {
      setAuditList(getPatientAuditHistory(patientData.patientId));
      showToast('Record saved successfully with audit history!');
    }
  };

  // Add extra treatment day manually (e.g. Day 11, Day 12)
  const handleAddDay = () => {
    if (!clinicalRecord) return;
    const currentDays = clinicalRecord.days || [];
    const nextDayIndex = currentDays.length + 1;
    
    const baseDate = patientData?.admissionDate ? new Date(patientData.admissionDate) : new Date();
    baseDate.setDate(baseDate.getDate() + (nextDayIndex - 1));
    const newDayObj = createDefaultShiftsForDay(nextDayIndex, formatDateStr(baseDate));

    const updated = {
      ...clinicalRecord,
      days: [...currentDays, newDayObj]
    };
    setClinicalRecord(updated);
    setSelectedDayIndex(nextDayIndex);
    handleSaveClinicalRecord(`Added Treatment Day ${nextDayIndex}`);
  };

  // Add medicine row to treatment plan
  const handleAddMedicine = () => {
    if (!clinicalRecord) return;
    const medicines = clinicalRecord.treatmentPlan?.medicines || [];
    setClinicalRecord({
      ...clinicalRecord,
      treatmentPlan: {
        ...clinicalRecord.treatmentPlan,
        medicines: [...medicines, { name: '', dose: '', route: 'Oral', frequency: 'TID', remarks: '' }]
      }
    });
  };

  // Remove medicine row
  const handleRemoveMedicine = (idx) => {
    if (!clinicalRecord) return;
    const medicines = [...(clinicalRecord.treatmentPlan?.medicines || [])];
    medicines.splice(idx, 1);
    setClinicalRecord({
      ...clinicalRecord,
      treatmentPlan: {
        ...clinicalRecord.treatmentPlan,
        medicines
      }
    });
  };

  // Add investigation
  const handleAddInvestigation = (e) => {
    e.preventDefault();
    if (!newInv.testName.trim()) {
      alert('Please enter the Test Name / Investigation Name');
      return;
    }
    const investigations = clinicalRecord.investigations || [];
    const entry = {
      ...newInv,
      id: Date.now()
    };
    const updated = {
      ...clinicalRecord,
      investigations: [entry, ...investigations]
    };
    setClinicalRecord(updated);
    setNewInv({
      date: formatDateStr(new Date()),
      type: 'Blood Test',
      testName: '',
      indication: '',
      result: '',
      interpretation: '',
      actionTaken: ''
    });
    handleSaveClinicalRecord(`Logged ${newInv.type}: ${newInv.testName}`);
  };

  // Extract strictly typed / recorded Question-and-Answer items (NO auto-filled boilerplate)
  const getStructuredQAList = () => {
    if (!patientData) return [];
    const qa = [];

    const diag = clinicalRecord?.diagnosis;
    if (diag) {
      if (diag.identifiedDisease && diag.identifiedDisease.trim()) {
        qa.push({
          question: 'அடையாளம் காணப்பட்ட நோய் (Identified Disease):',
          answer: diag.identifiedDisease.trim()
        });
      }
      if (diag.provisionalDiagnosis && diag.provisionalDiagnosis.trim()) {
        qa.push({
          question: 'தற்காலிக நோய் நிர்ணயம் (Provisional Diagnosis):',
          answer: diag.provisionalDiagnosis.trim()
        });
      }
      if (diag.finalDiagnosis && diag.finalDiagnosis.trim()) {
        qa.push({
          question: 'இறுதி நோய் நிர்ணயம் (Final Diagnosis):',
          answer: diag.finalDiagnosis.trim()
        });
      }
      if (diag.currentClinicalCondition && diag.currentClinicalCondition.trim()) {
        qa.push({
          question: 'தற்போதைய உடல் நிலை (Current Clinical Condition):',
          answer: diag.currentClinicalCondition.trim()
        });
      }
      if (diag.clinicalAssessment && diag.clinicalAssessment.trim()) {
        qa.push({
          question: 'மருத்துவரின் விரிவான மதிப்பீடு (Physician Clinical Assessment):',
          answer: diag.clinicalAssessment.trim()
        });
      }
    }

    const plan = clinicalRecord?.treatmentPlan;
    if (plan) {
      if (plan.todayTreatment && plan.todayTreatment.trim()) {
        qa.push({
          question: 'சிகிச்சை நெறிமுறை (Treatment Protocol & Orders):',
          answer: plan.todayTreatment.trim()
        });
      }
      const activeMeds = (plan.medicines || []).filter(m => m.name && m.name.trim());
      if (activeMeds.length > 0) {
        qa.push({
          question: 'பரிந்துரைக்கப்பட்ட மருந்துகள் (Prescribed Medications):',
          answer: activeMeds.map(m => `${m.name.trim()} (${m.dose || ''} ${m.route || ''} ${m.frequency || ''})`.trim()).join(', ')
        });
      }
      if (plan.doctorInstructions && plan.doctorInstructions.trim()) {
        qa.push({
          question: 'மருத்துவர் வழிகாட்டுதல் (Doctor Instructions):',
          answer: plan.doctorInstructions.trim()
        });
      }
    }

    const days = clinicalRecord?.days || [];
    days.forEach((d) => {
      ['morning', 'afternoon', 'night'].forEach((shiftKey) => {
        const shift = d.shifts?.[shiftKey];
        if (!shift) return;
        const shiftLabel = shiftKey === 'morning' ? 'காலை பணி / Morning Shift' : shiftKey === 'afternoon' ? 'மதியம் பணி / Afternoon Shift' : 'இரவு பணி / Night Shift';
        const parts = [];
        if (shift.bloodPressure && shift.bloodPressure.trim()) parts.push(`BP: ${shift.bloodPressure.trim()}`);
        if (shift.pulseRate && shift.pulseRate.trim()) parts.push(`Pulse: ${shift.pulseRate.trim()}`);
        if (shift.temperature && shift.temperature.trim()) parts.push(`Temp: ${shift.temperature.trim()}`);
        if (shift.patientCondition && shift.patientCondition.trim()) parts.push(`Condition: ${shift.patientCondition.trim()}`);
        if (shift.medicineGiven && shift.medicineGiven.trim()) parts.push(`Medicine Given: ${shift.medicineGiven.trim()}`);
        if (shift.injectionGiven && shift.injectionGiven.trim()) parts.push(`Injection Given: ${shift.injectionGiven.trim()}`);
        if (shift.bloodTestCollected) {
          const tests = (shift.selectedBloodTests && shift.selectedBloodTests.length > 0)
            ? shift.selectedBloodTests.join(', ')
            : 'Collected';
          parts.push(`Blood Tests: ${tests}${shift.otherBloodTest ? ` (${shift.otherBloodTest.trim()})` : ''}`);
        }
        if (shift.doctorInstruction && shift.doctorInstruction.trim()) parts.push(`Instruction / Notes: ${shift.doctorInstruction.trim()}`);

        if (parts.length > 0) {
          qa.push({
            question: `நாள் ${d.day} (${d.date}) - ${shiftLabel}:`,
            answer: parts.join(' | ')
          });
        }
      });
    });

    const invs = clinicalRecord?.investigations || [];
    invs.forEach((inv, idx) => {
      if (inv.testName || inv.result || inv.interpretation || inv.actionTaken) {
        const parts = [];
        if (inv.indication && inv.indication.trim()) parts.push(`Indication: ${inv.indication.trim()}`);
        if (inv.result && inv.result.trim()) parts.push(`Result: ${inv.result.trim()}`);
        if (inv.interpretation && inv.interpretation.trim()) parts.push(`Interpretation: ${inv.interpretation.trim()}`);
        if (inv.actionTaken && inv.actionTaken.trim()) parts.push(`Action Taken: ${inv.actionTaken.trim()}`);
        qa.push({
          question: `ஆய்வகப் பரிசோதனை ${idx + 1} (${inv.type || 'Investigation'} - ${inv.testName || 'Test'}, Date: ${inv.date || '-'}):`,
          answer: parts.length > 0 ? parts.join(' | ') : 'Recorded'
        });
      }
    });

    const dis = clinicalRecord?.discharge?.dischargeDate ? clinicalRecord.discharge : dischargeData;
    if (dis && (dis.dischargeDate || dis.dischargeType)) {
      if (dis.dischargeDate) {
        qa.push({
          question: 'வெளியேற்ற தேதி & நேரம் (Discharge Date & Time):',
          answer: `${formatDateDDMMYYYY(dis.dischargeDate)}${dis.dischargeTime ? ` at ${formatTime12(dis.dischargeTime)}` : ''}`
        });
      }
      if (dis.dischargeType && dis.dischargeType.trim()) {
        qa.push({
          question: 'வெளியேற்ற வகை (Discharge Disposition Type):',
          answer: dis.dischargeType.trim()
        });
      }
      if (dis.conditionAtDischarge && dis.conditionAtDischarge.trim()) {
        qa.push({
          question: 'வெளியேற்றத்தின் போது நிலை (Condition at Discharge):',
          answer: dis.conditionAtDischarge.trim()
        });
      }
      if (dis.dischargeAdvice && dis.dischargeAdvice.trim()) {
        qa.push({
          question: 'வெளியேற்ற அறிவுரைகள் (Discharge Advice & Take-Home Medications):',
          answer: dis.dischargeAdvice.trim()
        });
      }
      if (dis.summary && dis.summary.trim()) {
        qa.push({
          question: 'மருத்துவர் வெளியேற்ற குறிப்புகள் (Physician Discharge Remarks & Summary):',
          answer: dis.summary.trim()
        });
      }
    }

    return qa;
  };

  // Synthesize Q&A Narrative for clipboard copy without auto-filled filler
  const getNarrativeSummary = () => {
    const list = getStructuredQAList();
    if (list.length === 0) {
      return 'இன்னும் விவரங்கள் பதிவு செய்யப்படவில்லை. (No typed clinical observations recorded yet).';
    }
    return list.map((item, idx) => `${idx + 1}. ${item.question}\n   ${item.answer}`).join('\n\n');
  };

  // Copy narrative to clipboard
  const handleCopyNarrative = async () => {
    const text = getNarrativeSummary();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  // Clean Print
  const handlePrint = () => {
    window.print();
  };

  // Download High-Quality Comprehensive PDF Report (No black block, summary at end, Q&A format)
  const handleDownloadPdf = () => {
    if (!patientData) return;

    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();

      // Register Noto Sans Tamil Unicode Font for clear, uncorrupted Tamil & English
      if (NOTO_SANS_TAMIL_BASE64) {
        doc.addFileToVFS('NotoSansTamil.ttf', NOTO_SANS_TAMIL_BASE64);
        doc.addFont('NotoSansTamil.ttf', 'NotoSansTamil', 'normal');
        doc.addFont('NotoSansTamil.ttf', 'NotoSansTamil', 'bold');
        doc.setFont('NotoSansTamil');
      }

      const activeFont = NOTO_SANS_TAMIL_BASE64 ? 'NotoSansTamil' : 'helvetica';

      // Top Header Banner - Clean Hospital Letterhead (NO Black Block)
      doc.setFillColor(240, 249, 255); // Light sky-50 (#f0f9ff)
      doc.roundedRect(10, 8, pageWidth - 20, 26, 2, 2, 'F');
      doc.setDrawColor(2, 132, 199);
      doc.setLineWidth(0.6);
      doc.roundedRect(10, 8, pageWidth - 20, 26, 2, 2, 'S');

      doc.setTextColor(3, 105, 161); // Medical Navy Blue (#0369a1)
      doc.setFont(activeFont, 'bold');
      doc.setFontSize(13);
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', pageWidth / 2, 15, { align: 'center' });

      doc.setFont(activeFont, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('DEPARTMENT OF HEALTH & FAMILY WELFARE • GOVERNMENT OF TAMIL NADU', pageWidth / 2, 21, { align: 'center' });

      doc.setFont(activeFont, 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      // Header subtitle with requested "- Discharge summary"
      doc.text('COMPREHENSIVE PATIENT CLINICAL & INPATIENT MEDICAL REPORT - Discharge summary', pageWidth / 2, 27, { align: 'center' });

      const isDischarged = !!(dischargeData && dischargeData.dischargeDate);
      const statusText = isDischarged ? 'DISCHARGED' : 'ACTIVE IN-PATIENT';
      
      let currentY = 40;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont(activeFont, 'bold');
      doc.text(`Patient IP No: ${patientData.patientId || 'N/A'}`, 14, currentY);
      
      doc.setFontSize(9.5);
      doc.setTextColor(isDischarged ? 16 : 2, isDischarged ? 185 : 132, isDischarged ? 129 : 199);
      doc.text(`Status: ${statusText}`, pageWidth - 14, currentY, { align: 'right' });

      currentY += 5;
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.5);
      doc.line(14, currentY, pageWidth - 14, currentY);

      // Section 1: Patient & Clinical Diagnosis Particulars (STRUCTURED FIRST)
      currentY += 6;
      doc.setTextColor(2, 132, 199);
      doc.setFontSize(10);
      doc.setFont(activeFont, 'bold');
      doc.text('1. PATIENT & CLINICAL DIAGNOSIS PARTICULARS', 14, currentY);
      currentY += 3;

      const diag = clinicalRecord?.diagnosis || {};
      const tableRows = [
        ['Patient Full Name', patientData.patientName || 'N/A', 'Admission Date & Time', `${patientData.admissionDate || 'N/A'} ${formatTime12(patientData.admissionTime)}`],
        ['Age / Gender', `${patientData.age !== undefined && patientData.age !== null ? patientData.age : 'N/A'} Yrs / ${patientData.gender || 'N/A'}`, 'Admitted Ward', patientData.wardName || 'N/A'],
        ['IP No / Case Type', `${patientData.patientId || 'N/A'} / ${patientData.caseType || 'N/A'}`, 'Attender / Relative', patientData.motherName || 'N/A'],
        ['Identified Disease', diag.identifiedDisease || 'N/A', 'Provisional Diagnosis', diag.provisionalDiagnosis || 'N/A'],
        ['Final Diagnosis', diag.finalDiagnosis || 'N/A', 'Condition at Evaluation', diag.currentClinicalCondition || 'Stable']
      ];

      autoTable(doc, {
        startY: currentY,
        head: [['Field', 'Details', 'Field', 'Details']],
        body: tableRows,
        theme: 'grid',
        styles: { font: activeFont, fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
        headStyles: { font: activeFont, fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold' },
        columnStyles: { 0: { fontStyle: 'bold', width: 38 }, 1: { width: 55 }, 2: { fontStyle: 'bold', width: 42 }, 3: { width: 55 } }
      });

      let nextY = doc.lastAutoTable.finalY + 6;

      // Section 2: Discharge & Clinical Disposition Particulars (STRUCTURED SECOND)
      const dis = clinicalRecord?.discharge?.dischargeDate ? clinicalRecord.discharge : dischargeData;
      if (dis && (dis.dischargeDate || dis.dischargeType)) {
        if (nextY > 230) {
          doc.addPage();
          nextY = 20;
        }

        doc.setTextColor(2, 132, 199);
        doc.setFontSize(10);
        doc.setFont(activeFont, 'bold');
        doc.text('2. DISCHARGE & CLINICAL DISPOSITION PARTICULARS', 14, nextY);
        nextY += 3;

        const disRows = [
          ['Discharge Date', formatDateDDMMYYYY(dis.dischargeDate) || 'Pending / In-Patient', 'Discharge Time', formatTime12(dis.dischargeTime) || '-'],
          ['Discharge Type', dis.dischargeType || 'Normal Discharge', 'Discharge Ward', dis.dischargeWard || patientData.wardName || 'N/A'],
          ['Condition at Discharge', dis.conditionAtDischarge || 'Stable / Improved', 'Discharge Registry No.', dis.dischargeNumber || '-'],
          ['Discharge Advice', dis.dischargeAdvice || 'Routine take-home medication and follow-up advice', 'Discharge Remarks', dis.summary || '-']
        ];

        autoTable(doc, {
          startY: nextY,
          head: [['Field', 'Details', 'Field', 'Details']],
          body: disRows,
          theme: 'grid',
          styles: { font: activeFont, fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
          headStyles: { font: activeFont, fillColor: [5, 150, 105], textColor: [255, 255, 255], fontStyle: 'bold' },
          columnStyles: { 0: { fontStyle: 'bold', width: 38 }, 1: { width: 55 }, 2: { fontStyle: 'bold', width: 42 }, 3: { width: 55 } }
        });

        nextY = doc.lastAutoTable.finalY + 6;
      }

      // Section 3: Diagnostic Investigations (STRUCTURED THIRD)
      const invs = clinicalRecord?.investigations || [];
      if (invs.length > 0) {
        if (nextY > 230) {
          doc.addPage();
          nextY = 20;
        }

        doc.setTextColor(2, 132, 199);
        doc.setFontSize(10);
        doc.setFont(activeFont, 'bold');
        doc.text('3. LABORATORY & DIAGNOSTIC INVESTIGATIONS', 14, nextY);
        nextY += 3;

        const invRows = invs.map(i => [i.date, i.type, i.testName, i.indication || '-', i.result || '-', i.interpretation || '-', i.actionTaken || '-']);

        autoTable(doc, {
          startY: nextY,
          head: [['Date', 'Type', 'Test Name', 'Indication', 'Result / Findings', 'Interpretation', 'Action Taken']],
          body: invRows,
          theme: 'grid',
          styles: { font: activeFont, fontSize: 7.5, cellPadding: 2 },
          headStyles: { font: activeFont, fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: 'bold' }
        });

        nextY = doc.lastAutoTable.finalY + 6;
      }

      // Section 4: Clinical Summary Report (Flows naturally on Page 1 without empty gap)
      // Only include questions where answers were actually typed (No auto-fill filler)
      const qaList = getStructuredQAList();
      
      // Only advance to Page 2 if remaining space on Page 1 is truly too small
      if (nextY > 235) {
        doc.addPage();
        nextY = 20;
      }

      doc.setTextColor(2, 132, 199);
      doc.setFontSize(10);
      doc.setFont(activeFont, 'bold');
      doc.text('4. COMPLETE CLINICAL SUMMARY REPORT (TYPED OBSERVATIONS & NOTES)', 14, nextY);
      nextY += 5.5;

      if (qaList.length === 0) {
        doc.setFont(activeFont, 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text('இன்னும் விவரங்கள் பதிவு செய்யப்படவில்லை. / No typed clinical observations recorded yet.', 14, nextY);
        nextY += 12;
      } else {
        qaList.forEach((item, index) => {
          const splitQuestion = doc.splitTextToSize(`${index + 1}. ${item.question}`, pageWidth - 28);
          const splitAnswer = doc.splitTextToSize(item.answer, pageWidth - 32);
          const totalHeight = (splitQuestion.length * 4.2) + (splitAnswer.length * 4.2) + 6.5;

          // Seamless page break only when needed
          if (nextY + totalHeight > 268) {
            doc.addPage();
            nextY = 20;
          }

          // Question line (Clear Tamil & English)
          doc.setFont(activeFont, 'bold');
          doc.setFontSize(9);
          doc.setTextColor(3, 105, 161);
          doc.text(splitQuestion, 14, nextY);
          nextY += (splitQuestion.length * 4.2) + 2;

          // Answer line with generous vertical spacing before next question
          doc.setFont(activeFont, 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(30, 41, 59);
          doc.text(splitAnswer, 18, nextY);
          nextY += (splitAnswer.length * 4.2) + 5.5; // Generous vertical gap before next question
        });
      }

      // Official Signatures
      if (nextY > 245) {
        doc.addPage();
        nextY = 25;
      }

      doc.setDrawColor(203, 213, 225);
      doc.line(14, nextY + 14, 65, nextY + 14);
      doc.line(pageWidth - 70, nextY + 14, pageWidth - 14, nextY + 14);

      doc.setFontSize(8);
      doc.setFont(activeFont, 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('Prepared By / Staff Nurse', 14, nextY + 18);
      doc.text('Medical Officer / Duty Doctor', pageWidth - 14, nextY + 18, { align: 'right' });

      doc.setFont(activeFont, 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Medical Records Section, GH Virudhachalam', 14, nextY + 22);
      doc.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, pageWidth - 14, nextY + 22, { align: 'right' });

      doc.save(`Patient_Summary_${patientData.patientId || 'Report'}.pdf`);
    } catch (e) {
      console.error('Failed to generate PDF:', e);
      alert('Unable to generate PDF. You can also use the "Print Summary" button.');
    }
  };

  const isDischarged = !!(dischargeData && dischargeData.dischargeDate);
  const currentDaysList = clinicalRecord?.days || [];
  const currentDayData = currentDaysList.find(d => d.day === selectedDayIndex) || currentDaysList[0] || null;
  const qaList = getStructuredQAList();

  return (
    <div className="summary-portal-wrapper">
      {/* Mobile Toggle Button */}
      <button 
        type="button" 
        className="summary-menu-btn" 
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        title="Toggle Menu"
      >
        {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="summary-toast-success">
          <CheckCircle2 size={20} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Dedicated Left Sidebar - STRICTLY LEAN MENU WITH CORRECTIONS */}
      <aside className={`summary-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="summary-sidebar-header">
          <img src="/new_logo.jpg" alt="GHVDM Logo" />
          <div className="summary-sidebar-header-text">
            <h2>Patient Summary</h2>
            <p>GH Virudhachalam</p>
          </div>
        </div>

        <nav className="summary-sidebar-nav">
          <div className="summary-section-title">PATIENT MANAGEMENT</div>
          
          {/* Patient Summary (Report) */}
          <a 
            href="#" 
            className={`summary-nav-item ${mainMode === 'SUMMARY' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setMainMode('SUMMARY'); setIsSidebarOpen(false); }}
          >
            <FileText size={19} /> Patient Summary
          </a>

          {/* Patient summary entry (Green Highlighted item) */}
          <a 
            href="#" 
            className={`summary-nav-item ${mainMode === 'ENTRY' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setMainMode('ENTRY'); setIsSidebarOpen(false); }}
          >
            <Edit3 size={19} /> Patient summary entry
          </a>

          {/* Patient Records Source Access */}
          <Link 
            to="/admin?tab=RECORDS" 
            className="summary-nav-item" 
            onClick={() => setIsSidebarOpen(false)}
          >
            <FolderOpen size={19} /> Patient Records
          </Link>
        </nav>

        <div className="summary-sidebar-footer">
          <button 
            type="button" 
            className="summary-exit-btn" 
            onClick={() => navigate('/departments')}
          >
            <LogOut size={18} /> Exit Portal
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="summary-main">
        {/* Breadcrumb & Page Header */}
        <div className="summary-page-header">
          <div className="summary-breadcrumb">
            <Link to="/departments">Departments</Link>
            <span>/</span>
            <span 
              onClick={() => setMainMode('SUMMARY')} 
              style={{ color: mainMode === 'SUMMARY' ? '#0f172a' : '#0284c7', cursor: 'pointer', fontWeight: mainMode === 'SUMMARY' ? '600' : 'normal' }}
            >
              Patient Summary
            </span>
            {mainMode === 'ENTRY' && (
              <>
                <span>/</span>
                <span style={{ color: '#059669', fontWeight: '700' }}>Patient Summary Entry</span>
              </>
            )}
          </div>

          <div className="summary-page-header-row">
            <div>
              {mainMode === 'SUMMARY' ? (
                <>
                  <h1>
                    <FileText size={28} color="#0284c7" />
                    Patient Summary
                  </h1>
                  <p>Search patient by IP No. to generate and print comprehensive clinical narrative summary reports.</p>
                </>
              ) : (
                <>
                  <h1>
                    <Edit3 size={28} color="#059669" />
                    Patient Summary Entry
                  </h1>
                  <p>Record daily 3-shift treatments, vital signs, diagnosis, medications, and laboratory investigations.</p>
                </>
              )}
            </div>

            {/* Quick Toggle Button between Summary Report and Entry */}
            {patientData && (
              <div>
                {mainMode === 'SUMMARY' ? (
                  <button 
                    type="button" 
                    className="summary-action-btn entry-highlight-btn"
                    onClick={() => setMainMode('ENTRY')}
                    style={{ padding: '0.65rem 1.25rem', fontSize: '0.95rem' }}
                  >
                    <Edit3 size={17} /> Patient summary entry
                  </button>
                ) : (
                  <button 
                    type="button" 
                    className="summary-action-btn primary"
                    onClick={() => setMainMode('SUMMARY')}
                    style={{ padding: '0.65rem 1.25rem', fontSize: '0.95rem' }}
                  >
                    <FileText size={17} /> View Patient Summary
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Search Box Card */}
        <div className="summary-search-card">
          <div className="summary-search-card-title">
            <Search size={18} color="#0284c7" />
            Enter Patient IP Number / No.
          </div>

          <form 
            className="summary-search-form" 
            onSubmit={(e) => {
              e.preventDefault();
              handleFindPatient();
            }}
          >
            <div className="summary-search-input-wrap">
              <Search size={20} />
              <input 
                type="text" 
                className="summary-search-input" 
                placeholder="Enter Patient No. or IP No. (e.g. 2026-27272 or 27272)"
                value={searchIp}
                onChange={(e) => setSearchIp(e.target.value)}
                autoFocus
              />
            </div>

            <button 
              type="submit" 
              className="summary-find-btn" 
              disabled={loading}
            >
              {loading ? (
                <>Searching...</>
              ) : (
                <>
                  <Search size={18} /> Find Patient
                </>
              )}
            </button>

            {patientData && (
              <button 
                type="button" 
                className="summary-clear-btn" 
                onClick={() => {
                  setSearchIp('');
                  setPatientData(null);
                  setDischargeData(null);
                  setClinicalRecord(null);
                  setError('');
                }}
              >
                <RotateCcw size={16} /> Clear
              </button>
            )}
          </form>

          {recentSearches.length > 0 && (
            <div className="summary-search-hints">
              <span>Recent Lookups:</span>
              {recentSearches.map((ip) => (
                <button 
                  key={ip} 
                  type="button" 
                  className="summary-chip"
                  onClick={() => {
                    setSearchIp(ip);
                    handleFindPatient(ip);
                  }}
                >
                  {ip}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="summary-error-alert">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* Empty State / Welcome */}
        {!patientData && !loading && !error && (
          <div className="summary-welcome-box">
            <div className="summary-welcome-icon">
              <FileText size={32} />
            </div>
            <h3>Ready for Patient Summary & Treatment Tracking</h3>
            <p>
              Type the patient IP Number above (e.g. <strong>2026-27975</strong> or <strong>27975</strong>) and click <strong>Find Patient</strong> to open the full narrative summary or record daily 3-shift treatments.
            </p>
          </div>
        )}

        {/* ============================================================== */}
        {/* MODE 1: PATIENT SUMMARY (REPORT VIEW)                          */}
        {/* ============================================================== */}
        {patientData && clinicalRecord && mainMode === 'SUMMARY' && (
          <div className="summary-report-card">
            <div className="summary-report-header">
              <div className="summary-report-branding">
                <img src="/new_logo.jpg" alt="GH Virudhachalam Logo" />
                <div className="summary-report-title">
                  <h2>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
                  <p>Department of Health & Family Welfare • Clinical Inpatient Medical Report - Discharge summary</p>
                </div>
              </div>

              <div>
                <span className={`summary-status-badge ${isDischarged ? 'discharged' : 'active'}`}>
                  <ShieldCheck size={16} />
                  {isDischarged ? 'DISCHARGED' : 'CURRENTLY ACTIVE IN-PATIENT'}
                </span>
              </div>
            </div>

            {/* Action Toolbar with highlighted "Patient summary entry" button (need) */}
            <div className="summary-action-toolbar">
              <div style={{ fontSize: '0.9rem', color: '#475569', fontWeight: '600' }}>
                IP No: <span style={{ color: '#0284c7' }}>{patientData.patientId || 'N/A'}</span> | 
                Patient: <span style={{ color: '#0f172a' }}>{patientData.patientName || 'N/A'}</span> |
                Stay: <span style={{ color: '#0f766e' }}>{currentDaysList.length} Days ({currentDaysList.length * 3} Shifts)</span>
              </div>

              <div className="summary-action-btns">
                {/* Highlighted Patient summary entry button requested in image */}
                <button 
                  type="button" 
                  className="summary-action-btn entry-highlight-btn" 
                  onClick={() => setMainMode('ENTRY')}
                  title="Open Patient Summary & Daily Treatment Entry"
                >
                  <Edit3 size={16} />
                  <span>Patient summary entry</span>
                </button>

                <button 
                  type="button" 
                  className="summary-action-btn" 
                  onClick={handleCopyNarrative}
                  title="Copy full paragraph narrative summary to clipboard"
                >
                  {copied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                  <span>{copied ? 'Copied to Clipboard!' : 'Copy Narrative'}</span>
                </button>

                <button 
                  type="button" 
                  className="summary-action-btn primary" 
                  onClick={handlePrint}
                  title="Print official hospital letterhead report"
                >
                  <Printer size={16} />
                  <span>Print Summary</span>
                </button>

                <button 
                  type="button" 
                  className="summary-action-btn primary" 
                  onClick={handleDownloadPdf}
                  title="Download clean PDF document"
                >
                  <Download size={16} />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>

            {/* Report Body */}
            <div className="summary-report-body">
              {/* Quick Metrics Bar */}
              <div className="summary-metrics-grid">
                <div className="summary-metric-card">
                  <div className="summary-metric-icon">
                    <User size={22} />
                  </div>
                  <div className="summary-metric-content">
                    <p>Patient / Age / Sex</p>
                    <h4>{patientData.patientName || 'N/A'} ({patientData.age || '0'}y / {patientData.gender || 'N/A'})</h4>
                  </div>
                </div>

                <div className="summary-metric-card">
                  <div className="summary-metric-icon">
                    <Building2 size={22} />
                  </div>
                  <div className="summary-metric-content">
                    <p>Admission Ward</p>
                    <h4>{patientData.wardName || 'N/A'}</h4>
                  </div>
                </div>

                <div className="summary-metric-card">
                  <div className="summary-metric-icon">
                    <Calendar size={22} />
                  </div>
                  <div className="summary-metric-content">
                    <p>Admission Date & Time</p>
                    <h4>{patientData.admissionDate || 'N/A'} ({formatTime12(patientData.admissionTime)})</h4>
                  </div>
                </div>

                <div className="summary-metric-card">
                  <div className="summary-metric-icon" style={{ backgroundColor: isDischarged ? '#dcfce7' : '#fef3c7', color: isDischarged ? '#16a34a' : '#d97706' }}>
                    <Activity size={22} />
                  </div>
                  <div className="summary-metric-content">
                    <p>Discharge / Current Status</p>
                    <h4>{isDischarged ? (dischargeData.dischargeType || 'Discharged') : 'Under Active Treatment'}</h4>
                  </div>
                </div>
              </div>

              {/* Section 1: Structured Patient Demographics & Clinical Diagnosis Particulars */}
              <div className="summary-breakdown-section">
                <div className="summary-section-heading">
                  <User size={18} color="#0284c7" />
                  1. Patient Demographics & Clinical Diagnosis Record (நோயாளி & நோய் விவரங்கள்)
                </div>
                <div className="summary-details-grid">
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Full Name</span>
                    <span className="summary-detail-value">{patientData.patientName || 'N/A'}</span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">IP Number</span>
                    <span className="summary-detail-value" style={{ color: '#0284c7' }}>{patientData.patientId || 'N/A'}</span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Age & Gender</span>
                    <span className="summary-detail-value">{patientData.age} Years / {patientData.gender}</span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Contact Mobile</span>
                    <span className="summary-detail-value">{patientData.mobileNo || 'None recorded'}</span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Case Type & AR No</span>
                    <span className="summary-detail-value">{patientData.caseType || 'NON MLC'} {patientData.arNo ? `(${patientData.arNo})` : ''}</span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Attender / Relative</span>
                    <span className="summary-detail-value">{patientData.motherName || 'N/A'}</span>
                  </div>
                  <div className="summary-detail-item" style={{ gridColumn: '1 / -1' }}>
                    <span className="summary-detail-label">Full Address</span>
                    <span className="summary-detail-value">{(patientData.address || 'Virudhachalam, Cuddalore, Tamil Nadu').replace(/[?]/g, '')}</span>
                  </div>
                  {/* Diagnosis Details */}
                  {clinicalRecord?.diagnosis && (
                    <>
                      <div className="summary-detail-item">
                        <span className="summary-detail-label">Identified Disease</span>
                        <span className="summary-detail-value" style={{ color: '#0284c7', fontWeight: 600 }}>{clinicalRecord.diagnosis.identifiedDisease || 'N/A'}</span>
                      </div>
                      <div className="summary-detail-item">
                        <span className="summary-detail-label">Provisional Diagnosis</span>
                        <span className="summary-detail-value">{clinicalRecord.diagnosis.provisionalDiagnosis || 'N/A'}</span>
                      </div>
                      <div className="summary-detail-item">
                        <span className="summary-detail-label">Final Diagnosis</span>
                        <span className="summary-detail-value" style={{ fontWeight: 600 }}>{clinicalRecord.diagnosis.finalDiagnosis || 'N/A'}</span>
                      </div>
                      <div className="summary-detail-item">
                        <span className="summary-detail-label">Condition at Evaluation</span>
                        <span className="summary-detail-value">{clinicalRecord.diagnosis.currentClinicalCondition || 'Stable'}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Section 2: Discharge & Clinical Disposition Details */}
              <div className="summary-breakdown-section" style={{ marginTop: '1.25rem' }}>
                <div className="summary-section-heading">
                  <LogOut size={18} color="#059669" />
                  2. Discharge & Clinical Disposition Details (வெளியேற்ற விவரங்கள்)
                </div>
                <div className="summary-details-grid">
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Discharge Date</span>
                    <span className="summary-detail-value" style={{ color: (clinicalRecord?.discharge?.dischargeDate || dischargeData?.dischargeDate) ? '#059669' : '#64748b', fontWeight: 700 }}>
                      {clinicalRecord?.discharge?.dischargeDate ? formatDateDDMMYYYY(clinicalRecord.discharge.dischargeDate) : (dischargeData?.dischargeDate ? formatDateDDMMYYYY(dischargeData.dischargeDate) : 'Not Discharged / Under Active Treatment')}
                    </span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Discharge Time</span>
                    <span className="summary-detail-value">
                      {clinicalRecord?.discharge?.dischargeTime ? formatTime12(clinicalRecord.discharge.dischargeTime) : (dischargeData?.dischargeTime ? formatTime12(dischargeData.dischargeTime) : '-')}
                    </span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Discharge Type</span>
                    <span className="summary-detail-value" style={{ fontWeight: 600 }}>
                      {clinicalRecord?.discharge?.dischargeType || dischargeData?.dischargeType || 'Normal Discharge'}
                    </span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Discharge Ward</span>
                    <span className="summary-detail-value">
                      {clinicalRecord?.discharge?.dischargeWard || dischargeData?.dischargeWard || patientData.wardName || 'N/A'}
                    </span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Condition at Discharge</span>
                    <span className="summary-detail-value">
                      {clinicalRecord?.discharge?.conditionAtDischarge || dischargeData?.conditionAtDischarge || 'Stable / Improved'}
                    </span>
                  </div>
                  <div className="summary-detail-item">
                    <span className="summary-detail-label">Discharge Registry No</span>
                    <span className="summary-detail-value">
                      {clinicalRecord?.discharge?.dischargeNumber || dischargeData?.dischargeNumber || '-'}
                    </span>
                  </div>
                  <div className="summary-detail-item" style={{ gridColumn: '1 / -1' }}>
                    <span className="summary-detail-label">Discharge Advice & Take-Home Medications</span>
                    <span className="summary-detail-value">
                      {clinicalRecord?.discharge?.dischargeAdvice || dischargeData?.dischargeAdvice || 'As advised by attending physician upon discharge evaluation.'}
                    </span>
                  </div>
                  <div className="summary-detail-item" style={{ gridColumn: '1 / -1' }}>
                    <span className="summary-detail-label">Physician Discharge Remarks / Summary</span>
                    <span className="summary-detail-value">
                      {clinicalRecord?.discharge?.summary || dischargeData?.summary || 'Under continuous clinical inpatient care.'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 3: Diagnostic Investigations (If Any) */}
              {clinicalRecord?.investigations && clinicalRecord.investigations.length > 0 && (
                <div className="summary-breakdown-section" style={{ marginTop: '1.25rem' }}>
                  <div className="summary-section-heading">
                    <Activity size={18} color="#0891b2" />
                    3. Laboratory & Diagnostic Investigations (ஆய்வகப் பரிசோதனைகள்)
                  </div>
                  <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f0fdfa', borderBottom: '2px solid #0891b2', textAlign: 'left' }}>
                          <th style={{ padding: '0.6rem 0.75rem' }}>Date</th>
                          <th style={{ padding: '0.6rem 0.75rem' }}>Type</th>
                          <th style={{ padding: '0.6rem 0.75rem' }}>Test Name</th>
                          <th style={{ padding: '0.6rem 0.75rem' }}>Result / Findings</th>
                          <th style={{ padding: '0.6rem 0.75rem' }}>Interpretation</th>
                          <th style={{ padding: '0.6rem 0.75rem' }}>Action Taken</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clinicalRecord.investigations.map((inv, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                            <td style={{ padding: '0.55rem 0.75rem', fontWeight: 600 }}>{inv.date}</td>
                            <td style={{ padding: '0.55rem 0.75rem' }}>{inv.type}</td>
                            <td style={{ padding: '0.55rem 0.75rem', fontWeight: 600, color: '#0369a1' }}>{inv.testName}</td>
                            <td style={{ padding: '0.55rem 0.75rem' }}>{inv.result || '-'}</td>
                            <td style={{ padding: '0.55rem 0.75rem' }}>{inv.interpretation || '-'}</td>
                            <td style={{ padding: '0.55rem 0.75rem' }}>{inv.actionTaken || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Section 4: Clinical Summary Report (AT THE END - Question & Answer Format with Generous Spacing) */}
              <div className="summary-narrative-box" style={{ marginTop: '1.5rem', marginBottom: '2rem' }}>
                <div className="summary-narrative-header">
                  <h3>
                    <FileText size={20} />
                    4. Clinical Summary & Recorded Observations (மருத்துவச் சுருக்கம் & பதிவுகள்)
                  </h3>
                </div>
                {qaList.length > 0 ? (
                  <div className="summary-qa-container">
                    {qaList.map((item, idx) => (
                      <div key={idx} className="summary-qa-item">
                        <div className="summary-qa-question">
                          <span className="summary-qa-number">{idx + 1}.</span>
                          <span>{item.question}</span>
                        </div>
                        <div className="summary-qa-answer">
                          {item.answer}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="summary-narrative-empty">
                    இன்னும் குறிப்புகள் / பதில்கள் எதுவும் பதிவு செய்யப்படவில்லை. ("Patient summary entry" பக்கத்தில் சென்று விவரங்களை பதிவு செய்யவும்).
                  </p>
                )}
              </div>

              {/* Official Signature Lines for Print & Official Record */}
              <div className="summary-signature-row">
                <div className="summary-signature-box">
                  <div className="summary-signature-line" />
                  <div className="summary-signature-title">Prepared By / Staff Nurse</div>
                  <div className="summary-signature-dept">Inpatient Records Section</div>
                </div>

                <div className="summary-signature-box">
                  <div className="summary-signature-line" />
                  <div className="summary-signature-title">Medical Officer / Duty Doctor</div>
                  <div className="summary-signature-dept">Government Hospital, Virudhachalam</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* MODE 2: PATIENT SUMMARY ENTRY (TREATMENT & SHIFTS WORKFLOW)   */}
        {/* ============================================================== */}
        {patientData && clinicalRecord && mainMode === 'ENTRY' && (
          <div>
            {/* Entry Sub-Tabs */}
            <div className="summary-tabs-nav">
              <button 
                type="button" 
                className={`summary-tab-btn ${entryTab === 'SHIFTS' ? 'active' : ''}`}
                onClick={() => setEntryTab('SHIFTS')}
              >
                <Clock3 size={17} /> 1. Daily 3-Shift Tracking ({currentDaysList.length} Days / {currentDaysList.length * 3} Shifts)
              </button>

              <button 
                type="button" 
                className={`summary-tab-btn ${entryTab === 'DIAGNOSIS' ? 'active' : ''}`}
                onClick={() => setEntryTab('DIAGNOSIS')}
              >
                <Stethoscope size={17} /> 2. Diagnosis & Assessment
              </button>

              <button 
                type="button" 
                className={`summary-tab-btn ${entryTab === 'TREATMENT' ? 'active' : ''}`}
                onClick={() => setEntryTab('TREATMENT')}
              >
                <Pill size={17} /> 3. Daily Treatment Plan
              </button>

              <button 
                type="button" 
                className={`summary-tab-btn ${entryTab === 'INVESTIGATIONS' ? 'active' : ''}`}
                onClick={() => setEntryTab('INVESTIGATIONS')}
              >
                <FlaskConical size={17} /> 4. Investigation Tracker ({clinicalRecord.investigations?.length || 0})
              </button>

              <button 
                type="button" 
                className={`summary-tab-btn ${entryTab === 'AUDIT' ? 'active' : ''}`}
                onClick={() => setEntryTab('AUDIT')}
              >
                <History size={17} /> 5. Audit History ({auditList.length})
              </button>

              <button 
                type="button" 
                className={`summary-tab-btn ${entryTab === 'DISCHARGE' ? 'active' : ''}`}
                onClick={() => setEntryTab('DISCHARGE')}
                title="Click to open Discharge Records"
              >
                <LogOut size={17} /> 6. Discharge
              </button>
            </div>

            {/* ENTRY TAB 1: DAILY 3-SHIFT TREATMENT TRACKING */}
            {entryTab === 'SHIFTS' && (
              <div className="summary-panel-card">
                <div className="summary-section-heading">
                  <Clock3 size={20} color="#059669" />
                  Daily 3-Shift Treatment Entry (Day 1 to Day {currentDaysList.length} = {currentDaysList.length * 3} Shifts)
                </div>

                {/* Day Selector Pills Bar */}
                <div className="summary-days-selector-bar">
                  {currentDaysList.map((d) => (
                    <button
                      key={d.day}
                      type="button"
                      className={`summary-day-pill ${selectedDayIndex === d.day ? 'active' : ''}`}
                      onClick={() => setSelectedDayIndex(d.day)}
                    >
                      <span>Day {d.day}</span>
                      <small style={{ opacity: 0.85, fontSize: '0.75rem' }}>({d.date})</small>
                    </button>
                  ))}

                  <button 
                    type="button" 
                    className="summary-add-day-btn"
                    onClick={handleAddDay}
                    title="Add Next Day to Stay Schedule"
                  >
                    <Plus size={16} /> Add Day {currentDaysList.length + 1}
                  </button>
                </div>

                {/* Display 3 Shifts for the Selected Day */}
                {currentDayData && (
                  <div className="summary-shifts-grid">
                    {/* Morning Shift */}
                    <div className="summary-shift-card">
                      <div className="summary-shift-card-header morning">
                        <span>☀️ Morning Shift</span>
                        <small>06:00 AM - 02:00 PM</small>
                      </div>

                      <div className="summary-shift-body">
                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Vital Signs</label>
                          <div className="summary-vitals-row">
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="BP (120/80)"
                              value={currentDayData.shifts.morning.bloodPressure || ''}
                              onChange={(e) => {
                                currentDayData.shifts.morning.bloodPressure = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="Pulse (72)"
                              value={currentDayData.shifts.morning.pulseRate || ''}
                              onChange={(e) => {
                                currentDayData.shifts.morning.pulseRate = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="Temp (98.6°F)"
                              value={currentDayData.shifts.morning.temperature || ''}
                              onChange={(e) => {
                                currentDayData.shifts.morning.temperature = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="SpO2 (98%)"
                              value={currentDayData.shifts.morning.spo2 || ''}
                              onChange={(e) => {
                                currentDayData.shifts.morning.spo2 = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                          </div>
                        </div>

                        <div className="summary-checkbox-group">
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.morning.bloodTestCollected}
                              onChange={(e) => {
                                currentDayData.shifts.morning.bloodTestCollected = e.target.checked;
                                if (!currentDayData.shifts.morning.selectedBloodTests) {
                                  currentDayData.shifts.morning.selectedBloodTests = [];
                                }
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            Blood Test Collected
                          </label>
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.morning.xrayAdvised}
                              onChange={(e) => {
                                currentDayData.shifts.morning.xrayAdvised = e.target.checked;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            X-Ray Advised
                          </label>
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.morning.ecgCompleted}
                              onChange={(e) => {
                                currentDayData.shifts.morning.ecgCompleted = e.target.checked;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            ECG Done
                          </label>
                        </div>

                        {/* Blood Test Titles Panel */}
                        {currentDayData.shifts.morning.bloodTestCollected && (
                          <BloodTestSelector
                            shiftData={currentDayData.shifts.morning}
                            onUpdate={() => setClinicalRecord({ ...clinicalRecord })}
                          />
                        )}

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Medicine Given</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="Enter morning oral medicines given..."
                            value={currentDayData.shifts.morning.medicineGiven || ''}
                            onChange={(e) => {
                              currentDayData.shifts.morning.medicineGiven = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Injection Given</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="IV / IM injections administered..."
                            value={currentDayData.shifts.morning.injectionGiven || ''}
                            onChange={(e) => {
                              currentDayData.shifts.morning.injectionGiven = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Patient Condition & Doctor's Instructions</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="Condition notes / instructions..."
                            value={currentDayData.shifts.morning.doctorInstruction || ''}
                            onChange={(e) => {
                              currentDayData.shifts.morning.doctorInstruction = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Duty Nurse Name / Signature</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="e.g. S. Meena, Staff Nurse"
                            value={currentDayData.shifts.morning.nurseName || ''}
                            onChange={(e) => {
                              currentDayData.shifts.morning.nurseName = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Afternoon Shift */}
                    <div className="summary-shift-card">
                      <div className="summary-shift-card-header afternoon">
                        <span>🌤️ Afternoon Shift</span>
                        <small>02:00 PM - 08:00 PM</small>
                      </div>

                      <div className="summary-shift-body">
                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Vital Signs</label>
                          <div className="summary-vitals-row">
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="BP (120/80)"
                              value={currentDayData.shifts.afternoon.bloodPressure || ''}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.bloodPressure = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="Pulse (72)"
                              value={currentDayData.shifts.afternoon.pulseRate || ''}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.pulseRate = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="Temp (98.6°F)"
                              value={currentDayData.shifts.afternoon.temperature || ''}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.temperature = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="SpO2 (98%)"
                              value={currentDayData.shifts.afternoon.spo2 || ''}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.spo2 = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                          </div>
                        </div>

                        <div className="summary-checkbox-group">
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.afternoon.bloodTestCollected}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.bloodTestCollected = e.target.checked;
                                if (!currentDayData.shifts.afternoon.selectedBloodTests) {
                                  currentDayData.shifts.afternoon.selectedBloodTests = [];
                                }
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            Blood Test Collected
                          </label>
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.afternoon.xrayAdvised}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.xrayAdvised = e.target.checked;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            Scans / X-Ray Done
                          </label>
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.afternoon.ecgCompleted}
                              onChange={(e) => {
                                currentDayData.shifts.afternoon.ecgCompleted = e.target.checked;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            ECG Done
                          </label>
                        </div>

                        {/* Blood Test Titles Panel */}
                        {currentDayData.shifts.afternoon.bloodTestCollected && (
                          <BloodTestSelector
                            shiftData={currentDayData.shifts.afternoon}
                            onUpdate={() => setClinicalRecord({ ...clinicalRecord })}
                          />
                        )}

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Medicine Given</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="Enter afternoon oral medicines given..."
                            value={currentDayData.shifts.afternoon.medicineGiven || ''}
                            onChange={(e) => {
                              currentDayData.shifts.afternoon.medicineGiven = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Injection Given</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="IV / IM injections administered..."
                            value={currentDayData.shifts.afternoon.injectionGiven || ''}
                            onChange={(e) => {
                              currentDayData.shifts.afternoon.injectionGiven = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Patient Condition & Doctor's Instructions</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="Condition notes / instructions..."
                            value={currentDayData.shifts.afternoon.doctorInstruction || ''}
                            onChange={(e) => {
                              currentDayData.shifts.afternoon.doctorInstruction = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Duty Nurse Name / Signature</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="e.g. K. Vasanthi, Staff Nurse"
                            value={currentDayData.shifts.afternoon.nurseName || ''}
                            onChange={(e) => {
                              currentDayData.shifts.afternoon.nurseName = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Night Shift */}
                    <div className="summary-shift-card">
                      <div className="summary-shift-card-header night">
                        <span>🌙 Night Shift</span>
                        <small>08:00 PM - 06:00 AM</small>
                      </div>

                      <div className="summary-shift-body">
                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Vital Signs</label>
                          <div className="summary-vitals-row">
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="BP (120/80)"
                              value={currentDayData.shifts.night.bloodPressure || ''}
                              onChange={(e) => {
                                currentDayData.shifts.night.bloodPressure = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="Pulse (72)"
                              value={currentDayData.shifts.night.pulseRate || ''}
                              onChange={(e) => {
                                currentDayData.shifts.night.pulseRate = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="Temp (98.6°F)"
                              value={currentDayData.shifts.night.temperature || ''}
                              onChange={(e) => {
                                currentDayData.shifts.night.temperature = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            <input 
                              type="text" 
                              className="summary-vital-input" 
                              placeholder="SpO2 (98%)"
                              value={currentDayData.shifts.night.spo2 || ''}
                              onChange={(e) => {
                                currentDayData.shifts.night.spo2 = e.target.value;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                          </div>
                        </div>

                        <div className="summary-checkbox-group">
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.night.bloodTestCollected}
                              onChange={(e) => {
                                currentDayData.shifts.night.bloodTestCollected = e.target.checked;
                                if (!currentDayData.shifts.night.selectedBloodTests) {
                                  currentDayData.shifts.night.selectedBloodTests = [];
                                }
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            Blood Test Collected
                          </label>
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.night.xrayAdvised}
                              onChange={(e) => {
                                currentDayData.shifts.night.xrayAdvised = e.target.checked;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            X-Ray Advised
                          </label>
                          <label className="summary-checkbox-label">
                            <input 
                              type="checkbox" 
                              checked={currentDayData.shifts.night.ecgCompleted}
                              onChange={(e) => {
                                currentDayData.shifts.night.ecgCompleted = e.target.checked;
                                setClinicalRecord({ ...clinicalRecord });
                              }}
                            />
                            ECG Done
                          </label>
                        </div>

                        {/* Blood Test Titles Panel */}
                        {currentDayData.shifts.night.bloodTestCollected && (
                          <BloodTestSelector
                            shiftData={currentDayData.shifts.night}
                            onUpdate={() => setClinicalRecord({ ...clinicalRecord })}
                          />
                        )}

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Medicine Given</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="Enter night oral medicines given..."
                            value={currentDayData.shifts.night.medicineGiven || ''}
                            onChange={(e) => {
                              currentDayData.shifts.night.medicineGiven = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Injection Given</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="IV / IM injections administered..."
                            value={currentDayData.shifts.night.injectionGiven || ''}
                            onChange={(e) => {
                              currentDayData.shifts.night.injectionGiven = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Patient Condition & Doctor's Instructions</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="Condition notes / instructions..."
                            value={currentDayData.shifts.night.doctorInstruction || ''}
                            onChange={(e) => {
                              currentDayData.shifts.night.doctorInstruction = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>

                        <div>
                          <label className="summary-form-label" style={{ fontSize: '0.75rem' }}>Duty Nurse Name / Signature</label>
                          <input 
                            type="text" 
                            className="summary-form-input" 
                            placeholder="e.g. M. Lakshmi, Staff Nurse"
                            value={currentDayData.shifts.night.nurseName || ''}
                            onChange={(e) => {
                              currentDayData.shifts.night.nurseName = e.target.value;
                              setClinicalRecord({ ...clinicalRecord });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="summary-panel-footer">
                  <button 
                    type="button" 
                    className="summary-save-btn"
                    onClick={() => handleSaveClinicalRecord(`Saved Day ${selectedDayIndex} Treatment Shifts`)}
                  >
                    <Save size={18} /> Save Day {selectedDayIndex} Shifts
                  </button>
                </div>
              </div>
            )}

            {/* ENTRY TAB 2: DIAGNOSIS & ASSESSMENT */}
            {entryTab === 'DIAGNOSIS' && (
              <div className="summary-panel-card">
                <div className="summary-section-heading">
                  <Stethoscope size={20} color="#059669" />
                  Diagnosis & Clinical Assessment
                </div>

                <div className="summary-form-row">
                  <div className="summary-form-group">
                    <label className="summary-form-label">கண்டறியப்பட்ட நோய் (Identified Disease)</label>
                    <input 
                      type="text"
                      className="summary-form-input"
                      placeholder="e.g. Acute Gastroenteritis, Bronchial Asthma, Type 2 Diabetes"
                      value={clinicalRecord.diagnosis?.identifiedDisease || ''}
                      onChange={(e) => setClinicalRecord({
                        ...clinicalRecord,
                        diagnosis: { ...clinicalRecord.diagnosis, identifiedDisease: e.target.value }
                      })}
                    />
                  </div>

                  <div className="summary-form-group">
                    <label className="summary-form-label">தற்போதைய நோய்நிலை (Current Clinical Condition)</label>
                    <select
                      className="summary-form-select"
                      value={clinicalRecord.diagnosis?.currentClinicalCondition || 'Stable'}
                      onChange={(e) => setClinicalRecord({
                        ...clinicalRecord,
                        diagnosis: { ...clinicalRecord.diagnosis, currentClinicalCondition: e.target.value }
                      })}
                    >
                      <option value="Stable">Stable</option>
                      <option value="Improving">Improving</option>
                      <option value="Under Observation">Under Observation</option>
                      <option value="Critical">Critical</option>
                      <option value="Guarded">Guarded</option>
                    </select>
                  </div>
                </div>

                <div className="summary-form-row">
                  <div className="summary-form-group">
                    <label className="summary-form-label">Provisional Diagnosis</label>
                    <input 
                      type="text"
                      className="summary-form-input"
                      placeholder="Provisional Diagnosis at Admission"
                      value={clinicalRecord.diagnosis?.provisionalDiagnosis || ''}
                      onChange={(e) => setClinicalRecord({
                        ...clinicalRecord,
                        diagnosis: { ...clinicalRecord.diagnosis, provisionalDiagnosis: e.target.value }
                      })}
                    />
                  </div>

                  <div className="summary-form-group">
                    <label className="summary-form-label">Final Diagnosis</label>
                    <input 
                      type="text"
                      className="summary-form-input"
                      placeholder="Final Confirmed Diagnosis"
                      value={clinicalRecord.diagnosis?.finalDiagnosis || ''}
                      onChange={(e) => setClinicalRecord({
                        ...clinicalRecord,
                        diagnosis: { ...clinicalRecord.diagnosis, finalDiagnosis: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className="summary-form-group">
                  <label className="summary-form-label">Doctor's Clinical Assessment & Examination Notes</label>
                  <textarea 
                    rows={4}
                    className="summary-form-textarea"
                    placeholder="Enter detailed physician clinical assessment, history of presenting illness, systemic examination, and clinical impression..."
                    value={clinicalRecord.diagnosis?.clinicalAssessment || ''}
                    onChange={(e) => setClinicalRecord({
                      ...clinicalRecord,
                      diagnosis: { ...clinicalRecord.diagnosis, clinicalAssessment: e.target.value }
                    })}
                  />
                </div>

                <div className="summary-panel-footer">
                  <button 
                    type="button" 
                    className="summary-save-btn"
                    onClick={() => handleSaveClinicalRecord('Updated Diagnosis & Clinical Assessment')}
                  >
                    <Save size={18} /> Save Diagnosis & Assessment
                  </button>
                </div>
              </div>
            )}

            {/* ENTRY TAB 3: TREATMENT PLAN */}
            {entryTab === 'TREATMENT' && (
              <div className="summary-panel-card">
                <div className="summary-section-heading">
                  <Pill size={20} color="#059669" />
                  Daily Treatment Plan & Prescribed Medications
                </div>

                <div className="summary-form-group">
                  <label className="summary-form-label">இன்று செய்ய வேண்டிய சிகிச்சை (Today's Treatment Plan / Procedures)</label>
                  <textarea 
                    rows={2}
                    className="summary-form-textarea"
                    placeholder="e.g. IV Hydration, Nebulization Q6H, Wound Dressing, Continuous ECG monitoring..."
                    value={clinicalRecord.treatmentPlan?.todayTreatment || ''}
                    onChange={(e) => setClinicalRecord({
                      ...clinicalRecord,
                      treatmentPlan: { ...clinicalRecord.treatmentPlan, todayTreatment: e.target.value }
                    })}
                  />
                </div>

                <div className="summary-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                    <label className="summary-form-label" style={{ margin: 0 }}>கொடுக்க வேண்டிய மருந்துகள் (Prescribed Medications)</label>
                    <button 
                      type="button" 
                      className="summary-chip"
                      onClick={handleAddMedicine}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <Plus size={14} /> Add Medicine
                    </button>
                  </div>

                  <table className="summary-med-table">
                    <thead>
                      <tr>
                        <th>மருந்தின் பெயர் (Medicine Name)</th>
                        <th style={{ width: '120px' }}>Dose</th>
                        <th style={{ width: '130px' }}>Route</th>
                        <th style={{ width: '130px' }}>Frequency</th>
                        <th>Remarks / Instructions</th>
                        <th style={{ width: '50px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(clinicalRecord.treatmentPlan?.medicines || []).map((med, idx) => (
                        <tr key={idx}>
                          <td>
                            <input 
                              type="text" 
                              placeholder="e.g. Tab Paracetamol, Inj Ceftriaxone"
                              value={med.name || ''}
                              onChange={(e) => {
                                const meds = [...clinicalRecord.treatmentPlan.medicines];
                                meds[idx].name = e.target.value;
                                setClinicalRecord({
                                  ...clinicalRecord,
                                  treatmentPlan: { ...clinicalRecord.treatmentPlan, medicines: meds }
                                });
                              }}
                            />
                          </td>
                          <td>
                            <input 
                              type="text" 
                              placeholder="e.g. 500mg, 1g"
                              value={med.dose || ''}
                              onChange={(e) => {
                                const meds = [...clinicalRecord.treatmentPlan.medicines];
                                meds[idx].dose = e.target.value;
                                setClinicalRecord({
                                  ...clinicalRecord,
                                  treatmentPlan: { ...clinicalRecord.treatmentPlan, medicines: meds }
                                });
                              }}
                            />
                          </td>
                          <td>
                            <select
                              value={med.route || 'Oral'}
                              onChange={(e) => {
                                const meds = [...clinicalRecord.treatmentPlan.medicines];
                                meds[idx].route = e.target.value;
                                setClinicalRecord({
                                  ...clinicalRecord,
                                  treatmentPlan: { ...clinicalRecord.treatmentPlan, medicines: meds }
                                });
                              }}
                            >
                              <option value="Oral">Oral</option>
                              <option value="IV">IV</option>
                              <option value="IM">IM</option>
                              <option value="SC">SC</option>
                              <option value="Inhalation">Inhalation</option>
                              <option value="Topical">Topical</option>
                            </select>
                          </td>
                          <td>
                            <select
                              value={med.frequency || 'TID'}
                              onChange={(e) => {
                                const meds = [...clinicalRecord.treatmentPlan.medicines];
                                meds[idx].frequency = e.target.value;
                                setClinicalRecord({
                                  ...clinicalRecord,
                                  treatmentPlan: { ...clinicalRecord.treatmentPlan, medicines: meds }
                                });
                              }}
                            >
                              <option value="OD">OD (Once Daily)</option>
                              <option value="BD">BD (Twice Daily)</option>
                              <option value="TID">TID (Thrice Daily)</option>
                              <option value="QID">QID (4 Times/Day)</option>
                              <option value="SOS">SOS (As Needed)</option>
                              <option value="STAT">STAT (Immediately)</option>
                            </select>
                          </td>
                          <td>
                            <input 
                              type="text" 
                              placeholder="e.g. After Food, Slow IV infusion"
                              value={med.remarks || ''}
                              onChange={(e) => {
                                const meds = [...clinicalRecord.treatmentPlan.medicines];
                                meds[idx].remarks = e.target.value;
                                setClinicalRecord({
                                  ...clinicalRecord,
                                  treatmentPlan: { ...clinicalRecord.treatmentPlan, medicines: meds }
                                });
                              }}
                            />
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button 
                              type="button" 
                              style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}
                              onClick={() => handleRemoveMedicine(idx)}
                              title="Delete Row"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="summary-form-row">
                  <div className="summary-form-group">
                    <label className="summary-form-label">Doctor's Special Instructions</label>
                    <input 
                      type="text"
                      className="summary-form-input"
                      placeholder="Doctor's instructions for nursing staff"
                      value={clinicalRecord.treatmentPlan?.doctorInstructions || ''}
                      onChange={(e) => setClinicalRecord({
                        ...clinicalRecord,
                        treatmentPlan: { ...clinicalRecord.treatmentPlan, doctorInstructions: e.target.value }
                      })}
                    />
                  </div>

                  <div className="summary-form-group">
                    <label className="summary-form-label">அடுத்ததாக செய்ய வேண்டியது (Next Action Plan)</label>
                    <input 
                      type="text"
                      className="summary-form-input"
                      placeholder="e.g. Repeat Serum Creatinine tomorrow morning, review ultrasound scan"
                      value={clinicalRecord.treatmentPlan?.nextActionPlan || ''}
                      onChange={(e) => setClinicalRecord({
                        ...clinicalRecord,
                        treatmentPlan: { ...clinicalRecord.treatmentPlan, nextActionPlan: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className="summary-panel-footer">
                  <button 
                    type="button" 
                    className="summary-save-btn"
                    onClick={() => handleSaveClinicalRecord('Updated Treatment Plan & Medications')}
                  >
                    <Save size={18} /> Save Treatment Plan
                  </button>
                </div>
              </div>
            )}

            {/* ENTRY TAB 4: INVESTIGATION TRACKER */}
            {entryTab === 'INVESTIGATIONS' && (
              <div className="summary-panel-card">
                <div className="summary-section-heading">
                  <FlaskConical size={20} color="#059669" />
                  Investigation Tracking (Blood Test, Urine, X-Ray, ECG, Scan, CT/MRI)
                </div>

                <form onSubmit={handleAddInvestigation} style={{ backgroundColor: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1.5rem' }}>
                  <div style={{ fontWeight: '700', color: '#0f172a', marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                    + Log New Investigation Entry
                  </div>

                  <div className="summary-form-row">
                    <div className="summary-form-group">
                      <label className="summary-form-label">Date</label>
                      <input 
                        type="date"
                        className="summary-form-input"
                        value={newInv.date}
                        onChange={(e) => setNewInv({ ...newInv, date: e.target.value })}
                        required
                      />
                    </div>

                    <div className="summary-form-group">
                      <label className="summary-form-label">Investigation Category</label>
                      <select 
                        className="summary-form-select"
                        value={newInv.type}
                        onChange={(e) => setNewInv({ ...newInv, type: e.target.value })}
                      >
                        <option value="Blood Test">Blood Test (CBC, LFT, RFT, Sugar, etc.)</option>
                        <option value="Urine Test">Urine Test (Routine / Culture)</option>
                        <option value="X-Ray">X-Ray (Chest, Abdomen, Bone)</option>
                        <option value="ECG">ECG (Electrocardiogram)</option>
                        <option value="Scan / Ultrasound">Scan / Ultrasound (USG)</option>
                        <option value="CT / MRI">CT / MRI Scan</option>
                        <option value="Other Laboratory">Other Laboratory Investigation</option>
                      </select>
                    </div>

                    <div className="summary-form-group">
                      <label className="summary-form-label">Specific Test Name</label>
                      <input 
                        type="text"
                        className="summary-form-input"
                        placeholder="e.g. Complete Blood Count, Serum Electrolytes, Chest X-Ray PA View"
                        value={newInv.testName}
                        onChange={(e) => setNewInv({ ...newInv, testName: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="summary-form-row">
                    <div className="summary-form-group">
                      <label className="summary-form-label">Clinical Indication</label>
                      <input 
                        type="text"
                        className="summary-form-input"
                        placeholder="Reason for test (e.g. Fever evaluation, Chest pain, Trauma)"
                        value={newInv.indication}
                        onChange={(e) => setNewInv({ ...newInv, indication: e.target.value })}
                      />
                    </div>

                    <div className="summary-form-group">
                      <label className="summary-form-label">Result / Finding</label>
                      <input 
                        type="text"
                        className="summary-form-input"
                        placeholder="Test values or radiologist impression"
                        value={newInv.result}
                        onChange={(e) => setNewInv({ ...newInv, result: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="summary-form-row">
                    <div className="summary-form-group">
                      <label className="summary-form-label">Doctor's Interpretation</label>
                      <input 
                        type="text"
                        className="summary-form-input"
                        placeholder="Doctor's review / clinical correlation"
                        value={newInv.interpretation}
                        onChange={(e) => setNewInv({ ...newInv, interpretation: e.target.value })}
                      />
                    </div>

                    <div className="summary-form-group">
                      <label className="summary-form-label">Action Taken</label>
                      <input 
                        type="text"
                        className="summary-form-input"
                        placeholder="e.g. Antibiotics escalated, Repeat in 48h, Conserved"
                        value={newInv.actionTaken}
                        onChange={(e) => setNewInv({ ...newInv, actionTaken: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', marginTop: '0.5rem' }}>
                    <button type="submit" className="summary-save-btn" style={{ padding: '0.65rem 1.25rem' }}>
                      <Plus size={16} /> Add Investigation
                    </button>
                  </div>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {(!clinicalRecord.investigations || clinicalRecord.investigations.length === 0) ? (
                    <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontStyle: 'italic' }}>
                      No investigations logged yet for this patient. Use the form above to record Blood Tests, X-Rays, Scans, etc.
                    </div>
                  ) : (
                    clinicalRecord.investigations.map((inv) => (
                      <div key={inv.id} className="summary-investigation-item">
                        <div className="summary-investigation-item-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <span className="summary-investigation-badge">{inv.type}</span>
                            <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{inv.testName}</strong>
                          </div>
                          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Date: {inv.date}</span>
                        </div>

                        <div className="summary-details-grid" style={{ backgroundColor: '#ffffff', padding: '0.85rem' }}>
                          <div className="summary-detail-item">
                            <span className="summary-detail-label">Indication</span>
                            <span className="summary-detail-value">{inv.indication || 'Routine Inpatient Assessment'}</span>
                          </div>
                          <div className="summary-detail-item">
                            <span className="summary-detail-label">Result / Findings</span>
                            <span className="summary-detail-value" style={{ color: '#0284c7' }}>{inv.result || 'Pending Result'}</span>
                          </div>
                          <div className="summary-detail-item">
                            <span className="summary-detail-label">Doctor's Interpretation</span>
                            <span className="summary-detail-value">{inv.interpretation || 'Reviewed by Medical Officer'}</span>
                          </div>
                          <div className="summary-detail-item">
                            <span className="summary-detail-label">Action Taken</span>
                            <span className="summary-detail-value">{inv.actionTaken || 'Continued on Current Protocol'}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ENTRY TAB 5: AUDIT HISTORY */}
            {entryTab === 'AUDIT' && (
              <div className="summary-panel-card">
                <div className="summary-section-heading">
                  <History size={20} color="#059669" />
                  Audit History & Non-Destructive Revision Log
                </div>
                <p style={{ color: '#64748b', fontSize: '0.88rem', marginBottom: '1.25rem' }}>
                  To ensure medical records integrity, every edit or update to treatment plans, shift updates, and investigations is preserved with timestamp and user attribution.
                </p>

                {auditList.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No prior changes recorded.
                  </div>
                ) : (
                  <table className="summary-audit-table">
                    <thead>
                      <tr>
                        <th style={{ width: '220px' }}>Timestamp</th>
                        <th>Action / Description</th>
                        <th style={{ width: '180px' }}>Staff / User</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditList.map((log) => (
                        <tr key={log.id}>
                          <td style={{ color: '#64748b', fontSize: '0.82rem' }}>{log.timestamp}</td>
                          <td style={{ fontWeight: '500' }}>{log.action}</td>
                          <td style={{ color: '#0284c7', fontWeight: '600' }}>{log.updatedBy}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* ENTRY TAB 6: DISCHARGE (SUMMARY REPORT & PDF ONLY - ZERO SIDE-EFFECTS ON DATABASE) */}
            {entryTab === 'DISCHARGE' && (
              <div className="summary-panel-card">
                <div className="summary-section-heading">
                  <LogOut size={20} color="#059669" />
                  6. Discharge Details & Disposition (வெளியேற்ற விவரங்கள் பதிவு)
                </div>

                <div style={{
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '8px',
                  padding: '0.85rem 1.25rem',
                  marginBottom: '1.25rem',
                  fontSize: '0.88rem',
                  color: '#166534',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <ShieldCheck size={18} color="#16a34a" />
                  <span>
                    இங்கு பதிவு செய்யப்படும் வெளியேற்ற விவரங்கள் Patient Summary மற்றும் PDF அறிக்கையில் மட்டுமே சேர்க்கப்படும். Active Patients அல்லது Discharge Records தரவுத்தளத்தில் எந்தவித மாற்றமும் செய்யப்படாது.
                  </span>
                </div>

                <div className="summary-form-row">
                  <div className="summary-form-group">
                    <label className="summary-form-label">
                      Discharge Date (dd/mm/yyyy)
                    </label>
                    <input 
                      type="date"
                      className="summary-form-input"
                      value={clinicalRecord.discharge?.dischargeDate || ''}
                      onChange={(e) => {
                        const newDate = e.target.value;
                        const updatedDischarge = {
                          ...(clinicalRecord.discharge || {}),
                          dischargeDate: newDate,
                          isDischarged: !!newDate
                        };
                        setClinicalRecord({
                          ...clinicalRecord,
                          discharge: updatedDischarge
                        });
                      }}
                    />
                    {clinicalRecord.discharge?.dischargeDate && (
                      <small style={{ color: '#059669', fontWeight: '600', marginTop: '0.35rem', display: 'block' }}>
                        Selected Date: {formatDateDDMMYYYY(clinicalRecord.discharge.dischargeDate)} (DD/MM/YYYY)
                      </small>
                    )}
                  </div>

                  <div className="summary-form-group">
                    <label className="summary-form-label">
                      Discharge Time
                    </label>
                    <input 
                      type="time"
                      className="summary-form-input"
                      value={clinicalRecord.discharge?.dischargeTime || ''}
                      onChange={(e) => {
                        const updatedDischarge = {
                          ...(clinicalRecord.discharge || {}),
                          dischargeTime: e.target.value
                        };
                        setClinicalRecord({
                          ...clinicalRecord,
                          discharge: updatedDischarge
                        });
                      }}
                    />
                  </div>

                  <div className="summary-form-group">
                    <label className="summary-form-label">
                      Discharge Type (வெளியேற்ற வகை)
                    </label>
                    <select
                      className="summary-form-select"
                      value={clinicalRecord.discharge?.dischargeType || 'Normal Discharge'}
                      onChange={(e) => {
                        const updatedDischarge = {
                          ...(clinicalRecord.discharge || {}),
                          dischargeType: e.target.value
                        };
                        setClinicalRecord({
                          ...clinicalRecord,
                          discharge: updatedDischarge
                        });
                      }}
                    >
                      <option value="Normal Discharge">Normal Discharge</option>
                      <option value="Abscond">Abscond</option>
                      <option value="LAMA (Left Against Medical Advice)">LAMA (Left Against Medical Advice)</option>
                      <option value="Referred to Higher Centre">Referred to Higher Centre</option>
                      <option value="Death">Death</option>
                      <option value="Discharged on Request">Discharged on Request</option>
                      <option value="Transferred to Other Hospital">Transferred to Other Hospital</option>
                    </select>
                  </div>
                </div>

                <div className="summary-form-row">
                  <div className="summary-form-group">
                    <label className="summary-form-label">Condition at Discharge (நோயாளி நிலை)</label>
                    <select
                      className="summary-form-select"
                      value={clinicalRecord.discharge?.conditionAtDischarge || 'Stable / Improved'}
                      onChange={(e) => {
                        const updatedDischarge = {
                          ...(clinicalRecord.discharge || {}),
                          conditionAtDischarge: e.target.value
                        };
                        setClinicalRecord({
                          ...clinicalRecord,
                          discharge: updatedDischarge
                        });
                      }}
                    >
                      <option value="Cured / Recovered">Cured / Recovered</option>
                      <option value="Relieved / Improved">Relieved / Improved</option>
                      <option value="Stable / Improved">Stable / Improved</option>
                      <option value="Unchanged">Unchanged</option>
                      <option value="Guarded">Guarded</option>
                      <option value="Expired">Expired</option>
                    </select>
                  </div>

                  <div className="summary-form-group">
                    <label className="summary-form-label">Discharge Ward</label>
                    <input 
                      type="text"
                      className="summary-form-input"
                      placeholder="e.g. Male Ward-1, Children Ward"
                      value={clinicalRecord.discharge?.dischargeWard || patientData?.wardName || ''}
                      onChange={(e) => {
                        const updatedDischarge = {
                          ...(clinicalRecord.discharge || {}),
                          dischargeWard: e.target.value
                        };
                        setClinicalRecord({
                          ...clinicalRecord,
                          discharge: updatedDischarge
                        });
                      }}
                    />
                  </div>
                </div>

                <div className="summary-form-group">
                  <label className="summary-form-label">Discharge Advice & Take-Home Medications (பரிந்துரைக்கப்பட்ட மருந்துகள் & குறிப்புகள்)</label>
                  <textarea 
                    rows={3}
                    className="summary-form-textarea"
                    placeholder="Enter prescribed take-home medications, dosage, diet instructions, wound care, follow-up date..."
                    value={clinicalRecord.discharge?.dischargeAdvice || ''}
                    onChange={(e) => {
                      const updatedDischarge = {
                        ...(clinicalRecord.discharge || {}),
                        dischargeAdvice: e.target.value
                      };
                      setClinicalRecord({
                        ...clinicalRecord,
                        discharge: updatedDischarge
                      });
                    }}
                  />
                </div>

                <div className="summary-form-group">
                  <label className="summary-form-label">Physician Discharge Remarks / Summary (மருத்துவர் குறிப்பு)</label>
                  <textarea 
                    rows={3}
                    className="summary-form-textarea"
                    placeholder="Physician's final clinical summary and remarks..."
                    value={clinicalRecord.discharge?.summary || ''}
                    onChange={(e) => {
                      const updatedDischarge = {
                        ...(clinicalRecord.discharge || {}),
                        summary: e.target.value
                      };
                      setClinicalRecord({
                        ...clinicalRecord,
                        discharge: updatedDischarge
                      });
                    }}
                  />
                </div>

                <div className="summary-panel-footer">
                  <button 
                    type="button" 
                    className="summary-save-btn"
                    onClick={() => {
                      const disDate = clinicalRecord.discharge?.dischargeDate;
                      const disType = clinicalRecord.discharge?.dischargeType || 'Normal Discharge';
                      handleSaveClinicalRecord(`Discharge details saved for summary: Date ${formatDateDDMMYYYY(disDate) || 'Pending'}, Type: ${disType}`);
                    }}
                  >
                    <Save size={18} /> Save Discharge Details for Summary & PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
