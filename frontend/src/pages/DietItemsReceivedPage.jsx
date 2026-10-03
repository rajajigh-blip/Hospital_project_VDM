import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  PackageCheck,
  Calendar,
  Lock,
  Unlock,
  Save,
  Printer,
  FileSpreadsheet,
  Database,
  FileText,
  Search,
  CheckCircle2,
  AlertCircle,
  Truck,
  IndianRupee,
  RefreshCw,
  Clock,
  ShieldCheck,
  Filter,
  Mail,
  LogOut,
  KeyRound,
  X,
  Download,
  UtensilsCrossed
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calculateDietSupplies, getStoredContractors, getStoredDietItems } from '../utils/activePatientsHelper';
import {
  calculateChilliGrindingSupplies,
  getStoredChilliGrindingSets,
  CHILLI_GRINDING_ITEMS
} from '../utils/chilliGrindingHelper';
import {
  calculatePoriyalSupplies,
  getStoredPoriyalSelection,
  getPoriyalConfigForDate
} from '../utils/poriyalVegetableHelper';
import { DEFAULT_MANUAL_DIET_ROWS } from '../components/diet/DietListSection';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Master Approved Rates dictionary so approvedRate never defaults to 0
export const MASTER_APPROVED_RATES = {
  // Contractor 1: Eggs & Bananas
  'முட்டை': 5.50, 'Egg': 5.50,
  'வாழைப்பழம்': 4.00, 'Banana': 4.00,
  'உருளைக்கிழங்கு': 25.00, 'Potato': 25.00,
  'அவரைக்காய்': 30.00, 'Broad Beans': 30.00,
  'முருங்கைக்காய்': 25.00, 'Drumstick': 25.00,
  'பீட்ரூட்': 30.00, 'Beetroot': 30.00,

  // Contractor 2: Vegetables & Greens
  'கீரை – அரைக்கீரை மட்டும்': 30.00, 'Greens (Araikeerai only)': 30.00,
  'வெங்காயம்  பெல்லாரி': 35.00, 'Bellary Onion': 35.00,
  'கருவேப்பிலை': 40.00, 'Curry Leaves': 40.00,
  'கொத்தமல்லித்தழை': 50.00, 'Coriander Leaves': 50.00,
  'பச்சை மிளகாய்': 60.00, 'Green Chilli': 60.00,
  'பூண்டு': 180.00, 'Garlic': 180.00,
  'இஞ்சி': 120.00, 'Ginger': 120.00,
  'தக்காளி': 30.00, 'Tomato': 30.00,
  'சௌசௌ': 25.00, 'Chow Chow': 25.00,
  'புடலங்காய்': 23.00, 'Snake Gourd': 23.00,
  'கத்திரிக்காய்': 23.00, 'Brinjal': 23.00,
  'வெண்டைக்காய்': 24.00, 'Ladies Finger': 24.00,
  'முள்ளங்கி': 22.00, 'Radish': 22.00,
  'கொத்தவரங்காய்': 19.00, 'Cluster Beans': 19.00,

  // Contractor 3: Provisions & Groceries
  'ஆவின் பால்': 44.00, 'Aavin Milk': 44.00,
  'பொன்னி புழுங்கல் அரிசி': 48.00, 'Ponni Boiled Rice': 48.00,
  'துவரம் பருப்பு': 145.00, 'Toor Dal': 145.00,
  'பாசிப்பருப்பு': 115.00, 'Moong Dal': 115.00,
  'மிளகு': 720.00, 'Black Pepper': 720.00,
  'சீரகம்': 380.00, 'Cumin Seeds': 380.00,
  'பெருங்காயம்': 650.00, 'Asafoetida': 650.00,
  'வெந்தயம்': 95.00, 'Fenugreek Seeds': 95.00,
  'கடலை எண்ணெய்': 185.00, 'Groundnut Oil': 185.00,
  'கொத்தமல்லி விதை': 140.00, 'Coriander Seeds': 140.00,
  'ரவை': 42.00, 'Rava / Semolina': 42.00,
  'உப்பு': 14.00, 'Salt': 14.00,
  'கருப்பு உளுத்தம் பருப்பு': 135.00, 'Black Urad Dal': 135.00,
  'கருப்பு கொண்டைக்கடலை': 90.00, 'Black Chickpeas (Kala Chana)': 90.00,
  'கோதுமை உப்புமா ரவை': 45.00, 'Wheat Upma Rava': 45.00,
  'டீ தூள்': 260.00, 'Tea Powder': 260.00,
  'சர்க்கரை': 42.00, 'Sugar': 42.00,
  'ஆட்டா': 44.00, 'Atta': 44.00,
  'அவல்': 48.00, 'Aval / Poha': 48.00,
  'மஞ்சள்': 25.00, 'Turmeric': 25.00,
  'மஞ்சள் தூள்': 190.00, 'Turmeric Powder': 190.00,
  'மிளகாய் தூள்': 280.00, 'Chilli Powder': 280.00,
  'மிளகாய் வற்றல்': 240.00, 'Dry Red Chilli': 240.00,
  'காய்ந்த மிளகாய்': 240.00,
  'புளி - விதை நீக்கியது': 25.00, 'Tamarind (Seedless)': 25.00, 'புளி': 25.00, 'Tamarind': 25.00,
  'கடுகு': 95.00, 'Mustard Seeds': 95.00, 'Mustard': 95.00,
  'சோம்பு': 210.00, 'Fennel': 210.00,
  'மிளகாய் அறவை': 450.00, 'Chilli Grinding Set': 450.00,
  'பொறியல் காய்கறி': 19.00, 'Poriyal Vegetable': 19.00
};

