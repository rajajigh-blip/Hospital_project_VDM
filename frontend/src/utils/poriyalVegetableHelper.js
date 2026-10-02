/**
 * பொறியல் காய்கறி (Poriyal Vegetable) Helper
 * அரசு மருத்துவமனை, விருத்தாசலம் - உணவுத் தயாரிப்பு மேலாண்மை
 *
 * Head: பொறியல் காய்கறி
 * One Diet Qty: 0.100 Kg (100 கிராம்)
 *
 * Rules:
 * 1. திங்கள் முதல் வியாழன் வரை (Monday - Thursday):
 *    - Contractor: திரு. ஜாமுனாலி (Jamunali JM)
 *    - Default Item: கொத்தவரங்காய் (Cluster Beans) - ₹19 / kg (குறைந்த விலை)
 *    - Dropdown: Jamunali's 6 vegetables
 *
 * 2. வெள்ளி முதல் ஞாயிறு வரை (Friday - Sunday):
 *    - Contractor: திரு. பி. சீனிவாசன் (Srinivasan B)
 *    - Default Item: உருளைக்கிழங்கு (Potato) - ₹25 / kg (குறைந்த விலை)
 *    - Dropdown: Srinivasan's 4 vegetables
 */

export const PORIYAL_PER_PERSON_QTY = 0.100; // 0.100 Kg = 100 grams

// Master vegetables list by contractor
export const SRINIVASAN_VEGETABLES = [
  { id: 'potato', serialNo: 1, name: 'உருளைக்கிழங்கு', nameEn: 'Potato', rate: 25, contractorCode: 1, contractorName: 'Srinivasan B', isDefault: true },
  { id: 'broad_beans', serialNo: 2, name: 'அவரைக்காய்', nameEn: 'Broad Beans', rate: 30, contractorCode: 1, contractorName: 'Srinivasan B', isDefault: false },
  { id: 'drumstick', serialNo: 3, name: 'முருங்கைக்காய்', nameEn: 'Drumstick', rate: 25, contractorCode: 1, contractorName: 'Srinivasan B', isDefault: false },
  { id: 'beetroot', serialNo: 4, name: 'பீட்ரூட்', nameEn: 'Beetroot', rate: 30, contractorCode: 1, contractorName: 'Srinivasan B', isDefault: false }
];

export const JAMUNALI_VEGETABLES = [
  { id: 'chow_chow', serialNo: 1, name: 'சௌசௌ', nameEn: 'Chow Chow', rate: 25, contractorCode: 2, contractorName: 'Jamunali JM', isDefault: false },
  { id: 'snake_gourd', serialNo: 2, name: 'புடலங்காய்', nameEn: 'Snake Gourd', rate: 23, contractorCode: 2, contractorName: 'Jamunali JM', isDefault: false },
  { id: 'brinjal', serialNo: 3, name: 'கத்திரிக்காய்', nameEn: 'Brinjal', rate: 23, contractorCode: 2, contractorName: 'Jamunali JM', isDefault: false },
  { id: 'ladies_finger', serialNo: 4, name: 'வெண்டைக்காய்', nameEn: 'Ladies Finger', rate: 24, contractorCode: 2, contractorName: 'Jamunali JM', isDefault: false },
  { id: 'radish', serialNo: 5, name: 'முள்ளங்கி', nameEn: 'Radish', rate: 22, contractorCode: 2, contractorName: 'Jamunali JM', isDefault: false },
  { id: 'cluster_beans', serialNo: 6, name: 'கொத்தவரங்காய்', nameEn: 'Cluster Beans', rate: 19, contractorCode: 2, contractorName: 'Jamunali JM', isDefault: true }
];

export const ALL_PORIYAL_VEGETABLES = [
  ...SRINIVASAN_VEGETABLES,
  ...JAMUNALI_VEGETABLES
];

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
 * Given a date (YYYY-MM-DD or Date object), determine:
 * - dayOfWeek (0-6)
 * - isJamunaliDay (Mon-Thu: 1, 2, 3, 4)
 * - isSrinivasanDay (Fri-Sun: 5, 6, 0)
 * - contractorCode & contractorName
 * - defaultVegetable
 * - availableVegetables
 */
