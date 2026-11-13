import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, CheckCircle2, Activity, Search, 
  RotateCcw, FileText, User, UserCheck, Smile, Users, Folder, 
  ClipboardList, Fingerprint, Phone, Home, Calendar, Bed, Info,
  ShieldCheck, History, ArrowRight 
} from 'lucide-react';
import './AdminDashboard.css';
import tnLogo from '../../asserts/tn_logo.jpg';
import TimeInput12Hour from '../components/TimeInput12Hour';
import {
  isTrueActivePatient,
  isPatientActive,
  saveMoveAuditLog,
  getMoveAuditLogs,
  removeTemporaryActiveTransfer,
  recordRegularWardTransfer,
  getTemporaryActiveTransfersMap,
  getWardTransferOverridesMap
} from '../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Inject scoped responsive styles for discharge page
const dischargeResponsiveStyle = `
  @media (max-width: 640px) {
    .discharge-form-row {
      flex-direction: column !important;
    }
    .discharge-search-bar {
      flex-direction: column !important;
    }
    .discharge-search-bar button {
      width: 100%;
    }
  }
  @media (max-width: 480px) {
    .print-grid {
      grid-template-columns: 1fr !important;
    }
  }
  @media print {
    /* Hide global app header and other non-print elements */
    .app-header, .content-header, .discharge-search-bar, button {
      display: none !important;
    }
    
    /* Remove browser default print headers/footers */
    @page {
      margin: 0;
      size: auto;
    }

    /* Provide a safe printable area */
    body {
      padding: 5mm !important;
      margin: 0 !important;
    }

    /* Ensure the print content tries to fit on one page */
    .print-section {
      page-break-inside: avoid;
      break-inside: avoid;
      margin-top: 0 !important;
      padding-top: 0 !important;
    }
  }

  /* Premium high-visibility active blue outline highlight with transition */
  input, select, textarea, button, a.btn {
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
  }
  input:focus, select:focus, textarea:focus, button:focus {
    border-color: #2563eb !important;
    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.35) !important;
    outline: none !important;
  }
  
  /* Additional visual indicator for focused wrapper */
  .search-input-wrapper:focus-within {
    border-color: #2563eb !important;
    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.35) !important;
  }
`;

let globalServerTimeOffsetMs = 0;

