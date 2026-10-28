import { DEFAULT_MASTER_COMPANIES } from './defaultMasterCompanies';

const DEFAULT_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
const EMAIL_OVERRIDES_KEY = 'ghvdm_company_email_overrides_v1';
const LOCAL_MASTER_CACHE_KEY = 'ghvdm_company_master_cache_v1';
const LOCAL_DELETED_IDS_KEY = 'ghvdm_company_deleted_ids_v1';
const ETENDER_MAPPING_STORAGE_KEY = 'ghvdm_etender_company_mappings_v1';
const LEGACY_ETENDER_COMPANIES_KEY = 'ghvdm_etender_companies';

export const getDeletedCompanyIds = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_DELETED_IDS_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
};

export const deleteLocalCompanyRecord = (idOrIds) => {
  try {
    const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
    const deletedSet = getDeletedCompanyIds();
    ids.forEach((id) => {
      if (id != null) deletedSet.add(String(id));
    });
    localStorage.setItem(LOCAL_DELETED_IDS_KEY, JSON.stringify(Array.from(deletedSet)));

    const cachedRaw = JSON.parse(localStorage.getItem(LOCAL_MASTER_CACHE_KEY) || '[]');
    if (Array.isArray(cachedRaw)) {
      const next = cachedRaw.filter((c) => !deletedSet.has(String(c?.id ?? c?.companyId)));
      localStorage.setItem(LOCAL_MASTER_CACHE_KEY, JSON.stringify(next));
    }
  } catch (e) {
    console.warn('Failed to delete local company record:', e);
  }
};

export const formatCompanyCode = (companyOrId) => {
  if (companyOrId === undefined || companyOrId === null || companyOrId === '') return 'COMP-0000';
  if (typeof companyOrId === 'number' || typeof companyOrId === 'string') {
    const str = String(companyOrId).trim().toUpperCase();
    if (str.startsWith('COMP-')) return str;
    const num = Number(str);
    if (!isNaN(num) && num > 0) {
      return `COMP-${String(num).padStart(4, '0')}`;
    }
    return `COMP-${str}`;
  }
  const company = companyOrId;
  if (company.companyCode && String(company.companyCode).trim() !== '') {
    return String(company.companyCode).trim().toUpperCase();
  }
  if (company.code && String(company.code).trim() !== '' && String(company.code).toUpperCase().startsWith('COMP-')) {
    return String(company.code).trim().toUpperCase();
  }
  const rawId = company.companyId ?? company.id;
  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
    const num = Number(rawId);
    if (!isNaN(num) && num > 0) {
      return `COMP-${String(num).padStart(4, '0')}`;
    }
    return `COMP-${String(rawId).trim().toUpperCase()}`;
  }
  return 'COMP-0000';
};

export const getLocalCompanyOverrides = () => {
  try {
    return JSON.parse(localStorage.getItem(EMAIL_OVERRIDES_KEY) || '{}') || {};
  } catch {
    return {};
  }
};

export const saveLocalCompanyOverride = (company) => {
  if (!company) return null;
  try {
    const overrides = getLocalCompanyOverrides();
    const idVal = company.id != null ? company.id : (company.companyId != null ? company.companyId : null);
    const idKey = idVal != null ? `ID_${idVal}` : null;
    const nameKey = company.name ? `NAME_${String(company.name).trim().toUpperCase()}` : null;
    const entry = {
      id: idVal,
      emailId: (company.emailId || company.email || '').trim().toLowerCase(),
      companyCode: formatCompanyCode(company),
      name: (company.name || '').trim().toUpperCase(),
      address: (company.address || '').trim().toUpperCase(),
      gstNumber: (company.gstNumber || company.gstin || '').trim().toUpperCase(),
      phoneNumber: (company.phoneNumber || company.phone || '').trim(),
      bankAccountNumber: (company.bankAccountNumber || '').trim(),
      ifscCode: (company.ifscCode || '').trim().toUpperCase(),
      password: (company.password || '123456').trim(),
      updatedAt: new Date().toISOString()
    };
    if (idKey) overrides[idKey] = { ...(overrides[idKey] || {}), ...entry };
    if (nameKey) overrides[nameKey] = { ...(overrides[nameKey] || {}), ...entry };
    localStorage.setItem(EMAIL_OVERRIDES_KEY, JSON.stringify(overrides));

    // Also upsert into LOCAL_MASTER_CACHE_KEY so offline/cold-start reads include this company immediately
    const cachedRaw = JSON.parse(localStorage.getItem(LOCAL_MASTER_CACHE_KEY) || '[]');
    const cachedList = Array.isArray(cachedRaw) ? [...cachedRaw] : [];
    const existingIdx = cachedList.findIndex(
      (c) =>
        (idVal != null && String(c.id ?? c.companyId) === String(idVal)) ||
        (entry.name && String(c.name || '').trim().toUpperCase() === entry.name)
    );
    const assignedId = idVal != null ? idVal : (existingIdx !== -1 ? cachedList[existingIdx].id : Date.now());
    const mergedRecord = {
      ...(existingIdx !== -1 ? cachedList[existingIdx] : {}),
      ...entry,
      id: assignedId,
      companyId: assignedId,
      companyCode: formatCompanyCode({ ...entry, id: assignedId })
    };
    if (existingIdx !== -1) {
      cachedList[existingIdx] = mergedRecord;
    } else {
      cachedList.unshift(mergedRecord);
    }
    localStorage.setItem(LOCAL_MASTER_CACHE_KEY, JSON.stringify(cachedList));
    return mergedRecord;
  } catch (e) {
    console.warn('Failed to save local company override:', e);
    return null;
  }
};

