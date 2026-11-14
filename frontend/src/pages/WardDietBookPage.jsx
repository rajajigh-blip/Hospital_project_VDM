import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const STORAGE_KEY_RECORDS = 'gh_ward_diet_book_records_v1';
const STORAGE_KEY_META = 'gh_ward_diet_book_meta_v1';

// Exact Retention Period: 39 Hours 59 Minutes in milliseconds
const PHOTO_RETENTION_MS = (39 * 60 + 59) * 60 * 1000; // 143,940,000 ms

export const DEFAULT_WARD_LIST = [
  'M1 Ward',
  'F2 Ward',
  'Labour Ward',
  'Children Ward',
  'Eye Ward',
  'M2 Ward',
  'F1 Ward',
  'Ortho Ward',
  'Post Operative Ward',
  'ICU / IMCU Ward',
  'Emergency / Casualty Ward',
  'NCD Ward',
  'Dialysis Ward',
  'CEMONC Ward'
];

export const DEFAULT_STAFF_NURSE_LIST = [
  'Tmt. R. Tamilchelvi',
  'Tmt. S. Kavitha',
  'Tmt. M. Selvi',
  'Tmt. K. Anitha',
  'Tmt. P. Mahalakshmi',
  'Tmt. V. Saranya',
  'Tmt. G. Revathi',
  'Tmt. L. Gomathi',
  'Tmt. A. Banumathi',
  'Tmt. N. Jayanthi'
];

export const DIET_REMARKS_OPTIONS = [
  'Normal Diet (சாதாரண உணவு)',
  'Bread & Milk (ரொட்டி & பால்)',
  'Salt Free Diet (உப்பில்லா உணவு)',
  'Diabetic Diet (சர்க்கரை நோய் உணவு)',
  'High Protein Diet (புரத உணவு)',
  'Liquid / Soft Diet (திரவ உணவு)',
  'Nil Remarks (குறிப்பு இல்லை)'
];

const INITIAL_SAMPLE_WARDS = [
  {
    wardName: 'M1 Ward',
    staffNurseName: '',
    dietCount: 0,
    eggCount: 0,
    selfDietCount: 0,
    dietRemarks: '',
    photo: null,
    isLocked: false
  },
  {
    wardName: 'F2 Ward',
    staffNurseName: '',
    dietCount: 0,
    eggCount: 0,
    selfDietCount: 0,
    dietRemarks: '',
    photo: null,
    isLocked: false
  },
  {
    wardName: 'Labour Ward',
    staffNurseName: '',
    dietCount: 0,
    eggCount: 0,
    selfDietCount: 0,
    dietRemarks: '',
    photo: null,
    isLocked: false
  },
  {
    wardName: 'Children Ward',
    staffNurseName: '',
    dietCount: 0,
    eggCount: 0,
    selfDietCount: 0,
    dietRemarks: '',
    photo: null,
    isLocked: false
  },
  {
    wardName: 'Eye Ward',
    staffNurseName: '',
    dietCount: 0,
    eggCount: 0,
    selfDietCount: 0,
    dietRemarks: '',
    photo: null,
    isLocked: false
  }
];

const getTodayIso = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatIsoToSlash = (iso) => {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const parseSlashToIso = (slashStr) => {
  if (!slashStr || typeof slashStr !== 'string') return null;
  const m = slashStr.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (!m) return null;
  const dd = String(m[1]).padStart(2, '0');
  const mm = String(m[2]).padStart(2, '0');
  const yyyy = m[3];
  const monthNum = parseInt(mm, 10);
  const dayNum = parseInt(dd, 10);
  if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) return null;
  return `${yyyy}-${mm}-${dd}`;
};

const formatRemainingRetention = (expiresAtMs, nowMs = Date.now()) => {
  if (!expiresAtMs) return '';
  const diff = expiresAtMs - nowMs;
  if (diff <= 0) return 'Expired (Deleted)';
  const totalMins = Math.floor(diff / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const secs = Math.floor((diff % 60000) / 1000);
  return `${hrs}h ${mins}m ${secs}s`;
};

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

const isAllowedImageFile = (file) => {
  if (!file) return false;
  const mime = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  const validMime = ALLOWED_IMAGE_MIME_TYPES.includes(mime);
  const validExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
  return validMime && validExt;
};

/**
 * Requirement 4: Permanent Printing of Diet Details on the Uploaded Photo
 * Embeds Header (GOVERNMENT HOSPITAL, VIRUDHACHALAM / CUDDALORE DISTRICT)
 * and Diet Date, Ward Name, Diet Count, Egg Count directly onto the image canvas
 * and returns a flattened JPEG DataURL.
 */
const stampDietDetailsOntoImage = (sourceDataUrl, { dietDateSlash, wardName, dietCount, eggCount }) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1100;
      let imgW = img.width || 800;
      let imgH = img.height || 600;
      if (imgW > maxWidth) {
        imgH = Math.round((imgH * maxWidth) / imgW);
        imgW = maxWidth;
      }
      if (imgW < 640) {
        imgH = Math.round((imgH * 640) / imgW);
        imgW = 640;
      }

      const headerHeight = 148;
      const canvas = document.createElement('canvas');
      canvas.width = imgW;
      canvas.height = imgH + headerHeight;
      const ctx = canvas.getContext('2d');

      // 1. Fill white canvas background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 2. Top Permanent Banner Background
      const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grad.addColorStop(0, '#0b2b66');
      grad.addColorStop(0.5, '#1d4ed8');
      grad.addColorStop(1, '#0b2b66');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, 64);

      // Header Text
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 21px Arial, sans-serif';
      ctx.fillText('GOVERNMENT HOSPITAL, VIRUDHACHALAM', canvas.width / 2, 29);

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText('CUDDALORE DISTRICT — WARD DIET BOOK PHOTO', canvas.width / 2, 52);

      // 3. Permanent Diet Details Bar
      ctx.fillStyle = '#eff6ff';
      ctx.fillRect(0, 64, canvas.width, headerHeight - 64);
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 64, canvas.width - 2, headerHeight - 65);

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.font = 'bold 16px Arial, sans-serif';

      const col1X = 18;
      const col2X = Math.floor(canvas.width / 2) + 10;

      // Row 1: Diet Date & Ward Name
      ctx.fillText(`Diet Date / உணவு தேதி : ${dietDateSlash || '—'}`, col1X, 94);
      ctx.fillText(`Ward Name / வார்டு பெயர் : ${wardName || '—'}`, col2X, 94);

      // Row 2: Diet Count & Egg Count
      ctx.fillStyle = '#1e3a8a';
      ctx.fillText(`Diet Count / உணவு எண்ணிக்கை : ${Number(dietCount) || 0}`, col1X, 126);
      ctx.fillStyle = '#9d174d';
      ctx.fillText(`Egg Count / முட்டை எண்ணிக்கை : ${Number(eggCount) || 0}`, col2X, 126);

      // 4. Draw the uploaded photo below the permanent header
      ctx.drawImage(img, 0, headerHeight, imgW, imgH);

      // 5. Permanent watermark strip at the bottom of the photo
      const footerStripH = 34;
      ctx.fillStyle = 'rgba(11, 43, 102, 0.82)';
      ctx.fillRect(0, canvas.height - footerStripH, canvas.width, footerStripH);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.fillText(
        `GH VIRUDHACHALAM | Date: ${dietDateSlash} | Ward: ${wardName} | Diet: ${Number(dietCount) || 0} | Egg: ${Number(eggCount) || 0}`,
        canvas.width / 2,
        canvas.height - 12
      );

      const flattenedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      resolve(flattenedDataUrl);
    };
    img.onerror = () => {
      resolve(sourceDataUrl);
    };
    img.src = sourceDataUrl;
  });
};

const readFileAsDataUrl = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

// Normalize legacy rows and purge any expired photos (> 39h 59m)
const normalizeAndPurgeRowPhoto = (row, nowMs = Date.now()) => {
  if (!row || typeof row !== 'object') return row;
  const staffNurseName = row.staffNurseName !== undefined ? row.staffNurseName : (row.sevilyarName || '');
  let activePhoto = row.photo || (Array.isArray(row.photos) && row.photos.length > 0 ? row.photos[0] : null);
  let photoExpired = false;

  if (activePhoto) {
    const uploadMs = Number(activePhoto.uploadedAtMs) || Date.now();
    const expiresMs = Number(activePhoto.expiresAtMs) || uploadMs + PHOTO_RETENTION_MS;
    if (nowMs >= expiresMs) {
      // Permanent deletion after 39 Hours 59 Minutes
      activePhoto = null;
      photoExpired = true;
    } else {
      activePhoto = {
        ...activePhoto,
        uploadedAtMs: uploadMs,
        expiresAtMs: expiresMs
      };
    }
  }

  return {
    ...row,
    staffNurseName,
    sevilyarName: staffNurseName,
    dietRemarks: row.dietRemarks || '',
    photo: activePhoto,
    photos: activePhoto ? [activePhoto] : [],
    isLocked: !!row.isLocked,
    photoDeletedPermanently: photoExpired ? true : !!row.photoDeletedPermanently
  };
};