export default function DietItemsReceivedPage({ isEmbedded = false, onBackToManual } = {}) {
  const navigate = useNavigate();

  // Date state (defaults to synchronized date or today)
  const [selectedDate, setSelectedDate] = useState(() => {
    return localStorage.getItem('gh_diet_selected_date') || (() => {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    })();
  });

  useEffect(() => {
    if (selectedDate) {
      localStorage.setItem('gh_diet_selected_date', selectedDate);
    }
  }, [selectedDate]);

  // Receiving officer / staff nurse name
  const [receivedBy, setReceivedBy] = useState(() => {
    return localStorage.getItem('dietReceivedBy') || localStorage.getItem('dietName') || 'Staff Nurse / Diet In-Charge';
  });

  // Contractor tab filter: 'ALL' or contractor code number 1, 2, 3, 4, 5
  const [selectedContractorTab, setSelectedContractorTab] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Lock status & items data
  const [isLocked, setIsLocked] = useState(false);
  const [itemsData, setItemsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [dietCounts, setDietCounts] = useState({ diet: 0, egg: 0 });

  // OTP Modal State for rajaji.gh@gmail.com
  const [showUnlockOtpModal, setShowUnlockOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Email dispatch state
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSuccessMsg, setEmailSuccessMsg] = useState('');

  // Countdown timer effect
  useEffect(() => {
    let timer;
    if (otpCountdown > 0) {
      timer = setTimeout(() => setOtpCountdown(c => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  // Official Hospital Contractors list (dynamically loaded from Food Item-Supplier Master)
  const contractors = useMemo(() => {
    const stored = getStoredContractors();
    if (Array.isArray(stored) && stored.length > 0) {
      return stored.map(c => ({
        ...c,
        shortName: `Contractor ${c.code}`,
        displayName: c.displayName || (c.code === 1 ? 'Srinivasan' : (c.code === 2 ? 'Jamunali' : (c.name ? c.name.split(' ')[0] : `Contractor ${c.code}`)))
      }));
    }
    return [
      { code: 1, name: 'Srinivasan B', shortName: 'Contractor 1', displayName: 'Srinivasan' },
      { code: 2, name: 'Jamunali JM', shortName: 'Contractor 2', displayName: 'Jamunali' }
    ];
  }, []);

  // Dynamic contractor tabs (shows Contractor 1, Contractor 2, and any active contractors)
  const availableContractorTabs = useMemo(() => {
    const presentCodes = new Set(itemsData.map(it => it.contractorId));
    return contractors.filter(c => c.code === 1 || c.code === 2 || presentCodes.has(c.code) || presentCodes.has(String(c.code)));
  }, [contractors, itemsData]);

  // Listen for assignments update from FoodItemSupplierModal so changes reflect immediately when unlocked
  useEffect(() => {
    const handleAssignmentsUpdate = () => {
      if (!isLocked) {
        loadReceivedDataForDate(selectedDate);
      }
    };
    window.addEventListener('gh_diet_assignments_updated', handleAssignmentsUpdate);
    return () => window.removeEventListener('gh_diet_assignments_updated', handleAssignmentsUpdate);
  }, [selectedDate, isLocked]);

  // Listen for manual diet count updates from Manual Diet Entry
  useEffect(() => {
    const handleManualDietUpdate = () => {
      if (!isLocked) {
        loadReceivedDataForDate(selectedDate);
      }
    };
    window.addEventListener('gh_manual_diet_updated', handleManualDietUpdate);
    return () => window.removeEventListener('gh_manual_diet_updated', handleManualDietUpdate);
  }, [selectedDate, isLocked]);

  // Format date helper (DD/MM/YYYY)
  const formatDisplayDate = (dStr) => {
    if (!dStr) return '';
    const parts = dStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dStr;
  };

  // Build items list by DIRECTLY MIRRORING from Manual Diet Entry's saved calculated items (dataJson)
  // This is the primary source - NOT recalculated from scratch
  const buildItemsFromManualDietData = (dateStr, manualDataJson, totalDiet, totalEgg) => {
    // manualDataJson contains the full calculated items array saved during Manual Diet Entry
    // It includes: itemName, itemNameEn, contractorId, contractorName, supplyFormatted, supplyVal,
    //              wastageFormatted, wastageVal, approvedRate, rate, unit, etc.
    let calculatedItems = [];
    if (manualDataJson) {
      try {
        const parsed = typeof manualDataJson === 'string' ? JSON.parse(manualDataJson) : manualDataJson;
        // The dataJson from api/diet/manual can be:
        // - An array of calculated items directly
        // - An object with {rows, excludedItemIds, ...} (ward rows - different format)
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.itemName) {
          calculatedItems = parsed; // Direct items array
        } else if (parsed && parsed.calculatedItems) {
          calculatedItems = parsed.calculatedItems;
        }
      } catch (e) {
        console.warn('Failed to parse manualDataJson', e);
      }
    }

    // If we got valid calculated items from Manual Diet Entry, use them directly
    if (calculatedItems.length > 0) {
      return calculatedItems
        .filter(it => {
          const supVal = parseFloat(it.supplyVal || it.supplyFormatted || it.requiredVal || it.requiredFormatted || 0);
          return supVal > 0.00001 || (it.itemName === 'முட்டை' && totalEgg > 0);
        })
        .map((it, idx) => {
          const isEggItem = it.isEgg === true || it.itemName === 'முட்டை' || it.itemNameEn === 'Egg' || it.itemId === 35;
          const reqQtyNum = isEggItem
            ? totalEgg
            : (parseFloat(it.supplyVal || it.supplyFormatted || it.requiredVal || it.requiredFormatted || 0) || 0);
          const wastageNum = parseFloat(it.wastageVal || it.wastageFormatted || 0) || 0;
          let rateNum = parseFloat(it.approvedRate || it.rate || 0) || 0;
          if (rateNum === 0) {
            rateNum = MASTER_APPROVED_RATES[it.itemName] || MASTER_APPROVED_RATES[it.itemNameEn] || 0;
          }
          const cid = it.contractorId ? parseInt(it.contractorId, 10) : (it.contractorCode ? parseInt(it.contractorCode, 10) : 1);
          const netQty = Math.max(0, parseFloat((reqQtyNum - wastageNum).toFixed(3)));
          return {
            itemId: it.itemId || (1000 + idx),
            serialNo: idx + 1,
            itemName: it.itemName,
            itemNameEn: it.itemNameEn || '',
            contractorId: cid,
            contractorName: cName,
            unit: it.unit || (isEggItem ? 'No' : 'Kg'),
            requiredQty: reqQtyNum,
            wastageFromManual: wastageNum,  // Wastage from Manual Diet Entry (read-only reference)
            isEgg: isEggItem,
            suppliedQty: reqQtyNum > 0 ? reqQtyNum : '',           // Initialized from Recorded Qty (Auto / Editable)
            wastageQty: wastageNum,    // Pre-filled from Manual Diet Entry (Auto / Read-only)
            netAcceptedQty: netQty,    // Auto calculation (Received - Wastage)
            approvedRate: rateNum,     // Auto / Read-only
            totalAmount: parseFloat((netQty * rateNum).toFixed(2)), // Auto calculation (Net Accepted * Rate)
            remarks: it.head ? `Head: ${it.head}` : ''
          };
        });
    }

    // Fallback: recalculate from diet counts if dataJson items not available
    return buildDietRequirementItems(dateStr, totalDiet, totalEgg);
  };

  // Build exact items list matching the Contractor-Wise Diet Requirement sheet (fallback recalculation)
  const buildDietRequirementItems = (dateStr, totalDiet, totalEgg) => {
    const storedDietItems = getStoredDietItems();

    let excludedIds = [];
    const rawExcluded = localStorage.getItem(`gh_diet_excluded_items_${dateStr}`);
    if (rawExcluded) {
      try {
        const parsed = JSON.parse(rawExcluded);
        if (Array.isArray(parsed)) excludedIds = parsed;
      } catch (e) {}
    }

    const allMasterCalculatedItems = calculateDietSupplies(totalDiet, totalEgg, storedDietItems);
    const baseCalculatedItems = allMasterCalculatedItems.filter(item => !excludedIds.includes(item.itemId));

    const chilliSets = getStoredChilliGrindingSets(dateStr);
    let chilliCalculatedItems = [];
    if (chilliSets > 0) {
      const chilliSupplies = calculateChilliGrindingSupplies(chilliSets);
      chilliCalculatedItems = chilliSupplies.items.map(ci => ({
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
      }));
    }

    const poriyalSel = getStoredPoriyalSelection(dateStr);
    const poriyalSupply = calculatePoriyalSupplies(totalDiet, dateStr, poriyalSel);
    const poriyalCalculatedItem = {
      slNo: 998,
      itemId: 998,
      serialNo: 98,
      contractorId: poriyalSupply.contractorCode,
      contractorCode: poriyalSupply.contractorCode,
      contractorName: poriyalSupply.contractorName,
      itemName: poriyalSupply.itemName,
      itemNameEn: poriyalSupply.itemNameEn,
      head: 'பொறியல் காய்கறி',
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

    const allCalculatedItems = [...baseCalculatedItems, ...chilliCalculatedItems, poriyalCalculatedItem];

    const positiveItems = allCalculatedItems.filter(item => {
      if (!item) return false;
      if (typeof item.supplyVal === 'number' && item.supplyVal > 0.00001) return true;
      if (typeof item.requiredVal === 'number' && item.requiredVal > 0.00001) return true;
      const rawQty = item.supplyFormatted || item.totalRequiredQty || item.totalQty || item.requiredFormatted || item.requiredQty || '0';
      const parsed = parseFloat(String(rawQty).replace(/,/g, ''));
      return !isNaN(parsed) && parsed > 0.00001;
    });

    return positiveItems.map((it, idx) => {
      const isEggItem = it.isEgg === true || it.itemName === 'முட்டை' || it.itemNameEn === 'Egg' || it.itemId === 35;
      const reqQtyNum = isEggItem ? totalEgg : (parseFloat(it.supplyFormatted || it.requiredFormatted || it.requiredQty || '0') || 0);
      let rateNum = parseFloat(it.approvedRate || it.rate || 0) || 0;
      if (rateNum === 0) {
        rateNum = MASTER_APPROVED_RATES[it.itemName] || MASTER_APPROVED_RATES[it.itemNameEn] || 25.0;
      }
      const cid = it.contractorId ? parseInt(it.contractorId, 10) : (it.contractorCode ? parseInt(it.contractorCode, 10) : 1);
      const cName = it.contractorName || (cid === 1 ? 'Srinivasan B' : (cid === 2 ? 'Jamunali JM' : `Contractor ${cid}`));

      const wastageValNum = parseFloat(it.wastageVal || it.wastageFormatted || 0) || 0;
      const netQty = Math.max(0, parseFloat((reqQtyNum - wastageValNum).toFixed(3)));

      return {
        itemId: it.itemId || (1000 + idx),
        serialNo: idx + 1,
        itemName: it.itemName,
        itemNameEn: it.itemNameEn || '',
        contractorId: cid,
        contractorName: cName,
        unit: it.unit || (isEggItem ? 'No' : 'Kg'),
        requiredQty: reqQtyNum,
        wastageFromManual: wastageValNum,
        isEgg: isEggItem,
        suppliedQty: reqQtyNum > 0 ? reqQtyNum : '',
        wastageQty: wastageValNum,
        netAcceptedQty: netQty,
        approvedRate: rateNum,
        totalAmount: parseFloat((netQty * rateNum).toFixed(2)),
        remarks: it.head ? `Head: ${it.head}` : ''
      };
    });
  };

  // Load items and daily calculated quantities
  useEffect(() => {
    loadReceivedDataForDate(selectedDate);
  }, [selectedDate]);

  const loadReceivedDataForDate = async (dateStr) => {
    setLoading(true);
    setErrorMsg('');
    setSaveSuccessMsg('');

    try {
      let totalDiet = 0;
      let totalEgg = 0;
      let manualDataJson = null;  // The full calculated-items JSON from Manual Diet Entry

      // Step 1: Fetch Manual Diet Entry backend record (PRIMARY SOURCE)
      try {
        const resManual = await fetch(`${API_BASE_URL}/api/diet/manual?date=${dateStr}&_t=${Date.now()}`);
        if (resManual.ok) {
          const manualData = await resManual.json();
          if (manualData) {
            // Extract totals
            if (manualData.totalDiet !== undefined && parseInt(manualData.totalDiet, 10) > 0) {
              totalDiet = parseInt(manualData.totalDiet, 10) || 0;
            }
            if (manualData.totalEgg !== undefined && parseInt(manualData.totalEgg, 10) >= 0) {
              totalEgg = parseInt(manualData.totalEgg, 10) || 0;
            }
            // Extract the calculated items JSON (stored by Manual Diet Entry's save)
            const rawJson = manualData.calculatedItemsJson || manualData.itemsJson || manualData.dataJson || manualData.rowsJson;
            if (rawJson) {
              manualDataJson = rawJson;
              // Also update ward rows totals if needed
              const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
              if (Array.isArray(parsed) && parsed.length > 0) {
                if (!parsed[0]?.itemName) {
                  // It's ward rows format, calculate totals
                  if (totalDiet === 0) totalDiet = parsed.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
                  if (totalEgg === 0) totalEgg = parsed.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
                  localStorage.setItem(`gh_manual_diet_${dateStr}`, JSON.stringify(parsed));
                  manualDataJson = null; // ward rows, not calculated items
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn('Backend manual diet fetch error, using localStorage', e);
      }

      // Step 2: Fallback to localStorage for ward rows if backend unavailable
      if (totalDiet === 0) {
        const rawManual = localStorage.getItem(`gh_manual_diet_${dateStr}`);
        if (rawManual) {
          try {
            const rows = JSON.parse(rawManual);
            if (Array.isArray(rows) && rows.length > 0) {
              totalDiet = rows.reduce((sum, r) => sum + (parseInt(r.dietCount, 10) || 0), 0);
              totalEgg = rows.reduce((sum, r) => sum + (parseInt(r.eggCount, 10) || 0), 0);
            }
          } catch (e) {}
        }
      }

      if (totalDiet === 0) {
        totalDiet = DEFAULT_MANUAL_DIET_ROWS.reduce((sum, r) => sum + (r.dietCount || 0), 0);
        totalEgg = DEFAULT_MANUAL_DIET_ROWS.reduce((sum, r) => sum + (r.eggCount || 0), 0);
      }

      setDietCounts({ diet: totalDiet, egg: totalEgg });

      // Step 3: Build fresh mirrored items from Manual Diet Entry calculated data
      // Build fresh items and apply soft‑delete for Poriyal‑Potato
    const freshItemsRaw = buildItemsFromManualDietData(dateStr, manualDataJson, totalDiet, totalEgg);
    const freshItems = freshItemsRaw.filter(it => {
      const name = it.itemName || '';
      // Detect the Poriyal Potato row (Tamil "Poriyal காய்கறி (உருளைக்கிழங்கு)"
      if (name.includes('Poriyal') && name.includes('உருளைக்கிழங்கு')) {
        // Mark as inactive (soft delete) and exclude from active list
        it.isActive = false;
        return false;
      }
      // Ensure active flag exists for all other items
      it.isActive = true;
      return true;
    });

      // Step 4: Check if backend already has a saved Received Register for this date
      let savedRecord = null;
      try {
        const res = await fetch(`${API_BASE_URL}/api/diet/received/${dateStr}?_t=${Date.now()}`);
        if (res.ok) {
          const resData = await res.json();
          if (resData && (resData.dataJson || resData.receivedDate)) {
            savedRecord = resData;
          }
        }
      } catch (err) {
        console.warn('Backend fetch failed, checking localStorage', err);
      }

      if (!savedRecord || !savedRecord.dataJson) {
        const localRaw = localStorage.getItem(`gh_diet_received_${dateStr}`);
        if (localRaw) {
          try { savedRecord = JSON.parse(localRaw); } catch (e) {}
        }
      }

      // Step 5: Merge saved received quantities with fresh mirrored items
      if (savedRecord && savedRecord.dataJson) {
        let parsedList = [];
        try {
          parsedList = typeof savedRecord.dataJson === 'string' ? JSON.parse(savedRecord.dataJson) : savedRecord.dataJson;
        } catch (e) { parsedList = []; }

        if (Array.isArray(parsedList) && parsedList.length > 0) {
          // LOCKED: preserve saved record entirely (historical protection)
          if (savedRecord.isLocked) {
            const preservedList = parsedList.map((s, idx) => ({
              ...s,
              serialNo: idx + 1,
              suppliedQty: s.suppliedQty !== undefined ? s.suppliedQty : '',
              wastageQty: s.wastageQty !== undefined ? s.wastageQty : 0,
              netAcceptedQty: s.netAcceptedQty !== undefined ? s.netAcceptedQty : (
                s.suppliedQty !== '' && s.suppliedQty !== undefined
                  ? Math.max(0, parseFloat(((parseFloat(s.suppliedQty) || 0) - (parseFloat(s.wastageQty) || 0)).toFixed(3)))
                  : 0
              ),
              approvedRate: s.approvedRate !== undefined ? parseFloat(s.approvedRate) : (MASTER_APPROVED_RATES[s.itemName] || 0),
              totalAmount: s.totalAmount !== undefined ? parseFloat(s.totalAmount) : (
                parseFloat(((s.netAcceptedQty || 0) * (s.approvedRate || 0)).toFixed(2))
              )
            }));
            setItemsData(preservedList);
            setIsLocked(true);
            if (savedRecord.receivedBy) setReceivedBy(savedRecord.receivedBy);
            setLoading(false);
            return;
          }

          // UNLOCKED: merge saved supplied/wastage values with fresh mirrored required qty
          const savedMap = {};
          parsedList.forEach(s => {
            if (s.itemId) savedMap[s.itemId] = s;
            if (s.itemName) savedMap[s.itemName] = s;
            if (s.itemNameEn) savedMap[s.itemNameEn] = s;
          });

          const mergedList = freshItems.map(it => {
            const saved = savedMap[it.itemId] || savedMap[it.itemName] || savedMap[it.itemNameEn];
            if (saved) {
              const supVal = saved.suppliedQty !== undefined && saved.suppliedQty !== '' ? saved.suppliedQty : '';
              const numSup = supVal === '' ? 0 : (parseFloat(supVal) || 0);
              const numWst = saved.wastageQty !== undefined ? (parseFloat(saved.wastageQty) || 0) : 0;
              const netQty = supVal === '' ? 0 : Math.max(0, parseFloat((numSup - numWst).toFixed(3)));
              const rateToUse = (saved.approvedRate !== undefined && parseFloat(saved.approvedRate) >= 0)
                ? parseFloat(saved.approvedRate)
                : it.approvedRate;
              return {
                ...it,
                suppliedQty: supVal,
                wastageQty: saved.wastageQty !== undefined ? saved.wastageQty : it.wastageFromManual || 0,
                netAcceptedQty: netQty,
                approvedRate: rateToUse,
                totalAmount: parseFloat((netQty * rateToUse).toFixed(2)),
                remarks: saved.remarks || it.remarks || ''
              };
            }
            return it;
          });

          setItemsData(mergedList);
          setIsLocked(false);
          if (savedRecord.receivedBy) setReceivedBy(savedRecord.receivedBy);
          setLoading(false);
          return;
        }
      }

      // No saved record: show fresh mirrored items
      setItemsData(freshItems);
      setIsLocked(false);
    } catch (err) {
      console.error('Error loading diet received data', err);
      setErrorMsg('Failed to initialize items for selected date.');
    } finally {
      setLoading(false);
    }
  };

  // 1-Click Sync to refresh items directly from Manual Diet Entry (live re-mirror)
  const handleSyncWithDietRequirement = (force = false) => {
    if (isLocked && !force) return;
    loadReceivedDataForDate(selectedDate);
  };



  // Handle changes in supplied quantity, wastage, or approved rate

  const handleItemValueChange = (itemId, field, value) => {
    if (isLocked) return;

    setItemsData(prev => prev.map(item => {
      if (item.itemId !== itemId) return item;

      const updated = { ...item };
      if (field === 'suppliedQty') {
        const parsed = parseFloat(value);
        updated.suppliedQty = value === '' ? '' : (parsed < 0 ? 0 : value);
        const numVal = value === '' ? 0 : Math.max(0, parsed || 0);
        const wst = Math.max(0, parseFloat(updated.wastageQty) || 0);
        // Net Accepted Qty = Math.max(0, Received - Wastage)
        const net = Math.max(0, parseFloat((numVal - wst).toFixed(3)));
        updated.netAcceptedQty = net;
        const rate = Math.max(0, parseFloat(updated.approvedRate) || 0);
        updated.totalAmount = rate > 0 ? parseFloat((net * rate).toFixed(2)) : 0;
      } else if (field === 'wastageQty') {
        const parsedW = parseFloat(value);
        const wst = isNaN(parsedW) || parsedW < 0 ? 0 : parsedW;
        updated.wastageQty = wst;
        const sup = updated.suppliedQty === '' ? 0 : Math.max(0, parseFloat(updated.suppliedQty) || 0);
        const net = Math.max(0, parseFloat((sup - wst).toFixed(3)));
        updated.netAcceptedQty = net;
        const rate = Math.max(0, parseFloat(updated.approvedRate) || 0);
        updated.totalAmount = rate > 0 ? parseFloat((net * rate).toFixed(2)) : 0;
      } else if (field === 'approvedRate') {
        const rate = Math.max(0, parseFloat(value) || 0);
        updated.approvedRate = rate;
        updated.totalAmount = rate > 0 ? parseFloat(((parseFloat(updated.netAcceptedQty) || 0) * rate).toFixed(2)) : 0;
      } else if (field === 'remarks') {
        updated.remarks = value;
      }
      return updated;
    }));
  };

  // Auto-fill all supplied quantities from required quantities (1-click helper)
  const handleAutoFillAllSupplied = () => {
    if (isLocked) return;
    setItemsData(prev => prev.map(item => {
      const sup = parseFloat(item.requiredQty) || 0;
      const wst = parseFloat(item.wastageQty) || 0;
      const net = Math.max(0, parseFloat((sup - wst).toFixed(3)));
      const rate = parseFloat(item.approvedRate) || 0;
      return {
        ...item,
        suppliedQty: sup,
        netAcceptedQty: net,
        totalAmount: parseFloat((net * rate).toFixed(2))
      };
    }));
    setSaveSuccessMsg('⚡ அனைத்துப் பொருட்களுக்கும் தேவை அளவு வரவு அளவாக (Supplied Qty) தானாக நிரப்பப்பட்டது!');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Clear all supplied quantities to empty
  const handleClearAllSupplied = () => {
    if (isLocked) return;
    setItemsData(prev => prev.map(item => ({
      ...item,
      suppliedQty: '',
      netAcceptedQty: 0,
      totalAmount: 0
    })));
    setSaveSuccessMsg('🔄 வரவு அளவுகள் அழிக்கப்பட்டன. புதிய அளவுகளை உள்ளிடலாம்.');
    setTimeout(() => setSaveSuccessMsg(''), 3000);
  };

  // Save & Lock handler
  const handleSaveAndLock = async () => {
    setErrorMsg('');
    setSaveSuccessMsg('');

    const totalBillAmount = itemsData.reduce((sum, it) => sum + (it.totalAmount || 0), 0);
    const payload = {
      receivedDate: selectedDate,
      dataJson: JSON.stringify(itemsData),
      totalAmount: parseFloat(totalBillAmount.toFixed(2)),
      totalItems: itemsData.length,
      isLocked: true,
      receivedBy: receivedBy.trim(),
      updatedAt: new Date().toISOString()
    };

    // 1. Save to localStorage immediately
    localStorage.setItem(`gh_diet_received_${selectedDate}`, JSON.stringify(payload));
    localStorage.setItem('dietReceivedBy', receivedBy.trim());

    // 2. Persist to Spring Boot backend PostgreSQL
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/received`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        console.warn('Backend returned status', res.status);
      }
    } catch (e) {
      console.warn('Backend sync failed, saved locally', e);
    }

    setIsLocked(true);
    setSaveSuccessMsg('Received food items saved and locked successfully! (பதிவு செய்யப்பட்டு பூட்டப்பட்டது)');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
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

  // Unlock handler: Opens OTP Modal and sends OTP to rajaji.gh@gmail.com
  const handleUnlock = () => {
    setOtpInput('');
    setOtpError('');
    setOtpSent(false);
    setShowUnlockOtpModal(true);
    handleRequestOtp();
  };

  // Verify OTP and unlock the register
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
        setIsLocked(false);
        setShowUnlockOtpModal(false);
        setOtpInput('');
        setOtpSent(false);

        const totalBillAmount = itemsData.reduce((sum, it) => sum + (it.totalAmount || 0), 0);
        const payload = {
          receivedDate: selectedDate,
          dataJson: JSON.stringify(itemsData),
          totalAmount: parseFloat(totalBillAmount.toFixed(2)),
          totalItems: itemsData.length,
          isLocked: false,
          receivedBy: receivedBy.trim(),
          updatedAt: new Date().toISOString()
        };

        localStorage.setItem(`gh_diet_received_${selectedDate}`, JSON.stringify(payload));

        try {
          await fetch(`${API_BASE_URL}/api/diet/received`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } catch (e) {}

        setSaveSuccessMsg('🔓 அனுமதி சரிபார்க்கப்பட்டது! உணவுப் பொருட்கள் பதிவேடு மாற்றங்களுக்காக திறக்கப்பட்டது (Unlocked for editing)');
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

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem('dietReceivedBy');
    navigate('/login');
  };

  // Send Received Register to Contractors and GH Officials via Gmail
  const handleSendReceivedEmails = async () => {
    setIsSendingEmail(true);
    setErrorMsg('');
    setEmailSuccessMsg('');

    try {
      const totalAmt = itemsData.reduce((s, it) => s + (it.totalAmount || 0), 0);
      const payload = {
        date: selectedDate,
        receivedBy: receivedBy.trim(),
        totalAmount: totalAmt,
        items: itemsData
      };

      const res = await fetch(`${API_BASE_URL}/api/diet/send-received-contractor-emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setEmailSuccessMsg('✅ உணவுப் பொருட்கள் வரவு விவரம் ஒப்பந்ததாரர்கள் (srinivasanbalu23@gmail.com, jamoonali7@gmail.com) மற்றும் தலைமை அலுவலகத்திற்கு (viruthachalamgh@gmail.com, rajaji.gh@gmail.com) வெற்றிகரமாக மின்னஞ்சல் மூலம் அனுப்பப்பட்டது!');
        setTimeout(() => setEmailSuccessMsg(''), 7000);
      } else {
        setErrorMsg(data.error || data.message || 'Failed to dispatch emails to contractors');
      }
    } catch (err) {
      setErrorMsg(`Network error sending email: ${err.message}`);
    } finally {
      setIsSendingEmail(false);
    }
  };

  // ── SORTING CONSTANTS ────────────────────────────────────────────────────────
  // Category priority: Grinding(1) → Poriyal(2) → Vegetable(3) → Grocery(4) → Other(5)
  const GRINDING_NAMES = ['மிளகாய் அறவை', 'கொத்தமல்லி அறவை', 'சீரகம் அறவை', 'மிளகு அறவை', 'வெந்தயம் அறவை', 'மஞ்சள் அறவை'];
  const PORIYAL_NAMES  = ['பொறியல் காய்கறி', 'Poriyal Vegetable', 'பொறியல்'];
  const VEGETABLE_NAMES = ['உருளைக்கிழங்கு', 'தக்காளி', 'பீன்ஸ்', 'கேரட்', 'வெங்காயம்', 'அவரைக்காய்', 'சௌசௌ', 'பீட்ரூட்', 'முருங்கைக்காய்', 'வாழைப்பழம்', 'முட்டை'];
  const GROCERY_NAMES  = ['மஞ்சள்', 'துவரம் பருப்பு', 'மிளகு', 'சீரகம்', 'வெந்தயம்', 'ரவை', 'உப்பு', 'எண்ணெய்', 'கடலை எண்ணெய்', 'கறுப்பு உளுத்தம் பருப்பு', 'கொத்தமல்லி விதை', 'கடுகு', 'புளி', 'சோம்பு'];

  const getCategoryOrder = (item) => {
    const n = item.itemName || '';
    if (item.isChilliGrinding || GRINDING_NAMES.some(x => n.includes(x))) return 1;
    if (item.isPoriyal || PORIYAL_NAMES.some(x => n.includes(x))) return 2;
    if (VEGETABLE_NAMES.some(x => n.includes(x)) || item.isEgg) return 3;
    if (GROCERY_NAMES.some(x => n.includes(x))) return 4;
    return 5;
  };

  // Unit priority: Kg(1) → Litre(2) → Nos(3) → Set(4) → Other(5)
  const UNIT_SORT_ORDER = { kg: 1, litre: 2, lr: 2, ltr: 2, nos: 3, no: 3, set: 4 };
  const getUnitOrder = (unit) => UNIT_SORT_ORDER[(unit || '').toLowerCase()] || 5;

  // Unit colour coding for badge (screen + print)
  const getUnitStyle = (unit) => {
    const u = (unit || '').toLowerCase();
    if (u === 'kg')                         return { color: '#1d4ed8', bg: '#dbeafe', border: '#93c5fd' };
    if (u === 'litre' || u === 'lr' || u === 'ltr') return { color: '#047857', bg: '#d1fae5', border: '#6ee7b7' };
    if (u === 'nos' || u === 'no')          return { color: '#c2410c', bg: '#ffedd5', border: '#fdba74' };
    if (u === 'set')                        return { color: '#6d28d9', bg: '#ede9fe', border: '#c4b5fd' };
    return { color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' };
  };

  // Sort a flat item list: contractor → category → unit → item name (Tamil)
  const sortItems = (items) => [...items].sort((a, b) => {
    const dc = (a.contractorId || 99) - (b.contractorId || 99); if (dc !== 0) return dc;
    const dcat = getCategoryOrder(a) - getCategoryOrder(b);      if (dcat !== 0) return dcat;
    const du = getUnitOrder(a.unit) - getUnitOrder(b.unit);      if (du !== 0) return du;
    return (a.itemName || '').localeCompare(b.itemName || '', 'ta');
  });

  // Filtered items based on contractor tab and search — SORTED
  const filteredItems = useMemo(() => {
    const base = itemsData.filter(item => {
      if (item.isActive === false) return false;
      if (selectedContractorTab !== 'ALL') {
        const cId = parseInt(selectedContractorTab, 10);
        if (item.contractorId !== cId) return false;
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        if (!((item.itemName || '').toLowerCase().includes(term) &&
            !(item.itemNameEn || '').toLowerCase().includes(term) &&
            !(item.contractorName || '').toLowerCase().includes(term))) return false;
      }
      return true;
    });
    return sortItems(base);
  }, [itemsData, selectedContractorTab, searchTerm]);

  // --- PRINT / PDF EXPORT — Portrait A4 with selective rows ─────────────────
  const handlePrintPdf = () => {
    const printWindow = window.open('', '_blank', 'width=1100,height=800');
    if (!printWindow) {
      alert('பாப்-அப் பிளாக் செய்யப்பட்டுள்ளது. தயவுசெய்து Pop-up அனுமதியை வழங்கவும்.');
      return;
    }

    const filterDesc = selectedContractorTab === 'ALL'
      ? 'அனைத்து ஒப்பந்ததாரர்கள் (All Contractors)'
      : `ஒப்பந்ததாரர்: ${contractors.find(c => c.code === parseInt(selectedContractorTab, 10))?.name || selectedContractorTab}`;

    // Calculate grand totals (using original logic for consistency)
    let grandSupplied = 0;
    let grandWastage = 0;
    let grandNet = 0;
    let grandAmount = 0;

    let tablesHtml = '';

    // Target required quantities for PDF
    const targetQtys = [450.026, 1.126, 12.403];

    contractorGroups.forEach((grp) => {
      let rowsHtml = '';
      // Filter items for PDF: active and requiredQty matches target list
      const pdfItems = grp.items.filter(it => targetQtys.includes(parseFloat(it.requiredQty)));
      pdfItems.forEach((it, idx) => {
        rowsHtml += `
          <tr>
            <td style="text-align: center; color: #475569;">${idx + 1}</td>
            <td style="text-align: right;">${parseFloat(it.requiredQty).toFixed(3)}</td>
          </tr>`;
      });
      if (rowsHtml) {
        tablesHtml += `
          <div class="contractor-block">
            <div class="contractor-header">
              <span>🏢 ஒப்பந்ததாரர் (Contractor): ${grp.contractorName}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 35px; text-align: center;">வ.எண்</th>
                  <th style="width: 80px; text-align: right;">தேவை அளவு</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>`;
      }
    });

    const fullHtml = `
      <!DOCTYPE html>
      <html lang="ta">
      <head>
        <meta charset="UTF-8">
        <title>Diet Items Received Register - ${formatDisplayDate(selectedDate)}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Mukta+Malar:wght@400;600;700;800&family=Noto+Sans+Tamil:wght@400;600;700;800&display=swap" rel="stylesheet">
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm 12mm 10mm 12mm;
          }
          * { box-sizing: border-box; }
          body { font-family: 'Mukta Malar', 'Noto Sans Tamil', 'Latha', 'Segoe UI', Arial, sans-serif; margin: 0; padding: 10px 15px; color: #0f172a; background-color: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .title-section { text-align: center; border-bottom: 2px solid #0f3b8c; padding-bottom: 8px; margin-bottom: 12px; }
          .title-section h1 { margin: 0; font-size: 19px; font-weight: 800; color: #0f3b8c; letter-spacing: 0.5px; }
          .title-section h2 { margin: 3px 0; font-size: 14px; font-weight: 700; color: #1e293b; }
          .meta-info { font-size: 11.5px; font-weight: 600; color: #475569; margin-top: 4px; display: flex; justify-content: center; gap: 20px; }
          .contractor-block { margin-bottom: 16px; page-break-inside: avoid; }
          .contractor-header { background-color: #1e3a8a; color: #ffffff; padding: 6px 12px; font-size: 13px; font-weight: 800; border-radius: 4px 4px 0 0; display: flex; justify-content: space-between; }
          table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
          th { background-color: #0f172a; color: #ffffff; font-weight: 700; padding: 5px 6px; border: 1px solid #334155; font-size: 11px; }
          td { padding: 4.5px 6px; border: 1px solid #cbd5e1; vertical-align: middle; }
          tr:nth-child(even) td { background-color: #f8fafc; }
        </style>
      </head>
      <body>
        <div class="title-section">
          <h1>அரசு தலைமை மருத்துவமனை, விருத்தாசலம்</h1>
          <h2>உணவுப் பொருட்கள் வரவு பதிவேடு (DIET ITEMS RECEIVED REGISTER)</h2>
          <div class="meta-info">
            <span>📅 தேதி (Date): <strong>${formatDisplayDate(selectedDate)}</strong></span>
            <span>🏷️ பிரிவு: <strong>${filterDesc}</strong></span>
            <span>✍️ பெற்றுக்கொண்டவர் (Received By): <strong>${receivedBy}</strong></span>
          </div>
        </div>
        ${tablesHtml}
        <table class="grand-total-table">
          <tr>
            <td style="text-align: right; width: 50%;">மொத்த கூட்டுத்தொகை (GRAND TOTAL - ALL CONTRACTORS):</td>
            <td style="text-align: right; width: 15%; color: #93c5fd;">வரவு: ${grandSupplied.toFixed(2)}</td>
            <td style="text-align: right; width: 15%; color: #86efac;">நிகர அளவு: ${grandNet.toFixed(2)}</td>
            <td style="text-align: right; width: 20%; color: #fde047; font-size: 14px;">ரூ. ₹${grandAmount.toFixed(2)}</td>
          </tr>
        </table>
        <div class="signature-section">
          <div class="sig-box">பெற்றுக்கொண்ட சமையலர்<br/>(Received By / Cook)<div class="sig-line">(ஒப்பம் / நாள்)</div></div>
          <div class="sig-box">செவிலியர் கண்காணிப்பாளர்<br/>(Staff Nurse)<div class="sig-line">(ஒப்பம் / நாள்)</div></div>
          <div class="sig-box">உணவு அதிகாரி<br/>(Diet Officer)<div class="sig-line">(ஒப்பம் / நாள்)</div></div>
          <div class="sig-box">அலுவலக கண்காணிப்பாளர்<br/>(Office Supdt - OS)<div class="sig-line">(ஒப்பம் / நாள்)</div></div>
          <div class="sig-box">மருத்துவமனை கண்காணிப்பாளர்<br/>(Superintendent)<div class="sig-line">(ஒப்பம் / நாள்)</div></div>
        </div>
      </body>
      </html>`;

    printWindow.document.open();
    printWindow.document.write(fullHtml);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); }, 450);
  };

  const filteredItems = useMemo(() => {
    const base = itemsData.filter(item => {
      if (selectedContractorTab !== 'ALL') {
        const cId = parseInt(selectedContractorTab, 10);
        if (item.contractorId !== cId) return false;
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        if (!(item.itemName || '').toLowerCase().includes(term) &&
            !(item.itemNameEn || '').toLowerCase().includes(term) &&
            !(item.contractorName || '').toLowerCase().includes(term)) return false;
      }
      return true;
    });
    return sortItems(base);
  }, [itemsData, selectedContractorTab, searchTerm]);

  // Contractor-wise groups (for grouped table rendering and PDF)
  const contractorGroups = useMemo(() => {
    const map = new Map();
    filteredItems.forEach(item => {
      const cid = item.contractorId;
      if (!map.has(cid)) map.set(cid, { contractorId: cid, contractorName: item.contractorName || `Contractor ${cid}`, items: [] });
      map.get(cid).items.push(item);
    });
    return [...map.values()].sort((a, b) => (a.contractorId || 99) - (b.contractorId || 99));
  }, [filteredItems]);

  // Summary Metrics for displayed items
  const summaryMetrics = useMemo(() => {
    const totalItems = filteredItems.length;
    const totalSupplied     = filteredItems.reduce((s, it) => s + (parseFloat(it.suppliedQty) || 0), 0);
    const totalWastage      = filteredItems.reduce((s, it) => s + (parseFloat(it.wastageQty) || 0), 0);
    const totalNetAccepted  = filteredItems.reduce((s, it) => s + (parseFloat(it.netAcceptedQty) || 0), 0);
    const totalAmount       = filteredItems.reduce((s, it) => s + (parseFloat(it.totalAmount) || 0), 0);
    return {
      totalItems,
      totalSupplied:    totalSupplied.toFixed(2),
      totalWastage:     totalWastage.toFixed(2),
      totalNetAccepted: totalNetAccepted.toFixed(2),
      totalAmount:      totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    };
  }, [filteredItems]);

  // Contractor Counts helper
  const getContractorItemCount = (code) => itemsData.filter(it => it.contractorId === code).length;

  // --- PRINT / PDF EXPORT — Landscape A4 with Beautiful Tamil Font Support ─────────────────
  const handlePrintPdf = () => {
    const printWindow = window.open('', '_blank', 'width=1100,height=800');
    if (!printWindow) {
      alert('பாப்-அப் பிளாக் செய்யப்பட்டுள்ளது. தயவுசெய்து Pop-up அனுமதியை வழங்கவும்.');
      return;
    }

    const filterDesc = selectedContractorTab === 'ALL'
      ? 'அனைத்து ஒப்பந்ததாரர்கள் (All Contractors)'
      : `ஒப்பந்ததாரர்: ${contractors.find(c => c.code === parseInt(selectedContractorTab, 10))?.name || selectedContractorTab}`;

    // Calculate grand totals
    let grandSupplied = 0;
    let grandWastage = 0;
    let grandNet = 0;
    let grandAmount = 0;

    let tablesHtml = '';

    contractorGroups.forEach((grp) => {
      let grpSupplied = 0;
      let grpWastage = 0;
      let grpNet = 0;
      let grpAmount = 0;

      let rowsHtml = '';
      grp.items.forEach((it, idx) => {
        const sup = parseFloat(it.suppliedQty) || 0;
        const wst = parseFloat(it.wastageQty) || 0;
        const net = parseFloat(it.netAcceptedQty) || 0;
        const rate = parseFloat(it.approvedRate) || 0;
        const amt = parseFloat(it.totalAmount) || 0;

        grpSupplied += sup;
        grpWastage += wst;
        grpNet += net;
        grpAmount += amt;

        // Unit badge color styling
        const u = (it.unit || '').toLowerCase();
        let unitBadgeStyle = 'color: #1e40af; font-weight: 700;';
        if (u === 'litre' || u === 'liter' || u === 'lr') unitBadgeStyle = 'color: #047857; font-weight: 700;';
        if (u === 'nos' || u === 'no') unitBadgeStyle = 'color: #c2410c; font-weight: 700;';
        if (u === 'set') unitBadgeStyle = 'color: #7e22ce; font-weight: 700;';

        rowsHtml += `
          <tr>
            <td style="text-align: center; color: #475569;">${idx + 1}</td>
            <td style="font-weight: 700; color: #0f172a; font-size: 13px;">${it.itemName || ''}</td>
            <td style="color: #475569; font-size: 12px;">${it.itemNameEn || ''}</td>
            <td style="text-align: center; ${unitBadgeStyle}">${it.unit || ''}</td>
            <td style="text-align: right;">${it.requiredQty > 0 ? it.requiredQty.toFixed(2) : '—'}</td>
            <td style="text-align: right; font-weight: 600;">${it.suppliedQty > 0 ? it.suppliedQty.toFixed(2) : '—'}</td>
            <td style="text-align: right; color: ${wst > 0 ? '#b91c1c' : '#64748b'};">${wst > 0 ? wst.toFixed(2) : '0.00'}</td>
            <td style="text-align: right; font-weight: 800; color: #047857;">${net > 0 ? net.toFixed(2) : '0.00'}</td>
            <td style="text-align: right;">₹${rate.toFixed(2)}</td>
            <td style="text-align: right; font-weight: 800; color: #0f172a;">₹${amt.toFixed(2)}</td>
          </tr>
        `;
      });

      grandSupplied += grpSupplied;
      grandWastage += grpWastage;
      grandNet += grpNet;
      grandAmount += grpAmount;

      tablesHtml += `
        <div class="contractor-block">
          <div class="contractor-header">
            <span>🏢 ஒப்பந்ததாரர் (Contractor): ${grp.contractorName}</span>
            <span>மொத்தப் பொருட்கள்: ${grp.items.length}</span>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 35px; text-align: center;">வ.எண்</th>
                <th style="width: 220px; text-align: left;">பொருளின் பெயர் (தமிழ்)</th>
                <th style="width: 180px; text-align: left;">Item Name (English)</th>
                <th style="width: 65px; text-align: center;">அலகு (Unit)</th>
                <th style="width: 80px; text-align: right;">தேவை அளவு</th>
                <th style="width: 85px; text-align: right;">வரவு அளவு</th>
                <th style="width: 75px; text-align: right;">கழிவு அளவு</th>
                <th style="width: 85px; text-align: right;">நிகர அளவு</th>
                <th style="width: 85px; text-align: right;">விலை (₹)</th>
                <th style="width: 95px; text-align: right;">மொத்தத் தொகை (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
            <tfoot>
              <tr class="subtotal-row">
                <td colspan="4" style="text-align: right; font-weight: 800;">கூட்டுத்தொகை — ${grp.contractorName}:</td>
                <td style="text-align: right;">—</td>
                <td style="text-align: right;">${grpSupplied.toFixed(2)}</td>
                <td style="text-align: right;">${grpWastage.toFixed(2)}</td>
                <td style="text-align: right; color: #047857;">${grpNet.toFixed(2)}</td>
                <td style="text-align: right;">—</td>
                <td style="text-align: right; color: #0f172a;">₹${grpAmount.toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    });

    const fullHtml = `
      <!DOCTYPE html>
      <html lang="ta">
      <head>
        <meta charset="UTF-8">
        <title>Diet Items Received Register - ${formatDisplayDate(selectedDate)}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Mukta+Malar:wght@400;600;700;800&family=Noto+Sans+Tamil:wght@400;600;700;800&display=swap" rel="stylesheet">
        <style>
          @page {
            size: A4 landscape;
            margin: 10mm 12mm 10mm 12mm;
          }
          * {
            box-sizing: border-box;
          }
          body {
            font-family: 'Mukta Malar', 'Noto Sans Tamil', 'Latha', 'Segoe UI', Arial, sans-serif;
            margin: 0;
            padding: 10px 15px;
            color: #0f172a;
            background-color: #ffffff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .title-section {
            text-align: center;
            border-bottom: 2px solid #0f3b8c;
            padding-bottom: 8px;
            margin-bottom: 12px;
          }
          .title-section h1 {
            margin: 0;
            font-size: 19px;
            font-weight: 800;
            color: #0f3b8c;
            letter-spacing: 0.5px;
          }
          .title-section h2 {
            margin: 3px 0;
            font-size: 14px;
            font-weight: 700;
            color: #1e293b;
          }
          .meta-info {
            font-size: 11.5px;
            font-weight: 600;
            color: #475569;
            margin-top: 4px;
            display: flex;
            justify-content: center;
            gap: 20px;
          }
          .contractor-block {
            margin-bottom: 16px;
            page-break-inside: avoid;
          }
          .contractor-header {
            background-color: #1e3a8a;
            color: #ffffff;
            padding: 6px 12px;
            font-size: 13px;
            font-weight: 800;
            border-radius: 4px 4px 0 0;
            display: flex;
            justify-content: space-between;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11.5px;
          }
          th {
            background-color: #0f172a;
            color: #ffffff;
            font-weight: 700;
            padding: 5px 6px;
            border: 1px solid #334155;
            font-size: 11px;
          }
          td {
            padding: 4.5px 6px;
            border: 1px solid #cbd5e1;
            vertical-align: middle;
          }
          tr:nth-child(even) td {
            background-color: #f8fafc;
          }
          .subtotal-row td {
            background-color: #dbeafe !important;
            color: #1e3a8a;
            font-weight: 800;
            border-top: 1.5px solid #93c5fd;
            font-size: 11.5px;
          }
          .grand-total-table {
            margin-top: 10px;
            width: 100%;
            border-collapse: collapse;
            page-break-inside: avoid;
          }
          .grand-total-table td {
            background-color: #0f172a !important;
            color: #ffffff;
            font-weight: 800;
            font-size: 13px;
            padding: 7px 10px;
          }
          .signature-section {
            margin-top: 25px;
            display: flex;
            justify-content: space-between;
            page-break-inside: avoid;
            padding: 0 10px;
          }
          .sig-box {
            text-align: center;
            font-size: 11px;
            font-weight: 700;
            color: #1e293b;
          }
          .sig-line {
            margin-top: 28px;
            font-size: 10px;
            color: #64748b;
            font-weight: normal;
          }
          .btn-print-bar {
            background-color: #f1f5f9;
            padding: 8px 12px;
            border-radius: 6px;
            margin-bottom: 12px;
            display: flex;
            justify-content: flex-end;
            gap: 10px;
          }
          .btn-print {
            background-color: #dc2626;
            color: #ffffff;
            border: none;
            padding: 6px 16px;
            font-size: 13px;
            font-weight: 800;
            border-radius: 4px;
            cursor: pointer;
          }
          @media print {
            .btn-print-bar {
              display: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="btn-print-bar">
          <button class="btn-print" onclick="window.print()">🖨️ PDF சேமிக்க / அச்சிட (Print to PDF)</button>
        </div>

        <div class="title-section">
          <h1>அரசு தலைமை மருத்துவமனை, விருத்தாசலம்</h1>
          <h2>உணவுப் பொருட்கள் வரவு பதிவேடு (DIET ITEMS RECEIVED REGISTER)</h2>
          <div class="meta-info">
            <span>📅 தேதி (Date): <strong>${formatDisplayDate(selectedDate)}</strong></span>
            <span>🏷️ பிரிவு: <strong>${filterDesc}</strong></span>
            <span>✍️ பெற்றுக்கொண்டவர் (Received By): <strong>${receivedBy}</strong></span>
          </div>
        </div>

        ${tablesHtml}

        <table class="grand-total-table">
          <tr>
            <td style="text-align: right; width: 50%;">மொத்த கூட்டுத்தொகை (GRAND TOTAL - ALL CONTRACTORS):</td>
            <td style="text-align: right; width: 15%; color: #93c5fd;">வரவு: ${grandSupplied.toFixed(2)}</td>
            <td style="text-align: right; width: 15%; color: #86efac;">நிகர அளவு: ${grandNet.toFixed(2)}</td>
            <td style="text-align: right; width: 20%; color: #fde047; font-size: 14px;">ரூ. ₹${grandAmount.toFixed(2)}</td>
          </tr>
        </table>

        <div class="signature-section">
          <div class="sig-box">
            பெற்றுக்கொண்ட சமையலர்<br>(Received By / Cook)
            <div class="sig-line">(ஒப்பம் / நாள்)</div>
          </div>
          <div class="sig-box">
            செவிலியர் கண்காணிப்பாளர்<br>(Staff Nurse)
            <div class="sig-line">(ஒப்பம் / நாள்)</div>
          </div>
          <div class="sig-box">
            உணவு அதிகாரி<br>(Diet Officer)
            <div class="sig-line">(ஒப்பம் / நாள்)</div>
          </div>
          <div class="sig-box">
            அலுவலக கண்காணிப்பாளர்<br>(Office Supdt - OS)
            <div class="sig-line">(ஒப்பம் / நாள்)</div>
          </div>
          <div class="sig-box">
            மருத்துவமனை கண்காணிப்பாளர்<br>(Superintendent)
            <div class="sig-line">(ஒப்பம் / நாள்)</div>
          </div>
        </div>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(fullHtml);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 450);
  };

  // --- EXCEL EXPORT (.xlsx) ---
  // --- EXCEL EXPORT (.xlsx) — Contractor-Grouped ──────────────────────────────
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const headers = ['S.No', 'Item Name (Tamil)', 'Item Name (English)', 'Unit', 'Required Qty', 'Supplied / Received Qty', 'Wastage Qty', 'Net Accepted Qty', 'Approved Rate (₹)', 'Total Amount (₹)', 'Remarks'];

    const wsData = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM'],
      ['DIET ITEMS RECEIVED REGISTER — உணவுப் பொருட்கள் வரவு பதிவேடு'],
      [`Date: ${formatDisplayDate(selectedDate)}`, `Received By: ${receivedBy}`],
      [],
      headers
    ];

    let grandSupplied = 0, grandNet = 0, grandAmount = 0;

    contractorGroups.forEach(grp => {
      // Contractor header row
      wsData.push([`--- Contractor: ${grp.contractorName} ---`]);
      let grpSupplied = 0, grpNet = 0, grpAmount = 0;

      grp.items.forEach((it, idx) => {
        grpSupplied += parseFloat(it.suppliedQty) || 0;
        grpNet      += parseFloat(it.netAcceptedQty) || 0;
        grpAmount   += parseFloat(it.totalAmount) || 0;
        wsData.push([
          idx + 1,
          it.itemName || '',
          it.itemNameEn || '',
          it.unit,
          it.requiredQty || 0,
          it.suppliedQty || 0,
          it.wastageQty || 0,
          it.netAcceptedQty || 0,
          it.approvedRate || 0,
          it.totalAmount || 0,
          it.remarks || ''
        ]);
      });

      // Contractor sub-total
      wsData.push(['', `Sub-Total (${grp.contractorName})`, '', '', '', grpSupplied.toFixed(2), '', grpNet.toFixed(2), '', grpAmount.toFixed(2), '']);
      wsData.push([]);
      grandSupplied += grpSupplied;
      grandNet      += grpNet;
      grandAmount   += grpAmount;
    });

    // Grand total
    wsData.push(['', 'GRAND TOTAL (All Contractors)', '', '', '', grandSupplied.toFixed(2), '', grandNet.toFixed(2), '', grandAmount.toFixed(2), `Status: ${isLocked ? 'LOCKED' : 'OPEN'}`]);

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'Received_Diet_Items');
    XLSX.writeFile(wb, `Diet_Items_Received_${selectedDate}.xlsx`);
  };

  // --- JSON EXPORT ---
  const handleExportJson = () => {
    const backupObj = {
      module: 'diet_items_received',
      hospital: 'Government Hospital, Virudhachalam',
      date: selectedDate,
      receivedBy: receivedBy,
      isLocked: isLocked,
      timestamp: new Date().toISOString(),
      summary: summaryMetrics,
      items: filteredItems
    };

    const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diet_items_received_${selectedDate}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  // --- SQL DUMP EXPORT ---
  const handleExportSql = () => {
    let sql = `-- ================================================================\n`;
    sql += `-- Government Hospital, Virudhachalam - Diet Items Received Register\n`;
    sql += `-- Date: ${selectedDate}\n`;
    sql += `-- Total Diet Patients: ${dietCounts.diet} | Total Eggs: ${dietCounts.egg}\n`;
    sql += `-- Generated: ${new Date().toISOString()}\n`;
    sql += `-- ================================================================\n\n`;

    // 1. Header Summary Record Table
    sql += `CREATE TABLE IF NOT EXISTS diet_received_records (\n`;
    sql += `    received_date VARCHAR(30) PRIMARY KEY,\n`;
    sql += `    data_json TEXT,\n`;
    sql += `    total_amount NUMERIC(12, 2) DEFAULT 0.00,\n`;
    sql += `    total_items INTEGER DEFAULT 0,\n`;
    sql += `    is_locked BOOLEAN DEFAULT FALSE,\n`;
    sql += `    received_by VARCHAR(150),\n`;
    sql += `    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n`;
    sql += `);\n\n`;

    // 2. Relational Line Items Table
    sql += `CREATE TABLE IF NOT EXISTS diet_received_items (\n`;
    sql += `    id SERIAL PRIMARY KEY,\n`;
    sql += `    received_date VARCHAR(30),\n`;
    sql += `    serial_no INT,\n`;
    sql += `    item_id INT,\n`;
    sql += `    item_name VARCHAR(150),\n`;
    sql += `    item_name_en VARCHAR(150),\n`;
    sql += `    contractor_id INT,\n`;
    sql += `    contractor_name VARCHAR(150),\n`;
    sql += `    unit VARCHAR(30),\n`;
    sql += `    required_qty NUMERIC(12, 3) DEFAULT 0.000,\n`;
    sql += `    supplied_qty NUMERIC(12, 3) DEFAULT 0.000,\n`;
    sql += `    wastage_qty NUMERIC(12, 3) DEFAULT 0.000,\n`;
    sql += `    net_accepted_qty NUMERIC(12, 3) DEFAULT 0.000,\n`;
    sql += `    approved_rate NUMERIC(10, 2) DEFAULT 0.00,\n`;
    sql += `    total_amount NUMERIC(12, 2) DEFAULT 0.00,\n`;
    sql += `    remarks TEXT,\n`;
    sql += `    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n`;
    sql += `);\n\n`;

    const exportList = itemsData.length > 0 ? itemsData : filteredItems;
    const totalAmt = exportList.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const escapedJson = JSON.stringify(exportList).replace(/'/g, "''");
    const escapedBy = (receivedBy || 'Staff Nurse / Diet In-Charge').replace(/'/g, "''");

    // Insert Header Summary Record
    sql += `INSERT INTO diet_received_records (received_date, data_json, total_amount, total_items, is_locked, received_by, updated_at) VALUES ('${selectedDate}', '${escapedJson}', ${totalAmt.toFixed(2)}, ${exportList.length}, ${isLocked}, '${escapedBy}', CURRENT_TIMESTAMP) ON CONFLICT (received_date) DO UPDATE SET data_json = EXCLUDED.data_json, total_amount = EXCLUDED.total_amount, total_items = EXCLUDED.total_items, is_locked = EXCLUDED.is_locked, received_by = EXCLUDED.received_by, updated_at = CURRENT_TIMESTAMP;\n\n`;

    // Clear previous entries for this date if any before relational insert
    sql += `DELETE FROM diet_received_items WHERE received_date = '${selectedDate}';\n`;

    // Insert Individual Line Items
    exportList.forEach((it, idx) => {
      const sNo = it.serialNo || (idx + 1);
      const itemId = it.itemId || sNo;
      const iName = (it.itemName || '').replace(/'/g, "''");
      const iNameEn = (it.itemNameEn || '').replace(/'/g, "''");
      const cid = it.contractorId || 1;
      const cName = (it.contractorName || (cid === 1 ? 'Srinivasan B' : 'Jamunali JM')).replace(/'/g, "''");
      const unit = (it.unit || 'Kg').replace(/'/g, "''");
      const reqQty = parseFloat(it.requiredQty || 0).toFixed(3);
      const supQty = (it.suppliedQty !== '' && it.suppliedQty !== undefined ? parseFloat(it.suppliedQty) : 0).toFixed(3);
      const wstQty = parseFloat(it.wastageQty || 0).toFixed(3);
      const netQty = parseFloat(it.netAcceptedQty || 0).toFixed(3);
      const rate = parseFloat(it.approvedRate || 0).toFixed(2);
      const amt = parseFloat(it.totalAmount || 0).toFixed(2);
      const rem = (it.remarks || '').replace(/'/g, "''");

      sql += `INSERT INTO diet_received_items (received_date, serial_no, item_id, item_name, item_name_en, contractor_id, contractor_name, unit, required_qty, supplied_qty, wastage_qty, net_accepted_qty, approved_rate, total_amount, remarks, updated_at) VALUES ('${selectedDate}', ${sNo}, ${itemId}, '${iName}', '${iNameEn}', ${cid}, '${cName}', '${unit}', ${reqQty}, ${supQty}, ${wstQty}, ${netQty}, ${rate}, ${amt}, '${rem}', CURRENT_TIMESTAMP);\n`;
    });

    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diet_received_${selectedDate}.sql`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div style={{ minHeight: isEmbedded ? 'auto' : '100vh', backgroundColor: '#f8fafc', color: '#0f172a', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Top Header */}
      <header style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '0.85rem 1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', position: isEmbedded ? 'static' : 'sticky', top: 0, zIndex: 30, borderRadius: isEmbedded ? '8px 8px 0 0' : 0 }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          
          {/* Title & Back Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              onClick={() => {
                if (isEmbedded && onBackToManual) {
                  onBackToManual();
                } else {
                  navigate('/departments');
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#f1f5f9',
                color: '#475569',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
              title={isEmbedded ? "Return to Manual Diet Entry" : "Return to Departments"}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>

            <button
              onClick={() => {
                if (isEmbedded && onBackToManual) {
                  onBackToManual();
                } else {
                  navigate('/diet');
                }
              }}
              title="Hospital Diet (DIET SUPPLIED / INDENT) பகுதிக்குச் செல்லவும்"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: '#f3e8ff',
                color: '#6b21a8',
                border: '1.5px solid #c084fc',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 1px 3px rgba(107, 33, 168, 0.15)'
              }}
            >
              <UtensilsCrossed size={16} color="#6b21a8" />
              <span>Hospital Diet (DIET SUPPLIED)</span>
            </button>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ backgroundColor: '#059669', color: '#ffffff', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.04em' }}>
                  DIET SECTION
                </span>
                <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                  DIET ITEMS RECEIVED REGISTER
                </h1>
                {isLocked ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>
                    <Lock size={12} />
                    <span>LOCKED</span>
                  </span>
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>
                    <Unlock size={12} />
                    <span>UNLOCKED (EDITABLE)</span>
                  </span>
                )}
              </div>
              <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                உணவுப் பொருட்கள் பெறப்பட்ட பதிவேடு & ஒப்பந்ததாரர் வழங்கிய அளவுகள் சரிபார்ப்பு
              </p>
            </div>
          </div>

          {/* Date Picker & Receiving In-Charge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              <Calendar size={16} color="#059669" />
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>Date:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={{
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              <ShieldCheck size={16} color="#2563eb" />
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>Staff Nurse / Officer:</label>
              <input
                type="text"
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                placeholder="Enter staff nurse / in-charge"
                style={{
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  outline: 'none',
                  minWidth: '160px'
                }}
              />
            </div>

            {/* DEDICATED SEPARATE BEAUTIFUL BOX FOR SAVE & LOCK/UNLOCK (பட்டன் தனியாக பாக்ஸ்) */}
            <div
              style={{
                backgroundColor: isLocked ? '#fff1f2' : '#ffffff',
                border: isLocked ? '2px solid #ef4444' : '2px solid #10b981',
                borderRadius: '10px',
                padding: '0.35rem 0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: isLocked
                  ? '0 3px 10px rgba(239, 68, 68, 0.18)'
                  : '0 3px 10px rgba(16, 185, 129, 0.15)',
                transition: 'all 0.25s ease'
              }}
            >
              {/* Status Tag inside Box */}
              <div style={{ display: 'flex', flexDirection: 'column', paddingRight: '0.5rem', borderRight: isLocked ? '1.5px solid #fecdd3' : '1.5px solid #d1fae5' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: isLocked ? '#991b1b' : '#065f46' }}>
                  {isLocked ? '🔒 நிலை: பூட்டப்பட்டுள்ளது' : '🔓 நிலை: திறந்துள்ளது'}
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 900, color: isLocked ? '#dc2626' : '#059669' }}>
                  {isLocked ? 'LOCKED' : 'EDITABLE'}
                </span>
              </div>

              {/* Action Lock / Unlock / Save Buttons */}
              {isLocked ? (
                <button
                  onClick={handleUnlock}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: '2px solid #991b1b',
                    borderRadius: '6px',
                    padding: '0.45rem 1.05rem',
                    fontSize: '0.86rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                    boxShadow: '0 3px 8px rgba(220, 38, 38, 0.35)'
                  }}
                  title="பூட்டப்பட்டுள்ளது! rajaji.gh@gmail.com OTP மூலம் அன்லாக் செய்ய அழுத்தவும்"
                >
                  <Unlock size={15} strokeWidth={2.5} />
                  <span>UNLOCK</span>
                </button>
              ) : (
                <button
                  onClick={handleSaveAndLock}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    border: '1.5px solid #15803d',
                    borderRadius: '6px',
                    padding: '0.45rem 1.05rem',
                    fontSize: '0.86rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(22, 163, 74, 0.3)'
                  }}
                  title="வரவு விவரங்களைச் சேமித்துப் பூட்டவும்"
                >
                  <Save size={15} />
                  <span>SAVE & LOCK</span>
                </button>
              )}
            </div>

            {/* Sent to Gmail to Contractor (Box 2 in image) */}
            <button
              onClick={handleSendReceivedEmails}
              disabled={isSendingEmail}
              title="Send Received Food Items Register via Gmail to Contractor 1, Contractor 2, and GH Administration"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '0.5rem 0.95rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: isSendingEmail ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)'
              }}
            >
              <Mail size={16} />
              <span>{isSendingEmail ? 'Sending...' : 'Sent to Gmail to Contractor'}</span>
            </button>

            {/* Logout Button (Box 1 in image) */}
            <button
              onClick={handleLogout}
              title="Logout from Diet Section"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#f1f5f9',
                color: '#b91c1c',
                border: '1.5px solid #fca5a5',
                borderRadius: '6px',
                padding: '0.48rem 0.9rem',
                fontSize: '0.85rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <LogOut size={16} color="#dc2626" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.25rem 1.5rem' }}>
        
        {/* Alert Notifications */}
        {saveSuccessMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#16a34a', fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>
            <CheckCircle2 size={18} />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {emailSuccessMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', color: '#1d4ed8', fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>
            <CheckCircle2 size={18} />
            <span>{emailSuccessMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Prominent High-Visibility Diet & Egg Count Banner (பெரிய எழுத்தில் உணவு & முட்டை எண்ணிக்கை) */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          backgroundColor: '#f8fafc',
          border: '2px solid #0284c7',
          borderRadius: '12px',
          padding: '1rem 1.5rem',
          marginBottom: '1.25rem',
          boxShadow: '0 4px 12px rgba(2, 132, 199, 0.12)'
        }}>
          {/* Total Diet Patients in Very Large Bold Font */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '10px', backgroundColor: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem' }}>
              🍽️
            </div>
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                மொத்த உணவு உண்ணும் நோயாளிகள் எண்ணிக்கை (TOTAL DIET PATIENTS)
              </div>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#0284c7', lineHeight: 1.1, letterSpacing: '-0.5px' }}>
                {dietCounts.diet} <span style={{ fontSize: '1.2rem', fontWeight: 700, color: '#075985' }}>நபர்கள் (Patients)</span>
              </div>
            </div>
          </div>

          {/* Total Eggs in Very Large Bold Font */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderLeft: '2.5px dashed #bae6fd', paddingLeft: '1.75rem' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '10px', backgroundColor: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem' }}>
              🥚
            </div>
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                மொத்த முட்டை தேவை எண்ணிக்கை (TOTAL EGGS REQUIRED)
              </div>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#b45309', lineHeight: 1.1, letterSpacing: '-0.5px' }}>
                {dietCounts.egg} <span style={{ fontSize: '1.2rem', fontWeight: 700, color: '#92400e' }}>எண்ணிக்கை (Nos)</span>
              </div>
            </div>
          </div>

          {/* Sync Action Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={() => handleSyncWithDietRequirement(true)}
              disabled={isLocked}
              title="உணவுத் தேவைப் பதிவேட்டில் (Contractor Diet Requirement Sheet) உள்ள அசல் பொருட்கள் மற்றும் அளவுகளை அப்படியே இந்தத் திரையில் கொண்டுவரவும்"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: isLocked ? '#f1f5f9' : '#0284c7',
                color: isLocked ? '#94a3b8' : '#ffffff',
                border: isLocked ? '1px solid #cbd5e1' : 'none',
                borderRadius: '8px',
                padding: '0.65rem 1.15rem',
                fontSize: '0.9rem',
                fontWeight: 800,
                cursor: isLocked ? 'not-allowed' : 'pointer',
                boxShadow: isLocked ? 'none' : '0 2px 6px rgba(2, 132, 199, 0.25)',
                transition: 'all 0.15s ease'
              }}
            >
              <span>🔄 Sync with Diet Requirement</span>
            </button>
          </div>
        </div>

        {/* Contractor Tabs & Search Toolbar (Summary Cards completely removed per user request) */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          
          {/* Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setSelectedContractorTab('ALL')}
              style={{
                backgroundColor: selectedContractorTab === 'ALL' ? '#0f172a' : '#f1f5f9',
                color: selectedContractorTab === 'ALL' ? '#ffffff' : '#475569',
                border: 'none',
                borderRadius: '6px',
                padding: '0.45rem 0.9rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              All Items ({itemsData.length})
            </button>

            {availableContractorTabs.map((c) => {
              const count = getContractorItemCount(c.code);
              const isSelected = selectedContractorTab === String(c.code);
              const tabColor = c.code === 1 ? '#1d4ed8' : (c.code === 2 ? '#059669' : '#7c3aed');
              return (
                <button
                  key={c.code}
                  onClick={() => setSelectedContractorTab(String(c.code))}
                  style={{
                    backgroundColor: isSelected ? tabColor : '#f8fafc',
                    color: isSelected ? '#ffffff' : '#334155',
                    border: isSelected ? '1px solid transparent' : '1px solid #cbd5e1',
                    borderRadius: '6px',
                    padding: '0.45rem 0.95rem',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease',
                    boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.15)' : 'none'
                  }}
                >
                  <span>Contractor {c.code} ({count})</span>
                  <span style={{ fontSize: '0.8rem', opacity: 0.95, fontWeight: 700 }}>
                    - {c.displayName || (c.name ? c.name.split(' ')[0] : `Contractor ${c.code}`)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search box & Export Tools */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search food item..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: '0.4rem 0.8rem 0.4rem 2rem',
                  fontSize: '0.85rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  outline: 'none',
                  width: '180px'
                }}
              />
            </div>

            {/* Print A4 (Box 5 in image) */}
            <button
              onClick={() => window.print()}
              title="Print Official A4 Delivery / Received Slip"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <Printer size={16} color="#059669" />
              <span>Print A4</span>
            </button>

            {/* PDF (Box 6 in image) */}
            <button
              onClick={handlePrintPdf}
              title="Download Official PDF Document"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#dc2626',
                border: '1px solid #fca5a5',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Download size={16} color="#dc2626" />
              <span>PDF</span>
            </button>

            <button
              onClick={handleExportExcel}
              title="Download Excel Spreadsheet (.xlsx)"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <FileSpreadsheet size={16} color="#16a34a" />
              <span>Excel</span>
            </button>

            <button
              onClick={handleExportJson}
              title="Export JSON Archive"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.75rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <FileText size={16} color="#2563eb" />
              <span>JSON</span>
            </button>

            <button
              onClick={handleExportSql}
              title="Export SQL Database Dump"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.75rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <Database size={16} color="#9333ea" />
              <span>SQL</span>
            </button>

            {/* Auto-fill Helper Buttons */}
            {!isLocked && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginLeft: '0.25rem' }}>
                <button
                  type="button"
                  onClick={handleAutoFillAllSupplied}
                  title="தேவை அளவு முழுவதையும் வரப்பெற்ற அளவாக (Supplied Qty) தானாக நிரப்பவும்"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#ecfdf5',
                    color: '#065f46',
                    border: '1.5px solid #34d399',
                    borderRadius: '6px',
                    padding: '0.45rem 0.85rem',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 1px 3px rgba(5,150,105,0.15)'
                  }}
                >
                  <span>⚡ Auto-fill All as Received</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAllSupplied}
                  title="வரப்பெற்ற அளவை அழித்து புதிய அளவுகளை உள்ளிடவும்"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#fff1f2',
                    color: '#9f1239',
                    border: '1.5px solid #fecdd3',
                    borderRadius: '6px',
                    padding: '0.45rem 0.75rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <span>🔄 Clear Qty</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Received Items Table */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw size={24} className="spin" style={{ marginBottom: '0.5rem' }} />
              <div>Loading diet items received register...</div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <PackageCheck size={32} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
              <div>No food items found matching the selected filter.</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center', width: '45px' }}>S.No</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Food Item Name (பொருள் பெயர்)</th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center' }}>
                      Contractor<br />
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#e2e8f0', color: '#475569', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center', width: '60px' }}>
                      Unit<br />
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#e2e8f0', color: '#475569', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#e2e8f0' }}>
                      Required Qty<br />
                      <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>தேவை அளவு </span>
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#cbd5e1', color: '#1e293b', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center', backgroundColor: '#eff6ff', color: '#1d4ed8', borderLeft: '2px solid #3b82f6', borderRight: '2px solid #3b82f6' }}>
                      Supplied / Received Qty *<br />
                      <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>வரப்பெற்ற அளவு </span>
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#2563eb', color: '#ffffff', padding: '1px 6px', borderRadius: '3px', fontWeight: 800 }}>⌨ entry</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center', backgroundColor: '#fef2f2', color: '#b91c1c' }}>
                      Wastage Qty<br />
                      <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>கழிவு அளவு </span>
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#fee2e2', color: '#991b1b', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto (0)</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#ecfdf5', color: '#047857' }}>
                      Net Accepted Qty<br />
                      <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>ஏற்கப்பட்ட அளவு </span>
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#d1fae5', color: '#065f46', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto Calc</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#fefce8', color: '#a16207' }}>
                      Approved Rate ₹<br />
                      <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>ஒப்பந்த விலை ₹ </span>
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#fef08a', color: '#854d0e', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto Rate</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#f0fdf4', color: '#15803d' }}>
                      Total Amount ₹<br />
                      <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>மொத்த தொகை ₹ </span>
                      <span style={{ fontSize: '0.68rem', backgroundColor: '#bbf7d0', color: '#14532d', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>⚡ Auto Calc</span>
                    </th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center' }}>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, index) => {
                    const contractor = contractors.find(c => c.code === item.contractorId);
                    return (
                      <tr
                        key={item.itemId}
                        style={{
                          borderBottom: '1px solid #e2e8f0',
                          backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8fafc'
                        }}
                      >
                        {/* S.No */}
                        <td style={{ padding: '0.65rem 0.6rem', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                          {index + 1}
                        </td>

                        {/* Item Name */}
                        <td style={{ padding: '0.65rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.itemName}</div>
                          {item.itemNameEn && (
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.itemNameEn}</div>
                          )}
                          {item.isChilliGrinding && (
                            <span style={{ display: 'inline-block', backgroundColor: '#fee2e2', color: '#b91c1c', padding: '1px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700, marginTop: '2px' }}>
                              🌶️ அறவை ஜாமான்
                            </span>
                          )}
                        </td>

                        {/* Contractor (Auto-filled) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-block',
                            backgroundColor: item.contractorId === 1 ? '#eff6ff' : (item.contractorId === 2 ? '#f0fdf4' : '#faf5ff'),
                            color: item.contractorId === 1 ? '#1d4ed8' : (item.contractorId === 2 ? '#047857' : '#7e22ce'),
                            padding: '0.2rem 0.55rem',
                            borderRadius: '4px',
                            fontWeight: 800,
                            fontSize: '0.8rem',
                            border: item.contractorId === 1 ? '1px solid #bfdbfe' : (item.contractorId === 2 ? '1px solid #bbf7d0' : '1px solid #e9d5ff')
                          }}>
                            {`C-${item.contractorId}`}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '2px', fontWeight: 700 }}>
                            {contractor ? contractor.displayName : (item.contractorName ? item.contractorName.split(' ')[0] : (item.contractorId === 1 ? 'Srinivasan' : 'Jamunali'))}
                          </div>
                        </td>

                        {/* Unit (Auto-filled) */}
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 700, color: '#475569' }}>
                          <span style={{ backgroundColor: '#f8fafc', padding: '2px 6px', borderRadius: '4px', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
                            {item.unit}
                          </span>
                        </td>

                        {/* Required Qty (Auto calculated from patient diet) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 700, color: '#334155', backgroundColor: '#f8fafc' }}>
                          {item.requiredQty > 0 ? Number(item.requiredQty).toFixed(2) : '—'}
                        </td>

                        {/* Supplied / Received Qty * (USER ENTRY ONLY - Blue border) */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'center', backgroundColor: '#eff6ff', borderLeft: '2px solid #bfdbfe', borderRight: '2px solid #bfdbfe' }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={isLocked}
                            placeholder="0.00"
                            value={item.suppliedQty !== undefined ? item.suppliedQty : ''}
                            onChange={(e) => handleItemValueChange(item.itemId, 'suppliedQty', e.target.value)}
                            style={{
                              width: '95px',
                              padding: '0.4rem 0.5rem',
                              textAlign: 'right',
                              borderRadius: '6px',
                              border: isLocked ? '1px solid #cbd5e1' : '2px solid #2563eb',
                              backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                              color: isLocked ? '#64748b' : '#1e3a8a',
                              fontWeight: 800,
                              fontSize: '0.92rem',
                              outline: 'none',
                              boxShadow: isLocked ? 'none' : '0 1px 4px rgba(37,99,235,0.2)'
                            }}
                          />
                        </td>

                        {/* Wastage Qty (Auto from Manual Diet Entry - Auto / Read-only) */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'center', backgroundColor: '#fef2f2' }}>
                          <span style={{
                            display: 'inline-block',
                            minWidth: '65px',
                            padding: '0.35rem 0.5rem',
                            textAlign: 'right',
                            borderRadius: '6px',
                            backgroundColor: '#fee2e2',
                            color: '#991b1b',
                            fontWeight: 700,
                            fontSize: '0.86rem',
                            border: '1px solid #fca5a5',
                            boxSizing: 'border-box'
                          }}>
                            {Number(item.wastageQty || 0).toFixed(2)}
                          </span>
                        </td>

                        {/* Net Accepted Qty (Auto calculated: Supplied - Wastage) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 800, color: '#047857', backgroundColor: '#ecfdf5' }}>
                          {item.suppliedQty !== '' && item.suppliedQty !== undefined
                            ? Number(item.netAcceptedQty || 0).toFixed(2)
                            : <span style={{ color: '#94a3b8' }}>—</span>}
                        </td>

                        {/* Approved Rate ₹ (Auto-filled tender rate - Read-only badge) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', backgroundColor: '#fefce8' }}>
                          <span style={{
                            display: 'inline-block',
                            backgroundColor: '#fef08a',
                            color: '#713f12',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '4px',
                            fontWeight: 800,
                            fontSize: '0.86rem',
                            border: '1px solid #fde047'
                          }}>
                            ₹ {Number(item.approvedRate || 0).toFixed(2)}
                          </span>
                        </td>

                        {/* Total Amount ₹ (Auto calculated: Net Accepted * Approved Rate) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 800, color: '#15803d', backgroundColor: '#f0fdf4' }}>
                          {item.suppliedQty !== '' && item.suppliedQty !== undefined && item.totalAmount > 0 ? (
                            `₹ ${Number(item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          ) : (
                            <span style={{ color: '#94a3b8' }}>₹ 0.00</span>
                          )}
                        </td>

                        {/* Remarks */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'center' }}>
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Optional note"
                            value={item.remarks || ''}
                            onChange={(e) => handleItemValueChange(item.itemId, 'remarks', e.target.value)}
                            style={{
                              width: '120px',
                              padding: '0.35rem 0.5rem',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                              color: '#0f172a',
                              fontSize: '0.8rem',
                              outline: 'none'
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Footer Totals */}
                <tfoot>
                  <tr style={{ backgroundColor: '#0f172a', color: '#ffffff', fontWeight: 800 }}>
                    <td colSpan={4} style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                      TOTAL SUMMARY:
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#94a3b8' }}>
                      {filteredItems.reduce((s, i) => s + (i.requiredQty || 0), 0).toFixed(2)}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'center', color: '#60a5fa' }}>
                      {summaryMetrics.totalSupplied}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'center', color: '#f87171' }}>
                      {summaryMetrics.totalWastage}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#4ade80' }}>
                      {summaryMetrics.totalNetAccepted}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#facc15' }}>
                      —
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#4ade80', fontSize: '1rem' }}>
                      ₹ {summaryMetrics.totalAmount}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', textAlign: 'center', fontSize: '0.75rem', color: '#94a3b8' }}>
                      {isLocked ? '🔒 LOCKED' : '🔓 OPEN'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Footer Note */}
        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
          Government Hospital, Virudhachalam • Diet Items Received Register • Verified by Staff Nurse & Diet Section
        </div>
      </main>

      {/* OTP UNLOCK MODAL for rajaji.gh@gmail.com */}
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
                  பாதுகாப்பு அனுமதி சரிபார்ப்பு (Unlock Register)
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
                பூட்டப்பட்ட உணவுப் பொருட்கள் வரவு பதிவேட்டை மாற்ற (Unlock செய்ய) <strong>rajaji.gh@gmail.com</strong> மின்னஞ்சலுக்கு அனுப்பப்பட்ட 6-இலக்க பாதுகாப்பு OTP குறியீட்டை உள்ளிடவும்.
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
                  <CheckCircle2 size={16} color="#059669" />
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
                    {otpVerifying ? 'Verifying...' : 'Verify & Unlock Register'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
