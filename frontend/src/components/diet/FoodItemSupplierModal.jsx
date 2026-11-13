import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { X, Plus, Trash2, RotateCcw, Check, Building2, Utensils, Printer, Save, Lock, Unlock, Mail, KeyRound, AlertCircle, RefreshCw, FileSpreadsheet, Package, Calendar, Clock, ShieldAlert, ShieldCheck, FileText } from 'lucide-react';
import {
  DEFAULT_CONTRACTORS,
  getStoredContractors,
  saveStoredContractors,
  getStoredDietItems,
  saveStoredDietItems,
  DIET_ITEM_MASTER,
  MASTER_APPROVED_RATES,
  FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP
} from '../../utils/activePatientsHelper';
import {
  CHILLI_SET_MASTER_ITEM,
  CHILLI_GRINDING_ITEMS,
  TOTAL_SET_WEIGHT_KG
} from '../../utils/chilliGrindingHelper';
import ChilliGrindingBreakdownModal from './ChilliGrindingBreakdownModal';
import {
  PORIYAL_PER_PERSON_QTY,
  SRINIVASAN_VEGETABLES,
  JAMUNALI_VEGETABLES,
  ALL_PORIYAL_VEGETABLES,
  TAMIL_DAY_NAMES,
  ENGLISH_DAY_NAMES,
  getPoriyalConfigForDate,
  getStoredPoriyalSelection,
  saveStoredPoriyalSelection
} from '../../utils/poriyalVegetableHelper';

