/**
 * பொறியல் காய்கறி (Poriyal Vegetable) Helper
 * அரசு மருத்துவமனை, விருத்தாசலம் - உணவுத் தயாரிப்பு மேலாண்மை
 *
 * Head: பொறியல் காய்கறி
 * One Diet Qty: 0.100 Kg (100 கிராம்)
 * நிர்ணயிக்கப்பட்ட விலை (Agreed Uniform Rate): ₹19/- / கிலோ
 *
 * ஒப்பந்ததாரர்களுக்கான கால அட்டவணை (Monthly Date-Based Schedule):
 * 1. ஒவ்வொரு மாதமும் 1ஆம் தேதி முதல் 15ஆம் தேதி வரை (1st to 15th of every month):
 *    - ஒப்பந்ததாரர்: திரு. ஜாமூனாளி (Jamunali JM - Contractor 2)
 *    - விலை: ₹19/- / கிலோ
 *    - தகுதியான 10 காய்கறிகளில் ஏதேனும் ஒன்றைத் தினமும் மாற்றி மாற்றி வழங்க வேண்டும்.
 *
 * 2. ஒவ்வொரு மாதமும் 16ஆம் தேதி முதல் மாத இறுதி வரை (16th to Last Day of month - 28/29/30/31):
 *    - ஒப்பந்ததாரர்: திரு. பி. சீனிவாசன் (Srinivasan B - Contractor 1)
 *    - விலை: ₹19/- / கிலோ
 *    - தகுதியான 10 காய்கறிகளில் ஏதேனும் ஒன்றைத் தினமும் மாற்றி மாற்றி வழங்க வேண்டும்.
 */

export const PORIYAL_PER_PERSON_QTY = 0.100; // 0.100 Kg = 100 grams
export const PORIYAL_UNIFORM_RATE = 19; // ₹19/- per Kg for all eligible Poriyal vegetables

// 10 Eligible Poriyal Vegetables approved by both contractors at ₹19/Kg
export const ELIGIBLE_10_PORIYAL_VEGETABLES_BASE = [
  { id: 'broad_beans', serialNo: 1, name: 'அவரைக்காய்', nameEn: 'Broad Beans', rate: PORIYAL_UNIFORM_RATE },
  { id: 'drumstick', serialNo: 2, name: 'முருங்கைக்காய்', nameEn: 'Drumstick', rate: PORIYAL_UNIFORM_RATE },
  { id: 'potato', serialNo: 3, name: 'உருளைக்கிழங்கு', nameEn: 'Potato', rate: PORIYAL_UNIFORM_RATE },
  { id: 'beetroot', serialNo: 4, name: 'பீட்ரூட்', nameEn: 'Beetroot', rate: PORIYAL_UNIFORM_RATE },
  { id: 'cluster_beans', serialNo: 5, name: 'கொத்தவரங்காய்', nameEn: 'Cluster Beans', rate: PORIYAL_UNIFORM_RATE },
  { id: 'chow_chow', serialNo: 6, name: 'சௌசௌ', nameEn: 'Chow Chow', rate: PORIYAL_UNIFORM_RATE },
  { id: 'radish', serialNo: 7, name: 'முள்ளங்கி', nameEn: 'Radish', rate: PORIYAL_UNIFORM_RATE },
  { id: 'ladies_finger', serialNo: 8, name: 'வெண்டைக்காய்', nameEn: 'Ladies Finger', rate: PORIYAL_UNIFORM_RATE },
  { id: 'brinjal', serialNo: 9, name: 'கத்திரிக்காய்', nameEn: 'Brinjal', rate: PORIYAL_UNIFORM_RATE },
  { id: 'snake_gourd', serialNo: 10, name: 'கொத்தலங்காய் (புடலங்காய்)', nameEn: 'Snake Gourd', rate: PORIYAL_UNIFORM_RATE }
];

// Both contractors supply from the 10 eligible vegetables during their respective half-month periods at ₹19/Kg
export const SRINIVASAN_VEGETABLES = ELIGIBLE_10_PORIYAL_VEGETABLES_BASE.map((v, idx) => ({
  ...v,
  contractorCode: 1,
  contractorName: 'Srinivasan B',
  isDefault: idx === 0
}));

export const JAMUNALI_VEGETABLES = ELIGIBLE_10_PORIYAL_VEGETABLES_BASE.map((v, idx) => ({
  ...v,
  contractorCode: 2,
  contractorName: 'Jamunali JM',
  isDefault: idx === 0
}));