export const DEFAULT_INITIAL_ETENDER_MAPPINGS = [
  { companyId: 936, id: 936, companyCode: 'COMP-0936', name: 'SANJAY MEDICAL AGENCY VRIDHACHALAM', email: 'msnavdmgh@gmail.com', emailId: 'msnavdmgh@gmail.com', address: 'No. 45, Cuddalore Road, Virudhachalam', cityStatePin: 'Virudhachalam – 606001', gstin: '33AAACS1234A1Z1', phone: '9842412345', phoneNumber: '9842412345', isActive: true, isEtenderActive: true },
  { companyId: 881, id: 881, companyCode: 'COMP-0881', name: 'MEDI SAGAR', email: 'dorghvdm@gmail.com', emailId: 'dorghvdm@gmail.com', address: 'No. 12, Hospital Road, Virudhachalam', cityStatePin: 'Virudhachalam – 606001', gstin: '33AABCM5678B1Z2', phone: '9842454321', phoneNumber: '9842454321', isActive: true, isEtenderActive: true },
  { companyId: 910, id: 910, companyCode: 'COMP-0910', name: 'SRI RAJAIYAN AGENCIES, TRICHY', email: 'rajaji05022001@gmail.com', emailId: 'rajaji05022001@gmail.com', address: 'No. 88, Cantonment, Trichy', cityStatePin: 'Tiruchirappalli – 620001', gstin: '33AABCS9101C1Z3', phone: '9443210987', phoneNumber: '9443210987', isActive: true, isEtenderActive: true },
  { companyId: 955, id: 955, companyCode: 'COMP-0955', name: 'RELIANCE INSTRUMENTS CORPORATION', email: 'relianceinstrument@gmail.com', emailId: 'relianceinstrument@gmail.com', address: 'Ambattur Industrial Estate', cityStatePin: 'Chennai – 600058', gstin: '33AAACR4321D1Z4', phone: '9443211111', phoneNumber: '9443211111', isActive: true, isEtenderActive: true },
  { companyId: 954, id: 954, companyCode: 'COMP-0954', name: 'LAKSHMI AGENCY', email: 'lakshmiagency@gmail.com', emailId: 'lakshmiagency@gmail.com', address: 'Main Bazaar', cityStatePin: 'Ariyalur – 621704', gstin: '33AAACL5678E1Z5', phone: '9443222222', phoneNumber: '9443222222', isActive: true, isEtenderActive: true },
  { companyId: 953, id: 953, companyCode: 'COMP-0953', name: 'VIBHA HEALTHCARE', email: 'vibhahealthcare@gmail.com', emailId: 'vibhahealthcare@gmail.com', address: 'West Tambaram', cityStatePin: 'Chennai – 600045', gstin: '33AAACV6789F1Z6', phone: '9443233333', phoneNumber: '9443233333', isActive: true, isEtenderActive: true },
  { companyId: 952, id: 952, companyCode: 'COMP-0952', name: 'SRIRAM PHARMA', email: 'srirampharma@gmail.com', emailId: 'srirampharma@gmail.com', address: 'Kachirapalayam Road', cityStatePin: 'Kallakurichi – 606202', gstin: '33AAACS7890G1Z7', phone: '9443244444', phoneNumber: '9443244444', isActive: true, isEtenderActive: true }
];

