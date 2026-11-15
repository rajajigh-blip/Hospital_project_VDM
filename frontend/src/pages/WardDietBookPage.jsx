import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { RedCloseButton } from '../components/RedCloseButton';
import { formatGlobalTitleCase } from '../utils/globalTextCaseFormatter';

// ============================================================================
// 100% INDEPENDENT MODULE: WARD DIET BOOK (BY WARD STAFF NURSE)
// Dedicated Isolated Database: `ward_diet_book_records_db`
// Dedicated Isolated API Endpoint: `/api/ward-diet-book-records`
// Storage Policy: PERMANENT RECORD STORAGE (Records are NEVER auto-deleted)
// Photo Policy: Uploaded photos ONLY auto-delete after 39 Hours 59 Minutes
// Zero data integration with any other dashboard or module.
// ============================================================================
const INDEPENDENT_API_URL = '/api/ward-diet-book-records';
const ISOLATED_DB_STORAGE_KEY = 'ward_diet_book_records_db_v2';
const ISOLATED_WARDS_STORAGE_KEY = 'ward_diet_book_custom_wards_v2';

// 39 Hours 59 Minutes Photo Retention (Uploaded photo ONLY — record remains permanently)
const PHOTO_RETENTION_MS = (39 * 60 + 59) * 60 * 1000;

// Safely persist permanent records to localStorage (stripping older base64 photos only if browser storage quota is exceeded, so records are NEVER lost)
const savePermanentRecordsToLocalStorage = (records) => {
  if (!Array.isArray(records)) return;
  try {
    localStorage.setItem(ISOLATED_DB_STORAGE_KEY, JSON.stringify(records));
  } catch (quotaErr) {
    try {
      const compactRecords = records.map((r, idx) =>
        idx < 10 ? r : { ...r, ward_diet_book_photo: '' }
      );
      localStorage.setItem(ISOLATED_DB_STORAGE_KEY, JSON.stringify(compactRecords));
    } catch (innerErr) {
      try {
        const metadataOnlyRecords = records.map((r) => ({ ...r, ward_diet_book_photo: '' }));
        localStorage.setItem(ISOLATED_DB_STORAGE_KEY, JSON.stringify(metadataOnlyRecords));
      } catch (e) {}
    }
  }
};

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

export const DIET_REMARKS_OPTIONS = [
  'Normal Diet (சாதாரண உணவு)',
  'Bread & Milk (ரொட்டி & பால்)',
  'Salt Free Diet (உப்பில்லா உணவு)',
  'Diabetic Diet (சர்க்கரை நோய் உணவு)',
  'High Protein Diet (புரத உணவு)',
  'Liquid / Soft Diet (திரவ உணவு)',
  'Nil Remarks (குறிப்பு இல்லை)'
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

// Check if an uploaded photo is still within the 39 Hours 59 Minutes retention window
// NOTE: Ward Diet Book database records are PERMANENTLY stored and NEVER deleted. Only the photo expires after 39h 59m.
const isPhotoWithinRetentionWindow = (photoUploadedAtMs, nowMs = Date.now()) => {
  if (!photoUploadedAtMs) return true;
  return nowMs - Number(photoUploadedAtMs) < PHOTO_RETENTION_MS;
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
  return validMime || validExt;
};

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

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grad.addColorStop(0, '#0b2b66');
      grad.addColorStop(0.5, '#1d4ed8');
      grad.addColorStop(1, '#0b2b66');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, 64);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 21px Arial, sans-serif';
      ctx.fillText('GOVERNMENT HOSPITAL, VIRUDHACHALAM', canvas.width / 2, 29);

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText('CUDDALORE DISTRICT — WARD DIET BOOK PHOTO', canvas.width / 2, 52);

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

      ctx.fillText(`Diet Date / உணவு தேதி : ${dietDateSlash || '—'}`, col1X, 94);
      ctx.fillText(`Ward Name / வார்டு பெயர் : ${wardName || '—'}`, col2X, 94);

      ctx.fillStyle = '#1e3a8a';
      ctx.fillText(`Diet Count / உணவு எண்ணிக்கை : ${Number(dietCount) || 0}`, col1X, 126);
      ctx.fillStyle = '#9d174d';
      ctx.fillText(`Egg Count / முட்டை எண்ணிக்கை : ${Number(eggCount) || 0}`, col2X, 126);

      ctx.drawImage(img, 0, headerHeight, imgW, imgH);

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

// Normalize any DB row to the exact `ward_diet_book_records_db` schema (ensuring zero blank values & accurate Total Patient calculation)
const normalizeDbRecord = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const rawDate = String(raw.diet_date || raw.dietDate || '').trim();
  const diet_date = parseSlashToIso(rawDate) || rawDate;
  const ward_name = String(raw.ward_name || raw.wardName || '').trim();
  if (!diet_date || !ward_name) return null;

  const rawNurse = String(raw.staff_nurse_name ?? raw.staffNurseName ?? '').trim();
  const staff_nurse_name = rawNurse ? formatGlobalTitleCase(rawNurse) : 'Duty Staff Nurse';
  const diet_count = Math.max(0, parseInt(raw.diet_count ?? raw.dietCount ?? 0, 10) || 0);
  const egg_count = Math.max(0, parseInt(raw.egg_count ?? raw.eggCount ?? 0, 10) || 0);
  const self_diet = Math.max(0, parseInt(raw.self_diet ?? raw.selfDietCount ?? 0, 10) || 0);
  const rawTotalPatient = Math.max(0, parseInt(raw.total_patient ?? raw.totalPatient ?? 0, 10) || 0);
  const total_patient = rawTotalPatient > 0 ? rawTotalPatient : diet_count + self_diet;
  const rawRemarks = String(raw.diet_remarks ?? raw.dietRemarks ?? '').trim();
  const diet_remarks = rawRemarks ? formatGlobalTitleCase(rawRemarks) : 'Normal Diet';

  let ward_diet_book_photo = '';
  let photoUploadedAtMs =
    Number(raw.photoUploadedAtMs) ||
    (raw.photo_uploaded_at ? new Date(raw.photo_uploaded_at).getTime() : 0) ||
    0;
  if (typeof raw.ward_diet_book_photo === 'string' && raw.ward_diet_book_photo) {
    ward_diet_book_photo = raw.ward_diet_book_photo;
  } else if (raw.photo && typeof raw.photo.dataUrl === 'string') {
    ward_diet_book_photo = raw.photo.dataUrl;
    photoUploadedAtMs = Number(raw.photo.uploadedAtMs) || Date.now();
  }

  const created_at = raw.created_at || raw.createdAt || new Date().toISOString();
  const effectivePhotoMs = photoUploadedAtMs || new Date(created_at).getTime() || Date.now();

  // Separate Photo Retention Rule: Auto-clear ONLY the photo if 39 Hours 59 Minutes have elapsed since upload; the record itself is permanently stored.
  if (ward_diet_book_photo && !isPhotoWithinRetentionWindow(effectivePhotoMs)) {
    ward_diet_book_photo = '';
  }

  return {
    id: raw.id || `wdb_${diet_date}_${ward_name}`,
    diet_date,
    ward_name,
    staff_nurse_name,
    diet_count,
    egg_count,
    total_patient,
    self_diet,
    diet_remarks,
    ward_diet_book_photo,
    photoUploadedAtMs: effectivePhotoMs,
    created_at
  };
};

// Sanitize manual integer input so user can type freely (defaults to 0, strips leading zero when typing)
const parseManualCountInput = (rawVal) => {
  const str = String(rawVal ?? '').replace(/[^0-9]/g, '');
  if (str === '') return 0;
  return Math.max(0, parseInt(str, 10) || 0);
};

