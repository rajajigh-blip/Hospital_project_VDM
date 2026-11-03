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

export const WARD_OPTIONS = DIET_WARD_OPTIONS_14;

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
    // Strict 3-Ward Egg Rule: ONLY LWD, PS1, PS2 get Egg Required Count = Diet Count; all others = 0
    const eCount = isEggEligibleWard(canonicalDisplay) ? dCount : 0;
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
      remarks: rem,
      isLocked: false,
      userSaved: !!r?.userSaved
    };
  });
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

  const [isDietLocked, setIsDietLocked] = useState(false);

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
  const [emailDispatchResult, setEmailDispatchResult] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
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
      const localChilliSets = getStoredChilliGrindingSets(selectedDate);
      const localChilliLock = getStoredChilliGrindingLock(selectedDate);
      const localPoriyalSelection = getStoredPoriyalSelection(selectedDate);
      const localPoriyalLock = getStoredPoriyalLock(selectedDate);
      if (isMounted) {
        if (localData) {
          setManualRows(localData.map(r => ({ ...r, isLocked: false })));
        } else {
          setManualRows(buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate));
        }
        setExcludedItemIds(localExcluded);
        setIsDietLocked(false);
        saveStoredManualDietLock(selectedDate, false);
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
                  : sanitizeAndNormalizeDietRows(parsedBackend).map(r => ({ ...r, isLocked: false, userSaved: true }));
                setManualRows(sanitized);
                saveStoredManualDiet(selectedDate, sanitized);
              } else if (parsedBackend && typeof parsedBackend === 'object') {
                setIsDietLocked(false);
                saveStoredManualDietLock(selectedDate, false);
                if (Array.isArray(parsedBackend.rows)) {
                  const sanitized = isLegacyOrDummyDietRows(parsedBackend.rows)
                    ? buildLiveDietRowsFromActivePatients(activePatients, sanitizeAndNormalizeDietRows(parsedBackend.rows), selectedDate)
                    : sanitizeAndNormalizeDietRows(parsedBackend.rows).map(r => ({ ...r, isLocked: false, userSaved: true }));
                  setManualRows(sanitized);
                  saveStoredManualDiet(selectedDate, sanitized);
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
            setIsDietLocked(false);
            saveStoredManualDietLock(selectedDate, false);
            setChilliSetCount(localChilliSets);
            setIsChilliLocked(localChilliLock);
            setIsPoriyalLocked(localPoriyalLock);
          }
        } else if (!localData && isMounted) {
          setManualRows(buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate));
          setIsDietLocked(false);
          saveStoredManualDietLock(selectedDate, false);
          setChilliSetCount(localChilliSets);
          setIsChilliLocked(localChilliLock);
          setIsPoriyalLocked(localPoriyalLock);
        }
      } catch (e) {
        console.error('Error fetching manual diet from backend', e);
        if (!localData && isMounted) {
          setManualRows(buildLiveDietRowsFromActivePatients(activePatients, null, selectedDate));
          setIsDietLocked(false);
          saveStoredManualDietLock(selectedDate, false);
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

  // Live dynamic totals calculation
  const manualTotalDiet = manualRows.reduce((sum, r) => sum + (parseInt(r.dietCount, 10) || 0), 0);
  const manualTotalSelfFood = manualRows.reduce((sum, r) => sum + (parseInt(r.selfFoodCount, 10) || 0), 0);
  const manualTotalEgg = manualRows.reduce((sum, r) => sum + (parseInt(r.eggCount, 10) || 0), 0);

  // Directly feed manual totals into food supply calculations
  const totalDietPatientsCount = manualTotalDiet;
  const totalEggPatientsCount = manualTotalEgg;

  const allMasterCalculatedItems = calculateDietSupplies(totalDietPatientsCount, totalEggPatientsCount, dietItemsList);
  const baseCalculatedItems = allMasterCalculatedItems.filter(item => !excludedItemIds.includes(item.itemId));

  // Merge Chilli Grinding constituent items if chilliSetCount > 0
  const chilliSupplies = calculateChilliGrindingSupplies(chilliSetCount);
  const chilliCalculatedItems = chilliSetCount > 0 ? chilliSupplies.items.map(ci => ({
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
    requiredFormatted: ci.requiredFormatted || ci.baseTotalFormatted,
    wastageFormatted: ci.wastageTotalVal > 0 ? ci.wastageTotalVal.toFixed(3) : (ci.wastageFormatted && parseFloat(ci.wastageFormatted) > 0 ? ci.wastageFormatted : '—'),
    supplyFormatted: ci.supplyFormatted,
    requiredVal: ci.requiredVal || ci.baseTotalVal,
    wastageVal: ci.wastageTotalVal || ci.wastageVal || 0,
    supplyVal: ci.supplyVal,
    requiredQty: ci.supplyFormatted,
    roundedQty: ci.supplyFormatted
  })) : [];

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
    roundedQty: poriyalSupply.totalQtyFormatted,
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
    setManualRows(prev => {
      const updated = [...prev];
      const currentRow = { ...updated[index], isLocked: false, userSaved: true };
      if (field === 'dietCount' || field === 'selfFoodCount' || field === 'eggCount') {
        const numVal = value === '' ? '' : Math.max(0, parseInt(value, 10) || 0);
        currentRow[field] = numVal;
        if (field === 'dietCount') {
          // Automatically sync Egg Required Count for LWD, PS1, PS2; force 0 for all other wards
          currentRow.eggCount = isEggEligibleWard(currentRow.wardName) ? (numVal === '' ? 0 : numVal) : 0;
        } else if (field === 'eggCount' && !isEggEligibleWard(currentRow.wardName)) {
          currentRow.eggCount = 0;
        }
      } else if (field === 'wardName') {
        currentRow.wardName = value;
        currentRow.wardCode = mapToCanonicalWard(value);
        const dCount = parseInt(currentRow.dietCount, 10) || 0;
        currentRow.eggCount = isEggEligibleWard(value) ? dCount : 0;
      } else {
        currentRow[field] = value;
      }
      updated[index] = currentRow;
      saveStoredManualDiet(selectedDate, updated);
      return updated;
    });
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
          // Unlock all rows
          const unlocked = manualRows.map(r => ({ ...r, isLocked: false }));
          setManualRows(unlocked);
          setIsDietLocked(false);
          setIsPoriyalLocked(false);
          saveStoredManualDiet(selectedDate, unlocked);
          saveStoredManualDietLock(selectedDate, false);
          saveStoredPoriyalLock(selectedDate, false);
          setSaveSuccessMsg('🔓 அனுமதி சரிபார்க்கப்பட்டது! அனைத்து வார்டுகளும் அன்லாக் செய்யப்பட்டன! (All ward records unlocked!)');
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
            supplyVal: it.supplyVal || parseFloat(it.supplyFormatted) || 0,
            supplyFormatted: it.supplyFormatted || '',
            requiredVal: it.requiredVal || it.supplyVal || 0,
            requiredFormatted: it.requiredFormatted || it.supplyFormatted || '',
            wastageVal: it.wastageVal || parseFloat(it.wastageFormatted) || 0,
            wastageFormatted: it.wastageFormatted || '',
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

  const handlePrintContractor = (contractorId) => {
    const tab = String(contractorId || 'BOTH');
    setContractorModalTab(tab);
    setActiveContractorModal(tab);
  };

  const handleSendContractorEmails = async () => {
    if (!window.confirm('சப்ளையர்களுக்கு (Contractor 1 & 2) மற்றும் அரசு மருத்துவமனை மின்னஞ்சல்களுக்கு உணவு விவரங்களை அனுப்பவா? (Send Diet Requirement emails now?)')) {
      return;
    }
    setIsSendingEmail(true);
    try {
      const c1Items = calculatedItems.filter(item => String(item.contractorId) === '1' && isPositiveDietItem(item));
      const c2Items = calculatedItems.filter(item => String(item.contractorId) === '2' && isPositiveDietItem(item));
      const c1Obj = contractorsList.find(c => c.code === 1) || { name: 'Srinivasan B' };
      const c2Obj = contractorsList.find(c => c.code === 2) || { name: 'Jamunali JM' };

      const resp = await fetch(`${API_BASE_URL}/api/diet/send-contractor-emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          totalDiet: manualTotalDiet,
          totalEgg: manualTotalEgg,
          contractor1Name: c1Obj.name || 'Srinivasan B',
          contractor2Name: c2Obj.name || 'Jamunali JM',
          contractor1Items: c1Items,
          contractor2Items: c2Items
        })
      });
      const data = await resp.json();
      if (data.success) {
        setEmailDispatchResult(data);
        alert(`✅ மின்னஞ்சல் வெற்றிகரமாக அனுப்பப்பட்டது!\n\nநாள்: ${data.sentDate}\nநேரம்: ${data.sentTime}\n\n• Contractor 1 (${data.contractor1Email})\n• Contractor 2 (${data.contractor2Email})\n• அதிகாரப்பூர்வ அறிக்கை (${(data.officialEmails || []).join(', ')})`);
      } else {
        alert('மின்னஞ்சல் அனுப்புவதில் பிழை: ' + (data.error || data.message));
      }
    } catch (err) {
      console.error('Email dispatch error:', err);
      alert('மின்னஞ்சல் அனுப்புவதில் பிழை ஏற்பட்டது: ' + err.message);
    } finally {
      setIsSendingEmail(false);
    }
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
  // Captures the rendered DOM with exact Tamil fonts, layout, and BOTH Contractor 1 and Contractor 2!
  const handleExportPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const sheetElem = document.getElementById('both-contractors-a4-sheet-export')
        || document.getElementById('both-contractors-a4-sheet')
        || document.querySelector('.printable-contractor-sheet');

      if (!sheetElem) {
        alert('Printable sheet not found');
        return;
      }

      // High resolution capture (scale: 2.5 for crystal-clear Tamil fonts)
      const canvas = await html2canvas(sheetElem, {
        scale: 2.5,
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

      const imgData = canvas.toDataURL('image/png');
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

      pdf.addImage(imgData, 'PNG', xOffset, yOffset, renderedWidth, renderedHeight, undefined, 'FAST');
      pdf.save(`Contractor-Wise-Diet-Requirement-${selectedDate}.pdf`);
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
      
      {/* Top 3 Option Cards */}
      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        
        {/* Card 1: Select Date */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '10px', padding: '0.75rem 1rem', border: '2px solid #0f3b8c', boxShadow: '0 4px 6px -1px rgba(15, 59, 140, 0.1)', display: 'flex', flexDirection: 'column', gap: '0.25rem', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f3b8c', letterSpacing: '0.5px' }}>📅 SELECT DATE</div>
            <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>(Click to change)</span>
          </div>

          {/* Hidden native date input - triggered via ref */}
          <input
            ref={datePickerRef}
            type="date"
            value={selectedDate}
            onChange={(e) => { if (e.target.value) setSelectedDate(e.target.value); }}
            style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
          />

          {/* Clickable large date display — opens calendar via showPicker() */}
          <div
            onClick={() => {
              if (datePickerRef.current) {
                try { datePickerRef.current.showPicker(); } catch (_) { datePickerRef.current.click(); }
              }
            }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1.5px solid #7dd3fc',
              padding: '0.35rem 0.6rem', minHeight: '62px', cursor: 'pointer',
              userSelect: 'none'
            }}
            title="கிளிக் செய்து தேதி மாற்றவும்"
          >
            <div style={{ fontSize: '48px', fontWeight: 900, color: '#0f3b8c', letterSpacing: '2px', fontFamily: 'monospace', textAlign: 'center', lineHeight: 1 }}>
              {(() => {
                const parts = (selectedDate || '').split('-');
                return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : selectedDate;
              })()}
            </div>
          </div>

          {/* Manual date text entry: type DD.MM.YYYY or DD/MM/YYYY */}
          {(() => {
            const applyTypedDate = (raw, inputEl) => {
              const match = (raw || '').trim().match(/^(\d{1,2})[./\-](\d{1,2})[./\-](\d{4})$/);
              if (match) {
                const dd = String(match[1]).padStart(2, '0');
                const mm = String(match[2]).padStart(2, '0');
                const yyyy = parseInt(match[3], 10);
                if (yyyy < 2020 || yyyy > 2035) {
                  inputEl.style.borderColor = '#dc2626';
                  setTimeout(() => { inputEl.style.borderColor = '#7dd3fc'; }, 2000);
                  return;
                }
                const iso = `${yyyy}-${mm}-${dd}`;
                const d = new Date(iso);
                if (!isNaN(d.getTime()) && d.getFullYear() === yyyy) {
                  setSelectedDate(iso);
                  inputEl.value = '';
                } else {
                  inputEl.style.borderColor = '#dc2626';
                  setTimeout(() => { inputEl.style.borderColor = '#7dd3fc'; }, 2000);
                }
              } else {
                inputEl.style.borderColor = '#dc2626';
                setTimeout(() => { inputEl.style.borderColor = '#7dd3fc'; }, 2000);
              }
            };
            return (
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginTop: '0.3rem' }}>
                <input
                  type="text"
                  placeholder="DD.MM.YYYY — Enter அழுத்தவும்"
                  maxLength={10}
                  onKeyDown={(e) => { if (e.key === 'Enter') applyTypedDate(e.target.value, e.target); }}
                  style={{
                    flex: 1, padding: '0.35rem 0.6rem', borderRadius: '6px',
                    border: '1.5px solid #7dd3fc', fontSize: '0.83rem',
                    fontFamily: 'monospace', color: '#0f3b8c', outline: 'none',
                    backgroundColor: '#f0f9ff'
                  }}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    const inp = e.currentTarget.previousSibling;
                    applyTypedDate(inp.value, inp);
                  }}
                  style={{
                    padding: '0.35rem 0.7rem', backgroundColor: '#0f3b8c',
                    color: '#ffffff', border: 'none', borderRadius: '6px',
                    fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', whiteSpace: 'nowrap'
                  }}
                >செல் →</button>
              </div>
            );
          })()}
        </div>

        {/* Card 2: Automatic Diet (Disabled) */}
        <div style={{ backgroundColor: '#f1f5f9', borderRadius: '10px', padding: '1rem', border: '1.5px dashed #cbd5e1', opacity: 0.7, cursor: 'not-allowed', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input type="radio" checked={false} disabled readOnly style={{ cursor: 'not-allowed' }} />
            <span style={{ fontWeight: 'bold', fontSize: '1rem', color: '#64748b' }}>Automatic Diet 🚫</span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.3 }}>
            (Disabled - Patient wise automatic calculation not available)
          </div>
        </div>

        {/* Card 3: Manual Diet (Active) */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '10px', padding: '1rem', border: '2px solid #2563eb', boxShadow: '0 2px 8px rgba(37,99,235,0.15)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input type="radio" checked={true} readOnly style={{ cursor: 'pointer', accentColor: '#2563eb' }} />
            <span style={{ fontWeight: 'bold', fontSize: '1.05rem', color: '#1d4ed8' }}>Manual Diet</span>
            <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', fontSize: '0.75rem', fontWeight: 'bold', padding: '0.15rem 0.5rem', borderRadius: '12px' }}>ACTIVE</span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.3 }}>
            (Ward-wise manual count entry & calculation)
          </div>
        </div>

      </div>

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
              disabled={isPoriyalLocked}
              value={poriyalSelection.id || poriyalSelection.vegId || poriyalConfig.defaultVegetable.id}
              onChange={(e) => handleUpdatePoriyalVeg(e.target.value)}
              style={{
                padding: '0.52rem 1.05rem',
                borderRadius: '8px',
                border: isPoriyalLocked ? '2px solid #cbd5e1' : '2.5px solid #059669',
                backgroundColor: isPoriyalLocked ? '#e2e8f0' : '#ffffff',
                color: isPoriyalLocked ? '#64748b' : '#0f172a',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: isPoriyalLocked ? 'not-allowed' : 'pointer',
                outline: 'none',
                minWidth: '330px',
                boxShadow: isPoriyalLocked ? 'none' : '0 2px 6px rgba(5,150,105,0.15)'
              }}
            >
              {poriyalConfig.availableVegetables.map(v => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.nameEn}) - ₹{v.rate}/கிலோ {v.isDefault ? '⭐ [இன்றைய சுழற்சி காய்கறி]' : ''}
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

      {/* Dynamic Contractor A4 Print Buttons (2-in-1 Contractor Sheet, Contractor 1, Contractor 2, etc.) */}
      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem', padding: '0.75rem', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <button
          onClick={() => handlePrintContractor('BOTH')}
          style={{
            padding: '0.65rem 1rem',
            backgroundColor: '#0f3b8c',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 'bold',
            fontSize: '0.95rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s ease',
            boxShadow: '0 2px 4px rgba(15, 59, 140, 0.2)'
          }}
          title="Print 2-in-1 Contractor-Wise Diet Requirement Sheet (A4 Portrait - Contractor 1 & 2 Together)"
        >
          📑 2-in-1 Contractor Sheet (A4)
        </button>

        {contractorsList.map((c) => {
          const btnColors = [
            '#2563eb', // Code 1
            '#0284c7', // Code 2
            '#6366f1', // Code 3
            '#7c3aed', // Code 4
            '#c026d3'  // Code 5
          ];
          const color = btnColors[(c.code - 1) % btnColors.length] || '#2563eb';
          const assignedCount = calculatedItems.filter(item => String(item.contractorId) === String(c.code) && isPositiveDietItem(item)).length;
          const displayLabel = c.name ? (c.name.length > 20 ? `${c.name.slice(0, 18)}...` : c.name) : `Contractor ${c.code}`;

          return (
            <button
              key={c.code}
              onClick={() => handlePrintContractor(c.code)}
              style={{
                padding: '0.65rem 0.85rem',
                backgroundColor: color,
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold',
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                transition: 'all 0.2s ease',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}
              title={`Print Contractor ${c.code} (${c.name || ''}) – ${assignedCount} assigned items`}
            >
              📄 Contractor {c.code} – A4 ({assignedCount})
            </button>
          );
        })}

        <button
          onClick={() => handlePrintContractor('ALL')}
          style={{ padding: '0.65rem 1rem', backgroundColor: '#334155', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s ease' }}
          title="Print All Items Combined Daily Diet Requirement"
        >
          📑 All Items Combined
        </button>

        <button
          onClick={handleSendContractorEmails}
          disabled={isSendingEmail}
          style={{
            padding: '0.65rem 1.15rem',
            backgroundColor: isSendingEmail ? '#94a3b8' : '#047857',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 'bold',
            fontSize: '0.95rem',
            cursor: isSendingEmail ? 'wait' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s ease',
            boxShadow: '0 2px 4px rgba(4, 120, 87, 0.25)'
          }}
          title="Send Contractor 1 to srinivasanbalu23@gmail.com, Contractor 2 to jamoonali7@gmail.com, and report to viruthachalamgh@gmail.com & rajaji.gh@gmail.com"
        >
          {isSendingEmail ? '⏳ Sending...' : '📧 Send Email to Contractors'}
        </button>
      </div>

      {/* Email Dispatch Confirmation Banner */}
      {emailDispatchResult && (
        <div className="no-print" style={{ backgroundColor: '#ecfdf5', border: '1.5px solid #10b981', borderRadius: '8px', padding: '0.85rem 1.25rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: '0 2px 4px rgba(16, 185, 129, 0.15)' }}>
          <div>
            <div style={{ fontWeight: 800, color: '#065f46', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span>✅</span> <span>அனுப்பப்பட்டது (Emails Dispatched Successfully)</span>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#047857', marginTop: '3px' }}>
              📅 நாள்: <strong>{emailDispatchResult.sentDate}</strong> &nbsp;|&nbsp; ⏰ நேரம்: <strong>{emailDispatchResult.sentTime}</strong>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#0f172a', marginTop: '2px' }}>
              • Contractor 1 ({emailDispatchResult.contractor1Email}): <strong>{emailDispatchResult.c1ItemCount} பொருட்கள் அனுப்பப்பட்டது</strong><br />
              • Contractor 2 ({emailDispatchResult.contractor2Email}): <strong>{emailDispatchResult.c2ItemCount} பொருட்கள் அனுப்பப்பட்டது</strong><br />
              • அதிகாரப்பூர்வ அறிக்கை: <strong>{(emailDispatchResult.officialEmails || []).join(', ')}</strong>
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
              WARD WISE DIET DETAILS (MANUAL ENTRY)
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
                {manualRows.map((row, idx) => {
                  const rowLocked = false;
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
                            onClick={() => handleSaveWardRow(idx)}
                            style={{
                              padding: '0.35rem 0.75rem',
                              borderRadius: '6px',
                              border: '1.5px solid #ef4444',
                              backgroundColor: '#ffffff',
                              color: '#dc2626',
                              fontWeight: 800,
                              fontSize: '0.825rem',
                              cursor: 'pointer',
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

          {/* Add Row, Save All, Unlock all & Reset Buttons (hidden on print) */}
          <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1rem', backgroundColor: '#f8fafc', border: '1.5px solid #0f3b8c', borderTop: 'none', borderRadius: '0 0 8px 8px', flexWrap: 'wrap', gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleAddRow}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '0.52rem 1rem',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(37,99,235,0.2)'
                }}
              >
                ➕ Add Ward Row
              </button>

              {/* Save All Button (Red bordered box matching reference screen) */}
              <button
                type="button"
                onClick={handleSaveAllWards}
                disabled={isSaving}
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
                  cursor: isSaving ? 'not-allowed' : 'pointer',
                  boxShadow: '0 1px 3px rgba(239,68,68,0.2)',
                  transition: 'all 0.15s ease'
                }}
                title="Save all ward entries for the selected date to the SQL database"
              >
                💾 Save All
              </button>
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

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '0.5rem' }}>
            <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '1050px', width: '100%', maxHeight: '96vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
              
              {/* Modal Toolbar (No-Print) */}
              <div className="no-print" style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: '12px 12px 0 0', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a', fontWeight: 'bold' }}>
                    CONTRACTOR-WISE DIET REQUIREMENT
                  </h3>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
                    Date: <strong>{formattedSelectedDate}</strong> | Total Diet: <strong>{totalDietPatientsCount}</strong> | Egg Count: <strong>{totalEggPatientsCount}</strong>
                  </div>
                  
                  {/* View Mode Tabs */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    <button
                      onClick={() => setContractorModalTab('BOTH')}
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
                      📑 2-in-1 Both (1 & 2)
                    </button>
                    {[
                      { code: 1, name: 'Srinivasan B' },
                      { code: 2, name: 'Jamunali JM' }
                    ].map((c) => {
                      const isAct = String(contractorModalTab) === String(c.code);
                      const cCount = calculatedItems.filter(item => {
                        const cid = (item.contractorId === 2 || String(item.contractorId) === '2') ? 2 : 1;
                        return cid === c.code && isPositiveDietItem(item);
                      }).length;
                      return (
                        <button
                          key={c.code}
                          onClick={() => setContractorModalTab(String(c.code))}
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
                          📄 Contractor {c.code} ({c.name}) [{cCount}]
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setContractorModalTab('ALL')}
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
                      📑 All Items Combined
                    </button>
                  </div>
                </div>

                {/* Action Buttons as circled in Image 1 */}
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button 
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
                    title="Download PDF file (Full Tamil font with exact layout)"
                  >
                    {isGeneratingPdf ? '⏳ PDF...' : 'PDF'}
                  </button>

                  <button 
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
                    onClick={handleSendContractorEmails}
                    disabled={isSendingEmail}
                    style={{
                      backgroundColor: isSendingEmail ? '#94a3b8' : '#047857',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0.5rem 1.15rem',
                      fontWeight: '800',
                      fontSize: '0.95rem',
                      cursor: isSendingEmail ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(4, 120, 87, 0.25)'
                    }}
                    title="Send Contractor 1 & 2 diet emails and hospital report"
                  >
                    {isSendingEmail ? '⏳ Sending...' : '📧 Send Email'}
                  </button>

                  <button 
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
                    onClick={() => setActiveContractorModal(null)}
                    className="btn btn-outline"
                    style={{ padding: '0.5rem 0.9rem', fontWeight: 600, backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    ✕ Close
                  </button>
                </div>
              </div>

              {/* Dedicated full export container for html2canvas to capture BOTH Contractor 1 and Contractor 2 with 100% full height and signatures */}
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
                {renderContractorSection(1)}
                <div style={{ display: 'flex', alignItems: 'center', margin: '4px 0', gap: '8px', color: '#0284c7' }}>
                  <span style={{ fontSize: '0.85rem' }}>✂</span>
                  <div style={{ flex: 1, borderBottom: '1.5px dashed #0284c7' }}></div>
                  <span style={{ fontSize: '0.85rem' }}>✂</span>
                </div>
                {renderContractorSection(2)}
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