export const getLocalEtenderMappings = () => {
  try {
    const raw = localStorage.getItem(ETENDER_MAPPING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // If parsed contains dummy "Company 1", migrate to DEFAULT_INITIAL_ETENDER_MAPPINGS
        const hasDummy = parsed.some(p => p.name === 'Company 1' || p.code === 'COMPANY_1');
        if (!hasDummy) return parsed;
      }
    }
  } catch (e) {
    console.warn('Error reading E-Tender mappings:', e);
  }
  try {
    localStorage.setItem(ETENDER_MAPPING_STORAGE_KEY, JSON.stringify(DEFAULT_INITIAL_ETENDER_MAPPINGS));
  } catch (e) {}
  return DEFAULT_INITIAL_ETENDER_MAPPINGS;
};

export const saveLocalEtenderMappings = (mappings) => {
  try {
    localStorage.setItem(ETENDER_MAPPING_STORAGE_KEY, JSON.stringify(mappings || []));
  } catch (e) {
    console.warn('Error saving E-Tender mappings:', e);
  }
};

export const isCompanyInEtenderLocal = (companyId) => {
  if (companyId === undefined || companyId === null) return false;
  const rawStr = String(companyId).replace(/^comp-/, '').replace(/^master-/, '');
  const mappings = getLocalEtenderMappings();
  return mappings.some((m) => {
    const mId = String(m.companyId ?? m.id ?? '').replace(/^comp-/, '').replace(/^master-/, '');
    return mId === rawStr && m.isActive !== false;
  });
};

export const normalizeMasterCompany = (raw) => {
  if (!raw) return null;
  const overrides = getLocalCompanyOverrides();
  const idVal = raw.id ?? raw.companyId;
  const idKey = idVal != null ? `ID_${idVal}` : null;
  const nameKey = raw.name ? `NAME_${String(raw.name).trim().toUpperCase()}` : null;
  const ov = (idKey && overrides[idKey]) || (nameKey && overrides[nameKey]) || {};

  const emailId = (raw.emailId || raw.email || ov.emailId || '').trim().toLowerCase();
  const companyCode = raw.companyCode || ov.companyCode || formatCompanyCode(raw);
  const gstNumber = (raw.gstNumber || raw.gstin || ov.gstNumber || '').trim().toUpperCase();
  const phoneNumber = (raw.phoneNumber || raw.phone || ov.phoneNumber || '').trim();
  const address = (raw.address || raw.fullAddress || ov.address || '').trim();
  const bankAccountNumber = (raw.bankAccountNumber || ov.bankAccountNumber || '').trim();
  const ifscCode = (raw.ifscCode || ov.ifscCode || '').trim().toUpperCase();
  const password = (raw.password || ov.password || '123456').trim();
  const inEtender = isCompanyInEtenderLocal(idVal);

  return {
    ...raw,
    id: idVal,
    companyId: idVal,
    companyCode,
    code: companyCode,
    name: (raw.name || raw.companyName || ov.name || '').trim(),
    address,
    gstNumber,
    gstin: gstNumber,
    phoneNumber,
    phone: phoneNumber,
    emailId,
    email: emailId,
    bankAccountNumber,
    ifscCode,
    password,
    isEtenderActive: inEtender,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || ov.updatedAt || null
  };
};

export const normalizeCompanyRecord = normalizeMasterCompany;

export const matchesCompanySearch = (company, query) => {
  if (!company) return false;
  if (!query || !String(query).trim()) return true;
  const q = String(query).trim().toLowerCase();
  const code = formatCompanyCode(company).toLowerCase();
  const idStr = company.id != null ? String(company.id).toLowerCase() : '';
  const name = String(company.name || company.companyName || '').toLowerCase();
  const gst = String(company.gstNumber || company.gstin || '').toLowerCase();
  const phone = String(company.phoneNumber || company.phone || '').toLowerCase();
  const email = String(company.emailId || company.email || '').toLowerCase();
  const addr = String(company.address || '').toLowerCase();

  return (
    name.includes(q) ||
    code.includes(q) ||
    idStr === q ||
    gst.includes(q) ||
    phone.includes(q) ||
    email.includes(q) ||
    addr.includes(q)
  );
};