export const ALL_PORIYAL_VEGETABLES = ELIGIBLE_10_PORIYAL_VEGETABLES_BASE;

// Tamil day names
export const TAMIL_DAY_NAMES = [
  'ஞாயிறு',   // 0 - Sunday
  'திங்கள்',   // 1 - Monday
  'செவ்வாய்', // 2 - Tuesday
  'புதன்',    // 3 - Wednesday
  'வியாழன்',  // 4 - Thursday
  'வெள்ளி',   // 5 - Friday
  'சனி'       // 6 - Saturday
];

export const ENGLISH_DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
];

/**
 * Given a date (YYYY-MM-DD, DD/MM/YYYY, or Date object), determine:
 * - dayOfMonth (1..31) and lastDayOfMonth (28, 29, 30, or 31)
 * - isJamunaliDay: true for 1st to 15th of the month (திரு. ஜாமூனாளி)
 * - isSrinivasanDay: true for 16th to Last Day of the month (திரு. பி. சீனிவாசன்)
 * - contractorCode & contractorName
 * - defaultVegetable (automatically rotated daily among the 10 eligible vegetables at ₹19/Kg)
 * - availableVegetables (all 10 eligible vegetables at ₹19/Kg)
 */
export const getPoriyalConfigForDate = (dateInput) => {
  let dateObj;
  if (!dateInput) {
    dateObj = new Date();
  } else if (typeof dateInput === 'string') {
    const clean = dateInput.trim().split('T')[0];
    const parts = clean.split(/[-/]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      } else {
        dateObj = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
    } else {
      dateObj = new Date(dateInput);
    }
  } else {
    dateObj = new Date(dateInput);
  }

  if (isNaN(dateObj.getTime())) {
    dateObj = new Date();
  }

  const dayOfWeek = dateObj.getDay(); // 0 = Sun .. 6 = Sat
  const dayOfMonth = dateObj.getDate(); // 1 .. 31
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1;
  const lastDayOfMonth = new Date(year, month, 0).getDate(); // 28, 29, 30, or 31

  const dayNameTamil = `${dayOfMonth}-ஆம் தேதி (${TAMIL_DAY_NAMES[dayOfWeek]})`;
  const dayNameEn = `Day ${dayOfMonth} (${ENGLISH_DAY_NAMES[dayOfWeek]})`;

  // Monthly Date-Based Rule:
  // 1st to 15th of every month -> திரு. ஜாமூனாளி (Jamunali JM, Contractor 2)
  // 16th to End of month (28/29/30/31) -> திரு. பி. சீனிவாசன் (Srinivasan B, Contractor 1)
  const isJamunaliDay = dayOfMonth >= 1 && dayOfMonth <= 15;
  const isSrinivasanDay = dayOfMonth >= 16;

  const contractorCode = isJamunaliDay ? 2 : 1;
  const contractorName = isJamunaliDay ? 'Jamunali JM' : 'Srinivasan B';
  const contractorNameTamil = isJamunaliDay ? 'திரு. ஜாமூனாளி' : 'திரு. பி. சீனிவாசன்';
  const contractorShortName = isJamunaliDay ? 'Contractor 2 (1–15 தேதி)' : `Contractor 1 (16–${lastDayOfMonth} தேதி)`;
  const schedulePeriodLabel = isJamunaliDay
    ? '1ஆம் தேதி முதல் 15ஆம் தேதி வரை – திரு. ஜாமூனாளி (₹19/கிலோ)'
    : `16ஆம் தேதி முதல் ${lastDayOfMonth}ஆம் தேதி வரை – திரு. பி. சீனிவாசன் (₹19/கிலோ)`;

  // Daily rotation across the 10 eligible vegetables so the same vegetable is not repeated consecutively
  const rotationIndex = (dayOfMonth - 1) % ELIGIBLE_10_PORIYAL_VEGETABLES_BASE.length;

  const availableVegetables = ELIGIBLE_10_PORIYAL_VEGETABLES_BASE.map((v, idx) => ({
    ...v,
    rate: PORIYAL_UNIFORM_RATE,
    contractorCode,
    contractorName,
    isDefault: idx === rotationIndex
  }));

  const defaultVegetable = availableVegetables[rotationIndex] || availableVegetables[0];

  return {
    dayOfWeek,
    dayOfMonth,
    lastDayOfMonth,
    dayNameTamil,
    dayNameEn,
    isJamunaliDay,
    isSrinivasanDay,
    contractorCode,
    contractorName,
    contractorNameTamil,
    contractorShortName,
    schedulePeriodLabel,
    availableVegetables,
    defaultVegetable
  };
};

