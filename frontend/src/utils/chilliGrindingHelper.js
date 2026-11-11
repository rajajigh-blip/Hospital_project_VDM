/**
 * Chilli Grinding Set (மிளகாய் அறவை – செட் அடிப்படையிலான பொருள் பதிவு)
 * Helper definitions, calculations and data structures
 *
 * 1 Set = 22.063 Kg total
 * Contractor 1 (Srinivasan B): 4 items = 20.063 Kg
 * Contractor 2 (Jamunali JM): 2 items = 2.000 Kg
 */

export const CHILLI_GRINDING_ITEMS = [
  {
    itemId: 1001,
    serialNo: 1,
    itemName: 'மிளகாய் அறவை',
    itemNameEn: 'Dry Red Chilli (Grinding)',
    baseQty: 9.000,
    wastageQty: 0.563,
    totalQtyPerSet: 9.563,
    unit: 'Kg',
    contractorId: 1,
    contractorCode: 1,
    contractorName: 'Srinivasan B'
  },
  {
    itemId: 1002,
    serialNo: 2,
    itemName: 'கொத்தமல்லி அறவை',
    itemNameEn: 'Coriander Seeds (Grinding)',
    baseQty: 8.000,
    wastageQty: 0.500,
    totalQtyPerSet: 8.500,
    unit: 'Kg',
    contractorId: 1,
    contractorCode: 1,
    contractorName: 'Srinivasan B'
  },
  {
    itemId: 1003,
    serialNo: 3,
    itemName: 'சீரகம் அறவை',
    itemNameEn: 'Cumin Seeds (Grinding)',
    baseQty: 1.400,
    wastageQty: 0.000,
    totalQtyPerSet: 1.400,
    unit: 'Kg',
    contractorId: 2,
    contractorCode: 2,
    contractorName: 'Jamunali JM'
  },
  {
    itemId: 1004,
    serialNo: 4,
    itemName: 'மிளகு அறவை',
    itemNameEn: 'Black Pepper (Grinding)',
    baseQty: 1.000,
    wastageQty: 0.000,
    totalQtyPerSet: 1.000,
    unit: 'Kg',
    contractorId: 1,
    contractorCode: 1,
    contractorName: 'Srinivasan B'
  },
  {
    itemId: 1005,
    serialNo: 5,
    itemName: 'வெந்தயம் அறவை',
    itemNameEn: 'Fenugreek Seeds (Grinding)',
    baseQty: 0.600,
    wastageQty: 0.000,
    totalQtyPerSet: 0.600,
    unit: 'Kg',
    contractorId: 2,
    contractorCode: 2,
    contractorName: 'Jamunali JM'
  },
  {
    itemId: 1006,
    serialNo: 6,
    itemName: 'மஞ்சள் அறவை',
    itemNameEn: 'Turmeric (Grinding)',
    baseQty: 1.000,
    wastageQty: 0.000,
    totalQtyPerSet: 1.000,
    unit: 'Kg',
    contractorId: 1,
    contractorCode: 1,
    contractorName: 'Srinivasan B'
  }
];

export const TOTAL_SET_WEIGHT_KG = 22.063;

export const CHILLI_SET_MASTER_ITEM = {
  itemId: 999,
  itemName: 'மிளகாய் அறவை',
  itemNameEn: 'Chilli Grinding Set',
  perPersonQty: '1',
  unit: 'Set',
  wastageRate: 0,
  contractorId: 1, // Primary tag
  contractorName: 'Multi-Supplier (Srinivasan B & Jamunali JM)',
  isEgg: false,
  isSet: true,
  totalWeightPerSet: TOTAL_SET_WEIGHT_KG,
  components: CHILLI_GRINDING_ITEMS
};

import { finishLessDecimal } from './activePatientsHelper';

/**
 * Calculate the exact quantities for a given number of sets using FINISH LESS decimal precision
 * @param {number} setCount Number of sets (e.g. 1, 2, 3)
 * @returns {object} Calculated breakdown with totals and per-contractor splits
 */
export const calculateChilliGrindingSupplies = (setCount = 1) => {
  const count = Math.max(0, parseFloat(setCount) || 0);

  const calculatedItems = CHILLI_GRINDING_ITEMS.map((item) => {
    const baseTotal = finishLessDecimal(item.baseQty * count);
    const wastageTotal = item.wastageQty > 0 ? finishLessDecimal(item.wastageQty * count) : 0;
    const supplyTotal = finishLessDecimal(baseTotal + wastageTotal);

    return {
      ...item,
      setCount: count,
      baseTotalVal: baseTotal,
      baseTotalFormatted: baseTotal.toFixed(3),
      wastageTotalVal: wastageTotal,
      wastageTotalFormatted: wastageTotal > 0 ? wastageTotal.toFixed(3) : '—',
      wastageVal: wastageTotal,
      wastageFormatted: wastageTotal > 0 ? wastageTotal.toFixed(3) : '—',
      supplyVal: supplyTotal,
      supplyFormatted: supplyTotal.toFixed(3),
      requiredVal: baseTotal,
      requiredFormatted: baseTotal.toFixed(3)
    };
  });

  const contractor1Items = calculatedItems.filter(i => i.contractorId === 1);
  const contractor2Items = calculatedItems.filter(i => i.contractorId === 2);

  const contractor1Total = finishLessDecimal(contractor1Items.reduce((sum, i) => sum + i.supplyVal, 0));
  const contractor2Total = finishLessDecimal(contractor2Items.reduce((sum, i) => sum + i.supplyVal, 0));
  const totalKg = finishLessDecimal(contractor1Total + contractor2Total);

  return {
    setCount: count,
    totalKgFormatted: totalKg.toFixed(3),
    totalKgVal: totalKg,
    contractor1TotalFormatted: contractor1Total.toFixed(3),
    contractor1TotalVal: contractor1Total,
    contractor2TotalFormatted: contractor2Total.toFixed(3),
    contractor2TotalVal: contractor2Total,
    items: calculatedItems,
    contractor1Items,
    contractor2Items
  };
};

/**
 * LocalStorage helpers for date-wise Chilli Grinding Set counts
 */
export const getStoredChilliGrindingSets = (dateStr) => {
  if (!dateStr) return 0;
  try {
    const val = localStorage.getItem(`gh_chilli_grinding_sets_${dateStr}`);
    return val !== null ? parseInt(val, 10) : 0;
  } catch (e) {
    return 0;
  }
};

export const saveStoredChilliGrindingSets = (dateStr, count) => {
  if (!dateStr) return;
  try {
    localStorage.setItem(`gh_chilli_grinding_sets_${dateStr}`, String(count || 0));
  } catch (e) {
    console.error('Failed to save chilli grinding sets', e);
  }
};

export const getStoredChilliGrindingLock = (dateStr) => {
  if (!dateStr) return false;
  try {
    return localStorage.getItem(`gh_chilli_grinding_locked_${dateStr}`) === 'true';
  } catch (e) {
    return false;
  }
};

export const saveStoredChilliGrindingLock = (dateStr, isLocked) => {
  if (!dateStr) return;
  try {
    localStorage.setItem(`gh_chilli_grinding_locked_${dateStr}`, isLocked ? 'true' : 'false');
  } catch (e) {
    console.error('Failed to save chilli grinding lock', e);
  }
};