export const broadcastCompanySync = (type = 'COMPANIES_UPDATED', payload = {}) => {
  try {
    const channel = new BroadcastChannel('hospital_company_sync');
    channel.postMessage({ type, ...payload, timestamp: Date.now() });
    channel.close();
  } catch (e) {}
};

const resolveApiBaseUrl = (arg) => {
  if (typeof arg === 'string' && (arg.startsWith('http://') || arg.startsWith('https://'))) {
    return arg;
  }
  return DEFAULT_API_BASE_URL;
};

export const getInitialMasterCompanies = () => {
  const deletedSet = getDeletedCompanyIds();
  const byId = new Map();

  // 1. Seed with all 122 default registered companies from PostgreSQL company_details
  if (Array.isArray(DEFAULT_MASTER_COMPANIES)) {
    DEFAULT_MASTER_COMPANIES.forEach((c) => {
      if (!c || c.id == null) return;
      const idStr = String(c.id);
      if (deletedSet.has(idStr)) return;
      byId.set(idStr, normalizeMasterCompany(c));
    });
  }

  // 2. Overlay any cached companies from localStorage
  try {
    const cached = JSON.parse(localStorage.getItem(LOCAL_MASTER_CACHE_KEY) || '[]');
    if (Array.isArray(cached)) {
      cached.forEach((c) => {
        if (!c) return;
        const norm = normalizeMasterCompany(c);
        const idStr = String(norm.id ?? norm.companyId ?? norm.name);
        if (deletedSet.has(idStr)) return;
        const prev = byId.get(idStr) || {};
        byId.set(idStr, normalizeMasterCompany({ ...prev, ...norm }));
      });
    }
  } catch (e) {}

  return Array.from(byId.values())
    .filter(Boolean)
    .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
};

export const fetchMasterCompanies = async (arg = '') => {
  const apiBaseUrl = resolveApiBaseUrl(arg);
  const deletedSet = getDeletedCompanyIds();
  try {
    const res = await fetch(`${apiBaseUrl}/api/companies`);
    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data) ? data : (data && Array.isArray(data.content) ? data.content : []);
      if (rawList.length > 0) {
        const byId = new Map();
        // Start with local cached & default companies so nothing is ever lost
        getInitialMasterCompanies().forEach((c) => {
          if (c && c.id != null) byId.set(String(c.id), c);
        });
        rawList.forEach((raw) => {
          if (!raw) return;
          const norm = normalizeMasterCompany(raw);
          const idStr = String(norm.id ?? norm.companyId);
          if (!deletedSet.has(idStr)) {
            byId.set(idStr, norm);
          }
        });
        const merged = Array.from(byId.values()).sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
        try {
          localStorage.setItem(LOCAL_MASTER_CACHE_KEY, JSON.stringify(merged));
        } catch (e) {}
        return merged;
      }
    }
  } catch (e) {
    console.warn('Falling back to default & cached master companies:', e);
  }
  const fallbackList = getInitialMasterCompanies();
  try {
    localStorage.setItem(LOCAL_MASTER_CACHE_KEY, JSON.stringify(fallbackList));
  } catch (e) {}
  return fallbackList;
};

export const buildEtenderVendorObject = (masterComp, mapping = {}) => {
  const norm = normalizeMasterCompany(masterComp || mapping);
  const compId = norm?.id ?? mapping.companyId;
  const code = norm?.companyCode || mapping.companyCode || formatCompanyCode({ id: compId });
  const email = (norm?.emailId || mapping.emailId || mapping.email || '').trim().toLowerCase();
  const gstin = (norm?.gstNumber || mapping.gstNumber || mapping.gstin || '').trim().toUpperCase();
  const phone = (norm?.phoneNumber || mapping.phoneNumber || mapping.phone || '').trim();
  const address = (norm?.address || mapping.address || '').trim();
  const isActive = mapping.isActive !== undefined ? Boolean(mapping.isActive) : true;

  return {
    id: Number(compId) || compId,
    vendorId: `comp-${compId}`,
    companyId: Number(compId) || compId,
    mappingId: mapping.mappingId || mapping.id || `map-${compId}`,
    companyCode: code,
    code,
    name: norm?.name || mapping.name || '',
    address,
    cityStatePin: mapping.cityStatePin || '',
    emailId: email,
    email,
    gstNumber: gstin,
    gstin,
    phoneNumber: phone,
    phone,
    bankAccountNumber: norm?.bankAccountNumber || mapping.bankAccountNumber || '',
    ifscCode: norm?.ifscCode || mapping.ifscCode || '',
    username: email || code.toLowerCase(),
    password: mapping.password || '123456',
    isActive,
    isEtenderActive: isActive,
    status: isActive ? 'Active' : 'Inactive',
    addedBy: mapping.addedBy || 'Admin',
    createdAt: mapping.createdAt || new Date().toISOString(),
    updatedAt: mapping.updatedAt || new Date().toISOString()
  };
};

