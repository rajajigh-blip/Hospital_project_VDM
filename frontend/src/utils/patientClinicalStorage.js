// ==========================================================================
// patientClinicalStorage.js - Persistent Clinical Treatment & Investigation Store
// ==========================================================================

const STORAGE_PREFIX = 'ghvdm_clinical_patient_';
const AUDIT_PREFIX = 'ghvdm_clinical_audit_';

// Calculate days between two dates inclusive
export const calculateDaysStay = (startDateStr, endDateStr = null) => {
  if (!startDateStr) return 1;
  try {
    const start = new Date(startDateStr);
    const end = endDateStr ? new Date(endDateStr) : new Date();
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(1, diffDays || 1);
  } catch {
    return 1;
  }
};

// Format date helper YYYY-MM-DD
export const formatDateStr = (dateObj) => {
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Generate default 3 shifts for a specific day
export const createDefaultShiftsForDay = (dayIndex, dateStr) => {
  return {
    day: dayIndex,
    date: dateStr,
    shifts: {
      morning: {
        shiftName: 'Morning Shift (06:00 AM - 02:00 PM)',
        medicineGiven: '',
        injectionGiven: '',
        bloodTestCollected: false,
        selectedBloodTests: [],
        otherBloodTest: '',
        xrayAdvised: false,
        ecgCompleted: false,
        patientCondition: 'Stable',
        temperature: '',
        bloodPressure: '',
        pulseRate: '',
        spo2: '',
        doctorInstruction: '',
        nextTreatment: '',
        nurseName: '',
        updatedAt: null
      },
      afternoon: {
        shiftName: 'Afternoon Shift (02:00 PM - 08:00 PM)',
        medicineGiven: '',
        injectionGiven: '',
        bloodTestCollected: false,
        selectedBloodTests: [],
        otherBloodTest: '',
        xrayAdvised: false,
        ecgCompleted: false,
        patientCondition: 'Stable',
        temperature: '',
        bloodPressure: '',
        pulseRate: '',
        spo2: '',
        doctorInstruction: '',
        nextTreatment: '',
        nurseName: '',
        updatedAt: null
      },
      night: {
        shiftName: 'Night Shift (08:00 PM - 06:00 AM)',
        medicineGiven: '',
        injectionGiven: '',
        bloodTestCollected: false,
        selectedBloodTests: [],
        otherBloodTest: '',
        xrayAdvised: false,
        ecgCompleted: false,
        patientCondition: 'Stable',
        temperature: '',
        bloodPressure: '',
        pulseRate: '',
        spo2: '',
        doctorInstruction: '',
        nextTreatment: '',
        nurseName: '',
        updatedAt: null
      }
    }
  };
};

// Initialize or load clinical record for a patient
export const loadPatientClinicalRecord = (patientId, admissionDate, dischargeDate = null) => {
  if (!patientId) return null;

  const storageKey = `${STORAGE_PREFIX}${patientId.trim()}`;
  let existing = null;
  
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      existing = JSON.parse(raw);
    }
  } catch (e) {
    console.error('Error reading clinical record from storage:', e);
  }

  const daysCount = calculateDaysStay(admissionDate, dischargeDate);
  const baseDate = admissionDate ? new Date(admissionDate) : new Date();

  // If no record exists, generate initial template
  if (!existing) {
    const initialDays = [];
    for (let i = 1; i <= Math.max(daysCount, 1); i++) {
      const dayDate = new Date(baseDate);
      dayDate.setDate(baseDate.getDate() + (i - 1));
      initialDays.push(createDefaultShiftsForDay(i, formatDateStr(dayDate)));
    }

    const newRecord = {
      patientId: patientId.trim(),
      diagnosis: {
        identifiedDisease: '',
        provisionalDiagnosis: '',
        finalDiagnosis: '',
        currentClinicalCondition: 'Stable',
        clinicalAssessment: ''
      },
      treatmentPlan: {
        todayTreatment: '',
        medicines: [
          { name: '', dose: '', route: 'Oral', frequency: 'TID', remarks: '' }
        ],
        doctorInstructions: '',
        nextActionPlan: ''
      },
      days: initialDays,
      investigations: [],
      discharge: {
        isDischarged: !!dischargeDate,
        dischargeDate: dischargeDate || '',
        dischargeTime: '',
        dischargeType: 'Normal Discharge',
        dischargeWard: '',
        dischargeNumber: '',
        conditionAtDischarge: 'Stable / Improved',
        dischargeAdvice: '',
        summary: ''
      },
      createdAt: new Date().toISOString(),
      lastUpdatedAt: new Date().toISOString()
    };

    savePatientClinicalRecord(patientId, newRecord, 'Initial record creation');
    return newRecord;
  }

  // Ensure discharge field exists
  if (!existing.discharge) {
    existing.discharge = {
      isDischarged: !!dischargeDate,
      dischargeDate: dischargeDate || '',
      dischargeTime: '',
      dischargeType: 'Normal Discharge',
      dischargeWard: '',
      dischargeNumber: '',
      conditionAtDischarge: 'Stable / Improved',
      dischargeAdvice: '',
      summary: ''
    };
  }

  // Ensure all days up to daysCount exist
  if (existing.days && existing.days.length < daysCount) {
    const currentLength = existing.days.length;
    for (let i = currentLength + 1; i <= daysCount; i++) {
      const dayDate = new Date(baseDate);
      dayDate.setDate(baseDate.getDate() + (i - 1));
      existing.days.push(createDefaultShiftsForDay(i, formatDateStr(dayDate)));
    }
    savePatientClinicalRecord(patientId, existing, `Auto-extended stay to ${daysCount} days`);
  }

  return existing;
};

// Save record with audit logging
export const savePatientClinicalRecord = (patientId, record, changeDescription = 'Updated treatment details', updatedBy = 'Staff Nurse') => {
  if (!patientId || !record) return false;
  const storageKey = `${STORAGE_PREFIX}${patientId.trim()}`;
  const auditKey = `${AUDIT_PREFIX}${patientId.trim()}`;

  try {
    record.lastUpdatedAt = new Date().toISOString();
    localStorage.setItem(storageKey, JSON.stringify(record));

    // Audit Trail: Append without overwriting history
    let auditList = [];
    try {
      const rawAudit = localStorage.getItem(auditKey);
      if (rawAudit) auditList = JSON.parse(rawAudit);
    } catch {
      auditList = [];
    }

    const auditEntry = {
      id: Date.now(),
      timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      action: changeDescription,
      updatedBy: updatedBy || 'Staff Nurse',
      patientId: patientId.trim()
    };

    auditList.unshift(auditEntry);
    if (auditList.length > 50) auditList = auditList.slice(0, 50); // Keep last 50 edits
    localStorage.setItem(auditKey, JSON.stringify(auditList));

    return true;
  } catch (e) {
    console.error('Failed to save patient clinical record:', e);
    return false;
  }
};

// Get audit history
export const getPatientAuditHistory = (patientId) => {
  if (!patientId) return [];
  const auditKey = `${AUDIT_PREFIX}${patientId.trim()}`;
  try {
    const raw = localStorage.getItem(auditKey);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};