export const PORIYAL_VEGETABLE_RATES = {
  'உருளைக்கிழங்கு': 25,
  'Potato': 25,
  'அவரைக்காய்': 30,
  'Broad Beans': 30,
  'முருங்கைக்காய்': 25,
  'Drumstick': 25,
  'பீட்ரூட்': 30,
  'Beetroot': 30,
  'சௌசௌ': 25,
  'Chow Chow': 25,
  'புடலங்காய்': 23,
  'Snake Gourd': 23,
  'கத்திரிக்காய்': 23,
  'Brinjal': 23,
  'வெண்டைக்காய்': 24,
  'Ladies Finger': 24,
  'முள்ளங்கி': 22,
  'Radish': 22,
  'கொத்தவரங்காய்': 19,
  'Cluster Beans': 19
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Official Verified Master Contractor Configuration
export const VERIFIED_CONTRACTORS = [
  { code: 1, name: 'Srinivasan B', shortName: 'Contractor 1', category: 'Eggs & Bananas' },
  { code: 2, name: 'Jamunali JM', shortName: 'Contractor 2', category: 'Vegetables & Greens' },
  { code: 3, name: 'Provisions Supplier', shortName: 'Contractor 3', category: 'Provisions & Groceries' },
  { code: 4, name: 'Contractor 4', shortName: 'Contractor 4', category: 'Special / Unassigned' },
  { code: 5, name: 'Contractor 5', shortName: 'Contractor 5', category: 'Special / Unassigned' }
];

// Official Verified Master Food Item Configuration with locked states & supplier assignments
export const getVerifiedDietItems = () => {
  const verifiedList = DIET_ITEM_MASTER.map(item => {
    let cid = item.contractorId;
    let cname = '';
    if (cid === 1) cname = 'Srinivasan B';
    else if (cid === 2) cname = 'Jamunali JM';
    else if (cid === 3) cname = 'Provisions Supplier';
    else cname = `Contractor ${cid}`;

    return {
      ...item,
      contractorName: cname,
      isLocked: true
    };
  });

  const hasChilli = verifiedList.some(i => i.itemName === 'மிளகாய் அறவை' || i.unit === 'Set');
  if (!hasChilli) {
    verifiedList.push({
      ...CHILLI_SET_MASTER_ITEM,
      contractorId: 3,
      contractorName: 'Provisions Supplier',
      isLocked: true
    });
  }
  return verifiedList;
};

export default function FoodItemSupplierModal({
  isOpen,
  onClose,
  initialTab = 'assignment', // 'assignment' | 'contractors'
  onAssignmentsUpdated,
  onOpenContractorSheet
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  
  // Contractors state with auto-heal for Srinivasan B, Jamunali JM & Provisions Supplier
  const [contractors, setContractors] = useState(() => {
    const stored = getStoredContractors();
    let needsHeal = false;
    const healed = stored.map(c => {
      if (c.code === 1 && (!c.name || !c.name.trim() || c.name === 'Contractor 1')) {
        needsHeal = true;
        return { ...c, name: 'Srinivasan B', shortName: 'Contractor 1', category: 'Eggs & Bananas' };
      }
      if (c.code === 2 && (!c.name || !c.name.trim() || c.name === 'Contractor 2')) {
        needsHeal = true;
        return { ...c, name: 'Jamunali JM', shortName: 'Contractor 2', category: 'Vegetables & Greens' };
      }
      if (c.code === 3 && (!c.name || !c.name.trim())) {
        needsHeal = true;
        return { ...c, name: 'Provisions Supplier', shortName: 'Contractor 3', category: 'Provisions & Groceries' };
      }
      return c;
    });
    if (needsHeal) {
      saveStoredContractors(healed);
    }
    return healed;
  });

  // Food items state with auto-heal & locked enforcement
  const [items, setItems] = useState(() => {
    const stored = getStoredDietItems();
    let needsHeal = false;
    const healed = stored.map(item => {
      const idNum = Number(item.itemId);
      const assigned = FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP[idNum];
      let cid = Number(item.contractorId) || assigned?.contractorId || 1;
      let cname = item.contractorName;
      const isChilliSet = item.itemName === 'மிளகாய் அறவை' || item.unit === 'Set' || idNum === 999;
      if (!isChilliSet && assigned && (cid === 3 || String(cname || '').toLowerCase().includes('provisions'))) {
        needsHeal = true;
        cid = assigned.contractorId;
        cname = assigned.contractorName;
      } else if (!cname || cname.trim() === '' || cname.includes('Contractor 3: Contractor 3')) {
        needsHeal = true;
        if (cid === 1) cname = 'Srinivasan B';
        else if (cid === 2) cname = 'Jamunali JM';
        else if (cid === 3 && isChilliSet) cname = 'Provisions Supplier';
        else cname = assigned?.contractorName || `Contractor ${cid}`;
      }
      return {
        ...item,
        contractorId: cid,
        contractorName: cname,
        effectiveQuarter: item.effectiveQuarter || assigned?.effectiveQuarter || 'Q3 (Oct–Dec 2026)',
        effectiveDate: item.effectiveDate || assigned?.effectiveDate || '01/10/2026',
        isLocked: item.isLocked !== undefined ? item.isLocked : true
      };
    });

    const hasChilli = healed.some(i => i.itemName === 'மிளகாய் அறவை' || i.unit === 'Set');
    if (!hasChilli) {
      needsHeal = true;
      healed.push({
        ...CHILLI_SET_MASTER_ITEM,
        contractorId: 3,
        contractorName: 'Provisions Supplier',
        isLocked: true
      });
    }

    // Auto-populate approved rates for all food items from MASTER_APPROVED_RATES if 0
    healed.forEach(it => {
      if (!it.approvedRate || parseFloat(it.approvedRate) === 0) {
        const defRate = MASTER_APPROVED_RATES[it.itemName] || MASTER_APPROVED_RATES[it.itemNameEn] || PORIYAL_VEGETABLE_RATES[it.itemName] || PORIYAL_VEGETABLE_RATES[it.itemNameEn] || 25.0;
        if (defRate > 0) {
          needsHeal = true;
          it.approvedRate = defRate;
          it.rate = defRate;
        }
      }
    });

    const hasPoriyal = healed.some(i => i.itemName === 'காய்கறி' || i.itemName === 'பொறியல் காய்கறி' || i.itemId === 998);
    if (!hasPoriyal) {
      needsHeal = true;
      healed.push({
        itemId: 998,
        serialNo: 36,
        contractorId: 2,
        contractorName: 'Dynamic (1–15: Jamunali / 16–End: Srinivasan)',
        itemName: 'காய்கறி',
        itemNameEn: 'Vegetables (100g)',
        perPersonQty: '0.100',
        unit: 'Kg',
        wastageRate: 0.0,
        approvedRate: 19.00,
        isEgg: false,
        isCustom: false,
        isLocked: true
      });
    }

    if (needsHeal) {
      saveStoredDietItems(healed);
    }
    return healed;
  });

  const [showPoriyalSection, setShowPoriyalSection] = useState(true);
  const [simulatedDayIndex, setSimulatedDayIndex] = useState(() => new Date().getDay());
  const [simulatedVegOverride, setSimulatedVegOverride] = useState({});

  const simConfig = React.useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const diff = simulatedDayIndex - currentDay;
    const target = new Date(now);
    target.setDate(now.getDate() + diff);
    return getPoriyalConfigForDate(target);
  }, [simulatedDayIndex]);

  const currentSimVeg = React.useMemo(() => {
    const overrideId = simulatedVegOverride[simulatedDayIndex];
    if (overrideId) {
      const match = simConfig.availableVegetables.find(v => v.id === overrideId);
      if (match) return match;
    }
    return simConfig.defaultVegetable;
  }, [simConfig, simulatedVegOverride, simulatedDayIndex]);

  const [showChilliSetBreakdown, setShowChilliSetBreakdown] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [isLocked, setIsLocked] = useState(true);

  // OTP Modal State for rajaji.gh@gmail.com
  const [showOtpModal, setShowOtpModal] = useState(false);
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

  // RESET SECURITY AUTHORIZATION STATE (Date, Password/OTP, Time)
  const [showResetAuthModal, setShowResetAuthModal] = useState(false);
  const [resetOtpInput, setResetOtpInput] = useState('');
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetOtpSending, setResetOtpSending] = useState(false);
  const [resetOtpVerifying, setResetOtpVerifying] = useState(false);
  const [resetOtpError, setResetOtpError] = useState('');
  const [resetOtpCountdown, setResetOtpCountdown] = useState(0);
  const [currentDateStr, setCurrentDateStr] = useState('');
  const [currentTimeStr, setCurrentTimeStr] = useState('');

  // Live ticking Date & Time for Reset Authorization modal
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const dStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ` (${now.toISOString().slice(0, 10)})`;
      const tStr = now.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setCurrentDateStr(dStr);
      setCurrentTimeStr(tStr);
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Countdown for Reset OTP
  useEffect(() => {
    let timer;
    if (resetOtpCountdown > 0) {
      timer = setTimeout(() => setResetOtpCountdown(c => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resetOtpCountdown]);
  
  // State for Add Food Item modal / drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItem, setNewItem] = useState({
    itemName: '',
    itemNameEn: '',
    approvedRate: '',
    perPersonQty: '0.050',
    unit: 'Kg',
    wastageRate: 0,
    contractorId: 1,
    isEgg: false
  });

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);

      // Auto-heal contractors
      const currentContractors = getStoredContractors();
      const verifiedC = currentContractors.map(c => {
        if (c.code === 1 && (!c.name || !c.name.trim() || c.name === 'Contractor 1')) {
          return { ...c, name: 'Srinivasan B', shortName: 'Contractor 1', category: 'Eggs & Bananas' };
        }
        if (c.code === 2 && (!c.name || !c.name.trim() || c.name === 'Contractor 2')) {
          return { ...c, name: 'Jamunali JM', shortName: 'Contractor 2', category: 'Vegetables & Greens' };
        }
        if (c.code === 3 && (!c.name || !c.name.trim())) {
          return { ...c, name: 'Provisions Supplier', shortName: 'Contractor 3', category: 'Provisions & Groceries' };
        }
        return c;
      });
      setContractors(verifiedC);
      saveStoredContractors(verifiedC);

      // Auto-heal items
      const storedI = getStoredDietItems();
      const verifiedI = storedI.map(it => {
        const idNum = Number(it.itemId);
        const assigned = FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP[idNum];
        const isChilliSet = it.itemName === 'மிளகாய் அறவை' || it.unit === 'Set' || idNum === 999;
        let cid = Number(it.contractorId) || assigned?.contractorId || 1;
        let cname = it.contractorName;
        if (!isChilliSet && assigned && (cid === 3 || String(cname || '').toLowerCase().includes('provisions'))) {
          cid = assigned.contractorId;
          cname = assigned.contractorName;
        } else if (!cname || cname.trim() === '' || cname.includes('Contractor 3: Contractor 3')) {
          if (cid === 1) cname = 'Srinivasan B';
          else if (cid === 2) cname = 'Jamunali JM';
          else if (cid === 3 && isChilliSet) cname = 'Provisions Supplier';
          else cname = assigned?.contractorName || `Contractor ${cid}`;
        }
        return {
          ...it,
          contractorId: cid,
          contractorName: cname,
          effectiveQuarter: it.effectiveQuarter || assigned?.effectiveQuarter || 'Q3 (Oct–Dec 2026)',
          effectiveDate: it.effectiveDate || assigned?.effectiveDate || '01/10/2026',
          isLocked: it.isLocked !== undefined ? it.isLocked : true
        };
      });

      const hasChilli = verifiedI.some(i => i.itemName === 'மிளகாய் அறவை' || i.unit === 'Set');
      if (!hasChilli) {
        verifiedI.push({
          ...CHILLI_SET_MASTER_ITEM,
          contractorId: 3,
          contractorName: 'Provisions Supplier',
          isLocked: true
        });
      }

      // Auto-populate approved rates for all food items from MASTER_APPROVED_RATES if 0
      verifiedI.forEach(it => {
        if (!it.approvedRate || parseFloat(it.approvedRate) === 0) {
          const defRate = MASTER_APPROVED_RATES[it.itemName] || MASTER_APPROVED_RATES[it.itemNameEn] || PORIYAL_VEGETABLE_RATES[it.itemName] || PORIYAL_VEGETABLE_RATES[it.itemNameEn] || 25.0;
          if (defRate > 0) {
            it.approvedRate = defRate;
            it.rate = defRate;
          }
        }
      });

      const hasPoriyal = verifiedI.some(i => i.itemName === 'பொறியல் காய்கறி' || i.itemId === 998);
      if (!hasPoriyal) {
        verifiedI.push({
          itemId: 998,
          serialNo: 36,
          contractorId: 2,
          contractorName: 'Dynamic (Mon-Thu: Jamunali / Fri-Sun: Srinivasan)',
          itemName: 'பொறியல் காய்கறி',
          itemNameEn: 'Poriyal Vegetable (100g)',
          perPersonQty: '0.100',
          unit: 'Kg',
          wastageRate: 0.0,
          approvedRate: 19.00,
          isEgg: false,
          isCustom: false,
          isLocked: true
        });
      }

      setItems(verifiedI);
      saveStoredDietItems(verifiedI);
      setIsLocked(true);
      try {
        localStorage.setItem('gh_diet_items_locked', 'true');
      } catch (e) {}

      if (onAssignmentsUpdated) {
        onAssignmentsUpdated(verifiedI, verifiedC);
      }

      setSaveSuccessMsg('');

      // Also sync from backend PostgreSQL database
      fetch(`${API_BASE_URL}/api/diet/config`)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data && data.contractors) {
            try {
              const parsedC = typeof data.contractors === 'string' ? JSON.parse(data.contractors) : data.contractors;
              if (Array.isArray(parsedC) && parsedC.length > 0) {
                const checkedC = parsedC.map(c => {
                  if (c.code === 1 && (!c.name || !c.name.trim() || c.name === 'Contractor 1')) return { ...c, name: 'Srinivasan B', category: 'Eggs & Bananas' };
                  if (c.code === 2 && (!c.name || !c.name.trim() || c.name === 'Contractor 2')) return { ...c, name: 'Jamunali JM', category: 'Vegetables & Greens' };
                  if (c.code === 3 && (!c.name || !c.name.trim())) return { ...c, name: 'Provisions Supplier', category: 'Provisions & Groceries' };
                  return c;
                });
                setContractors(checkedC);
                saveStoredContractors(checkedC);
              }
            } catch (e) {}
          }
          if (data && data.items) {
            try {
              const parsedI = typeof data.items === 'string' ? JSON.parse(data.items) : data.items;
              if (Array.isArray(parsedI) && parsedI.length > 0) {
                const checkedI = parsedI.map(item => {
                  const idNum = Number(item.itemId);
                  const assigned = FOOD_ITEM_SUPPLIER_ASSIGNMENT_MAP[idNum];
                  const isChilliSet = item.itemName === 'மிளகாய் அறவை' || item.unit === 'Set' || idNum === 999;
                  let cid = Number(item.contractorId) || assigned?.contractorId || 1;
                  let cname = item.contractorName;
                  if (!isChilliSet && assigned && (cid === 3 || String(cname || '').toLowerCase().includes('provisions'))) {
                    cid = assigned.contractorId;
                    cname = assigned.contractorName;
                  } else if (!cname || cname.trim() === '' || cname.includes('Contractor 3: Contractor 3')) {
                    if (cid === 1) cname = 'Srinivasan B';
                    else if (cid === 2) cname = 'Jamunali JM';
                    else if (cid === 3 && isChilliSet) cname = 'Provisions Supplier';
                    else cname = assigned?.contractorName || `Contractor ${cid}`;
                  }
                  const rateVal = Number(item.approvedRate) > 0 ? Number(item.approvedRate) : (assigned?.approvedRate || MASTER_APPROVED_RATES[item.itemName] || 25.0);
                  return {
                    ...item,
                    contractorId: cid,
                    contractorName: cname,
                    approvedRate: rateVal,
                    rate: rateVal,
                    effectiveQuarter: item.effectiveQuarter || assigned?.effectiveQuarter || 'Q3 (Oct–Dec 2026)',
                    effectiveDate: item.effectiveDate || assigned?.effectiveDate || '01/10/2026',
                    isLocked: item.isLocked !== undefined ? item.isLocked : true
                  };
                });
                const hasCh = checkedI.some(i => i.itemName === 'மிளகாய் அறவை' || i.unit === 'Set');
                if (!hasCh) {
                  checkedI.push({
                    ...CHILLI_SET_MASTER_ITEM,
                    contractorId: 3,
                    contractorName: 'Provisions Supplier',
                    isLocked: true
                  });
                }
                setItems(checkedI);
                saveStoredDietItems(checkedI);
                window.dispatchEvent(
                  new CustomEvent('gh_diet_assignments_updated', {
                    detail: { items: checkedI, contractors }
                  })
                );
                if (onAssignmentsUpdated) {
                  onAssignmentsUpdated(checkedI, contractors);
                }
              }
            } catch (e) {}
          }
        })
        .catch(err => console.error('Error syncing diet config from DB', err));
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleContractorChange = (code, field, val) => {
    setContractors(prev =>
      prev.map(c => (c.code === code ? { ...c, [field]: val } : c))
    );
  };

  const handleItemContractorChange = (itemId, contractorId) => {
    const cid = parseInt(contractorId, 10);
    const targetContractor = contractors.find(c => c.code === cid);
    const cName = targetContractor ? targetContractor.name : `Contractor ${cid}`;

    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, contractorId: cid, contractorName: cName }
          : item
      )
    );
  };

  // Row-level Save: "Save => Auto Lock"
  const handleSaveItem = async (itemId) => {
    // Save row item and auto-lock the page
    const updatedItems = items.map(it => ({ ...it, isLocked: true }));
    setItems(updatedItems);
    setIsLocked(true);
    try {
      localStorage.setItem('gh_diet_items_locked', 'true');
    } catch (e) {}
    saveStoredDietItems(updatedItems);
    window.dispatchEvent(new CustomEvent('gh_diet_assignments_updated', { detail: { items: updatedItems, contractors } }));
    if (onAssignmentsUpdated) {
      onAssignmentsUpdated(updatedItems, contractors);
    }

    // Persist directly to backend PostgreSQL database table diet_item_supplier_assignments
    try {
      await fetch(`${API_BASE_URL}/api/diet/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractors: JSON.stringify(contractors),
          items: JSON.stringify(updatedItems)
        })
      });
    } catch (err) {
      console.error('Failed to sync diet config to backend DB', err);
    }

    setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Row-level Lock / Unlock: "This lock open=> rajaji.gh@gmail.com=>OTP next open this page all lock buttan"
  const handleRowLockClick = (item) => {
    if (item.isLocked) {
      setOtpInput('');
      setOtpError('');
      setShowOtpModal(true);
      if (!otpSent) {
        handleRequestOtp();
      }
    } else {
      handleSaveItem(item.itemId);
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

  // Verify OTP and open all locks on the page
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
        // Unlock all items on this page ("next open this page all lock buttan")
        const unlockedItems = items.map(it => ({ ...it, isLocked: false }));
        setItems(unlockedItems);
        setIsLocked(false);
        try {
          localStorage.setItem('gh_diet_items_locked', 'false');
        } catch (e) {}
        saveStoredDietItems(unlockedItems);
        if (onAssignmentsUpdated) {
          onAssignmentsUpdated(unlockedItems, contractors);
        }

        setShowOtpModal(false);
        setOtpInput('');
        setOtpSent(false);

        setSaveSuccessMsg('🔓 அனுமதி சரிபார்க்கப்பட்டது! அனைத்து உணவுப் பொருட்களும் அன்லாக் செய்யப்பட்டன! (All food item locks opened successfully!)');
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


  // ── AUTO ARRANGE: Sort items contractor-wise (1→2→3→4→5) ──────────────────
  const handleAutoArrange = async () => {
    const sorted = [...items].sort((a, b) => {
      const ca = a.contractorId || 99;
      const cb = b.contractorId || 99;
      if (ca !== cb) return ca - cb;
      // Within same contractor, keep original order
      return (a.serialNo || 0) - (b.serialNo || 0);
    });
    // Re-assign serialNo within each contractor group
    const contractorCounters = {};
    const arranged = sorted.map(it => {
      const cid = it.contractorId || 99;
      contractorCounters[cid] = (contractorCounters[cid] || 0) + 1;
      return { ...it, serialNo: contractorCounters[cid] };
    });

    const lockedArranged = arranged.map(it => ({ ...it, isLocked: true }));
    setItems(lockedArranged);
    setIsLocked(true);
    try { localStorage.setItem('gh_diet_items_locked', 'true'); } catch (e) {}
    saveStoredDietItems(lockedArranged);
    window.dispatchEvent(new CustomEvent('gh_diet_assignments_updated', { detail: { items: lockedArranged, contractors } }));
    if (onAssignmentsUpdated) onAssignmentsUpdated(lockedArranged, contractors);

    // Persist to DB
    try {
      await fetch(`${API_BASE_URL}/api/diet/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractors: JSON.stringify(contractors), items: JSON.stringify(lockedArranged) })
      });
    } catch (err) { console.error('Auto Arrange DB sync failed', err); }

    setSaveSuccessMsg('✅ ஒப்பந்ததாரர் வாரியாக சரிசெய்யப்பட்டு சேமிக்கப்பட்டது! (Auto Arranged & Saved by Contractor Code 1→2→3→4→5)');
    setTimeout(() => setSaveSuccessMsg(''), 5000);
  };

  const handleSaveAll = async (overrideLocked) => {

    // Save changes and auto-lock: "FIRST LOCK, AFTER SAVE AUTO-LOCK, TO CHANGE UNLOCK NEEDED"
    const lockVal = typeof overrideLocked === 'boolean' ? overrideLocked : true;
    const itemsToSave = items.map(it => ({ ...it, isLocked: lockVal }));
    setItems(itemsToSave);
    setIsLocked(lockVal);
    try {
      localStorage.setItem('gh_diet_items_locked', lockVal ? 'true' : 'false');
    } catch (e) {}
    saveStoredContractors(contractors);
    saveStoredDietItems(itemsToSave);
    window.dispatchEvent(new CustomEvent('gh_diet_assignments_updated', { detail: { items: itemsToSave, contractors } }));
    if (onAssignmentsUpdated) {
      onAssignmentsUpdated(itemsToSave, contractors);
    }

    // Persist directly to backend PostgreSQL database table diet_item_supplier_assignments
    try {
      await fetch(`${API_BASE_URL}/api/diet/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractors: JSON.stringify(contractors),
          items: JSON.stringify(itemsToSave)
        })
      });
    } catch (err) {
      console.error('Failed to sync diet config to backend DB', err);
    }

    setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  const handleToggleLock = async () => {
    if (isLocked) {
      // Page is locked -> User clicks Unlock to make changes
      setOtpInput('');
      setOtpError('');
      setShowOtpModal(true);
      if (!otpSent) {
        handleRequestOtp();
      }
    } else {
      // Page is unlocked -> User clicks Lock to protect items
      await handleSaveAll(true);
      setIsLocked(true);
      try {
        localStorage.setItem('gh_diet_items_locked', 'true');
      } catch (e) {}
      setSaveSuccessMsg('🔒 Locked successfully!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    }
  };

  const handleDownloadSqlTable = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/assignments/sql`);
      if (res.ok) {
        const text = await res.text();
        const blob = new Blob([text], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const nowStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        a.download = `diet_item_supplier_assignments_${nowStr}.sql`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        return;
      }
    } catch (e) {
      console.error('Error fetching backend SQL table dump', e);
    }

    // Client-side SQL generation fallback
    let sql = `-- =================================================================\n`;
    sql += `-- SQL TABLE: diet_item_supplier_assignments\n`;
    sql += `-- Government Hospital, Virudhachalam\n`;
    sql += `-- Generated: ${new Date().toISOString()}\n`;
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
    sql += `    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n`;
    sql += `);\n\n`;

    items.forEach(it => {
      const c = contractors.find(con => con.code === it.contractorId);
      const cName = c ? c.name : (it.contractorName || `Contractor ${it.contractorId}`);
      const rateVal = parseFloat(it.approvedRate || it.rate || 0).toFixed(2);
      sql += `INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, approved_rate, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (${it.itemId}, '${(it.itemName || '').replace(/'/g, "''")}', '${(it.itemNameEn || '').replace(/'/g, "''")}', ${rateVal}, ${it.contractorId || 1}, '${(cName || '').replace(/'/g, "''")}', '${it.perPersonQty || '0.050'}', '${it.unit || 'Kg'}', ${it.wastageRate || 0.0}, ${!!it.isEgg}, ${!!it.isCustom}, ${!!isLocked}) ON CONFLICT (item_id) DO UPDATE SET approved_rate = EXCLUDED.approved_rate, contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n`;
    });

    const blob = new Blob([sql], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diet_item_supplier_assignments_${new Date().toISOString().slice(0, 10)}.sql`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleDownloadExcelTable = () => {
    try {
      const wb = XLSX.utils.book_new();

      // Sheet 1: diet_item_supplier_assignments
      const itemRows = items.map(it => {
        const c = contractors.find(con => con.code === it.contractorId);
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
          'Status': it.isLocked ? 'SQL LOCKED' : 'UNLOCKED'
        };
      });
      const wsItems = XLSX.utils.json_to_sheet(itemRows);
      XLSX.utils.book_append_sheet(wb, wsItems, 'Diet Item Assignments');

      // Sheet 2: Contractors
      const contractorRows = contractors.map(c => ({
        'Contractor Code': c.code,
        'Contractor Name': c.name || '-',
        'Short Name': c.shortName || `Contractor ${c.code}`,
        'Category / Supplies': c.category || '-',
        'Total Assigned Items': items.filter(it => it.contractorId === c.code).length
      }));
      const wsContractors = XLSX.utils.json_to_sheet(contractorRows);
      XLSX.utils.book_append_sheet(wb, wsContractors, 'Contractors');

      const nowStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
      XLSX.writeFile(wb, `diet_item_supplier_assignments_${nowStr}.xlsx`);
    } catch (e) {
      console.error('Error generating Excel table', e);
      alert('Error downloading Excel: ' + e.message);
    }
  };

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

    const backupObj = {
      backupType: 'hospitalDiet_db_backup',
      hospital: 'Government Hospital, Virudhachalam',
      timestamp: new Date().toISOString(),
      contractors,
      items
    };
    const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospitalDiet_db_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleQtyChange = (itemId, val) => {
    const num = parseFloat(val);
    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, perPersonQty: isNaN(num) ? '' : num }
          : item
      )
    );
  };

  const handleWastageChange = (itemId, val) => {
    const num = parseFloat(val);
    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, wastageRate: isNaN(num) ? 0 : num }
          : item
      )
    );
  };

  const handleRateChange = (itemId, val) => {
    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, approvedRate: val, rate: val }
          : item
      )
    );
  };

  // Handle Reset button click: If locked, inform user: "இந்த பிரிவு லாக் செய்யப்பட்டுள்ளது இந்த லாக்கை ஓப்பன் செய்தால் மட்டுமே மாற்ற இயலும்"
  const handleInitiateReset = () => {
    const isSectionLocked = isLocked || items.some(i => i.isLocked);
    if (isSectionLocked) {
      alert('இந்த பிரிவு லாக் செய்யப்பட்டுள்ளது இந்த லாக்கை ஓப்பன் செய்தால் மட்டுமே மாற்ற இயலும்');
      setSaveSuccessMsg('🔒 இந்த பிரிவு லாக் செய்யப்பட்டுள்ளது இந்த லாக்கை ஓப்பன் செய்தால் மட்டுமே மாற்ற இயலும்');
      setTimeout(() => setSaveSuccessMsg(''), 5000);
      return;
    }

    if (!window.confirm('செய்யட்டுமா? you are sure?')) {
      return;
    }

    // If unlocked and confirmed, restore verified master setup
    const verifiedContractors = VERIFIED_CONTRACTORS;
    const verifiedItems = getVerifiedDietItems();

    setContractors(verifiedContractors);
    setItems(verifiedItems);
    setIsLocked(true); // Auto-lock after reset!

    saveStoredContractors(verifiedContractors);
    saveStoredDietItems(verifiedItems);
    try {
      localStorage.setItem('gh_diet_items_locked', 'true');
    } catch (e) {}

    if (onAssignmentsUpdated) {
      onAssignmentsUpdated(verifiedItems, verifiedContractors);
    }

    // Persist to backend database
    try {
      fetch(`${API_BASE_URL}/api/diet/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractors: JSON.stringify(verifiedContractors),
          items: JSON.stringify(verifiedItems)
        })
      });
    } catch (err) {
      console.error('Failed to sync restored config to backend DB', err);
    }

    setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Request Reset OTP to rajaji.gh@gmail.com
  const handleRequestResetOtp = async () => {
    setResetOtpSending(true);
    setResetOtpError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/unlock-otp/request`, {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResetOtpSent(true);
        setResetOtpCountdown(60);
      } else {
        setResetOtpError(data.message || 'Failed to send OTP to rajaji.gh@gmail.com');
      }
    } catch (err) {
      setResetOtpError(`Network error: ${err.message || 'Failed to contact server'}`);
    } finally {
      setResetOtpSending(false);
    }
  };

  // Verify OTP and execute authorized factory reset
  const handleVerifyAndExecuteReset = async (e) => {
    if (e) e.preventDefault();
    if (!resetOtpInput || resetOtpInput.trim().length === 0) {
      setResetOtpError('தயவுசெய்து 6-இலக்க பாதுகாப்பு OTP-ஐ உள்ளிடவும் (Please enter 6-digit OTP code)');
      return;
    }

    setResetOtpVerifying(true);
    setResetOtpError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/unlock-otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: resetOtpInput.trim() })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        // Authorized! Restore verified configuration: Srinivasan B (Code 1), Jamunali JM (Code 2), Provisions Supplier (Code 3)
        const verifiedContractors = VERIFIED_CONTRACTORS;
        const verifiedItems = getVerifiedDietItems();

        setContractors(verifiedContractors);
        setItems(verifiedItems);
        setIsLocked(true); // Maintain auto-lock after authorized reset!

        saveStoredContractors(verifiedContractors);
        saveStoredDietItems(verifiedItems);
        try {
          localStorage.setItem('gh_diet_items_locked', 'true');
          localStorage.setItem('gh_diet_last_reset_audit', JSON.stringify({
            date: new Date().toISOString().slice(0, 10),
            time: new Date().toLocaleTimeString(),
            timestamp: new Date().toISOString(),
            authorizedBy: 'rajaji.gh@gmail.com',
            action: 'AUTHORIZED_FACTORY_RESET'
          }));
        } catch (e) {}

        if (onAssignmentsUpdated) {
          onAssignmentsUpdated(verifiedItems, verifiedContractors);
        }

        // Persist to backend PostgreSQL database
        try {
          await fetch(`${API_BASE_URL}/api/diet/config`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contractors: JSON.stringify(verifiedContractors),
              items: JSON.stringify(verifiedItems)
            })
          });
        } catch (err) {
          console.error('Failed to sync restored config to backend DB', err);
        }

        setShowResetAuthModal(false);
        setResetOtpInput('');
        setResetOtpSent(false);

        const nowTime = new Date().toLocaleTimeString();
        setSaveSuccessMsg(`🔒 அனுமதி சரிபார்க்கப்பட்டது (${nowTime})! முந்தைய நிலைக்கு வெற்றிகரமாக மீட்டமைக்கப்பட்டு ஆட்டோ-லாக் செய்யப்பட்டது! (Authorized Reset Completed & Auto-locked!)`);
        setTimeout(() => setSaveSuccessMsg(''), 5000);
      } else {
        setResetOtpError(data.message || 'தவறான OTP! அனுமதி மறுக்கப்பட்டது (Invalid OTP! Authorization Denied)');
      }
    } catch (err) {
      setResetOtpError(`Network error: ${err.message || 'Verification failed'}`);
    } finally {
      setResetOtpVerifying(false);
    }
  };

  const handleAddNewItem = (e) => {
    e.preventDefault();
    if (!newItem.itemName.trim()) {
      alert('தயவுசெய்து உணவுப் பொருளின் பெயரை உள்ளிடவும் (Please enter food item name)');
      return;
    }

    const nextId = items.length > 0 ? Math.max(...items.map(i => i.itemId || 0)) + 1 : 1;
    const cid = parseInt(newItem.contractorId, 10) || 1;
    const targetContractor = contractors.find(c => c.code === cid);

    const created = {
      itemId: nextId,
      serialNo: items.filter(i => i.contractorId === cid).length + 1,
      contractorId: cid,
      contractorName: targetContractor ? targetContractor.name : `Contractor ${cid}`,
      itemName: newItem.itemName.trim(),
      itemNameEn: newItem.itemNameEn.trim() || newItem.itemName.trim(),
      approvedRate: parseFloat(newItem.approvedRate) || 0,
      rate: parseFloat(newItem.approvedRate) || 0,
      perPersonQty: parseFloat(newItem.perPersonQty) || 0.010,
      wastageRate: parseFloat(newItem.wastageRate) || 0,
      unit: newItem.unit || 'Kg',
      isEgg: !!newItem.isEgg,
      isCustom: true
    };

    const updated = [...items, created];
    setItems(updated);
    saveStoredDietItems(updated);
    if (onAssignmentsUpdated) {
      onAssignmentsUpdated(updated, contractors);
    }

    setShowAddForm(false);
    setNewItem({
      itemName: '',
      itemNameEn: '',
      approvedRate: '',
      perPersonQty: '0.050',
      unit: 'Kg',
      wastageRate: 0,
      contractorId: 1,
      isEgg: false
    });
    setSaveSuccessMsg(`உணவுப் பொருள் "${created.itemName}" சேர்க்கப்பட்டது! (Added successfully!)`);
    setTimeout(() => setSaveSuccessMsg(''), 3000);
  };

  const handleDeleteItem = (itemId) => {
    const item = items.find(i => i.itemId === itemId);
    if (!item) return;
    if (window.confirm(`"${item.itemName}" உணவுப் பொருளை நீக்கவா? (Delete this item?)`)) {
      const updated = items.filter(i => i.itemId !== itemId);
      setItems(updated);
      saveStoredDietItems(updated);
      if (onAssignmentsUpdated) {
        onAssignmentsUpdated(updated, contractors);
      }
    }
  };

  // Helper to count items assigned to a contractor code
  const getAssignedCount = (code) => {
    return items.filter(i => i.contractorId === code).length;
  };

  // Export to Excel with Contractor-wise Grouping (1: Srinivasan B, 2: Jamunali JM, etc.)
  const handleExportExcel = () => {
    try {
      const contractorOrder = [
        { id: 1, name: 'Srinivasan B' },
        { id: 2, name: 'Jamunali JM' },
        { id: 3, name: 'Provisions Supplier' },
        { id: 4, name: 'Contractor 4' },
        { id: 5, name: 'Contractor 5' }
      ];

      const rows = [];
      rows.push(['GOVT HOSPITAL VIRUDHACHALAM - DIET MANAGEMENT SYSTEM']);
      rows.push(['Food Item – Supplier Assignment Report (Contractor-wise Grouping)']);
      rows.push([`Generated Date: ${new Date().toLocaleDateString('en-IN')}`]);
      rows.push([]);

      contractorOrder.forEach((c) => {
        const contractorItems = items.filter(it => it.contractorId === c.id);
        if (contractorItems.length === 0) return;

        rows.push([`==================================================`]);
        rows.push([`CONTRACTOR: ${c.name} (Code: ${c.id}) - Total Items: ${contractorItems.length}`]);
        rows.push([`==================================================`]);
        rows.push(['S.No', 'Food Item Name (Tamil)', 'Food Item Name (English)', 'Approved Rate (₹)', 'Per Person Qty', 'Unit', 'Wastage Rate (%)']);

        contractorItems.forEach((it, idx) => {
          rows.push([
            idx + 1,
            it.itemName || '',
            it.itemNameEn || '',
            it.approvedRate || it.rate || 0,
            it.perPersonQty || '',
            it.unit || 'Kg',
            it.wastageRate ? `${it.wastageRate}%` : 'Nil'
          ]);
        });
        rows.push([]);
      });

      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [
        { wch: 8 },
        { wch: 32 },
        { wch: 32 },
        { wch: 18 },
        { wch: 16 },
        { wch: 10 },
        { wch: 16 }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Supplier_Assignments');
      XLSX.writeFile(wb, `Food_Item_Supplier_Assignment_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      console.error('Failed to export Excel:', err);
      alert('Excel ஏற்றுமதி செய்வதில் பிழை ஏற்பட்டது: ' + err.message);
    }
  };

  // Export to PDF with Contractor-wise Print Window
  const handleExportPDF = () => {
    try {
      const contractorOrder = [
        { id: 1, name: 'Srinivasan B' },
        { id: 2, name: 'Jamunali JM' },
        { id: 3, name: 'Provisions Supplier' },
        { id: 4, name: 'Contractor 4' },
        { id: 5, name: 'Contractor 5' }
      ];

      const printWindow = window.open('', '_blank', 'width=900,height=700');
      if (!printWindow) {
        alert('பாப்-அப் பிளாக் செய்யப்பட்டுள்ளது. தயவுசெய்து Pop-up-ஐ அனுமதிக்கவும்.');
        return;
      }

      let contentHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Food Item–Supplier Assignment Report</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Mukta+Malar:wght@400;600;700;800&family=Noto+Sans+Tamil:wght@400;600;700;800&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Mukta Malar', 'Noto Sans Tamil', 'Latha', 'Segoe UI', Arial, sans-serif; padding: 20px; color: #0f172a; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .header-banner { text-align: center; border-bottom: 2px solid #0f3b8c; padding-bottom: 12px; margin-bottom: 20px; }
            .header-banner h2 { margin: 0; color: #0f3b8c; font-size: 20px; font-weight: 800; }
            .header-banner h3 { margin: 4px 0; color: #1e293b; font-size: 15px; }
            .header-banner p { margin: 2px 0; color: #64748b; font-size: 12px; }
            .contractor-section { margin-bottom: 25px; page-break-inside: avoid; }
            .contractor-title { background: #0f3b8c; color: #ffffff; padding: 7px 14px; font-size: 14px; font-weight: 700; border-radius: 4px; display: flex; justify-content: space-between; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
            th { background-color: #f1f5f9; color: #1e293b; border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; text-align: left; }
            td { border: 1px solid #e2e8f0; padding: 6px 8px; }
            tr:nth-child(even) { background-color: #f8fafc; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            @media print {
              body { padding: 10px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header-banner">
            <h2>அரசு மருத்துவமனை விருத்தாசலம் - உணவு மேலாண்மை திட்டம்</h2>
            <h3>Food Item – Supplier Assignment Report (Contractor-wise Grouping)</h3>
            <p>தேதி: ${new Date().toLocaleDateString('ta-IN')} | மொத்தம்: ${items.length} பொருட்கள்</p>
          </div>
      `;

      contractorOrder.forEach((c) => {
        const contractorItems = items.filter(it => it.contractorId === c.id);
        if (contractorItems.length === 0) return;

        contentHtml += `
          <div class="contractor-section">
            <div class="contractor-title">
              <span>ஒப்பந்ததாரர்: ${c.name} (Code: ${c.id})</span>
              <span>பொருட்கள்: ${contractorItems.length}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 40px;" class="text-center">வ.எண்</th>
                  <th>பொருளின் பெயர் (தமிழ்)</th>
                  <th>பொருளின் பெயர் (English)</th>
                  <th style="width: 90px;" class="text-right">அங்கீகரிக்கப்பட்ட விலை (₹)</th>
                  <th style="width: 80px;" class="text-center">ஒரு நபருக்கான அளவு</th>
                  <th style="width: 60px;" class="text-center">அலகு</th>
                  <th style="width: 70px;" class="text-center">கழிவு</th>
                </tr>
              </thead>
              <tbody>
        `;

        contractorItems.forEach((it, idx) => {
          contentHtml += `
            <tr>
              <td class="text-center">${idx + 1}</td>
              <td style="font-weight: 600;">${it.itemName || ''}</td>
              <td>${it.itemNameEn || ''}</td>
              <td class="text-right">₹${Number(it.approvedRate || it.rate || 0).toFixed(2)}</td>
              <td class="text-center">${it.perPersonQty || ''}</td>
              <td class="text-center">${it.unit || 'Kg'}</td>
              <td class="text-center">${it.wastageRate ? it.wastageRate + '%' : '—'}</td>
            </tr>
          `;
        });

        contentHtml += `
              </tbody>
            </table>
          </div>
        `;
      });

      contentHtml += `
        </body>
        </html>
      `;

      printWindow.document.write(contentHtml);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 350);
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('PDF ஏற்றுமதி செய்வதில் பிழை ஏற்பட்டது: ' + err.message);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 99999,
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
          width: '100%',
          maxWidth: 'min(1420px, 96vw)',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
          overflow: 'hidden',
          border: '1px solid #cbd5e1'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1rem 1.5rem',
            backgroundColor: '#0f3b8c',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2px solid #0b2d6b'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Utensils size={24} style={{ color: '#fbbf24' }} />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.3px', color: '#ffffff' }}>
                Food Item–Supplier Assignment
              </h2>
              <div style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '2px' }}>
                Diet Food Item &amp; Contractor Code Management
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {/* PDF & EXCEL Export Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginRight: '0.5rem' }}>
              <button
                type="button"
                onClick={handleExportPDF}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: '1.5px solid #ef4444',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  letterSpacing: '0.5px',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(220, 38, 38, 0.35)',
                  transition: 'all 0.15s ease'
                }}
                onMouseOver={(e) => { e.currentTarget.style.backgroundColor = '#b91c1c'; }}
                onMouseOut={(e) => { e.currentTarget.style.backgroundColor = '#dc2626'; }}
                title="Export Contractor-wise Assignment to PDF"
              >
                <FileText size={16} />
                PDF
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  border: '1.5px solid #22c55e',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  letterSpacing: '0.5px',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(22, 163, 74, 0.35)',
                  transition: 'all 0.15s ease'
                }}
                onMouseOver={(e) => { e.currentTarget.style.backgroundColor = '#15803d'; }}
                onMouseOut={(e) => { e.currentTarget.style.backgroundColor = '#16a34a'; }}
                title="Export Contractor-wise Assignment to Excel"
              >
                <FileSpreadsheet size={16} />
                EXCEL
              </button>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                padding: '0.4rem',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Close"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            padding: '0 1rem'
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('assignment')}
            style={{
              padding: '0.85rem 1.5rem',
              border: 'none',
              backgroundColor: 'transparent',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: activeTab === 'assignment' ? '#0f3b8c' : '#64748b',
              borderBottom: activeTab === 'assignment' ? '3px solid #0f3b8c' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.15s ease'
            }}
          >
            <Utensils size={18} />
            Food Item–Supplier Assignment ({items.length} Items)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contractors')}
            style={{
              padding: '0.85rem 1.5rem',
              border: 'none',
              backgroundColor: 'transparent',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: activeTab === 'contractors' ? '#0f3b8c' : '#64748b',
              borderBottom: activeTab === 'contractors' ? '3px solid #0f3b8c' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.15s ease'
            }}
          >
            <Building2 size={18} />
            Contractor Code Table (1 to 5 Typing)
          </button>
        </div>

        {/* Notification Banner */}
        {saveSuccessMsg && (
          <div
            style={{
              backgroundColor: '#ecfdf5',
              borderLeft: '5px solid #10b981',
              borderBottom: '1px solid #a7f3d0',
              color: '#065f46',
              padding: '0.85rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              fontWeight: 800,
              fontSize: '1.05rem',
              letterSpacing: '0.3px',
              boxShadow: '0 2px 4px rgba(16, 185, 129, 0.1)'
            }}
          >
            <Check size={22} color="#059669" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {/* Content Body */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flexGrow: 1, backgroundColor: '#ffffff' }}>
          
          {/* ===================== TAB 1: FOOD ITEM SUPPLIER ASSIGNMENT ===================== */}
          {activeTab === 'assignment' && (
            <div>
              {/* Actions & Description Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f1f5f9',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                    Food Item–Supplier Assignment Table
                  </h3>
                  <div style={{ fontSize: '0.825rem', color: '#64748b', marginTop: '2px' }}>
                    Assign Contractor Code (1, 2, 3, 4, 5) to each diet food item.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const firstRateInput = document.querySelector('.approved-rate-input');
                      if (firstRateInput) {
                        firstRateInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        if (!isLocked) firstRateInput.focus();
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#eff6ff',
                      color: '#0369a1',
                      border: '1.5px solid #0284c7',
                      padding: '0.5rem 0.95rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(2, 132, 199, 0.15)',
                      transition: 'all 0.15s ease'
                    }}
                    title="Approved Rate (₹) for Food Items"
                  >
                    <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0284c7' }}>₹</span> Approved Rate
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPoriyalSection(prev => !prev)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: showPoriyalSection ? '#ecfdf5' : '#fef3c7',
                      color: showPoriyalSection ? '#065f46' : '#92400e',
                      border: showPoriyalSection ? '1.5px solid #059669' : '2px dashed #d97706',
                      padding: '0.5rem 0.95rem',
                      borderRadius: '6px',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(5, 150, 105, 0.15)',
                      transition: 'all 0.15s ease'
                    }}
                    title="Head: பொறியல் காய்கறி (Poriyal Vegetable - 0.100 Kg / 100g)"
                  >
                    <span>{showPoriyalSection ? '🥬 Hide: பொறியல் காய்கறி (100g)' : '🥬 Click to Open: பொறியல் காய்கறி (Hidden)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => setShowAddForm(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: isLocked ? '#94a3b8' : '#16a34a',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: isLocked ? 'not-allowed' : 'pointer',
                      opacity: isLocked ? 0.6 : 1,
                      boxShadow: isLocked ? 'none' : '0 2px 4px rgba(22, 163, 74, 0.2)'
                    }}
                    title={isLocked ? "Unlock to add new food items" : "Add Food Item Supplier"}
                  >
                    <Plus size={16} /> + Add Food Item Supplier
                  </button>

                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      if (isLocked) {
                        alert('இந்த பிரிவு லாக் செய்யப்பட்டுள்ளது இந்த லாக்கை ஓப்பன் செய்தால் மட்டுமே மாற்ற இயலும்');
                        return;
                      }
                      handleSaveAll(true);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: isLocked ? '#94a3b8' : '#2563eb',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: isLocked ? 'not-allowed' : 'pointer',
                      opacity: isLocked ? 0.65 : 1,
                      boxShadow: isLocked ? 'none' : '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                    title={isLocked ? "Unlock to save changes" : "Save Changes & Auto-Lock"}
                  >
                    <Save size={16} /> Save Changes
                  </button>

                  

                  {/* AUTO ARRANGE & SAVE */}
                  <button
                    type="button"
                    onClick={handleAutoArrange}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#7c3aed',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(124,58,237,0.25)'
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.backgroundColor = '#6d28d9'; }}
                    onMouseOut={(e) => { e.currentTarget.style.backgroundColor = '#7c3aed'; }}
                    title="Auto Arrange: Code 1->2->3->4->5 (ஒப்பந்ததாரர் வாரியாக வரிசைப்படுத்தி சேமிக்கவும்)"
                  >
                    <RefreshCw size={15} /> Auto Arrange &amp; Save
                  </button>

<button
                    type="button"
                    onClick={handleInitiateReset}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#fef2f2',
                      color: '#b91c1c',
                      border: '1.5px solid #f87171',
                      padding: '0.5rem 0.95rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(239, 68, 68, 0.15)',
                      transition: 'all 0.15s ease'
                    }}
                    title="Reset protected by rajaji.gh@gmail.com OTP (Date, Password & Time required)"
                  >
                    <Lock size={14} color="#dc2626" /> Reset (Locked)
                  </button>
                </div>
              </div>

              {/* PORIYAL VEGETABLE (Head: பொறியல் காய்கறி) SECTION */}
              {showPoriyalSection && (
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '2px solid #16a34a',
                    borderRadius: '10px',
                    padding: '1.25rem',
                    marginBottom: '1.25rem',
                    boxShadow: '0 4px 12px rgba(22, 163, 74, 0.12)'
                  }}
                >
                  {/* Title & Info Banner */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem', borderBottom: '1.5px solid #bbf7d0', paddingBottom: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontSize: '1.4rem' }}>🥬</span>
                        <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#14532d' }}>
                          Head: பொறியல் காய்கறி (Poriyal Vegetable)
                        </h4>
                        <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1.5px solid #86efac', padding: '0.2rem 0.65rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 800 }}>
                          1 Diet Qty: 0.100 Kg (100 கிராம்)
                        </span>
                      </div>
                      <div style={{ fontSize: '0.825rem', color: '#166534', marginTop: '0.35rem', lineHeight: '1.4' }}>
                        அரசு மருத்துவமனை, விருத்தாசலம் – ஒப்பந்ததாரர்கள் வழங்கும் காய்கறிகளின் விலை அடிப்படையில், குறைந்த விலையுள்ள காய்கறியை இயல்புநிலைப் பொருளாக (Default Item) தானாகத் தேர்வு செய்யும் முறை.
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#15803d', backgroundColor: '#ffffff', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #86efac' }}>
                        1–15 தேதி: திரு. ஜாமூனாளி (₹19/கிலோ) | 16–மாத இறுதி வரை: திரு. பி. சீனிவாசன் (₹19/கிலோ)
                      </span>
                    </div>
                  </div>

                  {/* Interactive Model Input Form (Section 4 in User Specification) */}
                  <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #86efac', borderRadius: '8px', padding: '1rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#14532d', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span>📋 மாதிரி உள்ளீட்டுப் படிவம் & வாரத்தின் நாள் தேர்வு (Interactive Day Simulator)</span>
                    </div>

                    {/* Day Selection Pills */}
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                      {TAMIL_DAY_NAMES.map((tDay, dIdx) => {
                        const isSelected = simulatedDayIndex === dIdx;
                        const isJamunali = dIdx >= 1 && dIdx <= 4;
                        return (
                          <button
                            key={dIdx}
                            type="button"
                            onClick={() => setSimulatedDayIndex(dIdx)}
                            style={{
                              backgroundColor: isSelected ? (isJamunali ? '#0284c7' : '#ea580c') : '#f8fafc',
                              color: isSelected ? '#ffffff' : '#334155',
                              border: isSelected ? '2px solid transparent' : '1.5px solid #cbd5e1',
                              padding: '0.4rem 0.85rem',
                              borderRadius: '6px',
                              fontSize: '0.85rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              minWidth: '82px',
                              boxShadow: isSelected ? '0 2px 4px rgba(0,0,0,0.15)' : 'none'
                            }}
                          >
                            <span>{tDay}</span>
                            <span style={{ fontSize: '0.7rem', opacity: isSelected ? 0.9 : 0.65 }}>
                              {ENGLISH_DAY_NAMES[dIdx].slice(0, 3)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Form Controls Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'center' }}>
                      
                      {/* 1. Selected Day */}
                      <div style={{ backgroundColor: '#f8fafc', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>நாள் தேர்வு (Selected Day)</div>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', marginTop: '0.15rem' }}>
                          {simConfig.dayNameTamil} ({simConfig.dayNameEn})
                        </div>
                      </div>

                      {/* 2. Contractor */}
                      <div style={{ backgroundColor: '#f8fafc', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>ஒப்பந்ததாரர் (Contractor)</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: simConfig.isJamunaliDay ? '#0369a1' : '#c2410c', marginTop: '0.15rem' }}>
                          {simConfig.contractorName} ({simConfig.contractorShortName})
                        </div>
                      </div>

                      {/* 3. Vegetable Selection Dropdown */}
                      <div>
                        <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                          காய்கறி (மாற்றிக்கொள்ளலாம்) *
                        </label>
                        <select
                          value={currentSimVeg.id}
                          onChange={(e) => {
                            setSimulatedVegOverride(prev => ({
                              ...prev,
                              [simulatedDayIndex]: e.target.value
                            }));
                          }}
                          style={{
                            width: '100%',
                            padding: '0.55rem 0.75rem',
                            borderRadius: '6px',
                            border: '2px solid #16a34a',
                            fontSize: '0.92rem',
                            fontWeight: 700,
                            backgroundColor: '#ffffff',
                            color: '#0f172a',
                            outline: 'none',
                            cursor: 'pointer'
                          }}
                        >
                          {simConfig.availableVegetables.map(v => (
                            <option key={v.id} value={v.id}>
                              {v.name} ({v.nameEn}) - ₹{v.rate}/கிலோ {v.isDefault ? '⭐ [Default - குறைந்த விலை]' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 4. Selected Price */}
                      <div style={{ backgroundColor: '#fefce8', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1.5px solid #fde047' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#854d0e' }}>தேர்வு செய்யப்பட்ட பொருளின் விலை</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#713f12', marginTop: '0.15rem' }}>
                          ₹ {currentSimVeg.rate} / கிலோ
                        </div>
                      </div>
                    </div>

                    {/* Default Status Callout */}
                    <div style={{ marginTop: '0.85rem', backgroundColor: '#f0fdf4', padding: '0.5rem 0.85rem', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '0.82rem', color: '#166534', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1rem' }}>ℹ️</span>
                      <span>
                        இயல்புநிலை: <strong>{simConfig.defaultVegetable.name} (₹{simConfig.defaultVegetable.rate}/கிலோ)</strong> · மாற்றம் செய்யப்படாவிட்டால் இதுவே பதிவில் தானாகச் சேமிக்கப்படும்.
                      </span>
                    </div>
                  </div>

                  {/* Master Pricing Matrix Table for Both Contractors */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
                    
                    {/* Contractor 1: Srinivasan B */}
                    <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #fed7aa', borderRadius: '8px', overflow: 'hidden' }}>
                      <div style={{ backgroundColor: '#fff7ed', padding: '0.6rem 0.85rem', borderBottom: '1px solid #fed7aa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#9a3412' }}>திரு. பி. சீனிவாசன் (Srinivasan B)</span>
                          <span style={{ display: 'block', fontSize: '0.72rem', color: '#c2410c', fontWeight: 600 }}>மாதம் 16ஆம் தேதி முதல் மாத இறுதி வரை (16th - End of Month)</span>
                        </div>
                        <span style={{ backgroundColor: '#ffedd5', color: '#9a3412', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 700 }}>
                          Contractor 1
                        </span>
                      </div>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.825rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                            <th style={{ padding: '0.4rem 0.6rem', textAlign: 'center', width: '40px' }}>வ.எண்</th>
                            <th style={{ padding: '0.4rem 0.75rem', textAlign: 'left' }}>காய்கறியின் பெயர்</th>
                            <th style={{ padding: '0.4rem 0.75rem', textAlign: 'right' }}>விலை / கிலோ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {SRINIVASAN_VEGETABLES.map(veg => (
                            <tr key={veg.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: veg.isDefault ? '#fefce8' : 'transparent' }}>
                              <td style={{ padding: '0.45rem 0.6rem', textAlign: 'center', color: '#64748b' }}>{veg.serialNo}</td>
                              <td style={{ padding: '0.45rem 0.75rem', fontWeight: veg.isDefault ? 800 : 600, color: '#0f172a' }}>
                                {veg.name} ({veg.nameEn})
                                {veg.isDefault && (
                                  <span style={{ marginLeft: '0.4rem', backgroundColor: '#fef08a', color: '#854d0e', padding: '1px 5px', borderRadius: '3px', fontSize: '0.7rem', fontWeight: 800 }}>
                                    ⭐ இயல்புநிலை (Default)
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: '0.45rem 0.75rem', textAlign: 'right', fontWeight: 800, color: veg.isDefault ? '#854d0e' : '#334155' }}>
                                ₹ {veg.rate}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Contractor 2: Jamunali JM */}
                    <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #bae6fd', borderRadius: '8px', overflow: 'hidden' }}>
                      <div style={{ backgroundColor: '#f0f9ff', padding: '0.6rem 0.85rem', borderBottom: '1px solid #bae6fd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0369a1' }}>திரு. ஜாமுனாலி (Jamunali JM)</span>
                          <span style={{ display: 'block', fontSize: '0.72rem', color: '#0284c7', fontWeight: 600 }}>மாதம் 1ஆம் தேதி முதல் 15ஆம் தேதி வரை (1st - 15th of Month)</span>
                        </div>
                        <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 700 }}>
                          Contractor 2
                        </span>
                      </div>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.825rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                            <th style={{ padding: '0.4rem 0.6rem', textAlign: 'center', width: '40px' }}>வ.எண்</th>
                            <th style={{ padding: '0.4rem 0.75rem', textAlign: 'left' }}>காய்கறியின் பெயர்</th>
                            <th style={{ padding: '0.4rem 0.75rem', textAlign: 'right' }}>விலை / கிலோ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {JAMUNALI_VEGETABLES.map(veg => (
                            <tr key={veg.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: veg.isDefault ? '#fefce8' : 'transparent' }}>
                              <td style={{ padding: '0.45rem 0.6rem', textAlign: 'center', color: '#64748b' }}>{veg.serialNo}</td>
                              <td style={{ padding: '0.45rem 0.75rem', fontWeight: veg.isDefault ? 800 : 600, color: '#0f172a' }}>
                                {veg.name} ({veg.nameEn})
                                {veg.isDefault && (
                                  <span style={{ marginLeft: '0.4rem', backgroundColor: '#fef08a', color: '#854d0e', padding: '1px 5px', borderRadius: '3px', fontSize: '0.7rem', fontWeight: 800 }}>
                                    ⭐ இயல்புநிலை (Default)
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: '0.45rem 0.75rem', textAlign: 'right', fontWeight: 800, color: veg.isDefault ? '#854d0e' : '#334155' }}>
                                ₹ {veg.rate}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                  </div>
                </div>
              )}

              {/* Inline Add Food Item Supplier Form */}
              {showAddForm && !isLocked && (
                <form
                  onSubmit={handleAddNewItem}
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px',
                    padding: '1rem 1.25rem',
                    marginBottom: '1.25rem',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#1e40af' }}>
                      + Add New Food Item
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
                    >
                      ✕
                    </button>
                  </div>

                  {/* 1-Click Preset for Chilli Grinding Set */}
                  <div style={{ marginBottom: '0.75rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setNewItem({
                          itemName: 'மிளகாய் அறவை',
                          itemNameEn: 'Chilli Grinding Set',
                          perPersonQty: '1',
                          unit: 'Set',
                          wastageRate: 0,
                          contractorId: 1,
                          isEgg: false
                        });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        backgroundColor: '#fff7ed',
                        color: '#c2410c',
                        border: '1.5px solid #fdba74',
                        padding: '0.38rem 0.8rem',
                        borderRadius: '6px',
                        fontSize: '0.825rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 1px 2px rgba(251, 146, 60, 0.15)'
                      }}
                    >
                      🌶️ Chilli Grinding Set (22.063 Kg) 1-Click Preset
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        Item Name (Tamil) *
                      </label>
                      <input
                        type="text"
                        required
                        value={newItem.itemName}
                        onChange={(e) => setNewItem({ ...newItem, itemName: e.target.value })}
                        placeholder="e.g.: பாசிப்பருப்பு"
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        English Name
                      </label>
                      <input
                        type="text"
                        value={newItem.itemNameEn}
                        onChange={(e) => setNewItem({ ...newItem, itemNameEn: e.target.value })}
                        placeholder="e.g.: Green Gram / Moong Dal"
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        Food Supplier (Contractor Code 1,2,3,4,5) *
                      </label>
                      <select
                        value={newItem.contractorId}
                        onChange={(e) => setNewItem({ ...newItem, contractorId: parseInt(e.target.value, 10) })}
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: 'white', fontWeight: 600 }}
                      >
                        {contractors.map(c => (
                          <option key={c.code} value={c.code}>
                            Contractor Code {c.code}: {c.name || `Contractor ${c.code}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        Approved Rate (₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={newItem.approvedRate}
                        onChange={(e) => setNewItem({ ...newItem, approvedRate: e.target.value })}
                        placeholder="0.00"
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        Per Person Quantity
                      </label>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <input
                          type="number"
                          step="0.001"
                          required
                          value={newItem.perPersonQty}
                          onChange={(e) => setNewItem({ ...newItem, perPersonQty: e.target.value })}
                          style={{ flex: 1, padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                        <select
                          value={newItem.unit}
                          onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                          style={{ width: '90px', padding: '0.45rem 0.4rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: 'white' }}
                        >
                          <option value="Kg">Kg</option>
                          <option value="Set">Set</option>
                          <option value="Nos">Nos</option>
                          <option value="Litre">Litre</option>
                          <option value="Grams">Grams</option>
                          <option value="Pkt">Pkt</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        Wastage Rate
                      </label>
                      <select
                        value={newItem.wastageRate}
                        onChange={(e) => setNewItem({ ...newItem, wastageRate: parseFloat(e.target.value) })}
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: 'white' }}
                      >
                        <option value={0}>0% (Nil)</option>
                        <option value={0.125}>1/8 (12.5% Wastage)</option>
                        <option value={0.250}>1/4 (25% Wastage)</option>
                        <option value={0.333}>1/3 (33.3% Wastage)</option>
                        <option value={0.500}>1/2 (50% Wastage)</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', marginTop: '1.4rem' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                        <input
                          type="checkbox"
                          checked={newItem.isEgg}
                          onChange={(e) => setNewItem({ ...newItem, isEgg: e.target.checked })}
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                        />
                        Egg Count only (Ward patients)
                      </label>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      style={{ padding: '0.4rem 0.85rem', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      style={{ padding: '0.4rem 1.1rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '5px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                      + Save New Item
                    </button>
                  </div>
                </form>
              )}

              {/* Food Item–Supplier Assignment Table */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', overflowX: 'auto', overflowY: 'visible', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', backgroundColor: '#ffffff' }}>
                <table style={{ width: '100%', minWidth: '1080px', borderCollapse: 'collapse', fontSize: '0.925rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                      <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #0b2d6b', width: '50px', textAlign: 'center' }}>S.No.</th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'left', minWidth: '180px' }}>
                        Food Item Name (auto showed)
                      </th>
                      <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '115px', minWidth: '115px' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', justifyContent: 'center' }}>
                          <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fef08a' }}>₹</span>
                          <span style={{ fontWeight: 800 }}>Rate ₹</span>
                        </div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 500, color: '#bfdbfe', marginTop: '1px' }}>
                          Approved Rate
                        </div>
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'left', minWidth: '280px' }}>
                        Food Supplier Dropdown Contractor Code, 1, 2, 3, 4, 5
                      </th>
                      <th style={{ padding: '0.75rem 0.6rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '115px', minWidth: '115px' }}>
                        Per Person Qty
                      </th>
                      <th style={{ padding: '0.75rem 0.6rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '105px', minWidth: '105px' }}>
                        Wastage
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '235px', minWidth: '235px', position: 'sticky', right: 0, backgroundColor: '#0f3b8c', zIndex: 2 }}>
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const assignedContractor = contractors.find(c => c.code === item.contractorId);
                      const isContractor4or5 = item.contractorId === 4 || item.contractorId === 5;
                      const rowLocked = isLocked || (item.isLocked ?? true);

                      return (
                        <tr
                          key={item.itemId || idx}
                          style={{
                            backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                            borderBottom: '1px solid #e2e8f0',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          <td style={{ padding: '0.6rem 0.5rem', textAlign: 'center', fontWeight: 600, color: '#64748b', border: '1px solid #e2e8f0' }}>
                            {idx + 1}
                          </td>
                          <td style={{ padding: '0.6rem 0.75rem', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
                              {item.itemName}
                              {(item.itemName.includes('மிளகாய் அறவை') || item.unit === 'Set') && (
                                <span style={{ marginLeft: '0.5rem', backgroundColor: '#ffedd5', color: '#c2410c', padding: '0.1rem 0.45rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 800 }}>
                                  🌶️ 1 Set = 22.063 Kg (6 Items)
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '1px' }}>
                              {item.itemNameEn}
                              {item.isEgg && (
                                <span style={{ marginLeft: '0.5rem', backgroundColor: '#fef3c7', color: '#92400e', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                                  Egg Only
                                </span>
                              )}
                              {item.isCustom && (
                                <span style={{ marginLeft: '0.5rem', backgroundColor: '#dcfce7', color: '#166534', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                                  Custom Item
                                </span>
                              )}
                            </div>
                            {(item.itemName.includes('மிளகாய் அறவை') || item.unit === 'Set') && (
                              <div style={{ marginTop: '4px' }}>
                                <button
                                  type="button"
                                  onClick={() => setShowChilliSetBreakdown(true)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                    backgroundColor: '#fff7ed',
                                    color: '#c2410c',
                                    border: '1px solid #fdba74',
                                    borderRadius: '5px',
                                    padding: '0.18rem 0.5rem',
                                    fontSize: '0.75rem',
                                    fontWeight: 800,
                                    cursor: 'pointer'
                                  }}
                                  title="Click to view 6 items multi-contractor breakdown"
                                >
                                  📦 6 Raw Ingredients Breakdown
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Rate ₹ (Approved Rate) Input Box */}
                          <td style={{ padding: '0.5rem 0.6rem', border: '1px solid #e2e8f0', textAlign: 'center', verticalAlign: 'middle' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                              <span style={{ fontWeight: 800, color: '#0369a1', fontSize: '0.9rem' }}>₹</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                disabled={rowLocked}
                                value={item.approvedRate !== undefined && item.approvedRate !== null ? item.approvedRate : (item.rate !== undefined && item.rate !== null ? item.rate : '')}
                                onChange={(e) => handleRateChange(item.itemId, e.target.value)}
                                placeholder="0.00"
                                className="approved-rate-input"
                                style={{
                                  width: '84px',
                                  padding: '0.35rem 0.45rem',
                                  borderRadius: '5px',
                                  border: '1.5px solid #cbd5e1',
                                  fontSize: '0.88rem',
                                  fontWeight: 700,
                                  textAlign: 'right',
                                  backgroundColor: rowLocked ? '#f1f5f9' : '#ffffff',
                                  color: rowLocked ? '#64748b' : '#0f172a',
                                  cursor: rowLocked ? 'not-allowed' : 'text'
                                }}
                                title={rowLocked ? "Unlock to edit Approved Rate ₹" : "Enter Approved Rate ₹"}
                              />
                            </div>
                          </td>

                          {/* Food Supplier Dropdown Contractor Code, 1, 2, 3, 4, 5 */}
                          <td style={{ padding: '0.6rem 0.75rem', border: '1px solid #e2e8f0' }}>
                            {(item.itemName.includes('மிளகாய் அறவை') || item.unit === 'Set') ? (
                              <div style={{ backgroundColor: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '6px', padding: '0.45rem 0.65rem' }}>
                                <div style={{ fontWeight: 800, color: '#1e40af', fontSize: '0.825rem' }}>
                                  Multi-Supplier:
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#1e3a8a', marginTop: '2px', lineHeight: '1.35' }}>
                                  • Code 1 (Srinivasan B): <strong>20.063 Kg (4 Items)</strong><br />
                                  • Code 2 (Jamunali JM): <strong>2.000 Kg (2 Items)</strong>
                                </div>
                              </div>
                            ) : (
                              <>
                                <select
                                  disabled={rowLocked}
                                  value={item.contractorId || 1}
                                  onChange={(e) => handleItemContractorChange(item.itemId, e.target.value)}
                                  style={{
                                    width: '100%',
                                    padding: '0.45rem 0.65rem',
                                    borderRadius: '6px',
                                    border: isContractor4or5 ? '2px solid #8b5cf6' : '1.5px solid #3b82f6',
                                    backgroundColor: rowLocked ? '#f1f5f9' : '#ffffff',
                                    fontSize: '0.9rem',
                                    fontWeight: 700,
                                    color: rowLocked ? '#64748b' : '#1e293b',
                                    cursor: rowLocked ? 'not-allowed' : 'pointer',
                                    opacity: rowLocked ? 0.85 : 1
                                  }}
                                >
                                  {contractors.map(c => (
                                    <option key={c.code} value={c.code}>
                                      Contractor Code {c.code}: {c.name || `Contractor ${c.code}`}
                                    </option>
                                  ))}
                                </select>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '3px' }}>
                                  Current Supplier: <strong>{assignedContractor ? assignedContractor.name : `Contractor ${item.contractorId}`}</strong>
                                </div>
                              </>
                            )}
                          </td>

                          {/* Per Person Qty */}
                          <td style={{ padding: '0.5rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <input
                                type="number"
                                step="0.001"
                                disabled={rowLocked}
                                value={item.perPersonQty}
                                onChange={(e) => handleQtyChange(item.itemId, e.target.value)}
                                style={{
                                  width: '64px',
                                  padding: '0.25rem 0.35rem',
                                  borderRadius: '4px',
                                  border: '1px solid #cbd5e1',
                                  textAlign: 'center',
                                  fontWeight: 600,
                                  fontSize: '0.85rem',
                                  backgroundColor: rowLocked ? '#f1f5f9' : '#ffffff',
                                  color: rowLocked ? '#64748b' : '#0f172a',
                                  cursor: rowLocked ? 'not-allowed' : 'auto'
                                }}
                              />
                              <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>
                                {item.unit}
                              </span>
                            </div>
                          </td>

                          {/* Wastage */}
                          <td style={{ padding: '0.5rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <select
                              disabled={rowLocked}
                              value={item.wastageRate || 0}
                              onChange={(e) => handleWastageChange(item.itemId, e.target.value)}
                              style={{
                                padding: '0.25rem 0.4rem',
                                borderRadius: '4px',
                                border: '1px solid #cbd5e1',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                backgroundColor: rowLocked ? '#f1f5f9' : (item.wastageRate > 0 ? '#fff7ed' : '#ffffff'),
                                color: rowLocked ? '#64748b' : (item.wastageRate > 0 ? '#9a3412' : '#475569'),
                                cursor: rowLocked ? 'not-allowed' : 'pointer'
                              }}
                            >
                              <option value={0}>— (Nil)</option>
                              <option value={0.125}>1/8 (12.5%)</option>
                              <option value={0.25}>1/4 (25%)</option>
                              <option value={0.333}>1/3 (33%)</option>
                              <option value={0.5}>1/2 (50%)</option>
                            </select>
                          </td>

                          {/* Action Column with Save => Auto Lock, Lock => OTP, and Delete */}
                          <td
                            style={{
                              padding: '0.45rem 0.5rem',
                              textAlign: 'center',
                              border: '1px solid #e2e8f0',
                              whiteSpace: 'nowrap',
                              position: 'sticky',
                              right: 0,
                              backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                              boxShadow: '-3px 0 6px rgba(0, 0, 0, 0.06)',
                              zIndex: 1
                            }}
                          >
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', justifyContent: 'center' }}>
                              {/* 1. Save Button: Active when unlocked, Auto-Locks on Save */}
                              <button
                                type="button"
                                onClick={() => handleSaveItem(item.itemId)}
                                disabled={rowLocked}
                                style={{
                                  backgroundColor: rowLocked ? '#f8fafc' : '#fff1f2',
                                  color: rowLocked ? '#94a3b8' : '#e11d48',
                                  border: rowLocked ? '1.5px solid #cbd5e1' : '1.5px solid #e11d48',
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '6px',
                                  fontWeight: 700,
                                  fontSize: '0.8rem',
                                  cursor: rowLocked ? 'not-allowed' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  opacity: rowLocked ? 0.6 : 1,
                                  boxShadow: rowLocked ? 'none' : '0 1px 2px rgba(225, 29, 72, 0.15)',
                                  transition: 'all 0.15s ease'
                                }}
                                title={rowLocked ? "Locked - Unlock to save changes" : "Save changes & Auto-Lock"}
                              >
                                <Save size={13} /> Save
                              </button>

                              {/* 2. Lock / Unlock Button */}
                              <button
                                type="button"
                                onClick={() => handleRowLockClick(item)}
                                style={{
                                  backgroundColor: rowLocked ? '#fef2f2' : '#f0fdf4',
                                  color: rowLocked ? '#dc2626' : '#16a34a',
                                  border: rowLocked ? '1.5px solid #f87171' : '1.5px solid #16a34a',
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '6px',
                                  fontWeight: 700,
                                  fontSize: '0.8rem',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                                  transition: 'all 0.15s ease'
                                }}
                                title={rowLocked ? "Locked. Click to Unlock" : "Click to Lock"}
                              >
                                {rowLocked ? <Lock size={13} color="#dc2626" /> : <Unlock size={13} color="#16a34a" />}
                                <span>{rowLocked ? 'Unlock' : 'Lock'}</span>
                              </button>

                              {/* 3. Delete Button */}
                              <button
                                type="button"
                                disabled={rowLocked}
                                onClick={() => handleDeleteItem(item.itemId)}
                                style={{
                                  backgroundColor: rowLocked ? '#fef2f2' : '#fee2e2',
                                  color: rowLocked ? '#f87171' : '#b91c1c',
                                  border: rowLocked ? '1.5px solid #fca5a5' : '1.5px solid #ef4444',
                                  padding: '0.35rem 0.6rem',
                                  borderRadius: '6px',
                                  cursor: rowLocked ? 'not-allowed' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  opacity: rowLocked ? 0.65 : 1,
                                  boxShadow: rowLocked ? 'none' : '0 1px 2px rgba(220, 38, 38, 0.15)',
                                  transition: 'all 0.15s ease'
                                }}
                                title={rowLocked ? "Unlock to delete" : `Delete ${item.itemName}`}
                              >
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===================== TAB 2: CONTRACTOR CODE TABLE (1 to 5 Typing) ===================== */}
          {activeTab === 'contractors' && (
            <div>
              {/* Header Info */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f1f5f9',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                    Contractor Code Table (1 to 5)
                  </h3>
                  <div style={{ fontSize: '0.825rem', color: '#64748b', marginTop: '2px' }}>
                    Enter contractor / supplier agency names for Contractor Codes 1 to 5.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleSaveAll()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: isLocked ? '#94a3b8' : '#2563eb',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1.1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: isLocked ? 'not-allowed' : 'pointer',
                      opacity: isLocked ? 0.6 : 1,
                      boxShadow: isLocked ? 'none' : '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                  >
                    <Save size={16} /> 💾 Save Contractor Codes
                  </button>

                  <button
                    type="button"
                    onClick={handleInitiateReset}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#fef2f2',
                      color: '#b91c1c',
                      border: '1.5px solid #f87171',
                      padding: '0.5rem 0.95rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(239, 68, 68, 0.15)',
                      transition: 'all 0.15s ease'
                    }}
                    title="Reset protected by rajaji.gh@gmail.com OTP (Date, Password & Time required)"
                  >
                    <Lock size={14} color="#dc2626" /> Reset (Locked)
                  </button>
                </div>
              </div>

              {/* Contractor Code Table */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.925rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', width: '110px', textAlign: 'center' }}>
                        Contractor Code
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'left', minWidth: '320px' }}>
                        Contractor Name / Supplier Name
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '130px' }}>
                        Assigned Items
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '140px' }}>
                        Daily Sheet
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {contractors.map((c) => {
                      const count = getAssignedCount(c.code);
                      const badgeColors = {
                        1: { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd' },
                        2: { bg: '#e0f2fe', text: '#0369a1', border: '#7dd3fc' },
                        3: { bg: '#e0e7ff', text: '#4338ca', border: '#a5b4fc' },
                        4: { bg: '#f3e8ff', text: '#6b21a8', border: '#d8b4fe' },
                        5: { bg: '#fce7f3', text: '#9d174d', border: '#fbcfe8' }
                      };
                      const color = badgeColors[c.code] || { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' };

                      return (
                        <tr
                          key={c.code}
                          style={{
                            backgroundColor: '#ffffff',
                            borderBottom: '1px solid #e2e8f0',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          {/* Contractor Code */}
                          <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                backgroundColor: color.bg,
                                color: color.text,
                                border: `1px solid ${color.border}`,
                                padding: '0.35rem 0.75rem',
                                borderRadius: '6px',
                                fontWeight: 800,
                                fontSize: '0.85rem'
                              }}
                            >
                              Code {c.code}
                            </span>
                          </td>

                          {/* 1=Typing, 2=Typing, 3=Typing, 4=Typing, 5=Typing */}
                          <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontWeight: 700, color: '#64748b', fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                                {c.code} =
                              </span>
                              <input
                                type="text"
                                disabled={isLocked}
                                value={c.name || ''}
                                onChange={(e) => handleContractorChange(c.code, 'name', e.target.value)}
                                placeholder={`Enter Contractor ${c.code} Name...`}
                                style={{
                                  width: '100%',
                                  padding: '0.55rem 0.75rem',
                                  borderRadius: '6px',
                                  border: '1.5px solid #94a3b8',
                                  fontSize: '0.95rem',
                                  fontWeight: 600,
                                  color: isLocked ? '#64748b' : '#0f172a',
                                  backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                                  cursor: isLocked ? 'not-allowed' : 'auto'
                                }}
                              />
                            </div>
                          </td>

                          {/* Assigned Items Count */}
                          <td style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                backgroundColor: count > 0 ? '#eff6ff' : '#f1f5f9',
                                color: count > 0 ? '#1d4ed8' : '#64748b',
                                border: count > 0 ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                                padding: '0.3rem 0.65rem',
                                borderRadius: '999px',
                                fontWeight: 700,
                                fontSize: '0.85rem'
                              }}
                            >
                              {count} {count === 1 ? 'Item' : 'Items'}
                            </span>
                          </td>

                          {/* Direct Print A4 Link */}
                          <td style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <button
                              type="button"
                              onClick={() => {
                                handleSaveAll();
                                if (onOpenContractorSheet) {
                                  onOpenContractorSheet(c.code);
                                }
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                backgroundColor: '#0f172a',
                                color: '#ffffff',
                                border: 'none',
                                padding: '0.4rem 0.75rem',
                                borderRadius: '6px',
                                fontWeight: 600,
                                fontSize: '0.825rem',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                              title={`Open Daily Requirement A4 Sheet for Contractor ${c.code}`}
                            >
                              <Printer size={13} /> View A4
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Instructions Guide */}
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px dashed #cbd5e1',
                  fontSize: '0.85rem',
                  color: '#475569'
                }}
              >
                <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem' }}>
                  📌 Notes:
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', lineHeight: '1.5' }}>
                  <li>You can enter supplier/agency names for Contractor Codes 1 to 5.</li>
                  <li>Click <strong>"Save Contractor Codes"</strong> after entering the names.</li>
                  <li>In "Food Item–Supplier Assignment", map each diet item to the corresponding Contractor Code.</li>
                  <li>The entered names will automatically reflect in all Contractor A4 print sheets and reports.</li>
                </ul>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.85rem 1.5rem',
            backgroundColor: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Govt Hospital Virudhachalam • Diet Management System (Table: <code>diet_item_supplier_assignments</code>)
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>

            {/* Save All Button: Disabled when locked */}
            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                if (isLocked) {
                  alert('இந்த பிரிவு லாக் செய்யப்பட்டுள்ளது இந்த லாக்கை ஓப்பன் செய்தால் மட்டுமே மாற்ற இயலும்');
                  setShowOtpModal(true);
                  if (!otpSent) handleRequestOtp();
                  return;
                }
                handleSaveAll(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: isLocked ? '#94a3b8' : '#2563eb',
                color: 'white',
                border: 'none',
                padding: '0.5rem 1.25rem',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: isLocked ? 'not-allowed' : 'pointer',
                opacity: isLocked ? 0.65 : 1,
                boxShadow: isLocked ? 'none' : '0 2px 4px rgba(37, 99, 235, 0.25)'
              }}
              title={isLocked ? "Unlock to save changes" : "Save All & Auto-Lock"}
            >
              <Save size={16} /> Save All
            </button>

            {/* Cyan Unlock / Green Lock Button */}
            <button
              type="button"
              onClick={handleToggleLock}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: isLocked ? '#0284c7' : '#059669',
                color: '#ffffff',
                border: 'none',
                padding: '0.5rem 1.4rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: 'pointer',
                boxShadow: isLocked ? '0 3px 8px rgba(2, 132, 199, 0.45)' : '0 3px 8px rgba(5, 150, 105, 0.45)',
                transition: 'all 0.15s ease'
              }}
              title={isLocked ? 'Click to Unlock and edit items' : 'Click to Lock items and prevent accidental changes'}
            >
              {isLocked ? <Unlock size={17} /> : <Lock size={17} />}
              <span>{isLocked ? 'Unlock' : 'Lock'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.5rem 1.1rem',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.9rem',
                color: '#334155',
                cursor: 'pointer'
              }}
            >
              Close
            </button>
          </div>
        </div>

      </div>

      {/* ===================== OTP AUTHORIZATION MODAL FOR rajaji.gh@gmail.com ===================== */}
      {showOtpModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(5px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '480px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              border: '1.5px solid #cbd5e1'
            }}
          >
            {/* Header */}
            <div
              style={{
                backgroundColor: '#0f3b8c',
                color: '#ffffff',
                padding: '1.25rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '2px solid #0b2d6b'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.15)', padding: '0.5rem', borderRadius: '8px', display: 'flex' }}>
                  <KeyRound size={22} color="#fbbf24" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                    Lock Authorization (OTP)
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '2px' }}>
                    Enter OTP to unlock items
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowOtpModal(false);
                  setOtpInput('');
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
                To unlock and modify diet items, enter the 6-digit OTP code sent to <strong>rajaji.gh@gmail.com</strong>. Once verified, <strong>all item locks on this page will be unlocked</strong>.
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
                  <span>OTP sent to rajaji.gh@gmail.com!</span>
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
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: 0
                    }}
                  >
                    <RefreshCw size={13} className={otpSending ? 'animate-spin' : ''} />
                    {otpSending ? 'Sending OTP...' : otpCountdown > 0 ? `Resend OTP in ${otpCountdown}s` : 'Resend OTP'}
                  </button>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Valid for 10 minutes</span>
                </div>

                {/* Modal Buttons */}
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOtpModal(false);
                      setOtpInput('');
                      setOtpError('');
                    }}
                    style={{
                      flex: 1,
                      padding: '0.75rem',
                      backgroundColor: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontWeight: 700,
                      color: '#475569',
                      fontSize: '0.9rem',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={otpVerifying || !otpInput.trim()}
                    style={{
                      flex: 2,
                      padding: '0.75rem',
                      backgroundColor: otpInput.trim() ? '#16a34a' : '#94a3b8',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.95rem',
                      cursor: otpInput.trim() && !otpVerifying ? 'pointer' : 'not-allowed',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 4px 6px -1px rgba(22, 163, 74, 0.3)'
                    }}
                  >
                    <Unlock size={17} />
                    {otpVerifying ? 'Verifying OTP...' : 'Verify & Unlock All'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===================== RESET SECURITY AUTHORIZATION MODAL (Date • Password/OTP • Time) ===================== */}
      {showResetAuthModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(5px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '520px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              border: '2px solid #ef4444'
            }}
          >
            {/* Header */}
            <div
              style={{
                backgroundColor: '#b91c1c',
                color: '#ffffff',
                padding: '1.25rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '2px solid #991b1b'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.2)', padding: '0.5rem', borderRadius: '8px', display: 'flex' }}>
                  <ShieldAlert size={24} color="#fbbf24" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                    Reset Authorization Required
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#fecaca', marginTop: '2px' }}>
                    Date, Password & Time Verification
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowResetAuthModal(false);
                  setResetOtpInput('');
                  setResetOtpError('');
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
              
              {/* Question Banner requested by user: "செய்யட்டுமா? you are sure?" */}
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '2px dashed #ef4444',
                  borderRadius: '10px',
                  padding: '0.85rem 1rem',
                  marginBottom: '1.25rem',
                  textAlign: 'center',
                  boxShadow: '0 2px 4px rgba(239, 68, 68, 0.1)'
                }}
              >
                <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#b91c1c', letterSpacing: '0.3px' }}>
                  ❓ செய்யட்டுமா? you are sure?
                </div>
                <div style={{ fontSize: '0.8rem', color: '#7f1d1d', marginTop: '3px', fontWeight: 600 }}>
                  தொழிற்சாலை முன்னிருப்பு நிலைக்கு மீட்டமைக்க உறுதியாக விரும்புகிறீர்களா?
                </div>
              </div>

              {/* DATE & TIME & EMAIL INFO BOX */}
              <div
                style={{
                  backgroundColor: '#fff1f2',
                  border: '1.5px solid #fecdd3',
                  borderRadius: '10px',
                  padding: '1rem',
                  marginBottom: '1.25rem'
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  {/* Current Date */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #ffe4e6' }}>
                    <Calendar size={18} color="#e11d48" />
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#881337', fontWeight: 700 }}>DATE:</div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>{currentDateStr}</div>
                    </div>
                  </div>

                  {/* Current Time */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #ffe4e6' }}>
                    <Clock size={18} color="#e11d48" />
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#881337', fontWeight: 700 }}>TIME:</div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>{currentTimeStr}</div>
                    </div>
                  </div>
                </div>

                {/* Authorized Email */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #ffe4e6' }}>
                  <Mail size={18} color="#e11d48" />
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#881337', fontWeight: 700 }}>AUTHORIZED EMAIL:</div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>rajaji.gh@gmail.com</div>
                  </div>
                </div>
              </div>

              {/* Warning Notice */}
              <div
                style={{
                  fontSize: '0.85rem',
                  color: '#475569',
                  lineHeight: '1.5',
                  marginBottom: '1.25rem',
                  padding: '0.6rem 0.85rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: '6px',
                  borderLeft: '3px solid #b91c1c'
                }}
              >
                ⚠️ <strong>Security Notice:</strong> Food items are locked. To reset, enter the 6-digit password/OTP sent to <strong>rajaji.gh@gmail.com</strong>.
              </div>

              {/* Error Banner */}
              {resetOtpError && (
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
                  <span>{resetOtpError}</span>
                </div>
              )}

              {/* Sent Banner */}
              {resetOtpSent && (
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
                  <span>Security OTP sent to rajaji.gh@gmail.com!</span>
                </div>
              )}

              {/* OTP Form */}
              <form onSubmit={handleVerifyAndExecuteReset}>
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
                    Enter 6-Digit Password / OTP Code:
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    autoFocus
                    placeholder="• • • • • •"
                    value={resetOtpInput}
                    onChange={(e) => setResetOtpInput(e.target.value.replace(/\D/g, ''))}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      fontSize: '1.5rem',
                      letterSpacing: '0.5rem',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: '#0f172a',
                      borderRadius: '8px',
                      border: '2px solid #ef4444',
                      outline: 'none',
                      backgroundColor: '#fff5f5',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <button
                    type="button"
                    onClick={handleRequestResetOtp}
                    disabled={resetOtpSending || resetOtpCountdown > 0}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: resetOtpCountdown > 0 ? '#94a3b8' : '#b91c1c',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: resetOtpCountdown > 0 ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: 0
                    }}
                  >
                    <RefreshCw size={13} className={resetOtpSending ? 'animate-spin' : ''} />
                    {resetOtpSending ? 'Sending OTP...' : resetOtpCountdown > 0 ? `Resend OTP in ${resetOtpCountdown}s` : 'Resend OTP'}
                  </button>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Valid for 10 minutes</span>
                </div>

                {/* Modal Buttons */}
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowResetAuthModal(false);
                      setResetOtpInput('');
                      setResetOtpError('');
                    }}
                    style={{
                      flex: 1,
                      padding: '0.75rem',
                      backgroundColor: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontWeight: 700,
                      color: '#475569',
                      fontSize: '0.9rem',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetOtpVerifying || !resetOtpInput.trim()}
                    style={{
                      flex: 2,
                      padding: '0.75rem',
                      backgroundColor: resetOtpInput.trim() ? '#b91c1c' : '#94a3b8',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.95rem',
                      cursor: resetOtpInput.trim() && !resetOtpVerifying ? 'pointer' : 'not-allowed',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 4px 6px -1px rgba(185, 28, 28, 0.3)'
                    }}
                  >
                    <KeyRound size={17} />
                    {resetOtpVerifying ? 'Verifying...' : 'Verify OTP & Authorize Reset'}
                  </button>
                </div>
              </form>

            </div>
          </div>
        </div>
      )}

      {/* Chilli Grinding Set Breakdown Modal */}
      <ChilliGrindingBreakdownModal
        isOpen={showChilliSetBreakdown}
        onClose={() => setShowChilliSetBreakdown(false)}
        selectedDate={new Date().toISOString().slice(0, 10)}
        setCount={1}
        onSetCountChange={() => {}}
      />

      {/* Centered Save Toast for immediate visual confirmation ("all message display in center") */}
      {saveSuccessMsg && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 99999999,
            backgroundColor: '#065f46',
            color: '#ffffff',
            padding: '1.25rem 2.2rem',
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '0.75rem',
            fontWeight: 900,
            fontSize: '1.12rem',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            border: '3px solid #34d399',
            pointerEvents: 'none'
          }}
        >
          <Check size={26} color="#34d399" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}
    </div>
  );
}