export const fetchEtenderMappedCompanies = async (arg = '', masterCompaniesList = null) => {
  const apiBaseUrl = resolveApiBaseUrl(arg);
  const masterList = Array.isArray(masterCompaniesList)
    ? masterCompaniesList.map(normalizeMasterCompany)
    : await fetchMasterCompanies(apiBaseUrl);

  const masterById = new Map();
  const masterByCode = new Map();
  masterList.forEach((c) => {
    if (!c) return;
    if (c.id != null) masterById.set(String(c.id), c);
    if (c.companyCode) masterByCode.set(String(c.companyCode).toUpperCase(), c);
  });

  let apiMappings = null;
  try {
    const res = await fetch(`${apiBaseUrl}/api/companies/etender?includeInactive=true`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        apiMappings = data;
      }
    }
  } catch (e) {}

  const hasCustomizedLocal = Boolean(localStorage.getItem(ETENDER_MAPPING_STORAGE_KEY));
  const localMappings = getLocalEtenderMappings();
  const combinedMap = new Map();

  if (Array.isArray(apiMappings) && !hasCustomizedLocal) {
    apiMappings.forEach((m) => {
      const cid = String(m.companyId ?? m.id);
      combinedMap.set(cid, m);
    });
  }

  localMappings.forEach((m) => {
    const cid = String(m.companyId ?? m.id);
    const prev = combinedMap.get(cid) || {};
    combinedMap.set(cid, {
      ...prev,
      ...m,
      isActive: m.isActive !== undefined ? Boolean(m.isActive) : true
    });
  });

  const mergedMappings = Array.from(combinedMap.values());
  saveLocalEtenderMappings(mergedMappings);

  const dedupedActiveByName = new Map();
  for (const m of mergedMappings) {
    if (m.isActive === false || m.status === 'Inactive') continue;
    const cid = String(m.companyId ?? m.id);
    const masterComp = masterById.get(cid) || (m.companyCode ? masterByCode.get(String(m.companyCode).toUpperCase()) : null);
    const enriched = buildEtenderVendorObject(masterComp || m, { ...m, isActive: true });
    if (!enriched.isActive) continue;
    const normName = String(enriched.name || '').trim().toUpperCase().replace(/\s+/g, ' ');
    if (!normName) continue;
    if (!dedupedActiveByName.has(normName)) {
      dedupedActiveByName.set(normName, enriched);
    }
  }

  const activeList = Array.from(dedupedActiveByName.values());
  try {
    localStorage.setItem(LEGACY_ETENDER_COMPANIES_KEY, JSON.stringify(activeList));
  } catch (e) {}

  return activeList;
};

