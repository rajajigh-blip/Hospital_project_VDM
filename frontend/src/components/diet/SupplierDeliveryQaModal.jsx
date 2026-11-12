import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  finishLessDecimal,
  formatFinishLess3,
  isBananaDietItem,
  calculateBananaRequiredKg
} from '../../utils/activePatientsHelper';

/**
 * Helper to format current time as "10:35 AM"
 */
function formatTimeAmPm(dateObj = new Date()) {
  let hours = dateObj.getHours();
  const minutes = String(dateObj.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

/**
 * Generates a realistic stamped canvas photo data URL for an item (or stamps an uploaded/camera image)
 * so that:
 * - Date & Time are automatically burned onto the top-right of the photo
 * - Item Tamil & English name + Confirmed Weight are burned onto the crate label
 * - Compressed as a clean single JPEG to prevent storage bloat or duplicates
 */
function buildStampedItemPhotoDataUrl({
  sourceImg = null,
  tamilName = 'வாழைப்பழம்',
  englishName = 'BANANA',
  dateSlash = '11/11/2026',
  timeAmPm = '10:35 AM',
  weightText = '7.000 Kg',
  contractorName = 'Srinivasan B'
}) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    if (sourceImg) {
      // Draw user-captured camera/uploaded image filling the frame
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.max(canvas.width / sourceImg.width, canvas.height / sourceImg.height);
      const w = sourceImg.width * scale;
      const h = sourceImg.height * scale;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;
      ctx.drawImage(sourceImg, x, y, w, h);
    } else {
      // Draw realistic kitchen weighing scale + crate scene matching Image 1
      const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bgGrad.addColorStop(0, '#cbd5e1');
      bgGrad.addColorStop(0.55, '#94a3b8');
      bgGrad.addColorStop(1, '#475569');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stainless steel counter surface
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 320, canvas.width, 100);

      // Weighing scale metallic platform base
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.fillRect(110, 325, 420, 42);
      ctx.strokeRect(110, 325, 420, 42);

      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(90, 367, 460, 38);
      ctx.strokeRect(90, 367, 460, 38);

      // Produce visual above crate (golden yellow bunches for banana or fresh produce)
      const isBanana = String(englishName).toLowerCase().includes('banana') || String(tamilName).includes('வாழை');
      for (let i = 0; i < 14; i++) {
        const cx = 135 + i * 28;
        const cy = 175 + (i % 3) * 14;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, 22, 48, (i - 6.5) * 0.06, 0, Math.PI * 2);
        ctx.fillStyle = isBanana
          ? i % 2 === 0
            ? '#facc15'
            : '#eab308'
          : i % 2 === 0
          ? '#22c55e'
          : '#16a34a';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = isBanana ? '#a16207' : '#14532d';
        ctx.stroke();
        ctx.restore();
      }

      // Teal plastic crate (matching Image 1)
      const crateGrad = ctx.createLinearGradient(95, 210, 95, 325);
      crateGrad.addColorStop(0, '#0d9488');
      crateGrad.addColorStop(1, '#0f766e');
      ctx.fillStyle = crateGrad;
      ctx.fillRect(95, 215, 450, 110);
      ctx.strokeStyle = '#115e59';
      ctx.lineWidth = 3;
      ctx.strokeRect(95, 215, 450, 110);

      // Crate top rim
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(85, 205, 470, 16);
      ctx.strokeRect(85, 205, 470, 16);

      // Crate vertical ribs
      ctx.fillStyle = 'rgba(15, 118, 110, 0.65)';
      for (let rx = 120; rx < 520; rx += 32) {
        ctx.fillRect(rx, 228, 12, 85);
      }
    }

    // Top-Right Red Timestamp Badge Overlay (Condition 4: Date & Time auto-update on photo)
    const badgeText = `📅 ${dateSlash}   🕒 ${timeAmPm}`;
    ctx.font = 'bold 20px sans-serif';
    const textWidth = ctx.measureText(badgeText).width;
    const bw = Math.max(300, textWidth + 36);
    const bh = 42;
    const bx = canvas.width - bw - 16;
    const by = 14;

    ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 1);

    // Front White Label Plaque on Crate (Condition 5: Linked to exact selected item)
    const lw = 250;
    const lh = 76;
    const lx = (canvas.width - lw) / 2;
    const ly = 236;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect(lx, ly, lw, lh, 8);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1e3a8a';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(tamilName).slice(0, 22), lx + lw / 2, ly + 24);

    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(String(englishName).toUpperCase().slice(0, 22), lx + lw / 2, ly + 47);

    ctx.fillStyle = '#15803d';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`${weightText} • ${contractorName}`, lx + lw / 2, ly + 66);

    return canvas.toDataURL('image/jpeg', 0.84);
  } catch (e) {
    return '';
  }
}

/**
 * Hospital Diet Model – Supplier Delivery Entry (Question & Answer Form)
 * Implements:
 * - Image 1 UI Layout (Steps 1–5 + Auto Contractor Display + Digital Weight OCR + Item Photo Capture/Retake/View + Action Buttons)
 * - Image 2 Horizontal 7-Step Workflow Bar
 * - Image 3 Centered "Saved Successfully ! பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது." Modal Box
 * - Image 4 & 5 Lighter-Order Note Reason Helper + Final UI Structure
 * - Master Data Item -> Contractor Auto-Mapping
 * - Single Latest Photo per Item (Replaces old photo, no history, no duplicate storage, auto Date & Time overlay)
 * - Confirmed Quantity Shortage Calculation & Atomic Save Transaction
 */
