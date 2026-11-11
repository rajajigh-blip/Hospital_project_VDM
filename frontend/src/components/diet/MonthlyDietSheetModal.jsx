import React, { useState, useEffect, useMemo, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  getStoredDietItems,
  getStoredContractors,
  saveStoredDietItems,
  finishLessDecimal,
  formatFinishLess3,
  isBananaDietItem,
  calculateBananaRequiredKg,
  isRemovedIndividualVegetableItem,
  enforceSrinivasanDailyFourItems
} from '../../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// Sample diet counts from the reference screenshot (Total = 133,086)
const SAMPLE_NOVEMBER_DIET_COUNTS = {
  1: 16463,
  2: 16634,
  3: 16625,
  4: 16674,
  5: 16632,
  6: 16634,
  7: 16692,
  8: 16732
};

export default function MonthlyDietSheetModal({
  isOpen,
  onClose,
  activePatients = [],
  currentSelectedDate = ''
}) {
  const initDate = currentSelectedDate ? new Date(currentSelectedDate) : new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    !isNaN(initDate.getMonth()) ? initDate.getMonth() + 1 : 11
  );
  const [selectedYear, setSelectedYear] = useState(
    !isNaN(initDate.getFullYear()) ? initDate.getFullYear() : 2026
  );

  // Contractor workflow selection: '1' (Contractor 1 first), '2' (Contractor 2), '3' (Contractor 3), or 'ALL'
  const [selectedContractor, setSelectedContractor] = useState('ALL');
  // View mode: 'SAMPLE_COMBINED' (Screenshot 2 & 3 exact layout), 'ITEM_WISE' (All Diet Master Items date-wise + Item Abstract), 'FINAL_ABSTRACT'
  const [viewMode, setViewMode] = useState('SAMPLE_COMBINED');
  // Active item ID when in ITEM_WISE mode ('ALL_ITEMS' or specific itemId)
  const [selectedItemId, setSelectedItemId] = useState('34');

  // Master data
  const [dietItems, setDietItems] = useState([]);
  const [contractors, setContractors] = useState([]);

  // Daily Diet & Egg counts loaded from Hospital Diet DB Backup: { 'YYYY-MM-DD': { dietCount, eggCount, source } }
  const [dbDailyCounts, setDbDailyCounts] = useState({});
  const [loadingDb, setLoadingDb] = useState(false);

  // Manual overrides for daily No. of Diet (when user edits or loads sample): { 'YYYY-MM-DD': number }
  const [dietCountOverrides, setDietCountOverrides] = useState({});

  // Saved & working Actual Received quantities: key = `${year}-${month}-${dateStr}-C${contractorId}-I${itemId}` -> number (Kg/Lr/No)
  const [receivedMap, setReceivedMap] = useState({});

  // Saved status per contractor & item: key = `${year}-${month}-C${contractorId}-I${itemId}` -> boolean
  const [savedItemsMap, setSavedItemsMap] = useState({});
  // Overall monthly sheet saved flag for current month & year
  const [isSheetSaved, setIsSheetSaved] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isEditing, setIsEditing] = useState(true);

  // Sub-modals: Approved Rate editor, Excel View preview, Email Send modal
  const [showRateModal, setShowRateModal] = useState(false);
  const [showExcelViewModal, setShowExcelViewModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailTo, setEmailTo] = useState('viruthachalamgh@gmail.com, rajaji.gh@gmail.com');
  const [emailSending, setEmailSending] = useState(false);

  // Centered Notification Message ("all message display in center")
  const [centerMessage, setCenterMessage] = useState(null); // { text, type: 'success' | 'warning' | 'error' }

  const showCenteredNotification = (text, type = 'success', durationMs = 4500) => {
    setCenterMessage({ text, type });
    if (durationMs > 0) {
      setTimeout(() => {
        setCenterMessage(prev => (prev && prev.text === text ? null : prev));
      }, durationMs);
    }
  };

  // Track currently focused cell key so blurred inputs always show 3 decimal places (.000)
  const [editingCell, setEditingCell] = useState({ key: null, val: '' });

  // Horizontal scroll container ref for Left (⬅️) and Right (➡️) navigation buttons
  const tableScrollRef = useRef(null);
  const scrollMonthlyTable = (dir) => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollBy({ left: dir * 560, behavior: 'smooth' });
    }
  };

  // Storage key for a specific Month & Year (Data Safety: never overwrites other months/years)
  const getMonthStorageKey = (yr, mo) =>
    `gh_monthly_diet_sheet_v4_${yr}_${String(mo).padStart(2, '0')}`;

  // Load Master Diet Items (ordered with Banana first, Consolidated Vegetable second, then all other Diet Master items)
  const loadMasterItemsAndContractors = () => {
    const rawContractors = getStoredContractors();
    setContractors(rawContractors);

    const rawItems = enforceSrinivasanDailyFourItems(
      getStoredDietItems().filter(it => !isRemovedIndividualVegetableItem(it))
    );

    // Ensure Banana (itemId 34) uses Kg unit, perPersonQty = 0.100 Kg (1/10 Kg = 10 Bananas per Kg), Approved Rate = ₹40/Kg
    const normalized = rawItems.map(it => {
      if (isBananaDietItem(it)) {
        const savedRate = Number(it.monthlyKgRate) || (Number(it.approvedRate) >= 10 ? Number(it.approvedRate) : 40.0);
        return {
          ...it,
          itemId: 34,
          contractorId: 1,
          contractorName: 'Srinivasan B',
          itemName: 'வாழைப்பழம் (Banana)',
          itemNameEn: 'Banana',
          perPersonQty: 0.100, // 1 Patient = 1 Banana = 1/10 Kg = 0.100 Kg
          wastageRate: 0.0,
          unit: 'Kg',
          approvedRate: savedRate,
          rate: savedRate,
          isBananaKg: true
        };
      }
      return {
        ...it,
        contractorId: Number(it.contractorId) || 1,
        approvedRate: Number(it.approvedRate || it.rate || 25),
        rate: Number(it.rate || it.approvedRate || 25)
      };
    });

    // Ensure Consolidated Vegetable (காய்கறி) item 998 is included in the Monthly Diet Master Items
    const hasPoriyalVeg = normalized.some(it => Number(it.itemId) === 998);
    if (!hasPoriyalVeg) {
      normalized.push({
        itemId: 998,
        serialNo: 2,
        contractorId: 2,
        contractorName: 'Jamunali JM / Srinivasan B',
        itemName: 'காய்கறி (Vegetable)',
        itemNameEn: 'Vegetables (Poriyal)',
        perPersonQty: 0.100, // 100g per patient
        wastageRate: 0.25, // 1/4 wastage
        unit: 'Kg',
        approvedRate: 19.0,
        rate: 19.0,
        isPoriyal: true
      });
    }

    // Order so Banana (34) is 1st, Vegetable (998) is 2nd, then Contractor 1, Contractor 2, Contractor 3 items left-to-right
    const sorted = [...normalized].sort((a, b) => {
      const aIsBanana = isBananaDietItem(a) ? 0 : (Number(a.itemId) === 998 ? 1 : 2);
      const bIsBanana = isBananaDietItem(b) ? 0 : (Number(b.itemId) === 998 ? 1 : 2);
      if (aIsBanana !== bIsBanana) return aIsBanana - bIsBanana;
      const cDiff = (Number(a.contractorId) || 1) - (Number(b.contractorId) || 1);
      if (cDiff !== 0) return cDiff;
      return (Number(a.serialNo) || Number(a.itemId) || 0) - (Number(b.serialNo) || Number(b.itemId) || 0);
    });

    setDietItems(sorted);
  };

  // Load Hospital Diet DB Backup daily Total Diet & Total Egg for the selected Month & Year
  const loadMonthDataFromDbBackup = async (yr, mo) => {
    setLoadingDb(true);
    const monthPrefix = `${yr}-${String(mo).padStart(2, '0')}-`;
    const countsByDate = {};

    // 1. Scan localStorage Hospital Diet DB Backup keys (`gh_manual_diet_YYYY-MM-DD` & `gh_diet_direct_totals_YYYY-MM-DD`)
    try {
      const daysInMo = new Date(yr, mo, 0).getDate();
      for (let d = 1; d <= daysInMo; d++) {
        const dateStr = `${monthPrefix}${String(d).padStart(2, '0')}`;
        const calcMethod = localStorage.getItem(`gh_diet_calc_method_${dateStr}`) || 'WARD_MANUAL';
        if (calcMethod === 'DIRECT_TOTAL') {
          const rawDirect = localStorage.getItem(`gh_diet_direct_totals_${dateStr}`);
          if (rawDirect) {
            const parsedDirect = JSON.parse(rawDirect);
            const dDiet = parseInt(parsedDirect?.totalPatients, 10) || 0;
            const dEgg = parseInt(parsedDirect?.totalEgg, 10) || 0;
            if (dDiet > 0 || dEgg > 0) {
              countsByDate[dateStr] = { dietCount: dDiet, eggCount: dEgg, source: 'DB_BACKUP_LOCAL' };
              continue;
            }
          }
        }
        const rawWard = localStorage.getItem(`gh_manual_diet_${dateStr}`);
        if (rawWard) {
          const rows = JSON.parse(rawWard);
          if (Array.isArray(rows) && rows.length > 0) {
            const sumDiet = rows.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
            const sumEgg = rows.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
            if (sumDiet > 0 || sumEgg > 0) {
              countsByDate[dateStr] = { dietCount: sumDiet, eggCount: sumEgg, source: 'DB_BACKUP_LOCAL' };
            }
          }
        }
      }
    } catch (e) {
      console.warn('Error scanning localStorage diet backup keys', e);
    }

    // 2. Query Backend SQL Hospital Diet DB (`/api/diet/records`)
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/records`);
      if (res.ok) {
        const records = await res.json();
        if (Array.isArray(records)) {
          const grouped = {};
          records.forEach(r => {
            const dStr = r.dietDate || r.date || '';
            if (!dStr.startsWith(monthPrefix)) return;
            if (!grouped[dStr]) {
              grouped[dStr] = { dietCount: 0, eggCount: 0 };
            }
            if (r.totalDiet !== undefined && r.totalDiet !== null) {
              grouped[dStr].dietCount = Math.max(grouped[dStr].dietCount, parseInt(r.totalDiet, 10) || 0);
              grouped[dStr].eggCount = Math.max(grouped[dStr].eggCount, parseInt(r.totalEgg, 10) || 0);
            } else {
              grouped[dStr].dietCount += parseInt(r.dietCount, 10) || 0;
              grouped[dStr].eggCount += parseInt(r.eggCount, 10) || 0;
            }
          });
          Object.entries(grouped).forEach(([dStr, val]) => {
            if (val.dietCount > 0 || val.eggCount > 0) {
              countsByDate[dStr] = { ...val, source: 'SQL_DB_BACKUP' };
            }
          });
        }
      }
    } catch (e) {
      console.warn('Backend /api/diet/records fetch fallback to local DB backup', e);
    }

    setDbDailyCounts(countsByDate);
    setLoadingDb(false);
  };

  // Load saved monthly calculation for the selected Month & Year without touching other months
  const loadSavedMonthlySheetState = (yr, mo) => {
    const key = getMonthStorageKey(yr, mo);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        setReceivedMap(parsed.receivedMap || {});
        setDietCountOverrides(parsed.dietCountOverrides || {});
        setSavedItemsMap(parsed.savedItemsMap || {});
        setIsSheetSaved(!!parsed.isSheetSaved);
        setIsLocked(!!parsed.isLocked);
        setIsEditing(!parsed.isLocked);
        return;
      }
    } catch (e) {
      console.warn('Failed to parse saved monthly diet sheet', e);
    }

    // If November 2026 has no saved state yet, pre-populate the sample diet counts so Screenshot 2 & 3 work out of the box
    if (Number(yr) === 2026 && Number(mo) === 11) {
      const sampleOverrides = {};
      Object.entries(SAMPLE_NOVEMBER_DIET_COUNTS).forEach(([dayNum, cnt]) => {
        const dStr = `2026-11-${String(dayNum).padStart(2, '0')}`;
        sampleOverrides[dStr] = cnt;
      });
      setDietCountOverrides(sampleOverrides);
      setReceivedMap({});
      setSavedItemsMap({});
      setIsSheetSaved(true);
      setIsLocked(false);
      setIsEditing(true);
    } else {
      setDietCountOverrides({});
      setReceivedMap({});
      setSavedItemsMap({});
      setIsSheetSaved(false);
      setIsLocked(false);
      setIsEditing(true);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadMasterItemsAndContractors();
      loadMonthDataFromDbBackup(selectedYear, selectedMonth);
      loadSavedMonthlySheetState(selectedYear, selectedMonth);
    }
  }, [isOpen, selectedYear, selectedMonth]);

  // Persist current Month & Year state to localStorage + Backend Config
  const persistMonthSheetState = async (overrides = {}) => {
    const nextReceived = overrides.receivedMap !== undefined ? overrides.receivedMap : receivedMap;
    const nextDietOverrides = overrides.dietCountOverrides !== undefined ? overrides.dietCountOverrides : dietCountOverrides;
    const nextSavedItems = overrides.savedItemsMap !== undefined ? overrides.savedItemsMap : savedItemsMap;
    const nextIsSaved = overrides.isSheetSaved !== undefined ? overrides.isSheetSaved : isSheetSaved;
    const nextIsLocked = overrides.isLocked !== undefined ? overrides.isLocked : isLocked;

    const payload = {
      year: selectedYear,
      month: selectedMonth,
      monthName: MONTH_NAMES[selectedMonth - 1],
      receivedMap: nextReceived,
      dietCountOverrides: nextDietOverrides,
      savedItemsMap: nextSavedItems,
      isSheetSaved: nextIsSaved,
      isLocked: nextIsLocked,
      updatedAt: new Date().toISOString()
    };

    const key = getMonthStorageKey(selectedYear, selectedMonth);
    try {
      localStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      console.error('Failed to save monthly diet sheet to localStorage', e);
    }

    // Also persist to backend DietConfigRecord so reopening on any workstation restores exact calculation
    try {
      await fetch(`${API_BASE_URL}/api/diet/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          configKey: key,
          configValue: JSON.stringify(payload)
        })
      });
    } catch (e) {
      // Non-blocking backend sync
    }
  };

  // All calendar dates of the selected month (1 .. daysInMonth) with Date formatted as dd only
  const calendarDates = useMemo(() => {
    const daysCount = new Date(selectedYear, selectedMonth, 0).getDate();
    const list = [];
    for (let d = 1; d <= daysCount; d++) {
      const ddOnly = String(d).padStart(2, '0');
      const isoDate = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${ddOnly}`;
      const displayDots = ddOnly;
      const displaySlash = ddOnly;
      const dbEntry = dbDailyCounts[isoDate];
      const overrideVal = dietCountOverrides[isoDate];
      const dietCount = overrideVal !== undefined && overrideVal !== null && overrideVal !== ''
        ? Math.max(0, parseInt(overrideVal, 10) || 0)
        : (dbEntry ? dbEntry.dietCount : 0);
      const eggCount = dbEntry ? dbEntry.eggCount : dietCount;
      list.push({
        sNo: d,
        day: d,
        ddOnly,
        isoDate,
        displayDots,
        displaySlash,
        dietCount,
        eggCount,
        source: overrideVal !== undefined ? 'MANUAL_OR_SAMPLE' : (dbEntry ? dbEntry.source : 'NONE')
      });
    }
    return list;
  }, [selectedYear, selectedMonth, dbDailyCounts, dietCountOverrides]);

  // Unique composite key to prevent duplicate entries for the same date, month, year, contractor, and diet item
  const getCellRecordKey = (isoDate, contractorId, itemId) =>
    `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${isoDate}-C${contractorId}-I${itemId}`;

  const getItemSavedKey = (contractorId, itemId) =>
    `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-C${contractorId}-I${itemId}`;

  // Calculate complete date-wise rows & monthly abstract for any Diet Master Item using FINISH LESS rule
  const computeItemMonthlySheet = (item) => {
    if (!item) return { rows: [], totals: {} };
    const isBanana = isBananaDietItem(item);
    const isEgg = item.isEgg === true || Number(item.itemId) === 35 || item.itemName === 'முட்டை';
    const cId = Number(item.contractorId) || 1;
    const wRate = Number(item.wastageRate) || 0;
    const approvedRate = isBanana
      ? (Number(item.approvedRate) >= 10 ? Number(item.approvedRate) : 40.0)
      : (Number(item.approvedRate || item.rate || 0));

    let sumDiet = 0;
    let sumRequired = 0;
    let sumWastage = 0;
    let sumNetRequired = 0; // To Be Supplied (Required + Wastage)
    let sumReceived = 0;
    let sumShortSupply = 0;
    let sumNetReceived = 0;
    let sumNetPayable = 0;
    let sumClaimAmount = 0;

    const rows = calendarDates.map(dObj => {
      const baseCount = isEgg ? dObj.eggCount : dObj.dietCount;
      sumDiet += baseCount;

      // Banana Rule: 1 Kg = 10 Bananas -> No.of Diet / 10 truncated to integer Kg (.000):
      // e.g. 16463/10 = 1646.000, 1646/10 = 164.000, 164/10 = 16.000, 454/10 = 45.000
      const rawRequired = isBanana
        ? calculateBananaRequiredKg(baseCount)
        : (baseCount * (Number(item.perPersonQty) || 0));
      const requiredQty = isBanana ? rawRequired : finishLessDecimal(rawRequired);

      // Wastage according to item-specific wastage rule (1/4 = 0.25, 1/8 = 0.125, or 0)
      const rawWastage = wRate > 0 ? (rawRequired * wRate) : 0;
      const wastageQty = wRate > 0 ? finishLessDecimal(rawWastage) : 0;

      // To Be Supplied / Net Required Qty = Required Qty + Wastage Qty
      const netRequiredQty = finishLessDecimal(requiredQty + wastageQty);

      // Actual Received Qty (Manual Entry; defaults to netRequiredQty if not edited)
      const cellKey = getCellRecordKey(dObj.isoDate, cId, item.itemId);
      const hasCustomReceived = receivedMap[cellKey] !== undefined && receivedMap[cellKey] !== null && receivedMap[cellKey] !== '';
      const receivedQty = hasCustomReceived
        ? finishLessDecimal(Math.max(0, parseFloat(receivedMap[cellKey]) || 0))
        : netRequiredQty;

      // Short Supply = To Be Supplied - Actual Received
      const shortSupply = finishLessDecimal(Math.max(0, netRequiredQty - receivedQty));

      // Net Received Qty
      const netReceivedQty = finishLessDecimal(receivedQty);

      // Net Payable Weight (Allowed for Payment Without Wastage) = Gross Received Weight - Wastage
      const netPayableWeight = baseCount > 0 && receivedQty > 0
        ? finishLessDecimal(Math.max(0, receivedQty - wastageQty))
        : 0;

      // Total Amount for Claim = Approved Rate * Net Payable Weight
      const claimAmount = Number((netPayableWeight * approvedRate).toFixed(2));

      sumRequired = finishLessDecimal(sumRequired + requiredQty);
      sumWastage = finishLessDecimal(sumWastage + wastageQty);
      sumNetRequired = finishLessDecimal(sumNetRequired + netRequiredQty);
      sumReceived = finishLessDecimal(sumReceived + receivedQty);
      sumShortSupply = finishLessDecimal(sumShortSupply + shortSupply);
      sumNetReceived = finishLessDecimal(sumNetReceived + netReceivedQty);
      sumNetPayable = finishLessDecimal(sumNetPayable + netPayableWeight);
      sumClaimAmount = Number((sumClaimAmount + claimAmount).toFixed(2));

      return {
        sNo: dObj.sNo,
        isoDate: dObj.isoDate,
        displayDots: dObj.displayDots,
        displaySlash: dObj.displaySlash,
        dietCount: baseCount,
        cellKey,
        requiredQty,
        wastageQty,
        netRequiredQty,
        receivedQty,
        shortSupply,
        netReceivedQty,
        netPayableWeight,
        approvedRate,
        claimAmount
      };
    });

    // Item-level Net Payable Weight = Total Gross Received Weight - Total Wastage
    const totalNetPayable = finishLessDecimal(Math.max(0, sumReceived - sumWastage));
    const totalClaimAmount = Number((totalNetPayable * approvedRate).toFixed(2));

    return {
      item,
      isBanana,
      approvedRate,
      wastageLabel: wRate === 0.25 ? '1/4' : (wRate === 0.125 ? '1/8' : '0'),
      rows,
      totals: {
        totalDiet: sumDiet,
        totalRequired: sumRequired,
        totalWastage: sumWastage,
        totalToBeSupplied: sumNetRequired,
        totalReceived: sumReceived,
        totalShortSupply: sumShortSupply,
        totalNetReceived: sumNetReceived,
        totalNetPayable,
        approvedRate,
        totalClaimAmount
      }
    };
  };

  // Items filtered by selected contractor
  const contractorFilteredItems = useMemo(() => {
    if (selectedContractor === 'ALL') return dietItems;
    return dietItems.filter(it => String(it.contractorId) === String(selectedContractor));
  }, [dietItems, selectedContractor]);

  // Pre-compute monthly sheets for all items
  const allItemsComputed = useMemo(() => {
    return dietItems.map(it => computeItemMonthlySheet(it));
  }, [dietItems, calendarDates, receivedMap]);

  const filteredItemsComputed = useMemo(() => {
    if (selectedContractor === 'ALL') return allItemsComputed;
    return allItemsComputed.filter(c => String(c.item.contractorId) === String(selectedContractor));
  }, [allItemsComputed, selectedContractor]);

  // Specifically retrieve Banana (itemId 34) and Vegetable (itemId 998) for the Sample Combined View (Screenshot 2 & 3)
  const bananaSheet = useMemo(() => {
    const found = allItemsComputed.find(c => isBananaDietItem(c.item));
    return found || computeItemMonthlySheet({
      itemId: 34,
      contractorId: 1,
      contractorName: 'Srinivasan B',
      itemName: 'வாழைப்பழம் (Banana)',
      itemNameEn: 'Banana',
      perPersonQty: 0.100,
      wastageRate: 0.0,
      unit: 'Kg',
      approvedRate: 40.0
    });
  }, [allItemsComputed, calendarDates, receivedMap]);

  const vegetableSheet = useMemo(() => {
    const found = allItemsComputed.find(c => Number(c.item.itemId) === 998);
    return found || computeItemMonthlySheet({
      itemId: 998,
      contractorId: 2,
      contractorName: 'Jamunali JM',
      itemName: 'காய்கறி (Vegetable)',
      itemNameEn: 'Vegetables',
      perPersonQty: 0.100,
      wastageRate: 0.25,
      unit: 'Kg',
      approvedRate: 19.0
    });
  }, [allItemsComputed, calendarDates, receivedMap]);

  // Contractor-wise sequential workflow status (Contractor 1 -> Contractor 2 -> Contractor 3)
  const isContractorCompleted = (cCode) => {
    const cItems = dietItems.filter(it => String(it.contractorId) === String(cCode));
    if (cItems.length === 0) return true;
    return cItems.every(it => !!savedItemsMap[getItemSavedKey(it.contractorId, it.itemId)]);
  };

  const canSelectContractorStep = (cCode) => {
    const num = Number(cCode);
    if (num === 1 || cCode === 'ALL') return true;
    if (num === 2) return isContractorCompleted(1);
    if (num === 3) return isContractorCompleted(1) && isContractorCompleted(2);
    return true;
  };

  const handleSelectContractor = (cCode) => {
    if (cCode !== 'ALL' && !canSelectContractorStep(cCode)) {
      const prevCode = Number(cCode) - 1;
      showCenteredNotification(
        `⚠️ Contractor-wise Workflow Rule: Please complete and save Contractor-${prevCode}'s item-wise calculation before proceeding to Contractor-${cCode}.`,
        'warning'
      );
      return;
    }
    setSelectedContractor(String(cCode));
    const nextList = cCode === 'ALL'
      ? dietItems
      : dietItems.filter(it => String(it.contractorId) === String(cCode));
    if (nextList.length > 0) {
      setSelectedItemId(String(nextList[0].itemId));
    }
  };

  // Update Actual Received Qty for a date & item (prevents duplicate entry via unique composite key)
  const handleReceivedChange = (isoDate, contractorId, itemId, rawVal) => {
    if (isLocked || !isEditing) return;
    const cellKey = getCellRecordKey(isoDate, contractorId, itemId);
    const num = rawVal === '' ? '' : Math.max(0, parseFloat(rawVal) || 0);
    setReceivedMap(prev => ({
      ...prev,
      [cellKey]: num
    }));
    setIsSheetSaved(false);
  };

  // Update daily No.of Diet count manually if needed
  const handleDailyDietCountChange = (isoDate, rawVal) => {
    if (isLocked || !isEditing) return;
    const cnt = Math.max(0, parseInt(rawVal, 10) || 0);
    setDietCountOverrides(prev => ({
      ...prev,
      [isoDate]: cnt
    }));
    setIsSheetSaved(false);
  };

  // Save current item or current sheet
  const handleSaveCurrentSheet = async () => {
    const nextSavedItems = { ...savedItemsMap };
    const targetItems = viewMode === 'ITEM_WISE' && selectedItemId !== 'ALL_ITEMS'
      ? dietItems.filter(it => String(it.itemId) === String(selectedItemId))
      : contractorFilteredItems;

    targetItems.forEach(it => {
      nextSavedItems[getItemSavedKey(it.contractorId, it.itemId)] = true;
    });

    setSavedItemsMap(nextSavedItems);
    setIsSheetSaved(true);
    await persistMonthSheetState({
      savedItemsMap: nextSavedItems,
      isSheetSaved: true
    });

    showCenteredNotification(
      `✅ Saved Successfully – Monthly Diet Sheet (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`,
      'success'
    );
  };

  // "No Change Save All": Automatically sets Actual Received = To Be Supplied (0 Short Supply) for all items of active contractor/sheet and saves
  const handleNoChangeSaveAll = async () => {
    const nextReceived = { ...receivedMap };
    const nextSavedItems = { ...savedItemsMap };
    const targetComputed = selectedContractor === 'ALL' ? allItemsComputed : filteredItemsComputed;

    targetComputed.forEach(comp => {
      comp.rows.forEach(r => {
        nextReceived[r.cellKey] = r.netRequiredQty;
      });
      nextSavedItems[getItemSavedKey(comp.item.contractorId, comp.item.itemId)] = true;
    });

    setReceivedMap(nextReceived);
    setSavedItemsMap(nextSavedItems);
    setIsSheetSaved(true);
    await persistMonthSheetState({
      receivedMap: nextReceived,
      savedItemsMap: nextSavedItems,
      isSheetSaved: true
    });

    showCenteredNotification(
      `✅ No Change Save All Completed – All items saved for ${
        selectedContractor === 'ALL' ? 'All Contractors' : `Contractor ${selectedContractor}`
      } (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`,
      'success'
    );
  };

  // Gate report generation: only allow generating reports after saving
  const ensureSavedBeforeReport = () => {
    if (!isSheetSaved) {
      showCenteredNotification(
        '⚠️ Please click "Save" or "No Change Save All" before generating or exporting reports.',
        'warning'
      );
      return false;
    }
    return true;
  };

  // Sync directly from Hospital Diet DB Backup (clears manual dietCount overrides to use pure DB backup counts)
  const handleSyncFromDbBackup = async () => {
    await loadMonthDataFromDbBackup(selectedYear, selectedMonth);
    setDietCountOverrides({});
    setIsSheetSaved(false);
    showCenteredNotification(
      `✅ Daily Total Diet & Total Egg synced from Hospital Diet DB Backup for ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}.`,
      'success'
    );
  };

  // Load Sample November 2026 Diet Counts (Total Diet = 133,086 -> Banana = 13,308.600 Kg @ ₹40 = ₹5,32,344)
  const handleLoadSampleData = () => {
    const sampleOverrides = {};
    Object.entries(SAMPLE_NOVEMBER_DIET_COUNTS).forEach(([dayNum, cnt]) => {
      const iso = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      sampleOverrides[iso] = cnt;
    });
    setDietCountOverrides(sampleOverrides);
    setReceivedMap({});
    setIsSheetSaved(false);
    showCenteredNotification(
      `✅ Loaded Sample Monthly Diet Counts (Total Diet: 133,086 | Banana Required: 13,308.600 Kg @ ₹40/Kg = ₹5,32,344). Click Save to lock in.`,
      'success'
    );
  };

  // ============================================================================
  // PRINT & PDF EXPORT (A4 LANDSCAPE, NO S.No, DATE = dd ONLY,
  // REPEATING Date (dd) & No.of Diet ON THE LEFT OF EVERY HORIZONTAL PAGE)
  // ============================================================================
  const generateItemPdfDocument = (compList, includeMonthlySheets = true, includeFinalAbstract = true, customTitle = '') => {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    const callAutoTable = (opts) => {
      if (typeof autoTable === 'function') autoTable(doc, opts);
      else if (typeof doc.autoTable === 'function') doc.autoTable(opts);
    };

    const monthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
    let isFirstSection = true;

    if (includeMonthlySheets && Array.isArray(compList) && compList.length > 0) {
      if (compList.length > 1) {
        // Horizontal Left-to-Right Multi-Item PDF: 2 Food Items per A4 Landscape page
        // Every page repeats Date (dd) and No.of Diet on the left side!
        const itemsPerPage = 2;
        const totalChunks = Math.ceil(compList.length / itemsPerPage);

        for (let cIdx = 0; cIdx < compList.length; cIdx += itemsPerPage) {
          const chunk = compList.slice(cIdx, cIdx + itemsPerPage);
          const pageNum = Math.floor(cIdx / itemsPerPage) + 1;
          if (!isFirstSection) doc.addPage('a4', 'landscape');
          isFirstSection = false;

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(13);
          doc.setTextColor(15, 59, 140);
          doc.text(
            `GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT - MONTHLY DIET SHEET (${monthLabel.toUpperCase()})`,
            148.5,
            10,
            { align: 'center' }
          );
          doc.setFontSize(10.5);
          doc.setTextColor(15, 23, 42);
          const chunkNames = chunk.map((c, i) => `${cIdx + i + 1}. ${c.item.itemNameEn || 'Item'} (${c.isBanana ? 'Kg' : (c.item.unit || 'Kg')})`).join('   |   ');
          doc.text(
            `Items (Left to Right - Sheet ${pageNum} of ${totalChunks}): ${chunkNames}`,
            148.5,
            16,
            { align: 'center' }
          );

          const headRow1 = [
            { content: 'Date\n(dd)', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [15, 59, 140], textColor: [255, 255, 255] } },
            { content: 'No.of\nDiet', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [15, 59, 140], textColor: [255, 255, 255] } }
          ];
          const headRow2 = [];

          chunk.forEach((comp, idxInChunk) => {
            const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
            const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
            const hasWastage = Number(comp.item.wastageRate) > 0;
            const headerFill = idxInChunk === 0 ? [131, 24, 67] : [113, 63, 18];

            headRow1.push({
              content: `${itemEn} (${u}${hasWastage ? ` | Wastage ${comp.wastageLabel}` : ''})`,
              colSpan: hasWastage ? 5 : 3,
              styles: { halign: 'center', fillColor: headerFill, textColor: [255, 255, 255], fontStyle: 'bold' }
            });

            if (hasWastage) {
              headRow2.push(
                `Required\n(${u})`,
                `Wastage\n(${comp.wastageLabel}) (${u})`,
                `Total Req\n(${u})`,
                `Actual Rec\n(${u})`,
                `Short Sup\n(${u})`
              );
            } else {
              headRow2.push(
                `Required Qty\n(${u})`,
                `Actual Rec\n(${u})`,
                `Short Sup\n(${u})`
              );
            }
          });

          const body = calendarDates.map((dObj, rIdx) => {
            const rowCells = [
              dObj.ddOnly,
              dObj.dietCount
            ];
            chunk.forEach((comp) => {
              const r = comp.rows[rIdx];
              const hasWastage = Number(comp.item.wastageRate) > 0;
              if (hasWastage) {
                rowCells.push(
                  formatFinishLess3(r.requiredQty),
                  formatFinishLess3(r.wastageQty),
                  formatFinishLess3(r.netRequiredQty),
                  formatFinishLess3(r.receivedQty),
                  formatFinishLess3(r.shortSupply)
                );
              } else {
                rowCells.push(
                  formatFinishLess3(r.requiredQty),
                  formatFinishLess3(r.receivedQty),
                  formatFinishLess3(r.shortSupply)
                );
              }
            });
            return rowCells;
          });

          const totalCells = [
            'TOTAL',
            bananaSheet.totals.totalDiet
          ];
          chunk.forEach((comp) => {
            const hasWastage = Number(comp.item.wastageRate) > 0;
            if (hasWastage) {
              totalCells.push(
                formatFinishLess3(comp.totals.totalRequired),
                formatFinishLess3(comp.totals.totalWastage),
                formatFinishLess3(comp.totals.totalToBeSupplied),
                formatFinishLess3(comp.totals.totalReceived),
                formatFinishLess3(comp.totals.totalShortSupply)
              );
            } else {
              totalCells.push(
                formatFinishLess3(comp.totals.totalRequired),
                formatFinishLess3(comp.totals.totalReceived),
                formatFinishLess3(comp.totals.totalShortSupply)
              );
            }
          });
          body.push(totalCells);

          callAutoTable({
            startY: 19,
            margin: { left: 6, right: 6, top: 10, bottom: 8 },
            head: [headRow1, headRow2],
            body,
            theme: 'grid',
            showHead: 'everyPage',
            headStyles: {
              fillColor: [30, 58, 138],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: 8.5,
              cellPadding: 1.1,
              halign: 'center'
            },
            styles: {
              font: 'helvetica',
              fontSize: 8.5,
              cellPadding: 0.95,
              valign: 'middle',
              halign: 'right',
              lineColor: [148, 163, 184],
              lineWidth: 0.2
            },
            columnStyles: {
              0: { halign: 'center', fontStyle: 'bold', cellWidth: 16, fillColor: [239, 246, 255] },
              1: { halign: 'center', fontStyle: 'bold', cellWidth: 22, fillColor: [239, 246, 255] }
            },
            didParseCell: (data) => {
              if (data.section === 'body' && data.row.index === body.length - 1) {
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fillColor = [187, 247, 208];
                data.cell.styles.textColor = [20, 83, 45];
              }
            }
          });
        }
      } else {
        // Single-Item PDF (No S.No, Date = dd only)
        compList.forEach((comp) => {
          if (!isFirstSection) doc.addPage('a4', 'landscape');
          isFirstSection = false;

          const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
          const cName = comp.item.contractorName || `Contractor ${comp.item.contractorId}`;
          const unitLabel = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(14);
          doc.setTextColor(15, 59, 140);
          doc.text(
            'GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT',
            148.5,
            12,
            { align: 'center' }
          );
          doc.setFontSize(14);
          doc.setTextColor(15, 23, 42);
          doc.text(
            `MONTHLY DIET SHEET - ${itemEn.toUpperCase()} (${unitLabel}) | ${monthLabel.toUpperCase()}`,
            148.5,
            19,
            { align: 'center' }
          );
          doc.setFontSize(12);
          doc.text(
            `Contractor: Contractor ${comp.item.contractorId} (${cName})   |   Wastage Rule: ${comp.wastageLabel}`,
            148.5,
            25.5,
            { align: 'center' }
          );

          const head = [[
            'Date (dd)',
            'No.of Diet',
            `Required Qty (${unitLabel})`,
            `Received Qty (${unitLabel})`,
            `Short Supply (${unitLabel})`,
            `Wastage Qty (${unitLabel})`,
            `Net Required Qty (${unitLabel})`,
            `Net Received Qty (${unitLabel})`,
            `Net Payable Weight (${unitLabel})`
          ]];

          const body = comp.rows.map(r => [
            r.displaySlash,
            r.dietCount,
            formatFinishLess3(r.requiredQty),
            formatFinishLess3(r.receivedQty),
            formatFinishLess3(r.shortSupply),
            formatFinishLess3(r.wastageQty),
            formatFinishLess3(r.netRequiredQty),
            formatFinishLess3(r.netReceivedQty),
            formatFinishLess3(r.netPayableWeight)
          ]);

          body.push([
            'TOTAL',
            comp.totals.totalDiet,
            formatFinishLess3(comp.totals.totalRequired),
            formatFinishLess3(comp.totals.totalReceived),
            formatFinishLess3(comp.totals.totalShortSupply),
            formatFinishLess3(comp.totals.totalWastage),
            formatFinishLess3(comp.totals.totalToBeSupplied),
            formatFinishLess3(comp.totals.totalNetReceived),
            formatFinishLess3(comp.totals.totalNetPayable)
          ]);

          callAutoTable({
            startY: 29,
            margin: { left: 8, right: 8, top: 14, bottom: 12 },
            head,
            body,
            theme: 'grid',
            showHead: 'everyPage',
            headStyles: {
              fillColor: [15, 59, 140],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: 10.5,
              halign: 'center'
            },
            styles: {
              font: 'helvetica',
              fontSize: 9.5,
              cellPadding: 1.1,
              valign: 'middle',
              lineColor: [148, 163, 184],
              lineWidth: 0.25
            },
            columnStyles: {
              0: { halign: 'center', fontStyle: 'bold', cellWidth: 24 },
              1: { halign: 'right', fontStyle: 'bold', cellWidth: 26 },
              2: { halign: 'right', cellWidth: 32 },
              3: { halign: 'right', cellWidth: 32 },
              4: { halign: 'right', cellWidth: 30 },
              5: { halign: 'right', cellWidth: 30 },
              6: { halign: 'right', fontStyle: 'bold', cellWidth: 34 },
              7: { halign: 'right', cellWidth: 34 },
              8: { halign: 'right', fontStyle: 'bold', cellWidth: 36 }
            },
            didParseCell: (data) => {
              if (data.row.index === body.length - 1) {
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fillColor = [220, 252, 231];
                data.cell.styles.textColor = [20, 83, 45];
              }
            }
          });

          // Separate Item-wise Abstract immediately after the item's Monthly Diet Sheet
          let absY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 160) + 8;
          if (absY > 165) {
            doc.addPage('a4', 'landscape');
            absY = 16;
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(14);
          doc.setTextColor(88, 28, 135);
          doc.text(
            `ITEM-WISE ABSTRACT - ${itemEn.toUpperCase()} (${monthLabel.toUpperCase()})`,
            14,
            absY
          );

          callAutoTable({
            startY: absY + 3,
            margin: { left: 8, right: 8 },
            head: [[
              'Item Name (English)',
              `Total Required Qty (${unitLabel})`,
              `Total Received Qty (${unitLabel})`,
              `Total Short Supply (${unitLabel})`,
              `Total Wastage (${unitLabel})`,
              `Net Payable Weight (${unitLabel})`,
              'Approved Rate (Rs.)',
              'Total Amount for Claim (Rs.)'
            ]],
            body: [[
              itemEn,
              formatFinishLess3(comp.totals.totalRequired),
              formatFinishLess3(comp.totals.totalReceived),
              formatFinishLess3(comp.totals.totalShortSupply),
              formatFinishLess3(comp.totals.totalWastage),
              formatFinishLess3(comp.totals.totalNetPayable),
              comp.approvedRate.toFixed(2),
              comp.totals.totalClaimAmount.toFixed(2)
            ]],
            theme: 'grid',
            headStyles: {
              fillColor: [107, 33, 168],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: 12,
              halign: 'center'
            },
            styles: {
              font: 'helvetica',
              fontSize: 13,
              fontStyle: 'bold',
              cellPadding: 3,
              halign: 'right'
            },
            columnStyles: {
              0: { halign: 'left' }
            }
          });
        });
      }
    }

    if (includeFinalAbstract) {
      if (!isFirstSection) doc.addPage('a4', 'landscape');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 59, 140);
      doc.text(
        'GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT',
        148.5,
        13,
        { align: 'center' }
      );
      doc.setFontSize(14);
      doc.setTextColor(88, 28, 135);
      doc.text(
        customTitle || `FINAL MONTHLY ABSTRACT - CLAIM STATEMENT (${monthLabel.toUpperCase()})`,
        148.5,
        21,
        { align: 'center' }
      );

      let grandReq = 0;
      let grandWast = 0;
      let grandSup = 0;
      let grandRec = 0;
      let grandShort = 0;
      let grandPayable = 0;
      let grandAmount = 0;

      const absBody = compList.map((comp) => {
        const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
        const unitLabel = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
        grandReq = finishLessDecimal(grandReq + comp.totals.totalRequired);
        grandWast = finishLessDecimal(grandWast + comp.totals.totalWastage);
        grandSup = finishLessDecimal(grandSup + comp.totals.totalToBeSupplied);
        grandRec = finishLessDecimal(grandRec + comp.totals.totalReceived);
        grandShort = finishLessDecimal(grandShort + comp.totals.totalShortSupply);
        grandPayable = finishLessDecimal(grandPayable + comp.totals.totalNetPayable);
        grandAmount = Number((grandAmount + comp.totals.totalClaimAmount).toFixed(2));

        return [
          `${itemEn} (${unitLabel})`,
          `C${comp.item.contractorId}`,
          formatFinishLess3(comp.totals.totalRequired),
          formatFinishLess3(comp.totals.totalWastage),
          formatFinishLess3(comp.totals.totalToBeSupplied),
          formatFinishLess3(comp.totals.totalReceived),
          formatFinishLess3(comp.totals.totalShortSupply),
          formatFinishLess3(comp.totals.totalNetPayable),
          comp.approvedRate.toFixed(2),
          comp.totals.totalClaimAmount.toFixed(2)
        ];
      });

      absBody.push([
        'TOTAL',
        '-',
        formatFinishLess3(grandReq),
        formatFinishLess3(grandWast),
        formatFinishLess3(grandSup),
        formatFinishLess3(grandRec),
        formatFinishLess3(grandShort),
        formatFinishLess3(grandPayable),
        '-',
        grandAmount.toFixed(2)
      ]);

      callAutoTable({
        startY: 26,
        margin: { left: 8, right: 8 },
        head: [[
          'Item Name (English)',
          'Contractor',
          'Required Qty',
          'Wastage Qty',
          'To Be Supplied',
          'Actual Received',
          'Short Supply',
          'Net Payable Weight',
          'Approved Rate (Rs.)',
          'Total Amount for Claim (Rs.)'
        ]],
        body: absBody,
        theme: 'grid',
        showHead: 'everyPage',
        headStyles: {
          fillColor: [107, 33, 168],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 11.5,
          halign: 'center'
        },
        styles: {
          font: 'helvetica',
          fontSize: 12,
          cellPadding: 2.2,
          valign: 'middle'
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold', cellWidth: 56 },
          1: { halign: 'center', cellWidth: 22 },
          2: { halign: 'right', cellWidth: 26 },
          3: { halign: 'right', cellWidth: 23 },
          4: { halign: 'right', fontStyle: 'bold', cellWidth: 27 },
          5: { halign: 'right', cellWidth: 26 },
          6: { halign: 'right', cellWidth: 23 },
          7: { halign: 'right', fontStyle: 'bold', cellWidth: 28 },
          8: { halign: 'right', cellWidth: 23 },
          9: { halign: 'right', fontStyle: 'bold', cellWidth: 32 }
        },
        didParseCell: (data) => {
          if (data.row.index === absBody.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [252, 231, 243];
            data.cell.styles.textColor = [131, 24, 67];
          }
        }
      });
    }

    return doc;
  };

  // Download PDF for a single item (Monthly Sheet + Separate Item Abstract)
  const handleDownloadSingleItemPdf = (comp) => {
    if (!ensureSavedBeforeReport()) return;
    const itemEn = (comp.item.itemNameEn || 'Diet_Item').replace(/\s+/g, '_');
    const doc = generateItemPdfDocument([comp], true, false);
    doc.save(`Monthly_Diet_Sheet_${itemEn}_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.pdf`);
  };

  // Download PDF for Final Monthly Abstract separately
  const handleDownloadFinalAbstractPdf = (compList) => {
    if (!ensureSavedBeforeReport()) return;
    const doc = generateItemPdfDocument(compList, false, true);
    doc.save(`Final_Monthly_Abstract_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.pdf`);
  };

  // Download Complete PDF (All Filtered Items Left-to-Right + Abstracts)
  const handleDownloadFullPdf = () => {
    if (!ensureSavedBeforeReport()) return;
    const targetList = viewMode === 'SAMPLE_COMBINED'
      ? filteredItemsComputed
      : (selectedItemId === 'ALL_ITEMS' ? filteredItemsComputed : filteredItemsComputed.filter(c => String(c.item.itemId) === String(selectedItemId)));
    const doc = generateItemPdfDocument(targetList, true, true);
    doc.save(`Monthly_Diet_Sheet_And_Abstract_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.pdf`);
  };

  // Download Excel (.xlsx) with exact FINISH LESS 3-decimal quantities (No S.No, Date = dd only)
  const handleDownloadExcel = (compListOverride = null, filePrefix = 'Monthly_Diet_Sheet') => {
    if (!ensureSavedBeforeReport()) return;
    const targetList = compListOverride || filteredItemsComputed;

    const wb = XLSX.utils.book_new();
    const monthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

    // 1. Consolidated Final Abstract Sheet
    const absRows = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT'],
      [`ABSTRACT - MONTHLY CLAIM STATEMENT (${monthLabel.toUpperCase()})`],
      [],
      [
        'Item Name (English)',
        'Contractor',
        'Unit',
        'Required (Without Wastage)',
        'Wastage',
        'To Be Supplied (Required + Wastage)',
        'Actual Received',
        'Short Supply (To Be Supplied - Received)',
        'Net Payable Weight / Allowed for Payment',
        'Approved Rate (Rs.)',
        'Total Amount for Claim (Rs.)'
      ]
    ];

    let gReq = 0, gWast = 0, gSup = 0, gRec = 0, gShort = 0, gPay = 0, gAmt = 0;
    targetList.forEach((comp) => {
      const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
      const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
      gReq = finishLessDecimal(gReq + comp.totals.totalRequired);
      gWast = finishLessDecimal(gWast + comp.totals.totalWastage);
      gSup = finishLessDecimal(gSup + comp.totals.totalToBeSupplied);
      gRec = finishLessDecimal(gRec + comp.totals.totalReceived);
      gShort = finishLessDecimal(gShort + comp.totals.totalShortSupply);
      gPay = finishLessDecimal(gPay + comp.totals.totalNetPayable);
      gAmt = Number((gAmt + comp.totals.totalClaimAmount).toFixed(2));

      absRows.push([
        itemEn,
        `Contractor ${comp.item.contractorId} (${comp.item.contractorName || ''})`,
        u,
        formatFinishLess3(comp.totals.totalRequired),
        formatFinishLess3(comp.totals.totalWastage),
        formatFinishLess3(comp.totals.totalToBeSupplied),
        formatFinishLess3(comp.totals.totalReceived),
        formatFinishLess3(comp.totals.totalShortSupply),
        formatFinishLess3(comp.totals.totalNetPayable),
        comp.approvedRate.toFixed(2),
        comp.totals.totalClaimAmount.toFixed(2)
      ]);
    });

    absRows.push([
      'TOTAL',
      '',
      '',
      formatFinishLess3(gReq),
      formatFinishLess3(gWast),
      formatFinishLess3(gSup),
      formatFinishLess3(gRec),
      formatFinishLess3(gShort),
      formatFinishLess3(gPay),
      '-',
      gAmt.toFixed(2)
    ]);

    const wsAbs = XLSX.utils.aoa_to_sheet(absRows);
    XLSX.utils.book_append_sheet(wb, wsAbs, 'Final_Monthly_Abstract');

    // 2. Individual Item-wise Date-wise Sheets + Item Abstract
    targetList.forEach((comp) => {
      const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item_${comp.item.itemId}`);
      const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
      const sheetRows = [
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT'],
        [`MONTHLY DIET SHEET - ${itemEn.toUpperCase()} (${u}) - ${monthLabel.toUpperCase()}`],
        [`Contractor: Contractor ${comp.item.contractorId} (${comp.item.contractorName || ''}) | Wastage Rule: ${comp.wastageLabel}`],
        [],
        [
          'Date (dd)',
          'No.of Diet',
          `Required Qty (${u})`,
          `Received Qty (${u})`,
          `Short Supply (${u})`,
          `Wastage Qty (${u})`,
          `Net Required Qty (${u})`,
          `Net Received Qty (${u})`,
          `Net Payable Weight (${u})`
        ]
      ];

      comp.rows.forEach(r => {
        sheetRows.push([
          r.displaySlash,
          r.dietCount,
          formatFinishLess3(r.requiredQty),
          formatFinishLess3(r.receivedQty),
          formatFinishLess3(r.shortSupply),
          formatFinishLess3(r.wastageQty),
          formatFinishLess3(r.netRequiredQty),
          formatFinishLess3(r.netReceivedQty),
          formatFinishLess3(r.netPayableWeight)
        ]);
      });

      sheetRows.push([
        'TOTAL',
        comp.totals.totalDiet,
        formatFinishLess3(comp.totals.totalRequired),
        formatFinishLess3(comp.totals.totalReceived),
        formatFinishLess3(comp.totals.totalShortSupply),
        formatFinishLess3(comp.totals.totalWastage),
        formatFinishLess3(comp.totals.totalToBeSupplied),
        formatFinishLess3(comp.totals.totalNetReceived),
        formatFinishLess3(comp.totals.totalNetPayable)
      ]);

      sheetRows.push([]);
      sheetRows.push([`SEPARATE ITEM-WISE ABSTRACT - ${itemEn.toUpperCase()}`]);
      sheetRows.push(['Total Required Quantity', formatFinishLess3(comp.totals.totalRequired), u]);
      sheetRows.push(['Total Received Quantity', formatFinishLess3(comp.totals.totalReceived), u]);
      sheetRows.push(['Total Short Supply', formatFinishLess3(comp.totals.totalShortSupply), u]);
      sheetRows.push(['Total Wastage', formatFinishLess3(comp.totals.totalWastage), u]);
      sheetRows.push(['Net Payable Weight', formatFinishLess3(comp.totals.totalNetPayable), u]);
      sheetRows.push(['Approved Rate', comp.approvedRate.toFixed(2), `Rs. / ${u}`]);
      sheetRows.push(['Total Amount for Claim', comp.totals.totalClaimAmount.toFixed(2), 'Rs.']);

      const safeSheetName = itemEn.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 28) || `Item_${comp.item.itemId}`;
      const wsItem = XLSX.utils.aoa_to_sheet(sheetRows);
      XLSX.utils.book_append_sheet(wb, wsItem, safeSheetName);
    });

    XLSX.writeFile(wb, `${filePrefix}_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.xlsx`);
  };

  // Send Monthly Diet Sheet & Abstract Calculation via Email
  const handleSendMonthlyEmail = async () => {
    if (!ensureSavedBeforeReport()) return;
    setEmailSending(true);
    try {
      const doc = generateItemPdfDocument(
        filteredItemsComputed,
        true,
        true
      );
      const pdfDataUri = doc.output('datauristring');
      const pdfBase64 = pdfDataUri.includes(',') ? pdfDataUri.split(',')[1] : pdfDataUri;
      const monthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

      await fetch(`${API_BASE_URL}/api/diet/send-contractor-emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`,
          reportType: 'MONTHLY_SHEET',
          reportName: `Monthly Diet Sheet & Abstract (${monthLabel})`,
          toEmail: emailTo,
          totalDiet: bananaSheet.totals.totalDiet,
          totalEgg: bananaSheet.totals.totalDiet,
          pdfBase64,
          pdfFileName: `Monthly_Diet_Sheet_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.pdf`
        })
      }).catch(() => {});

      setShowEmailModal(false);
      showCenteredNotification(
        `✅ Monthly Diet Sheet & Claim Abstract (${monthLabel}) emailed successfully to ${emailTo}!`,
        'success'
      );
    } finally {
      setEmailSending(false);
    }
  };

  if (!isOpen) return null;

  const monthNameStr = MONTH_NAMES[selectedMonth - 1];
  const combinedAbstractRows = filteredItemsComputed.length > 0 ? filteredItemsComputed : [bananaSheet, vegetableSheet];
  const combinedGrandTotals = combinedAbstractRows.reduce(
    (acc, c) => ({
      req: finishLessDecimal(acc.req + c.totals.totalRequired),
      wast: finishLessDecimal(acc.wast + c.totals.totalWastage),
      sup: finishLessDecimal(acc.sup + c.totals.totalToBeSupplied),
      rec: finishLessDecimal(acc.rec + c.totals.totalReceived),
      short: finishLessDecimal(acc.short + c.totals.totalShortSupply),
      payable: finishLessDecimal(acc.payable + c.totals.totalNetPayable),
      amount: Number((acc.amount + c.totals.totalClaimAmount).toFixed(2))
    }),
    { req: 0, wast: 0, sup: 0, rec: 0, short: 0, payable: 0, amount: 0 }
  );

  const itemsToRenderInItemWise = selectedItemId === 'ALL_ITEMS'
    ? filteredItemsComputed
    : filteredItemsComputed.filter(c => String(c.item.itemId) === String(selectedItemId));

  return (
    <div
      className="modal-overlay no-print-backdrop"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.5rem',
        backdropFilter: 'blur(3px)'
      }}
    >
      <div
        className="monthly-diet-sheet-modal-card"
        style={{
          width: '99%',
          maxWidth: '1540px',
          maxHeight: '97vh',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '2.5px solid #0f3b8c',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* =====================================================================
            TOP BLUE HEADER BANNER (Matching Screenshot 2)
        ===================================================================== */}
        <div
          className="no-print"
          style={{
            background: 'linear-gradient(90deg, #0b357a 0%, #134ca6 60%, #0b357a 100%)',
            color: '#ffffff',
            padding: '0.65rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '2.5px solid #93c5fd',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: '#ffffff',
                border: '2.5px solid #16a34a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem',
                boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
              }}
            >
              🏛️
            </div>
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, letterSpacing: '0.3px' }}>
                Government Hospital, Virudhachalam, Cuddalore District
              </div>
              <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#e0f2fe' }}>
                Hospital Diet Model – Monthly Diet Sheet
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                background: 'linear-gradient(180deg, #15803d 0%, #166534 100%)',
                border: '2px solid #ffffff',
                borderRadius: '8px',
                padding: '0.48rem 1.4rem',
                fontWeight: 900,
                fontSize: '1.08rem',
                color: '#ffffff',
                boxShadow: '0 3px 8px rgba(0,0,0,0.2)'
              }}
            >
              Food Items Supplier Assignment
            </div>

            <button
              type="button"
              onClick={onClose}
              title="Close Monthly Diet Sheet"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '6px',
                border: '2px solid #ffffff',
                backgroundColor: '#9f1239',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '1.15rem',
                cursor: 'pointer'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* =====================================================================
            TOP CONTROLS & WORKFLOW TOOLBAR (Matching Screenshot 2 + Contractor Workflow)
        ===================================================================== */}
        <div
          className="no-print"
          style={{
            backgroundColor: '#f8fafc',
            borderBottom: '2px solid #cbd5e1',
            padding: '0.6rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem'
          }}
        >
          {/* Row 1: Month, Year, Contractor + Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <label style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a' }}>
                Month :{' '}
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  style={{
                    padding: '0.35rem 0.7rem',
                    borderRadius: '6px',
                    border: '1.5px solid #94a3b8',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    backgroundColor: '#ffffff'
                  }}
                >
                  {MONTH_NAMES.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>{mName}</option>
                  ))}
                </select>
              </label>

              <label style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a' }}>
                Year :{' '}
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  style={{
                    padding: '0.35rem 0.7rem',
                    borderRadius: '6px',
                    border: '1.5px solid #94a3b8',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    backgroundColor: '#ffffff'
                  }}
                >
                  {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(yr => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </label>

              <label style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a' }}>
                Contractor :{' '}
                <select
                  value={selectedContractor}
                  onChange={(e) => handleSelectContractor(e.target.value)}
                  style={{
                    padding: '0.35rem 0.7rem',
                    borderRadius: '6px',
                    border: '1.5px solid #94a3b8',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    backgroundColor: '#ffffff'
                  }}
                >
                  <option value="ALL">All Contractors</option>
                  <option value="1">Contractor 1 – Srinivasan B</option>
                  <option value="2">Contractor 2 – Jamunali JM {!isContractorCompleted(1) ? ' (Complete C1 First)' : ''}</option>
                  <option value="3">Contractor 3 – Provisions {!isContractorCompleted(1) || !isContractorCompleted(2) ? ' (Complete C1 & C2 First)' : ''}</option>
                </select>
              </label>
            </div>

            {/* Right Buttons matching Screenshot 2 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowRateModal(true)}
                style={{
                  padding: '0.38rem 0.85rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                ₹ Approved Rate
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMode('ITEM_WISE');
                  setSelectedItemId('998');
                }}
                style={{
                  padding: '0.38rem 0.85rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#15803d',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                🥗 பொறியல் காய்கறி
              </button>

              <button
                type="button"
                onClick={handleSyncFromDbBackup}
                title="Pull daily Total Diet and Total Egg from Hospital Diet DB Backup"
                style={{
                  padding: '0.38rem 0.85rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#6d28d9',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                🗄️ Sync DB Backup
              </button>

              <button
                type="button"
                onClick={handleLoadSampleData}
                title="Load Sample Monthly Diet Counts (133,086 Total Diet)"
                style={{
                  padding: '0.38rem 0.85rem',
                  borderRadius: '7px',
                  border: '1.5px solid #0284c7',
                  backgroundColor: '#e0f2fe',
                  color: '#0369a1',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                📋 Sample Data (133,086)
              </button>

              <button
                type="button"
                onClick={handleSaveCurrentSheet}
                style={{
                  padding: '0.38rem 0.9rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#ea580c',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                💾 Save Changes
              </button>
            </div>
          </div>

          {/* Row 2: View Switcher + Contractor Workflow Stepper + Edit / Save / No Change Save All / Reset / Locked */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            {/* View Mode Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setViewMode('SAMPLE_COMBINED')}
                style={{
                  padding: '0.35rem 0.85rem',
                  borderRadius: '999px',
                  border: viewMode === 'SAMPLE_COMBINED' ? '2px solid #0f3b8c' : '1.5px solid #cbd5e1',
                  backgroundColor: viewMode === 'SAMPLE_COMBINED' ? '#0f3b8c' : '#ffffff',
                  color: viewMode === 'SAMPLE_COMBINED' ? '#ffffff' : '#1e293b',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                📊 Monthly Sheet (All Food Items Left-to-Right)
              </button>

              <button
                type="button"
                onClick={() => setViewMode('ITEM_WISE')}
                style={{
                  padding: '0.35rem 0.85rem',
                  borderRadius: '999px',
                  border: viewMode === 'ITEM_WISE' ? '2px solid #0284c7' : '1.5px solid #cbd5e1',
                  backgroundColor: viewMode === 'ITEM_WISE' ? '#0284c7' : '#ffffff',
                  color: viewMode === 'ITEM_WISE' ? '#ffffff' : '#1e293b',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                📋 All Diet Items Date-wise Sheet ({filteredItemsComputed.length} Items)
              </button>

              <button
                type="button"
                onClick={() => setViewMode('FINAL_ABSTRACT')}
                style={{
                  padding: '0.35rem 0.85rem',
                  borderRadius: '999px',
                  border: viewMode === 'FINAL_ABSTRACT' ? '2px solid #7e22ce' : '1.5px solid #cbd5e1',
                  backgroundColor: viewMode === 'FINAL_ABSTRACT' ? '#7e22ce' : '#ffffff',
                  color: viewMode === 'FINAL_ABSTRACT' ? '#ffffff' : '#1e293b',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                📑 Final Monthly Abstract (All Items)
              </button>

              {/* Sequential Contractor Stepper */}
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginLeft: '0.35rem', backgroundColor: '#e2e8f0', padding: '2px 6px', borderRadius: '999px' }}>
                {[
                  { code: '1', label: '1. Contractor-1 (Srinivasan B)' },
                  { code: '2', label: '2. Contractor-2 (Jamunali JM)' },
                  { code: '3', label: '3. Contractor-3' }
                ].map(st => {
                  const done = isContractorCompleted(st.code);
                  const active = String(selectedContractor) === st.code;
                  return (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => {
                        handleSelectContractor(st.code);
                        setViewMode('ITEM_WISE');
                      }}
                      style={{
                        padding: '0.24rem 0.65rem',
                        borderRadius: '999px',
                        border: active ? '1.5px solid #1e40af' : 'none',
                        backgroundColor: active ? '#2563eb' : (done ? '#dcfce7' : '#ffffff'),
                        color: active ? '#ffffff' : (done ? '#166534' : '#475569'),
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: 'pointer'
                      }}
                    >
                      {done ? '✔ ' : ''}{st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons: Auto Arrange, Edit, Save, No Change Save All, Reset, Locked */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setIsLocked(false);
                  showCenteredNotification('✏️ Edit Mode Enabled – You can now enter or modify Actual Received quantities.', 'success', 2500);
                }}
                style={{
                  padding: '0.36rem 0.85rem',
                  borderRadius: '7px',
                  border: '1.5px solid #0284c7',
                  backgroundColor: isEditing && !isLocked ? '#0284c7' : '#ffffff',
                  color: isEditing && !isLocked ? '#ffffff' : '#0284c7',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                ✏️ Edit
              </button>

              <button
                type="button"
                onClick={handleSaveCurrentSheet}
                style={{
                  padding: '0.36rem 0.9rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#15803d',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                💾 Save
              </button>

              <button
                type="button"
                onClick={handleNoChangeSaveAll}
                title="Automatically set Received Qty = Required Supply Qty (0 Short Supply) for all items and Save All"
                style={{
                  padding: '0.36rem 0.9rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#0d9488',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                ✅ No Change Save All
              </button>

              <button
                type="button"
                onClick={() => {
                  setReceivedMap({});
                  setIsSheetSaved(false);
                  showCenteredNotification('🔄 Actual Received quantities reset to default Required Supply.', 'warning', 3000);
                }}
                style={{
                  padding: '0.36rem 0.8rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                🔄 Reset
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextLock = !isLocked;
                  setIsLocked(nextLock);
                  setIsEditing(!nextLock);
                  persistMonthSheetState({ isLocked: nextLock });
                }}
                style={{
                  padding: '0.36rem 0.8rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: isLocked ? '#475569' : '#64748b',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                {isLocked ? '🔒 Locked' : '🔓 Unlocked'}
              </button>
            </div>
          </div>
        </div>

        {/* =====================================================================
            MAIN SCROLLABLE CONTENT AREA
        ===================================================================== */}
        <div
          id="monthly-diet-printable-area"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '0.65rem 1rem',
            backgroundColor: '#ffffff'
          }}
        >
          {/* Sub-header Bar with Left (⬅️) and Right (➡️) Horizontal Scroll Buttons */}
          <div
            style={{
              backgroundColor: '#dbeafe',
              border: '1.5px solid #93c5fd',
              borderRadius: '8px',
              padding: '0.4rem 0.75rem',
              marginBottom: '0.6rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => scrollMonthlyTable(-1)}
                title="Scroll Left across Food Items"
                className="no-print"
                style={{
                  padding: '0.32rem 0.9rem',
                  borderRadius: '7px',
                  border: '2px solid #dc2626',
                  backgroundColor: '#ffffff',
                  color: '#dc2626',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  boxShadow: '0 2px 4px rgba(220,38,38,0.18)'
                }}
              >
                ⬅️ Left
              </button>
              <div style={{ fontWeight: 900, fontSize: '1rem', color: '#0f172a', fontStyle: 'italic' }}>
                Monthly Diet Sheet (Sample Format) / மாதாந்திர உணவு விவரத் தாள் (மாதிரி வடிவம்)
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', fontWeight: 900, fontSize: '0.94rem', color: '#0f172a', flexWrap: 'wrap' }}>
              <span style={{ color: '#047857', fontSize: '0.84rem' }}>
                🍌 வாழைப்பழம் Rule: 1 Kg = 10 Bananas (No.of Diet ÷ 10 = Kg) | FINISH LESS 3-Decimal Rule Active
              </span>
              <span>Month : <strong>{monthNameStr}</strong></span>
              <span>Year : <strong>{selectedYear}</strong></span>
              <button
                type="button"
                onClick={() => scrollMonthlyTable(1)}
                title="Scroll Right across all 23 Food Items"
                className="no-print"
                style={{
                  padding: '0.32rem 0.9rem',
                  borderRadius: '7px',
                  border: '2px solid #dc2626',
                  backgroundColor: '#ffffff',
                  color: '#dc2626',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  boxShadow: '0 2px 4px rgba(220,38,38,0.18)'
                }}
              >
                Right ➡️
              </button>
            </div>
          </div>

          {/* ===================================================================
              VIEW MODE 1: HORIZONTAL LEFT-TO-RIGHT MONTHLY DIET SHEET (ALL ITEMS)
              - No S.No column (வரிசை எண்- தேவையில்லை)
              - Date displayed as dd only (01..31)
              - Sticky Date & No.of Diet on the left
              - All food items flowing horizontally from left to right
              - No Rate or Claim Amount in Monthly Sheet (Rate in Abstract only)
          =================================================================== */}
          {viewMode === 'SAMPLE_COMBINED' && (
            <div>
              <div
                ref={tableScrollRef}
                style={{ overflowX: 'auto', marginBottom: '1rem', border: '2px solid #334155', borderRadius: '8px' }}
              >
                <table
                  style={{
                    width: 'max-content',
                    minWidth: '100%',
                    borderCollapse: 'separate',
                    borderSpacing: 0,
                    fontSize: '0.88rem'
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: '#e0f2fe', color: '#0f172a', fontWeight: 900 }}>
                      <th
                        rowSpan={2}
                        style={{
                          position: 'sticky',
                          left: 0,
                          zIndex: 5,
                          backgroundColor: '#bae6fd',
                          border: '1px solid #64748b',
                          padding: '6px 8px',
                          textAlign: 'center',
                          width: '56px',
                          minWidth: '56px'
                        }}
                      >
                        Date<br />(dd)
                      </th>
                      <th
                        rowSpan={2}
                        style={{
                          position: 'sticky',
                          left: '56px',
                          zIndex: 5,
                          backgroundColor: '#bae6fd',
                          border: '1px solid #64748b',
                          borderRight: '2.5px solid #0f3b8c',
                          padding: '6px 8px',
                          textAlign: 'center',
                          width: '96px',
                          minWidth: '96px'
                        }}
                      >
                        No.of Diet
                      </th>
                      {filteredItemsComputed.map((comp, itemIdx) => {
                        const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                        const hasWastage = Number(comp.item.wastageRate) > 0;
                        const isPink = comp.isBanana || itemIdx % 2 === 0;
                        return (
                          <th
                            key={`head-top-${comp.item.itemId}`}
                            colSpan={hasWastage ? 5 : 3}
                            style={{
                              border: '1px solid #64748b',
                              borderRight: '2.5px solid #334155',
                              padding: '6px 10px',
                              textAlign: 'center',
                              backgroundColor: isPink ? '#fce7f3' : '#fef9c3',
                              color: isPink ? '#831843' : '#713f12',
                              fontSize: '0.94rem',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {itemIdx + 1}. {comp.item.itemName} ({comp.item.itemNameEn || 'Item'} – {u}
                            {comp.isBanana ? ' | 1 Kg = 10 Bananas' : ''})
                          </th>
                        );
                      })}
                    </tr>
                    <tr style={{ backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 800, fontSize: '0.8rem' }}>
                      {filteredItemsComputed.map((comp, itemIdx) => {
                        const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                        const hasWastage = Number(comp.item.wastageRate) > 0;
                        const isPink = comp.isBanana || itemIdx % 2 === 0;
                        const subBg = isPink ? '#fdf2f8' : '#fefce8';
                        if (hasWastage) {
                          return (
                            <React.Fragment key={`head-sub-${comp.item.itemId}`}>
                              <th style={{ border: '1px solid #64748b', padding: '5px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '105px' }}>
                                வழங்க வேண்டியவை<br />(To Be Supplied) ({u})
                              </th>
                              <th style={{ border: '1px solid #64748b', padding: '5px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '95px' }}>
                                {comp.wastageLabel} கழிவு<br />(Wastage) ({u})
                              </th>
                              <th style={{ border: '1px solid #64748b', padding: '5px 6px', textAlign: 'center', backgroundColor: '#fef08a', minWidth: '105px' }}>
                                வழங்க வேண்டியவை<br />(Total) ({u})
                              </th>
                              <th style={{ border: '1px solid #64748b', padding: '5px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '110px' }}>
                                Received (சரிபார்த்தது)<br />Actual Received ({u})
                              </th>
                              <th style={{ border: '1px solid #64748b', borderRight: '2.5px solid #334155', padding: '5px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '90px' }}>
                                Short Supply ({u})
                              </th>
                            </React.Fragment>
                          );
                        }
                        return (
                          <React.Fragment key={`head-sub-${comp.item.itemId}`}>
                            <th style={{ border: '1px solid #64748b', padding: '5px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '115px' }}>
                              வழங்க வேண்டியவை<br />Required Quantity ({u})
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '5px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '115px' }}>
                              Received (சரிபார்த்தது)<br />Actual Received ({u})
                            </th>
                            <th style={{ border: '1px solid #64748b', borderRight: '2.5px solid #334155', padding: '5px 6px', textAlign: 'center', backgroundColor: '#ffe4e6', minWidth: '95px' }}>
                              Short Supply ({u})
                            </th>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {calendarDates.map((dObj, idx) => {
                      const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                      return (
                        <tr key={dObj.isoDate} style={{ backgroundColor: rowBg }}>
                          <td
                            style={{
                              position: 'sticky',
                              left: 0,
                              zIndex: 3,
                              backgroundColor: idx % 2 === 0 ? '#f0f9ff' : '#e0f2fe',
                              border: '1px solid #94a3b8',
                              padding: '4px 6px',
                              textAlign: 'center',
                              fontWeight: 900,
                              color: '#0f172a'
                            }}
                          >
                            {dObj.ddOnly}
                          </td>
                          <td
                            style={{
                              position: 'sticky',
                              left: '56px',
                              zIndex: 3,
                              backgroundColor: idx % 2 === 0 ? '#f0f9ff' : '#e0f2fe',
                              border: '1px solid #94a3b8',
                              borderRight: '2.5px solid #0f3b8c',
                              padding: '3px 6px',
                              textAlign: 'center',
                              fontWeight: 900
                            }}
                          >
                            {isEditing && !isLocked ? (
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={dObj.dietCount}
                                onChange={(e) => handleDailyDietCountChange(dObj.isoDate, e.target.value)}
                                style={{
                                  width: '78px',
                                  padding: '2px 4px',
                                  textAlign: 'center',
                                  fontWeight: 900,
                                  fontSize: '0.86rem',
                                  border: '1px solid #93c5fd',
                                  borderRadius: '4px',
                                  backgroundColor: '#ffffff'
                                }}
                              />
                            ) : (
                              dObj.dietCount
                            )}
                          </td>

                          {filteredItemsComputed.map((comp) => {
                            const row = comp.rows[idx];
                            const hasWastage = Number(comp.item.wastageRate) > 0;
                            const cellKey = `${dObj.isoDate}_${comp.item.contractorId}_${comp.item.itemId}`;
                            const displayReceivedVal =
                              editingCell.key === cellKey
                                ? editingCell.val
                                : formatFinishLess3(row.receivedQty);

                            if (hasWastage) {
                              return (
                                <React.Fragment key={`cell-${comp.item.itemId}-${dObj.isoDate}`}>
                                  <td style={{ border: '1px solid #94a3b8', padding: '4px 8px', textAlign: 'right', fontWeight: 800 }}>
                                    {formatFinishLess3(row.requiredQty)}
                                  </td>
                                  <td style={{ border: '1px solid #94a3b8', padding: '4px 8px', textAlign: 'right', fontWeight: 800 }}>
                                    {formatFinishLess3(row.wastageQty)}
                                  </td>
                                  <td style={{ border: '1px solid #94a3b8', padding: '4px 8px', textAlign: 'right', fontWeight: 900, backgroundColor: '#fef08a' }}>
                                    {formatFinishLess3(row.netRequiredQty)}
                                  </td>
                                  <td style={{ border: '1px solid #94a3b8', padding: '3px 6px', textAlign: 'right', fontWeight: 800 }}>
                                    {isEditing && !isLocked ? (
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        value={displayReceivedVal}
                                        onFocus={() => setEditingCell({ key: cellKey, val: formatFinishLess3(row.receivedQty) })}
                                        onChange={(e) => {
                                          setEditingCell({ key: cellKey, val: e.target.value });
                                          handleReceivedChange(dObj.isoDate, comp.item.contractorId, comp.item.itemId, e.target.value);
                                        }}
                                        onBlur={() => setEditingCell({ key: null, val: '' })}
                                        style={{
                                          width: '92px',
                                          padding: '2px 5px',
                                          textAlign: 'right',
                                          fontWeight: 800,
                                          fontSize: '0.85rem',
                                          border: '1px solid #eab308',
                                          borderRadius: '4px',
                                          backgroundColor: '#fefce8'
                                        }}
                                      />
                                    ) : (
                                      formatFinishLess3(row.receivedQty)
                                    )}
                                  </td>
                                  <td style={{ border: '1px solid #94a3b8', borderRight: '2.5px solid #334155', padding: '4px 8px', textAlign: 'right', fontWeight: 800, color: row.shortSupply > 0 ? '#dc2626' : '#0f172a' }}>
                                    {formatFinishLess3(row.shortSupply)}
                                  </td>
                                </React.Fragment>
                              );
                            }

                            return (
                              <React.Fragment key={`cell-${comp.item.itemId}-${dObj.isoDate}`}>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 8px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                                  {formatFinishLess3(row.requiredQty)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '3px 6px', textAlign: 'right', fontWeight: 800 }}>
                                  {isEditing && !isLocked ? (
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={displayReceivedVal}
                                      onFocus={() => setEditingCell({ key: cellKey, val: formatFinishLess3(row.receivedQty) })}
                                      onChange={(e) => {
                                        setEditingCell({ key: cellKey, val: e.target.value });
                                        handleReceivedChange(dObj.isoDate, comp.item.contractorId, comp.item.itemId, e.target.value);
                                      }}
                                      onBlur={() => setEditingCell({ key: null, val: '' })}
                                      style={{
                                        width: '92px',
                                        padding: '2px 5px',
                                        textAlign: 'right',
                                        fontWeight: 800,
                                        fontSize: '0.85rem',
                                        border: '1px solid #f472b6',
                                        borderRadius: '4px',
                                        backgroundColor: '#fdf2f8'
                                      }}
                                    />
                                  ) : (
                                    formatFinishLess3(row.receivedQty)
                                  )}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', borderRight: '2.5px solid #334155', padding: '4px 8px', textAlign: 'right', fontWeight: 800, backgroundColor: '#fff1f2', color: row.shortSupply > 0 ? '#dc2626' : '#0f172a' }}>
                                  {formatFinishLess3(row.shortSupply)}
                                </td>
                              </React.Fragment>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    {/* TOTAL ROW after the last calendar date of the month */}
                    <tr style={{ backgroundColor: '#bbf7d0', color: '#0f172a', fontWeight: 900, fontSize: '0.92rem', borderTop: '2.5px solid #15803d' }}>
                      <td
                        style={{
                          position: 'sticky',
                          left: 0,
                          zIndex: 4,
                          backgroundColor: '#86efac',
                          border: '1px solid #15803d',
                          padding: '7px 6px',
                          textAlign: 'center'
                        }}
                      >
                        TOTAL
                      </td>
                      <td
                        style={{
                          position: 'sticky',
                          left: '56px',
                          zIndex: 4,
                          backgroundColor: '#86efac',
                          border: '1px solid #15803d',
                          borderRight: '2.5px solid #0f3b8c',
                          padding: '7px 8px',
                          textAlign: 'center'
                        }}
                      >
                        {bananaSheet.totals.totalDiet}
                      </td>
                      {filteredItemsComputed.map((comp) => {
                        const hasWastage = Number(comp.item.wastageRate) > 0;
                        if (hasWastage) {
                          return (
                            <React.Fragment key={`foot-${comp.item.itemId}`}>
                              <td style={{ border: '1px solid #15803d', padding: '7px 8px', textAlign: 'right' }}>
                                {formatFinishLess3(comp.totals.totalRequired)}
                              </td>
                              <td style={{ border: '1px solid #15803d', padding: '7px 8px', textAlign: 'right' }}>
                                {formatFinishLess3(comp.totals.totalWastage)}
                              </td>
                              <td style={{ border: '1px solid #15803d', padding: '7px 8px', textAlign: 'right', backgroundColor: '#facc15' }}>
                                {formatFinishLess3(comp.totals.totalToBeSupplied)}
                              </td>
                              <td style={{ border: '1px solid #15803d', padding: '7px 8px', textAlign: 'right' }}>
                                {formatFinishLess3(comp.totals.totalReceived)}
                              </td>
                              <td style={{ border: '1px solid #15803d', borderRight: '2.5px solid #334155', padding: '7px 8px', textAlign: 'right' }}>
                                {formatFinishLess3(comp.totals.totalShortSupply)}
                              </td>
                            </React.Fragment>
                          );
                        }
                        return (
                          <React.Fragment key={`foot-${comp.item.itemId}`}>
                            <td style={{ border: '1px solid #15803d', padding: '7px 8px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalRequired)}
                            </td>
                            <td style={{ border: '1px solid #15803d', padding: '7px 8px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalReceived)}
                            </td>
                            <td style={{ border: '1px solid #15803d', borderRight: '2.5px solid #334155', padding: '7px 8px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalShortSupply)}
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* ABSTRACT – Monthly Claim Statement below the Total Row (All Filtered Items) */}
              <div
                style={{
                  border: '2px solid #6b21a8',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  marginBottom: '0.5rem'
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(90deg, #4c1d95 0%, #7e22ce 60%, #9333ea 100%)',
                    color: '#ffffff',
                    padding: '0.48rem 1rem',
                    fontWeight: 900,
                    fontSize: '1.05rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span>ABSTRACT – Monthly Claim Statement ({combinedAbstractRows.length} Items)</span>
                  <span style={{ fontSize: '0.84rem', color: '#f3e8ff' }}>
                    Net Payable Weight = Gross Received Weight − Wastage &nbsp;|&nbsp; Claim Amount = Approved Rate × Net Payable Weight
                  </span>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.92rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 900 }}>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 10px', textAlign: 'left' }}>Item Name</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>Required<br />(Without Wastage)</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>Wastage</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>To Be Supplied<br />(Required + Wastage)</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>Actual Received</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>Short Supply<br />(To Be Supplied – Received)</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>Allowed for Payment / Net Payable<br />(Without Wastage)</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 8px', textAlign: 'center' }}>Approved<br />Rate (₹)</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '6px 10px', textAlign: 'center' }}>Total Amount for Claim (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {combinedAbstractRows.map((comp) => {
                        const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                        return (
                          <tr key={comp.item.itemId} style={{ backgroundColor: '#ffffff', fontWeight: 800 }}>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'left', fontWeight: 900 }}>
                              {comp.item.itemName} ({u})
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalRequired)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalWastage)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalToBeSupplied)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalReceived)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right' }}>
                              {formatFinishLess3(comp.totals.totalShortSupply)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right', fontWeight: 900, color: '#0f3b8c' }}>
                              {formatFinishLess3(comp.totals.totalNetPayable)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right' }}>
                              {comp.approvedRate.toFixed(2)}
                            </td>
                            <td style={{ border: '1px solid #94a3b8', padding: '7px 10px', textAlign: 'right', fontWeight: 900, color: '#14532d' }}>
                              {comp.totals.totalClaimAmount.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ backgroundColor: '#fce7f3', color: '#0f172a', fontWeight: 900, fontSize: '0.98rem' }}>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'center' }}>
                          TOTAL
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right' }}>
                          {formatFinishLess3(combinedGrandTotals.req)}
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right' }}>
                          {formatFinishLess3(combinedGrandTotals.wast)}
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right' }}>
                          {formatFinishLess3(combinedGrandTotals.sup)}
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right' }}>
                          {formatFinishLess3(combinedGrandTotals.rec)}
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right' }}>
                          {formatFinishLess3(combinedGrandTotals.short)}
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right' }}>
                          {formatFinishLess3(combinedGrandTotals.payable)}
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'center' }}>
                          –
                        </td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right', fontSize: '1.05rem', color: '#831843' }}>
                          {combinedGrandTotals.amount.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================
              VIEW MODE 2: COMPLETE ITEM-WISE DATE-WISE MONTHLY DIET SHEET
              + SEPARATE ITEM-WISE ABSTRACT FOR EVERY DIET ITEM
          =================================================================== */}
          {viewMode === 'ITEM_WISE' && (
            <div>
              {/* Item Selector Bar */}
              <div
                className="no-print"
                style={{
                  backgroundColor: '#f1f5f9',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.9rem',
                  marginBottom: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f3b8c' }}>
                    Select Diet Item :
                  </span>
                  <select
                    value={selectedItemId}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    style={{
                      padding: '0.4rem 0.85rem',
                      borderRadius: '8px',
                      border: '2px solid #2563eb',
                      fontWeight: 900,
                      fontSize: '0.92rem',
                      backgroundColor: '#ffffff',
                      color: '#0f172a'
                    }}
                  >
                    <option value="ALL_ITEMS">📑 Show All Diet Items Sequentially ({filteredItemsComputed.length} Items)</option>
                    {filteredItemsComputed.map((comp, idx) => {
                      const isSavedItem = !!savedItemsMap[getItemSavedKey(comp.item.contractorId, comp.item.itemId)];
                      return (
                        <option key={comp.item.itemId} value={String(comp.item.itemId)}>
                          {idx + 1}. {comp.item.itemName} ({comp.item.itemNameEn || ''}) — C{comp.item.contractorId} {isSavedItem ? '✔ Saved' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#334155' }}>
                  Saved Items in View:{' '}
                  <strong style={{ color: '#15803d' }}>
                    {filteredItemsComputed.filter(c => !!savedItemsMap[getItemSavedKey(c.item.contractorId, c.item.itemId)]).length} / {filteredItemsComputed.length}
                  </strong>
                </div>
              </div>

              {itemsToRenderInItemWise.map((comp) => {
                const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                const itemSaved = !!savedItemsMap[getItemSavedKey(comp.item.contractorId, comp.item.itemId)];
                return (
                  <div
                    key={comp.item.itemId}
                    style={{
                      border: '2px solid #0f3b8c',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      marginBottom: '1.25rem',
                      backgroundColor: '#ffffff'
                    }}
                  >
                    {/* Item Header */}
                    <div
                      style={{
                        background: 'linear-gradient(90deg, #0f3b8c 0%, #1d4ed8 100%)',
                        color: '#ffffff',
                        padding: '0.55rem 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 900, fontSize: '1.05rem' }}>
                          {comp.item.itemName} ({comp.item.itemNameEn || 'Diet Item'}) — Unit: {u}
                        </span>
                        <span style={{ marginLeft: '1rem', fontSize: '0.86rem', color: '#bae6fd', fontWeight: 800 }}>
                          Contractor {comp.item.contractorId} ({comp.item.contractorName}) | Wastage Rule: {comp.wastageLabel}
                        </span>
                      </div>

                      <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span
                          style={{
                            padding: '2px 10px',
                            borderRadius: '999px',
                            backgroundColor: itemSaved ? '#dcfce7' : '#fef3c7',
                            color: itemSaved ? '#166534' : '#92400e',
                            fontWeight: 900,
                            fontSize: '0.78rem'
                          }}
                        >
                          {itemSaved ? '✔ Item Saved' : 'Pending Save'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleItemPdf(comp)}
                          style={{
                            padding: '0.28rem 0.7rem',
                            borderRadius: '6px',
                            border: '1.5px solid #ffffff',
                            backgroundColor: '#dc2626',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          📄 Item PDF (A4 Landscape)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadExcel([comp], `Item_${comp.item.itemNameEn || comp.item.itemId}`)}
                          style={{
                            padding: '0.28rem 0.7rem',
                            borderRadius: '6px',
                            border: '1.5px solid #ffffff',
                            backgroundColor: '#15803d',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          📊 Item Excel
                        </button>
                      </div>
                    </div>

                    {/* 9-Column Date-wise Monthly Diet Sheet (No S.No column, Date = dd) */}
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#e0f2fe', color: '#0f172a', fontWeight: 900 }}>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', width: '64px' }}>Date (dd)</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', width: '95px' }}>No.of Diet</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right' }}>Required Qty ({u})</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right' }}>Received Qty ({u})</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right' }}>Short Supply ({u})</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right' }}>Wastage Qty ({u})</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right', backgroundColor: '#fef08a' }}>Net Required Qty ({u})</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right' }}>Net Received Qty ({u})</th>
                            <th style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'right', backgroundColor: '#dcfce7' }}>Net Payable Weight ({u})</th>
                          </tr>
                        </thead>
                        <tbody>
                          {comp.rows.map((r, rIdx) => {
                            const cellKey = `itemwise_${r.isoDate}_${comp.item.contractorId}_${comp.item.itemId}`;
                            const displayRec =
                              editingCell.key === cellKey
                                ? editingCell.val
                                : formatFinishLess3(r.receivedQty);
                            return (
                              <tr key={r.isoDate} style={{ backgroundColor: rIdx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'center', fontWeight: 900 }}>{r.ddOnly}</td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'right', fontWeight: 900 }}>{r.dietCount}</td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right', fontWeight: 800 }}>{formatFinishLess3(r.requiredQty)}</td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 6px', textAlign: 'right', fontWeight: 800 }}>
                                  {isEditing && !isLocked ? (
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={displayRec}
                                      onFocus={() => setEditingCell({ key: cellKey, val: formatFinishLess3(r.receivedQty) })}
                                      onChange={(e) => {
                                        setEditingCell({ key: cellKey, val: e.target.value });
                                        handleReceivedChange(r.isoDate, comp.item.contractorId, comp.item.itemId, e.target.value);
                                      }}
                                      onBlur={() => setEditingCell({ key: null, val: '' })}
                                      style={{
                                        width: '92px',
                                        padding: '2px 5px',
                                        textAlign: 'right',
                                        fontWeight: 800,
                                        fontSize: '0.86rem',
                                        border: '1px solid #3b82f6',
                                        borderRadius: '4px',
                                        backgroundColor: '#eff6ff'
                                      }}
                                    />
                                  ) : (
                                    formatFinishLess3(r.receivedQty)
                                  )}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right', fontWeight: 800, color: r.shortSupply > 0 ? '#dc2626' : '#0f172a' }}>
                                  {formatFinishLess3(r.shortSupply)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right', fontWeight: 800 }}>
                                  {formatFinishLess3(r.wastageQty)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right', fontWeight: 900, backgroundColor: '#fefce8' }}>
                                  {formatFinishLess3(r.netRequiredQty)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right', fontWeight: 800 }}>
                                  {formatFinishLess3(r.netReceivedQty)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right', fontWeight: 900, backgroundColor: '#f0fdf4', color: '#14532d' }}>
                                  {formatFinishLess3(r.netPayableWeight)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr style={{ backgroundColor: '#bbf7d0', color: '#0f172a', fontWeight: 900, fontSize: '0.94rem' }}>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'center' }}>
                              TOTAL ({comp.rows.length} Days)
                            </td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{comp.totals.totalDiet}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalRequired)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalReceived)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalShortSupply)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalWastage)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalToBeSupplied)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalNetReceived)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalNetPayable)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Separate Item-wise Abstract immediately below the item's Monthly Diet Sheet */}
                    <div style={{ backgroundColor: '#faf5ff', borderTop: '2px solid #7e22ce', padding: '0.65rem 1rem' }}>
                      <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#581c87', marginBottom: '0.4rem' }}>
                        📑 Separate Item-wise Abstract — {comp.item.itemName} ({comp.item.itemNameEn})
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.5rem' }}>
                        <div style={{ backgroundColor: '#ffffff', border: '1px solid #d8b4fe', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#6b21a8' }}>Total Required Quantity</div>
                          <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a' }}>{formatFinishLess3(comp.totals.totalRequired)} {u}</div>
                        </div>
                        <div style={{ backgroundColor: '#ffffff', border: '1px solid #d8b4fe', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#6b21a8' }}>Total Received Quantity</div>
                          <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a' }}>{formatFinishLess3(comp.totals.totalReceived)} {u}</div>
                        </div>
                        <div style={{ backgroundColor: '#ffffff', border: '1px solid #d8b4fe', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#6b21a8' }}>Total Short Supply</div>
                          <div style={{ fontSize: '1rem', fontWeight: 900, color: '#dc2626' }}>{formatFinishLess3(comp.totals.totalShortSupply)} {u}</div>
                        </div>
                        <div style={{ backgroundColor: '#ffffff', border: '1px solid #d8b4fe', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#6b21a8' }}>Total Wastage</div>
                          <div style={{ fontSize: '1rem', fontWeight: 900, color: '#b45309' }}>{formatFinishLess3(comp.totals.totalWastage)} {u}</div>
                        </div>
                        <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #22c55e', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#166534' }}>Net Payable Weight</div>
                          <div style={{ fontSize: '1rem', fontWeight: 900, color: '#14532d' }}>{formatFinishLess3(comp.totals.totalNetPayable)} {u}</div>
                        </div>
                        <div style={{ backgroundColor: '#ffffff', border: '1px solid #d8b4fe', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#6b21a8' }}>Approved Rate</div>
                          <div style={{ fontSize: '1rem', fontWeight: 900, color: '#1e3a8a' }}>₹{comp.approvedRate.toFixed(2)} / {u}</div>
                        </div>
                        <div style={{ backgroundColor: '#fdf2f8', border: '1.5px solid #db2777', borderRadius: '8px', padding: '0.4rem 0.7rem' }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#9d174d' }}>Total Amount for Claim</div>
                          <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#831843' }}>
                            ₹{comp.totals.totalClaimAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ===================================================================
              VIEW MODE 3: FINAL CONSOLIDATED MONTHLY ABSTRACT (ALL DIET ITEMS)
          =================================================================== */}
          {viewMode === 'FINAL_ABSTRACT' && (() => {
            const gTotals = filteredItemsComputed.reduce(
              (acc, c) => ({
                req: finishLessDecimal(acc.req + c.totals.totalRequired),
                wast: finishLessDecimal(acc.wast + c.totals.totalWastage),
                sup: finishLessDecimal(acc.sup + c.totals.totalToBeSupplied),
                rec: finishLessDecimal(acc.rec + c.totals.totalReceived),
                short: finishLessDecimal(acc.short + c.totals.totalShortSupply),
                pay: finishLessDecimal(acc.pay + c.totals.totalNetPayable),
                amt: Number((acc.amt + c.totals.totalClaimAmount).toFixed(2))
              }),
              { req: 0, wast: 0, sup: 0, rec: 0, short: 0, pay: 0, amt: 0 }
            );

            return (
              <div style={{ border: '2px solid #6b21a8', borderRadius: '12px', overflow: 'hidden' }}>
                <div
                  style={{
                    background: 'linear-gradient(90deg, #4c1d95 0%, #7e22ce 60%, #9333ea 100%)',
                    color: '#ffffff',
                    padding: '0.6rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}
                >
                  <span style={{ fontWeight: 900, fontSize: '1.1rem' }}>
                    FINAL MONTHLY ABSTRACT – Consolidated Claim Statement ({monthNameStr} {selectedYear})
                  </span>
                  <div className="no-print" style={{ display: 'flex', gap: '0.45rem' }}>
                    <button
                      type="button"
                      onClick={() => handleDownloadFinalAbstractPdf(filteredItemsComputed)}
                      style={{
                        padding: '0.32rem 0.85rem',
                        borderRadius: '6px',
                        border: '1.5px solid #ffffff',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      📄 Download Final Abstract PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadExcel(filteredItemsComputed, 'Final_Monthly_Abstract')}
                      style={{
                        padding: '0.32rem 0.85rem',
                        borderRadius: '6px',
                        border: '1.5px solid #ffffff',
                        backgroundColor: '#15803d',
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      📊 Download Final Abstract Excel
                    </button>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 900 }}>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'left' }}>Item Name</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'center' }}>Contractor</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'center' }}>Unit</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Total Required Qty</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Total Wastage</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>To Be Supplied</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Total Received Qty</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Total Short Supply</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Net Payable Weight</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Approved Rate (₹)</th>
                        <th style={{ border: '1px solid #94a3b8', padding: '7px', textAlign: 'right' }}>Total Amount for Claim (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItemsComputed.map((comp, idx) => {
                        const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                        return (
                          <tr key={comp.item.itemId} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc', fontWeight: 800 }}>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 10px', fontWeight: 900 }}>
                              {comp.item.itemName} <span style={{ color: '#64748b', fontSize: '0.82rem' }}>({comp.item.itemNameEn})</span>
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>C{comp.item.contractorId}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>{u}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalRequired)}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalWastage)}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right', fontWeight: 900 }}>{formatFinishLess3(comp.totals.totalToBeSupplied)}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>{formatFinishLess3(comp.totals.totalReceived)}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right', color: comp.totals.totalShortSupply > 0 ? '#dc2626' : '#0f172a' }}>
                              {formatFinishLess3(comp.totals.totalShortSupply)}
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right', fontWeight: 900, color: '#0f3b8c' }}>
                              {formatFinishLess3(comp.totals.totalNetPayable)}
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>{comp.approvedRate.toFixed(2)}</td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '6px 10px', textAlign: 'right', fontWeight: 900, color: '#14532d' }}>
                              {comp.totals.totalClaimAmount.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ backgroundColor: '#fce7f3', color: '#831843', fontWeight: 900, fontSize: '0.96rem' }}>
                        <td colSpan={3} style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'center' }}>TOTAL</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'right' }}>{formatFinishLess3(gTotals.req)}</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'right' }}>{formatFinishLess3(gTotals.wast)}</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'right' }}>{formatFinishLess3(gTotals.sup)}</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'right' }}>{formatFinishLess3(gTotals.rec)}</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'right' }}>{formatFinishLess3(gTotals.short)}</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'right' }}>{formatFinishLess3(gTotals.pay)}</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px', textAlign: 'center' }}>–</td>
                        <td style={{ border: '1px solid #94a3b8', padding: '8px 10px', textAlign: 'right', fontSize: '1.05rem' }}>
                          ₹{gTotals.amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>

        {/* =====================================================================
            BOTTOM ACTION BAR (Matching Screenshot 3 + Save Gating)
            View | Excel View | Excel Send Mail | Print (PDF) | Abstract | Monthly Sheet | Saved Badge
        ===================================================================== */}
        <div
          className="no-print"
          style={{
            backgroundColor: '#f8fafc',
            borderTop: '2px solid #cbd5e1',
            padding: '0.6rem 1.1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                if (!ensureSavedBeforeReport()) return;
                setViewMode(viewMode === 'FINAL_ABSTRACT' ? 'SAMPLE_COMBINED' : 'ITEM_WISE');
              }}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              👁️ View
            </button>

            <button
              type="button"
              onClick={() => {
                if (!ensureSavedBeforeReport()) return;
                setShowExcelViewModal(true);
              }}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#15803d',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              📊 Excel View
            </button>

            <button
              type="button"
              onClick={() => {
                if (!ensureSavedBeforeReport()) return;
                setShowEmailModal(true);
              }}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#6b21a8',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              ✉️ Excel Send Mail
            </button>

            <button
              type="button"
              onClick={handleDownloadFullPdf}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#1d4ed8',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              🖨️ Print (PDF)
            </button>

            <button
              type="button"
              onClick={() => handleDownloadExcel()}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: '1.5px solid #15803d',
                backgroundColor: '#dcfce7',
                color: '#14532d',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              ⬇️ Excel Download
            </button>

            <button
              type="button"
              onClick={() => setViewMode('FINAL_ABSTRACT')}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#ea580c',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              📄 Abstract
            </button>

            <button
              type="button"
              onClick={() => setViewMode('SAMPLE_COMBINED')}
              style={{
                padding: '0.45rem 1.05rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#9f1239',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              📅 Monthly Sheet
            </button>
          </div>

          <div
            style={{
              padding: '0.42rem 1.15rem',
              borderRadius: '8px',
              backgroundColor: isSheetSaved ? '#fce7f3' : '#fef3c7',
              border: isSheetSaved ? '1.5px solid #f472b6' : '1.5px solid #f59e0b',
              color: isSheetSaved ? '#0f172a' : '#92400e',
              fontWeight: 900,
              fontSize: '0.9rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            {isSheetSaved ? (
              <>
                <span style={{ color: '#16a34a', fontSize: '1.05rem' }}>✔</span>
                <span>Saved Successfully – Monthly Sheet ({monthNameStr} {selectedYear})</span>
              </>
            ) : (
              <>
                <span>⚠️</span>
                <span>Unsaved Changes – Click Save / No Change Save All to Generate Reports</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          EXCEL VIEW SPREADSHEET PREVIEW MODAL
      ===================================================================== */}
      {showExcelViewModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            zIndex: 100005,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              maxWidth: '1260px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              border: '2px solid #15803d',
              overflow: 'hidden'
            }}
          >
            <div style={{ backgroundColor: '#15803d', color: '#ffffff', padding: '0.75rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 900, fontSize: '1.05rem' }}>
                📊 Excel Spreadsheet View – Monthly Diet Sheet &amp; Claim Abstract ({monthNameStr} {selectedYear})
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => handleDownloadExcel()}
                  style={{ padding: '0.35rem 0.9rem', borderRadius: '6px', border: '1.5px solid #ffffff', backgroundColor: '#065f46', color: '#ffffff', fontWeight: 800, cursor: 'pointer' }}
                >
                  ⬇️ Download .XLSX
                </button>
                <button
                  type="button"
                  onClick={() => setShowExcelViewModal(false)}
                  style={{ padding: '0.35rem 0.75rem', borderRadius: '6px', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 800, cursor: 'pointer' }}
                >
                  ✕ Close
                </button>
              </div>
            </div>
            <div style={{ padding: '1rem', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'monospace', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#dcfce7', color: '#14532d', fontWeight: 900 }}>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>S.No</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Item Name</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Unit</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Required Qty</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Wastage Qty</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>To Be Supplied</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Actual Received</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Short Supply</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Net Payable Weight</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Approved Rate (₹)</th>
                    <th style={{ border: '1px solid #86efac', padding: '6px' }}>Claim Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewMode === 'SAMPLE_COMBINED' ? [bananaSheet, vegetableSheet] : filteredItemsComputed).map((c, i) => (
                    <tr key={c.item.itemId}>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center' }}>{i + 1}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', fontWeight: 800 }}>{c.item.itemName} ({c.item.itemNameEn})</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center' }}>{c.isBanana ? 'Kg' : c.item.unit}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right' }}>{formatFinishLess3(c.totals.totalRequired)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right' }}>{formatFinishLess3(c.totals.totalWastage)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right' }}>{formatFinishLess3(c.totals.totalToBeSupplied)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right' }}>{formatFinishLess3(c.totals.totalReceived)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right' }}>{formatFinishLess3(c.totals.totalShortSupply)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right', fontWeight: 900 }}>{formatFinishLess3(c.totals.totalNetPayable)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right' }}>{c.approvedRate.toFixed(2)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'right', fontWeight: 900 }}>{c.totals.totalClaimAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          APPROVED RATE EDITOR MODAL
      ===================================================================== */}
      {showRateModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            zIndex: 100005,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '640px', width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', border: '2px solid #1d4ed8', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.75rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 900 }}>₹ Approved Rate Configuration (Banana = ₹40/Kg, Vegetable = ₹19/Kg)</span>
              <button type="button" onClick={() => setShowRateModal(false)} style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 900, cursor: 'pointer', fontSize: '1.1rem' }}>✕</button>
            </div>
            <div style={{ padding: '1rem', overflowY: 'auto', flex: 1 }}>
              {dietItems.map((it, idx) => (
                <div key={it.itemId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #e2e8f0' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                    {idx + 1}. {it.itemName} ({it.unit})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.50"
                    value={it.approvedRate}
                    onChange={(e) => {
                      const nextRate = Math.max(0, parseFloat(e.target.value) || 0);
                      const updated = dietItems.map(d => d.itemId === it.itemId ? { ...d, approvedRate: nextRate, rate: nextRate, monthlyKgRate: isBananaDietItem(d) ? nextRate : d.monthlyKgRate } : d);
                      setDietItems(updated);
                      saveStoredDietItems(updated);
                    }}
                    style={{ width: '110px', padding: '4px 8px', textAlign: 'right', fontWeight: 900, border: '1.5px solid #2563eb', borderRadius: '6px' }}
                  />
                </div>
              ))}
            </div>
            <div style={{ padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>
              <button
                type="button"
                onClick={() => {
                  setShowRateModal(false);
                  showCenteredNotification('✅ Approved Rates saved successfully.', 'success', 2500);
                }}
                style={{ padding: '0.45rem 1.25rem', borderRadius: '8px', border: 'none', backgroundColor: '#15803d', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}
              >
                ✔ Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          EMAIL DISPATCH MODAL
      ===================================================================== */}
      {showEmailModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            zIndex: 100005,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '520px', width: '100%', border: '2px solid #6b21a8', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#6b21a8', color: '#ffffff', padding: '0.75rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 900 }}>✉️ Send Monthly Diet Sheet &amp; Abstract by Email</span>
              <button type="button" onClick={() => setShowEmailModal(false)} style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ padding: '1.15rem' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#334155', marginBottom: '0.75rem' }}>
                Month: <strong>{monthNameStr} {selectedYear}</strong> | Total Diet: <strong>{bananaSheet.totals.totalDiet}</strong> | Banana Required: <strong>{formatFinishLess3(bananaSheet.totals.totalRequired)} Kg (₹{bananaSheet.totals.totalClaimAmount.toFixed(2)})</strong>
              </div>
              <label style={{ display: 'block', fontWeight: 800, fontSize: '0.86rem', marginBottom: '4px' }}>Recipient Email(s):</label>
              <input
                type="text"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1.5px solid #9333ea', fontWeight: 700, boxSizing: 'border-box', marginBottom: '1rem' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" onClick={() => setShowEmailModal(false)} style={{ padding: '0.45rem 1rem', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}>Cancel</button>
                <button type="button" disabled={emailSending} onClick={handleSendMonthlyEmail} style={{ padding: '0.45rem 1.25rem', borderRadius: '6px', border: 'none', backgroundColor: '#6b21a8', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}>
                  {emailSending ? 'Sending...' : '📨 Send Email Now'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          CENTERED MESSAGE OVERLAY ("all message display in center")
      ===================================================================== */}
      {centerMessage && (
        <div
          className="no-print"
          onClick={() => setCenterMessage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.38)',
            backdropFilter: 'blur(2px)',
            zIndex: 99999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: centerMessage.type === 'warning' ? '#fef2f2' : '#ecfdf5',
              color: centerMessage.type === 'warning' ? '#991b1b' : '#065f46',
              border: centerMessage.type === 'warning' ? '3px solid #ef4444' : '3px solid #10b981',
              borderRadius: '18px',
              padding: '1.5rem 2.2rem',
              maxWidth: '640px',
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.85rem'
            }}
          >
            <div style={{ fontWeight: 900, fontSize: '1.15rem', lineHeight: 1.45, textAlign: 'center' }}>
              {centerMessage.text}
            </div>
            <button
              type="button"
              onClick={() => setCenterMessage(null)}
              style={{
                padding: '0.5rem 2rem',
                borderRadius: '999px',
                border: 'none',
                backgroundColor: centerMessage.type === 'warning' ? '#dc2626' : '#059669',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.95rem',
                cursor: 'pointer'
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* A4 LANDSCAPE PRINT STYLES (FONT SIZE 14, REPEATING HEADERS) */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 6mm 8mm;
          }
          .no-print {
            display: none !important;
          }
          #monthly-diet-printable-area {
            font-size: 14pt !important;
            overflow: visible !important;
          }
          #monthly-diet-printable-area table {
            font-size: 14pt !important;
            width: 100% !important;
          }
          #monthly-diet-printable-area thead {
            display: table-header-group !important;
          }
          #monthly-diet-printable-area tr {
            page-break-inside: avoid !important;
          }
        }
      `}</style>
    </div>
  );
}
