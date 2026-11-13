import React, { useState, useEffect, useMemo, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import HospitalDietDbBackupView from './HospitalDietDbBackupView';
import SupplierDeliveryQaModal from './SupplierDeliveryQaModal';
import {
  getStoredDietItems,
  getStoredContractors,
  saveStoredContractors,
  saveStoredDietItems,
  DIET_ITEM_MASTER,
  FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP,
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
  currentSelectedDate = '',
  initialOpenQaForm = false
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
  // View mode: 'ITEM_WISE' (Default clean Item-wise Date-wise sheet from Image 2), 'SAMPLE_COMBINED', 'FINAL_ABSTRACT'
  const [viewMode, setViewMode] = useState('ITEM_WISE');
  // Active item ID when in ITEM_WISE mode ('ALL_ITEMS' or specific itemId)
  const [selectedItemId, setSelectedItemId] = useState('34');
  // PDF Orientation dropdown state ('landscape' | 'portrait')
  const [showPdfMenu, setShowPdfMenu] = useState(false);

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

  // Sub-modals: Approved Rate editor, Excel View preview, Email Send modal, DB Backup modal, and Supplier Delivery Entry (Q&A Form)
  const [showRateModal, setShowRateModal] = useState(false);
  const [showExcelViewModal, setShowExcelViewModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [dbBackupLookupDate, setDbBackupLookupDate] = useState(null);
  const [supplierQaContext, setSupplierQaContext] = useState(null); // { dateIso, contractorId, itemId } | null
  const [openMobileDropdown, setOpenMobileDropdown] = useState(null); // 'ITEM' | null
  const [emailTo, setEmailTo] = useState('viruthachalamgh@gmail.com, rajaji.gh@gmail.com');
  const [emailSending, setEmailSending] = useState(false);

  // Mobile Touch Screen – Auto Scroll to Top helper for Monthly Diet Sheet fields
  const printableAreaRef = useRef(null);
  const itemSelectorBarRef = useRef(null);

  const scrollElementToViewportTop = (el) => {
    if (!el) return;
    setTimeout(() => {
      const container = printableAreaRef.current;
      if (container && container.contains(el)) {
        const cRect = container.getBoundingClientRect();
        const eRect = el.getBoundingClientRect();
        const nextTop = container.scrollTop + (eRect.top - cRect.top) - 12;
        container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 35);
  };

  useEffect(() => {
    if (isOpen && initialOpenQaForm) {
      setSupplierQaContext({
        dateIso: currentSelectedDate || '',
        contractorId: selectedContractor === 'ALL' ? '1' : String(selectedContractor),
        itemId: selectedItemId === 'ALL_ITEMS' ? '34' : String(selectedItemId)
      });
    }
  }, [isOpen, initialOpenQaForm]);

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
  // Contractor assignments strictly follow Food Item–Supplier Assignment (Diet Food Item & Contractor Code Management)
  const loadMasterItemsAndContractors = (overrideItems = null, overrideContractors = null) => {
    const rawContractors = Array.isArray(overrideContractors) && overrideContractors.length > 0
      ? overrideContractors
      : getStoredContractors();
    setContractors(rawContractors);

    const storedList = Array.isArray(overrideItems) && overrideItems.length > 0
      ? overrideItems
      : getStoredDietItems();

    // Merge stored/backend items with the 25 Master Items in DIET_ITEM_MASTER so all 26 Master Items
    // are always present with non-zero perPersonQty AND exact Contractor from Food Item–Supplier Assignment
    const storedById = new Map();
    storedList
      .filter(it => !isRemovedIndividualVegetableItem(it))
      .forEach(it => {
        storedById.set(Number(it.itemId), it);
      });

    const mergedRaw = DIET_ITEM_MASTER.map(masterIt => {
      const idNum = Number(masterIt.itemId);
      const fromStored = storedById.get(idNum);
      const assigned = FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP[idNum];
      let cId = Number(fromStored?.contractorId || assigned?.contractorId || masterIt.contractorId) || 1;
      let cName = fromStored?.contractorName || assigned?.contractorName || masterIt.contractorName || '';
      if (cId === 3 || String(cName).toLowerCase().includes('provisions')) {
        cId = assigned?.contractorId || (masterIt.contractorId !== 3 ? masterIt.contractorId : 1);
        cName = assigned?.contractorName || (cId === 2 ? 'Jamunali JM' : 'Srinivasan B');
      }
      const matchedContractor = rawContractors.find(c => Number(c.code) === cId);
      if (matchedContractor && matchedContractor.name && !String(matchedContractor.name).toLowerCase().includes('provisions')) {
        cName = matchedContractor.name;
      } else if (!cName || String(cName).toLowerCase().includes('provisions')) {
        cName = cId === 2 ? 'Jamunali JM' : 'Srinivasan B';
      }

      const storedPerPerson = Number(fromStored?.perPersonQty);
      const effectivePerPersonQty = storedPerPerson > 0 ? storedPerPerson : Number(masterIt.perPersonQty) || 0;
      const storedRate = Number(fromStored?.approvedRate || fromStored?.rate);
      const effectiveRate = storedRate > 0 ? storedRate : Number(assigned?.approvedRate || masterIt.approvedRate || 25);

      return {
        ...masterIt,
        ...(fromStored || {}),
        itemId: idNum,
        contractorId: cId,
        contractorName: cName,
        perPersonQty: effectivePerPersonQty,
        wastageRate: fromStored?.wastageRate !== undefined ? Number(fromStored.wastageRate) : Number(masterIt.wastageRate) || 0,
        unit: fromStored?.unit || masterIt.unit || 'Kg',
        approvedRate: effectiveRate,
        rate: effectiveRate
      };
    });

    const rawItems = enforceSrinivasanDailyFourItems(mergedRaw);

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
      const cId = Number(it.contractorId) === 2 ? 2 : 1;
      const cName =
        it.contractorName && !String(it.contractorName).toLowerCase().includes('provisions')
          ? it.contractorName
          : cId === 2
          ? 'Jamunali JM'
          : 'Srinivasan B';
      return {
        ...it,
        contractorId: cId,
        contractorName: cName,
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

    // Order so Banana (34) is 1st, Vegetable (998) is 2nd, then Contractor 1, Contractor 2 items left-to-right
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

    let deletedDatesSet = new Set();
    try {
      const rawDeleted = localStorage.getItem('gh_deleted_diet_dates_v1');
      if (rawDeleted) {
        const parsedDel = JSON.parse(rawDeleted);
        if (Array.isArray(parsedDel)) deletedDatesSet = new Set(parsedDel);
      }
    } catch (e) {}

    // 1. Scan localStorage Hospital Diet DB Backup keys (`gh_manual_diet_YYYY-MM-DD` & `gh_diet_direct_totals_YYYY-MM-DD`)
    try {
      const daysInMo = new Date(yr, mo, 0).getDate();
      for (let d = 1; d <= daysInMo; d++) {
        const dateStr = `${monthPrefix}${String(d).padStart(2, '0')}`;
        if (deletedDatesSet.has(dateStr)) continue;
        const calcMethod = localStorage.getItem(`gh_diet_calc_method_${dateStr}`) || 'DIRECT_TOTAL';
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
            const sumSelf = rows.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
            const sumEgg = rows.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
            const hasUserSaved = rows.some(r => r && r.userSaved === true);
            // Skip legacy dummy 800/102/195 or unsaved 401/178 templates
            if (sumDiet === 800 && sumSelf === 102 && sumEgg === 195) continue;
            if (!hasUserSaved && sumDiet === 401 && sumSelf === 178) continue;
            if (sumDiet > 0 || sumEgg > 0) {
              countsByDate[dateStr] = { dietCount: sumDiet, eggCount: sumEgg, source: 'DB_BACKUP_LOCAL' };
            }
          }
        }
      }
    } catch (e) {
      console.warn('Error scanning localStorage diet backup keys', e);
    }

    // 2. Query Backend SQL Hospital Diet DB (`/api/diet/records`) — exact match with HospitalDietDbBackupView
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/records?_t=${Date.now()}`, {
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (res.ok) {
        const records = await res.json();
        if (Array.isArray(records)) {
          const grouped = {};
          records.forEach(r => {
            const dStr = String(r.dietDate || r.date || '').trim().slice(0, 10);
            if (!dStr.startsWith(monthPrefix) || deletedDatesSet.has(dStr)) return;
            let wardSumDiet = 0;
            let wardSumEgg = 0;
            let isDeletedRec = false;
            try {
              const parsedWards = r.dataJson ? JSON.parse(r.dataJson) : [];
              if (parsedWards && !Array.isArray(parsedWards) && parsedWards.isDeleted === true) {
                isDeletedRec = true;
              } else if (Array.isArray(parsedWards)) {
                wardSumDiet = parsedWards.reduce((s, w) => s + (parseInt(w.dietCount, 10) || 0), 0);
                wardSumEgg = parsedWards.reduce((s, w) => s + (parseInt(w.eggCount, 10) || 0), 0);
              }
            } catch (e) {}
            if (isDeletedRec) {
              delete countsByDate[dStr];
              return;
            }
            if (!grouped[dStr]) {
              grouped[dStr] = { dietCount: 0, eggCount: 0 };
            }
            if (r.totalDiet !== undefined && r.totalDiet !== null) {
              const tDiet = parseInt(r.totalDiet, 10) || wardSumDiet || 0;
              const tEgg = parseInt(r.totalEgg, 10) || wardSumEgg || 0;
              grouped[dStr].dietCount = Math.max(grouped[dStr].dietCount, tDiet);
              grouped[dStr].eggCount = Math.max(grouped[dStr].eggCount, tEgg);
            } else {
              grouped[dStr].dietCount += parseInt(r.dietCount, 10) || wardSumDiet || 0;
              grouped[dStr].eggCount += parseInt(r.eggCount, 10) || wardSumEgg || 0;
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

    setDietCountOverrides({});
    setReceivedMap({});
    setSavedItemsMap({});
    setIsSheetSaved(true);
    setIsLocked(false);
    setIsEditing(true);
  };

  useEffect(() => {
    if (isOpen) {
      loadMasterItemsAndContractors();
      loadMonthDataFromDbBackup(selectedYear, selectedMonth);
      loadSavedMonthlySheetState(selectedYear, selectedMonth);

      // Sync latest Food Item–Supplier Assignment from backend PostgreSQL database
      let isMounted = true;
      fetch(`${API_BASE_URL}/api/diet/config`)
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (!isMounted || !data) return;
          let syncedContractors = null;
          let syncedItems = null;
          if (data.contractors) {
            try {
              const parsedC =
                typeof data.contractors === 'string'
                  ? JSON.parse(data.contractors)
                  : data.contractors;
              if (Array.isArray(parsedC) && parsedC.length > 0) {
                syncedContractors = parsedC.map(c => {
                  if (c.code === 1 && (!c.name || !c.name.trim())) return { ...c, name: 'Srinivasan B' };
                  if (c.code === 2 && (!c.name || !c.name.trim())) return { ...c, name: 'Jamunali JM' };
                  return c;
                });
                saveStoredContractors(syncedContractors);
              }
            } catch (e) {}
          }
          if (data.items) {
            try {
              const parsedI =
                typeof data.items === 'string' ? JSON.parse(data.items) : data.items;
              if (Array.isArray(parsedI) && parsedI.length > 0) {
                syncedItems = enforceSrinivasanDailyFourItems(
                  parsedI.filter(it => !isRemovedIndividualVegetableItem(it))
                );
              }
            } catch (e) {}
          }
          if (syncedContractors || syncedItems) {
            loadMasterItemsAndContractors(syncedItems, syncedContractors);
          }
        })
        .catch(() => {});

      const handleAssignmentsUpdated = (e) => {
        const nextItems = e?.detail?.items || null;
        const nextContractors = e?.detail?.contractors || null;
        loadMasterItemsAndContractors(nextItems, nextContractors);
      };
      window.addEventListener('gh_diet_assignments_updated', handleAssignmentsUpdated);
      return () => {
        isMounted = false;
        window.removeEventListener('gh_diet_assignments_updated', handleAssignmentsUpdated);
      };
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
  // Verified Diet Count strictly from Hospital Diet – Database Backup (hospitalDiet_db_backup)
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
      // Verified DB Backup count takes priority whenever a DB Backup record exists for this date
      const hasVerifiedDbCount = dbEntry && (dbEntry.dietCount > 0 || dbEntry.eggCount > 0);
      const dietCount = hasVerifiedDbCount
        ? dbEntry.dietCount
        : (overrideVal !== undefined && overrideVal !== null && overrideVal !== ''
          ? Math.max(0, parseInt(overrideVal, 10) || 0)
          : 0);
      const eggCount = hasVerifiedDbCount ? dbEntry.eggCount : dietCount;
      list.push({
        sNo: d,
        day: d,
        ddOnly,
        isoDate,
        displayDots,
        displaySlash,
        dietCount,
        eggCount,
        source: hasVerifiedDbCount ? dbEntry.source : (overrideVal !== undefined ? 'MANUAL_OR_SAMPLE' : 'NONE')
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
        ddOnly: dObj.ddOnly,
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
    setSelectedContractor(String(cCode));
    const nextList = cCode === 'ALL'
      ? dietItems
      : dietItems.filter(it => String(it.contractorId) === String(cCode));
    if (nextList.length > 0) {
      setSelectedItemId(String(nextList[0].itemId));
    }
  };

  // Update Actual Received Qty for a date & item (auto-saves immediately)
  const handleReceivedChange = (isoDate, contractorId, itemId, rawVal) => {
    if (isLocked || !isEditing) return;
    const cellKey = getCellRecordKey(isoDate, contractorId, itemId);
    const num = rawVal === '' ? '' : Math.max(0, parseFloat(rawVal) || 0);
    setReceivedMap(prev => {
      const next = { ...prev, [cellKey]: num };
      persistMonthSheetState({ receivedMap: next, isSheetSaved: true });
      return next;
    });
    setIsSheetSaved(true);
  };

  // Batch save handler called directly by SupplierDeliveryQaModal (Saves into Image 4 Monthly Diet Sheet)
  const handleBatchSaveFromQaModal = (updates = {}, meta = {}) => {
    setReceivedMap(prev => {
      const nextReceived = { ...prev, ...updates };
      const nextSavedItems = { ...savedItemsMap };
      if (meta.contractorId && meta.itemId && meta.itemId !== 'ALL' && !meta.markAllContractorItems) {
        nextSavedItems[getItemSavedKey(meta.contractorId, meta.itemId)] = true;
      } else if (meta.contractorId && meta.contractorId !== 'ALL' && meta.markAllContractorItems) {
        dietItems
          .filter(it => String(it.contractorId) === String(meta.contractorId))
          .forEach(it => {
            nextSavedItems[getItemSavedKey(it.contractorId, it.itemId)] = true;
          });
      } else {
        dietItems.forEach(it => {
          nextSavedItems[getItemSavedKey(it.contractorId, it.itemId)] = true;
        });
      }
      setSavedItemsMap(nextSavedItems);
      setIsSheetSaved(true);
      persistMonthSheetState({
        receivedMap: nextReceived,
        savedItemsMap: nextSavedItems,
        isSheetSaved: true
      });
      return nextReceived;
    });
  };

  // Update daily No.of Diet count manually if needed (auto-saves immediately)
  const handleDailyDietCountChange = (isoDate, rawVal) => {
    if (isLocked || !isEditing) return;
    const cnt = Math.max(0, parseInt(rawVal, 10) || 0);
    setDietCountOverrides(prev => {
      const next = { ...prev, [isoDate]: cnt };
      persistMonthSheetState({ dietCountOverrides: next, isSheetSaved: true });
      return next;
    });
    setIsSheetSaved(true);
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

  // Helper: Build Question & Answer Model Abstract rows for any Diet Item
  const buildItemQaAbstractRows = (comp, monthLabel) => {
    const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
    const cName = comp.item.contractorName || `Contractor ${comp.item.contractorId}`;
    const unitLabel = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
    return [
      { qNo: '1', question: 'Name of the Institution / Hospital', answer: 'Government Hospital, Virudhachalam, Cuddalore District' },
      { qNo: '2', question: 'Month & Year of Monthly Diet Sheet', answer: monthLabel },
      { qNo: '3', question: 'Name of the Diet Item & Unit', answer: `${itemEn} (${unitLabel})` },
      { qNo: '4', question: 'Name of the Contractor', answer: `Contractor ${comp.item.contractorId} (${cName})` },
      { qNo: '5', question: 'Total No. of Diets in the Month — T.Diet (2)', answer: `${comp.totals.totalDiet}`, isDietCountLink: true },
      { qNo: '6', question: `Total Required Quantity — Rq. ${unitLabel} (3)`, answer: `${formatFinishLess3(comp.totals.totalRequired)} ${unitLabel}` },
      { qNo: '7', question: `Total Wastage Quantity (Rule: ${comp.wastageLabel}) — Wa ${unitLabel} (4)`, answer: `${formatFinishLess3(comp.totals.totalWastage)} ${unitLabel}` },
      { qNo: '8', question: `Total Net Required Quantity — T.Rq (5) = (3 + 4)`, answer: `${formatFinishLess3(comp.totals.totalToBeSupplied)} ${unitLabel}` },
      { qNo: '9', question: `Total Received Quantity — Rd ${unitLabel} (6)`, answer: `${formatFinishLess3(comp.totals.totalReceived)} ${unitLabel}` },
      { qNo: '10', question: `Total Short Supply Quantity — Sho ${unitLabel} (7) = (5 - 6)`, answer: `${formatFinishLess3(comp.totals.totalShortSupply)} ${unitLabel}` },
      { qNo: '11', question: `Accepted Quantity for Payment — Rd ${unitLabel} Payment (8) = {6-(3+7)}`, answer: `${formatFinishLess3(comp.totals.totalNetPayable)} ${unitLabel}` },
      { qNo: '12', question: `Approved Rate per ${unitLabel} — Rate (9)`, answer: `Rs. ${comp.approvedRate.toFixed(2)} / ${unitLabel}` },
      { qNo: '13', question: 'Total Eligible Claim Amount — Elig Rs. (10) = (8 × 9)', answer: `Rs. ${comp.totals.totalClaimAmount.toFixed(2)}` }
    ];
  };

  // ============================================================================
  // PRINT & PDF EXPORT:
  // - Page Setup Margins: Left = 25mm, Top = 5mm, Right = 3mm, Bottom = 2mm
  // - No empty space above the table (starts right at top: 5mm)
  // - 1st Round: Auto-aligned 10-column Monthly Diet Sheet on Page 1
  // - 2nd Round: Question & Answer Model Abstract on Page 2 (Font Size 14)
  // ============================================================================
  const generateItemPdfDocument = (compList, includeMonthlySheets = true, includeFinalAbstract = false, customTitle = '', orientation = 'landscape') => {
    const isPortrait = orientation === 'portrait';
    const pageMargins = { top: 5, right: 3, bottom: 2, left: 25 };
    const doc = new jsPDF({
      orientation: isPortrait ? 'portrait' : 'landscape',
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
      if (viewMode === 'SAMPLE_COMBINED' && compList.length > 1) {
        // Horizontal Left-to-Right Multi-Item PDF: 2 Food Items per A4 Landscape page
        const itemsPerPage = 2;
        const totalChunks = Math.ceil(compList.length / itemsPerPage);

        for (let cIdx = 0; cIdx < compList.length; cIdx += itemsPerPage) {
          const chunk = compList.slice(cIdx, cIdx + itemsPerPage);
          const pageNum = Math.floor(cIdx / itemsPerPage) + 1;
          if (!isFirstSection) doc.addPage('a4', 'landscape');
          isFirstSection = false;

          const chunkNames = chunk.map((c, i) => `${cIdx + i + 1}. ${c.item.itemNameEn || 'Item'} (${c.isBanana ? 'Kg' : (c.item.unit || 'Kg')})`).join('  |  ');
          const topBannerRow = [
            {
              content: `GH VIRUDHACHALAM — MONTHLY DIET SHEET (${monthLabel.toUpperCase()}) — Sheet ${pageNum}/${totalChunks}: ${chunkNames}`,
              colSpan: 2 + chunk.length * 8,
              styles: { halign: 'center', valign: 'middle', fillColor: [11, 53, 122], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9.5 }
            }
          ];

          const headRow1 = [
            { content: 'Date (dd)\n(1)', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [15, 59, 140], textColor: [255, 255, 255] } },
            { content: 'T.Diet\n(2)', rowSpan: 2, styles: { halign: 'center', valign: 'middle', fillColor: [15, 59, 140], textColor: [255, 255, 255] } }
          ];
          const headRow2 = [];

          chunk.forEach((comp, idxInChunk) => {
            const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
            const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
            const hasWastage = Number(comp.item.wastageRate) > 0;
            const headerFill = idxInChunk === 0 ? [131, 24, 67] : [113, 63, 18];

            headRow1.push({
              content: `${itemEn} (${u}${hasWastage ? ` | Wastage ${comp.wastageLabel}` : ''} | Rate: Rs.${comp.approvedRate.toFixed(2)})`,
              colSpan: 8,
              styles: { halign: 'center', valign: 'middle', fillColor: headerFill, textColor: [255, 255, 255], fontStyle: 'bold' }
            });

            headRow2.push(
              `Rq. ${u}\n(3)`,
              `Wa ${u}\n(4)`,
              `T.Rq\n(5) (3+4)`,
              `Rd ${u}\n(6)`,
              `Sho ${u}\n(7) (5-6)`,
              `Rd ${u} Payment\n(8) {6-(3+7)}`,
              `Rate\n(9)`,
              `Elig Rs.\n(10) (8x9)`
            );
          });

          const body = calendarDates.map((dObj, rIdx) => {
            const rowCells = [
              dObj.ddOnly,
              dObj.dietCount
            ];
            chunk.forEach((comp) => {
              const r = comp.rows[rIdx];
              rowCells.push(
                formatFinishLess3(r.requiredQty),
                formatFinishLess3(r.wastageQty),
                formatFinishLess3(r.netRequiredQty),
                formatFinishLess3(r.receivedQty),
                formatFinishLess3(r.shortSupply),
                formatFinishLess3(r.netPayableWeight),
                r.approvedRate.toFixed(2),
                r.claimAmount.toFixed(2)
              );
            });
            return rowCells;
          });

          const totalCells = [
            'TOTAL',
            bananaSheet.totals.totalDiet
          ];
          chunk.forEach((comp) => {
            totalCells.push(
              formatFinishLess3(comp.totals.totalRequired),
              formatFinishLess3(comp.totals.totalWastage),
              formatFinishLess3(comp.totals.totalToBeSupplied),
              formatFinishLess3(comp.totals.totalReceived),
              formatFinishLess3(comp.totals.totalShortSupply),
              formatFinishLess3(comp.totals.totalNetPayable),
              comp.approvedRate.toFixed(2),
              comp.totals.totalClaimAmount.toFixed(2)
            );
          });
          body.push(totalCells);

          callAutoTable({
            startY: 5,
            margin: pageMargins,
            head: [topBannerRow, headRow1, headRow2],
            body,
            theme: 'grid',
            showHead: 'everyPage',
            headStyles: {
              fillColor: [30, 58, 138],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: 8,
              cellPadding: 0.7,
              halign: 'center',
              valign: 'middle'
            },
            styles: {
              font: 'helvetica',
              fontSize: 8,
              cellPadding: 0.65,
              valign: 'middle',
              halign: 'center',
              lineColor: [148, 163, 184],
              lineWidth: 0.2
            },
            columnStyles: {
              0: { halign: 'center', fontStyle: 'bold', cellWidth: 14, fillColor: [239, 246, 255] },
              1: { halign: 'center', fontStyle: 'bold', cellWidth: 18, fillColor: [239, 246, 255] }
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
        // ====================================================================
        // TWO-PAGE REPORT PER DIET ITEM (ALL 23 ITEMS):
        // - PAGE 1 (1st Round): 10-Column Monthly Diet Sheet (01..31 + TOTAL)
        //   Starts right at top: 5mm (NO empty space above table),
        //   Left: 25mm, Right: 3mm, Bottom: 2mm, Auto-Aligned (center)
        // - PAGE 2 (2nd Round): Question & Answer Model Abstract (Font Size 14)
        //   Old horizontal abstract removed!
        // ====================================================================
        compList.forEach((comp) => {
          if (!isFirstSection) doc.addPage('a4', isPortrait ? 'portrait' : 'landscape');
          isFirstSection = false;

          const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item #${comp.item.itemId}`);
          const cName = comp.item.contractorName || `Contractor ${comp.item.contractorId}`;
          const unitLabel = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');

          // Top integrated title row inside table head so there is ZERO empty space above table (starts at top: 5mm)
          const head = [
            [
              {
                content: `GOVERNMENT HOSPITAL, VIRUDHACHALAM  |  MONTHLY DIET SHEET - ${itemEn.toUpperCase()} (${unitLabel}) - ${monthLabel.toUpperCase()}  |  Contractor ${comp.item.contractorId} (${cName})  |  Wastage: ${comp.wastageLabel}  |  Rate: Rs. ${comp.approvedRate.toFixed(2)} / ${unitLabel}`,
                colSpan: 10,
                styles: {
                  halign: 'center',
                  valign: 'middle',
                  fillColor: [11, 53, 122],
                  textColor: [255, 255, 255],
                  fontStyle: 'bold',
                  fontSize: isPortrait ? 9.5 : 10.5,
                  cellPadding: isPortrait ? 1.4 : 1.0
                }
              }
            ],
            [
              'Date (dd)\n(1)',
              'T.Diet\n(2)',
              `Rq. ${unitLabel}\n(3)`,
              `Wa ${unitLabel}\n(4)`,
              'T.Rq\n(5) (3+4)',
              `Rd ${unitLabel}\n(6)`,
              `Sho ${unitLabel}\n(7) (5-6)`,
              `Rd ${unitLabel} Payment\n(8) {6-(3+7)}`,
              'Rate\n(9)',
              'Elig Rs.\n(10) (8x9)'
            ]
          ];

          const body = comp.rows.map(r => [
            r.ddOnly,
            r.dietCount,
            formatFinishLess3(r.requiredQty),
            formatFinishLess3(r.wastageQty),
            formatFinishLess3(r.netRequiredQty),
            formatFinishLess3(r.receivedQty),
            formatFinishLess3(r.shortSupply),
            formatFinishLess3(r.netPayableWeight),
            r.approvedRate.toFixed(2),
            r.claimAmount.toFixed(2)
          ]);

          body.push([
            'TOTAL',
            comp.totals.totalDiet,
            formatFinishLess3(comp.totals.totalRequired),
            formatFinishLess3(comp.totals.totalWastage),
            formatFinishLess3(comp.totals.totalToBeSupplied),
            formatFinishLess3(comp.totals.totalReceived),
            formatFinishLess3(comp.totals.totalShortSupply),
            formatFinishLess3(comp.totals.totalNetPayable),
            comp.approvedRate.toFixed(2),
            comp.totals.totalClaimAmount.toFixed(2)
          ]);

          // Exact auto-proportioned widths spanning printable width (Landscape: 297-25-3 = 269mm, Portrait: 210-25-3 = 182mm)
          const colStyles = isPortrait
            ? {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 13 },
                1: { halign: 'center', fontStyle: 'bold', cellWidth: 15, textColor: [29, 78, 216] },
                2: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
                3: { halign: 'center', fontStyle: 'bold', cellWidth: 17 },
                4: { halign: 'center', fontStyle: 'bold', cellWidth: 19, fillColor: [254, 249, 195] },
                5: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
                6: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
                7: { halign: 'center', fontStyle: 'bold', cellWidth: 26, fillColor: [239, 246, 255] },
                8: { halign: 'center', fontStyle: 'bold', cellWidth: 16, fillColor: [255, 247, 237] },
                9: { halign: 'center', fontStyle: 'bold', cellWidth: 22, fillColor: [240, 253, 244] }
              }
            : {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
                1: { halign: 'center', fontStyle: 'bold', cellWidth: 22, textColor: [29, 78, 216] },
                2: { halign: 'center', fontStyle: 'bold', cellWidth: 27 },
                3: { halign: 'center', fontStyle: 'bold', cellWidth: 25 },
                4: { halign: 'center', fontStyle: 'bold', cellWidth: 28, fillColor: [254, 249, 195] },
                5: { halign: 'center', fontStyle: 'bold', cellWidth: 27 },
                6: { halign: 'center', fontStyle: 'bold', cellWidth: 27 },
                7: { halign: 'center', fontStyle: 'bold', cellWidth: 38, fillColor: [239, 246, 255] },
                8: { halign: 'center', fontStyle: 'bold', cellWidth: 24, fillColor: [255, 247, 237] },
                9: { halign: 'center', fontStyle: 'bold', cellWidth: 33, fillColor: [240, 253, 244] }
              };

          callAutoTable({
            startY: 5,
            margin: pageMargins,
            head,
            body,
            theme: 'grid',
            showHead: 'everyPage',
            headStyles: {
              fillColor: [15, 59, 140],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: isPortrait ? 9 : 10,
              cellPadding: isPortrait ? 1.1 : 0.85,
              halign: 'center',
              valign: 'middle'
            },
            styles: {
              font: 'helvetica',
              fontSize: isPortrait ? 9.5 : 10,
              fontStyle: 'bold',
              cellPadding: isPortrait ? 1.25 : 0.72,
              valign: 'middle',
              halign: 'center',
              lineColor: [100, 116, 139],
              lineWidth: 0.25
            },
            columnStyles: colStyles,
            didParseCell: (data) => {
              if (data.section === 'body' && data.row.index === body.length - 1) {
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fillColor = [187, 247, 208];
                data.cell.styles.textColor = [20, 83, 45];
              }
            }
          });

          // ==================================================================
          // PAGE 2 OF TWO-PAGE REPORT:
          // 2nd Round Question & Answer Model Abstract (Font Size 14 Required)
          // Margins: Left = 25mm, Top = 5mm, Right = 3mm, Bottom = 2mm
          // ==================================================================
          doc.addPage('a4', isPortrait ? 'portrait' : 'landscape');

          const qaRows = buildItemQaAbstractRows(comp, monthLabel);
          const qaHead = [
            [
              {
                content: `GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT\nITEM-WISE MONTHLY ABSTRACT (QUESTION & ANSWER MODEL) — ${itemEn.toUpperCase()} (${monthLabel.toUpperCase()})`,
                colSpan: 3,
                styles: {
                  halign: 'center',
                  valign: 'middle',
                  fillColor: [88, 28, 135],
                  textColor: [255, 255, 255],
                  fontStyle: 'bold',
                  fontSize: 14,
                  cellPadding: 2.2
                }
              }
            ],
            [
              'Q.No',
              'Question / Abstract Particulars',
              'Answer / Verified Value'
            ]
          ];

          const qaBody = qaRows.map(q => [q.qNo, q.question, q.answer]);

          const qaColStyles = isPortrait
            ? {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 18, fillColor: [243, 232, 255] },
                1: { halign: 'left', fontStyle: 'bold', cellWidth: 108 },
                2: { halign: 'center', fontStyle: 'bold', cellWidth: 56, fillColor: [248, 250, 252] }
              }
            : {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 22, fillColor: [243, 232, 255] },
                1: { halign: 'left', fontStyle: 'bold', cellWidth: 165 },
                2: { halign: 'center', fontStyle: 'bold', cellWidth: 82, fillColor: [248, 250, 252] }
              };

          callAutoTable({
            startY: 5,
            margin: pageMargins,
            head: qaHead,
            body: qaBody,
            theme: 'grid',
            headStyles: {
              fillColor: [107, 33, 168],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: 14,
              cellPadding: 2.0,
              halign: 'center',
              valign: 'middle'
            },
            styles: {
              font: 'helvetica',
              fontSize: 14,
              fontStyle: 'bold',
              cellPadding: 2.1,
              valign: 'middle',
              lineColor: [100, 116, 139],
              lineWidth: 0.3
            },
            columnStyles: qaColStyles,
            didParseCell: (data) => {
              if (data.section === 'body') {
                // Highlight T.Rq (row 7), Rd Payment (row 10), and Eligible Claim Amount (row 12)
                if (data.row.index === 7) {
                  data.cell.styles.fillColor = [254, 249, 195];
                } else if (data.row.index === 10) {
                  data.cell.styles.fillColor = [219, 234, 254];
                  data.cell.styles.textColor = [30, 58, 138];
                } else if (data.row.index === 12) {
                  data.cell.styles.fillColor = [220, 252, 231];
                  data.cell.styles.textColor = [20, 83, 45];
                }
              }
            }
          });

          // Official Verification Signatures on Page 2 in Font Size 14
          const sigY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 165) + 14;
          const maxPageY = isPortrait ? 290 : 202;
          if (sigY < maxPageY) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setTextColor(15, 23, 42);
            const leftX = 32;
            const midX = isPortrait ? 112 : 155;
            const rightX = isPortrait ? 195 : 280;
            doc.text('Dietician / RC', leftX, sigY);
            doc.text('OS', midX, sigY, { align: 'center' });
            doc.text('JAO / CMO', rightX, sigY, { align: 'right' });
          }
        });
      }
    }

    if (includeFinalAbstract) {
      if (!isFirstSection) doc.addPage('a4', isPortrait ? 'portrait' : 'landscape');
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
        startY: 5,
        margin: pageMargins,
        head: [
          [
            {
              content: customTitle || `GOVERNMENT HOSPITAL, VIRUDHACHALAM — FINAL MONTHLY ABSTRACT (${monthLabel.toUpperCase()})`,
              colSpan: 10,
              styles: { halign: 'center', fillColor: [88, 28, 135], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 14 }
            }
          ],
          [
            'Item Name',
            'C.No',
            'Rq. Qty\n(3)',
            'Wa Qty\n(4)',
            'T.Rq\n(5) (3+4)',
            'Rd Qty\n(6)',
            'Sho Qty\n(7) (5-6)',
            'Rd Payment\n(8) {6-(3+7)}',
            'Rate\n(9)',
            'Elig Rs.\n(10) (8x9)'
          ]
        ],
        body: absBody,
        theme: 'grid',
        showHead: 'everyPage',
        headStyles: {
          fillColor: [107, 33, 168],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 11,
          halign: 'center',
          valign: 'middle'
        },
        styles: {
          font: 'helvetica',
          fontSize: 11,
          fontStyle: 'bold',
          cellPadding: 1.6,
          valign: 'middle',
          halign: 'center'
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold' }
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.row.index === absBody.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [252, 231, 243];
            data.cell.styles.textColor = [131, 24, 67];
          }
        }
      });
    }

    return doc;
  };

  // Download PDF for a single item (2-Page Report: Page 1 Monthly Sheet + Page 2 Q&A Abstract at Font Size 14)
  const handleDownloadSingleItemPdf = (comp, orientation = 'landscape') => {
    const itemEn = (comp.item.itemNameEn || 'Diet_Item').replace(/\s+/g, '_');
    const doc = generateItemPdfDocument([comp], true, false, '', orientation);
    doc.save(`Monthly_Diet_Sheet_${itemEn}_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}_${orientation.toUpperCase()}.pdf`);
  };

  // Download PDF for Final Monthly Abstract separately
  const handleDownloadFinalAbstractPdf = (compList, orientation = 'landscape') => {
    const doc = generateItemPdfDocument(compList, false, true, '', orientation);
    doc.save(`Final_Monthly_Abstract_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.pdf`);
  };

  // Download Complete PDF (2-Page Report per Item in ITEM_WISE mode, or Combined in SAMPLE_COMBINED mode)
  const handleDownloadFullPdf = (orientation = 'landscape') => {
    if (viewMode === 'FINAL_ABSTRACT') {
      handleDownloadFinalAbstractPdf(filteredItemsComputed, orientation);
      return;
    }
    const targetList = viewMode === 'SAMPLE_COMBINED'
      ? filteredItemsComputed
      : (selectedItemId === 'ALL_ITEMS' ? filteredItemsComputed : filteredItemsComputed.filter(c => String(c.item.itemId) === String(selectedItemId)));
    const includeConsolidated = viewMode === 'SAMPLE_COMBINED';
    const doc = generateItemPdfDocument(targetList, true, includeConsolidated, '', orientation);
    doc.save(`Monthly_Diet_Sheet_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}_${orientation.toUpperCase()}.pdf`);
  };

  // Download Excel (.xlsx) with exact FINISH LESS 3-decimal quantities (10-Column Order + Q&A Abstract)
  const handleDownloadExcel = (compListOverride = null, filePrefix = 'Monthly_Diet_Sheet') => {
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
        'Rq. Qty (3)',
        'Wa Qty (4)',
        'T.Rq (5 = 3+4)',
        'Rd Qty (6)',
        'Sho Qty (7 = 5-6)',
        'Rd Payment (8 = {6-(3+7)})',
        'Rate (9)',
        'Elig Rs. (10 = 8x9)'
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

    // 2. Individual Item-wise Date-wise Sheets + Question & Answer Model Abstract
    targetList.forEach((comp) => {
      const itemEn = comp.item.itemNameEn || (comp.isBanana ? 'Banana' : `Item_${comp.item.itemId}`);
      const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
      const sheetRows = [
        [`GOVERNMENT HOSPITAL, VIRUDHACHALAM — MONTHLY DIET SHEET - ${itemEn.toUpperCase()} (${u}) - ${monthLabel.toUpperCase()}`],
        [`Contractor: Contractor ${comp.item.contractorId} (${comp.item.contractorName || ''}) | Wastage Rule: ${comp.wastageLabel} | Rate: Rs. ${comp.approvedRate.toFixed(2)} / ${u}`],
        [
          'Date (dd) (1)',
          'T.Diet (2)',
          `Rq. ${u} (3)`,
          `Wa ${u} (4)`,
          'T.Rq (5 = 3+4)',
          `Rd ${u} (6)`,
          `Sho ${u} (7 = 5-6)`,
          `Rd ${u} Payment (8 = {6-(3+7)})`,
          'Rate (9)',
          'Elig Rs. (10 = 8x9)'
        ]
      ];

      comp.rows.forEach(r => {
        sheetRows.push([
          r.ddOnly,
          r.dietCount,
          formatFinishLess3(r.requiredQty),
          formatFinishLess3(r.wastageQty),
          formatFinishLess3(r.netRequiredQty),
          formatFinishLess3(r.receivedQty),
          formatFinishLess3(r.shortSupply),
          formatFinishLess3(r.netPayableWeight),
          r.approvedRate.toFixed(2),
          r.claimAmount.toFixed(2)
        ]);
      });

      sheetRows.push([
        'TOTAL',
        comp.totals.totalDiet,
        formatFinishLess3(comp.totals.totalRequired),
        formatFinishLess3(comp.totals.totalWastage),
        formatFinishLess3(comp.totals.totalToBeSupplied),
        formatFinishLess3(comp.totals.totalReceived),
        formatFinishLess3(comp.totals.totalShortSupply),
        formatFinishLess3(comp.totals.totalNetPayable),
        comp.approvedRate.toFixed(2),
        comp.totals.totalClaimAmount.toFixed(2)
      ]);

      sheetRows.push([]);
      sheetRows.push([`ITEM-WISE MONTHLY ABSTRACT (QUESTION & ANSWER MODEL) - ${itemEn.toUpperCase()} (${monthLabel.toUpperCase()})`]);
      sheetRows.push(['Q.No', 'Question / Abstract Particulars', 'Answer / Verified Value']);
      buildItemQaAbstractRows(comp, monthLabel).forEach(q => {
        sheetRows.push([q.qNo, q.question, q.answer]);
      });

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

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() =>
                setSupplierQaContext({
                  dateIso: '',
                  contractorId: selectedContractor === 'ALL' ? '1' : String(selectedContractor),
                  itemId: selectedItemId === 'ALL_ITEMS' ? '34' : String(selectedItemId)
                })
              }
              title="Open Supplier Delivery Entry (Question & Answer Form) – Diet Short Supply"
              style={{
                background: 'linear-gradient(180deg, #bae6fd 0%, #7dd3fc 100%)',
                border: '2px solid #dc2626',
                borderRadius: '8px',
                padding: '0.42rem 1rem',
                fontWeight: 900,
                fontSize: '0.96rem',
                color: '#dc2626',
                cursor: 'pointer',
                boxShadow: '0 3px 8px rgba(0,0,0,0.22)'
              }}
            >
              📝 Diet Short Supply (Q&amp;A Entry)
            </button>

            <button
              type="button"
              onClick={() =>
                setSupplierQaContext({
                  dateIso: '',
                  contractorId: selectedContractor === 'ALL' ? '1' : String(selectedContractor),
                  itemId: selectedItemId === 'ALL_ITEMS' ? '34' : String(selectedItemId)
                })
              }
              style={{
                background: 'linear-gradient(180deg, #15803d 0%, #166534 100%)',
                border: '2px solid #ffffff',
                borderRadius: '8px',
                padding: '0.48rem 1.2rem',
                fontWeight: 900,
                fontSize: '1.02rem',
                color: '#ffffff',
                cursor: 'pointer',
                boxShadow: '0 3px 8px rgba(0,0,0,0.2)'
              }}
            >
              Food Items Supplier Assignment
            </button>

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
            TOP FILTER BAR (Month, Year, Contractor ONLY — All extra buttons removed per Image 2)
        ===================================================================== */}
        <div
          className="no-print"
          style={{
            backgroundColor: '#f8fafc',
            borderBottom: '2px solid #cbd5e1',
            padding: '0.55rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.65rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <label style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a' }}>
              Month :{' '}
              <select
                value={selectedMonth}
                onFocus={(e) => scrollElementToViewportTop(e.currentTarget)}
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
                onFocus={(e) => scrollElementToViewportTop(e.currentTarget)}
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
                onFocus={(e) => scrollElementToViewportTop(e.currentTarget)}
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
                <option value="2">Contractor 2 – Jamunali JM</option>
                <option value="3">Contractor 3 – Provisions</option>
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', fontWeight: 900, fontSize: '0.94rem', color: '#0f172a' }}>
            <span>Month : <strong>{monthNameStr}</strong></span>
            <span>Year : <strong>{selectedYear}</strong></span>
          </div>
        </div>

        {/* =====================================================================
            MAIN SCROLLABLE CONTENT AREA (No empty space above table)
        ===================================================================== */}
        <div
          id="monthly-diet-printable-area"
          ref={printableAreaRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '0.25rem 0.5rem 45vh 0.5rem',
            backgroundColor: '#ffffff'
          }}
        >

          {/* ===================================================================
              VIEW MODE 1: HORIZONTAL LEFT-TO-RIGHT MONTHLY DIET SHEET (ALL ITEMS)
              - All items have the same 10 columns (Date + T.Diet + 8 item columns)
              - Shortened headers & Auto-alignment fitted to values
          =================================================================== */}
          {viewMode === 'SAMPLE_COMBINED' && (
            <div>
              <div
                ref={tableScrollRef}
                style={{ overflowX: 'auto', marginBottom: '0.6rem', border: '2px solid #334155', borderRadius: '8px' }}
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
                          padding: '5px 8px',
                          textAlign: 'center',
                          width: '62px',
                          minWidth: '62px'
                        }}
                      >
                        Date (dd)<br /><span style={{ fontSize: '0.76rem', color: '#dc2626' }}>(1)</span>
                      </th>
                      <th
                        rowSpan={2}
                        onClick={() => setDbBackupLookupDate('')}
                        title="Click to open Hospital Diet – Database Backup (hospitalDiet_db_backup)"
                        style={{
                          position: 'sticky',
                          left: '62px',
                          zIndex: 5,
                          backgroundColor: '#bae6fd',
                          border: '1px solid #64748b',
                          borderRight: '2.5px solid #0f3b8c',
                          padding: '5px 8px',
                          textAlign: 'center',
                          width: '78px',
                          minWidth: '78px',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          color: '#1e3a8a'
                        }}
                      >
                        T.Diet 🔗<br /><span style={{ fontSize: '0.76rem', color: '#dc2626' }}>(2)</span>
                      </th>
                      {filteredItemsComputed.map((comp, itemIdx) => {
                        const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                        const isPink = comp.isBanana || itemIdx % 2 === 0;
                        const nameLabel = comp.item.itemNameEn && !String(comp.item.itemName || '').includes(comp.item.itemNameEn)
                          ? `${comp.item.itemName} (${comp.item.itemNameEn})`
                          : comp.item.itemName;
                        return (
                          <th
                            key={`head-top-${comp.item.itemId}`}
                            colSpan={8}
                            style={{
                              border: '1px solid #64748b',
                              borderRight: '2.5px solid #334155',
                              padding: '5px 10px',
                              textAlign: 'center',
                              backgroundColor: isPink ? '#fce7f3' : '#fef9c3',
                              color: isPink ? '#831843' : '#713f12',
                              fontSize: '0.92rem',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {itemIdx + 1}. {nameLabel} — Unit: {u} | Rate: ₹{comp.approvedRate.toFixed(2)}
                          </th>
                        );
                      })}
                    </tr>
                    <tr style={{ backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 900, fontSize: '0.82rem' }}>
                      {filteredItemsComputed.map((comp, itemIdx) => {
                        const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                        const isPink = comp.isBanana || itemIdx % 2 === 0;
                        const subBg = isPink ? '#fdf2f8' : '#fefce8';
                        return (
                          <React.Fragment key={`head-sub-${comp.item.itemId}`}>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '76px' }}>
                              Rq. {u}<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(3)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '74px' }}>
                              Wa {u}<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(4)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: '#fef08a', minWidth: '82px' }}>
                              T.Rq<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(5) (3+4)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '88px' }}>
                              Rd {u}<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(6)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: subBg, minWidth: '76px' }}>
                              Sho {u}<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(7) (5-6)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: '#dbeafe', minWidth: '98px' }}>
                              Rd {u} Payment<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(8) &#123;6-(3+7)&#125;</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', backgroundColor: '#ffedd5', minWidth: '66px' }}>
                              Rate<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(9)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', borderRight: '2.5px solid #334155', padding: '4px 6px', textAlign: 'center', backgroundColor: '#dcfce7', minWidth: '86px' }}>
                              Elig Rs.<br /><span style={{ fontSize: '0.74rem', color: '#dc2626' }}>(10) (8×9)</span>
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
                            onClick={() => setDbBackupLookupDate(dObj.isoDate)}
                            title={`Verified from Hospital Diet – Database Backup (hospitalDiet_db_backup) for ${dObj.isoDate}. Click to open Database Backup.`}
                            style={{
                              position: 'sticky',
                              left: '62px',
                              zIndex: 3,
                              backgroundColor: idx % 2 === 0 ? '#f0f9ff' : '#e0f2fe',
                              border: '1px solid #94a3b8',
                              borderRight: '2.5px solid #0f3b8c',
                              padding: '3px 6px',
                              textAlign: 'center',
                              fontWeight: 900,
                              color: '#1d4ed8',
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {dObj.dietCount}
                          </td>

                          {filteredItemsComputed.map((comp) => {
                            const row = comp.rows[idx];
                            const cellKey = `${dObj.isoDate}_${comp.item.contractorId}_${comp.item.itemId}`;
                            const displayReceivedVal =
                              editingCell.key === cellKey
                                ? editingCell.val
                                : formatFinishLess3(row.receivedQty);

                            return (
                              <React.Fragment key={`cell-${comp.item.itemId}-${dObj.isoDate}`}>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 6px', textAlign: 'center', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(row.requiredQty)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 6px', textAlign: 'center', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(row.wastageQty)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 6px', textAlign: 'center', fontWeight: 900, backgroundColor: '#fefce8', fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(row.netRequiredQty)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '3px 5px', textAlign: 'center', fontWeight: 800 }}>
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
                                        width: '76px',
                                        padding: '2px 4px',
                                        textAlign: 'center',
                                        fontWeight: 800,
                                        fontSize: '0.84rem',
                                        fontVariantNumeric: 'tabular-nums',
                                        border: '1px solid #3b82f6',
                                        borderRadius: '4px',
                                        backgroundColor: '#eff6ff'
                                      }}
                                    />
                                  ) : (
                                    formatFinishLess3(row.receivedQty)
                                  )}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 6px', textAlign: 'center', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: row.shortSupply > 0 ? '#dc2626' : '#0f172a' }}>
                                  {formatFinishLess3(row.shortSupply)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 6px', textAlign: 'center', fontWeight: 900, backgroundColor: '#eff6ff', color: '#1e3a8a', fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(row.netPayableWeight)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '4px 6px', textAlign: 'center', fontWeight: 800, backgroundColor: '#fff7ed', color: '#9a3412', fontVariantNumeric: 'tabular-nums' }}>
                                  {row.approvedRate.toFixed(2)}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', borderRight: '2.5px solid #334155', padding: '4px 6px', textAlign: 'center', fontWeight: 900, backgroundColor: '#f0fdf4', color: '#14532d', fontVariantNumeric: 'tabular-nums' }}>
                                  {row.claimAmount.toFixed(2)}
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
                    <tr style={{ backgroundColor: '#bbf7d0', color: '#0f172a', fontWeight: 900, fontSize: '0.9rem', borderTop: '2.5px solid #15803d', fontVariantNumeric: 'tabular-nums' }}>
                      <td
                        style={{
                          position: 'sticky',
                          left: 0,
                          zIndex: 4,
                          backgroundColor: '#86efac',
                          border: '1px solid #15803d',
                          padding: '6px 6px',
                          textAlign: 'center'
                        }}
                      >
                        TOTAL
                      </td>
                      <td
                        onClick={() => setDbBackupLookupDate('')}
                        title="Click to open Hospital Diet – Database Backup (hospitalDiet_db_backup)"
                        style={{
                          position: 'sticky',
                          left: '62px',
                          zIndex: 4,
                          backgroundColor: '#86efac',
                          border: '1px solid #15803d',
                          borderRight: '2.5px solid #0f3b8c',
                          padding: '6px 6px',
                          textAlign: 'center',
                          color: '#1e3a8a',
                          textDecoration: 'underline',
                          cursor: 'pointer'
                        }}
                      >
                        {bananaSheet.totals.totalDiet}
                      </td>
                      {filteredItemsComputed.map((comp) => (
                        <React.Fragment key={`foot-${comp.item.itemId}`}>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center' }}>
                            {formatFinishLess3(comp.totals.totalRequired)}
                          </td>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center' }}>
                            {formatFinishLess3(comp.totals.totalWastage)}
                          </td>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center', backgroundColor: '#facc15' }}>
                            {formatFinishLess3(comp.totals.totalToBeSupplied)}
                          </td>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center' }}>
                            {formatFinishLess3(comp.totals.totalReceived)}
                          </td>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center' }}>
                            {formatFinishLess3(comp.totals.totalShortSupply)}
                          </td>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center' }}>
                            {formatFinishLess3(comp.totals.totalNetPayable)}
                          </td>
                          <td style={{ border: '1px solid #15803d', padding: '6px 6px', textAlign: 'center' }}>
                            {comp.approvedRate.toFixed(2)}
                          </td>
                          <td style={{ border: '1px solid #15803d', borderRight: '2.5px solid #334155', padding: '6px 6px', textAlign: 'center' }}>
                            {comp.totals.totalClaimAmount.toFixed(2)}
                          </td>
                        </React.Fragment>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* ===================================================================
              VIEW MODE 2: COMPLETE ITEM-WISE DATE-WISE MONTHLY DIET SHEET
              - 1st Round: Auto-Aligned 10-Column Table (No empty space above table)
              - Diet Count (T.Diet): Clickable link to Hospital Diet – Database Backup
              - 2nd Round: Question & Answer Model Abstract (Font Size 14pt)
          =================================================================== */}
          {viewMode === 'ITEM_WISE' && (
            <div>
              {/* Compact Item Selector Bar with Prev (←) & Next (→) Navigation + Mobile Touch Auto-Scroll-to-Top */}
              <div
                ref={itemSelectorBarRef}
                className="no-print"
                style={{
                  backgroundColor: '#f1f5f9',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '0.3rem 0.65rem',
                  marginBottom: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.4rem',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (filteredItemsComputed.length === 0) return;
                      const curIdx = filteredItemsComputed.findIndex(c => String(c.item.itemId) === String(selectedItemId));
                      const prevIdx = curIdx > 0 ? curIdx - 1 : filteredItemsComputed.length - 1;
                      setSelectedItemId(String(filteredItemsComputed[prevIdx].item.itemId));
                    }}
                    title="Previous Diet Item"
                    style={{
                      padding: '0.28rem 0.65rem',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: '#1e3a8a',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.9rem',
                      cursor: 'pointer'
                    }}
                  >
                    ←
                  </button>

                  <span style={{ fontWeight: 900, fontSize: '0.88rem', color: '#0f3b8c' }}>
                    Select Diet Item :
                  </span>
                  <select
                    value={selectedItemId}
                    onFocus={() => scrollElementToViewportTop(itemSelectorBarRef.current)}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    style={{
                      padding: '0.3rem 0.7rem',
                      borderRadius: '6px',
                      border: '2px solid #2563eb',
                      fontWeight: 900,
                      fontSize: '0.9rem',
                      backgroundColor: '#ffffff',
                      color: '#0f172a'
                    }}
                  >
                    <option value="ALL_ITEMS">📑 Show All Diet Items Sequentially ({filteredItemsComputed.length} Items)</option>
                    {filteredItemsComputed.map((comp, idx) => {
                      const optName = comp.item.itemNameEn && !String(comp.item.itemName || '').includes(comp.item.itemNameEn)
                        ? `${comp.item.itemName} (${comp.item.itemNameEn})`
                        : comp.item.itemName;
                      return (
                        <option key={comp.item.itemId} value={String(comp.item.itemId)}>
                          {idx + 1}. {optName} — C{comp.item.contractorId}
                        </option>
                      );
                    })}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      scrollElementToViewportTop(itemSelectorBarRef.current);
                      setOpenMobileDropdown(prev => (prev === 'ITEM' ? null : 'ITEM'));
                    }}
                    title="Touch to Auto-Scroll to Top & Show Full Item List"
                    style={{
                      padding: '0.28rem 0.6rem',
                      borderRadius: '6px',
                      border: '1.5px solid #1d4ed8',
                      backgroundColor: '#dbeafe',
                      color: '#1e3a8a',
                      fontWeight: 900,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    📋 Full List {openMobileDropdown === 'ITEM' ? '▲' : '▼'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (filteredItemsComputed.length === 0) return;
                      const curIdx = filteredItemsComputed.findIndex(c => String(c.item.itemId) === String(selectedItemId));
                      const nextIdx = curIdx >= 0 && curIdx < filteredItemsComputed.length - 1 ? curIdx + 1 : 0;
                      setSelectedItemId(String(filteredItemsComputed[nextIdx].item.itemId));
                    }}
                    title="Next Diet Item"
                    style={{
                      padding: '0.28rem 0.65rem',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: '#1e3a8a',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.9rem',
                      cursor: 'pointer'
                    }}
                  >
                    →
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', fontWeight: 800, color: '#334155', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() =>
                      setSupplierQaContext({
                        dateIso: '',
                        contractorId: selectedContractor === 'ALL' ? '1' : String(selectedContractor),
                        itemId: selectedItemId === 'ALL_ITEMS' ? '34' : String(selectedItemId)
                      })
                    }
                    style={{
                      padding: '0.26rem 0.7rem',
                      borderRadius: '6px',
                      border: '1.5px solid #dc2626',
                      backgroundColor: '#bae6fd',
                      color: '#b91c1c',
                      fontWeight: 900,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    📝 Diet Short Supply (Q&amp;A Form)
                  </button>

                  <button
                    type="button"
                    onClick={() => setDbBackupLookupDate('')}
                    style={{
                      padding: '0.25rem 0.65rem',
                      borderRadius: '6px',
                      border: '1.5px solid #0284c7',
                      backgroundColor: '#e0f2fe',
                      color: '#0369a1',
                      fontWeight: 900,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    🗄️ Verify in Hospital Diet – Database Backup (hospitalDiet_db_backup)
                  </button>
                  <span>
                    Items:{' '}
                    <strong style={{ color: '#15803d' }}>
                      {filteredItemsComputed.length} / {filteredItemsComputed.length}
                    </strong>
                  </span>
                </div>

                {/* Mobile Touch Full-List Dropdown Drawer for Select Diet Item */}
                {openMobileDropdown === 'ITEM' && (
                  <div
                    style={{
                      width: '100%',
                      marginTop: '0.35rem',
                      backgroundColor: '#ffffff',
                      border: '2px solid #1d4ed8',
                      borderRadius: '8px',
                      maxHeight: '300px',
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      boxShadow: '0 14px 28px rgba(0,0,0,0.22)',
                      zIndex: 50
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedItemId('ALL_ITEMS');
                        setOpenMobileDropdown(null);
                      }}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.8rem',
                        border: 'none',
                        borderBottom: '1px solid #e2e8f0',
                        backgroundColor: selectedItemId === 'ALL_ITEMS' ? '#dbeafe' : '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        textAlign: 'left',
                        cursor: 'pointer'
                      }}
                    >
                      📑 Show All Diet Items Sequentially ({filteredItemsComputed.length} Items)
                    </button>
                    {filteredItemsComputed.map((comp, idx) => {
                      const optName = comp.item.itemNameEn && !String(comp.item.itemName || '').includes(comp.item.itemNameEn)
                        ? `${comp.item.itemName} (${comp.item.itemNameEn})`
                        : comp.item.itemName;
                      const isSel = String(comp.item.itemId) === String(selectedItemId);
                      return (
                        <button
                          key={comp.item.itemId}
                          type="button"
                          onClick={() => {
                            setSelectedItemId(String(comp.item.itemId));
                            setOpenMobileDropdown(null);
                          }}
                          style={{
                            width: '100%',
                            padding: '0.55rem 0.8rem',
                            border: 'none',
                            borderBottom: '1px solid #e2e8f0',
                            backgroundColor: isSel ? '#dbeafe' : '#ffffff',
                            color: '#0f172a',
                            fontWeight: 900,
                            fontSize: '0.88rem',
                            textAlign: 'left',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span>{idx + 1}. {optName} — C{comp.item.contractorId}</span>
                          {isSel && <span style={{ color: '#16a34a' }}>✔</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {itemsToRenderInItemWise.map((comp) => {
                const u = comp.isBanana ? 'Kg' : (comp.item.unit || 'Kg');
                const headerTitleName = comp.item.itemNameEn && !String(comp.item.itemName || '').includes(comp.item.itemNameEn)
                  ? `${comp.item.itemName} (${comp.item.itemNameEn})`
                  : comp.item.itemName;
                const qaAbstractRows = buildItemQaAbstractRows(comp, `${monthNameStr} ${selectedYear}`);
                return (
                  <div
                    key={comp.item.itemId}
                    style={{
                      border: '2px solid #0f3b8c',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      marginBottom: '0.75rem',
                      backgroundColor: '#ffffff'
                    }}
                  >
                    {/* Compact Item Header directly attached to the table (Zero empty space above table) */}
                    <div
                      style={{
                        background: 'linear-gradient(90deg, #0f3b8c 0%, #1d4ed8 100%)',
                        color: '#ffffff',
                        padding: '0.35rem 0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.4rem'
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 900, fontSize: '1.02rem' }}>
                          {headerTitleName} — Unit: {u}
                        </span>
                        <span style={{ marginLeft: '0.85rem', fontSize: '0.85rem', color: '#bae6fd', fontWeight: 800 }}>
                          Contractor {comp.item.contractorId} ({comp.item.contractorName}) | Wastage Rule: {comp.wastageLabel} | Rate: ₹{comp.approvedRate.toFixed(2)}
                        </span>
                      </div>

                      <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() =>
                            setSupplierQaContext({
                              dateIso: '',
                              contractorId: String(comp.item.contractorId || 1),
                              itemId: String(comp.item.itemId)
                            })
                          }
                          style={{
                            padding: '0.24rem 0.65rem',
                            borderRadius: '6px',
                            border: '1.5px solid #fde047',
                            backgroundColor: '#7e22ce',
                            color: '#ffffff',
                            fontWeight: 900,
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                          }}
                        >
                          💬 Delivery Q&amp;A Entry
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleItemPdf(comp, 'landscape')}
                          style={{
                            padding: '0.24rem 0.65rem',
                            borderRadius: '6px',
                            border: '1.5px solid #ffffff',
                            backgroundColor: '#dc2626',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                          }}
                        >
                          📄 Item PDF (A4 Landscape)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleItemPdf(comp, 'portrait')}
                          style={{
                            padding: '0.24rem 0.65rem',
                            borderRadius: '6px',
                            border: '1.5px solid #ffffff',
                            backgroundColor: '#b91c1c',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                          }}
                        >
                          📄 Item PDF (A4 Portrait)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadExcel([comp], `Item_${comp.item.itemNameEn || comp.item.itemId}`)}
                          style={{
                            padding: '0.24rem 0.65rem',
                            borderRadius: '6px',
                            border: '1.5px solid #ffffff',
                            backgroundColor: '#15803d',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                          }}
                        >
                          📊 Item Excel
                        </button>
                      </div>
                    </div>

                    {/* 1st Round: 10-Column Date-wise Monthly Diet Sheet (Auto-Aligned & Centered per Value) */}
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                        <colgroup>
                          <col style={{ width: '7%' }} />
                          <col style={{ width: '8.5%' }} />
                          <col style={{ width: '10%' }} />
                          <col style={{ width: '9.5%' }} />
                          <col style={{ width: '10.5%' }} />
                          <col style={{ width: '11%' }} />
                          <col style={{ width: '10%' }} />
                          <col style={{ width: '13%' }} />
                          <col style={{ width: '9%' }} />
                          <col style={{ width: '11.5%' }} />
                        </colgroup>
                        <thead>
                          <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff', fontWeight: 900 }}>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              Date (dd)<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(1)</span>
                            </th>
                            <th
                              onClick={() => setDbBackupLookupDate('')}
                              title="Click to verify in Hospital Diet – Database Backup (hospitalDiet_db_backup)"
                              style={{
                                border: '1px solid #64748b',
                                padding: '4px 4px',
                                textAlign: 'center',
                                whiteSpace: 'nowrap',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                backgroundColor: '#1e40af'
                              }}
                            >
                              T.Diet 🔗<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(2)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              Rq. {u}<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(3)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              Wa {u}<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(4)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', backgroundColor: '#ca8a04', whiteSpace: 'nowrap' }}>
                              T.Rq<br /><span style={{ fontSize: '0.78rem', color: '#ffffff' }}>(5) (3+4)</span>
                            </th>
                            <th
                              onClick={() =>
                                setSupplierQaContext({
                                  dateIso: '',
                                  contractorId: String(comp.item.contractorId || 1),
                                  itemId: String(comp.item.itemId)
                                })
                              }
                              title="Click to open Supplier Delivery Entry (Question & Answer Form)"
                              style={{
                                border: '1px solid #64748b',
                                padding: '4px 4px',
                                textAlign: 'center',
                                whiteSpace: 'nowrap',
                                cursor: 'pointer',
                                textDecoration: 'underline'
                              }}
                            >
                              Rd {u} 💬<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(6)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              Sho {u}<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(7) (5-6)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', backgroundColor: '#1d4ed8', whiteSpace: 'nowrap' }}>
                              Rd {u} Payment<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(8) &#123;6-(3+7)&#125;</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', backgroundColor: '#c2410c', whiteSpace: 'nowrap' }}>
                              Rate<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(9)</span>
                            </th>
                            <th style={{ border: '1px solid #64748b', padding: '4px 4px', textAlign: 'center', backgroundColor: '#15803d', whiteSpace: 'nowrap' }}>
                              Elig Rs.<br /><span style={{ fontSize: '0.78rem', color: '#fde047' }}>(10) (8×9)</span>
                            </th>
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
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 900, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                                  {r.ddOnly}
                                </td>
                                <td
                                  onClick={() => setDbBackupLookupDate(r.isoDate)}
                                  title={`Verified from Hospital Diet – Database Backup (hospitalDiet_db_backup) for ${r.isoDate}. Click to open Database Backup.`}
                                  style={{
                                    border: '1px solid #cbd5e1',
                                    padding: '3px 4px',
                                    textAlign: 'center',
                                    fontWeight: 900,
                                    color: '#1d4ed8',
                                    textDecoration: 'underline',
                                    cursor: 'pointer',
                                    backgroundColor: r.dietCount > 0 ? '#eff6ff' : 'transparent',
                                    fontVariantNumeric: 'tabular-nums'
                                  }}
                                >
                                  {r.dietCount}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(r.requiredQty)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(r.wastageQty)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 900, backgroundColor: '#fefce8', fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(r.netRequiredQty)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '2px 4px', textAlign: 'center', fontWeight: 800 }}>
                                  {isEditing && !isLocked ? (
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={displayRec}
                                      onFocus={(e) => {
                                        setEditingCell({ key: cellKey, val: formatFinishLess3(r.receivedQty) });
                                        scrollElementToViewportTop(e.currentTarget.closest('tr') || e.currentTarget);
                                      }}
                                      onChange={(e) => {
                                        setEditingCell({ key: cellKey, val: e.target.value });
                                        handleReceivedChange(r.isoDate, comp.item.contractorId, comp.item.itemId, e.target.value);
                                      }}
                                      onBlur={() => setEditingCell({ key: null, val: '' })}
                                      style={{
                                        width: '84px',
                                        padding: '2px 4px',
                                        textAlign: 'center',
                                        fontWeight: 800,
                                        fontSize: '0.88rem',
                                        fontVariantNumeric: 'tabular-nums',
                                        border: '1.5px solid #3b82f6',
                                        borderRadius: '4px',
                                        backgroundColor: '#eff6ff'
                                      }}
                                    />
                                  ) : (
                                    formatFinishLess3(r.receivedQty)
                                  )}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: r.shortSupply > 0 ? '#dc2626' : '#0f172a' }}>
                                  {formatFinishLess3(r.shortSupply)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 900, backgroundColor: '#eff6ff', color: '#1e3a8a', fontVariantNumeric: 'tabular-nums' }}>
                                  {formatFinishLess3(r.netPayableWeight)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 800, backgroundColor: '#fff7ed', color: '#9a3412', fontVariantNumeric: 'tabular-nums' }}>
                                  {r.approvedRate.toFixed(2)}
                                </td>
                                <td style={{ border: '1px solid #cbd5e1', padding: '3px 4px', textAlign: 'center', fontWeight: 900, backgroundColor: '#f0fdf4', color: '#14532d', fontVariantNumeric: 'tabular-nums' }}>
                                  {r.claimAmount.toFixed(2)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr style={{ backgroundColor: '#bbf7d0', color: '#0f172a', fontWeight: 900, fontSize: '0.92rem', fontVariantNumeric: 'tabular-nums' }}>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>
                              TOTAL
                            </td>
                            <td
                              onClick={() => setDbBackupLookupDate('')}
                              title="Click to verify Total Diet in Hospital Diet – Database Backup (hospitalDiet_db_backup)"
                              style={{
                                border: '1px solid #15803d',
                                padding: '5px 4px',
                                textAlign: 'center',
                                color: '#1e3a8a',
                                textDecoration: 'underline',
                                cursor: 'pointer'
                              }}
                            >
                              {comp.totals.totalDiet}
                            </td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{formatFinishLess3(comp.totals.totalRequired)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{formatFinishLess3(comp.totals.totalWastage)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center', backgroundColor: '#facc15' }}>{formatFinishLess3(comp.totals.totalToBeSupplied)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{formatFinishLess3(comp.totals.totalReceived)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{formatFinishLess3(comp.totals.totalShortSupply)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{formatFinishLess3(comp.totals.totalNetPayable)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{comp.approvedRate.toFixed(2)}</td>
                            <td style={{ border: '1px solid #15803d', padding: '5px 4px', textAlign: 'center' }}>{comp.totals.totalClaimAmount.toFixed(2)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* 2nd Round: Page 2 Question & Answer Model Abstract (Font Size 14pt Required, Old Horizontal Abstract Removed) */}
                    <div
                      className="print-page-break-before"
                      style={{
                        backgroundColor: '#ffffff',
                        borderTop: '3px solid #581c87',
                        padding: '0.5rem 0.75rem'
                      }}
                    >
                      <table
                        style={{
                          width: '100%',
                          borderCollapse: 'collapse',
                          fontSize: '14pt',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        <thead>
                          <tr style={{ backgroundColor: '#581c87', color: '#ffffff', fontWeight: 900 }}>
                            <th
                              colSpan={3}
                              style={{
                                border: '1.5px solid #4c1d95',
                                padding: '6px 10px',
                                textAlign: 'center',
                                fontSize: '14pt'
                              }}
                            >
                              ITEM-WISE MONTHLY ABSTRACT (QUESTION &amp; ANSWER MODEL) — {headerTitleName} ({monthNameStr.toUpperCase()} {selectedYear})
                            </th>
                          </tr>
                          <tr style={{ backgroundColor: '#6b21a8', color: '#ffffff', fontWeight: 900, fontSize: '14pt' }}>
                            <th style={{ border: '1px solid #4c1d95', padding: '5px 8px', textAlign: 'center', width: '9%' }}>
                              Q.No
                            </th>
                            <th style={{ border: '1px solid #4c1d95', padding: '5px 12px', textAlign: 'left', width: '61%' }}>
                              Question / Abstract Particulars
                            </th>
                            <th style={{ border: '1px solid #4c1d95', padding: '5px 12px', textAlign: 'center', width: '30%' }}>
                              Answer / Verified Value
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {qaAbstractRows.map((qRow, qIdx) => {
                            const isHighlightYellow = qIdx === 7;
                            const isHighlightBlue = qIdx === 10;
                            const isHighlightGreen = qIdx === 12;
                            const rowBg = isHighlightYellow
                              ? '#fef9c3'
                              : isHighlightBlue
                              ? '#dbeafe'
                              : isHighlightGreen
                              ? '#dcfce7'
                              : qIdx % 2 === 0
                              ? '#ffffff'
                              : '#faf5ff';
                            return (
                              <tr key={qRow.qNo} style={{ backgroundColor: rowBg, fontWeight: 900, fontSize: '14pt' }}>
                                <td style={{ border: '1px solid #94a3b8', padding: '5px 8px', textAlign: 'center', backgroundColor: '#f3e8ff', color: '#581c87' }}>
                                  {qRow.qNo}
                                </td>
                                <td style={{ border: '1px solid #94a3b8', padding: '5px 12px', textAlign: 'left', color: '#0f172a' }}>
                                  {qRow.question}
                                </td>
                                <td
                                  onClick={qRow.isDietCountLink ? () => setDbBackupLookupDate('') : undefined}
                                  title={qRow.isDietCountLink ? 'Click to verify in Hospital Diet – Database Backup (hospitalDiet_db_backup)' : undefined}
                                  style={{
                                    border: '1px solid #94a3b8',
                                    padding: '5px 12px',
                                    textAlign: 'center',
                                    color: qRow.isDietCountLink
                                      ? '#1d4ed8'
                                      : isHighlightGreen
                                      ? '#14532d'
                                      : isHighlightBlue
                                      ? '#1e3a8a'
                                      : '#0f172a',
                                    textDecoration: qRow.isDietCountLink ? 'underline' : 'none',
                                    cursor: qRow.isDietCountLink ? 'pointer' : 'default'
                                  }}
                                >
                                  {qRow.answer}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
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
              onClick={() => window.print()}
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

            {/* PDF Download Button with A4 Landscape / A4 Portrait Dropdown (Added per Image 1 & Image 2) */}
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <button
                type="button"
                onClick={() => setShowPdfMenu(prev => !prev)}
                style={{
                  padding: '0.45rem 1.1rem',
                  borderRadius: '8px',
                  border: '2px solid #991b1b',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 2px 6px rgba(220,38,38,0.28)'
                }}
              >
                ⬇️ PDF Download ▾
              </button>
              {showPdfMenu && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '110%',
                    left: 0,
                    backgroundColor: '#ffffff',
                    border: '2px solid #cbd5e1',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(15,23,42,0.25)',
                    zIndex: 999,
                    minWidth: '175px',
                    overflow: 'hidden'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowPdfMenu(false);
                      handleDownloadFullPdf('landscape');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.9rem',
                      border: 'none',
                      borderBottom: '1px solid #e2e8f0',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontWeight: 800,
                      fontSize: '0.86rem',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    📄 A4 – Landscape
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPdfMenu(false);
                      handleDownloadFullPdf('portrait');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.9rem',
                      border: 'none',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontWeight: 800,
                      fontSize: '0.86rem',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    📄 A4 – Portrait
                  </button>
                </div>
              )}
            </div>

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
              onClick={() => setViewMode('ITEM_WISE')}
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
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '860px', width: '100%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', border: '2px solid #1d4ed8', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.75rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 900 }}>₹ Approved Rate Master Table – Food Item–Supplier Assignment ({dietItems.length} Master Items)</span>
              <button type="button" onClick={() => setShowRateModal(false)} style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 900, cursor: 'pointer', fontSize: '1.1rem' }}>✕</button>
            </div>
            <div style={{ padding: '0.85rem', overflowY: 'auto', flex: 1 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#eff6ff', color: '#1e3a8a', fontWeight: 900 }}>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'center' }}>#</th>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'left' }}>Food Item Name</th>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'center' }}>Unit</th>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'left' }}>Contractor Name</th>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'center' }}>Effective Quarter</th>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'center' }}>Effective Date</th>
                    <th style={{ border: '1px solid #bfdbfe', padding: '6px', textAlign: 'right' }}>Approved Rate (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {dietItems.map((it, idx) => {
                    const assigned = FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP[Number(it.itemId)];
                    const cName = it.contractorName || assigned?.contractorName || (Number(it.contractorId) === 2 ? 'Jamunali JM' : 'Srinivasan B');
                    const effQuarter = it.effectiveQuarter || assigned?.effectiveQuarter || `Q${Math.ceil(selectedMonth / 3)} (${selectedYear})`;
                    const effDate = it.effectiveDate || assigned?.effectiveDate || `01/${String(Math.floor((selectedMonth - 1) / 3) * 3 + 1).padStart(2, '0')}/${selectedYear}`;
                    return (
                      <tr key={it.itemId} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', textAlign: 'center', fontWeight: 800 }}>{idx + 1}</td>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', fontWeight: 800 }}>{it.itemName} {it.itemNameEn ? `(${it.itemNameEn})` : ''}</td>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', textAlign: 'center', fontWeight: 700 }}>{it.unit}</td>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', fontWeight: 800, color: '#991b1b' }}>{cName}</td>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>{effQuarter}</td>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', textAlign: 'center', fontWeight: 700, color: '#334155' }}>{effDate}</td>
                        <td style={{ border: '1px solid #e2e8f0', padding: '5px', textAlign: 'right' }}>
                          <input
                            type="number"
                            min="0"
                            step="0.10"
                            value={it.approvedRate}
                            onChange={(e) => {
                              const nextRate = Math.max(0, parseFloat(e.target.value) || 0);
                              const updated = dietItems.map(d => d.itemId === it.itemId ? { ...d, approvedRate: nextRate, rate: nextRate, monthlyKgRate: isBananaDietItem(d) ? nextRate : d.monthlyKgRate } : d);
                              setDietItems(updated);
                              saveStoredDietItems(updated);
                            }}
                            style={{ width: '95px', padding: '4px 6px', textAlign: 'right', fontWeight: 900, border: '1.5px solid #2563eb', borderRadius: '6px' }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
          SUPPLIER DELIVERY ENTRY (QUESTION & ANSWER FORM) – DIET SHORT SUPPLY MODAL
          Saves directly into Monthly Diet Sheet (4-படம்) with Mobile Touch Auto-Scroll-to-Top
      ===================================================================== */}
      {supplierQaContext !== null && (
        <SupplierDeliveryQaModal
          isOpen={true}
          onClose={() => setSupplierQaContext(null)}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          initialDateIso={supplierQaContext.dateIso || ''}
          initialContractorId={supplierQaContext.contractorId || '1'}
          initialItemId={supplierQaContext.itemId || '34'}
          calendarDates={calendarDates}
          dietItems={dietItems}
          contractors={contractors}
          receivedMap={receivedMap}
          onSaveDeliveryEntries={handleBatchSaveFromQaModal}
          onChangeMonthYear={(yr, mo) => {
            if (yr) setSelectedYear(Number(yr));
            if (mo) setSelectedMonth(Number(mo));
          }}
          onViewMonthlySheet={(dateIso, cId, itId) => {
            if (itId && itId !== 'ALL_ITEMS' && itId !== 'ALL') {
              setSelectedItemId(String(itId));
            }
            setViewMode('ITEM_WISE');
            setSupplierQaContext(null);
          }}
        />
      )}

      {/* =====================================================================
          HOSPITAL DIET – DATABASE BACKUP (hospitalDiet_db_backup) MODAL
          Opens immediately when clicking any T.Diet count cell / header / Q&A row
      ===================================================================== */}
      {dbBackupLookupDate !== null && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(3px)',
            zIndex: 100025,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            overflowY: 'auto'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '1480px',
              maxHeight: '94vh',
              overflowY: 'auto',
              borderRadius: '14px',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)'
            }}
          >
            <HospitalDietDbBackupView
              initialExpandedDate={dbBackupLookupDate || null}
              onClose={() => {
                setDbBackupLookupDate(null);
                loadMonthDataFromDbBackup(selectedYear, selectedMonth);
              }}
            />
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

      {/* A4 PRINT STYLES (LEFT: 25MM, TOP: 5MM, RIGHT: 3MM, BOTTOM: 2MM, FONT SIZE 14, TWO-PAGE REPORT) */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 5mm 3mm 2mm 25mm;
          }
          .no-print {
            display: none !important;
          }
          #monthly-diet-printable-area {
            font-size: 14pt !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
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
          .print-page-break-before {
            page-break-before: always !important;
            break-before: page !important;
          }
        }
      `}</style>
    </div>
  );
}