export default function WardDietBookPage({ isModal = false, onClose = null }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const hiddenNativeDateRef = useRef(null);
  const printReportRef = useRef(null);

  // Detect Mobile vs Computer Mode automatically based on viewport width (<= 860px = Mobile Mode)
  // Responsive Layout Mode:
  // - Computer Mode (Desktop > 860px): Existing 2-column UI unchanged, Date Format DD/MM/YYYY
  // - Mobile Mode (<= 860px or toggled): Modern Android App Style (Step-by-step 1..5 Progress Indicator + Accordion Layout + Large Touch Buttons)
  const [isMobileMode, setIsMobileMode] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth <= 860 : false;
  });

  // Mobile Accordion & Stepper State (1/5 to 5/5)
  // Matches the Modern Android App UI mockup where Step 1 & Step 5 are open initially and Steps 1..5 can be toggled
  const [activeMobileStep, setActiveMobileStep] = useState(1);
  const [openAccordionSteps, setOpenAccordionSteps] = useState({
    1: true,
    2: false,
    3: false,
    4: false,
    5: true
  });
  const [showMobileOverflowMenu, setShowMobileOverflowMenu] = useState(false);

  const toggleAccordionStep = (stepNum) => {
    setActiveMobileStep(stepNum);
    setOpenAccordionSteps((prev) => ({
      ...prev,
      [stepNum]: !prev[stepNum]
    }));
  };

  const openAndFocusStep = (stepNum, targetRef) => {
    setActiveMobileStep(stepNum);
    setOpenAccordionSteps((prev) => ({
      ...prev,
      [stepNum]: true
    }));
    if (targetRef) {
      setTimeout(() => {
        targetRef.current?.focus();
      }, 60);
    }
  };

  useEffect(() => {
    const handleResize = () => {
      setIsMobileMode(window.innerWidth <= 860);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Focus refs for Enter button sequence: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 12 -> 3
  const ref1Date = useRef(null);
  const ref2Nurse = useRef(null);
  const ref3Ward = useRef(null);
  const ref4CustomWard = useRef(null);
  const ref5Diet = useRef(null);
  const ref6Egg = useRef(null);
  const ref7Self = useRef(null);
  const ref8TotalPatient = useRef(null);
  const ref9Remarks = useRef(null);
  const ref10PhotoBtn = useRef(null);
  const ref11SaveBtn = useRef(null);
  const ref12ClearBtn = useRef(null);

  // Selected Date (ISO YYYY-MM-DD internally, displayed strictly as DD/MM/YYYY)
  const [selectedDate, setSelectedDate] = useState(() => {
    return localStorage.getItem('gh_diet_selected_date') || getTodayIso();
  });
  const [dateInputText, setDateInputText] = useState(() => {
    return formatIsoToSlash(localStorage.getItem('gh_diet_selected_date') || getTodayIso());
  });

  useEffect(() => {
    setDateInputText(formatIsoToSlash(selectedDate));
  }, [selectedDate]);

  // Meta: Custom Wards & Staff Nurse Names
  const [wardList, setWardList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_META) || '{}');
      if (Array.isArray(saved.wards) && saved.wards.length > 0) {
        return Array.from(new Set([...DEFAULT_WARD_LIST, ...saved.wards]));
      }
    } catch (e) {}
    return DEFAULT_WARD_LIST;
  });

  const [staffNurseList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_META) || '{}');
      if (Array.isArray(saved.sevilyars) && saved.sevilyars.length > 0) {
        return Array.from(new Set([...DEFAULT_STAFF_NURSE_LIST, ...saved.sevilyars]));
      }
    } catch (e) {}
    return DEFAULT_STAFF_NURSE_LIST;
  });

  // All Date Records Map
  const [allRecordsByDate, setAllRecordsByDate] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RECORDS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const nowMs = Date.now();
          const cleaned = {};
          Object.entries(parsed).forEach(([dKey, rows]) => {
            if (Array.isArray(rows)) {
              cleaned[dKey] = rows.map((r) => normalizeAndPurgeRowPhoto(r, nowMs));
            }
          });
          return cleaned;
        }
      }
    } catch (e) {}
    return {};
  });

  // Current Form Fields
  const [selectedWard, setSelectedWard] = useState('M1 Ward');
  const [formStaffNurseName, setFormStaffNurseName] = useState('');
  const [formDietCount, setFormDietCount] = useState('');
  const [formEggCount, setFormEggCount] = useState(0);
  const [formSelfDietCount, setFormSelfDietCount] = useState(0);
  const [formDietRemarks, setFormDietRemarks] = useState('');
  const [formPhoto, setFormPhoto] = useState(null);
  const [rawUploadedDataUrl, setRawUploadedDataUrl] = useState(null);

  // Add Custom Ward Modal
  const [showAddWardModal, setShowAddWardModal] = useState(false);
  const [newWardInput, setNewWardInput] = useState('');

  // Requirement 2: Report Viewer State (Strictly hidden by default; opens ONLY when user clicks "View Report")
  const [showReportViewer, setShowReportViewer] = useState(false);
  const [reportFilterDate, setReportFilterDate] = useState(() => {
    return localStorage.getItem('gh_diet_selected_date') || getTodayIso();
  });

  // Photo Lightbox Modal
  const [photoPreviewModal, setPhotoPreviewModal] = useState(null);

  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  // Persist helper to both LocalStorage and Backend
  const persistDateRows = useCallback(
    async (dateKey, updatedRows, customWards = wardList) => {
      const normalizedRows = updatedRows.map((r) => normalizeAndPurgeRowPhoto(r, Date.now()));
      setAllRecordsByDate((prev) => {
        const nextAll = {
          ...prev,
          [dateKey]: normalizedRows
        };
        try {
          localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(nextAll));
          localStorage.setItem(
            STORAGE_KEY_META,
            JSON.stringify({ wards: customWards, sevilyars: staffNurseList })
          );
        } catch (e) {
          console.warn('LocalStorage quota warning, saving to backend:', e);
        }
        return nextAll;
      });

      try {
        await fetch(`${API_BASE_URL}/api/diet/ward-diet-book`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: dateKey,
            dataJson: JSON.stringify(normalizedRows),
            metaJson: JSON.stringify({ wards: customWards, sevilyars: staffNurseList })
          })
        });
      } catch (e) {
        console.warn('Backend sync warning:', e);
      }
    },
    [wardList, staffNurseList]
  );

  // Requirement 5: Automatic Permanent Photo Deletion Timer (39 Hours 59 Minutes)
  useEffect(() => {
    const checkAndPurgeExpiredPhotos = () => {
      const currentMs = Date.now();
      setNowTickMs(currentMs);

      setAllRecordsByDate((prevAll) => {
        let anyPurged = false;
        const purgedDates = [];
        const nextAll = {};

        Object.entries(prevAll).forEach(([dKey, rows]) => {
          if (!Array.isArray(rows)) {
            nextAll[dKey] = rows;
            return;
          }
          let dateChanged = false;
          const updatedRows = rows.map((r) => {
            const p = r.photo || (Array.isArray(r.photos) && r.photos.length > 0 ? r.photos[0] : null);
            if (p && p.expiresAtMs && currentMs >= Number(p.expiresAtMs)) {
              anyPurged = true;
              dateChanged = true;
              return {
                ...r,
                photo: null,
                photos: [],
                photoDeletedPermanently: true,
                photoDeletedAt: new Date(currentMs).toLocaleString('en-IN')
              };
            }
            return r;
          });
          nextAll[dKey] = updatedRows;
          if (dateChanged) {
            purgedDates.push({ dateKey: dKey, rows: updatedRows });
          }
        });

        if (!anyPurged) return prevAll;

        try {
          localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(nextAll));
        } catch (e) {}

        purgedDates.forEach(({ dateKey, rows }) => {
          fetch(`${API_BASE_URL}/api/diet/ward-diet-book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date: dateKey,
              dataJson: JSON.stringify(rows),
              metaJson: JSON.stringify({ wards: wardList, sevilyars: staffNurseList })
            })
          }).catch(() => {});
        });

        return nextAll;
      });

      setFormPhoto((prevPhoto) => {
        if (prevPhoto && prevPhoto.expiresAtMs && currentMs >= Number(prevPhoto.expiresAtMs)) {
          setRawUploadedDataUrl(null);
          return null;
        }
        return prevPhoto;
      });
    };

    checkAndPurgeExpiredPhotos();
    const timerId = setInterval(checkAndPurgeExpiredPhotos, 5000);
    return () => clearInterval(timerId);
  }, [wardList, staffNurseList]);

  // Get rows for current selectedDate
  const currentWardRows = useMemo(() => {
    const existing = allRecordsByDate[selectedDate];
    if (Array.isArray(existing) && existing.length > 0) {
      return existing.map((r) => normalizeAndPurgeRowPhoto(r, nowTickMs));
    }
    return INITIAL_SAMPLE_WARDS.map((w) => ({ ...w }));
  }, [allRecordsByDate, selectedDate, nowTickMs]);

  const currentWardRecord = useMemo(() => {
    return currentWardRows.find((r) => r.wardName === selectedWard) || null;
  }, [currentWardRows, selectedWard]);

  const isCurrentWardLocked = Boolean(currentWardRecord && currentWardRecord.isLocked);

  // Synchronize form fields whenever selectedDate or selectedWard changes
  useEffect(() => {
    const match = currentWardRows.find((r) => r.wardName === selectedWard);
    setRawUploadedDataUrl(null);
    setErrorBanner('');
    if (match) {
      setFormStaffNurseName(match.staffNurseName || '');
      setFormDietCount(match.dietCount !== undefined && match.dietCount !== null ? match.dietCount : '');
      setFormEggCount(Number(match.eggCount) || 0);
      setFormSelfDietCount(Number(match.selfDietCount) || 0);
      setFormDietRemarks(match.dietRemarks || '');
      setFormPhoto(match.photo || null);
    } else {
      setFormStaffNurseName('');
      setFormDietCount('');
      setFormEggCount(0);
      setFormSelfDietCount(0);
      setFormDietRemarks('');
      setFormPhoto(null);
    }
  }, [selectedDate, selectedWard, currentWardRows]);

  // Fetch from Backend Database on mount
  useEffect(() => {
    let isMounted = true;
    const fetchBackendData = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/diet/ward-diet-book?all=true&_t=${Date.now()}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!isMounted) return;

        if (data.meta) {
          try {
            const parsedMeta = typeof data.meta === 'string' ? JSON.parse(data.meta) : data.meta;
            if (Array.isArray(parsedMeta.wards) && parsedMeta.wards.length > 0) {
              setWardList((prev) => Array.from(new Set([...prev, ...parsedMeta.wards])));
            }
          } catch (e) {}
        }

        if (data.records && typeof data.records === 'object') {
          const nowMs = Date.now();
          const merged = {};
          Object.entries(data.records).forEach(([dKey, rawJson]) => {
            try {
              const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
              if (Array.isArray(parsed)) {
                merged[dKey] = parsed.map((r) => normalizeAndPurgeRowPhoto(r, nowMs));
              }
            } catch (e) {}
          });
          if (Object.keys(merged).length > 0) {
            setAllRecordsByDate((prev) => {
              const next = { ...merged, ...prev };
              try {
                localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(next));
              } catch (e) {}
              return next;
            });
          }
        }
      } catch (e) {
        // Offline / localStorage fallback
      }
    };
    fetchBackendData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Live re-stamp preview photo whenever Diet Date, Ward Name, Diet Count, or Egg Count changes prior to Save & Lock
  useEffect(() => {
    if (!rawUploadedDataUrl || isCurrentWardLocked) return;
    let cancelled = false;
    const updateStampedPreview = async () => {
      const stampedDataUrl = await stampDietDetailsOntoImage(rawUploadedDataUrl, {
        dietDateSlash: formatIsoToSlash(selectedDate),
        wardName: selectedWard,
        dietCount: Math.max(0, parseInt(formDietCount, 10) || 0),
        eggCount: Math.max(0, parseInt(formEggCount, 10) || 0)
      });
      if (!cancelled) {
        setFormPhoto((prev) => (prev ? { ...prev, dataUrl: stampedDataUrl } : prev));
      }
    };
    updateStampedPreview();
    return () => {
      cancelled = true;
    };
  }, [rawUploadedDataUrl, selectedDate, selectedWard, formDietCount, formEggCount, isCurrentWardLocked]);

  // Enter Key Focus Sequence Handler:
  // 1 -> 2 -> 3 -> (4 if open else 5) -> 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 12 -> 3
  const handleEnterKeyMove = (e, currentStepNum) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (currentStepNum === 1) {
      const parsedIso = parseSlashToIso(dateInputText);
      if (parsedIso) {
        setSelectedDate(parsedIso);
        localStorage.setItem('gh_diet_selected_date', parsedIso);
      } else {
        setDateInputText(formatIsoToSlash(selectedDate));
      }
    }
    const focusMap = {
      1: ref2Nurse,
      2: ref3Ward,
      3: showAddWardModal ? ref4CustomWard : ref5Diet,
      4: ref5Diet,
      5: ref6Egg,
      6: ref7Self,
      7: ref8TotalPatient,
      8: ref9Remarks,
      9: ref10PhotoBtn,
      10: ref11SaveBtn,
      11: ref12ClearBtn,
      12: ref3Ward
    };
    const mobileAccordionMap = {
      1: 2,
      2: 2,
      3: 3,
      4: 3,
      5: 3,
      6: 3,
      7: 3,
      8: 4,
      9: 5,
      10: 5,
      12: 2
    };
    const targetAccordion = mobileAccordionMap[currentStepNum];
    if (isMobileMode && targetAccordion) {
      setActiveMobileStep(targetAccordion);
      setOpenAccordionSteps((prev) => ({ ...prev, [targetAccordion]: true }));
    }
    const nextRef = focusMap[currentStepNum];
    if (nextRef) {
      setTimeout(() => {
        nextRef.current?.focus();
      }, 50);
    }
  };

  const handleDateTextBlur = () => {
    const parsedIso = parseSlashToIso(dateInputText);
    if (parsedIso) {
      setSelectedDate(parsedIso);
      localStorage.setItem('gh_diet_selected_date', parsedIso);
    } else {
      setDateInputText(formatIsoToSlash(selectedDate));
    }
  };

  const openNativeCalendarPicker = () => {
    if (!hiddenNativeDateRef.current) return;
    try {
      if (typeof hiddenNativeDateRef.current.showPicker === 'function') {
        hiddenNativeDateRef.current.showPicker();
      } else {
        hiddenNativeDateRef.current.focus();
        hiddenNativeDateRef.current.click();
      }
    } catch (e) {
      hiddenNativeDateRef.current.focus();
    }
  };

  // Requirement 3 & 4: Handle Single Image Upload + Image Validation + Permanent Overlay Stamp
  const handlePhotoUploadFile = async (e) => {
    if (isCurrentWardLocked) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (files.length > 1) {
      setErrorBanner('⚠️ Multiple photos are not allowed. Only ONE photo per ward per Diet Date is permitted.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const file = files[0];
    if (!isAllowedImageFile(file)) {
      setErrorBanner(
        '❌ Invalid file type! Only Image Files (JPG, JPEG, PNG, WEBP) are allowed. PDF, Excel, Word, or other files are strictly prohibited.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      setErrorBanner('');
      const baseDataUrl = await readFileAsDataUrl(file);
      setRawUploadedDataUrl(baseDataUrl);

      const uploadTimestampMs = Date.now();
      const expiresTimestampMs = uploadTimestampMs + PHOTO_RETENTION_MS;

      const stampedDataUrl = await stampDietDetailsOntoImage(baseDataUrl, {
        dietDateSlash: formatIsoToSlash(selectedDate),
        wardName: selectedWard,
        dietCount: Math.max(0, parseInt(formDietCount, 10) || 0),
        eggCount: Math.max(0, parseInt(formEggCount, 10) || 0)
      });

      const newPhotoObj = {
        id: `wdb_photo_${uploadTimestampMs}`,
        name: file.name ? file.name.replace(/\.[^/.]+$/, '') + '_stamped.jpg' : 'ward_diet_book_stamped.jpg',
        dataUrl: stampedDataUrl,
        uploadedAtMs: uploadTimestampMs,
        uploadedAt: new Date(uploadTimestampMs).toLocaleString('en-IN'),
        expiresAtMs: expiresTimestampMs,
        expiresAtDisplay: new Date(expiresTimestampMs).toLocaleString('en-IN')
      };

      setFormPhoto(newPhotoObj);
      setStatusBanner(
        `📷 Photo uploaded & Diet Details permanently printed on image for ${selectedWard}. Auto-delete timer set to 39 Hours 59 Minutes.`
      );
      setTimeout(() => setStatusBanner(''), 4500);
    } catch (err) {
      setErrorBanner('Failed to process uploaded image. Please try another JPG/JPEG/PNG/WEBP image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Save & Lock
  const handleSaveAndLock = async () => {
    if (isCurrentWardLocked) {
      setErrorBanner('🔒 This Ward record is already Saved & Locked. Edit, Modify, and Data Entry are not permitted.');
      return;
    }

    setErrorBanner('');

    if (!selectedDate) {
      setErrorBanner('⚠️ Please select Diet Date (உணவு தேதி).');
      openAndFocusStep(1, ref1Date);
      return;
    }
    if (!selectedWard) {
      setErrorBanner('⚠️ Please select Ward Name (வார்டு பெயர்).');
      openAndFocusStep(2, ref3Ward);
      return;
    }
    if (formDietCount === '' || formDietCount === null || isNaN(parseInt(formDietCount, 10)) || parseInt(formDietCount, 10) < 0) {
      setErrorBanner('⚠️ Please enter a valid Diet Count (உணவு எண்ணிக்கை).');
      openAndFocusStep(3, ref5Diet);
      return;
    }
    if (formEggCount === '' || formEggCount === null || isNaN(parseInt(formEggCount, 10)) || parseInt(formEggCount, 10) < 0) {
      setErrorBanner('⚠️ Please enter a valid Egg Count (முட்டை எண்ணிக்கை).');
      openAndFocusStep(3, ref6Egg);
      return;
    }
    if (formSelfDietCount === '' || formSelfDietCount === null || isNaN(parseInt(formSelfDietCount, 10)) || parseInt(formSelfDietCount, 10) < 0) {
      setErrorBanner('⚠️ Please enter a valid Self Diet count (சுய உணவு).');
      openAndFocusStep(3, ref7Self);
      return;
    }
    if (!formDietRemarks) {
      setErrorBanner('⚠️ Please select Diet Remarks (உணவு குறிப்பு).');
      openAndFocusStep(4, ref9Remarks);
      return;
    }
    if (!formPhoto || !formPhoto.dataUrl) {
      setErrorBanner('⚠️ Please upload the Ward Diet Book Photo (வார்டு டயட் புத்தகம் புகைப்படம்).');
      openAndFocusStep(5, ref10PhotoBtn);
      return;
    }

    const cleanDiet = Math.max(0, parseInt(formDietCount, 10) || 0);
    const cleanEgg = Math.max(0, parseInt(formEggCount, 10) || 0);
    const cleanSelf = Math.max(0, parseInt(formSelfDietCount, 10) || 0);
    const nowMs = Date.now();
    const nowStr = new Date(nowMs).toLocaleString('en-IN');

    let finalPhotoDataUrl = formPhoto.dataUrl;
    if (rawUploadedDataUrl) {
      finalPhotoDataUrl = await stampDietDetailsOntoImage(rawUploadedDataUrl, {
        dietDateSlash: formatIsoToSlash(selectedDate),
        wardName: selectedWard,
        dietCount: cleanDiet,
        eggCount: cleanEgg
      });
    }

    const uploadMs = Number(formPhoto.uploadedAtMs) || nowMs;
    const expiresMs = uploadMs + PHOTO_RETENTION_MS;

    const lockedPhoto = {
      ...formPhoto,
      dataUrl: finalPhotoDataUrl,
      uploadedAtMs: uploadMs,
      uploadedAt: formPhoto.uploadedAt || nowStr,
      expiresAtMs: expiresMs,
      expiresAtDisplay: new Date(expiresMs).toLocaleString('en-IN')
    };

    const lockedRow = {
      wardName: selectedWard,
      staffNurseName: formStaffNurseName.trim(),
      sevilyarName: formStaffNurseName.trim(),
      dietCount: cleanDiet,
      eggCount: cleanEgg,
      selfDietCount: cleanSelf,
      dietRemarks: formDietRemarks,
      photo: lockedPhoto,
      photos: [lockedPhoto],
      isLocked: true,
      lockedAt: nowStr,
      updatedAt: nowStr
    };

    const existsIdx = currentWardRows.findIndex((r) => r.wardName === selectedWard);
    let nextRows;
    if (existsIdx >= 0) {
      nextRows = currentWardRows.map((r, idx) => (idx === existsIdx ? lockedRow : r));
    } else {
      nextRows = [...currentWardRows, lockedRow];
    }

    setRawUploadedDataUrl(null);
    setFormPhoto(lockedPhoto);
    await persistDateRows(selectedDate, nextRows);

    setStatusBanner(
      `🔒 Saved & Locked ${selectedWard} (${formatIsoToSlash(selectedDate)}) — Diet: ${cleanDiet}, Egg: ${cleanEgg}, Self: ${cleanSelf}, Total Patient: ${cleanDiet + cleanSelf}`
    );
    setTimeout(() => setStatusBanner(''), 5000);
  };

  // Clear button handler
  const handleClearForm = () => {
    if (isCurrentWardLocked) return;
    setFormStaffNurseName('');
    setFormDietCount('');
    setFormEggCount(0);
    setFormSelfDietCount(0);
    setFormDietRemarks('');
    setFormPhoto(null);
    setRawUploadedDataUrl(null);
    setErrorBanner('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setStatusBanner(`↻ Cleared unsaved inputs for ${selectedWard}`);
    setTimeout(() => setStatusBanner(''), 3000);
  };

  // Add custom Ward (+ Others)
  const handleAddCustomWard = () => {
    const trimmed = newWardInput.trim();
    if (!trimmed) return;
    const updatedWards = Array.from(new Set([...wardList, trimmed]));
    setWardList(updatedWards);
    setSelectedWard(trimmed);

    const exists = currentWardRows.some((r) => r.wardName === trimmed);
    const nextRows = exists
      ? currentWardRows
      : [
          ...currentWardRows,
          {
            wardName: trimmed,
            staffNurseName: '',
            sevilyarName: '',
            dietCount: 0,
            eggCount: 0,
            selfDietCount: 0,
            dietRemarks: '',
            photo: null,
            photos: [],
            isLocked: false,
            updatedAt: ''
          }
        ];
    persistDateRows(selectedDate, nextRows, updatedWards);
    setNewWardInput('');
    setShowAddWardModal(false);
    setTimeout(() => ref5Diet.current?.focus(), 80);
  };

  // Report Viewer rows for reportFilterDate
  const reportWardRows = useMemo(() => {
    const existing = allRecordsByDate[reportFilterDate];
    if (Array.isArray(existing) && existing.length > 0) {
      return existing.map((r) => normalizeAndPurgeRowPhoto(r, nowTickMs));
    }
    return INITIAL_SAMPLE_WARDS.map((w) => ({ ...w }));
  }, [allRecordsByDate, reportFilterDate, nowTickMs]);

  const reportGrandTotals = useMemo(() => {
    return reportWardRows.reduce(
      (acc, r) => {
        const d = Number(r.dietCount) || 0;
        const e = Number(r.eggCount) || 0;
        const s = Number(r.selfDietCount) || 0;
        acc.dietCount += d;
        acc.eggCount += e;
        acc.selfDietCount += s;
        acc.totalDiet += d;
        acc.totalSelfDiet += s;
        acc.totalPatient += d + s;
        return acc;
      },
      { dietCount: 0, eggCount: 0, selfDietCount: 0, totalDiet: 0, totalSelfDiet: 0, totalPatient: 0 }
    );
  }, [reportWardRows]);

  const handleDownloadStampedPhoto = (photoObj, wardName, dateIso) => {
    if (!photoObj || !photoObj.dataUrl) return;
    const a = document.createElement('a');
    a.href = photoObj.dataUrl;
    const safeWard = String(wardName || 'Ward').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `Ward_Diet_Book_Photo_${safeWard}_${dateIso}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ============================================================================
  // REPORT VIEWER EXPORTS: 1. DOWNLOAD EXCEL (.xlsx)
  // ============================================================================
  const handleDownloadExcel = (targetDate = reportFilterDate, rows = reportWardRows, totals = reportGrandTotals) => {
    const displayDate = formatIsoToSlash(targetDate);
    const sheetData = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM - CUDDALORE DISTRICT'],
      ['HOSPITAL DIET MODULE – WARD DIET BOOK (BY WARD STAFF NURSE)'],
      [`Diet Date: ${displayDate}`, '', `Printed On: ${new Date().toLocaleString('en-IN')}`],
      [],
      [
        'Sl.No',
        'Ward Name (வார்டு பெயர்)',
        'Staff Nurse Name (செவிலியர் பெயர்)',
        'Diet Count',
        'Egg Count',
        'Self Diet',
        'Total Diet',
        'Total Self',
        'Total Patient',
        'Diet Remarks (உணவு குறிப்பு)',
        'Status'
      ]
    ];

    rows.forEach((row, idx) => {
      const d = Number(row.dietCount) || 0;
      const e = Number(row.eggCount) || 0;
      const s = Number(row.selfDietCount) || 0;
      sheetData.push([
        idx + 1,
        row.wardName,
        row.staffNurseName || '—',
        d,
        e,
        s,
        d,
        s,
        d + s,
        row.dietRemarks || '—',
        row.isLocked ? 'Saved & Locked' : 'Pending'
      ]);
    });

    sheetData.push([
      '',
      'GRAND TOTAL (மொத்தம்)',
      '',
      totals.dietCount,
      totals.eggCount,
      totals.selfDietCount,
      totals.totalDiet,
      totals.totalSelfDiet,
      totals.totalPatient,
      '',
      ''
    ]);

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 24 },
      { wch: 26 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
      { wch: 28 },
      { wch: 16 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ward_Diet_Book');
    XLSX.writeFile(wb, `Ward_Diet_Book_${targetDate}.xlsx`);
  };

  // ============================================================================
  // REPORT VIEWER EXPORTS: 2. DOWNLOAD PDF (A4 PORTRAIT)
  // ============================================================================
  const handleDownloadPdfPortrait = async () => {
    if (!printReportRef.current) return;
    setIsExportingPdf(true);
    try {
      const element = printReportRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const usableWidth = pageWidth - margin * 2;
      const imgHeight = (canvas.height * usableWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = margin;

      pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;

      while (heightLeft > 5) {
        position = heightLeft - imgHeight + margin;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
        heightLeft -= pageHeight - margin * 2;
      }

      pdf.save(`Ward_Diet_Book_${reportFilterDate}.pdf`);
    } catch (err) {
      console.error('Error generating A4 Portrait PDF:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // ============================================================================
  // REPORT VIEWER EXPORTS: 3. PRINT A4 SHEET PORTRAIT
  // ============================================================================
  const handlePrintA4Portrait = () => {
    window.print();
  };

  const handleBackNavigation = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/departments');
    }
  };

  const calculatedTotalPatient =
    Math.max(0, parseInt(formDietCount, 10) || 0) + Math.max(0, parseInt(formSelfDietCount, 10) || 0);

  // Reusable DD/MM/YYYY Date Picker Box (Used in both Computer Mode & Mobile Mode)
  const renderDdMmYyyyDateBox = (maxWidthVal = '215px') => (
    <div
      style={{
        position: 'relative',
        flex: 1,
        maxWidth: maxWidthVal,
        display: 'flex',
        alignItems: 'center',
        borderRadius: '8px',
        border: '2px solid #dc2626',
        backgroundColor: '#ffffff',
        overflow: 'hidden',
        boxSizing: 'border-box'
      }}
    >
      <input
        ref={ref1Date}
        type="text"
        value={dateInputText}
        placeholder="DD/MM/YYYY"
        onKeyDown={(e) => handleEnterKeyMove(e, 1)}
        onBlur={handleDateTextBlur}
        onChange={(e) => {
          const val = e.target.value;
          setDateInputText(val);
          const iso = parseSlashToIso(val);
          if (iso) {
            setSelectedDate(iso);
            localStorage.setItem('gh_diet_selected_date', iso);
          }
        }}
        style={{
          width: '100%',
          border: 'none',
          outline: 'none',
          padding: '0.48rem 0.65rem',
          fontSize: '0.98rem',
          fontWeight: 900,
          color: '#0f172a',
          backgroundColor: 'transparent',
          boxSizing: 'border-box'
        }}
      />
      <button
        type="button"
        onClick={openNativeCalendarPicker}
        title="Select Diet Date (DD/MM/YYYY)"
        style={{
          background: 'transparent',
          border: 'none',
          padding: '0.35rem 0.55rem',
          cursor: 'pointer',
          fontSize: '1.05rem',
          lineHeight: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        📅
      </button>
      <input
        ref={hiddenNativeDateRef}
        type="date"
        value={selectedDate}
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.value) {
            setSelectedDate(e.target.value);
            setDateInputText(formatIsoToSlash(e.target.value));
            localStorage.setItem('gh_diet_selected_date', e.target.value);
          }
        }}
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none'
        }}
      />
    </div>
  );

  // Reusable Modern Android Accordion Header Bar (Steps 1 to 5)
  const renderAndroidAccordionHeader = (stepNum, iconEmoji, titleText, summaryText = '') => {
    const isOpen = !!openAccordionSteps[stepNum];
    const isStep5Style = stepNum === 5 && isOpen;
    return (
      <button
        type="button"
        onClick={() => toggleAccordionStep(stepNum)}
        style={{
          width: '100%',
          background: isStep5Style
            ? 'linear-gradient(90deg, #0b3b8c 0%, #1559b8 60%, #0b3b8c 100%)'
            : isOpen
            ? 'linear-gradient(90deg, #dbeafe 0%, #c7d2fe 100%)'
            : 'linear-gradient(90deg, #d8e8fa 0%, #cbe0f8 100%)',
          color: isStep5Style ? '#ffffff' : '#0f172a',
          padding: '0.58rem 0.85rem',
          border: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          textAlign: 'left',
          boxSizing: 'border-box'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
          <span
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              backgroundColor: isStep5Style ? '#ffffff' : '#0b4bb8',
              color: isStep5Style ? '#0b3b8c' : '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '0.92rem',
              flexShrink: 0,
              boxShadow: '0 2px 4px rgba(11, 59, 140, 0.22)'
            }}
          >
            {stepNum}
          </span>
          <span style={{ fontSize: '1.18rem', lineHeight: 1, flexShrink: 0 }}>{iconEmoji}</span>
          <span
            style={{
              fontWeight: 900,
              fontSize: '0.96rem',
              color: isStep5Style ? '#ffffff' : '#0f172a',
              letterSpacing: '0.01em'
            }}
          >
            {titleText}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          {!isOpen && summaryText && (
            <span
              style={{
                backgroundColor: 'rgba(255,255,255,0.85)',
                color: '#0b3b8c',
                borderRadius: '999px',
                padding: '0.12rem 0.55rem',
                fontSize: '0.74rem',
                fontWeight: 900,
                border: '1px solid #93c5fd',
                maxWidth: '130px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {summaryText}
            </span>
          )}
          <span
            style={{
              fontWeight: 900,
              fontSize: '1.05rem',
              color: isStep5Style ? '#ffffff' : '#0f172a',
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.18s ease',
              display: 'inline-block',
              lineHeight: 1
            }}
          >
            ⌄
          </span>
        </div>
      </button>
    );
  };

  // Reusable Photo Upload Content (Used in both Computer Mode & Mobile Slide 5/5)
  const renderPhotoUploadSectionContent = () => (
    <div className="wdb-photo-grid">
      {/* Left Dashed Upload Box (10) */}
      <div
        style={{
          border: '2px dashed #3b82f6',
          borderRadius: '12px',
          backgroundColor: '#ffffff',
          padding: '0.9rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: '0.45rem'
        }}
      >
        <div style={{ fontSize: '2.1rem', color: '#1d4ed8', lineHeight: 1 }}>☁️⬆️</div>

        <button
          ref={ref10PhotoBtn}
          type="button"
          disabled={isCurrentWardLocked}
          onKeyDown={(e) => handleEnterKeyMove(e, 10)}
          onClick={() => !isCurrentWardLocked && fileInputRef.current && fileInputRef.current.click()}
          style={{
            background: 'linear-gradient(180deg, #1d4ed8 0%, #0b3b8c 100%)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '10px',
            padding: isMobileMode ? '0.6rem 1.25rem' : '0.55rem 1.25rem',
            fontWeight: 900,
            fontSize: '0.94rem',
            lineHeight: 1.25,
            cursor: isCurrentWardLocked ? 'not-allowed' : 'pointer',
            boxShadow: '0 3px 8px rgba(29, 78, 216, 0.28)'
          }}
        >
          {isMobileMode ? (
            <>
              Choose Photo /
              <br />
              புகைப்படம் தேர்வு
            </>
          ) : (
            'Choose Photo / Photo எடுக்கவும்'
          )}
        </button>

        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155', marginTop: '2px' }}>
          {isMobileMode ? '(JPG, JPEG, PNG, WEBP Only)' : '(JPG, JPEG, PNG, WEBP – Image Only)'}
          <br />
          No File Size Restriction
        </div>

        {formPhoto && formPhoto.dataUrl && (
          <div
            style={{
              marginTop: '0.4rem',
              width: '100%',
              backgroundColor: '#f0fdf4',
              border: '1.5px solid #22c55e',
              borderRadius: '8px',
              padding: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textAlign: 'left' }}>
              <img
                src={formPhoto.dataUrl}
                alt="Stamped Diet Book"
                style={{
                  width: '48px',
                  height: '42px',
                  objectFit: 'cover',
                  borderRadius: '6px',
                  border: '1px solid #16a34a'
                }}
              />
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#14532d' }}>
                  ✅ Stamped Photo Ready
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#b91c1c' }}>
                  ⏳ Auto-delete: {formatRemainingRetention(formPhoto.expiresAtMs, nowTickMs)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <button
                type="button"
                onClick={() =>
                  setPhotoPreviewModal({
                    wardName: selectedWard,
                    photo: formPhoto,
                    dietDateSlash: formatIsoToSlash(selectedDate)
                  })
                }
                style={{
                  backgroundColor: '#15803d',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '0.3rem 0.6rem',
                  fontWeight: 800,
                  fontSize: '0.75rem',
                  cursor: 'pointer'
                }}
              >
                👁️ View
              </button>
            </div>
          </div>
        )}

        {!formPhoto && currentWardRecord?.photoDeletedPermanently && (
          <div
            style={{
              marginTop: '0.35rem',
              fontSize: '0.76rem',
              fontWeight: 900,
              color: '#dc2626',
              backgroundColor: '#fee2e2',
              padding: '0.35rem 0.65rem',
              borderRadius: '6px'
            }}
          >
            🗑️ Photo permanently auto-deleted after 39 Hours 59 Minutes retention period.
          </div>
        )}
      </div>

      {/* Right Yellow Rules Box */}
      <div
        style={{
          backgroundColor: '#fef9c3',
          border: '1.5px solid #fde047',
          borderRadius: '12px',
          padding: '0.85rem 1rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: '0.45rem',
          fontSize: '0.86rem',
          fontWeight: 800,
          color: '#0f172a'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: '#16a34a' }}>✔</span>
          <span>One photo per ward per Diet Date.</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: '#16a34a' }}>✔</span>
          <span>Image files only (JPG, JPEG, PNG, WEBP).</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: '#16a34a' }}>✔</span>
          <span>File size: No restriction.</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: '#16a34a' }}>✔</span>
          <span>New photo will replace the previous photo.</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <span style={{ color: '#16a34a' }}>✔</span>
          <span>
            Photo will be permanently auto-deleted after{' '}
            <strong style={{ color: '#dc2626' }}>39 Hours 59 Minutes</strong> from the upload time.
          </span>
        </div>
      </div>
    </div>
  );

  // Reusable Bottom Action Bar (Computer Mode)
  const renderBottomActionBar = () => (
    <div
      style={{
        marginTop: '0.85rem',
        paddingTop: '0.75rem',
        borderTop: '2px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffe4e6',
          border: '1.5px solid #fda4af',
          borderRadius: '8px',
          padding: '0.45rem 0.9rem',
          color: '#be123c',
          fontWeight: 900,
          fontSize: '0.88rem'
        }}
      >
        * All fields are mandatory, except Staff Nurse Name.
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
        {/* 11: Save & Lock */}
        <button
          ref={ref11SaveBtn}
          type="button"
          disabled={isCurrentWardLocked}
          onKeyDown={(e) => handleEnterKeyMove(e, 11)}
          onClick={handleSaveAndLock}
          style={{
            background: isCurrentWardLocked
              ? 'linear-gradient(180deg, #475569 0%, #334155 100%)'
              : 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
            color: '#ffffff',
            border: '2px solid #14532d',
            borderRadius: '10px',
            padding: '0.55rem 1.4rem',
            fontWeight: 900,
            fontSize: '0.96rem',
            cursor: isCurrentWardLocked ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            boxShadow: '0 4px 10px rgba(21, 128, 61, 0.3)'
          }}
        >
          <span>💾</span>
          <span>{isCurrentWardLocked ? 'Saved & Locked 🔒' : 'Save & Lock'}</span>
        </button>

        {/* 12: Clear */}
        <button
          ref={ref12ClearBtn}
          type="button"
          disabled={isCurrentWardLocked}
          onKeyDown={(e) => handleEnterKeyMove(e, 12)}
          onClick={handleClearForm}
          style={{
            backgroundColor: '#f8fafc',
            color: '#0f172a',
            border: '2px solid #64748b',
            borderRadius: '10px',
            padding: '0.55rem 1.2rem',
            fontWeight: 900,
            fontSize: '0.95rem',
            cursor: isCurrentWardLocked ? 'not-allowed' : 'pointer',
            opacity: isCurrentWardLocked ? 0.5 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
        >
          <span>↻</span>
          <span>Clear</span>
        </button>

        {/* <- Back */}
        <button
          type="button"
          onClick={handleBackNavigation}
          style={{
            backgroundColor: '#f8fafc',
            color: '#0f172a',
            border: '2px solid #64748b',
            borderRadius: '10px',
            padding: '0.55rem 1.2rem',
            fontWeight: 900,
            fontSize: '0.95rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
        >
          <span>←</span>
          <span>Back</span>
        </button>
      </div>
    </div>
  );

  // Modern Android App Bottom Bar (Full-width Pink Notice + Large Touch Buttons)
  const renderAndroidMobileBottomBar = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
      {/* Pink Mandatory Banner */}
      <div
        style={{
          width: '100%',
          backgroundColor: '#ffe4e6',
          border: '1.5px solid #fda4af',
          borderRadius: '10px',
          padding: '0.52rem 0.75rem',
          color: '#be123c',
          fontWeight: 900,
          fontSize: '0.88rem',
          textAlign: 'center',
          boxSizing: 'border-box'
        }}
      >
        <span style={{ fontSize: '1rem', marginRight: '0.3rem' }}>✳</span>
        All fields are mandatory, except Staff Nurse Name.
      </div>

      {/* Large Touch Action Buttons Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.55fr 1fr 1fr',
          gap: '0.55rem',
          alignItems: 'stretch'
        }}
      >
        {/* 11: Save & Lock */}
        <button
          ref={ref11SaveBtn}
          type="button"
          disabled={isCurrentWardLocked}
          onKeyDown={(e) => handleEnterKeyMove(e, 11)}
          onClick={handleSaveAndLock}
          style={{
            background: isCurrentWardLocked
              ? 'linear-gradient(180deg, #475569 0%, #334155 100%)'
              : 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
            color: '#ffffff',
            border: '2px solid #14532d',
            borderRadius: '12px',
            padding: '0.72rem 0.75rem',
            fontWeight: 900,
            fontSize: '1.02rem',
            cursor: isCurrentWardLocked ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            boxShadow: '0 4px 12px rgba(21, 128, 61, 0.32)'
          }}
        >
          <span>💾</span>
          <span>{isCurrentWardLocked ? 'Locked 🔒' : 'Save & Lock'}</span>
        </button>

        {/* 12: Clear */}
        <button
          ref={ref12ClearBtn}
          type="button"
          disabled={isCurrentWardLocked}
          onKeyDown={(e) => handleEnterKeyMove(e, 12)}
          onClick={handleClearForm}
          style={{
            backgroundColor: '#f8fafc',
            color: '#0f172a',
            border: '2px solid #475569',
            borderRadius: '12px',
            padding: '0.72rem 0.6rem',
            fontWeight: 900,
            fontSize: '0.98rem',
            cursor: isCurrentWardLocked ? 'not-allowed' : 'pointer',
            opacity: isCurrentWardLocked ? 0.5 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem'
          }}
        >
          <span>↻</span>
          <span>Clear</span>
        </button>

        {/* <- Back */}
        <button
          type="button"
          onClick={handleBackNavigation}
          style={{
            backgroundColor: '#f8fafc',
            color: '#0f172a',
            border: '2px solid #475569',
            borderRadius: '12px',
            padding: '0.72rem 0.6rem',
            fontWeight: 900,
            fontSize: '0.98rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem'
          }}
        >
          <span>←</span>
          <span>Back</span>
        </button>
      </div>
    </div>
  );

  const MOBILE_PROGRESS_STEPS = [
    { num: 1, label: 'Diet Date' },
    { num: 2, label: 'Ward & Nurse' },
    { num: 3, label: 'Diet Counts' },
    { num: 4, label: 'Remarks' },
    { num: 5, label: 'Photo' }
  ];

  return (
    <div
      className="ward-diet-book-root"
      style={{
        width: '100vw',
        minHeight: '100dvh',
        backgroundColor: isMobileMode ? '#09347a' : '#e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        padding: isMobileMode ? '0' : '0.75rem',
        boxSizing: 'border-box',
        overflowX: 'hidden'
      }}
    >
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body * {
            visibility: hidden !important;
          }
          .ward-diet-printable-a4,
          .ward-diet-printable-a4 * {
            visibility: visible !important;
          }
          .ward-diet-printable-a4 {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }

        .wdb-form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem 1.25rem;
        }
        .wdb-photo-grid {
          display: grid;
          grid-template-columns: 1fr 1.2fr;
          gap: 0.85rem;
          align-items: stretch;
        }
        @media (max-width: 520px) {
          .wdb-form-grid {
            grid-template-columns: 1fr;
          }
          .wdb-photo-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Hidden File Input — Strictly Image Files Only (JPG, JPEG, PNG, WEBP), Single File Only */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handlePhotoUploadFile}
        style={{ display: 'none' }}
      />

      {/* Staff Nurse Datalist for optional autocomplete */}
      <datalist id="gh-staff-nurse-list">
        {staffNurseList.map((nurse) => (
          <option key={nurse} value={nurse} />
        ))}
      </datalist>

      {/* =====================================================================
          MAIN CARD CONTAINER
          • Computer Mode (> 860px): Unchanged 2-column UI with DD/MM/YYYY Date Format
          • Mobile Mode (<= 860px): Modern Android App Style Full-Screen UI
      ===================================================================== */}
      <div
        className="no-print"
        style={{
          width: '100%',
          maxWidth: isMobileMode ? '560px' : '1060px',
          minHeight: isMobileMode ? '100dvh' : 'auto',
          backgroundColor: isMobileMode ? '#0b439c' : '#ffffff',
          borderRadius: isMobileMode ? '0' : '18px',
          border: isMobileMode ? 'none' : '3px solid #0b3b8c',
          boxShadow: '0 14px 36px rgba(11, 59, 140, 0.18)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* TOP HEADER BAR: MODERN ANDROID APP BAR IN MOBILE MODE, EXISTING HEADER IN COMPUTER MODE */}
        {isMobileMode ? (
          <div
            style={{
              background: 'linear-gradient(90deg, #072f73 0%, #0d47a1 55%, #072f73 100%)',
              color: '#ffffff',
              padding: '0.65rem 0.75rem 0.75rem 0.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              position: 'relative'
            }}
          >
            {/* Left: TN Logo + Government Hospital Virudhachalam Cuddalore District */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
              <img
                src="/new_logo.jpg"
                alt="TN Emblem"
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  border: '2px solid #fde047',
                  backgroundColor: '#ffffff',
                  objectFit: 'cover',
                  flexShrink: 0
                }}
              />
              <div style={{ lineHeight: 1.18, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#ffffff' }}>
                  Government Hospital
                </div>
                <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#ffffff' }}>
                  Virudhachalam
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#e0f2fe' }}>
                  Cuddalore District
                </div>
              </div>
            </div>

            {/* Vertical Divider */}
            <div
              style={{
                width: '1.5px',
                height: '42px',
                backgroundColor: 'rgba(255,255,255,0.45)',
                flexShrink: 0
              }}
            />

            {/* Right: Hospital Diet Module + 3-dots Menu */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    backgroundColor: '#ffffff',
                    color: '#0b3b8c',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.05rem',
                    fontWeight: 900,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
                  }}
                >
                  🍴
                </span>
                <div style={{ lineHeight: 1.15 }}>
                  <div style={{ fontWeight: 900, fontSize: '0.9rem', color: '#ffffff' }}>Hospital</div>
                  <div style={{ fontWeight: 900, fontSize: '0.9rem', color: '#ffffff' }}>Diet Module</div>
                </div>
              </div>

              {/* 3-Dots Android Overflow Menu Button */}
              <button
                type="button"
                onClick={() => setShowMobileOverflowMenu((v) => !v)}
                title="Options (View Report / Mode / Expand All)"
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.35)',
                  color: '#ffffff',
                  width: '32px',
                  height: '36px',
                  borderRadius: '8px',
                  fontSize: '1.25rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0
                }}
              >
                ⋮
              </button>
            </div>

            {/* Android Overflow Menu Dropdown */}
            {showMobileOverflowMenu && (
              <div
                style={{
                  position: 'absolute',
                  top: '62px',
                  right: '10px',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  borderRadius: '12px',
                  border: '2px solid #0b3b8c',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.32)',
                  zIndex: 100,
                  minWidth: '220px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    setReportFilterDate(selectedDate);
                    setShowReportViewer(true);
                  }}
                  style={{
                    padding: '0.7rem 0.95rem',
                    border: 'none',
                    borderBottom: '1px solid #e2e8f0',
                    backgroundColor: '#fef9c3',
                    color: '#0f172a',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  📊 View Report (Report Viewer)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    setOpenAccordionSteps({ 1: true, 2: true, 3: true, 4: true, 5: true });
                  }}
                  style={{
                    padding: '0.65rem 0.95rem',
                    border: 'none',
                    borderBottom: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontWeight: 800,
                    fontSize: '0.86rem',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  📂 Expand All Steps (1–5)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    setOpenAccordionSteps({ 1: true, 2: false, 3: false, 4: false, 5: true });
                  }}
                  style={{
                    padding: '0.65rem 0.95rem',
                    border: 'none',
                    borderBottom: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontWeight: 800,
                    fontSize: '0.86rem',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  📁 Compact Accordion View
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    setIsMobileMode(false);
                  }}
                  style={{
                    padding: '0.65rem 0.95rem',
                    border: 'none',
                    backgroundColor: '#f1f5f9',
                    color: '#0b3b8c',
                    fontWeight: 900,
                    fontSize: '0.86rem',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  💻 Switch to Computer Mode
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            style={{
              background: 'linear-gradient(90deg, #092c6e 0%, #0f439c 50%, #092c6e 100%)',
              color: '#ffffff',
              padding: '0.7rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem',
              borderBottom: '2px solid #93c5fd'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, justifyContent: 'center' }}>
              <img
                src="/new_logo.jpg"
                alt="TN Emblem"
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  border: '2px solid #fde047',
                  backgroundColor: '#ffffff',
                  objectFit: 'cover',
                  flexShrink: 0
                }}
              />
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    fontWeight: 900,
                    fontSize: 'clamp(0.95rem, 2.2vw, 1.45rem)',
                    letterSpacing: '0.03em',
                    lineHeight: 1.15
                  }}
                >
                  GOVERNMENT HOSPITAL, VIRUDHACHALAM
                </div>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 'clamp(0.8rem, 1.6vw, 1.05rem)',
                    color: '#e0f2fe',
                    letterSpacing: '0.05em',
                    marginTop: '2px'
                  }}
                >
                  CUDDALORE DISTRICT
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setIsMobileMode(true)}
                title="Switch to Android Mobile App UI (1/5–5/5)"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  color: '#ffffff',
                  border: '1.5px solid #93c5fd',
                  borderRadius: '999px',
                  padding: '0.36rem 0.75rem',
                  fontWeight: 900,
                  fontSize: '0.78rem',
                  cursor: 'pointer'
                }}
              >
                📱 Android Mobile UI
              </button>

              <button
                type="button"
                onClick={() => {
                  setReportFilterDate(selectedDate);
                  setShowReportViewer(true);
                }}
                style={{
                  backgroundColor: '#fde047',
                  color: '#0f172a',
                  border: '2px solid #ffffff',
                  borderRadius: '999px',
                  padding: '0.38rem 0.9rem',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
                }}
              >
                <span>📊</span>
                <span>View Report</span>
              </button>

              <div
                style={{
                  backgroundColor: '#ffffff',
                  color: '#0b2b66',
                  borderRadius: '999px',
                  padding: '0.38rem 0.85rem',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                }}
              >
                <span
                  style={{
                    backgroundColor: '#0b3b8c',
                    color: '#ffffff',
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.74rem'
                  }}
                >
                  🍴
                </span>
                <span>Hospital Diet Module</span>
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            MODE 1: MODERN ANDROID MOBILE APP UI
            - Rounded White Sheet container
            - Bilingual Title Card (Ward Diet Book + வார்டு டயட் பதிவு)
            - Step-by-step Progress Indicator (1/5 to 5/5)
            - Accordion Layout (1 to 5)
            - Large Touch Buttons (Save & Lock, Clear, Back)
        ===================================================================== */}
        {isMobileMode ? (
          <div
            style={{
              flex: 1,
              backgroundColor: '#f8fafc',
              borderTopLeftRadius: '20px',
              borderTopRightRadius: '20px',
              padding: '0.7rem 0.7rem 1rem 0.7rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              boxShadow: '0 -4px 18px rgba(0,0,0,0.15)'
            }}
          >
            {/* Bilingual Title Banner */}
            <div
              style={{
                background: 'linear-gradient(180deg, #dbeafe 0%, #c7d9f8 100%)',
                border: '1.5px solid #93c5fd',
                borderRadius: '14px',
                padding: '0.55rem 0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem'
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: '#0f172a',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.35rem',
                  flexShrink: 0
                }}
              >
                📋
              </div>
              <div style={{ flex: 1, textAlign: 'center', lineHeight: 1.25 }}>
                <div style={{ fontWeight: 900, fontSize: '1.05rem', color: '#0f172a' }}>
                  Ward Diet Book <span style={{ color: '#b91c1c' }}>(By Ward Staff Nurse)</span>
                </div>
                <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#0f172a', marginTop: '2px' }}>
                  வார்டு டயட் பதிவு (வார்டு செவிலியர் மூலம்)
                </div>
              </div>
            </div>

            {/* Quick Bar: View Report & Dual Mode Tick Box Selector */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                onClick={() => {
                  setReportFilterDate(selectedDate);
                  setShowReportViewer(true);
                }}
                style={{
                  backgroundColor: '#fde047',
                  color: '#0f172a',
                  border: '1.5px solid #ca8a04',
                  borderRadius: '999px',
                  padding: '0.28rem 0.75rem',
                  fontWeight: 900,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}
              >
                <span>📊</span>
                <span>View Report</span>
              </button>

              {/* Dual Mode Tick Box Selector: [☑ 📱 Mobile Mode (1/5)] | [☑ 🖥️ Computer Mode – (1/1)] */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'stretch',
                  border: '1.5px solid #60a5fa',
                  borderRadius: '10px',
                  backgroundColor: '#ffffff',
                  overflow: 'hidden'
                }}
              >
                <label
                  onClick={() => setIsMobileMode(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    padding: '0.28rem 0.55rem',
                    borderRight: '1.5px solid #93c5fd',
                    backgroundColor: isMobileMode ? '#dbeafe' : '#ffffff',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isMobileMode}
                    onChange={() => setIsMobileMode(true)}
                    style={{ width: '16px', height: '16px', accentColor: '#1d4ed8', cursor: 'pointer', margin: 0 }}
                  />
                  <span style={{ fontSize: '0.74rem', fontWeight: 900, color: '#1d4ed8', whiteSpace: 'nowrap' }}>
                    📱 Mobile Mode ({activeMobileStep}/5)
                  </span>
                </label>

                <label
                  onClick={() => setIsMobileMode(false)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    padding: '0.28rem 0.55rem',
                    backgroundColor: !isMobileMode ? '#f3e8ff' : '#ffffff',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={!isMobileMode}
                    onChange={() => setIsMobileMode(false)}
                    style={{ width: '16px', height: '16px', accentColor: '#7e22ce', cursor: 'pointer', margin: 0 }}
                  />
                  <span style={{ fontSize: '0.74rem', fontWeight: 900, color: '#6b21a8', whiteSpace: 'nowrap' }}>
                    🖥️ Computer Mode – (1/1)
                  </span>
                </label>
              </div>
            </div>

            {/* Step-by-Step Progress Indicator (1/5 முதல் 5/5) */}
            <div
              style={{
                position: 'relative',
                padding: '0.25rem 0.25rem 0.15rem 0.25rem',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between'
              }}
            >
              {/* Connecting horizontal line behind circles */}
              <div
                style={{
                  position: 'absolute',
                  top: '18px',
                  left: '10%',
                  right: '10%',
                  height: '2px',
                  backgroundColor: '#64748b',
                  zIndex: 0
                }}
              />

              {MOBILE_PROGRESS_STEPS.map((st) => {
                const isSelected = activeMobileStep === st.num;
                const isExpanded = !!openAccordionSteps[st.num];
                return (
                  <button
                    key={st.num}
                    type="button"
                    onClick={() => toggleAccordionStep(st.num)}
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.22rem',
                      cursor: 'pointer',
                      width: '20%'
                    }}
                  >
                    <span
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        backgroundColor: isSelected || st.num === 1 ? '#0b57d0' : isExpanded ? '#dbeafe' : '#ffffff',
                        color: isSelected || st.num === 1 ? '#ffffff' : '#0f172a',
                        border: isSelected || st.num === 1 ? '2px solid #0b57d0' : '2px solid #334155',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900,
                        fontSize: '0.9rem',
                        boxShadow: '0 2px 5px rgba(15, 23, 42, 0.12)'
                      }}
                    >
                      {st.num}
                    </span>
                    <span
                      style={{
                        fontSize: '0.73rem',
                        fontWeight: 900,
                        color: isSelected || st.num === 1 ? '#0b57d0' : '#0f172a',
                        textAlign: 'center',
                        lineHeight: 1.1
                      }}
                    >
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* STATUS / ERROR / LOCKED BANNERS IN MOBILE MODE */}
            {statusBanner && (
              <div
                style={{
                  backgroundColor: '#dcfce7',
                  border: '2px solid #22c55e',
                  borderRadius: '10px',
                  color: '#14532d',
                  padding: '0.5rem 0.75rem',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  textAlign: 'center'
                }}
              >
                {statusBanner}
              </div>
            )}

            {errorBanner && (
              <div
                style={{
                  backgroundColor: '#fee2e2',
                  border: '2px solid #ef4444',
                  borderRadius: '10px',
                  color: '#991b1b',
                  padding: '0.5rem 0.75rem',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  textAlign: 'center'
                }}
              >
                {errorBanner}
              </div>
            )}

            {isCurrentWardLocked && (
              <div
                style={{
                  backgroundColor: '#1e293b',
                  border: '2px solid #f59e0b',
                  borderRadius: '10px',
                  color: '#fde047',
                  padding: '0.5rem 0.75rem',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  textAlign: 'center'
                }}
              >
                🔒 SAVED &amp; LOCKED ({selectedWard} – {formatIsoToSlash(selectedDate)}) — Non-editable.
              </div>
            )}

            {/* ACCORDION 1: Diet Date / உணவு தேதி */}
            <div
              style={{
                border: '1.5px solid #bfd7f6',
                borderRadius: '12px',
                backgroundColor: '#e8f1fc',
                overflow: 'hidden'
              }}
            >
              <div style={{ padding: '0.6rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      backgroundColor: '#0b4bb8',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      fontSize: '0.92rem',
                      flexShrink: 0
                    }}
                  >
                    1
                  </span>
                  <span style={{ fontSize: '1.15rem' }}>📅</span>
                  <span style={{ fontWeight: 900, fontSize: '0.95rem', color: '#0f172a' }}>
                    Diet Date / உணவு தேதி <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </div>

                <div style={{ paddingLeft: '2.2rem' }}>{renderDdMmYyyyDateBox('100%')}</div>
              </div>
            </div>

            {/* ACCORDION 2: Ward & Staff Nurse Details */}
            <div
              style={{
                border: '1.5px solid #bfd7f6',
                borderRadius: '12px',
                backgroundColor: '#f8fafc',
                overflow: 'hidden'
              }}
            >
              {renderAndroidAccordionHeader(
                2,
                '🏥',
                'Ward & Staff Nurse Details',
                `${selectedWard}${currentWardRecord?.isLocked ? ' 🔒' : ''}`
              )}

              {openAccordionSteps[2] && (
                <div
                  style={{
                    padding: '0.65rem 0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem',
                    borderTop: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff'
                  }}
                >
                  {/* Ward Name */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      paddingBottom: '0.45rem',
                      borderBottom: '1px solid #e2e8f0'
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        color: '#0f172a',
                        lineHeight: 1.25
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>🏥</span>
                      <span>
                        Ward Name /
                        <br />
                        வார்டு பெயர் <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>

                    <select
                      ref={ref3Ward}
                      value={selectedWard}
                      onKeyDown={(e) => handleEnterKeyMove(e, 3)}
                      onChange={(e) => {
                        if (e.target.value === '__ADD_NEW_WARD__') {
                          setShowAddWardModal(true);
                        } else {
                          setSelectedWard(e.target.value);
                        }
                      }}
                      style={{
                        flex: 1,
                        maxWidth: '230px',
                        padding: '0.5rem 0.65rem',
                        fontSize: '0.95rem',
                        fontWeight: 900,
                        borderRadius: '8px',
                        border: '2px solid #dc2626',
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    >
                      {wardList.map((w) => {
                        const rowLock = currentWardRows.find((r) => r.wardName === w)?.isLocked;
                        return (
                          <option key={w} value={w}>
                            {w} {rowLock ? '🔒' : ''}
                          </option>
                        );
                      })}
                      <option value="__ADD_NEW_WARD__">+ Others (பிற வார்டு சேர்க்க)</option>
                    </select>
                  </div>

                  {/* Staff Nurse Name (Optional) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      opacity: isCurrentWardLocked ? 0.48 : 1,
                      pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        color: '#0f172a',
                        lineHeight: 1.25
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>👩‍⚕️</span>
                      <span>
                        Staff Nurse Name /
                        <br />
                        செவிலியர் பெயர்
                      </span>
                    </label>

                    <input
                      ref={ref2Nurse}
                      type="text"
                      list="gh-staff-nurse-list"
                      disabled={isCurrentWardLocked}
                      value={formStaffNurseName}
                      placeholder="(Optional)"
                      onKeyDown={(e) => handleEnterKeyMove(e, 2)}
                      onChange={(e) => setFormStaffNurseName(e.target.value)}
                      style={{
                        flex: 1,
                        maxWidth: '230px',
                        padding: '0.5rem 0.65rem',
                        fontSize: '0.94rem',
                        fontWeight: 800,
                        borderRadius: '8px',
                        border: '1.5px solid #94a3b8',
                        backgroundColor: isCurrentWardLocked ? '#e2e8f0' : '#ffffff',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ACCORDION 3: Diet Counts */}
            <div
              style={{
                border: '1.5px solid #bfd7f6',
                borderRadius: '12px',
                backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                overflow: 'hidden',
                opacity: isCurrentWardLocked ? 0.52 : 1
              }}
            >
              {renderAndroidAccordionHeader(
                3,
                '🍴',
                'Diet Counts',
                formDietCount !== '' ? `Diet: ${formDietCount} | Tot: ${calculatedTotalPatient}` : ''
              )}

              {openAccordionSteps[3] && (
                <div
                  style={{
                    padding: '0.6rem 0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    borderTop: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                  }}
                >
                  {/* Diet Count */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      paddingBottom: '0.4rem',
                      borderBottom: '1px solid #e2e8f0'
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        color: '#0f172a',
                        lineHeight: 1.25
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>🍴</span>
                      <span>
                        Diet Count /
                        <br />
                        உணவு எண்ணிக்கை <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>

                    <input
                      ref={ref5Diet}
                      type="number"
                      min="0"
                      disabled={isCurrentWardLocked}
                      value={formDietCount}
                      placeholder="0"
                      onKeyDown={(e) => handleEnterKeyMove(e, 5)}
                      onChange={(e) =>
                        setFormDietCount(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0))
                      }
                      style={{
                        flex: 1,
                        maxWidth: '230px',
                        padding: '0.48rem 0.65rem',
                        fontSize: '1.02rem',
                        fontWeight: 900,
                        borderRadius: '8px',
                        border: '2px solid #dc2626',
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Egg Count */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      paddingBottom: '0.4rem',
                      borderBottom: '1px solid #e2e8f0'
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        color: '#0f172a',
                        lineHeight: 1.25
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>🥚</span>
                      <span>
                        Egg Count /
                        <br />
                        முட்டை எண்ணிக்கை <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>

                    <input
                      ref={ref6Egg}
                      type="number"
                      min="0"
                      disabled={isCurrentWardLocked}
                      value={formEggCount}
                      onKeyDown={(e) => handleEnterKeyMove(e, 6)}
                      onChange={(e) =>
                        setFormEggCount(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0))
                      }
                      style={{
                        flex: 1,
                        maxWidth: '230px',
                        padding: '0.48rem 0.65rem',
                        fontSize: '1.02rem',
                        fontWeight: 900,
                        borderRadius: '8px',
                        border: '2px solid #dc2626',
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Self Diet */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      paddingBottom: '0.4rem',
                      borderBottom: '1px solid #e2e8f0'
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        color: '#0f172a',
                        lineHeight: 1.25
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>🥣</span>
                      <span>
                        Self Diet /
                        <br />
                        சுய உணவு <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>

                    <input
                      ref={ref7Self}
                      type="number"
                      min="0"
                      disabled={isCurrentWardLocked}
                      value={formSelfDietCount}
                      onKeyDown={(e) => handleEnterKeyMove(e, 7)}
                      onChange={(e) =>
                        setFormSelfDietCount(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0))
                      }
                      style={{
                        flex: 1,
                        maxWidth: '230px',
                        padding: '0.48rem 0.65rem',
                        fontSize: '1.02rem',
                        fontWeight: 900,
                        borderRadius: '8px',
                        border: '2px solid #dc2626',
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Total Patient */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem'
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontWeight: 900,
                        fontSize: '0.88rem',
                        color: '#0f172a',
                        lineHeight: 1.25
                      }}
                    >
                      <span style={{ fontSize: '1.15rem' }}>👥</span>
                      <span>
                        Total Patient /
                        <br />
                        மொத்த நோயாளிகள் <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>

                    <input
                      ref={ref8TotalPatient}
                      type="text"
                      readOnly
                      value={calculatedTotalPatient}
                      onKeyDown={(e) => handleEnterKeyMove(e, 8)}
                      style={{
                        flex: 1,
                        maxWidth: '230px',
                        padding: '0.48rem 0.65rem',
                        fontSize: '1.05rem',
                        fontWeight: 900,
                        borderRadius: '8px',
                        border: '2px solid #60a5fa',
                        backgroundColor: '#dbeafe',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ACCORDION 4: Diet Remarks */}
            <div
              style={{
                border: '1.5px solid #bfd7f6',
                borderRadius: '12px',
                backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                overflow: 'hidden',
                opacity: isCurrentWardLocked ? 0.52 : 1
              }}
            >
              {renderAndroidAccordionHeader(4, '📋', 'Diet Remarks', formDietRemarks || '')}

              {openAccordionSteps[4] && (
                <div
                  style={{
                    padding: '0.65rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                    borderTop: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontWeight: 900,
                      fontSize: '0.88rem',
                      color: '#0f172a',
                      lineHeight: 1.25
                    }}
                  >
                    <span style={{ fontSize: '1.15rem' }}>📋</span>
                    <span>
                      Diet Remarks /
                      <br />
                      உணவு குறிப்பு <span style={{ color: '#dc2626' }}>*</span>
                    </span>
                  </label>

                  <select
                    ref={ref9Remarks}
                    disabled={isCurrentWardLocked}
                    value={formDietRemarks}
                    onKeyDown={(e) => handleEnterKeyMove(e, 9)}
                    onChange={(e) => setFormDietRemarks(e.target.value)}
                    style={{
                      flex: 1,
                      maxWidth: '230px',
                      padding: '0.5rem 0.65rem',
                      fontSize: '0.92rem',
                      fontWeight: 800,
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">-- Select --</option>
                    {DIET_REMARKS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* ACCORDION 5: Ward Diet Book Photo */}
            <div
              style={{
                border: '1.5px solid #93c5fd',
                borderRadius: '12px',
                backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#ffffff',
                overflow: 'hidden',
                opacity: isCurrentWardLocked ? 0.52 : 1
              }}
            >
              {renderAndroidAccordionHeader(
                5,
                '📷',
                'Ward Diet Book Photo',
                formPhoto?.dataUrl ? '✅ Uploaded' : ''
              )}

              {openAccordionSteps[5] && (
                <div style={{ padding: '0.65rem 0.75rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontWeight: 900,
                      fontSize: '0.9rem',
                      color: '#0f172a',
                      marginBottom: '0.6rem'
                    }}
                  >
                    <span style={{ fontSize: '1.25rem' }}>📅</span>
                    <span>
                      Ward Diet Book Photo /
                      <br />
                      வார்டு டயட் புத்தகம் புகைப்படம் <span style={{ color: '#dc2626' }}>*</span>
                    </span>
                  </div>

                  {renderPhotoUploadSectionContent()}
                </div>
              )}
            </div>

            {/* Bottom Pink Mandatory Notice + Large Touch Buttons (Save & Lock | Clear | Back) */}
            {renderAndroidMobileBottomBar()}
          </div>
        ) : (
          /* ===================================================================
              MODE 2: COMPUTER MODE — UNCHANGED 2-COLUMN UI + DD/MM/YYYY DATE
          =================================================================== */
          <>
            {/* SUB-HEADER BANNER: WARD DIET BOOK (BY WARD STAFF NURSE) + DUAL MODE TICK BOX SELECTOR */}
            <div style={{ padding: '0.75rem 1.25rem 0.25rem 1.25rem' }}>
              <div
                style={{
                  background: 'linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%)',
                  border: '1.5px solid #93c5fd',
                  borderRadius: '10px',
                  padding: '0.48rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.65rem'
                }}
              >
                <div
                  style={{
                    fontWeight: 900,
                    fontSize: 'clamp(0.95rem, 2vw, 1.3rem)',
                    color: '#0f172a',
                    letterSpacing: '0.02em'
                  }}
                >
                  WARD DIET BOOK (BY WARD <span style={{ color: '#dc2626' }}>STAFF NURSE)</span>
                </div>

                {/* Dual Mode Tick Box Selector: [☑ 📱 Mobile Mode (1/5)] | [☑ 🖥️ Computer Mode – (1/1)] */}
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'stretch',
                    border: '1.5px solid #60a5fa',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(255, 255, 255, 0.75)',
                    overflow: 'hidden',
                    flexWrap: 'wrap'
                  }}
                >
                  <label
                    onClick={() => setIsMobileMode(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.35rem 0.65rem',
                      borderRight: '1.5px solid #93c5fd',
                      backgroundColor: isMobileMode ? 'rgba(219, 234, 254, 0.9)' : 'transparent',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isMobileMode}
                      onChange={() => setIsMobileMode(true)}
                      style={{ width: '18px', height: '18px', accentColor: '#1d4ed8', cursor: 'pointer', margin: 0 }}
                    />
                    <span
                      style={{
                        backgroundColor: '#ffffff',
                        color: '#1d4ed8',
                        border: '1px solid #93c5fd',
                        borderRadius: '7px',
                        padding: '0.25rem 0.6rem',
                        fontSize: '0.76rem',
                        fontWeight: 900,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      📱 Mobile Mode ({activeMobileStep}/5)
                    </span>
                  </label>

                  <label
                    onClick={() => setIsMobileMode(false)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.35rem 0.65rem',
                      backgroundColor: !isMobileMode ? 'rgba(243, 232, 255, 0.9)' : 'transparent',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={!isMobileMode}
                      onChange={() => setIsMobileMode(false)}
                      style={{ width: '18px', height: '18px', accentColor: '#7e22ce', cursor: 'pointer', margin: 0 }}
                    />
                    <span
                      style={{
                        backgroundColor: '#f3e8ff',
                        color: '#6b21a8',
                        border: '1.5px solid #7e22ce',
                        borderRadius: '7px',
                        padding: '0.25rem 0.6rem',
                        fontSize: '0.76rem',
                        fontWeight: 900,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      🖥️ Computer Mode – (1/1)
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* STATUS / ERROR BANNERS (COMPUTER MODE) */}
            {statusBanner && (
              <div
                style={{
                  margin: '0.5rem 1rem 0 1rem',
                  backgroundColor: '#dcfce7',
                  border: '2px solid #22c55e',
                  borderRadius: '10px',
                  color: '#14532d',
                  padding: '0.55rem 1rem',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  textAlign: 'center'
                }}
              >
                {statusBanner}
              </div>
            )}

            {errorBanner && (
              <div
                style={{
                  margin: '0.5rem 1rem 0 1rem',
                  backgroundColor: '#fee2e2',
                  border: '2px solid #ef4444',
                  borderRadius: '10px',
                  color: '#991b1b',
                  padding: '0.55rem 1rem',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  textAlign: 'center'
                }}
              >
                {errorBanner}
              </div>
            )}

            {isCurrentWardLocked && (
              <div
                style={{
                  margin: '0.55rem 1rem 0 1rem',
                  backgroundColor: '#1e293b',
                  border: '2px solid #f59e0b',
                  borderRadius: '10px',
                  color: '#fde047',
                  padding: '0.55rem 0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  fontWeight: 900,
                  fontSize: '0.85rem'
                }}
              >
                <div>
                  🔒 SAVED &amp; LOCKED ({selectedWard} – {formatIsoToSlash(selectedDate)}) — Edit, Modify, and Data Entry are strictly not permitted.
                </div>
              </div>
            )}

            <div style={{ padding: '0.75rem 1.25rem 1rem 1.25rem' }}>
            <div className="wdb-form-grid">
              {/* FIELD 1: Diet Date / உணவு தேதி * (DD/MM/YYYY) */}
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    color: '#0f172a',
                    minWidth: '175px'
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>📅</span>
                  <span>
                    Diet Date / உணவு தேதி <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                {renderDdMmYyyyDateBox('215px')}
              </div>

              {/* FIELD 3: Ward Name / வார்டு பெயர் * */}
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    color: '#0f172a',
                    minWidth: '185px'
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>🏥</span>
                  <span>
                    Ward Name / வார்டு பெயர் <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flex: 1, maxWidth: '235px' }}>
                  <select
                    ref={ref3Ward}
                    value={selectedWard}
                    onKeyDown={(e) => handleEnterKeyMove(e, 3)}
                    onChange={(e) => {
                      if (e.target.value === '__ADD_NEW_WARD__') {
                        setShowAddWardModal(true);
                      } else {
                        setSelectedWard(e.target.value);
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '0.48rem 0.65rem',
                      fontSize: '0.96rem',
                      fontWeight: 900,
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  >
                    {wardList.map((w) => {
                      const rowLock = currentWardRows.find((r) => r.wardName === w)?.isLocked;
                      return (
                        <option key={w} value={w}>
                          {w} {rowLock ? '🔒' : ''}
                        </option>
                      );
                    })}
                    <option value="__ADD_NEW_WARD__">+ Others (பிற வார்டு சேர்க்க)</option>
                  </select>
                </div>
              </div>

              {/* FIELD 2: Staff Nurse Name / செவிலியர் பெயர் (Optional) */}
              <div
                style={{
                  backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  opacity: isCurrentWardLocked ? 0.48 : 1,
                  pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    minWidth: '175px',
                    lineHeight: 1.25
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>👩‍⚕️</span>
                  <span>
                    Staff Nurse Name /
                    <br />
                    செவிலியர் பெயர்
                  </span>
                </label>

                <input
                  ref={ref2Nurse}
                  type="text"
                  list="gh-staff-nurse-list"
                  disabled={isCurrentWardLocked}
                  value={formStaffNurseName}
                  placeholder="(Optional)"
                  onKeyDown={(e) => handleEnterKeyMove(e, 2)}
                  onChange={(e) => setFormStaffNurseName(e.target.value)}
                  style={{
                    flex: 1,
                    maxWidth: '215px',
                    padding: '0.48rem 0.65rem',
                    fontSize: '0.94rem',
                    fontWeight: 800,
                    borderRadius: '8px',
                    border: '1.5px solid #94a3b8',
                    backgroundColor: isCurrentWardLocked ? '#e2e8f0' : '#ffffff',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* FIELD 5: Diet Count / உணவு எண்ணிக்கை * */}
              <div
                style={{
                  backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  opacity: isCurrentWardLocked ? 0.48 : 1,
                  pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    minWidth: '185px',
                    lineHeight: 1.25
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>🍴</span>
                  <span>
                    Diet Count /
                    <br />
                    உணவு எண்ணிக்கை <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                <input
                  ref={ref5Diet}
                  type="number"
                  min="0"
                  disabled={isCurrentWardLocked}
                  value={formDietCount}
                  placeholder="0"
                  onKeyDown={(e) => handleEnterKeyMove(e, 5)}
                  onChange={(e) =>
                    setFormDietCount(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  style={{
                    flex: 1,
                    maxWidth: '235px',
                    padding: '0.48rem 0.65rem',
                    fontSize: '1.05rem',
                    fontWeight: 900,
                    borderRadius: '8px',
                    border: '2px solid #dc2626',
                    backgroundColor: isCurrentWardLocked ? '#e2e8f0' : '#ffffff',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* FIELD 6: Egg Count / முட்டை எண்ணிக்கை * */}
              <div
                style={{
                  backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  opacity: isCurrentWardLocked ? 0.48 : 1,
                  pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    minWidth: '175px',
                    lineHeight: 1.25
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>🥚</span>
                  <span>
                    Egg Count /
                    <br />
                    முட்டை எண்ணிக்கை <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                <input
                  ref={ref6Egg}
                  type="number"
                  min="0"
                  disabled={isCurrentWardLocked}
                  value={formEggCount}
                  onKeyDown={(e) => handleEnterKeyMove(e, 6)}
                  onChange={(e) =>
                    setFormEggCount(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  style={{
                    flex: 1,
                    maxWidth: '215px',
                    padding: '0.48rem 0.65rem',
                    fontSize: '1.05rem',
                    fontWeight: 900,
                    borderRadius: '8px',
                    border: '2px solid #dc2626',
                    backgroundColor: isCurrentWardLocked ? '#e2e8f0' : '#ffffff',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* FIELD 8: Total Patient / மொத்த நோயாளிகள் * */}
              <div
                style={{
                  backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  opacity: isCurrentWardLocked ? 0.48 : 1
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    minWidth: '185px',
                    lineHeight: 1.25
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>👥</span>
                  <span>
                    Total Patient /
                    <br />
                    மொத்த நோயாளிகள் <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                <input
                  ref={ref8TotalPatient}
                  type="text"
                  readOnly
                  value={calculatedTotalPatient}
                  onKeyDown={(e) => handleEnterKeyMove(e, 8)}
                  style={{
                    flex: 1,
                    maxWidth: '235px',
                    padding: '0.48rem 0.65rem',
                    fontSize: '1.08rem',
                    fontWeight: 900,
                    borderRadius: '8px',
                    border: '2px solid #60a5fa',
                    backgroundColor: '#dbeafe',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* FIELD 7: Self Diet / சுய உணவு * */}
              <div
                style={{
                  backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  opacity: isCurrentWardLocked ? 0.48 : 1,
                  pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    minWidth: '175px',
                    lineHeight: 1.25
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>🥣</span>
                  <span>
                    Self Diet /
                    <br />
                    சுய உணவு <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                <input
                  ref={ref7Self}
                  type="number"
                  min="0"
                  disabled={isCurrentWardLocked}
                  value={formSelfDietCount}
                  onKeyDown={(e) => handleEnterKeyMove(e, 7)}
                  onChange={(e) =>
                    setFormSelfDietCount(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  style={{
                    flex: 1,
                    maxWidth: '215px',
                    padding: '0.48rem 0.65rem',
                    fontSize: '1.05rem',
                    fontWeight: 900,
                    borderRadius: '8px',
                    border: '2px solid #dc2626',
                    backgroundColor: isCurrentWardLocked ? '#e2e8f0' : '#ffffff',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* FIELD 9: Diet Remarks / உணவு குறிப்பு * */}
              <div
                style={{
                  backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '0.55rem 0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  opacity: isCurrentWardLocked ? 0.48 : 1,
                  pointerEvents: isCurrentWardLocked ? 'none' : 'auto'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    minWidth: '185px',
                    lineHeight: 1.25
                  }}
                >
                  <span style={{ fontSize: '1.15rem' }}>📋</span>
                  <span>
                    Diet Remarks /
                    <br />
                    உணவு குறிப்பு <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>

                <select
                  ref={ref9Remarks}
                  disabled={isCurrentWardLocked}
                  value={formDietRemarks}
                  onKeyDown={(e) => handleEnterKeyMove(e, 9)}
                  onChange={(e) => setFormDietRemarks(e.target.value)}
                  style={{
                    flex: 1,
                    maxWidth: '235px',
                    padding: '0.48rem 0.65rem',
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    borderRadius: '8px',
                    border: '2px solid #dc2626',
                    backgroundColor: isCurrentWardLocked ? '#e2e8f0' : '#ffffff',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="">-- Select --</option>
                  {DIET_REMARKS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* LIVE SUMMARY PILL BAR */}
            <div
              style={{
                marginTop: '0.7rem',
                backgroundColor: '#eff6ff',
                border: '1.5px solid #93c5fd',
                borderRadius: '10px',
                padding: '0.45rem 0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around',
                flexWrap: 'wrap',
                gap: '0.5rem',
                fontSize: '0.84rem',
                fontWeight: 900,
                color: '#1e3a8a'
              }}
            >
              <span>Diet Count: {Math.max(0, parseInt(formDietCount, 10) || 0)}</span>
              <span>|</span>
              <span>Egg Count: {Math.max(0, parseInt(formEggCount, 10) || 0)}</span>
              <span>|</span>
              <span>Self Diet: {Math.max(0, parseInt(formSelfDietCount, 10) || 0)}</span>
              <span>|</span>
              <span>Total Diet: {Math.max(0, parseInt(formDietCount, 10) || 0)}</span>
              <span>|</span>
              <span>Total Self: {Math.max(0, parseInt(formSelfDietCount, 10) || 0)}</span>
              <span>|</span>
              <span style={{ color: '#15803d', fontSize: '0.9rem' }}>
                Total Patient: {calculatedTotalPatient}
              </span>
            </div>

            {/* SECTION 10: WARD DIET BOOK PHOTO */}
            <div
              style={{
                marginTop: '0.75rem',
                backgroundColor: isCurrentWardLocked ? '#cbd5e1' : '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '12px',
                padding: '0.85rem 1rem',
                opacity: isCurrentWardLocked ? 0.52 : 1
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: 900,
                  fontSize: '0.98rem',
                  color: '#0f172a',
                  marginBottom: '0.65rem'
                }}
              >
                <span
                  style={{
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    padding: '0.2rem 0.45rem',
                    borderRadius: '6px',
                    fontSize: '0.9rem'
                  }}
                >
                  📷
                </span>
                <span>
                  Ward Diet Book Photo / வார்டு டயட் புத்தகம் புகைப்படம் <span style={{ color: '#dc2626' }}>*</span>
                </span>
              </div>

              {renderPhotoUploadSectionContent()}
            </div>

            {/* BOTTOM ACTION BAR */}
            {renderBottomActionBar()}
            </div>
          </>
        )}
      </div>

      {/* =====================================================================
          REQUIREMENT 2: WARD DIET BOOK – REPORT VIEWER (READ-ONLY)
      ===================================================================== */}
      {showReportViewer && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            zIndex: 99990,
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
              maxWidth: '1180px',
              width: '100%',
              maxHeight: '94vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '3px solid #0b2b66',
              boxShadow: '0 20px 45px rgba(0,0,0,0.4)'
            }}
          >
            {/* Report Viewer Action Toolbar */}
            <div
              style={{
                background: 'linear-gradient(90deg, #0b2b66 0%, #1d4ed8 100%)',
                color: '#ffffff',
                padding: '0.8rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.65rem'
              }}
            >
              <div>
                <div style={{ fontWeight: 900, fontSize: '1.08rem' }}>
                  📖 Ward Diet Book – Report Viewer (Read Only)
                </div>
                <div style={{ fontSize: '0.76rem', color: '#bae6fd', fontWeight: 700 }}>
                  Strictly Read-Only Report Viewer • No Data Entry / Edit / Modify Permitted
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="date"
                  value={reportFilterDate}
                  onChange={(e) => e.target.value && setReportFilterDate(e.target.value)}
                  style={{
                    padding: '0.4rem 0.65rem',
                    borderRadius: '8px',
                    border: '2px solid #93c5fd',
                    fontWeight: 900,
                    fontSize: '0.88rem'
                  }}
                />

                <button
                  type="button"
                  onClick={() => setReportFilterDate((d) => d)}
                  style={{
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px',
                    padding: '0.42rem 0.85rem',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  📊 View Report
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadExcel(reportFilterDate, reportWardRows, reportGrandTotals)}
                  style={{
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.44rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  📥 Download Excel
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdfPortrait}
                  disabled={isExportingPdf}
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.44rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  {isExportingPdf ? '⏳ Exporting...' : '📄 Download PDF'}
                </button>

                <button
                  type="button"
                  onClick={handlePrintA4Portrait}
                  style={{
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.44rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  🖨️ Print
                </button>

                <button
                  type="button"
                  onClick={() => setShowReportViewer(false)}
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    border: '2px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '0.42rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            {/* Read-Only Report Content */}
            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc' }}>
              <div
                style={{
                  backgroundColor: '#ffffff',
                  padding: '1.25rem',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px'
                }}
              >
                <div
                  style={{
                    textAlign: 'center',
                    borderBottom: '2.5px solid #0b2b66',
                    paddingBottom: '8px',
                    marginBottom: '12px'
                  }}
                >
                  <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0b2b66', letterSpacing: '0.03em' }}>
                    GOVERNMENT HOSPITAL, VIRUDHACHALAM
                  </div>
                  <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#1e293b' }}>
                    CUDDALORE DISTRICT
                  </div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 900, color: '#991b1b', marginTop: '3px' }}>
                    HOSPITAL DIET MODULE – WARD DIET BOOK (BY WARD STAFF NURSE)
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.9rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      marginTop: '6px'
                    }}
                  >
                    <span>Diet Date / உணவு தேதி : {formatIsoToSlash(reportFilterDate)}</span>
                    <span>Printed On : {new Date().toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#0b2b66', color: '#ffffff' }}>
                        <th style={{ border: '1px solid #334155', padding: '7px 5px', textAlign: 'center', width: '44px' }}>
                          Sl.No
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'left' }}>
                          Ward Name (வார்டு பெயர்)
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'left' }}>
                          Staff Nurse Name (செவிலியர்)
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Diet Count
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Egg Count
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Self Diet
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Total Diet
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Total Self
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Total Patient
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'left' }}>
                          Diet Remarks
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'center' }}>
                          Ward Diet Book Photo
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportWardRows.map((row, idx) => {
                        const d = Number(row.dietCount) || 0;
                        const e = Number(row.eggCount) || 0;
                        const s = Number(row.selfDietCount) || 0;
                        const activePhoto = row.photo;
                        return (
                          <tr key={`rv_${row.wardName}_${idx}`} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                              {idx + 1}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px 8px', fontWeight: 900 }}>
                              {row.wardName}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px 8px', fontWeight: 700 }}>
                              {row.staffNurseName || '—'}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                              {d}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                              {e}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                              {s}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                              {d}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                              {s}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 900, color: '#15803d' }}>
                              {d + s}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px 8px', fontWeight: 700 }}>
                              {row.dietRemarks || '—'}
                            </td>
                            <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center' }}>
                              {activePhoto && activePhoto.dataUrl ? (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPhotoPreviewModal({
                                        wardName: row.wardName,
                                        photo: activePhoto,
                                        dietDateSlash: formatIsoToSlash(reportFilterDate)
                                      })
                                    }
                                    style={{
                                      backgroundColor: '#1d4ed8',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '5px',
                                      padding: '0.25rem 0.55rem',
                                      fontWeight: 800,
                                      fontSize: '0.75rem',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    👁️ View Photo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadStampedPhoto(activePhoto, row.wardName, reportFilterDate)}
                                    style={{
                                      backgroundColor: '#15803d',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '5px',
                                      padding: '0.25rem 0.55rem',
                                      fontWeight: 800,
                                      fontSize: '0.75rem',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    📥 Download
                                  </button>
                                </div>
                              ) : row.photoDeletedPermanently ? (
                                <span style={{ color: '#dc2626', fontWeight: 800, fontSize: '0.75rem' }}>
                                  Deleted (39h 59m Expired)
                                </span>
                              ) : (
                                <span style={{ color: '#64748b', fontWeight: 700, fontSize: '0.78rem' }}>No Photo</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      <tr style={{ backgroundColor: '#dbeafe', fontWeight: 900 }}>
                        <td colSpan={3} style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'right' }}>
                          GRAND TOTAL (மொத்தம்) :
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.dietCount}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.eggCount}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.selfDietCount}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.totalDiet}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.totalSelfDiet}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.totalPatient}
                        </td>
                        <td colSpan={2} style={{ border: '1px solid #334155', padding: '7px 6px' }} />
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: '28px',
                    paddingTop: '14px',
                    fontSize: '0.88rem',
                    fontWeight: 900,
                    color: '#0f172a'
                  }}
                >
                  <div>Ward Staff Nurse Signature</div>
                  <div>Diet Officer / Dietitian</div>
                  <div>Nursing Superintendent</div>
                  <div>Chief Medical Officer (CMO)</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          OFF-SCREEN A4 PORTRAIT PRINTABLE & PDF EXPORT SHEET
      ===================================================================== */}
      <div
        ref={printReportRef}
        className="ward-diet-printable-a4"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: 0,
          width: '210mm',
          backgroundColor: '#ffffff',
          padding: '10mm 12mm',
          boxSizing: 'border-box',
          zIndex: -1,
          pointerEvents: 'none'
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2.5px solid #0b2b66',
            paddingBottom: '8px',
            marginBottom: '10px'
          }}
        >
          <div style={{ fontSize: '15pt', fontWeight: 900, color: '#0b2b66', letterSpacing: '0.03em' }}>
            GOVERNMENT HOSPITAL, VIRUDHACHALAM
          </div>
          <div style={{ fontSize: '10.5pt', fontWeight: 800, color: '#1e293b' }}>
            CUDDALORE DISTRICT
          </div>
          <div style={{ fontSize: '11.5pt', fontWeight: 900, color: '#991b1b', marginTop: '3px' }}>
            HOSPITAL DIET MODULE – WARD DIET BOOK (BY WARD STAFF NURSE)
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '9.5pt',
              fontWeight: 800,
              color: '#0f172a',
              marginTop: '6px'
            }}
          >
            <span>Diet Date / உணவு தேதி : {formatIsoToSlash(reportFilterDate)}</span>
            <span>Printed On : {new Date().toLocaleString('en-IN')}</span>
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
          <thead>
            <tr style={{ backgroundColor: '#0b2b66', color: '#ffffff' }}>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center', width: '36px' }}>Sl.No</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Ward Name (வார்டு பெயர்)</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Staff Nurse Name (செவிலியர்)</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Diet Count</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Egg Count</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Self Diet</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Diet</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Self</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Patient</th>
            </tr>
          </thead>
          <tbody>
            {reportWardRows.map((row, idx) => {
              const d = Number(row.dietCount) || 0;
              const e = Number(row.eggCount) || 0;
              const s = Number(row.selfDietCount) || 0;
              return (
                <tr key={`pr_${row.wardName}_${idx}`}>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 800 }}>{row.wardName}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 700 }}>{row.staffNurseName || '—'}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>{d}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>{e}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>{s}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>{d}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>{s}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 900 }}>{d + s}</td>
                </tr>
              );
            })}
            <tr style={{ backgroundColor: '#e2e8f0', fontWeight: 900 }}>
              <td colSpan={3} style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'right' }}>
                GRAND TOTAL (மொத்தம்) :
              </td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.dietCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.eggCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.selfDietCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.totalDiet}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.totalSelfDiet}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.totalPatient}</td>
            </tr>
          </tbody>
        </table>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: '28px',
            paddingTop: '14px',
            fontSize: '9pt',
            fontWeight: 800,
            color: '#0f172a'
          }}
        >
          <div>Ward Staff Nurse Signature</div>
          <div>Diet Officer / Dietitian</div>
          <div>Nursing Superintendent</div>
          <div>Chief Medical Officer (CMO)</div>
        </div>
      </div>

      {/* =====================================================================
          MODAL: ADD CUSTOM WARD (+ Others / பிற வார்டு)
      ===================================================================== */}
      {showAddWardModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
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
              borderRadius: '14px',
              padding: '1.25rem',
              width: '100%',
              maxWidth: '420px',
              border: '2px solid #2563eb'
            }}
          >
            <h3 style={{ margin: '0 0 0.75rem 0', fontWeight: 900, color: '#1e3a8a' }}>
              + Add Ward Name (பிற வார்டு பெயர் சேர்க்க)
            </h3>
            <input
              ref={ref4CustomWard}
              type="text"
              value={newWardInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomWard();
                }
              }}
              onChange={(e) => setNewWardInput(e.target.value)}
              placeholder="e.g. Ortho Ward / Post Natal Ward"
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '2px solid #2563eb',
                fontWeight: 800,
                fontSize: '0.95rem',
                marginBottom: '1rem',
                boxSizing: 'border-box'
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={() => setShowAddWardModal(false)}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '8px',
                  border: '1.5px solid #94a3b8',
                  backgroundColor: '#ffffff',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCustomWard}
                style={{
                  padding: '0.5rem 1.2rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  fontWeight: 900,
                  cursor: 'pointer'
                }}
              >
                Add Ward
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: PHOTO VIEWER LIGHTBOX (READ-ONLY VIEW & DOWNLOAD)
      ===================================================================== */}
      {photoPreviewModal && photoPreviewModal.photo && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.86)',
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
              borderRadius: '14px',
              maxWidth: '780px',
              width: '100%',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                backgroundColor: '#0f296b',
                color: '#ffffff',
                padding: '0.75rem 1.15rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}
            >
              <div>
                <div style={{ fontWeight: 900 }}>
                  📷 {photoPreviewModal.wardName} — Ward Diet Book Photo ({photoPreviewModal.dietDateSlash})
                </div>
                <div style={{ fontSize: '0.74rem', color: '#fde047', fontWeight: 800 }}>
                  Uploaded: {photoPreviewModal.photo.uploadedAt || '—'} • Auto-deletes in:{' '}
                  {formatRemainingRetention(photoPreviewModal.photo.expiresAtMs, nowTickMs)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadStampedPhoto(
                      photoPreviewModal.photo,
                      photoPreviewModal.wardName,
                      selectedDate
                    )
                  }
                  style={{
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.35rem 0.8rem',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  📥 Download Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoPreviewModal(null)}
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.35rem 0.8rem',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  ✕ Close
                </button>
              </div>
            </div>
            <div style={{ padding: '1rem', overflowY: 'auto', textAlign: 'center', backgroundColor: '#1e293b' }}>
              <img
                src={photoPreviewModal.photo.dataUrl}
                alt="Stamped Ward Diet Book"
                style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: '8px', backgroundColor: '#ffffff' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
