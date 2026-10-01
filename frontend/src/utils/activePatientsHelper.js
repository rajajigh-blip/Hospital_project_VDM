// Verified Active IP Numbers provided by GH Administration
export const VERIFIED_ACTIVE_156_SET = new Set([
  "2026-26764", "2026-26766", "2026-26805", "2026-26780", "2026-26439",
  "2026-26498", "2026-26440", "2026-26409", "2026-25949", "2026-26927",
  "2026-26899", "2026-26079", "2026-26468", "2026-26740", "2026-26648",
  "2026-26640", "2026-26107", "2026-25775", "2026-25857", "2026-24775",
  "2026-27037", "2026-27031", "2026-26889", "2026-26722", "2026-26804",
  "2026-26750", "2026-26747", "2026-26741", "2026-26717", "2026-26675",
  "2026-22816", "2026-26389", "2026-26295", "2026-26051", "2026-26567",
  "2026-26664", "2026-25039", "2026-2149",  "2026-27004", "2026-27168",
  "2026-27174", "2026-26846", "2026-26045", "2026-25642", "2026-25171",
  "2026-27200", "2026-27134", "2026-27162", "2026-27166", "2026-27181",
  "2026-27204", "2026-27279", "2026-27138", "2026-27465", "2026-27121",
  "2026-26913", "2026-26670", "2026-27135", "2026-27088", "2026-27070",
  "2026-27024", "2026-27053", "2026-26632", "2026-27175", "2026-27182",
  "2026-27169", "2026-27184", "2026-27183", "2026-27167", "2026-27154",
  "2026-27150", "2026-27051", "2026-27017", "2026-26709", "2026-27047",
  "2026-26813", "2026-26941", "2026-27018", "2026-27043", "2026-27103",
  "2026-26605", "2026-27028", "2026-27065", "2026-26455", "2026-24326",
  "2026-27066", "2026-27113", "2026-27081", "2026-26975", "2026-26920",
  "2026-26843", "2026-26791", "2026-26989", "2026-26946", "2026-26762",
  "2026-26990", "2026-26943", "2026-26877", "2026-26770", "2026-26759",
  "2026-26857", "2026-26806", "2026-27262", "2026-27272", "2026-27273",
  "2026-27246", "2026-27241", "2026-27240", "2026-27221", "2026-27170",
  "2026-27159", "2026-26478", "2026-27152", "2026-27069", "2026-27029",
  "2026-27050", "2026-26981", "2026-26945", "2026-26875", "2026-26897",
  "2026-26674", "2026-26853", "2026-26814", "2026-25419", "2026-26524",
  "2026-27314", "2026-27315", "2026-27316", "2026-27317", "2026-27318",
  "2026-27319", "2026-27320", "2026-27321", "2026-27322", "2026-27323",
  "2026-27324", "2026-27325", "2026-27326", "2026-27327", "2026-27328",
  "2026-27329", "2026-27330", "2026-27331", "2026-27332", "2026-27333",
  "2026-27334", "2026-27335", "2026-27336", "2026-27337", "2026-27338",
  "2026-27339", "2026-27340", "2026-27341", "2026-27342", "2026-27343"
]);

// Check if a patient is in verified active list, is newly admitted (>= 27339), or has been promoted
export const isTrueActivePatient = (p, promotedSet = null) => {
  if (!p) return false;
  const id = String(p.patientId || p.customPatientId || '').trim();
  if (promotedSet && promotedSet.has && promotedSet.has(id)) return true;
  if (VERIFIED_ACTIVE_156_SET.has(id)) return true;
  const parts = id.split('-');
  const seq = parseInt(parts[1] || parts[0] || '0', 10);
  return seq >= 27339; // Any new admissions
};

// Check if patient is currently active (not discharged)
export const isPatientActive = (p, dischargedIdsSet = null) => {
  if (!p) return false;
  const st = String(p.status || '').trim().toUpperCase();
  const dst = String(p.dischargeStatus || '').trim().toUpperCase();
  if (st === 'DISCHARGED' || st === 'COMPLETED' || dst === 'COMPLETED') return false;
  if (p.dischargeDate && String(p.dischargeDate).trim() !== '' && String(p.dischargeDate).trim() !== '—') return false;
  if (p.dischargeTime && String(p.dischargeTime).trim() !== '' && String(p.dischargeTime).trim() !== '—') return false;

  const id = String(p.patientId || p.customPatientId || '').trim();
  if (id && dischargedIdsSet) {
    const numPart = id.includes('-') ? id.substring(id.lastIndexOf('-') + 1).trim() : id;
    if (dischargedIdsSet.has(id) || dischargedIdsSet.has(numPart)) return false;
  }
  return true;
};

