import React, { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import html2canvas from 'html2canvas';
import { calculateDietSupplies, calculateBananaRequiredKg, isBananaDietItem, finishLessDecimal, formatFinishLess3, getStoredContractors, getStoredDietItems, saveStoredContractors, saveStoredDietItems, isRemovedIndividualVegetableItem, enforceSrinivasanDailyFourItems, WARD_MASTER_14_DETAILS, DIET_WARD_OPTIONS_14, mapToCanonicalWard, getWardDisplayWithFull, isEggEligibleWard, buildLiveDietRowsFromActivePatients } from '../../utils/activePatientsHelper';
import MonthlyDietSheetModal from './MonthlyDietSheetModal';
import FoodItemSupplierModal from './FoodItemSupplierModal';
import HospitalDietDbBackupView from './HospitalDietDbBackupView';
import ItemExclusionModal from './ItemExclusionModal';
import ChilliGrindingBreakdownModal from './ChilliGrindingBreakdownModal';
import {
  calculateChilliGrindingSupplies,
  getStoredChilliGrindingSets,
  saveStoredChilliGrindingSets,
  getStoredChilliGrindingLock,
  saveStoredChilliGrindingLock,
  CHILLI_SET_MASTER_ITEM,
  CHILLI_GRINDING_ITEMS,
  TOTAL_SET_WEIGHT_KG
} from '../../utils/chilliGrindingHelper';
import {
  PORIYAL_PER_PERSON_QTY,
  SRINIVASAN_VEGETABLES,
  JAMUNALI_VEGETABLES,
  ALL_PORIYAL_VEGETABLES,
  TAMIL_DAY_NAMES,
  ENGLISH_DAY_NAMES,
  getPoriyalConfigForDate,
  getStoredPoriyalSelection,
  saveStoredPoriyalSelection,
  getStoredPoriyalLock,
  saveStoredPoriyalLock,
  calculatePoriyalSupplies
} from '../../utils/poriyalVegetableHelper';
import { Lock, Unlock, Mail, KeyRound, AlertCircle, Check, X, ShieldCheck, Package } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export const DEFAULT_MANUAL_DIET_ROWS = WARD_MASTER_14_DETAILS.map((w, idx) => ({
  id: String(idx + 1),
  wardCode: w.code,
  fullWardName: w.fullName,
  wardName: w.displayWithFull,
  dietCount: 0,
  selfFoodCount: 0,
  eggCount: 0,
  remarks: w.code === 'SNCU' ? 'SNCU - Self Food' : (w.code === 'HD-M' || w.code === 'HD-F' ? 'Dialysis - Self Food' : '')
}));

export const WARD_OPTIONS = Array.from(new Set(DIET_WARD_OPTIONS_14));

export const sanitizeAndNormalizeDietRows = (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows.map((r, idx) => {
    let rawW = String(r?.wardName || '').trim();
    const upper = rawW.toUpperCase();
    // Upgrade legacy row 7 "PS2 - SNCU" to "PS2 - PS Ward-2"
    if (upper === 'PS2 - SNCU' || upper === 'PS2' || upper.startsWith('PS2 -')) {
      rawW = 'PS2 - PS Ward-2';
    }
    const canonicalDisplay = getWardDisplayWithFull(rawW) || rawW;
    const canonicalCode = mapToCanonicalWard(canonicalDisplay);
    const dCount = Math.max(0, parseInt(r?.dietCount, 10) || 0);
    const sCount = Math.max(0, parseInt(r?.selfFoodCount, 10) || 0);
    // Preserve manualEggOverride in Ward-wise Manual mode; otherwise default LWD, PS1, PS2 -> dCount
    const hasManualEgg = r?.manualEggOverride === true && r?.eggCount !== undefined;
    const eCount = hasManualEgg
      ? Math.max(0, parseInt(r.eggCount, 10) || 0)
      : (isEggEligibleWard(canonicalDisplay) ? dCount : 0);
    let rem = r?.remarks || '';
    if (canonicalDisplay.startsWith('PS2') && rem === 'SNCU') {
      rem = '';
    }
    return {
      ...r,
      id: String(idx + 1),
      wardCode: canonicalCode,
      wardName: canonicalDisplay,
      dietCount: dCount,
      selfFoodCount: sCount,
      eggCount: eCount,
      manualEggOverride: hasManualEgg,
      remarks: rem,
      isLocked: !!r?.isLocked,
      userSaved: !!r?.userSaved
    };
  });
};

const getStoredCalculationMethod = () => 'DIRECT_TOTAL';

const saveStoredCalculationMethod = (dateStr) => {
  try {
    localStorage.setItem(`gh_diet_calc_method_v2_${dateStr}`, 'DIRECT_TOTAL');
  } catch (e) {}
};

const ensureSelectiveLocalDietCountsReset = () => {
  try {
    if (localStorage.getItem('gh_selective_diet_counts_reset_v2') === 'true') return;
    const allKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) allKeys.push(k);
    }
    allKeys.forEach(k => {
      if (k.startsWith('gh_diet_direct_totals_')) {
        localStorage.setItem(
          k,
          JSON.stringify({
            totalPatients: 0,
            totalEgg: 0,
            totalSelfFood: 0,
            isManualEntry: true
          })
        );
      } else if (k.startsWith('gh_chilli_grinding_sets_') || k.startsWith('gh_chilli_grinding_kg_')) {
        localStorage.setItem(k, '0');
      } else if (k.startsWith('gh_chilli_grinding_lock_')) {
        localStorage.setItem(k, 'false');
      } else if (k.startsWith('gh_manual_diet_v1_') || (k.startsWith('gh_manual_diet_') && !k.startsWith('gh_manual_diet_lock_'))) {
        try {
          const raw = localStorage.getItem(k);
          const parsed = raw ? JSON.parse(raw) : null;
          if (Array.isArray(parsed)) {
            const zeroed = parsed.map(r => ({
              ...r,
              dietCount: 0,
              selfFoodCount: 0,
              eggCount: 0
            }));
            localStorage.setItem(k, JSON.stringify(zeroed));
          }
        } catch (e) {}
      }
    });
    localStorage.setItem('gh_selective_diet_counts_reset_v2', 'true');
  } catch (e) {}
};

const getStoredDirectTotals = (dateStr) => {
  ensureSelectiveLocalDietCountsReset();
  try {
    const raw = localStorage.getItem(`gh_diet_direct_totals_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const p = Math.max(0, parseInt(parsed.totalPatients, 10) || 0);
        const eg = Math.max(0, parseInt(parsed.totalEgg, 10) || 0);
        const sf = Math.max(0, parseInt(parsed.totalSelfFood, 10) || 0);
        const adm = parsed.totalAdmitted !== undefined
          ? Math.max(0, parseInt(parsed.totalAdmitted, 10) || 0)
          : (p + sf);
        if (p === 454 && sf === 155 && eg === 127 && !parsed.isManualEntry) {
          return { totalAdmitted: 0, totalPatients: 0, totalEgg: 0, totalSelfFood: 0 };
        }
        return {
          totalAdmitted: adm,
          totalPatients: p,
          totalEgg: eg,
          totalSelfFood: sf
        };
      }
    }
  } catch (e) {}
  return { totalAdmitted: 0, totalPatients: 0, totalEgg: 0, totalSelfFood: 0 };
};

const saveStoredDirectTotals = (dateStr, totalsObj, isManualEntry = true) => {
  try {
    const p = Math.max(0, parseInt(totalsObj?.totalPatients, 10) || 0);
    const eg = Math.max(0, parseInt(totalsObj?.totalEgg, 10) || 0);
    const sf = Math.max(0, parseInt(totalsObj?.totalSelfFood, 10) || 0);
    const adm = totalsObj?.totalAdmitted !== undefined
      ? Math.max(0, parseInt(totalsObj.totalAdmitted, 10) || 0)
      : (p + sf);
    const clean = {
      totalAdmitted: adm,
      totalPatients: p,
      totalEgg: eg,
      totalSelfFood: sf,
      isManualEntry: !!isManualEntry
    };
    localStorage.setItem(`gh_diet_direct_totals_${dateStr}`, JSON.stringify(clean));
  } catch (e) {}
};

const isLegacyOrDummyDietRows = (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return true;
  const hasUserSaved = rows.some(r => r && r.userSaved === true);
  const totalDiet = rows.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
  const totalSelf = rows.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
  const totalEgg = rows.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
  if (totalDiet === 800 && totalSelf === 102 && totalEgg === 195) return true;
  // Detect old un-rectified auto-generated snapshot where adult age=0 caused Self Food = 178
  if (!hasUserSaved && totalDiet === 401 && totalSelf === 178) return true;
  if (hasUserSaved) return false;
  if (rows.length !== WARD_MASTER_14_DETAILS.length) return true;
  if (totalDiet === 0 && totalSelf === 0 && totalEgg === 0) return true;
  for (let i = 0; i < WARD_MASTER_14_DETAILS.length; i++) {
    if (!rows[i] || rows[i].wardName !== WARD_MASTER_14_DETAILS[i].displayWithFull) {
      return true;
    }
    // Check if any non-egg-eligible ward erroneously has eggCount > 0
    if (!isEggEligibleWard(rows[i].wardName) && (parseInt(rows[i].eggCount, 10) || 0) > 0) {
      return true;
    }
  }
  return false;
};

const getStoredManualDiet = (dateStr) => {
  try {
    const raw = localStorage.getItem(`gh_manual_diet_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && !isLegacyOrDummyDietRows(parsed)) {
        return sanitizeAndNormalizeDietRows(parsed);
      }
    }
  } catch (e) {
    console.error('Error reading manual diet from localStorage', e);
  }
  return null;
};

const saveStoredManualDiet = (dateStr, rows) => {
  try {
    localStorage.setItem(`gh_manual_diet_${dateStr}`, JSON.stringify(rows));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gh_manual_diet_updated', { detail: { date: dateStr, rows } }));
    }
  } catch (e) {
    console.error('Error saving manual diet to localStorage', e);
  }
};

const getStoredExcludedItems = (dateStr) => {
  try {
    const raw = localStorage.getItem(`gh_diet_excluded_items_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error reading excluded items from localStorage', e);
  }
  return [];
};

const saveStoredExcludedItems = (dateStr, itemIds) => {
  try {
    localStorage.setItem(`gh_diet_excluded_items_${dateStr}`, JSON.stringify(itemIds));
  } catch (e) {
    console.error('Error saving excluded items to localStorage', e);
  }
};

const getStoredManualDietLock = (dateStr) => {
  try {
    return localStorage.getItem(`gh_manual_diet_locked_${dateStr}`) === 'true';
  } catch (e) {
    return false;
  }
};

const saveStoredManualDietLock = (dateStr, isLocked) => {
  try {
    localStorage.setItem(`gh_manual_diet_locked_${dateStr}`, isLocked ? 'true' : 'false');
  } catch (e) {
    console.error('Error saving diet lock state to localStorage', e);
  }
};

const DIET_SAVED_STEPS_PREFIX = 'gh_diet_saved_steps_v1_';

const getStoredSavedWorkflowSteps = (dateStr) => {
  try {
    const raw = localStorage.getItem(`${DIET_SAVED_STEPS_PREFIX}${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {
    console.error('Failed to read saved workflow steps', e);
  }
  return { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false };
};

const saveStoredSavedWorkflowSteps = (dateStr, stepsObj) => {
  try {
    localStorage.setItem(`${DIET_SAVED_STEPS_PREFIX}${dateStr}`, JSON.stringify(stepsObj));
  } catch (e) {
    console.error('Failed to save workflow steps', e);
  }
};

const DIET_CHILLI_KG_PREFIX = 'gh_diet_chilli_kg_v1_';

const getStoredChilliKg = (dateStr, fallbackSets = 0) => {
  try {
    const raw = localStorage.getItem(`${DIET_CHILLI_KG_PREFIX}${dateStr}`);
    if (raw !== null && raw !== undefined && raw !== '') {
      const num = parseFloat(raw);
      if (!isNaN(num) && num >= 0) return num;
    }
  } catch (e) {}
  return fallbackSets > 0 ? 50 : 0;
};

const saveStoredChilliKg = (dateStr, kgVal) => {
  try {
    localStorage.setItem(`${DIET_CHILLI_KG_PREFIX}${dateStr}`, String(kgVal ?? 0));
  } catch (e) {}
};

const getStoredEmailChoice = (dateStr) => {
  try {
    const v = localStorage.getItem(`gh_diet_email_choice_${dateStr}`);
    if (v === 'YES' || v === 'NO') return v;
  } catch (e) {}
  return 'NO';
};

const saveStoredEmailChoice = (dateStr, choice) => {
  try {
    localStorage.setItem(`gh_diet_email_choice_${dateStr}`, choice === 'NO' ? 'NO' : 'YES');
  } catch (e) {}
};

const getStoredUnlockAuditLogs = (dateStr) => {
  try {
    const raw = localStorage.getItem(`gh_diet_unlock_audit_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

const saveStoredUnlockAuditLogs = (dateStr, logs) => {
  try {
    localStorage.setItem(`gh_diet_unlock_audit_${dateStr}`, JSON.stringify(Array.isArray(logs) ? logs : []));
  } catch (e) {}
};

const getStoredSummaryRemarks = (dateStr) => {
  try {
    return localStorage.getItem(`gh_diet_summary_remarks_${dateStr}`) || '';
  } catch (e) {
    return '';
  }
};

const saveStoredSummaryRemarks = (dateStr, remarks) => {
  try {
    localStorage.setItem(`gh_diet_summary_remarks_${dateStr}`, String(remarks || '').slice(0, 250));
  } catch (e) {}
};

const getStoredQ7Actions = (dateStr) => {
  try {
    const raw = localStorage.getItem(`gh_diet_q7_actions_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          genDailyReport: parsed.genDailyReport !== undefined ? !!parsed.genDailyReport : true,
          genContractorReport: parsed.genContractorReport !== undefined ? !!parsed.genContractorReport : true
        };
      }
    }
  } catch (e) {}
  return { genDailyReport: true, genContractorReport: true };
};

const saveStoredQ7Actions = (dateStr, actionsObj) => {
  try {
    localStorage.setItem(`gh_diet_q7_actions_${dateStr}`, JSON.stringify({
      genDailyReport: !!actionsObj?.genDailyReport,
      genContractorReport: !!actionsObj?.genContractorReport
    }));
  } catch (e) {}
};

const addDaysToIsoDate = (isoDateStr, daysToAdd) => {
  try {
    const [y, m, d] = String(isoDateStr || '').split('-').map(Number);
    if (!y || !m || !d) return isoDateStr;
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + daysToAdd);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch (e) {
    return isoDateStr;
  }
};

const getDateWiseEntryStatus = (dateIso, currentSelectedIso) => {
  const locked = getStoredManualDietLock(dateIso);
  if (locked) return 'Locked';
  const savedSteps = getStoredSavedWorkflowSteps(dateIso);
  const dt = getStoredDirectTotals(dateIso);
  const hasDraft = Boolean(
    localStorage.getItem(`gh_diet_entry_status_${dateIso}`) === 'DRAFT' ||
    savedSteps?.[1] || savedSteps?.[3] ||
    (dt && (dt.totalPatients > 0 || dt.totalEgg > 0 || dt.totalSelfFood > 0))
  );
  if (hasDraft) return 'Draft / Saved';
  if (dateIso === currentSelectedIso) return 'New Entry';
  return dateIso > currentSelectedIso ? 'Pending' : 'New Entry';
};

const DietListSection = ({ activePatients, isPatientInActiveList, isTrueActivePatient, hideWizardShell = false, onReturnToMainMenu = null }) => {
  const datePickerRef = useRef(null);
  // Keyboard Entry Refs for Single Page 7 Questions (Q1 -> Q2 -> Q3 -> Q4 -> Q5 -> Q6 -> Q7 -> SAVE ALL -> SAVE & LOCK ALL)
  const q1DateTextRef = useRef(null);
  const q2PatientWiseRadioRef = useRef(null);
  const q2WardWiseRadioRef = useRef(null);
  const q3TotalPatientsRef = useRef(null);
  const q3DietPatientsRef = useRef(null);
  const q3EggCountRef = useRef(null);
  const q3SelfFoodCountRef = useRef(null);
  const q4VegetableSelectRef = useRef(null);
  const q5ChilliYesRadioRef = useRef(null);
  const q5ChilliNoRadioRef = useRef(null);
  const q5ChilliSetSelectRef = useRef(null);
  const q6SummaryInputRef = useRef(null);
  const q7DailyReportCheckRef = useRef(null);
  const q7ContractorReportCheckRef = useRef(null);
  const saveAllDraftBtnRef = useRef(null);
  const saveAndLockAllBtnRef = useRef(null);

  const [selectedDate, setSelectedDate] = useState(() => {
    return localStorage.getItem('gh_diet_selected_date') || (() => {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    })();
  });

  // View Mode: 'SINGLE_PAGE' (Computer Friendly 7 Questions on Single Page) | 'SLIDES_7' (Mobile 7-Slide Mode)
  const [entryViewMode, setEntryViewMode] = useState('SINGLE_PAGE');
  const [q1TypedDateText, setQ1TypedDateText] = useState(() => {
    const initIso = localStorage.getItem('gh_diet_selected_date') || '';
    const [y, m, d] = initIso.split('-');
    return d && m && y ? `${d}/${m}/${y}` : '';
  });
  const [dietSummaryRemarks, setDietSummaryRemarks] = useState(() => getStoredSummaryRemarks(selectedDate));
  const [q7Actions, setQ7Actions] = useState(() => getStoredQ7Actions(selectedDate));
  const [showWardBreakdownInline, setShowWardBreakdownInline] = useState(false);
  const [lastLockedDateInfo, setLastLockedDateInfo] = useState(null);

  const [isDietLocked, setIsDietLocked] = useState(() => getStoredManualDietLock(selectedDate));
  const [activeWorkflowStep, setActiveWorkflowStep] = useState(1);
  const [isWorkflowFullScreen, setIsWorkflowFullScreen] = useState(false);
  const [savedWorkflowSteps, setSavedWorkflowSteps] = useState(() => getStoredSavedWorkflowSteps(selectedDate));
  const [chilliKgInput, setChilliKgInput] = useState(() => getStoredChilliKg(selectedDate, getStoredChilliGrindingSets(selectedDate)));
  const [calculationMethod, setCalculationMethod] = useState(() => getStoredCalculationMethod(selectedDate));
  const [showAllThreeStep4Tables, setShowAllThreeStep4Tables] = useState(false);
  const [sendEmailChoice, setSendEmailChoice] = useState(() => getStoredEmailChoice(selectedDate));
  const [unlockAuditLogs, setUnlockAuditLogs] = useState(() => getStoredUnlockAuditLogs(selectedDate));

  const [manualRows, setManualRows] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const initDate = localStorage.getItem('gh_diet_selected_date') || `${yyyy}-${mm}-${dd}`;
    const stored = getStoredManualDiet(initDate);
    const rows = stored || DEFAULT_MANUAL_DIET_ROWS.map(r => ({ ...r, dietCount: 0, selfFoodCount: 0, eggCount: 0 }));
    return rows.map(r => ({ ...r, isLocked: false }));
  });

  const [directTotals, setDirectTotals] = useState(() => getStoredDirectTotals(selectedDate));

  const handleSelectCalculationMethod = (method) => {
    if (isDietLocked) return;
    setCalculationMethod(method);
    saveStoredCalculationMethod(selectedDate, method);
    if (method === 'WARD_MANUAL') {
      setShowWardBreakdownInline(true);
    } else {
      setShowWardBreakdownInline(false);
    }
  };

  const handleDirectTotalChange = (field, rawVal) => {
    if (isDietLocked) return;
    const cleanVal = rawVal === '' ? '' : Math.max(0, parseInt(rawVal, 10) || 0);
    setDirectTotals(prev => {
      const next = { ...prev, [field]: cleanVal };
      if (field === 'totalAdmitted') {
        const selfNum = Math.max(0, parseInt(prev?.totalSelfFood, 10) || 0);
        const currentDiet = Math.max(0, parseInt(prev?.totalPatients, 10) || 0);
        const prevAdmitted = prev?.totalAdmitted !== undefined ? Math.max(0, parseInt(prev.totalAdmitted, 10) || 0) : (currentDiet + selfNum);
        // Keep Diet Patients synced when user enters Total Patients
        if (cleanVal !== '' && (currentDiet === 0 || currentDiet === Math.max(0, prevAdmitted - selfNum))) {
          next.totalPatients = Math.max(0, cleanVal - selfNum);
        }
      } else if (field === 'totalPatients') {
        const selfNum = Math.max(0, parseInt(prev?.totalSelfFood, 10) || 0);
        const dietNum = cleanVal === '' ? 0 : cleanVal;
        next.totalAdmitted = dietNum + selfNum;
      } else if (field === 'totalSelfFood') {
        const dietNum = Math.max(0, parseInt(prev?.totalPatients, 10) || 0);
        const selfNum = cleanVal === '' ? 0 : cleanVal;
        next.totalAdmitted = dietNum + selfNum;
      }
      saveStoredDirectTotals(selectedDate, next);
      return next;
    });
    if (field === 'totalPatients' || field === 'totalAdmitted') {
      setPoriyalSelection(prev => {
        const nextSel = { ...(prev || {}), customQty: null };
        saveStoredPoriyalSelection(selectedDate, nextSel);
        return nextSel;
      });
    }
    if (calculationMethod !== 'DIRECT_TOTAL') {
      setCalculationMethod('DIRECT_TOTAL');
      saveStoredCalculationMethod(selectedDate, 'DIRECT_TOTAL');
    }
  };

  const [excludedItemIds, setExcludedItemIds] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return getStoredExcludedItems(`${yyyy}-${mm}-${dd}`);
  });
  const [showItemExclusionModal, setShowItemExclusionModal] = useState(false);
  const [chilliSetCount, setChilliSetCount] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return getStoredChilliGrindingSets(`${yyyy}-${mm}-${dd}`);
  });
  const [showChilliBreakdownModal, setShowChilliBreakdownModal] = useState(false);
  const [isChilliLocked, setIsChilliLocked] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return getStoredChilliGrindingLock(`${yyyy}-${mm}-${dd}`);
  });

  // Poriyal vegetable selection state (Head: பொறியல் காய்கறி - 0.100 Kg / 100g)
  const [poriyalSelection, setPoriyalSelection] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return getStoredPoriyalSelection(`${yyyy}-${mm}-${dd}`);
  });
  const [isPoriyalLocked, setIsPoriyalLocked] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return getStoredPoriyalLock(`${yyyy}-${mm}-${dd}`);
  });

  useEffect(() => {
    if (selectedDate) {
      localStorage.setItem('gh_diet_selected_date', selectedDate);
    }
    setPoriyalSelection(getStoredPoriyalSelection(selectedDate));
    setIsPoriyalLocked(getStoredPoriyalLock(selectedDate));
  }, [selectedDate]);

  const poriyalConfig = getPoriyalConfigForDate(selectedDate);

  const handleUpdatePoriyalVeg = (vegId) => {
    const config = getPoriyalConfigForDate(selectedDate);
    const matched = config.availableVegetables.find(v => v.id === vegId) || config.defaultVegetable;
    const newSel = {
      ...matched,
      isCustomOverride: matched.id !== config.defaultVegetable.id
    };
    setPoriyalSelection(newSel);
    saveStoredPoriyalSelection(selectedDate, newSel);
  };

  // OTP Modal State for rajaji.gh@gmail.com
  const [showUnlockOtpModal, setShowUnlockOtpModal] = useState(false);
  const [otpUnlockTarget, setOtpUnlockTarget] = useState('ALL'); // 'ALL' or number (row index)
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Countdown timer effect
  useEffect(() => {
    let timer;
    if (otpCountdown > 0) {
      timer = setTimeout(() => setOtpCountdown(c => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [activeContractorModal, setActiveContractorModal] = useState(null); // null, 1, 2, 3, 4, 5, 'BOTH', 'ALL'
  const [contractorModalTab, setContractorModalTab] = useState('BOTH'); // 'BOTH' | '1' | '2' | 'ALL'
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isPreparingEmailPreview, setIsPreparingEmailPreview] = useState(false);
  const [emailConfirmModalData, setEmailConfirmModalData] = useState(null);
  const [showEmailHistoryModal, setShowEmailHistoryModal] = useState(false);
  const [emailDispatchResult, setEmailDispatchResult] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Per-report Email Status ('Pending' | 'Ready to Send' | 'Sending' | 'Sent Successfully' | 'Failed')
  const getInitialReportStatuses = (dateStr) => {
    try {
      const raw = localStorage.getItem(`gh_diet_report_email_status_v1_${dateStr}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {
      BOTH: { status: 'Pending', sentDate: '', sentTime: '', toEmail: '', ccEmail: '', reportName: '2-in-1 Both (Contractor 1 & 2)' },
      '1': { status: 'Pending', sentDate: '', sentTime: '', toEmail: '', ccEmail: '', reportName: 'Contractor 1 – Srinivasan B' },
      '2': { status: 'Pending', sentDate: '', sentTime: '', toEmail: '', ccEmail: '', reportName: 'Contractor 2 – Jamunali JM' },
      ALL: { status: 'Pending', sentDate: '', sentTime: '', toEmail: '', ccEmail: '', reportName: 'All Items Combined' }
    };
  };

  const [reportEmailStatuses, setReportEmailStatuses] = useState(() => getInitialReportStatuses(selectedDate));

  useEffect(() => {
    setReportEmailStatuses(getInitialReportStatuses(selectedDate));
  }, [selectedDate]);

  const updateReportEmailStatus = (reportKey, patch) => {
    const key = String(reportKey || 'BOTH').toUpperCase();
    setReportEmailStatuses(prev => {
      const updated = {
        ...prev,
        [key]: {
          ...(prev[key] || { status: 'Pending' }),
          ...patch
        }
      };
      try {
        localStorage.setItem(`gh_diet_report_email_status_v1_${selectedDate}`, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  // Persistent Email History across dates
  const [emailHistoryList, setEmailHistoryList] = useState(() => {
    try {
      const raw = localStorage.getItem('gh_diet_email_history_v1');
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  });

  const appendEmailHistoryRecord = (record) => {
    setEmailHistoryList(prev => {
      const next = [record, ...prev].slice(0, 100);
      try {
        localStorage.setItem('gh_diet_email_history_v1', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const [showMonthlySheetModal, setShowMonthlySheetModal] = useState(false);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supplierModalTab, setSupplierModalTab] = useState('assignment'); // 'assignment' | 'contractors'
  const [showDbBackupModal, setShowDbBackupModal] = useState(false);
  const [contractorsList, setContractorsList] = useState(() => getStoredContractors());
  const [dietItemsList, setDietItemsList] = useState(() => getStoredDietItems());

  // Sync contractor names and food items from backend database on mount
  useEffect(() => {
    let isMounted = true;
    const fetchDietConfig = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/diet/config`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.contractors && isMounted) {
            try {
              const parsedC = typeof data.contractors === 'string' ? JSON.parse(data.contractors) : data.contractors;
              if (Array.isArray(parsedC) && parsedC.length > 0) {
                // Ensure Srinivasan B and Jamunali JM are present
                const verifiedC = parsedC.map(c => {
                  if (c.code === 1 && (!c.name || !c.name.trim())) return { ...c, name: 'Srinivasan B' };
                  if (c.code === 2 && (!c.name || !c.name.trim())) return { ...c, name: 'Jamunali JM' };
                  return c;
                });
                setContractorsList(verifiedC);
                saveStoredContractors(verifiedC);
              }
            } catch (e) {
              console.error('Failed to parse database contractors', e);
            }
          }
          if (data && data.items && isMounted) {
            try {
              const parsedI = typeof data.items === 'string' ? JSON.parse(data.items) : data.items;
              if (Array.isArray(parsedI) && parsedI.length > 0) {
                const cleanedItems = enforceSrinivasanDailyFourItems(parsedI.filter(it => !isRemovedIndividualVegetableItem(it)));
                setDietItemsList(cleanedItems);
                saveStoredDietItems(cleanedItems);
              }
            } catch (e) {
              console.error('Failed to parse database items', e);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching diet config from database', err);
      }
    };
    fetchDietConfig();
    return () => { isMounted = false; };
  }, []);

  // Date-wise loading from LocalStorage and Backend Database (Instant non-blocking load)
  useEffect(() => {
    let isMounted = true;
    const loadDateData = async () => {
      // 1. Instant synchronous restore from localStorage (Zero UI delay)
      const localData = getStoredManualDiet(selectedDate);
      const localExcluded = getStoredExcludedItems(selectedDate);
      const localDietLock = getStoredManualDietLock(selectedDate);
      const localChilliSets = getStoredChilliGrindingSets(selectedDate);
      const localChilliLock = getStoredChilliGrindingLock(selectedDate);
      const localPoriyalSelection = getStoredPoriyalSelection(selectedDate);
      const localPoriyalLock = getStoredPoriyalLock(selectedDate);
      const localCalcMethod = getStoredCalculationMethod(selectedDate);
      const localSavedSteps = getStoredSavedWorkflowSteps(selectedDate);
      const localEmailChoice = getStoredEmailChoice(selectedDate);
      const localAuditLogs = getStoredUnlockAuditLogs(selectedDate);
      if (isMounted) {
        const [yy, mm, dd] = String(selectedDate || '').split('-');
        setQ1TypedDateText(dd && mm && yy ? `${dd}/${mm}/${yy}` : selectedDate);
        setDietSummaryRemarks(getStoredSummaryRemarks(selectedDate));
        setQ7Actions(getStoredQ7Actions(selectedDate));
        const initRows = localData
          ? localData.map(r => ({ ...r, isLocked: localDietLock }))
          : DEFAULT_MANUAL_DIET_ROWS.map(r => ({ ...r, dietCount: 0, selfFoodCount: 0, eggCount: 0, isLocked: localDietLock }));
        setManualRows(initRows);
        setExcludedItemIds(localExcluded);
        setIsDietLocked(localDietLock);
        setCalculationMethod(localCalcMethod);
        setSavedWorkflowSteps(localSavedSteps);
        setChilliKgInput(getStoredChilliKg(selectedDate, localChilliSets));
        setDirectTotals(getStoredDirectTotals(selectedDate));
        setChilliSetCount(localChilliSets);
        setIsChilliLocked(localChilliLock);
        setPoriyalSelection(localPoriyalSelection);
        setIsPoriyalLocked(localPoriyalLock);
        setSendEmailChoice(localEmailChoice);
        setUnlockAuditLogs(localAuditLogs);
      }

      // 2. Background sync from backend API (Never blocks UI)
      try {
        const res = await fetch(`${API_BASE_URL}/api/diet/manual?date=${selectedDate}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.found === false && isMounted) {
            if (!localSavedSteps[3]) {
              setDirectTotals({ totalAdmitted: 0, totalPatients: 0, totalEgg: 0, totalSelfFood: 0 });
            }
          } else if (data && data.dataJson && isMounted) {
            try {
              const parsedBackend = JSON.parse(data.dataJson);
              if (parsedBackend && (parsedBackend.isDeleted === true || parsedBackend.isCleared === true)) {
                setDirectTotals({ totalAdmitted: 0, totalPatients: 0, totalEgg: 0, totalSelfFood: 0 });
                saveStoredDirectTotals(selectedDate, { totalAdmitted: 0, totalPatients: 0, totalEgg: 0, totalSelfFood: 0 }, false);
                setChilliSetCount(0);
                saveStoredChilliGrindingSets(selectedDate, 0);
                setIsDietLocked(false);
                saveStoredManualDietLock(selectedDate, false);
                setIsChilliLocked(false);
                saveStoredChilliGrindingLock(selectedDate, false);
                setSavedWorkflowSteps({});
                saveStoredSavedWorkflowSteps(selectedDate, {});
              } else if (Array.isArray(parsedBackend) && parsedBackend.length > 0) {
                setCalculationMethod('DIRECT_TOTAL');
                saveStoredCalculationMethod(selectedDate, 'DIRECT_TOTAL');
                const pVal = Math.max(0, parseInt(data.totalDiet, 10) || 0);
                const eVal = Math.max(0, parseInt(data.totalEgg, 10) || 0);
                const sVal = Math.max(0, parseInt(data.totalSelfFood, 10) || 0);
                const dt = {
                  totalAdmitted: pVal + sVal,
                  totalPatients: pVal,
                  totalEgg: eVal,
                  totalSelfFood: sVal
                };
                setDirectTotals(dt);
                saveStoredDirectTotals(selectedDate, dt, true);
              } else if (parsedBackend && typeof parsedBackend === 'object') {
                const backendLocked = parsedBackend.isLocked !== undefined ? !!parsedBackend.isLocked : localDietLock;
                setIsDietLocked(backendLocked);
                saveStoredManualDietLock(selectedDate, backendLocked);
                const backendMethod = parsedBackend.calculationMethod === 'WARD_MANUAL' ? 'WARD_MANUAL' : 'DIRECT_TOTAL';
                setCalculationMethod(backendMethod);
                saveStoredCalculationMethod(selectedDate, backendMethod);

                const dtPatients = parsedBackend.directTotals?.totalPatients !== undefined
                  ? Math.max(0, parseInt(parsedBackend.directTotals.totalPatients, 10) || 0)
                  : Math.max(0, parseInt(data.totalDiet, 10) || 0);
                const dtEgg = parsedBackend.directTotals?.totalEgg !== undefined
                  ? Math.max(0, parseInt(parsedBackend.directTotals.totalEgg, 10) || 0)
                  : Math.max(0, parseInt(data.totalEgg, 10) || 0);
                const dtSelf = parsedBackend.directTotals?.totalSelfFood !== undefined
                  ? Math.max(0, parseInt(parsedBackend.directTotals.totalSelfFood, 10) || 0)
                  : Math.max(0, parseInt(data.totalSelfFood, 10) || 0);
                const dtAdmitted = parsedBackend.directTotals?.totalAdmitted !== undefined
                  ? Math.max(0, parseInt(parsedBackend.directTotals.totalAdmitted, 10) || 0)
                  : (dtPatients + dtSelf);

                const dt = {
                  totalAdmitted: dtAdmitted,
                  totalPatients: dtPatients,
                  totalEgg: dtEgg,
                  totalSelfFood: dtSelf
                };
                setDirectTotals(dt);
                saveStoredDirectTotals(selectedDate, dt, true);

                if (typeof parsedBackend.summaryRemarks === 'string') {
                  setDietSummaryRemarks(parsedBackend.summaryRemarks);
                  saveStoredSummaryRemarks(selectedDate, parsedBackend.summaryRemarks);
                }
                if (parsedBackend.q7Actions && typeof parsedBackend.q7Actions === 'object') {
                  setQ7Actions({
                    genDailyReport: parsedBackend.q7Actions.genDailyReport !== undefined ? !!parsedBackend.q7Actions.genDailyReport : true,
                    genContractorReport: parsedBackend.q7Actions.genContractorReport !== undefined ? !!parsedBackend.q7Actions.genContractorReport : true
                  });
                  saveStoredQ7Actions(selectedDate, parsedBackend.q7Actions);
                }

                if (Array.isArray(parsedBackend.excludedItemIds)) {
                  setExcludedItemIds(parsedBackend.excludedItemIds);
                  saveStoredExcludedItems(selectedDate, parsedBackend.excludedItemIds);
                }
                if (parsedBackend.chilliSetCount !== undefined) {
                  const cCount = Number(parsedBackend.chilliSetCount) || 0;
                  setChilliSetCount(cCount);
                  saveStoredChilliGrindingSets(selectedDate, cCount);
                  const cKg = Number((cCount * 22.063).toFixed(3));
                  setChilliKgInput(cKg);
                  saveStoredChilliKg(selectedDate, cKg);
                }
                if (parsedBackend.isChilliLocked !== undefined) {
                  const cLock = !!parsedBackend.isChilliLocked;
                  setIsChilliLocked(cLock);
                  saveStoredChilliGrindingLock(selectedDate, cLock);
                }
                if (parsedBackend.poriyalSelection) {
                  saveStoredPoriyalSelection(selectedDate, parsedBackend.poriyalSelection);
                  setPoriyalSelection(getStoredPoriyalSelection(selectedDate));
                } else {
                  const defSel = getStoredPoriyalSelection(selectedDate);
                  setPoriyalSelection(defSel);
                }
                if (parsedBackend.isPoriyalLocked !== undefined) {
                  const pLock = !!parsedBackend.isPoriyalLocked;
                  setIsPoriyalLocked(pLock);
                  saveStoredPoriyalLock(selectedDate, pLock);
                } else {
                  setIsPoriyalLocked(localPoriyalLock);
                }
                if (parsedBackend.savedWorkflowSteps && typeof parsedBackend.savedWorkflowSteps === 'object') {
                  const mergedSteps = { ...localSavedSteps, ...parsedBackend.savedWorkflowSteps };
                  setSavedWorkflowSteps(mergedSteps);
                  saveStoredSavedWorkflowSteps(selectedDate, mergedSteps);
                }
                if (parsedBackend.sendEmailChoice === 'YES' || parsedBackend.sendEmailChoice === 'NO') {
                  setSendEmailChoice(parsedBackend.sendEmailChoice);
                  saveStoredEmailChoice(selectedDate, parsedBackend.sendEmailChoice);
                }
                if (parsedBackend.reportEmailStatuses && typeof parsedBackend.reportEmailStatuses === 'object') {
                  setReportEmailStatuses(prev => {
                    const merged = { ...prev, ...parsedBackend.reportEmailStatuses };
                    try {
                      localStorage.setItem(`gh_diet_report_email_status_v1_${selectedDate}`, JSON.stringify(merged));
                    } catch (e) {}
                    return merged;
                  });
                }
                if (Array.isArray(parsedBackend.unlockAuditLogs)) {
                  setUnlockAuditLogs(parsedBackend.unlockAuditLogs);
                  saveStoredUnlockAuditLogs(selectedDate, parsedBackend.unlockAuditLogs);
                }
              }
            } catch (err) {
              console.error('Failed to parse backend dataJson', err);
            }
          }
        }
      } catch (e) {
        console.error('Error fetching manual diet from backend', e);
      }
    };

    loadDateData();
    return () => { isMounted = false; };
  }, [selectedDate]);

  // Download official hospitalDiet_db_backup file
  const handleDownloadDbBackup = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/backup`);
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const nowStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        a.download = `hospitalDiet_db_backup_${nowStr}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        return;
      }
    } catch (e) {
      console.error('Error fetching backend diet backup', e);
    }

    // Client side backup fallback
    const backupObj = {
      backupType: 'hospitalDiet_db_backup',
      hospital: 'Government Hospital, Virudhachalam',
      timestamp: new Date().toISOString(),
      contractors: contractorsList,
      dietItems: dietItemsList,
      manualRowsCurrentDate: { date: selectedDate, rows: manualRows }
    };
    const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospitalDiet_db_backup_${selectedDate}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  // Ward-wise Auto calculation is disabled by default and never automatically executed
  const autoDietRows = DEFAULT_MANUAL_DIET_ROWS;
  const autoTotalDiet = 0;
  const autoTotalSelfFood = 0;
  const autoTotalEgg = 0;

  const wardManualTotalDiet = manualRows.reduce((sum, r) => sum + (parseInt(r.dietCount, 10) || 0), 0);
  const wardManualTotalSelfFood = manualRows.reduce((sum, r) => sum + (parseInt(r.selfFoodCount, 10) || 0), 0);
  const wardManualTotalEgg = manualRows.reduce((sum, r) => sum + (parseInt(r.eggCount, 10) || 0), 0);

  const directTotalDiet = Math.max(0, parseInt(directTotals?.totalPatients, 10) || 0);
  const directTotalEgg = Math.max(0, parseInt(directTotals?.totalEgg, 10) || 0);
  const directTotalSelfFood = Math.max(0, parseInt(directTotals?.totalSelfFood, 10) || 0);
  const directTotalAdmitted = directTotals?.totalAdmitted !== undefined && directTotals?.totalAdmitted !== ''
    ? Math.max(0, parseInt(directTotals.totalAdmitted, 10) || 0)
    : (directTotalDiet + directTotalSelfFood);

  // Support both Patient-wise (DIRECT_TOTAL) and Ward-wise (WARD_MANUAL) calculation modes
  const manualTotalDiet = calculationMethod === 'WARD_MANUAL' ? wardManualTotalDiet : directTotalDiet;
  const manualTotalSelfFood = calculationMethod === 'WARD_MANUAL' ? wardManualTotalSelfFood : directTotalSelfFood;
  const manualTotalEgg = calculationMethod === 'WARD_MANUAL' ? wardManualTotalEgg : directTotalEgg;
  const manualTotalAdmitted = calculationMethod === 'WARD_MANUAL' ? (wardManualTotalDiet + wardManualTotalSelfFood) : directTotalAdmitted;

  // Directly feed manual totals into food supply calculations
  const totalDietPatientsCount = manualTotalDiet;
  const totalEggPatientsCount = manualTotalEgg;

  const allMasterCalculatedItems = calculateDietSupplies(totalDietPatientsCount, totalEggPatientsCount, dietItemsList);
  const baseCalculatedItems = allMasterCalculatedItems.filter(item => !excludedItemIds.includes(item.itemId));

  // Merge Chilli Grinding constituent items if chilliSetCount > 0
  const chilliSupplies = calculateChilliGrindingSupplies(chilliSetCount);
  const chilliCalculatedItems = chilliSetCount > 0 ? chilliSupplies.items.map(ci => {
    const reqFmt = ci.requiredFormatted || ci.baseTotalFormatted || (ci.requiredVal || ci.baseTotalVal || 0).toFixed(3);
    const wastFmt = ci.wastageTotalVal > 0 ? ci.wastageTotalVal.toFixed(3) : (ci.wastageFormatted && parseFloat(ci.wastageFormatted) > 0 ? ci.wastageFormatted : '—');
    const supFmt = ci.supplyFormatted || (ci.supplyVal || 0).toFixed(3);
    return {
      slNo: ci.itemId,
      itemId: ci.itemId,
      serialNo: ci.serialNo,
      contractorId: ci.contractorId,
      contractorCode: ci.contractorCode,
      contractorName: ci.contractorName,
      itemName: ci.itemName,
      itemNameEn: ci.itemNameEn,
      perPersonQty: `${ci.totalQtyPerSet} Kg/set`,
      wastageRate: ci.wastageQty > 0 ? (ci.wastageQty / ci.baseQty) : 0,
      wastageFraction: ci.wastageQty > 0 ? ci.wastageQty.toFixed(3) : '—',
      unit: ci.unit,
      isEgg: false,
      isChilliGrinding: true,
      requiredFormatted: reqFmt,
      wastageFormatted: wastFmt,
      supplyFormatted: supFmt,
      requiredVal: ci.requiredVal || ci.baseTotalVal || 0,
      wastageVal: ci.wastageTotalVal || ci.wastageVal || 0,
      supplyVal: ci.supplyVal || 0,
      requiredQty: reqFmt,
      wastageQty: wastFmt,
      roundedQty: supFmt,
      totalQty: supFmt,
      totalRequiredQty: supFmt
    };
  }) : [];

  // Dynamic Consolidated Vegetable calculation (Item Name in Tamil: காய்கறி (<Tamil Vegetable Name>) - 0.100 Kg / 100g per Active Diet Patient)
  const poriyalSupply = calculatePoriyalSupplies(totalDietPatientsCount, selectedDate, poriyalSelection);
  const poriyalCalculatedItem = {
    slNo: 998,
    itemId: 998,
    serialNo: 98,
    contractorId: poriyalSupply.contractorCode,
    contractorCode: poriyalSupply.contractorCode,
    contractorName: poriyalSupply.contractorName,
    itemName: poriyalSupply.vegetableName ? `காய்கறி - ${poriyalSupply.vegetableName}` : 'காய்கறி',
    itemNameEn: 'Vegetables',
    vegetableName: poriyalSupply.vegetableName,
    head: 'காய்கறி',
    perPersonQty: '0.100 Kg (100g)',
    wastageRate: 0.0,
    wastageFraction: '—',
    unit: 'Kg',
    isEgg: false,
    isPoriyal: true,
    approvedRate: poriyalSupply.rate,
    rate: poriyalSupply.rate,
    requiredFormatted: poriyalSupply.totalQtyFormatted,
    wastageFormatted: '—',
    supplyFormatted: poriyalSupply.totalQtyFormatted,
    requiredVal: poriyalSupply.totalQty,
    wastageVal: 0,
    supplyVal: poriyalSupply.totalQty,
    requiredQty: poriyalSupply.totalQtyFormatted,
    wastageQty: '—',
    roundedQty: poriyalSupply.totalQtyFormatted,
    totalQty: poriyalSupply.totalQtyFormatted,
    totalRequiredQty: poriyalSupply.totalQtyFormatted,
    totalAmount: poriyalSupply.totalAmount
  };

  const calculatedItems = [...baseCalculatedItems, ...chilliCalculatedItems, poriyalCalculatedItem];

  // Unified Full-Workflow Database Persistence Helper (Steps 1/7 through 7/7 & Single-Page 7 Questions)
  const persistFullWorkflowStateToDatabase = async (overrides = {}) => {
    const targetDate = overrides.date || selectedDate;
    const calcMethodToSave = overrides.calculationMethod || (calculationMethod === 'WARD_MANUAL' ? 'WARD_MANUAL' : 'DIRECT_TOTAL');
    const directTotalsToSave = overrides.directTotals || directTotals;
    const excludedToSave = overrides.excludedItemIds || excludedItemIds;
    const lockedToSave = overrides.isLocked !== undefined ? !!overrides.isLocked : isDietLocked;
    const chilliSetsToSave = overrides.chilliSetCount !== undefined ? Number(overrides.chilliSetCount) : chilliSetCount;
    const chilliLockToSave = overrides.isChilliLocked !== undefined ? !!overrides.isChilliLocked : isChilliLocked;
    const poriyalSelToSave = overrides.poriyalSelection || poriyalSelection;
    const poriyalLockToSave = overrides.isPoriyalLocked !== undefined ? !!overrides.isPoriyalLocked : isPoriyalLocked;
    const stepsToSave = overrides.savedWorkflowSteps || savedWorkflowSteps;
    const emailChoiceToSave = overrides.sendEmailChoice || sendEmailChoice;
    const emailStatusesToSave = overrides.reportEmailStatuses || reportEmailStatuses;
    const auditLogsToSave = overrides.unlockAuditLogs || unlockAuditLogs;
    const summaryRemarksToSave = overrides.summaryRemarks !== undefined ? String(overrides.summaryRemarks || '').slice(0, 250) : dietSummaryRemarks;
    const q7ActionsToSave = overrides.q7Actions || q7Actions;
    const rowsToSave = overrides.rows !== undefined ? overrides.rows : (calcMethodToSave === 'WARD_MANUAL' ? manualRows : []);

    const effTotalDiet = overrides.totalDiet !== undefined
      ? Math.max(0, parseInt(overrides.totalDiet, 10) || 0)
      : (calcMethodToSave === 'WARD_MANUAL' ? wardManualTotalDiet : Math.max(0, parseInt(directTotalsToSave?.totalPatients, 10) || 0));
    const effTotalEgg = overrides.totalEgg !== undefined
      ? Math.max(0, parseInt(overrides.totalEgg, 10) || 0)
      : (calcMethodToSave === 'WARD_MANUAL' ? wardManualTotalEgg : Math.max(0, parseInt(directTotalsToSave?.totalEgg, 10) || 0));
    const effTotalSelf = overrides.totalSelfFood !== undefined
      ? Math.max(0, parseInt(overrides.totalSelfFood, 10) || 0)
      : (calcMethodToSave === 'WARD_MANUAL' ? wardManualTotalSelfFood : Math.max(0, parseInt(directTotalsToSave?.totalSelfFood, 10) || 0));
    const effTotalAdmitted = overrides.totalAdmitted !== undefined
      ? Math.max(0, parseInt(overrides.totalAdmitted, 10) || 0)
      : (directTotalsToSave?.totalAdmitted !== undefined ? Math.max(0, parseInt(directTotalsToSave.totalAdmitted, 10) || 0) : (effTotalDiet + effTotalSelf));

    const normalizedDirectTotals = {
      totalAdmitted: effTotalAdmitted,
      totalPatients: effTotalDiet,
      totalEgg: effTotalEgg,
      totalSelfFood: effTotalSelf,
      isManualEntry: true
    };

    // Save to localStorage first so entered data is never lost
    saveStoredCalculationMethod(targetDate, calcMethodToSave);
    saveStoredDirectTotals(targetDate, normalizedDirectTotals, true);
    saveStoredExcludedItems(targetDate, excludedToSave);
    saveStoredManualDietLock(targetDate, lockedToSave);
    saveStoredChilliGrindingSets(targetDate, chilliSetsToSave);
    saveStoredChilliGrindingLock(targetDate, chilliLockToSave);
    saveStoredPoriyalSelection(targetDate, poriyalSelToSave);
    saveStoredPoriyalLock(targetDate, poriyalLockToSave);
    saveStoredSavedWorkflowSteps(targetDate, stepsToSave);
    saveStoredEmailChoice(targetDate, emailChoiceToSave);
    saveStoredUnlockAuditLogs(targetDate, auditLogsToSave);
    saveStoredSummaryRemarks(targetDate, summaryRemarksToSave);
    saveStoredQ7Actions(targetDate, q7ActionsToSave);
    try {
      localStorage.setItem(`gh_diet_entry_status_${targetDate}`, lockedToSave ? 'LOCKED' : 'DRAFT');
    } catch (e) {}

    try {
      const rawDeleted = localStorage.getItem('gh_deleted_diet_dates_v1');
      if (rawDeleted) {
        const arr = JSON.parse(rawDeleted);
        if (Array.isArray(arr) && arr.includes(targetDate)) {
          localStorage.setItem('gh_deleted_diet_dates_v1', JSON.stringify(arr.filter(d => d !== targetDate)));
        }
      }
    } catch (e) {}

    const payload = {
      date: targetDate,
      isNewEntryAttempt: !!overrides.isNewEntryAttempt,
      dataJson: JSON.stringify({
        isDeleted: false,
        isCleared: false,
        blankFields: {
          slNo: false,
          dietDate: false,
          totalDiet: false,
          totalSelfFood: false,
          totalEgg: false,
          chilliSetCount: false,
          updatedAt: false
        },
        batchNo: 'BTH/2026/00125',
        rows: rowsToSave,
        calculationMethod: calcMethodToSave,
        directTotals: normalizedDirectTotals,
        excludedItemIds: excludedToSave,
        isLocked: lockedToSave,
        chilliSetCount: chilliSetsToSave,
        isChilliLocked: chilliLockToSave,
        poriyalSelection: poriyalSelToSave,
        isPoriyalLocked: poriyalLockToSave,
        savedWorkflowSteps: stepsToSave,
        sendEmailChoice: emailChoiceToSave,
        reportEmailStatuses: emailStatusesToSave,
        unlockAuditLogs: auditLogsToSave,
        summaryRemarks: summaryRemarksToSave,
        q7Actions: q7ActionsToSave,
        calculatedItems: calculatedItems.map(it => ({
          itemId: it.itemId,
          itemName: it.itemName,
          itemNameEn: it.itemNameEn || '',
          contractorId: it.contractorId || it.contractorCode,
          contractorName: it.contractorName,
          unit: it.unit,
          perPersonQty: it.perPersonQty,
          wastageRate: it.wastageRate,
          supplyVal: it.supplyVal || parseFloat(it.supplyFormatted) || 0,
          supplyFormatted: it.supplyFormatted || '',
          totalQty: it.totalQty || it.supplyFormatted || '',
          totalRequiredQty: it.totalRequiredQty || it.supplyFormatted || '',
          roundedQty: it.roundedQty || it.supplyFormatted || '',
          requiredVal: it.requiredVal || it.supplyVal || 0,
          requiredFormatted: it.requiredFormatted || it.supplyFormatted || '',
          requiredQty: it.requiredQty || it.requiredFormatted || '',
          wastageVal: it.wastageVal || parseFloat(it.wastageFormatted) || 0,
          wastageFormatted: it.wastageFormatted || '',
          wastageQty: it.wastageQty || it.wastageFormatted || '',
          approvedRate: parseFloat(it.approvedRate || it.rate || 0) || 0,
          rate: parseFloat(it.rate || it.approvedRate || 0) || 0,
          isEgg: it.isEgg || false,
          isPoriyal: it.isPoriyal || false,
          isChilliGrinding: it.isChilliGrinding || false,
          head: it.head || '',
          slNo: it.slNo,
          serialNo: it.serialNo
        }))
      }),
      totalDiet: effTotalDiet,
      totalSelfFood: effTotalSelf,
      totalEgg: effTotalEgg
    };

    const res = await fetch(`${API_BASE_URL}/api/diet/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.status === 409) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Manual Diet Entry already exists for this date. Only one entry per day is allowed.');
    }
    if (!res.ok) {
      throw new Error(`Server returned status ${res.status}`);
    }
    return true;
  };

  const persistManualDietToBackend = async (_rowsOverride = null, extraOverrides = {}) => {
    return persistFullWorkflowStateToDatabase({
      ...extraOverrides
    });
  };

  // =========================================================================
  // SINGLE PAGE 7-QUESTIONS BUTTON 1: SAVE ALL (Save as Draft — Editable)
  // =========================================================================
  const handleSaveAllSinglePageDraft = async () => {
    if (isSaving) return;
    if (isDietLocked) {
      setOtpUnlockTarget('ALL');
      setShowUnlockOtpModal(true);
      return;
    }

    const displayDateDmy = (selectedDate || '').split('-').reverse().join('/');
    const effDiet = Math.max(0, parseInt(manualTotalDiet, 10) || 0);
    const effEgg = Math.max(0, parseInt(manualTotalEgg, 10) || 0);
    const effSelf = Math.max(0, parseInt(manualTotalSelfFood, 10) || 0);
    const effAdmitted = Math.max(0, parseInt(manualTotalAdmitted, 10) || (effDiet + effSelf));

    setIsSaving(true);
    try {
      const draftSteps = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: false, 7: false };
      setSavedWorkflowSteps(draftSteps);
      const normalizedDirectTotals = {
        totalAdmitted: effAdmitted,
        totalPatients: effDiet,
        totalEgg: effEgg,
        totalSelfFood: effSelf,
        isManualEntry: true
      };
      setDirectTotals(normalizedDirectTotals);

      await persistFullWorkflowStateToDatabase({
        date: selectedDate,
        calculationMethod: calculationMethod === 'WARD_MANUAL' ? 'WARD_MANUAL' : 'DIRECT_TOTAL',
        directTotals: normalizedDirectTotals,
        totalAdmitted: effAdmitted,
        totalDiet: effDiet,
        totalEgg: effEgg,
        totalSelfFood: effSelf,
        isLocked: false,
        isPoriyalLocked: false,
        isChilliLocked: false,
        savedWorkflowSteps: draftSteps,
        summaryRemarks: dietSummaryRemarks,
        q7Actions
      });

      setSaveSuccessMsg(
        `✅ SAVE ALL (Draft Saved): All 7 Questions saved for ${displayDateDmy} [Total: ${effAdmitted} | Diet: ${effDiet} | Egg: ${effEgg} | Self Food: ${effSelf}]. You can continue editing.`
      );
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } catch (err) {
      console.error('Error in SAVE ALL (Draft):', err);
      setSaveSuccessMsg(`✅ Saved locally as Draft for ${displayDateDmy} [Diet: ${effDiet} | Egg: ${effEgg} | Self Food: ${effSelf}].`);
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // SINGLE PAGE 7-QUESTIONS BUTTON 2: SAVE & LOCK ALL (Final Save & Lock -> Auto Next Date)
  // =========================================================================
  const handleSaveAndLockAllSinglePage = async () => {
    if (isSaving) return;
    if (isDietLocked) {
      setOtpUnlockTarget('ALL');
      setShowUnlockOtpModal(true);
      return;
    }

    const lockedDateIso = selectedDate;
    const displayDateDmy = (lockedDateIso || '').split('-').reverse().join('/');
    const effDiet = Math.max(0, parseInt(manualTotalDiet, 10) || 0);
    const effEgg = Math.max(0, parseInt(manualTotalEgg, 10) || 0);
    const effSelf = Math.max(0, parseInt(manualTotalSelfFood, 10) || 0);
    const effAdmitted = Math.max(0, parseInt(manualTotalAdmitted, 10) || (effDiet + effSelf));

    const nextDateIso = addDaysToIsoDate(lockedDateIso, 1);
    const nextDateDmy = (nextDateIso || '').split('-').reverse().join('/');

    setIsSaving(true);
    try {
      const allStepsLocked = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true };
      const normalizedDirectTotals = {
        totalAdmitted: effAdmitted,
        totalPatients: effDiet,
        totalEgg: effEgg,
        totalSelfFood: effSelf,
        isManualEntry: true
      };

      setDirectTotals(normalizedDirectTotals);
      setSavedWorkflowSteps(allStepsLocked);
      setIsDietLocked(true);
      setIsPoriyalLocked(true);
      setIsChilliLocked(true);

      await persistFullWorkflowStateToDatabase({
        date: lockedDateIso,
        calculationMethod: calculationMethod === 'WARD_MANUAL' ? 'WARD_MANUAL' : 'DIRECT_TOTAL',
        directTotals: normalizedDirectTotals,
        totalAdmitted: effAdmitted,
        totalDiet: effDiet,
        totalEgg: effEgg,
        totalSelfFood: effSelf,
        isLocked: true,
        isPoriyalLocked: true,
        isChilliLocked: true,
        savedWorkflowSteps: allStepsLocked,
        summaryRemarks: dietSummaryRemarks,
        q7Actions
      });

      setLastLockedDateInfo({
        isoDate: lockedDateIso,
        displayDate: displayDateDmy,
        totalAdmitted: effAdmitted,
        totalDiet: effDiet,
        totalEgg: effEgg,
        totalSelfFood: effSelf,
        nextDateIso,
        nextDateDmy
      });

      // Automatically advance to the Next Diet Date Entry (Requirement 4 & 5)
      setSelectedDate(nextDateIso);
      setSaveSuccessMsg(
        `✅ SAVE & LOCK ALL Completed for ${displayDateDmy} (Diet: ${effDiet} | Egg: ${effEgg} | Self: ${effSelf})! Automatically opened Next Date Entry: ${nextDateDmy}.`
      );
      setTimeout(() => {
        setSaveSuccessMsg('');
        try {
          q3TotalPatientsRef.current?.focus();
          q3TotalPatientsRef.current?.select?.();
        } catch (e) {}
      }, 3500);
    } catch (err) {
      console.error('Error in SAVE & LOCK ALL:', err);
      setLastLockedDateInfo({
        isoDate: lockedDateIso,
        displayDate: displayDateDmy,
        totalAdmitted: effAdmitted,
        totalDiet: effDiet,
        totalEgg: effEgg,
        totalSelfFood: effSelf,
        nextDateIso,
        nextDateDmy
      });
      setSelectedDate(nextDateIso);
      setSaveSuccessMsg(
        `✅ ${displayDateDmy} Saved & Locked! Automatically opened Next Date Entry: ${nextDateDmy}.`
      );
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAndLockStep5 = async () => {
    setIsDietLocked(true);
    setIsPoriyalLocked(true);
    setIsChilliLocked(true);
    const nextSteps = { ...savedWorkflowSteps, 6: true };
    setSavedWorkflowSteps(nextSteps);
    await persistFullWorkflowStateToDatabase({
      calculationMethod: 'DIRECT_TOTAL',
      directTotals,
      totalDiet: directTotalDiet,
      totalEgg: directTotalEgg,
      totalSelfFood: directTotalSelfFood,
      isLocked: true,
      isPoriyalLocked: true,
      isChilliLocked: true,
      savedWorkflowSteps: nextSteps
    });
  };

  const handleEmailChoiceChange = async (choice) => {
    const cleanChoice = choice === 'NO' ? 'NO' : 'YES';
    setSendEmailChoice(cleanChoice);
    saveStoredEmailChoice(selectedDate, cleanChoice);
    try {
      await persistFullWorkflowStateToDatabase({ sendEmailChoice: cleanChoice });
    } catch (e) {
      console.warn('Backend sync warning on email choice update', e);
    }
  };

  const handleUpdateChilliSetCount = (count) => {
    const safeCount = Math.max(0, parseInt(count, 10) || 0);
    setChilliSetCount(safeCount);
    saveStoredChilliGrindingSets(selectedDate, safeCount);
  };

  const handleSaveChilliGrinding = async (count) => {
    const safeCount = count !== undefined ? Math.max(0, parseInt(count, 10) || 0) : chilliSetCount;
    setChilliSetCount(safeCount);
    setIsChilliLocked(true);
    saveStoredChilliGrindingSets(selectedDate, safeCount);
    saveStoredChilliGrindingLock(selectedDate, true);

    try {
      await persistFullWorkflowStateToDatabase({
        chilliSetCount: safeCount,
        isChilliLocked: true
      });
      setSaveSuccessMsg('✅ Saved successfully!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (e) {
      console.warn('Backend sync warning on chilli save', e);
    }
  };

  const handleSavePoriyal = async () => {
    saveStoredPoriyalSelection(selectedDate, poriyalSelection);
    saveStoredPoriyalLock(selectedDate, true);
    setIsPoriyalLocked(true);

    try {
      await persistFullWorkflowStateToDatabase({
        poriyalSelection: poriyalSelection,
        isPoriyalLocked: true
      });
      setSaveSuccessMsg('✅ Saved successfully!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (e) {
      console.warn('Backend sync warning on poriyal save', e);
      setSaveSuccessMsg('✅ Saved successfully!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    }
  };

  const handleTogglePoriyalLock = async () => {
    if (isPoriyalLocked) {
      // Locked! Needs OTP sent to rajaji.gh@gmail.com to unlock
      setOtpUnlockTarget('PORIYAL');
      setOtpInput('');
      setOtpError('');
      setOtpSent(false);
      setShowUnlockOtpModal(true);
      // Immediately dispatch 6-digit security OTP to rajaji.gh@gmail.com
      handleRequestOtp();
      return;
    }

    // If currently unlocked, clicking LOCK locks it
    setIsPoriyalLocked(true);
    saveStoredPoriyalLock(selectedDate, true);
    setSaveSuccessMsg('🔒 Vegetable selection locked successfully.');
    setTimeout(() => setSaveSuccessMsg(''), 3000);

    try {
      await persistFullWorkflowStateToDatabase({
        isPoriyalLocked: true
      });
    } catch (e) {
      console.warn('Backend sync warning on poriyal lock toggle', e);
    }
  };

  const handleExcludeItem = (itemId) => {
    setExcludedItemIds(prev => {
      if (prev.includes(itemId)) return prev;
      const updated = [...prev, itemId];
      saveStoredExcludedItems(selectedDate, updated);
      return updated;
    });
  };

  const handleReIncludeItem = (itemId) => {
    setExcludedItemIds(prev => {
      const updated = prev.filter(id => id !== itemId);
      saveStoredExcludedItems(selectedDate, updated);
      return updated;
    });
  };

  const handleResetExclusions = () => {
    if (window.confirm(`Reset all excluded items for ${selectedDate}? All food items will be included.`)) {
      setExcludedItemIds([]);
      saveStoredExcludedItems(selectedDate, []);
    }
  };

  // Download Database SQL Table (.sql)
  const handleDownloadDatabaseSQL = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/assignments/sql`);
      if (res.ok) {
        const text = await res.text();
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const nowStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        a.download = `hospitalDiet_db_backup_${nowStr}.sql`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        return;
      }
    } catch (e) {
      console.warn('Backend SQL download fallback to client generation', e);
    }

    // Client-side fallback SQL generation
    let sql = `-- =================================================================\n`;
    sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT\n`;
    sql += `-- HOSPITAL DIET DATABASE BACKUP (PostgreSQL Schema & Inserts)\n`;
    sql += `-- Export Date: ${new Date().toISOString()}\n`;
    sql += `-- =================================================================\n\n`;

    sql += `CREATE TABLE IF NOT EXISTS diet_item_supplier_assignments (\n`;
    sql += `    item_id INT PRIMARY KEY,\n`;
    sql += `    item_name VARCHAR(150),\n`;
    sql += `    item_name_en VARCHAR(150),\n`;
    sql += `    approved_rate NUMERIC(10, 2) DEFAULT 0.00,\n`;
    sql += `    contractor_id INT,\n`;
    sql += `    contractor_name VARCHAR(150),\n`;
    sql += `    per_person_qty VARCHAR(50),\n`;
    sql += `    unit VARCHAR(20),\n`;
    sql += `    wastage_rate DOUBLE PRECISION,\n`;
    sql += `    is_egg BOOLEAN DEFAULT FALSE,\n`;
    sql += `    is_custom BOOLEAN DEFAULT FALSE,\n`;
    sql += `    is_locked BOOLEAN DEFAULT FALSE,\n`;
    sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
    sql += `);\n\n`;

    // Include Chilli Grinding master and 6 constituent items in SQL table dump
    const combinedSqlItems = [...dietItemsList];
    if (!combinedSqlItems.some(i => i.itemId === 999)) {
      combinedSqlItems.push(CHILLI_SET_MASTER_ITEM);
    }
    CHILLI_GRINDING_ITEMS.forEach(cgi => {
      if (!combinedSqlItems.some(i => i.itemId === cgi.itemId)) {
        combinedSqlItems.push({
          itemId: cgi.itemId,
          itemName: cgi.itemName,
          itemNameEn: cgi.itemNameEn,
          contractorId: cgi.contractorId,
          contractorName: cgi.contractorName,
          perPersonQty: `${cgi.totalQtyPerSet} Kg/set`,
          unit: cgi.unit,
          wastageRate: cgi.wastageQty > 0 ? (cgi.wastageQty / cgi.baseQty) : 0,
          isEgg: false,
          isCustom: false,
          isLocked: true
        });
      }
    });

    combinedSqlItems.forEach(it => {
      const c = contractorsList.find(con => con.code === it.contractorId);
      const cName = c ? c.name : (it.contractorName || `Contractor ${it.contractorId}`);
      const rateVal = parseFloat(it.approvedRate || it.rate || 0).toFixed(2);
      sql += `INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, approved_rate, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (${it.itemId}, '${(it.itemName || '').replace(/'/g, "''")}', '${(it.itemNameEn || '').replace(/'/g, "''")}', ${rateVal}, ${it.contractorId || 1}, '${(cName || '').replace(/'/g, "''")}', '${it.perPersonQty || '0.050'}', '${it.unit || 'Kg'}', ${it.wastageRate || 0.0}, ${!!it.isEgg}, ${!!it.isCustom}, ${!!it.isLocked}) ON CONFLICT (item_id) DO UPDATE SET approved_rate = EXCLUDED.approved_rate, contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n`;
    });

    sql += `\n-- =================================================================\n`;
    sql += `-- DAILY WARD WISE DIET DETAILS (MANUAL ENTRY) - ${selectedDate}\n`;
    sql += `-- =================================================================\n`;
    sql += `CREATE TABLE IF NOT EXISTS daily_ward_diet_entries (\n`;
    sql += `    id SERIAL PRIMARY KEY,\n`;
    sql += `    diet_date VARCHAR(20) NOT NULL,\n`;
    sql += `    display_date VARCHAR(20),\n`;
    sql += `    ward_id VARCHAR(50) NOT NULL,\n`;
    sql += `    ward_name VARCHAR(150) NOT NULL,\n`;
    sql += `    diet_count INT DEFAULT 0,\n`;
    sql += `    self_food_count INT DEFAULT 0,\n`;
    sql += `    egg_count INT DEFAULT 0,\n`;
    sql += `    remarks VARCHAR(500),\n`;
    sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,\n`;
    sql += `    UNIQUE (diet_date, ward_id)\n`;
    sql += `);\n\n`;

    const displayDmy = (selectedDate || '').split('-').reverse().join('-');
    manualRows.forEach((r, idx) => {
      const wCode = (r.wardCode || mapToCanonicalWard(r.wardName) || `W${idx + 1}`).replace(/'/g, "''");
      const wName = (r.wardName || '').replace(/'/g, "''");
      const dCount = Math.max(0, parseInt(r.dietCount, 10) || 0);
      const sCount = Math.max(0, parseInt(r.selfFoodCount, 10) || 0);
      const eCount = Math.max(0, parseInt(r.eggCount, 10) || 0);
      const rem = (r.remarks || '').replace(/'/g, "''");
      sql += `INSERT INTO daily_ward_diet_entries (diet_date, display_date, ward_id, ward_name, diet_count, self_food_count, egg_count, remarks) VALUES ('${selectedDate}', '${displayDmy}', '${wCode}', '${wName}', ${dCount}, ${sCount}, ${eCount}, '${rem}') ON CONFLICT (diet_date, ward_id) DO UPDATE SET ward_name = EXCLUDED.ward_name, diet_count = EXCLUDED.diet_count, self_food_count = EXCLUDED.self_food_count, egg_count = EXCLUDED.egg_count, remarks = EXCLUDED.remarks, updated_at = CURRENT_TIMESTAMP;\n`;
    });

    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospitalDiet_db_backup_${selectedDate}.sql`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  // Download Complete Database Excel (.xlsx)
  const handleDownloadDatabaseExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      // Combine food items including Chilli Grinding Set
      const combinedExcelItems = [...dietItemsList];
      if (!combinedExcelItems.some(i => i.itemId === 999)) {
        combinedExcelItems.push(CHILLI_SET_MASTER_ITEM);
      }
      CHILLI_GRINDING_ITEMS.forEach(cgi => {
        if (!combinedExcelItems.some(i => i.itemId === cgi.itemId)) {
          combinedExcelItems.push({
            itemId: cgi.itemId,
            itemName: cgi.itemName,
            itemNameEn: cgi.itemNameEn,
            contractorId: cgi.contractorId,
            contractorName: cgi.contractorName,
            perPersonQty: `${cgi.totalQtyPerSet} Kg/set`,
            unit: cgi.unit,
            wastageRate: cgi.wastageQty > 0 ? (cgi.wastageQty / cgi.baseQty) : 0,
            isEgg: false,
            isCustom: false,
            isLocked: true
          });
        }
      });

      // Sheet 1: diet_item_supplier_assignments
      const itemRows = combinedExcelItems.map(it => {
        const c = contractorsList.find(con => con.code === it.contractorId);
        const cName = c ? c.name : (it.contractorName || `Contractor ${it.contractorId}`);
        return {
          'Item ID': it.itemId,
          'Food Item Name (Tamil)': it.itemName || '',
          'English Name': it.itemNameEn || '',
          'Approved Rate (₹)': it.approvedRate !== undefined && it.approvedRate !== null ? it.approvedRate : (it.rate || 0),
          'Contractor ID': it.contractorId || 1,
          'Contractor Name': cName,
          'Per Person Qty': it.perPersonQty || '0.050',
          'Unit': it.unit || 'Kg',
          'Wastage Rate': it.wastageRate || 0,
          'Is Egg': it.isEgg ? 'YES' : 'NO',
          'Status': it.isLocked ? 'SQL LOCKED' : 'ACTIVE'
        };
      });
      const wsItems = XLSX.utils.json_to_sheet(itemRows);
      XLSX.utils.book_append_sheet(wb, wsItems, 'Diet Item Assignments');

      // Sheet 2: Contractors
      const contractorRows = contractorsList.map(c => ({
        'Contractor Code': c.code,
        'Contractor Name': c.name || '-',
        'Short Name': c.shortName || `Contractor ${c.code}`,
        'Category / Supplies': c.category || '-',
        'Total Assigned Items': combinedExcelItems.filter(it => it.contractorId === c.code).length
      }));
      const wsContractors = XLSX.utils.json_to_sheet(contractorRows);
      XLSX.utils.book_append_sheet(wb, wsContractors, 'Contractors');

      // Sheet 3: Ward Wise Manual Diet (Current Date)
      const wardRows = manualRows.map((w, idx) => ({
        'Sl.No': idx + 1,
        'Diet Date': selectedDate,
        'Ward Name': w.wardName,
        'Diet Count': Number(w.dietCount) || 0,
        'Self Food Count': Number(w.selfFoodCount) || 0,
        'Egg Required Count': Number(w.eggCount) || 0,
        'Remarks': w.remarks || ''
      }));
      const wsWards = XLSX.utils.json_to_sheet(wardRows);
      XLSX.utils.book_append_sheet(wb, wsWards, 'Ward Wise Diet');

      // Sheet 4: Calculated Diet Requirement (Filtered)
      const supplyRows = calculatedItems.map((item, idx) => ({
        'Sl.No': idx + 1,
        'Food Item Name (Tamil)': item.itemName,
        'English Name': item.itemNameEn,
        'Contractor Code': item.contractorId,
        'Contractor Name': item.contractorName,
        'Per Person Qty': item.perPersonQty,
        'Unit': item.unit,
        'Total Calculated Qty': item.requiredQty,
        'Rounded Required Qty': item.roundedQty
      }));
      const wsSupplies = XLSX.utils.json_to_sheet(supplyRows);
      XLSX.utils.book_append_sheet(wb, wsSupplies, 'Diet Supplies Calculation');

      // Sheet 5: Chilli Grinding Set (Multi-Supplier Procurement)
      const chilliSuppliesData = calculateChilliGrindingSupplies(chilliSetCount > 0 ? chilliSetCount : 1);
      const chilliRows = [
        {
          'Report Title': 'மிளகாய் அறவை – செட் அடிப்படையிலான கொள்முதல் அறிக்கை',
          'Date': selectedDate,
          'Selected Sets': chilliSetCount,
          'Total Weight (Kg)': (chilliSetCount * TOTAL_SET_WEIGHT_KG).toFixed(3),
          'Contractor 1 (Srinivasan B) Kg': (chilliSetCount * 20.063).toFixed(3),
          'Contractor 2 (Jamunali JM) Kg': (chilliSetCount * 2.000).toFixed(3),
          'Lock Status': isChilliLocked ? 'LOCKED' : 'UNLOCKED'
        },
        {},
        ...chilliSuppliesData.items.map((it, idx) => ({
          'Sl.No': idx + 1,
          'Item Name (Tamil)': it.itemName,
          'English Name': it.itemNameEn,
          'Contractor Code': it.contractorId,
          'Contractor Name': it.contractorName,
          'Base Qty (Kg)': it.baseQty.toFixed(3),
          'Wastage Qty (Kg)': it.wastageQty > 0 ? it.wastageQty.toFixed(3) : '0.000',
          '1 Set Qty (Kg)': it.totalQtyPerSet.toFixed(3),
          [`Calculated Qty (${chilliSetCount} Sets)`]: (it.totalQtyPerSet * chilliSetCount).toFixed(3),
          'Unit': it.unit
        }))
      ];
      const wsChilli = XLSX.utils.json_to_sheet(chilliRows);
      XLSX.utils.book_append_sheet(wb, wsChilli, 'Chilli Grinding Sets');

      const nowStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
      XLSX.writeFile(wb, `hospitalDiet_database_backup_${nowStr}.xlsx`);
    } catch (e) {
      console.error('Error generating Database Excel', e);
      alert('Error downloading Database Excel: ' + e.message);
    }
  };

  const handleCellChange = (index, field, value) => {
    if (isDietLocked) return;
    if (calculationMethod !== 'WARD_MANUAL') {
      setCalculationMethod('WARD_MANUAL');
      saveStoredCalculationMethod(selectedDate, 'WARD_MANUAL');
    }
    setManualRows(prev => {
      const updated = [...prev];
      const currentRow = { ...updated[index], isLocked: false, userSaved: true };
      if (field === 'dietCount' || field === 'selfFoodCount' || field === 'eggCount') {
        const numVal = value === '' ? '' : Math.max(0, parseInt(value, 10) || 0);
        currentRow[field] = numVal;
        if (field === 'dietCount' && !currentRow.manualEggOverride) {
          // Automatically sync Egg Required Count for LWD, PS1, PS2 unless manually overridden in Ward-wise Manual mode
          currentRow.eggCount = isEggEligibleWard(currentRow.wardName) ? (numVal === '' ? 0 : numVal) : 0;
        } else if (field === 'eggCount') {
          currentRow.manualEggOverride = true;
          currentRow.eggCount = numVal === '' ? 0 : numVal;
        }
      } else if (field === 'wardName') {
        currentRow.wardName = value;
        currentRow.wardCode = mapToCanonicalWard(value);
        if (!currentRow.manualEggOverride) {
          const dCount = parseInt(currentRow.dietCount, 10) || 0;
          currentRow.eggCount = isEggEligibleWard(value) ? dCount : 0;
        }
      } else {
        currentRow[field] = value;
      }
      updated[index] = currentRow;
      saveStoredManualDiet(selectedDate, updated);
      return updated;
    });
  };

  // Exclusive to Ward-wise Manual mode ("அனைத்தையும் அழிக்க (Clear All)")
  const handleClearAllManualWards = () => {
    if (isDietLocked) return;
    if (calculationMethod !== 'WARD_MANUAL') return;
    if (!window.confirm('Are you sure you want to clear all manual ward counts to 0?')) {
      return;
    }
    setManualRows(prev => {
      const cleared = prev.map(r => ({
        ...r,
        dietCount: 0,
        eggCount: 0,
        selfFoodCount: 0,
        manualEggOverride: true,
        isLocked: false,
        userSaved: true
      }));
      saveStoredManualDiet(selectedDate, cleared);
      return cleared;
    });
    setSaveSuccessMsg('🧹 All manual ward counts have been cleared to 0.');
    setTimeout(() => setSaveSuccessMsg(''), 3500);
  };

  // Step 5/6: Save All & Lock with mandatory validation and confirmation dialog
  const handleSaveAllAndLockWorkflow = async () => {
    if (isDietLocked) {
      // Trigger OTP unlock modal
      setOtpUnlockTarget('ALL');
      setShowUnlockOtpModal(true);
      return;
    }

    const checkDiet = Number(manualTotalDiet);
    const checkEgg = Number(manualTotalEgg);
    const checkSelf = Number(manualTotalSelfFood);
    if (
      !Number.isInteger(checkDiet) || checkDiet < 0 ||
      !Number.isInteger(checkEgg) || checkEgg < 0 ||
      !Number.isInteger(checkSelf) || checkSelf < 0
    ) {
      alert('⚠️ Invalid input: Diet Patients, Egg Count, and Self Food counts must be whole numbers greater than or equal to 0.');
      return;
    }

    const displayDateDmy = (selectedDate || '').split('-').reverse().join('/');
    const methodLabel = calculationMethod === 'WARD_AUTO'
      ? 'Ward-wise Automatic Calculation (Auto)'
      : (calculationMethod === 'DIRECT_TOTAL' ? 'Direct Manual Total Entry' : 'Ward-wise Manual Entry');

    const confirmed = window.confirm(
      `🔒 Save All & Lock Confirmation\n\n` +
      `• Date: ${displayDateDmy}\n` +
      `• Calculation Method: ${methodLabel}\n` +
      `• Vegetable Type: ${poriyalSelection?.nameEn || poriyalSelection?.vegNameEn || poriyalConfig.defaultVegetable.nameEn || 'Mixed Vegetables'}\n` +
      `• Total Diet Patients: ${checkDiet}\n` +
      `• Total Egg Count: ${checkEgg}\n` +
      `• Total Self Food: ${checkSelf}\n\n` +
      `Do you want to Save All & Lock these diet details?\n` +
      `(Authorised OTP verification is required to edit after locking)`
    );
    if (!confirmed) return;

    setIsSaving(true);
    const nowIso = new Date().toISOString();
    const baseRows = calculationMethod === 'WARD_AUTO' ? autoDietRows : manualRows;
    const lockedRows = baseRows.map(r => ({
      ...r,
      wardCode: r.wardCode || mapToCanonicalWard(r.wardName),
      dietCount: Math.max(0, parseInt(r.dietCount, 10) || 0),
      selfFoodCount: Math.max(0, parseInt(r.selfFoodCount, 10) || 0),
      eggCount: r.manualEggOverride
        ? Math.max(0, parseInt(r.eggCount, 10) || 0)
        : (isEggEligibleWard(r.wardName) ? Math.max(0, parseInt(r.dietCount, 10) || 0) : 0),
      isLocked: true,
      userSaved: true,
      dietDate: selectedDate,
      displayDate: displayDateDmy,
      savedAt: nowIso
    }));

    setManualRows(lockedRows);
    setIsDietLocked(true);
    setIsPoriyalLocked(true);
    saveStoredManualDiet(selectedDate, lockedRows);
    saveStoredManualDietLock(selectedDate, true);
    saveStoredPoriyalSelection(selectedDate, poriyalSelection);
    saveStoredPoriyalLock(selectedDate, true);
    saveStoredCalculationMethod(selectedDate, calculationMethod);
    saveStoredDirectTotals(selectedDate, directTotals);
    setActiveWorkflowStep(6);

    try {
      await persistFullWorkflowStateToDatabase({
        rows: [],
        calculationMethod: 'DIRECT_TOTAL',
        directTotals,
        totalDiet: checkDiet,
        totalSelfFood: checkSelf,
        totalEgg: checkEgg,
        isLocked: true,
        isPoriyalLocked: true
      });
    } catch (e) {
      console.warn('Backend sync warning on Save All & Lock', e);
    } finally {
      setIsSaving(false);
    }

    setSaveSuccessMsg(`✅ Diet details saved and locked successfully (${displayDateDmy} — Diet Patients: ${checkDiet} | Egg Count: ${checkEgg} | Self Food: ${checkSelf}).`);
    setTimeout(() => setSaveSuccessMsg(''), 6000);
  };

  const handleAddRow = () => {
    const newId = Date.now().toString();
    const newRow = { id: newId, wardCode: 'M1', wardName: 'M1 - Male Ward-1', dietCount: 0, selfFoodCount: 0, eggCount: 0, remarks: '', isLocked: false, userSaved: true };
    setManualRows(prev => {
      const updated = [...prev, newRow];
      saveStoredManualDiet(selectedDate, updated);
      return updated;
    });
  };

  const handleDeleteRow = (index) => {
    if (manualRows.length <= 1) {
      alert('At least one ward entry is required.');
      return;
    }
    setManualRows(prev => {
      const updated = prev.filter((_, idx) => idx !== index);
      saveStoredManualDiet(selectedDate, updated);
      return updated;
    });
  };

  const handleResetDefault = () => {
    if (window.confirm('Reset all ward diet counts to 0?')) {
      const zeroRows = DEFAULT_MANUAL_DIET_ROWS.map(r => ({ ...r, dietCount: 0, selfFoodCount: 0, eggCount: 0, isLocked: false, userSaved: false }));
      setManualRows(zeroRows);
      saveStoredManualDiet(selectedDate, zeroRows);
    }
  };

  // Row-level Save: permanently save this ward row and the selected date's diet details to SQL database without locking
  const handleSaveWardRow = async (index) => {
    const displayDateDmy = (selectedDate || '').split('-').reverse().join('-');
    const updated = manualRows.map((r, idx) => ({
      ...r,
      wardCode: r.wardCode || mapToCanonicalWard(r.wardName),
      dietCount: Math.max(0, parseInt(r.dietCount, 10) || 0),
      selfFoodCount: Math.max(0, parseInt(r.selfFoodCount, 10) || 0),
      eggCount: isEggEligibleWard(r.wardName) ? Math.max(0, parseInt(r.dietCount, 10) || 0) : 0,
      isLocked: false,
      userSaved: idx === index ? true : !!r.userSaved,
      dietDate: selectedDate,
      displayDate: displayDateDmy,
      savedAt: idx === index ? new Date().toISOString() : r.savedAt
    }));
    setManualRows(updated);
    saveStoredManualDiet(selectedDate, updated);
    setIsDietLocked(false);
    saveStoredManualDietLock(selectedDate, false);

    const rowTotalDiet = updated.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
    const rowTotalSelfFood = updated.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
    const rowTotalEgg = updated.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
    const savedRow = updated[index] || {};

    try {
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: updated,
          excludedItemIds: excludedItemIds,
          isLocked: false,
          chilliSetCount: chilliSetCount,
          isChilliLocked: isChilliLocked,
          poriyalSelection: poriyalSelection,
          isPoriyalLocked: isPoriyalLocked
        }),
        totalDiet: rowTotalDiet,
        totalSelfFood: rowTotalSelfFood,
        totalEgg: rowTotalEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn('Backend sync warning on row save', e);
    }

    setSaveSuccessMsg(`✅ Saved for ${displayDateDmy}: ${savedRow.wardName || ''} — Diet: ${savedRow.dietCount ?? 0} | Self Food: ${savedRow.selfFoodCount ?? 0} | Egg: ${savedRow.eggCount ?? 0}`);
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Save All Wards at once for the selected date (permanently saves to SQL database without locking)
  const handleSaveAllWards = async () => {
    setIsSaving(true);
    const displayDateDmy = (selectedDate || '').split('-').reverse().join('-');
    const nowIso = new Date().toISOString();
    const updated = manualRows.map(r => ({
      ...r,
      wardCode: r.wardCode || mapToCanonicalWard(r.wardName),
      dietCount: Math.max(0, parseInt(r.dietCount, 10) || 0),
      selfFoodCount: Math.max(0, parseInt(r.selfFoodCount, 10) || 0),
      eggCount: isEggEligibleWard(r.wardName) ? Math.max(0, parseInt(r.dietCount, 10) || 0) : 0,
      isLocked: false,
      userSaved: true,
      dietDate: selectedDate,
      displayDate: displayDateDmy,
      savedAt: nowIso
    }));
    setManualRows(updated);
    setIsDietLocked(false);
    saveStoredManualDiet(selectedDate, updated);
    saveStoredManualDietLock(selectedDate, false);
    saveStoredChilliGrindingSets(selectedDate, chilliSetCount);

    const allTotalDiet = updated.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
    const allTotalSelfFood = updated.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
    const allTotalEgg = updated.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);

    try {
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: updated,
          excludedItemIds: excludedItemIds,
          isLocked: false,
          chilliSetCount: chilliSetCount,
          isChilliLocked: isChilliLocked,
          poriyalSelection: poriyalSelection,
          isPoriyalLocked: isPoriyalLocked
        }),
        totalDiet: allTotalDiet,
        totalSelfFood: allTotalSelfFood,
        totalEgg: allTotalEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setSaveSuccessMsg(`✅ All Ward Diet Details Saved for ${displayDateDmy} — Total Diet: ${allTotalDiet} | Total Self Food: ${allTotalSelfFood} | Total Eggs: ${allTotalEgg}`);
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } catch (e) {
      console.warn('Backend sync warning on save all', e);
      setSaveSuccessMsg(`✅ Saved locally for ${displayDateDmy}! Total Diet: ${allTotalDiet} | Total Self Food: ${allTotalSelfFood} | Total Eggs: ${allTotalEgg}`);
      setTimeout(() => setSaveSuccessMsg(''), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  // Request OTP for rajaji.gh@gmail.com
  const handleRequestOtp = async () => {
    setOtpSending(true);
    setOtpError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/unlock-otp/request`, {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOtpSent(true);
        setOtpCountdown(60);
      } else {
        setOtpError(data.message || 'Failed to send OTP to rajaji.gh@gmail.com');
      }
    } catch (err) {
      setOtpError(`Network error: ${err.message || 'Failed to contact server'}`);
    } finally {
      setOtpSending(false);
    }
  };

  // Verify OTP and open target locks (specific row or all rows)
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    if (!otpInput || otpInput.trim().length === 0) {
      setOtpError('Please enter the 6-digit OTP code.');
      return;
    }

    setOtpVerifying(true);
    setOtpError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/unlock-otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: otpInput.trim() })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (otpUnlockTarget === 'PORIYAL') {
          // Unlock Poriyal Vegetable
          setIsPoriyalLocked(false);
          saveStoredPoriyalLock(selectedDate, false);
          setSaveSuccessMsg('🔓 Authorisation verified! Vegetable selection unlocked for editing.');

          // Sync unlocked state to backend
          try {
            persistFullWorkflowStateToDatabase({
              isPoriyalLocked: false
            }).catch(e => console.warn('Backend sync warning on poriyal unlock', e));
          } catch (e) {
            console.warn('Backend sync warning on poriyal unlock', e);
          }
        } else if (otpUnlockTarget === 'ALL') {
          // Unlock all rows and workflow steps + Record Audit Log
          const unlocked = manualRows.map(r => ({ ...r, isLocked: false }));
          const newAuditEntry = {
            id: Date.now().toString(),
            date: selectedDate,
            unlockedBy: 'rajaji.gh@gmail.com (Authorised Officer OTP)',
            unlockedAt: new Date().toLocaleString('en-GB'),
            target: 'ALL_STEPS_AND_WARDS'
          };
          const updatedLogs = [newAuditEntry, ...unlockAuditLogs];
          setUnlockAuditLogs(updatedLogs);
          saveStoredUnlockAuditLogs(selectedDate, updatedLogs);
          setManualRows(unlocked);
          setIsDietLocked(false);
          setIsPoriyalLocked(false);
          setIsChilliLocked(false);
          saveStoredManualDiet(selectedDate, unlocked);
          saveStoredManualDietLock(selectedDate, false);
          saveStoredPoriyalLock(selectedDate, false);
          saveStoredChilliGrindingLock(selectedDate, false);
          setSaveSuccessMsg('🔓 Authorisation verified! Diet workflow & ward records unlocked for editing (Audit Log recorded).');

          try {
            persistFullWorkflowStateToDatabase({
              rows: [],
              calculationMethod: 'DIRECT_TOTAL',
              directTotals,
              isLocked: false,
              isPoriyalLocked: false,
              unlockAuditLogs: updatedLogs
            }).catch(e => console.warn('Backend sync warning on unlock all', e));
          } catch (e) {
            console.warn('Backend sync warning on unlock all', e);
          }
        } else if (typeof otpUnlockTarget === 'number' && otpUnlockTarget >= 0 && otpUnlockTarget < manualRows.length) {
          // Unlock ONLY that specific row
          const updated = [...manualRows];
          const targetWard = updated[otpUnlockTarget].wardName;
          updated[otpUnlockTarget] = { ...updated[otpUnlockTarget], isLocked: false };
          setManualRows(updated);
          saveStoredManualDiet(selectedDate, updated);
          
          const allUnlocked = updated.every(r => !r.isLocked);
          if (allUnlocked) {
            setIsDietLocked(false);
            saveStoredManualDietLock(selectedDate, false);
          }
          setSaveSuccessMsg(`🔓 Authorisation verified! Ward "${targetWard}" unlocked for editing.`);
        }

        setShowUnlockOtpModal(false);
        setOtpInput('');
        setOtpSent(false);
        setTimeout(() => setSaveSuccessMsg(''), 4500);
      } else {
        setOtpError(data.message || 'Invalid OTP! Please try again.');
      }
    } catch (err) {
      setOtpError(`Network error: ${err.message || 'Verification failed'}`);
    } finally {
      setOtpVerifying(false);
    }
  };

  // Export Ward Wise Diet Details (Manual Entry) to Excel (.xlsx) - "EXCEL" button
  const handleExportWardDietExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      const wsData = [
        ['அரசு மருத்துவமனை, விருத்தாசலம் - கடலூர் மாவட்டம்'],
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT'],
        ['WARD WISE DIET DETAILS (MANUAL ENTRY)'],
        [`தேதி (Date): ${formattedSelectedDate} (As of 4:00 PM)`, `மருத்துவமனை: அரசு தலைமை மருத்துவமனை, விருத்தாசலம்`],
        [`மொத்த உணவு (TOTAL DIET): ${manualTotalDiet}`, `சுய உணவு (TOTAL SELF FOOD): ${manualTotalSelfFood}`, `முட்டை (TOTAL EGGS): ${manualTotalEgg}`],
        [],
        ['Sl.No', 'வார்டு பெயர் (Ward Name)', 'உணவு எண்ணிக்கை (Diet Count)', 'சுய உணவு (Self Food Count)', 'முட்டை தேவை (Egg Required Count)', 'குறிப்புகள் (Remarks)']
      ];

      manualRows.forEach((r, idx) => {
        wsData.push([
          idx + 1,
          r.wardName || `Ward ${idx + 1}`,
          Number(r.dietCount) || 0,
          Number(r.selfFoodCount) || 0,
          Number(r.eggCount) || 0,
          r.remarks || ''
        ]);
      });

      // Total Row
      wsData.push([
        'TOTAL',
        '',
        manualTotalDiet,
        manualTotalSelfFood,
        manualTotalEgg,
        '(Live dynamic total)'
      ]);

      // Spacing & Signatures
      wsData.push([]);
      wsData.push([]);
      wsData.push(['', 'RC', '', 'OS', '', 'JAO (or) CMO']);

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      
      // Column widths
      ws['!cols'] = [
        { wch: 8 },
        { wch: 30 },
        { wch: 18 },
        { wch: 18 },
        { wch: 22 },
        { wch: 35 }
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Ward Wise Diet');
      XLSX.writeFile(wb, `Ward_Wise_Diet_Details_${selectedDate}.xlsx`);
    } catch (e) {
      console.error('Error generating Ward Wise Diet Excel', e);
      alert('Error exporting Excel: ' + e.message);
    }
  };

  const handleSaveAndGenerateManualDiet = async () => {
    setIsSaving(true);
    setSaveSuccessMsg('');
    try {
      const displayDateDmy = (selectedDate || '').split('-').reverse().join('-');
      const nowIso = new Date().toISOString();
      const savedRows = manualRows.map(r => ({
        ...r,
        wardCode: r.wardCode || mapToCanonicalWard(r.wardName),
        dietCount: Math.max(0, parseInt(r.dietCount, 10) || 0),
        selfFoodCount: Math.max(0, parseInt(r.selfFoodCount, 10) || 0),
        eggCount: isEggEligibleWard(r.wardName) ? Math.max(0, parseInt(r.dietCount, 10) || 0) : 0,
        isLocked: false,
        userSaved: true,
        dietDate: selectedDate,
        displayDate: displayDateDmy,
        savedAt: nowIso
      }));
      setManualRows(savedRows);
      setIsDietLocked(false);

      // 1. Save to local storage
      saveStoredManualDiet(selectedDate, savedRows);
      saveStoredExcludedItems(selectedDate, excludedItemIds);
      saveStoredManualDietLock(selectedDate, false);
      saveStoredChilliGrindingSets(selectedDate, chilliSetCount);
      saveStoredPoriyalSelection(selectedDate, poriyalSelection);
      saveStoredPoriyalLock(selectedDate, isPoriyalLocked);

      // 2. Save to backend database
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: savedRows,
          excludedItemIds: excludedItemIds,
          isLocked: false,
          chilliSetCount: chilliSetCount,
          isChilliLocked: isChilliLocked,
          poriyalSelection: poriyalSelection,
          isPoriyalLocked: isPoriyalLocked,
          // Mirror source for Diet Items Received Register — exact calculated items with all quantities and rates
          calculatedItems: calculatedItems.map(it => ({
            itemId: it.itemId,
            itemName: it.itemName,
            itemNameEn: it.itemNameEn || '',
            contractorId: it.contractorId || it.contractorCode,
            contractorName: it.contractorName,
            unit: it.unit,
            perPersonQty: it.perPersonQty,
            wastageRate: it.wastageRate,
            supplyVal: it.supplyVal || parseFloat(it.supplyFormatted) || 0,
            supplyFormatted: it.supplyFormatted || '',
            totalQty: it.totalQty || it.supplyFormatted || '',
            totalRequiredQty: it.totalRequiredQty || it.supplyFormatted || '',
            roundedQty: it.roundedQty || it.supplyFormatted || '',
            requiredVal: it.requiredVal || it.supplyVal || 0,
            requiredFormatted: it.requiredFormatted || it.supplyFormatted || '',
            requiredQty: it.requiredQty || it.requiredFormatted || '',
            wastageVal: it.wastageVal || parseFloat(it.wastageFormatted) || 0,
            wastageFormatted: it.wastageFormatted || '',
            wastageQty: it.wastageQty || it.wastageFormatted || '',
            approvedRate: parseFloat(it.approvedRate || it.rate || 0) || 0,
            rate: parseFloat(it.rate || it.approvedRate || 0) || 0,
            isEgg: it.isEgg || false,
            isPoriyal: it.isPoriyal || false,
            isChilliGrinding: it.isChilliGrinding || false,
            head: it.head || '',
            slNo: it.slNo,
            serialNo: it.serialNo
          }))
        }),
        totalDiet: manualTotalDiet,
        totalSelfFood: manualTotalSelfFood,
        totalEgg: manualTotalEgg
      };

      const res = await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        console.warn('Backend save returned status:', res.status);
      }

      setSaveSuccessMsg(`✅ Manual Diet saved for ${formattedSelectedDate}! Total Diet: ${manualTotalDiet} | Total Self Food: ${manualTotalSelfFood} | Total Egg: ${manualTotalEgg}${excludedItemIds.length > 0 ? ` | Excluded Items: ${excludedItemIds.length}` : ''}`);
      setTimeout(() => setSaveSuccessMsg(''), 6000);

      // Automatically open the daily food item review & exclusion modal
      setShowItemExclusionModal(true);
    } catch (err) {
      console.error('Error saving manual diet', err);
      setSaveSuccessMsg(`Saved locally! (Backend sync error: ${err.message})`);
      setTimeout(() => setSaveSuccessMsg(''), 6000);
      setShowItemExclusionModal(true);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadDietPdf = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const formattedDate = selectedDate.split('-').reverse().join('/');
      const fileDate = selectedDate.split('-').reverse().join('-');

      const callAutoTable = (options) => {
        if (typeof autoTable === 'function') {
          autoTable(doc, options);
        } else if (typeof doc.autoTable === 'function') {
          doc.autoTable(options);
        }
      };

      // Official Header Banner (Font Size 16pt as required)
      doc.setFillColor(15, 59, 140); // #0f3b8c
      doc.rect(10, 8, 190, 26, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 15.5, { align: 'center' });

      doc.setFontSize(11.5);
      doc.text('CUDDALORE DISTRICT', 105, 21.2, { align: 'center' });

      doc.setFontSize(11);
      doc.text('MANUAL DIET - DAILY FOOD ITEM REQUIREMENT REPORT', 105, 26.8, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`Date: ${formattedDate}   |   Batch No: BTH/2026/00125`, 105, 32.2, { align: 'center' });

      // Summary Bar
      doc.setFillColor(10, 42, 102);
      doc.rect(10, 34.5, 190, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(
        `TOTAL DIET PATIENTS: ${manualTotalDiet}     |     TOTAL EGG COUNT: ${manualTotalEgg}     |     TOTAL SELF FOOD: ${manualTotalSelfFood}     |     CHILLI GRINDING: ${chilliSetCount > 0 ? `${chilliSetCount} Set (${(chilliSetCount * 22.063).toFixed(3)} Kg)` : '0'}`,
        105,
        39.2,
        { align: 'center' }
      );

      // Filter out zero-value ward rows (Requirement 11: Hide Zero-Value Rows)
      const sourceWardRows = calculationMethod === 'WARD_AUTO' ? autoDietRows : manualRows;
      const nonZeroWardRows = sourceWardRows.filter(r => {
        const d = parseInt(r.dietCount, 10) || 0;
        const s = parseInt(r.selfFoodCount, 10) || 0;
        const e = parseInt(r.eggCount, 10) || 0;
        return d > 0 || s > 0 || e > 0;
      });

      let currentY = 44;

      if (calculationMethod !== 'DIRECT_TOTAL' && nonZeroWardRows.length > 0) {
        const wardHeaders = [['Sl.No', 'Ward Name', 'Diet Patients', 'Egg Count', 'Self Food', 'Remarks']];
        const wardBody = nonZeroWardRows.map((r, idx) => [
          idx + 1,
          r.wardName || `Ward ${idx + 1}`,
          parseInt(r.dietCount, 10) || 0,
          parseInt(r.eggCount, 10) || 0,
          parseInt(r.selfFoodCount, 10) || 0,
          r.remarks || ''
        ]);
        wardBody.push([
          'TOTAL',
          'Non-Zero Active Wards',
          manualTotalDiet,
          manualTotalEgg,
          manualTotalSelfFood,
          ''
        ]);

        callAutoTable({
          startY: currentY,
          margin: { left: 10, right: 10 },
          head: wardHeaders,
          body: wardBody,
          theme: 'grid',
          headStyles: {
            fillColor: [15, 59, 140],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'center'
          },
          styles: {
            fontSize: 8,
            cellPadding: 1.5,
            lineColor: [148, 163, 184],
            lineWidth: 0.2,
            valign: 'middle'
          },
          columnStyles: {
            0: { cellWidth: 14, halign: 'center' },
            1: { cellWidth: 62, halign: 'left' },
            2: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
            3: { cellWidth: 26, halign: 'right' },
            4: { cellWidth: 26, halign: 'right' },
            5: { cellWidth: 36, halign: 'left' }
          },
          didParseCell: function(data) {
            if (data.row.index === wardBody.length - 1) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.fillColor = [238, 242, 255];
              data.cell.styles.textColor = [15, 59, 140];
            }
          }
        });

        currentY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : currentY + 50) + 6;
      }

      // Daily Food Item Requirement Table (Strictly Non-Zero Rows Only: Quantity > 0)
      const nonZeroFoodItems = calculatedItems.filter(it => {
        const qty = parseFloat(it.supplyVal || it.supplyFormatted || 0);
        return !isNaN(qty) && qty > 0.00001;
      });

      if (nonZeroFoodItems.length > 0) {
        const itemHeaders = [['Sl.No', 'Food Item (English / Category)', 'Contractor', 'Unit', 'Required Qty', 'Wastage', 'Total Supply Qty', 'Rate (Rs.)', 'Amount (Rs.)']];
        let grandTotalAmount = 0;
        const itemBody = nonZeroFoodItems.map((it, idx) => {
          const qty = parseFloat(it.supplyVal || it.supplyFormatted || 0) || 0;
          const rate = parseFloat(it.approvedRate || it.rate || 0) || 0;
          const amt = qty * rate;
          grandTotalAmount += amt;
          const cCode = (it.contractorId === 2 || String(it.contractorId) === '2') ? 2 : 1;
          const cName = cCode === 2 ? 'C2 - Jamunali JM' : 'C1 - Srinivasan B';
          const displayItemLabel = it.isPoriyal
            ? `Vegetables (${poriyalSupply.vegetableNameEn || 'Poriyal'})`
            : (it.itemNameEn || cleanTamilName(it.itemName) || `Item #${idx + 1}`);
          return [
            idx + 1,
            displayItemLabel,
            cName,
            formatUnitDisplay(it.unit),
            formatQty(it.requiredFormatted || it.requiredVal),
            it.wastageFormatted && parseFloat(it.wastageFormatted) > 0 ? formatQty(it.wastageFormatted) : '-',
            formatQty(qty),
            rate > 0 ? rate.toFixed(2) : '-',
            amt > 0 ? amt.toFixed(2) : '-'
          ];
        });

        itemBody.push([
          'TOTAL',
          `Active Non-Zero Items: ${nonZeroFoodItems.length}`,
          '',
          '',
          '',
          '',
          '',
          'Total Rs.',
          grandTotalAmount > 0 ? grandTotalAmount.toFixed(2) : '-'
        ]);

        callAutoTable({
          startY: currentY,
          margin: { left: 10, right: 10 },
          head: itemHeaders,
          body: itemBody,
          theme: 'grid',
          headStyles: {
            fillColor: [30, 58, 138],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8,
            halign: 'center'
          },
          styles: {
            fontSize: 7.5,
            cellPadding: 1.35,
            lineColor: [148, 163, 184],
            lineWidth: 0.2,
            valign: 'middle'
          },
          columnStyles: {
            0: { cellWidth: 11, halign: 'center' },
            1: { cellWidth: 45, halign: 'left', fontStyle: 'bold' },
            2: { cellWidth: 30, halign: 'left' },
            3: { cellWidth: 12, halign: 'center' },
            4: { cellWidth: 20, halign: 'right' },
            5: { cellWidth: 16, halign: 'right' },
            6: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
            7: { cellWidth: 16, halign: 'right' },
            8: { cellWidth: 18, halign: 'right', fontStyle: 'bold' }
          },
          didParseCell: function(data) {
            if (data.row.index === itemBody.length - 1) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.fillColor = [220, 252, 231];
              data.cell.styles.textColor = [20, 83, 45];
            }
          }
        });
      }

      // Signature Block
      let sigY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : currentY + 40) + 14;
      if (sigY > 272) {
        doc.addPage();
        sigY = 28;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(220, 38, 38);
      doc.setDrawColor(220, 38, 38);
      const sigWidth = 40;
      doc.line(18, sigY, 18 + sigWidth, sigY);
      doc.text('RC', 18 + sigWidth / 2, sigY + 5, { align: 'center' });
      doc.line(85, sigY, 85 + sigWidth, sigY);
      doc.text('OS', 85 + sigWidth / 2, sigY + 5, { align: 'center' });
      doc.line(146, sigY, 146 + sigWidth + 6, sigY);
      doc.text('JAO   (or)   CMO', 146 + (sigWidth + 6) / 2, sigY + 5, { align: 'center' });

      // Page Numbers on all pages
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(
          `GOVERNMENT HOSPITAL, VIRUDHACHALAM  |  Date: ${formattedDate}  |  Page ${i} of ${pageCount}`,
          105,
          291,
          { align: 'center' }
        );
      }

      doc.save(`GH-Virudhachalam-Manual-Diet-Report-${fileDate}.pdf`);
    } catch (err) {
      alert('Error generating PDF: ' + err.message);
    }
  };

  // Unit priority rank: Kg -> Lr (Litre) -> Banana (Kg at Sl.No 17) -> Nos -> other
  const getUnitRank = (unit, item = null) => {
    if (item && isBananaDietItem(item)) return 2.5;
    const u = String(unit || '').toLowerCase().trim();
    if (u === 'kg' || u === 'kilogram') return 1;
    if (u === 'litre' || u === 'lr' || u === 'ltr' || u === 'l') return 2;
    if (u === 'nos' || u === 'no' || u === 'number') return 3;
    return 4;
  };

  // Unit display format: Kg, Lr, Nos
  const formatUnitDisplay = (unit, item = null) => {
    if (item && isBananaDietItem(item)) return 'Kg';
    const u = String(unit || '').toLowerCase().trim();
    if (u === 'kg' || u === 'kilogram') return 'Kg';
    if (u === 'litre' || u === 'lr' || u === 'ltr' || u === 'l') return 'Lr';
    if (u === 'nos' || u === 'no' || u === 'number') return 'Nos';
    return unit || 'Kg';
  };

  // Clean Tamil name: strictly remove any English text in brackets or trailing English
  const cleanTamilName = (name) => {
    if (!name) return '';
    let cleaned = name.replace(/\([a-zA-Z0-9\s,./-]+\)/g, '').trim();
    cleaned = cleaned.replace(/[-–]\s*$/, '').trim();
    return cleaned;
  };

  // Format quantity with 3 decimal places using FINISH LESS decimal precision rule
  const formatQty = (val) => {
    if (val === null || val === undefined || val === '') return '0.000';
    const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
    if (isNaN(num)) return '0.000';
    return finishLessDecimal(num).toFixed(3);
  };

  // Filter out items where quantity is 0 (value = 0 so not shown)
  const isPositiveDietItem = (item) => {
    if (!item) return false;
    if (typeof item.supplyVal === 'number') {
      return item.supplyVal > 0.00001;
    }
    if (typeof item.requiredVal === 'number') {
      return item.requiredVal > 0.00001;
    }
    const rawQty = item.supplyFormatted || item.totalRequiredQty || item.totalQty || item.requiredFormatted || item.requiredQty || '0';
    const parsed = parseFloat(String(rawQty).replace(/,/g, ''));
    return !isNaN(parsed) && parsed > 0.00001;
  };

  const prepareEmailItemsForContractor = (targetContractorCode) => {
    return calculatedItems
      .filter(item => {
        const cid = (item.contractorId === 2 || String(item.contractorId) === '2') ? '2' : '1';
        return cid === String(targetContractorCode);
      })
      .map(item => {
        const isEggItem = item.isEgg === true || item.itemName === 'முட்டை' || item.itemNameEn === 'Egg' || item.itemId === 35;
        const isBanana = isBananaDietItem(item);
        const count = isEggItem ? manualTotalEgg : manualTotalDiet;
        const perPerson = isBanana
          ? 0.100
          : (typeof item.perPersonQty === 'number'
              ? item.perPersonQty
              : (item.isPoriyal ? 0.100 : (parseFloat(String(item.perPersonQty || '0')) || 0)));
        const wRate = Number(item.wastageRate) || 0;

        let reqVal = isBanana
          ? calculateBananaRequiredKg(count)
          : (typeof item.requiredVal === 'number' && item.requiredVal > 0
              ? item.requiredVal
              : parseFloat(String(item.requiredFormatted || item.requiredQty || '0').replace(/,/g, '')) || 0);
        let wastVal = typeof item.wastageVal === 'number' && item.wastageVal > 0
          ? item.wastageVal
          : parseFloat(String(item.wastageFormatted || item.wastageQty || '0').replace(/,/g, '')) || 0;
        let supVal = isBanana
          ? reqVal
          : (typeof item.supplyVal === 'number' && item.supplyVal > 0
              ? item.supplyVal
              : parseFloat(String(item.supplyFormatted || item.totalQty || item.roundedQty || '0').replace(/,/g, '')) || 0);

        // Fallback calculation if values were not yet computed for positive counts
        if (supVal <= 0.00001 && !item.isChilliGrinding && count > 0 && perPerson > 0) {
          const rawReq = isBanana ? calculateBananaRequiredKg(count) : (count * perPerson);
          reqVal = isBanana ? rawReq : finishLessDecimal(rawReq);
          wastVal = wRate > 0 ? finishLessDecimal(rawReq * wRate) : 0;
          supVal = finishLessDecimal(reqVal + wastVal);
        } else {
          reqVal = isBanana ? reqVal : finishLessDecimal(reqVal);
          wastVal = wastVal > 0.00001 ? finishLessDecimal(wastVal) : 0;
          supVal = finishLessDecimal(reqVal + wastVal);
        }

        const reqFmt = formatQty(reqVal);
        const wastFmt = wastVal > 0.00001 ? formatQty(wastVal) : '—';
        const supFmt = formatQty(supVal);

        return {
          ...item,
          unit: formatUnitDisplay(item.unit, item),
          requiredVal: reqVal,
          wastageVal: wastVal,
          supplyVal: supVal,
          requiredFormatted: reqFmt,
          wastageFormatted: wastFmt,
          supplyFormatted: supFmt,
          requiredQty: reqFmt,
          wastageQty: wastFmt,
          roundedQty: supFmt,
          totalQty: supFmt,
          totalRequiredQty: supFmt
        };
      })
      .filter(item => item.supplyVal > 0.00001)
      .sort((a, b) => {
        const rankA = getUnitRank(a.unit, a);
        const rankB = getUnitRank(b.unit, b);
        if (rankA !== rankB) return rankA - rankB;
        return (a.serialNo || a.itemId || 0) - (b.serialNo || b.itemId || 0);
      });
  };

  const getReportEmailMeta = (tabKey) => {
    const key = String(tabKey || 'BOTH').toUpperCase();
    const c1Obj = contractorsList.find(c => c.code === 1) || { name: 'Srinivasan B' };
    const c2Obj = contractorsList.find(c => c.code === 2) || { name: 'Jamunali JM' };
    const c1Name = c1Obj.name || 'Srinivasan B';
    const c2Name = c2Obj.name || 'Jamunali JM';
    const dateStr = selectedDate.split('-').reverse().join('-');

    if (key === '1') {
      return {
        reportType: '1',
        reportName: `Contractor 1 – ${c1Name}`,
        contractorName: `Contractor 1 – ${c1Name}`,
        defaultToEmail: 'srinivasanbalu23@gmail.com',
        defaultCcEmail: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com',
        pdfFileName: `Diet-Requirement-Contractor-1-${c1Name.replace(/\s+/g, '-')}-${dateStr}.pdf`
      };
    }
    if (key === '2') {
      return {
        reportType: '2',
        reportName: `Contractor 2 – ${c2Name}`,
        contractorName: `Contractor 2 – ${c2Name}`,
        defaultToEmail: 'jamoonali7@gmail.com',
        defaultCcEmail: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com',
        pdfFileName: `Diet-Requirement-Contractor-2-${c2Name.replace(/\s+/g, '-')}-${dateStr}.pdf`
      };
    }
    if (key === 'ALL') {
      return {
        reportType: 'ALL',
        reportName: 'All Items Combined',
        contractorName: `All Contractors (${c1Name} & ${c2Name})`,
        defaultToEmail: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com',
        defaultCcEmail: '',
        pdfFileName: `Diet-Requirement-All-Items-Combined-${dateStr}.pdf`
      };
    }
    return {
      reportType: 'BOTH',
      reportName: '2-in-1 Both (Contractor 1 & 2)',
      contractorName: `Contractor 1 (${c1Name}) & Contractor 2 (${c2Name})`,
      defaultToEmail: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com',
      defaultCcEmail: '',
      pdfFileName: `Diet-Requirement-2in1-Both-Contractors-${dateStr}.pdf`
    };
  };

  const handlePrintContractor = (contractorId) => {
    const tab = String(contractorId || 'BOTH').toUpperCase();
    setContractorModalTab(tab);
    setActiveContractorModal(tab);

    // Update status from Pending -> Ready to Send when report is opened and has positive quantities
    const c1Count = prepareEmailItemsForContractor('1').length;
    const c2Count = prepareEmailItemsForContractor('2').length;
    const hasItems = tab === '1' ? c1Count > 0 : (tab === '2' ? c2Count > 0 : (c1Count + c2Count) > 0);
    const currentStatus = reportEmailStatuses[tab]?.status || 'Pending';
    if (hasItems && currentStatus === 'Pending') {
      const meta = getReportEmailMeta(tab);
      updateReportEmailStatus(tab, {
        status: 'Ready to Send',
        reportName: meta.reportName
      });
    }
  };

  // Capture the currently active Report into an A4 PDF + Base64 + Preview Image
  const generateReportPdfBundle = async (tabKeyOverride = null) => {
    const activeTab = String(tabKeyOverride || contractorModalTab || 'BOTH').toUpperCase();
    const meta = getReportEmailMeta(activeTab);
    const sheetElem = document.getElementById('both-contractors-a4-sheet-export')
      || document.getElementById('both-contractors-a4-sheet')
      || document.querySelector('.printable-contractor-sheet');

    if (!sheetElem) {
      throw new Error('Printable report sheet not found');
    }

    const canvas = await html2canvas(sheetElem, {
      scale: 2.2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      height: sheetElem.scrollHeight,
      windowHeight: sheetElem.scrollHeight,
      onclone: (clonedDoc) => {
        const exportDiv = clonedDoc.getElementById('both-contractors-a4-sheet-export');
        if (exportDiv) {
          exportDiv.style.position = 'static';
          exportDiv.style.left = '0';
          exportDiv.style.visibility = 'visible';
          exportDiv.style.display = 'block';
          exportDiv.style.width = '794px';
        }
        const normalDiv = clonedDoc.getElementById('both-contractors-a4-sheet') || clonedDoc.querySelector('.printable-contractor-sheet');
        if (normalDiv) {
          normalDiv.style.maxHeight = 'none';
          normalDiv.style.height = 'auto';
          normalDiv.style.overflow = 'visible';
        }
      }
    });

    const previewImgDataUrl = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pdfWidth = 210;
    const pdfHeight = 297;
    const marginX = 4;
    const marginY = 4;
    const usableWidth = pdfWidth - marginX * 2;
    const usableHeight = pdfHeight - marginY * 2;

    let renderedWidth = usableWidth;
    let renderedHeight = (canvas.height * usableWidth) / canvas.width;

    if (renderedHeight > usableHeight) {
      const factor = usableHeight / renderedHeight;
      renderedHeight = usableHeight;
      renderedWidth = renderedWidth * factor;
    }

    const xOffset = marginX + (usableWidth - renderedWidth) / 2;
    const yOffset = marginY;

    pdf.addImage(previewImgDataUrl, 'PNG', xOffset, yOffset, renderedWidth, renderedHeight, undefined, 'FAST');
    const pdfDataUri = pdf.output('datauristring');
    const pdfBase64 = pdfDataUri.includes(',') ? pdfDataUri.split(',')[1] : pdfDataUri;

    return {
      pdf,
      pdfBase64,
      pdfDataUri,
      previewImgDataUrl,
      fileName: meta.pdfFileName
    };
  };

  // Step 1 of Email Workflow: Click "Send Email" inside open Report -> Open Email Confirmation Window with PDF Preview
  const handleSendContractorEmails = async (tabOverride = null) => {
    const activeTab = String(tabOverride || contractorModalTab || 'BOTH').toUpperCase();

    if (manualTotalDiet <= 0 && manualTotalEgg <= 0 && chilliSetCount <= 0) {
      alert('⚠️ Diet & Egg counts are 0. Cannot send a zero-quantity email report.');
      return;
    }

    const c1Items = prepareEmailItemsForContractor('1');
    const c2Items = prepareEmailItemsForContractor('2');
    const targetItems = activeTab === '1'
      ? c1Items
      : (activeTab === '2' ? c2Items : [...c1Items, ...c2Items]);

    if (targetItems.length === 0) {
      alert('⚠️ Calculated food item quantities in this report are 0. Cannot send email.');
      return;
    }

    const meta = getReportEmailMeta(activeTab);
    const existingStatusObj = reportEmailStatuses[activeTab] || { status: 'Pending' };
    const isDuplicate = existingStatusObj.status === 'Sent Successfully';

    if (!isDuplicate) {
      updateReportEmailStatus(activeTab, {
        status: 'Ready to Send',
        reportName: meta.reportName
      });
    }

    setIsPreparingEmailPreview(true);
    try {
      if (!activeContractorModal || String(contractorModalTab).toUpperCase() !== activeTab) {
        setContractorModalTab(activeTab);
        setActiveContractorModal(activeTab);
        await new Promise(resolve => setTimeout(resolve, 180));
      }
      const bundle = await generateReportPdfBundle(activeTab);
      setEmailConfirmModalData({
        reportType: activeTab,
        reportName: meta.reportName,
        date: selectedDate.split('-').reverse().join('-'),
        isoDate: selectedDate,
        contractorName: meta.contractorName,
        totalDiet: manualTotalDiet,
        totalEgg: manualTotalEgg,
        toEmail: meta.defaultToEmail,
        ccEmail: meta.defaultCcEmail,
        pdfFileName: bundle.fileName,
        pdfBase64: bundle.pdfBase64,
        pdfDataUri: bundle.pdfDataUri,
        previewImgDataUrl: bundle.previewImgDataUrl,
        pdfInstance: bundle.pdf,
        itemCount: targetItems.length,
        c1Items: activeTab === '2' ? [] : c1Items,
        c2Items: activeTab === '1' ? [] : c2Items,
        items: targetItems,
        isDuplicate,
        duplicateConfirmed: false,
        previousSentInfo: isDuplicate ? existingStatusObj : null,
        sentSuccessData: null,
        errorMsg: '',
        showFullPdfPreview: true
      });
    } catch (err) {
      console.error('Error preparing PDF preview for email:', err);
      alert('Error generating PDF Preview: ' + err.message);
    } finally {
      setIsPreparingEmailPreview(false);
    }
  };

  // Step 2 of Email Workflow: Click "Send Message" inside Email Confirmation Window -> Actually dispatch the individual email
  const handleConfirmSendMessage = async () => {
    if (!emailConfirmModalData) return;
    const {
      reportType,
      reportName,
      contractorName,
      isoDate,
      totalDiet,
      totalEgg,
      toEmail,
      ccEmail,
      pdfFileName,
      pdfBase64,
      c1Items,
      c2Items,
      items,
      isDuplicate,
      duplicateConfirmed
    } = emailConfirmModalData;

    if (isDuplicate && !duplicateConfirmed) {
      setEmailConfirmModalData(prev => ({
        ...prev,
        errorMsg: '⚠️ This report has already been sent! Please check the Duplicate Send confirmation box below to resend.'
      }));
      return;
    }

    const cleanTo = String(toEmail || '').trim();
    if (!cleanTo || !cleanTo.includes('@')) {
      setEmailConfirmModalData(prev => ({
        ...prev,
        errorMsg: '⚠️ Please enter a valid To Email Address!'
      }));
      return;
    }

    setIsSendingEmail(true);
    setEmailConfirmModalData(prev => ({ ...prev, errorMsg: '' }));
    updateReportEmailStatus(reportType, {
      status: 'Sending',
      reportName
    });

    try {
      const c1Obj = contractorsList.find(c => c.code === 1) || { name: 'Srinivasan B' };
      const c2Obj = contractorsList.find(c => c.code === 2) || { name: 'Jamunali JM' };

      const resp = await fetch(`${API_BASE_URL}/api/diet/send-individual-report-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType,
          reportName,
          contractorName,
          date: isoDate || selectedDate,
          totalDiet,
          totalEgg,
          toEmails: cleanTo,
          ccEmails: String(ccEmail || '').trim(),
          pdfFileName,
          pdfBase64,
          contractor1Name: c1Obj.name || 'Srinivasan B',
          contractor2Name: c2Obj.name || 'Jamunali JM',
          contractor1Items: c1Items,
          contractor2Items: c2Items,
          items
        })
      });

      const data = await resp.json();
      if (resp.ok && data.success) {
        const sentRecord = {
          id: `${Date.now()}-${reportType}`,
          reportType,
          reportName,
          contractorName,
          dietDate: data.dietDate || emailConfirmModalData.date,
          sentDate: data.sentDate,
          sentTime: data.sentTime,
          totalDiet,
          totalEgg,
          toEmail: (data.toEmails || [cleanTo]).join(', '),
          ccEmail: (data.ccEmails || []).join(', '),
          pdfFileName: data.pdfFileName || pdfFileName,
          itemCount: data.itemCount || items.length,
          status: 'Sent Successfully'
        };

        updateReportEmailStatus(reportType, {
          status: 'Sent Successfully',
          sentDate: data.sentDate,
          sentTime: data.sentTime,
          toEmail: sentRecord.toEmail,
          ccEmail: sentRecord.ccEmail,
          reportName,
          contractorName,
          pdfFileName: sentRecord.pdfFileName
        });

        appendEmailHistoryRecord(sentRecord);
        setEmailDispatchResult(sentRecord);
        setEmailConfirmModalData(prev => ({
          ...prev,
          sentSuccessData: sentRecord,
          errorMsg: ''
        }));
      } else {
        const errText = data.error || data.message || 'Failed to send email.';
        updateReportEmailStatus(reportType, {
          status: 'Failed',
          reportName
        });
        appendEmailHistoryRecord({
          id: `${Date.now()}-${reportType}-fail`,
          reportType,
          reportName,
          contractorName,
          dietDate: emailConfirmModalData.date,
          sentDate: new Date().toLocaleDateString('en-GB'),
          sentTime: new Date().toLocaleTimeString(),
          totalDiet,
          totalEgg,
          toEmail: cleanTo,
          ccEmail: String(ccEmail || '').trim(),
          pdfFileName,
          itemCount: items.length,
          status: 'Failed',
          error: errText
        });
        setEmailConfirmModalData(prev => ({
          ...prev,
          errorMsg: errText
        }));
      }
    } catch (err) {
      console.error('Email dispatch error:', err);
      updateReportEmailStatus(reportType, {
        status: 'Failed',
        reportName
      });
      setEmailConfirmModalData(prev => ({
        ...prev,
        errorMsg: 'Error sending email: ' + err.message
      }));
    } finally {
      setIsSendingEmail(false);
    }
  };

  // Cancel Button handler: stops email sending workflow without sending any email
  const handleCancelEmailConfirmation = () => {
    if (isSendingEmail) return;
    setEmailConfirmModalData(null);
  };

  const executePrintContractorSheet = () => {
    window.print();
  };

  // Export Contractor-Wise Diet Requirement to Excel (.xlsx) using ExcelJS for native RED highlight of Chilli Grinding items
  const handleExportExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'GH Vridhachalam';
      workbook.created = new Date();

      const populateSheet = (ws, title, subtitle, infoLine, items, showContractorCol = false) => {
        if (showContractorCol) {
          ws.columns = [
            { key: 'slNo', width: 9 },
            { key: 'contractor', width: 16 },
            { key: 'itemName', width: 38 },
            { key: 'unit', width: 10 },
            { key: 'reqQty', width: 14 },
            { key: 'wastQty', width: 14 },
            { key: 'toReqQty', width: 14 }
          ];
        } else {
          ws.columns = [
            { key: 'slNo', width: 9 },
            { key: 'itemName', width: 38 },
            { key: 'unit', width: 10 },
            { key: 'reqQty', width: 14 },
            { key: 'wastQty', width: 14 },
            { key: 'toReqQty', width: 14 }
          ];
        }

        const colCount = showContractorCol ? 7 : 6;

        // Title Row 1
        const r1 = ws.addRow([title]);
        r1.font = { bold: true, size: 12, color: { argb: 'FF0F3B8C' } };
        ws.mergeCells(r1.number, 1, r1.number, colCount);
        r1.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        // Subtitle Row 2
        const r2 = ws.addRow([subtitle]);
        r2.font = { bold: true, size: 10, color: { argb: 'FF475569' } };
        ws.mergeCells(r2.number, 1, r2.number, colCount);
        r2.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        // Info Row 3
        const r3 = ws.addRow([infoLine]);
        r3.font = { bold: true, size: 9, color: { argb: 'FF1E293B' } };
        ws.mergeCells(r3.number, 1, r3.number, colCount);
        r3.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        // Blank Row 4
        ws.addRow([]);

        // Header Row 5
        const headerLabels = showContractorCol
          ? ['Sl.No', 'Contractor', 'பொருள் (Item Name)', 'Unit', 'Rq. Qty', 'Wast. Qty', 'To. Rq. Qty']
          : ['Sl.No', 'பொருள் (Item Name)', 'Unit', 'Rq. Qty', 'Wast. Qty', 'To. Rq. Qty'];
        const headerRow = ws.addRow(headerLabels);
        headerRow.height = 24;
        headerRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9.5 };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F3B8C' } };
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
          };
        });

        // Data Rows
        items.forEach((item, idx) => {
          const isChilliItem = !!item.isChilliGrinding || (item.itemName && item.itemName.includes('அறவை'));
          const isBanana = isBananaDietItem(item);
          const slNo = idx + 1;
          const itemName = cleanTamilName(item.itemName);
          const unit = formatUnitDisplay(item.unit, item);
          const reqVal = isBanana ? calculateBananaRequiredKg(totalDietPatientsCount) : parseFloat(item.requiredFormatted || 0);
          const wastVal = item.wastageFormatted && parseFloat(item.wastageFormatted) > 0 ? parseFloat(item.wastageFormatted) : '—';
          const toReqVal = isBanana ? calculateBananaRequiredKg(totalDietPatientsCount) : parseFloat(item.supplyFormatted || 0);

          const rowData = showContractorCol
            ? [slNo, `Contractor ${item.contractorId}`, itemName, unit, reqVal, wastVal, toReqVal]
            : [slNo, itemName, unit, reqVal, wastVal, toReqVal];

          const row = ws.addRow(rowData);
          row.height = 20;

          row.eachCell((cell, colNumber) => {
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFBAE6FD' } },
              left: { style: 'thin', color: { argb: 'FFBAE6FD' } },
              bottom: { style: 'thin', color: { argb: 'FFBAE6FD' } },
              right: { style: 'thin', color: { argb: 'FFBAE6FD' } }
            };

            if (isChilliItem) {
              // Highlight Chilli Grinding constituent items in RED color with bold text and soft light-red fill
              cell.font = { bold: true, color: { argb: 'FFDC2626' }, size: 9.5 };
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1F2' } };
            } else {
              cell.font = { color: { argb: 'FF0F172A' }, size: 9 };
            }

            // Column Alignments
            const isSlNoCol = colNumber === 1;
            const isItemNameCol = showContractorCol ? colNumber === 3 : colNumber === 2;
            const isUnitCol = showContractorCol ? colNumber === 4 : colNumber === 3;
            const isQtyCol = showContractorCol ? colNumber >= 5 : colNumber >= 4;

            if (isSlNoCol || isUnitCol || (showContractorCol && colNumber === 2)) {
              cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (isItemNameCol) {
              cell.alignment = { horizontal: 'left', vertical: 'middle' };
            } else if (isQtyCol) {
              cell.alignment = { horizontal: 'right', vertical: 'middle' };
              if (typeof cell.value === 'number') {
                cell.numFmt = '0.000';
              }
            }
          });
        });

        // Signatures Row
        ws.addRow([]);
        const sigData = showContractorCol
          ? [`Total Items: ${items.length}`, '', '', '', '', 'Signatures:', 'RC               OS                JAO   (or)   CMO']
          : [`Total Items: ${items.length}`, '', '', '', 'Signatures:', 'RC               OS                JAO   (or)   CMO'];
        const sigRow = ws.addRow(sigData);
        sigRow.font = { bold: true, size: 9, color: { argb: 'FF1E293B' } };
      };

      // Contractor 1
      const c1 = contractorsList.find(c => c.code === 1) || { code: 1, name: 'Srinivasan B' };
      const c1Items = calculatedItems
        .filter(item => String(item.contractorId) === '1' && isPositiveDietItem(item))
        .sort((a, b) => {
          const rankA = getUnitRank(a.unit, a);
          const rankB = getUnitRank(b.unit, b);
          if (rankA !== rankB) return rankA - rankB;
          return (a.serialNo || a.itemId || 0) - (b.serialNo || b.itemId || 0);
        });
      const ws1 = workbook.addWorksheet('Contractor 1');
      populateSheet(
        ws1,
        'அரசு மருத்துவமனை, விருத்தாசலம் (GOVERNMENT HOSPITAL, VIRUDHACHALAM)',
        'கடலூர் மாவட்டம் (CUDDALORE DISTRICT) - CONTRACTOR-WISE DIET REQUIREMENT',
        `தேதி (Date): ${formattedSelectedDate}   |   மொத்த நோயாளிகள் (Total Diet): ${totalDietPatientsCount}   |   முட்டை (Egg Count): ${totalEggPatientsCount}   |   Contractor No.: 1 (${c1.name})`,
        c1Items,
        false
      );

      // Contractor 2
      const c2 = contractorsList.find(c => c.code === 2) || { code: 2, name: 'Jamunali JM' };
      const c2Items = calculatedItems
        .filter(item => String(item.contractorId) === '2' && isPositiveDietItem(item))
        .sort((a, b) => {
          const rankA = getUnitRank(a.unit, a);
          const rankB = getUnitRank(b.unit, b);
          if (rankA !== rankB) return rankA - rankB;
          return (a.serialNo || a.itemId || 0) - (b.serialNo || b.itemId || 0);
        });
      const ws2 = workbook.addWorksheet('Contractor 2');
      populateSheet(
        ws2,
        'அரசு மருத்துவமனை, விருத்தாசலம் (GOVERNMENT HOSPITAL, VIRUDHACHALAM)',
        'கடலூர் மாவட்டம் (CUDDALORE DISTRICT) - CONTRACTOR-WISE DIET REQUIREMENT',
        `தேதி (Date): ${formattedSelectedDate}   |   மொத்த நோயாளிகள் (Total Diet): ${totalDietPatientsCount}   |   முட்டை (Egg Count): ${totalEggPatientsCount}   |   Contractor No.: 2 (${c2.name})`,
        c2Items,
        false
      );

      // Combined All Items (excluding zero-quantity items)
      const sortedAll = calculatedItems
        .filter(item => isPositiveDietItem(item))
        .sort((a, b) => {
          if (a.contractorId !== b.contractorId) return a.contractorId - b.contractorId;
          const rankA = getUnitRank(a.unit, a);
          const rankB = getUnitRank(b.unit, b);
          if (rankA !== rankB) return rankA - rankB;
          return (a.serialNo || a.itemId || 0) - (b.serialNo || b.itemId || 0);
        });
      const wsAll = workbook.addWorksheet('All Items');
      populateSheet(
        wsAll,
        'அரசு மருத்துவமனை, விருத்தாசலம் (GOVERNMENT HOSPITAL, VIRUDHACHALAM)',
        'கடலூர் மாவட்டம் (CUDDALORE DISTRICT) - CONTRACTOR-WISE DIET REQUIREMENT (ALL ITEMS)',
        `தேதி (Date): ${formattedSelectedDate}   |   மொத்த நோயாளிகள் (Total Diet): ${totalDietPatientsCount}   |   முட்டை (Egg Count): ${totalEggPatientsCount}`,
        sortedAll,
        true
      );

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Contractor-Wise-Diet-Requirement-${selectedDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error exporting Excel with ExcelJS:', err);
      alert('Error exporting Excel: ' + err.message);
    }
  };

  // Export Contractor-Wise Diet Requirement to PDF (.pdf) using html2canvas
  // Captures the rendered DOM for the currently selected report tab (BOTH, 1, 2, or ALL)!
  const handleExportPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const bundle = await generateReportPdfBundle(contractorModalTab);
      bundle.pdf.save(bundle.fileName);
    } catch (err) {
      console.error('Error generating PDF with html2canvas:', err);
      alert('Error generating PDF: ' + err.message);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Listen for Main Menu actions dispatched from DietDashboard.jsx
  useEffect(() => {
    const handleMainMenuAction = (e) => {
      const action = e?.detail?.action;
      if (!action) return;
      if (action === 'OPEN_WIZARD_STEP_1') {
        setShowMonthlySheetModal(false);
        setShowSupplierModal(false);
        setShowDbBackupModal(false);
        setActiveContractorModal(null);
        setActiveWorkflowStep(1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'MONTHLY_SHEET') {
        setShowMonthlySheetModal(true);
      } else if (action === 'FOOD_SUPPLIER') {
        setSupplierModalTab('assignment');
        setShowSupplierModal(true);
      } else if (action === 'CONTRACTOR_CODE') {
        setSupplierModalTab('contractors');
        setShowSupplierModal(true);
      } else if (action === 'DB_BACKUP') {
        setShowDbBackupModal(true);
      } else if (action === 'SQL_TABLE') {
        handleDownloadDatabaseSQL();
      } else if (action === 'DB_EXCEL') {
        handleDownloadDatabaseExcel();
      } else if (action === 'GENERATE_DIET') {
        handleSaveAndGenerateManualDiet();
      } else if (action === 'DOWNLOAD_PDF') {
        handleDownloadDietPdf();
      } else if (action === 'PRINT_LIST') {
        handlePrint();
      }
    };
    window.addEventListener('gh_diet_main_menu_action', handleMainMenuAction);
    return () => window.removeEventListener('gh_diet_main_menu_action', handleMainMenuAction);
  });

  const formattedSelectedDate = selectedDate.split('-').reverse().join('-');

  return (
    <div style={{ padding: 0, backgroundColor: 'transparent', width: '100%', minHeight: 'calc(100dvh - 72px)', boxSizing: 'border-box' }} className="diet-list-section">
      
      {/* =========================================================================================
          HOSPITAL DIET MODULE — 7 SEPARATE FULL-SCREEN WIDTH WINDOWS
          • All button labels, messages, navigation text, alerts, confirmations, errors & tooltips in English ONLY
          • Step 4/7 Vegetable List Box displays ONLY Tamil Vegetable Names (from Master Database)
          • Every step 1/7..7/7 permanently saves to localStorage & Database; NEXT is gated until current step is saved
          • Duplicate Date Entry Prevention + Step 6/7 Save & Lock + Step 7/7 Email & Report Generation Status Table
      ========================================================================================= */}
      {(() => {
        const [yyyy, mm, dd] = (selectedDate || '').split('-');
        const displayDateSlash = dd && mm && yyyy ? `${dd}/${mm}/${yyyy}` : selectedDate;
        const singleBatchNo = 'BTH/2026/00125';

        // Deduplicate database vegetables by primary key (id)
        const uniqueDatabaseVegetables = Array.from(
          new Map((poriyalConfig.availableVegetables || []).map(v => [v.id, v])).values()
        );
        const selectedVegId = poriyalSelection?.id || poriyalSelection?.vegId || poriyalConfig.defaultVegetable.id;
        const selectedVegObj = uniqueDatabaseVegetables.find(v => v.id === selectedVegId) || poriyalConfig.defaultVegetable;
        // Strictly Tamil vegetable name for Step 4/7 & Vegetable display
        const selectedVegTamilName = selectedVegObj?.name || poriyalSelection?.name || poriyalSelection?.vegName || 'அவரைக்காய்';
        const selectedVegContractorCode = poriyalSelection?.contractorCode === 1 || poriyalSelection?.contractorCode === 2
          ? Number(poriyalSelection.contractorCode)
          : poriyalConfig.contractorCode;
        const selectedVegContractorName = selectedVegContractorCode === 1 ? 'Srinivasan B' : 'Jamunali JM';
        const selectedVegRate = poriyalSelection?.rate !== undefined && !isNaN(parseFloat(poriyalSelection.rate)) && parseFloat(poriyalSelection.rate) > 0
          ? parseFloat(poriyalSelection.rate)
          : poriyalSupply.rate;

        const c1Obj = contractorsList.find(c => c.code === 1) || { code: 1, name: 'Srinivasan B', email: 'srinivasanbalu23@gmail.com' };
        const c2Obj = contractorsList.find(c => c.code === 2) || { code: 2, name: 'Jamunali JM', email: 'jamoonali7@gmail.com' };
        const c1ActiveItemsCount = calculatedItems.filter(item => {
          const cid = (item.contractorId === 2 || String(item.contractorId) === '2') ? 2 : 1;
          return cid === 1 && isPositiveDietItem(item);
        }).length;
        const c2ActiveItemsCount = calculatedItems.filter(item => {
          const cid = (item.contractorId === 2 || String(item.contractorId) === '2') ? 2 : 1;
          return cid === 2 && isPositiveDietItem(item);
        }).length;
        const totalActiveItemsCount = c1ActiveItemsCount + c2ActiveItemsCount;

        const reportButtons = [
          {
            key: 'BOTH',
            label: '2-in-1 Both (Contractor 1 & 2)',
            description: '(Srinivasan B + Jamunali JM)',
            subLabel: `${c1Obj.name || 'Srinivasan B'} & ${c2Obj.name || 'Jamunali JM'}`,
            count: totalActiveItemsCount,
            bgColor: '#0f3b8c',
            borderColor: '#1e40af',
            icon: '📑'
          },
          {
            key: '1',
            label: `Contractor 1 – ${c1Obj.name || 'Srinivasan B'}`,
            description: '(Contractor-wise Diet Requirement)',
            subLabel: c1Obj.email || 'srinivasanbalu23@gmail.com',
            count: c1ActiveItemsCount,
            bgColor: '#1d4ed8',
            borderColor: '#2563eb',
            icon: '📄'
          },
          {
            key: '2',
            label: `Contractor 2 – ${c2Obj.name || 'Jamunali JM'}`,
            description: '(Contractor-wise Diet Requirement)',
            subLabel: c2Obj.email || 'jamoonali7@gmail.com',
            count: c2ActiveItemsCount,
            bgColor: '#0284c7',
            borderColor: '#0369a1',
            icon: '📄'
          },
          {
            key: 'ALL',
            label: 'All Items Combined',
            description: '(Total Diet Requirement)',
            subLabel: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com',
            count: totalActiveItemsCount,
            bgColor: '#334155',
            borderColor: '#475569',
            icon: '📊'
          }
        ];

        const getStatusBadgeStyle = (status) => {
          if (status === 'Sent Successfully') {
            return { bg: '#dcfce7', text: '#166534', border: '#86efac', icon: '✅', label: 'Sent Successfully' };
          }
          if (status === 'Failed') {
            return { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5', icon: '❌', label: 'Failed' };
          }
          return { bg: '#dcfce7', text: '#15803d', border: '#86efac', icon: '✅', label: 'Ready' };
        };

        const applyTypedDate = (rawVal, inputEl) => {
          const val = (rawVal || '').trim();
          const m = val.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
          if (m) {
            const dStr = String(m[1]).padStart(2, '0');
            const mStr = String(m[2]).padStart(2, '0');
            const yStr = m[3];
            const iso = `${yStr}-${mStr}-${dStr}`;
            if (!isNaN(new Date(iso).getTime())) {
              setSelectedDate(iso);
              if (inputEl) inputEl.value = '';
            } else {
              alert('Please enter a valid date in DD/MM/YYYY format.');
            }
          } else if (val) {
            alert('Please enter the date in DD/MM/YYYY format (e.g., 10/11/2026).');
          }
        };

        // Continuous Single Batch persistence helper (BTH/2026/00125)
        const appendSingleBatchStepLog = (stepNum, stepSummary) => {
          try {
            const raw = localStorage.getItem('gh_diet_single_batch_log_v1');
            const parsed = raw ? JSON.parse(raw) : { batchNo: singleBatchNo, entries: [] };
            const entry = {
              batchNo: singleBatchNo,
              date: selectedDate,
              displayDate: displayDateSlash,
              step: stepNum,
              summary: stepSummary,
              savedAt: new Date().toISOString()
            };
            const filtered = Array.isArray(parsed.entries)
              ? parsed.entries.filter(e => !(e.date === selectedDate && e.step === stepNum))
              : [];
            parsed.entries = [...filtered, entry];
            localStorage.setItem('gh_diet_single_batch_log_v1', JSON.stringify(parsed));
          } catch (e) {}
        };

        // Set Options for Window 5/7 List Box
        const CHILLI_SET_LISTBOX_OPTIONS = [
          { sets: 0, label: '0 Sets — Not Required' },
          { sets: 1, label: '1 Set' },
          { sets: 2, label: '2 Sets' },
          { sets: 3, label: '3 Sets' },
          { sets: 4, label: '4 Sets' },
          { sets: 5, label: '5 Sets' }
        ];

        // Save & Dim handler for each of the 7 Windows (Saves permanently to localStorage & PostgreSQL Database)
        const handleSaveStepAndDim = async (stepNum) => {
          if (isSaving) return;
          // Duplicate Date Prevention on Step 1/7 if record is already locked
          if (stepNum === 1 && isDietLocked) {
            alert('Manual Diet Entry already exists for this date. Only one entry per day is allowed.');
            return;
          }

          setIsSaving(true);
          try {
            const nextSteps = { ...savedWorkflowSteps, [stepNum]: true };
            setSavedWorkflowSteps(nextSteps);
            saveStoredSavedWorkflowSteps(selectedDate, nextSteps);

            if (stepNum === 1) {
              localStorage.setItem('gh_diet_selected_date', selectedDate);
              appendSingleBatchStepLog(1, `Date: ${displayDateSlash}`);
              setSaveSuccessMsg(`✅ Data saved successfully. [Step 1 / 7 — Date: ${displayDateSlash}]`);
            } else if (stepNum === 2) {
              saveStoredCalculationMethod(selectedDate, calculationMethod);
              appendSingleBatchStepLog(2, `Calculation Method: ${calculationMethod}`);
              setSaveSuccessMsg(`✅ Data saved successfully. [Step 2 / 7 — Calculation Method: ${calculationMethod}]`);
            } else if (stepNum === 3) {
              // Window 3/7: Patient Count Entry (Total Diet Patients, Egg Count & Self Food) — Save & Lock Directly to Hospital Diet DB Backup Table
              const normalizedDirectTotals = {
                totalPatients: Math.max(0, parseInt(directTotals?.totalPatients, 10) || 0),
                totalEgg: Math.max(0, parseInt(directTotals?.totalEgg, 10) || 0),
                totalSelfFood: Math.max(0, parseInt(directTotals?.totalSelfFood, 10) || 0),
                isManualEntry: true
              };
              setDirectTotals(normalizedDirectTotals);
              setCalculationMethod('DIRECT_TOTAL');
              saveStoredDirectTotals(selectedDate, normalizedDirectTotals, true);
              saveStoredCalculationMethod(selectedDate, 'DIRECT_TOTAL');
              const cleanedPoriyal = {
                ...poriyalSelection,
                customQty: null
              };
              setPoriyalSelection(cleanedPoriyal);
              saveStoredPoriyalSelection(selectedDate, cleanedPoriyal);
              appendSingleBatchStepLog(3, `Diet: ${normalizedDirectTotals.totalPatients}, Egg: ${normalizedDirectTotals.totalEgg}, SelfFood: ${normalizedDirectTotals.totalSelfFood}`);
              await persistFullWorkflowStateToDatabase({
                rows: [],
                calculationMethod: 'DIRECT_TOTAL',
                directTotals: normalizedDirectTotals,
                totalDiet: normalizedDirectTotals.totalPatients,
                totalEgg: normalizedDirectTotals.totalEgg,
                totalSelfFood: normalizedDirectTotals.totalSelfFood,
                poriyalSelection: cleanedPoriyal,
                savedWorkflowSteps: nextSteps
              });
              setSaveSuccessMsg(`✅ Data saved & locked successfully. [Step 3 / 7 — Total Diet: ${normalizedDirectTotals.totalPatients} | Egg Count: ${normalizedDirectTotals.totalEgg} | Self Food: ${normalizedDirectTotals.totalSelfFood}]`);
            } else if (stepNum === 4) {
              // Window 4/7: Vegetable Selection (Tamil Name + Contractor + Rate + Quantity)
              const updatedPoriyal = {
                ...poriyalSelection,
                vegId: selectedVegObj.id,
                id: selectedVegObj.id,
                vegName: selectedVegTamilName,
                name: selectedVegTamilName,
                vegNameEn: selectedVegObj.nameEn,
                nameEn: selectedVegObj.nameEn,
                contractorCode: selectedVegContractorCode,
                contractorName: selectedVegContractorName,
                rate: selectedVegRate,
                savedQty: poriyalSupply.totalQty
              };
              setPoriyalSelection(updatedPoriyal);
              saveStoredPoriyalSelection(selectedDate, updatedPoriyal);
              appendSingleBatchStepLog(4, `Vegetable: ${selectedVegTamilName} | Contractor ${selectedVegContractorCode} (${selectedVegContractorName}) | Rate: Rs.${selectedVegRate} | Qty: ${poriyalSupply.totalQtyFormatted} Kg`);
              await persistFullWorkflowStateToDatabase({
                poriyalSelection: updatedPoriyal,
                savedWorkflowSteps: nextSteps
              });
              setSaveSuccessMsg(`✅ Data saved successfully. [Step 4 / 7 — Contractor ${selectedVegContractorCode} (${selectedVegContractorName}) • Rate: ₹${selectedVegRate}/Kg • Qty: ${poriyalSupply.totalQtyFormatted} Kg]`);
            } else if (stepNum === 5) {
              // Window 5/7: Chilli Grinding & Calculation Verification (stored independently of Patient Counts)
              const totalKgStr = (chilliSetCount * 22.063).toFixed(3);
              saveStoredChilliKg(selectedDate, parseFloat(totalKgStr));
              saveStoredChilliGrindingSets(selectedDate, chilliSetCount);
              saveStoredChilliGrindingLock(selectedDate, true);
              setIsChilliLocked(true);
              appendSingleBatchStepLog(5, chilliSetCount > 0 ? `${chilliSetCount} Set (${totalKgStr} Kg) | Diet: ${manualTotalDiet}` : `No (0 Set) | Diet: ${manualTotalDiet}`);
              await persistFullWorkflowStateToDatabase({
                rows: [],
                calculationMethod: 'DIRECT_TOTAL',
                directTotals,
                chilliSetCount,
                isChilliLocked: true,
                poriyalSelection,
                savedWorkflowSteps: nextSteps
              });
              setSaveSuccessMsg(`✅ Data saved successfully. [Step 5 / 7 — Chilli Grinding: ${chilliSetCount > 0 ? `${chilliSetCount} ${chilliSetCount === 1 ? 'Set' : 'Sets'} (${totalKgStr} Kg)` : 'No (0.000 Kg)'} | Total Diet: ${manualTotalDiet}]`);
            } else if (stepNum === 6) {
              // Window 6/7: Summary Record (Save & Lock)
              if (manualTotalDiet < 0 || manualTotalEgg < 0 || manualTotalSelfFood < 0) {
                alert('Invalid input: Patient counts cannot be negative.');
                return;
              }
              await handleSaveAndLockStep5();
              appendSingleBatchStepLog(6, 'All Diet details verified, saved, and LOCKED');
              setSaveSuccessMsg('✅ All Diet details have been verified and saved. Record has been LOCKED.');
            } else if (stepNum === 7) {
              // Window 7/7: Final Save & Report Generation
              saveStoredEmailChoice(selectedDate, sendEmailChoice);
              const allStepsSaved = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true };
              setSavedWorkflowSteps(allStepsSaved);
              saveStoredSavedWorkflowSteps(selectedDate, allStepsSaved);
              setIsDietLocked(true);
              saveStoredManualDietLock(selectedDate, true);
              appendSingleBatchStepLog(7, `Final Save & Lock | Email Choice: ${sendEmailChoice}`);
              await persistFullWorkflowStateToDatabase({
                isLocked: true,
                savedWorkflowSteps: allStepsSaved,
                sendEmailChoice,
                reportEmailStatuses
              });
              setSaveSuccessMsg('✅ Data saved successfully. All Diet details have been verified and saved. Record has been LOCKED.');
            }
            // Sequential Full-Screen Auto-Advance: Hides current screen and automatically opens the next screen (Screen 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7)
            if (stepNum < 7) {
              setActiveWorkflowStep(stepNum + 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            setTimeout(() => setSaveSuccessMsg(''), 4500);
          } catch (err) {
            console.error('Error saving workflow step:', err);
            setSaveSuccessMsg('⚠️ Failed to save data. Please try again. Entered data has not been lost.');
            setTimeout(() => setSaveSuccessMsg(''), 6000);
          } finally {
            setIsSaving(false);
          }
        };

        const handleUnDimStep = (stepNum) => {
          if (isDietLocked) {
            setOtpUnlockTarget('ALL');
            setShowUnlockOtpModal(true);
            return;
          }
          if (stepNum === 5 && isChilliLocked) {
            setIsChilliLocked(false);
            saveStoredChilliGrindingLock(selectedDate, false);
          }
          const nextSteps = { ...savedWorkflowSteps, [stepNum]: false };
          setSavedWorkflowSteps(nextSteps);
          saveStoredSavedWorkflowSteps(selectedDate, nextSteps);
        };

        // Sequential Navigation: NEXT button saves current screen (if needed) and immediately opens the next screen in Full Screen
        const goNextSlide = async () => {
          if (activeWorkflowStep < 7) {
            if (!savedWorkflowSteps[activeWorkflowStep] && !isDietLocked) {
              await handleSaveStepAndDim(activeWorkflowStep);
              return;
            }
            setActiveWorkflowStep(prev => (prev < 7 ? prev + 1 : 7));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (onReturnToMainMenu) {
            onReturnToMainMenu();
          }
        };
        const goPrevSlide = () => {
          if (activeWorkflowStep > 1) {
            setActiveWorkflowStep(prev => prev - 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (onReturnToMainMenu) {
            onReturnToMainMenu();
          }
        };

        // Reusable Status Banner for each of the 7 Windows
        const renderStepDimBanner = (stepNum) => {
          const isStepSaved = !!savedWorkflowSteps[stepNum];
          if (!isStepSaved) return null;
          return (
            <div
              style={{
                backgroundColor: '#1e293b',
                color: '#facc15',
                padding: '0.5rem 1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
                borderBottom: '2px solid #475569',
                fontWeight: 900,
                fontSize: '0.88rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>✅</span>
                <span>Step {stepNum} / 7 Saved &amp; Verified (Batch: {singleBatchNo})</span>
              </div>
              {isDietLocked && (
                <button
                  type="button"
                  onClick={() => handleUnDimStep(stepNum)}
                  title="Click to unlock via OTP"
                  style={{
                    padding: '0.28rem 0.85rem',
                    borderRadius: '999px',
                    border: '1.5px solid #facc15',
                    backgroundColor: '#334155',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.78rem',
                    cursor: 'pointer'
                  }}
                >
                  🔒 LOCKED (OTP REQUIRED TO EDIT)
                </button>
              )}
            </div>
          );
        };

        // Reusable Glossy Green Save Button (Saves current screen and automatically opens the next screen in Full Screen)
        const renderMandatoryStepSaveButton = (stepNum, customLabel = null) => {
          const isStepSaved = !!savedWorkflowSteps[stepNum];
          const isDuplicateBlocked = stepNum === 1 && isDietLocked;
          const isDisabled = isSaving || isDuplicateBlocked;
          return (
            <button
              type="button"
              className="diet-step-btn"
              disabled={isDisabled}
              onClick={() => handleSaveStepAndDim(stepNum)}
              title={
                isDuplicateBlocked
                  ? 'Manual Diet Entry already exists for this date'
                  : `Save Step ${stepNum} and proceed to the next screen`
              }
              style={{
                padding: '0.62rem 1.45rem',
                borderRadius: '11px',
                border: '2px solid #065f46',
                background: isDuplicateBlocked
                  ? '#94a3b8'
                  : 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.98rem',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                opacity: isDuplicateBlocked ? 0.6 : 1,
                boxShadow: '0 4px 10px rgba(21,128,61,0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                letterSpacing: '0.2px',
                transition: 'all 0.2s ease'
              }}
            >
              <span>{stepNum === 6 || stepNum === 7 ? '🔒' : '💾'}</span>
              <span>{customLabel ? (isStepSaved ? `${customLabel} ✓` : customLabel) : (isStepSaved ? 'SAVE ✓' : 'SAVE')}</span>
            </button>
          );
        };

        // Reusable Glossy Blue NEXT Button (Saves & hides current screen and opens next screen in Full Screen)
        const renderLargeNextButton = () => {
          return (
            <button
              type="button"
              className="diet-step-btn"
              onClick={goNextSlide}
              title="Proceed to the next full-screen workflow window"
              style={{
                padding: '0.62rem 1.45rem',
                borderRadius: '11px',
                border: '2px solid #1e3a8a',
                background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 55%, #1e40af 100%)',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.98rem',
                letterSpacing: '0.4px',
                cursor: 'pointer',
                opacity: 1,
                boxShadow: '0 4px 12px rgba(29, 78, 216, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem'
              }}
            >
              <span>NEXT</span>
              <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>➔</span>
            </button>
          );
        };

        // Reusable Glossy Light-Blue BACK Button
        const renderPreviousButton = () => (
          <button
            type="button"
            className="diet-step-btn"
            onClick={goPrevSlide}
            title="Return to the previous workflow screen"
            style={{
              padding: '0.62rem 1.25rem',
              borderRadius: '11px',
              border: '2px solid #60a5fa',
              background: 'linear-gradient(180deg, #ffffff 0%, #dbeafe 100%)',
              color: '#1e3a8a',
              fontWeight: 900,
              fontSize: '0.95rem',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(59,130,246,0.18)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem'
            }}
          >
            <span>←</span>
            <span>BACK</span>
          </button>
        );

        // Full-Screen Body Style (All input fields and buttons remain 100% clear and interactive)
        const getDimmedBodyStyle = (stepNum, basePadding = '1.25rem 1.35rem') => {
          return {
            padding: basePadding,
            opacity: 1,
            filter: 'none',
            pointerEvents: 'auto',
            backgroundColor: 'transparent',
            transition: 'all 0.2s ease',
            flex: 1
          };
        };

        const WORKFLOW_STEPS_META = [
          { step: 1, title: 'STEP 1/7', sub: 'Diet Date' },
          { step: 2, title: 'STEP 2/7', sub: 'Calc. Mode' },
          { step: 3, title: 'STEP 3/7', sub: 'Patient Count' },
          { step: 4, title: 'STEP 4/7', sub: 'Vegetable Items' },
          { step: 5, title: 'STEP 5/7', sub: 'Chilli Grinding' },
          { step: 6, title: 'STEP 6/7', sub: 'Summary (Save & Lock)' },
          { step: 7, title: 'STEP 7/7', sub: 'Final Save / Report' }
        ];

        const isAnySubModalActive =
          hideWizardShell ||
          showMonthlySheetModal ||
          showSupplierModal ||
          showDbBackupModal ||
          !!activeContractorModal;

        return (
          <div
            className="no-print diet-workflow-shell"
            style={{
              display: isAnySubModalActive ? 'none' : 'flex',
              flexDirection: 'column',
              width: '100%',
              maxWidth: '100%',
              minHeight: 'calc(100dvh - 76px)',
              marginBottom: '0.5rem',
              background: 'linear-gradient(180deg, #eff6ff 0%, #f8fafc 100%)',
              border: '2.5px solid #1e3a8a',
              borderRadius: '14px',
              overflow: 'hidden',
              boxShadow: '0 8px 24px rgba(15, 59, 140, 0.14)',
              boxSizing: 'border-box'
            }}
          >
            <style>{`
              @keyframes dietStepFullScreenIn {
                from { opacity: 0; transform: translateX(12px); }
                to { opacity: 1; transform: translateX(0); }
              }
              .diet-step-screen-card {
                animation: dietStepFullScreenIn 0.22s ease-out;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                flex: 1 !important;
                min-height: calc(100dvh - 175px) !important;
              }
              .diet-step-btn {
                min-height: 46px;
                touch-action: manipulation;
              }
              @media (max-width: 768px) {
                .diet-workflow-shell {
                  border-width: 2px !important;
                  border-radius: 12px !important;
                  min-height: calc(100dvh - 72px) !important;
                }
                .diet-workflow-inner-pad {
                  padding: 0.4rem 0.4rem !important;
                  display: flex !important;
                  flex-direction: column !important;
                  flex: 1 !important;
                }
                .diet-step-btn {
                  padding: 0.52rem 0.85rem !important;
                  font-size: 0.86rem !important;
                  border-radius: 9px !important;
                }
                .diet-step-footer {
                  padding: 0.65rem 0.65rem !important;
                  gap: 0.45rem !important;
                }
                .diet-step1-body {
                  padding: 0.75rem 0.7rem !important;
                }
                .diet-workflow-header-badges {
                  display: none !important;
                }
              }
            `}</style>

            {/* =====================================================================
                TOP WORKFLOW HEADER BANNER (MATCHING SINGLE-PAGE 7 QUESTIONS & MOBILE)
            ===================================================================== */}
            <div
              style={{
                background: 'linear-gradient(90deg, #082052 0%, #164e9f 50%, #0a2a66 100%)',
                color: '#ffffff',
                padding: '0.55rem 0.95rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
                borderBottom: '2.5px solid #38bdf8'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)',
                    border: '2.5px solid #93c5fd',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.35rem',
                    flexShrink: 0,
                    boxShadow: '0 3px 8px rgba(0,0,0,0.3)'
                  }}
                >
                  🍽️
                </div>
                <div style={{ lineHeight: 1.2 }}>
                  <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.2px' }}>
                    Hospital Diet Module – Manual Diet Entry
                  </div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#fde047', letterSpacing: '0.2px', marginTop: '2px' }}>
                    {entryViewMode === 'SINGLE_PAGE'
                      ? 'Daily Diet Entry – 7 Questions (Single Page)'
                      : 'Daily Diet Entry – 7 Slides (Mobile Mode)'}
                  </div>
                </div>
              </div>

              <div className="diet-workflow-header-badges" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                {/* Mode Toggle: Computer Single Page (7 Questions) vs Mobile 7-Slides */}
                <div style={{ display: 'inline-flex', backgroundColor: '#07193f', padding: '3px', borderRadius: '999px', border: '1.5px solid #60a5fa' }}>
                  <button
                    type="button"
                    onClick={() => setEntryViewMode('SINGLE_PAGE')}
                    title="Computer Friendly Single Page – 7 Questions & Answers"
                    style={{
                      padding: '0.26rem 0.7rem',
                      borderRadius: '999px',
                      border: 'none',
                      backgroundColor: entryViewMode === 'SINGLE_PAGE' ? '#facc15' : 'transparent',
                      color: entryViewMode === 'SINGLE_PAGE' ? '#0f172a' : '#bae6fd',
                      fontWeight: 900,
                      fontSize: '0.76rem',
                      cursor: 'pointer'
                    }}
                  >
                    🖥️ Computer (Single Page)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryViewMode('SLIDES_7')}
                    title="Mobile 7-Slides Mode (1/7 to 7/7)"
                    style={{
                      padding: '0.26rem 0.7rem',
                      borderRadius: '999px',
                      border: 'none',
                      backgroundColor: entryViewMode === 'SLIDES_7' ? '#facc15' : 'transparent',
                      color: entryViewMode === 'SLIDES_7' ? '#0f172a' : '#bae6fd',
                      fontWeight: 900,
                      fontSize: '0.76rem',
                      cursor: 'pointer'
                    }}
                  >
                    📱 Mobile (7 Slides)
                  </button>
                </div>

                {/* Official Hospital Badge matching reference mockup */}
                <div
                  style={{
                    backgroundColor: '#072156',
                    border: '2px solid #93c5fd',
                    borderRadius: '12px',
                    padding: '0.28rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.25)'
                  }}
                >
                  <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>🏥</span>
                  <div style={{ textAlign: 'center', lineHeight: 1.15 }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.3px' }}>
                      GOVERNMENT HOSPITAL
                    </div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#fde047', letterSpacing: '0.4px' }}>
                      VIRUDHACHALAM
                    </div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#bae6fd' }}>
                      Cuddalore District
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* =====================================================================
                7-STEP PROGRESS STEPPER BAR (ONLY SHOWN IN MOBILE 7-SLIDES MODE)
            ===================================================================== */}
            {entryViewMode === 'SLIDES_7' && (
            <div
              style={{
                backgroundColor: '#f8fafc',
                padding: '0.55rem 0.6rem',
                borderBottom: '1.5px solid #cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                flexWrap: 'wrap',
                gap: '0.32rem'
              }}
            >
              {WORKFLOW_STEPS_META.map((item, idx) => {
                const isCurrent = activeWorkflowStep === item.step;
                const isDone = !!savedWorkflowSteps[item.step] || isDietLocked;
                return (
                  <React.Fragment key={item.step}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveWorkflowStep(item.step);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      title={`Open ${item.title} - ${item.sub} in Full Screen`}
                      style={{
                        padding: '0.32rem 0.62rem',
                        borderRadius: '999px',
                        border: isCurrent
                          ? '2px solid #0f3b8c'
                          : isDone
                            ? '1.5px solid #16a34a'
                            : '1.5px solid #cbd5e1',
                        background: isCurrent
                          ? 'linear-gradient(180deg, #0f3b8c 0%, #1e3a8a 100%)'
                          : isDone
                            ? 'linear-gradient(180deg, #065f46 0%, #064e3b 100%)'
                            : '#ffffff',
                        color: (isCurrent || isDone) ? '#ffffff' : '#0f172a',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.36rem',
                        textAlign: 'left',
                        boxShadow: isCurrent ? '0 2px 6px rgba(15, 59, 140, 0.3)' : '0 1px 2px rgba(0,0,0,0.05)'
                      }}
                    >
                      <span
                        style={{
                          width: '21px',
                          height: '21px',
                          borderRadius: '50%',
                          backgroundColor: isDone ? '#22c55e' : (isCurrent ? '#facc15' : '#e2e8f0'),
                          color: isCurrent && !isDone ? '#0f172a' : (isDone ? '#ffffff' : '#334155'),
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '0.74rem',
                          flexShrink: 0
                        }}
                      >
                        {isDone ? '✓' : item.step}
                      </span>
                      <span style={{ fontSize: '0.76rem', fontWeight: 900, whiteSpace: 'nowrap' }}>
                        {item.sub}
                      </span>
                    </button>
                    {(idx === 4 || idx === 5) && (
                      <span style={{ color: '#16a34a', fontWeight: 900, fontSize: '0.82rem', flexShrink: 0 }}>➔</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            )}

            {/* Global Save / Action Notification Banner — Centered in Screen & Inline as requested */}
            {saveSuccessMsg && (
              <>
                <div
                  style={{
                    margin: '0.85rem auto 0 auto',
                    maxWidth: '920px',
                    padding: '0.8rem 1.4rem',
                    backgroundColor: saveSuccessMsg.startsWith('⚠️') ? '#fef2f2' : '#ecfdf5',
                    color: saveSuccessMsg.startsWith('⚠️') ? '#991b1b' : '#065f46',
                    border: saveSuccessMsg.startsWith('⚠️') ? '2.5px solid #ef4444' : '2.5px solid #10b981',
                    borderRadius: '12px',
                    fontWeight: 900,
                    fontSize: '1.02rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: '0.85rem',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.2)'
                  }}
                >
                  <span style={{ flex: 1, textAlign: 'center' }}>{saveSuccessMsg}</span>
                  <button
                    type="button"
                    onClick={() => setSaveSuccessMsg('')}
                    title="Dismiss notification"
                    style={{ background: 'none', border: 'none', color: 'inherit', fontWeight: 900, cursor: 'pointer', fontSize: '1.1rem' }}
                  >
                    ✕
                  </button>
                </div>

                {/* Centered Viewport Popup Overlay ("Need Centre" / all message display in center) */}
                <div
                  className="no-print"
                  onClick={() => setSaveSuccessMsg('')}
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(15, 23, 42, 0.38)',
                    backdropFilter: 'blur(2px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 99999999,
                    padding: '1rem'
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      backgroundColor: saveSuccessMsg.startsWith('⚠️') ? '#fef2f2' : '#ecfdf5',
                      color: saveSuccessMsg.startsWith('⚠️') ? '#991b1b' : '#065f46',
                      border: saveSuccessMsg.startsWith('⚠️') ? '3px solid #ef4444' : '3px solid #10b981',
                      borderRadius: '18px',
                      padding: '1.5rem 2.25rem',
                      maxWidth: '680px',
                      width: '100%',
                      textAlign: 'center',
                      boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.9rem'
                    }}
                  >
                    <div
                      style={{
                        width: '54px',
                        height: '54px',
                        borderRadius: '50%',
                        backgroundColor: saveSuccessMsg.startsWith('⚠️') ? '#fee2e2' : '#d1fae5',
                        border: saveSuccessMsg.startsWith('⚠️') ? '2.5px solid #ef4444' : '2.5px solid #10b981',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.65rem'
                      }}
                    >
                      {saveSuccessMsg.startsWith('⚠️') ? '⚠️' : '✅'}
                    </div>
                    <div style={{ fontWeight: 900, fontSize: '1.18rem', lineHeight: 1.45, textAlign: 'center' }}>
                      {saveSuccessMsg.replace(/^✅\s*/, '').replace(/^⚠️\s*/, '')}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSaveSuccessMsg('')}
                      style={{
                        marginTop: '0.25rem',
                        padding: '0.55rem 2rem',
                        borderRadius: '999px',
                        border: 'none',
                        backgroundColor: saveSuccessMsg.startsWith('⚠️') ? '#dc2626' : '#059669',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.98rem',
                        cursor: 'pointer',
                        boxShadow: '0 4px 10px rgba(5, 150, 105, 0.3)'
                      }}
                    >
                      OK
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* =====================================================================
                SINGLE ACTIVE FULL-SCREEN WIDTH WINDOW
            ===================================================================== */}
            <div className="diet-workflow-inner-pad" style={{ padding: entryViewMode === 'SINGLE_PAGE' ? '0.5rem 0.65rem' : '0.75rem 0.9rem', width: '100%', boxSizing: 'border-box' }}>

              {/* =====================================================================
                  COMPUTER MODE: SINGLE PAGE – 7 QUESTIONS & ANSWERS (NO SEPARATE SLIDES)
              ===================================================================== */}
              {entryViewMode === 'SINGLE_PAGE' && (() => {
                // Build 3-day Date-wise Daily Entry sequence (Yesterday, Selected Date, Tomorrow) per Section 5
                const dateWiseEntries = [
                  addDaysToIsoDate(selectedDate, -1),
                  selectedDate,
                  addDaysToIsoDate(selectedDate, 1)
                ].map((iso, idx) => {
                  const [y, m, d] = String(iso || '').split('-');
                  const dmy = d && m && y ? `${d}/${m}/${y}` : iso;
                  const statusLabel = getDateWiseEntryStatus(iso, selectedDate);
                  return {
                    entryNo: idx + 1,
                    iso,
                    dmy,
                    status: statusLabel,
                    isCurrent: iso === selectedDate
                  };
                });

                const currentEntryStatus = getDateWiseEntryStatus(selectedDate, selectedDate);
                const isPatientWiseMode = calculationMethod !== 'WARD_MANUAL';

                const applyQ1TypedDateAndMoveNext = (moveFocusToQ2 = false) => {
                  const val = (q1TypedDateText || '').trim();
                  const m = val.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
                  if (m) {
                    const dStr = String(m[1]).padStart(2, '0');
                    const mStr = String(m[2]).padStart(2, '0');
                    const yStr = m[3];
                    const iso = `${yStr}-${mStr}-${dStr}`;
                    if (!isNaN(new Date(iso).getTime())) {
                      if (iso !== selectedDate) {
                        setSelectedDate(iso);
                      }
                    } else {
                      alert('Please enter a valid Diet Date in DD/MM/YYYY format.');
                      return;
                    }
                  }
                  if (moveFocusToQ2) {
                    if (isPatientWiseMode) {
                      q2PatientWiseRadioRef.current?.focus();
                    } else {
                      q2WardWiseRadioRef.current?.focus();
                    }
                  }
                };

                const rowCardStyle = {
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.55rem',
                  padding: '0.42rem 0.7rem',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  background: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
                  boxShadow: '0 2px 5px rgba(15, 23, 42, 0.05)'
                };

                const qBadgeStyle = (bgGrad, borderCol) => ({
                  minWidth: '44px',
                  height: '32px',
                  padding: '0 0.55rem',
                  borderRadius: '8px',
                  background: bgGrad,
                  border: `1.5px solid ${borderCol}`,
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.96rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.18)',
                  flexShrink: 0
                });

                const qLabelStyle = {
                  width: '165px',
                  minWidth: '145px',
                  fontWeight: 900,
                  fontSize: '0.98rem',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexShrink: 0
                };

                return (
                  <div
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '2px solid #93c5fd',
                      borderRadius: '14px',
                      padding: '0.55rem 0.7rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.42rem',
                      boxShadow: '0 6px 20px rgba(15, 59, 140, 0.1)'
                    }}
                  >
                    {/* Compact Date-wise Daily Entry System Strip + Lock / Auto-Advance Status */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.45rem',
                        padding: '0.32rem 0.65rem',
                        borderRadius: '9px',
                        backgroundColor: '#eff6ff',
                        border: '1.5px solid #bfdbfe'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#1e3a8a', textTransform: 'uppercase' }}>
                          📅 Date-wise Daily Entry:
                        </span>
                        {dateWiseEntries.map((de) => {
                          const isLockedPill = de.status === 'Locked';
                          const isDraftPill = de.status === 'Draft / Saved';
                          return (
                            <button
                              key={de.iso}
                              type="button"
                              onClick={() => setSelectedDate(de.iso)}
                              title={`Switch to Entry #${de.entryNo}: ${de.dmy} (${de.status})`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.2rem 0.6rem',
                                borderRadius: '999px',
                                border: de.isCurrent ? '2px solid #1d4ed8' : '1.5px solid #cbd5e1',
                                backgroundColor: de.isCurrent ? '#dbeafe' : '#ffffff',
                                color: '#0f172a',
                                fontWeight: 800,
                                fontSize: '0.76rem',
                                cursor: 'pointer'
                              }}
                            >
                              <span style={{ color: '#475569', fontWeight: 900 }}>#{de.entryNo}</span>
                              <span style={{ fontWeight: 900, color: de.isCurrent ? '#1e3a8a' : '#0f172a' }}>{de.dmy}</span>
                              <span
                                style={{
                                  padding: '1px 6px',
                                  borderRadius: '999px',
                                  fontSize: '0.7rem',
                                  fontWeight: 900,
                                  backgroundColor: isLockedPill ? '#dcfce7' : (isDraftPill ? '#fef3c7' : (de.status === 'New Entry' ? '#dbeafe' : '#f1f5f9')),
                                  color: isLockedPill ? '#166534' : (isDraftPill ? '#92400e' : (de.status === 'New Entry' ? '#1d4ed8' : '#475569')),
                                  border: `1px solid ${isLockedPill ? '#86efac' : (isDraftPill ? '#fde68a' : '#cbd5e1')}`
                                }}
                              >
                                {isLockedPill ? '🔒 Locked' : (isDraftPill ? '📝 Draft' : (de.status === 'New Entry' ? '🆕 New Entry' : '⏳ Pending'))}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.76rem', fontWeight: 900, color: '#334155', backgroundColor: '#ffffff', padding: '0.2rem 0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                          Batch: <strong style={{ color: '#0f3b8c' }}>{singleBatchNo}</strong>
                        </span>

                        {lastLockedDateInfo && (
                          <button
                            type="button"
                            onClick={() => setSelectedDate(lastLockedDateInfo.isoDate)}
                            title={`Reopen locked record ${lastLockedDateInfo.displayDate} to view/print reports`}
                            style={{
                              padding: '0.2rem 0.6rem',
                              borderRadius: '6px',
                              border: '1.5px solid #16a34a',
                              backgroundColor: '#f0fdf4',
                              color: '#166534',
                              fontWeight: 900,
                              fontSize: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            ✅ Locked {lastLockedDateInfo.displayDate} (View Reports)
                          </button>
                        )}

                        {isDietLocked && (
                          <button
                            type="button"
                            onClick={() => {
                              setOtpUnlockTarget('ALL');
                              setShowUnlockOtpModal(true);
                            }}
                            title="Unlock this locked date via Authorised Officer OTP (rajaji.gh@gmail.com)"
                            style={{
                              padding: '0.24rem 0.7rem',
                              borderRadius: '7px',
                              border: '1.5px solid #ea580c',
                              backgroundColor: '#fff7ed',
                              color: '#9a3412',
                              fontWeight: 900,
                              fontSize: '0.76rem',
                              cursor: 'pointer'
                            }}
                          >
                            🔓 Authorised OTP Unlock
                          </button>
                        )}
                      </div>
                    </div>

                    {/* =================================================================
                        QUESTION 1: DIET DATE *
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)', '#1e40af')}>Q1</span>
                      <div style={qLabelStyle}>
                        <span>Diet Date <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', flex: 1 }}>
                        <div
                          style={{
                            position: 'relative',
                            display: 'inline-flex',
                            alignItems: 'center',
                            backgroundColor: '#ffffff',
                            border: '2px solid #64748b',
                            borderRadius: '8px',
                            padding: '0.22rem 0.55rem',
                            minWidth: '210px'
                          }}
                        >
                          <input
                            ref={q1DateTextRef}
                            type="text"
                            value={q1TypedDateText}
                            placeholder="DD/MM/YYYY"
                            onChange={(e) => setQ1TypedDateText(e.target.value)}
                            onBlur={() => applyQ1TypedDateAndMoveNext(false)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                applyQ1TypedDateAndMoveNext(true);
                              }
                            }}
                            style={{
                              border: 'none',
                              outline: 'none',
                              fontSize: '0.98rem',
                              fontWeight: 900,
                              color: '#0f172a',
                              width: '145px',
                              backgroundColor: 'transparent',
                              letterSpacing: '0.5px'
                            }}
                          />
                          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }} title="Pick date from calendar">
                            <span style={{ fontSize: '1.15rem' }}>📅</span>
                            <input
                              type="date"
                              value={selectedDate}
                              onClick={(e) => {
                                try { e.currentTarget.showPicker?.(); } catch (err) {}
                              }}
                              onChange={(e) => {
                                if (e.target.value) {
                                  setSelectedDate(e.target.value);
                                  setTimeout(() => {
                                    if (isPatientWiseMode) {
                                      q2PatientWiseRadioRef.current?.focus();
                                    } else {
                                      q2WardWiseRadioRef.current?.focus();
                                    }
                                  }, 40);
                                }
                              }}
                              style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                opacity: 0,
                                cursor: 'pointer'
                              }}
                            />
                          </div>
                        </div>

                        <span
                          style={{
                            backgroundColor: '#fef9c3',
                            border: '1.5px solid #fde047',
                            color: '#0f172a',
                            padding: '0.26rem 0.85rem',
                            borderRadius: '8px',
                            fontWeight: 800,
                            fontStyle: 'italic',
                            fontSize: '0.88rem'
                          }}
                        >
                          (One Date = One Diet Entry)
                        </span>

                        <span
                          style={{
                            padding: '0.24rem 0.75rem',
                            borderRadius: '999px',
                            fontWeight: 900,
                            fontSize: '0.8rem',
                            backgroundColor: isDietLocked ? '#fee2e2' : (currentEntryStatus === 'Draft / Saved' ? '#dcfce7' : '#dbeafe'),
                            color: isDietLocked ? '#991b1b' : (currentEntryStatus === 'Draft / Saved' ? '#166534' : '#1e40af'),
                            border: `1.5px solid ${isDietLocked ? '#f87171' : (currentEntryStatus === 'Draft / Saved' ? '#86efac' : '#93c5fd')}`
                          }}
                        >
                          Status: {isDietLocked ? '🔒 Locked' : currentEntryStatus}
                        </span>
                      </div>
                    </div>

                    {/* =================================================================
                        QUESTION 2: CALCULATION MODE *
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #7c3aed 0%, #5b21b6 100%)', '#4c1d95')}>Q2</span>
                      <div style={qLabelStyle}>
                        <span>Calculation Mode <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.32rem 0.95rem',
                            borderRadius: '8px',
                            border: isPatientWiseMode ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                            backgroundColor: isPatientWiseMode ? '#dcfce7' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <input
                            ref={q2PatientWiseRadioRef}
                            type="radio"
                            name="single_page_q2_calc_mode"
                            checked={isPatientWiseMode}
                            disabled={isDietLocked}
                            onChange={() => handleSelectCalculationMethod('DIRECT_TOTAL')}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q3TotalPatientsRef.current?.focus();
                                q3TotalPatientsRef.current?.select?.();
                              } else if (e.key === 'ArrowRight') {
                                e.preventDefault();
                                handleSelectCalculationMethod('WARD_MANUAL');
                                q2WardWiseRadioRef.current?.focus();
                              }
                            }}
                            style={{ width: '18px', height: '18px', accentColor: '#16a34a', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                          />
                          <span>Patient-wise Calculation</span>
                        </label>

                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.32rem 0.95rem',
                            borderRadius: '8px',
                            border: !isPatientWiseMode ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                            backgroundColor: !isPatientWiseMode ? '#dbeafe' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <input
                            ref={q2WardWiseRadioRef}
                            type="radio"
                            name="single_page_q2_calc_mode"
                            checked={!isPatientWiseMode}
                            disabled={isDietLocked}
                            onChange={() => handleSelectCalculationMethod('WARD_MANUAL')}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q3TotalPatientsRef.current?.focus();
                                q3TotalPatientsRef.current?.select?.();
                              } else if (e.key === 'ArrowLeft') {
                                e.preventDefault();
                                handleSelectCalculationMethod('DIRECT_TOTAL');
                                q2PatientWiseRadioRef.current?.focus();
                              }
                            }}
                            style={{ width: '18px', height: '18px', accentColor: '#2563eb', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                          />
                          <span>Ward-wise Calculation</span>
                        </label>

                        {!isPatientWiseMode && (
                          <button
                            type="button"
                            onClick={() => setShowWardBreakdownInline(prev => !prev)}
                            style={{
                              padding: '0.28rem 0.75rem',
                              borderRadius: '7px',
                              border: '1.5px solid #2563eb',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                              fontWeight: 900,
                              fontSize: '0.8rem',
                              cursor: 'pointer'
                            }}
                          >
                            {showWardBreakdownInline ? '▲ Hide 14 Wards Table' : `🏥 Edit 14 Wards (${wardManualTotalDiet} Diet)`}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Collapsible Ward-wise Table if Ward-wise Calculation is selected */}
                    {!isPatientWiseMode && showWardBreakdownInline && (
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          border: '2px solid #3b82f6',
                          borderRadius: '10px',
                          padding: '0.5rem 0.65rem',
                          maxHeight: '210px',
                          overflowY: 'auto'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                          <span style={{ fontWeight: 900, fontSize: '0.82rem', color: '#1e3a8a' }}>
                            🏥 Ward-wise Patient Entry (14 Hospital Wards) — Totals automatically feed Q3:
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowWardBreakdownInline(false)}
                            style={{ border: '1px solid #cbd5e1', borderRadius: '6px', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                          >
                            Done ✓
                          </button>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
                              <th style={{ padding: '4px 6px', textAlign: 'left' }}>Ward Name</th>
                              <th style={{ padding: '4px 6px', textAlign: 'center', width: '90px' }}>Diet</th>
                              <th style={{ padding: '4px 6px', textAlign: 'center', width: '90px' }}>Egg</th>
                              <th style={{ padding: '4px 6px', textAlign: 'center', width: '90px' }}>Self Food</th>
                            </tr>
                          </thead>
                          <tbody>
                            {manualRows.map((wRow, wIdx) => (
                              <tr key={wRow.id || wIdx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '3px 6px', fontWeight: 800, color: '#0f172a' }}>{wRow.wardName}</td>
                                <td style={{ padding: '3px 6px', textAlign: 'center' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    disabled={isDietLocked}
                                    value={wRow.dietCount === '' ? '' : wRow.dietCount}
                                    onChange={(e) => handleCellChange(wIdx, 'dietCount', e.target.value)}
                                    style={{ width: '68px', textAlign: 'center', fontWeight: 800, border: '1px solid #93c5fd', borderRadius: '4px', padding: '2px' }}
                                  />
                                </td>
                                <td style={{ padding: '3px 6px', textAlign: 'center' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    disabled={isDietLocked}
                                    value={wRow.eggCount === '' ? '' : wRow.eggCount}
                                    onChange={(e) => handleCellChange(wIdx, 'eggCount', e.target.value)}
                                    style={{ width: '68px', textAlign: 'center', fontWeight: 800, border: '1px solid #fcd34d', borderRadius: '4px', padding: '2px' }}
                                  />
                                </td>
                                <td style={{ padding: '3px 6px', textAlign: 'center' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    disabled={isDietLocked}
                                    value={wRow.selfFoodCount === '' ? '' : wRow.selfFoodCount}
                                    onChange={(e) => handleCellChange(wIdx, 'selfFoodCount', e.target.value)}
                                    style={{ width: '68px', textAlign: 'center', fontWeight: 800, border: '1px solid #cbd5e1', borderRadius: '4px', padding: '2px' }}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* =================================================================
                        QUESTION 3: PATIENT COUNT *
                        (Total Patients | Diet Patients | Egg Count | Self Food Count)
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #16a34a 0%, #15803d 100%)', '#166534')}>Q3</span>
                      <div style={qLabelStyle}>
                        <span>Patient Count <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
                        {/* Box 1: Total Patients */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '125px' }}>
                          <label style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', marginBottom: '2px' }}>
                            Total Patients
                          </label>
                          <input
                            ref={q3TotalPatientsRef}
                            type="number"
                            min="0"
                            step="1"
                            disabled={isDietLocked || !isPatientWiseMode}
                            value={isPatientWiseMode ? (directTotals.totalAdmitted !== undefined ? directTotals.totalAdmitted : manualTotalAdmitted) : manualTotalAdmitted}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => handleDirectTotalChange('totalAdmitted', e.target.value)}
                            onBlur={() => {
                              if (directTotals.totalAdmitted === '') handleDirectTotalChange('totalAdmitted', 0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q3DietPatientsRef.current?.focus();
                                q3DietPatientsRef.current?.select?.();
                              }
                            }}
                            style={{
                              width: '120px',
                              padding: '0.28rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '1.08rem',
                              color: '#0f172a',
                              backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                              border: '2px solid #94a3b8',
                              borderRadius: '8px'
                            }}
                          />
                        </div>

                        {/* Box 2: Diet Patients */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '125px' }}>
                          <label style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', marginBottom: '2px' }}>
                            Diet Patients
                          </label>
                          <input
                            ref={q3DietPatientsRef}
                            type="number"
                            min="0"
                            step="1"
                            disabled={isDietLocked || !isPatientWiseMode}
                            value={isPatientWiseMode ? (directTotals.totalPatients === '' ? '' : directTotals.totalPatients) : manualTotalDiet}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => handleDirectTotalChange('totalPatients', e.target.value)}
                            onBlur={() => {
                              if (directTotals.totalPatients === '') handleDirectTotalChange('totalPatients', 0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q3EggCountRef.current?.focus();
                                q3EggCountRef.current?.select?.();
                              }
                            }}
                            style={{
                              width: '120px',
                              padding: '0.28rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '1.08rem',
                              color: '#1e40af',
                              backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                              border: '2px solid #64748b',
                              borderRadius: '8px'
                            }}
                          />
                        </div>

                        {/* Box 3: Egg Count */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '125px' }}>
                          <label style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', marginBottom: '2px' }}>
                            Egg Count
                          </label>
                          <input
                            ref={q3EggCountRef}
                            type="number"
                            min="0"
                            step="1"
                            disabled={isDietLocked || !isPatientWiseMode}
                            value={isPatientWiseMode ? (directTotals.totalEgg === '' ? '' : directTotals.totalEgg) : manualTotalEgg}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => handleDirectTotalChange('totalEgg', e.target.value)}
                            onBlur={() => {
                              if (directTotals.totalEgg === '') handleDirectTotalChange('totalEgg', 0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q3SelfFoodCountRef.current?.focus();
                                q3SelfFoodCountRef.current?.select?.();
                              }
                            }}
                            style={{
                              width: '120px',
                              padding: '0.28rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '1.08rem',
                              color: '#92400e',
                              backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                              border: '2px solid #64748b',
                              borderRadius: '8px'
                            }}
                          />
                        </div>

                        {/* Box 4: Self Food Count */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '125px' }}>
                          <label style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', marginBottom: '2px' }}>
                            Self Food Count
                          </label>
                          <input
                            ref={q3SelfFoodCountRef}
                            type="number"
                            min="0"
                            step="1"
                            disabled={isDietLocked || !isPatientWiseMode}
                            value={isPatientWiseMode ? (directTotals.totalSelfFood === '' ? '' : directTotals.totalSelfFood) : manualTotalSelfFood}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => handleDirectTotalChange('totalSelfFood', e.target.value)}
                            onBlur={() => {
                              if (directTotals.totalSelfFood === '') handleDirectTotalChange('totalSelfFood', 0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q4VegetableSelectRef.current?.focus();
                              }
                            }}
                            style={{
                              width: '120px',
                              padding: '0.28rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '1.08rem',
                              color: '#334155',
                              backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                              border: '2px solid #64748b',
                              borderRadius: '8px'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* =================================================================
                        QUESTION 4: VEGETABLE ITEMS *
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #d97706 0%, #b45309 100%)', '#92400e')}>Q4</span>
                      <div style={qLabelStyle}>
                        <span>Vegetable Items <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', flex: 1 }}>
                        <select
                          ref={q4VegetableSelectRef}
                          disabled={isDietLocked}
                          value={selectedVegId}
                          onChange={(e) => {
                            const picked = uniqueDatabaseVegetables.find(v => v.id === e.target.value);
                            if (picked) {
                              const updatedSel = {
                                ...poriyalSelection,
                                vegId: picked.id,
                                id: picked.id,
                                vegName: picked.name,
                                name: picked.name,
                                vegNameEn: picked.nameEn,
                                nameEn: picked.nameEn,
                                rate: selectedVegRate,
                                contractorCode: selectedVegContractorCode,
                                contractorName: selectedVegContractorName
                              };
                              setPoriyalSelection(updatedSel);
                              saveStoredPoriyalSelection(selectedDate, updatedSel);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (chilliSetCount > 0) {
                                q5ChilliYesRadioRef.current?.focus();
                              } else {
                                q5ChilliNoRadioRef.current?.focus();
                              }
                            }
                          }}
                          style={{
                            flex: 1,
                            minWidth: '250px',
                            padding: '0.38rem 0.75rem',
                            fontSize: '0.96rem',
                            fontWeight: 900,
                            color: '#0f172a',
                            backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                            border: '2px solid #64748b',
                            borderRadius: '8px',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <option value="" disabled>-- Select / Enter Vegetable Items --</option>
                          {uniqueDatabaseVegetables.map((veg) => (
                            <option key={veg.id} value={veg.id}>
                              {veg.name} ({veg.nameEn || 'Poriyal'}) — C{selectedVegContractorCode}: {selectedVegContractorName}
                            </option>
                          ))}
                        </select>

                        {/* Compact Contractor + Rate + Calculated Kg Pill */}
                        <select
                          disabled={isDietLocked}
                          value={selectedVegContractorCode}
                          onChange={(e) => {
                            const nextCode = Number(e.target.value) === 1 ? 1 : 2;
                            const nextName = nextCode === 1 ? 'Srinivasan B' : 'Jamunali JM';
                            const updatedSel = {
                              ...poriyalSelection,
                              vegId: selectedVegObj.id,
                              id: selectedVegObj.id,
                              vegName: selectedVegTamilName,
                              name: selectedVegTamilName,
                              vegNameEn: selectedVegObj.nameEn,
                              nameEn: selectedVegObj.nameEn,
                              rate: selectedVegRate,
                              contractorCode: nextCode,
                              contractorName: nextName
                            };
                            setPoriyalSelection(updatedSel);
                            saveStoredPoriyalSelection(selectedDate, updatedSel);
                          }}
                          title="Vegetable Contractor"
                          style={{
                            padding: '0.35rem 0.55rem',
                            borderRadius: '8px',
                            border: '1.5px solid #3b82f6',
                            backgroundColor: '#eff6ff',
                            color: '#1e3a8a',
                            fontWeight: 900,
                            fontSize: '0.82rem',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <option value={1}>C1 – Srinivasan B</option>
                          <option value={2}>C2 – Jamunali JM</option>
                        </select>

                        <span
                          style={{
                            padding: '0.32rem 0.65rem',
                            borderRadius: '8px',
                            backgroundColor: '#f0fdf4',
                            border: '1.5px solid #22c55e',
                            color: '#14532d',
                            fontWeight: 900,
                            fontSize: '0.84rem',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {poriyalSupply.totalQtyFormatted} Kg (₹{selectedVegRate}/Kg)
                        </span>

                        <button
                          type="button"
                          onClick={() => setShowItemExclusionModal(true)}
                          title="Review / Exclude Daily Food Items"
                          style={{
                            padding: '0.32rem 0.65rem',
                            borderRadius: '8px',
                            border: '1.5px solid #94a3b8',
                            backgroundColor: '#ffffff',
                            color: '#334155',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          ⚙️ Items ({calculatedItems.length})
                        </button>
                      </div>
                    </div>

                    {/* =================================================================
                        QUESTION 5: CHILLI GRINDING *
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #db2777 0%, #9d174d 100%)', '#831843')}>Q5</span>
                      <div style={qLabelStyle}>
                        <span>Chilli Grinding <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.32rem 0.95rem',
                            borderRadius: '8px',
                            border: chilliSetCount > 0 ? '2px solid #16a34a' : '1.5px solid #f9a8d4',
                            backgroundColor: chilliSetCount > 0 ? '#fdf2f8' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <input
                            ref={q5ChilliYesRadioRef}
                            type="radio"
                            name="single_page_q5_chilli"
                            checked={chilliSetCount > 0}
                            disabled={isDietLocked}
                            onChange={() => {
                              const nextSets = chilliSetCount > 0 ? chilliSetCount : 1;
                              handleUpdateChilliSetCount(nextSets);
                              const nextKg = Number((nextSets * 22.063).toFixed(3));
                              setChilliKgInput(nextKg);
                              saveStoredChilliKg(selectedDate, nextKg);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                if (chilliSetCount > 0 && q5ChilliSetSelectRef.current) {
                                  q5ChilliSetSelectRef.current.focus();
                                } else {
                                  q6SummaryInputRef.current?.focus();
                                }
                              } else if (e.key === 'ArrowRight') {
                                e.preventDefault();
                                handleUpdateChilliSetCount(0);
                                setChilliKgInput(0);
                                saveStoredChilliKg(selectedDate, 0);
                                q5ChilliNoRadioRef.current?.focus();
                              }
                            }}
                            style={{ width: '18px', height: '18px', accentColor: '#16a34a', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                          />
                          <span>Yes (Grinding Required)</span>
                        </label>

                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.32rem 0.95rem',
                            borderRadius: '8px',
                            border: chilliSetCount === 0 ? '2px solid #64748b' : '1.5px solid #f9a8d4',
                            backgroundColor: chilliSetCount === 0 ? '#fdf2f8' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <input
                            ref={q5ChilliNoRadioRef}
                            type="radio"
                            name="single_page_q5_chilli"
                            checked={chilliSetCount === 0}
                            disabled={isDietLocked}
                            onChange={() => {
                              handleUpdateChilliSetCount(0);
                              setChilliKgInput(0);
                              saveStoredChilliKg(selectedDate, 0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q6SummaryInputRef.current?.focus();
                              } else if (e.key === 'ArrowLeft') {
                                e.preventDefault();
                                const nextSets = 1;
                                handleUpdateChilliSetCount(nextSets);
                                const nextKg = Number((nextSets * 22.063).toFixed(3));
                                setChilliKgInput(nextKg);
                                saveStoredChilliKg(selectedDate, nextKg);
                                q5ChilliYesRadioRef.current?.focus();
                              }
                            }}
                            style={{ width: '18px', height: '18px', accentColor: '#475569', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                          />
                          <span>No (Not Required)</span>
                        </label>

                        {chilliSetCount > 0 && (
                          <>
                            <select
                              ref={q5ChilliSetSelectRef}
                              disabled={isDietLocked}
                              value={chilliSetCount}
                              onChange={(e) => {
                                const setsVal = Math.max(1, parseInt(e.target.value, 10) || 1);
                                handleUpdateChilliSetCount(setsVal);
                                const totalKgVal = Number((setsVal * 22.063).toFixed(3));
                                setChilliKgInput(totalKgVal);
                                saveStoredChilliKg(selectedDate, totalKgVal);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  q6SummaryInputRef.current?.focus();
                                }
                              }}
                              style={{
                                padding: '0.32rem 0.65rem',
                                borderRadius: '8px',
                                border: '2px solid #db2777',
                                backgroundColor: '#ffffff',
                                color: '#831843',
                                fontWeight: 900,
                                fontSize: '0.88rem',
                                cursor: isDietLocked ? 'not-allowed' : 'pointer'
                              }}
                            >
                              {[1, 2, 3, 4, 5].map(s => (
                                <option key={s} value={s}>
                                  {s} {s === 1 ? 'Set' : 'Sets'} ({(s * 22.063).toFixed(3)} Kg)
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => setShowChilliBreakdownModal(true)}
                              style={{
                                padding: '0.28rem 0.65rem',
                                borderRadius: '7px',
                                border: '1.5px solid #ea580c',
                                backgroundColor: '#fff7ed',
                                color: '#9a3412',
                                fontWeight: 800,
                                fontSize: '0.78rem',
                                cursor: 'pointer'
                              }}
                            >
                              🌶️ 6 Items
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* =================================================================
                        QUESTION 6: SUMMARY *
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #0d9488 0%, #0f766e 100%)', '#115e59')}>Q6</span>
                      <div style={qLabelStyle}>
                        <span>Summary <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', flex: 1 }}>
                        <div
                          style={{
                            flex: 1,
                            minWidth: '260px',
                            display: 'flex',
                            alignItems: 'center',
                            backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                            border: '2px solid #64748b',
                            borderRadius: '8px',
                            padding: '0.28rem 0.65rem'
                          }}
                        >
                          <input
                            ref={q6SummaryInputRef}
                            type="text"
                            maxLength={250}
                            disabled={isDietLocked}
                            placeholder="Enter Diet Summary / Remarks..."
                            value={dietSummaryRemarks}
                            onChange={(e) => {
                              const v = e.target.value.slice(0, 250);
                              setDietSummaryRemarks(v);
                              saveStoredSummaryRemarks(selectedDate, v);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q7DailyReportCheckRef.current?.focus();
                              }
                            }}
                            style={{
                              flex: 1,
                              border: 'none',
                              outline: 'none',
                              fontSize: '0.94rem',
                              fontWeight: 700,
                              color: '#0f172a',
                              backgroundColor: 'transparent'
                            }}
                          />
                          <span style={{ fontSize: '0.74rem', fontWeight: 700, fontStyle: 'italic', color: '#475569', whiteSpace: 'nowrap', marginLeft: '0.5rem' }}>
                            (Max. 250 Characters)
                          </span>
                        </div>

                        <span
                          style={{
                            padding: '0.28rem 0.65rem',
                            borderRadius: '8px',
                            backgroundColor: '#f0fdfa',
                            border: '1.5px solid #5eead4',
                            color: '#115e59',
                            fontWeight: 900,
                            fontSize: '0.78rem',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          C1: {c1ActiveItemsCount} Items | C2: {c2ActiveItemsCount} Items
                        </span>
                      </div>
                    </div>

                    {/* =================================================================
                        QUESTION 7: FINAL ACTION *
                    ================================================================= */}
                    <div style={rowCardStyle}>
                      <span style={qBadgeStyle('linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%)', '#172554')}>Q7</span>
                      <div style={qLabelStyle}>
                        <span>Final Action <span style={{ color: '#dc2626' }}>*</span></span>
                        <span>:</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', flex: 1 }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.32rem 0.85rem',
                            borderRadius: '8px',
                            border: q7Actions.genDailyReport ? '2px solid #2563eb' : '1.5px solid #93c5fd',
                            backgroundColor: q7Actions.genDailyReport ? '#dbeafe' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            ref={q7DailyReportCheckRef}
                            type="checkbox"
                            checked={!!q7Actions.genDailyReport}
                            onChange={(e) => {
                              const next = { ...q7Actions, genDailyReport: e.target.checked };
                              setQ7Actions(next);
                              saveStoredQ7Actions(selectedDate, next);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                q7ContractorReportCheckRef.current?.focus();
                              }
                            }}
                            style={{ width: '18px', height: '18px', accentColor: '#1d4ed8', cursor: 'pointer' }}
                          />
                          <span>Generate Daily Diet Report</span>
                        </label>

                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.32rem 0.85rem',
                            borderRadius: '8px',
                            border: q7Actions.genContractorReport ? '2px solid #2563eb' : '1.5px solid #93c5fd',
                            backgroundColor: q7Actions.genContractorReport ? '#dbeafe' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            ref={q7ContractorReportCheckRef}
                            type="checkbox"
                            checked={!!q7Actions.genContractorReport}
                            onChange={(e) => {
                              const next = { ...q7Actions, genContractorReport: e.target.checked };
                              setQ7Actions(next);
                              saveStoredQ7Actions(selectedDate, next);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveAllDraftBtnRef.current?.focus();
                              }
                            }}
                            style={{ width: '18px', height: '18px', accentColor: '#1d4ed8', cursor: 'pointer' }}
                          />
                          <span>Generate Contractor-wise Requirement</span>
                        </label>

                        {/* Quick Report / PDF / Email Buttons */}
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem', flexWrap: 'wrap', marginLeft: 'auto' }}>
                          <button
                            type="button"
                            onClick={handleDownloadDietPdf}
                            title="Download Daily Diet Report PDF"
                            style={{
                              padding: '0.28rem 0.65rem',
                              borderRadius: '7px',
                              border: '1.5px solid #dc2626',
                              backgroundColor: '#fef2f2',
                              color: '#b91c1c',
                              fontWeight: 900,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            📕 Daily PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintContractor('BOTH')}
                            title="Open Contractor-wise Requirement Report (2-in-1 / C1 / C2 / All)"
                            style={{
                              padding: '0.28rem 0.65rem',
                              borderRadius: '7px',
                              border: '1.5px solid #1d4ed8',
                              backgroundColor: '#eff6ff',
                              color: '#1e40af',
                              fontWeight: 900,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            📑 Contractor Report
                          </button>
                          <button
                            type="button"
                            onClick={handleExportExcel}
                            title="Download Contractor-wise Excel (.xlsx)"
                            style={{
                              padding: '0.28rem 0.65rem',
                              borderRadius: '7px',
                              border: '1.5px solid #15803d',
                              backgroundColor: '#f0fdf4',
                              color: '#166534',
                              fontWeight: 900,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            📊 Excel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendContractorEmails('BOTH')}
                            title="Send Diet Requirement Email to Contractors"
                            style={{
                              padding: '0.28rem 0.65rem',
                              borderRadius: '7px',
                              border: '1.5px solid #7c3aed',
                              backgroundColor: '#f5f3ff',
                              color: '#5b21b6',
                              fontWeight: 900,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            ✉️ Email
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* =================================================================
                        BOTTOM BAR: KEYBOARD ENTRY INFO + SAVE ALL + SAVE & LOCK ALL
                    ================================================================= */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        marginTop: '0.2rem',
                        paddingTop: '0.35rem',
                        borderTop: '1.5px solid #cbd5e1'
                      }}
                    >
                      {/* Keyboard Entry Info Box matching screenshot */}
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '12px',
                          backgroundColor: '#eff6ff',
                          border: '1.5px solid #93c5fd',
                          boxShadow: '0 2px 5px rgba(37, 99, 235, 0.08)'
                        }}
                      >
                        <span
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: '#1d4ed8',
                            color: '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 900,
                            fontStyle: 'italic',
                            fontFamily: 'serif',
                            fontSize: '1.15rem',
                            flexShrink: 0
                          }}
                        >
                          i
                        </span>
                        <div style={{ lineHeight: 1.25 }}>
                          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#1e3a8a' }}>
                            Keyboard Entry :
                          </div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                            Enter – அடுத்த கேள்விக்கு செல்லும்
                          </div>
                        </div>
                      </div>

                      {/* Two Primary Action Buttons: BUTTON 1 (SAVE ALL) | BUTTON 2 (SAVE & LOCK ALL) */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
                        {/* BUTTON 1: SAVE ALL (Save as Draft) */}
                        <button
                          ref={saveAllDraftBtnRef}
                          type="button"
                          disabled={isSaving}
                          onClick={handleSaveAllSinglePageDraft}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowRight') {
                              e.preventDefault();
                              saveAndLockAllBtnRef.current?.focus();
                            }
                          }}
                          title="Save all 7 questions as Draft (Allows further editing)"
                          style={{
                            minWidth: '240px',
                            padding: '0.52rem 1.35rem',
                            borderRadius: '14px',
                            border: '2.5px solid #86efac',
                            background: 'linear-gradient(180deg, #16a34a 0%, #15803d 55%, #14532d 100%)',
                            color: '#ffffff',
                            cursor: isSaving ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.75rem',
                            boxShadow: '0 5px 14px rgba(21, 128, 61, 0.35)'
                          }}
                        >
                          <span style={{ fontSize: '1.75rem', lineHeight: 1 }}>💾</span>
                          <div style={{ textAlign: 'center', lineHeight: 1.15 }}>
                            <div style={{ fontSize: '1.15rem', fontWeight: 900, letterSpacing: '0.4px' }}>
                              SAVE ALL
                            </div>
                            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#dcfce7' }}>
                              (Save as Draft)
                            </div>
                          </div>
                        </button>

                        <div style={{ width: '2.5px', height: '42px', backgroundColor: '#1e3a8a', borderRadius: '2px' }} />

                        {/* BUTTON 2: SAVE & LOCK ALL (Final Save & Lock -> Auto Next Date) */}
                        <button
                          ref={saveAndLockAllBtnRef}
                          type="button"
                          disabled={isSaving}
                          onClick={handleSaveAndLockAllSinglePage}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowLeft') {
                              e.preventDefault();
                              saveAllDraftBtnRef.current?.focus();
                            }
                          }}
                          title="Final Save & Lock all 7 questions and automatically advance to Next Diet Date Entry"
                          style={{
                            minWidth: '260px',
                            padding: '0.52rem 1.45rem',
                            borderRadius: '14px',
                            border: '2.5px solid #d8b4fe',
                            background: 'linear-gradient(180deg, #7e22ce 0%, #6b21a8 55%, #4c1d95 100%)',
                            color: '#ffffff',
                            cursor: isSaving ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.75rem',
                            boxShadow: '0 5px 14px rgba(107, 33, 168, 0.38)'
                          }}
                        >
                          <span style={{ fontSize: '1.75rem', lineHeight: 1 }}>🔒</span>
                          <div style={{ textAlign: 'center', lineHeight: 1.15 }}>
                            <div style={{ fontSize: '1.15rem', fontWeight: 900, letterSpacing: '0.4px' }}>
                              SAVE &amp; LOCK ALL
                            </div>
                            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#fde047' }}>
                              (Final Save &amp; Lock)
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* =====================================================================
                  MOBILE MODE (7 SEPARATE SLIDES 1/7 TO 7/7)
              ===================================================================== */}
              {entryViewMode === 'SLIDES_7' && (
              <>
              {/* =====================================================================
                  WINDOW 1 / 7: DATA INITIATION (SELECT DIET DATE & DUPLICATE CHECK)
              ===================================================================== */}
              {activeWorkflowStep === 1 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '2px solid #2563eb',
                    borderRadius: '14px',
                    boxShadow: '0 8px 20px rgba(37, 99, 235, 0.14)',
                    overflow: 'hidden',
                    boxSizing: 'border-box'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #0f3b8c 0%, #1d4ed8 100%)',
                      padding: '0.55rem 0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2px solid #93c5fd',
                      flexWrap: 'wrap',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '6px',
                          backgroundColor: '#2563eb',
                          border: '1.5px solid #93c5fd',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.95rem',
                          flexShrink: 0
                        }}
                      >
                        📅
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '0.92rem', color: '#ffffff', letterSpacing: '0.2px' }}>
                        STEP 1 / 7 — DATA INITIATION (Select Diet Date)
                      </span>
                    </div>
                  </div>

                  {/* Duplicate Date Prevention Alert Banner when selectedDate is already locked */}
                  {isDietLocked && (
                    <div
                      style={{
                        backgroundColor: '#fef2f2',
                        borderBottom: '2px solid #ef4444',
                        padding: '0.65rem 0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#991b1b', fontWeight: 900, fontSize: '0.88rem' }}>
                        <span style={{ fontSize: '1.1rem' }}>🚫</span>
                        <span>Manual Diet Entry already exists for this date ({displayDateSlash}). Only one entry per day is allowed.</span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setActiveWorkflowStep(6)}
                          style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '7px',
                            border: '1.5px solid #1d4ed8',
                            backgroundColor: '#eff6ff',
                            color: '#1e40af',
                            fontWeight: 800,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          👁️ View Locked Summary (Step 6/7)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpUnlockTarget('ALL');
                            setShowUnlockOtpModal(true);
                          }}
                          style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '7px',
                            border: '1.5px solid #ea580c',
                            backgroundColor: '#fff7ed',
                            color: '#9a3412',
                            fontWeight: 800,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          🔓 Authorised OTP Unlock
                        </button>
                      </div>
                    </div>
                  )}

                  {renderStepDimBanner(1)}

                  <div className="diet-step1-body" style={getDimmedBodyStyle(1, '0.95rem 1.15rem')}>
                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '1.5px solid #fcd34d',
                        borderRadius: '10px',
                        padding: '0.65rem 0.9rem',
                        marginBottom: '0.75rem'
                      }}
                    >
                      <div style={{ color: '#dc2626', fontWeight: 900, fontSize: '0.88rem', marginBottom: '0.15rem' }}>
                        Question :
                      </div>
                      <div style={{ color: '#0f172a', fontWeight: 900, fontSize: '0.96rem', lineHeight: 1.3 }}>
                        Which date is the diet required for?
                      </div>
                      <div style={{ color: '#1e293b', fontWeight: 700, fontSize: '0.88rem', marginTop: '0.1rem' }}>
                        (One Date = One Diet Entry)
                      </div>
                    </div>

                    <div style={{ textAlign: 'center', color: '#0f3b8c', fontWeight: 900, fontSize: '0.95rem', marginBottom: '0.55rem' }}>
                      Select Date (DD/MM/YYYY) :
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.65rem' }}>
                      <div
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.85rem',
                          padding: '0.48rem 1rem',
                          minWidth: '215px',
                          maxWidth: '100%',
                          fontSize: '1.08rem',
                          fontWeight: 900,
                          color: '#0f172a',
                          border: '1.8px solid #3b82f6',
                          borderRadius: '10px',
                          backgroundColor: '#f8fafc',
                          cursor: 'pointer',
                          boxSizing: 'border-box'
                        }}
                        title="Select Diet Date (DD/MM/YYYY)"
                      >
                        <span style={{ fontSize: '1.05rem', color: '#1e3a8a' }}>📅</span>
                        <span style={{ letterSpacing: '0.5px' }}>{displayDateSlash}</span>
                        <span style={{ fontSize: '1.05rem', color: '#1e3a8a' }}>📅</span>
                        <input
                          type="date"
                          value={selectedDate}
                          onClick={(e) => {
                            try { e.currentTarget.showPicker?.(); } catch (err) {}
                          }}
                          onChange={(e) => {
                            if (e.target.value) setSelectedDate(e.target.value);
                          }}
                          title="Select Diet Date (DD/MM/YYYY)"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            opacity: 0,
                            cursor: 'pointer'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', flexWrap: 'nowrap', maxWidth: '420px', margin: '0 auto' }}>
                      <input
                        id="step1-manual-date-input"
                        type="text"
                        placeholder="Type DD/MM/YYYY (e.g. 11/11/2026)"
                        defaultValue=""
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            applyTypedDate(e.currentTarget.value, e.currentTarget);
                          }
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: '0.45rem 0.65rem',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          textAlign: 'center',
                          backgroundColor: '#f8fafc'
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('step1-manual-date-input');
                          if (el) applyTypedDate(el.value, el);
                        }}
                        title="Apply typed date"
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '8px',
                          border: '1.5px solid #2563eb',
                          backgroundColor: '#ffffff',
                          color: '#1d4ed8',
                          fontWeight: 900,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0
                        }}
                      >
                        APPLY DATE
                      </button>
                    </div>
                  </div>

                  <div
                    className="diet-step-footer"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '1.5px solid #cbd5e1',
                      padding: '0.75rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'nowrap',
                      gap: '0.5rem'
                    }}
                  >
                    {renderPreviousButton()}
                    {renderMandatoryStepSaveButton(1)}
                    {renderLargeNextButton()}
                  </div>
                </div>
              )}

              {/* =====================================================================
                  WINDOW 2 / 7: CALCULATION MODE (SELECT DIET CALCULATION METHOD)
              ===================================================================== */}
              {activeWorkflowStep === 2 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #16a34a',
                    borderRadius: '18px',
                    boxShadow: '0 12px 28px rgba(22, 163, 74, 0.18)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #14532d 0%, #16a34a 60%, #dcfce7 100%)',
                      padding: '0.9rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2.5px solid #86efac',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          backgroundColor: '#15803d',
                          border: '2.5px solid #ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.35rem'
                        }}
                      >
                        ⚙️
                      </span>
                      <span
                        style={{
                          backgroundColor: '#052e16',
                          color: '#ffffff',
                          padding: '0.32rem 1.15rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '1.15rem',
                          border: '2px solid #86efac'
                        }}
                      >
                        STEP 2 / 7
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '1.35rem', color: '#ffffff' }}>
                        — CALCULATION MODE (Select Diet Calculation Method)
                      </span>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#052e16',
                        color: '#86efac',
                        padding: '0.32rem 0.95rem',
                        borderRadius: '999px',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        border: '1.5px solid #86efac'
                      }}
                    >
                      Window 2 / 7 • Full Screen
                    </span>
                  </div>

                  {renderStepDimBanner(2)}

                  <div style={getDimmedBodyStyle(2, '1.75rem 2.25rem')}>
                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '2px solid #fcd34d',
                        borderRadius: '12px',
                        padding: '0.95rem 1.35rem',
                        marginBottom: '1.15rem'
                      }}
                    >
                      <div style={{ color: '#991b1b', fontWeight: 900, fontSize: '1.08rem', marginBottom: '0.25rem' }}>
                        Question :
                      </div>
                      <div style={{ color: '#0f172a', fontWeight: 900, fontSize: '1.3rem' }}>
                        Which calculation method should be used for diet entry?
                      </div>
                    </div>

                    <div style={{ color: '#14532d', fontWeight: 900, fontSize: '1.08rem', marginBottom: '0.9rem' }}>
                      Answer : Select one of the calculation modes below and click SAVE.
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      {[
                        {
                          key: 'WARD_AUTO',
                          title: '① Ward-wise Automatic Calculation (Auto)',
                          sub: 'Automatically calculates from Active Patients (Diet: 0 | Egg: 0 | Self Food: 0)',
                          highlight: false,
                          disabled: true
                        },
                        {
                          key: 'WARD_MANUAL',
                          title: '② Ward-wise Manual Entry (Individual Wards)',
                          sub: 'Enter or edit counts manually for each ward (Diet: 0 | Egg: 0 | Self Food: 0)',
                          highlight: false,
                          disabled: true
                        },
                        {
                          key: 'DIRECT_TOTAL',
                          title: '③ Direct Manual Total Entry (Combined Total for All Wards)',
                          sub: `Recommended — Enter combined hospital totals directly (Diet: ${directTotals.totalPatients || 0} | Egg: ${directTotals.totalEgg || 0} | Self Food: ${directTotals.totalSelfFood || 0})`,
                          highlight: true,
                          disabled: false
                        }
                      ].map(opt => {
                        const isSel = opt.key === 'DIRECT_TOTAL';
                        const isOptDisabled = opt.disabled || isDietLocked;
                        return (
                          <label
                            key={opt.key}
                            onClick={() => {
                              if (!isOptDisabled) handleSelectCalculationMethod('DIRECT_TOTAL');
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '0.85rem',
                              padding: '1rem 1.25rem',
                              borderRadius: '12px',
                              border: isSel ? '2.5px solid #16a34a' : '2px solid #cbd5e1',
                              backgroundColor: isSel ? '#f0fdf4' : '#f1f5f9',
                              cursor: isOptDisabled ? 'not-allowed' : 'pointer',
                              opacity: opt.disabled ? 0.48 : 1,
                              filter: opt.disabled ? 'grayscale(45%)' : 'none',
                              userSelect: opt.disabled ? 'none' : 'auto',
                              boxShadow: isSel ? '0 4px 12px rgba(22,163,74,0.14)' : 'none'
                            }}
                          >
                            <input
                              type="radio"
                              name="slide2_calc_method"
                              checked={isSel}
                              disabled={isOptDisabled}
                              onChange={() => {
                                if (!isOptDisabled) handleSelectCalculationMethod('DIRECT_TOTAL');
                              }}
                              style={{ width: '22px', height: '22px', marginTop: '3px', accentColor: '#16a34a', cursor: isOptDisabled ? 'not-allowed' : 'pointer' }}
                            />
                            <div>
                              <div style={{ fontWeight: 900, fontSize: '1.18rem', color: isSel ? '#14532d' : '#64748b' }}>
                                {opt.title}{' '}
                                {opt.highlight && (
                                  <span style={{ color: '#dc2626', fontSize: '0.98rem' }}>
                                    (Recommended)
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.92rem', color: isSel ? '#475569' : '#94a3b8', fontWeight: 700, marginTop: '4px' }}>
                                {opt.sub}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '2px solid #cbd5e1',
                      padding: '1.1rem 2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    {renderPreviousButton()}
                    {renderMandatoryStepSaveButton(2)}
                    {renderLargeNextButton()}
                  </div>
                </div>
              )}

              {/* =====================================================================
                  WINDOW 3 / 7: PATIENT COUNT ENTRY (TOTAL DIET PATIENTS, EGG & SELF FOOD)
              ===================================================================== */}
              {activeWorkflowStep === 3 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #0284c7',
                    borderRadius: '18px',
                    boxShadow: '0 12px 28px rgba(2, 132, 199, 0.18)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #0c4a6e 0%, #0284c7 60%, #e0f2fe 100%)',
                      padding: '0.9rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2.5px solid #7dd3fc',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          backgroundColor: '#0369a1',
                          border: '2.5px solid #ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.35rem'
                        }}
                      >
                        🛏️
                      </span>
                      <span
                        style={{
                          backgroundColor: '#082f49',
                          color: '#ffffff',
                          padding: '0.32rem 1.15rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '1.15rem',
                          border: '2px solid #7dd3fc'
                        }}
                      >
                        STEP 3 / 7
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '1.35rem', color: '#ffffff' }}>
                        — PATIENT COUNT ENTRY (Diet Patients, Egg Count &amp; Self Food)
                      </span>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#082f49',
                        color: '#7dd3fc',
                        padding: '0.32rem 0.95rem',
                        borderRadius: '999px',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        border: '1.5px solid #7dd3fc'
                      }}
                    >
                      Window 3 / 7 • Full Screen
                    </span>
                  </div>

                  {renderStepDimBanner(3)}

                  <div style={getDimmedBodyStyle(3, '1.25rem 1.75rem')}>
                    {/* 3 Mode Pill Tabs (Options 1 & 2 Dimmed and Disabled, Option 3 Active) */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                        marginBottom: '0.9rem'
                      }}
                    >
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {[
                          { key: 'WARD_AUTO', label: '① Ward-wise (Auto)', disabled: true },
                          { key: 'WARD_MANUAL', label: '② Ward-wise (Manual)', disabled: true },
                          { key: 'DIRECT_TOTAL', label: '③ Direct Manual Total Entry', disabled: false }
                        ].map(tab => {
                          const isAct = tab.key === 'DIRECT_TOTAL';
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              disabled={tab.disabled || isDietLocked}
                              style={{
                                padding: '0.5rem 1.1rem',
                                borderRadius: '999px',
                                fontWeight: 900,
                                fontSize: '0.92rem',
                                cursor: tab.disabled ? 'not-allowed' : 'pointer',
                                opacity: tab.disabled ? 0.45 : 1,
                                filter: tab.disabled ? 'grayscale(45%)' : 'none',
                                border: isAct ? '2.5px solid #1d4ed8' : '1.5px solid #cbd5e1',
                                backgroundColor: isAct ? '#1d4ed8' : '#f1f5f9',
                                color: isAct ? '#ffffff' : '#64748b'
                              }}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      style={{
                        border: '2px solid #0284c7',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        backgroundColor: '#f8fafc'
                      }}
                    >
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '1.05rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
                            <th style={{ padding: '0.75rem 1rem', textAlign: 'left', borderRight: '1px solid #3b82f6' }}>Particulars</th>
                            <th style={{ padding: '0.75rem 1rem', textAlign: 'center', width: '220px' }}>Total Count</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>👥 Total Diet Patients</td>
                            <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={isDietLocked}
                                value={directTotals.totalPatients === '' ? '' : directTotals.totalPatients}
                                onChange={(e) => handleDirectTotalChange('totalPatients', e.target.value)}
                                onBlur={() => {
                                  if (directTotals.totalPatients === '') {
                                    handleDirectTotalChange('totalPatients', 0);
                                  }
                                }}
                                style={{ width: '140px', padding: '0.45rem', textAlign: 'center', fontWeight: 900, fontSize: '1.15rem', color: '#1e40af', backgroundColor: '#dbeafe', border: '2px solid #2563eb', borderRadius: '8px' }}
                              />
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>🥚 Total Egg Count</td>
                            <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={isDietLocked}
                                value={directTotals.totalEgg === '' ? '' : directTotals.totalEgg}
                                onChange={(e) => handleDirectTotalChange('totalEgg', e.target.value)}
                                onBlur={() => {
                                  if (directTotals.totalEgg === '') {
                                    handleDirectTotalChange('totalEgg', 0);
                                  }
                                }}
                                style={{ width: '140px', padding: '0.45rem', textAlign: 'center', fontWeight: 900, fontSize: '1.15rem', color: '#92400e', backgroundColor: '#fef3c7', border: '2px solid #d97706', borderRadius: '8px' }}
                              />
                            </td>
                          </tr>
                          <tr style={{ backgroundColor: '#ffffff' }}>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>🍲 Total Self Food</td>
                            <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={isDietLocked}
                                value={directTotals.totalSelfFood === '' ? '' : directTotals.totalSelfFood}
                                onChange={(e) => handleDirectTotalChange('totalSelfFood', e.target.value)}
                                onBlur={() => {
                                  if (directTotals.totalSelfFood === '') {
                                    handleDirectTotalChange('totalSelfFood', 0);
                                  }
                                }}
                                style={{ width: '140px', padding: '0.45rem', textAlign: 'center', fontWeight: 900, fontSize: '1.15rem', color: '#334155', backgroundColor: '#f1f5f9', border: '2px solid #64748b', borderRadius: '8px' }}
                              />
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Window 3/7 Footer: BACK | SAVE | NEXT */}
                  <div
                    className="diet-step-footer"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '2px solid #cbd5e1',
                      padding: '1.1rem 2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    {renderPreviousButton()}
                    {renderMandatoryStepSaveButton(3)}
                    {renderLargeNextButton()}
                  </div>
                </div>
              )}

              {/* =====================================================================
                  WINDOW 4 / 7: VEGETABLE ITEMS (VEGETABLE NAMES IN TAMIL ONLY)
                  • Vegetable List Box shows ONLY Tamil Vegetable Names
                  • Saves Vegetable Name, Contractor Selection, Rate, and Quantity
              ===================================================================== */}
              {activeWorkflowStep === 4 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #7c3aed',
                    borderRadius: '18px',
                    boxShadow: '0 12px 28px rgba(124, 58, 237, 0.18)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #4c1d95 0%, #7c3aed 60%, #ede9fe 100%)',
                      padding: '0.9rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2.5px solid #c4b5fd',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          backgroundColor: '#6d28d9',
                          border: '2.5px solid #ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.35rem'
                        }}
                      >
                        🥗
                      </span>
                      <span
                        style={{
                          backgroundColor: '#2e1065',
                          color: '#ffffff',
                          padding: '0.32rem 1.15rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '1.15rem',
                          border: '2px solid #c4b5fd'
                        }}
                      >
                        STEP 4 / 7
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '1.35rem', color: '#ffffff' }}>
                        — VEGETABLE ITEMS (Select Daily Vegetable Type)
                      </span>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#2e1065',
                        color: '#ddd6fe',
                        padding: '0.32rem 0.95rem',
                        borderRadius: '999px',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        border: '1.5px solid #c4b5fd'
                      }}
                    >
                      Window 4 / 7 • Full Screen
                    </span>
                  </div>

                  {renderStepDimBanner(4)}

                  <div style={getDimmedBodyStyle(4, '1.65rem 2.25rem')}>
                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '2px solid #fcd34d',
                        borderRadius: '12px',
                        padding: '0.9rem 1.35rem',
                        marginBottom: '1.1rem'
                      }}
                    >
                      <div style={{ color: '#991b1b', fontWeight: 900, fontSize: '1.05rem', marginBottom: '0.2rem' }}>
                        Question :
                      </div>
                      <div style={{ color: '#0f172a', fontWeight: 900, fontSize: '1.25rem' }}>
                        Which vegetable item should be supplied today? (Select Vegetable, Contractor, Rate &amp; Quantity)
                      </div>
                    </div>

                    {/* Grid of 4 Saved Fields: 1. Vegetable List Box (Tamil Only), 2. Contractor Selection, 3. Rate (Rs/Kg), 4. Quantity (Kg) */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                        gap: '1rem',
                        marginBottom: '1.15rem'
                      }}
                    >
                      {/* 1. Vegetable Name List Box (TAMIL ONLY as required) */}
                      <div style={{ backgroundColor: '#f5f3ff', border: '2px solid #8b5cf6', borderRadius: '12px', padding: '0.9rem 1.1rem' }}>
                        <label style={{ display: 'block', fontWeight: 900, fontSize: '0.95rem', color: '#4c1d95', marginBottom: '0.45rem' }}>
                          1. Vegetable Name (Tamil Only) :
                        </label>
                        <select
                          disabled={isDietLocked}
                          value={selectedVegId}
                          onChange={(e) => {
                            const picked = uniqueDatabaseVegetables.find(v => v.id === e.target.value);
                            if (picked) {
                              const updatedSel = {
                                ...poriyalSelection,
                                vegId: picked.id,
                                id: picked.id,
                                vegName: picked.name,
                                name: picked.name,
                                vegNameEn: picked.nameEn,
                                nameEn: picked.nameEn,
                                rate: selectedVegRate,
                                contractorCode: selectedVegContractorCode,
                                contractorName: selectedVegContractorName
                              };
                              setPoriyalSelection(updatedSel);
                              saveStoredPoriyalSelection(selectedDate, updatedSel);
                            }
                          }}
                          title="Select Daily Vegetable Item (Tamil Only)"
                          style={{
                            width: '100%',
                            padding: '0.72rem 0.95rem',
                            fontSize: '1.18rem',
                            fontWeight: 900,
                            color: '#0f172a',
                            backgroundColor: '#ffffff',
                            border: '2.5px solid #7c3aed',
                            borderRadius: '10px',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {uniqueDatabaseVegetables.map((veg) => (
                            <option key={veg.id} value={veg.id}>
                              {veg.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 2. Contractor Selection */}
                      <div style={{ backgroundColor: '#eff6ff', border: '2px solid #3b82f6', borderRadius: '12px', padding: '0.9rem 1.1rem' }}>
                        <label style={{ display: 'block', fontWeight: 900, fontSize: '0.95rem', color: '#1e3a8a', marginBottom: '0.45rem' }}>
                          2. Contractor Selection :
                        </label>
                        <select
                          disabled={isDietLocked}
                          value={selectedVegContractorCode}
                          onChange={(e) => {
                            const nextCode = Number(e.target.value) === 1 ? 1 : 2;
                            const nextName = nextCode === 1 ? 'Srinivasan B' : 'Jamunali JM';
                            const updatedSel = {
                              ...poriyalSelection,
                              vegId: selectedVegObj.id,
                              id: selectedVegObj.id,
                              vegName: selectedVegTamilName,
                              name: selectedVegTamilName,
                              vegNameEn: selectedVegObj.nameEn,
                              nameEn: selectedVegObj.nameEn,
                              rate: selectedVegRate,
                              contractorCode: nextCode,
                              contractorName: nextName
                            };
                            setPoriyalSelection(updatedSel);
                            saveStoredPoriyalSelection(selectedDate, updatedSel);
                          }}
                          title="Select Vegetable Contractor"
                          style={{
                            width: '100%',
                            padding: '0.72rem 0.95rem',
                            fontSize: '1.08rem',
                            fontWeight: 900,
                            color: '#0f172a',
                            backgroundColor: '#ffffff',
                            border: '2.5px solid #2563eb',
                            borderRadius: '10px',
                            cursor: isDietLocked ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <option value={1}>Contractor 1 – Srinivasan B (Days 16–End)</option>
                          <option value={2}>Contractor 2 – Jamunali JM (Days 1–15)</option>
                        </select>
                      </div>

                      {/* 3. Approved Rate (Rs / Kg) & 4. Calculated Quantity (Kg) */}
                      <div style={{ backgroundColor: '#f0fdf4', border: '2px solid #22c55e', borderRadius: '12px', padding: '0.9rem 1.1rem', display: 'flex', gap: '0.75rem' }}>
                        <div style={{ flex: 1 }}>
                          <label style={{ display: 'block', fontWeight: 900, fontSize: '0.9rem', color: '#14532d', marginBottom: '0.45rem' }}>
                            3. Rate (₹ / Kg) :
                          </label>
                          <div
                            style={{
                              width: '100%',
                              padding: '0.5rem 0.85rem',
                              backgroundColor: '#ffffff',
                              border: '2px solid #16a34a',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.45rem',
                              boxSizing: 'border-box',
                              minHeight: '48px'
                            }}
                          >
                            <span style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', lineHeight: 1 }}>₹</span>
                            <input
                              type="number"
                              min="1"
                              step="0.5"
                              disabled={isDietLocked}
                              value={selectedVegRate}
                              onChange={(e) => {
                                const nextRate = Math.max(1, parseFloat(e.target.value) || 19);
                                const updatedSel = {
                                  ...poriyalSelection,
                                  vegId: selectedVegObj.id,
                                  id: selectedVegObj.id,
                                  vegName: selectedVegTamilName,
                                  name: selectedVegTamilName,
                                  contractorCode: selectedVegContractorCode,
                                  contractorName: selectedVegContractorName,
                                  rate: nextRate
                                };
                                setPoriyalSelection(updatedSel);
                                saveStoredPoriyalSelection(selectedDate, updatedSel);
                              }}
                              style={{
                                width: '75px',
                                border: 'none',
                                outline: 'none',
                                fontSize: '1.22rem',
                                fontWeight: 900,
                                color: '#14532d',
                                backgroundColor: 'transparent',
                                textAlign: 'center'
                              }}
                            />
                          </div>
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ display: 'block', fontWeight: 900, fontSize: '0.9rem', color: '#14532d', marginBottom: '0.45rem' }}>
                            4. Quantity (Kg) :
                          </label>
                          <div
                            style={{
                              width: '100%',
                              padding: '0.5rem 0.85rem',
                              backgroundColor: '#ffffff',
                              border: '2px solid #2563eb',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxSizing: 'border-box',
                              minHeight: '48px',
                              fontSize: '1.42rem',
                              fontWeight: 900,
                              color: '#0f172a',
                              letterSpacing: '0.3px'
                            }}
                          >
                            {poriyalSupply.totalQtyFormatted}Kg
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Clarification of Poriyal Vegetable Calculation & Contractor Mapping (Requirement 4) */}
                    <div
                      style={{
                        backgroundColor: '#fef9c3',
                        border: '2px solid #eab308',
                        borderRadius: '12px',
                        padding: '0.95rem 1.25rem'
                      }}
                    >
                      <div style={{ fontWeight: 900, fontSize: '1.02rem', color: '#854d0e', marginBottom: '6px' }}>
                        ✅ Poriyal Vegetable Calculation &amp; Contractor Schedule Mapping:
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.55 }}>
                        • <strong>Formula:</strong> Total Diet Patients ({manualTotalDiet}) × 0.100 Kg (100g per patient) = <strong>{poriyalSupply.totalQtyFormatted} Kg</strong> × ₹{selectedVegRate}/Kg = <strong>₹{poriyalSupply.totalAmountFormatted}</strong><br />
                        • <strong>Contractor Schedule:</strong> Days 1 to 15 of month ➔ <strong>Contractor 2 – Jamunali JM</strong> &nbsp;|&nbsp; Days 16 to End of month ({poriyalConfig.lastDayOfMonth}) ➔ <strong>Contractor 1 – Srinivasan B</strong><br />
                        • <strong>Current Saved Selection:</strong> <span style={{ color: '#4c1d95', fontWeight: 900 }}>{selectedVegTamilName}</span> • <strong>Contractor {selectedVegContractorCode} – {selectedVegContractorName}</strong> • Rate: <strong>₹{selectedVegRate}/Kg</strong> • Quantity: <strong>{poriyalSupply.totalQtyFormatted} Kg</strong>
                      </div>
                    </div>
                  </div>

                  <div
                    className="diet-step-footer"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '2px solid #cbd5e1',
                      padding: '1.1rem 2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    {renderPreviousButton()}
                    {renderMandatoryStepSaveButton(4)}
                    {renderLargeNextButton()}
                  </div>
                </div>
              )}

              {/* =====================================================================
                  WINDOW 5 / 7: CHILLI GRINDING & CALCULATION VERIFICATION
                  Set List Box: 0 Sets .. 5 Sets (1 Set = 22.063 Kg) + Live Totals
              ===================================================================== */}
              {activeWorkflowStep === 5 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #ea580c',
                    borderRadius: '18px',
                    boxShadow: '0 12px 28px rgba(234, 88, 12, 0.18)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #7f1d1d 0%, #b91c1c 45%, #fde2e4 100%)',
                      padding: '0.9rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2.5px solid #fca5a5',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          width: '46px',
                          height: '46px',
                          borderRadius: '50%',
                          backgroundColor: '#dc2626',
                          border: '2.5px solid #ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.5rem',
                          boxShadow: '0 3px 8px rgba(185,28,28,0.4)'
                        }}
                      >
                        🌶️
                      </span>
                      <span
                        style={{
                          backgroundColor: '#450a0a',
                          color: '#ffffff',
                          padding: '0.32rem 1.15rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '1.22rem',
                          border: '2.5px solid #4ade80',
                          boxShadow: '0 0 0 3px rgba(74, 222, 128, 0.25)'
                        }}
                      >
                        STEP 5 / 7
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '1.35rem', color: '#ffffff' }}>
                        — CHILLI GRINDING &amp; CALCULATION VERIFICATION
                      </span>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#450a0a',
                        color: '#fed7aa',
                        padding: '0.32rem 0.95rem',
                        borderRadius: '999px',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        border: '1.5px solid #fdba74'
                      }}
                    >
                      Window 5 / 7 • Full Screen
                    </span>
                  </div>

                  {renderStepDimBanner(5)}

                  <div style={getDimmedBodyStyle(5, '1.5rem 2rem')}>
                    {/* Live Totals + Chilli Grinding Calculation & Poriyal Verification Banner */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                        gap: '0.75rem',
                        marginBottom: '1.15rem',
                        padding: '0.85rem 1rem',
                        backgroundColor: '#f8fafc',
                        border: '2px solid #93c5fd',
                        borderRadius: '12px'
                      }}
                    >
                      <div style={{ backgroundColor: '#dbeafe', border: '1.5px solid #3b82f6', borderRadius: '10px', padding: '0.6rem 0.85rem' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e3a8a' }}>LIVE PATIENT TOTALS (STEP 3/7)</div>
                        <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#0f172a', marginTop: '3px' }}>
                          Total Diet Patients : <span style={{ color: '#1d4ed8', fontSize: '1.1rem' }}>{manualTotalDiet}</span>
                        </div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#334155', marginTop: '2px' }}>
                          Total Egg Count : <strong>{manualTotalEgg}</strong> &nbsp;|&nbsp; Self Food : <strong>{manualTotalSelfFood}</strong>
                        </div>
                      </div>

                      <div style={{ backgroundColor: '#fff1f2', border: '1.5px solid #f43f5e', borderRadius: '10px', padding: '0.6rem 0.85rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#9f1239' }}>🌶️ CHILLI GRINDING CALCULATION</span>
                          <select
                            disabled={isDietLocked}
                            value={chilliSetCount}
                            onChange={(e) => {
                              const setsVal = Math.max(0, parseInt(e.target.value, 10) || 0);
                              handleUpdateChilliSetCount(setsVal);
                              const totalKgVal = Number((setsVal * 22.063).toFixed(3));
                              setChilliKgInput(totalKgVal);
                              saveStoredChilliKg(selectedDate, totalKgVal);
                            }}
                            title="Adjust Chilli Grinding Sets"
                            style={{ padding: '2px 6px', borderRadius: '6px', border: '1.5px solid #e11d48', fontWeight: 900, fontSize: '0.8rem', backgroundColor: '#ffffff', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                          >
                            {[0, 1, 2, 3, 4, 5].map(s => (
                              <option key={s} value={s}>{s} {s === 1 ? 'Set' : 'Sets'}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#881337', marginTop: '3px' }}>
                          {chilliSetCount > 0
                            ? `${chilliSetCount} ${chilliSetCount === 1 ? 'Set' : 'Sets'} × 22.063 Kg = ${(chilliSetCount * 22.063).toFixed(3)} Kg`
                            : '0 Sets (0.000 Kg) — Select Set if required'}
                        </div>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#9f1239', marginTop: '2px' }}>
                          C1 (Srinivasan B): {(chilliSetCount * 20.063).toFixed(3)} Kg | C2 (Jamunali JM): {(chilliSetCount * 2.000).toFixed(3)} Kg
                        </div>
                      </div>

                      <div style={{ backgroundColor: '#f5f3ff', border: '1.5px solid #8b5cf6', borderRadius: '10px', padding: '0.6rem 0.85rem' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#5b21b6' }}>🥗 PORIYAL VEGETABLE CALCULATION (STEP 4/7)</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#2e1065', marginTop: '3px' }}>
                          {selectedVegTamilName} — {poriyalSupply.totalQtyFormatted} Kg (₹{poriyalSupply.totalAmountFormatted})
                        </div>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#4c1d95', marginTop: '2px' }}>
                          Contractor {selectedVegContractorCode}: {selectedVegContractorName} @ ₹{selectedVegRate}/Kg
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '2px solid #fde68a',
                        borderRadius: '14px',
                        padding: '0.85rem 1.5rem',
                        marginBottom: '1rem',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ color: '#991b1b', fontWeight: 900, fontSize: '1.25rem' }}>
                        Question :{' '}
                      </span>
                      <span style={{ color: '#0f172a', fontWeight: 900, fontSize: '1.32rem' }}>
                        Is Chilli Grinding required today?
                      </span>
                    </div>

                    <div style={{ color: '#1e3a8a', fontWeight: 900, fontSize: '1.1rem', marginBottom: '0.95rem', textAlign: 'center' }}>
                      Answer : Please select Yes (1 to 5 Sets) or No (0 Sets) below and click SAVE.
                    </div>

                    {/* Yes / No Radio Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                      <label
                        onClick={() => {
                          if (!isDietLocked) {
                            const nextSets = chilliSetCount > 0 ? chilliSetCount : 1;
                            handleUpdateChilliSetCount(nextSets);
                            const nextKg = Number((nextSets * 22.063).toFixed(3));
                            setChilliKgInput(nextKg);
                            saveStoredChilliKg(selectedDate, nextKg);
                          }
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.7rem 2rem',
                          borderRadius: '12px',
                          border: chilliSetCount > 0 ? '3px solid #16a34a' : '2px solid #cbd5e1',
                          background: chilliSetCount > 0
                            ? 'linear-gradient(180deg, #dcfce7 0%, #86efac 100%)'
                            : '#f8fafc',
                          cursor: isDietLocked ? 'not-allowed' : 'pointer',
                          fontWeight: 900,
                          fontSize: '1.2rem',
                          color: '#0f172a',
                          boxShadow: chilliSetCount > 0 ? '0 4px 10px rgba(22,163,74,0.22)' : 'none'
                        }}
                      >
                        <input
                          type="radio"
                          name="slide5_chilli_yesno"
                          checked={chilliSetCount > 0}
                          disabled={isDietLocked}
                          onChange={() => {
                            const nextSets = chilliSetCount > 0 ? chilliSetCount : 1;
                            handleUpdateChilliSetCount(nextSets);
                            const nextKg = Number((nextSets * 22.063).toFixed(3));
                            setChilliKgInput(nextKg);
                            saveStoredChilliKg(selectedDate, nextKg);
                          }}
                          style={{ width: '22px', height: '22px', accentColor: '#15803d' }}
                        />
                        <span>Yes (Chilli Grinding Required)</span>
                      </label>

                      <label
                        onClick={() => {
                          if (!isDietLocked) {
                            handleUpdateChilliSetCount(0);
                            setChilliKgInput(0);
                            saveStoredChilliKg(selectedDate, 0);
                          }
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.7rem 2rem',
                          borderRadius: '12px',
                          border: chilliSetCount === 0 ? '3px solid #64748b' : '2px solid #cbd5e1',
                          backgroundColor: chilliSetCount === 0 ? '#f1f5f9' : '#ffffff',
                          cursor: isDietLocked ? 'not-allowed' : 'pointer',
                          fontWeight: 900,
                          fontSize: '1.2rem',
                          color: '#0f172a'
                        }}
                      >
                        <input
                          type="radio"
                          name="slide5_chilli_yesno"
                          checked={chilliSetCount === 0}
                          disabled={isDietLocked}
                          onChange={() => {
                            handleUpdateChilliSetCount(0);
                            setChilliKgInput(0);
                            saveStoredChilliKg(selectedDate, 0);
                          }}
                          style={{ width: '22px', height: '22px', accentColor: '#475569' }}
                        />
                        <span>No (0 Sets)</span>
                      </label>
                    </div>

                    {/* Quantity List Box: 0 Sets .. 5 Sets (110.315 Kg) — Strictly synced with chilliSetCount */}
                    <div
                      style={{
                        border: '3px solid #dc2626',
                        borderRadius: '16px',
                        backgroundColor: '#fff5f5',
                        padding: '1.05rem 1.75rem',
                        maxWidth: '760px',
                        margin: '0 auto 1.05rem auto',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '1rem',
                        flexWrap: 'wrap',
                        boxShadow: '0 6px 16px rgba(220, 38, 38, 0.12)'
                      }}
                    >
                      <label
                        htmlFor="slide5-chilli-set-listbox"
                        style={{
                          color: '#991b1b',
                          fontWeight: 900,
                          fontSize: '1.3rem'
                        }}
                      >
                        Chilli Grinding Set Quantity :
                      </label>

                      <select
                        id="slide5-chilli-set-listbox"
                        disabled={isDietLocked}
                        value={chilliSetCount}
                        onChange={(e) => {
                          const setsVal = Math.max(0, parseInt(e.target.value, 10) || 0);
                          handleUpdateChilliSetCount(setsVal);
                          const totalKgVal = Number((setsVal * 22.063).toFixed(3));
                          setChilliKgInput(totalKgVal);
                          saveStoredChilliKg(selectedDate, totalKgVal);
                        }}
                        title="Select Chilli Grinding Set Quantity (1 Set = 22.063 Kg)"
                        style={{
                          minWidth: '320px',
                          padding: '0.65rem 1.15rem',
                          fontSize: '1.22rem',
                          fontWeight: 900,
                          color: '#0f172a',
                          backgroundColor: '#ffffff',
                          border: '3px solid #2563eb',
                          borderRadius: '10px',
                          cursor: isDietLocked ? 'not-allowed' : 'pointer',
                          boxShadow: '0 4px 10px rgba(37, 99, 235, 0.2)'
                        }}
                      >
                        {CHILLI_SET_LISTBOX_OPTIONS.map(opt => (
                          <option key={opt.sets} value={opt.sets} style={{ fontWeight: 800, fontSize: '1.12rem' }}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Multi-Supplier Split Info & 6 Ingredients Breakdown Button */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', maxWidth: '760px', margin: '0 auto' }}>
                      <div
                        style={{
                          fontSize: '0.95rem',
                          fontWeight: 900,
                          color: '#0f172a',
                          backgroundColor: '#fef9c3',
                          padding: '0.55rem 1rem',
                          borderRadius: '8px',
                          border: '1.5px solid #facc15',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          flexWrap: 'wrap'
                        }}
                      >
                        <span>ℹ️</span>
                        <span>1 Set = 22.063 Kg (C1 Srinivasan B: 20.063 Kg + C2 Jamunali JM: 2.000 Kg)</span>
                        <span style={{ color: '#1d4ed8' }}>
                          • Current: {chilliSetCount} {chilliSetCount === 1 ? 'Set' : 'Sets'} = {(chilliSetCount * 22.063).toFixed(3)} Kg
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowChilliBreakdownModal(true)}
                        title="Open 6 Ingredients Multi-Supplier Breakdown Report"
                        style={{
                          padding: '0.45rem 1rem',
                          borderRadius: '8px',
                          border: '1.5px solid #ea580c',
                          backgroundColor: '#fff7ed',
                          color: '#9a3412',
                          fontWeight: 800,
                          fontSize: '0.88rem',
                          cursor: 'pointer'
                        }}
                      >
                        📦 6 Ingredients Report
                      </button>
                    </div>
                  </div>

                  {/* Window 5/7 Footer: PREVIOUS | SAVE | NEXT */}
                  <div
                    className="diet-step-footer"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '2px solid #cbd5e1',
                      padding: '1.1rem 2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    {renderPreviousButton()}
                    {renderMandatoryStepSaveButton(5)}
                    {renderLargeNextButton()}
                  </div>
                </div>
              )}

              {/* =====================================================================
                  WINDOW 6 / 7: SUMMARY RECORD (SAVE & LOCK) + AUDIT LOG
              ===================================================================== */}
              {activeWorkflowStep === 6 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #db2777',
                    borderRadius: '18px',
                    boxShadow: '0 12px 28px rgba(219, 39, 119, 0.18)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #831843 0%, #db2777 55%, #fce7f3 100%)',
                      padding: '0.9rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2.5px solid #f9a8d4',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          backgroundColor: '#be185d',
                          border: '2.5px solid #ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.35rem'
                        }}
                      >
                        🔒
                      </span>
                      <span
                        style={{
                          backgroundColor: '#500724',
                          color: '#ffffff',
                          padding: '0.32rem 1.15rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '1.15rem',
                          border: '2px solid #f9a8d4'
                        }}
                      >
                        STEP 6 / 7
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '1.35rem', color: '#ffffff' }}>
                        — SUMMARY RECORD (Save &amp; Lock)
                      </span>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#500724',
                        color: '#fbcfe8',
                        padding: '0.32rem 0.95rem',
                        borderRadius: '999px',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        border: '1.5px solid #f9a8d4'
                      }}
                    >
                      Window 6 / 7 • Full Screen
                    </span>
                  </div>

                  {renderStepDimBanner(6)}

                  <div style={{ padding: '1.5rem 2rem' }}>
                    <div
                      style={{
                        backgroundColor: isDietLocked ? '#f0fdf4' : '#fffbeb',
                        border: isDietLocked ? '2.5px solid #22c55e' : '2.5px solid #f59e0b',
                        borderRadius: '14px',
                        padding: '1.15rem 1.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '1rem',
                        marginBottom: '1.25rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                        <span
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
                            backgroundColor: isDietLocked ? '#16a34a' : '#d97706',
                            color: '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.5rem',
                            fontWeight: 900,
                            flexShrink: 0
                          }}
                        >
                          {isDietLocked ? '🔒' : '✓'}
                        </span>
                        <div>
                          <div style={{ fontWeight: 900, fontSize: '1.22rem', color: isDietLocked ? '#14532d' : '#92400e' }}>
                            {isDietLocked
                              ? 'All Diet details have been verified and saved. Record has been LOCKED.'
                              : 'Verify the complete Summary Record below and click "SAVE & LOCK".'}
                          </div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#334155', marginTop: '4px' }}>
                            Batch No: {singleBatchNo} &nbsp;|&nbsp; Diet Date: {displayDateSlash} &nbsp;|&nbsp; Status: {isDietLocked ? 'LOCKED (Read-Only)' : 'Pending Lock'}
                          </div>
                        </div>
                      </div>

                      {isDietLocked && (
                        <button
                          type="button"
                          onClick={() => {
                            setOtpUnlockTarget('ALL');
                            setShowUnlockOtpModal(true);
                          }}
                          title="Unlock all ward diet records via Authorised Officer OTP"
                          style={{
                            padding: '0.55rem 1.25rem',
                            borderRadius: '8px',
                            border: '2px solid #ea580c',
                            backgroundColor: '#fff7ed',
                            color: '#9a3412',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            cursor: 'pointer'
                          }}
                        >
                          🔓 Authorised OTP Unlock
                        </button>
                      )}
                    </div>

                    {/* Complete Summary Verification Grid (Steps 1/7 to 5/7) — Dimmed after SAVE & LOCK */}
                    <div
                      style={{
                        ...getDimmedBodyStyle(6, '0'),
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                        gap: '0.85rem',
                        marginBottom: '1rem'
                      }}
                    >
                      <div style={{ border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '0.75rem 1rem', backgroundColor: '#f8fafc' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#64748b' }}>STEP 1/7 &amp; STEP 2/7 — DATE &amp; MODE</div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>Date: {displayDateSlash}</div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#1e40af', marginTop: '2px' }}>
                          Mode: {calculationMethod === 'WARD_AUTO' ? 'Ward-wise (Auto)' : (calculationMethod === 'DIRECT_TOTAL' ? 'Direct Manual Total' : 'Ward-wise (Manual)')}
                        </div>
                      </div>

                      <div style={{ border: '1.5px solid #93c5fd', borderRadius: '10px', padding: '0.75rem 1rem', backgroundColor: '#eff6ff' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#1e3a8a' }}>STEP 3/7 — PATIENT &amp; EGG TOTALS</div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>
                          Total Diet Patients: <span style={{ color: '#1d4ed8' }}>{manualTotalDiet}</span>
                        </div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#334155', marginTop: '2px' }}>
                          Egg Count: <strong>{manualTotalEgg}</strong> &nbsp;|&nbsp; Self Food: <strong>{manualTotalSelfFood}</strong>
                        </div>
                      </div>

                      <div style={{ border: '1.5px solid #c4b5fd', borderRadius: '10px', padding: '0.75rem 1rem', backgroundColor: '#f5f3ff' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#5b21b6' }}>STEP 4/7 — VEGETABLE (TAMIL)</div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: '#2e1065', marginTop: '4px' }}>
                          {selectedVegTamilName} ({poriyalSupply.totalQtyFormatted} Kg)
                        </div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#4c1d95', marginTop: '2px' }}>
                          Contractor {selectedVegContractorCode}: {selectedVegContractorName} @ ₹{selectedVegRate}/Kg
                        </div>
                      </div>

                      <div style={{ border: '1.5px solid #fda4af', borderRadius: '10px', padding: '0.75rem 1rem', backgroundColor: '#fff1f2' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#9f1239' }}>STEP 5/7 — CHILLI GRINDING</div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: '#881337', marginTop: '4px' }}>
                          {chilliSetCount > 0 ? `${chilliSetCount} ${chilliSetCount === 1 ? 'Set' : 'Sets'} (${(chilliSetCount * 22.063).toFixed(3)} Kg)` : '0 Sets (0.000 Kg)'}
                        </div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#9f1239', marginTop: '2px' }}>
                          C1: {(chilliSetCount * 20.063).toFixed(3)} Kg | C2: {(chilliSetCount * 2.000).toFixed(3)} Kg
                        </div>
                      </div>
                    </div>

                    {/* Unlock Audit Log (if any OTP Unlocks occurred on this date) */}
                    {unlockAuditLogs.length > 0 && (
                      <div style={{ border: '1.5px solid #fdba74', borderRadius: '10px', padding: '0.75rem 1rem', backgroundColor: '#fff7ed', marginTop: '0.75rem' }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#9a3412', marginBottom: '4px' }}>
                          🛡️ Authorised Officer Unlock Audit Log ({unlockAuditLogs.length}):
                        </div>
                        {unlockAuditLogs.slice(0, 3).map((log, i) => (
                          <div key={log.id || i} style={{ fontSize: '0.8rem', fontWeight: 700, color: '#7c2d12' }}>
                            • Unlocked at <strong>{log.unlockedAt}</strong> by <strong>{log.unlockedBy}</strong> (Target: {log.target})
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    className="diet-step-footer"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '2px solid #cbd5e1',
                      padding: '1.1rem 2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    {renderPreviousButton()}
                    {renderMandatoryStepSaveButton(6, 'SAVE & LOCK')}
                    {renderLargeNextButton()}
                  </div>
                </div>
              )}

              {/* =====================================================================
                  WINDOW 7 / 7: FINAL SAVE / REPORT GENERATION & EMAIL DISPATCH
                  Matches uploaded screenshot media_1794350054240_7a2d4bf7.jpg
              ===================================================================== */}
              {activeWorkflowStep === 7 && (
                <div
                  className="diet-step-screen-card"
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    backgroundColor: '#ffffff',
                    border: '3px solid #1d4ed8',
                    borderRadius: '18px',
                    boxShadow: '0 12px 28px rgba(29, 78, 216, 0.18)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #1e3a8a 0%, #1d4ed8 55%, #dbeafe 100%)',
                      padding: '0.85rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '2.5px solid #93c5fd',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '50%',
                          backgroundColor: '#1e40af',
                          border: '2.5px solid #ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.25rem'
                        }}
                      >
                        ✉️
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '1.25rem', color: '#ffffff' }}>
                        STEP 7 / 7 — FINAL SAVE / REPORT GENERATION (Send Diet Requirement Email)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEmailHistoryModal(true)}
                      title="View Email Dispatch History Log"
                      style={{
                        padding: '0.35rem 0.85rem',
                        borderRadius: '8px',
                        border: '1.5px solid #93c5fd',
                        backgroundColor: '#0f296b',
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      📋 Email History ({emailHistoryList.length})
                    </button>
                  </div>

                  {renderStepDimBanner(7)}

                  <div style={{ padding: '1.35rem 1.75rem' }}>
                    {/* Two Side-by-Side Verification Cards matching screenshot */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                        gap: '1rem',
                        marginBottom: '1.1rem'
                      }}
                    >
                      {/* Left Green Card: Diet Entry Completed Successfully! */}
                      <div
                        style={{
                          backgroundColor: '#f0fdf4',
                          border: '2px solid #4ade80',
                          borderRadius: '14px',
                          padding: '1rem 1.25rem',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.9rem'
                        }}
                      >
                        <span
                          style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '50%',
                            backgroundColor: '#16a34a',
                            color: '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.45rem',
                            fontWeight: 900,
                            flexShrink: 0
                          }}
                        >
                          ✓
                        </span>
                        <div style={{ lineHeight: 1.55 }}>
                          <div style={{ fontWeight: 900, fontSize: '1.15rem', color: '#14532d' }}>
                            Diet Entry Completed Successfully!
                          </div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
                            Batch No : <strong>{singleBatchNo}</strong> &nbsp;|&nbsp; Diet Date : <strong>{displayDateSlash}</strong>
                          </div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
                            Total Diet : <strong>{manualTotalDiet}</strong> &nbsp;|&nbsp; Egg Count : <strong>{manualTotalEgg}</strong> &nbsp;|&nbsp; Self Food : <strong>{manualTotalSelfFood}</strong>
                          </div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
                            Chilli Grinding : <strong>{chilliSetCount}</strong> ({(chilliSetCount * 22.063).toFixed(3)} Kg) &nbsp;|&nbsp; Vegetable : <strong>{selectedVegTamilName}</strong> ({poriyalSupply.totalQtyFormatted} Kg)
                          </div>
                        </div>
                      </div>

                      {/* Right Green Card: Calculation Verified */}
                      <div
                        style={{
                          backgroundColor: '#f0fdf4',
                          border: '2px solid #4ade80',
                          borderRadius: '14px',
                          padding: '1rem 1.25rem'
                        }}
                      >
                        <div style={{ fontWeight: 900, fontSize: '1.12rem', color: '#14532d', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>🧮</span>
                          <span>Calculation Verified</span>
                        </div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.6 }}>
                          <div><span style={{ color: '#16a34a' }}>✔</span> No Zero Value Items (0 quantity items are skipped).</div>
                          <div><span style={{ color: '#16a34a' }}>✔</span> Contractor Selection : <strong>Srinivasan B &amp; Jamunali JM</strong></div>
                          <div><span style={{ color: '#16a34a' }}>✔</span> Duplicate Date Check : <strong>Passed (Only One Entry Allowed).</strong></div>
                        </div>
                      </div>
                    </div>

                    {/* Email / Skip Option Selector */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        marginBottom: '0.9rem',
                        padding: '0.6rem 1rem',
                        backgroundColor: '#f8fafc',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 900, fontSize: '0.95rem', color: '#1e3a8a' }}>
                          Send Diet Requirement Email :
                        </span>
                        <label
                          onClick={() => handleEmailChoiceChange('YES')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.42rem 1rem',
                            borderRadius: '8px',
                            border: sendEmailChoice === 'YES' ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                            backgroundColor: sendEmailChoice === 'YES' ? '#dcfce7' : '#ffffff',
                            cursor: 'pointer',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            color: '#14532d'
                          }}
                        >
                          <input
                            type="radio"
                            name="slide7_email_choice"
                            checked={sendEmailChoice === 'YES'}
                            onChange={() => handleEmailChoiceChange('YES')}
                            style={{ width: '17px', height: '17px', accentColor: '#16a34a' }}
                          />
                          <span>Yes / Send Email</span>
                        </label>

                        <label
                          onClick={() => handleEmailChoiceChange('NO')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.42rem 1rem',
                            borderRadius: '8px',
                            border: sendEmailChoice === 'NO' ? '2px solid #64748b' : '1.5px solid #cbd5e1',
                            backgroundColor: sendEmailChoice === 'NO' ? '#e2e8f0' : '#ffffff',
                            cursor: 'pointer',
                            fontWeight: 900,
                            fontSize: '0.92rem',
                            color: '#334155'
                          }}
                        >
                          <input
                            type="radio"
                            name="slide7_email_choice"
                            checked={sendEmailChoice === 'NO'}
                            onChange={() => handleEmailChoiceChange('NO')}
                            style={{ width: '17px', height: '17px', accentColor: '#475569' }}
                          />
                          <span>No / Skip (Complete Without Email)</span>
                        </label>
                      </div>

                      <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                        Official Recipients: <span style={{ color: '#1d4ed8' }}>viruthachalamgh@gmail.com, rajaji.gh@gmail.com</span>
                      </div>
                    </div>

                    {/* Email / Report Generation Status Table (Immediate) matching screenshot */}
                    <div
                      style={{
                        border: '2px solid #1e3a8a',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        marginBottom: '1rem'
                      }}
                    >
                      <div
                        style={{
                          background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                          color: '#ffffff',
                          padding: '0.6rem 1.15rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.5rem'
                        }}
                      >
                        <div style={{ fontWeight: 900, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span>✉️</span>
                          <span>Email / Report Generation Status (Immediate)</span>
                        </div>
                        <span
                          style={{
                            backgroundColor: '#dcfce7',
                            color: '#14532d',
                            padding: '0.2rem 0.75rem',
                            borderRadius: '999px',
                            fontWeight: 900,
                            fontSize: '0.8rem',
                            border: '1.5px solid #86efac'
                          }}
                        >
                          ⚡ Calculation Completed : Instant
                        </span>
                      </div>

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.92rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                              <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center', width: '60px', borderRight: '1px solid #334155' }}>Sl.No</th>
                              <th style={{ padding: '0.55rem 0.85rem', textAlign: 'left', borderRight: '1px solid #334155' }}>Report Type / Description</th>
                              <th style={{ padding: '0.55rem 0.85rem', textAlign: 'left', borderRight: '1px solid #334155' }}>To (Email Address)</th>
                              <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center', width: '90px', borderRight: '1px solid #334155' }}>Items</th>
                              <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center', width: '130px', borderRight: '1px solid #334155' }}>Status</th>
                              <th style={{ padding: '0.55rem 0.85rem', textAlign: 'center', width: '185px' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportButtons.map((btn, idx) => {
                              const stObj = reportEmailStatuses[btn.key] || { status: 'Ready' };
                              const badge = getStatusBadgeStyle(stObj.status);
                              return (
                                <tr key={btn.key} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                                  <td style={{ padding: '0.6rem', textAlign: 'center', fontWeight: 900, color: '#0f172a', borderRight: '1px solid #e2e8f0' }}>
                                    {idx + 1}
                                  </td>
                                  <td style={{ padding: '0.6rem 0.85rem', borderRight: '1px solid #e2e8f0' }}>
                                    <div style={{ fontWeight: 900, color: '#0f172a' }}>{btn.icon} {btn.label}</div>
                                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>{btn.description}</div>
                                  </td>
                                  <td style={{ padding: '0.6rem 0.85rem', fontWeight: 800, color: '#1e293b', borderRight: '1px solid #e2e8f0' }}>
                                    {btn.subLabel}
                                  </td>
                                  <td style={{ padding: '0.6rem', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                                    <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', border: '1.5px solid #93c5fd', padding: '3px 12px', borderRadius: '8px', fontWeight: 900 }}>
                                      {btn.count}
                                    </span>
                                  </td>
                                  <td style={{ padding: '0.6rem', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                                    <span style={{ backgroundColor: badge.bg, color: badge.text, border: `1.5px solid ${badge.border}`, padding: '3px 10px', borderRadius: '999px', fontWeight: 900, fontSize: '0.82rem' }}>
                                      {badge.icon} {badge.label}
                                    </span>
                                  </td>
                                  <td style={{ padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                                    <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                                      <button
                                        type="button"
                                        onClick={() => handlePrintContractor(btn.key)}
                                        title={`View ${btn.label} Report`}
                                        style={{
                                          padding: '0.35rem 0.75rem',
                                          borderRadius: '999px',
                                          border: '1.5px solid #2563eb',
                                          backgroundColor: '#eff6ff',
                                          color: '#1d4ed8',
                                          fontWeight: 900,
                                          fontSize: '0.8rem',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        👁️ View
                                      </button>
                                      {sendEmailChoice === 'YES' && (
                                        <button
                                          type="button"
                                          onClick={() => handleSendContractorEmails(btn.key)}
                                          title={`Send Email for ${btn.label}`}
                                          style={{
                                            padding: '0.35rem 0.75rem',
                                            borderRadius: '999px',
                                            border: '1.5px solid #059669',
                                            backgroundColor: '#ecfdf5',
                                            color: '#047857',
                                            fontWeight: 900,
                                            fontSize: '0.8rem',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          📧 Send
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Window 7/7 Footer matching screenshot: PREVIOUS | SAVE & LOCK (Final Save) | SEND EMAIL NOW | CLOSE */}
                  <div
                    className="diet-step-footer"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderTop: '2px solid #cbd5e1',
                      padding: '1rem 1.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.85rem'
                    }}
                  >
                    {renderPreviousButton()}

                    {renderMandatoryStepSaveButton(7, 'SAVE & LOCK (Final Save)')}

                    {sendEmailChoice === 'YES' && (
                      <button
                        type="button"
                        onClick={() => handleSendContractorEmails('BOTH')}
                        disabled={isSendingEmail || isPreparingEmailPreview}
                        title="Send Diet Requirement Email Reports"
                        style={{
                          padding: '0.82rem 1.8rem',
                          borderRadius: '14px',
                          border: '2.5px solid #2563eb',
                          background: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
                          color: '#1e3a8a',
                          fontWeight: 900,
                          fontSize: '1.08rem',
                          cursor: (isSendingEmail || isPreparingEmailPreview) ? 'wait' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.55rem',
                          boxShadow: '0 4px 10px rgba(37, 99, 235, 0.2)'
                        }}
                      >
                        <span>✉️</span>
                        <span>SEND EMAIL NOW (All Reports)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (onReturnToMainMenu) {
                          onReturnToMainMenu();
                        } else {
                          setActiveWorkflowStep(1);
                        }
                      }}
                      title="Close Final Step and return to Main Menu"
                      style={{
                        padding: '0.85rem 2.1rem',
                        borderRadius: '14px',
                        border: '2.5px solid #0f172a',
                        background: 'linear-gradient(180deg, #1e3a8a 0%, #0f172a 100%)',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '1.15rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}
                    >
                      <span>✔</span>
                      <span>CLOSE</span>
                    </button>
                  </div>
                </div>
              )}
              </>
              )}

            </div>
          </div>
        );
      })()}

      {/* =========================================================================================
          PRINTABLE A4 / LETTER DIET REPORT AREA (FONT SIZE 16PT HEADING, ZERO-VALUE ROWS HIDDEN)
      ========================================================================================= */}
      <div className="printable-diet-area">
        <div style={{ position: 'relative', backgroundColor: '#0f3b8c', color: 'white', padding: '1.25rem', borderRadius: '8px 8px 0 0', textAlign: 'center', border: '1.5px solid #0f3b8c' }}>
          <h2 style={{ color: '#ffffff', fontSize: '16pt', margin: '0 0 0.25rem 0', fontWeight: 'bold', letterSpacing: '0.5px' }}>
            GOVERNMENT HOSPITAL, VIRUDHACHALAM
          </h2>
          <div style={{ color: '#bae6fd', fontSize: '12pt', fontWeight: '800', marginBottom: '0.25rem' }}>
            CUDDALORE DISTRICT
          </div>
          <div style={{ color: '#fde047', fontSize: '12pt', fontWeight: '800', marginBottom: '0.45rem' }}>
            MANUAL DIET – DAILY FOOD ITEM REQUIREMENT REPORT
          </div>
          <div style={{ color: '#ffffff', display: 'flex', justifyContent: 'center', gap: '2rem', fontSize: '10.5pt', fontWeight: '700', flexWrap: 'wrap' }}>
            <span>Date: <strong>{selectedDate.split('-').reverse().join('/')}</strong></span>
            <span>Batch No: <strong>BTH/2026/00125</strong></span>
          </div>
          {/* Top Summary Banner */}
          <div style={{ marginTop: '0.75rem', padding: '0.5rem', backgroundColor: '#0a2a66', borderRadius: '6px', fontWeight: 'bold', fontSize: '1.02rem', letterSpacing: '0.4px', color: '#ffffff', display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span>TOTAL DIET: {manualTotalDiet}</span>
            <span>TOTAL EGGS: {manualTotalEgg}</span>
            <span>TOTAL SELF FOOD: {manualTotalSelfFood}</span>
            <span>CHILLI GRINDING: {chilliSetCount > 0 ? `${chilliSetCount} Set (${(chilliSetCount * 22.063).toFixed(3)} Kg)` : '0'}</span>
          </div>
        </div>

        {calculationMethod === 'DIRECT_TOTAL' ? (
          <div style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', backgroundColor: '#ffffff', padding: '1.25rem', borderRadius: '0 0 8px 8px' }}>
            <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '8px', padding: '0.65rem 1rem', marginBottom: '1rem', fontWeight: 800, color: '#14532d', fontSize: '0.92rem' }}>
              🧮 Note: Direct Manual Total Entry mode is selected, so the individual ward-wise table is hidden.
            </div>
            <table style={{ width: '100%', maxWidth: '680px', margin: '0 auto', borderCollapse: 'collapse', fontSize: '1rem', border: '2px solid #0f3b8c' }}>
              <thead>
                <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                  <th style={{ padding: '0.75rem 1rem', border: '1px solid #3b82f6', textAlign: 'left' }}>Particulars</th>
                  <th style={{ padding: '0.75rem 1rem', border: '1px solid #3b82f6', textAlign: 'center', width: '180px' }}>Count</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #cbd5e1' }}>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>👥 Total Diet Patients</td>
                  <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={isDietLocked}
                      value={directTotals.totalPatients}
                      onChange={(e) => handleDirectTotalChange('totalPatients', e.target.value)}
                      style={{ width: '120px', padding: '0.45rem', textAlign: 'center', fontWeight: 900, fontSize: '1.1rem', color: '#1e40af', backgroundColor: isDietLocked ? '#f1f5f9' : '#eff6ff', border: '2px solid #3b82f6', borderRadius: '6px' }}
                    />
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>🥚 Total Egg Count</td>
                  <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={isDietLocked}
                      value={directTotals.totalEgg}
                      onChange={(e) => handleDirectTotalChange('totalEgg', e.target.value)}
                      style={{ width: '120px', padding: '0.45rem', textAlign: 'center', fontWeight: 900, fontSize: '1.1rem', color: '#92400e', backgroundColor: isDietLocked ? '#f1f5f9' : '#fffbeb', border: '2px solid #f59e0b', borderRadius: '6px' }}
                    />
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>🍲 Total Self Food</td>
                  <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={isDietLocked}
                      value={directTotals.totalSelfFood}
                      onChange={(e) => handleDirectTotalChange('totalSelfFood', e.target.value)}
                      style={{ width: '120px', padding: '0.45rem', textAlign: 'center', fontWeight: 900, fontSize: '1.1rem', color: '#334155', backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff', border: '2px solid #94a3b8', borderRadius: '6px' }}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto', border: '1.5px solid #0f3b8c', borderTop: 'none', backgroundColor: 'white' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #0f3b8c' }}>
                    <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem 0.5rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold', width: '50px' }}>Sl.No</th>
                    <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold', minWidth: '190px' }}>Ward Name</th>
                    <th className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.75rem 0.4rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold', width: '110px' }}>Save</th>
                    <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold', width: '120px' }}>Diet Count</th>
                    <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold', width: '120px' }}>Self Food Count</th>
                    <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold', width: '135px' }}>Egg Required Count</th>
                    <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>Remarks</th>
                    <th className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold', width: '60px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(calculationMethod === 'WARD_AUTO' ? autoDietRows : manualRows).map((row, idx) => {
                    const rowLocked = isDietLocked || calculationMethod === 'WARD_AUTO';
                    const dVal = parseInt(row.dietCount, 10) || 0;
                    const sVal = parseInt(row.selfFoodCount, 10) || 0;
                    const eVal = parseInt(row.eggCount, 10) || 0;
                    const isZeroWardRow = dVal === 0 && sVal === 0 && eVal === 0;
                    return (
                      <tr
                        key={row.id || idx}
                        className={isZeroWardRow ? 'no-print' : ''}
                        style={{
                          borderBottom: '1px solid #cbd5e1',
                          backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                          transition: 'background-color 0.15s ease'
                        }}
                      >
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.5rem', textAlign: 'center', fontWeight: 'bold', color: '#334155' }}>
                          {idx + 1}
                        </td>

                        <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem 0.75rem' }}>
                          <select
                            disabled={rowLocked}
                            value={row.wardName}
                            onChange={(e) => handleCellChange(idx, 'wardName', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.45rem 0.5rem',
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                              fontWeight: 600,
                              fontSize: '0.92rem',
                              color: '#1e293b',
                              backgroundColor: '#ffffff',
                              cursor: 'pointer'
                            }}
                          >
                            {WARD_OPTIONS.map((w) => (
                              <option key={w} value={w}>{w}</option>
                            ))}
                            {!WARD_OPTIONS.includes(row.wardName) && (
                              <option value={row.wardName}>{row.wardName}</option>
                            )}
                          </select>
                        </td>

                        <td className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.45rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              disabled={rowLocked}
                              onClick={() => handleSaveWardRow(idx)}
                              style={{
                                padding: '0.35rem 0.75rem',
                                borderRadius: '6px',
                                border: '1.5px solid #ef4444',
                                backgroundColor: '#ffffff',
                                color: '#dc2626',
                                fontWeight: 800,
                                fontSize: '0.825rem',
                                cursor: rowLocked ? 'not-allowed' : 'pointer',
                                opacity: rowLocked ? 0.5 : 1,
                                boxShadow: '0 1px 2px rgba(239,68,68,0.15)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}
                              title="Save this ward row to the SQL database for the selected date"
                            >
                              💾 SAVE
                            </button>
                          </div>
                        </td>

                        <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                          <input
                            type="number"
                            min="0"
                            disabled={rowLocked}
                            value={row.dietCount === '' ? '' : row.dietCount}
                            onChange={(e) => handleCellChange(idx, 'dietCount', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.45rem',
                              borderRadius: '4px',
                              border: rowLocked ? '1px solid #cbd5e1' : '1.5px solid #94a3b8',
                              textAlign: 'center',
                              fontWeight: 700,
                              fontSize: '1rem',
                              color: rowLocked ? '#475569' : '#1e40af',
                              backgroundColor: rowLocked ? '#f1f5f9' : '#eff6ff',
                              cursor: rowLocked ? 'not-allowed' : 'text'
                            }}
                          />
                        </td>

                        <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                          <input
                            type="number"
                            min="0"
                            disabled={rowLocked}
                            value={row.selfFoodCount === '' ? '' : row.selfFoodCount}
                            onChange={(e) => handleCellChange(idx, 'selfFoodCount', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.45rem',
                              borderRadius: '4px',
                              border: rowLocked ? '1px solid #cbd5e1' : '1.5px solid #94a3b8',
                              textAlign: 'center',
                              fontWeight: 600,
                              fontSize: '1rem',
                              color: '#475569',
                              backgroundColor: rowLocked ? '#f1f5f9' : '#ffffff',
                              cursor: rowLocked ? 'not-allowed' : 'text'
                            }}
                          />
                        </td>

                        <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                          <input
                            type="number"
                            min="0"
                            disabled={rowLocked}
                            value={row.eggCount === '' ? '' : row.eggCount}
                            onChange={(e) => handleCellChange(idx, 'eggCount', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.45rem',
                              borderRadius: '4px',
                              border: rowLocked ? '1px solid #cbd5e1' : '1.5px solid #94a3b8',
                              textAlign: 'center',
                              fontWeight: 700,
                              fontSize: '1rem',
                              color: rowLocked ? '#64748b' : '#b45309',
                              backgroundColor: rowLocked ? '#f1f5f9' : '#fffbeb',
                              cursor: rowLocked ? 'not-allowed' : 'text'
                            }}
                          />
                        </td>

                        <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                          <input
                            type="text"
                            disabled={rowLocked}
                            value={row.remarks || ''}
                            onChange={(e) => handleCellChange(idx, 'remarks', e.target.value)}
                            placeholder="Remarks..."
                            style={{
                              width: '100%',
                              padding: '0.45rem',
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.9rem',
                              color: rowLocked ? '#64748b' : '#334155',
                              backgroundColor: rowLocked ? '#f1f5f9' : '#ffffff',
                              cursor: rowLocked ? 'not-allowed' : 'text'
                            }}
                          />
                        </td>

                        <td className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(idx)}
                            disabled={rowLocked}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              cursor: rowLocked ? 'not-allowed' : 'pointer',
                              fontSize: '1.1rem',
                              color: rowLocked ? '#cbd5e1' : '#ef4444',
                              padding: '4px',
                              opacity: rowLocked ? 0.4 : 1
                            }}
                            title={rowLocked ? 'Row is locked' : 'Delete Ward Row'}
                          >
                            🗑️
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: '#eff6ff', fontWeight: 'bold', borderTop: '2.5px solid #0f3b8c', fontSize: '1.05rem' }}>
                    <td colSpan="3" style={{ border: '1px solid #cbd5e1', padding: '0.85rem 1rem', textAlign: 'right', color: '#0f3b8c' }}>
                      TOTAL:
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.85rem', textAlign: 'center', color: '#1d4ed8', fontSize: '1.15rem' }}>
                      {manualTotalDiet}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.85rem', textAlign: 'center', color: '#475569', fontSize: '1.15rem' }}>
                      {manualTotalSelfFood}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.85rem', textAlign: 'center', color: '#b45309', fontSize: '1.15rem' }}>
                      {manualTotalEgg}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.85rem', color: '#64748b', fontSize: '0.85rem' }}>
                      (Non-zero rows printed)
                    </td>
                    <td className="no-print" style={{ border: '1px solid #cbd5e1' }}></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1rem', backgroundColor: '#f8fafc', border: '1.5px solid #0f3b8c', borderTop: 'none', borderRadius: '0 0 8px 8px', flexWrap: 'wrap', gap: '0.65rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={isDietLocked || calculationMethod === 'WARD_AUTO'}
                  onClick={handleAddRow}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: (isDietLocked || calculationMethod === 'WARD_AUTO') ? '#94a3b8' : '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.52rem 1rem',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    cursor: (isDietLocked || calculationMethod === 'WARD_AUTO') ? 'not-allowed' : 'pointer',
                    boxShadow: '0 1px 3px rgba(37,99,235,0.2)'
                  }}
                >
                  ➕ Add Ward Row
                </button>

                <button
                  type="button"
                  onClick={handleSaveAllWards}
                  disabled={isSaving || isDietLocked}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#ffffff',
                    color: '#dc2626',
                    border: '2px solid #ef4444',
                    borderRadius: '8px',
                    padding: '0.48rem 1.15rem',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    cursor: (isSaving || isDietLocked) ? 'not-allowed' : 'pointer',
                    opacity: isDietLocked ? 0.5 : 1,
                    boxShadow: '0 1px 3px rgba(239,68,68,0.2)',
                    transition: 'all 0.15s ease'
                  }}
                  title="Save all ward entries for the selected date to the SQL database"
                >
                  💾 Save All
                </button>

                {calculationMethod === 'WARD_MANUAL' && (
                  <button
                    type="button"
                    disabled={isDietLocked}
                    onClick={handleClearAllManualWards}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#fef2f2',
                      color: '#b91c1c',
                      border: '2px solid #dc2626',
                      borderRadius: '8px',
                      padding: '0.48rem 1.1rem',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      cursor: isDietLocked ? 'not-allowed' : 'pointer',
                      opacity: isDietLocked ? 0.5 : 1
                    }}
                    title="Clear all manual ward counts to 0"
                  >
                    🧹 Clear All
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  disabled={isDietLocked}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: '#ffffff',
                    color: isDietLocked ? '#94a3b8' : '#64748b',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    padding: '0.5rem 0.85rem',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: isDietLocked ? 'not-allowed' : 'pointer'
                  }}
                  title="Sync 14 wards from Active Patients table"
                >
                  ↺ Sync 14 Wards (Active Patients)
                </button>
              </div>
            </div>
          </>
        )}

        {/* Official 3-Designation Signature Block in Red with Dedicated Signing Space */}
        <div style={{ marginTop: '2.5rem', marginBottom: '1.5rem', padding: '0 1rem', pageBreakInside: 'avoid' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.5rem' }}>
            <div style={{ textAlign: 'center', width: '22%' }}>
              <div style={{ borderBottom: '1.5px dotted #dc2626', height: '42px', marginBottom: '6px' }}></div>
            </div>
            <div style={{ textAlign: 'center', width: '22%' }}>
              <div style={{ borderBottom: '1.5px dotted #dc2626', height: '42px', marginBottom: '6px' }}></div>
            </div>
            <div style={{ textAlign: 'center', width: '38%' }}>
              <div style={{ borderBottom: '1.5px dotted #dc2626', height: '42px', marginBottom: '6px' }}></div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: '#dc2626',
              fontWeight: 800,
              fontSize: '1.15rem',
              letterSpacing: '1px'
            }}
          >
            <div style={{ textAlign: 'center', width: '22%' }}>RC</div>
            <div style={{ textAlign: 'center', width: '22%' }}>OS</div>
            <div style={{ textAlign: 'center', width: '38%' }}>JAO &nbsp;&nbsp;&nbsp;&nbsp; (or) &nbsp;&nbsp;&nbsp;&nbsp; CMO</div>
          </div>
        </div>
      </div>

      {/* Contractor A4 Print Modal */}
      {activeContractorModal && (() => {
        const renderContractorTableHalf = (rows, offsetIndex) => {
          return (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt', tableLayout: 'fixed' }}>
              <thead>
                <tr style={{ background: 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)', borderBottom: '1.5px solid #0284c7', height: '26px' }}>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '38px', textAlign: 'center', padding: '2px', fontWeight: 'bold', fontSize: '9pt', color: '#ffffff' }}>Sl.No</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', textAlign: 'left', padding: '2px 6px', fontWeight: 'bold', fontSize: '9pt', color: '#ffffff' }}>பொருள்</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '38px', textAlign: 'center', padding: '2px', fontWeight: 'bold', fontSize: '9pt', color: '#ffffff' }}>Unit</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '58px', textAlign: 'right', padding: '2px 4px', fontWeight: 'bold', fontSize: '9pt', color: '#ffffff' }}>Rq. Qty</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '52px', textAlign: 'center', padding: '2px', fontWeight: 'bold', fontSize: '9pt', color: '#ffffff' }}>Wast. Qty</th>
                  <th style={{ width: '58px', textAlign: 'right', padding: '2px 4px', fontWeight: 'bold', fontSize: '9pt', color: '#ffffff' }}>To. Rq. Qty</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rIdx) => {
                  if (!row) {
                    return (
                      <tr key={`pad-${offsetIndex}-${rIdx}`} style={{ height: '22px', borderBottom: rIdx === rows.length - 1 ? 'none' : '1px solid #e0f2fe' }}>
                        <td style={{ borderRight: '1px solid #e0f2fe', padding: '2px', textAlign: 'center' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #e0f2fe', padding: '2px 6px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #e0f2fe', padding: '2px', textAlign: 'center' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #e0f2fe', padding: '2px 4px' }}>&nbsp;</td>
                        <td style={{ borderRight: '1px solid #e0f2fe', padding: '2px', textAlign: 'center' }}>&nbsp;</td>
                        <td style={{ padding: '2px 4px' }}>&nbsp;</td>
                      </tr>
                    );
                  }

                  const prevRow = rIdx > 0 ? rows[rIdx - 1] : null;
                  const isUnitTransition = prevRow && prevRow.unit && row.unit && getUnitRank(prevRow.unit, prevRow) !== getUnitRank(row.unit, row);
                  const isChilliItem = !!row.isChilliGrinding || (row.itemName && row.itemName.includes('அறவை'));
                  const isBanana = isBananaDietItem(row);

                  const slNo = offsetIndex + rIdx + 1;
                  const tamilName = cleanTamilName(row.itemName);
                  const unitDisplay = formatUnitDisplay(row.unit, row);
                  const reqQty = isBanana ? formatQty(calculateBananaRequiredKg(totalDietPatientsCount)) : formatQty(row.requiredFormatted);
                  const wastQty = row.wastageFormatted && parseFloat(row.wastageFormatted) > 0 ? formatQty(row.wastageFormatted) : '—';
                  const toReqQty = isBanana ? formatQty(calculateBananaRequiredKg(totalDietPatientsCount)) : formatQty(row.supplyFormatted);

                  return (
                    <tr
                      key={row.itemId || `${offsetIndex}-${rIdx}`}
                      style={{
                        height: '22px',
                        borderBottom: rIdx === rows.length - 1 ? 'none' : '1px solid #bae6fd',
                        borderTop: isUnitTransition ? '2px dashed #0284c7' : undefined,
                        backgroundColor: isChilliItem ? '#ffe4e6' : '#ffffff'
                      }}
                    >
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'center', padding: '2px', fontWeight: isChilliItem ? '800' : '600', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {slNo}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'left', padding: '2px 6px', fontWeight: isChilliItem ? '800' : '700', color: isChilliItem ? '#dc2626' : '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={tamilName}>
                        {tamilName}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'center', padding: '2px', fontWeight: isChilliItem ? '800' : '600', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {unitDisplay}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'right', padding: '2px 5px', fontWeight: isChilliItem ? '800' : '600', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {reqQty}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'center', padding: '2px', color: isChilliItem ? '#dc2626' : (wastQty !== '—' ? '#d97706' : '#64748b'), fontWeight: isChilliItem || wastQty !== '—' ? '800' : 'normal' }}>
                        {wastQty}
                      </td>
                      <td style={{ textAlign: 'right', padding: '2px 5px', fontWeight: '900', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {toReqQty}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          );
        };

        const renderContractorSection = (cCode, customTitle = null) => {
          const cObj = contractorsList.find(c => String(c.code) === String(cCode)) || {
            code: cCode,
            name: String(cCode) === '1' ? 'Srinivasan B' : (String(cCode) === '2' ? 'Jamunali JM' : `Contractor ${cCode}`)
          };
          const displayName = customTitle || cObj.name || (String(cCode) === '1' ? 'Srinivasan B' : (String(cCode) === '2' ? 'Jamunali JM' : `Contractor ${cCode}`));

          const rawItems = calculatedItems.filter(item => {
            const cid = (item.contractorId === 2 || String(item.contractorId) === '2') ? 2 : 1;
            return String(cid) === String(cCode) && isPositiveDietItem(item);
          });
          const items = [...rawItems].sort((a, b) => {
            const rankA = getUnitRank(a.unit, a);
            const rankB = getUnitRank(b.unit, b);
            if (rankA !== rankB) return rankA - rankB;
            return (a.serialNo || a.itemId || 0) - (b.serialNo || b.itemId || 0);
          });

          const leftItems = items.slice(0, 10);
          const rightItems = items.slice(10, 20);

          const paddedLeft = [...leftItems];
          while (paddedLeft.length < 10) paddedLeft.push(null);

          const paddedRight = [...rightItems];
          while (paddedRight.length < 10) paddedRight.push(null);

          return (
            <div
              key={`contractor-block-${cCode}`}
              style={{
                marginBottom: '6px',
                pageBreakInside: 'avoid',
                border: '2px solid #0284c7',
                borderRadius: '14px',
                overflow: 'hidden',
                backgroundColor: '#ffffff',
                boxShadow: '0 4px 14px rgba(2, 132, 199, 0.12)'
              }}
            >
              {/* Royal Blue Header Banner matching Image 1 */}
              <div
                style={{
                  background: 'linear-gradient(90deg, #0a2a66 0%, #0f3b8c 50%, #1d4ed8 100%)',
                  padding: '6px 14px 8px 14px',
                  textAlign: 'center',
                  borderBottom: '2.5px solid #facc15',
                  position: 'relative'
                }}
              >
                <div style={{ fontSize: '1.22rem', fontWeight: '900', color: '#ffffff', lineHeight: 1.15 }}>
                  அரசு மருத்துவமனை, விருத்தாசலம்
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#fde047', lineHeight: 1.15, marginTop: '1px' }}>
                  கடலூர் மாவட்டம்
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    marginTop: '4px',
                    background: 'linear-gradient(90deg, #6b21a8 0%, #9333ea 50%, #6b21a8 100%)',
                    color: '#ffffff',
                    padding: '2px 18px',
                    borderRadius: '999px',
                    border: '1.5px solid #facc15',
                    fontWeight: '900',
                    fontSize: '0.88rem',
                    letterSpacing: '0.8px',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
                  }}
                >
                  CONTRACTOR-WISE DIET REQUIREMENT
                </div>
              </div>

              {/* Date Pill & Patient/Egg Summary Pill Row matching Image 1 */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '5px 10px',
                  gap: '8px',
                  backgroundColor: '#f8fafc',
                  flexWrap: 'wrap'
                }}
              >
                <div
                  style={{
                    backgroundColor: '#e0f2fe',
                    border: '1.5px solid #0284c7',
                    borderRadius: '10px',
                    padding: '4px 12px',
                    fontWeight: '900',
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span>📅</span>
                  <span>தேதி : <strong>{formattedSelectedDate}</strong></span>
                </div>

                <div
                  style={{
                    background: 'linear-gradient(90deg, #fef9c3 0%, #fde68a 100%)',
                    border: '1.5px solid #d97706',
                    borderRadius: '10px',
                    padding: '4px 14px',
                    fontWeight: '900',
                    fontSize: '0.84rem',
                    color: '#0f172a',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <span>🍴 மொத்த உணவு உண்ணும் நோயாளிகள் : <strong>{totalDietPatientsCount}</strong></span>
                  <span style={{ color: '#b45309' }}>|</span>
                  <span>மொத்த முட்டை எண்ணிக்கைகள் : <strong>{totalEggPatientsCount}</strong></span>
                </div>
              </div>

              {/* Green Contractor Ribbon matching Image 1 */}
              <div
                style={{
                  background: 'linear-gradient(90deg, #14532d 0%, #16a34a 70%, #86efac 100%)',
                  borderTop: '1.5px solid #15803d',
                  borderBottom: '1.5px solid #15803d',
                  padding: '4px 12px',
                  fontWeight: '900',
                  fontSize: '0.94rem',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>🤝</span>
                <span>Contractor No.: {cCode} ({displayName})</span>
              </div>

              {/* 2-Column Table Container */}
              <div style={{ display: 'flex', width: '100%', borderBottom: '1.5px solid #0284c7', boxSizing: 'border-box' }}>
                {/* Left Column (Sl.No 1-10) */}
                <div style={{ width: '50%', borderRight: '1.5px solid #0284c7' }}>
                  {renderContractorTableHalf(paddedLeft, 0)}
                </div>
                {/* Right Column (Sl.No 11-20) */}
                <div style={{ width: '50%' }}>
                  {renderContractorTableHalf(paddedRight, 10)}
                </div>
              </div>

              {/* Bottom Summary & Signature Area matching Image 1 */}
              <div style={{ display: 'flex', width: '100%', padding: '6px 10px', gap: '10px', backgroundColor: '#f8fafc', boxSizing: 'border-box', alignItems: 'stretch' }}>
                {/* Left Half: Green Total Items Box */}
                <div
                  style={{
                    width: '44%',
                    background: 'linear-gradient(90deg, #f0fdf4 0%, #dcfce7 100%)',
                    border: '1.5px solid #16a34a',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '6px 14px',
                    gap: '8px'
                  }}
                >
                  <span style={{ fontSize: '1.25rem' }}>🧺</span>
                  <span style={{ fontWeight: '900', fontSize: '1.05rem', color: '#0f172a' }}>
                    Total Items : <span style={{ color: '#4c1d95', fontSize: '1.2rem' }}>{items.length}</span>
                  </span>
                </div>

                {/* Right Half: Purple-bordered Signature Box */}
                <div
                  style={{
                    width: '56%',
                    backgroundColor: '#faf5ff',
                    border: '1.5px solid #9333ea',
                    borderRadius: '10px',
                    padding: '6px 14px 4px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end'
                  }}
                >
                  <div style={{ height: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: '2px' }}>
                    <div style={{ width: '24%', borderBottom: '1.2px dotted #64748b' }}></div>
                    <div style={{ width: '24%', borderBottom: '1.2px dotted #64748b' }}></div>
                    <div style={{ width: '40%', borderBottom: '1.2px dotted #64748b' }}></div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#dc2626', fontWeight: '900', fontSize: '9pt', letterSpacing: '0.5px', marginTop: '2px' }}>
                    <span style={{ width: '24%', textAlign: 'center' }}>RC</span>
                    <span style={{ width: '24%', textAlign: 'center' }}>OS</span>
                    <span style={{ width: '40%', textAlign: 'center' }}>JAO &nbsp; (or) &nbsp; CMO</span>
                  </div>
                </div>
              </div>
            </div>
          );
        };

        const c1Obj = contractorsList.find(c => c.code === 1) || { code: 1, name: 'Srinivasan B' };
        const c2Obj = contractorsList.find(c => c.code === 2) || { code: 2, name: 'Jamunali JM' };
        const activeMeta = getReportEmailMeta(contractorModalTab);
        const activeStatusInfo = reportEmailStatuses[contractorModalTab] || { status: 'Ready to Send' };

        const switchReportTab = (nextTab) => {
          const tab = String(nextTab || 'BOTH').toUpperCase();
          setContractorModalTab(tab);
          const curSt = reportEmailStatuses[tab]?.status || 'Pending';
          if (curSt === 'Pending') {
            const meta = getReportEmailMeta(tab);
            updateReportEmailStatus(tab, {
              status: 'Ready to Send',
              reportName: meta.reportName
            });
          }
        };

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '0.5rem' }}>
            <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '1050px', width: '100%', maxHeight: '96vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
              
              {/* Modal Toolbar (No-Print) */}
              <div className="no-print" style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: '12px 12px 0 0', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a', fontWeight: 'bold' }}>
                      CONTRACTOR-WISE DIET REQUIREMENT
                    </h3>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '12px',
                        backgroundColor: activeStatusInfo.status === 'Sent Successfully' ? '#dcfce7' : (activeStatusInfo.status === 'Failed' ? '#fee2e2' : '#dbeafe'),
                        color: activeStatusInfo.status === 'Sent Successfully' ? '#166534' : (activeStatusInfo.status === 'Failed' ? '#991b1b' : '#1e40af'),
                        border: `1px solid ${activeStatusInfo.status === 'Sent Successfully' ? '#86efac' : (activeStatusInfo.status === 'Failed' ? '#fca5a5' : '#93c5fd')}`
                      }}
                    >
                      Status: {activeStatusInfo.status || 'Ready to Send'}
                      {activeStatusInfo.sentTime ? ` (${activeStatusInfo.sentTime})` : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
                    Report: <strong style={{ color: '#0f3b8c' }}>{activeMeta.reportName}</strong> | Date: <strong>{formattedSelectedDate}</strong> | Total Diet: <strong>{totalDietPatientsCount}</strong> | Egg Count: <strong>{totalEggPatientsCount}</strong>
                  </div>
                  
                  {/* View Mode Tabs (4 Report Buttons) */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => switchReportTab('BOTH')}
                      style={{
                        padding: '0.3rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.82rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        border: '1.5px solid #0284c7',
                        backgroundColor: contractorModalTab === 'BOTH' ? '#0284c7' : '#ffffff',
                        color: contractorModalTab === 'BOTH' ? '#ffffff' : '#0369a1'
                      }}
                    >
                      📑 2-in-1 Both (Contractor 1 & 2) {reportEmailStatuses['BOTH']?.status === 'Sent Successfully' ? '✅' : ''}
                    </button>
                    {[
                      { code: 1, name: c1Obj.name || 'Srinivasan B' },
                      { code: 2, name: c2Obj.name || 'Jamunali JM' }
                    ].map((c) => {
                      const isAct = String(contractorModalTab) === String(c.code);
                      const cCount = calculatedItems.filter(item => {
                        const cid = (item.contractorId === 2 || String(item.contractorId) === '2') ? 2 : 1;
                        return cid === c.code && isPositiveDietItem(item);
                      }).length;
                      const isSent = reportEmailStatuses[String(c.code)]?.status === 'Sent Successfully';
                      return (
                        <button
                          type="button"
                          key={c.code}
                          onClick={() => switchReportTab(String(c.code))}
                          style={{
                            padding: '0.3rem 0.75rem',
                            borderRadius: '6px',
                            fontSize: '0.82rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            border: isAct ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                            backgroundColor: isAct ? '#2563eb' : '#ffffff',
                            color: isAct ? '#ffffff' : '#1e293b'
                          }}
                        >
                          📄 Contractor {c.code} – {c.name} [{cCount}] {isSent ? '✅' : ''}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => switchReportTab('ALL')}
                      style={{
                        padding: '0.3rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.82rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        border: '1.5px solid #475569',
                        backgroundColor: contractorModalTab === 'ALL' ? '#475569' : '#ffffff',
                        color: contractorModalTab === 'ALL' ? '#ffffff' : '#334155'
                      }}
                    >
                      📑 All Items Combined {reportEmailStatuses['ALL']?.status === 'Sent Successfully' ? '✅' : ''}
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button 
                    type="button"
                    onClick={handleExportPdf}
                    disabled={isGeneratingPdf}
                    style={{
                      backgroundColor: '#ffffff',
                      color: '#dc2626',
                      border: '2px solid #dc2626',
                      borderRadius: '6px',
                      padding: '0.45rem 0.9rem',
                      fontWeight: '800',
                      fontSize: '0.9rem',
                      cursor: isGeneratingPdf ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      boxShadow: '0 1px 3px rgba(220, 38, 38, 0.15)',
                      transition: 'all 0.2s ease',
                      opacity: isGeneratingPdf ? 0.7 : 1
                    }}
                    title="Download PDF file for this report (Full Tamil font with exact layout)"
                  >
                    {isGeneratingPdf ? '⏳ PDF...' : 'PDF'}
                  </button>

                  <button 
                    type="button"
                    onClick={handleExportExcel}
                    style={{
                      backgroundColor: '#ffffff',
                      color: '#dc2626',
                      border: '2px solid #dc2626',
                      borderRadius: '6px',
                      padding: '0.45rem 0.9rem',
                      fontWeight: '800',
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      boxShadow: '0 1px 3px rgba(220, 38, 38, 0.15)',
                      transition: 'all 0.2s ease'
                    }}
                    title="Download Excel file (.xlsx)"
                  >
                    EXCEL
                  </button>

                  <button 
                    type="button"
                    onClick={() => handleSendContractorEmails(contractorModalTab)}
                    disabled={isSendingEmail || isPreparingEmailPreview}
                    style={{
                      backgroundColor: (isSendingEmail || isPreparingEmailPreview) ? '#94a3b8' : '#047857',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0.5rem 1.15rem',
                      fontWeight: '800',
                      fontSize: '0.95rem',
                      cursor: (isSendingEmail || isPreparingEmailPreview) ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(4, 120, 87, 0.25)'
                    }}
                    title={`Open Email Confirmation Window for ${activeMeta.reportName}`}
                  >
                    {isPreparingEmailPreview ? '⏳ Preparing Preview...' : (isSendingEmail ? '⏳ Sending...' : '📧 Send Email')}
                  </button>

                  <button 
                    type="button"
                    onClick={executePrintContractorSheet}
                    className="btn btn-primary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0.5rem 1.15rem',
                      fontWeight: 'bold',
                      fontSize: '0.95rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                    title="Print A4 Portrait Sheet (or Save as PDF in browser dialog)"
                  >
                    🖨️ Print A4 Sheet
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      setActiveContractorModal(null);
                      if (hideWizardShell && onReturnToMainMenu) onReturnToMainMenu();
                    }}
                    className="btn btn-outline"
                    style={{ padding: '0.5rem 0.9rem', fontWeight: 600, backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    ✕ Close
                  </button>
                </div>
              </div>

              {/* Dedicated full export container for html2canvas to capture the exact active report (BOTH, 1, 2, or ALL) with 100% full height and signatures */}
              <div
                id="both-contractors-a4-sheet-export"
                style={{
                  position: 'absolute',
                  left: '-99999px',
                  top: 0,
                  width: '794px',
                  backgroundColor: '#ffffff',
                  padding: '8px 12px',
                  boxSizing: 'border-box'
                }}
              >
                {contractorModalTab === 'BOTH' && (
                  <div>
                    {renderContractorSection(1)}
                    <div style={{ display: 'flex', alignItems: 'center', margin: '4px 0', gap: '8px', color: '#0284c7' }}>
                      <span style={{ fontSize: '0.85rem' }}>✂</span>
                      <div style={{ flex: 1, borderBottom: '1.5px dashed #0284c7' }}></div>
                      <span style={{ fontSize: '0.85rem' }}>✂</span>
                    </div>
                    {renderContractorSection(2)}
                  </div>
                )}
                {contractorModalTab === 'ALL' && (
                  <div>
                    {contractorsList.map(c => {
                      const cCount = calculatedItems.filter(item => String(item.contractorId) === String(c.code) && isPositiveDietItem(item)).length;
                      if (cCount === 0) return null;
                      return (
                        <div key={`exp-${c.code}`} style={{ marginBottom: '12px' }}>
                          {renderContractorSection(c.code)}
                        </div>
                      );
                    })}
                  </div>
                )}
                {contractorModalTab !== 'BOTH' && contractorModalTab !== 'ALL' && (
                  <div>
                    {renderContractorSection(parseInt(contractorModalTab, 10) || contractorModalTab)}
                  </div>
                )}
              </div>

              {/* Printable A4 Sheet Area matching Image 2 exactly */}
              <div id="both-contractors-a4-sheet" className="printable-contractor-sheet" style={{ padding: '0.85rem 1.25rem', overflowY: 'auto', flexGrow: 1, backgroundColor: '#ffffff' }}>
                
                {/* 2-in-1 View (Both Contractor 1 and Contractor 2 on single page) */}
                {contractorModalTab === 'BOTH' && (
                  <div>
                    {renderContractorSection(1)}
                    
                    {/* Dotted Cut Line Separator */}
                    <div style={{ display: 'flex', alignItems: 'center', margin: '4px 0', gap: '8px', color: '#0284c7' }}>
                      <span style={{ fontSize: '0.85rem' }}>✂</span>
                      <div style={{ flex: 1, borderBottom: '1.5px dashed #0284c7' }}></div>
                      <span style={{ fontSize: '0.85rem' }}>✂</span>
                    </div>

                    {renderContractorSection(2)}
                  </div>
                )}

                {/* All Items Combined */}
                {contractorModalTab === 'ALL' && (
                  <div>
                    {contractorsList.map(c => {
                      const cCount = calculatedItems.filter(item => String(item.contractorId) === String(c.code) && isPositiveDietItem(item)).length;
                      if (cCount === 0) return null;
                      return (
                        <div key={c.code} style={{ marginBottom: '1.5rem', pageBreakAfter: 'always' }}>
                          {renderContractorSection(c.code)}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Single Contractor View (Contractor 1, Contractor 2, Contractor 3, 4, 5) */}
                {contractorModalTab !== 'BOTH' && contractorModalTab !== 'ALL' && (
                  <div>
                    {renderContractorSection(parseInt(contractorModalTab, 10) || contractorModalTab)}
                  </div>
                )}

              </div>

            </div>
          </div>
        );
      })()}

      {/* EMAIL CONFIRMATION WINDOW MODAL (MANDATORY STEP BEFORE SENDING INDIVIDUAL REPORT EMAIL) */}
      {emailConfirmModalData && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100000,
            padding: '0.75rem',
            backdropFilter: 'blur(4px)'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              maxWidth: '880px',
              width: '100%',
              maxHeight: '94vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.45)',
              border: '2px solid #0f3b8c',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div
              style={{
                backgroundColor: '#0f3b8c',
                color: '#ffffff',
                padding: '0.9rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>📧</span>
                  <span>Email Confirmation Window — {emailConfirmModalData.reportName}</span>
                </h3>
                <div style={{ fontSize: '0.8rem', color: '#bae6fd', marginTop: '2px' }}>
                  Please verify the recipient details and PDF attachment below before sending the email.
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelEmailConfirmation}
                disabled={isSendingEmail}
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  border: 'none',
                  color: '#ffffff',
                  borderRadius: '6px',
                  padding: '0.35rem 0.65rem',
                  cursor: isSendingEmail ? 'not-allowed' : 'pointer',
                  fontWeight: 800,
                  fontSize: '0.95rem'
                }}
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.15rem 1.35rem', overflowY: 'auto', flexGrow: 1 }}>
              {emailConfirmModalData.sentSuccessData ? (
                /* SUCCESS VIEW AFTER CLICKING SEND MESSAGE */
                <div style={{ textAlign: 'center', padding: '1.5rem 1rem' }}>
                  <div
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '50%',
                      backgroundColor: '#dcfce7',
                      color: '#16a34a',
                      fontSize: '2rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '0.85rem',
                      border: '2px solid #86efac'
                    }}
                  >
                    ✅
                  </div>
                  <h2 style={{ margin: '0 0 0.4rem 0', color: '#065f46', fontSize: '1.45rem', fontWeight: 900 }}>
                    Message Sent Successfully
                  </h2>
                  <p style={{ margin: '0 0 1.25rem 0', color: '#047857', fontSize: '0.95rem', fontWeight: 700 }}>
                    The Diet Requirement Report has been sent successfully to the recipient email address!
                  </p>

                  <div
                    style={{
                      backgroundColor: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      borderRadius: '10px',
                      padding: '1rem 1.25rem',
                      textAlign: 'left',
                      maxWidth: '640px',
                      margin: '0 auto 1.25rem auto',
                      fontSize: '0.9rem',
                      color: '#0f172a',
                      lineHeight: 1.7
                    }}
                  >
                    <div><strong>Report Name:</strong> {emailConfirmModalData.sentSuccessData.reportName}</div>
                    <div><strong>Date:</strong> {emailConfirmModalData.sentSuccessData.dietDate}</div>
                    <div><strong>Sent Date & Time:</strong> {emailConfirmModalData.sentSuccessData.sentDate} {emailConfirmModalData.sentSuccessData.sentTime}</div>
                    <div><strong>Contractor Name:</strong> {emailConfirmModalData.sentSuccessData.contractorName}</div>
                    <div><strong>Total Diet Quantity:</strong> {emailConfirmModalData.sentSuccessData.totalDiet} &nbsp;|&nbsp; <strong>Egg Count:</strong> {emailConfirmModalData.sentSuccessData.totalEgg}</div>
                    <div><strong>To Email Address:</strong> <span style={{ color: '#0369a1', fontWeight: 700 }}>{emailConfirmModalData.sentSuccessData.toEmail}</span></div>
                    {emailConfirmModalData.sentSuccessData.ccEmail && (
                      <div><strong>CC Email Address:</strong> <span style={{ color: '#475569', fontWeight: 700 }}>{emailConfirmModalData.sentSuccessData.ccEmail}</span></div>
                    )}
                    <div><strong>PDF Attachment:</strong> 📎 {emailConfirmModalData.sentSuccessData.pdfFileName} ({emailConfirmModalData.sentSuccessData.itemCount} Items)</div>
                    <div><strong>Email Status:</strong> <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '8px', fontWeight: 800 }}>✅ Sent Successfully</span></div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEmailConfirmModalData(null)}
                    style={{
                      padding: '0.65rem 1.75rem',
                      backgroundColor: '#047857',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.95rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(4, 120, 87, 0.3)'
                    }}
                  >
                    ✓ Done / Close
                  </button>
                </div>
              ) : (
                /* CONFIRMATION DETAILS & PDF ATTACHMENT PREVIEW BEFORE SENDING */
                <>
                  {/* Duplicate Send Warning Banner */}
                  {emailConfirmModalData.isDuplicate && (
                    <div
                      style={{
                        backgroundColor: '#fffbeb',
                        border: '2px solid #f59e0b',
                        borderRadius: '10px',
                        padding: '0.85rem 1rem',
                        marginBottom: '1rem',
                        color: '#92400e'
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span>⚠️</span>
                        <span>Duplicate Send Warning (Report Already Sent!)</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', marginBottom: '0.5rem' }}>
                        This <strong>{emailConfirmModalData.reportName}</strong> report was already sent on{' '}
                        <strong>{emailConfirmModalData.previousSentInfo?.sentDate} {emailConfirmModalData.previousSentInfo?.sentTime}</strong> to{' '}
                        <strong>{emailConfirmModalData.previousSentInfo?.toEmail}</strong>.
                      </div>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800, fontSize: '0.84rem', cursor: 'pointer', color: '#b45309' }}>
                        <input
                          type="checkbox"
                          checked={!!emailConfirmModalData.duplicateConfirmed}
                          onChange={(e) => setEmailConfirmModalData(prev => ({ ...prev, duplicateConfirmed: e.target.checked, errorMsg: '' }))}
                          style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                        <span>Yes, I confirm resending this report (Confirm Re-send)</span>
                      </label>
                    </div>
                  )}

                  {/* Error Message Banner */}
                  {emailConfirmModalData.errorMsg && (
                    <div
                      style={{
                        backgroundColor: '#fef2f2',
                        border: '1.5px solid #ef4444',
                        borderRadius: '8px',
                        padding: '0.7rem 1rem',
                        marginBottom: '1rem',
                        color: '#b91c1c',
                        fontWeight: 700,
                        fontSize: '0.86rem'
                      }}
                    >
                      {emailConfirmModalData.errorMsg}
                    </div>
                  )}

                  {/* Summary Details Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '0.75rem',
                      backgroundColor: '#f8fafc',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      padding: '0.9rem 1rem',
                      marginBottom: '1rem'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Report Name</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f3b8c', marginTop: '2px' }}>{emailConfirmModalData.reportName}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Date</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{emailConfirmModalData.date}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Contractor Name</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#1e293b', marginTop: '2px' }}>{emailConfirmModalData.contractorName}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '1.25rem' }}>
                      <div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Total Diet Quantity</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#1d4ed8', marginTop: '2px' }}>{emailConfirmModalData.totalDiet}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Egg Count</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#b45309', marginTop: '2px' }}>{emailConfirmModalData.totalEgg}</div>
                      </div>
                    </div>
                  </div>

                  {/* To & CC Email Address Verification Fields */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                        To Email Address (Recipient): <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={emailConfirmModalData.toEmail}
                        onChange={(e) => setEmailConfirmModalData(prev => ({ ...prev, toEmail: e.target.value, errorMsg: '' }))}
                        placeholder="e.g. srinivasanbalu23@gmail.com"
                        style={{
                          width: '100%',
                          padding: '0.55rem 0.75rem',
                          borderRadius: '7px',
                          border: '1.5px solid #0284c7',
                          fontSize: '0.9rem',
                          fontWeight: 700,
                          color: '#0f172a',
                          backgroundColor: '#f0f9ff',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                        CC Email Address (Common Official Recipients):
                      </label>
                      <input
                        type="text"
                        value={emailConfirmModalData.ccEmail}
                        onChange={(e) => setEmailConfirmModalData(prev => ({ ...prev, ccEmail: e.target.value }))}
                        placeholder="viruthachalamgh@gmail.com, rajaji.gh@gmail.com"
                        style={{
                          width: '100%',
                          padding: '0.55rem 0.75rem',
                          borderRadius: '7px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          color: '#334155',
                          backgroundColor: '#ffffff',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </div>

                  {/* PDF Attachment Preview Box */}
                  <div
                    style={{
                      border: '1.5px solid #94a3b8',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      backgroundColor: '#f8fafc'
                    }}
                  >
                    <div
                      style={{
                        padding: '0.6rem 0.9rem',
                        backgroundColor: '#e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '0.85rem', color: '#0f172a' }}>
                        <span>📎 PDF Attachment Preview:</span>
                        <span style={{ color: '#dc2626', backgroundColor: '#ffffff', padding: '2px 8px', borderRadius: '4px', border: '1px solid #cbd5e1' }}>
                          {emailConfirmModalData.pdfFileName}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: '#475569' }}>
                          ({emailConfirmModalData.itemCount} Items)
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          onClick={() => {
                            if (emailConfirmModalData.pdfInstance) {
                              emailConfirmModalData.pdfInstance.save(emailConfirmModalData.pdfFileName);
                            }
                          }}
                          style={{
                            padding: '0.28rem 0.65rem',
                            backgroundColor: '#ffffff',
                            color: '#dc2626',
                            border: '1px solid #dc2626',
                            borderRadius: '5px',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                          }}
                        >
                          ⬇️ Download PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setEmailConfirmModalData(prev => ({ ...prev, showFullPdfPreview: !prev.showFullPdfPreview }))}
                          style={{
                            padding: '0.28rem 0.65rem',
                            backgroundColor: '#0f3b8c',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '5px',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                          }}
                        >
                          {emailConfirmModalData.showFullPdfPreview ? '🔼 Hide Preview' : '👁️ Show PDF Preview'}
                        </button>
                      </div>
                    </div>

                    {emailConfirmModalData.showFullPdfPreview && emailConfirmModalData.previewImgDataUrl && (
                      <div
                        style={{
                          maxHeight: '290px',
                          overflowY: 'auto',
                          padding: '0.75rem',
                          backgroundColor: '#475569',
                          textAlign: 'center'
                        }}
                      >
                        <img
                          src={emailConfirmModalData.previewImgDataUrl}
                          alt="PDF Attachment Preview"
                          style={{
                            maxWidth: '100%',
                            height: 'auto',
                            backgroundColor: '#ffffff',
                            borderRadius: '4px',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                          }}
                        />
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer with Send Message & Cancel Buttons */}
            {!emailConfirmModalData.sentSuccessData && (
              <div
                style={{
                  padding: '0.85rem 1.35rem',
                  backgroundColor: '#f1f5f9',
                  borderTop: '1px solid #cbd5e1',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600 }}>
                  🔒 The email will only be dispatched when you click the <strong>Send Message</strong> button.
                </div>
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={handleCancelEmailConfirmation}
                    disabled={isSendingEmail}
                    style={{
                      padding: '0.55rem 1.2rem',
                      backgroundColor: '#ffffff',
                      color: '#475569',
                      border: '1.5px solid #94a3b8',
                      borderRadius: '7px',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      cursor: isSendingEmail ? 'not-allowed' : 'pointer'
                    }}
                  >
                    ✕ Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmSendMessage}
                    disabled={isSendingEmail}
                    style={{
                      padding: '0.55rem 1.4rem',
                      backgroundColor: isSendingEmail ? '#94a3b8' : '#047857',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '7px',
                      fontWeight: 800,
                      fontSize: '0.92rem',
                      cursor: isSendingEmail ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 2px 6px rgba(4, 120, 87, 0.3)'
                    }}
                  >
                    {isSendingEmail ? '⏳ Sending Message...' : '📨 Send Message'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EMAIL SENDING STATUS & HISTORY LOG MODAL */}
      {showEmailHistoryModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100000,
            padding: '1rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              maxWidth: '960px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
              border: '1.5px solid #0f3b8c',
              overflow: 'hidden'
            }}
          >
            <div style={{ backgroundColor: '#0f3b8c', color: '#ffffff', padding: '0.9rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                  📋 Diet Requirement Email Sending Status & History Log
                </h3>
                <div style={{ fontSize: '0.78rem', color: '#bae6fd', marginTop: '2px' }}>
                  Date: {formattedSelectedDate} • Individual Report Email Status & Sent History
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailHistoryModal(false)}
                style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#ffffff', borderRadius: '6px', padding: '0.35rem 0.7rem', cursor: 'pointer', fontWeight: 800 }}
              >
                ✕ Close
              </button>
            </div>

            <div style={{ padding: '1rem 1.25rem', overflowY: 'auto', flexGrow: 1 }}>
              {/* Current Date Status Summary */}
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f3b8c', marginBottom: '0.5rem' }}>
                  Report Email Status for {formattedSelectedDate}:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem' }}>
                  {['BOTH', '1', '2', 'ALL'].map(key => {
                    const meta = getReportEmailMeta(key);
                    const st = reportEmailStatuses[key] || { status: 'Pending' };
                    return (
                      <div key={key} style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.6rem 0.75rem', backgroundColor: '#f8fafc' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#0f172a' }}>{meta.reportName}</div>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: st.status === 'Sent Successfully' ? '#166534' : (st.status === 'Failed' ? '#991b1b' : '#1e40af'), marginTop: '4px' }}>
                          Status: {st.status || 'Pending'}
                        </div>
                        {st.sentTime && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                            Sent: {st.sentDate} {st.sentTime}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Email History Table */}
              <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f3b8c', marginBottom: '0.5rem' }}>
                Email Dispatch History:
              </div>
              {emailHistoryList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                  No emails have been sent yet.
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                        <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Sent Date & Time</th>
                        <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Diet Date</th>
                        <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Report Name</th>
                        <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Contractor Name</th>
                        <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>To / CC Recipients</th>
                        <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emailHistoryList.map((h, i) => (
                        <tr key={h.id || i} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                          <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', whiteSpace: 'nowrap', fontWeight: 600 }}>
                            {h.sentDate} {h.sentTime}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', whiteSpace: 'nowrap' }}>
                            {h.dietDate}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', fontWeight: 700, color: '#0f3b8c' }}>
                            {h.reportName}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px' }}>
                            {h.contractorName}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px' }}>
                            <div><strong>To:</strong> {h.toEmail}</div>
                            {h.ccEmail && <div style={{ color: '#64748b', fontSize: '0.74rem' }}><strong>CC:</strong> {h.ccEmail}</div>}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center', fontWeight: 800, color: h.status === 'Sent Successfully' ? '#166534' : '#991b1b' }}>
                            {h.status === 'Sent Successfully' ? '✅ Sent Successfully' : '❌ Failed'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FOOD ITEM – SUPPLIER ASSIGNMENT & CONTRACTOR CODE MODAL */}
      <FoodItemSupplierModal
        isOpen={showSupplierModal}
        onClose={() => {
          setShowSupplierModal(false);
          if (hideWizardShell && onReturnToMainMenu) onReturnToMainMenu();
        }}
        initialTab={supplierModalTab}
        onAssignmentsUpdated={(newItems, newContractors) => {
          setDietItemsList(newItems);
          setContractorsList(newContractors);
        }}
        onOpenContractorSheet={(contractorCode) => {
          setShowSupplierModal(false);
          setActiveContractorModal(contractorCode);
        }}
      />

      {/* MONTHLY DIET SHEET MODAL */}
      <MonthlyDietSheetModal
        isOpen={showMonthlySheetModal}
        onClose={() => {
          setShowMonthlySheetModal(false);
          if (hideWizardShell && onReturnToMainMenu) onReturnToMainMenu();
        }}
        activePatients={activePatients}
        currentSelectedDate={selectedDate}
      />

      {/* HOSPITAL DIET DATABASE BACKUP MODAL (hospitalDiet_db_backup) */}
      {showDbBackupModal && (
        <div className="modal-overlay no-print" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          backdropFilter: 'blur(3px)'
        }}>
          <div style={{
            width: '96%',
            maxWidth: '1280px',
            maxHeight: '92vh',
            overflowY: 'auto',
            borderRadius: '14px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            border: '1px solid #334155'
          }}>
            <HospitalDietDbBackupView
              onClose={() => {
                setShowDbBackupModal(false);
                if (hideWizardShell && onReturnToMainMenu) onReturnToMainMenu();
              }}
            />
          </div>
        </div>
      )}

      {/* MANUAL DIET ITEM EXCLUSION REVIEW MODAL */}
      <ItemExclusionModal
        isOpen={showItemExclusionModal}
        onClose={() => setShowItemExclusionModal(false)}
        selectedDate={selectedDate}
        formattedSelectedDate={formattedSelectedDate}
        manualTotalDiet={manualTotalDiet}
        manualTotalEgg={manualTotalEgg}
        allMasterItems={allMasterCalculatedItems}
        excludedItemIds={excludedItemIds}
        onExcludeItem={handleExcludeItem}
        onReIncludeItem={handleReIncludeItem}
        onResetExclusions={handleResetExclusions}
        onSaveAndApply={() => {
          saveStoredExcludedItems(selectedDate, excludedItemIds);
          setShowItemExclusionModal(false);
          setSaveSuccessMsg(`✅ Exclusions applied for ${formattedSelectedDate}! Active Items: ${calculatedItems.length} | Excluded: ${excludedItemIds.length}`);
          setTimeout(() => setSaveSuccessMsg(''), 5000);
        }}
        contractorsList={contractorsList}
      />

      {/* CHILLI GRINDING SET BREAKDOWN & MULTI-SUPPLIER REPORT MODAL */}
      <ChilliGrindingBreakdownModal
        isOpen={showChilliBreakdownModal}
        onClose={() => setShowChilliBreakdownModal(false)}
        selectedDate={selectedDate}
        setCount={chilliSetCount}
        isLocked={isChilliLocked}
        onSetCountChange={(cnt) => handleUpdateChilliSetCount(cnt)}
        onSaveAndLock={handleSaveChilliGrinding}
        onUnlockOtpSuccess={() => {
          setIsChilliLocked(false);
          saveStoredChilliGrindingLock(selectedDate, false);
        }}
      />

      {/* OTP VERIFICATION MODAL FOR WARD MANUAL DIET UNLOCK */}
      {showUnlockOtpModal && (
        <div
          className="modal-overlay no-print"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            backdropFilter: 'blur(4px)'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              maxWidth: '460px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
              overflow: 'hidden',
              border: '1px solid #cbd5e1'
            }}
          >
            {/* Header */}
            <div
              style={{
                backgroundColor: '#0f3b8c',
                color: '#ffffff',
                padding: '1rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <KeyRound size={22} color="#fbbf24" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                  {otpUnlockTarget === 'PORIYAL'
                    ? 'Security Authorisation Verification - Unlock Vegetable Selection'
                    : (otpUnlockTarget === 'ALL'
                        ? 'Security Authorisation Verification - Unlock All Wards'
                        : `Security Authorisation Verification - Ward "${manualRows[otpUnlockTarget]?.wardName || ''}"`)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowUnlockOtpModal(false);
                  setOtpError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  borderRadius: '6px'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.5rem' }}>
              {/* Target Email Banner */}
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  marginBottom: '1.25rem'
                }}
              >
                <Mail size={22} color="#2563eb" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                    AUTHORIZED OFFICIAL EMAIL:
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                    rajaji.gh@gmail.com
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.875rem', color: '#475569', lineHeight: '1.5', marginBottom: '1.25rem' }}>
                {otpUnlockTarget === 'PORIYAL' ? (
                  <>Enter the 6-digit security OTP sent to <strong>rajaji.gh@gmail.com</strong> to unlock the Vegetable selection for editing.</>
                ) : otpUnlockTarget === 'ALL' ? (
                  <>Enter the 6-digit security OTP sent to <strong>rajaji.gh@gmail.com</strong> to unlock all ward diet entries (<strong>All locks will open</strong>).</>
                ) : (
                  <>Enter the 6-digit security OTP sent to <strong>rajaji.gh@gmail.com</strong> to unlock Ward <strong>"{manualRows[otpUnlockTarget]?.wardName}"</strong> for editing.</>
                )}
              </div>

              {/* Status / Error Banner */}
              {otpError && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: '#dc2626',
                    fontSize: '0.85rem',
                    fontWeight: 600
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{otpError}</span>
                </div>
              )}

              {otpSent && (
                <div
                  style={{
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    marginBottom: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: '#065f46',
                    fontSize: '0.85rem',
                    fontWeight: 600
                  }}
                >
                  <Check size={16} color="#059669" />
                  <span>OTP has been sent to rajaji.gh@gmail.com!</span>
                </div>
              )}

              {/* OTP Input Form */}
              <form onSubmit={handleVerifyOtp}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.825rem',
                      fontWeight: 700,
                      color: '#334155',
                      marginBottom: '0.4rem'
                    }}
                  >
                    Enter 6-Digit OTP Code:
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    autoFocus
                    placeholder="• • • • • •"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      fontSize: '1.5rem',
                      letterSpacing: '0.5rem',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: '#0f172a',
                      borderRadius: '8px',
                      border: '2px solid #3b82f6',
                      outline: 'none',
                      backgroundColor: '#f8fafc',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={otpSending || otpCountdown > 0}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: otpCountdown > 0 ? '#94a3b8' : '#2563eb',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: otpCountdown > 0 ? 'not-allowed' : 'pointer',
                      padding: 0
                    }}
                  >
                    {otpSending
                      ? 'Sending OTP...'
                      : otpCountdown > 0
                      ? `Resend OTP in ${otpCountdown}s`
                      : 'Resend OTP to Email'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUnlockOtpModal(false);
                      setOtpError('');
                    }}
                    style={{
                      padding: '0.6rem 1rem',
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      borderRadius: '7px',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={otpVerifying || !otpInput || otpInput.length < 6}
                    style={{
                      padding: '0.6rem 1.25rem',
                      backgroundColor: (otpVerifying || !otpInput || otpInput.length < 6) ? '#94a3b8' : '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '7px',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: (otpVerifying || !otpInput || otpInput.length < 6) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)'
                    }}
                  >
                    <Unlock size={16} />
                    {otpVerifying ? 'Verifying...' : (otpUnlockTarget === 'PORIYAL' ? 'Verify & Unlock Poriyal' : (otpUnlockTarget === 'ALL' ? 'Verify & Unlock All' : 'Verify & Unlock Row'))}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Scoped Print Styles */}
      <style>{`
        @media screen {
          .printable-diet-area {
            display: none !important;
          }
        }
        @media print {
          body * {
            visibility: hidden !important;
          }
          .printable-diet-area input,
          .printable-diet-area select {
            border: none !important;
            background: transparent !important;
            box-shadow: none !important;
            -webkit-appearance: none !important;
            -moz-appearance: none !important;
            appearance: none !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 4mm 6mm;
          }
        }
      `}</style>
      {activeContractorModal && (
        <style>{`
          @media print {
            .printable-contractor-sheet, 
            .printable-contractor-sheet * {
              visibility: visible !important;
            }
            .printable-contractor-sheet {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 4mm 6mm !important;
              background-color: white !important;
              z-index: 999999 !important;
              box-sizing: border-box !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
        `}</style>
      )}
      {!activeContractorModal && (
        <style>{`
          @media print {
            .printable-diet-area, 
            .printable-diet-area * {
              visibility: visible !important;
            }
            .printable-diet-area {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 8mm !important;
              background-color: white !important;
              z-index: 999999 !important;
            }
          }
        `}</style>
      )}
    </div>
  );
};

export default DietListSection;