export default function WardDietBookPage({ isModal = false, onClose = null }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const hiddenNativeDateRef = useRef(null);
  const printReportRef = useRef(null);
  const nurseSuggestionBoxRef = useRef(null);

  const [isMobileMode, setIsMobileMode] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth <= 860 : false;
  });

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

  // Focus refs for Enter button sequence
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

  // =========================================================================
  // ISOLATED DATABASE STATE (`ward_diet_book_records_db`)
  // =========================================================================
  const [dbRecords, setDbRecords] = useState(() => {
    try {
      const savedV2 = localStorage.getItem(ISOLATED_DB_STORAGE_KEY);
      const savedV1 = localStorage.getItem('ward_diet_book_records_db');
      const combinedRaw = [
        ...(savedV2 ? JSON.parse(savedV2) : []),
        ...(savedV1 ? JSON.parse(savedV1) : [])
      ];
      if (Array.isArray(combinedRaw) && combinedRaw.length > 0) {
        const map = new Map();
        combinedRaw
          .map(normalizeDbRecord)
          .filter(Boolean)
          .forEach((r) => {
            map.set(`${r.diet_date}__${r.ward_name}`, r);
          });
        return Array.from(map.values()).sort(
          (a, b) => b.diet_date.localeCompare(a.diet_date) || String(b.id).localeCompare(String(a.id))
        );
      }
    } catch (e) {}
    return [];
  });

  const [wardList, setWardList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ISOLATED_WARDS_STORAGE_KEY) || '[]');
      if (Array.isArray(saved) && saved.length > 0) {
        return Array.from(new Set([...DEFAULT_WARD_LIST, ...saved]));
      }
    } catch (e) {}
    return DEFAULT_WARD_LIST;
  });

  // =========================================================================
  // REQUIREMENT 5: INPUT FIELDS & INITIAL DEFAULTS
  // 1. Diet Date -> Current Date
  // 2. Ward Name -> Select ('M1 Ward')
  // 3. Staff Nurse Name -> Empty Text Input ('')
  // 4. Diet Count -> 0
  // 5. Egg Count -> 0
  // 6. Total Patient -> 0 (Manual Input — NO auto calculation!)
  // 7. Self Diet -> 0
  // 8. Diet Remarks -> Select ('')
  // 9. Ward Diet Book Photo -> Upload (null)
  // =========================================================================
  const [selectedDate, setSelectedDate] = useState(() => getTodayIso());
  const [dateInputText, setDateInputText] = useState(() => formatIsoToSlash(getTodayIso()));
  const [selectedWard, setSelectedWard] = useState('M1 Ward');
  const [formStaffNurseName, setFormStaffNurseName] = useState('');
  const [formDietCount, setFormDietCount] = useState(0);
  const [formEggCount, setFormEggCount] = useState(0);
  const [formTotalPatient, setFormTotalPatient] = useState(0);
  const [formSelfDietCount, setFormSelfDietCount] = useState(0);
  const [formDietRemarks, setFormDietRemarks] = useState('');
  const [formPhoto, setFormPhoto] = useState(null);
  const [rawUploadedDataUrl, setRawUploadedDataUrl] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Staff Nurse Name Auto Suggestion Dropdown State
  const [showNurseSuggestions, setShowNurseSuggestions] = useState(false);

  // Duplicate Record Update Confirmation Modal State
  const [duplicateConfirmModal, setDuplicateConfirmModal] = useState(null);

  // Add Custom Ward Modal
  const [showAddWardModal, setShowAddWardModal] = useState(false);
  const [newWardInput, setNewWardInput] = useState('');

  // Independent Report Module State
  const [showReportViewer, setShowReportViewer] = useState(false);
  const [reportFilterMode, setReportFilterMode] = useState('ALL'); // 'DATE' | 'MONTH' | 'ALL'
  const [reportFilterDate, setReportFilterDate] = useState(() => getTodayIso());
  const [reportFilterMonth, setReportFilterMonth] = useState(() => getTodayIso().slice(0, 7));
  const [reportFilterWard, setReportFilterWard] = useState('ALL');
  const [reportFilterNurse, setReportFilterNurse] = useState('');
  const [isRunningReport, setIsRunningReport] = useState(false);
  const [reportRunStatus, setReportRunStatus] = useState('');
  const [reportPrintedAt, setReportPrintedAt] = useState(() => new Date().toLocaleString('en-IN'));

  // Photo Lightbox Modal
  const [photoPreviewModal, setPhotoPreviewModal] = useState(null);

  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  useEffect(() => {
    setDateInputText(formatIsoToSlash(selectedDate));
  }, [selectedDate]);

  // Save isolated records to localStorage whenever dbRecords updates (Permanent Record Storage)
  useEffect(() => {
    savePermanentRecordsToLocalStorage(dbRecords);
  }, [dbRecords]);

  // Close nurse suggestion dropdown when clicking outside
  useEffect(() => {
    const handleDocClick = (e) => {
      if (nurseSuggestionBoxRef.current && !nurseSuggestionBoxRef.current.contains(e.target)) {
        setShowNurseSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  // =========================================================================
  // FETCH RECORDS FROM DEDICATED DATABASE (`ward_diet_book_records_db`)
  // All records are permanently stored and never auto-deleted.
  // =========================================================================
  const fetchIsolatedDbRecords = useCallback(async () => {
    try {
      const res = await fetch(`${INDEPENDENT_API_URL}?_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.records)) {
        const remoteNormalized = data.records
          .map(normalizeDbRecord)
          .filter(Boolean);

        setDbRecords((prevLocal) => {
          const map = new Map();
          // Keep all permanent local records first, then merge remote DB records (preserving local photo if within 39h 59m window)
          prevLocal.forEach((r) => {
            if (r) {
              map.set(`${r.diet_date}__${r.ward_name}`, r);
            }
          });
          remoteNormalized.forEach((r) => {
            const key = `${r.diet_date}__${r.ward_name}`;
            const existingLocal = map.get(key);
            const fallbackLocalPhoto =
              existingLocal?.ward_diet_book_photo &&
              isPhotoWithinRetentionWindow(existingLocal?.photoUploadedAtMs)
                ? existingLocal.ward_diet_book_photo
                : '';
            map.set(key, {
              ...r,
              ward_diet_book_photo: r.ward_diet_book_photo || fallbackLocalPhoto || ''
            });
          });
          return Array.from(map.values()).sort((a, b) =>
            b.diet_date.localeCompare(a.diet_date) || String(b.id).localeCompare(String(a.id))
          );
        });
      }
    } catch (e) {
      // Offline / local isolated cache fallback
    }
  }, []);

  useEffect(() => {
    fetchIsolatedDbRecords();
  }, [fetchIsolatedDbRecords]);

  // =========================================================================
  // SEPARATE PHOTO RETENTION TIMER (39 HOURS 59 MINUTES FOR PHOTO ONLY)
  // Ward Diet Book Records are PERMANENTLY stored and NEVER deleted.
  // Only the uploaded photo (`ward_diet_book_photo`) is cleared after 39 Hours 59 Minutes.
  // =========================================================================
  useEffect(() => {
    const runPhotoOnlyExpiryCheck = () => {
      const currentMs = Date.now();
      setNowTickMs(currentMs);
      setDbRecords((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (
            r &&
            r.ward_diet_book_photo &&
            !isPhotoWithinRetentionWindow(r.photoUploadedAtMs, currentMs)
          ) {
            changed = true;
            return { ...r, ward_diet_book_photo: '' };
          }
          return r;
        });
        return changed ? next : prev;
      });
    };

    const timerId = setInterval(runPhotoOnlyExpiryCheck, 30000);
    return () => clearInterval(timerId);
  }, []);

  // =========================================================================
  // REQUIREMENT 3: STAFF NURSE NAME AUTO SUGGESTION (UNIQUE & DEDUPLICATED)
  // Derived strictly from all permanent records in `ward_diet_book_records_db`
  // =========================================================================
  const uniqueNurseSuggestions = useMemo(() => {
    const map = new Map();
    dbRecords.forEach((r) => {
      if (!r) return;
      const trimmed = formatGlobalTitleCase(String(r.staff_nurse_name || '').trim());
      if (trimmed && !map.has(trimmed.toLowerCase())) {
        map.set(trimmed.toLowerCase(), trimmed);
      }
    });
    return Array.from(map.values());
  }, [dbRecords]);

  const matchingNurseSuggestions = useMemo(() => {
    const query = String(formStaffNurseName || '').trim().toLowerCase();
    if (!query) return uniqueNurseSuggestions;
    return uniqueNurseSuggestions.filter((name) => name.toLowerCase().includes(query));
  }, [uniqueNurseSuggestions, formStaffNurseName]);

  // Existing record in `ward_diet_book_records_db` for the currently selected Diet Date + Ward Name
  const existingRecordForWardAndDate = useMemo(() => {
    return (
      dbRecords.find(
        (r) => r.diet_date === selectedDate && r.ward_name === selectedWard
      ) || null
    );
  }, [dbRecords, selectedDate, selectedWard]);

  // When user switches Ward Name, load existing saved record for (selectedDate, selectedWard) if present, else reset to 0
  useEffect(() => {
    setErrorBanner('');
    setRawUploadedDataUrl(null);
    const effectiveIso = parseSlashToIso(dateInputText) || selectedDate;
    const savedForWard = dbRecords.find(
      (r) => r.diet_date === effectiveIso && r.ward_name === selectedWard
    );
    if (savedForWard) {
      setFormStaffNurseName(savedForWard.staff_nurse_name === 'Duty Staff Nurse' ? '' : (savedForWard.staff_nurse_name || ''));
      setFormDietCount(Number(savedForWard.diet_count) || 0);
      setFormEggCount(Number(savedForWard.egg_count) || 0);
      setFormTotalPatient(Number(savedForWard.total_patient) || 0);
      setFormSelfDietCount(Number(savedForWard.self_diet) || 0);
      setFormDietRemarks(savedForWard.diet_remarks || '');
      if (savedForWard.ward_diet_book_photo) {
        const uploadMs = Number(savedForWard.photoUploadedAtMs) || Date.now();
        setFormPhoto({
          id: `wdb_photo_${savedForWard.id}`,
          name: 'ward_diet_book_photo.jpg',
          dataUrl: savedForWard.ward_diet_book_photo,
          uploadedAtMs: uploadMs,
          uploadedAt: new Date(uploadMs).toLocaleString('en-IN'),
          expiresAtMs: uploadMs + PHOTO_RETENTION_MS
        });
      } else {
        setFormPhoto(null);
      }
    } else {
      setFormStaffNurseName('');
      setFormDietCount(0);
      setFormEggCount(0);
      setFormTotalPatient(0);
      setFormSelfDietCount(0);
      setFormDietRemarks('');
      setFormPhoto(null);
    }
  }, [selectedWard]);

  // Re-stamp preview photo whenever Diet Date, Ward Name, Diet Count, or Egg Count changes prior to Save
  useEffect(() => {
    if (!rawUploadedDataUrl) return;
    let cancelled = false;
    const updateStampedPreview = async () => {
      const stampedDataUrl = await stampDietDetailsOntoImage(rawUploadedDataUrl, {
        dietDateSlash: formatIsoToSlash(selectedDate),
        wardName: selectedWard,
        dietCount: parseManualCountInput(formDietCount),
        eggCount: parseManualCountInput(formEggCount)
      });
      if (!cancelled) {
        setFormPhoto((prev) => (prev ? { ...prev, dataUrl: stampedDataUrl } : prev));
      }
    };
    updateStampedPreview();
    return () => {
      cancelled = true;
    };
  }, [rawUploadedDataUrl, selectedDate, selectedWard, formDietCount, formEggCount]);

  // =========================================================================
  // ENTER KEY SEQUENCE: Strictly 1 -> 2 -> 3 -> 4 -> 5 -> 1
  //   1 = Diet Count (ref5Diet)
  //   2 = Egg Count (ref6Egg)
  //   3 = Self Diet (ref7Self)
  //   4 = Save & Lock Button (ref11SaveBtn)
  //   5 = Clear Button (ref12ClearBtn) -> loops back to 1 (Diet Count)
  // Note: A (Diet Date), B (Ward Name), C (Staff Nurse Name), D (Diet Remarks)
  //       are strictly Mouse Click Only!
  // =========================================================================
  const handleEnterKeyMove = (e, currentStepNum) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();

    // 4 = Save & Lock Button (step 11): Trigger Save & Lock, then move focus to 5 (Clear Button)
    if (currentStepNum === 11 || currentStepNum === 'SAVE_4') {
      executeSaveRecordToDb(false);
      setTimeout(() => {
        ref12ClearBtn.current?.focus();
      }, 80);
      return;
    }

    // 5 = Clear Button (step 12): Trigger Clear, then loop focus back to 1 (Diet Count)
    if (currentStepNum === 12 || currentStepNum === 'CLEAR_5') {
      handleClearForm();
      if (isMobileMode) {
        setActiveMobileStep(3);
        setOpenAccordionSteps((prev) => ({ ...prev, 3: true }));
      }
      setTimeout(() => {
        ref5Diet.current?.focus();
        if (typeof ref5Diet.current?.select === 'function') {
          ref5Diet.current.select();
        }
      }, 80);
      return;
    }

    // 1 (Diet Count: 5) -> 2 (Egg Count: 6) -> 3 (Self Diet: 7) -> 4 (Save & Lock: 11)
    const focusMap = {
      5: ref6Egg,       // 1 -> 2
      6: ref7Self,      // 2 -> 3
      7: ref11SaveBtn,  // 3 -> 4
      8: ref7Self       // If user clicked Total Patient and pressed Enter -> 3 (Self Diet)
    };

    if (isMobileMode && (currentStepNum === 5 || currentStepNum === 6)) {
      setActiveMobileStep(3);
      setOpenAccordionSteps((prev) => ({ ...prev, 3: true }));
    }

    const nextRef = focusMap[currentStepNum];
    if (nextRef) {
      setTimeout(() => {
        nextRef.current?.focus();
        if (typeof nextRef.current?.select === 'function') {
          nextRef.current.select();
        }
      }, 40);
    }
  };

  const handleDateTextBlur = () => {
    const parsedIso = parseSlashToIso(dateInputText);
    if (parsedIso) {
      setSelectedDate(parsedIso);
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

  // Photo Upload Handler
  const handlePhotoUploadFile = async (e) => {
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
        '❌ Invalid file type! Only Image Files (JPG, JPEG, PNG, WEBP) are allowed.'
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
        dietCount: parseManualCountInput(formDietCount),
        eggCount: parseManualCountInput(formEggCount)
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
        `📷 Photo uploaded & ready for ${selectedWard} (${formatIsoToSlash(selectedDate)}).`
      );
      setTimeout(() => setStatusBanner(''), 4000);
    } catch (err) {
      setErrorBanner('❌ Failed to process uploaded image. Please try another JPG/JPEG/PNG/WEBP image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // =========================================================================
  // REQUIREMENT 4: INPUT ACCEPTANCE, DUPLICATE PREVENTION & SAVE FUNCTION
  // Saves strictly to `ward_diet_book_records_db` with exact manual & calculated values
  // =========================================================================
  const executeSaveRecordToDb = async (confirmUpdate = true, silent = false) => {
    if (!silent) {
      setErrorBanner('');
      setStatusBanner('');
    }

    const effectiveDietDate = parseSlashToIso(dateInputText) || selectedDate || getTodayIso();
    if (effectiveDietDate !== selectedDate) {
      setSelectedDate(effectiveDietDate);
    }

    if (!effectiveDietDate) {
      if (!silent) {
        setErrorBanner('⚠️ Please select Diet Date (உணவு தேதி).');
        openAndFocusStep(1, ref1Date);
      }
      return null;
    }
    if (!selectedWard) {
      if (!silent) {
        setErrorBanner('⚠️ Please select Ward Name (வார்டு பெயர்).');
        openAndFocusStep(2, ref3Ward);
      }
      return null;
    }

    const cleanDietCount = parseManualCountInput(formDietCount);
    const cleanEggCount = parseManualCountInput(formEggCount);
    const cleanSelfDiet = parseManualCountInput(formSelfDietCount);
    const rawTotalPatient = parseManualCountInput(formTotalPatient);
    const cleanTotalPatient = rawTotalPatient > 0 ? rawTotalPatient : cleanDietCount + cleanSelfDiet;
    const cleanNurseName = formatGlobalTitleCase(String(formStaffNurseName || '').trim()) || 'Duty Staff Nurse';
    const cleanDietRemarks = formatGlobalTitleCase(String(formDietRemarks || '').trim()) || 'Normal Diet';

    if (cleanTotalPatient !== rawTotalPatient) {
      setFormTotalPatient(cleanTotalPatient);
    }

    setIsSaving(true);
    try {
      let finalPhotoDataUrl = formPhoto?.dataUrl || '';
      if (rawUploadedDataUrl) {
        finalPhotoDataUrl = await stampDietDetailsOntoImage(rawUploadedDataUrl, {
          dietDateSlash: formatIsoToSlash(effectiveDietDate),
          wardName: selectedWard,
          dietCount: cleanDietCount,
          eggCount: cleanEggCount
        });
      }

      const payload = {
        diet_date: effectiveDietDate,
        ward_name: selectedWard,
        staff_nurse_name: cleanNurseName,
        diet_count: cleanDietCount,
        egg_count: cleanEggCount,
        total_patient: cleanTotalPatient,
        self_diet: cleanSelfDiet,
        diet_remarks: cleanDietRemarks,
        ward_diet_book_photo: finalPhotoDataUrl,
        confirmUpdate: true
      };

      // 1. Immediately construct & persist normalized record in isolated local DB (`ward_diet_book_records_db`) so Report ALWAYS displays it right away
      let savedRecord = normalizeDbRecord({
        id: existingRecordForWardAndDate?.id || `wdb_${Date.now()}`,
        ...payload,
        photoUploadedAtMs: finalPhotoDataUrl ? Date.now() : 0,
        created_at: new Date().toISOString()
      });

      setDbRecords((prev) => {
        const filtered = prev.filter(
          (r) => !(r.diet_date === savedRecord.diet_date && r.ward_name === savedRecord.ward_name)
        );
        const nextList = [savedRecord, ...filtered];
        savePermanentRecordsToLocalStorage(nextList);
        return nextList;
      });

      // Sync Report Viewer date & month filters to the saved record's Diet Date
      setReportFilterDate(effectiveDietDate);
      setReportFilterMonth(effectiveDietDate.slice(0, 7));

      // 2. Also persist permanently to PostgreSQL backend (`ward_diet_book_records_db`)
      try {
        let res = await fetch(INDEPENDENT_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        // If photo base64 payload was too large for serverless body limit, retry metadata save without photo so DB row is still permanently persisted
        if (!res.ok && finalPhotoDataUrl) {
          res = await fetch(INDEPENDENT_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, ward_diet_book_photo: '' })
          });
        }

        if (res.ok) {
          const data = await res.json();
          if (data.record) {
            const remoteRec = normalizeDbRecord(data.record);
            if (remoteRec) {
              savedRecord = {
                ...remoteRec,
                ward_diet_book_photo: remoteRec.ward_diet_book_photo || finalPhotoDataUrl
              };
            }
          }
          if (Array.isArray(data.records)) {
            const remoteNormalized = data.records
              .map(normalizeDbRecord)
              .filter(Boolean);

            setDbRecords((prevLocal) => {
              const map = new Map();
              prevLocal.forEach((r) => {
                if (r) {
                  map.set(`${r.diet_date}__${r.ward_name}`, r);
                }
              });
              remoteNormalized.forEach((r) => {
                const key = `${r.diet_date}__${r.ward_name}`;
                const existingLocal = map.get(key);
                map.set(key, {
                  ...r,
                  ward_diet_book_photo: r.ward_diet_book_photo || existingLocal?.ward_diet_book_photo || ''
                });
              });
              map.set(`${savedRecord.diet_date}__${savedRecord.ward_name}`, savedRecord);
              const merged = Array.from(map.values()).sort(
                (a, b) => b.diet_date.localeCompare(a.diet_date) || String(b.id).localeCompare(String(a.id))
              );
              savePermanentRecordsToLocalStorage(merged);
              return merged;
            });
          }
        }
      } catch (networkErr) {
        // Offline / local isolated DB already updated above
      }

      setDuplicateConfirmModal(null);
      setRawUploadedDataUrl(null);
      if (!silent) {
        setStatusBanner(
          `✅ Saved & Locked in ward_diet_book_records_db: ${selectedWard} (${formatIsoToSlash(effectiveDietDate)}) — Nurse: ${
            cleanNurseName
          }, Diet: ${cleanDietCount}, Egg: ${cleanEggCount}, Total Patient: ${cleanTotalPatient}, Self Diet: ${cleanSelfDiet}, Remarks: ${cleanDietRemarks}`
        );
        setTimeout(() => setStatusBanner(''), 6000);
      }
      return savedRecord;
    } catch (err) {
      if (!silent) {
        setErrorBanner(`❌ Save Failed: ${err.message || 'Unable to save record in database.'}`);
      }
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  // Open Report Viewer & auto-save any currently entered values on the form so Report is never blank
  const openReportViewerAndSync = async () => {
    const hasEnteredValues =
      parseManualCountInput(formDietCount) > 0 ||
      parseManualCountInput(formEggCount) > 0 ||
      parseManualCountInput(formSelfDietCount) > 0 ||
      parseManualCountInput(formTotalPatient) > 0 ||
      String(formStaffNurseName || '').trim() !== '' ||
      String(formDietRemarks || '').trim() !== '' ||
      Boolean(formPhoto?.dataUrl);

    if (hasEnteredValues) {
      await executeSaveRecordToDb(true, true);
    } else {
      const effectiveDietDate = parseSlashToIso(dateInputText) || selectedDate || getTodayIso();
      setReportFilterDate(effectiveDietDate);
      setReportFilterMonth(effectiveDietDate.slice(0, 7));
    }

    setReportPrintedAt(new Date().toLocaleString('en-IN'));
    setShowReportViewer(true);
    fetchIsolatedDbRecords();
  };

  // Run Button handler inside Report Viewer
  const handleRunReport = async () => {
    setIsRunningReport(true);
    setReportRunStatus('');
    await fetchIsolatedDbRecords();
    const nowStr = new Date().toLocaleString('en-IN');
    setReportPrintedAt(nowStr);
    setIsRunningReport(false);
    setReportRunStatus(`✔ Report Generated (${nowStr})`);
    setTimeout(() => setReportRunStatus(''), 4000);
  };

  // Clear button handler — resets all numeric fields back to 0 and text fields to empty
  const handleClearForm = () => {
    setFormStaffNurseName('');
    setFormDietCount(0);
    setFormEggCount(0);
    setFormTotalPatient(0);
    setFormSelfDietCount(0);
    setFormDietRemarks('');
    setFormPhoto(null);
    setRawUploadedDataUrl(null);
    setErrorBanner('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setStatusBanner(`↻ Cleared inputs for ${selectedWard} (Reset to 0)`);
    setTimeout(() => setStatusBanner(''), 3000);
  };

  // Load existing saved record into form if user wants to view/edit it
  const handleLoadExistingRecordIntoForm = (rec) => {
    if (!rec) return;
    setFormStaffNurseName(rec.staff_nurse_name || '');
    setFormDietCount(Number(rec.diet_count) || 0);
    setFormEggCount(Number(rec.egg_count) || 0);
    setFormTotalPatient(Number(rec.total_patient) || 0);
    setFormSelfDietCount(Number(rec.self_diet) || 0);
    setFormDietRemarks(rec.diet_remarks || '');
    if (rec.ward_diet_book_photo) {
      const uploadMs = Number(rec.photoUploadedAtMs) || Date.now();
      setFormPhoto({
        id: `wdb_photo_${rec.id}`,
        name: 'ward_diet_book_photo.jpg',
        dataUrl: rec.ward_diet_book_photo,
        uploadedAtMs: uploadMs,
        uploadedAt: new Date(uploadMs).toLocaleString('en-IN'),
        expiresAtMs: uploadMs + PHOTO_RETENTION_MS
      });
    } else {
      setFormPhoto(null);
    }
  };

  // Add custom Ward (+ Others)
  const handleAddCustomWard = () => {
    const trimmed = newWardInput.trim();
    if (!trimmed) return;
    const updatedWards = Array.from(new Set([...wardList, trimmed]));
    setWardList(updatedWards);
    try {
      localStorage.setItem(ISOLATED_WARDS_STORAGE_KEY, JSON.stringify(updatedWards));
    } catch (e) {}
    setSelectedWard(trimmed);
    setNewWardInput('');
    setShowAddWardModal(false);
    setTimeout(() => ref2Nurse.current?.focus(), 80);
  };

  // =========================================================================
  // REQUIREMENT 7: INDEPENDENT REPORT MODULE (Date-wise, Ward-wise, Nurse-wise, Monthly)
  // Fetches all permanent records strictly from `ward_diet_book_records_db`
  // =========================================================================
  const filteredReportRecords = useMemo(() => {
    return dbRecords.filter((r) => {
      if (!r) return false;
      if (reportFilterMode === 'DATE' && reportFilterDate && r.diet_date !== reportFilterDate) {
        return false;
      }
      if (reportFilterMode === 'MONTH' && reportFilterMonth && !String(r.diet_date || '').startsWith(reportFilterMonth)) {
        return false;
      }
      if (reportFilterWard !== 'ALL' && r.ward_name !== reportFilterWard) {
        return false;
      }
      if (reportFilterNurse.trim()) {
        const q = reportFilterNurse.trim().toLowerCase();
        if (!String(r.staff_nurse_name || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [dbRecords, reportFilterMode, reportFilterDate, reportFilterMonth, reportFilterWard, reportFilterNurse]);

  const reportGrandTotals = useMemo(() => {
    return filteredReportRecords.reduce(
      (acc, r) => {
        const d = Number(r.diet_count) || 0;
        const e = Number(r.egg_count) || 0;
        const s = Number(r.self_diet) || 0;
        const rawT = Number(r.total_patient) || 0;
        const t = rawT > 0 ? rawT : d + s;
        acc.dietCount += d;
        acc.eggCount += e;
        acc.totalPatient += t;
        acc.selfDietCount += s;
        return acc;
      },
      { dietCount: 0, eggCount: 0, totalPatient: 0, selfDietCount: 0 }
    );
  }, [filteredReportRecords]);

  const handleDownloadStampedPhoto = (dataUrl, wardName, dateIso) => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    const safeWard = String(wardName || 'Ward').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `Ward_Diet_Book_Photo_${safeWard}_${dateIso}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ============================================================================
  // REPORT VIEWER EXPORTS: 1. DOWNLOAD EXCEL (.xlsx)
  // ============================================================================
  const handleDownloadExcel = () => {
    const filterSummary =
      reportFilterMode === 'DATE'
        ? `Date: ${formatIsoToSlash(reportFilterDate)}`
        : reportFilterMode === 'MONTH'
        ? `Month: ${reportFilterMonth}`
        : 'All Saved Records (Permanent Record Storage)';

    const sheetData = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM - CUDDALORE DISTRICT'],
      ['WARD DIET BOOK (BY WARD STAFF NURSE) – INDEPENDENT REPORT (ward_diet_book_records_db)'],
      [
        `Filter: ${filterSummary} | Ward: ${reportFilterWard} | Nurse: ${reportFilterNurse || 'All'}`,
        '',
        `Generated On: ${new Date().toLocaleString('en-IN')}`
      ],
      [],
      [
        'Sl.No',
        'Diet Date (உணவு தேதி)',
        'Ward Name (வார்டு பெயர்)',
        'Staff Nurse Name (செவிலியர் பெயர்)',
        'Diet Count (உணவு எண்ணிக்கை)',
        'Egg Count (முட்டை எண்ணிக்கை)',
        'Total Patient (மொத்த நோயாளிகள்)',
        'Self Diet (சுய உணவு)',
        'Diet Remarks (உணவு குறிப்பு)',
        'Created Date & Time'
      ]
    ];

    filteredReportRecords.forEach((row, idx) => {
      const d = Number(row.diet_count) || 0;
      const e = Number(row.egg_count) || 0;
      const s = Number(row.self_diet) || 0;
      const rawT = Number(row.total_patient) || 0;
      const t = rawT > 0 ? rawT : d + s;
      sheetData.push([
        idx + 1,
        formatIsoToSlash(row.diet_date),
        row.ward_name || 'M1 Ward',
        String(row.staff_nurse_name || '').trim() || 'Duty Staff Nurse',
        d,
        e,
        t,
        s,
        String(row.diet_remarks || '').trim() || 'Normal Diet',
        row.created_at ? new Date(row.created_at).toLocaleString('en-IN') : new Date().toLocaleString('en-IN')
      ]);
    });

    sheetData.push([
      '',
      '',
      'GRAND TOTAL (மொத்தம்)',
      '',
      reportGrandTotals.dietCount,
      reportGrandTotals.eggCount,
      reportGrandTotals.totalPatient,
      reportGrandTotals.selfDietCount,
      '',
      ''
    ]);

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 16 },
      { wch: 24 },
      { wch: 26 },
      { wch: 16 },
      { wch: 16 },
      { wch: 18 },
      { wch: 16 },
      { wch: 28 },
      { wch: 22 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ward_diet_book_records_db');
    XLSX.writeFile(wb, `Ward_Diet_Book_Report_${getTodayIso()}.xlsx`);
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

      pdf.save(`Ward_Diet_Book_Report_${getTodayIso()}.pdf`);
    } catch (err) {
      console.error('Error generating A4 Portrait PDF:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // ============================================================================
  // REPORT VIEWER EXPORTS: 3. DATABASE BACKUP (.sql / .json)
  // ============================================================================
  const handleDownloadDbBackupSql = () => {
    const esc = (val) => String(val ?? '').replace(/'/g, "''");
    const lines = [
      `-- ====================================================================`,
      `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM - WARD DIET BOOK ISOLATED DB BACKUP`,
      `-- Database Table: ward_diet_book_records_db`,
      `-- Storage Policy: Permanent Record Storage (Photos Auto-Delete After 39 Hours 59 Minutes)`,
      `-- Backup Date: ${new Date().toLocaleString('en-IN')}`,
      `-- Total Saved Records: ${dbRecords.length}`,
      `-- ====================================================================`,
      ``,
      `CREATE TABLE IF NOT EXISTS ward_diet_book_records_db (`,
      `  id BIGSERIAL PRIMARY KEY,`,
      `  diet_date VARCHAR(32) NOT NULL,`,
      `  ward_name VARCHAR(255) NOT NULL,`,
      `  staff_nurse_name VARCHAR(255) DEFAULT '',`,
      `  diet_count INTEGER NOT NULL DEFAULT 0,`,
      `  egg_count INTEGER NOT NULL DEFAULT 0,`,
      `  total_patient INTEGER NOT NULL DEFAULT 0,`,
      `  self_diet INTEGER NOT NULL DEFAULT 0,`,
      `  diet_remarks TEXT DEFAULT '',`,
      `  ward_diet_book_photo TEXT DEFAULT '',`,
      `  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,`,
      `  UNIQUE (diet_date, ward_name)`,
      `);`,
      ``
    ];

    dbRecords.forEach((r) => {
      lines.push(
        `INSERT INTO ward_diet_book_records_db (diet_date, ward_name, staff_nurse_name, diet_count, egg_count, total_patient, self_diet, diet_remarks, ward_diet_book_photo, created_at) VALUES ('${esc(
          r.diet_date
        )}', '${esc(r.ward_name)}', '${esc(r.staff_nurse_name)}', ${Number(r.diet_count) || 0}, ${
          Number(r.egg_count) || 0
        }, ${Number(r.total_patient) || 0}, ${Number(r.self_diet) || 0}, '${esc(r.diet_remarks)}', '${esc(
          r.ward_diet_book_photo
        )}', '${esc(r.created_at)}') ON CONFLICT (diet_date, ward_name) DO UPDATE SET staff_nurse_name = EXCLUDED.staff_nurse_name, diet_count = EXCLUDED.diet_count, egg_count = EXCLUDED.egg_count, total_patient = EXCLUDED.total_patient, self_diet = EXCLUDED.self_diet, diet_remarks = EXCLUDED.diet_remarks;`
      );
    });

    const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ward_diet_book_records_db_backup_${getTodayIso()}.sql`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintA4Portrait = () => {
    window.print();
  };

  const handleBackNavigation = () => {
    if (photoPreviewModal) {
      setPhotoPreviewModal(null);
      return;
    }
    if (showAddWardModal) {
      setShowAddWardModal(false);
      return;
    }
    if (duplicateConfirmModal) {
      setDuplicateConfirmModal(null);
      return;
    }
    if (showReportViewer) {
      setShowReportViewer(false);
      return;
    }
    if (onClose) {
      onClose();
    } else if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/departments');
    }
  };

  // Reusable Staff Nurse Name Input (C: Mouse Click Only + Real-Time Auto Suggestion + Title Case)
  const renderStaffNurseAutoSuggestInput = (maxWidthVal = '215px') => (
    <div
      ref={nurseSuggestionBoxRef}
      style={{
        position: 'relative',
        flex: 1,
        maxWidth: maxWidthVal
      }}
    >
      <input
        ref={ref2Nurse}
        type="text"
        list="gh-ward-diet-book-nurse-list"
        autoComplete="off"
        value={formStaffNurseName}
        placeholder="(Optional - Type Nurse Name)"
        onFocus={() => setShowNurseSuggestions(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === 'Enter') {
            if (e.key === 'Enter') e.preventDefault();
            setShowNurseSuggestions(false);
          }
        }}
        onChange={(e) => {
          setFormStaffNurseName(formatGlobalTitleCase(e.target.value));
          setShowNurseSuggestions(true);
        }}
        style={{
          width: '100%',
          padding: '0.48rem 0.65rem',
          fontSize: '0.94rem',
          fontWeight: 800,
          borderRadius: '8px',
          border: '1.5px solid #94a3b8',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          boxSizing: 'border-box'
        }}
      />

      {/* Custom Interactive Auto-Suggestion Dropdown List */}
      {showNurseSuggestions && matchingNurseSuggestions.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            backgroundColor: '#ffffff',
            border: '2px solid #2563eb',
            borderRadius: '8px',
            boxShadow: '0 10px 24px rgba(15, 23, 42, 0.22)',
            maxHeight: '185px',
            overflowY: 'auto',
            zIndex: 999
          }}
        >
          <div
            style={{
              padding: '0.28rem 0.6rem',
              fontSize: '0.7rem',
              fontWeight: 900,
              backgroundColor: '#eff6ff',
              color: '#1e3a8a',
              borderBottom: '1px solid #bfdbfe'
            }}
          >
            👩‍⚕️ Saved Staff Nurse Suggestions ({matchingNurseSuggestions.length})
          </div>
          {matchingNurseSuggestions.map((nurseName) => (
            <button
              key={nurseName}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setFormStaffNurseName(formatGlobalTitleCase(nurseName));
                setShowNurseSuggestions(false);
              }}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '0.45rem 0.65rem',
                border: 'none',
                borderBottom: '1px solid #f1f5f9',
                backgroundColor:
                  formStaffNurseName.trim().toLowerCase() === nurseName.toLowerCase()
                    ? '#dbeafe'
                    : '#ffffff',
                color: '#0f172a',
                fontWeight: 800,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'block'
              }}
            >
              {nurseName}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  // Reusable DD/MM/YYYY Date Picker Box (A: Mouse Click Only)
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
        data-case="none"
        value={dateInputText}
        placeholder="DD/MM/YYYY"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleDateTextBlur();
          }
        }}
        onBlur={handleDateTextBlur}
        onChange={(e) => {
          const val = e.target.value;
          setDateInputText(val);
          const iso = parseSlashToIso(val);
          if (iso) {
            setSelectedDate(iso);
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

  // Reusable Photo Upload Content
  const renderPhotoUploadSectionContent = () => (
    <div className="wdb-photo-grid">
      {/* Left Dashed Upload Box */}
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
          onKeyDown={(e) => handleEnterKeyMove(e, 10)}
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          style={{
            background: 'linear-gradient(180deg, #1d4ed8 0%, #0b3b8c 100%)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '10px',
            padding: isMobileMode ? '0.6rem 1.25rem' : '0.55rem 1.25rem',
            fontWeight: 900,
            fontSize: '0.94rem',
            lineHeight: 1.25,
            cursor: 'pointer',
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
                  ✅ Photo Ready
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#15803d' }}>
                  Ready to Save &amp; Lock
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
          disabled={isSaving}
          onKeyDown={(e) => handleEnterKeyMove(e, 11)}
          onClick={() => executeSaveRecordToDb(false)}
          style={{
            background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
            color: '#ffffff',
            border: '2px solid #14532d',
            borderRadius: '10px',
            padding: '0.55rem 1.4rem',
            fontWeight: 900,
            fontSize: '0.96rem',
            cursor: isSaving ? 'wait' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            boxShadow: '0 4px 10px rgba(21, 128, 61, 0.3)'
          }}
        >
          <span>💾</span>
          <span>{isSaving ? 'Saving...' : 'Save & Lock'}</span>
        </button>

        {/* 12: Clear */}
        <button
          ref={ref12ClearBtn}
          type="button"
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
            cursor: 'pointer',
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

  // Modern Android App Bottom Bar
  const renderAndroidMobileBottomBar = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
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

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.55fr 1fr 1fr',
          gap: '0.55rem',
          alignItems: 'stretch'
        }}
      >
        <button
          ref={ref11SaveBtn}
          type="button"
          disabled={isSaving}
          onKeyDown={(e) => handleEnterKeyMove(e, 11)}
          onClick={() => executeSaveRecordToDb(false)}
          style={{
            background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
            color: '#ffffff',
            border: '2px solid #14532d',
            borderRadius: '12px',
            padding: '0.72rem 0.75rem',
            fontWeight: 900,
            fontSize: '1.02rem',
            cursor: isSaving ? 'wait' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            boxShadow: '0 4px 12px rgba(21, 128, 61, 0.32)'
          }}
        >
          <span>💾</span>
          <span>{isSaving ? 'Saving...' : 'Save & Lock'}</span>
        </button>

        <button
          ref={ref12ClearBtn}
          type="button"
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
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem'
          }}
        >
          <span>↻</span>
          <span>Clear</span>
        </button>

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

  // Helper for numeric input change & focus behavior (starts at 0, allows typing directly, and auto-updates Total Patient = Diet Count + Self Diet)
  const handleManualCountChange = (setter) => (e) => {
    const raw = e.target.value;
    let nextNum = 0;
    if (raw === '') {
      setter('');
      nextNum = 0;
    } else {
      const cleaned = String(raw).replace(/[^0-9]/g, '');
      nextNum = cleaned === '' ? 0 : parseInt(cleaned, 10);
      setter(nextNum);
    }

    if (setter === setFormDietCount) {
      setFormTotalPatient(nextNum + parseManualCountInput(formSelfDietCount));
    } else if (setter === setFormSelfDietCount) {
      setFormTotalPatient(parseManualCountInput(formDietCount) + nextNum);
    }
  };

  const handleManualCountBlur = (currentVal, setter) => () => {
    if (currentVal === '' || currentVal === null || isNaN(parseInt(currentVal, 10))) {
      setter(0);
    }
  };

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

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handlePhotoUploadFile}
        style={{ display: 'none' }}
      />

      {/* Native HTML5 Datalist fallback for Staff Nurse Auto-Suggestions (Unique Names from ward_diet_book_records_db) */}
      <datalist id="gh-ward-diet-book-nurse-list">
        {uniqueNurseSuggestions.map((nurse) => (
          <option key={nurse} value={nurse} />
        ))}
      </datalist>

      {/* =====================================================================
          MAIN CARD CONTAINER (Unchanged Visual UI Design)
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
        {/* TOP HEADER BAR */}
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

            <div
              style={{
                width: '1.5px',
                height: '42px',
                backgroundColor: 'rgba(255,255,255,0.45)',
                flexShrink: 0
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
              <button
                type="button"
                onClick={openReportViewerAndSync}
                title="Open Ward Diet Book Master DB File (ward_diet_book_records_db)"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  color: '#ffffff'
                }}
              >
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
                <div style={{ lineHeight: 1.15, textAlign: 'left' }}>
                  <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#ffffff' }}>Hospital</div>
                  <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#fde047' }}>DB File</div>
                </div>
              </button>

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

              <RedCloseButton
                onClick={handleBackNavigation}
                title="Close Ward Diet Book & Return to Previous Screen"
              />
            </div>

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
                    openReportViewerAndSync();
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
                  📊 View Report / DB File (`ward_diet_book_records_db`)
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
                onClick={openReportViewerAndSync}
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

              <button
                type="button"
                onClick={openReportViewerAndSync}
                title="Click to open Ward Diet Book Master DB File (ward_diet_book_records_db)"
                style={{
                  background: 'linear-gradient(135deg, #6d28d9 0%, #4c1d95 100%)',
                  color: '#ffffff',
                  border: '2px solid #ffffff',
                  borderRadius: '999px',
                  padding: '0.38rem 0.9rem',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.22)'
                }}
              >
                <span>🗄️</span>
                <span>DB File ({dbRecords.length})</span>
              </button>

              <button
                type="button"
                onClick={openReportViewerAndSync}
                title="Click to open Ward Diet Book Master DB File (ward_diet_book_records_db)"
                style={{
                  backgroundColor: '#ffffff',
                  color: '#0b2b66',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.38rem 0.85rem',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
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
              </button>

              <RedCloseButton
                onClick={handleBackNavigation}
                title="Close Ward Diet Book & Return to Previous Screen"
              />
            </div>
          </div>
        )}

        {/* =====================================================================
            MODE 1: MODERN ANDROID MOBILE APP UI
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
                onClick={() => setShowReportViewer(true)}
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
                <span>View Report ({dbRecords.length})</span>
              </button>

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

            {/* Step-by-Step Progress Indicator (1/5 to 5/5) */}
            <div
              style={{
                position: 'relative',
                padding: '0.25rem 0.25rem 0.15rem 0.25rem',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between'
              }}
            >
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

            {existingRecordForWardAndDate && (
              <div
                style={{
                  backgroundColor: '#eff6ff',
                  border: '1.5px solid #3b82f6',
                  borderRadius: '10px',
                  color: '#1e3a8a',
                  padding: '0.45rem 0.75rem',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  flexWrap: 'wrap'
                }}
              >
                <span>
                  ℹ️ Saved record exists for {selectedWard} ({formatIsoToSlash(selectedDate)}): Diet {existingRecordForWardAndDate.diet_count}, Egg {existingRecordForWardAndDate.egg_count}, Total Patient {existingRecordForWardAndDate.total_patient}
                </span>
                <button
                  type="button"
                  onClick={() => handleLoadExistingRecordIntoForm(existingRecordForWardAndDate)}
                  style={{
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.22rem 0.6rem',
                    fontSize: '0.74rem',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  Load Record
                </button>
              </div>
            )}

            {/* ACCORDION 1: Diet Date */}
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
                overflow: 'visible'
              }}
            >
              {renderAndroidAccordionHeader(
                2,
                '🏥',
                'Ward & Staff Nurse Details',
                `${selectedWard}${existingRecordForWardAndDate ? ' ✓' : ''}`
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
                        const hasSaved = dbRecords.some((r) => r.diet_date === selectedDate && r.ward_name === w);
                        return (
                          <option key={w} value={w}>
                            {w} {hasSaved ? '✓' : ''}
                          </option>
                        );
                      })}
                      <option value="__ADD_NEW_WARD__">+ Others (பிற வார்டு சேர்க்க)</option>
                    </select>
                  </div>

                  {/* Staff Nurse Name (Manual Typing + Auto Suggestion) */}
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
                      <span style={{ fontSize: '1.15rem' }}>👩‍⚕️</span>
                      <span>
                        Staff Nurse Name /
                        <br />
                        செவிலியர் பெயர்
                      </span>
                    </label>

                    {renderStaffNurseAutoSuggestInput('230px')}
                  </div>
                </div>
              )}
            </div>

            {/* ACCORDION 3: Diet Counts (Manual Inputs starting at 0, No Auto-Calculation) */}
            <div
              style={{
                border: '1.5px solid #bfd7f6',
                borderRadius: '12px',
                backgroundColor: '#f8fafc',
                overflow: 'hidden'
              }}
            >
              {renderAndroidAccordionHeader(
                3,
                '🍴',
                'Diet Counts',
                `Diet: ${parseManualCountInput(formDietCount)} | Tot: ${parseManualCountInput(formTotalPatient)}`
              )}

              {openAccordionSteps[3] && (
                <div
                  style={{
                    padding: '0.6rem 0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    borderTop: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff'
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
                      value={formDietCount}
                      onFocus={(e) => e.target.select()}
                      onBlur={handleManualCountBlur(formDietCount, setFormDietCount)}
                      onKeyDown={(e) => handleEnterKeyMove(e, 5)}
                      onChange={handleManualCountChange(setFormDietCount)}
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
                      value={formEggCount}
                      onFocus={(e) => e.target.select()}
                      onBlur={handleManualCountBlur(formEggCount, setFormEggCount)}
                      onKeyDown={(e) => handleEnterKeyMove(e, 6)}
                      onChange={handleManualCountChange(setFormEggCount)}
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

                  {/* Total Patient (Manual Editable Input!) */}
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
                      <span style={{ fontSize: '1.15rem' }}>👥</span>
                      <span>
                        Total Patient /
                        <br />
                        மொத்த நோயாளிகள் <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>

                    <input
                      ref={ref8TotalPatient}
                      type="number"
                      min="0"
                      value={formTotalPatient}
                      onFocus={(e) => e.target.select()}
                      onBlur={handleManualCountBlur(formTotalPatient, setFormTotalPatient)}
                      onKeyDown={(e) => handleEnterKeyMove(e, 8)}
                      onChange={handleManualCountChange(setFormTotalPatient)}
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

                  {/* Self Diet */}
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
                      value={formSelfDietCount}
                      onFocus={(e) => e.target.select()}
                      onBlur={handleManualCountBlur(formSelfDietCount, setFormSelfDietCount)}
                      onKeyDown={(e) => handleEnterKeyMove(e, 7)}
                      onChange={handleManualCountChange(setFormSelfDietCount)}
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
                </div>
              )}
            </div>

            {/* ACCORDION 4: Diet Remarks */}
            <div
              style={{
                border: '1.5px solid #bfd7f6',
                borderRadius: '12px',
                backgroundColor: '#f8fafc',
                overflow: 'hidden'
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
                    backgroundColor: '#ffffff'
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

                  <input
                    ref={ref9Remarks}
                    type="text"
                    value={formDietRemarks}
                    onChange={(e) => setFormDietRemarks(formatGlobalTitleCase(e.target.value))}
                    placeholder="Diet Remarks / உணவு குறிப்பு"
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
                  />
                </div>
              )}
            </div>

            {/* ACCORDION 5: Ward Diet Book Photo */}
            <div
              style={{
                border: '1.5px solid #93c5fd',
                borderRadius: '12px',
                backgroundColor: '#ffffff',
                overflow: 'hidden'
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
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      fontWeight: 900,
                      fontSize: '0.9rem',
                      color: '#0f172a',
                      marginBottom: '0.6rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.25rem' }}>📷</span>
                      <span>
                        Ward Diet Book Photo / வார்டு டயட் புத்தகம் புகைப்படம்
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={openReportViewerAndSync}
                      style={{
                        backgroundColor: '#6d28d9',
                        color: '#ffffff',
                        border: '2px solid #c4b5fd',
                        borderRadius: '8px',
                        padding: '0.32rem 0.75rem',
                        fontWeight: 900,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 6px rgba(109, 40, 217, 0.25)'
                      }}
                    >
                      🗄️ DB File ({dbRecords.length})
                    </button>
                  </div>

                  {renderPhotoUploadSectionContent()}
                </div>
              )}
            </div>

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

                {/* Dual Mode Tick Box Selector */}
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
                  margin: '0.5rem 1.25rem 0 1.25rem',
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
                  margin: '0.5rem 1.25rem 0 1.25rem',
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

            {existingRecordForWardAndDate && (
              <div
                style={{
                  margin: '0.5rem 1.25rem 0 1.25rem',
                  backgroundColor: '#eff6ff',
                  border: '1.5px solid #3b82f6',
                  borderRadius: '10px',
                  color: '#1e3a8a',
                  padding: '0.45rem 0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  fontWeight: 800,
                  fontSize: '0.83rem'
                }}
              >
                <span>
                  ℹ️ Saved record exists in <code>ward_diet_book_records_db</code> for <strong>{selectedWard}</strong> on{' '}
                  <strong>{formatIsoToSlash(selectedDate)}</strong> (Nurse: {existingRecordForWardAndDate.staff_nurse_name || '—'}, Diet:{' '}
                  {existingRecordForWardAndDate.diet_count}, Egg: {existingRecordForWardAndDate.egg_count}, Total Patient:{' '}
                  {existingRecordForWardAndDate.total_patient}, Self Diet: {existingRecordForWardAndDate.self_diet})
                </span>
                <button
                  type="button"
                  onClick={() => handleLoadExistingRecordIntoForm(existingRecordForWardAndDate)}
                  style={{
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.28rem 0.75rem',
                    fontSize: '0.78rem',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  Load Saved Values
                </button>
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

                {/* FIELD 2: Ward Name / வார்டு பெயர் * */}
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
                        const hasSaved = dbRecords.some((r) => r.diet_date === selectedDate && r.ward_name === w);
                        return (
                          <option key={w} value={w}>
                            {w} {hasSaved ? '✓' : ''}
                          </option>
                        );
                      })}
                      <option value="__ADD_NEW_WARD__">+ Others (பிற வார்டு சேர்க்க)</option>
                    </select>
                  </div>
                </div>

                {/* FIELD 3: Staff Nurse Name / செவிலியர் பெயர் (Manual Text Input + Auto Suggestion) */}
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

                  {renderStaffNurseAutoSuggestInput('215px')}
                </div>

                {/* FIELD 4: Diet Count / உணவு எண்ணிக்கை * (Starts at 0, Manual Entry) */}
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
                    value={formDietCount}
                    onFocus={(e) => e.target.select()}
                    onBlur={handleManualCountBlur(formDietCount, setFormDietCount)}
                    onKeyDown={(e) => handleEnterKeyMove(e, 5)}
                    onChange={handleManualCountChange(setFormDietCount)}
                    style={{
                      flex: 1,
                      maxWidth: '235px',
                      padding: '0.48rem 0.65rem',
                      fontSize: '1.05rem',
                      fontWeight: 900,
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* FIELD 5: Egg Count / முட்டை எண்ணிக்கை * (Starts at 0, Manual Entry) */}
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
                    value={formEggCount}
                    onFocus={(e) => e.target.select()}
                    onBlur={handleManualCountBlur(formEggCount, setFormEggCount)}
                    onKeyDown={(e) => handleEnterKeyMove(e, 6)}
                    onChange={handleManualCountChange(setFormEggCount)}
                    style={{
                      flex: 1,
                      maxWidth: '215px',
                      padding: '0.48rem 0.65rem',
                      fontSize: '1.05rem',
                      fontWeight: 900,
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* FIELD 6: Total Patient / மொத்த நோயாளிகள் * (Starts at 0, Manual Entry — NO Auto Update!) */}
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
                    type="number"
                    min="0"
                    value={formTotalPatient}
                    onFocus={(e) => e.target.select()}
                    onBlur={handleManualCountBlur(formTotalPatient, setFormTotalPatient)}
                    onKeyDown={(e) => handleEnterKeyMove(e, 8)}
                    onChange={handleManualCountChange(setFormTotalPatient)}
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

                {/* FIELD 7: Self Diet / சுய உணவு * (Starts at 0, Manual Entry) */}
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
                    value={formSelfDietCount}
                    onFocus={(e) => e.target.select()}
                    onBlur={handleManualCountBlur(formSelfDietCount, setFormSelfDietCount)}
                    onKeyDown={(e) => handleEnterKeyMove(e, 7)}
                    onChange={handleManualCountChange(setFormSelfDietCount)}
                    style={{
                      flex: 1,
                      maxWidth: '215px',
                      padding: '0.48rem 0.65rem',
                      fontSize: '1.05rem',
                      fontWeight: 900,
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* FIELD 8: Diet Remarks / உணவு குறிப்பு * */}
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

                  <input
                    ref={ref9Remarks}
                    type="text"
                    value={formDietRemarks}
                    onChange={(e) => setFormDietRemarks(formatGlobalTitleCase(e.target.value))}
                    placeholder="Diet Remarks / உணவு குறிப்பு"
                    style={{
                      flex: 1,
                      maxWidth: '235px',
                      padding: '0.48rem 0.65rem',
                      fontSize: '0.92rem',
                      fontWeight: 800,
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* SUMMARY PILL BAR (Displays exact user-entered manual values without automatic count alteration) */}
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
                <span>Diet Count: {parseManualCountInput(formDietCount)}</span>
                <span>|</span>
                <span>Egg Count: {parseManualCountInput(formEggCount)}</span>
                <span>|</span>
                <span>Self Diet: {parseManualCountInput(formSelfDietCount)}</span>
                <span>|</span>
                <span>Total Diet: {parseManualCountInput(formDietCount)}</span>
                <span>|</span>
                <span>Total Self: {parseManualCountInput(formSelfDietCount)}</span>
                <span>|</span>
                <span style={{ color: '#15803d', fontSize: '0.9rem' }}>
                  Total Patient: {parseManualCountInput(formTotalPatient)}
                </span>
              </div>

              {/* FIELD 9: WARD DIET BOOK PHOTO */}
              <div
                style={{
                  marginTop: '0.75rem',
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '12px',
                  padding: '0.85rem 1rem'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    fontWeight: 900,
                    fontSize: '0.98rem',
                    color: '#0f172a',
                    marginBottom: '0.65rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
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

                  {/* DB File Button right above the Picture / Photo box */}
                  <button
                    type="button"
                    onClick={openReportViewerAndSync}
                    title="Open Ward Diet Book Independent Master Database & Backup (ward_diet_book_records_db)"
                    style={{
                      backgroundColor: '#6d28d9',
                      color: '#ffffff',
                      border: '2px solid #c4b5fd',
                      borderRadius: '8px',
                      padding: '0.38rem 0.9rem',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 8px rgba(109, 40, 217, 0.28)'
                    }}
                  >
                    🗄️ DB File & Backup ({dbRecords.length})
                  </button>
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
          DUPLICATE RECORD PREVENTION & UPDATE CONFIRMATION MODAL
      ===================================================================== */}
      {duplicateConfirmModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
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
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              border: '3px solid #d97706',
              overflow: 'hidden',
              boxShadow: '0 20px 45px rgba(0,0,0,0.4)'
            }}
          >
            <div
              style={{
                background: 'linear-gradient(90deg, #b45309 0%, #d97706 100%)',
                color: '#ffffff',
                padding: '0.75rem 1.15rem',
                fontWeight: 900,
                fontSize: '1.02rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem'
              }}
            >
              <span>⚠️ Duplicate Record Prevention / ஏற்கனவே பதிவு உள்ளது</span>
              <RedCloseButton onClick={() => setDuplicateConfirmModal(null)} title="Close" />
            </div>

            <div style={{ padding: '1.15rem', fontSize: '0.9rem', color: '#0f172a', lineHeight: 1.5 }}>
              <div style={{ fontWeight: 900, marginBottom: '0.6rem', color: '#92400e' }}>
                <strong>{duplicateConfirmModal.newPayload.ward_name}</strong> மற்றும் தேதி{' '}
                <strong>{formatIsoToSlash(duplicateConfirmModal.newPayload.diet_date)}</strong> ஆகியவற்றுக்கான பதிவு ஏற்கனவே{' '}
                <code>ward_diet_book_records_db</code>-ல் உள்ளது.
              </div>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '0.65rem 0.85rem',
                  marginBottom: '0.75rem',
                  fontSize: '0.84rem',
                  fontWeight: 800
                }}
              >
                <div>
                  📌 <strong>Existing Record:</strong> Nurse: {duplicateConfirmModal.existingRecord?.staff_nurse_name || '—'} | Diet:{' '}
                  {duplicateConfirmModal.existingRecord?.diet_count ?? 0} | Egg:{' '}
                  {duplicateConfirmModal.existingRecord?.egg_count ?? 0} | Total Patient:{' '}
                  {duplicateConfirmModal.existingRecord?.total_patient ?? 0} | Self Diet:{' '}
                  {duplicateConfirmModal.existingRecord?.self_diet ?? 0}
                </div>
                <div style={{ marginTop: '0.35rem', color: '#15803d' }}>
                  ✏️ <strong>New Values:</strong> Nurse: {duplicateConfirmModal.newPayload.staff_nurse_name || '—'} | Diet:{' '}
                  {duplicateConfirmModal.newPayload.diet_count} | Egg: {duplicateConfirmModal.newPayload.egg_count} | Total Patient:{' '}
                  {duplicateConfirmModal.newPayload.total_patient} | Self Diet: {duplicateConfirmModal.newPayload.self_diet}
                </div>
              </div>
              <div style={{ fontWeight: 800 }}>
                ஏற்கனவே உள்ள பதிவை புதிய விவரங்களுடன் Update செய்ய விரும்புகிறீர்களா? / Do you want to update the existing record?
              </div>
            </div>

            <div
              style={{
                padding: '0.75rem 1.15rem',
                backgroundColor: '#f1f5f9',
                borderTop: '1px solid #cbd5e1',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.6rem'
              }}
            >
              <button
                type="button"
                onClick={() => setDuplicateConfirmModal(null)}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '8px',
                  border: '1.5px solid #64748b',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  fontWeight: 900,
                  cursor: 'pointer'
                }}
              >
                Cancel (ரத்து)
              </button>
              <button
                type="button"
                onClick={() => executeSaveRecordToDb(true)}
                style={{
                  padding: '0.5rem 1.15rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  fontWeight: 900,
                  cursor: 'pointer'
                }}
              >
                ✔ Confirm Update (பதிவை புதுப்பி)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          REQUIREMENT 7 & 8: INDEPENDENT REPORT MODULE (`ward_diet_book_records_db`)
          Features:
          - Date-wise Search
          - Ward-wise Search
          - Staff Nurse-wise Search
          - Monthly Report
          - View Saved Records
          - Uploaded Photo View
          - Excel Download & PDF Download & DB Backup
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
              maxWidth: '1240px',
              width: '100%',
              maxHeight: '94vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '3px solid #0b2b66',
              boxShadow: '0 20px 45px rgba(0,0,0,0.4)'
            }}
          >
            {/* Report Header */}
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
                  📖 Ward Diet Book – Independent Report Module (`ward_diet_book_records_db`)
                </div>
                <div style={{ fontSize: '0.76rem', color: '#bae6fd', fontWeight: 700 }}>
                  100% Isolated Database • Permanent Record Storage • Total Saved Records: {dbRecords.length}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  style={{
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.44rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  📥 Excel Download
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
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  {isExportingPdf ? '⏳ Exporting...' : '📄 PDF Download'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadDbBackupSql}
                  style={{
                    backgroundColor: '#6d28d9',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.44rem 0.9rem',
                    fontWeight: 900,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  💾 DB Backup (.sql)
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
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  🖨️ Print
                </button>

                <RedCloseButton onClick={() => setShowReportViewer(false)} title="Close Report & DB Window" />
              </div>
            </div>

            {/* Filter Bar: Date-wise Search | Monthly Report | Ward-wise Search | Staff Nurse-wise Search */}
            <div
              style={{
                padding: '0.75rem 1.25rem',
                backgroundColor: '#eff6ff',
                borderBottom: '1.5px solid #bfdbfe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.65rem'
              }}
            >
              {/* Report Mode Tabs: All Saved Records | Date-wise Search | Monthly Report | RUN BUTTON */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setReportFilterMode('ALL')}
                  style={{
                    padding: '0.38rem 0.75rem',
                    borderRadius: '8px',
                    border: '1.5px solid #2563eb',
                    backgroundColor: reportFilterMode === 'ALL' ? '#1d4ed8' : '#ffffff',
                    color: reportFilterMode === 'ALL' ? '#ffffff' : '#1e3a8a',
                    fontWeight: 900,
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  📋 View All Saved ({dbRecords.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReportFilterMode('DATE')}
                  style={{
                    padding: '0.38rem 0.75rem',
                    borderRadius: '8px',
                    border: '1.5px solid #2563eb',
                    backgroundColor: reportFilterMode === 'DATE' ? '#1d4ed8' : '#ffffff',
                    color: reportFilterMode === 'DATE' ? '#ffffff' : '#1e3a8a',
                    fontWeight: 900,
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  📅 Date-wise Search
                </button>
                <button
                  type="button"
                  onClick={() => setReportFilterMode('MONTH')}
                  style={{
                    padding: '0.38rem 0.75rem',
                    borderRadius: '8px',
                    border: '1.5px solid #2563eb',
                    backgroundColor: reportFilterMode === 'MONTH' ? '#1d4ed8' : '#ffffff',
                    color: reportFilterMode === 'MONTH' ? '#ffffff' : '#1e3a8a',
                    fontWeight: 900,
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  🗓️ Monthly Report
                </button>

                {reportFilterMode === 'DATE' && (
                  <input
                    type="date"
                    value={reportFilterDate}
                    onChange={(e) => e.target.value && setReportFilterDate(e.target.value)}
                    style={{
                      padding: '0.36rem 0.6rem',
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      fontWeight: 900,
                      fontSize: '0.82rem'
                    }}
                  />
                )}

                {reportFilterMode === 'MONTH' && (
                  <input
                    type="month"
                    value={reportFilterMonth}
                    onChange={(e) => e.target.value && setReportFilterMonth(e.target.value)}
                    style={{
                      padding: '0.36rem 0.6rem',
                      borderRadius: '8px',
                      border: '2px solid #dc2626',
                      fontWeight: 900,
                      fontSize: '0.82rem'
                    }}
                  />
                )}

                {/* RUN BUTTON (Positioned right next to Monthly Report as requested in screenshot) */}
                <button
                  type="button"
                  onClick={handleRunReport}
                  disabled={isRunningReport}
                  title="Run Report & Fetch Saved Records from ward_diet_book_records_db"
                  style={{
                    padding: '0.4rem 1.05rem',
                    borderRadius: '8px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 3px 8px rgba(22, 163, 74, 0.32)'
                  }}
                >
                  <span>▶</span>
                  <span>{isRunningReport ? 'Running...' : 'Run'}</span>
                </button>

                {reportRunStatus && (
                  <span
                    style={{
                      backgroundColor: '#dcfce7',
                      color: '#166534',
                      border: '1.5px solid #4ade80',
                      borderRadius: '999px',
                      padding: '0.22rem 0.65rem',
                      fontSize: '0.75rem',
                      fontWeight: 900
                    }}
                  >
                    {reportRunStatus}
                  </span>
                )}
              </div>

              {/* Ward-wise Search & Staff Nurse-wise Search */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a' }}>🏥 Ward:</span>
                  <select
                    value={reportFilterWard}
                    onChange={(e) => setReportFilterWard(e.target.value)}
                    style={{
                      padding: '0.38rem 0.6rem',
                      borderRadius: '8px',
                      border: '1.5px solid #64748b',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      backgroundColor: '#ffffff'
                    }}
                  >
                    <option value="ALL">All Wards</option>
                    {wardList.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a' }}>👩‍⚕️ Nurse:</span>
                  <input
                    type="text"
                    list="gh-ward-diet-book-nurse-list"
                    value={reportFilterNurse}
                    onChange={(e) => setReportFilterNurse(e.target.value)}
                    placeholder="Search Nurse Name..."
                    style={{
                      padding: '0.38rem 0.65rem',
                      borderRadius: '8px',
                      border: '1.5px solid #64748b',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      width: '180px'
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Report Table Content */}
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
                    WARD DIET BOOK (BY WARD STAFF NURSE) – INDEPENDENT REPORT
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      fontSize: '0.86rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      marginTop: '6px'
                    }}
                  >
                    <span>
                      Filter:{' '}
                      {reportFilterMode === 'DATE'
                        ? `Date: ${formatIsoToSlash(reportFilterDate)}`
                        : reportFilterMode === 'MONTH'
                        ? `Month: ${reportFilterMonth}`
                        : 'All Saved Records (Permanent Record Storage)'}{' '}
                      | Ward: {reportFilterWard} | Nurse: {reportFilterNurse || 'All'}
                    </span>
                    <span>Printed On : {reportPrintedAt}</span>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#0b2b66', color: '#ffffff' }}>
                        <th style={{ border: '1px solid #334155', padding: '7px 5px', textAlign: 'center', width: '44px' }}>
                          Sl.No
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'center' }}>
                          Diet Date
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
                          Total Patient
                        </th>
                        <th style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          Self Diet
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
                      {filteredReportRecords.length === 0 ? (
                        <tr>
                          <td
                            colSpan={10}
                            style={{
                              border: '1px solid #64748b',
                              padding: '1.5rem',
                              textAlign: 'center',
                              fontWeight: 800,
                              color: '#64748b'
                            }}
                          >
                            No saved records found in <code>ward_diet_book_records_db</code> matching the selected filters.
                          </td>
                        </tr>
                      ) : (
                        filteredReportRecords.map((row, idx) => {
                          const d = Number(row.diet_count) || 0;
                          const e = Number(row.egg_count) || 0;
                          const s = Number(row.self_diet) || 0;
                          const rawT = Number(row.total_patient) || 0;
                          const t = rawT > 0 ? rawT : d + s;
                          const nurseDisplay = String(row.staff_nurse_name || '').trim() || 'Duty Staff Nurse';
                          const remarksDisplay = String(row.diet_remarks || '').trim() || 'Normal Diet';
                          const hasPhoto = Boolean(row.ward_diet_book_photo);
                          return (
                            <tr
                              key={`rv_${row.id}_${idx}`}
                              style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}
                            >
                              <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                                {idx + 1}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px 8px', textAlign: 'center', fontWeight: 900 }}>
                                {formatIsoToSlash(row.diet_date)}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px 8px', fontWeight: 900 }}>
                                {row.ward_name || 'M1 Ward'}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px 8px', fontWeight: 800, color: '#1e3a8a' }}>
                                {nurseDisplay}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                                {d}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                                {e}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 900, color: '#15803d' }}>
                                {t}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center', fontWeight: 800 }}>
                                {s}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px 8px', fontWeight: 700 }}>
                                {remarksDisplay}
                              </td>
                              <td style={{ border: '1px solid #64748b', padding: '6px', textAlign: 'center' }}>
                                {hasPhoto ? (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPhotoPreviewModal({
                                          wardName: row.ward_name,
                                          photo: {
                                            dataUrl: row.ward_diet_book_photo,
                                            uploadedAt: row.created_at
                                              ? new Date(row.created_at).toLocaleString('en-IN')
                                              : '—',
                                            expiresAtMs:
                                              (Number(row.photoUploadedAtMs) || Date.now()) + PHOTO_RETENTION_MS
                                          },
                                          dietDateSlash: formatIsoToSlash(row.diet_date)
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
                                      onClick={() =>
                                        handleDownloadStampedPhoto(
                                          row.ward_diet_book_photo,
                                          row.ward_name,
                                          row.diet_date
                                        )
                                      }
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
                                ) : (
                                  <span style={{ color: '#64748b', fontWeight: 700, fontSize: '0.78rem' }}>No Photo</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                      <tr style={{ backgroundColor: '#dbeafe', fontWeight: 900 }}>
                        <td colSpan={4} style={{ border: '1px solid #334155', padding: '7px 8px', textAlign: 'right' }}>
                          GRAND TOTAL (மொத்தம்) :
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.dietCount}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.eggCount}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.totalPatient}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: '7px 6px', textAlign: 'center' }}>
                          {reportGrandTotals.selfDietCount}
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
            WARD DIET BOOK (BY WARD STAFF NURSE) – INDEPENDENT REPORT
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
            <span>
              Filter:{' '}
              {reportFilterMode === 'DATE'
                ? `Date: ${formatIsoToSlash(reportFilterDate)}`
                : reportFilterMode === 'MONTH'
                ? `Month: ${reportFilterMonth}`
                : 'All Saved Records (Permanent Record Storage)'}{' '}
              | Ward: {reportFilterWard} | Nurse: {reportFilterNurse || 'All'}
            </span>
            <span>Printed On : {new Date().toLocaleString('en-IN')}</span>
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
          <thead>
            <tr style={{ backgroundColor: '#0b2b66', color: '#ffffff' }}>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center', width: '36px' }}>Sl.No</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'center' }}>Diet Date</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Ward Name</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Staff Nurse Name</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Diet Count</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Egg Count</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Patient</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Self Diet</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Diet Remarks</th>
            </tr>
          </thead>
          <tbody>
            {filteredReportRecords.map((row, idx) => {
              const d = Number(row.diet_count) || 0;
              const e = Number(row.egg_count) || 0;
              const s = Number(row.self_diet) || 0;
              const rawT = Number(row.total_patient) || 0;
              const t = rawT > 0 ? rawT : d + s;
              const nurseDisplay = String(row.staff_nurse_name || '').trim() || 'Duty Staff Nurse';
              const remarksDisplay = String(row.diet_remarks || '').trim() || 'Normal Diet';
              return (
                <tr key={`pr_${row.id}_${idx}`}>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', textAlign: 'center', fontWeight: 800 }}>
                    {formatIsoToSlash(row.diet_date)}
                  </td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 800 }}>{row.ward_name || 'M1 Ward'}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 700 }}>{nurseDisplay}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>
                    {d}
                  </td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>
                    {e}
                  </td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 900 }}>
                    {t}
                  </td>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 800 }}>
                    {s}
                  </td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 700 }}>{remarksDisplay}</td>
                </tr>
              );
            })}
            <tr style={{ backgroundColor: '#e2e8f0', fontWeight: 900 }}>
              <td colSpan={4} style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'right' }}>
                GRAND TOTAL (மொத்தம்) :
              </td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.dietCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.eggCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.totalPatient}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{reportGrandTotals.selfDietCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px' }} />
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
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginBottom: '0.75rem'
              }}
            >
              <h3 style={{ margin: 0, fontWeight: 900, color: '#1e3a8a', fontSize: '1rem' }}>
                + Add Ward Name (பிற வார்டு பெயர் சேர்க்க)
              </h3>
              <RedCloseButton onClick={() => setShowAddWardModal(false)} title="Close" />
            </div>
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
                      photoPreviewModal.photo.dataUrl,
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
                <RedCloseButton onClick={() => setPhotoPreviewModal(null)} title="Close Photo Preview" />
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
