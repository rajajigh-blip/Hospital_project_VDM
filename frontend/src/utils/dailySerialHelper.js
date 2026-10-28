export { formatTime12Hour } from './timeFormat';
import { formatTime12Hour } from './timeFormat';

/**
 * Normalizes any date string (ISO, DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DDTHH:mm:ss) to standard YYYY-MM-DD.
 */
export function normalizeDateToYYYYMMDD(dateVal) {
  if (!dateVal) return '';
  const s = String(dateVal).trim();
  if (!s || s === '—' || s.toUpperCase() === 'NIL' || s.toUpperCase() === 'NULL') return '';

  // Match YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Match DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }

  // Try Date parsing
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return '';
}

/**
 * Returns today's local date in YYYY-MM-DD.
 */
export function getLocalTodayDateStr() {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().split('T')[0];
}

/**
 * Checks if a given date matches today's calendar date.
 */
export function isDateToday(dateVal, todayStr = getLocalTodayDateStr()) {
  const norm = normalizeDateToYYYYMMDD(dateVal);
  return Boolean(norm && norm === todayStr);
}

/**
 * Converts any time string to minutes from midnight (0 to 1439) for accurate chronological sorting.
 */
export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 720; // Default midday if unknown
  const s = String(timeStr).trim().toUpperCase();
  const isPM = s.includes('PM');
  const isAM = s.includes('AM');
  const clean = s.replace(/[^0-9:]/g, '');
  const parts = clean.split(':');
  if (!parts[0]) return 720;
  let h = parseInt(parts[0], 10);
  let m = parseInt(parts[1] || '0', 10);
  if (isNaN(h)) return 720;
  if (isNaN(m)) m = 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
}

/**
 * Compares two patient admission records chronologically on the same day:
 * 1. Admission time ascending
 * 2. Database ID ascending
 * 3. IP sequence number ascending
 */
export function compareAdmissionAscending(a, b) {
  const timeA = parseTimeToMinutes(a.admissionTime || a.time);
  const timeB = parseTimeToMinutes(b.admissionTime || b.time);
  if (timeA !== timeB) return timeA - timeB;

  const idA = Number(a.id) || 0;
  const idB = Number(b.id) || 0;
  if (idA && idB && idA !== idB) return idA - idB;

  const getSeq = (p) => {
    const raw = String(p.patientId || p.customPatientId || '');
    const num = raw.includes('-') ? raw.split('-')[1] : raw;
    return parseInt(num, 10) || 0;
  };
  return getSeq(a) - getSeq(b);
}

/**
 * Generates an automatic daily admission serial map for patients.
 * Groups patients by their admission date (YYYY-MM-DD).
 * For each calendar day:
 * - 1st admission gets 1
 * - 2nd admission gets 2
 * - Subsequent get 3, 4, 5...
 * - Next calendar day restarts from 1!
 * 
 * Returns a Map keyed by both `patientId` (string) and database `id` (string/number).
 */
export function computeDailyAdmissionSerialMap(patientsList) {
  if (!Array.isArray(patientsList) || patientsList.length === 0) {
    return new Map();
  }

  // 1. Group records by normalized admission date
  const byDate = new Map();
  const seenByDate = new Map();

  for (const p of patientsList) {
    if (!p) continue;
    const dateStr = normalizeDateToYYYYMMDD(p.admissionDate || p.date);
    if (!dateStr) continue;

    const pid = String(p.patientId || p.customPatientId || p.id || '').trim().toUpperCase();
    if (!byDate.has(dateStr)) {
      byDate.set(dateStr, []);
      seenByDate.set(dateStr, new Set());
    }

    const seenSet = seenByDate.get(dateStr);
    if (pid && seenSet.has(pid)) continue;
    if (pid) seenSet.add(pid);

    byDate.get(dateStr).push(p);
  }

  // 2. Sort each date chronologically ascending and assign serial numbers 1..N
  const serialMap = new Map();

  for (const [dateStr, list] of byDate.entries()) {
    const sorted = [...list].sort(compareAdmissionAscending);
    sorted.forEach((p, idx) => {
      const serialNo = idx + 1;
      const meta = {
        serialNumber: serialNo,
        totalForDay: sorted.length,
        dateIso: dateStr,
        isFirstOfDay: serialNo === 1,
        isLastOfDay: serialNo === sorted.length
      };

      if (p.id != null) serialMap.set(`ID_${p.id}`, meta);
      const pid = String(p.patientId || p.customPatientId || '').trim().toUpperCase();
      if (pid) serialMap.set(`PID_${pid}`, meta);
    });
  }

  return serialMap;
}

/**
 * Retrieves the Today Admission Serial Number for an active patient.
 * Requirement:
 * - Only patients admitted today receive Today Admission Serial No. (1, 2, 3...)
 * - Patients admitted on previous days display '-' (their admission date & time are preserved)
 */