export const addCompanyToEtender = async (arg1, arg2 = 'Admin', arg3 = 'Admin') => {
  let apiBaseUrl = DEFAULT_API_BASE_URL;
  let company = arg1;
  let addedBy = arg2;

  if (typeof arg1 === 'string' && (arg1.startsWith('http://') || arg1.startsWith('https://'))) {
    apiBaseUrl = arg1;
    company = arg2;
    addedBy = arg3;
  }

  if (!company) {
    return { success: false, message: 'Invalid company selected.' };
  }
  const norm = normalizeMasterCompany(company);
  const compId = norm.id ?? norm.companyId;
  const code = formatCompanyCode(norm);

  const localMappings = getLocalEtenderMappings();
  const existingIdx = localMappings.findIndex(
    (m) => String(m.companyId ?? m.id) === String(compId) || (m.companyCode && String(m.companyCode).toUpperCase() === code)
  );

  if (existingIdx !== -1 && localMappings[existingIdx].isActive !== false) {
    return {
      success: false,
      alreadyAdded: true,
      message: `Company "${norm.name}" (${code}) is already added to E-Tender!`
    };
  }

  let apiCreated = null;
  try {
    const res = await fetch(`${apiBaseUrl}/api/companies/etender/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyId: compId,
        companyCode: code,
        addedBy
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409 || data.alreadyAdded) {
      return {
        success: false,
        alreadyAdded: true,
        message: data.message || `Company "${norm.name}" (${code}) is already added to E-Tender!`
      };
    }
    if (res.ok && data.success) {
      apiCreated = data.company;
    }
  } catch (e) {}

  const nowIso = new Date().toISOString();
  const mappingEntry = buildEtenderVendorObject(norm, {
    ...(apiCreated || {}),
    companyId: compId,
    companyCode: code,
    isActive: true,
    addedBy,
    createdAt: existingIdx !== -1 ? localMappings[existingIdx].createdAt : nowIso,
    updatedAt: nowIso
  });

  const nextMappings = [...localMappings];
  if (existingIdx !== -1) {
    nextMappings[existingIdx] = mappingEntry;
  } else {
    nextMappings.unshift(mappingEntry);
  }
  saveLocalEtenderMappings(nextMappings);

  try {
    const rawSaved = localStorage.getItem(LEGACY_ETENDER_COMPANIES_KEY);
    const list = rawSaved ? JSON.parse(rawSaved) : [];
    const idx = list.findIndex((c) => String(c.id) === String(mappingEntry.id) || String(c.companyId) === String(compId));
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...mappingEntry, status: 'Active' };
    } else {
      list.push({ ...mappingEntry, status: 'Active' });
    }
    localStorage.setItem(LEGACY_ETENDER_COMPANIES_KEY, JSON.stringify(list));
  } catch (e) {}

  broadcastCompanySync('ETENDER_COMPANIES_UPDATED', { companyId: compId, companyCode: code, action: 'ADDED' });

  return {
    success: true,
    alreadyAdded: false,
    message: `Company "${norm.name}" (${code}) successfully added to E-Tender!`,
    company: mappingEntry
  };
};

export const removeCompanyFromEtender = async (arg1, arg2) => {
  let apiBaseUrl = DEFAULT_API_BASE_URL;
  let companyIdOrVendorId = arg1;
  if (typeof arg1 === 'string' && (arg1.startsWith('http://') || arg1.startsWith('https://')) && arg2 !== undefined) {
    apiBaseUrl = arg1;
    companyIdOrVendorId = arg2;
  }

  const rawStr = String(companyIdOrVendorId || '').replace(/^comp-/, '').replace(/^master-/, '');
  try {
    await fetch(`${apiBaseUrl}/api/companies/etender/remove/${encodeURIComponent(rawStr)}`, {
      method: 'POST'
    });
  } catch (e) {}

  const normTarget = String(companyIdOrVendorId || '').trim().toUpperCase();
  const localMappings = getLocalEtenderMappings();
  const nextMappings = localMappings.map((m) => {
    const mId = String(m.companyId ?? m.id ?? '').replace(/^comp-/, '').replace(/^master-/, '');
    const mCode = String(m.companyCode || m.code || '').trim().toUpperCase();
    const mName = String(m.name || '').trim().toUpperCase();
    if (
      mId === rawStr ||
      String(m.id) === String(companyIdOrVendorId) ||
      (normTarget && (mCode === normTarget || mName === normTarget))
    ) {
      return { ...m, isActive: false, isEtenderActive: false, status: 'Inactive', updatedAt: new Date().toISOString() };
    }
    return m;
  });
  saveLocalEtenderMappings(nextMappings);

  try {
    const activeOnly = nextMappings.filter((m) => m.isActive !== false && m.status !== 'Inactive');
    localStorage.setItem(LEGACY_ETENDER_COMPANIES_KEY, JSON.stringify(activeOnly));
  } catch (e) {}

  broadcastCompanySync('ETENDER_COMPANIES_UPDATED', { companyId: rawStr, action: 'REMOVED' });

  return {
    success: true,
    message: 'Company removed/deactivated from E-Tender (Billing Register Master record preserved).'
  };
};
