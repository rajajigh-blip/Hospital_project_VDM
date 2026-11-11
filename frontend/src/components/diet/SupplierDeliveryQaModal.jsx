import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  finishLessDecimal,
  formatFinishLess3,
  isBananaDietItem,
  calculateBananaRequiredKg
} from '../../utils/activePatientsHelper';

/**
 * Hospital Diet Model – Supplier Delivery Entry (Question & Answer Form)
 * Includes Mobile Touch Screen – Auto Scroll to Top Function:
 * Touch the Field -> Auto Scroll to Top -> Open Dropdown -> Show Full List -> Easy Selection.
 * Directly saves into the Monthly Diet Sheet (Image 4: Rd Kg, Sho Kg, Rd Kg Payment, Elig Rs.).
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
  const q1FieldRef = useRef(null);
  const q2FieldRef = useRef(null);
  const summarySectionRef = useRef(null);

  // Active open custom dropdown: 'CONTRACTOR' | 'DATE' | 'ITEM' | 'Q1' | 'Q2' | null
  const [openDropdown, setOpenDropdown] = useState(null);
  const [itemSearchQuery, setItemSearchQuery] = useState('');

  // Form state
  const defaultIsoDate = useMemo(() => {
    if (initialDateIso && calendarDates.some(d => d.isoDate === initialDateIso)) {
      return initialDateIso;
    }
    const withDiet = calendarDates.find(d => (d.dietCount || 0) > 0);
    if (withDiet) return withDiet.isoDate;
    return calendarDates[0]?.isoDate || `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
  }, [initialDateIso, calendarDates, selectedYear, selectedMonth]);

  const [activeDateIso, setActiveDateIso] = useState(defaultIsoDate);
  const [activeContractorId, setActiveContractorId] = useState(
    initialContractorId && initialContractorId !== 'ALL' ? String(initialContractorId) : '1'
  );
  const [activeItemId, setActiveItemId] = useState(
    initialItemId && initialItemId !== 'ALL_ITEMS' ? String(initialItemId) : '34'
  );
  const [deliveredInput, setDeliveredInput] = useState('');
  const [remarksInput, setRemarksInput] = useState('');

  // Q1: Is there any Short Supply in the diet items today? ('NO' | 'YES')
  const [q1HasShortSupply, setQ1HasShortSupply] = useState('NO');
  // Q2: Have all other items, except the marked short supply items, been received fully today? ('YES' | 'NO')
  const [q2OthersReceivedFully, setQ2OthersReceivedFully] = useState('YES');

  // Step 5 Confirmation banner state
  const [savedBannerText, setSavedBannerText] = useState('');
  const [isDateCompleted, setIsDateCompleted] = useState(true);

  // Persistent remarks & Q1/Q2 metadata storage key per month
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

  // Sync initial props when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveDateIso(defaultIsoDate);
      if (initialContractorId && initialContractorId !== 'ALL') {
        setActiveContractorId(String(initialContractorId));
      }
      if (initialItemId && initialItemId !== 'ALL_ITEMS') {
        setActiveItemId(String(initialItemId));
      }
      setOpenDropdown(null);
    }
  }, [isOpen, defaultIsoDate, initialContractorId, initialItemId]);

  /**
   * CORE MOBILE TOUCH SCREEN – AUTO SCROLL TO TOP FUNCTION
   * Scrolls any touched/focused field container to the very top of the viewport
   * so the user never has to manually scroll up or down to see the field or its dropdown list.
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

  // Contractor options
  const contractorOptions = useMemo(() => {
    const base = [
      { id: '1', name: 'Srinivasan B', label: 'Contractor 1 – Srinivasan B' },
      { id: '2', name: 'Jamunali JM', label: 'Contractor 2 – Jamunali JM' },
      { id: '3', name: 'Provisions / C3', label: 'Contractor 3 – Provisions' },
      { id: 'ALL', name: 'All Contractors', label: 'All Contractors (அனைத்து ஒப்பந்ததாரர்கள்)' }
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

  const activeContractorObj = useMemo(() => {
    return contractorOptions.find(c => String(c.id) === String(activeContractorId)) || contractorOptions[0];
  }, [contractorOptions, activeContractorId]);

  // Selected date object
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

  // Items filtered by contractor
  const contractorItems = useMemo(() => {
    if (!Array.isArray(dietItems)) return [];
    if (activeContractorId === 'ALL') return dietItems;
    const filtered = dietItems.filter(it => String(it.contractorId) === String(activeContractorId));
    return filtered.length > 0 ? filtered : dietItems;
  }, [dietItems, activeContractorId]);

  // Helper to get Monthly Sheet cell key matching MonthlyDietSheetModal.jsx
  const getCellRecordKey = (isoDate, contractorId, itemId) =>
    `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${isoDate}-C${contractorId}-I${itemId}`;

  // Calculate all items for the selected Date & Contractor (for Step 2 Dropdown & Today Supplied Items Summary)
  const computedDayItems = useMemo(() => {
    const dietCount = Number(activeDateObj?.dietCount) || 0;
    const eggCount = Number(activeDateObj?.eggCount) || dietCount;

    return contractorItems.map((it, idx) => {
      const isBanana = isBananaDietItem(it);
      const isEgg = it.isEgg === true || Number(it.itemId) === 35 || it.itemName === 'முட்டை';
      const cId = Number(it.contractorId) || 1;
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
        unit,
        displayName,
        shortTamilName: String(it.itemName || '').split('(')[0].trim(),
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
  }, [contractorItems, activeDateObj, activeDateIso, receivedMap, qaMetaMap, selectedYear, selectedMonth]);

  // Keep activeItemId valid when contractor changes
  useEffect(() => {
    if (computedDayItems.length > 0) {
      const exists = computedDayItems.some(d => String(d.itemId) === String(activeItemId));
      if (!exists) {
        setActiveItemId(String(computedDayItems[0].itemId));
      }
    }
  }, [computedDayItems, activeItemId]);

  // Currently selected item calculation
  const currentItemCalc = useMemo(() => {
    return (
      computedDayItems.find(d => String(d.itemId) === String(activeItemId)) ||
      computedDayItems[0] || {
        itemId: '34',
        contractorId: 1,
        unit: 'Kg',
        displayName: 'வாழைப்பழம் (Banana)',
        shortTamilName: 'வாழைப்பழம்',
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
  }, [computedDayItems, activeItemId]);

  // Sync Delivered Qty & Remarks inputs whenever Date, Contractor, or Item changes
  useEffect(() => {
    if (currentItemCalc) {
      setDeliveredInput(formatFinishLess3(currentItemCalc.deliveredQty));
      setRemarksInput(currentItemCalc.remarkText || '');
    }
  }, [currentItemCalc.cellKey, currentItemCalc.deliveredQty, currentItemCalc.remarkText]);

  // Live calculations based on user's current typing in Step 4 (Delivered Qty)
  const liveDeliveredQty = useMemo(() => {
    if (deliveredInput === '' || deliveredInput === null || deliveredInput === undefined) {
      return 0;
    }
    const parsed = parseFloat(deliveredInput);
    return isNaN(parsed) ? 0 : finishLessDecimal(Math.max(0, parsed));
  }, [deliveredInput]);

  const liveShortageQty = useMemo(() => {
    return finishLessDecimal(Math.max(0, (currentItemCalc.netRequiredQty || 0) - liveDeliveredQty));
  }, [currentItemCalc.netRequiredQty, liveDeliveredQty]);

  // Summary counts for Today's Status (Auto)
  const summaryStats = useMemo(() => {
    let shortSupplyCount = 0;
    let fullySuppliedCount = 0;
    computedDayItems.forEach(row => {
      const isCurrent = String(row.itemId) === String(currentItemCalc.itemId);
      const rowShortage = isCurrent ? liveShortageQty : row.shortageQty;
      if (rowShortage > 0.0001) {
        shortSupplyCount += 1;
      } else {
        fullySuppliedCount += 1;
      }
    });
    return { shortSupplyCount, fullySuppliedCount };
  }, [computedDayItems, currentItemCalc.itemId, liveShortageQty]);

  // Auto-sync Q1 state with whether there is any shortage today
  useEffect(() => {
    const dayKey = `${activeDateIso}_C${activeContractorId}_Q`;
    const savedQ = qaMetaMap[dayKey];
    if (savedQ) {
      setQ1HasShortSupply(savedQ.q1 || (summaryStats.shortSupplyCount > 0 ? 'YES' : 'NO'));
      setQ2OthersReceivedFully(savedQ.q2 || 'YES');
    } else {
      setQ1HasShortSupply(summaryStats.shortSupplyCount > 0 ? 'YES' : 'NO');
      setQ2OthersReceivedFully('YES');
    }
  }, [activeDateIso, activeContractorId, summaryStats.shortSupplyCount]);

  if (!isOpen) return null;

  // Trigger Step 5 confirmation banner
  const showSavedBanner = (msg) => {
    setSavedBannerText(
      msg || 'Saved Successfully ! பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது.'
    );
    setIsDateCompleted(true);
    setTimeout(() => {
      setSavedBannerText(prev => (prev ? '' : prev));
    }, 5000);
  };

  // Step 4 -> Step 5: Save single item (and if Q2 is YES, ensure all other items have their required/saved values persisted in Monthly Diet Sheet Image 4)
  const handleSaveCurrentItem = (advanceToNext = false) => {
    const updates = {};

    // If Q2 === 'YES', mark all other items of this contractor on this date that don't have an explicit entry as fully supplied (netRequiredQty)
    if (q2OthersReceivedFully === 'YES') {
      computedDayItems.forEach(row => {
        if (String(row.itemId) !== String(currentItemCalc.itemId)) {
          updates[row.cellKey] = row.hasSavedVal ? row.deliveredQty : row.netRequiredQty;
        }
      });
    }

    // Save the active item's Delivered Qty into the Monthly Diet Sheet (Image 4: Rd Kg column 6)
    updates[currentItemCalc.cellKey] = liveDeliveredQty;

    // Persist remarks & Q1/Q2
    const nextMeta = {
      ...qaMetaMap,
      [currentItemCalc.remarkKey]: {
        remarks: remarksInput,
        updatedAt: new Date().toISOString()
      },
      [`${activeDateIso}_C${activeContractorId}_Q`]: {
        q1: liveShortageQty > 0.0001 || summaryStats.shortSupplyCount > 0 ? 'YES' : q1HasShortSupply,
        q2: q2OthersReceivedFully,
        completed: true,
        updatedAt: new Date().toISOString()
      }
    };
    saveQaMetaMap(nextMeta);

    if (typeof onSaveDeliveryEntries === 'function') {
      onSaveDeliveryEntries(updates, {
        dateIso: activeDateIso,
        contractorId: currentItemCalc.contractorId,
        itemId: currentItemCalc.itemId,
        silent: true
      });
    }

    showSavedBanner(
      `Saved Successfully ! பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது. (${currentItemCalc.shortTamilName}: Rd ${formatFinishLess3(liveDeliveredQty)} ${currentItemCalc.unit}, Sho ${formatFinishLess3(liveShortageQty)} ${currentItemCalc.unit} → Monthly Sheet Updated)`
    );

    if (advanceToNext && computedDayItems.length > 1) {
      const curIdx = computedDayItems.findIndex(d => String(d.itemId) === String(currentItemCalc.itemId));
      const nextIdx = curIdx >= 0 && curIdx < computedDayItems.length - 1 ? curIdx + 1 : 0;
      const nextItem = computedDayItems[nextIdx];
      setActiveItemId(String(nextItem.itemId));
      scrollFieldToTop(itemFieldRef, null, deliveredQtyInputRef);
    }
  };

  // Next Item button handler
  const handleNextItem = () => {
    handleSaveCurrentItem(true);
  };

  // Clear button handler
  const handleClearCurrentItem = () => {
    setDeliveredInput(formatFinishLess3(currentItemCalc.netRequiredQty));
    setRemarksInput('');
    scrollFieldToTop(deliveredQtyFieldRef, null, deliveredQtyInputRef);
  };

  // "No Change All" / "Today No Short Supply" handler:
  // Sets Delivered Qty = Required Qty (with Wastage) for ALL items of this contractor (or all contractors) on activeDateIso and saves to Monthly Diet Sheet
  const handleNoChangeAllForToday = (modeLabel = 'No Change All') => {
    const updates = {};
    computedDayItems.forEach(row => {
      updates[row.cellKey] = row.netRequiredQty;
    });

    setDeliveredInput(formatFinishLess3(currentItemCalc.netRequiredQty));
    setQ1HasShortSupply('NO');
    setQ2OthersReceivedFully('YES');

    const nextMeta = {
      ...qaMetaMap,
      [`${activeDateIso}_C${activeContractorId}_Q`]: {
        q1: 'NO',
        q2: 'YES',
        completed: true,
        mode: modeLabel,
        updatedAt: new Date().toISOString()
      }
    };
    saveQaMetaMap(nextMeta);

    if (typeof onSaveDeliveryEntries === 'function') {
      onSaveDeliveryEntries(updates, {
        dateIso: activeDateIso,
        contractorId: activeContractorId,
        itemId: 'ALL',
        silent: true
      });
    }

    showSavedBanner(
      `Saved Successfully ! பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது. (${modeLabel}: All ${computedDayItems.length} items marked Fully Supplied on ${formatDateSlash(activeDateIso)} in Monthly Diet Sheet)`
    );
  };

  // Filtered items for Step 2 dropdown search
  const filteredDropdownItems = useMemo(() => {
    if (!itemSearchQuery.trim()) return computedDayItems;
    const q = itemSearchQuery.toLowerCase().trim();
    return computedDayItems.filter(
      r =>
        String(r.displayName || '').toLowerCase().includes(q) ||
        String(r.idx).includes(q)
    );
  }, [computedDayItems, itemSearchQuery]);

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
      <div
        style={{
          backgroundColor: '#f8fafc',
          width: '100%',
          maxWidth: '1560px',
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
            TOP INSTITUTION HEADER BAR (Matching Image 1 & Image 5)
        ===================================================================== */}
        <div
          style={{
            background: 'linear-gradient(90deg, #0a2a66 0%, #1d4ed8 52%, #0a2a66 100%)',
            color: '#ffffff',
            padding: '0.5rem 0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            borderBottom: '2.5px solid #38bdf8',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: '#ffffff',
                border: '2px solid #facc15',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                flexShrink: 0
              }}
            >
              🏛️
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.08rem', letterSpacing: '0.2px', lineHeight: 1.2 }}>
                Government Hospital, Virudhachalam, Cuddalore District
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#bae6fd' }}>
                Hospital Diet Model – Supplier Delivery Entry (Question &amp; Answer Form)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'right', lineHeight: 1.25 }}>
              <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#fde047' }}>
                அரசு மருத்துவமனை, விருத்தாசலம்
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.8rem', color: '#fed7aa' }}>
                மருத்துவமனை உணவு – ஒப்பந்ததாரர் வழங்கல் பதிவு
              </div>
            </div>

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
                padding: '0.38rem 0.75rem',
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
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                border: '2px solid #ffffff',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '1.1rem',
                cursor: 'pointer'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* =====================================================================
            SCROLLABLE BODY CONTAINER WITH MOBILE TOUCH AUTO-SCROLL-TO-TOP
            (Extra bottom padding ensures any field can scroll to the top of viewport)
        ===================================================================== */}
        <div
          ref={modalScrollContainerRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '0.55rem 0.75rem 62vh 0.75rem'
          }}
        >
          {/* ===================================================================
              STEPS WORKFLOW HORIZONTAL BANNER (Image 2)
          =================================================================== */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              overflowX: 'auto',
              padding: '0.35rem 0.5rem',
              marginBottom: '0.5rem',
              backgroundColor: '#ffffff',
              borderRadius: '10px',
              border: '1.5px solid #cbd5e1',
              boxShadow: '0 2px 5px rgba(0,0,0,0.04)'
            }}
          >
            <div
              style={{
                background: 'linear-gradient(90deg, #0f296b 0%, #1e40af 100%)',
                color: '#ffffff',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                fontWeight: 900,
                fontSize: '0.8rem',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <span>⚙️</span>
              <div>
                <div>Steps Workflow /</div>
                <div style={{ fontSize: '0.73rem', color: '#fde047' }}>பதிவு செய்யும் படிநிலைகள்</div>
              </div>
            </div>

            {[
              {
                num: '1',
                en: 'Date Select',
                ta: '(தேதி தேர்வு)',
                onClick: () => scrollFieldToTop(dateFieldRef, 'DATE')
              },
              {
                num: '2',
                en: 'Item Select',
                ta: '(பொருள் தேர்வு)',
                onClick: () => scrollFieldToTop(itemFieldRef, 'ITEM')
              },
              {
                num: '3',
                en: 'Enter Delivered Qty',
                ta: '(வழங்கப்பட்ட அளவு)',
                onClick: () => scrollFieldToTop(deliveredQtyFieldRef, null, deliveredQtyInputRef)
              },
              {
                num: '4',
                en: 'Save',
                ta: '(பதிவு)',
                onClick: () => handleSaveCurrentItem(false)
              },
              {
                num: '5',
                en: 'Confirmation',
                ta: '(உறுதிசெய்தல்)',
                onClick: () => handleSaveCurrentItem(false)
              },
              {
                num: '2',
                en: 'Next Item',
                ta: '(அடுத்த பொருள்)',
                onClick: () => handleNextItem()
              }
            ].map((st, idx) => (
              <React.Fragment key={`${st.en}-${idx}`}>
                {idx > 0 && (
                  <span style={{ color: '#2563eb', fontWeight: 900, fontSize: '1rem' }}>➔</span>
                )}
                <button
                  type="button"
                  onClick={st.onClick}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.3rem 0.65rem',
                    borderRadius: '999px',
                    border: '1.5px solid #d8b4fe',
                    background: 'linear-gradient(180deg, #fdf4ff 0%, #f3e8ff 100%)',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    textAlign: 'left'
                  }}
                >
                  <span
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.78rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    {st.num}
                  </span>
                  <span style={{ lineHeight: 1.15 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.78rem', color: '#0f172a' }}>{st.en}</div>
                    <div style={{ fontWeight: 800, fontSize: '0.72rem', color: '#475569' }}>{st.ta}</div>
                  </span>
                </button>
              </React.Fragment>
            ))}
          </div>

          {/* ===================================================================
              STEP 5 SAVED CONFIRMATION BANNER (Image 3)
          =================================================================== */}
          {savedBannerText && (
            <div
              style={{
                backgroundColor: '#dcfce7',
                border: '2.5px solid #16a34a',
                borderRadius: '14px',
                padding: '0.65rem 1.1rem',
                marginBottom: '0.55rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.6rem',
                boxShadow: '0 6px 18px rgba(22, 163, 74, 0.2)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.1rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  5
                </span>
                <span
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.1rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  ✔
                </span>
                <div>
                  <div style={{ fontWeight: 900, fontSize: '1.12rem', color: '#0f172a' }}>
                    Saved Successfully !
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#14532d' }}>
                    {savedBannerText}
                  </div>
                </div>
              </div>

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
                  padding: '0.4rem 0.9rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#15803d',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                📅 View in Monthly Diet Sheet (4-படம்) →
              </button>
            </div>
          )}

          {/* ===================================================================
              SUB-HEADER BAR: Q&A TITLE + CONTRACTOR LIST BOX [C] (Image 1 & 5)
          =================================================================== */}
          <div
            ref={contractorFieldRef}
            style={{
              background: 'linear-gradient(90deg, #fdf2f8 0%, #fce7f3 50%, #f3e8ff 100%)',
              border: '2px solid #f472b6',
              borderRadius: '12px',
              padding: '0.5rem 0.9rem',
              marginBottom: '0.6rem',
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
                    fontSize: '0.95rem',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '8px 8px 0 8px'
                  }}
                >
                  Q
                </span>
                <span
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.95rem',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '8px 8px 8px 0'
                  }}
                >
                  A
                </span>
              </div>
              <div>
                <div style={{ fontWeight: 900, fontSize: '1.05rem', color: '#0f172a' }}>
                  பொருள் வழங்கல் பதிவு – கேள்வி &amp; பதில்
                </div>
                <div style={{ fontWeight: 900, fontSize: '0.92rem', color: '#1e3a8a' }}>
                  Supplier Delivery Entry – Question &amp; Answer
                </div>
              </div>
            </div>

            {/* [C] Contractor Touch List Box (Auto Scroll to Top + Full Dropdown) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', position: 'relative' }}>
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
                onClick={() => scrollFieldToTop(contractorFieldRef, openDropdown === 'CONTRACTOR' ? null : 'CONTRACTOR')}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '8px',
                  border: '2px solid #9333ea',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  minWidth: '220px',
                  boxShadow: '0 2px 6px rgba(147, 51, 234, 0.15)'
                }}
              >
                <span style={{ color: '#991b1b' }}>{activeContractorObj.name}</span>
                <span style={{ fontSize: '0.85rem', color: '#6b21a8' }}>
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
                    border: '2.5px solid #7e22ce',
                    borderRadius: '12px',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
                    zIndex: 500,
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      backgroundColor: '#7e22ce',
                      color: '#ffffff',
                      padding: '0.45rem 0.85rem',
                      fontWeight: 900,
                      fontSize: '0.86rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <span>ஒப்பந்ததாரர் தேர்வு / Select Contractor</span>
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(null)}
                      style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}
                    >
                      ✕
                    </button>
                  </div>
                  {contractorOptions.map(cOpt => {
                    const isSel = String(cOpt.id) === String(activeContractorId);
                    return (
                      <button
                        key={cOpt.id}
                        type="button"
                        onClick={() => {
                          setActiveContractorId(String(cOpt.id));
                          setOpenDropdown(null);
                        }}
                        style={{
                          width: '100%',
                          padding: '0.7rem 0.9rem',
                          border: 'none',
                          borderBottom: '1px solid #e2e8f0',
                          backgroundColor: isSel ? '#f3e8ff' : '#ffffff',
                          color: isSel ? '#6b21a8' : '#0f172a',
                          fontWeight: 900,
                          fontSize: '0.94rem',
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
              RESPONSIVE 3-COLUMN GRID (Image 5):
              - Col 1: Question & Answer Form (Steps 1–5 + Remarks + Q1 & Q2)
              - Col 2: Today Supplied Items Summary (Contractor-wise) + Status
              - Col 3: Step-by-Step Visual Workflow Flowchart
          =================================================================== */}
          <div className="supplier-qa-main-grid">
            {/* =================================================================
                LEFT/MAIN PANEL: QUESTION & ANSWER FORM (STEPS 1–5 + Q1/Q2)
            ================================================================= */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', minWidth: 0 }}>
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '2px solid #1e3a8a',
                  borderRadius: '12px',
                  overflow: 'visible',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)'
                }}
              >
                {/* Table Header Bar */}
                <div
                  className="supplier-qa-row-grid"
                  style={{
                    background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    padding: '0.45rem 0.75rem',
                    borderRadius: '10px 10px 0 0',
                    fontWeight: 900,
                    fontSize: '0.94rem'
                  }}
                >
                  <div>படி / Step</div>
                  <div>கேள்வி / Question</div>
                  <div>பதில் / Answer (Input)</div>
                </div>

                {/* -------------------------------------------------------------
                    STEP 1: DATE SELECTION (Auto Scroll to Top + Full Date List)
                ------------------------------------------------------------- */}
                <div
                  ref={dateFieldRef}
                  className="supplier-qa-row-grid"
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderBottom: '1.5px solid #e2e8f0',
                    backgroundColor: openDropdown === 'DATE' ? '#eff6ff' : '#ffffff',
                    alignItems: 'center',
                    position: 'relative'
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%)',
                        color: '#ffffff',
                        padding: '0.35rem 0.7rem',
                        borderRadius: '8px',
                        fontWeight: 900,
                        minWidth: '68px',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.88rem' }}>படி 1</span>
                      <span style={{ fontSize: '0.75rem', color: '#bae6fd' }}>Step 1</span>
                    </div>
                  </div>

                  <div style={{ paddingRight: '0.5rem' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.94rem', color: '#0f172a', lineHeight: 1.3 }}>
                      கேள்வி : எந்த தேதிக்கான பொருள் வழங்கல் பதிவு செய்ய வேண்டும் ?
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.83rem', color: '#334155', marginTop: '2px' }}>
                      <strong>Q :</strong> For which date do you want to record the delivery ?
                    </div>
                  </div>

                  <div style={{ position: 'relative' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.82rem', color: '#0f172a', marginBottom: '3px' }}>
                      தேதி / Date <span style={{ color: '#dc2626' }}>*</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          fontWeight: 900,
                          fontSize: '0.9rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        1
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          scrollFieldToTop(dateFieldRef, openDropdown === 'DATE' ? null : 'DATE')
                        }
                        style={{
                          flex: 1,
                          padding: '0.5rem 0.75rem',
                          borderRadius: '8px',
                          border: '2px solid #1e3a8a',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontWeight: 900,
                          fontSize: '1rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem'
                        }}
                      >
                        <span>{formatDateSlash(activeDateIso)}</span>
                        <span style={{ fontSize: '0.8rem', color: '#1d4ed8', fontWeight: 800 }}>
                          (T.Diet: {activeDateObj.dietCount || 0}) 📅
                        </span>
                      </button>
                    </div>

                    {/* Full Date List Dropdown (Mobile Touch Friendly) */}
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
                            justifyContent: 'space-between',
                            gap: '0.5rem'
                          }}
                        >
                          <span>📅 தேதி தேர்வு / Select Delivery Date ({calendarDates.length} Days)</span>
                          <button
                            type="button"
                            onClick={() => setOpenDropdown(null)}
                            style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}
                          >
                            ✕
                          </button>
                        </div>

                        {/* Direct Native Date Input + Full Month List */}
                        <div style={{ padding: '0.45rem 0.65rem', backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155' }}>Calendar Picker:</span>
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

                        <div style={{ maxHeight: '280px', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
                          {calendarDates.map(dObj => {
                            const isSelected = dObj.isoDate === activeDateIso;
                            return (
                              <button
                                key={dObj.isoDate}
                                type="button"
                                onClick={() => {
                                  setActiveDateIso(dObj.isoDate);
                                  setOpenDropdown(null);
                                  // Auto advance & scroll Step 2 (Item Selection) to top of viewport
                                  scrollFieldToTop(itemFieldRef, 'ITEM');
                                }}
                                style={{
                                  width: '100%',
                                  padding: '0.6rem 0.85rem',
                                  border: 'none',
                                  borderBottom: '1px solid #e2e8f0',
                                  backgroundColor: isSelected ? '#dbeafe' : (dObj.dietCount > 0 ? '#f0fdf4' : '#ffffff'),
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

                {/* -------------------------------------------------------------
                    STEP 2: ITEM SELECTION (Auto Scroll to Top + Full Item List)
                ------------------------------------------------------------- */}
                <div
                  ref={itemFieldRef}
                  className="supplier-qa-row-grid"
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderBottom: '1.5px solid #e2e8f0',
                    backgroundColor: openDropdown === 'ITEM' ? '#eff6ff' : '#fdf4ff',
                    alignItems: 'center',
                    position: 'relative'
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%)',
                        color: '#ffffff',
                        padding: '0.35rem 0.7rem',
                        borderRadius: '8px',
                        fontWeight: 900,
                        minWidth: '68px',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.88rem' }}>படி 2</span>
                      <span style={{ fontSize: '0.75rem', color: '#bae6fd' }}>Step 2</span>
                    </div>
                  </div>

                  <div style={{ paddingRight: '0.5rem' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.94rem', color: '#0f172a', lineHeight: 1.3 }}>
                      கேள்வி : எந்தப் பொருள் வழங்கப்பட்டுள்ளது ?
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.83rem', color: '#334155', marginTop: '2px' }}>
                      <strong>Q :</strong> Which item has been supplied ?
                    </div>
                  </div>

                  <div style={{ position: 'relative' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.82rem', color: '#0f172a', marginBottom: '3px' }}>
                      பொருள் / Item <span style={{ color: '#dc2626' }}>*</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          fontWeight: 900,
                          fontSize: '0.9rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        2
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setItemSearchQuery('');
                          scrollFieldToTop(itemFieldRef, openDropdown === 'ITEM' ? null : 'ITEM');
                        }}
                        style={{
                          flex: 1,
                          padding: '0.5rem 0.75rem',
                          borderRadius: '8px',
                          border: '2px solid #1e3a8a',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontWeight: 900,
                          fontSize: '0.95rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          textAlign: 'left'
                        }}
                      >
                        <span>{currentItemCalc.displayName}</span>
                        <span style={{ fontSize: '0.85rem', color: '#1e3a8a' }}>
                          {openDropdown === 'ITEM' ? '▲' : '▼'}
                        </span>
                      </button>
                    </div>

                    {/* Full Diet Item Dropdown List (Mobile Touch Friendly — Shows All Items + Req Qty + Status) */}
                    {openDropdown === 'ITEM' && (
                      <div
                        style={{
                          marginTop: '6px',
                          backgroundColor: '#ffffff',
                          border: '2.5px solid #1d4ed8',
                          borderRadius: '10px',
                          boxShadow: '0 20px 42px rgba(0, 0, 0, 0.32)',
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
                          <span>🍲 பொருள் தேர்வு / Select Diet Item ({computedDayItems.length} Items)</span>
                          <button
                            type="button"
                            onClick={() => setOpenDropdown(null)}
                            style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}
                          >
                            ✕
                          </button>
                        </div>

                        <div style={{ padding: '0.4rem 0.6rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #cbd5e1' }}>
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
                                  setActiveItemId(String(row.itemId));
                                  setOpenDropdown(null);
                                  // Auto scroll Step 4 (Delivered Qty) to top and focus input!
                                  scrollFieldToTop(deliveredQtyFieldRef, null, deliveredQtyInputRef);
                                }}
                                style={{
                                  width: '100%',
                                  padding: '0.65rem 0.8rem',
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
                                    Req: {formatFinishLess3(row.netRequiredQty)} {row.unit} | Del: {formatFinishLess3(row.deliveredQty)} {row.unit}
                                  </div>
                                </div>
                                <span
                                  style={{
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                    backgroundColor: row.isShortage ? '#fee2e2' : '#dcfce7',
                                    color: row.isShortage ? '#b91c1c' : '#15803d',
                                    fontWeight: 900,
                                    fontSize: '0.76rem',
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
                </div>

                {/* -------------------------------------------------------------
                    STEP 3: REQUIRED QUANTITY WITH WASTAGE (AUTO FILL READ ONLY)
                ------------------------------------------------------------- */}
                <div
                  className="supplier-qa-row-grid"
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderBottom: '1.5px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%)',
                        color: '#ffffff',
                        padding: '0.35rem 0.7rem',
                        borderRadius: '8px',
                        fontWeight: 900,
                        minWidth: '68px',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.88rem' }}>படி 3</span>
                      <span style={{ fontSize: '0.75rem', color: '#bae6fd' }}>Step 3</span>
                    </div>
                  </div>

                  <div style={{ paddingRight: '0.5rem' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.94rem', color: '#0f172a', lineHeight: 1.3 }}>
                      கேள்வி : ஒப்பந்தப்படி வழங்க வேண்டிய அளவு (கழிவு உட்பட) எவ்வளவு ?
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.83rem', color: '#334155', marginTop: '2px' }}>
                      <strong>Q :</strong> What is the required quantity as per contract (including wastage) ?
                    </div>
                  </div>

                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.8rem', color: '#0f172a', marginBottom: '4px' }}>
                      வழங்க வேண்டியது / Required Qty (with Wastage)
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <div
                        style={{
                          flex: 1,
                          minWidth: '140px',
                          padding: '0.45rem 0.85rem',
                          borderRadius: '8px',
                          backgroundColor: '#dbeafe',
                          border: '1.5px solid #93c5fd',
                          color: '#1e3a8a',
                          fontWeight: 900,
                          fontSize: '1.22rem',
                          textAlign: 'center',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatFinishLess3(currentItemCalc.netRequiredQty)} {currentItemCalc.unit}
                      </div>

                      <div
                        title={`Rq: ${formatFinishLess3(currentItemCalc.requiredQty)} + Wa: ${formatFinishLess3(currentItemCalc.wastageQty)} = T.Rq: ${formatFinishLess3(currentItemCalc.netRequiredQty)} ${currentItemCalc.unit}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '8px',
                          backgroundColor: '#eff6ff',
                          border: '1.5px solid #bfdbfe',
                          color: '#1e40af',
                          fontWeight: 900,
                          fontSize: '0.76rem'
                        }}
                      >
                        <span
                          style={{
                            width: '22px',
                            height: '22px',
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
                </div>

                {/* -------------------------------------------------------------
                    STEP 4: DELIVERED QUANTITY INPUT (Auto Scroll to Top + Quick Adjust)
                ------------------------------------------------------------- */}
                <div
                  ref={deliveredQtyFieldRef}
                  className="supplier-qa-row-grid"
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderBottom: '1.5px solid #e2e8f0',
                    backgroundColor: '#fdf4ff',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%)',
                        color: '#ffffff',
                        padding: '0.35rem 0.7rem',
                        borderRadius: '8px',
                        fontWeight: 900,
                        minWidth: '68px',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.88rem' }}>படி 4</span>
                      <span style={{ fontSize: '0.75rem', color: '#bae6fd' }}>Step 4</span>
                    </div>
                  </div>

                  <div style={{ paddingRight: '0.5rem' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.94rem', color: '#0f172a', lineHeight: 1.3 }}>
                      கேள்வி : ஒப்பந்ததாரர் உண்மையில் எவ்வளவு வழங்கியுள்ளார் ?
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.83rem', color: '#334155', marginTop: '2px' }}>
                      <strong>Q :</strong> What quantity was actually supplied by the contractor ?
                    </div>
                  </div>

                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.82rem', color: '#0f172a', marginBottom: '4px' }}>
                      வழங்கப்பட்ட அளவு / Delivered Qty <span style={{ color: '#dc2626' }}>*</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          fontWeight: 900,
                          fontSize: '0.9rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        3
                      </span>

                      <div
                        style={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          backgroundColor: '#dcfce7',
                          border: '2px solid #22c55e',
                          borderRadius: '8px',
                          padding: '0.15rem 0.45rem'
                        }}
                      >
                        <input
                          ref={deliveredQtyInputRef}
                          type="number"
                          inputMode="decimal"
                          step="0.001"
                          min="0"
                          value={deliveredInput}
                          onFocus={() => scrollFieldToTop(deliveredQtyFieldRef, null)}
                          onClick={() => scrollFieldToTop(deliveredQtyFieldRef, null)}
                          onChange={(e) => setDeliveredInput(e.target.value)}
                          onBlur={() => {
                            setDeliveredInput(formatFinishLess3(liveDeliveredQty));
                          }}
                          style={{
                            width: '100%',
                            border: 'none',
                            background: 'transparent',
                            outline: 'none',
                            fontWeight: 900,
                            fontSize: '1.2rem',
                            color: '#0f172a',
                            textAlign: 'center',
                            fontVariantNumeric: 'tabular-nums',
                            padding: '0.3rem 0'
                          }}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = finishLessDecimal(liveDeliveredQty + 1);
                              setDeliveredInput(formatFinishLess3(nextVal));
                            }}
                            style={{
                              border: '1px solid #86efac',
                              backgroundColor: '#ffffff',
                              borderRadius: '4px',
                              fontSize: '0.68rem',
                              padding: '1px 5px',
                              cursor: 'pointer',
                              fontWeight: 900
                            }}
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = finishLessDecimal(Math.max(0, liveDeliveredQty - 1));
                              setDeliveredInput(formatFinishLess3(nextVal));
                            }}
                            style={{
                              border: '1px solid #86efac',
                              backgroundColor: '#ffffff',
                              borderRadius: '4px',
                              fontSize: '0.68rem',
                              padding: '1px 5px',
                              cursor: 'pointer',
                              fontWeight: 900
                            }}
                          >
                            ▼
                          </button>
                        </div>
                      </div>

                      <span style={{ fontWeight: 900, fontSize: '1.05rem', color: '#0f172a' }}>
                        {currentItemCalc.unit}
                      </span>
                    </div>

                    {/* Quick Touch Presets for Mobile */}
                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '5px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setDeliveredInput(formatFinishLess3(currentItemCalc.netRequiredQty))}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '6px',
                          border: '1px solid #16a34a',
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          fontWeight: 800,
                          fontSize: '0.74rem',
                          cursor: 'pointer'
                        }}
                      >
                        Full ({formatFinishLess3(currentItemCalc.netRequiredQty)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeliveredInput(
                            formatFinishLess3(Math.max(0, currentItemCalc.netRequiredQty - 1))
                          )
                        }
                        style={{
                          padding: '2px 8px',
                          borderRadius: '6px',
                          border: '1px solid #f59e0b',
                          backgroundColor: '#fffbeb',
                          color: '#b45309',
                          fontWeight: 800,
                          fontSize: '0.74rem',
                          cursor: 'pointer'
                        }}
                      >
                        −1 {currentItemCalc.unit}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveredInput('0.000')}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '6px',
                          border: '1px solid #ef4444',
                          backgroundColor: '#fef2f2',
                          color: '#b91c1c',
                          fontWeight: 800,
                          fontSize: '0.74rem',
                          cursor: 'pointer'
                        }}
                      >
                        0.000
                      </button>
                    </div>
                  </div>
                </div>

                {/* -------------------------------------------------------------
                    STEP 5: SHORTAGE QUANTITY (AUTO CALCULATION)
                ------------------------------------------------------------- */}
                <div
                  className="supplier-qa-row-grid"
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderBottom: '1.5px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'linear-gradient(180deg, #1d4ed8 0%, #1e3a8a 100%)',
                        color: '#ffffff',
                        padding: '0.35rem 0.7rem',
                        borderRadius: '8px',
                        fontWeight: 900,
                        minWidth: '68px',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.88rem' }}>படி 5</span>
                      <span style={{ fontSize: '0.75rem', color: '#bae6fd' }}>Step 5</span>
                    </div>
                  </div>

                  <div style={{ paddingRight: '0.5rem' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.94rem', color: '#0f172a', lineHeight: 1.3 }}>
                      கேள்வி : குறைவாக வழங்கப்பட்ட அளவு ?
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.83rem', color: '#334155', marginTop: '2px' }}>
                      <strong>Q :</strong> What is the shortage quantity ?
                    </div>
                  </div>

                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.8rem', color: '#831843', marginBottom: '4px' }}>
                      குறைவான அளவு / Shortage Qty (Auto)
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <div
                        style={{
                          flex: 1,
                          minWidth: '140px',
                          padding: '0.45rem 0.85rem',
                          borderRadius: '8px',
                          backgroundColor: liveShortageQty > 0 ? '#fce7f3' : '#ecfdf5',
                          border: liveShortageQty > 0 ? '1.5px solid #f472b6' : '1.5px solid #6ee7b7',
                          color: liveShortageQty > 0 ? '#991b1b' : '#065f46',
                          fontWeight: 900,
                          fontSize: '1.22rem',
                          textAlign: 'center',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatFinishLess3(liveShortageQty)} {currentItemCalc.unit}
                      </div>

                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '8px',
                          backgroundColor: '#eff6ff',
                          border: '1.5px solid #bfdbfe',
                          color: '#1e3a8a',
                          fontWeight: 900,
                          fontSize: '0.76rem'
                        }}
                      >
                        <span style={{ fontSize: '1.05rem' }}>🧮</span>
                        <span style={{ lineHeight: 1.15 }}>
                          <div>Auto</div>
                          <div>Calculation</div>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* -------------------------------------------------------------
                    REMARKS ROW (d) (Auto Scroll to Top on Touch/Focus)
                ------------------------------------------------------------- */}
                <div
                  ref={remarksFieldRef}
                  style={{
                    padding: '0.55rem 0.75rem',
                    backgroundColor: '#f8fafc',
                    borderRadius: '0 0 10px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <label style={{ fontWeight: 900, fontSize: '0.88rem', color: '#0f172a', whiteSpace: 'nowrap' }}>
                    குறிப்பு / Remarks (Optional)
                  </label>
                  <div style={{ flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <input
                      ref={remarksInputRef}
                      type="text"
                      placeholder="குறிப்பு (தேவைப்பட்டால் மட்டும்) / Remarks (if any)"
                      value={remarksInput}
                      onFocus={() => scrollFieldToTop(remarksFieldRef, null)}
                      onClick={() => scrollFieldToTop(remarksFieldRef, null)}
                      onChange={(e) => setRemarksInput(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '0.45rem 0.75rem',
                        borderRadius: '8px',
                        border: '1.5px solid #94a3b8',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        backgroundColor: '#ffffff'
                      }}
                    />
                    <span
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      d
                    </span>
                  </div>
                </div>
              </div>

              {/* ===============================================================
                  Q1 & Q2 VERIFICATION LIST BOXES (Image 5 — Auto Scroll to Top)
              =============================================================== */}
              <div
                style={{
                  backgroundColor: '#fffbeb',
                  border: '2px solid #f59e0b',
                  borderRadius: '12px',
                  padding: '0.6rem 0.8rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                {/* Q1 Row */}
                <div
                  ref={q1FieldRef}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    flexWrap: 'wrap',
                    paddingBottom: '0.5rem',
                    borderBottom: '1px dashed #fbbf24',
                    position: 'relative'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: '240px' }}>
                    <span
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.9rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      Q1
                    </span>
                    <div style={{ lineHeight: 1.28 }}>
                      <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#0f172a' }}>
                        இன்று ஒப்பந்ததாரரால் வழங்கப்பட்ட அனைத்து உணவுப் பொருட்களிலும் Short Supply உள்ளதா ?
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.8rem', color: '#1e3a8a' }}>
                        Is there any Short Supply in the diet items today ?
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', position: 'relative' }}>
                    <span style={{ color: '#1d4ed8', fontWeight: 900, fontSize: '1.1rem' }}>➔</span>
                    <button
                      type="button"
                      onClick={() =>
                        scrollFieldToTop(q1FieldRef, openDropdown === 'Q1' ? null : 'Q1')
                      }
                      style={{
                        minWidth: '155px',
                        padding: '0.45rem 0.8rem',
                        borderRadius: '8px',
                        border: '2px solid #16a34a',
                        backgroundColor: q1HasShortSupply === 'NO' ? '#dcfce7' : '#fee2e2',
                        color: q1HasShortSupply === 'NO' ? '#14532d' : '#991b1b',
                        fontWeight: 900,
                        fontSize: '0.92rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem'
                      }}
                    >
                      <span>{q1HasShortSupply === 'NO' ? 'இல்லை / No' : 'ஆம் / Yes'}</span>
                      <span>▼</span>
                    </button>

                    {openDropdown === 'Q1' && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '100%',
                          right: 0,
                          marginTop: '5px',
                          width: '240px',
                          backgroundColor: '#ffffff',
                          border: '2.5px solid #15803d',
                          borderRadius: '10px',
                          boxShadow: '0 15px 30px rgba(0,0,0,0.28)',
                          zIndex: 420,
                          overflow: 'hidden'
                        }}
                      >
                        {[
                          { val: 'NO', label: 'இல்லை / No (No Shortage)' },
                          { val: 'YES', label: 'ஆம் / Yes (Short Supply Exists)' }
                        ].map(opt => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => {
                              setQ1HasShortSupply(opt.val);
                              setOpenDropdown(null);
                              if (opt.val === 'NO') {
                                handleNoChangeAllForToday('Q1: No Short Supply');
                              } else {
                                scrollFieldToTop(itemFieldRef, 'ITEM');
                              }
                            }}
                            style={{
                              width: '100%',
                              padding: '0.65rem 0.85rem',
                              border: 'none',
                              borderBottom: '1px solid #e2e8f0',
                              backgroundColor: q1HasShortSupply === opt.val ? '#dcfce7' : '#ffffff',
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: '0.9rem',
                              textAlign: 'left',
                              cursor: 'pointer'
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Q2 Row */}
                <div
                  ref={q2FieldRef}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    flexWrap: 'wrap',
                    position: 'relative'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: '240px' }}>
                    <span
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        backgroundColor: '#b91c1c',
                        color: '#ffffff',
                        fontWeight: 900,
                        fontSize: '0.9rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      Q2
                    </span>
                    <div style={{ lineHeight: 1.28 }}>
                      <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#0f172a' }}>
                        Short Supply எனக் குறிக்கப்பட்ட பொருட்களைத் தவிர, மற்ற அனைத்து பொருட்களும் ஒப்பந்தப்படி முழுமையாகப் பெறப்பட்டுள்ளனவா ?
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.78rem', color: '#1e3a8a' }}>
                        Have all other items, except the marked short supply items, been received fully today ?
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', position: 'relative' }}>
                    <span style={{ color: '#1d4ed8', fontWeight: 900, fontSize: '1.1rem' }}>➔</span>
                    <button
                      type="button"
                      onClick={() =>
                        scrollFieldToTop(q2FieldRef, openDropdown === 'Q2' ? null : 'Q2')
                      }
                      style={{
                        minWidth: '155px',
                        padding: '0.45rem 0.8rem',
                        borderRadius: '8px',
                        border: '2px solid #16a34a',
                        backgroundColor: q2OthersReceivedFully === 'YES' ? '#dcfce7' : '#fee2e2',
                        color: q2OthersReceivedFully === 'YES' ? '#14532d' : '#991b1b',
                        fontWeight: 900,
                        fontSize: '0.92rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem'
                      }}
                    >
                      <span>{q2OthersReceivedFully === 'YES' ? 'ஆம் / Yes' : 'இல்லை / No'}</span>
                      <span>▼</span>
                    </button>

                    {openDropdown === 'Q2' && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '100%',
                          right: 0,
                          marginTop: '5px',
                          width: '260px',
                          backgroundColor: '#ffffff',
                          border: '2.5px solid #15803d',
                          borderRadius: '10px',
                          boxShadow: '0 15px 30px rgba(0,0,0,0.28)',
                          zIndex: 420,
                          overflow: 'hidden'
                        }}
                      >
                        {[
                          { val: 'YES', label: 'ஆம் / Yes (All Other Items Received Fully)' },
                          { val: 'NO', label: 'இல்லை / No (Enter Remaining Items)' }
                        ].map(opt => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => {
                              setQ2OthersReceivedFully(opt.val);
                              setOpenDropdown(null);
                              if (opt.val === 'YES') {
                                handleSaveCurrentItem(false);
                              } else {
                                scrollFieldToTop(itemFieldRef, 'ITEM');
                              }
                            }}
                            style={{
                              width: '100%',
                              padding: '0.65rem 0.85rem',
                              border: 'none',
                              borderBottom: '1px solid #e2e8f0',
                              backgroundColor: q2OthersReceivedFully === opt.val ? '#dcfce7' : '#ffffff',
                              color: '#0f172a',
                              fontWeight: 900,
                              fontSize: '0.9rem',
                              textAlign: 'left',
                              cursor: 'pointer'
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* =================================================================
                MIDDLE PANEL: TODAY SUPPLIED ITEMS – SUMMARY (CONTRACTOR-WISE)
            ================================================================= */}
            <div
              ref={summarySectionRef}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
                minWidth: 0
              }}
            >
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '2px solid #1e3a8a',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    padding: '0.45rem 0.65rem',
                    textAlign: 'center',
                    fontWeight: 900,
                    lineHeight: 1.25
                  }}
                >
                  <div style={{ fontSize: '0.88rem', color: '#fde047' }}>
                    இன்றைய வழங்கல் – சுருக்கம்
                  </div>
                  <div style={{ fontSize: '0.82rem' }}>
                    Today Supplied Items – Summary (Contractor-wise)
                  </div>
                </div>

                <div style={{ maxHeight: '260px', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff', fontWeight: 900, position: 'sticky', top: 0 }}>
                        <th style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center' }}>Sl.<br />No.</th>
                        <th style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'left' }}>பொருள் / Item</th>
                        <th style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center' }}>வழங்க வேண்டியது<br />Req. Qty</th>
                        <th style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center' }}>வழங்கப்பட்ட அளவு<br />Del. Qty</th>
                        <th style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {computedDayItems.map(row => {
                        const isCur = String(row.itemId) === String(currentItemCalc.itemId);
                        const delVal = isCur ? liveDeliveredQty : row.deliveredQty;
                        const shortVal = isCur ? liveShortageQty : row.shortageQty;
                        const isShort = shortVal > 0.0001;
                        return (
                          <tr
                            key={row.itemId}
                            onClick={() => {
                              setActiveItemId(String(row.itemId));
                              scrollFieldToTop(deliveredQtyFieldRef, null, deliveredQtyInputRef);
                            }}
                            style={{
                              backgroundColor: isCur ? '#fef9c3' : '#ffffff',
                              cursor: 'pointer',
                              fontWeight: 800
                            }}
                          >
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px', textAlign: 'center' }}>
                              {row.idx}
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px', color: '#0f172a' }}>
                              {row.shortTamilName}
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                              {formatFinishLess3(row.netRequiredQty)}
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                              {formatFinishLess3(delVal)}
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px', textAlign: 'center' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  backgroundColor: isShort ? '#fee2e2' : '#dcfce7',
                                  color: isShort ? '#b91c1c' : '#15803d',
                                  fontWeight: 900,
                                  fontSize: '0.74rem'
                                }}
                              >
                                {isShort ? 'Shortage' : 'OK'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Today's Status (Auto) */}
                <div
                  style={{
                    padding: '0.55rem 0.65rem',
                    backgroundColor: '#f8fafc',
                    borderTop: '1.5px solid #cbd5e1'
                  }}
                >
                  <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#1e3a8a' }}>
                    இன்றைய நிலை (தானியங்கி)
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.78rem', color: '#334155', marginBottom: '0.4rem' }}>
                    Today&apos;s Status (Auto):
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.3rem 0.65rem',
                        borderRadius: '999px',
                        backgroundColor: '#fee2e2',
                        border: '1px solid #fca5a5',
                        color: '#991b1b',
                        fontWeight: 900,
                        fontSize: '0.82rem'
                      }}
                    >
                      <span>🔴 Short Supply Items :</span>
                      <span>{summaryStats.shortSupplyCount}</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.3rem 0.65rem',
                        borderRadius: '999px',
                        backgroundColor: '#dcfce7',
                        border: '1px solid #86efac',
                        color: '#166534',
                        fontWeight: 900,
                        fontSize: '0.82rem'
                      }}
                    >
                      <span>🟢 Fully Supplied Items :</span>
                      <span>{summaryStats.fullySuppliedCount}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Date Process Completion Card (Image 5) */}
              {isDateCompleted && (
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '2px solid #22c55e',
                    borderRadius: '12px',
                    padding: '0.65rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    boxShadow: '0 4px 10px rgba(34, 197, 94, 0.12)'
                  }}
                >
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '1.3rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    ✔
                  </div>
                  <div style={{ lineHeight: 1.3 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#0f172a' }}>
                      இந்த தேதிக்கான பொருள் வழங்கல் நடைமுறை முழுமையாக நிறைவடைந்தது.
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.78rem', color: '#14532d', marginTop: '3px' }}>
                      The delivery entry process for this date has been completed.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* =================================================================
                RIGHT PANEL: STEP-BY-STEP VISUAL WORKFLOW FLOWCHART (Image 5)
            ================================================================= */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '2px solid #1e3a8a',
                borderRadius: '12px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '0.45rem 0.65rem',
                  textAlign: 'center',
                  fontWeight: 900,
                  lineHeight: 1.25
                }}
              >
                <div style={{ fontSize: '0.88rem', color: '#fde047' }}>
                  ⚙️ செயல்பாட்டு நடைமுறை
                </div>
                <div style={{ fontSize: '0.82rem' }}>
                  Workflow – Step by Step
                </div>
              </div>

              <div style={{ padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.76rem' }}>
                {/* Step 1 Node */}
                <div
                  onClick={() => scrollFieldToTop(dateFieldRef, 'DATE')}
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px',
                    padding: '0.4rem 0.55rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer'
                  }}
                >
                  <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 900, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>1</span>
                  <div style={{ fontWeight: 900, color: '#0f172a' }}>
                    <div>தேதி &amp; ஒப்பந்ததாரர் தேர்வு</div>
                    <div style={{ color: '#1e3a8a' }}>Select Date &amp; Contractor</div>
                  </div>
                </div>

                <div style={{ textAlign: 'center', color: '#1d4ed8', fontWeight: 900, lineHeight: 1 }}>↓</div>

                {/* Step 2 Node */}
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px',
                    padding: '0.4rem 0.55rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 900, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>2</span>
                  <div style={{ fontWeight: 900, color: '#0f172a' }}>
                    <div>இன்றைய Short Supply உள்ளதா ?</div>
                    <div style={{ color: '#1e3a8a' }}>Is there any Short Supply today ?</div>
                  </div>
                </div>

                {/* Step 2 Branches: No vs Yes */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                  <div
                    onClick={() => handleNoChangeAllForToday('Workflow: No Short Supply')}
                    style={{
                      backgroundColor: '#f0fdf4',
                      border: '1.5px solid #4ade80',
                      borderRadius: '8px',
                      padding: '0.35rem',
                      textAlign: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ backgroundColor: '#bbf7d0', borderRadius: '6px', padding: '2px 4px', fontWeight: 900, color: '#14532d', marginBottom: '4px' }}>
                      இல்லை / No
                    </div>
                    <div style={{ fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
                      No Change All / Today No Short Supply
                      <div style={{ fontSize: '0.7rem', color: '#166534' }}>(அனைத்து பொருட்களும் முழுமையாக வழங்கப்பட்டது)</div>
                      <div style={{ marginTop: '3px', fontWeight: 900, color: '#15803d' }}>✔ Save ➔ Process Completed</div>
                    </div>
                  </div>

                  <div
                    onClick={() => scrollFieldToTop(itemFieldRef, 'ITEM')}
                    style={{
                      backgroundColor: '#fef2f2',
                      border: '1.5px solid #f87171',
                      borderRadius: '8px',
                      padding: '0.35rem',
                      textAlign: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ backgroundColor: '#fecaca', borderRadius: '6px', padding: '2px 4px', fontWeight: 900, color: '#991b1b', marginBottom: '4px' }}>
                      ஆம் / Yes
                    </div>
                    <div style={{ fontWeight: 800, color: '#7f1d1d', lineHeight: 1.2 }}>
                      ✖ Short Supply பொருட்களை மட்டும் தேர்வு செய்து வழங்கப்பட்ட அளவு உள்ளிடவும்.
                      <div style={{ marginTop: '3px', fontWeight: 900, color: '#15803d' }}>✔ Save</div>
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'center', color: '#1d4ed8', fontWeight: 900, lineHeight: 1 }}>↓</div>

                {/* Step 3 Node */}
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px',
                    padding: '0.4rem 0.55rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 900, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>3</span>
                  <div style={{ fontWeight: 900, color: '#0f172a' }}>
                    <div>மற்ற அனைத்து பொருட்களும் முழுமையாகப் பெறப்பட்டுள்ளனவா ?</div>
                    <div style={{ color: '#1e3a8a' }}>Have all other items been received fully ?</div>
                  </div>
                </div>

                {/* Step 3 Branches: Yes vs No */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                  <div
                    onClick={() => {
                      setQ2OthersReceivedFully('YES');
                      handleSaveCurrentItem(false);
                    }}
                    style={{
                      backgroundColor: '#f0fdf4',
                      border: '1.5px solid #4ade80',
                      borderRadius: '8px',
                      padding: '0.35rem',
                      textAlign: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ backgroundColor: '#bbf7d0', borderRadius: '6px', padding: '2px 4px', fontWeight: 900, color: '#14532d', marginBottom: '4px' }}>
                      ஆம் / Yes
                    </div>
                    <div style={{ fontWeight: 900, color: '#15803d' }}>
                      ✔ Process Completed
                      <div style={{ fontSize: '0.7rem' }}>(நடைமுறை முடிந்தது)</div>
                    </div>
                  </div>

                  <div
                    onClick={() => scrollFieldToTop(itemFieldRef, 'ITEM')}
                    style={{
                      backgroundColor: '#fef2f2',
                      border: '1.5px solid #f87171',
                      borderRadius: '8px',
                      padding: '0.35rem',
                      textAlign: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ backgroundColor: '#fecaca', borderRadius: '6px', padding: '2px 4px', fontWeight: 900, color: '#991b1b', marginBottom: '4px' }}>
                      இல்லை / No
                    </div>
                    <div style={{ fontWeight: 800, color: '#7f1d1d', lineHeight: 1.2 }}>
                      மீதமுள்ள பொருட்களை பதிவு செய்து Save செய்யவும்.
                      <div style={{ fontSize: '0.7rem' }}>Enter remaining items and Save</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ===================================================================
              ACTION BUTTONS ROW (Image 1 & Image 5)
          =================================================================== */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginTop: '0.65rem',
              padding: '0.55rem 0.75rem',
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1.5px solid #cbd5e1'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {/* (4) Save Button */}
              <div style={{ display: 'inline-flex', alignItems: 'center', position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => handleSaveCurrentItem(false)}
                  style={{
                    padding: '0.55rem 1.15rem',
                    borderRadius: '10px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.94rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    boxShadow: '0 4px 10px rgba(21, 128, 61, 0.3)'
                  }}
                >
                  <span>💾</span>
                  <span>Save – பதிவு செய்யவும்</span>
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    4
                  </span>
                </button>
              </div>

              {/* Next Item Button */}
              <button
                type="button"
                onClick={handleNextItem}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '10px',
                  border: '2px solid #1e3a8a',
                  background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <span>🔄</span>
                <span>Next Item – அடுத்த பொருள்</span>
              </button>

              {/* Clear Button */}
              <button
                type="button"
                onClick={handleClearCurrentItem}
                style={{
                  padding: '0.55rem 0.95rem',
                  borderRadius: '10px',
                  border: '2px solid #991b1b',
                  background: 'linear-gradient(180deg, #ef4444 0%, #dc2626 100%)',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <span>✖</span>
                <span>Clear – அழிக்க</span>
              </button>

              {/* View Saved Entries (Opens Monthly Diet Sheet Image 4) */}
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
                  padding: '0.55rem 0.95rem',
                  borderRadius: '10px',
                  border: '2px solid #1e293b',
                  background: 'linear-gradient(180deg, #475569 0%, #334155 100%)',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <span>☰</span>
                <span>View Saved Entries</span>
              </button>
            </div>

            {/* Right Bulk Action Buttons: No Change All & Today No Short Supply */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => handleNoChangeAllForToday('No Change All')}
                style={{
                  padding: '0.42rem 0.9rem',
                  borderRadius: '10px',
                  border: '2px solid #7e22ce',
                  backgroundColor: '#f3e8ff',
                  color: '#581c87',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  textAlign: 'center',
                  lineHeight: 1.2
                }}
              >
                <div>No Change All</div>
                <div style={{ fontSize: '0.74rem' }}>(மாற்றம் இல்லை – அனைத்தும்)</div>
              </button>

              <button
                type="button"
                onClick={() => handleNoChangeAllForToday('Today No Short Supply')}
                style={{
                  padding: '0.42rem 0.9rem',
                  borderRadius: '10px',
                  border: '2px solid #14532d',
                  background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  textAlign: 'center',
                  lineHeight: 1.2
                }}
              >
                <div>Today No Short Supply</div>
                <div style={{ fontSize: '0.74rem', color: '#dcfce7' }}>(இன்று குறைவாக வழங்கல் இல்லை)</div>
              </button>
            </div>
          </div>

          {/* ===================================================================
              BOTTOM NOTES BOX (Image 5: குறிப்புகள் / Notes)
          =================================================================== */}
          <div
            style={{
              marginTop: '0.55rem',
              padding: '0.55rem 0.85rem',
              backgroundColor: '#fefce8',
              border: '1.5px solid #fde047',
              borderRadius: '10px',
              fontSize: '0.82rem',
              fontWeight: 800,
              color: '#0f172a',
              lineHeight: 1.5
            }}
          >
            <div style={{ fontWeight: 900, color: '#b91c1c', marginBottom: '2px' }}>
              📝 குறிப்புகள் / Notes :
            </div>
            <div>
              <span style={{ color: '#16a34a' }}>✔</span> &ldquo;No Change All&rdquo; – இன்று அனைத்து பொருட்களும் முழுமையாக வழங்கப்பட்டதாக பதிவு செய்கிறது.
            </div>
            <div>
              <span style={{ color: '#16a34a' }}>✔</span> &ldquo;Today No Short Supply&rdquo; – Short Supply இல்லை என பதிவு செய்து செயல்முறையை முடிக்கிறது.
            </div>
            <div>
              <span style={{ color: '#16a34a' }}>✔</span> Short Supply (Yes) தேர்வு செய்தால், குறைவாக வழங்கப்பட்ட பொருட்களை மட்டும் பதிவு செய்யவும்.
            </div>
            <div>
              <span style={{ color: '#16a34a' }}>✔</span> Q2-இல் &ldquo;Yes&rdquo; தேர்வு செய்தால், குறிக்கப்பட்ட பொருட்களைத் தவிர மற்ற அனைத்தும் முழுமையாகப் பெறப்பட்டதாகக் கருதி செயல்முறை முடிக்கப்படும்.
            </div>
          </div>
        </div>

        {/* Responsive Mobile & Desktop CSS */}
        <style>{`
          .supplier-qa-main-grid {
            display: grid;
            grid-template-columns: minmax(0, 1.45fr) minmax(0, 0.9fr) minmax(0, 0.85fr);
            gap: 0.65rem;
            align-items: start;
          }
          .supplier-qa-row-grid {
            display: grid;
            grid-template-columns: 82px minmax(0, 1.15fr) minmax(0, 1fr);
            gap: 0.6rem;
          }
          @media (max-width: 1180px) {
            .supplier-qa-main-grid {
              grid-template-columns: 1fr;
            }
          }
          @media (max-width: 720px) {
            .supplier-qa-row-grid {
              grid-template-columns: 1fr;
              gap: 0.35rem;
            }
          }
        `}</style>
      </div>
    </div>
  );
}