const DischargePage = ({ embedded = false, initialIp = '', onBack = null }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [patientNumber, setPatientNumber] = useState('');
  const patientId = `${new Date().getFullYear()}-${patientNumber}`;
  const [patientData, setPatientData] = useState(null);
  const [dischargedPatientData, setDischargedPatientData] = useState(null);
  const [masterPatientData, setMasterPatientData] = useState(null);
  const [searchStatus, setSearchStatus] = useState('IDLE'); // 'IDLE', 'ACTIVE', 'PREVIOUSLY_DISCHARGED', 'TEMPORARY_ACTIVE', 'PATIENT_RECORD', 'NOT_FOUND'
  const [isMovingToActive, setIsMovingToActive] = useState(false);
  const [moveSuccessNotice, setMoveSuccessNotice] = useState(null);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditList, setAuditList] = useState([]);

  const executeRevertDischarge = async (patientIdToRevert) => {
    setIsSubmitting(true);
    setError('');
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/bulk-undo-discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientIds: [patientIdToRevert] })
      });
      
      if (response.ok) {
        alert(`Discharge successfully reverted for patient ${patientIdToRevert}. The patient is now back in Active records.`);
        setDischargedPatientData(null);
        setPatientNumber('');
        // Focus the search bar again
        setTimeout(() => {
          const ipInput = document.getElementById('ipNumberInput');
          if (ipInput) {
            ipInput.focus();
            ipInput.select();
          }
        }, 100);
      } else {
        setError('Failed to revert discharge. Please try again.');
      }
    } catch (err) {
      setError('Could not connect to the server to revert discharge.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevertDischarge = async (patientIdToRevert) => {
    const patientName = dischargedPatientData ? dischargedPatientData.patientName : patientIdToRevert;
    if (!window.confirm(`Are you sure you want to revert discharge for patient "${patientName}" (${patientIdToRevert})?`)) {
      return;
    }
    await executeRevertDischarge(patientIdToRevert);
  };

  const handleGeneralRevertDischarge = async () => {
    const ipInput = window.prompt("Enter Patient IP Number to revert discharge (e.g. 2026-1362 or 1362):");
    if (!ipInput || !ipInput.trim()) return;
    
    let targetIp = ipInput.trim();
    if (!targetIp.includes('-')) {
      targetIp = `${new Date().getFullYear()}-${targetIp}`;
    }

    try {
      setIsSearching(true);
      const response = await fetch(`${API_BASE_URL}/api/patients/discharge-entry/${targetIp}`);
      setIsSearching(false);
      
      if (response.ok) {
        const data = await response.json();
        const confirmMsg = `Patient Details Found:\n` +
                           `---------------------------------\n` +
                           `Patient Name : ${data.patientName}\n` +
                           `Discharge No : ${data.dischargeNumber || 'N/A'}\n` +
                           `Age / Gender : ${data.age} Years / ${data.gender || 'N/A'}\n` +
                           `Admission Ward: ${data.admissionWard || 'N/A'}\n` +
                           `Discharge Date: ${data.dischargeDate ? new Date(data.dischargeDate).toLocaleDateString('en-GB') : 'N/A'}\n` +
                           `---------------------------------\n` +
                           `Are you sure you want to revert the discharge for this patient?`;
                           
        if (window.confirm(confirmMsg)) {
          await executeRevertDischarge(targetIp);
        }
      } else {
        alert(`No discharged patient found with ID "${targetIp}".`);
      }
    } catch (err) {
      setIsSearching(false);
      alert('Could not connect to the server to fetch patient details.');
    }
  };

  const getCurrentDate = () => {
    const now = new Date(Date.now() + globalServerTimeOffsetMs);
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  };

  const getCurrentTime = () => {
    const now = new Date(Date.now() + globalServerTimeOffsetMs);
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(11, 16);
  };

  const [dischargeType, setDischargeType] = useState('');
  const [dischargeWard, setDischargeWard] = useState('');
  const [dischargeDate, setDischargeDate] = useState(getCurrentDate());
  const [dischargeTime, setDischargeTime] = useState(getCurrentTime());
  const [manualDischargeDate, setManualDischargeDate] = useState(false);
  const [destinationTable, setDestinationTable] = useState('');
  const [destinationId, setDestinationId] = useState(null);
  const [caseType, setCaseType] = useState('');
  const [summaryText, setSummaryText] = useState('');
  const [isPatientDetailsOpen, setIsPatientDetailsOpen] = useState(false);
  
  const [keepWardName, setKeepWardName] = useState(true);
  const [keepMlcStatus, setKeepMlcStatus] = useState(true);
  const [showRemarks, setShowRemarks] = useState(false);

  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [success, setSuccess] = useState(false);

  React.useEffect(() => {
    fetch(`${API_BASE_URL}/api/server-time`)
      .then(res => res.json())
      .then(data => {
         if (data && data.datetime) {
           const serverTimeMs = new Date(data.datetime).getTime();
           if (!isNaN(serverTimeMs)) {
             globalServerTimeOffsetMs = serverTimeMs - Date.now();
             
             setDischargeDate(prev => prev === new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0] ? getCurrentDate() : prev);
             setDischargeTime(prev => prev === new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(11, 16) ? getCurrentTime() : prev);
           }
         }
      })
      .catch(err => console.error("Failed to sync server time:", err));
  }, []);

  // Auto File Transfer Logic
  React.useEffect(() => {
    if (!patientData) return;

    if (dischargeType === 'Death') {
      setDestinationTable('death_discharge');
    } else if (caseType === 'MLC') {
      setDestinationTable('mlc_discharge');
    } else if (['LWD', 'CH-M', 'CH-F', 'PS2', 'Labour Ward', 'CH-Children Ward', 'SNCU', 'Children Ward'].includes(dischargeWard)) {
      setDestinationTable('maternity_block_discharge');
    } else if (['CMCHIS M', 'CMCHIS F', 'HD-Dialysis ward', 'CMCHIS Male Ward', 'CMCHIS Female Ward', 'Dialysis Ward'].includes(dischargeWard)) {
      setDestinationTable('insurance_block_discharge');
    } else {
      setDestinationTable('general_side_discharge');
    }
  }, [dischargeType, caseType, dischargeWard, patientData]);

  const handleSearch = async (e, customId = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const idToSearch = customId || patientId;
    if (!idToSearch || !idToSearch.trim()) return;

    setIsSearching(true);
    setError('');
    setInfoNotice('');
    setMoveSuccessNotice(null);
    setPatientData(null);
    setDischargedPatientData(null);
    setMasterPatientData(null);
    setSearchStatus('SEARCHING');
    setSuccess(false);

    try {
      // Parallel fast lookup: query active patient and discharge entry simultaneously
      const [activeRes, dischRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/id/${idToSearch}`).catch(() => null),
        fetch(`${API_BASE_URL}/api/patients/discharge-entry/${idToSearch}`).catch(() => null)
      ]);
      
      const savedPromoted = localStorage.getItem('gh_promoted_active_ids_v31500');
      const promotedSet = new Set(savedPromoted ? JSON.parse(savedPromoted) : []);

      if (activeRes && activeRes.ok) {
        const data = await activeRes.json();
        
        // Check if patient is marked discharged or already in discharge entries
        const isDischarged = !isPatientActive(data);
        if (isDischarged) {
          const dischData = (dischRes && dischRes.ok) ? await dischRes.json() : data;
          setDischargedPatientData(dischData);
          setSearchStatus('PREVIOUSLY_DISCHARGED');
          return;
        }

        // Check if patient is verified active or in promoted set
        const isVerified = isTrueActivePatient(data, promotedSet);
        if (isVerified) {
          let effectiveWard = data.wardName || '';
          if (!effectiveWard || String(effectiveWard).trim().toLowerCase().includes('temporary active')) {
            const upperPid = String(idToSearch).trim().toUpperCase();
            const overrides = getWardTransferOverridesMap();
            const ov = overrides[upperPid];
            if (ov && ov.wardName && !String(ov.wardName).toLowerCase().includes('temporary active')) {
              effectiveWard = ov.wardName;
            } else {
              effectiveWard = 'M1';
            }
          }
          const normalizedData = { ...data, wardName: effectiveWard, status: 'ADMITTED' };
          setPatientData(normalizedData);
          setCaseType(normalizedData.caseType || '');
          setSummaryText('');
          setDischargeWard(effectiveWard);
          setKeepWardName(true);
          setKeepMlcStatus(true);
          setDischargeType('');
          setSearchStatus('ACTIVE');

          if (!manualDischargeDate) {
            setDischargeDate(getCurrentDate());
            setDischargeTime(getCurrentTime());
          }

          setTimeout(() => {
            const nextField = document.getElementById('dischargeTypeInput');
            if (nextField) {
              nextField.focus();
              nextField.select();
            }
          }, 150);
          return;
        } else {
          // In active_patients table, but unverified -> Temporary Active Patient
          setPatientData(data);
          setSearchStatus('TEMPORARY_ACTIVE');
          return;
        }
      }

      // If not in active_patients, check if found in discharge records
      if (dischRes && dischRes.ok) {
        const dischData = await dischRes.json();
        setDischargedPatientData(dischData);
        setSearchStatus('PREVIOUSLY_DISCHARGED');
        return;
      }

      // 3. Search Master Admissions (Patient Records)
      const masterRes = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${idToSearch}`).catch(() => null);
      if (masterRes && masterRes.ok) {
        const masterData = await masterRes.json();
        setMasterPatientData(masterData);
        setSearchStatus('PATIENT_RECORD');
        return;
      }

      // 4. Not found in any records
      setSearchStatus('NOT_FOUND');
      setError(`No patient found with ID "${idToSearch}" in Active Patients, Temporary Active Patients, Discharge Records, or Patient Records.`);
    } catch (err) {
      setError('Could not connect to the server: ' + err.message);
      setSearchStatus('IDLE');
    } finally {
      setIsSearching(false);
    }
  };

  const handleMoveToActive = async () => {
    const targetPatient = patientData || dischargedPatientData || masterPatientData;
    const pName = targetPatient ? (targetPatient.patientName || targetPatient.name || patientId) : patientId;
    
    let locationLabel = 'Patient Records';
    if (searchStatus === 'PREVIOUSLY_DISCHARGED') locationLabel = 'Discharge Records';
    else if (searchStatus === 'TEMPORARY_ACTIVE') locationLabel = 'Temporary Active';

    const confirmed = window.confirm(
      `Confirm Move to Active Patients:\n\n` +
      `Patient ID : ${patientId}\n` +
      `Patient Name : ${pName}\n` +
      `Current Location : ${locationLabel}\n\n` +
      `Are you sure you want to move this patient to Active Patients?\n` +
      `Existing Patient ID will be preserved and restored without creating duplicates.`
    );
    if (!confirmed) return;

    setIsMovingToActive(true);
    setError('');

    try {
      // Determine restored active ward (avoid keeping "Temporary Active Patients" as the ward name)
      const upperPid = String(patientId).trim().toUpperCase();
      const tempMap = getTemporaryActiveTransfersMap();
      const tempEntry = tempMap[upperPid];
      let restoredWard = '';
      if (tempEntry) {
        const candidate = tempEntry.previousWardName || tempEntry.previousWard || '';
        if (candidate && !String(candidate).toLowerCase().includes('temporary active') && candidate !== 'Unassigned') {
          restoredWard = candidate;
        }
      }
      if (!restoredWard && targetPatient) {
        const candidate = targetPatient.previousWardName || targetPatient.admissionWard || targetPatient.wardName || '';
        if (candidate && !String(candidate).toLowerCase().includes('temporary active')) {
          restoredWard = candidate;
        }
      }
      if (!restoredWard) {
        try {
          const mRes = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${encodeURIComponent(patientId)}`);
          if (mRes && mRes.ok) {
            const mData = await mRes.json();
            if (mData && mData.wardName && !String(mData.wardName).toLowerCase().includes('temporary active')) {
              restoredWard = mData.wardName;
            }
          }
        } catch (e) {}
      }
      if (!restoredWard) {
        restoredWard = 'M1';
      }

      if (searchStatus === 'PREVIOUSLY_DISCHARGED') {
        const res = await fetch(`${API_BASE_URL}/api/patients/bulk-undo-discharge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientIds: [patientId] })
        });
        if (!res.ok) {
          throw new Error('Failed to revert previous discharge in database.');
        }
      } else if (searchStatus === 'TEMPORARY_ACTIVE') {
        const timestampStr = `${getCurrentDate()} ${getCurrentTime()}`.trim();
        await fetch(`${API_BASE_URL}/api/patients/ward-transfer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientId,
            destinationWard: restoredWard,
            expectedPreviousWard: '',
            transferDateTime: timestampStr,
            transferredBy: 'Discharge Staff'
          })
        }).catch(() => null);

        if (targetPatient) {
          await fetch(`${API_BASE_URL}/api/patients/id/${encodeURIComponent(patientId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...targetPatient,
              patientId,
              wardName: restoredWard,
              status: 'ADMITTED'
            })
          }).catch(() => null);
        }
      } else if (searchStatus === 'PATIENT_RECORD') {
        await fetch(`${API_BASE_URL}/api/patients/sync-active`, { method: 'POST' }).catch(() => {});
      }

      // Remove from Temporary Active transfers and record regular ward transfer + promoted active ID
      removeTemporaryActiveTransfer(patientId);
      recordRegularWardTransfer({
        patientId,
        ipNumber: patientId,
        patientName: pName,
        previousWardName: locationLabel,
        newWardName: restoredWard,
        transferTimestamp: `${getCurrentDate()} ${getCurrentTime()}`
      });

      // Add both full ID and numeric sequence to promoted active IDs in localStorage
      const savedPromoted = localStorage.getItem('gh_promoted_active_ids_v31500');
      const promotedSet = new Set(savedPromoted ? JSON.parse(savedPromoted) : []);
      promotedSet.add(patientId);
      if (patientNumber) promotedSet.add(String(patientNumber).trim());
      localStorage.setItem('gh_promoted_active_ids_v31500', JSON.stringify([...promotedSet]));

      // Save Audit log entry
      const auditEntry = saveMoveAuditLog(patientId, locationLabel);

      setMoveSuccessNotice({
        message: 'Patient successfully moved to Active Patients. The patient is now available for discharge processing.',
        audit: auditEntry
      });

      // Immediately transition patient to ACTIVE state for discharge processing
      const activePatientObj = {
        ...(targetPatient || {}),
        patientId,
        patientName: pName,
        wardName: restoredWard,
        status: 'ADMITTED',
        dischargeDate: null,
        dischargeTime: null,
        dischargeStatus: null
      };
      setPatientData(activePatientObj);
      setDischargedPatientData(null);
      setMasterPatientData(null);
      setCaseType(activePatientObj.caseType || 'NON MLC');
      setSummaryText('');
      setDischargeWard(restoredWard);
      setKeepWardName(true);
      setKeepMlcStatus(true);
      setDischargeType('');
      setSearchStatus('ACTIVE');

      if (!manualDischargeDate) {
        setDischargeDate(getCurrentDate());
        setDischargeTime(getCurrentTime());
      }

      setTimeout(() => {
        const nextField = document.getElementById('dischargeTypeInput');
        if (nextField) {
          nextField.focus();
          nextField.select();
        }
      }, 150);
    } catch (err) {
      setError('Error moving patient to active: ' + err.message);
    } finally {
      setIsMovingToActive(false);
    }
  };

  const handleOpenAuditModal = () => {
    setAuditList(getMoveAuditLogs());
    setShowAuditModal(true);
  };

  const handleDischargeTypeChange = (value) => {
    const upperVal = value.toUpperCase();
    let selectedType = value;
    let shouldAdvance = false;

    if (upperVal === 'N') {
      selectedType = 'Normal Discharge';
      shouldAdvance = true;
    } else if (upperVal === 'R') {
      selectedType = 'Refer Higher Institution';
      shouldAdvance = true;
    } else if (upperVal === 'D') {
      selectedType = 'Death';
      shouldAdvance = true;
    } else if (upperVal === 'A') {
      selectedType = 'Abscond';
      shouldAdvance = true;
    } else {
      const matches = ['Normal Discharge', 'Refer Higher Institution', 'Death', 'Abscond'].map(t => t.toUpperCase());
      const idx = matches.indexOf(upperVal);
      if (idx !== -1) {
        selectedType = ['Normal Discharge', 'Refer Higher Institution', 'Death', 'Abscond'][idx];
        shouldAdvance = true;
      }
    }

    setDischargeType(selectedType);

    if (shouldAdvance) {
      setTimeout(() => {
        const nextId = showRemarks ? 'summaryRemarksInput' : 'confirmDischargeButton';
        const nextField = document.getElementById(nextId);
        if (nextField) {
          nextField.focus();
          if (nextField.tagName === 'INPUT' || nextField.tagName === 'TEXTAREA') {
            nextField.select();
          }
        }
      }, 50);
    }
  };

  const handleDischarge = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Front-end validation: dischargeType must be selected
    if (!dischargeType || !dischargeType.trim()) {
      setError('Please select a Discharge Type before proceeding.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (showRemarks && summaryText.trim().length < 20) {
      setError(`Summary/Remarks is required and must be at least 20 characters long.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setIsSubmitting(true);
    setError('');

    // AbortController with 60-second timeout window
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    try {
      const now = new Date();
      const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
      const localTime = now.toTimeString().split(' ')[0];
      const preparedBy = localStorage.getItem('username') || localStorage.getItem('dischargeUser') || 'Staff';

      const response = await fetch(`${API_BASE_URL}/api/patients/${patientId}/discharge`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dischargeType,
          dischargeWard,
          dischargeDate: `${dischargeDate}T${dischargeTime}`,
          destinationTable,
          caseType,
          summaryText,
          documentCompletedDate: localToday,
          documentCompletedTime: localTime,
          documentPreparedBy: preparedBy
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const result = await response.json();
        setDestinationId(result.destinationId);
        setSuccess(true);
        window.dispatchEvent(new CustomEvent('gh_discharge_updated'));
        
        // Auto-focus okResultButton on success screen
        setTimeout(() => {
          const btn = document.getElementById('okResultButton');
          if (btn) {
            btn.focus();
          }
        }, 150);
      } else {
        try {
          const errData = await response.json();
          setError(errData.error || 'Failed to discharge patient. Please try again.');
        } catch {
          setError('Failed to discharge patient. Server returned an error.');
        }
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        setError('Request timed out. The server was processing your request. Please click Find Patient or refresh to verify.');
      } else {
        setError('Could not connect to the server: ' + err.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSummaryParts = () => {
    if (!summaryText) return { part1: '', part2: '' };
    
    let currentLines = 0;
    let breakPoint = 0;
    const rawLines = summaryText.split('\n');
    for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i];
        currentLines += Math.max(1, Math.ceil(line.length / 90));
        breakPoint += line.length + 1;
        if (currentLines >= 28) {
            break;
        }
    }
    
    if (breakPoint >= summaryText.length) {
        return { part1: summaryText, part2: '' };
    }
    
    return {
        part1: summaryText.substring(0, breakPoint).trim(),
        part2: summaryText.substring(breakPoint).trim()
    };
  };

  const handleKeyDown = (e, nextFieldId) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextField = document.getElementById(nextFieldId);
      if (nextField) {
        nextField.focus();
        if (nextField.tagName === 'INPUT' && nextField.type !== 'checkbox') {
          nextField.select();
        }
      }
    }
  };

  React.useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const ipParam = initialIp || searchParams.get('ip') || location.state?.ip;
    if (ipParam && ipParam.trim()) {
      const cleanIp = ipParam.trim();
      const numOnly = cleanIp.includes('-') ? cleanIp.split('-')[1] : cleanIp;
      setPatientNumber(numOnly);
      const fullId = cleanIp.includes('-') ? cleanIp : `${new Date().getFullYear()}-${cleanIp}`;
      handleSearch(null, fullId);
    } else {
      const ipInput = document.getElementById('ipNumberInput');
      if (ipInput) {
        ipInput.focus();
        ipInput.select();
      }
    }
  }, [location.search, initialIp]);

  return (
    <div className={embedded ? "discharge-embedded-wrapper" : "dashboard-wrapper"}>
      <style>{dischargeResponsiveStyle}</style>
      <main className="main-content" style={embedded ? { marginLeft: 0, padding: '1rem 0', maxWidth: '850px', margin: '0 auto', width: '100%' } : { marginLeft: 0, padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
        <header className="content-header no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button 
              onClick={() => {
                if (onBack) {
                  onBack();
                } else if (location.state?.from) {
                  navigate(location.state.from);
                } else {
                  navigate('/admin');
                }
              }} 
              className="btn btn-outline" 
              style={{ padding: '0.5rem' }}
              title="Go Back"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1>Discharge records</h1>
              <p className="subtitle">Search for a patient to process their discharge.</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button 
              type="button"
              onClick={handleOpenAuditModal} 
              className="btn btn-outline" 
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', borderColor: '#cbd5e1', backgroundColor: '#ffffff', color: '#334155', padding: '0.5rem 1rem', height: '40px', fontSize: '0.95rem', fontWeight: 600 }}
              title="View Re-activated Patients Audit Log"
            >
              <History size={18} /> Move Audit Logs
            </button>
            <button 
              type="button"
              onClick={handleGeneralRevertDischarge} 
              className="btn btn-primary" 
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', backgroundColor: '#2563eb', padding: '0.5rem 1rem', height: '40px', fontSize: '0.95rem' }}
            >
              <RotateCcw size={18} /> Revert Discharge
            </button>
          </div>
        </header>

        <div className="form-container glass-panel">
          {!success ? (
            <>
              {/* Search Form & Date Picker */}
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <form onSubmit={handleSearch} className="discharge-search-bar" style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexGrow: 1 }}>
                  <div className="search-input-wrapper" style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', backgroundColor: '#fcfcfc', overflow: 'hidden', flexGrow: 1, height: '48px', transition: 'all 0.2s ease' }}>
                    <span style={{ padding: '0 1rem', color: 'var(--text-muted)', fontWeight: '600', backgroundColor: '#f4f5f7', borderRight: '1px solid var(--border-color)', height: '100%', display: 'flex', alignItems: 'center' }}>
                      {new Date().getFullYear()}-
                    </span>
                    <input
                      id="ipNumberInput"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className="search-input"
                      placeholder="IP No..."
                      value={patientNumber}
                      onChange={(e) => setPatientNumber(e.target.value.replace(/\D/g, ''))}
                      style={{ flexGrow: 1, padding: '0 1rem', border: 'none', background: 'transparent', height: '100%', outline: 'none', fontSize: '1rem' }}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary"  style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', height: '48px', whiteSpace: 'nowrap' }}>
                    <Search size={18} /> {isSearching ? 'Searching...' : 'Find Patient'}
                  </button>
                </form>
                
                <div className="form-group no-print" style={{ marginBottom: 0, minWidth: '350px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <label style={{ marginBottom: 0, fontSize: '0.9rem' }}>Discharge Date and time *</label>
                    <label style={{ fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: 0, fontWeight: 'normal' }}>
                      <input
                        type="checkbox"
                        checked={manualDischargeDate}
                        onChange={(e) => {
                          setManualDischargeDate(e.target.checked);
                          if (!e.target.checked) {
                            setDischargeDate(getCurrentDate());
                            setDischargeTime(getCurrentTime());
                          }
                        }}
                        style={{ width: 'auto' }}
                      />
                      Manual Edit
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', height: '48px' }}>
                    <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                      <input
                        id="dischargeDateInput"
                        type="text"
                        value={(() => {
                          if (!dischargeDate) return '';
                          const parts = dischargeDate.split('-');
                          if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
                          return dischargeDate;
                        })()}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          const parts = val.split('-');
                          if (parts.length === 3 && parts[2].length === 4) {
                            setDischargeDate(`${parts[2]}-${parts[1]}-${parts[0]}`);
                          }
                          setManualDischargeDate(true);
                        }}
                        onKeyDown={(e) => handleKeyDown(e, 'dischargeTimeInput')}
                        placeholder="DD-MM-YYYY"
                        readOnly={!manualDischargeDate}
                        required
                        style={{
                          width: '100%',
                          height: '100%',
                          padding: '0 2.25rem 0 0.75rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.95rem',
                          backgroundColor: manualDischargeDate ? '#ffffff' : '#f8fafc',
                          fontWeight: '700',
                          color: '#0f172a'
                        }}
                      />
                      <input
                        type="date"
                        value={dischargeDate}
                        onChange={(e) => { setDischargeDate(e.target.value); setManualDischargeDate(true); }}
                        disabled={!manualDischargeDate}
                        style={{
                          position: 'absolute',
                          right: '6px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '26px',
                          height: '26px',
                          opacity: manualDischargeDate ? 0.8 : 0.25,
                          cursor: manualDischargeDate ? 'pointer' : 'default',
                          border: 'none',
                          background: 'transparent'
                        }}
                        title={manualDischargeDate ? 'Click to pick date' : 'Enable Manual Edit to pick date'}
                      />
                    </div>
                    <TimeInput12Hour
                      id="dischargeTimeInput"
                      value={dischargeTime}
                      onChange={(val) => { setDischargeTime(val); setManualDischargeDate(true); }}
                      onKeyDown={(e) => handleKeyDown(e, 'dischargeTypeInput')}
                      style={{ flex: 1, padding: '0 0.25rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}
                    />
                  </div>
                </div>
              </div>

              {moveSuccessNotice && (
                <div style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '2px solid #22c55e', padding: '1.25rem', borderRadius: '0.75rem', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                    <CheckCircle2 size={24} color="#16a34a" />
                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Patient Moved to Active Patients</h3>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.95rem' }}>{moveSuccessNotice.message}</p>
                  {moveSuccessNotice.audit && (
                    <div style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', backgroundColor: '#dcfce7', borderRadius: '6px', fontSize: '0.85rem', display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                      <span><strong>Patient ID:</strong> {moveSuccessNotice.audit.patientId}</span>
                      <span><strong>Previous Location:</strong> {moveSuccessNotice.audit.previousLocation}</span>
                      <span><strong>Action:</strong> {moveSuccessNotice.audit.action}</span>
                      <span><strong>Transaction ID:</strong> <code>{moveSuccessNotice.audit.transactionId}</code></span>
                      <span><strong>Date/Time:</strong> {moveSuccessNotice.audit.dateTime}</span>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '2px solid #ef4444', padding: '1.5rem', borderRadius: '0.5rem', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <Activity size={28} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold' }}>Action Blocked</h3>
                    <p style={{ margin: 0, marginTop: '0.25rem', fontSize: '1rem' }}>{error}</p>
                  </div>
                </div>
              )}

              {infoNotice && (
                <div style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '2px solid #3b82f6', padding: '1.5rem', borderRadius: '0.5rem', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <Info size={28} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold' }}>Patient Discharged</h3>
                    <p style={{ margin: 0, marginTop: '0.25rem', fontSize: '1rem' }}>{infoNotice}</p>
                  </div>
                </div>
              )}

              {/* Case 1 – Previous Discharge */}
              {searchStatus === 'PREVIOUSLY_DISCHARGED' && dischargedPatientData && (
                <div style={{ backgroundColor: '#fffbeb', border: '2px solid #f59e0b', borderRadius: '0.75rem', padding: '1.5rem', marginBottom: '2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ backgroundColor: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d', padding: '0.35rem 0.85rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Activity size={16} /> Patient Status: Previously Discharged
                    </span>
                    <span style={{ fontSize: '0.85rem', color: '#92400e', fontWeight: 600 }}>
                      Discharge Records Module
                    </span>
                  </div>

                  <div style={{ fontSize: '1rem', color: '#92400e', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    This Patient ID is currently available in <strong>Discharge Records</strong>.<br />
                    Please move the patient to Active Patients before proceeding with discharge.
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', backgroundColor: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #fde68a', marginBottom: '1.25rem' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Patient Name</div>
                      <div style={{ fontWeight: 700, color: '#1c1917', fontSize: '1.05rem' }}>{dischargedPatientData.patientName}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Discharge Number</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{dischargedPatientData.dischargeNumber || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Discharge Ward</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{dischargedPatientData.dischargeWard || dischargedPatientData.wardName || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Previous Discharge Date</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{dischargedPatientData.dischargeDate || 'N/A'}</div>
                    </div>
                  </div>

                  <button
                    onClick={handleMoveToActive}
                    disabled={isMovingToActive}
                    className="btn btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#2563eb', padding: '0.75rem 1.5rem', fontSize: '1rem', fontWeight: 'bold', borderRadius: '0.5rem', cursor: isMovingToActive ? 'not-allowed' : 'pointer' }}
                  >
                    <RotateCcw size={18} /> {isMovingToActive ? 'Moving to Active Patients...' : 'Move to Active Patients'}
                  </button>
                </div>
              )}

              {/* Case 2 – Temporary Active */}
              {searchStatus === 'TEMPORARY_ACTIVE' && patientData && (
                <div style={{ backgroundColor: '#faf5ff', border: '2px solid #a855f7', borderRadius: '0.75rem', padding: '1.5rem', marginBottom: '2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ backgroundColor: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe', padding: '0.35rem 0.85rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Activity size={16} /> Patient Status: Temporary Active Patient
                    </span>
                    <span style={{ fontSize: '0.85rem', color: '#6b21a8', fontWeight: 600 }}>
                      Temporary Active Module
                    </span>
                  </div>

                  <div style={{ fontSize: '1rem', color: '#6b21a8', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    This Patient ID is currently available in <strong>Temporary Active Patients</strong>.<br />
                    Please move the patient to Active Patients before proceeding with discharge.
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', backgroundColor: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e9d5ff', marginBottom: '1.25rem' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Patient Name</div>
                      <div style={{ fontWeight: 700, color: '#1c1917', fontSize: '1.05rem' }}>{patientData.patientName}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Admission Ward</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{patientData.wardName || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Admission Date</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{patientData.admissionDate || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Case Type</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{patientData.caseType || 'Normal'}</div>
                    </div>
                  </div>

                  <button
                    onClick={handleMoveToActive}
                    disabled={isMovingToActive}
                    className="btn btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#7c3aed', padding: '0.75rem 1.5rem', fontSize: '1rem', fontWeight: 'bold', borderRadius: '0.5rem', cursor: isMovingToActive ? 'not-allowed' : 'pointer' }}
                  >
                    <ArrowRight size={18} /> {isMovingToActive ? 'Moving to Active Patients...' : 'Move to Active Patients'}
                  </button>
                </div>
              )}

              {/* Case 3 – Patient Records */}
              {searchStatus === 'PATIENT_RECORD' && masterPatientData && (
                <div style={{ backgroundColor: '#f0f9ff', border: '2px solid #0284c7', borderRadius: '0.75rem', padding: '1.5rem', marginBottom: '2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', border: '1px solid #7dd3fc', padding: '0.35rem 0.85rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <FileText size={16} /> Patient Status: Patient Record Only
                    </span>
                    <span style={{ fontSize: '0.85rem', color: '#075985', fontWeight: 600 }}>
                      Patient Records Module
                    </span>
                  </div>

                  <div style={{ fontSize: '1rem', color: '#075985', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    This Patient ID is currently available in <strong>Patient Records</strong> but is not an Active Patient.<br />
                    Please move the patient to Active Patients before proceeding with discharge.
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', backgroundColor: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #bae6fd', marginBottom: '1.25rem' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Patient Name</div>
                      <div style={{ fontWeight: 700, color: '#1c1917', fontSize: '1.05rem' }}>{masterPatientData.patientName}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Admission Ward</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{masterPatientData.wardName || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Admission Date</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{masterPatientData.admissionDate || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#78716c', textTransform: 'uppercase' }}>Age / Gender</div>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{masterPatientData.age} / {masterPatientData.gender}</div>
                    </div>
                  </div>

                  <button
                    onClick={handleMoveToActive}
                    disabled={isMovingToActive}
                    className="btn btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#0284c7', padding: '0.75rem 1.5rem', fontSize: '1rem', fontWeight: 'bold', borderRadius: '0.5rem', cursor: isMovingToActive ? 'not-allowed' : 'pointer' }}
                  >
                    <ArrowRight size={18} /> {isMovingToActive ? 'Moving to Active Patients...' : 'Move to Active Patients'}
                  </button>
                </div>
              )}

              {/* Patient Details & Discharge Form */}
              {patientData && searchStatus === 'ACTIVE' && (
                <div className="print-section" style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', padding: '1.5rem' }}>
                  
                  {/* Active Status Badges */}
                  <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                    <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.4rem 1rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.95rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <CheckCircle2 size={18} /> Active Status: ACTIVE
                    </span>
                    <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.4rem 1rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.95rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <ShieldCheck size={18} /> Discharge Status: ALLOWED
                    </span>
                  </div>
                  
                  {/* Quick editable stats block */}
                  <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem', border: '1px solid #e2e8f0' }}>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Patient Name</p>
                      <p style={{ margin: '0.25rem 0 0 0', fontWeight: 'bold', fontSize: '1.1rem' }}>{patientData.patientName}</p>
                    </div>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Admission Ward</p>
                        <label style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', margin: 0, fontWeight: 'normal' }}>
                          <input type="checkbox" checked={keepWardName} onChange={e => {
                            setKeepWardName(e.target.checked);
                            if (e.target.checked) setDischargeWard(patientData.wardName || '');
                          }} style={{ width: 'auto' }} />
                          No Changes
                        </label>
                      </div>
                      {keepWardName ? (
                        <p style={{ margin: '0.25rem 0 0 0', fontWeight: 'bold', fontSize: '1.1rem' }}>{patientData.wardName}</p>
                      ) : (
                        <select
                          value={dischargeWard}
                          onChange={(e) => setDischargeWard(e.target.value)}
                          style={{ width: '100%', padding: '0.25rem', borderRadius: '0.25rem', border: '1px solid var(--border-color)', marginTop: '0.25rem', backgroundColor: 'white' }}
                        >
                          <option value="">Select Ward</option>
                    <option value="M1">M1</option>
                    <option value="M2">M2</option>
                    <option value="F1">F1</option>
                    <option value="F2">F2</option>
                    <option value="LWD">LWD</option>
                    <option value="PS1">PS1</option>
                    <option value="PS2">PS2</option>
                    <option value="CH-M">CH-M</option>
                    <option value="CH-F">CH-F</option>
                    <option value="EYE M">EYE M</option>
                    <option value="EYE F">EYE F</option>
                    <option value="Ortho 1">Ortho 1</option>
                    <option value="CMCHIS M">CMCHIS M</option>
                    <option value="CMCHIS F">CMCHIS F</option>
                        </select>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Case Type</p>
                        <label style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', margin: 0, fontWeight: 'normal' }}>
                          <input type="checkbox" checked={keepMlcStatus} onChange={e => {
                            setKeepMlcStatus(e.target.checked);
                            if (e.target.checked) setCaseType(patientData.caseType || '');
                          }} style={{ width: 'auto' }} />
                          No Changes
                        </label>
                      </div>
                      {keepMlcStatus ? (
                        <p style={{ margin: '0.25rem 0 0 0', fontWeight: 'bold', fontSize: '1.1rem' }}>{patientData.caseType || 'Non-MLC'}</p>
                      ) : (
                        <select
                          value={caseType}
                          onChange={(e) => setCaseType(e.target.value)}
                          style={{ width: '100%', padding: '0.25rem', borderRadius: '0.25rem', border: '1px solid var(--border-color)', marginTop: '0.25rem', backgroundColor: 'white' }}
                        >
                          <option value="Non-MLC">Non-MLC</option>
                          <option value="MLC">MLC</option>
                        </select>
                      )}
                    </div>
                  </div>

                  <div 
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      cursor: 'pointer', 
                      marginBottom: isPatientDetailsOpen ? '1rem' : '1.5rem',
                      borderBottom: isPatientDetailsOpen ? 'none' : '1px solid var(--border-color)',
                      paddingBottom: isPatientDetailsOpen ? '0' : '0.5rem'
                    }}
                    onClick={() => setIsPatientDetailsOpen(!isPatientDetailsOpen)}
                  >
                    <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--primary-color)' }}>More Patient Details</h3>
                    <span style={{ fontSize: '1.2rem', transition: 'transform 0.3s' }}>
                      {isPatientDetailsOpen ? '▲' : '▼'}
                    </span>
                  </div>

                  {isPatientDetailsOpen && (
                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginBottom: '1rem' }}>
                      <div className="print-grid">
                        <p><strong>Name:</strong> {patientData.patientName}</p>
                        <p><strong>Age:</strong> {patientData.age}</p>
                        <p><strong>Gender:</strong> {patientData.gender || 'N/A'}</p>
                        <p><strong>Relation Name:</strong> {patientData.motherName || 'N/A'}</p>
                        <p><strong>Mobile No:</strong> {patientData.mobileNo || 'N/A'}</p>
                        <p><strong>Aadhar No:</strong> {patientData.aadharNo || 'N/A'}</p>
                        <p><strong>Occupation:</strong> {patientData.occupation || 'N/A'}</p>

                        <p><strong>Address:</strong> {patientData.address || 'N/A'}</p>
                        <p><strong>Admission Ward:</strong> {patientData.wardName}</p>
                        <p><strong>Case Type:</strong> {patientData.caseType || 'Non-MLC'}</p>
                        <p><strong>AR No:</strong> {patientData.arNo || 'N/A'}</p>
                        <p><strong>Admission Date:</strong> {new Date(patientData.admissionDate).toLocaleString()}</p>
                        {patientData.isNewborn && (
                          <>
                            <p><strong>Mother's Admission IP No:</strong> {patientData.motherIpNo || 'N/A'}</p>
                            <p><strong>Baby Gender:</strong> {patientData.gender || 'N/A'}</p>
                            <p><strong>Date of Birth:</strong> {patientData.dateOfBirth || 'N/A'}</p>
                            <p><strong>Time of Birth:</strong> {patientData.timeOfBirth || 'N/A'}</p>
                            <p><strong>Birth Weight (Kg):</strong> {patientData.birthWeight || 'N/A'}</p>
                            <p><strong>Length (cm):</strong> {patientData.babyLength || 'N/A'}</p>
                            <p><strong>Head Circumference (cm):</strong> {patientData.headCircumference || 'N/A'}</p>
                            <p><strong>Delivery Type:</strong> {patientData.deliveryType || 'N/A'}</p>
                            <p><strong>Place of Birth:</strong> {patientData.placeOfBirth || 'N/A'}</p>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleDischarge}>
                    <h3 style={{ marginBottom: '0.75rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginTop: '1rem' }}>Discharge Processing</h3>

                    <div className="form-row" style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem' }}>
                      <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                        <label style={{ marginBottom: '0.25rem', fontSize: '0.9rem' }}>Discharge Type *</label>
                        <input
                          id="dischargeTypeInput"
                          list="dischargeTypes"
                          value={dischargeType}
                          onChange={(e) => handleDischargeTypeChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (showRemarks) {
                                const remarksInput = document.getElementById('summaryRemarksInput');
                                if (remarksInput) {
                                  remarksInput.focus();
                                  remarksInput.select();
                                }
                              } else {
                                const confirmBtn = document.getElementById('confirmDischargeButton');
                                if (confirmBtn) {
                                  confirmBtn.focus();
                                }
                              }
                            }
                          }}
                          placeholder="Type or select (e.g. N for Normal)"
                          required
                          style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', fontSize: '0.95rem', backgroundColor: 'white' }}
                        />
                        <datalist id="dischargeTypes">
                          <option value="Normal Discharge" />
                          <option value="Abscond" />
                          <option value="Death" />
                          <option value="Refer Higher Institution" />
                        </datalist>
                      </div>
                      <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                        <label style={{ color: 'red', marginBottom: '0.25rem', fontSize: '0.9rem' }}>File transfer to *</label>
                        <select
                          id="destinationTableSelect"
                          value={destinationTable}
                          onChange={(e) => setDestinationTable(e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, 'showRemarksCheckbox')}
                          required
                          style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', fontSize: '0.95rem', backgroundColor: 'white' }}
                        >
                          <option value="">Select</option>
                          <option value="mlc_discharge">mlc_discharge</option>
                          <option value="death_discharge">death_discharge</option>
                          <option value="maternity_block_discharge">maternity_block_discharge</option>
                          <option value="insurance_block_discharge">insurance_block_discharge</option>
                          <option value="general_side_discharge">general_side_discharge</option>
                          <option value="x6">x6</option>
                          <option value="x7">x7</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', marginTop: '1rem' }}>
                      <input
                        type="checkbox"
                        id="showRemarksCheckbox"
                        checked={showRemarks}
                        onChange={(e) => {
                          setShowRemarks(e.target.checked);
                          if (!e.target.checked) {
                            setSummaryText('');
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const newShowRemarks = !showRemarks;
                            setShowRemarks(newShowRemarks);
                            if (!newShowRemarks) {
                              setSummaryText('');
                            }
                            const nextId = newShowRemarks ? 'summaryRemarksInput' : 'confirmDischargeButton';
                            setTimeout(() => {
                              const nextField = document.getElementById(nextId);
                              if (nextField) {
                                nextField.focus();
                              }
                            }, 100);
                          }
                        }}
                        style={{ width: 'auto', cursor: 'pointer' }}
                      />
                      <label htmlFor="showRemarksCheckbox" style={{ fontWeight: '600', cursor: 'pointer', margin: 0 }}>
                        Summary / Remarks Required
                      </label>
                    </div>

                    {showRemarks && (
                      <div className="form-group" style={{ marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', marginBottom: '0.25rem' }}>
                          <label style={{ margin: 0, fontSize: '0.9rem' }}>Summary / Remarks</label>
                          {(summaryText.length > 1200 || (summaryText.match(/\n/g) || []).length > 15) && (
                            <span style={{ color: '#b91c1c', fontSize: '0.85rem', fontWeight: 'bold' }}>
                              ⚠️ Warning: May spill to a second printed page
                            </span>
                          )}
                        </div>
                        <textarea
                          id="summaryRemarksInput"
                          value={summaryText}
                          onChange={(e) => setSummaryText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && e.ctrlKey) {
                              e.preventDefault();
                              const nextField = document.getElementById('confirmDischargeButton');
                              if (nextField) {
                                nextField.focus();
                              }
                            }
                          }}
                          placeholder="Enter summary or remarks"
                          rows="20"
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', fontSize: '0.95rem', resize: 'vertical', minHeight: '320px' }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginTop: '0.25rem', fontSize: '0.85rem' }}>
                          <span style={{ color: summaryText.trim().length >= 20 ? '#16a34a' : '#d97706', fontWeight: 'bold' }}>
                            {summaryText.trim().length >= 20 
                              ? '✓ Remarks length requirement met (20+ characters)' 
                              : `Requires at least 20 letters (Current: ${summaryText.trim().length}/20)`}
                          </span>
                        </div>
                      </div>
                    )}
                    <button 
                      id="confirmDischargeButton" 
                      type="submit" 
                      disabled={isSubmitting}
                      className="btn btn-primary"  
                      style={{ 
                        width: '100%', 
                        padding: '0.75rem', 
                        fontSize: '1rem',
                        opacity: isSubmitting ? 0.7 : 1,
                        cursor: isSubmitting ? 'not-allowed' : 'pointer'
                      }}
                    >
                       {isSubmitting ? 'Processing...' : 'Confirm Discharge'}
                    </button>
                  </form>
                </div>
              )}

              {dischargedPatientData && (
                <div style={{ marginTop: '2rem', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', backgroundColor: 'white' }}>
                  {/* Table Header */}
                  <div style={{ backgroundColor: '#1e40af', padding: '1rem', color: 'white', textAlign: 'center', fontWeight: 'bold', fontSize: '1.25rem', letterSpacing: '0.5px' }}>
                    PATIENT DISCHARGE DETAILS
                  </div>
                  
                  {/* Landscape Layout Wrapper */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', padding: '1.5rem', backgroundColor: '#f8fafc' }}>
                    
                    {/* Left Column Table */}
                    <div style={{ flex: '1 1 45%', minWidth: '300px', backgroundColor: 'white', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#7e22ce', color: 'white' }}>
                            <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 'bold', width: '40%', borderRight: '1px solid rgba(255,255,255,0.2)' }}>Field</th>
                            <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 'bold' }}>Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#f3e8ff', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <FileText size={18} style={{ color: '#7e22ce' }} /> Discharge Number
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#b91c1c', fontWeight: 'bold', fontSize: '1.05rem' }}>
                              {dischargedPatientData.dischargeNumber || 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#dcfce7', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <User size={18} style={{ color: '#15803d' }} /> Patient ID
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.customPatientId || 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#dcfce7', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <UserCheck size={18} style={{ color: '#15803d' }} /> Patient Name
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b', fontWeight: '500' }}>
                              {dischargedPatientData.patientName || 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#ffedd5', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Smile size={18} style={{ color: '#c2410c' }} /> Age
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.age ? `${dischargedPatientData.age} Years` : 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#e0f2fe', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Users size={18} style={{ color: '#0369a1' }} /> Gender
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.gender || 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#f3e8ff', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Folder size={18} style={{ color: '#7e22ce' }} /> Case Type
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.caseType || 'NON MLC'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Right Column Table */}
                    <div style={{ flex: '1 1 45%', minWidth: '300px', backgroundColor: 'white', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#7e22ce', color: 'white' }}>
                            <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 'bold', width: '40%', borderRight: '1px solid rgba(255,255,255,0.2)' }}>Field</th>
                            <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 'bold' }}>Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#fef9c3', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <ClipboardList size={18} style={{ color: '#a16207' }} /> AR No
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.arNo || '—'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#fee2e2', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Fingerprint size={18} style={{ color: '#b91c1c' }} /> Aadhar No
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.aadharNo || '—'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#e0f2fe', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Phone size={18} style={{ color: '#0369a1' }} /> Mobile No.
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#0369a1', fontWeight: '600' }}>
                              {dischargedPatientData.mobileNo || '—'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#dcfce7', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Home size={18} style={{ color: '#15803d' }} /> Admission Ward
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.admissionWard || 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#fee2e2', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Calendar size={18} style={{ color: '#b91c1c' }} /> Admission Date
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.admissionDate ? new Date(dischargedPatientData.admissionDate).toLocaleDateString('en-GB') : '—'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#f3e8ff', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Bed size={18} style={{ color: '#7e22ce' }} /> Discharge Ward
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.dischargeWard || 'N/A'}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.75rem 1rem', backgroundColor: '#dcfce7', fontWeight: '600', color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Calendar size={18} style={{ color: '#15803d' }} /> Discharge Date
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#1e293b' }}>
                              {dischargedPatientData.dischargeDate ? new Date(dischargedPatientData.dischargeDate).toLocaleDateString('en-GB') : '—'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                  </div>
                  
                  {/* Action Buttons Panel with tabIndex and keypress blockers */}
                  <div style={{ padding: '1.25rem', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid #e2e8f0' }}>
                    <button 
                      type="button" 
                      tabIndex="-1"
                      onKeyDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onKeyPress={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onKeyUp={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onClick={(e) => {
                        // Prevent simulated enter/spacebar click activation (key events have detail = 0)
                        if (e.detail === 0) { e.preventDefault(); return; }
                        handleRevertDischarge(dischargedPatientData.customPatientId);
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', backgroundColor: '#2563eb', color: 'white', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 'bold', outline: 'none' }}
                    >
                      <RotateCcw size={18} /> Revert Discharge
                    </button>
                    <button 
                      type="button" 
                      tabIndex="-1"
                      onKeyDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onKeyPress={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onKeyUp={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onClick={(e) => {
                        if (e.detail === 0) { e.preventDefault(); return; }
                        setDischargedPatientData(null);
                        setInfoNotice('');
                        setPatientNumber('');
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', backgroundColor: '#2563eb', color: 'white', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 'bold', outline: 'none' }}
                    >
                      cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="success-wrapper">
              <div className="success-message no-print" style={{ textAlign: 'center', padding: '2rem 1rem 1rem' }}>
                <CheckCircle2 size={64} className="success-icon" style={{ margin: '0 auto 1rem auto' }} />
                <h2 style={{ marginBottom: '1rem' }}>Discharge Successful!</h2>
                {destinationId && destinationTable && (
                  <div style={{ backgroundColor: 'var(--bg-color)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem', display: 'inline-block', border: '1px solid var(--border-color)' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>Generated {destinationTable} ID:</p>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--primary-color)' }}>{destinationId}</p>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem', flexWrap: 'wrap' }}>
                  <button
                    id="okResultButton"
                    className="btn btn-primary"
                    onClick={() => {
                      const nextBtn = document.getElementById('processAnotherDischargeButton');
                      if (nextBtn) nextBtn.focus();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const nextBtn = document.getElementById('processAnotherDischargeButton');
                        if (nextBtn) nextBtn.focus();
                      }
                    }}
                    style={{ minWidth: '120px' }}
                  >
                    OK / Result
                  </button>
                  <button className="btn btn-outline" onClick={() => window.print()} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    Print Discharge Form
                  </button>
                  <button
                    id="processAnotherDischargeButton"
                    className="btn btn-outline"
                    onClick={() => {
                      setSuccess(false);
                      setPatientData(null);
                      setPatientNumber('');
                      setDischargeType('');
                      setDestinationTable('');
                      setDestinationId(null);
                      setShowRemarks(false);
                      setSummaryText('');
                      
                      // Auto-focus IP Number search bar on restart
                      setTimeout(() => {
                        const ipInput = document.getElementById('ipNumberInput');
                        if (ipInput) {
                          ipInput.focus();
                          ipInput.select();
                        }
                      }, 100);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setSuccess(false);
                        setPatientData(null);
                        setPatientNumber('');
                        setDischargeType('');
                        setDestinationTable('');
                        setDestinationId(null);
                        setShowRemarks(false);
                        setSummaryText('');
                        
                        setTimeout(() => {
                          const ipInput = document.getElementById('ipNumberInput');
                          if (ipInput) {
                            ipInput.focus();
                            ipInput.select();
                          }
                        }, 100);
                      }
                    }}
                  >
                    Process Another Discharge
                  </button>
                </div>
              </div>

              {/* Printable Discharge Summary */}
              <div className="print-section" style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', padding: '2rem', marginTop: '2rem' }}>
                <div className="print-header" style={{ position: 'relative', textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid #000', paddingBottom: '1rem' }}>
                  <img src={tnLogo} alt="TN Logo" style={{ width: '80px', height: 'auto', marginBottom: '1rem' }} />
                  
                  {destinationId && destinationTable && (
                    <div style={{ position: 'absolute', top: 0, right: 0, border: '2px solid #000', padding: '0.5rem 1rem', borderRadius: '4px', textAlign: 'left', minWidth: '150px' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 'bold', textTransform: 'uppercase', color: '#333', marginBottom: '0.25rem' }}>
                        {destinationTable.replace(/_/g, ' ')} ID
                      </div>
                      <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#000' }}>
                        {destinationId}
                      </div>
                    </div>
                  )}

                  <h2 style={{ margin: '0 0 0.5rem 0', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '900', color: '#000000', fontSize: '1.5rem' }}>
                    DISCHARGE SUMMARY - GOVERNMENT HOSPITAL VRIDHACHALAM
                  </h2>
                </div>

                <div style={{ marginBottom: '1rem', lineHeight: '1.6', fontSize: '0.95rem' }}>
                  <strong style={{ color: '#000' }}>Patient ID:</strong> {patientData?.patientId}<strong style={{ color: '#000' }}>, Name:</strong> {patientData?.patientName}<strong style={{ color: '#000' }}>, Age:</strong> {patientData?.age}<strong style={{ color: '#000' }}>, Gender:</strong> {patientData?.gender || 'N/A'}<strong style={{ color: '#000' }}>, Relation Name:</strong> {patientData?.motherName || 'N/A'}<strong style={{ color: '#000' }}>, Mobile No:</strong> {patientData?.mobileNo || 'N/A'}<strong style={{ color: '#000' }}>, Aadhar No:</strong> {patientData?.aadharNo || 'N/A'}<strong style={{ color: '#000' }}>, Address:</strong> {patientData?.address || 'N/A'}
                </div>

                {patientData?.isNewborn && (
                  <div style={{ marginBottom: '1rem', lineHeight: '1.6', fontSize: '0.95rem', borderBottom: '1px dashed #000', paddingBottom: '0.5rem' }}>
                    <strong style={{ color: '#000' }}>Newborn Details:</strong> <strong style={{ color: '#000' }}>Mother's IP No:</strong> {patientData?.motherIpNo || 'N/A'}<strong style={{ color: '#000' }}>, Baby Gender:</strong> {patientData?.gender || 'N/A'}<strong style={{ color: '#000' }}>, DOB:</strong> {patientData?.dateOfBirth || 'N/A'}<strong style={{ color: '#000' }}>, Time:</strong> {patientData?.timeOfBirth || 'N/A'}<strong style={{ color: '#000' }}>, Weight:</strong> {patientData?.birthWeight || 'N/A'} Kg<strong style={{ color: '#000' }}>, Length:</strong> {patientData?.babyLength || 'N/A'} cm<strong style={{ color: '#000' }}>, Head Circumference:</strong> {patientData?.headCircumference || 'N/A'} cm<strong style={{ color: '#000' }}>, Delivery Type:</strong> {patientData?.deliveryType || 'N/A'}<strong style={{ color: '#000' }}>, Place of Birth:</strong> {patientData?.placeOfBirth || 'N/A'}
                  </div>
                )}

                <div style={{ marginBottom: '1.5rem', lineHeight: '1.6', fontSize: '0.95rem', borderTop: '1px solid #000', borderBottom: '1px solid #000', padding: '0.5rem 0' }}>
                  <strong style={{ color: '#000' }}>Admission & Discharge Details:</strong> <strong style={{ color: '#000' }}>Case Type:</strong> {caseType}<strong style={{ color: '#000' }}>, AR No:</strong> {patientData?.arNo || 'N/A'}<strong style={{ color: '#000' }}>, Admission Date:</strong> {new Date(patientData?.admissionDate).toLocaleString()}<strong style={{ color: '#000' }}>, Admission Ward:</strong> {patientData?.wardName}<strong style={{ color: '#000' }}>, Discharge Date:</strong> {new Date(`${dischargeDate}T${dischargeTime}`).toLocaleString()}<strong style={{ color: '#000' }}>, Discharge Ward:</strong> {dischargeWard}<strong style={{ color: '#000' }}>, Discharge Type:</strong> <span style={{ fontWeight: 'bold' }}>{dischargeType}</span>
                </div>

                {summaryText && (() => {
                  const parts = getSummaryParts();
                  if (!parts.part2) {
                    return (
                      <div>
                        <h3 style={{ marginBottom: '0.5rem', fontSize: '1.1rem', textTransform: 'uppercase' }}>Summary / Remarks:</h3>
                        <div style={{ whiteSpace: 'pre-wrap', wordWrap: 'break-word', overflowWrap: 'break-word', wordBreak: 'break-word', lineHeight: '1.6', fontSize: '0.95rem' }}>
                          {parts.part1}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2.5rem' }}>
                          <div style={{ width: '120px' }}></div>
                          <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '1.05rem' }}>
                            *** END OF DISCHARGE SUMMARY ***
                          </div>
                          <div style={{ width: '120px', textAlign: 'right', fontSize: '0.95rem', fontWeight: 'bold' }}>
                            Page no : 1
                          </div>
                        </div>
                      </div>
                    );
                  } else {
                    return (
                      <div>
                        <h3 style={{ marginBottom: '0.5rem', fontSize: '1.1rem', textTransform: 'uppercase' }}>Summary / Remarks:</h3>
                        <div style={{ position: 'relative', height: '300mm' }}>
                          <div style={{ whiteSpace: 'pre-wrap', wordWrap: 'break-word', overflowWrap: 'break-word', wordBreak: 'break-word', lineHeight: '1.6', fontSize: '0.95rem' }}>
                            {parts.part1}
                          </div>
                          
                          {/* Absolute positioned footer at the bottom of the 300mm container */}
                          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ width: '120px' }}></div>
                            <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '1.05rem' }}>
                              *** END OF DISCHARGE SUMMARY (Please continue on back side of this page) ***
                            </div>
                            <div style={{ width: '120px', textAlign: 'right', fontSize: '0.95rem', fontWeight: 'bold' }}>
                              Page no : 1
                            </div>
                          </div>
                        </div>
                        
                        <div style={{ pageBreakBefore: 'always', paddingTop: '2rem' }}>
                          <div style={{ whiteSpace: 'pre-wrap', wordWrap: 'break-word', overflowWrap: 'break-word', wordBreak: 'break-word', lineHeight: '1.6', fontSize: '0.95rem' }}>
                            {parts.part2}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3rem' }}>
                            <div style={{ width: '120px' }}></div>
                            <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '1.05rem' }}>
                              *** END OF DISCHARGE SUMMARY ***
                            </div>
                            <div style={{ width: '120px', textAlign: 'right', fontSize: '0.95rem', fontWeight: 'bold' }}>
                              Page no : 2
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }
                })()}
              </div>
            </div>
          )}
        </div>
        {/* Move Audit History Modal */}
        {showAuditModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '850px', width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <History size={20} color="#2563eb" />
                  <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#1e293b' }}>Re-activated Patients Audit Log</h2>
                </div>
                <button onClick={() => setShowAuditModal(false)} className="btn btn-outline" style={{ padding: '0.35rem 0.75rem' }}>✕ Close</button>
              </div>
              <div style={{ padding: '1.5rem', overflowY: 'auto', flexGrow: 1 }}>
                {auditList.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No patients have been moved to Active Patients yet.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                        <th style={{ padding: '0.75rem', textAlign: 'left', color: '#475569' }}>Patient ID</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', color: '#475569' }}>Previous Location</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', color: '#475569' }}>Action</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', color: '#475569' }}>Transaction ID</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', color: '#475569' }}>Date / Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditList.map((log, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.75rem', fontWeight: 600, color: '#0f172a' }}>{log.patientId}</td>
                          <td style={{ padding: '0.75rem' }}>
                            <span style={{ padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 600, backgroundColor: log.previousLocation === 'Discharge Records' ? '#fef3c7' : (log.previousLocation === 'Temporary Active' ? '#f3e8ff' : '#e0f2fe'), color: log.previousLocation === 'Discharge Records' ? '#b45309' : (log.previousLocation === 'Temporary Active' ? '#7e22ce' : '#0369a1') }}>
                              {log.previousLocation}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem', color: '#16a34a', fontWeight: 600 }}>{log.action}</td>
                          <td style={{ padding: '0.75rem' }}><code>{log.transactionId}</code></td>
                          <td style={{ padding: '0.75rem', color: '#64748b' }}>{log.dateTime}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', textAlign: 'right' }}>
                <button onClick={() => setShowAuditModal(false)} className="btn btn-primary" style={{ backgroundColor: '#2563eb' }}>Done</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default DischargePage;