export function getTodayAdmissionSerialNo(patient, serialMap, todayStr = getLocalTodayDateStr()) {
  if (!patient) return '-';
  const admDate = normalizeDateToYYYYMMDD(patient.admissionDate || patient.date);
  if (admDate !== todayStr) {
    return '-';
  }

  const pid = String(patient.patientId || patient.customPatientId || '').trim().toUpperCase();
  const entry = (pid && serialMap?.get(`PID_${pid}`)) || (patient.id != null && serialMap?.get(`ID_${patient.id}`));
  if (entry && entry.serialNumber) {
    return entry.serialNumber;
  }

  return '-';
}

/**
 * Returns the effective date for staff discharge work tracking:
 * Prioritizes `documentCompletedDate` (the day staff completed/prepared the discharge paperwork),
 * falling back to clinical `dischargeDate`.
 */
export function getDischargeEffectiveDate(record) {
  if (!record) return '';
  return normalizeDateToYYYYMMDD(
    record.documentCompletedDate ||
    record.documentDate ||
    record.dischargeDate ||
    record.date
  );
}

/**
 * Returns the effective time for staff discharge work tracking:
 * Prioritizes `documentCompletedTime` falling back to `dischargeTime`.
 */
export function getDischargeEffectiveTime(record) {
  if (!record) return '';
  return record.documentCompletedTime || record.dischargeTime || record.time || '';
}

/**
 * Compares two patient discharge records chronologically on the same day:
 * 1. Effective completed/discharge time ascending
 * 2. Database ID ascending
 */
export function compareDischargeAscending(a, b) {
  const timeA = parseTimeToMinutes(getDischargeEffectiveTime(a));
  const timeB = parseTimeToMinutes(getDischargeEffectiveTime(b));
  if (timeA !== timeB) return timeA - timeB;

  const idA = Number(a.id) || 0;
  const idB = Number(b.id) || 0;
  return idA - idB;
}

/**
 * Generates an automatic daily discharge serial map based on the date
 * the discharge document was completed (falling back to clinical discharge date).
 * 
 * For each calendar day:
 * - 1st completed document gets 1
 * - 2nd completed document gets 2
 * - Subsequent get 3, 4, 5...
 * - Next calendar day restarts from 1!
 * 
 * This ensures that if a patient discharged on 26/10 has their paperwork
 * finalized today (28/10), it is counted in today's completed workload (e.g. #1, #2, #3...).
 */
export function computeDailyDischargeSerialMap(dischargeList) {
  if (!Array.isArray(dischargeList) || dischargeList.length === 0) {
    return new Map();
  }

  const byDate = new Map();
  const seenByDate = new Map();

  for (const d of dischargeList) {
    if (!d) continue;
    const dateStr = getDischargeEffectiveDate(d);
    if (!dateStr) continue;

    const key = String(d.id || d.dischargeNumber || d.customPatientId || '').trim().toUpperCase();
    if (!byDate.has(dateStr)) {
      byDate.set(dateStr, []);
      seenByDate.set(dateStr, new Set());
    }

    const seenSet = seenByDate.get(dateStr);
    if (key && seenSet.has(key)) continue;
    if (key) seenSet.add(key);

    byDate.get(dateStr).push(d);
  }

  const serialMap = new Map();

  for (const [dateStr, list] of byDate.entries()) {
    const sorted = [...list].sort(compareDischargeAscending);
    sorted.forEach((d, idx) => {
      const serialNo = idx + 1;
      const meta = {
        serialNumber: serialNo,
        totalForDay: sorted.length,
        dateIso: dateStr,
        isFirstOfDay: serialNo === 1,
        isLastOfDay: serialNo === sorted.length
      };

      if (d.id != null) serialMap.set(`ID_${d.id}`, meta);
      const dischNo = String(d.dischargeNumber || '').trim().toUpperCase();
      if (dischNo) serialMap.set(`DNO_${dischNo}`, meta);
      const pid = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').trim().toUpperCase();
      if (pid) serialMap.set(`PID_${pid}`, meta);
    });
  }

  return serialMap;
}

/**
 * Retrieves the Today Discharge Serial Number for a discharge record.
 * Calculated based on the Discharge Document Completed Date (Discharge Document Completed Date & Time).
 * - If paperwork completed today: returns today's continuous serial number (1, 2, 3...)
 * - If historical completion date: returns that date's daily continuous serial number (1, 2, 3...)
 * - If onlyToday is true and paperwork was completed on another date: returns '-'
 */
export function getTodayDischargeSerialNo(record, serialMap, todayStr = getLocalTodayDateStr(), onlyToday = false) {
  if (!record) return '-';
  const effectiveDate = getDischargeEffectiveDate(record);
  if (onlyToday && effectiveDate !== todayStr) {
    return '-';
  }

  const dischNo = String(record.dischargeNumber || '').trim().toUpperCase();
  const pid = String(record.customPatientId || (record.patient && record.patient.patientId) || record.patientId || '').trim().toUpperCase();

  const entry = (dischNo && serialMap?.get(`DNO_${dischNo}`)) ||
                (record.id != null && serialMap?.get(`ID_${record.id}`)) ||
                (pid && serialMap?.get(`PID_${pid}`));

  if (entry && entry.serialNumber) {
    return entry.serialNumber;
  }

  return '-';
}