// Check if a patient qualifies for verified active list
export const isPatientInActiveList = (p, promotedSet = null, dischargedIdsSet = null) => {
  if (!isPatientActive(p, dischargedIdsSet)) return false;
  return isTrueActivePatient(p, promotedSet);
};

// Audit log helper for moving patients to Active Patients
export const saveMoveAuditLog = (patientId, previousLocation) => {
  try {
    const txId = `ACT-${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB');
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true });
    
    const entry = {
      patientId: String(patientId).trim(),
      previousLocation: previousLocation || 'Unknown',
      action: 'Moved to Active',
      transactionId: txId,
      dateTime: `${dateStr} ${timeStr}`,
      timestamp: Date.now()
    };

    const existing = JSON.parse(localStorage.getItem('gh_active_move_audit_logs') || '[]');
    existing.unshift(entry);
    localStorage.setItem('gh_active_move_audit_logs', JSON.stringify(existing.slice(0, 500)));
    return entry;
  } catch (e) {
    console.error('Failed to save audit log:', e);
    return null;
  }
};

export const getMoveAuditLogs = () => {
  try {
    return JSON.parse(localStorage.getItem('gh_active_move_audit_logs') || '[]');
  } catch (e) {
    return [];
  }
};

// 35-Item Hospital Diet Master (Govt Hospital Virudhachalam)
export const DIET_ITEM_MASTER = [
  // 1. மஞ்சள்
  {
    itemId: 1,
    serialNo: 1,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'மஞ்சள்',
    itemNameEn: 'Turmeric',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 2. துவரம் பருப்பு
  {
    itemId: 2,
    serialNo: 2,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'துவரம் பருப்பு',
    itemNameEn: 'Toor Dal',
    perPersonQty: 0.050,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 3. மிளகு
  {
    itemId: 3,
    serialNo: 3,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'மிளகு',
    itemNameEn: 'Black Pepper',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 4. சீரகம்
  {
    itemId: 4,
    serialNo: 4,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'சீரகம்',
    itemNameEn: 'Cumin Seeds',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 5. காய்ந்த மிளகாய்
  {
    itemId: 5,
    serialNo: 5,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'காய்ந்த மிளகாய்',
    itemNameEn: 'Dry Red Chilli',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 6. கடுகு
  {
    itemId: 6,
    serialNo: 6,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'கடுகு',
    itemNameEn: 'Mustard Seeds',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 7. புளி – விதை நீக்கியது
  {
    itemId: 7,
    serialNo: 7,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'புளி – விதை நீக்கியது',
    itemNameEn: 'Tamarind (Seedless)',
    perPersonQty: 0.015,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 8. வெந்தயம்
  {
    itemId: 8,
    serialNo: 8,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'வெந்தயம்',
    itemNameEn: 'Fenugreek Seeds',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 9. கடலை எண்ணெய்
  {
    itemId: 9,
    serialNo: 9,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'கடலை எண்ணெய்',
    itemNameEn: 'Groundnut Oil',
    perPersonQty: 0.020,
    wastageRate: 0.0000,
    unit: 'Litre',
    isEgg: false
  },
  // 10. கொத்தமல்லி விதை
  {
    itemId: 10,
    serialNo: 10,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'கொத்தமல்லி விதை',
    itemNameEn: 'Coriander Seeds',
    perPersonQty: 0.002,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 11. ரவை
  {
    itemId: 11,
    serialNo: 11,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'ரவை',
    itemNameEn: 'Rava / Semolina',
    perPersonQty: 0.075,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 12. உப்பு
  {
    itemId: 12,
    serialNo: 12,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'உப்பு',
    itemNameEn: 'Salt',
    perPersonQty: 0.007,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 13. கருப்பு உளுத்தம் பருப்பு
  {
    itemId: 13,
    serialNo: 13,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'கருப்பு உளுத்தம் பருப்பு',
    itemNameEn: 'Black Urad Dal',
    perPersonQty: 0.030,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 14. கருப்பு கொண்டைக்கடலை
  {
    itemId: 14,
    serialNo: 14,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'கருப்பு கொண்டைக்கடலை',
    itemNameEn: 'Black Chickpeas (Kala Chana)',
    perPersonQty: 0.030,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 15. கோதுமை உப்புமா ரவை
  {
    itemId: 15,
    serialNo: 15,
    contractorId: 3,
    contractorName: 'Contractor 3 (மளிகை & எண்ணெய்)',
    itemName: 'கோதுமை உப்புமா ரவை',
    itemNameEn: 'Wheat Upma Rava',
    perPersonQty: 0.075,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 16. கீரை – அரைக்கீரை மட்டும்
  {
    itemId: 16,
    serialNo: 1,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'கீரை – அரைக்கீரை மட்டும்',
    itemNameEn: 'Greens (Araikeerai only)',
    perPersonQty: 0.100,
    wastageRate: 0.1250, // 1/8 (12.5%)
    unit: 'Kg',
    isEgg: false
  },
  // 17. வெங்காயம்  பெல்லாரி
  {
    itemId: 17,
    serialNo: 2,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'வெங்காயம்  பெல்லாரி',
    itemNameEn: 'Bellary Onion',
    perPersonQty: 0.050,
    wastageRate: 0.1250, // 1/8 (12.5%)
    unit: 'Kg',
    isEgg: false
  },
  // 18. கருவேப்பிலை
  {
    itemId: 18,
    serialNo: 3,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'கருவேப்பிலை',
    itemNameEn: 'Curry Leaves',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 19. கொத்தமல்லித்தழை
  {
    itemId: 19,
    serialNo: 4,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'கொத்தமல்லித்தழை',
    itemNameEn: 'Coriander Leaves',
    perPersonQty: 0.001,
    wastageRate: 0.0000,
    unit: 'Kg',
    isEgg: false
  },
  // 20. உருளைக்கிழங்கு
  {
    itemId: 20,
    serialNo: 5,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'உருளைக்கிழங்கு',
    itemNameEn: 'Potato',
    perPersonQty: 0.050,
    wastageRate: 0.1250, // 1/8 (12.5%)
    unit: 'Kg',
    isEgg: false
  },
  // 21. தக்காளி
  {
    itemId: 21,
    serialNo: 6,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'தக்காளி',
    itemNameEn: 'Tomato',
    perPersonQty: 0.050,
    wastageRate: 0.1250, // 1/8 (12.5%)
    unit: 'Kg',
    isEgg: false
  },
  // 22. பீன்ஸ்
  {
    itemId: 22,
    serialNo: 7,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'பீன்ஸ்',
    itemNameEn: 'Beans',
    perPersonQty: 0.025,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 23. கேரட்
  {
    itemId: 23,
    serialNo: 8,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'கேரட்',
    itemNameEn: 'Carrot',
    perPersonQty: 0.025,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 24. சின்ன வெங்காயம்
  {
    itemId: 24,
    serialNo: 9,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'சின்ன வெங்காயம்',
    itemNameEn: 'Small Onion (Shallots)',
    perPersonQty: 0.020,
    wastageRate: 0.1250, // 1/8 (12.5%)
    unit: 'Kg',
    isEgg: false
  },
  // 25. கொத்தவரங்காய்
  {
    itemId: 25,
    serialNo: 10,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'கொத்தவரங்காய்',
    itemNameEn: 'Cluster Beans',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 26. அவரைக்காய்
  {
    itemId: 26,
    serialNo: 11,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'அவரைக்காய்',
    itemNameEn: 'Broad Beans',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 27. சௌசௌ
  {
    itemId: 27,
    serialNo: 12,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'சௌசௌ',
    itemNameEn: 'Chow Chow',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 28. பீட்ரூட்
  {
    itemId: 28,
    serialNo: 13,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'பீட்ரூட்',
    itemNameEn: 'Beetroot',
    perPersonQty: 0.025,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 29. முள்ளங்கி
  {
    itemId: 29,
    serialNo: 14,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'முள்ளங்கி',
    itemNameEn: 'Radish',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 30. முருங்கைக்காய்
  {
    itemId: 30,
    serialNo: 15,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'முருங்கைக்காய்',
    itemNameEn: 'Drumstick',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 31. வெண்டைக்காய்
  {
    itemId: 31,
    serialNo: 16,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'வெண்டைக்காய்',
    itemNameEn: 'Ladies Finger',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 32. கத்திரிக்காய்
  {
    itemId: 32,
    serialNo: 17,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'கத்திரிக்காய்',
    itemNameEn: 'Brinjal',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 33. புடலங்காய்
  {
    itemId: 33,
    serialNo: 18,
    contractorId: 2,
    contractorName: 'Contractor 2 (காய்கறிகள் & கீரை)',
    itemName: 'புடலங்காய்',
    itemNameEn: 'Snake Gourd',
    perPersonQty: 0.050,
    wastageRate: 0.2500, // 1/4 (25%)
    unit: 'Kg',
    isEgg: false
  },
  // 34. வாழைப்பழம் – பூவன்
  {
    itemId: 34,
    serialNo: 1,
    contractorId: 1,
    contractorName: 'Contractor 1 (முட்டை, மசாலா & பழங்கள்)',
    itemName: 'வாழைப்பழம் – பூவன்',
    itemNameEn: 'Banana (Poovan)',
    perPersonQty: 1,
    wastageRate: 0.0000,
    unit: 'No',
    isEgg: false
  },
  // 35. முட்டை
  {
    itemId: 35,
    serialNo: 2,
    contractorId: 1,
    contractorName: 'Contractor 1 (முட்டை, மசாலா & பழங்கள்)',
    itemName: 'முட்டை',
    itemNameEn: 'Egg',
    perPersonQty: 1,
    wastageRate: 0.0000,
    unit: 'No',
    isEgg: false
  }
];

export const DEFAULT_CONTRACTORS = [
  { code: 1, name: 'Contractor 1 (முட்டை, மசாலா & பழங்கள்)', shortName: 'Contractor 1', category: 'முட்டை, பழங்கள் & மசாலா' },
  { code: 2, name: 'Contractor 2 (காய்கறிகள் & கீரை)', shortName: 'Contractor 2', category: 'காய்கறிகள் & கீரை' },
  { code: 3, name: 'Contractor 3 (மளிகை & எண்ணெய்)', shortName: 'Contractor 3', category: 'மளிகை & எண்ணெய்' },
  { code: 4, name: 'Contractor 4', shortName: 'Contractor 4', category: 'கூடுதல் சப்ளையர்' },
  { code: 5, name: 'Contractor 5', shortName: 'Contractor 5', category: 'சிறப்பு சப்ளையர்' }
];

export const DIET_ITEMS_VERSION = 'v3_35_items';

export const getStoredContractors = () => {
  try {
    const raw = localStorage.getItem('gh_diet_contractors_master');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to parse gh_diet_contractors_master', e);
  }
  return DEFAULT_CONTRACTORS;
};

export const saveStoredContractors = (contractors) => {
  try {
    localStorage.setItem('gh_diet_contractors_master', JSON.stringify(contractors));
  } catch (e) {
    console.error('Failed to save gh_diet_contractors_master', e);
  }
};

export const getStoredDietItems = () => {
  try {
    const version = localStorage.getItem('gh_diet_items_version');
    const raw = localStorage.getItem('gh_diet_food_items_master');
    if (raw && version === DIET_ITEMS_VERSION) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to parse gh_diet_food_items_master', e);
  }

  // Auto-migrate to the new 35 items master
  try {
    localStorage.setItem('gh_diet_food_items_master', JSON.stringify(DIET_ITEM_MASTER));
    localStorage.setItem('gh_diet_items_version', DIET_ITEMS_VERSION);
  } catch (e) {
    console.error('Failed to write initial DIET_ITEM_MASTER to localStorage', e);
  }
  return DIET_ITEM_MASTER;
};

export const saveStoredDietItems = (items) => {
  try {
    localStorage.setItem('gh_diet_food_items_master', JSON.stringify(items));
    localStorage.setItem('gh_diet_items_version', DIET_ITEMS_VERSION);
  } catch (e) {
    console.error('Failed to save gh_diet_food_items_master', e);
  }
};

// Helper to compute calculated quantities given Diet Count and Egg Count
export const calculateDietSupplies = (totalDietCount, totalEggCount, customItemsList = null) => {
  const items = (Array.isArray(customItemsList) && customItemsList.length > 0) ? customItemsList : getStoredDietItems();
  return items.map((item, idx) => {
    const count = item.isEgg ? totalEggCount : totalDietCount;
    const qty = Number(item.perPersonQty) || 0;
    const required = count * qty;
    const wRate = Number(item.wastageRate) || 0;
    const wastage = required * wRate;
    const supply = required + wastage;

    const wastageFractionStr = wRate === 0.25 ? '1/4' : (wRate === 0.125 ? '1/8' : (wRate === 0 ? '—' : `${(wRate * 100).toFixed(0)}%`));
    const isNoUnit = item.unit === 'Nos' || item.unit === 'No';

    return {
      slNo: idx + 1,
      ...item,
      count,
      requiredFormatted: isNoUnit ? Math.round(required).toString() : required.toFixed(3),
      wastageFraction: wastageFractionStr,
      wastageFormatted: isNoUnit || wRate === 0 ? '—' : wastage.toFixed(3),
      supplyFormatted: isNoUnit ? Math.round(supply).toString() : supply.toFixed(3),
      requiredVal: required,
      wastageVal: wastage,
      supplyVal: supply
    };
  });
};

