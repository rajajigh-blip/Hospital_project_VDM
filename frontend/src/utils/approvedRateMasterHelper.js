// Permanent Approved Rate List Master Database Helper
// Guarantees immutable 4-digit Drug Code Numbers (0001, 0002, 0003, ...) per unique item.

export const APPROVED_RATE_MASTER_STORAGE_KEY = 'ghvdm_approved_rate_master_v1';

const normalizeItemKey = (itemName) =>
  String(itemName || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

export function formatDrugCode4Digit(num) {
  const n = Math.max(1, parseInt(num, 10) || 1);
  return String(n).padStart(4, '0');
}

export function loadApprovedRateMasterList() {
  try {
    const raw = localStorage.getItem(APPROVED_RATE_MASTER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveApprovedRateMasterList(list) {
  try {
    localStorage.setItem(APPROVED_RATE_MASTER_STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.error('Failed to save Approved Rate Master List:', err);
  }
}

/**
 * Upserts approved items into the permanent Approved Rate List Master database.
 * Rules:
 * - Each unique item (by normalized itemName) receives a permanent 4-digit Drug Code (0001, 0002, ...).
 * - Drug Code No. is assigned once and NEVER changes even when Approved Rate or Company Name changes later.
 * - No duplicate item rows are created; previous rates/companies are preserved in `rateHistory`.
 * - Drug Code numbers are never deleted or reused.
 */
export function upsertItemsToApprovedRateMaster(itemsToSync = [], meta = {}) {
  const existing = loadApprovedRateMasterList();
  const updated = [...existing];

  // Find highest existing numeric Drug Code
  let maxCodeNum = updated.reduce((max, rec) => {
    const num = parseInt(String(rec.drugCode || '0').replace(/\D/g, ''), 10) || 0;
    return num > max ? num : max;
  }, 0);

  let changed = false;

  (itemsToSync || []).forEach((rawItem) => {
    if (!rawItem || !rawItem.itemName) return;
    const itemNameTrimmed = String(rawItem.itemName).trim();
    if (!itemNameTrimmed) return;

    const rateNum = Number(rawItem.approvedRate ?? rawItem.lowestRate ?? 0);
    const companyStr = String(rawItem.companyName || rawItem.approvedCompany || rawItem.lowestCompany || '').trim();
    if (rateNum <= 0 || !companyStr) return;

    const unitStr = String(rawItem.unit || 'Nos').trim();
    const quotePeriodStr = String(rawItem.quotePeriod || meta.quotePeriod || 'Quote 1 (Jan – Mar)').trim();
    const referenceNoStr = String(rawItem.referenceNo || meta.referenceNo || 'R.No.001/Quotation/2026').trim();
    const categoryStr = String(rawItem.category || meta.category || 'MEDICINES').trim();
    const tenderModeStr = String(rawItem.tenderMode || meta.tenderMode || 'Auto Tender').trim();
    const qRatesObj = rawItem.qRates || null;

    const normKey = normalizeItemKey(itemNameTrimmed);
    const existingIdx = updated.findIndex((r) => normalizeItemKey(r.itemName) === normKey);

    if (existingIdx >= 0) {
      const prevRec = updated[existingIdx];
      const rateChanged =
        Number(prevRec.approvedRate) !== rateNum ||
        String(prevRec.companyName || '').toLowerCase() !== companyStr.toLowerCase() ||
        String(prevRec.referenceNo || '') !== referenceNoStr ||
        String(prevRec.quotePeriod || '') !== quotePeriodStr;

      const prevHistory = Array.isArray(prevRec.rateHistory) ? prevRec.rateHistory : [];
      const nextHistory = rateChanged
        ? [
            {
              approvedRate: prevRec.approvedRate,
              companyName: prevRec.companyName,
              quotePeriod: prevRec.quotePeriod,
              referenceNo: prevRec.referenceNo,
              tenderMode: prevRec.tenderMode || 'Auto Tender',
              archivedAt: prevRec.updatedAt || new Date().toISOString(),
            },
            ...prevHistory,
          ].slice(0, 50)
        : prevHistory;

      updated[existingIdx] = {
        ...prevRec,
        // Keep drugCode and slNo 100% immutable! Never recreate Drug Code / Serial Number for existing items.
        slNo: prevRec.slNo || existingIdx + 1,
        drugCode: prevRec.drugCode,
        itemName: itemNameTrimmed,
        unit: unitStr || prevRec.unit,
        approvedRate: rateNum,
        companyName: companyStr,
        quotePeriod: quotePeriodStr,
        referenceNo: referenceNoStr,
        category: categoryStr || prevRec.category,
        tenderMode: tenderModeStr,
        qRates: qRatesObj || prevRec.qRates,
        updatedAt: new Date().toISOString(),
        rateHistory: nextHistory,
      };
      changed = true;
    } else {
      maxCodeNum += 1;
      const newDrugCode = formatDrugCode4Digit(maxCodeNum);
      updated.push({
        id: `arm-${newDrugCode}-${Date.now()}`,
        slNo: updated.length + 1,
        drugCode: newDrugCode,
        itemName: itemNameTrimmed,
        unit: unitStr,
        approvedRate: rateNum,
        companyName: companyStr,
        quotePeriod: quotePeriodStr,
        referenceNo: referenceNoStr,
        category: categoryStr,
        tenderMode: tenderModeStr,
        qRates: qRatesObj || {
          Q1: { rate: rateNum, company: companyStr },
          Q2: { rate: rateNum, company: companyStr },
          Q3: { rate: rateNum, company: companyStr },
          Q4: { rate: rateNum, company: companyStr },
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        rateHistory: [],
      });
      changed = true;
    }
  });

  // Ensure sequential slNo while preserving drugCode order
  const normalizedList = updated.map((item, idx) => ({
    ...item,
    slNo: idx + 1,
  }));

  if (changed) {
    saveApprovedRateMasterList(normalizedList);
  }
  return normalizedList;
}

/**
 * Removes or rolls back approved rate items associated with a rejected/deleted Quotation Reference No.
 * Ensures cancelled/rejected quotation references no longer remain in the active Approved Rate List.
 */
export function removeApprovedRateItemsByReferenceNo(referenceNo) {
  const cleanTarget = String(referenceNo || '').split(/\s+Dated:/i)[0].trim().toLowerCase();
  if (!cleanTarget) return loadApprovedRateMasterList();

  const existing = loadApprovedRateMasterList();
  let changed = false;
  const nextList = [];

  existing.forEach((rec) => {
    if (!rec) return;
    const recRef = String(rec.referenceNo || '').split(/\s+Dated:/i)[0].trim().toLowerCase();
    if (recRef === cleanTarget) {
      changed = true;
      // Check if there is an older valid rate in rateHistory from a different Reference No.
      const validFallback = Array.isArray(rec.rateHistory)
        ? rec.rateHistory.find(
            (h) =>
              h &&
              String(h.referenceNo || '').split(/\s+Dated:/i)[0].trim().toLowerCase() !== cleanTarget &&
              Number(h.approvedRate) > 0
          )
        : null;
      if (validFallback) {
        nextList.push({
          ...rec,
          approvedRate: Number(validFallback.approvedRate),
          companyName: validFallback.companyName || rec.companyName,
          quotePeriod: validFallback.quotePeriod || rec.quotePeriod,
          referenceNo: validFallback.referenceNo,
          rateHistory: (rec.rateHistory || []).filter(
            (h) => String(h?.referenceNo || '').split(/\s+Dated:/i)[0].trim().toLowerCase() !== cleanTarget
          ),
          updatedAt: new Date().toISOString(),
        });
      }
      // Otherwise drop the cancelled reference's approved rate entry from active master list
    } else {
      nextList.push(rec);
    }
  });

  const normalized = nextList.map((item, idx) => ({
    ...item,
    slNo: idx + 1,
  }));

  if (changed) {
    saveApprovedRateMasterList(normalized);
  }
  return normalized;
}