export const getPoriyalConfigForDate = (dateInput) => {
  let dateObj;
  if (!dateInput) {
    dateObj = new Date();
  } else if (typeof dateInput === 'string') {
    const parts = dateInput.split('-');
    if (parts.length === 3) {
      dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    } else {
      dateObj = new Date(dateInput);
    }
  } else {
    dateObj = dateInput;
  }

  const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const dayNameTamil = TAMIL_DAY_NAMES[dayOfWeek];
  const dayNameEn = ENGLISH_DAY_NAMES[dayOfWeek];

  // Monday (1) to Thursday (4): Jamunali JM
  // Friday (5), Saturday (6), Sunday (0): Srinivasan B
  const isJamunaliDay = dayOfWeek >= 1 && dayOfWeek <= 4;
  const isSrinivasanDay = !isJamunaliDay;

  const contractorCode = isJamunaliDay ? 2 : 1;
  const contractorName = isJamunaliDay ? 'Jamunali JM' : 'Srinivasan B';
  const contractorShortName = isJamunaliDay ? 'Contractor 2' : 'Contractor 1';
  const availableVegetables = isJamunaliDay ? JAMUNALI_VEGETABLES : SRINIVASAN_VEGETABLES;
  const defaultVegetable = isJamunaliDay
    ? JAMUNALI_VEGETABLES.find(v => v.id === 'cluster_beans')
    : SRINIVASAN_VEGETABLES.find(v => v.id === 'potato');

  return {
    dayOfWeek,
    dayNameTamil,
    dayNameEn,
    isJamunaliDay,
    isSrinivasanDay,
    contractorCode,
    contractorName,
    contractorShortName,
    availableVegetables,
    defaultVegetable
  };
};

/**
 * Retrieve saved Poriyal vegetable selection for a specific date,
 * or return the auto-selected lowest-rate default item.
 */
export const getStoredPoriyalSelection = (dateStr) => {
  const config = getPoriyalConfigForDate(dateStr);
  const def = config.defaultVegetable;

  try {
    const raw = localStorage.getItem(`gh_poriyal_veg_${dateStr}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.vegId) {
        // Find in available vegetables
        const match = config.availableVegetables.find(v => v.id === parsed.vegId);
        if (match) {
          return {
            ...match,
            rate: parsed.rate !== undefined ? parseFloat(parsed.rate) : match.rate,
            isCustomOverride: true,
            dayNameTamil: config.dayNameTamil,
            dayNameEn: config.dayNameEn,
            contractorCode: config.contractorCode,
            contractorName: config.contractorName,
            perPersonQty: PORIYAL_PER_PERSON_QTY
          };
        }
      }
    }
  } catch (e) {
    console.error('Error reading stored poriyal selection', e);
  }

  // Fallback to automatic default
  return {
    ...def,
    isCustomOverride: false,
    dayNameTamil: config.dayNameTamil,
    dayNameEn: config.dayNameEn,
    contractorCode: config.contractorCode,
    contractorName: config.contractorName,
    perPersonQty: PORIYAL_PER_PERSON_QTY
  };
};

/**
 * Save Poriyal vegetable selection for a date
 */
export const saveStoredPoriyalSelection = (dateStr, selection) => {
  try {
    const payload = {
      date: dateStr,
      vegId: selection.vegId || selection.id,
      vegName: selection.vegName || selection.name,
      vegNameEn: selection.vegNameEn || selection.nameEn,
      rate: selection.rate,
      contractorCode: selection.contractorCode,
      contractorName: selection.contractorName,
      isCustomOverride: !!selection.isCustomOverride,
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

/**
 * Calculate Poriyal supplies for a date and patient count
 */
export const calculatePoriyalSupplies = (totalDietPatients, dateStr, currentSelection = null) => {
  const selectedVeg = currentSelection || getStoredPoriyalSelection(dateStr);
  const patientCount = Math.max(0, parseInt(totalDietPatients, 10) || 0);

  const totalQty = parseFloat((patientCount * PORIYAL_PER_PERSON_QTY).toFixed(3));
  const rate = parseFloat(selectedVeg.rate) || 0;
  const totalAmount = parseFloat((totalQty * rate).toFixed(2));

  return {
    itemId: 998,
    serialNo: 98,
    head: 'பொறியல் காய்கறி',
    itemName: `பொறியல் காய்கறி (${selectedVeg.name})`,
    itemNameEn: `Poriyal Vegetable (${selectedVeg.nameEn})`,
    vegetableId: selectedVeg.id,
    vegetableName: selectedVeg.name,
    vegetableNameEn: selectedVeg.nameEn,
    contractorCode: selectedVeg.contractorCode,
    contractorName: selectedVeg.contractorName,
    perPersonQty: PORIYAL_PER_PERSON_QTY,
    perPersonQtyFormatted: `${PORIYAL_PER_PERSON_QTY.toFixed(3)} Kg (100g)`,
    unit: 'Kg',
    rate: rate,
    totalQty: totalQty,
    totalQtyFormatted: totalQty.toFixed(3),
    totalAmount: totalAmount,
    totalAmountFormatted: totalAmount.toFixed(2),
    isCustomOverride: selectedVeg.isCustomOverride,
    isPoriyal: true
  };
};