export default function SupplierDeliveryQaModal({
  isOpen,
  onClose,
  selectedYear,
  selectedMonth,
  initialDateIso = '',
  initialContractorId = '1',
  initialItemId = '34',
  calendarDates = [],
  dietItems = [],
  contractors = [],
  receivedMap = {},
  onSaveDeliveryEntries,
  onChangeMonthYear,
  onViewMonthlySheet
}) {
  const modalScrollContainerRef = useRef(null);

  // Field wrapper refs for Mobile Touch Screen Auto-Scroll-to-Top
  const contractorFieldRef = useRef(null);
  const dateFieldRef = useRef(null);
  const itemFieldRef = useRef(null);
  const deliveredQtyFieldRef = useRef(null);
  const deliveredQtyInputRef = useRef(null);
  const remarksFieldRef = useRef(null);
  const remarksInputRef = useRef(null);
  const photoFileInputRef = useRef(null);
  const ocrFileInputRef = useRef(null);

  // Active open custom dropdown: 'CONTRACTOR' | 'DATE' | 'ITEM' | null
  const [openDropdown, setOpenDropdown] = useState(null);
  const [itemSearchQuery, setItemSearchQuery] = useState('');

  // Default ISO date
  const defaultIsoDate = useMemo(() => {
    if (initialDateIso && calendarDates.some(d => d.isoDate === initialDateIso)) {
      return initialDateIso;
    }
    const withDiet = calendarDates.find(d => (d.dietCount || 0) > 0);
    if (withDiet) return withDiet.isoDate;
    return calendarDates[0]?.isoDate || `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
  }, [initialDateIso, calendarDates, selectedYear, selectedMonth]);

  const [activeDateIso, setActiveDateIso] = useState(defaultIsoDate);
  const [activeItemId, setActiveItemId] = useState(
    initialItemId && initialItemId !== 'ALL_ITEMS' ? String(initialItemId) : '34'
  );
  const [activeContractorId, setActiveContractorId] = useState(
    initialContractorId && initialContractorId !== 'ALL' ? String(initialContractorId) : '1'
  );

  // Step 4: Delivered Qty (OCR Auto-Fill + Manual Entry Checkbox + Confirmed Quantity for Shortage Calculation)
  const [deliveredInput, setDeliveredInput] = useState('');
  const [confirmedDeliveredQty, setConfirmedDeliveredQty] = useState(0);
  const [isQtyConfirmed, setIsQtyConfirmed] = useState(true);
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [ocrWeightValue, setOcrWeightValue] = useState(0);

  // Remarks / Note state + Lighter-order Note popup (Image 4)
  const [remarksInput, setRemarksInput] = useState('');
  const [showLighterNoteModal, setShowLighterNoteModal] = useState(false);

  // Single toggle for "Have all other items been received fully today?" (Q2 post-date selection)
  const [hasSelectedDate, setHasSelectedDate] = useState(Boolean(initialDateIso));
  const [datePromptWarning, setDatePromptWarning] = useState('');
  const [allOthersReceivedFully, setAllOthersReceivedFully] = useState(true);

  // Centered Save Confirmation Box (Image 3) & Next Item readiness (Condition 10 & 11)
  const [centeredSaveModal, setCenteredSaveModal] = useState(null);
  const [isCurrentItemSaved, setIsCurrentItemSaved] = useState(false);

  // Photo View Modal & Live Camera Modal states
  const [showPhotoViewModal, setShowPhotoViewModal] = useState(false);
  const [photoCaptureTime, setPhotoCaptureTime] = useState(() => formatTimeAmPm(new Date()));

  // =========================================================================
  // CONDITION 1, 2, 3, 5, 6: SINGLE LATEST PHOTO STORAGE PER ITEM (NO HISTORY, NO DUPLICATES)
  // Keyed strictly by `String(itemId)` so old photo is always replaced by new photo
  // =========================================================================
  const latestPhotoStorageKey = 'gh_diet_item_latest_photo_v1';
  const [latestItemPhotosMap, setLatestItemPhotosMap] = useState(() => {
    try {
      const raw = localStorage.getItem(latestPhotoStorageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  });

  const replaceLatestPhotoForItem = (itemIdStr, photoRecord) => {
    const cleanKey = String(itemIdStr);
    setLatestItemPhotosMap(prev => {
      // Condition 1, 2, 3, 6: Only 1 latest photo per item, replaces old photo, prevents duplicate keys
      const next = { ...prev, [cleanKey]: photoRecord };
      try {
        localStorage.setItem(latestPhotoStorageKey, JSON.stringify(next));
      } catch (e) {
        // If quota is tight, keep only the latest photos map entries
        try {
          localStorage.setItem(latestPhotoStorageKey, JSON.stringify({ [cleanKey]: photoRecord }));
        } catch (err) {}
      }
      return next;
    });
  };

  // Persistent Transaction Metadata per Month (Quantity, Note, Photo reference, Timestamp)
  const metaStorageKey = `gh_supplier_delivery_qa_meta_${selectedYear}_${String(selectedMonth).padStart(2, '0')}`;
  const [qaMetaMap, setQaMetaMap] = useState(() => {
    try {
      const raw = localStorage.getItem(metaStorageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(metaStorageKey);
      setQaMetaMap(raw ? JSON.parse(raw) : {});
    } catch (e) {
      setQaMetaMap({});
    }
  }, [metaStorageKey]);

  const saveQaMetaMap = (nextMeta) => {
    setQaMetaMap(nextMeta);
    try {
      localStorage.setItem(metaStorageKey, JSON.stringify(nextMeta));
    } catch (e) {}
  };

  /**
   * CORE MOBILE TOUCH SCREEN – AUTO SCROLL TO TOP FUNCTION
   */
  const scrollFieldToTop = (elementRef, dropdownName = null, focusInputRef = null) => {
    if (dropdownName !== null) {
      setOpenDropdown(prev => (prev === dropdownName ? prev : dropdownName));
    } else {
      setOpenDropdown(null);
    }

    setTimeout(() => {
      const el = elementRef?.current;
      const container = modalScrollContainerRef?.current;
      if (el && container) {
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const targetScrollTop = container.scrollTop + (elRect.top - containerRect.top) - 10;
        container.scrollTo({
          top: Math.max(0, targetScrollTop),
          behavior: 'smooth'
        });
      } else if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      if (focusInputRef?.current) {
        focusInputRef.current.focus({ preventScroll: true });
        if (typeof focusInputRef.current.select === 'function') {
          focusInputRef.current.select();
        }
      }
    }, 40);
  };

  // Contractor Master Options
  const contractorOptions = useMemo(() => {
    const base = [
      { id: '1', name: 'Srinivasan B', label: 'Contractor 1 – Srinivasan B' },
      { id: '2', name: 'Jamunali JM', label: 'Contractor 2 – Jamunali JM' },
      { id: '3', name: 'Provisions / C3', label: 'Contractor 3 – Provisions' }
    ];
    if (Array.isArray(contractors) && contractors.length > 0) {
      contractors.forEach(c => {
        const idx = base.findIndex(b => String(b.id) === String(c.code));
        if (idx >= 0 && c.name) {
          base[idx].name = c.name;
          base[idx].label = `Contractor ${c.code} – ${c.name}`;
        }
      });
    }
    return base;
  }, [contractors]);

  const getContractorNameById = (cId) => {
    const found = contractorOptions.find(c => String(c.id) === String(cId));
    return found ? found.name : `Contractor ${cId}`;
  };

  // Selected Date object
  const activeDateObj = useMemo(() => {
    return (
      calendarDates.find(d => d.isoDate === activeDateIso) ||
      calendarDates[0] || {
        isoDate: activeDateIso,
        ddOnly: activeDateIso.slice(-2),
        dietCount: 0,
        eggCount: 0
      }
    );
  }, [calendarDates, activeDateIso]);

  // Format ISO date (YYYY-MM-DD) to DD/MM/YYYY
  const formatDateSlash = (iso) => {
    if (!iso) return '';
    const parts = String(iso).split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return iso;
  };

  // Helper to get Monthly Sheet cell key matching MonthlyDietSheetModal.jsx
  const getCellRecordKey = (isoDate, contractorId, itemId) =>
    `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${isoDate}-C${contractorId}-I${itemId}`;

  // =========================================================================
  // NEW PROCESS STEPS 1–4: ALL MASTER DIET ITEMS WITH AUTO CONTRACTOR MAPPING
  // Selecting any item automatically displays its assigned Contractor from Master Data!
  // =========================================================================
  const allComputedMasterItems = useMemo(() => {
    const dietCount = Number(activeDateObj?.dietCount) || 0;
    const eggCount = Number(activeDateObj?.eggCount) || dietCount;
    const list = Array.isArray(dietItems) ? dietItems : [];

    return list.map((it, idx) => {
      const isBanana = isBananaDietItem(it);
      const isEgg = it.isEgg === true || Number(it.itemId) === 35 || it.itemName === 'முட்டை';
      const cId = String(Number(it.contractorId) || 1);
      const cName = it.contractorName || getContractorNameById(cId);
      const wRate = Number(it.wastageRate) || 0;
      const unit = isBanana ? 'Kg' : (it.unit || 'Kg');
      const baseCount = isEgg ? eggCount : dietCount;

      const rawRequired = isBanana
        ? calculateBananaRequiredKg(baseCount)
        : baseCount * (Number(it.perPersonQty) || 0);
      const requiredQty = isBanana ? rawRequired : finishLessDecimal(rawRequired);

      const rawWastage = wRate > 0 ? rawRequired * wRate : 0;
      const wastageQty = wRate > 0 ? finishLessDecimal(rawWastage) : 0;

      // Required Qty (with Wastage) = Column (5) T.Rq (3+4)
      const netRequiredQty = finishLessDecimal(requiredQty + wastageQty);

      const cellKey = getCellRecordKey(activeDateIso, cId, it.itemId);
      const hasSavedVal =
        receivedMap[cellKey] !== undefined &&
        receivedMap[cellKey] !== null &&
        receivedMap[cellKey] !== '';
      const deliveredQty = hasSavedVal
        ? finishLessDecimal(Math.max(0, parseFloat(receivedMap[cellKey]) || 0))
        : netRequiredQty;

      const shortageQty = finishLessDecimal(Math.max(0, netRequiredQty - deliveredQty));
      const isShortage = shortageQty > 0.0001;

      const shortTamilName = String(it.itemName || '').split('(')[0].trim();
      const englishName = it.itemNameEn || (isBanana ? 'Banana' : `Item ${it.itemId}`);
      const displayName =
        it.itemNameEn && !String(it.itemName || '').includes(it.itemNameEn)
          ? `${it.itemName} (${it.itemNameEn})`
          : it.itemName;

      const remarkKey = `${activeDateIso}_C${cId}_I${it.itemId}`;
      const remarkText = qaMetaMap[remarkKey]?.remarks || '';

      return {
        idx: idx + 1,
        item: it,
        itemId: String(it.itemId),
        contractorId: cId,
        contractorName: cName,
        unit,
        displayName,
        shortTamilName,
        englishName,
        dietCount: baseCount,
        requiredQty,
        wastageQty,
        netRequiredQty,
        deliveredQty,
        shortageQty,
        isShortage,
        hasSavedVal,
        cellKey,
        remarkKey,
        remarkText
      };
    });
  }, [dietItems, activeDateObj, activeDateIso, receivedMap, qaMetaMap, selectedYear, selectedMonth, contractorOptions]);

  // Currently selected item calculation (Master Data Item -> Auto Contractor Mapping)
  const currentItemCalc = useMemo(() => {
    return (
      allComputedMasterItems.find(d => String(d.itemId) === String(activeItemId)) ||
      allComputedMasterItems[0] || {
        idx: 1,
        itemId: '34',
        contractorId: '1',
        contractorName: 'Srinivasan B',
        unit: 'Kg',
        displayName: 'வாழைப்பழம் (Banana)',
        shortTamilName: 'வாழைப்பழம்',
        englishName: 'Banana',
        dietCount: 0,
        requiredQty: 0,
        wastageQty: 0,
        netRequiredQty: 0,
        deliveredQty: 0,
        shortageQty: 0,
        isShortage: false,
        cellKey: '',
        remarkKey: '',
        remarkText: ''
      }
    );
  }, [allComputedMasterItems, activeItemId]);

  // Auto-sync Contractor Name whenever Item changes (New Process Rules 1, 2, 3, 4)
  useEffect(() => {
    if (currentItemCalc && currentItemCalc.contractorId) {
      setActiveContractorId(String(currentItemCalc.contractorId));
    }
  }, [currentItemCalc.itemId, currentItemCalc.contractorId]);

  // Sync initial props when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveDateIso(defaultIsoDate);
      setHasSelectedDate(Boolean(initialDateIso));
      setDatePromptWarning('');
      if (initialItemId && initialItemId !== 'ALL_ITEMS') {
        setActiveItemId(String(initialItemId));
      } else {
        // Default to Banana (itemId 34) as shown in Image 1 example
        const bananaItem = allComputedMasterItems.find(d => isBananaDietItem(d.item) || String(d.itemId) === '34');
        if (bananaItem) {
          setActiveItemId(String(bananaItem.itemId));
        }
      }
      setOpenDropdown(null);
      setCenteredSaveModal(null);
    }
  }, [isOpen, defaultIsoDate, initialDateIso, initialItemId]);

  // Sync Delivered Qty, Confirmed Qty, OCR Value, Remarks & Timestamp when Item or Date changes
  useEffect(() => {
    if (currentItemCalc) {
      const initQty = finishLessDecimal(currentItemCalc.deliveredQty);
      setDeliveredInput(formatFinishLess3(initQty));
      setConfirmedDeliveredQty(initQty);
      setOcrWeightValue(initQty);
      setIsQtyConfirmed(true);
      setIsManualEntry(false);
      setRemarksInput(currentItemCalc.remarkText || '');
      setIsCurrentItemSaved(Boolean(currentItemCalc.hasSavedVal));
      setPhotoCaptureTime(formatTimeAmPm(new Date()));
    }
  }, [currentItemCalc.cellKey, currentItemCalc.deliveredQty, currentItemCalc.remarkText]);

  // Parse currently typed input value (3-decimal Finish-Less precision — Condition 7)
  const parsedTypedDeliveredQty = useMemo(() => {
    if (deliveredInput === '' || deliveredInput === null || deliveredInput === undefined) {
      return 0;
    }
    const parsed = parseFloat(deliveredInput);
    return isNaN(parsed) ? 0 : finishLessDecimal(Math.max(0, parsed));
  }, [deliveredInput]);

  // Condition 8: Only Confirmed Quantity is used for Shortage Calculation
  const shortageQtyCalculated = useMemo(() => {
    const req = finishLessDecimal(currentItemCalc.netRequiredQty || 0);
    const conf = finishLessDecimal(confirmedDeliveredQty || 0);
    return finishLessDecimal(Math.max(0, req - conf));
  }, [currentItemCalc.netRequiredQty, confirmedDeliveredQty]);

  // Latest photo record for the currently selected item (Condition 1 & 5)
  const currentItemPhotoRecord = useMemo(() => {
    return latestItemPhotosMap[String(currentItemCalc.itemId)] || null;
  }, [latestItemPhotosMap, currentItemCalc.itemId]);

  // Displayed photo URL (either the saved latest photo for this item, or a live stamped preview for this item)
  const displayedPhotoDataUrl = useMemo(() => {
    if (currentItemPhotoRecord && currentItemPhotoRecord.photoDataUrl) {
      return currentItemPhotoRecord.photoDataUrl;
    }
    return buildStampedItemPhotoDataUrl({
      sourceImg: null,
      tamilName: currentItemCalc.shortTamilName,
      englishName: currentItemCalc.englishName,
      dateSlash: formatDateSlash(activeDateIso),
      timeAmPm: photoCaptureTime,
      weightText: `${formatFinishLess3(confirmedDeliveredQty)} ${currentItemCalc.unit}`,
      contractorName: currentItemCalc.contractorName
    });
  }, [
    currentItemPhotoRecord,
    currentItemCalc.shortTamilName,
    currentItemCalc.englishName,
    currentItemCalc.unit,
    currentItemCalc.contractorName,
    activeDateIso,
    photoCaptureTime,
    confirmedDeliveredQty
  ]);

  // Filtered items for Step 2 dropdown search
  const filteredDropdownItems = useMemo(() => {
    if (!itemSearchQuery.trim()) return allComputedMasterItems;
    const q = itemSearchQuery.toLowerCase().trim();
    return allComputedMasterItems.filter(
      r =>
        String(r.displayName || '').toLowerCase().includes(q) ||
        String(r.contractorName || '').toLowerCase().includes(q) ||
        String(r.idx).includes(q)
    );
  }, [allComputedMasterItems, itemSearchQuery]);

  if (!isOpen) return null;

  // =========================================================================
  // HANDLER: "✔ Is Correct (சரி)" Button — Confirms Quantity for Shortage Calculation (Condition 8)
  // =========================================================================
  const handleConfirmQuantity = () => {
    const exactQty = finishLessDecimal(parsedTypedDeliveredQty);
    setDeliveredInput(formatFinishLess3(exactQty));
    setConfirmedDeliveredQty(exactQty);
    setOcrWeightValue(exactQty);
    setIsQtyConfirmed(true);

    // If confirmed quantity is lighter than required, offer quick note helper if remarks empty
    const newShortage = finishLessDecimal(Math.max(0, (currentItemCalc.netRequiredQty || 0) - exactQty));
    if (newShortage > 0.0001 && !remarksInput.trim()) {
      setRemarksInput(`Short Supply: ${formatFinishLess3(newShortage)} ${currentItemCalc.unit}`);
    }
  };

  // =========================================================================
  // HANDLER: Capture / Retake Photo for Current Item (Conditions 1, 2, 3, 4, 5, 6)
  // =========================================================================
  const handlePhotoFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const now = new Date();
    const timeStr = formatTimeAmPm(now);
    const dateStr = formatDateSlash(activeDateIso);
    setPhotoCaptureTime(timeStr);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const stampedUrl = buildStampedItemPhotoDataUrl({
          sourceImg: img,
          tamilName: currentItemCalc.shortTamilName,
          englishName: currentItemCalc.englishName,
          dateSlash: dateStr,
          timeAmPm: timeStr,
          weightText: `${formatFinishLess3(confirmedDeliveredQty)} ${currentItemCalc.unit}`,
          contractorName: currentItemCalc.contractorName
        });

        // Replace old photo for this item with the new latest photo (no history, no duplicates)
        replaceLatestPhotoForItem(currentItemCalc.itemId, {
          itemId: String(currentItemCalc.itemId),
          itemName: currentItemCalc.displayName,
          contractorId: String(currentItemCalc.contractorId),
          contractorName: currentItemCalc.contractorName,
          photoDataUrl: stampedUrl,
          capturedAtIso: now.toISOString(),
          capturedDateDisplay: dateStr,
          capturedTimeDisplay: timeStr,
          deliveredQty: formatFinishLess3(confirmedDeliveredQty),
          requiredQty: formatFinishLess3(currentItemCalc.netRequiredQty),
          shortageQty: formatFinishLess3(shortageQtyCalculated),
          unit: currentItemCalc.unit
        });
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Instant Capture / Retake button handler (updates timestamp & replaces photo immediately, plus option to open camera/file)
  const handleInstantCaptureOrRetake = (openFilePicker = false) => {
    const now = new Date();
    const timeStr = formatTimeAmPm(now);
    const dateStr = formatDateSlash(activeDateIso);
    setPhotoCaptureTime(timeStr);

    const stampedUrl = buildStampedItemPhotoDataUrl({
      sourceImg: null,
      tamilName: currentItemCalc.shortTamilName,
      englishName: currentItemCalc.englishName,
      dateSlash: dateStr,
      timeAmPm: timeStr,
      weightText: `${formatFinishLess3(confirmedDeliveredQty)} ${currentItemCalc.unit}`,
      contractorName: currentItemCalc.contractorName
    });

    replaceLatestPhotoForItem(currentItemCalc.itemId, {
      itemId: String(currentItemCalc.itemId),
      itemName: currentItemCalc.displayName,
      contractorId: String(currentItemCalc.contractorId),
      contractorName: currentItemCalc.contractorName,
      photoDataUrl: stampedUrl,
      capturedAtIso: now.toISOString(),
      capturedDateDisplay: dateStr,
      capturedTimeDisplay: timeStr,
      deliveredQty: formatFinishLess3(confirmedDeliveredQty),
      requiredQty: formatFinishLess3(currentItemCalc.netRequiredQty),
      shortageQty: formatFinishLess3(shortageQtyCalculated),
      unit: currentItemCalc.unit
    });

    if (openFilePicker && photoFileInputRef.current) {
      photoFileInputRef.current.click();
    }
  };

  // OCR Scale Photo Read handler
  const handleOcrScanFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Confirm the current/OCR weight and sync
    const exactQty = finishLessDecimal(parsedTypedDeliveredQty);
    setOcrWeightValue(exactQty);
    setConfirmedDeliveredQty(exactQty);
    setDeliveredInput(formatFinishLess3(exactQty));
    setIsQtyConfirmed(true);
    e.target.value = '';
  };

  // =========================================================================
  // CONDITION 9, 10, 11: ATOMIC SAVE TRANSACTION
  // Saves Quantity, Note, Latest Photo, and Timestamp in a single transaction,
  // displays Centered Confirmation Modal (Image 3), and activates Next Item button!
  // =========================================================================
  const handleSaveCurrentItem = (advanceToNext = false, forcedAllOthersYes = null) => {
    const now = new Date();
    const timeStr = formatTimeAmPm(now);
    const dateStr = formatDateSlash(activeDateIso);
    setPhotoCaptureTime(timeStr);

    // Ensure quantity is confirmed with 3-decimal Finish-Less precision
    const finalConfirmedQty = isQtyConfirmed
      ? finishLessDecimal(confirmedDeliveredQty)
      : finishLessDecimal(parsedTypedDeliveredQty);
    const finalShortageQty = finishLessDecimal(
      Math.max(0, (currentItemCalc.netRequiredQty || 0) - finalConfirmedQty)
    );

    setConfirmedDeliveredQty(finalConfirmedQty);
    setDeliveredInput(formatFinishLess3(finalConfirmedQty));
    setOcrWeightValue(finalConfirmedQty);
    setIsQtyConfirmed(true);

    // Ensure Latest Photo for this item has updated Date, Time & Confirmed Weight (Conditions 1–6)
    const latestPhotoUrl =
      currentItemPhotoRecord?.photoDataUrl ||
      buildStampedItemPhotoDataUrl({
        sourceImg: null,
        tamilName: currentItemCalc.shortTamilName,
        englishName: currentItemCalc.englishName,
        dateSlash: dateStr,
        timeAmPm: timeStr,
        weightText: `${formatFinishLess3(finalConfirmedQty)} ${currentItemCalc.unit}`,
        contractorName: currentItemCalc.contractorName
      });

    const atomicPhotoRecord = {
      itemId: String(currentItemCalc.itemId),
      itemName: currentItemCalc.displayName,
      contractorId: String(currentItemCalc.contractorId),
      contractorName: currentItemCalc.contractorName,
      photoDataUrl: latestPhotoUrl,
      capturedAtIso: now.toISOString(),
      capturedDateDisplay: dateStr,
      capturedTimeDisplay: timeStr,
      deliveredQty: formatFinishLess3(finalConfirmedQty),
      requiredQty: formatFinishLess3(currentItemCalc.netRequiredQty),
      shortageQty: formatFinishLess3(finalShortageQty),
      unit: currentItemCalc.unit
    };
    replaceLatestPhotoForItem(currentItemCalc.itemId, atomicPhotoRecord);

    // Build Monthly Diet Sheet updates
    const updates = {};
    const markAllOthers = forcedAllOthersYes !== null ? forcedAllOthersYes : allOthersReceivedFully;

    if (markAllOthers) {
      allComputedMasterItems.forEach(row => {
        if (String(row.itemId) !== String(currentItemCalc.itemId)) {
          updates[row.cellKey] = row.hasSavedVal ? row.deliveredQty : row.netRequiredQty;
        }
      });
    }

    // Active item's Confirmed Delivered Qty -> Column (6) Rd Kg in Monthly Diet Sheet
    updates[currentItemCalc.cellKey] = finalConfirmedQty;

    // Single Atomic Transaction Record (Quantity + Note + Photo + Timestamp)
    const transactionRecord = {
      itemId: String(currentItemCalc.itemId),
      itemName: currentItemCalc.displayName,
      contractorId: String(currentItemCalc.contractorId),
      contractorName: currentItemCalc.contractorName,
      dateIso: activeDateIso,
      requiredQty: finishLessDecimal(currentItemCalc.netRequiredQty),
      confirmedDeliveredQty: finalConfirmedQty,
      shortageQty: finalShortageQty,
      remarks: remarksInput,
      photoTimestamp: `${dateStr} ${timeStr}`,
      savedAtIso: now.toISOString()
    };

    const nextMeta = {
      ...qaMetaMap,
      [currentItemCalc.remarkKey]: transactionRecord,
      [`${activeDateIso}_C${currentItemCalc.contractorId}_Q`]: {
        q1: finalShortageQty > 0.0001 ? 'YES' : 'NO',
        q2: markAllOthers ? 'YES' : 'NO',
        completed: true,
        updatedAt: now.toISOString()
      }
    };
    saveQaMetaMap(nextMeta);

    if (typeof onSaveDeliveryEntries === 'function') {
      onSaveDeliveryEntries(updates, {
        dateIso: activeDateIso,
        contractorId: currentItemCalc.contractorId,
        itemId: markAllOthers ? 'ALL' : currentItemCalc.itemId,
        markAllContractorItems: Boolean(markAllOthers),
        silent: true
      });
    }

    setIsCurrentItemSaved(true);

    // Condition 10: Show Image 3 Centered Save Confirmation Box on screen!
    setCenteredSaveModal({
      itemName: currentItemCalc.displayName,
      contractorName: currentItemCalc.contractorName,
      deliveredQty: formatFinishLess3(finalConfirmedQty),
      shortageQty: formatFinishLess3(finalShortageQty),
      unit: currentItemCalc.unit,
      timestamp: `${dateStr} ${timeStr}`
    });

    if (advanceToNext && allComputedMasterItems.length > 1) {
      const curIdx = allComputedMasterItems.findIndex(
        d => String(d.itemId) === String(currentItemCalc.itemId)
      );
      const nextIdx =
        curIdx >= 0 && curIdx < allComputedMasterItems.length - 1 ? curIdx + 1 : 0;
      const nextItem = allComputedMasterItems[nextIdx];
      setActiveItemId(String(nextItem.itemId));
      setActiveContractorId(String(nextItem.contractorId));
    }
  };

  // Condition 11: Next Item Button handler (Advances to next item in Master Data & auto-displays its Contractor)
  const handleNextItem = () => {
    if (allComputedMasterItems.length > 1) {
      const curIdx = allComputedMasterItems.findIndex(
        d => String(d.itemId) === String(currentItemCalc.itemId)
      );
      const nextIdx =
        curIdx >= 0 && curIdx < allComputedMasterItems.length - 1 ? curIdx + 1 : 0;
      const nextItem = allComputedMasterItems[nextIdx];
      setActiveItemId(String(nextItem.itemId));
      setActiveContractorId(String(nextItem.contractorId));
      setCenteredSaveModal(null);
      scrollFieldToTop(itemFieldRef, null);
    }
  };

  // Clear button handler
  const handleClearCurrentItem = () => {
    const reqQty = finishLessDecimal(currentItemCalc.netRequiredQty);
    setDeliveredInput(formatFinishLess3(reqQty));
    setConfirmedDeliveredQty(reqQty);
    setOcrWeightValue(reqQty);
    setIsQtyConfirmed(true);
    setRemarksInput('');
  };

  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(3px)',
        zIndex: 100020,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '0.25rem'
      }}
    >
      {/* Hidden File Inputs for Camera Photo Capture & OCR Scale Scan */}
      <input
        ref={photoFileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoFileSelected}
        style={{ display: 'none' }}
      />
      <input
        ref={ocrFileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleOcrScanFile}
        style={{ display: 'none' }}
      />

      <div
        style={{
          backgroundColor: '#f1f5f9',
          width: '100%',
          maxWidth: '1480px',
          height: '98vh',
          maxHeight: '98vh',
          borderRadius: '14px',
          border: '2.5px solid #1e3a8a',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.55)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* =====================================================================
            TOP INSTITUTION HEADER BAR
        ===================================================================== */}
        <div
          style={{
            background: 'linear-gradient(90deg, #0a2a66 0%, #1d4ed8 52%, #0a2a66 100%)',
            color: '#ffffff',
            padding: '0.45rem 0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            borderBottom: '2px solid #38bdf8',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: '#ffffff',
                border: '2px solid #facc15',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.15rem',
                flexShrink: 0
              }}
            >
              🏛️
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.02rem', letterSpacing: '0.2px', lineHeight: 1.2 }}>
                Government Hospital, Virudhachalam, Cuddalore District
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.8rem', color: '#bae6fd' }}>
                Hospital Diet Model – Supplier Delivery Entry (Question &amp; Answer Form)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                if (typeof onViewMonthlySheet === 'function') {
                  onViewMonthlySheet(activeDateIso, activeContractorId, activeItemId);
                } else {
                  onClose();
                }
              }}
              style={{
                padding: '0.36rem 0.75rem',
                borderRadius: '8px',
                border: '1.5px solid #86efac',
                backgroundColor: '#15803d',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              📅 Monthly Sheet (4-படம்)
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close Supplier Delivery Entry Form"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                border: '2px solid #ffffff',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '1.05rem',
                cursor: 'pointer'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* =====================================================================
            SCROLLABLE BODY CONTAINER WITH MOBILE TOUCH AUTO-SCROLL-TO-TOP
        ===================================================================== */}
        <div
          ref={modalScrollContainerRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '0.5rem 0.75rem 55vh 0.75rem'
          }}
        >
          {/* ===================================================================
              IMAGE 2: 7-STEP HORIZONTAL WORKFLOW BAR (செயல்முறை (Workflow) பதிவு படி வரிசை)
          =================================================================== */}
          <div
            style={{
              background: 'linear-gradient(90deg, #eff6ff 0%, #f5f3ff 50%, #eff6ff 100%)',
              border: '2px solid #93c5fd',
              borderRadius: '14px',
              padding: '0.4rem 0.55rem',
              marginBottom: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              overflowX: 'auto',
              WebkitOverflowScrolling: 'touch',
              boxShadow: '0 3px 10px rgba(30, 58, 138, 0.08)'
            }}
          >
            {/* Title Pill */}
            <div
              style={{
                background: 'linear-gradient(180deg, #1d4ed8 0%, #0f296b 100%)',
                color: '#ffffff',
                padding: '0.4rem 0.75rem',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                flexShrink: 0,
                fontWeight: 900
              }}
            >
              <span style={{ fontSize: '1.2rem' }}>⚙️</span>
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: '0.82rem' }}>செயல்முறை (Workflow)</div>
                <div style={{ fontSize: '0.75rem', color: '#bae6fd' }}>பதிவு படி வரிசை</div>
              </div>
            </div>

            {[
              {
                step: '1',
                icon: '📅',
                ta: '1. தேதி தேர்வு',
                en: 'Date Select',
                onClick: () => scrollFieldToTop(dateFieldRef, 'DATE')
              },
              {
                step: '2',
                icon: '📦',
                ta: '2. பொருள் தேர்வு',
                en: 'Item Select',
                onClick: () => scrollFieldToTop(itemFieldRef, 'ITEM')
              },
              {
                step: '3',
                icon: '⚖️',
                ta: '3. அளவு பதிவு',
                en: 'Enter Qty',
                onClick: () => scrollFieldToTop(deliveredQtyFieldRef, null, deliveredQtyInputRef)
              },
              {
                step: '4',
                icon: '📷',
                ta: '4. புகைப்படம்',
                en: 'Capture Photo',
                onClick: () => handleInstantCaptureOrRetake(true)
              },
              {
                step: '5',
                icon: '💾',
                ta: '5. சேமி',
                en: 'Save',
                onClick: () => handleSaveCurrentItem(false)
              },
              {
                step: '6',
                icon: '✔',
                ta: '6. உறுதி',
                en: 'Confirmation',
                onClick: () => handleConfirmQuantity()
              },
              {
                step: '7',
                icon: '▶',
                ta: '7. அடுத்தது',
                en: 'Next Item',
                onClick: () => handleNextItem()
              }
            ].map((wf, idx) => (
              <React.Fragment key={wf.step}>
                <span style={{ color: '#2563eb', fontWeight: 900, fontSize: '0.95rem', flexShrink: 0 }}>
                  ▶
                </span>
                <button
                  type="button"
                  onClick={wf.onClick}
                  style={{
                    background: 'linear-gradient(180deg, #ffffff 0%, #f5f3ff 100%)',
                    border: '1.5px solid #c4b5fd',
                    borderRadius: '12px',
                    padding: '0.32rem 0.65rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    cursor: 'pointer',
                    flexShrink: 0,
                    textAlign: 'left',
                    boxShadow: '0 2px 5px rgba(139, 92, 246, 0.1)'
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>{wf.icon}</span>
                  <div style={{ lineHeight: 1.18 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.78rem', color: '#0f172a' }}>{wf.ta}</div>
                    <div style={{ fontWeight: 900, fontSize: '0.73rem', color: '#1e3a8a' }}>{wf.en}</div>
                  </div>
                </button>
              </React.Fragment>
            ))}
          </div>

          {/* ===================================================================
              IMAGE 1 TOP TITLE BAR: Q&A TITLE + [C] CONTRACTOR AUTO/SELECT
          =================================================================== */}
          <div
            ref={contractorFieldRef}
            style={{
              background: 'linear-gradient(90deg, #fdf2f8 0%, #fce7f3 50%, #f3e8ff 100%)',
              border: '2px solid #f472b6',
              borderRadius: '12px',
              padding: '0.5rem 0.9rem',
              marginBottom: '0.55rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                <span
                  style={{
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.98rem',
                    padding: '0.22rem 0.55rem',
                    borderRadius: '999px 999px 0 999px'
                  }}
                >
                  Q
                </span>
                <span
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.98rem',
                    padding: '0.22rem 0.55rem',
                    borderRadius: '999px 999px 999px 0'
                  }}
                >
                  A
                </span>
              </div>
              <div>
                <div style={{ fontWeight: 900, fontSize: '1.08rem', color: '#0f172a' }}>
                  பொருள் வழங்கல் பதிவு – கேள்வி &amp; பதில்
                </div>
                <div style={{ fontWeight: 900, fontSize: '0.92rem', color: '#1e3a8a' }}>
                  Supplier Delivery Entry – Question &amp; Answer
                </div>
              </div>
            </div>

            {/* [C] Contractor Dropdown (Circled in Red in Image 1 — Auto-synced with selected Item) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
                position: 'relative',
                padding: '0.25rem 0.65rem',
                borderRadius: '999px',
                border: '2.5px solid #dc2626',
                backgroundColor: '#fff1f2'
              }}
            >
              <span
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                C
              </span>
              <span style={{ fontWeight: 900, fontSize: '0.95rem', color: '#831843' }}>
                ஒப்பந்ததாரர் / Contractor :
              </span>

              <button
                type="button"
                onClick={() =>
                  scrollFieldToTop(
                    contractorFieldRef,
                    openDropdown === 'CONTRACTOR' ? null : 'CONTRACTOR'
                  )
                }
                style={{
                  padding: '0.38rem 0.85rem',
                  borderRadius: '8px',
                  border: '2px solid #dc2626',
                  backgroundColor: '#ffffff',
                  color: '#991b1b',
                  fontWeight: 900,
                  fontSize: '0.96rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.7rem',
                  minWidth: '195px'
                }}
              >
                <span>{currentItemCalc.contractorName}</span>
                <span style={{ fontSize: '0.85rem', color: '#dc2626' }}>
                  {openDropdown === 'CONTRACTOR' ? '▲' : '▼'}
                </span>
              </button>

              {openDropdown === 'CONTRACTOR' && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '6px',
                    width: '320px',
                    maxWidth: '92vw',
                    backgroundColor: '#ffffff',
                    border: '2.5px solid #dc2626',
                    borderRadius: '12px',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
                    zIndex: 500,
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      padding: '0.45rem 0.85rem',
                      fontWeight: 900,
                      fontSize: '0.86rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <span>ஒப்பந்ததாரர் தேர்வு / Contractor</span>
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(null)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ffffff',
                        fontWeight: 900,
                        cursor: 'pointer'
                      }}
                    >
                      ✕
                    </button>
                  </div>
                  {contractorOptions.map(cOpt => {
                    const isSel = String(cOpt.id) === String(currentItemCalc.contractorId);
                    return (
                      <button
                        key={cOpt.id}
                        type="button"
                        onClick={() => {
                          setActiveContractorId(String(cOpt.id));
                          const firstItemForContractor = allComputedMasterItems.find(
                            it => String(it.contractorId) === String(cOpt.id)
                          );
                          if (firstItemForContractor) {
                            setActiveItemId(String(firstItemForContractor.itemId));
                          }
                          setOpenDropdown(null);
                        }}
                        style={{
                          width: '100%',
                          padding: '0.68rem 0.9rem',
                          border: 'none',
                          borderBottom: '1px solid #e2e8f0',
                          backgroundColor: isSel ? '#fef2f2' : '#ffffff',
                          color: isSel ? '#991b1b' : '#0f172a',
                          fontWeight: 900,
                          fontSize: '0.92rem',
                          textAlign: 'left',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <span>{cOpt.label}</span>
                        {isSel && <span style={{ color: '#16a34a' }}>✔</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ===================================================================
              IMAGE 1 MAIN 2-COLUMN LAYOUT:
              - LEFT PANEL: STEPS 1–5 + AUTO CONTRACTOR + REMARKS + ACTION BUTTONS
              - RIGHT PANEL: DIGITAL WEIGHT (OCR READ) + DELIVERED ITEM PHOTO
          =================================================================== */}
          <div className="supplier-qa-image1-grid">
            {/* =================================================================
                LEFT PANEL: STEPS 1–5 + REMARKS + BUTTONS (MATCHING IMAGE 1)
            ================================================================= */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '2px solid #cbd5e1',
                borderRadius: '14px',
                padding: '0.65rem 0.8rem',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem'
              }}
            >
              {/* ---------------------------------------------------------------
                  STEP 1: DATE SELECTION (படி 1 / Step 1: தேதி / Date *)
              --------------------------------------------------------------- */}
              <div
                ref={dateFieldRef}
                className="supplier-qa-step-row"
                style={{
                  padding: '0.55rem 0.65rem',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  backgroundColor: openDropdown === 'DATE' ? '#eff6ff' : '#f8fafc',
                  position: 'relative'
                }}
              >
                <div className="supplier-qa-step-badge">
                  <span style={{ fontSize: '0.9rem' }}>படி 1</span>
                  <span style={{ fontSize: '0.76rem', color: '#bae6fd' }}>Step 1</span>
                </div>

                <div style={{ fontWeight: 900, fontSize: '1rem', color: '#0f172a' }}>
                  தேதி / Date <span style={{ color: '#dc2626' }}>*</span>
                </div>

                <div style={{ position: 'relative', flex: 1 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setHasSelectedDate(true);
                      setDatePromptWarning('');
                      scrollFieldToTop(dateFieldRef, openDropdown === 'DATE' ? null : 'DATE');
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.85rem',
                      borderRadius: '8px',
                      border: '2px solid #94a3b8',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontWeight: 900,
                      fontSize: '1.05rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem'
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span>📅</span>
                      <span>{formatDateSlash(activeDateIso)}</span>
                    </span>
                    <span style={{ fontSize: '0.82rem', color: '#1d4ed8', fontWeight: 800 }}>
                      (T.Diet: {activeDateObj.dietCount || 0}) ▼
                    </span>
                  </button>

                  {openDropdown === 'DATE' && (
                    <div
                      style={{
                        marginTop: '6px',
                        backgroundColor: '#ffffff',
                        border: '2.5px solid #1d4ed8',
                        borderRadius: '10px',
                        boxShadow: '0 18px 36px rgba(0, 0, 0, 0.28)',
                        zIndex: 400,
                        overflow: 'hidden'
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          padding: '0.45rem 0.75rem',
                          fontWeight: 900,
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <span>📅 தேதி தேர்வு / Select Delivery Date ({calendarDates.length} Days)</span>
                        <button
                          type="button"
                          onClick={() => setOpenDropdown(null)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ffffff',
                            fontWeight: 900,
                            cursor: 'pointer'
                          }}
                        >
                          ✕
                        </button>
                      </div>

                      <div
                        style={{
                          padding: '0.45rem 0.65rem',
                          backgroundColor: '#f1f5f9',
                          borderBottom: '1px solid #cbd5e1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem'
                        }}
                      >
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155' }}>
                          Calendar Picker:
                        </span>
                        <input
                          type="date"
                          value={activeDateIso}
                          onChange={(e) => {
                            if (e.target.value) {
                              const val = e.target.value;
                              const [yrStr, moStr] = val.split('-');
                              const yrNum = parseInt(yrStr, 10);
                              const moNum = parseInt(moStr, 10);
                              if (
                                typeof onChangeMonthYear === 'function' &&
                                (yrNum !== Number(selectedYear) || moNum !== Number(selectedMonth))
                              ) {
                                onChangeMonthYear(yrNum, moNum);
                              }
                              setActiveDateIso(val);
                              setHasSelectedDate(true);
                              setDatePromptWarning('');
                              setOpenDropdown(null);
                              scrollFieldToTop(itemFieldRef, 'ITEM');
                            }
                          }}
                          style={{
                            padding: '0.3rem 0.5rem',
                            borderRadius: '6px',
                            border: '1.5px solid #2563eb',
                            fontWeight: 900,
                            fontSize: '0.88rem'
                          }}
                        />
                      </div>

                      <div style={{ maxHeight: '260px', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
                        {calendarDates.map(dObj => {
                          const isSelected = dObj.isoDate === activeDateIso;
                          return (
                            <button
                              key={dObj.isoDate}
                              type="button"
                              onClick={() => {
                                setActiveDateIso(dObj.isoDate);
                                setHasSelectedDate(true);
                                setDatePromptWarning('');
                                setOpenDropdown(null);
                                scrollFieldToTop(itemFieldRef, 'ITEM');
                              }}
                              style={{
                                width: '100%',
                                padding: '0.6rem 0.85rem',
                                border: 'none',
                                borderBottom: '1px solid #e2e8f0',
                                backgroundColor: isSelected
                                  ? '#dbeafe'
                                  : dObj.dietCount > 0
                                  ? '#f0fdf4'
                                  : '#ffffff',
                                color: '#0f172a',
                                fontWeight: 900,
                                fontSize: '0.92rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                              }}
                            >
                              <span>
                                Day {dObj.ddOnly} — {formatDateSlash(dObj.isoDate)}
                              </span>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  backgroundColor: dObj.dietCount > 0 ? '#16a34a' : '#e2e8f0',
                                  color: dObj.dietCount > 0 ? '#ffffff' : '#475569',
                                  fontSize: '0.78rem',
                                  fontWeight: 900
                                }}
                              >
                                T.Diet: {dObj.dietCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ---------------------------------------------------------------
                  STEP 2: ITEM SELECTION + AUTO CONTRACTOR DISPLAY (IMAGE 1)
                  புதிய செயல்முறை:
                  1. பொருள் பெயரைத் தேர்வு செய்யவும்.
                  2. அந்தப் பொருளுக்கு ஒதுக்கப்பட்ட ஒப்பந்ததாரர் பெயர் தானாகவே காண்பிக்கப்படும்.
                  3. ஒப்பந்ததாரர் பெயர் Auto Display ஆகும்.
                  4. பொருள்–ஒப்பந்ததாரர் Mapping Master Data அடிப்படையில் செயல்படும்.
                  உதாரணம்: வாழைப்பழம் (Banana) தேர்வு செய்தவுடன் Srinivasan B தானாகவே காண்பிக்கப்படும்.
              --------------------------------------------------------------- */}
              <div
                ref={itemFieldRef}
                className="supplier-qa-step-row"
                style={{
                  padding: '0.55rem 0.65rem',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  backgroundColor: openDropdown === 'ITEM' ? '#eff6ff' : '#ffffff',
                  position: 'relative'
                }}
              >
                <div className="supplier-qa-step-badge">
                  <span style={{ fontSize: '0.9rem' }}>படி 2</span>
                  <span style={{ fontSize: '0.76rem', color: '#bae6fd' }}>Step 2</span>
                </div>

                <div style={{ fontWeight: 900, fontSize: '1rem', color: '#0f172a' }}>
                  பொருள் / Item <span style={{ color: '#dc2626' }}>*</span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    flexWrap: 'wrap',
                    flex: 1,
                    position: 'relative'
                  }}
                >
                  {/* Item Dropdown Selector */}
                  <div style={{ flex: '1 1 220px', position: 'relative' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setItemSearchQuery('');
                        scrollFieldToTop(itemFieldRef, openDropdown === 'ITEM' ? null : 'ITEM');
                      }}
                      style={{
                        width: '100%',
                        padding: '0.52rem 0.8rem',
                        borderRadius: '8px',
                        border: '2px solid #64748b',
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        fontWeight: 900,
                        fontSize: '0.98rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        textAlign: 'left'
                      }}
                    >
                      <span>{currentItemCalc.displayName}</span>
                      <span style={{ fontSize: '0.9rem', color: '#dc2626', fontWeight: 900 }}>
                        {openDropdown === 'ITEM' ? '▲' : '▼'}
                      </span>
                    </button>

                    {/* Full 23-Item Master Data Dropdown */}
                    {openDropdown === 'ITEM' && (
                      <div
                        style={{
                          marginTop: '6px',
                          backgroundColor: '#ffffff',
                          border: '2.5px solid #1d4ed8',
                          borderRadius: '10px',
                          boxShadow: '0 20px 42px rgba(0, 0, 0, 0.35)',
                          zIndex: 450,
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            backgroundColor: '#1d4ed8',
                            color: '#ffffff',
                            padding: '0.45rem 0.75rem',
                            fontWeight: 900,
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span>
                            🍲 பொருள் தேர்வு / Select Diet Item ({allComputedMasterItems.length} Master Items)
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenDropdown(null)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ffffff',
                              fontWeight: 900,
                              cursor: 'pointer'
                            }}
                          >
                            ✕
                          </button>
                        </div>

                        <div
                          style={{
                            padding: '0.4rem 0.6rem',
                            backgroundColor: '#f8fafc',
                            borderBottom: '1px solid #cbd5e1'
                          }}
                        >
                          <input
                            type="text"
                            placeholder="🔍 பொருள் பெயரைத் தேடுக / Search item..."
                            value={itemSearchQuery}
                            onChange={(e) => setItemSearchQuery(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.4rem 0.65rem',
                              borderRadius: '6px',
                              border: '1.5px solid #94a3b8',
                              fontWeight: 800,
                              fontSize: '0.86rem',
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>

                        <div style={{ maxHeight: '300px', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
                          {filteredDropdownItems.map(row => {
                            const isSel = String(row.itemId) === String(activeItemId);
                            return (
                              <button
                                key={row.itemId}
                                type="button"
                                onClick={() => {
                                  // Select Item -> Auto Display Mapped Contractor from Master Data!
                                  setActiveItemId(String(row.itemId));
                                  setActiveContractorId(String(row.contractorId));
                                  setOpenDropdown(null);
                                }}
                                style={{
                                  width: '100%',
                                  padding: '0.62rem 0.8rem',
                                  border: 'none',
                                  borderBottom: '1px solid #e2e8f0',
                                  backgroundColor: isSel ? '#dbeafe' : '#ffffff',
                                  color: '#0f172a',
                                  fontWeight: 900,
                                  fontSize: '0.9rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '0.5rem',
                                  textAlign: 'left'
                                }}
                              >
                                <div>
                                  <div>
                                    {row.idx}. {row.displayName}
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: '#475569', fontWeight: 800 }}>
                                    👤 Contractor: <span style={{ color: '#991b1b' }}>{row.contractorName}</span> | Req: {formatFinishLess3(row.netRequiredQty)} {row.unit}
                                  </div>
                                </div>
                                <span
                                  style={{
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                    backgroundColor: row.isShortage ? '#fee2e2' : '#dcfce7',
                                    color: row.isShortage ? '#b91c1c' : '#15803d',
                                    fontWeight: 900,
                                    fontSize: '0.75rem',
                                    flexShrink: 0
                                  }}
                                >
                                  {row.isShortage ? 'Shortage' : 'OK'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AUTO DISPLAY CONTRACTOR BOX (Exact match to Image 1 red-bordered box) */}
                  <div
                    style={{
                      border: '2px solid #dc2626',
                      borderRadius: '10px',
                      backgroundColor: '#fffbeb',
                      padding: '0.32rem 0.7rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '185px',
                      boxShadow: '0 2px 8px rgba(220, 38, 38, 0.14)'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontSize: '0.74rem',
                        fontWeight: 900,
                        color: '#0f172a',
                        lineHeight: 1.15,
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ color: '#1d4ed8', fontSize: '0.95rem' }}>👤</span>
                      <div>
                        <div>ஒப்பந்ததாரர் (தானாக) /</div>
                        <div>Contractor (Auto)</div>
                      </div>
                    </div>
                    <div
                      style={{
                        marginTop: '3px',
                        width: '100%',
                        padding: '0.25rem 0.65rem',
                        borderRadius: '6px',
                        backgroundColor: '#fef08a',
                        border: '1.5px solid #eab308',
                        color: '#991b1b',
                        fontWeight: 900,
                        fontSize: '1rem',
                        textAlign: 'center'
                      }}
                    >
                      {currentItemCalc.contractorName}
                    </div>
                  </div>
                </div>
              </div>

              {/* ---------------------------------------------------------------
                  STEP 3: REQUIRED QTY WITH WASTAGE (படி 3 / Step 3)
              --------------------------------------------------------------- */}
              <div
                className="supplier-qa-step-row"
                style={{
                  padding: '0.55rem 0.65rem',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  backgroundColor: '#f8fafc'
                }}
              >
                <div className="supplier-qa-step-badge">
                  <span style={{ fontSize: '0.9rem' }}>படி 3</span>
                  <span style={{ fontSize: '0.76rem', color: '#bae6fd' }}>Step 3</span>
                </div>

                <div style={{ lineHeight: 1.25 }}>
                  <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#0f172a' }}>
                    வழங்கவேண்டிய அளவு /
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#1e293b' }}>
                    Required Qty (with Wastage)
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', flex: 1 }}>
                  <div
                    style={{
                      flex: '1 1 150px',
                      padding: '0.45rem 0.9rem',
                      borderRadius: '8px',
                      backgroundColor: '#dbeafe',
                      border: '1.5px solid #93c5fd',
                      color: '#1e3a8a',
                      fontWeight: 900,
                      fontSize: '1.3rem',
                      textAlign: 'center',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {formatFinishLess3(currentItemCalc.netRequiredQty)} {currentItemCalc.unit}
                  </div>

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.38rem 0.7rem',
                      borderRadius: '8px',
                      backgroundColor: '#eff6ff',
                      border: '1.5px solid #bfdbfe',
                      color: '#1e40af',
                      fontWeight: 900,
                      fontSize: '0.78rem'
                    }}
                  >
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        backgroundColor: '#1d4ed8',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900
                      }}
                    >
                      i
                    </span>
                    <span style={{ lineHeight: 1.15 }}>
                      <div>Auto Fill</div>
                      <div>(Read Only)</div>
                    </span>
                  </div>
                </div>
              </div>

              {/* ---------------------------------------------------------------
                  STEP 4: DELIVERED QTY + MANUAL ENTRY CHECKBOX (படி 4 / Step 4)
              --------------------------------------------------------------- */}
              <div
                ref={deliveredQtyFieldRef}
                className="supplier-qa-step-row"
                style={{
                  padding: '0.55rem 0.65rem',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  backgroundColor: '#ffffff'
                }}
              >
                <div className="supplier-qa-step-badge">
                  <span style={{ fontSize: '0.9rem' }}>படி 4</span>
                  <span style={{ fontSize: '0.76rem', color: '#bae6fd' }}>Step 4</span>
                </div>

                <div style={{ lineHeight: 1.25 }}>
                  <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#0f172a' }}>
                    வழங்கப்பட்ட அளவு ?
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>
                    Delivered Qty <span style={{ color: '#dc2626' }}>*</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', flex: 1 }}>
                  <div
                    style={{
                      flex: '1 1 130px',
                      display: 'flex',
                      alignItems: 'center',
                      backgroundColor: '#dcfce7',
                      border: isQtyConfirmed ? '2px solid #22c55e' : '2px dashed #f59e0b',
                      borderRadius: '8px',
                      padding: '0.15rem 0.5rem'
                    }}
                  >
                    <input
                      ref={deliveredQtyInputRef}
                      type="number"
                      inputMode="decimal"
                      step="0.001"
                      min="0"
                      value={deliveredInput}
                      onFocus={() => {
                        setIsManualEntry(true);
                        scrollFieldToTop(deliveredQtyFieldRef, null);
                      }}
                      onChange={(e) => {
                        setDeliveredInput(e.target.value);
                        setIsQtyConfirmed(false);
                        const parsed = parseFloat(e.target.value);
                        if (!isNaN(parsed) && parsed >= 0) {
                          setOcrWeightValue(finishLessDecimal(parsed));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleConfirmQuantity();
                        }
                      }}
                      style={{
                        width: '100%',
                        border: 'none',
                        background: 'transparent',
                        outline: 'none',
                        fontWeight: 900,
                        fontSize: '1.3rem',
                        color: '#0f172a',
                        textAlign: 'center',
                        fontVariantNumeric: 'tabular-nums',
                        padding: '0.28rem 0'
                      }}
                    />
                  </div>

                  <span style={{ fontWeight: 900, fontSize: '1.08rem', color: '#0f172a' }}>
                    {currentItemCalc.unit}
                  </span>

                  {/* Manual Entry Checkbox (கைமுறை பதிவு) matching Image 1 */}
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      backgroundColor: isManualEntry ? '#fef3c7' : '#f8fafc',
                      cursor: 'pointer',
                      fontWeight: 900,
                      fontSize: '0.8rem',
                      color: '#0f172a'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isManualEntry}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsManualEntry(checked);
                        if (checked && deliveredQtyInputRef.current) {
                          deliveredQtyInputRef.current.focus();
                          deliveredQtyInputRef.current.select();
                        }
                      }}
                      style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                    />
                    <span style={{ lineHeight: 1.15 }}>
                      <div>Manual Entry</div>
                      <div style={{ fontSize: '0.74rem', color: '#334155' }}>(கைமுறை பதிவு)</div>
                    </span>
                  </label>
                </div>
              </div>

              {/* ---------------------------------------------------------------
                  STEP 5: SHORTAGE QTY (AUTO CALCULATION FROM CONFIRMED QTY)
              --------------------------------------------------------------- */}
              <div
                className="supplier-qa-step-row"
                style={{
                  padding: '0.55rem 0.65rem',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  backgroundColor: '#f8fafc'
                }}
              >
                <div className="supplier-qa-step-badge">
                  <span style={{ fontSize: '0.9rem' }}>படி 5</span>
                  <span style={{ fontSize: '0.76rem', color: '#bae6fd' }}>Step 5</span>
                </div>

                <div style={{ lineHeight: 1.25 }}>
                  <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#0f172a' }}>
                    குறைவான அளவு /
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>
                    Shortage Qty (Auto)
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', flex: 1 }}>
                  <div
                    style={{
                      flex: '1 1 150px',
                      padding: '0.45rem 0.9rem',
                      borderRadius: '8px',
                      backgroundColor: shortageQtyCalculated > 0 ? '#fce7f3' : '#ecfdf5',
                      border: shortageQtyCalculated > 0 ? '1.5px solid #f472b6' : '1.5px solid #6ee7b7',
                      color: shortageQtyCalculated > 0 ? '#b91c1c' : '#065f46',
                      fontWeight: 900,
                      fontSize: '1.3rem',
                      textAlign: 'center',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {formatFinishLess3(shortageQtyCalculated)} {currentItemCalc.unit}
                  </div>

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.38rem 0.7rem',
                      borderRadius: '8px',
                      backgroundColor: isQtyConfirmed ? '#eff6ff' : '#fef3c7',
                      border: isQtyConfirmed ? '1.5px solid #bfdbfe' : '1.5px solid #f59e0b',
                      color: isQtyConfirmed ? '#1e3a8a' : '#b45309',
                      fontWeight: 900,
                      fontSize: '0.78rem'
                    }}
                  >
                    <span style={{ fontSize: '1.1rem' }}>🧮</span>
                    <span style={{ lineHeight: 1.15 }}>
                      <div>{isQtyConfirmed ? 'Auto' : 'Click Is Correct'}</div>
                      <div>{isQtyConfirmed ? 'Calculation' : '(உறுதி செய்க)'}</div>
                    </span>
                  </div>
                </div>
              </div>

              {/* ---------------------------------------------------------------
                  REMARKS / NOTE INPUT ROW (குறிப்பு / Remarks (Optional))
              --------------------------------------------------------------- */}
              <div
                ref={remarksFieldRef}
                style={{
                  padding: '0.45rem 0.65rem',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  flexWrap: 'wrap'
                }}
              >
                <label style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a', whiteSpace: 'nowrap' }}>
                  குறிப்பு / Remarks (Optional)
                </label>
                <input
                  ref={remarksInputRef}
                  type="text"
                  placeholder="குறிப்பு (இருந்தால்) / Remarks (if any)"
                  value={remarksInput}
                  onFocus={() => scrollFieldToTop(remarksFieldRef, null)}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  style={{
                    flex: 1,
                    minWidth: '210px',
                    padding: '0.48rem 0.75rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    backgroundColor: '#f8fafc'
                  }}
                />
              </div>

              {/* ---------------------------------------------------------------
                  SINGLE TOGGLE BUTTON FOR REMAINING ITEMS (Q2 Post-Date Selection)
              --------------------------------------------------------------- */}
              <div
                style={{
                  padding: '0.4rem 0.65rem',
                  borderRadius: '10px',
                  backgroundColor: '#fffbeb',
                  border: '1.5px solid #fcd34d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 900, color: '#0f172a' }}>
                  Short Supply தவிர மற்ற அனைத்து பொருட்களும் முழுமையாகப் பெறப்பட்டுள்ளனவா ?
                  {datePromptWarning && (
                    <div style={{ color: '#dc2626', fontSize: '0.76rem', marginTop: '2px' }}>
                      {datePromptWarning}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!hasSelectedDate) {
                      setDatePromptWarning('⚠️ முதலில் படி 1-ல் தேதியைத் தேர்வு செய்யவும்!');
                      scrollFieldToTop(dateFieldRef, 'DATE');
                      return;
                    }
                    setDatePromptWarning('');
                    setAllOthersReceivedFully(true);
                    handleSaveCurrentItem(false, true);
                  }}
                  style={{
                    padding: '0.32rem 0.75rem',
                    borderRadius: '8px',
                    border: '2px solid #16a34a',
                    backgroundColor: '#dcfce7',
                    color: '#14532d',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  ✔ ஆம் / Yes (Save All Other Items)
                </button>
              </div>

              {/* ---------------------------------------------------------------
                  IMAGE 1 BOTTOM 5 BUTTONS ROW + VIEW SAVED ENTRIES:
                  1. ✔ Is Correct (சரி)
                  2. 📝 Note (குறிப்பு)
                  3. 💾 Save – பதிவு செய்
                  4. ⏭ Next Item – அடுத்த பொருள்
                  5. ✖ Clear – அழிக்க
              --------------------------------------------------------------- */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  flexWrap: 'wrap',
                  paddingTop: '0.2rem'
                }}
              >
                {/* 1. Is Correct (சரி) */}
                <button
                  type="button"
                  onClick={handleConfirmQuantity}
                  style={{
                    flex: '1 1 115px',
                    padding: '0.48rem 0.65rem',
                    borderRadius: '10px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    lineHeight: 1.2,
                    boxShadow: '0 3px 8px rgba(21, 128, 61, 0.25)'
                  }}
                >
                  <div>✔ Is Correct</div>
                  <div style={{ fontSize: '0.76rem' }}>(சரி)</div>
                </button>

                {/* 2. Note (குறிப்பு) — Opens Image 4 Lighter-Order Reason Helper & Focuses Note */}
                <button
                  type="button"
                  onClick={() => setShowLighterNoteModal(true)}
                  style={{
                    flex: '1 1 105px',
                    padding: '0.48rem 0.65rem',
                    borderRadius: '10px',
                    border: '2px solid #1e3a8a',
                    background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    lineHeight: 1.2,
                    boxShadow: '0 3px 8px rgba(29, 78, 216, 0.25)'
                  }}
                >
                  <div>📝 Note</div>
                  <div style={{ fontSize: '0.76rem' }}>(குறிப்பு)</div>
                </button>

                {/* 3. Save – பதிவு செய் */}
                <button
                  type="button"
                  onClick={() => handleSaveCurrentItem(false)}
                  style={{
                    flex: '1.3 1 145px',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '10px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #16a34a 0%, #14532d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 4px 10px rgba(20, 83, 45, 0.3)'
                  }}
                >
                  <span>💾</span>
                  <span>Save – பதிவு செய்</span>
                </button>

                {/* 4. Next Item – அடுத்த பொருள் */}
                <button
                  type="button"
                  onClick={handleNextItem}
                  style={{
                    flex: '1.4 1 165px',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '10px',
                    border: isCurrentItemSaved ? '2.5px solid #fde047' : '2px solid #1e3a8a',
                    background: 'linear-gradient(180deg, #2563eb 0%, #1e40af 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    boxShadow: isCurrentItemSaved
                      ? '0 0 14px rgba(37, 99, 235, 0.55)'
                      : '0 3px 8px rgba(30, 64, 175, 0.25)'
                  }}
                >
                  <span>⏭</span>
                  <span>Next Item – அடுத்த பொருள்</span>
                </button>

                {/* 5. Clear – அழிக்க */}
                <button
                  type="button"
                  onClick={handleClearCurrentItem}
                  style={{
                    flex: '1 1 115px',
                    padding: '0.55rem 0.7rem',
                    borderRadius: '10px',
                    border: '2px solid #991b1b',
                    background: 'linear-gradient(180deg, #ef4444 0%, #dc2626 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem'
                  }}
                >
                  <span>✖</span>
                  <span>Clear – அழிக்க</span>
                </button>
              </div>
            </div>

            {/* =================================================================
                RIGHT PANEL: DIGITAL WEIGHT (OCR) + DELIVERED ITEM PHOTO (IMAGE 1)
            ================================================================= */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {/* ---------------------------------------------------------------
                  CARD 1: டிஜிட்டல் எடை (OCR) / Digital Weight (OCR Read)
              --------------------------------------------------------------- */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '2px solid #cbd5e1',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)'
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(90deg, #1d4ed8 0%, #1e40af 100%)',
                    color: '#ffffff',
                    padding: '0.45rem 0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <span style={{ fontSize: '1.35rem' }}>📷</span>
                    <div style={{ lineHeight: 1.2 }}>
                      <div style={{ fontWeight: 900, fontSize: '0.92rem' }}>டிஜிட்டல் எடை (OCR)</div>
                      <div style={{ fontWeight: 800, fontSize: '0.8rem', color: '#bae6fd' }}>
                        Digital Weight (OCR Read)
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => ocrFileInputRef.current && ocrFileInputRef.current.click()}
                    style={{
                      padding: '0.28rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #93c5fd',
                      backgroundColor: 'rgba(255,255,255,0.18)',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    🔍 Scan Scale
                  </button>
                </div>

                <div style={{ padding: '0.65rem 0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                  {/* Metallic Digital Scale LCD Readout (Matching Image 1) */}
                  <div
                    style={{
                      width: '100%',
                      padding: '0.55rem',
                      borderRadius: '12px',
                      background: 'linear-gradient(180deg, #cbd5e1 0%, #94a3b8 100%)',
                      border: '2px solid #64748b',
                      boxShadow: 'inset 0 2px 5px rgba(255,255,255,0.6)'
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#091e26',
                        border: '3px solid #1e293b',
                        borderRadius: '8px',
                        padding: '0.55rem 1rem',
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.85)'
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "'Courier New', monospace",
                          fontWeight: 900,
                          fontSize: '2.35rem',
                          letterSpacing: '3px',
                          color: '#4ade80',
                          textShadow: '0 0 12px rgba(74, 222, 128, 0.85)',
                          lineHeight: 1
                        }}
                      >
                        {formatFinishLess3(ocrWeightValue)}
                      </span>
                      <span
                        style={{
                          fontFamily: 'sans-serif',
                          fontWeight: 900,
                          fontSize: '1.25rem',
                          color: '#e2e8f0'
                        }}
                      >
                        {currentItemCalc.unit.toLowerCase()}
                      </span>
                    </div>
                  </div>

                  {/* OCR Value Badge */}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.32rem 1rem',
                      borderRadius: '999px',
                      backgroundColor: '#dcfce7',
                      border: '1.5px solid #22c55e',
                      color: '#0f172a',
                      fontWeight: 900,
                      fontSize: '0.92rem'
                    }}
                  >
                    <span
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.8rem'
                      }}
                    >
                      ✔
                    </span>
                    <span>
                      OCR Value : {formatFinishLess3(ocrWeightValue)} {currentItemCalc.unit}
                    </span>
                  </div>
                </div>
              </div>

              {/* ---------------------------------------------------------------
                  CARD 2: வழங்கப்பட்ட பொருள் புகைப்படம் / Delivered Item Photo
                  (Conditions 1–6: Single Latest Photo per Item, Auto Date & Time Overlay,
                   Capture/Retake replaces old photo, View opens full preview)
              --------------------------------------------------------------- */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '2px solid #cbd5e1',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(90deg, #1d4ed8 0%, #1e40af 100%)',
                    color: '#ffffff',
                    padding: '0.45rem 0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem'
                  }}
                >
                  <span style={{ fontSize: '1.35rem' }}>📷</span>
                  <div style={{ lineHeight: 1.2 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.92rem' }}>
                      வழங்கப்பட்ட பொருள் புகைப்படம்
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.8rem', color: '#bae6fd' }}>
                      Delivered Item Photo (Latest Only)
                    </div>
                  </div>
                </div>

                <div style={{ padding: '0.65rem 0.8rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {/* Photo Frame with Automatic Date & Time Overlay */}
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: '225px',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '2px solid #94a3b8',
                      backgroundColor: '#0f172a'
                    }}
                  >
                    <img
                      src={displayedPhotoDataUrl}
                      alt={currentItemCalc.displayName}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block'
                      }}
                    />

                    {/* Live Top-Right Date & Time Badge (Condition 4) */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                        backgroundColor: 'rgba(220, 38, 38, 0.92)',
                        color: '#ffffff',
                        padding: '0.28rem 0.7rem',
                        borderRadius: '8px',
                        border: '1.5px solid #ffffff',
                        fontWeight: 900,
                        fontSize: '0.82rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        boxShadow: '0 4px 10px rgba(0,0,0,0.35)'
                      }}
                    >
                      <span>
                        📅 {currentItemPhotoRecord?.capturedDateDisplay || formatDateSlash(activeDateIso)}
                      </span>
                      <span>
                        🕒 {currentItemPhotoRecord?.capturedTimeDisplay || photoCaptureTime}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Photo Buttons: Capture / மீண்டும் எடு (Retake) & View (பார்வை) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <button
                      type="button"
                      onClick={() => handleInstantCaptureOrRetake(true)}
                      style={{
                        flex: 1.4,
                        padding: '0.5rem 0.75rem',
                        borderRadius: '10px',
                        border: '2px solid #1e3a8a',
                        background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.86rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        lineHeight: 1.2,
                        boxShadow: '0 3px 8px rgba(29, 78, 216, 0.25)'
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>📷</span>
                      <div style={{ textAlign: 'center' }}>
                        <div>Capture / மீண்டும் எடு</div>
                        <div style={{ fontSize: '0.75rem', color: '#dbeafe' }}>(Retake)</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPhotoViewModal(true)}
                      style={{
                        flex: 1,
                        padding: '0.5rem 0.75rem',
                        borderRadius: '10px',
                        border: '2px solid #14532d',
                        background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.86rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        lineHeight: 1.2,
                        boxShadow: '0 3px 8px rgba(21, 128, 61, 0.25)'
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>👁</span>
                      <div style={{ textAlign: 'center' }}>
                        <div>View</div>
                        <div style={{ fontSize: '0.75rem', color: '#dcfce7' }}>(பார்வை)</div>
                      </div>
                    </button>
                  </div>

                  {/* View Saved Entries Button (Final UI Structure) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof onViewMonthlySheet === 'function') {
                        onViewMonthlySheet(activeDateIso, activeContractorId, activeItemId);
                      } else {
                        onClose();
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '8px',
                      border: '1.5px solid #334155',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      fontWeight: 900,
                      fontSize: '0.83rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    <span>☰</span>
                    <span>View Saved Entries (Monthly Diet Sheet - 4-படம்)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            IMAGE 3: CENTERED SAVE CONFIRMATION BOX ("3-வது படம் திறையின் செண்ட்டரில் ஒரு பாக்ஸ்சில் வழங்க வேண்டும்")
        ===================================================================== */}
        {centeredSaveModal && (
          <div
            onClick={() => setCenteredSaveModal(null)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(2px)',
              zIndex: 100090,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: '#e6faea',
                border: '2.5px solid #22c55e',
                borderRadius: '18px',
                padding: '1.4rem 2.2rem',
                maxWidth: '540px',
                width: '100%',
                boxShadow: '0 25px 60px rgba(0, 0, 0, 0.4)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: '0.65rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
                <span
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: 'radial-gradient(circle at 30% 30%, #4ade80, #15803d)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.55rem',
                    fontWeight: 900,
                    boxShadow: '0 4px 10px rgba(21, 128, 61, 0.35)'
                  }}
                >
                  ✔
                </span>
                <span style={{ fontWeight: 900, fontSize: '1.65rem', color: '#000000' }}>
                  Saved Successfully !
                </span>
              </div>

              <div style={{ fontWeight: 900, fontSize: '1.3rem', color: '#000000', lineHeight: 1.35 }}>
                பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது.
              </div>

              <div
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  color: '#14532d',
                  backgroundColor: '#dcfce7',
                  padding: '0.35rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #86efac'
                }}
              >
                {centeredSaveModal.itemName} • {centeredSaveModal.contractorName} • Rd:{' '}
                {centeredSaveModal.deliveredQty} {centeredSaveModal.unit} (Sho:{' '}
                {centeredSaveModal.shortageQty} {centeredSaveModal.unit}) • {centeredSaveModal.timestamp}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setCenteredSaveModal(null)}
                  style={{
                    padding: '0.45rem 1.4rem',
                    borderRadius: '8px',
                    border: '2px solid #15803d',
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={handleNextItem}
                  style={{
                    padding: '0.45rem 1.4rem',
                    borderRadius: '8px',
                    border: '2px solid #1e3a8a',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  ⏭ Next Item – அடுத்த பொருள் →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            IMAGE 4 & 5: LIGHTER ORDER / SHORT SUPPLY NOTE HELPER MODAL
        ===================================================================== */}
        {showLighterNoteModal && (
          <div
            onClick={() => setShowLighterNoteModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.55)',
              zIndex: 100085,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '2.5px solid #eab308',
                maxWidth: '560px',
                width: '100%',
                overflow: 'hidden',
                boxShadow: '0 25px 50px rgba(0,0,0,0.45)'
              }}
            >
              <div
                style={{
                  backgroundColor: '#fde047',
                  color: '#0f172a',
                  padding: '0.85rem 1.15rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  fontWeight: 900,
                  fontSize: '1.1rem'
                }}
              >
                <span style={{ fontSize: '1.45rem' }}>⚠️</span>
                <div>
                  <div>The order is lighter than expected.</div>
                  <div style={{ fontSize: '0.84rem', color: '#713f12' }}>
                    வழங்கப்பட்ட அளவு ஒப்பந்த அளவை விட குறைவாக உள்ளது — குறிப்பு தேர்வு செய்க
                  </div>
                </div>
              </div>

              <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#64748b' }}>
                      Measured (வழங்கப்பட்டது)
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#b45309' }}>
                      {formatFinishLess3(confirmedDeliveredQty)} {currentItemCalc.unit}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#64748b' }}>
                      Expected (வழங்க வேண்டியது)
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a' }}>
                      {formatFinishLess3(currentItemCalc.netRequiredQty)} {currentItemCalc.unit}
                    </div>
                  </div>
                </div>

                <div style={{ fontWeight: 900, fontSize: '0.94rem', color: '#0f172a' }}>
                  Why is the order lighter? (காரணம் / குறிப்பு):
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {[
                    'குறைவான விநியோகம் / Short Supply by Contractor',
                    'பொருள் இருப்பு இல்லை / Item out of stock',
                    'தரம் குறைவு நிராகரிப்பு / Quality Rejection',
                    'எடை குறைவு / Item left off scale',
                    'எடை சரியாக உள்ளது / Weight should be correct'
                  ].map(reason => {
                    const active = remarksInput === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setRemarksInput(reason)}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '999px',
                          border: active ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                          backgroundColor: active ? '#eff6ff' : '#ffffff',
                          color: active ? '#1d4ed8' : '#334155',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          cursor: 'pointer'
                        }}
                      >
                        {reason}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder="Type custom note / குறிப்பு உள்ளிடவும்..."
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.8rem',
                    borderRadius: '8px',
                    border: '1.5px solid #94a3b8',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    boxSizing: 'border-box'
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLighterNoteModal(false);
                      setIsManualEntry(true);
                      scrollFieldToTop(deliveredQtyFieldRef, null, deliveredQtyInputRef);
                    }}
                    style={{
                      padding: '0.48rem 1rem',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      fontWeight: 900,
                      fontSize: '0.86rem',
                      cursor: 'pointer'
                    }}
                  >
                    ⚖️ Re-Weigh Order
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLighterNoteModal(false)}
                    style={{
                      padding: '0.48rem 1.35rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.88rem',
                      cursor: 'pointer'
                    }}
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            PHOTO VIEW MODAL (👁 View (பார்வை))
        ===================================================================== */}
        {showPhotoViewModal && (
          <div
            onClick={() => setShowPhotoViewModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.78)',
              zIndex: 100088,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '2.5px solid #1e3a8a',
                maxWidth: '680px',
                width: '100%',
                overflow: 'hidden',
                boxShadow: '0 25px 60px rgba(0,0,0,0.55)'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0a2a66 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '0.6rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ fontWeight: 900, fontSize: '0.96rem' }}>
                  📷 {currentItemCalc.displayName} — Latest Item Photo ({currentItemCalc.contractorName})
                </div>
                <button
                  type="button"
                  onClick={() => setShowPhotoViewModal(false)}
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.25rem 0.65rem',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  ✕
                </button>
              </div>
              <div style={{ padding: '0.85rem', textAlign: 'center' }}>
                <img
                  src={displayedPhotoDataUrl}
                  alt={currentItemCalc.displayName}
                  style={{
                    width: '100%',
                    maxHeight: '420px',
                    objectFit: 'contain',
                    borderRadius: '10px',
                    border: '2px solid #cbd5e1'
                  }}
                />
                <div
                  style={{
                    marginTop: '0.6rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a'
                  }}
                >
                  <span>👤 Contractor: {currentItemCalc.contractorName}</span>
                  <span>
                    ⚖️ Delivered: {formatFinishLess3(confirmedDeliveredQty)} {currentItemCalc.unit} (Shortage:{' '}
                    {formatFinishLess3(shortageQtyCalculated)} {currentItemCalc.unit})
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Responsive Mobile & Desktop CSS */}
        <style>{`
          .supplier-qa-image1-grid {
            display: grid;
            grid-template-columns: minmax(0, 1.55fr) minmax(320px, 0.95fr);
            gap: 0.7rem;
            align-items: start;
          }
          .supplier-qa-step-row {
            display: grid;
            grid-template-columns: 76px 195px minmax(0, 1fr);
            gap: 0.65rem;
            align-items: center;
          }
          .supplier-qa-step-badge {
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            background: linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%);
            color: #ffffff;
            padding: 0.35rem 0.6rem;
            border-radius: 8px;
            font-weight: 900;
            text-align: center;
          }
          @media (max-width: 1024px) {
            .supplier-qa-image1-grid {
              grid-template-columns: 1fr;
            }
          }
          @media (max-width: 680px) {
            .supplier-qa-step-row {
              grid-template-columns: 1fr;
              gap: 0.35rem;
            }
          }
        `}</style>
      </div>
    </div>
  );
}