/**
 * Retrieve saved Poriyal vegetable selection for a specific date,
 * or return the auto-rotated daily vegetable at ₹19/Kg with the date's scheduled contractor.
 */
export const getStoredPoriyalSelection = (dateStr) => {
  const config = getPoriyalConfigForDate(dateStr);
  const def = config.defaultVegetable;

  try {
    const raw = localStorage.getItem(`gh_poriyal_veg_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.vegId || parsed.id)) {
        const targetId = parsed.vegId || parsed.id;
        const match = config.availableVegetables.find(v => v.id === targetId) || def;
        const savedContractorCode = parsed.contractorCode === 1 || parsed.contractorCode === 2
          ? parsed.contractorCode
          : config.contractorCode;
        const savedContractorName = savedContractorCode === 1 ? 'Srinivasan B' : 'Jamunali JM';
        const savedRate = parsed.rate !== undefined && !isNaN(parseFloat(parsed.rate)) && parseFloat(parsed.rate) > 0
          ? parseFloat(parsed.rate)
          : PORIYAL_UNIFORM_RATE;
        const savedCustomQty = parsed.customQty !== undefined && parsed.customQty !== null && parsed.customQty !== '' && !isNaN(parseFloat(parsed.customQty))
          ? parseFloat(parsed.customQty)
          : null;
        return {
          ...match,
          vegId: match.id,
          id: match.id,
          vegName: match.name,
          name: match.name,
          vegNameEn: match.nameEn,
          nameEn: match.nameEn,
          rate: savedRate,
          customQty: savedCustomQty,
          isCustomOverride: match.id !== def.id || savedContractorCode !== config.contractorCode,
          dayNameTamil: config.dayNameTamil,
          dayNameEn: config.dayNameEn,
          contractorCode: savedContractorCode,
          contractorName: savedContractorName,
          contractorNameTamil: savedContractorCode === 2 ? 'திரு. ஜாமூனாளி' : 'திரு. பி. சீனிவாசன்',
          schedulePeriodLabel: config.schedulePeriodLabel,
          perPersonQty: PORIYAL_PER_PERSON_QTY
        };
      }
    }
  } catch (e) {
    console.error('Error reading stored poriyal selection', e);
  }

  return {
    ...def,
    vegId: def.id,
    id: def.id,
    vegName: def.name,
    name: def.name,
    vegNameEn: def.nameEn,
    nameEn: def.nameEn,
    rate: PORIYAL_UNIFORM_RATE,
    customQty: null,
    isCustomOverride: false,
    dayNameTamil: config.dayNameTamil,
    dayNameEn: config.dayNameEn,
    contractorCode: config.contractorCode,
    contractorName: config.contractorName,
    contractorNameTamil: config.contractorNameTamil,
    schedulePeriodLabel: config.schedulePeriodLabel,
    perPersonQty: PORIYAL_PER_PERSON_QTY
  };
};

/**
 * Save Poriyal vegetable selection for a date
 */
export const saveStoredPoriyalSelection = (dateStr, selection) => {
  try {
    const config = getPoriyalConfigForDate(dateStr);
    const targetId = selection?.vegId || selection?.id || config.defaultVegetable.id;
    const match = config.availableVegetables.find(v => v.id === targetId) || config.defaultVegetable;
    const savedContractorCode = selection?.contractorCode === 1 || selection?.contractorCode === 2 || String(selection?.contractorCode) === '1' || String(selection?.contractorCode) === '2'
      ? Number(selection.contractorCode)
      : config.contractorCode;
    const savedContractorName = savedContractorCode === 1 ? 'Srinivasan B' : 'Jamunali JM';
    const savedRate = selection?.rate !== undefined && !isNaN(parseFloat(selection.rate)) && parseFloat(selection.rate) > 0
      ? parseFloat(selection.rate)
      : PORIYAL_UNIFORM_RATE;
    const savedCustomQty = selection?.customQty !== undefined && selection?.customQty !== null && selection?.customQty !== '' && !isNaN(parseFloat(selection.customQty))
      ? parseFloat(selection.customQty)
      : null;

    const payload = {
      date: dateStr,
      vegId: match.id,
      id: match.id,
      vegName: match.name,
      name: match.name,
      vegNameEn: match.nameEn,
      nameEn: match.nameEn,
      rate: savedRate,
      customQty: savedCustomQty,
      contractorCode: savedContractorCode,
      contractorName: savedContractorName,
      isCustomOverride: match.id !== config.defaultVegetable.id || savedContractorCode !== config.contractorCode,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(`gh_poriyal_veg_${dateStr}`, JSON.stringify(payload));
    return payload;
  } catch (e) {
    console.error('Error saving stored poriyal selection', e);
    return null;
  }
};

/**
 * Get Poriyal lock state for a date
 */
export const getStoredPoriyalLock = (dateStr) => {
  try {
    return localStorage.getItem(`gh_poriyal_veg_locked_${dateStr}`) === 'true';
  } catch (e) {
    return false;
  }
};

/**
 * Save Poriyal lock state for a date
 */
export const saveStoredPoriyalLock = (dateStr, isLocked) => {
  try {
    localStorage.setItem(`gh_poriyal_veg_locked_${dateStr}`, isLocked ? 'true' : 'false');
    return !!isLocked;
  } catch (e) {
    return false;
  }
};

import { finishLessDecimal } from './activePatientsHelper';

/**
 * Calculate Poriyal supplies for a date and patient count using FINISH LESS decimal precision
 */
export const calculatePoriyalSupplies = (totalDietPatients, dateStr, currentSelection = null) => {
  const config = getPoriyalConfigForDate(dateStr);
  const rawSelected = currentSelection || getStoredPoriyalSelection(dateStr);
  const matchedVeg = config.availableVegetables.find(v => v.id === (rawSelected?.id || rawSelected?.vegId)) || config.defaultVegetable;

  const contractorCode = rawSelected?.contractorCode === 1 || rawSelected?.contractorCode === 2 || String(rawSelected?.contractorCode) === '1' || String(rawSelected?.contractorCode) === '2'
    ? Number(rawSelected.contractorCode)
    : config.contractorCode;
  const contractorName = contractorCode === 1 ? 'Srinivasan B' : 'Jamunali JM';
  const contractorNameTamil = contractorCode === 2 ? 'திரு. ஜாமூனாளி' : 'திரு. பி. சீனிவாசன்';

  const patientCount = Math.max(0, parseInt(totalDietPatients, 10) || 0);
  const autoQty = finishLessDecimal(patientCount * PORIYAL_PER_PERSON_QTY);
  const parsedCustom = rawSelected?.customQty !== undefined && rawSelected?.customQty !== null && rawSelected?.customQty !== ''
    ? parseFloat(rawSelected.customQty)
    : NaN;
  const hasCustomQty = !isNaN(parsedCustom) && (patientCount > 0 ? parsedCustom > 0 : parsedCustom >= 0);
  const totalQty = hasCustomQty ? finishLessDecimal(parsedCustom) : autoQty;
  const rate = rawSelected?.rate !== undefined && !isNaN(parseFloat(rawSelected.rate)) && parseFloat(rawSelected.rate) > 0
    ? parseFloat(rawSelected.rate)
    : PORIYAL_UNIFORM_RATE;
  const totalAmount = parseFloat((totalQty * rate).toFixed(2));

  return {
    itemId: 998,
    serialNo: 98,
    head: 'காய்கறி',
    itemName: matchedVeg.name ? `காய்கறி (${matchedVeg.name})` : 'காய்கறி',
    itemNameEn: 'Vegetables',
    vegetableId: matchedVeg.id,
    vegetableName: matchedVeg.name,
    vegetableNameEn: matchedVeg.nameEn,
    contractorCode: contractorCode,
    contractorName: contractorName,
    contractorNameTamil: contractorNameTamil,
    schedulePeriodLabel: config.schedulePeriodLabel,
    perPersonQty: PORIYAL_PER_PERSON_QTY,
    perPersonQtyFormatted: `${PORIYAL_PER_PERSON_QTY.toFixed(3)} Kg (100g)`,
    unit: 'Kg',
    rate: rate,
    autoQty: autoQty,
    totalQty: totalQty,
    totalQtyFormatted: totalQty.toFixed(3),
    totalAmount: totalAmount,
    totalAmountFormatted: totalAmount.toFixed(2),
    isCustomOverride: !!rawSelected?.isCustomOverride,
    isPoriyal: true
  };
};
