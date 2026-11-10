import React, { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import html2canvas from 'html2canvas';
import { calculateDietSupplies, getStoredContractors, getStoredDietItems, saveStoredContractors, saveStoredDietItems, isRemovedIndividualVegetableItem, enforceSrinivasanDailyFourItems, WARD_MASTER_14_DETAILS, DIET_WARD_OPTIONS_14, mapToCanonicalWard, getWardDisplayWithFull, isEggEligibleWard, buildLiveDietRowsFromActivePatients } from '../../utils/activePatientsHelper';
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

const getStoredCalculationMethod = (dateStr) => {
  try {
    const val = localStorage.getItem(`gh_diet_calc_method_${dateStr}`);
    if (val === 'WARD_AUTO' || val === 'WARD_MANUAL' || val === 'DIRECT_TOTAL') {
      return val;
    }
  } catch (e) {}
  return 'WARD_AUTO';
};

const saveStoredCalculationMethod = (dateStr, method) => {
  try {
    localStorage.setItem(`gh_diet_calc_method_${dateStr}`, method);
  } catch (e) {}
};

const getStoredDirectTotals = (dateStr, fallbackRows = []) => {
  try {
    const raw = localStorage.getItem(`gh_diet_direct_totals_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          totalPatients: Math.max(0, parseInt(parsed.totalPatients, 10) || 0),
          totalEgg: Math.max(0, parseInt(parsed.totalEgg, 10) || 0),
          totalSelfFood: Math.max(0, parseInt(parsed.totalSelfFood, 10) || 0)
        };
      }
    }
  } catch (e) {}
  const d = Array.isArray(fallbackRows) ? fallbackRows.reduce((s, r) => s + (parseInt(r?.dietCount, 10) || 0), 0) : 0;
  const eg = Array.isArray(fallbackRows) ? fallbackRows.reduce((s, r) => s + (parseInt(r?.eggCount, 10) || 0), 0) : 0;
  const sf = Array.isArray(fallbackRows) ? fallbackRows.reduce((s, r) => s + (parseInt(r?.selfFoodCount, 10) || 0), 0) : 0;
  return { totalPatients: d, totalEgg: eg, totalSelfFood: sf };
};

const saveStoredDirectTotals = (dateStr, totalsObj) => {
  try {
    const clean = {
      totalPatients: Math.max(0, parseInt(totalsObj?.totalPatients, 10) || 0),
      totalEgg: Math.max(0, parseInt(totalsObj?.totalEgg, 10) || 0),
      totalSelfFood: Math.max(0, parseInt(totalsObj?.totalSelfFood, 10) || 0)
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

const DietListSection = ({ activePatients, isPatientInActiveList, isTrueActivePatient }) => {
  const datePickerRef = useRef(null);
  const [selectedDate, setSelectedDate] = useState(() => {
    return localStorage.getItem('gh_diet_selected_date') || (() => {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    })();
  });

  const [isDietLocked, setIsDietLocked] = useState(() => getStoredManualDietLock(selectedDate));
  const [activeWorkflowStep, setActiveWorkflowStep] = useState(1);
  const [calculationMethod, setCalculationMethod] = useState(() => getStoredCalculationMethod(selectedDate));
  const [showAllThreeStep4Tables, setShowAllThreeStep4Tables] = useState(false);
  const [sendEmailChoice, setSendEmailChoice] = useState('YES');

  const [manualRows, setManualRows] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const initDate = localStorage.getItem('gh_diet_selected_date') || `${yyyy}-${mm}-${dd}`;
    const stored = getStoredManualDiet(initDate);
    const rows = stored || buildLiveDietRowsFromActivePatients(activePatients, null, initDate);
    return rows.map(r => ({ ...r, isLocked: false }));
  });

  const [directTotals, setDirectTotals] = useState(() => getStoredDirectTotals(selectedDate, manualRows));

  const handleSelectCalculationMethod = (method) => {
    if (isDietLocked) return;
    setCalculationMethod(method);
    saveStoredCalculationMethod(selectedDate, method);
    if (method === 'DIRECT_TOTAL') {
      // Seed directTotals from current rows if directTotals are all 0 and rows have counts
      const curD = parseInt(directTotals?.totalPatients, 10) || 0;
      const curE = parseInt(directTotals?.totalEgg, 10) || 0;
      const curS = parseInt(directTotals?.totalSelfFood, 10) || 0;
      if (curD === 0 && curE === 0 && curS === 0) {
        const seedD = manualRows.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
        const seedE = manualRows.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
        const seedS = manualRows.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
        if (seedD > 0 || seedE > 0 || seedS > 0) {
          const nextTotals = { totalPatients: seedD, totalEgg: seedE, totalSelfFood: seedS };
          setDirectTotals(nextTotals);
          saveStoredDirectTotals(selectedDate, nextTotals);
        }
      }
    }
  };

  const handleDirectTotalChange = (field, rawVal) => {
    if (isDietLocked) return;
    const cleanVal = rawVal === '' ? 0 : Math.max(0, parseInt(rawVal, 10) || 0);
    setDirectTotals(prev => {
      const next = { ...prev, [field]: cleanVal };
      saveStoredDirectTotals(selectedDate, next);
      return next;
    });
    if (calculationMethod !== 'DIRECT_TOTAL') {
      setCalculationMethod('DIRECT_TOTAL');
      saveStoredCalculationMethod(selectedDate, 'DIRECT_TOTAL');
    }
  };

  // Sync diet table rows from Active Patients table whenever activePatients loads,
  // but NEVER overwrite a date's saved daily diet entry!
  useEffect(() => {
    if (!Array.isArray(activePatients) || activePatients.length === 0) return;
    setManualRows(prev => {
      const storedForDate = getStoredManualDiet(selectedDate);
      // If this date already has user-saved rows in storage or state, preserve them!
      if (storedForDate && storedForDate.some(r => r && r.userSaved === true)) {
        return storedForDate.map(r => ({ ...r, isLocked: false }));
      }
      if (Array.isArray(prev) && prev.some(r => r && r.userSaved === true)) {
        return prev.map(r => ({ ...r, isLocked: false }));
      }
      const liveRows = buildLiveDietRowsFromActivePatients(activePatients, prev, selectedDate);
      saveStoredManualDiet(selectedDate, liveRows);
      return liveRows;
    });
  }, [activePatients, selectedDate]);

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

  // Date-wise loading from LocalStorage and Backend Database
  useEffect(() => {
    let isMounted = true;
    const loadDateData = async () => {
      setIsLoading(true);
      // 1. Instant check from localStorage
      const localData = getStoredManualDiet(selectedDate);
      const localExcluded = getStoredExcludedItems(selectedDate);
      const localDietLock = getStoredManualDietLock(selectedDate);
      const localChilliSets = getStoredChilliGrindingSets(selectedDate);
      const localChilliLock = getStoredChilliGrindingLock(selectedDate);
      const localPoriyalSelection = getStoredPoriyalSelection(selectedDate);
      const localPoriyalLock = getStoredPoriyalLock(selectedDate);
      const localCalcMethod = getStoredCalculationMethod(selectedDate);
      if (isMounted) {
        const initRows = localData
          ? localData.map(r => ({ ...r, isLocked: localDietLock }))
          : buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate);
        setManualRows(initRows);
        setExcludedItemIds(localExcluded);
        setIsDietLocked(localDietLock);
        setCalculationMethod(localCalcMethod);
        setDirectTotals(getStoredDirectTotals(selectedDate, initRows));
        setChilliSetCount(localChilliSets);
        setIsChilliLocked(localChilliLock);
        setPoriyalSelection(localPoriyalSelection);
        setIsPoriyalLocked(localPoriyalLock);
      }

      // 2. Fetch from backend API
      try {
        const res = await fetch(`${API_BASE_URL}/api/diet/manual?date=${selectedDate}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.dataJson && isMounted) {
            try {
              const parsedBackend = JSON.parse(data.dataJson);
              if (Array.isArray(parsedBackend) && parsedBackend.length > 0) {
                const sanitized = isLegacyOrDummyDietRows(parsedBackend)
                  ? buildLiveDietRowsFromActivePatients(activePatients, sanitizeAndNormalizeDietRows(parsedBackend), selectedDate)
                  : sanitizeAndNormalizeDietRows(parsedBackend).map(r => ({ ...r, isLocked: localDietLock, userSaved: true }));
                setManualRows(sanitized);
                saveStoredManualDiet(selectedDate, sanitized);
              } else if (parsedBackend && typeof parsedBackend === 'object') {
                const backendLocked = parsedBackend.isLocked !== undefined ? !!parsedBackend.isLocked : localDietLock;
                setIsDietLocked(backendLocked);
                saveStoredManualDietLock(selectedDate, backendLocked);
                if (parsedBackend.calculationMethod === 'WARD_AUTO' || parsedBackend.calculationMethod === 'WARD_MANUAL' || parsedBackend.calculationMethod === 'DIRECT_TOTAL') {
                  setCalculationMethod(parsedBackend.calculationMethod);
                  saveStoredCalculationMethod(selectedDate, parsedBackend.calculationMethod);
                }
                if (Array.isArray(parsedBackend.rows)) {
                  const sanitized = isLegacyOrDummyDietRows(parsedBackend.rows)
                    ? buildLiveDietRowsFromActivePatients(activePatients, sanitizeAndNormalizeDietRows(parsedBackend.rows), selectedDate)
                    : sanitizeAndNormalizeDietRows(parsedBackend.rows).map(r => ({ ...r, isLocked: backendLocked, userSaved: true }));
                  setManualRows(sanitized);
                  saveStoredManualDiet(selectedDate, sanitized);
                  if (parsedBackend.directTotals && typeof parsedBackend.directTotals === 'object') {
                    const dt = {
                      totalPatients: Math.max(0, parseInt(parsedBackend.directTotals.totalPatients, 10) || 0),
                      totalEgg: Math.max(0, parseInt(parsedBackend.directTotals.totalEgg, 10) || 0),
                      totalSelfFood: Math.max(0, parseInt(parsedBackend.directTotals.totalSelfFood, 10) || 0)
                    };
                    setDirectTotals(dt);
                    saveStoredDirectTotals(selectedDate, dt);
                  } else {
                    setDirectTotals(getStoredDirectTotals(selectedDate, sanitized));
                  }
                }
                if (Array.isArray(parsedBackend.excludedItemIds)) {
                  setExcludedItemIds(parsedBackend.excludedItemIds);
                  saveStoredExcludedItems(selectedDate, parsedBackend.excludedItemIds);
                }
                if (parsedBackend.chilliSetCount !== undefined) {
                  const cCount = Number(parsedBackend.chilliSetCount) || 0;
                  setChilliSetCount(cCount);
                  saveStoredChilliGrindingSets(selectedDate, cCount);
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
              }
            } catch (err) {
              console.error('Failed to parse backend dataJson', err);
            }
          } else if (!localData && isMounted) {
            setManualRows(buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate));
            setIsDietLocked(localDietLock);
            setChilliSetCount(localChilliSets);
            setIsChilliLocked(localChilliLock);
            setIsPoriyalLocked(localPoriyalLock);
          }
        } else if (!localData && isMounted) {
          setManualRows(buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate));
          setIsDietLocked(localDietLock);
          setChilliSetCount(localChilliSets);
          setIsChilliLocked(localChilliLock);
          setIsPoriyalLocked(localPoriyalLock);
        }
      } catch (e) {
        console.error('Error fetching manual diet from backend', e);
        if (!localData && isMounted) {
          setManualRows(buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate));
          setIsDietLocked(localDietLock);
          setChilliSetCount(localChilliSets);
          setIsChilliLocked(localChilliLock);
          setIsPoriyalLocked(localPoriyalLock);
        }
      } finally {
        if (isMounted) setIsLoading(false);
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

  // Auto-calculated Ward-wise rows from Active Patients (fallback to manualRows if activePatients list is empty)
  const rawAutoDietRows = buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate);
  const rawAutoSum = rawAutoDietRows.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0) + (parseInt(r.selfFoodCount, 10) || 0), 0);
  const autoDietRows = rawAutoSum > 0 ? rawAutoDietRows : manualRows;

  const autoTotalDiet = autoDietRows.reduce((sum, r) => sum + (parseInt(r.dietCount, 10) || 0), 0);
  const autoTotalSelfFood = autoDietRows.reduce((sum, r) => sum + (parseInt(r.selfFoodCount, 10) || 0), 0);
  const autoTotalEgg = autoDietRows.reduce((sum, r) => sum + (parseInt(r.eggCount, 10) || 0), 0);

  const wardManualTotalDiet = manualRows.reduce((sum, r) => sum + (parseInt(r.dietCount, 10) || 0), 0);
  const wardManualTotalSelfFood = manualRows.reduce((sum, r) => sum + (parseInt(r.selfFoodCount, 10) || 0), 0);
  const wardManualTotalEgg = manualRows.reduce((sum, r) => sum + (parseInt(r.eggCount, 10) || 0), 0);

  const directTotalDiet = Math.max(0, parseInt(directTotals?.totalPatients, 10) || 0);
  const directTotalEgg = Math.max(0, parseInt(directTotals?.totalEgg, 10) || 0);
  const directTotalSelfFood = Math.max(0, parseInt(directTotals?.totalSelfFood, 10) || 0);

  // Active dynamic totals based on the Calculation Method selected in Step 2/6
  const manualTotalDiet = calculationMethod === 'DIRECT_TOTAL'
    ? directTotalDiet
    : (calculationMethod === 'WARD_AUTO' ? autoTotalDiet : wardManualTotalDiet);
  const manualTotalSelfFood = calculationMethod === 'DIRECT_TOTAL'
    ? directTotalSelfFood
    : (calculationMethod === 'WARD_AUTO' ? autoTotalSelfFood : wardManualTotalSelfFood);
  const manualTotalEgg = calculationMethod === 'DIRECT_TOTAL'
    ? directTotalEgg
    : (calculationMethod === 'WARD_AUTO' ? autoTotalEgg : wardManualTotalEgg);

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

  // Dynamic Consolidated Vegetable calculation (Item Name: காய்கறி - 0.100 Kg / 100g per Active Diet Patient)
  const poriyalSupply = calculatePoriyalSupplies(totalDietPatientsCount, selectedDate, poriyalSelection);
  const poriyalCalculatedItem = {
    slNo: 998,
    itemId: 998,
    serialNo: 98,
    contractorId: poriyalSupply.contractorCode,
    contractorCode: poriyalSupply.contractorCode,
    contractorName: poriyalSupply.contractorName,
    itemName: 'காய்கறி',
    itemNameEn: 'Vegetables',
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

  const handleUpdateChilliSetCount = async (count) => {
    const safeCount = Math.max(0, parseInt(count, 10) || 0);
    setChilliSetCount(safeCount);
    saveStoredChilliGrindingSets(selectedDate, safeCount);

    try {
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: manualRows,
          excludedItemIds: excludedItemIds,
          isLocked: isDietLocked,
          chilliSetCount: safeCount,
          isChilliLocked: isChilliLocked
        }),
        totalDiet: manualTotalDiet,
        totalSelfFood: manualTotalSelfFood,
        totalEgg: manualTotalEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn('Backend sync warning on chilli set update', e);
    }
  };

  const handleSaveChilliGrinding = async (count) => {
    const safeCount = count !== undefined ? Math.max(0, parseInt(count, 10) || 0) : chilliSetCount;
    setChilliSetCount(safeCount);
    setIsChilliLocked(true);
    saveStoredChilliGrindingSets(selectedDate, safeCount);
    saveStoredChilliGrindingLock(selectedDate, true);

    try {
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: manualRows,
          excludedItemIds: excludedItemIds,
          isLocked: isDietLocked,
          chilliSetCount: safeCount,
          isChilliLocked: true
        }),
        totalDiet: manualTotalDiet,
        totalSelfFood: manualTotalSelfFood,
        totalEgg: manualTotalEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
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
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: manualRows,
          excludedItemIds: excludedItemIds,
          isLocked: isDietLocked,
          chilliSetCount: chilliSetCount,
          isChilliLocked: isChilliLocked,
          poriyalSelection: poriyalSelection,
          isPoriyalLocked: true
        }),
        totalDiet: manualTotalDiet,
        totalSelfFood: manualTotalSelfFood,
        totalEgg: manualTotalEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (e) {
      console.warn('Backend sync warning on poriyal save', e);
      setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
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
    setSaveSuccessMsg('🔒 பொறியல் காய்கறி பூட்டப்பட்டது (Locked)');
    setTimeout(() => setSaveSuccessMsg(''), 3000);

    try {
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: manualRows,
          excludedItemIds: excludedItemIds,
          isLocked: isDietLocked,
          chilliSetCount: chilliSetCount,
          isChilliLocked: isChilliLocked,
          poriyalSelection: poriyalSelection,
          isPoriyalLocked: true
        }),
        totalDiet: manualTotalDiet,
        totalSelfFood: manualTotalSelfFood,
        totalEgg: manualTotalEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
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
    if (!window.confirm('வார்டு வாரியாக (Manual) உள்ள அனைத்து எண்ணிக்கைகளையும் 0 என அழிக்கவா? (Clear all manual ward counts to 0?)')) {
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
    setSaveSuccessMsg('🧹 வார்டு வாரியாக (Manual) அனைத்து எண்ணிக்கைகளும் அழிக்கப்பட்டன (All manual ward counts cleared to 0).');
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
      alert('⚠️ தவறான உள்ளீடு: நோயாளிகள், முட்டை மற்றும் தனியார் உணவு எண்ணிக்கைகள் 0 அல்லது அதற்கு மேற்பட்ட முழு எண்களாக (Whole Numbers >= 0) இருக்க வேண்டும்.');
      return;
    }

    const displayDateDmy = (selectedDate || '').split('-').reverse().join('/');
    const methodLabel = calculationMethod === 'WARD_AUTO'
      ? 'வார்டு வாரியாக கணக்கீடு (Auto)'
      : (calculationMethod === 'DIRECT_TOTAL' ? 'மொத்த எண்ணிக்கை (Direct Manual Total Entry)' : 'மனுவல் பதிவு – வார்டு வாரியாக (Ward-wise Manual)');

    const confirmed = window.confirm(
      `🔒 சேமித்தல் மற்றும் பூட்டுதல் உறுதிப்படுத்தல் (Save All & Lock Confirmation)\n\n` +
      `• தேதி (Date): ${displayDateDmy}\n` +
      `• கணக்கீட்டு முறை (Method): ${methodLabel}\n` +
      `• காய்கறி வகை (Vegetable): ${poriyalSelection?.name || poriyalConfig.defaultVegetable.name}\n` +
      `• மொத்த நோயாளிகள் (Total Patients): ${checkDiet}\n` +
      `• மொத்த முட்டை (Total Egg): ${checkEgg}\n` +
      `• தனியார் உணவு (Self Food): ${checkSelf}\n\n` +
      `இந்த உணவு விவரங்களை சேமித்து பூட்டவா (Save All & Lock)?\n` +
      `(பூட்டிய பிறகு மாற்றம் செய்ய அனுமதி பெற்ற OTP சரிபார்ப்பு அவசியம்)`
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
      const payload = {
        date: selectedDate,
        dataJson: JSON.stringify({
          rows: lockedRows,
          calculationMethod: calculationMethod,
          directTotals: directTotals,
          excludedItemIds: excludedItemIds,
          isLocked: true,
          chilliSetCount: chilliSetCount,
          isChilliLocked: isChilliLocked,
          poriyalSelection: poriyalSelection,
          isPoriyalLocked: true
        }),
        totalDiet: checkDiet,
        totalSelfFood: checkSelf,
        totalEgg: checkEgg
      };
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn('Backend sync warning on Save All & Lock', e);
    } finally {
      setIsSaving(false);
    }

    setSaveSuccessMsg(`✅ உணவு விவரங்கள் வெற்றிகரமாக சேமிக்கப்பட்டு மற்றும் பூட்டப்பட்டுள்ளது (${displayDateDmy} — நோயாளிகள்: ${checkDiet} | முட்டை: ${checkEgg} | தனியார் உணவு: ${checkSelf}).`);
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
    if (window.confirm('Sync all wards and counts directly from the Active Patients table (As of 4:00 PM cut-off)?')) {
      const liveRows = buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate).map(r => ({ ...r, isLocked: false, userSaved: false }));
      setManualRows(liveRows);
      saveStoredManualDiet(selectedDate, liveRows);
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

    setSaveSuccessMsg(`✅ சேமிக்கப்பட்டது (Saved for ${displayDateDmy}): ${savedRow.wardName || ''} — Diet: ${savedRow.dietCount ?? 0} | Self Food: ${savedRow.selfFoodCount ?? 0} | Egg: ${savedRow.eggCount ?? 0}`);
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
      setSaveSuccessMsg(`✅ சேமிக்கப்பட்டது! All Ward Diet Details Saved for ${displayDateDmy} — Total Diet: ${allTotalDiet} | Total Self Food: ${allTotalSelfFood} | Total Eggs: ${allTotalEgg}`);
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
      setOtpError('தயவுசெய்து 6-இலக்க OTP குறியீட்டை உள்ளிடவும் (Please enter OTP)');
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
          setSaveSuccessMsg('🔓 அனுமதி சரிபார்க்கப்பட்டது! பொறியல் காய்கறி அன்லாக் செய்யப்பட்டது (Poriyal Vegetable unlocked for editing!)');

          // Sync unlocked state to backend
          try {
            const payload = {
              date: selectedDate,
              dataJson: JSON.stringify({
                rows: manualRows,
                excludedItemIds: excludedItemIds,
                isLocked: isDietLocked,
                chilliSetCount: chilliSetCount,
                isChilliLocked: isChilliLocked,
                poriyalSelection: poriyalSelection,
                isPoriyalLocked: false
              }),
              totalDiet: manualTotalDiet,
              totalSelfFood: manualTotalSelfFood,
              totalEgg: manualTotalEgg
            };
            fetch(`${API_BASE_URL}/api/diet/manual`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            }).catch(e => console.warn('Backend sync warning on poriyal unlock', e));
          } catch (e) {
            console.warn('Backend sync warning on poriyal unlock', e);
          }
        } else if (otpUnlockTarget === 'ALL') {
          // Unlock all rows and workflow steps
          const unlocked = manualRows.map(r => ({ ...r, isLocked: false }));
          setManualRows(unlocked);
          setIsDietLocked(false);
          setIsPoriyalLocked(false);
          saveStoredManualDiet(selectedDate, unlocked);
          saveStoredManualDietLock(selectedDate, false);
          saveStoredPoriyalLock(selectedDate, false);
          setSaveSuccessMsg('🔓 அனுமதி சரிபார்க்கப்பட்டது! உணவு விவரங்கள் அன்லாக் செய்யப்பட்டன! (Diet workflow & ward records unlocked for editing!)');

          try {
            const payload = {
              date: selectedDate,
              dataJson: JSON.stringify({
                rows: unlocked,
                calculationMethod: calculationMethod,
                directTotals: directTotals,
                excludedItemIds: excludedItemIds,
                isLocked: false,
                chilliSetCount: chilliSetCount,
                isChilliLocked: isChilliLocked,
                poriyalSelection: poriyalSelection,
                isPoriyalLocked: false
              }),
              totalDiet: manualTotalDiet,
              totalSelfFood: manualTotalSelfFood,
              totalEgg: manualTotalEgg
            };
            fetch(`${API_BASE_URL}/api/diet/manual`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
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
          setSaveSuccessMsg(`🔓 அனுமதி சரிபார்க்கப்பட்டது! வார்டு "${targetWard}" மட்டும் அன்லாக் செய்யப்பட்டது! (Ward "${targetWard}" unlocked for editing!)`);
        }

        setShowUnlockOtpModal(false);
        setOtpInput('');
        setOtpSent(false);
        setTimeout(() => setSaveSuccessMsg(''), 4500);
      } else {
        setOtpError(data.message || 'தவறான OTP! தயவுசெய்து மீண்டும் முயற்சிக்கவும் (Invalid OTP)');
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

      const formattedDate = selectedDate.split('-').reverse().join('-');

      const tableHeaders = [['Sl.No', 'Ward Name', 'Diet Count', 'Self Food', 'Egg Required', 'Remarks']];
      
      const tableBody = manualRows.map((r, idx) => [
        idx + 1,
        r.wardName || `Ward ${idx + 1}`,
        r.dietCount ?? 0,
        r.selfFoodCount ?? 0,
        r.eggCount ?? 0,
        r.remarks || ''
      ]);

      tableBody.push([
        'Total',
        '',
        manualTotalDiet,
        manualTotalSelfFood,
        manualTotalEgg,
        ''
      ]);

      const callAutoTable = (options) => {
        if (typeof autoTable === 'function') {
          autoTable(doc, options);
        } else if (typeof doc.autoTable === 'function') {
          doc.autoTable(options);
        }
      };

      const renderOneCopy = (startY) => {
        // 1. Hospital Header Banner
        doc.setFillColor(15, 59, 140); // #0f3b8c
        doc.rect(8, startY, 194, 12.5, 'F');

        // Title
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(255, 255, 255);
        doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, startY + 5.2, { align: 'center' });

        // Subtitle
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.text(`WARD WISE DIET DETAILS (MANUAL ENTRY)   |   Date: ${formattedDate} (As of 4:00 PM)`, 105, startY + 9.8, { align: 'center' });

        // Top Summary Bar
        doc.setFillColor(10, 42, 102); // #0a2a66
        doc.rect(8, startY + 12.5, 194, 5.2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);
        doc.text(`TOTAL DIET: ${manualTotalDiet}       |       TOTAL SELF FOOD: ${manualTotalSelfFood}       |       TOTAL EGGS: ${manualTotalEgg}`, 105, startY + 16.2, { align: 'center' });

        // 2. Table
        callAutoTable({
          startY: startY + 18.2,
          margin: { left: 8, right: 8 },
          head: tableHeaders,
          body: tableBody,
          theme: 'grid',
          pageBreak: 'avoid',
          headStyles: {
            fillColor: [241, 245, 249],
            textColor: [15, 59, 140],
            fontStyle: 'bold',
            fontSize: 7.2,
            halign: 'center',
            lineColor: [203, 213, 225],
            lineWidth: 0.15,
            cellPadding: 1.0
          },
          styles: {
            fontSize: 6.8,
            cellPadding: 0.85,
            lineColor: [203, 213, 225],
            lineWidth: 0.15,
            valign: 'middle'
          },
          columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 54, halign: 'left' },
            2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
            3: { cellWidth: 26, halign: 'center' },
            4: { cellWidth: 26, halign: 'center' },
            5: { cellWidth: 50, halign: 'left' }
          },
          didParseCell: function(data) {
            if (data.row.index === tableBody.length - 1) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.fillColor = [238, 242, 255];
              data.cell.styles.textColor = [15, 59, 140];
            }
          }
        });

        // 3. Official 3-Designation Signature Block in Red with Dedicated Signing Space matching Image 2
        let sigY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : startY + 80) + 8.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(220, 38, 38); // #dc2626 RED!

        const sigWidth = 38;
        doc.setDrawColor(220, 38, 38);
        if (typeof doc.setLineDashPattern === 'function') {
          doc.setLineDashPattern([1.5, 1.5], 0);
        }

        // RC
        doc.line(16, sigY, 16 + sigWidth, sigY);
        doc.text('RC', 16 + sigWidth / 2, sigY + 4.5, { align: 'center' });

        // OS
        doc.line(84, sigY, 84 + sigWidth, sigY);
        doc.text('OS', 84 + sigWidth / 2, sigY + 4.5, { align: 'center' });

        // JAO (or) CMO
        doc.line(148, sigY, 148 + sigWidth + 6, sigY);
        doc.text('JAO   (or)   CMO', 148 + (sigWidth + 6) / 2, sigY + 4.5, { align: 'center' });

        if (typeof doc.setLineDashPattern === 'function') {
          doc.setLineDashPattern([], 0); // reset dash pattern
        }
      };

      // TOP HALF COPY (Starts at Y = 7mm)
      renderOneCopy(7);

      // MIDDLE SEPARATION / CUTTING LINE AT Y = 148.5mm
      doc.setDrawColor(180, 180, 180);
      if (typeof doc.setLineDashPattern === 'function') {
        doc.setLineDashPattern([2, 2], 0);
      }
      doc.line(8, 148.5, 202, 148.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(140, 140, 140);
      doc.text('- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - ✂ Cut Here ✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -', 105, 147.8, { align: 'center' });
      if (typeof doc.setLineDashPattern === 'function') {
        doc.setLineDashPattern([], 0);
      }

      // BOTTOM HALF COPY (Starts at Y = 153mm)
      renderOneCopy(153);

      // Guarantee single A4 page
      while (doc.internal.getNumberOfPages() > 1) {
        doc.deletePage(doc.internal.getNumberOfPages());
      }

      doc.save(`Hospital-Ward-Diet-2in1-${formattedDate}.pdf`);
    } catch (err) {
      alert('Error generating PDF: ' + err.message);
    }
  };

  // Unit priority rank: Kg -> Lr (Litre) -> Nos -> other
  const getUnitRank = (unit) => {
    const u = String(unit || '').toLowerCase().trim();
    if (u === 'kg' || u === 'kilogram') return 1;
    if (u === 'litre' || u === 'lr' || u === 'ltr' || u === 'l') return 2;
    if (u === 'nos' || u === 'no' || u === 'number') return 3;
    return 4;
  };

  // Unit display format: Kg, Lr, Nos
  const formatUnitDisplay = (unit) => {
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

  // Format quantity with 3 decimal places e.g. 0.800, 40.000, 195.000
  const formatQty = (val) => {
    if (val === null || val === undefined || val === '') return '0.000';
    const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
    if (isNaN(num)) return '0.000';
    return num.toFixed(3);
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
        const count = isEggItem ? manualTotalEgg : manualTotalDiet;
        const perPerson = typeof item.perPersonQty === 'number'
          ? item.perPersonQty
          : (item.isPoriyal ? 0.100 : (parseFloat(String(item.perPersonQty || '0')) || 0));
        const wRate = Number(item.wastageRate) || 0;

        let reqVal = typeof item.requiredVal === 'number' && item.requiredVal > 0
          ? item.requiredVal
          : parseFloat(String(item.requiredFormatted || item.requiredQty || '0').replace(/,/g, '')) || 0;
        let wastVal = typeof item.wastageVal === 'number' && item.wastageVal > 0
          ? item.wastageVal
          : parseFloat(String(item.wastageFormatted || item.wastageQty || '0').replace(/,/g, '')) || 0;
        let supVal = typeof item.supplyVal === 'number' && item.supplyVal > 0
          ? item.supplyVal
          : parseFloat(String(item.supplyFormatted || item.totalQty || item.roundedQty || '0').replace(/,/g, '')) || 0;

        // Fallback calculation if values were not yet computed for positive counts
        if (supVal <= 0.00001 && !item.isChilliGrinding && count > 0 && perPerson > 0) {
          reqVal = count * perPerson;
          wastVal = reqVal * wRate;
          supVal = reqVal + wastVal;
        }

        const reqFmt = formatQty(reqVal);
        const wastFmt = wastVal > 0.00001 ? formatQty(wastVal) : '—';
        const supFmt = formatQty(supVal);

        return {
          ...item,
          unit: formatUnitDisplay(item.unit),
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
        const rankA = getUnitRank(a.unit);
        const rankB = getUnitRank(b.unit);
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
      alert('⚠️ நோயாளிகள் / முட்டை எண்ணிக்கை 0 ஆக உள்ளது (Value = 0). எனவே மின்னஞ்சல் அனுப்ப முடியாது!\n\n(Diet & Egg counts are 0. Cannot send zero-quantity email report.)');
      return;
    }

    const c1Items = prepareEmailItemsForContractor('1');
    const c2Items = prepareEmailItemsForContractor('2');
    const targetItems = activeTab === '1'
      ? c1Items
      : (activeTab === '2' ? c2Items : [...c1Items, ...c2Items]);

    if (targetItems.length === 0) {
      alert('⚠️ இந்த அறிக்கையில் கணக்கிடப்பட்ட உணவுப் பொருட்கள் அளவு 0 ஆக உள்ளதால் (Value = 0) மின்னஞ்சல் அனுப்ப முடியாது!');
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
      alert('PDF Preview உருவாக்குவதில் பிழை: ' + err.message);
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
        errorMsg: '⚠️ இந்த அறிக்கை ஏற்கனவே அனுப்பப்பட்டுள்ளது! மீண்டும் அனுப்ப கீழே உள்ள Duplicate Send உறுதிப்படுத்தல் பெட்டியை (Checkbox) டிக் செய்யவும்.'
      }));
      return;
    }

    const cleanTo = String(toEmail || '').trim();
    if (!cleanTo || !cleanTo.includes('@')) {
      setEmailConfirmModalData(prev => ({
        ...prev,
        errorMsg: '⚠️ செல்லுபடியாகும் To Email Address உள்ளிடவும்!'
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
        const errText = data.error || data.message || 'மின்னஞ்சல் அனுப்புவதில் பிழை ஏற்பட்டது';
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
        errorMsg: 'மின்னஞ்சல் அனுப்புவதில் பிழை ஏற்பட்டது: ' + err.message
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
          const slNo = idx + 1;
          const itemName = cleanTamilName(item.itemName);
          const unit = formatUnitDisplay(item.unit);
          const reqVal = parseFloat(item.requiredFormatted || 0);
          const wastVal = item.wastageFormatted && parseFloat(item.wastageFormatted) > 0 ? parseFloat(item.wastageFormatted) : '—';
          const toReqVal = parseFloat(item.supplyFormatted || 0);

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
          const rankA = getUnitRank(a.unit);
          const rankB = getUnitRank(b.unit);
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
          const rankA = getUnitRank(a.unit);
          const rankB = getUnitRank(b.unit);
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
          const rankA = getUnitRank(a.unit);
          const rankB = getUnitRank(b.unit);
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

  const formattedSelectedDate = selectedDate.split('-').reverse().join('-');

  return (
    <div style={{ padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', width: '100%', boxSizing: 'border-box' }} className="diet-list-section">
      
      {/* =========================================================================================
          HOSPITAL DIET MODULE – 6-STEP WORKFLOW & CONTROL DESIGN (படி 1/6 முதல் படி 6/6 வரை)
          அரசு மருத்துவமனை, விருத்தாசலம் | GOVERNMENT HOSPITAL, VIRUDHACHALAM
      ========================================================================================= */}
      {(() => {
        const displayDateSlash = (() => {
          const parts = (selectedDate || '').split('-');
          return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : selectedDate;
        })();

        // Mandatory Section 2 Rule: Deduplicate existing database Vegetable labels by primary key (id) without modifying label text
        const uniqueDatabaseVegetables = Array.from(
          new Map((poriyalConfig.availableVegetables || []).map(v => [v.id, v])).values()
        );
        const selectedVegId = poriyalSelection?.id || poriyalSelection?.vegId || poriyalConfig.defaultVegetable.id;

        const applyTypedDate = (raw, inputEl) => {
          if (isDietLocked) return;
          const match = (raw || '').trim().match(/^(\d{1,2})[./\-](\d{1,2})[./\-](\d{4})$/);
          if (match) {
            const dd = String(match[1]).padStart(2, '0');
            const mm = String(match[2]).padStart(2, '0');
            const yyyy = parseInt(match[3], 10);
            if (yyyy < 2020 || yyyy > 2035) {
              if (inputEl) {
                inputEl.style.borderColor = '#dc2626';
                setTimeout(() => { inputEl.style.borderColor = '#93c5fd'; }, 2000);
              }
              return;
            }
            const iso = `${yyyy}-${mm}-${dd}`;
            const d = new Date(iso);
            if (!isNaN(d.getTime()) && d.getFullYear() === yyyy) {
              setSelectedDate(iso);
              if (inputEl) inputEl.value = '';
            }
          }
        };

        return (
          <div
            className="no-print"
            style={{
              background: 'linear-gradient(180deg, #eff6ff 0%, #f8fafc 100%)',
              borderRadius: '14px',
              border: '2px solid #1e40af',
              boxShadow: '0 6px 20px rgba(15, 59, 140, 0.12)',
              overflow: 'hidden',
              marginBottom: '1.35rem'
            }}
          >
            {/* Top Hospital Banner matching UI Design */}
            <div
              style={{
                background: 'linear-gradient(90deg, #0a2a66 0%, #1e40af 55%, #0f3b8c 100%)',
                color: '#ffffff',
                padding: '0.75rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                borderBottom: '3px solid #facc15'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '0.35rem 0.5rem', fontSize: '1.45rem', lineHeight: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>
                  🏥
                </div>
                <div>
                  <div style={{ fontWeight: 900, fontSize: '1.08rem', letterSpacing: '0.3px', color: '#ffffff' }}>
                    அரசு மருத்துவமனை, விருத்தாசலம்
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.78rem', color: '#dbeafe', letterSpacing: '0.6px' }}>
                    GOVERNMENT HOSPITAL, VIRUDHACHALAM
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', borderLeft: '2px solid rgba(255,255,255,0.25)', borderRight: '2px solid rgba(255,255,255,0.25)', padding: '0 1.1rem' }}>
                <span style={{ fontSize: '1.5rem' }}>🛎️</span>
                <div>
                  <div style={{ fontWeight: 900, fontSize: '1.1rem', color: '#fef08a' }}>
                    உணவு வழங்கல் (Diet) தொகுதி
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#e0f2fe' }}>
                    Hospital Diet Module
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div
                  style={{
                    backgroundColor: '#fef9c3',
                    color: '#713f12',
                    border: '2px solid #facc15',
                    borderRadius: '10px',
                    padding: '0.3rem 0.85rem',
                    fontWeight: 900,
                    fontSize: '0.82rem',
                    textAlign: 'center',
                    lineHeight: 1.25
                  }}
                >
                  <div>படிநிலை 1 முதல் 6 வரை</div>
                  <div>செயல்முறை (Workflow)</div>
                </div>

                <div
                  style={{
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    border: '1.5px solid #60a5fa',
                    borderRadius: '10px',
                    padding: '0.45rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.95rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <span>📅</span>
                  <span>தேதி : {displayDateSlash}</span>
                </div>
              </div>
            </div>

            {/* Subtitle Ribbon */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '0.55rem 1rem 0.2rem 1rem' }}>
              <div
                style={{
                  background: 'linear-gradient(90deg, #fef9c3 0%, #fde68a 50%, #fef9c3 100%)',
                  color: '#1e293b',
                  border: '1.5px solid #eab308',
                  borderRadius: '999px',
                  padding: '0.3rem 1.5rem',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  boxShadow: '0 2px 4px rgba(234, 179, 8, 0.15)',
                  textAlign: 'center'
                }}
              >
                உணவு பொறுப்பதிவுக்கு எளிய படிநிலை செயல்முறை – சின்னச் சின்ன உரையாடல் (Dialog) விண்டோக்கள்
              </div>
            </div>

            {/* =========================================================================
                ROW 1: STEP 1/6, STEP 2/6, STEP 3/6 DIALOG CARDS
            ========================================================================= */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(295px, 1fr))',
                gap: '0.9rem',
                padding: '0.75rem 1rem'
              }}
            >
              {/* -------------------- படி 1 / 6 : உணவு வழங்க வேண்டிய நாள் தேர்வு -------------------- */}
              <div
                onClick={() => setActiveWorkflowStep(1)}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: activeWorkflowStep === 1 ? '2.5px solid #1d4ed8' : '2px solid #93c5fd',
                  boxShadow: activeWorkflowStep === 1 ? '0 6px 16px rgba(29, 78, 216, 0.18)' : '0 2px 8px rgba(15, 23, 42, 0.06)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 100%)',
                      color: '#ffffff',
                      padding: '0.45rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.15rem' }}>📅</span>
                      <span style={{ backgroundColor: '#0f172a', color: '#facc15', padding: '0.15rem 0.55rem', borderRadius: '999px', fontWeight: 900, fontSize: '0.78rem' }}>
                        படி 1 / 6
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '0.88rem' }}>
                        உணவு வழங்க வேண்டிய நாள் தேர்வு
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem 0.9rem' }}>
                    <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '8px', padding: '0.45rem 0.65rem', marginBottom: '0.55rem' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#9a3412' }}>கேள்வி :</div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#1e293b' }}>
                        எந்த தேதிக்கு உணவு வழங்க வேண்டும் ?
                      </div>
                    </div>

                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1e3a8a', marginBottom: '0.4rem' }}>
                      பதில் : தேதி தேர்வு செய்யவும் (DD/MM/YYYY)
                    </div>

                    {/* Hidden Native Date Picker */}
                    <input
                      ref={datePickerRef}
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) {
                          setSelectedDate(e.target.value);
                          setActiveWorkflowStep(2);
                        }
                      }}
                      style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
                    />

                    {/* Display Box (DD/MM/YYYY) */}
                    <div
                      onClick={() => {
                        if (datePickerRef.current) {
                          try { datePickerRef.current.showPicker(); } catch (_) { datePickerRef.current.click(); }
                        }
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: '#f0f9ff',
                        border: '2px solid #3b82f6',
                        borderRadius: '8px',
                        padding: '0.45rem 0.85rem',
                        cursor: 'pointer',
                        userSelect: 'none',
                        marginBottom: '0.45rem'
                      }}
                      title="கிளிக் செய்து தேதி மாற்றவும் (DD/MM/YYYY)"
                    >
                      <span style={{ fontSize: '1.15rem' }}>📅</span>
                      <span style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f3b8c', fontFamily: 'monospace', letterSpacing: '1px' }}>
                        {displayDateSlash}
                      </span>
                      <span style={{ fontSize: '1.15rem' }}>🗓️</span>
                    </div>

                    {/* Quick manual DD/MM/YYYY entry */}
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder="DD/MM/YYYY தட்டச்சு செய்து Enter"
                        maxLength={10}
                        onKeyDown={(e) => { if (e.key === 'Enter') applyTypedDate(e.target.value, e.target); }}
                        style={{
                          flex: 1,
                          padding: '0.3rem 0.55rem',
                          borderRadius: '6px',
                          border: '1px solid #93c5fd',
                          fontSize: '0.78rem',
                          fontFamily: 'monospace',
                          color: '#0f3b8c',
                          backgroundColor: '#f8fafc'
                        }}
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          const inp = e.currentTarget.previousSibling;
                          applyTypedDate(inp.value, inp);
                        }}
                        style={{
                          padding: '0.3rem 0.6rem',
                          backgroundColor: '#1e40af',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '6px',
                          fontWeight: 800,
                          fontSize: '0.75rem',
                          cursor: 'pointer'
                        }}
                      >
                        செல்
                      </button>
                    </div>
                  </div>
                </div>

                {/* Dialog Footer Buttons */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.9rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const today = new Date();
                      const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                      setSelectedDate(iso);
                    }}
                    style={{
                      padding: '0.35rem 0.85rem',
                      borderRadius: '999px',
                      border: '1.5px solid #ef4444',
                      backgroundColor: '#fef2f2',
                      color: '#dc2626',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    ✕ ரத்து
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveWorkflowStep(2);
                    }}
                    style={{
                      padding: '0.35rem 1rem',
                      borderRadius: '999px',
                      border: '1.5px solid #15803d',
                      background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    அடுத்தது →
                  </button>
                </div>
              </div>

              {/* -------------------- படி 2 / 6 : உணவு கணக்கீட்டு முறை தேர்வு -------------------- */}
              <div
                onClick={() => setActiveWorkflowStep(2)}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: activeWorkflowStep === 2 ? '2.5px solid #1d4ed8' : '2px solid #93c5fd',
                  boxShadow: activeWorkflowStep === 2 ? '0 6px 16px rgba(29, 78, 216, 0.18)' : '0 2px 8px rgba(15, 23, 42, 0.06)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 100%)',
                      color: '#ffffff',
                      padding: '0.45rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.15rem' }}>⚙️</span>
                      <span style={{ backgroundColor: '#0f172a', color: '#facc15', padding: '0.15rem 0.55rem', borderRadius: '999px', fontWeight: 900, fontSize: '0.78rem' }}>
                        படி 2 / 6
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '0.88rem' }}>
                        உணவு கணக்கீட்டு முறை தேர்வு
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem 0.9rem' }}>
                    <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '8px', padding: '0.4rem 0.65rem', marginBottom: '0.45rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#9a3412' }}>கேள்வி : </span>
                      <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#1e293b' }}>
                        உணவு எண்ணிக்கை எந்த முறையில் பதிவு செய்வது ?
                      </span>
                    </div>

                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e3a8a', marginBottom: '0.4rem' }}>
                      பதில் : கீழ்க்காணும் முறைகளில் ஒன்றை தேர்வு செய்யவும்.
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                      {/* Option 1: Ward-wise Auto */}
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.4rem 0.65rem',
                          borderRadius: '8px',
                          border: calculationMethod === 'WARD_AUTO' ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                          backgroundColor: calculationMethod === 'WARD_AUTO' ? '#f0fdf4' : '#f8fafc',
                          cursor: isDietLocked ? 'not-allowed' : 'pointer',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          color: '#0f172a'
                        }}
                      >
                        <input
                          type="radio"
                          name="dietCalculationMethod"
                          disabled={isDietLocked}
                          checked={calculationMethod === 'WARD_AUTO'}
                          onChange={() => handleSelectCalculationMethod('WARD_AUTO')}
                          style={{ accentColor: '#16a34a', width: '16px', height: '16px', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                        />
                        <span>
                          வார்டு வாரியாக கணக்கீடு <strong style={{ color: '#dc2626' }}>(Auto)</strong>{' '}
                          <span style={{ color: '#15803d', fontSize: '0.76rem' }}>(பரிந்துரைக்கப்படுகிறது)</span>
                        </span>
                      </label>

                      {/* Option 2: Direct Manual Total Entry */}
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.4rem 0.65rem',
                          borderRadius: '8px',
                          border: calculationMethod === 'DIRECT_TOTAL' ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                          backgroundColor: calculationMethod === 'DIRECT_TOTAL' ? '#eff6ff' : '#f8fafc',
                          cursor: isDietLocked ? 'not-allowed' : 'pointer',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          color: '#0f172a'
                        }}
                      >
                        <input
                          type="radio"
                          name="dietCalculationMethod"
                          disabled={isDietLocked}
                          checked={calculationMethod === 'DIRECT_TOTAL'}
                          onChange={() => handleSelectCalculationMethod('DIRECT_TOTAL')}
                          style={{ accentColor: '#2563eb', width: '16px', height: '16px', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                        />
                        <span>மொத்த எண்ணிக்கை – அனைத்து வார்டுக்கும் சேர்த்து</span>
                      </label>

                      {/* Option 3: Ward-wise Manual */}
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.4rem 0.65rem',
                          borderRadius: '8px',
                          border: calculationMethod === 'WARD_MANUAL' ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                          backgroundColor: calculationMethod === 'WARD_MANUAL' ? '#eff6ff' : '#f8fafc',
                          cursor: isDietLocked ? 'not-allowed' : 'pointer',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          color: '#0f172a'
                        }}
                      >
                        <input
                          type="radio"
                          name="dietCalculationMethod"
                          disabled={isDietLocked}
                          checked={calculationMethod === 'WARD_MANUAL'}
                          onChange={() => handleSelectCalculationMethod('WARD_MANUAL')}
                          style={{ accentColor: '#2563eb', width: '16px', height: '16px', cursor: isDietLocked ? 'not-allowed' : 'pointer' }}
                        />
                        <span>மனுவல் பதிவு – வார்டு வாரியாக தனித்தனியாக</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Dialog Footer Buttons */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.9rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveWorkflowStep(1);
                    }}
                    style={{
                      padding: '0.35rem 0.85rem',
                      borderRadius: '999px',
                      border: '1.5px solid #94a3b8',
                      backgroundColor: '#ffffff',
                      color: '#1e3a8a',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    ← முந்தைய
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveWorkflowStep(3);
                    }}
                    style={{
                      padding: '0.35rem 1rem',
                      borderRadius: '999px',
                      border: '1.5px solid #15803d',
                      background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    அடுத்தது →
                  </button>
                </div>
              </div>

              {/* -------------------- படி 3 / 6 : காய்கறி வகை தேர்வு -------------------- */}
              <div
                onClick={() => setActiveWorkflowStep(3)}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: activeWorkflowStep === 3 ? '2.5px solid #15803d' : '2px solid #86efac',
                  boxShadow: activeWorkflowStep === 3 ? '0 6px 16px rgba(21, 128, 61, 0.18)' : '0 2px 8px rgba(15, 23, 42, 0.06)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div
                    style={{
                      background: 'linear-gradient(90deg, #14532d 0%, #16a34a 100%)',
                      color: '#ffffff',
                      padding: '0.45rem 0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.15rem' }}>🥗</span>
                      <span style={{ backgroundColor: '#052e16', color: '#facc15', padding: '0.15rem 0.55rem', borderRadius: '999px', fontWeight: 900, fontSize: '0.78rem' }}>
                        படி 3 / 6
                      </span>
                      <span style={{ fontWeight: 900, fontSize: '0.88rem' }}>
                        காய்கறி வகை தேர்வு
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem 0.9rem' }}>
                    <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '8px', padding: '0.4rem 0.65rem', marginBottom: '0.45rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#9a3412' }}>கேள்வி : </span>
                      <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#1e293b' }}>
                        இன்று வழங்க வேண்டிய காய்கறி வகை எது ?
                      </span>
                    </div>

                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#14532d', marginBottom: '0.4rem' }}>
                      பதில் : காய்கறி வகையை தேர்வு செய்யவும்.
                    </div>

                    {/* Mandatory Section 2 List Box: Existing Unique Database Labels ONLY, mapped by ID */}
                    <div style={{ marginBottom: '0.45rem' }}>
                      <select
                        disabled={isPoriyalLocked || isDietLocked}
                        value={selectedVegId}
                        onChange={(e) => handleUpdatePoriyalVeg(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.75rem',
                          borderRadius: '8px',
                          border: (isPoriyalLocked || isDietLocked) ? '2px solid #cbd5e1' : '2px solid #16a34a',
                          backgroundColor: (isPoriyalLocked || isDietLocked) ? '#f1f5f9' : '#fefce8',
                          color: '#0f172a',
                          fontWeight: 900,
                          fontSize: '0.92rem',
                          cursor: (isPoriyalLocked || isDietLocked) ? 'not-allowed' : 'pointer',
                          outline: 'none'
                        }}
                      >
                        {uniqueDatabaseVegetables.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div
                      style={{
                        backgroundColor: '#fef9c3',
                        border: '1px solid #fde047',
                        borderRadius: '8px',
                        padding: '0.35rem 0.65rem',
                        textAlign: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        color: '#854d0e'
                      }}
                    >
                      <div>✅ List already added ({uniqueDatabaseVegetables.length} வகைகள் - Unique DB Labels)</div>
                      <div style={{ color: '#1e293b', fontSize: '0.72rem', marginTop: '2px' }}>
                        பொதுவான காய்கறி பட்டியலில் ஏற்கனவே சேர்க்கப்பட்டுள்ளது. ({poriyalConfig.contractorShortName} · தேவையான அளவு: {poriyalSupply.totalQtyFormatted} Kg)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dialog Footer Buttons */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.9rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveWorkflowStep(2);
                    }}
                    style={{
                      padding: '0.35rem 0.85rem',
                      borderRadius: '999px',
                      border: '1.5px solid #94a3b8',
                      backgroundColor: '#ffffff',
                      color: '#1e3a8a',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    ← முந்தைய
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveWorkflowStep(4);
                    }}
                    style={{
                      padding: '0.35rem 1rem',
                      borderRadius: '999px',
                      border: '1.5px solid #15803d',
                      background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    அடுத்தது →
                  </button>
                </div>
              </div>
            </div>

            {/* =========================================================================
                ROW 2: STEP 4/6 – வார்டு வாரியாக உணவு விவரம் பதிவு (ENTER DIET DETAILS)
            ========================================================================= */}
            <div
              style={{
                margin: '0.25rem 1rem 0.85rem 1rem',
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '2.5px solid #7e22ce',
                boxShadow: '0 4px 14px rgba(126, 34, 206, 0.12)',
                overflow: 'hidden'
              }}
            >
              {/* Step 4/6 Header Bar */}
              <div
                style={{
                  background: 'linear-gradient(90deg, #6b21a8 0%, #9333ea 55%, #7e22ce 100%)',
                  color: '#ffffff',
                  padding: '0.55rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.25rem' }}>👥</span>
                  <span style={{ backgroundColor: '#3b0764', color: '#facc15', padding: '0.2rem 0.65rem', borderRadius: '999px', fontWeight: 900, fontSize: '0.82rem' }}>
                    படி 4 / 6
                  </span>
                  <span style={{ fontWeight: 900, fontSize: '0.98rem' }}>
                    வார்டு வாரியாக உணவு விவரம் பதிவு
                  </span>
                  <span style={{ fontSize: '0.78rem', color: '#f3e8ff', fontWeight: 700 }}>
                    (படி 2/6-ல் தேர்வு செய்யப்பட்ட முறையின் அடிப்படையில் கீழ்க்காணும் மூன்று முறைகளில் உரிய அட்டவணை மட்டும் செயல்படும்)
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setShowAllThreeStep4Tables(prev => !prev)}
                    style={{
                      padding: '0.28rem 0.75rem',
                      borderRadius: '999px',
                      border: '1.5px solid #facc15',
                      backgroundColor: showAllThreeStep4Tables ? '#facc15' : 'rgba(255,255,255,0.15)',
                      color: showAllThreeStep4Tables ? '#1e293b' : '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.76rem',
                      cursor: 'pointer'
                    }}
                    title="தேர்வு செய்த அட்டவணை மட்டும் / 3 அட்டவணைகளையும் ஒப்பிட்டுப் பார்க்க"
                  >
                    {showAllThreeStep4Tables ? '🎯 தேர்வு செய்த அட்டவணை மட்டும் காட்டு' : '👁️ 3 முறைகளையும் ஒரே திரையில் காட்டு'}
                  </button>
                </div>
              </div>

              {/* Method Selector Pills Bar inside Step 4/6 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  padding: '0.6rem 1rem',
                  backgroundColor: '#faf5ff',
                  borderBottom: '1px solid #e9d5ff'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={isDietLocked}
                    onClick={() => handleSelectCalculationMethod('WARD_AUTO')}
                    style={{
                      padding: '0.38rem 0.9rem',
                      borderRadius: '999px',
                      border: calculationMethod === 'WARD_AUTO' ? '2px solid #1d4ed8' : '1.5px solid #cbd5e1',
                      backgroundColor: calculationMethod === 'WARD_AUTO' ? '#1d4ed8' : '#ffffff',
                      color: calculationMethod === 'WARD_AUTO' ? '#ffffff' : '#334155',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: isDietLocked ? 'not-allowed' : 'pointer'
                    }}
                  >
                    ① வார்டு வாரியாக (Auto) {calculationMethod === 'WARD_AUTO' ? '✓' : ''}
                  </button>

                  <button
                    type="button"
                    disabled={isDietLocked}
                    onClick={() => handleSelectCalculationMethod('WARD_MANUAL')}
                    style={{
                      padding: '0.38rem 0.9rem',
                      borderRadius: '999px',
                      border: calculationMethod === 'WARD_MANUAL' ? '2px solid #1d4ed8' : '1.5px solid #cbd5e1',
                      backgroundColor: calculationMethod === 'WARD_MANUAL' ? '#1d4ed8' : '#ffffff',
                      color: calculationMethod === 'WARD_MANUAL' ? '#ffffff' : '#334155',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: isDietLocked ? 'not-allowed' : 'pointer'
                    }}
                  >
                    ② வார்டு வாரியாக (Manual) {calculationMethod === 'WARD_MANUAL' ? '✓' : ''}
                  </button>

                  <button
                    type="button"
                    disabled={isDietLocked}
                    onClick={() => handleSelectCalculationMethod('DIRECT_TOTAL')}
                    style={{
                      padding: '0.38rem 0.9rem',
                      borderRadius: '999px',
                      border: calculationMethod === 'DIRECT_TOTAL' ? '2px solid #1d4ed8' : '1.5px solid #cbd5e1',
                      backgroundColor: calculationMethod === 'DIRECT_TOTAL' ? '#1d4ed8' : '#ffffff',
                      color: calculationMethod === 'DIRECT_TOTAL' ? '#ffffff' : '#334155',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: isDietLocked ? 'not-allowed' : 'pointer'
                    }}
                  >
                    ③ Direct Manual Total Entry {calculationMethod === 'DIRECT_TOTAL' ? '✓' : ''}
                  </button>
                </div>

                {/* Mandatory Rule: "அனைத்தையும் அழிக்க (Clear All)" Button provided ONLY in Ward-wise Manual method */}
                {calculationMethod === 'WARD_MANUAL' && (
                  <button
                    type="button"
                    disabled={isDietLocked}
                    onClick={handleClearAllManualWards}
                    style={{
                      padding: '0.38rem 0.95rem',
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: isDietLocked ? '#f1f5f9' : '#fef2f2',
                      color: isDietLocked ? '#94a3b8' : '#dc2626',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: isDietLocked ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                    title="வார்டு வாரியாக கையால் பதிவு செய்யப்பட்ட அனைத்து எண்ணிக்கைகளையும் 0 ஆக அழிக்க"
                  >
                    🧹 அனைத்தையும் அழிக்க (Clear All)
                  </button>
                )}
              </div>

              {/* Step 4/6 Table Panels */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: showAllThreeStep4Tables ? 'repeat(auto-fit, minmax(310px, 1fr))' : '1fr',
                  gap: '0.9rem',
                  padding: '0.85rem 1rem'
                }}
              >
                {/* ==================== PANEL 1: ① வார்டு வாரியாக (Auto) ==================== */}
                {(calculationMethod === 'WARD_AUTO' || showAllThreeStep4Tables) && (
                  <div
                    style={{
                      border: calculationMethod === 'WARD_AUTO' ? '2.5px solid #2563eb' : '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      backgroundColor: '#ffffff',
                      overflow: 'hidden',
                      opacity: calculationMethod === 'WARD_AUTO' ? 1 : 0.85
                    }}
                  >
                    <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.45rem 0.85rem', fontWeight: 900, fontSize: '0.88rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>① வார்டு வாரியாக (Auto)</span>
                      {calculationMethod === 'WARD_AUTO' && (
                        <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 900 }}>
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div style={{ backgroundColor: '#f0fdf4', borderBottom: '1px solid #bbf7d0', padding: '0.45rem 0.75rem', fontSize: '0.78rem', fontWeight: 800, color: '#14532d', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span>⚙️</span>
                      <span>குறிப்பு : மருத்துவப் பதிவு (Active Patient) அடிப்படையில் வார்டு வாரியாக எண்ணிக்கை தானாக (Auto) பெறப்படும்.</span>
                    </div>
                    <div style={{ maxHeight: showAllThreeStep4Tables ? '290px' : '360px', overflowY: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff', position: 'sticky', top: 0, zIndex: 2 }}>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center', width: '44px' }}>Sl.No</th>
                            <th style={{ padding: '0.45rem 0.5rem', border: '1px solid #3b82f6', textAlign: 'left' }}>வார்டு பெயர்</th>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center' }}>நோயாளிகள் (டயட் கணக்கு)</th>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center' }}>முட்டை எண்ணிக்கை</th>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center' }}>தனியார் உணவு (Self Food)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {autoDietRows.map((r, idx) => (
                            <tr key={r.id || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                              <td style={{ padding: '0.38rem', textAlign: 'center', fontWeight: 800, color: '#334155' }}>{idx + 1}</td>
                              <td style={{ padding: '0.38rem 0.5rem', fontWeight: 800, color: '#0f172a' }}>{r.wardName}</td>
                              <td style={{ padding: '0.38rem', textAlign: 'center' }}>
                                <span style={{ display: 'inline-block', minWidth: '54px', backgroundColor: '#dbeafe', color: '#1e40af', fontWeight: 900, padding: '2px 8px', borderRadius: '6px' }}>
                                  {Number(r.dietCount) || 0}
                                </span>
                              </td>
                              <td style={{ padding: '0.38rem', textAlign: 'center' }}>
                                <span style={{ display: 'inline-block', minWidth: '54px', backgroundColor: '#fef3c7', color: '#92400e', fontWeight: 900, padding: '2px 8px', borderRadius: '6px' }}>
                                  {Number(r.eggCount) || 0}
                                </span>
                              </td>
                              <td style={{ padding: '0.38rem', textAlign: 'center' }}>
                                <span style={{ display: 'inline-block', minWidth: '54px', backgroundColor: '#f1f5f9', color: '#334155', fontWeight: 800, padding: '2px 8px', borderRadius: '6px' }}>
                                  {Number(r.selfFoodCount) || 0}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ backgroundColor: '#1e293b', color: '#ffffff', fontWeight: 900 }}>
                            <td colSpan={2} style={{ padding: '0.5rem 0.75rem', textAlign: 'center', fontSize: '0.9rem' }}>மொத்தம்</td>
                            <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                              <span style={{ backgroundColor: '#2563eb', color: '#ffffff', padding: '3px 12px', borderRadius: '6px', fontSize: '0.92rem' }}>
                                {autoTotalDiet}
                              </span>
                            </td>
                            <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                              <span style={{ backgroundColor: '#facc15', color: '#0f172a', padding: '3px 12px', borderRadius: '6px', fontSize: '0.92rem' }}>
                                {autoTotalEgg}
                              </span>
                            </td>
                            <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                              <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '3px 12px', borderRadius: '6px', fontSize: '0.92rem' }}>
                                {autoTotalSelfFood}
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {/* ==================== PANEL 2: ② வார்டு வாரியாக (Manual) ==================== */}
                {(calculationMethod === 'WARD_MANUAL' || showAllThreeStep4Tables) && (
                  <div
                    style={{
                      border: calculationMethod === 'WARD_MANUAL' ? '2.5px solid #2563eb' : '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      backgroundColor: '#ffffff',
                      overflow: 'hidden',
                      opacity: calculationMethod === 'WARD_MANUAL' ? 1 : 0.85
                    }}
                  >
                    <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.45rem 0.85rem', fontWeight: 900, fontSize: '0.88rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <span>② வார்டு வாரியாக (Manual)</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {calculationMethod === 'WARD_MANUAL' && (
                          <button
                            type="button"
                            disabled={isDietLocked}
                            onClick={handleClearAllManualWards}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '6px',
                              border: '1px solid #fecaca',
                              backgroundColor: '#dc2626',
                              color: '#ffffff',
                              fontWeight: 800,
                              fontSize: '0.72rem',
                              cursor: isDietLocked ? 'not-allowed' : 'pointer'
                            }}
                          >
                            🧹 அனைத்தையும் அழிக்க (Clear All)
                          </button>
                        )}
                        {calculationMethod === 'WARD_MANUAL' && (
                          <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 900 }}>
                            ACTIVE
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#f0fdf4', borderBottom: '1px solid #bbf7d0', padding: '0.45rem 0.75rem', fontSize: '0.78rem', fontWeight: 800, color: '#14532d', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span>✏️</span>
                      <span>குறிப்பு : ஒவ்வொரு வார்டுக்கும் நோயாளிகள், முட்டை மற்றும் தனியார் உணவு எண்ணிக்கைகளை கையால் (Manual) உள்ளீடு செய்யவும்.</span>
                    </div>
                    <div style={{ maxHeight: showAllThreeStep4Tables ? '290px' : '360px', overflowY: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff', position: 'sticky', top: 0, zIndex: 2 }}>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center', width: '44px' }}>Sl.No</th>
                            <th style={{ padding: '0.45rem 0.5rem', border: '1px solid #3b82f6', textAlign: 'left' }}>வார்டு பெயர்</th>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center' }}>நோயாளிகள் (டயட் கணக்கு)</th>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center' }}>முட்டை எண்ணிக்கை</th>
                            <th style={{ padding: '0.45rem 0.35rem', border: '1px solid #3b82f6', textAlign: 'center' }}>தனியார் உணவு (Self Food)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {manualRows.map((r, idx) => (
                            <tr key={r.id || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                              <td style={{ padding: '0.32rem', textAlign: 'center', fontWeight: 800, color: '#334155' }}>{idx + 1}</td>
                              <td style={{ padding: '0.32rem 0.5rem', fontWeight: 800, color: '#0f172a' }}>{r.wardName}</td>
                              <td style={{ padding: '0.32rem', textAlign: 'center' }}>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  disabled={isDietLocked}
                                  value={r.dietCount === '' ? '' : r.dietCount}
                                  onChange={(e) => handleCellChange(idx, 'dietCount', e.target.value)}
                                  style={{
                                    width: '68px',
                                    padding: '0.25rem 0.35rem',
                                    textAlign: 'center',
                                    fontWeight: 900,
                                    color: '#1e40af',
                                    backgroundColor: isDietLocked ? '#f1f5f9' : '#eff6ff',
                                    border: '1.5px solid #60a5fa',
                                    borderRadius: '6px'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '0.32rem', textAlign: 'center' }}>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  disabled={isDietLocked}
                                  value={r.eggCount === '' ? '' : r.eggCount}
                                  onChange={(e) => handleCellChange(idx, 'eggCount', e.target.value)}
                                  style={{
                                    width: '68px',
                                    padding: '0.25rem 0.35rem',
                                    textAlign: 'center',
                                    fontWeight: 900,
                                    color: '#92400e',
                                    backgroundColor: isDietLocked ? '#f1f5f9' : '#fffbeb',
                                    border: '1.5px solid #f59e0b',
                                    borderRadius: '6px'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '0.32rem', textAlign: 'center' }}>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  disabled={isDietLocked}
                                  value={r.selfFoodCount === '' ? '' : r.selfFoodCount}
                                  onChange={(e) => handleCellChange(idx, 'selfFoodCount', e.target.value)}
                                  style={{
                                    width: '68px',
                                    padding: '0.25rem 0.35rem',
                                    textAlign: 'center',
                                    fontWeight: 800,
                                    color: '#334155',
                                    backgroundColor: isDietLocked ? '#f1f5f9' : '#ffffff',
                                    border: '1.5px solid #94a3b8',
                                    borderRadius: '6px'
                                  }}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ backgroundColor: '#1e293b', color: '#ffffff', fontWeight: 900 }}>
                            <td colSpan={2} style={{ padding: '0.5rem 0.75rem', textAlign: 'center', fontSize: '0.9rem' }}>மொத்தம்</td>
                            <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                              <span style={{ backgroundColor: '#2563eb', color: '#ffffff', padding: '3px 12px', borderRadius: '6px', fontSize: '0.92rem' }}>
                                {wardManualTotalDiet}
                              </span>
                            </td>
                            <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                              <span style={{ backgroundColor: '#facc15', color: '#0f172a', padding: '3px 12px', borderRadius: '6px', fontSize: '0.92rem' }}>
                                {wardManualTotalEgg}
                              </span>
                            </td>
                            <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                              <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '3px 12px', borderRadius: '6px', fontSize: '0.92rem' }}>
                                {wardManualTotalSelfFood}
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {/* ==================== PANEL 3: ③ Direct Manual Total Entry ==================== */}
                {(calculationMethod === 'DIRECT_TOTAL' || showAllThreeStep4Tables) && (
                  <div
                    style={{
                      border: calculationMethod === 'DIRECT_TOTAL' ? '2.5px solid #2563eb' : '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      backgroundColor: '#ffffff',
                      overflow: 'hidden',
                      opacity: calculationMethod === 'DIRECT_TOTAL' ? 1 : 0.85
                    }}
                  >
                    <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.45rem 0.85rem', fontWeight: 900, fontSize: '0.88rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>③ Direct Manual Total Entry</span>
                      {calculationMethod === 'DIRECT_TOTAL' && (
                        <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 900 }}>
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div style={{ backgroundColor: '#f0fdf4', borderBottom: '1px solid #bbf7d0', padding: '0.45rem 0.75rem', fontSize: '0.78rem', fontWeight: 800, color: '#14532d', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span>🧮</span>
                      <span>குறிப்பு : வார்டு வாரியாக விவரம் தேவையில்லை. மொத்த (Total) எண்ணிக்கைகளை மட்டும் நேரடியாக உள்ளீடு செய்யவும்.</span>
                    </div>
                    <div style={{ padding: '0.75rem' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', border: '1.5px solid #93c5fd' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
                            <th style={{ padding: '0.6rem 0.85rem', border: '1px solid #3b82f6', textAlign: 'left' }}>விவரம்</th>
                            <th style={{ padding: '0.6rem 0.85rem', border: '1px solid #3b82f6', textAlign: 'center', width: '150px' }}>எண்ணிக்கை</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
                            <td style={{ padding: '0.7rem 0.85rem', fontWeight: 900, color: '#0f172a' }}>
                              👥 மொத்த நோயாளிகள் (Total Patients)
                            </td>
                            <td style={{ padding: '0.55rem 0.85rem', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={isDietLocked}
                                value={directTotals.totalPatients}
                                onChange={(e) => handleDirectTotalChange('totalPatients', e.target.value)}
                                style={{
                                  width: '110px',
                                  padding: '0.4rem 0.5rem',
                                  textAlign: 'center',
                                  fontWeight: 900,
                                  fontSize: '1.05rem',
                                  color: '#1e40af',
                                  backgroundColor: isDietLocked ? '#f1f5f9' : '#eff6ff',
                                  border: '2px solid #3b82f6',
                                  borderRadius: '8px'
                                }}
                              />
                            </td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                            <td style={{ padding: '0.7rem 0.85rem', fontWeight: 900, color: '#0f172a' }}>
                              🥚 மொத்த முட்டை எண்ணிக்கை (Total Egg)
                            </td>
                            <td style={{ padding: '0.55rem 0.85rem', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={isDietLocked}
                                value={directTotals.totalEgg}
                                onChange={(e) => handleDirectTotalChange('totalEgg', e.target.value)}
                                style={{
                                  width: '110px',
                                  padding: '0.4rem 0.5rem',
                                  textAlign: 'center',
                                  fontWeight: 900,
                                  fontSize: '1.05rem',
                                  color: '#92400e',
                                  backgroundColor: isDietLocked ? '#f1f5f9' : '#fffbeb',
                                  border: '2px solid #f59e0b',
                                  borderRadius: '8px'
                                }}
                              />
                            </td>
                          </tr>
                          <tr style={{ backgroundColor: '#ffffff' }}>
                            <td style={{ padding: '0.7rem 0.85rem', fontWeight: 900, color: '#0f172a' }}>
                              🍲 தனியார் உணவு (Self Food) – மொத்தம்
                            </td>
                            <td style={{ padding: '0.55rem 0.85rem', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={isDietLocked}
                                value={directTotals.totalSelfFood}
                                onChange={(e) => handleDirectTotalChange('totalSelfFood', e.target.value)}
                                style={{
                                  width: '110px',
                                  padding: '0.4rem 0.5rem',
                                  textAlign: 'center',
                                  fontWeight: 900,
                                  fontSize: '1.05rem',
                                  color: '#334155',
                                  backgroundColor: isDietLocked ? '#f1f5f9' : '#f8fafc',
                                  border: '2px solid #94a3b8',
                                  borderRadius: '8px'
                                }}
                              />
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* =========================================================================
                ROW 3: STEP 5/6 (SAVE & LOCK) AND STEP 6/6 (SEND EMAIL)
            ========================================================================= */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '0.9rem',
                padding: '0 1rem 1rem 1rem'
              }}
            >
              {/* -------------------- படி 5 / 6 : சேமித்தல் மற்றும் பூட்டுதல் -------------------- */}
              <div
                style={{
                  backgroundColor: '#fffbeb',
                  borderRadius: '12px',
                  border: isDietLocked ? '2.5px solid #16a34a' : '2.5px solid #ea580c',
                  boxShadow: '0 4px 12px rgba(234, 88, 12, 0.12)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div
                  style={{
                    background: isDietLocked
                      ? 'linear-gradient(90deg, #15803d 0%, #16a34a 100%)'
                      : 'linear-gradient(90deg, #c2410c 0%, #ea580c 100%)',
                    color: '#ffffff',
                    padding: '0.48rem 0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.15rem' }}>{isDietLocked ? '🔒' : '🔓'}</span>
                    <span style={{ backgroundColor: 'rgba(0,0,0,0.3)', color: '#fef08a', padding: '0.15rem 0.6rem', borderRadius: '999px', fontWeight: 900, fontSize: '0.8rem' }}>
                      படி 5 / 6
                    </span>
                    <span style={{ fontWeight: 900, fontSize: '0.92rem' }}>
                      – சேமித்தல் மற்றும் பூட்டுதல் (Save & Lock)
                    </span>
                  </div>
                </div>

                <div style={{ padding: '0.8rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div
                    style={{
                      flex: 1,
                      minWidth: '220px',
                      backgroundColor: isDietLocked ? '#dcfce7' : '#ffffff',
                      border: isDietLocked ? '1.5px solid #22c55e' : '1.5px solid #fdba74',
                      borderRadius: '8px',
                      padding: '0.55rem 0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem'
                    }}
                  >
                    <span style={{ fontSize: '1.35rem' }}>{isDietLocked ? '✅' : 'ℹ️'}</span>
                    <div style={{ fontSize: '0.83rem', fontWeight: 900, color: isDietLocked ? '#14532d' : '#7c2d12', lineHeight: 1.35 }}>
                      {isDietLocked
                        ? 'உணவு விவரங்கள் வெற்றிகரமாக சேமிக்கப்பட்டு மற்றும் பூட்டப்பட்டுள்ளது. (Locked - மாற்றுவதற்கு OTP அவசியம்)'
                        : `சரிபார்க்கப்பட்டது: நோயாளிகள் ${manualTotalDiet} | முட்டை ${manualTotalEgg} | தனியார் உணவு ${manualTotalSelfFood}. சேமித்து பூட்ட கிளிக் செய்யவும்.`}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {!isDietLocked ? (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={handleSaveAllAndLockWorkflow}
                        style={{
                          padding: '0.55rem 1.15rem',
                          borderRadius: '10px',
                          border: '2px solid #14532d',
                          background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                          color: '#ffffff',
                          fontWeight: 900,
                          fontSize: '0.88rem',
                          cursor: isSaving ? 'wait' : 'pointer',
                          boxShadow: '0 3px 8px rgba(22, 163, 74, 0.3)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        🔒 சேமித்து பூட்டு (Save All & Lock)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOtpUnlockTarget('ALL');
                          setShowUnlockOtpModal(true);
                        }}
                        style={{
                          padding: '0.55rem 1.1rem',
                          borderRadius: '10px',
                          border: '2px solid #991b1b',
                          background: 'linear-gradient(180deg, #ef4444 0%, #dc2626 100%)',
                          color: '#ffffff',
                          fontWeight: 900,
                          fontSize: '0.86rem',
                          cursor: 'pointer',
                          boxShadow: '0 3px 8px rgba(220, 38, 38, 0.3)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                        title="Locked Records-ஐ Edit செய்ய rajaji.gh@gmail.com OTP சரிபார்ப்பு மூலம் திறக்கவும்"
                      >
                        🔓 OTP மூலம் பூட்டைத் திறக்க (Unlock)
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* -------------------- படி 6 / 6 : உணவு தேவைகள் கணக்கினை மின்னஞ்சல் அனுப்புதல் -------------------- */}
              <div
                style={{
                  backgroundColor: '#faf5ff',
                  borderRadius: '12px',
                  border: '2.5px solid #6b21a8',
                  boxShadow: '0 4px 12px rgba(107, 33, 168, 0.12)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(90deg, #581c87 0%, #7e22ce 100%)',
                    color: '#ffffff',
                    padding: '0.48rem 0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>✉️</span>
                  <span style={{ backgroundColor: 'rgba(0,0,0,0.35)', color: '#fef08a', padding: '0.15rem 0.6rem', borderRadius: '999px', fontWeight: 900, fontSize: '0.8rem' }}>
                    படி 6 / 6
                  </span>
                  <span style={{ fontWeight: 900, fontSize: '0.92rem' }}>
                    – உணவு தேவைகள் கணக்கினை மின்னஞ்சல் அனுப்புதல்
                  </span>
                </div>

                <div style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
                  {/* Radio Yes / No */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.4rem 0.75rem',
                        borderRadius: '8px',
                        border: sendEmailChoice === 'YES' ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                        backgroundColor: sendEmailChoice === 'YES' ? '#dcfce7' : '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.82rem',
                        color: '#14532d',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="radio"
                        name="step6SendEmailChoice"
                        checked={sendEmailChoice === 'YES'}
                        onChange={() => setSendEmailChoice('YES')}
                        style={{ accentColor: '#16a34a' }}
                      />
                      <span>ஆம் / அனுப்பு</span>
                    </label>

                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.4rem 0.75rem',
                        borderRadius: '8px',
                        border: sendEmailChoice === 'NO' ? '2px solid #64748b' : '1.5px solid #cbd5e1',
                        backgroundColor: sendEmailChoice === 'NO' ? '#f1f5f9' : '#ffffff',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        color: '#334155',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="radio"
                        name="step6SendEmailChoice"
                        checked={sendEmailChoice === 'NO'}
                        onChange={() => setSendEmailChoice('NO')}
                        style={{ accentColor: '#64748b' }}
                      />
                      <span>இல்லை / தவிர்</span>
                    </label>
                  </div>

                  {/* Configured Recipient Emails Box */}
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #c084fc',
                      borderRadius: '8px',
                      padding: '0.38rem 0.7rem',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      color: '#1e293b'
                    }}
                  >
                    <div style={{ color: '#6b21a8', marginBottom: '2px' }}>📧 மின்னஞ்சல் அனுப்பப்படும் முகவரிகள் :</div>
                    <div>✅ viruthachalamgh@gmail.com</div>
                    <div>✅ rajaji.gh@gmail.com</div>
                  </div>

                  {/* Send Email Action Button */}
                  <button
                    type="button"
                    disabled={sendEmailChoice === 'NO'}
                    onClick={() => {
                      if (sendEmailChoice === 'NO') return;
                      handlePrintContractor('BOTH');
                    }}
                    style={{
                      padding: '0.55rem 1.1rem',
                      borderRadius: '10px',
                      border: sendEmailChoice === 'NO' ? '1.5px solid #cbd5e1' : '2px solid #14532d',
                      background: sendEmailChoice === 'NO'
                        ? '#e2e8f0'
                        : 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                      color: sendEmailChoice === 'NO' ? '#64748b' : '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.86rem',
                      cursor: sendEmailChoice === 'NO' ? 'not-allowed' : 'pointer',
                      boxShadow: sendEmailChoice === 'NO' ? 'none' : '0 3px 8px rgba(22, 163, 74, 0.3)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    <span>🚀</span>
                    <span style={{ textAlign: 'left', lineHeight: 1.15 }}>
                      <div>மின்னஞ்சல் அனுப்பு</div>
                      <div style={{ fontSize: '0.72rem' }}>(Send Email)</div>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Action Bar & Badges */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem', backgroundColor: '#ffffff', padding: '0.85rem 1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        
        {/* Dynamic Count Badges */}
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '1.5px solid #bfdbfe', padding: '0.4rem 0.85rem', borderRadius: '8px', fontSize: '0.95rem', fontWeight: 700 }}>
            Total Diet: <strong>{manualTotalDiet}</strong>
          </span>
          <span style={{ backgroundColor: '#fef3c7', color: '#92400e', border: '1.5px solid #fde68a', padding: '0.4rem 0.85rem', borderRadius: '8px', fontSize: '0.95rem', fontWeight: 700 }}>
            Egg Count: <strong>{manualTotalEgg}</strong>
          </span>
          <span style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1.5px solid #cbd5e1', padding: '0.4rem 0.85rem', borderRadius: '8px', fontSize: '0.95rem', fontWeight: 700 }}>
            Self Food: <strong>{manualTotalSelfFood}</strong>
          </span>

          {/* Quick Modals Buttons */}
          <button
            type="button"
            onClick={() => setShowMonthlySheetModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#ffffff',
              color: '#dc2626',
              border: '2px solid #dc2626',
              borderRadius: '7px',
              padding: '0.4rem 0.9rem',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(220, 38, 38, 0.1)',
              transition: 'all 0.2s ease'
            }}
            title="Open Monthly Diet Sheet (மாதாந்திர உணவு விவரத் தாள்)"
          >
            📅 Monthly Sheet
          </button>

          <button
            type="button"
            onClick={() => {
              setSupplierModalTab('assignment');
              setShowSupplierModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#ffffff',
              color: '#dc2626',
              border: '2px solid #dc2626',
              borderRadius: '7px',
              padding: '0.4rem 0.9rem',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(220, 38, 38, 0.1)',
              transition: 'all 0.2s ease'
            }}
            title="Food Item–Supplier Assignment (உணவுப் பொருள் – சப்ளையர் ஒதுக்கீடு)"
          >
            🍲 Food Items supplier
          </button>

          <button
            type="button"
            onClick={() => {
              setSupplierModalTab('contractors');
              setShowSupplierModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#ffffff',
              color: '#dc2626',
              border: '2px solid #dc2626',
              borderRadius: '7px',
              padding: '0.4rem 0.9rem',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(220, 38, 38, 0.1)',
              transition: 'all 0.2s ease'
            }}
            title="Contractor code Table"
          >
            🏷️ Contractor code
          </button>

          {/* Dedicated Hospital Diet DB Backup Button */}
          <button
            type="button"
            onClick={() => setShowDbBackupModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#059669',
              color: '#ffffff',
              border: '2px solid #059669',
              borderRadius: '7px',
              padding: '0.4rem 0.9rem',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)',
              transition: 'all 0.2s ease'
            }}
            title="Download full Hospital Diet database backup (hospitalDiet_db_backup)"
          >
            💾 hospitalDiet_db_backup
          </button>

          {/* Quick SQL Table Dump (.sql) */}
          <button
            type="button"
            onClick={handleDownloadDatabaseSQL}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              border: '2px solid #0284c7',
              borderRadius: '7px',
              padding: '0.4rem 0.9rem',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(2, 132, 199, 0.2)',
              transition: 'all 0.2s ease'
            }}
            title="Download PostgreSQL SQL database dump file (.sql)"
          >
            📄 SQL Table (.sql)
          </button>

          {/* Quick Database Excel (.xlsx) */}
          <button
            type="button"
            onClick={handleDownloadDatabaseExcel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#16a34a',
              color: '#ffffff',
              border: '2px solid #16a34a',
              borderRadius: '7px',
              padding: '0.4rem 0.9rem',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)',
              transition: 'all 0.2s ease'
            }}
            title="Download Complete Hospital Diet Database as Excel Workbook (.xlsx)"
          >
            📊 Database Excel (.xlsx)
          </button>
        </div>

        {/* Primary Action Buttons */}
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button 
            onClick={handleSaveAndGenerateManualDiet}
            disabled={isSaving}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1.15rem', backgroundColor: '#2563eb', color: 'white', borderRadius: '7px', border: 'none', cursor: isSaving ? 'wait' : 'pointer', fontWeight: 700, fontSize: '0.95rem', boxShadow: '0 2px 4px rgba(37,99,235,0.2)' }}
            title="Save manual entries and generate diet calculation"
          >
            {isSaving ? '⏳ Saving...' : '✔ Generate Manual Diet'}
          </button>

          {/* Excluded Items Badge Button */}
          {excludedItemIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowItemExclusionModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#fff1f2',
                color: '#e11d48',
                border: '1.5px solid #fda4af',
                borderRadius: '7px',
                padding: '0.55rem 0.9rem',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
              title="Click to view & manage items excluded for today"
            >
              🚫 {excludedItemIds.length} பொருட்கள் விலக்கப்பட்டுள்ளன (Review)
            </button>
          )}

          <button 
            onClick={handleDownloadDietPdf}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1.15rem', backgroundColor: '#059669', color: 'white', borderRadius: '7px', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.95rem', boxShadow: '0 2px 4px rgba(5,150,105,0.2)' }}
            title="Download Ward-wise Diet Report PDF"
          >
            📥 Download PDF Report
          </button>

          <button 
            onClick={handlePrint}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1.15rem', backgroundColor: '#334155', color: 'white', borderRadius: '7px', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.95rem' }}
            title="Print Ward Wise Diet Sheet"
          >
            🖨️ Print Patient List
          </button>
        </div>

      </div>

      {/* Success Notification Banner */}
      {saveSuccessMsg && (
        <div style={{ backgroundColor: '#dcfce7', color: '#166534', border: '1.5px solid #86efac', padding: '0.75rem 1rem', borderRadius: '8px', marginBottom: '1rem', fontWeight: 600, fontSize: '0.95rem' }}>
          {saveSuccessMsg}
        </div>
      )}

      {/* PORIYAL VEGETABLE CONTROL CARD (Head: பொறியல் காய்கறி - 0.100 Kg / 100g) */}
      <div
        className="no-print"
        style={{
          backgroundColor: isPoriyalLocked ? '#f1f5f9' : '#f0fdf4',
          border: isPoriyalLocked ? '2px solid #94a3b8' : '2.5px solid #059669',
          borderRadius: '12px',
          padding: '1.25rem 1.45rem',
          marginBottom: '1.25rem',
          boxShadow: isPoriyalLocked ? '0 2px 8px rgba(0, 0, 0, 0.06)' : '0 4px 14px rgba(5, 150, 105, 0.12)',
          transition: 'all 0.3s ease'
        }}
      >
        {/* Top Header Row with Title, Badges, Lock Status, and Action Buttons (SAVE & LOCK/UNLOCK) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1.4rem' }}>🥬</span>
            <span style={{ fontWeight: 900, fontSize: '1.18rem', color: isPoriyalLocked ? '#1e293b' : '#064e3b' }}>
              காய்கறி (Vegetables)
            </span>
            <span style={{ backgroundColor: isPoriyalLocked ? '#e2e8f0' : '#dcfce7', color: isPoriyalLocked ? '#475569' : '#065f46', padding: '0.28rem 0.7rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 800, border: isPoriyalLocked ? '1px solid #cbd5e1' : '1.5px solid #34d399' }}>
              1 Diet Qty: 0.100 Kg (100 கிராம்)
            </span>
            <span style={{ backgroundColor: '#ffffff', color: isPoriyalLocked ? '#475569' : '#047857', padding: '0.28rem 0.7rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 800, border: isPoriyalLocked ? '1px solid #cbd5e1' : '1.5px solid #10b981' }}>
              📅 {poriyalConfig.dayNameTamil} ({poriyalConfig.dayNameEn})
            </span>
            {isPoriyalLocked ? (
              <span style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1.5px solid #fca5a5', padding: '0.28rem 0.75rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 900, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Lock size={14} /> 🔒 பூட்டப்பட்டுள்ளது (Locked - No Edit)
              </span>
            ) : (
              <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1.5px solid #86efac', padding: '0.28rem 0.75rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 900, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Unlock size={14} /> 🔓 திறக்கப்பட்டுள்ளது (Editable)
              </span>
            )}
          </div>

          {/* DEDICATED SEPARATE BEAUTIFUL BOX FOR SAVE & LOCK/UNLOCK (பட்டன் தனியாக பாக்ஸ்) */}
          <div
            style={{
              backgroundColor: isPoriyalLocked ? '#fff1f2' : '#ffffff',
              border: isPoriyalLocked ? '2px solid #ef4444' : '2px solid #10b981',
              borderRadius: '10px',
              padding: '0.45rem 0.85rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.75rem',
              boxShadow: isPoriyalLocked
                ? '0 3px 10px rgba(239, 68, 68, 0.2)'
                : '0 3px 10px rgba(16, 185, 129, 0.18)',
              transition: 'all 0.25s ease'
            }}
          >
            {/* Box Status Tag */}
            <div style={{ display: 'flex', flexDirection: 'column', paddingRight: '0.5rem', borderRight: isPoriyalLocked ? '1.5px solid #fecdd3' : '1.5px solid #d1fae5' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: isPoriyalLocked ? '#991b1b' : '#065f46' }}>
                {isPoriyalLocked ? '🔒 நிலை: பூட்டப்பட்டுள்ளது' : '🔓 நிலை: திறந்துள்ளது'}
              </span>
              <span style={{ fontSize: '0.8rem', fontWeight: 900, color: isPoriyalLocked ? '#dc2626' : '#059669' }}>
                {isPoriyalLocked ? 'LOCKED' : 'EDITABLE'}
              </span>
            </div>

            {/* SAVE BUTTON */}
            <button
              type="button"
              disabled={isPoriyalLocked}
              onClick={handleSavePoriyal}
              style={{
                padding: '0.45rem 1rem',
                borderRadius: '6px',
                border: isPoriyalLocked ? '1.5px solid #cbd5e1' : '1.5px solid #15803d',
                backgroundColor: isPoriyalLocked ? '#cbd5e1' : '#16a34a',
                color: isPoriyalLocked ? '#64748b' : '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: isPoriyalLocked ? 'not-allowed' : 'pointer',
                boxShadow: isPoriyalLocked ? 'none' : '0 2px 5px rgba(22,163,74,0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                opacity: isPoriyalLocked ? 0.6 : 1,
                transition: 'all 0.15s ease'
              }}
              title={isPoriyalLocked ? "ஏற்கனவே சேமிக்கப்பட்டு பூட்டப்பட்டுள்ளது (Saved & Locked)" : "Save selected Poriyal vegetable and lock"}
            >
              <Check size={16} strokeWidth={3} /> SAVE
            </button>

            {/* LOCK / UNLOCK BUTTON - SOLID RED WHEN LOCKED */}
            <button
              type="button"
              onClick={handleTogglePoriyalLock}
              style={{
                padding: '0.45rem 1.15rem',
                borderRadius: '6px',
                border: isPoriyalLocked ? '2px solid #991b1b' : '2px solid #059669',
                backgroundColor: isPoriyalLocked ? '#dc2626' : '#ecfdf5',
                color: isPoriyalLocked ? '#ffffff' : '#065f46',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer',
                boxShadow: isPoriyalLocked ? '0 3px 10px rgba(220,38,38,0.4)' : '0 2px 5px rgba(5,150,105,0.2)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                transition: 'all 0.2s ease'
              }}
              title={isPoriyalLocked ? "பூட்டப்பட்டுள்ளது! rajaji.gh@gmail.com OTP மூலம் அன்லாக் செய்ய அழுத்தவும் (Click to send OTP and unlock)" : "காய்கறியைப் பூட்ட LOCK அழுத்தவும்"}
            >
              {isPoriyalLocked ? <Unlock size={16} strokeWidth={2.5} /> : <Lock size={16} strokeWidth={2.5} />}
              <span>{isPoriyalLocked ? 'UNLOCK' : 'LOCK'}</span>
            </button>
          </div>
        </div>

        {/* Contractor Subtitle - INCREASED SIZE AS REQUESTED ("need increse size") */}
        <div
          style={{
            backgroundColor: isPoriyalLocked ? '#e2e8f0' : '#ffffff',
            border: isPoriyalLocked ? '1.5px solid #cbd5e1' : '2px solid #86efac',
            padding: '0.75rem 1.15rem',
            borderRadius: '8px',
            fontSize: '1.02rem',
            color: isPoriyalLocked ? '#334155' : '#065f46',
            marginBottom: '0.85rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
          }}
        >
          <span style={{ fontSize: '1.35rem' }}>🏢</span>
          <span>
            ஒப்பந்ததாரர்: <strong style={{ color: isPoriyalLocked ? '#0f172a' : '#047857', fontWeight: 900, fontSize: '1.15rem' }}>{poriyalConfig.contractorName} ({poriyalConfig.contractorShortName})</strong>
            <span style={{ margin: '0 0.5rem', color: '#94a3b8' }}>•</span>
            <span style={{ fontSize: '0.96rem', fontWeight: 700 }}>மாதத் தேதி அட்டவணை: 1–15 தேதி திரு. ஜாமூனாளி | 16–மாத இறுதி திரு. பி. சீனிவாசன் (₹19/- / கிலோ)</span>
          </span>
        </div>

        {/* Inputs and Metric Badges Row - DIMMED AND NO EDIT WHEN LOCKED */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem', opacity: isPoriyalLocked ? 0.85 : 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: 900, color: isPoriyalLocked ? '#475569' : '#064e3b' }}>
              காய்கறி (மாற்றிக்கொள்ளலாம்):
            </label>
            <select
              disabled={isPoriyalLocked || isDietLocked}
              value={poriyalSelection.id || poriyalSelection.vegId || poriyalConfig.defaultVegetable.id}
              onChange={(e) => handleUpdatePoriyalVeg(e.target.value)}
              style={{
                padding: '0.52rem 1.05rem',
                borderRadius: '8px',
                border: (isPoriyalLocked || isDietLocked) ? '2px solid #cbd5e1' : '2.5px solid #059669',
                backgroundColor: (isPoriyalLocked || isDietLocked) ? '#e2e8f0' : '#ffffff',
                color: (isPoriyalLocked || isDietLocked) ? '#64748b' : '#0f172a',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: (isPoriyalLocked || isDietLocked) ? 'not-allowed' : 'pointer',
                outline: 'none',
                minWidth: '330px',
                boxShadow: (isPoriyalLocked || isDietLocked) ? 'none' : '0 2px 6px rgba(5,150,105,0.15)'
              }}
            >
              {Array.from(new Map((poriyalConfig.availableVegetables || []).map(v => [v.id, v])).values()).map(v => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ backgroundColor: isPoriyalLocked ? '#e2e8f0' : '#ffffff', padding: '0.45rem 0.95rem', borderRadius: '7px', border: isPoriyalLocked ? '1.5px solid #cbd5e1' : '1.5px solid #059669', display: 'flex', alignItems: 'center', gap: '0.45rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <span style={{ fontSize: '0.82rem', color: isPoriyalLocked ? '#64748b' : '#475569', fontWeight: 700 }}>விலை:</span>
            <span style={{ fontSize: '1.05rem', fontWeight: 900, color: isPoriyalLocked ? '#334155' : '#047857' }}>₹ {poriyalSelection.rate}/kg</span>
          </div>

          <div style={{ backgroundColor: isPoriyalLocked ? '#e2e8f0' : '#ffffff', padding: '0.45rem 0.95rem', borderRadius: '7px', border: isPoriyalLocked ? '1.5px solid #cbd5e1' : '1.5px solid #2563eb', display: 'flex', alignItems: 'center', gap: '0.45rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <span style={{ fontSize: '0.82rem', color: isPoriyalLocked ? '#64748b' : '#475569', fontWeight: 700 }}>தேவை:</span>
            <span style={{ fontSize: '1.05rem', fontWeight: 900, color: isPoriyalLocked ? '#1e40af' : '#1d4ed8' }}>{poriyalSupply.totalQtyFormatted} Kg</span>
          </div>

          <div style={{ backgroundColor: isPoriyalLocked ? '#fefce8' : '#fffbeb', padding: '0.45rem 0.95rem', borderRadius: '7px', border: isPoriyalLocked ? '1.5px solid #fde047' : '1.5px solid #eab308', display: 'flex', alignItems: 'center', gap: '0.45rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <span style={{ fontSize: '0.82rem', color: '#854d0e', fontWeight: 700 }}>தொகை:</span>
            <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#92400e' }}>₹ {poriyalSupply.totalAmountFormatted}</span>
          </div>
        </div>

        {/* Note Footer */}
        <div style={{ backgroundColor: isPoriyalLocked ? '#e2e8f0' : '#ffffff', border: isPoriyalLocked ? '1px solid #cbd5e1' : '1px solid #86efac', borderRadius: '7px', padding: '0.45rem 0.95rem', fontSize: '0.88rem', color: isPoriyalLocked ? '#475569' : '#166534', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>ℹ️</span>
          <span>
            இயல்புநிலை: <strong style={{ color: isPoriyalLocked ? '#1e293b' : '#047857', fontWeight: 800 }}>{poriyalConfig.defaultVegetable.name} (₹{poriyalConfig.defaultVegetable.rate}/கிலோ)</strong> · மாற்றம் செய்யப்படாவிட்டால் இதுவே பதிவில் தானாகச் சேமிக்கப்படும்.
          </span>
        </div>
      </div>

      {/* CHILLI GRINDING SET CONTROL CARD (மிளகாய் அறவை – செட் அடிப்படையிலான பதிவு) */}
      <div
        className="no-print"
        style={{
          backgroundColor: '#fffbeb',
          border: '2px solid #f59e0b',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          marginBottom: '1.25rem',
          boxShadow: '0 2px 6px rgba(245, 158, 11, 0.15)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '1.25rem' }}>🌶️</span>
              <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#92400e' }}>
                மிளகாய் அறவை (Chilli Grinding Set) – செட் அடிப்படையிலான பதிவு
              </span>
              <span style={{ backgroundColor: '#fef3c7', color: '#b45309', padding: '0.2rem 0.55rem', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 800, border: '1px solid #fde68a' }}>
                1 Set = 22.063 Kg (Multi-Supplier Split)
              </span>
            </div>
            
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            
            <select
              disabled={isChilliLocked}
              value={chilliSetCount}
              onChange={(e) => handleUpdateChilliSetCount(e.target.value)}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: isChilliLocked ? '1.5px solid #cbd5e1' : '1.5px solid #d97706',
                backgroundColor: isChilliLocked ? '#f1f5f9' : '#ffffff',
                color: isChilliLocked ? '#64748b' : '#92400e',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: isChilliLocked ? 'not-allowed' : 'pointer',
                outline: 'none'
              }}
            >
              <option value={0}>❌ 0 Set (இல்லை - 0.000 Kg)</option>
              <option value={1}>🌶️ 1 Set (22.063 Kg)</option>
              <option value={2}>🌶️ 2 Sets (44.126 Kg)</option>
              <option value={3}>🌶️ 3 Sets (66.189 Kg)</option>
              <option value={4}>🌶️ 4 Sets (88.252 Kg)</option>
              <option value={5}>🌶️ 5 Sets (110.315 Kg)</option>
            </select>

            {/* SAVE BUTTON */}
            <button
              type="button"
              onClick={() => handleSaveChilliGrinding(chilliSetCount)}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '6px',
                border: '1.5px solid #16a34a',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.85rem',
                cursor: 'pointer',
                boxShadow: '0 1px 3px rgba(22,163,74,0.2)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
              title="Save and auto-lock Chilli Grinding Set into Database, SQL, Excel, and JS"
            >
              <Check size={14} /> SAVE
            </button>

            {/* LOCK BUTTON */}
            <button
              type="button"
              onClick={() => {
                if (isChilliLocked) {
                  setShowChilliBreakdownModal(true);
                } else {
                  handleSaveChilliGrinding(chilliSetCount);
                }
              }}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '6px',
                border: isChilliLocked ? '1.5px solid #16a34a' : '1.5px solid #86efac',
                backgroundColor: isChilliLocked ? '#f0fdf4' : '#ffffff',
                color: isChilliLocked ? '#15803d' : '#16a34a',
                fontWeight: 800,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
              title={isChilliLocked ? "Locked! Click report to unlock with OTP" : "Click to lock this setting"}
            >
              {isChilliLocked ? <Lock size={14} /> : <Unlock size={14} />}
              {isChilliLocked ? 'UNLOCK' : 'LOCK'}
            </button>

            <button
              type="button"
              onClick={() => setShowChilliBreakdownModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.42rem 0.85rem',
                borderRadius: '6px',
                border: '1.5px solid #0284c7',
                backgroundColor: '#f0f9ff',
                color: '#0369a1',
                fontWeight: 800,
                fontSize: '0.85rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              title="View full constituent multi-supplier breakdown report (PDF, Excel, Print)"
            >
              📦 6 மூலப்பொருட்கள் அறிக்கை
            </button>
          </div>
        </div>

        {/* Live Active Status Summary */}
        {chilliSetCount > 0 && (
          <div
            style={{
              marginTop: '0.75rem',
              paddingTop: '0.75rem',
              borderTop: '1px dashed #fcd34d',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem',
              fontSize: '0.86rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <span style={{ color: '#047857', fontWeight: 800 }}>
                ✅ {chilliSetCount} Set({(chilliSetCount * TOTAL_SET_WEIGHT_KG).toFixed(3)} Kg) சேர்க்கப்பட்டுள்ளது:
              </span>
              <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, border: '1px solid #bfdbfe' }}>
                Contractor 1 (Srinivasan B): {(chilliSetCount * 20.063).toFixed(3)} Kg (4 பொருட்கள்)
              </span>
              <span style={{ backgroundColor: '#f0fdf4', color: '#15803d', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, border: '1px solid #bbf7d0' }}>
                Contractor 2 (Jamunali JM): {(chilliSetCount * 2.000).toFixed(3)} Kg (2 பொருட்கள்)
              </span>
            </div>
            
          </div>
        )}
      </div>

      {/* CONTRACTOR-WISE DIET REQUIREMENT – INDIVIDUAL REPORT & EMAIL WORKFLOW BAR */}
      {(() => {
        const c1Obj = contractorsList.find(c => c.code === 1) || { code: 1, name: 'Srinivasan B' };
        const c2Obj = contractorsList.find(c => c.code === 2) || { code: 2, name: 'Jamunali JM' };
        const c1Count = calculatedItems.filter(item => String(item.contractorId) === '1' && isPositiveDietItem(item)).length;
        const c2Count = calculatedItems.filter(item => String(item.contractorId) === '2' && isPositiveDietItem(item)).length;
        const allCount = c1Count + c2Count;

        const reportButtons = [
          {
            key: 'BOTH',
            label: '2-in-1 Both (Contractor 1 & 2)',
            icon: '📑',
            count: allCount,
            bgColor: '#0f3b8c',
            borderColor: '#1e40af',
            subtitle: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com'
          },
          {
            key: '1',
            label: `Contractor 1 – ${c1Obj.name || 'Srinivasan B'}`,
            icon: '📄',
            count: c1Count,
            bgColor: '#2563eb',
            borderColor: '#1d4ed8',
            subtitle: 'srinivasanbalu23@gmail.com (+ Official CC)'
          },
          {
            key: '2',
            label: `Contractor 2 – ${c2Obj.name || 'Jamunali JM'}`,
            icon: '📄',
            count: c2Count,
            bgColor: '#0284c7',
            borderColor: '#0369a1',
            subtitle: 'jamoonali7@gmail.com (+ Official CC)'
          },
          {
            key: 'ALL',
            label: 'All Items Combined',
            icon: '📑',
            count: allCount,
            bgColor: '#334155',
            borderColor: '#1e293b',
            subtitle: 'viruthachalamgh@gmail.com, rajaji.gh@gmail.com'
          }
        ];

        const getStatusBadgeStyle = (status) => {
          switch (status) {
            case 'Sent Successfully':
              return { bg: '#dcfce7', text: '#166534', border: '#86efac', icon: '✅' };
            case 'Ready to Send':
              return { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd', icon: '📬' };
            case 'Sending':
              return { bg: '#fef3c7', text: '#92400e', border: '#fde68a', icon: '⏳' };
            case 'Failed':
              return { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5', icon: '❌' };
            default:
              return { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1', icon: '🕒' };
          }
        };

        return (
          <div className="no-print" style={{ marginBottom: '1.5rem', padding: '0.9rem 1rem', backgroundColor: '#ffffff', borderRadius: '10px', border: '1.5px solid #cbd5e1', boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f3b8c', letterSpacing: '0.3px' }}>
                  📧 CONTRACTOR-WISE DIET REQUIREMENT REPORTS (INDIVIDUAL EMAIL WORKFLOW)
                </span>
                <span style={{ fontSize: '0.78rem', color: '#64748b', backgroundColor: '#f1f5f9', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                  Report Button Click → Open Report → Send Email → Confirm PDF & Recipients → Send Message
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowEmailHistoryModal(true)}
                style={{
                  padding: '0.4rem 0.85rem',
                  backgroundColor: '#f8fafc',
                  color: '#0f3b8c',
                  border: '1.5px solid #0f3b8c',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
                title="View Email Sending Status & Dispatch History Log"
              >
                📋 Email History ({emailHistoryList.length})
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.75rem' }}>
              {reportButtons.map((btn) => {
                const statusInfo = reportEmailStatuses[btn.key] || { status: 'Pending' };
                const statusLabel = statusInfo.status || 'Pending';
                const badge = getStatusBadgeStyle(statusLabel);

                return (
                  <div
                    key={btn.key}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      borderRadius: '8px',
                      border: `1.5px solid ${btn.borderColor}`,
                      overflow: 'hidden',
                      backgroundColor: '#ffffff',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.06)'
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handlePrintContractor(btn.key)}
                      style={{
                        padding: '0.65rem 0.85rem',
                        backgroundColor: btn.bgColor,
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 800,
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.4rem',
                        width: '100%',
                        textAlign: 'left'
                      }}
                      title={`Open ${btn.label} Report (${btn.count} items) to review and send email`}
                    >
                      <span>{btn.icon} {btn.label}</span>
                      <span style={{ backgroundColor: 'rgba(255,255,255,0.2)', padding: '2px 7px', borderRadius: '12px', fontSize: '0.78rem' }}>
                        [{btn.count}]
                      </span>
                    </button>

                    <div style={{ padding: '0.4rem 0.65rem', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', fontSize: '0.75rem' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          backgroundColor: badge.bg,
                          color: badge.text,
                          border: `1px solid ${badge.border}`,
                          padding: '2px 7px',
                          borderRadius: '10px',
                          fontWeight: 800,
                          fontSize: '0.72rem'
                        }}
                      >
                        {badge.icon} {statusLabel}
                      </span>
                      {statusInfo.sentTime ? (
                        <span style={{ color: '#047857', fontWeight: 700, fontSize: '0.7rem' }} title={`Sent on ${statusInfo.sentDate} at ${statusInfo.sentTime}`}>
                          {statusInfo.sentTime}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b', fontSize: '0.7rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          Click to Open & Send
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Email Dispatch Confirmation Banner */}
      {emailDispatchResult && (
        <div className="no-print" style={{ backgroundColor: '#ecfdf5', border: '1.5px solid #10b981', borderRadius: '8px', padding: '0.85rem 1.25rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: '0 2px 4px rgba(16, 185, 129, 0.15)' }}>
          <div>
            <div style={{ fontWeight: 800, color: '#065f46', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span>✅</span> <span>Message Sent Successfully — {emailDispatchResult.reportName || 'Diet Requirement Report'}</span>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#047857', marginTop: '3px' }}>
              📅 அனுப்பப்பட்ட நாள்: <strong>{emailDispatchResult.sentDate}</strong> &nbsp;|&nbsp; ⏰ நேரம்: <strong>{emailDispatchResult.sentTime}</strong> &nbsp;|&nbsp; ஒப்பந்ததாரர்: <strong>{emailDispatchResult.contractorName}</strong>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#0f172a', marginTop: '2px' }}>
              • <strong>To:</strong> {emailDispatchResult.toEmail || emailDispatchResult.contractor1Email}
              {emailDispatchResult.ccEmail ? <> &nbsp;|&nbsp; <strong>CC:</strong> {emailDispatchResult.ccEmail}</> : null}
              {emailDispatchResult.pdfFileName ? <> &nbsp;|&nbsp; 📎 <strong>PDF:</strong> {emailDispatchResult.pdfFileName}</> : null}
            </div>
          </div>
          <button
            onClick={() => setEmailDispatchResult(null)}
            style={{ background: 'none', border: 'none', color: '#065f46', cursor: 'pointer', fontSize: '1.1rem', fontWeight: 'bold' }}
            title="Close banner"
          >
            ✕
          </button>
        </div>
      )}

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem', fontSize: '1.2rem', color: '#64748b' }}>Loading diet data...</div>
      ) : (
        <div className="printable-diet-area">
          <div style={{ position: 'relative', backgroundColor: '#0f3b8c', color: 'white', padding: '1.25rem', borderRadius: '8px 8px 0 0', textAlign: 'center', border: '1.5px solid #0f3b8c' }}>
            {/* Top Right Action Buttons: PDF & EXCEL matching user image */}
            <div className="no-print" style={{ position: 'absolute', top: '12px', right: '14px', display: 'flex', gap: '0.5rem', zIndex: 10 }}>
              <button
                type="button"
                onClick={handleDownloadDietPdf}
                style={{
                  padding: '0.42rem 0.85rem',
                  borderRadius: '6px',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: '2px solid #ffffff',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.25)',
                  transition: 'all 0.15s ease'
                }}
                title="Download Ward Wise Diet PDF"
              >
                📄 PDF
              </button>
              <button
                type="button"
                onClick={handleExportWardDietExcel}
                style={{
                  padding: '0.42rem 0.85rem',
                  borderRadius: '6px',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  border: '2px solid #ffffff',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.25)',
                  transition: 'all 0.15s ease'
                }}
                title="Export Ward Wise Diet Table to Excel (.xlsx)"
              >
                📊 EXCEL
              </button>
            </div>

            <h2 style={{ color: '#ffffff', fontSize: '1.5rem', margin: '0 0 0.4rem 0', fontWeight: 'bold', letterSpacing: '0.5px' }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </h2>
            <div style={{ color: '#e0e7ff', fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.5rem' }}>
              {calculationMethod === 'DIRECT_TOTAL'
                ? 'DIRECT MANUAL TOTAL DIET ENTRY (மொத்த எண்ணிக்கை நேரடிப் பதிவு)'
                : calculationMethod === 'WARD_AUTO'
                  ? 'WARD WISE DIET DETAILS (AUTOMATIC CALCULATION FROM ACTIVE PATIENTS)'
                  : 'WARD WISE DIET DETAILS (MANUAL ENTRY)'}
            </div>
            <div style={{ color: '#ffffff', display: 'flex', justifyContent: 'center', gap: '2rem', fontSize: '0.95rem', fontWeight: '500', opacity: 0.95, flexWrap: 'wrap' }}>
              <span>Date: <strong>{formattedSelectedDate}</strong> (As of 4:00 PM)</span>
              <span>Hospital: Government Hospital, Virudhachalam</span>
            </div>
            {/* Top Summary Banner */}
            <div style={{ marginTop: '0.75rem', padding: '0.5rem', backgroundColor: '#0a2a66', borderRadius: '6px', fontWeight: 'bold', fontSize: '1.05rem', letterSpacing: '0.5px', color: '#ffffff', display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>TOTAL DIET: {manualTotalDiet}</span>
              <span>TOTAL SELF FOOD: {manualTotalSelfFood}</span>
              <span>TOTAL EGGS: {manualTotalEgg}</span>
            </div>
          </div>

          {calculationMethod === 'DIRECT_TOTAL' ? (
            /* Direct Manual Total Entry: Ward-wise Table is strictly hidden */
            <div style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', backgroundColor: '#ffffff', padding: '1.25rem', borderRadius: '0 0 8px 8px' }}>
              <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '8px', padding: '0.65rem 1rem', marginBottom: '1rem', fontWeight: 800, color: '#14532d', fontSize: '0.92rem' }}>
                🧮 குறிப்பு : மொத்த எண்ணிக்கை நேரடிப் பதிவு (Direct Manual Total Entry) தேர்வு செய்யப்பட்டுள்ளதால் வார்டு வாரியாக அட்டவணை காட்டப்படவில்லை.
              </div>
              <table style={{ width: '100%', maxWidth: '680px', margin: '0 auto', borderCollapse: 'collapse', fontSize: '1rem', border: '2px solid #0f3b8c' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                    <th style={{ padding: '0.75rem 1rem', border: '1px solid #3b82f6', textAlign: 'left' }}>விவரம் (Particulars)</th>
                    <th style={{ padding: '0.75rem 1rem', border: '1px solid #3b82f6', textAlign: 'center', width: '180px' }}>எண்ணிக்கை (Count)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #cbd5e1' }}>
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>👥 மொத்த நோயாளிகள் (Total Patients)</td>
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
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>🥚 மொத்த முட்டை எண்ணிக்கை (Total Egg)</td>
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
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 900, color: '#0f172a' }}>🍲 தனியார் உணவு (Self Food) – மொத்தம்</td>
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
                  {/* Dedicated Save Column (Lock buttons removed as per instructions) */}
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
                  return (
                    <tr
                      key={row.id || idx}
                      style={{
                        borderBottom: '1px solid #cbd5e1',
                        backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.5rem', textAlign: 'center', fontWeight: 'bold', color: '#334155' }}>
                        {idx + 1}
                      </td>

                      {/* Ward Name Dropdown */}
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

                      {/* Dedicated Save Cell (Individual Row Lock removed) */}
                      <td className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.45rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                          {/* SAVE BUTTON (Red box matching reference screen) */}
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

                      {/* Diet Count Input */}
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

                      {/* Self Food Count Input */}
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

                      {/* Egg Required Count Input */}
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

                      {/* Remarks Input */}
                      <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                        <input
                          type="text"
                          disabled={rowLocked}
                          value={row.remarks || ''}
                          onChange={(e) => handleCellChange(idx, 'remarks', e.target.value)}
                          placeholder="Remarks / குறிப்புகள்..."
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

                      {/* Delete Button */}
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
                          title={rowLocked ? "Row is locked" : "Delete Ward Row"}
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
                    (Live dynamic total)
                  </td>
                  <td className="no-print" style={{ border: '1px solid #cbd5e1' }}></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Add Row, Save All, Clear All (Ward-wise Manual only) & Reset Buttons (hidden on print) */}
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

              {/* Save All Button */}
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

              {/* Mandatory Rule: "அனைத்தையும் அழிக்க (Clear All)" Button provided ONLY in Ward-wise Manual method */}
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
                  🧹 அனைத்தையும் அழிக்க (Clear All)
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
            {/* Dedicated blank signature space with dotted guide lines */}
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

            {/* Red Designation Labels matching Image 2 with wide spacing */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              color: '#dc2626', 
              fontWeight: 800, 
              fontSize: '1.15rem', 
              letterSpacing: '1px' 
            }}>
              <div style={{ textAlign: 'center', width: '22%' }}>RC</div>
              <div style={{ textAlign: 'center', width: '22%' }}>OS</div>
              <div style={{ textAlign: 'center', width: '38%' }}>JAO &nbsp;&nbsp;&nbsp;&nbsp; (or) &nbsp;&nbsp;&nbsp;&nbsp; CMO</div>
            </div>
          </div>
        </div>
      )}

      {/* Contractor A4 Print Modal */}
      {activeContractorModal && (() => {
        const renderContractorTableHalf = (rows, offsetIndex) => {
          return (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt', tableLayout: 'fixed' }}>
              <thead>
                <tr style={{ backgroundColor: '#e0f2fe', borderBottom: '1.5px solid #0284c7', height: '22px' }}>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '38px', textAlign: 'center', padding: '2px', fontWeight: 'bold', fontSize: '9pt', color: '#0369a1' }}>Sl.No</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', textAlign: 'left', padding: '2px 6px', fontWeight: 'bold', fontSize: '9pt', color: '#0369a1' }}>பொருள்</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '38px', textAlign: 'center', padding: '2px', fontWeight: 'bold', fontSize: '9pt', color: '#0369a1' }}>Unit</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '58px', textAlign: 'right', padding: '2px 4px', fontWeight: 'bold', fontSize: '9pt', color: '#0369a1' }}>Rq. Qty</th>
                  <th style={{ borderRight: '1px solid #7dd3fc', width: '52px', textAlign: 'center', padding: '2px', fontWeight: 'bold', fontSize: '9pt', color: '#0369a1' }}>Wast. Qty</th>
                  <th style={{ width: '58px', textAlign: 'right', padding: '2px 4px', fontWeight: 'bold', fontSize: '9pt', color: '#0369a1' }}>To. Rq. Qty</th>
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
                  const isUnitTransition = prevRow && prevRow.unit && row.unit && getUnitRank(prevRow.unit) !== getUnitRank(row.unit);
                  const isChilliItem = !!row.isChilliGrinding || (row.itemName && row.itemName.includes('அறவை'));

                  const slNo = offsetIndex + rIdx + 1;
                  const tamilName = cleanTamilName(row.itemName);
                  const unitDisplay = formatUnitDisplay(row.unit);
                  const reqQty = formatQty(row.requiredFormatted);
                  const wastQty = row.wastageFormatted && parseFloat(row.wastageFormatted) > 0 ? formatQty(row.wastageFormatted) : '—';
                  const toReqQty = formatQty(row.supplyFormatted);

                  return (
                    <tr
                      key={row.itemId || `${offsetIndex}-${rIdx}`}
                      style={{
                        height: '22px',
                        borderBottom: rIdx === rows.length - 1 ? 'none' : '1px solid #bae6fd',
                        borderTop: isUnitTransition ? '2px dashed #0284c7' : undefined,
                        backgroundColor: isChilliItem ? '#fff1f2' : '#ffffff'
                      }}
                    >
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'center', padding: '2px', fontWeight: isChilliItem ? '800' : '500', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {slNo}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'left', padding: '2px 6px', fontWeight: isChilliItem ? '800' : '600', color: isChilliItem ? '#dc2626' : '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={tamilName}>
                        {tamilName}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'center', padding: '2px', fontWeight: isChilliItem ? '700' : '500', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {unitDisplay}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'right', padding: '2px 5px', fontWeight: isChilliItem ? '700' : '500', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
                        {reqQty}
                      </td>
                      <td style={{ borderRight: '1px solid #bae6fd', textAlign: 'center', padding: '2px', color: isChilliItem ? '#dc2626' : (wastQty !== '—' ? '#b45309' : '#64748b'), fontWeight: isChilliItem || wastQty !== '—' ? '800' : 'normal' }}>
                        {wastQty}
                      </td>
                      <td style={{ textAlign: 'right', padding: '2px 5px', fontWeight: '800', color: isChilliItem ? '#dc2626' : '#0f172a' }}>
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
            const rankA = getUnitRank(a.unit);
            const rankB = getUnitRank(b.unit);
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
            <div key={`contractor-block-${cCode}`} style={{ marginBottom: '4px', pageBreakInside: 'avoid' }}>
              {/* Header */}
              <div style={{ textAlign: 'center', marginBottom: '3px' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f3b8c', lineHeight: 1.15 }}>
                  அரசு மருத்துவமனை, விருத்தாசலம்
                </div>
                <div style={{ fontSize: '0.92rem', fontWeight: '700', color: '#1e3a8a', lineHeight: 1.15 }}>
                  கடலூர் மாவட்டம்
                </div>
              </div>

              {/* Title & Metadata Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px', fontSize: '0.85rem', fontWeight: 'bold', color: '#0f172a' }}>
                <div style={{ minWidth: '120px' }}>
                  தேதி : <span style={{ fontWeight: '800' }}>{formattedSelectedDate}</span>
                </div>
                <div style={{ border: '1.5px solid #0284c7', padding: '2px 10px', borderRadius: '4px', fontWeight: '800', fontSize: '0.92rem', color: '#0369a1', letterSpacing: '0.5px', backgroundColor: '#f0f9ff' }}>
                  CONTRACTOR-WISE DIET REQUIREMENT
                </div>
                <div style={{ minWidth: '260px', textAlign: 'right', fontSize: '0.82rem' }}>
                  மொத்த உணவு உண்ணும் நோயாளிகள் : <span style={{ fontWeight: '800' }}>{totalDietPatientsCount}</span> &nbsp;&nbsp; மொத்த முட்டை எண்ணிக்கை : <span style={{ fontWeight: '800' }}>{totalEggPatientsCount}</span>
                </div>
              </div>

              {/* Contractor Blue Bar */}
              <div style={{ backgroundColor: '#e0f2fe', border: '1.5px solid #0284c7', borderBottom: 'none', padding: '2px 8px', fontWeight: '800', fontSize: '0.9rem', color: '#0369a1' }}>
                Contractor No.: {cCode} ({displayName})
              </div>

              {/* 2-Column Table Container */}
              <div style={{ display: 'flex', width: '100%', border: '1.5px solid #0284c7', boxSizing: 'border-box' }}>
                {/* Left Column (Sl.No 1-10) */}
                <div style={{ width: '50%', borderRight: '1.5px solid #0284c7' }}>
                  {renderContractorTableHalf(paddedLeft, 0)}
                </div>
                {/* Right Column (Sl.No 11-20) */}
                <div style={{ width: '50%' }}>
                  {renderContractorTableHalf(paddedRight, 10)}
                </div>
              </div>

              {/* Bottom Summary & Signature Area */}
              <div style={{ display: 'flex', width: '100%', border: '1.5px solid #0284c7', borderTop: 'none', boxSizing: 'border-box' }}>
                {/* Left Half (aligned with left table) */}
                <div style={{ width: '50%', borderRight: '1.5px solid #0284c7', backgroundColor: '#ffffff', display: 'flex', alignItems: 'flex-end', padding: '6px 8px' }}>
                  <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#0369a1' }}>
                    Total Items : {items.length}
                  </span>
                </div>

                {/* Right Half (aligned with right table) */}
                <div style={{ width: '50%', backgroundColor: '#f0f9ff', padding: '6px 14px 4px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                  {/* Space above for signatures */}
                  <div style={{ height: '36px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: '3px' }}>
                    <div style={{ width: '22%', borderBottom: '1.2px dotted #64748b' }}></div>
                    <div style={{ width: '22%', borderBottom: '1.2px dotted #64748b' }}></div>
                    <div style={{ width: '38%', borderBottom: '1.2px dotted #64748b' }}></div>
                  </div>
                  {/* Officer Labels with wide spacing requested by user */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#dc2626', fontWeight: '800', fontSize: '8.8pt', letterSpacing: '0.5px', marginTop: '3px' }}>
                    <span style={{ width: '22%', textAlign: 'center' }}>RC</span>
                    <span style={{ width: '22%', textAlign: 'center' }}>OS</span>
                    <span style={{ width: '38%', textAlign: 'center' }}>JAO &nbsp; (or) &nbsp; CMO</span>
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
                    onClick={() => setActiveContractorModal(null)}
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
                  மின்னஞ்சல் அனுப்புவதற்கு முன் கீழ்க்கண்ட விவரங்கள் மற்றும் PDF Attachment-ஐ சரிபார்க்கவும்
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
                    உணவுத் தேவை அறிக்கை வெற்றிகரமாக சம்பந்தப்பட்ட மின்னஞ்சல் முகவரிக்கு அனுப்பப்பட்டது!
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
                        <span>Duplicate Send Warning (ஏற்கனவே அனுப்பப்பட்ட அறிக்கை!)</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', marginBottom: '0.5rem' }}>
                        இந்த <strong>{emailConfirmModalData.reportName}</strong> அறிக்கை ஏற்கனவே{' '}
                        <strong>{emailConfirmModalData.previousSentInfo?.sentDate} {emailConfirmModalData.previousSentInfo?.sentTime}</strong> அன்று{' '}
                        <strong>{emailConfirmModalData.previousSentInfo?.toEmail}</strong> முகவரிக்கு அனுப்பப்பட்டுள்ளது.
                      </div>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800, fontSize: '0.84rem', cursor: 'pointer', color: '#b45309' }}>
                        <input
                          type="checkbox"
                          checked={!!emailConfirmModalData.duplicateConfirmed}
                          onChange={(e) => setEmailConfirmModalData(prev => ({ ...prev, duplicateConfirmed: e.target.checked, errorMsg: '' }))}
                          style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                        <span>ஆம், இந்த அறிக்கையை மீண்டும் அனுப்ப உறுதி செய்கிறேன் (Confirm Re-send)</span>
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
                        To Email Address (பெறுநர் மின்னஞ்சல் முகவரி): <span style={{ color: '#dc2626' }}>*</span>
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
                        CC Email Address (நகல் / Common Official Recipients):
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
                  🔒 <strong>Send Message</strong> பட்டனை அழுத்தினால் மட்டுமே மின்னஞ்சல் அனுப்பப்படும்.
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
                  இன்றைய அறிக்கைகளின் நிலை (Report Email Status for {formattedSelectedDate}):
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
                மின்னஞ்சல் வரலாறு (Email Dispatch History):
              </div>
              {emailHistoryList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                  இதுவரை எந்த மின்னஞ்சலும் அனுப்பப்படவில்லை (No emails sent yet).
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
        onClose={() => setShowSupplierModal(false)}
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
        onClose={() => setShowMonthlySheetModal(false)}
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
            <HospitalDietDbBackupView onClose={() => setShowDbBackupModal(false)} />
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
                    ? 'பாதுகாப்பு அனுமதி சரிபார்ப்பு - பொறியல் காய்கறி (Unlock Poriyal Vegetable)'
                    : (otpUnlockTarget === 'ALL'
                        ? 'பாதுகாப்பு அனுமதி சரிபார்ப்பு (Unlock All Wards)'
                        : `பாதுகாப்பு அனுமதி சரிபார்ப்பு - Ward "${manualRows[otpUnlockTarget]?.wardName || ''}"`)}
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
                  <>பூட்டப்பட்ட பொறியல் காய்கறிப் பதிவை மாற்ற (Unlock செய்ய) <strong>rajaji.gh@gmail.com</strong> மின்னஞ்சலுக்கு அனுப்பப்படும் பாதுகாப்பு OTP குறியீட்டை உள்ளிடவும்.</>
                ) : otpUnlockTarget === 'ALL' ? (
                  <>அனைத்து வார்டு உணவுப் பதிவுகளையும் மாற்ற (Unlock செய்ய) <strong>rajaji.gh@gmail.com</strong> மின்னஞ்சலுக்கு அனுப்பப்படும் பாதுகாப்பு OTP குறியீட்டை உள்ளிட்டால், <strong>அனைத்து பூட்டுகளும் திறக்கப்படும் (All locks will open)</strong>.</>
                ) : (
                  <>வார்டு <strong>"{manualRows[otpUnlockTarget]?.wardName}"</strong> பதிவை மட்டும் மாற்ற (Unlock செய்ய) <strong>rajaji.gh@gmail.com</strong> மின்னஞ்சலுக்கு அனுப்பப்படும் பாதுகாப்பு OTP குறியீட்டை உள்ளிடவும்.</>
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
                  <span>OTP rajaji.gh@gmail.com மின்னஞ்சலுக்கு அனுப்பப்பட்டது!</span>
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
