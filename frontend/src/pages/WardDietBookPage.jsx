import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const STORAGE_KEY_RECORDS = 'gh_ward_diet_book_records_v1';
const STORAGE_KEY_META = 'gh_ward_diet_book_meta_v1';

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

export const DEFAULT_SEVILYAR_LIST = [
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

const INITIAL_SAMPLE_WARDS = [
  { wardName: 'M1 Ward', sevilyarName: 'Tmt. R. Tamilchelvi', dietCount: 0, eggCount: 0, selfDietCount: 0, photos: [] },
  { wardName: 'F2 Ward', sevilyarName: 'Tmt. R. Tamilchelvi', dietCount: 0, eggCount: 0, selfDietCount: 0, photos: [] },
  { wardName: 'Labour Ward', sevilyarName: 'Tmt. R. Tamilchelvi', dietCount: 0, eggCount: 0, selfDietCount: 0, photos: [] },
  { wardName: 'Children Ward', sevilyarName: 'Tmt. R. Tamilchelvi', dietCount: 0, eggCount: 0, selfDietCount: 0, photos: [] },
  { wardName: 'Eye Ward', sevilyarName: 'Tmt. R. Tamilchelvi', dietCount: 0, eggCount: 0, selfDietCount: 0, photos: [] }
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

// Compress uploaded image so up to 20 photos fit smoothly in localStorage & database
const compressImageFile = (file, maxWidth = 900, quality = 0.72) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({
          id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || 'diet_note.jpg',
          dataUrl,
          uploadedAt: new Date().toLocaleString('en-IN')
        });
      };
      img.onerror = () => {
        resolve({
          id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || 'diet_note.jpg',
          dataUrl: e.target.result,
          uploadedAt: new Date().toLocaleString('en-IN')
        });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
};

export default function WardDietBookPage({ isModal = false, onClose = null }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const printReportRef = useRef(null);
  const printMonthlyRef = useRef(null);

  // Detect Android / Mobile screen size for automatic Full-Screen Sequential Workflow
  const [isMobileViewport, setIsMobileViewport] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth <= 900 : false;
  });

  // View mode: 'MOBILE_STEPS' (100vw x 100dvh 1-screen-at-a-time sequential workflow) or 'DESKTOP_FULL'
  const [viewMode, setViewMode] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      return 'MOBILE_STEPS';
    }
    return 'DESKTOP_FULL';
  });

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 900;
      setIsMobileViewport(mobile);
      if (mobile) {
        setViewMode('MOBILE_STEPS');
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sequential Workflow Step: 1..5
  const [activeStep, setActiveStep] = useState(1);

  // Selected Date
  const [selectedDate, setSelectedDate] = useState(() => {
    return localStorage.getItem('gh_diet_selected_date') || getTodayIso();
  });

  // Meta: Custom Wards & Sevilyar Names
  const [wardList, setWardList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_META) || '{}');
      if (Array.isArray(saved.wards) && saved.wards.length > 0) {
        return Array.from(new Set([...DEFAULT_WARD_LIST, ...saved.wards]));
      }
    } catch (e) {}
    return DEFAULT_WARD_LIST;
  });

  const [sevilyarList, setSevilyarList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_META) || '{}');
      if (Array.isArray(saved.sevilyars) && saved.sevilyars.length > 0) {
        return Array.from(new Set([...DEFAULT_SEVILYAR_LIST, ...saved.sevilyars]));
      }
    } catch (e) {}
    return DEFAULT_SEVILYAR_LIST;
  });

  // All Date Records Map: { [dateIso]: [ { wardName, sevilyarName, dietCount, eggCount, selfDietCount, photos, updatedAt } ] }
  const [allRecordsByDate, setAllRecordsByDate] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RECORDS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  });

  // Current Form Selection
  const [selectedWard, setSelectedWard] = useState('M1 Ward');
  const [selectedSevilyar, setSelectedSevilyar] = useState('Tmt. R. Tamilchelvi');
  const [formDietCount, setFormDietCount] = useState(0);
  const [formEggCount, setFormEggCount] = useState(0);
  const [formSelfDietCount, setFormSelfDietCount] = useState(0);
  const [formPhotos, setFormPhotos] = useState([]);

  // Modals
  const [showAddWardModal, setShowAddWardModal] = useState(false);
  const [newWardInput, setNewWardInput] = useState('');
  const [showAddSevilyarModal, setShowAddSevilyarModal] = useState(false);
  const [newSevilyarInput, setNewSevilyarInput] = useState('');
  const [photoPreviewModal, setPhotoPreviewModal] = useState(null); // { wardName, photos, activeIdx }
  const [showMonthlyReportModal, setShowMonthlyReportModal] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => String(new Date().getMonth() + 1).padStart(2, '0'));
  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()));
  const [statusBanner, setStatusBanner] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Get rows for current selectedDate
  const currentWardRows = useMemo(() => {
    const existing = allRecordsByDate[selectedDate];
    if (Array.isArray(existing) && existing.length > 0) {
      return existing;
    }
    return INITIAL_SAMPLE_WARDS.map((w) => ({ ...w }));
  }, [allRecordsByDate, selectedDate]);

  // Synchronize current form fields whenever selectedDate or selectedWard changes
  useEffect(() => {
    const match = currentWardRows.find((r) => r.wardName === selectedWard);
    if (match) {
      setSelectedSevilyar(match.sevilyarName || 'Tmt. R. Tamilchelvi');
      setFormDietCount(Number(match.dietCount) || 0);
      setFormEggCount(Number(match.eggCount) || 0);
      setFormSelfDietCount(Number(match.selfDietCount) || 0);
      setFormPhotos(Array.isArray(match.photos) ? match.photos : []);
    } else {
      setFormDietCount(0);
      setFormEggCount(0);
      setFormSelfDietCount(0);
      setFormPhotos([]);
    }
  }, [selectedDate, selectedWard, currentWardRows]);

  // Fetch from Backend Database on mount and when selectedDate changes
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
            if (Array.isArray(parsedMeta.sevilyars) && parsedMeta.sevilyars.length > 0) {
              setSevilyarList((prev) => Array.from(new Set([...prev, ...parsedMeta.sevilyars])));
            }
          } catch (e) {}
        }

        if (data.records && typeof data.records === 'object') {
          const merged = {};
          Object.entries(data.records).forEach(([dKey, rawJson]) => {
            try {
              const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
              if (Array.isArray(parsed)) {
                merged[dKey] = parsed;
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

  // Persist helper to both LocalStorage and Backend
  const persistDateRows = async (dateKey, updatedRows, customWards = wardList, customSevilyars = sevilyarList) => {
    const nextAll = {
      ...allRecordsByDate,
      [dateKey]: updatedRows
    };
    setAllRecordsByDate(nextAll);

    try {
      localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(nextAll));
      localStorage.setItem(
        STORAGE_KEY_META,
        JSON.stringify({ wards: customWards, sevilyars: customSevilyars })
      );
    } catch (e) {
      console.warn('LocalStorage quota warning, saving to backend:', e);
    }

    try {
      await fetch(`${API_BASE_URL}/api/diet/ward-diet-book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: dateKey,
          dataJson: JSON.stringify(updatedRows),
          metaJson: JSON.stringify({ wards: customWards, sevilyars: customSevilyars })
        })
      });
    } catch (e) {
      console.warn('Backend sync warning:', e);
    }
  };

  // Save current active ward form into the table
  const handleSaveCurrentWard = async (showMessage = true) => {
    const cleanDiet = Math.max(0, parseInt(formDietCount, 10) || 0);
    const cleanEgg = Math.max(0, parseInt(formEggCount, 10) || 0);
    const cleanSelf = Math.max(0, parseInt(formSelfDietCount, 10) || 0);
    const nowStr = new Date().toLocaleString('en-IN');

    const updatedRow = {
      wardName: selectedWard,
      sevilyarName: selectedSevilyar,
      dietCount: cleanDiet,
      eggCount: cleanEgg,
      selfDietCount: cleanSelf,
      photos: Array.isArray(formPhotos) ? formPhotos : [],
      updatedAt: nowStr
    };

    const existsIdx = currentWardRows.findIndex((r) => r.wardName === selectedWard);
    let nextRows;
    if (existsIdx >= 0) {
      nextRows = currentWardRows.map((r, idx) => (idx === existsIdx ? updatedRow : r));
    } else {
      nextRows = [...currentWardRows, updatedRow];
    }

    await persistDateRows(selectedDate, nextRows);
    if (showMessage) {
      setStatusBanner(`✅ Saved ${selectedWard} (${formatIsoToSlash(selectedDate)}) — Diet: ${cleanDiet}, Egg: ${cleanEgg}, Self Diet: ${cleanSelf}`);
      setTimeout(() => setStatusBanner(''), 4000);
    }
    return nextRows;
  };

  // Direct inline table cell edit handler (for Desktop Full Table view)
  const handleInlineRowChange = (wardName, field, value) => {
    const cleanVal = Math.max(0, parseInt(value, 10) || 0);
    const nextRows = currentWardRows.map((r) => {
      if (r.wardName !== wardName) return r;
      return {
        ...r,
        [field]: cleanVal,
        updatedAt: new Date().toLocaleString('en-IN')
      };
    });
    if (wardName === selectedWard) {
      if (field === 'dietCount') setFormDietCount(cleanVal);
      if (field === 'eggCount') setFormEggCount(cleanVal);
      if (field === 'selfDietCount') setFormSelfDietCount(cleanVal);
    }
    persistDateRows(selectedDate, nextRows);
  };

  // Handle Multiple Photo Upload (Max 20 Photos; replaces previous photo if re-uploaded for same ward & date)
  const handlePhotoUploadFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const limitedFiles = files.slice(0, 20);
    const compressedList = [];
    for (const file of limitedFiles) {
      const item = await compressImageFile(file);
      compressedList.push(item);
    }

    // Rule: "If a new photo is uploaded (same ward & date), it will automatically replace the previous photo. Maximum: 20 Photos can be uploaded at a time."
    setFormPhotos(compressedList);

    const nextRows = currentWardRows.map((r) => {
      if (r.wardName !== selectedWard) return r;
      return {
        ...r,
        sevilyarName: selectedSevilyar,
        dietCount: Math.max(0, parseInt(formDietCount, 10) || 0),
        eggCount: Math.max(0, parseInt(formEggCount, 10) || 0),
        selfDietCount: Math.max(0, parseInt(formSelfDietCount, 10) || 0),
        photos: compressedList,
        updatedAt: new Date().toLocaleString('en-IN')
      };
    });

    const exists = currentWardRows.some((r) => r.wardName === selectedWard);
    const finalRows = exists
      ? nextRows
      : [
          ...currentWardRows,
          {
            wardName: selectedWard,
            sevilyarName: selectedSevilyar,
            dietCount: Math.max(0, parseInt(formDietCount, 10) || 0),
            eggCount: Math.max(0, parseInt(formEggCount, 10) || 0),
            selfDietCount: Math.max(0, parseInt(formSelfDietCount, 10) || 0),
            photos: compressedList,
            updatedAt: new Date().toLocaleString('en-IN')
          }
        ];

    await persistDateRows(selectedDate, finalRows);
    setStatusBanner(`📷 Uploaded ${compressedList.length} Diet Note Photo(s) for ${selectedWard}`);
    setTimeout(() => setStatusBanner(''), 3500);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDeleteWardPhotos = async (wardName) => {
    const nextRows = currentWardRows.map((r) =>
      r.wardName === wardName ? { ...r, photos: [], updatedAt: new Date().toLocaleString('en-IN') } : r
    );
    if (wardName === selectedWard) {
      setFormPhotos([]);
    }
    await persistDateRows(selectedDate, nextRows);
  };

  const handleResetClearForm = () => {
    setFormDietCount(0);
    setFormEggCount(0);
    setFormSelfDietCount(0);
    setFormPhotos([]);
    const nextRows = currentWardRows.map((r) =>
      r.wardName === selectedWard
        ? { ...r, dietCount: 0, eggCount: 0, selfDietCount: 0, photos: [], updatedAt: '' }
        : r
    );
    persistDateRows(selectedDate, nextRows);
    setStatusBanner(`↻ Reset / Cleared values for ${selectedWard}`);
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
            sevilyarName: selectedSevilyar,
            dietCount: 0,
            eggCount: 0,
            selfDietCount: 0,
            photos: [],
            updatedAt: ''
          }
        ];
    persistDateRows(selectedDate, nextRows, updatedWards, sevilyarList);
    setNewWardInput('');
    setShowAddWardModal(false);
  };

  // Add custom Sevilyar
  const handleAddCustomSevilyar = () => {
    const trimmed = newSevilyarInput.trim();
    if (!trimmed) return;
    const updatedSevilyars = Array.from(new Set([...sevilyarList, trimmed]));
    setSevilyarList(updatedSevilyars);
    setSelectedSevilyar(trimmed);
    persistDateRows(selectedDate, currentWardRows, wardList, updatedSevilyars);
    setNewSevilyarInput('');
    setShowAddSevilyarModal(false);
  };

  // Totals for current date
  const grandTotals = useMemo(() => {
    return currentWardRows.reduce(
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
  }, [currentWardRows]);

  // Monthly Sheet Data for selectedMonth & selectedYear
  const monthlyReportRows = useMemo(() => {
    const yearNum = parseInt(selectedYear, 10) || new Date().getFullYear();
    const monthNum = parseInt(selectedMonth, 10) || new Date().getMonth() + 1;
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    const list = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dd = String(day).padStart(2, '0');
      const mm = String(monthNum).padStart(2, '0');
      const iso = `${yearNum}-${mm}-${dd}`;
      const rows = allRecordsByDate[iso] || [];
      const dayTotals = rows.reduce(
        (acc, r) => {
          const d = Number(r.dietCount) || 0;
          const e = Number(r.eggCount) || 0;
          const s = Number(r.selfDietCount) || 0;
          acc.diet += d;
          acc.egg += e;
          acc.self += s;
          acc.totalPatient += d + s;
          acc.photos += Array.isArray(r.photos) ? r.photos.length : 0;
          if (d > 0 || e > 0 || s > 0) acc.activeWards += 1;
          return acc;
        },
        { diet: 0, egg: 0, self: 0, totalPatient: 0, photos: 0, activeWards: 0 }
      );
      list.push({
        day,
        dateIso: iso,
        displayDate: `${dd}/${mm}/${yearNum}`,
        ...dayTotals,
        wardBreakdown: rows
      });
    }
    return list;
  }, [allRecordsByDate, selectedMonth, selectedYear]);

  // ============================================================================
  // EXPORT: 1. DOWNLOAD EXCEL (.xlsx)
  // ============================================================================
  const handleDownloadExcel = () => {
    const displayDate = formatIsoToSlash(selectedDate);
    const sheetData = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM - CUDDALORE DISTRICT'],
      ['HOSPITAL DIET MODULE – WARD DIET BOOK (BY WARD SEVILYAR)'],
      [`Diet Date: ${displayDate}`, '', `Generated On: ${new Date().toLocaleString('en-IN')}`],
      [],
      [
        'Sl.No',
        'Ward Name (வார்டு பெயர்)',
        'Sevilyar Name (செவிலியர் பெயர்)',
        'Diet Count (உணவு எண்ணிக்கை)',
        'Egg Count (முட்டை எண்ணிக்கை)',
        'Self Diet Count (செல்ஃப் டயட் எண்ணிக்கை)',
        'Total Diet (உணவு மொத்தம்)',
        'Total Self Diet (செல்ஃப் மொத்தம்)',
        'Total Patient (Diet + Self Diet) (மொத்த நோயாளிகள்)',
        'Diet Note Photos Count',
        'Last Updated'
      ]
    ];

    currentWardRows.forEach((row, idx) => {
      const d = Number(row.dietCount) || 0;
      const e = Number(row.eggCount) || 0;
      const s = Number(row.selfDietCount) || 0;
      sheetData.push([
        idx + 1,
        row.wardName,
        row.sevilyarName || '—',
        d,
        e,
        s,
        d,
        s,
        d + s,
        Array.isArray(row.photos) ? row.photos.length : 0,
        row.updatedAt || '—'
      ]);
    });

    sheetData.push([
      '',
      'GRAND TOTAL (மொத்தம்)',
      '',
      grandTotals.dietCount,
      grandTotals.eggCount,
      grandTotals.selfDietCount,
      grandTotals.totalDiet,
      grandTotals.totalSelfDiet,
      grandTotals.totalPatient,
      currentWardRows.reduce((s, r) => s + (Array.isArray(r.photos) ? r.photos.length : 0), 0),
      ''
    ]);

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 24 },
      { wch: 26 },
      { wch: 18 },
      { wch: 18 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 24 },
      { wch: 18 },
      { wch: 22 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ward_Diet_Book');
    XLSX.writeFile(wb, `Ward_Diet_Book_${selectedDate}.xlsx`);
  };

  const handleDownloadMonthlyExcel = () => {
    const sheetData = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM - CUDDALORE DISTRICT'],
      [`WARD DIET BOOK – MONTHLY REPORT (${selectedMonth}/${selectedYear})`],
      [],
      [
        'Sl.No',
        'Diet Date (உணவு தேதி)',
        'Wards Entered',
        'Total Diet Count (உணவு மொத்தம்)',
        'Total Egg Count (முட்டை மொத்தம்)',
        'Total Self Diet (செல்ஃப் மொத்தம்)',
        'Total Patients (Diet + Self Diet)',
        'Diet Note Photos'
      ]
    ];

    let sumDiet = 0;
    let sumEgg = 0;
    let sumSelf = 0;
    let sumPatients = 0;
    let sumPhotos = 0;

    monthlyReportRows.forEach((r, idx) => {
      sumDiet += r.diet;
      sumEgg += r.egg;
      sumSelf += r.self;
      sumPatients += r.totalPatient;
      sumPhotos += r.photos;
      sheetData.push([
        idx + 1,
        r.displayDate,
        r.activeWards,
        r.diet || '',
        r.egg || '',
        r.self || '',
        r.totalPatient || '',
        r.photos || ''
      ]);
    });

    sheetData.push([
      '',
      'MONTHLY GRAND TOTAL',
      '',
      sumDiet,
      sumEgg,
      sumSelf,
      sumPatients,
      sumPhotos
    ]);

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 18 },
      { wch: 16 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 26 },
      { wch: 18 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Monthly_${selectedMonth}_${selectedYear}`);
    XLSX.writeFile(wb, `Ward_Diet_Book_Monthly_${selectedMonth}_${selectedYear}.xlsx`);
  };

  // ============================================================================
  // EXPORT: 2. DOWNLOAD PDF (A4 PORTRAIT)
  // ============================================================================
  const handleDownloadPdfPortrait = async (targetRef = printReportRef, fileName = `Ward_Diet_Book_${selectedDate}.pdf`) => {
    if (!targetRef.current) return;
    setIsExportingPdf(true);
    try {
      const element = targetRef.current;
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

      pdf.save(fileName);
    } catch (err) {
      console.error('Error generating A4 Portrait PDF:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // ============================================================================
  // EXPORT: 3. PRINT A4 SHEET PORTRAIT
  // ============================================================================
  const handlePrintA4Portrait = () => {
    window.print();
  };

  // Sequential Mobile Step Navigation (100vw x 100dvh, one screen at a time)
  const goToNextMobileStep = async () => {
    await handleSaveCurrentWard(false);
    if (activeStep < 5) {
      setActiveStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToPrevMobileStep = () => {
    if (activeStep > 1) {
      setActiveStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (onClose) {
      onClose();
    } else {
      navigate('/departments');
    }
  };

  const STEP_PILLS = [
    { step: 1, label: 'Date & Ward', ta: 'தேதி & வார்டு' },
    { step: 2, label: 'Patient Counts', ta: 'செவிலியர் விவரம்' },
    { step: 3, label: 'Diet Details', ta: 'உணவு எண்ணிக்கை' },
    { step: 4, label: 'Photo Upload', ta: 'புகைப்படம்' },
    { step: 5, label: 'Save & Report', ta: 'சேமி & அறிக்கை' }
  ];

  const handleBackNavigation = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/departments');
    }
  };

  return (
    <div
      className="ward-diet-book-root"
      style={{
        width: '100vw',
        minHeight: '100dvh',
        backgroundColor: '#f1f5f9',
        display: 'flex',
        flexDirection: 'column',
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

        .wdb-touch-btn {
          min-height: 46px;
          touch-action: manipulation;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .wdb-touch-btn:active {
          transform: scale(0.98);
        }
      `}</style>

      {/* =====================================================================
          TOP HEADER BAR (Matches Screenshot)
      ===================================================================== */}
      <header
        className="no-print"
        style={{
          background: 'linear-gradient(90deg, #0b2b66 0%, #1d4ed8 55%, #0f296b 100%)',
          color: '#ffffff',
          padding: isMobileViewport ? '0.6rem 0.75rem' : '0.65rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.65rem',
          borderBottom: '3px solid #60a5fa',
          boxShadow: '0 4px 14px rgba(15, 41, 107, 0.25)',
          position: 'sticky',
          top: 0,
          zIndex: 100
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleBackNavigation}
            className="wdb-touch-btn"
            style={{
              backgroundColor: '#dc2626',
              color: '#ffffff',
              border: '2px solid #fca5a5',
              borderRadius: '999px',
              padding: '0.38rem 0.95rem',
              fontWeight: 900,
              fontSize: '0.86rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              minHeight: '38px'
            }}
          >
            <span>←</span>
            <span>Main Menu</span>
          </button>

          <img
            src="/new_logo.jpg"
            alt="GH Logo"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: '2px solid #ffffff',
              objectFit: 'cover'
            }}
          />
          <div>
            <div style={{ fontWeight: 900, fontSize: isMobileViewport ? '0.92rem' : '1.05rem', letterSpacing: '0.02em' }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </div>
            <div style={{ fontSize: '0.75rem', color: '#bae6fd', fontWeight: 700 }}>
              Cuddalore District
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontWeight: 900,
            fontSize: isMobileViewport ? '0.95rem' : '1.12rem',
            color: '#fef08a'
          }}
        >
          <span>🍽️</span>
          <span>Hospital Diet Module – Ward Diet Entry (By Ward Sevilyar)</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'MOBILE_STEPS' ? 'DESKTOP_FULL' : 'MOBILE_STEPS'))}
            style={{
              backgroundColor: viewMode === 'MOBILE_STEPS' ? '#fde047' : 'rgba(255,255,255,0.16)',
              color: viewMode === 'MOBILE_STEPS' ? '#0f172a' : '#ffffff',
              border: '1.5px solid #93c5fd',
              borderRadius: '999px',
              padding: '0.35rem 0.85rem',
              fontSize: '0.8rem',
              fontWeight: 900,
              cursor: 'pointer'
            }}
          >
            {viewMode === 'MOBILE_STEPS' ? '🖥️ Full Table Screen' : '📱 Mobile Step-by-Step (1–5)'}
          </button>

          <div
            style={{
              backgroundColor: '#1e3a8a',
              border: '1.5px solid #93c5fd',
              borderRadius: '999px',
              padding: '0.35rem 0.9rem',
              fontSize: '0.82rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            <span>👤</span>
            <span>Ward Sevilyar Login</span>
          </div>
        </div>
      </header>

      {/* =====================================================================
          5-STEP PROGRESS BAR (1 Date & Ward -> 2 Patient Counts -> 3 Diet Details -> 4 Photo Upload -> 5 Save & Report)
      ===================================================================== */}
      <div
        className="no-print"
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '2px solid #cbd5e1',
          padding: '0.55rem 0.85rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.4rem',
          flexWrap: 'wrap'
        }}
      >
        {STEP_PILLS.map((item, idx) => {
          const isCurrent = activeStep === item.step;
          const isDone = activeStep > item.step;
          return (
            <React.Fragment key={item.step}>
              <button
                type="button"
                onClick={() => setActiveStep(item.step)}
                style={{
                  background: isCurrent
                    ? 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)'
                    : isDone
                    ? 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)'
                    : '#e2e8f0',
                  color: isCurrent || isDone ? '#ffffff' : '#1e293b',
                  border: isCurrent ? '2px solid #93c5fd' : '1.5px solid #cbd5e1',
                  borderRadius: '999px',
                  padding: isMobileViewport ? '0.35rem 0.75rem' : '0.4rem 1.05rem',
                  fontWeight: 900,
                  fontSize: isMobileViewport ? '0.78rem' : '0.86rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: isCurrent ? '0 3px 8px rgba(37, 99, 235, 0.3)' : 'none'
                }}
              >
                <span
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    backgroundColor: '#ffffff',
                    color: isCurrent ? '#1d4ed8' : isDone ? '#15803d' : '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.76rem',
                    fontWeight: 900
                  }}
                >
                  {item.step}
                </span>
                <span>{item.label}</span>
              </button>
              {idx < STEP_PILLS.length - 1 && (
                <span style={{ color: '#16a34a', fontWeight: 900, fontSize: '1rem' }}>➔</span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Status Toast Banner */}
      {statusBanner && (
        <div
          className="no-print"
          style={{
            backgroundColor: '#dcfce7',
            borderBottom: '2px solid #22c55e',
            color: '#14532d',
            padding: '0.55rem 1rem',
            textAlign: 'center',
            fontWeight: 900,
            fontSize: '0.92rem'
          }}
        >
          {statusBanner}
        </div>
      )}

      {/* Hidden File Input for Multiple Photo Upload (Max 20 Photos, JPG/PNG) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        multiple
        onChange={handlePhotoUploadFiles}
        style={{ display: 'none' }}
      />

      {/* =====================================================================
          MODE A: ANDROID MOBILE FULL-SCREEN SEQUENTIAL WORKFLOW (100vw x 100dvh)
          Strictly ONE Screen visible at a time (Step 1 -> Step 2 -> Step 3 -> Step 4 -> Step 5)
      ===================================================================== */}
      {viewMode === 'MOBILE_STEPS' && (
        <div
          className="no-print"
          style={{
            flex: 1,
            width: '100vw',
            minHeight: 'calc(100dvh - 118px)',
            padding: '0.75rem',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: '#eff6ff'
          }}
        >
          {/* STEP 1 / படி 1: Diet Date & Ward */}
          {activeStep === 1 && (
            <div
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                border: '3px solid #1d4ed8',
                borderRadius: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(29, 78, 216, 0.15)'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '0.9rem 1.15rem',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.85rem', color: '#fde047', fontWeight: 900 }}>
                  Step 1 / படி 1 (Full Screen 1 / 5)
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: '2px' }}>
                  Diet Date &amp; Ward (உணவு தேதி &amp; வார்டு பெயர்)
                </div>
              </div>

              <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 900, fontSize: '1rem', color: '#0f172a', marginBottom: '6px' }}>
                    Diet Date / உணவு தேதி <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedDate(e.target.value);
                        localStorage.setItem('gh_diet_selected_date', e.target.value);
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '0.8rem 1rem',
                      fontSize: '1.12rem',
                      fontWeight: 900,
                      borderRadius: '12px',
                      border: '2.5px solid #2563eb',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  />
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>
                    Selected Date: {formatIsoToSlash(selectedDate)}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 900, fontSize: '1rem', color: '#0f172a', marginBottom: '6px' }}>
                    Ward Name / வார்டு பெயர் <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <select
                    value={selectedWard}
                    onChange={(e) => setSelectedWard(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.8rem 1rem',
                      fontSize: '1.12rem',
                      fontWeight: 900,
                      borderRadius: '12px',
                      border: '2.5px solid #2563eb',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  >
                    {wardList.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddWardModal(true)}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: '12px',
                    border: '2px dashed #2563eb',
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    fontWeight: 900,
                    fontSize: '0.98rem'
                  }}
                >
                  + Others (பிற வார்டு சேர்க்க)
                </button>
              </div>

              <div
                style={{
                  padding: '0.9rem 1.15rem',
                  backgroundColor: '#f1f5f9',
                  borderTop: '2px solid #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                <button
                  type="button"
                  onClick={goToNextMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.85rem',
                    borderRadius: '12px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.12rem'
                  }}
                >
                  Next ➔ (Step 2: Sevilyar Details)
                </button>
                <button
                  type="button"
                  onClick={goToPrevMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: '10px',
                    border: '2px solid #64748b',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 900,
                    fontSize: '0.95rem'
                  }}
                >
                  ← Back to Main Menu
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 / படி 2: Sevilyar Details */}
          {activeStep === 2 && (
            <div
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                border: '3px solid #1d4ed8',
                borderRadius: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(29, 78, 216, 0.15)'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '0.9rem 1.15rem',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.85rem', color: '#fde047', fontWeight: 900 }}>
                  Step 2 / படி 2 (Full Screen 2 / 5)
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: '2px' }}>
                  Sevilyar Details (செவிலியர் பெயர்)
                </div>
              </div>

              <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '12px',
                    padding: '0.75rem 1rem',
                    fontWeight: 800,
                    color: '#1e3a8a',
                    fontSize: '0.95rem'
                  }}
                >
                  📅 Date: <strong>{formatIsoToSlash(selectedDate)}</strong> &nbsp;|&nbsp; 🏥 Ward: <strong>{selectedWard}</strong>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 900, fontSize: '1rem', color: '#0f172a', marginBottom: '6px' }}>
                    Sevilyar Name / செவிலியர் பெயர் <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <select
                    value={selectedSevilyar}
                    onChange={(e) => setSelectedSevilyar(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.85rem 1rem',
                      fontSize: '1.1rem',
                      fontWeight: 900,
                      borderRadius: '12px',
                      border: '2.5px solid #2563eb',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      boxSizing: 'border-box'
                    }}
                  >
                    {sevilyarList.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddSevilyarModal(true)}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: '12px',
                    border: '2px dashed #2563eb',
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    fontWeight: 900,
                    fontSize: '0.96rem'
                  }}
                >
                  + Add New Sevilyar Name (புதிய செவிலியர் பெயர்)
                </button>
              </div>

              <div
                style={{
                  padding: '0.9rem 1.15rem',
                  backgroundColor: '#f1f5f9',
                  borderTop: '2px solid #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                <button
                  type="button"
                  onClick={goToNextMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.85rem',
                    borderRadius: '12px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.12rem'
                  }}
                >
                  Next ➔ (Step 3: Patient Counts)
                </button>
                <button
                  type="button"
                  onClick={goToPrevMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: '10px',
                    border: '2px solid #64748b',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 900,
                    fontSize: '0.95rem'
                  }}
                >
                  ← Back (Step 1)
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 / படி 3: Patient Counts */}
          {activeStep === 3 && (
            <div
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                border: '3px solid #1d4ed8',
                borderRadius: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(29, 78, 216, 0.15)'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '0.9rem 1.15rem',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.85rem', color: '#fde047', fontWeight: 900 }}>
                  Step 3 / படி 3 (Full Screen 3 / 5)
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: '2px' }}>
                  Patient Counts (நோயாளிகள் உணவு எண்ணிக்கை)
                </div>
              </div>

              <div style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.95rem', flex: 1 }}>
                <div
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '10px',
                    padding: '0.6rem 0.9rem',
                    fontWeight: 800,
                    color: '#1e3a8a',
                    fontSize: '0.88rem'
                  }}
                >
                  🏥 <strong>{selectedWard}</strong> &nbsp;|&nbsp; 👩‍⚕️ <strong>{selectedSevilyar}</strong> &nbsp;|&nbsp; 📅 <strong>{formatIsoToSlash(selectedDate)}</strong>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 900, fontSize: '0.98rem', color: '#0f172a', marginBottom: '4px' }}>
                    Diet Count (உணவு எண்ணிக்கை) <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formDietCount === 0 ? '' : formDietCount}
                    placeholder="0"
                    onChange={(e) => setFormDietCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1.25rem',
                      fontWeight: 900,
                      borderRadius: '12px',
                      border: '2.5px solid #2563eb',
                      backgroundColor: '#fefce8',
                      color: '#0f172a',
                      textAlign: 'center',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 900, fontSize: '0.98rem', color: '#0f172a', marginBottom: '4px' }}>
                    Egg Count (முட்டை எண்ணிக்கை) <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formEggCount === 0 ? '' : formEggCount}
                    placeholder="0"
                    onChange={(e) => setFormEggCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1.25rem',
                      fontWeight: 900,
                      borderRadius: '12px',
                      border: '2.5px solid #ec4899',
                      backgroundColor: '#fdf2f8',
                      color: '#0f172a',
                      textAlign: 'center',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 900, fontSize: '0.98rem', color: '#0f172a', marginBottom: '4px' }}>
                    Self Diet Count (செல்ஃப் டயட் எண்ணிக்கை) <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formSelfDietCount === 0 ? '' : formSelfDietCount}
                    placeholder="0"
                    onChange={(e) => setFormSelfDietCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1.25rem',
                      fontWeight: 900,
                      borderRadius: '12px',
                      border: '2.5px solid #0284c7',
                      backgroundColor: '#f0f9ff',
                      color: '#0f172a',
                      textAlign: 'center',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* Live Ward Totals */}
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '2px solid #22c55e',
                    borderRadius: '12px',
                    padding: '0.75rem 1rem',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '0.5rem',
                    textAlign: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#166534' }}>Total Diet</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>{Number(formDietCount) || 0}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#166534' }}>Total Self</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>{Number(formSelfDietCount) || 0}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#166534' }}>Total Patient</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#15803d' }}>
                      {(Number(formDietCount) || 0) + (Number(formSelfDietCount) || 0)}
                    </div>
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '0.9rem 1.15rem',
                  backgroundColor: '#f1f5f9',
                  borderTop: '2px solid #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                <button
                  type="button"
                  onClick={goToNextMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.85rem',
                    borderRadius: '12px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.12rem'
                  }}
                >
                  Save &amp; Next ➔ (Step 4: Diet Note Photo)
                </button>
                <button
                  type="button"
                  onClick={goToPrevMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: '10px',
                    border: '2px solid #64748b',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 900,
                    fontSize: '0.95rem'
                  }}
                >
                  ← Back (Step 2)
                </button>
              </div>
            </div>
          )}

          {/* STEP 4 / படி 4: Diet Note Photo */}
          {activeStep === 4 && (
            <div
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                border: '3px solid #1d4ed8',
                borderRadius: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(29, 78, 216, 0.15)'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0f296b 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '0.9rem 1.15rem',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.85rem', color: '#fde047', fontWeight: 900 }}>
                  Step 4 / படி 4 (Full Screen 4 / 5)
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: '2px' }}>
                  Diet Note Photo (உணவு குறிப்பு புகைப்படம்)
                </div>
              </div>

              <div style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.95rem', flex: 1 }}>
                {/* Summary Preview Box matching Step 4 mobile mockup */}
                <div
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '2px solid #94a3b8',
                    borderRadius: '12px',
                    padding: '0.85rem 1rem',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    color: '#0f172a',
                    lineHeight: 1.5
                  }}
                >
                  <div style={{ fontWeight: 900, color: '#1e3a8a', fontSize: '1rem' }}>{selectedWard} Diet Note</div>
                  <div>Date : <strong>{formatIsoToSlash(selectedDate)}</strong></div>
                  <div>Diet : <strong>{formDietCount}</strong> &nbsp;|&nbsp; Egg : <strong>{formEggCount}</strong></div>
                  <div>Self : <strong>{formSelfDietCount}</strong> &nbsp;|&nbsp; Total : <strong>{(Number(formDietCount) || 0) + (Number(formSelfDietCount) || 0)}</strong></div>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '1rem',
                    borderRadius: '14px',
                    border: '2.5px dashed #db2777',
                    background: 'linear-gradient(180deg, #fdf2f8 0%, #fce7f3 100%)',
                    color: '#9d174d',
                    fontWeight: 900,
                    fontSize: '1.05rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <span style={{ fontSize: '1.8rem' }}>📷</span>
                  <span>Upload Diet Note Photo (JPG / PNG)</span>
                  <span style={{ fontSize: '0.8rem', color: '#be185d' }}>
                    (Max 20 Photos – Multiple Upload)
                  </span>
                </button>

                {formPhotos.length > 0 && (
                  <div
                    style={{
                      backgroundColor: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      borderRadius: '12px',
                      padding: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.5rem'
                    }}
                  >
                    <span style={{ fontWeight: 900, color: '#166534', fontSize: '0.9rem' }}>
                      ✅ {formPhotos.length} Photo(s) Attached
                    </span>
                    <div style={{ display: 'flex', gap: '0.45rem' }}>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreviewModal({
                            wardName: selectedWard,
                            photos: formPhotos,
                            activeIdx: 0
                          })
                        }
                        style={{
                          backgroundColor: '#16a34a',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.4rem 0.85rem',
                          fontWeight: 900,
                          fontSize: '0.84rem',
                          cursor: 'pointer'
                        }}
                      >
                        👁️ View
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWardPhotos(selectedWard)}
                        style={{
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.4rem 0.75rem',
                          fontWeight: 900,
                          fontSize: '0.84rem',
                          cursor: 'pointer'
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                )}

                {/* Rules & Schedule summary */}
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', backgroundColor: '#f8fafc', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #cbd5e1', lineHeight: 1.45 }}>
                  <div>• Allowed Time: <strong>00:00 Hrs – 24:00 Hrs (same day)</strong></div>
                  <div>• Data Entry: <strong>06:00 Hrs – 20:00 Hrs</strong> | Photo Upload: <strong>06:00 Hrs – 24:00 Hrs</strong></div>
                  <div>• New photo upload for same ward &amp; date automatically replaces previous photo.</div>
                </div>
              </div>

              <div
                style={{
                  padding: '0.9rem 1.15rem',
                  backgroundColor: '#f1f5f9',
                  borderTop: '2px solid #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                <button
                  type="button"
                  onClick={goToNextMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.85rem',
                    borderRadius: '12px',
                    border: '2px solid #14532d',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1.12rem'
                  }}
                >
                  Save &amp; Next ➔ (Step 5: Save &amp; Report)
                </button>
                <button
                  type="button"
                  onClick={goToPrevMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: '10px',
                    border: '2px solid #64748b',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 900,
                    fontSize: '0.95rem'
                  }}
                >
                  ← Back (Step 3)
                </button>
              </div>
            </div>
          )}

          {/* STEP 5 / படி 5: Save & Report */}
          {activeStep === 5 && (
            <div
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                border: '3px solid #16a34a',
                borderRadius: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(22, 163, 74, 0.15)'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #14532d 0%, #16a34a 100%)',
                  color: '#ffffff',
                  padding: '0.9rem 1.15rem',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.85rem', color: '#fde047', fontWeight: 900 }}>
                  Step 5 / படி 5 (Full Screen 5 / 5)
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: '2px' }}>
                  Save &amp; Report (சேமிக்கப்பட்டது &amp; அறிக்கை)
                </div>
              </div>

              <div style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', flex: 1, overflowY: 'auto' }}>
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '2px solid #4ade80',
                    borderRadius: '14px',
                    padding: '0.9rem',
                    textAlign: 'center'
                  }}
                >
                  <div style={{ fontSize: '2rem' }}>✅</div>
                  <div style={{ fontWeight: 900, fontSize: '1.15rem', color: '#15803d', marginTop: '2px' }}>
                    Saved Successfully!
                  </div>
                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#334155', marginTop: '4px' }}>
                    {selectedWard} • Date: {formatIsoToSlash(selectedDate)} • Total Patients: {(Number(formDietCount) || 0) + (Number(formSelfDietCount) || 0)}
                  </div>
                </div>

                {/* Action Buttons */}
                <button
                  type="button"
                  onClick={() => setShowMonthlyReportModal(true)}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.8rem',
                    borderRadius: '12px',
                    border: '2px solid #581c87',
                    background: 'linear-gradient(180deg, #7e22ce 0%, #6b21a8 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1rem'
                  }}
                >
                  📊 Monthly Sheet (Report)
                </button>

                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.8rem',
                    borderRadius: '12px',
                    border: '2px solid #14532d',
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1rem'
                  }}
                >
                  📥 Download Excel (.xlsx)
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadPdfPortrait(printReportRef, `Ward_Diet_Book_${selectedDate}.pdf`)}
                  disabled={isExportingPdf}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.8rem',
                    borderRadius: '12px',
                    border: '2px solid #991b1b',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1rem'
                  }}
                >
                  {isExportingPdf ? '⏳ Preparing PDF...' : '📄 Download PDF (A4 Portrait)'}
                </button>

                <button
                  type="button"
                  onClick={handlePrintA4Portrait}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.8rem',
                    borderRadius: '12px',
                    border: '2px solid #1e3a8a',
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '1rem'
                  }}
                >
                  🖨️ Print A4 Sheet (Portrait)
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('DESKTOP_FULL')}
                  className="wdb-touch-btn"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '12px',
                    border: '2px solid #2563eb',
                    backgroundColor: '#eff6ff',
                    color: '#1e3a8a',
                    fontWeight: 900,
                    fontSize: '0.96rem'
                  }}
                >
                  ✏️ View / Edit All Wards Table
                </button>
              </div>

              <div
                style={{
                  padding: '0.85rem 1.15rem',
                  backgroundColor: '#f1f5f9',
                  borderTop: '2px solid #cbd5e1',
                  display: 'flex',
                  gap: '0.6rem'
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="wdb-touch-btn"
                  style={{
                    flex: 1,
                    padding: '0.75rem',
                    borderRadius: '10px',
                    border: '2px solid #2563eb',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.95rem'
                  }}
                >
                  + Next Ward Entry (Step 1)
                </button>
                <button
                  type="button"
                  onClick={goToPrevMobileStep}
                  className="wdb-touch-btn"
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    border: '2px solid #64748b',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 900,
                    fontSize: '0.95rem'
                  }}
                >
                  ← Back
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODE B: FULL DETAILED DIET ENTRY SCREEN (Matches Screenshot Right Panel)
      ===================================================================== */}
      {viewMode === 'DESKTOP_FULL' && (
        <div
          className="no-print"
          style={{
            padding: '0.85rem 1.25rem',
            maxWidth: '1480px',
            width: '100%',
            margin: '0 auto',
            boxSizing: 'border-box'
          }}
        >
          {/* Main Outer Card */}
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '2.5px solid #1e3a8a',
              borderRadius: '16px',
              padding: '1rem 1.25rem',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.1)'
            }}
          >
            {/* Top Filter & Selection Row: Diet Date | Ward Name | Sevilyar Name | + Others */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                backgroundColor: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '12px',
                marginBottom: '0.95rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>
                  Diet Date / உணவு தேதி <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedDate(e.target.value);
                      localStorage.setItem('gh_diet_selected_date', e.target.value);
                    }
                  }}
                  style={{
                    padding: '0.45rem 0.75rem',
                    borderRadius: '8px',
                    border: '2px solid #2563eb',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    color: '#0f172a',
                    backgroundColor: '#ffffff'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>
                  Ward Name / வார்டு பெயர் <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <select
                  value={selectedWard}
                  onChange={(e) => setSelectedWard(e.target.value)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: '2px solid #2563eb',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    color: '#0f172a',
                    backgroundColor: '#ffffff',
                    minWidth: '170px'
                  }}
                >
                  {wardList.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>
                  Sevilyar Name / செவிலியர் பெயர் <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <select
                  value={selectedSevilyar}
                  onChange={(e) => setSelectedSevilyar(e.target.value)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: '2px solid #2563eb',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    color: '#0f172a',
                    backgroundColor: '#ffffff',
                    minWidth: '200px'
                  }}
                >
                  {sevilyarList.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowAddSevilyarModal(true)}
                  title="Add New Sevilyar Name"
                  style={{
                    padding: '0.42rem 0.65rem',
                    borderRadius: '8px',
                    border: '1.5px solid #2563eb',
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    fontWeight: 900,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  + Sevilyar
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddWardModal(true)}
                style={{
                  padding: '0.48rem 0.95rem',
                  borderRadius: '8px',
                  border: '2px solid #2563eb',
                  backgroundColor: '#eff6ff',
                  color: '#1e3a8a',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  cursor: 'pointer'
                }}
              >
                + Others (பிற வார்டு)
              </button>
            </div>

            {/* Export / Report Toolbar (Download Excel, Download PDF, Print A4 Sheet Portrait) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.6rem',
                marginBottom: '0.85rem',
                padding: '0.55rem 0.9rem',
                backgroundColor: '#eff6ff',
                border: '1.5px solid #93c5fd',
                borderRadius: '10px'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.92rem', color: '#1e3a8a' }}>
                📖 Ward Diet Book — Date: <span style={{ color: '#dc2626' }}>{formatIsoToSlash(selectedDate)}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  style={{
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.48rem 0.95rem',
                    fontWeight: 900,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 2px 6px rgba(21, 128, 61, 0.25)'
                  }}
                >
                  <span>📊</span>
                  <span>Download Excel (.xlsx)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadPdfPortrait(printReportRef, `Ward_Diet_Book_${selectedDate}.pdf`)}
                  disabled={isExportingPdf}
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.48rem 0.95rem',
                    fontWeight: 900,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 2px 6px rgba(220, 38, 38, 0.25)'
                  }}
                >
                  <span>📄</span>
                  <span>{isExportingPdf ? 'Preparing PDF...' : 'Download PDF (A4 Portrait)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintA4Portrait}
                  style={{
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.48rem 0.95rem',
                    fontWeight: 900,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 2px 6px rgba(29, 78, 216, 0.25)'
                  }}
                >
                  <span>🖨️</span>
                  <span>Print A4 Sheet (Portrait)</span>
                </button>
              </div>
            </div>

            {/* Ward-wise Diet Entry Table (Matches Screenshot Columns Exactly) */}
            <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  border: '2px solid #1e3a8a',
                  fontSize: '0.9rem'
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: 'linear-gradient(90deg, #0b2b66 0%, #1d4ed8 100%)',
                      color: '#ffffff'
                    }}
                  >
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.5rem', textAlign: 'center', width: '58px' }}>
                      Sl.No
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.75rem', textAlign: 'left' }}>
                      <div>Ward Name</div>
                      <div style={{ fontSize: '0.75rem', color: '#fde047' }}>(வார்டு பெயர்)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '135px' }}>
                      <div>Diet Count</div>
                      <div style={{ fontSize: '0.73rem', color: '#bae6fd' }}>(உணவு எண்ணிக்கை)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '135px' }}>
                      <div>Egg Count</div>
                      <div style={{ fontSize: '0.73rem', color: '#fbcfe8' }}>(முட்டை எண்ணிக்கை)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '145px' }}>
                      <div>Self Diet Count</div>
                      <div style={{ fontSize: '0.73rem', color: '#bae6fd' }}>(செல்ஃப் டயட் எண்ணிக்கை)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '125px' }}>
                      <div>Total Diet</div>
                      <div style={{ fontSize: '0.73rem', color: '#fde047' }}>(உணவு மொத்தம்)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '125px' }}>
                      <div>Total Self Diet</div>
                      <div style={{ fontSize: '0.73rem', color: '#fde047' }}>(செல்ஃப் மொத்தம்)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '155px' }}>
                      <div>Total Patient (Diet + Self Diet)</div>
                      <div style={{ fontSize: '0.73rem', color: '#86efac' }}>(மொத்த நோயாளிகள்)</div>
                    </th>
                    <th style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.6rem', textAlign: 'center', width: '185px' }}>
                      <div>Diet Note Photo</div>
                      <div style={{ fontSize: '0.73rem', color: '#fbcfe8' }}>(உணவு குறிப்பு புகைப்படம்)</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {currentWardRows.map((row, index) => {
                    const dCount = Number(row.dietCount) || 0;
                    const eCount = Number(row.eggCount) || 0;
                    const sCount = Number(row.selfDietCount) || 0;
                    const totPatient = dCount + sCount;
                    const isSelectedRow = row.wardName === selectedWard;
                    const rowPhotos = Array.isArray(row.photos) ? row.photos : [];

                    return (
                      <tr
                        key={row.wardName}
                        onClick={() => setSelectedWard(row.wardName)}
                        style={{
                          backgroundColor: isSelectedRow ? '#eff6ff' : index % 2 === 0 ? '#ffffff' : '#f8fafc',
                          cursor: 'pointer'
                        }}
                      >
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.45rem', textAlign: 'center', fontWeight: 900 }}>
                          {index + 1}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.45rem 0.75rem', fontWeight: 900, color: '#0f172a' }}>
                          <div>{row.wardName}</div>
                          {row.sevilyarName && (
                            <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 700 }}>
                              👩‍⚕️ {row.sevilyarName}
                            </div>
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem', textAlign: 'center' }}>
                          <input
                            type="number"
                            min="0"
                            value={dCount}
                            onChange={(e) => handleInlineRowChange(row.wardName, 'dietCount', e.target.value)}
                            style={{
                              width: '92px',
                              padding: '0.32rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '0.95rem',
                              borderRadius: '6px',
                              border: '1.5px solid #eab308',
                              backgroundColor: '#fefce8',
                              color: '#0f172a'
                            }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem', textAlign: 'center' }}>
                          <input
                            type="number"
                            min="0"
                            value={eCount}
                            onChange={(e) => handleInlineRowChange(row.wardName, 'eggCount', e.target.value)}
                            style={{
                              width: '92px',
                              padding: '0.32rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '0.95rem',
                              borderRadius: '6px',
                              border: '1.5px solid #f472b6',
                              backgroundColor: '#fdf2f8',
                              color: '#0f172a'
                            }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem', textAlign: 'center' }}>
                          <input
                            type="number"
                            min="0"
                            value={sCount}
                            onChange={(e) => handleInlineRowChange(row.wardName, 'selfDietCount', e.target.value)}
                            style={{
                              width: '92px',
                              padding: '0.32rem 0.45rem',
                              textAlign: 'center',
                              fontWeight: 900,
                              fontSize: '0.95rem',
                              borderRadius: '6px',
                              border: '1.5px solid #38bdf8',
                              backgroundColor: '#f0f9ff',
                              color: '#0f172a'
                            }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem', textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              minWidth: '75px',
                              padding: '0.28rem 0.5rem',
                              backgroundColor: '#eff6ff',
                              border: '1.5px solid #93c5fd',
                              borderRadius: '6px',
                              fontWeight: 900,
                              color: '#1e3a8a'
                            }}
                          >
                            {dCount}
                          </span>
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem', textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              minWidth: '75px',
                              padding: '0.28rem 0.5rem',
                              backgroundColor: '#f8fafc',
                              border: '1.5px solid #cbd5e1',
                              borderRadius: '6px',
                              fontWeight: 900,
                              color: '#334155'
                            }}
                          >
                            {sCount}
                          </span>
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem', textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              minWidth: '80px',
                              padding: '0.28rem 0.55rem',
                              backgroundColor: '#dcfce7',
                              border: '1.5px solid #4ade80',
                              borderRadius: '6px',
                              fontWeight: 900,
                              color: '#14532d'
                            }}
                          >
                            {totPatient}
                          </span>
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem 0.55rem', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedWard(row.wardName);
                                if (rowPhotos.length > 0) {
                                  setPhotoPreviewModal({ wardName: row.wardName, photos: rowPhotos, activeIdx: 0 });
                                } else if (fileInputRef.current) {
                                  fileInputRef.current.click();
                                }
                              }}
                              title={rowPhotos.length > 0 ? `${rowPhotos.length} Photo(s)` : 'Click to Upload Diet Note Photo'}
                              style={{
                                width: '34px',
                                height: '28px',
                                borderRadius: '4px',
                                border: '1px solid #94a3b8',
                                backgroundColor: '#f1f5f9',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                                fontSize: '0.75rem'
                              }}
                            >
                              {rowPhotos.length > 0 ? (
                                <img
                                  src={rowPhotos[0].dataUrl}
                                  alt="Diet Note"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (
                                '📄'
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedWard(row.wardName);
                                if (rowPhotos.length > 0) {
                                  setPhotoPreviewModal({ wardName: row.wardName, photos: rowPhotos, activeIdx: 0 });
                                } else if (fileInputRef.current) {
                                  fileInputRef.current.click();
                                }
                              }}
                              style={{
                                backgroundColor: '#15803d',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '5px',
                                padding: '0.28rem 0.65rem',
                                fontWeight: 800,
                                fontSize: '0.78rem',
                                cursor: 'pointer'
                              }}
                            >
                              View {rowPhotos.length > 0 ? `(${rowPhotos.length})` : ''}
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteWardPhotos(row.wardName);
                              }}
                              title="Delete Photo"
                              style={{
                                backgroundColor: '#ef4444',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '5px',
                                padding: '0.28rem 0.45rem',
                                fontWeight: 800,
                                fontSize: '0.78rem',
                                cursor: 'pointer'
                              }}
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {/* GRAND TOTAL ROW */}
                  <tr style={{ backgroundColor: '#dbeafe', fontWeight: 900, borderTop: '2.5px solid #1e3a8a' }}>
                    <td colSpan={2} style={{ border: '1px solid #93c5fd', padding: '0.55rem 0.75rem', textAlign: 'right', color: '#1e3a8a' }}>
                      GRAND TOTAL (மொத்தம்) :
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#1e3a8a', fontSize: '1rem' }}>
                      {grandTotals.dietCount}
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#9d174d', fontSize: '1rem' }}>
                      {grandTotals.eggCount}
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#0369a1', fontSize: '1rem' }}>
                      {grandTotals.selfDietCount}
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#1e3a8a', fontSize: '1rem' }}>
                      {grandTotals.totalDiet}
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#334155', fontSize: '1rem' }}>
                      {grandTotals.totalSelfDiet}
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#15803d', fontSize: '1.05rem' }}>
                      {grandTotals.totalPatient}
                    </td>
                    <td style={{ border: '1px solid #93c5fd', padding: '0.55rem', textAlign: 'center', color: '#1e3a8a', fontSize: '0.85rem' }}>
                      {currentWardRows.reduce((s, r) => s + (Array.isArray(r.photos) ? r.photos.length : 0), 0)} Photo(s)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Three Info Cards Row: 1. Diet Note Photo Upload | 2. Photo Capture Rules | 3. Time & Schedule */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '0.85rem',
                marginBottom: '1rem'
              }}
            >
              {/* Card 1: Diet Note - Photo Upload */}
              <div
                style={{
                  backgroundColor: '#fdf2f8',
                  border: '2px solid #f472b6',
                  borderRadius: '12px',
                  padding: '0.75rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ fontWeight: 900, color: '#9d174d', fontSize: '0.92rem', marginBottom: '0.5rem' }}>
                  📷 Diet Note – Photo Upload ({selectedWard})
                </div>
                <div
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  style={{
                    border: '2px dashed #3b82f6',
                    borderRadius: '10px',
                    backgroundColor: '#ffffff',
                    padding: '0.75rem',
                    textAlign: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '1.45rem' }}>🖼️</div>
                  <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.88rem' }}>
                    Upload Diet Note Photo (JPG / PNG)
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1d4ed8', marginTop: '2px' }}>
                    (Max 20 Photos – Multiple Upload)
                  </div>
                </div>
              </div>

              {/* Card 2: Photo Capture Rules / புகைப்பட வழிமுறைகள் */}
              <div
                style={{
                  backgroundColor: '#eff6ff',
                  border: '2px solid #93c5fd',
                  borderRadius: '12px',
                  padding: '0.75rem 1rem'
                }}
              >
                <div style={{ fontWeight: 900, color: '#1e3a8a', fontSize: '0.92rem', marginBottom: '0.45rem' }}>
                  ℹ️ Photo Capture Rules / புகைப்பட வழிமுறைகள்
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.55 }}>
                  <div>✅ Take clear photo of the Diet Note (Ward-wise).</div>
                  <div>✅ Allowed Time : <strong>00:00 Hrs – 24:00 Hrs (same day)</strong>.</div>
                  <div>✅ If a new photo is uploaded (same ward &amp; date), it will automatically replace the previous photo.</div>
                  <div>✅ Maximum : <strong>20 Photos</strong> can be uploaded at a time.</div>
                </div>
              </div>

              {/* Card 3: Time & Schedule / நேரம் மற்றும் கால அட்டவணை */}
              <div
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '2px solid #86efac',
                  borderRadius: '12px',
                  padding: '0.75rem 1rem'
                }}
              >
                <div style={{ fontWeight: 900, color: '#14532d', fontSize: '0.92rem', marginBottom: '0.45rem' }}>
                  🕒 Time &amp; Schedule / நேரம் மற்றும் கால அட்டவணை
                </div>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.75 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #bbf7d0' }}>
                    <span>Data Entry Time :</span>
                    <strong>06:00 Hrs – 20:00 Hrs</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #bbf7d0' }}>
                    <span>Photo Upload Time :</span>
                    <strong>06:00 Hrs – 24:00 Hrs</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Reporting (Monthly) :</span>
                    <strong>Next Day 08:00 Hrs onwards</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons Row: <- Previous | Save | Save & Next -> | Monthly Sheet (Report) | Reset / Clear */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.65rem',
                padding: '0.75rem 1rem',
                backgroundColor: '#f1f5f9',
                border: '1.5px solid #cbd5e1',
                borderRadius: '12px',
                marginBottom: '1.1rem'
              }}
            >
              <button
                type="button"
                onClick={handleBackNavigation}
                style={{
                  padding: '0.55rem 1.25rem',
                  borderRadius: '8px',
                  border: '1.5px solid #94a3b8',
                  backgroundColor: '#ffffff',
                  color: '#1e293b',
                  fontWeight: 900,
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                ← Previous
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleSaveCurrentWard(true)}
                  style={{
                    padding: '0.58rem 1.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    boxShadow: '0 3px 8px rgba(21, 128, 61, 0.3)'
                  }}
                >
                  💾 Save
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await handleSaveCurrentWard(true);
                    const idx = wardList.indexOf(selectedWard);
                    if (idx >= 0 && idx < wardList.length - 1) {
                      setSelectedWard(wardList[idx + 1]);
                    }
                  }}
                  style={{
                    padding: '0.58rem 1.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    boxShadow: '0 3px 8px rgba(29, 78, 216, 0.3)'
                  }}
                >
                  Save &amp; Next ➔
                </button>

                <button
                  type="button"
                  onClick={() => setShowMonthlyReportModal(true)}
                  style={{
                    padding: '0.58rem 1.4rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(180deg, #7e22ce 0%, #581c87 100%)',
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    boxShadow: '0 3px 8px rgba(107, 33, 168, 0.3)'
                  }}
                >
                  📊 Monthly Sheet (Report)
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetClearForm}
                style={{
                  padding: '0.55rem 1.25rem',
                  borderRadius: '8px',
                  border: '1.5px solid #94a3b8',
                  backgroundColor: '#e2e8f0',
                  color: '#0f172a',
                  fontWeight: 900,
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                ↻ Reset / Clear
              </button>
            </div>

            {/* Bottom Section: Interactive 5-Screen Mobile (Android) Workflow Preview Cards (Matches Screenshot) */}
            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '2px solid #cbd5e1',
                borderRadius: '14px',
                padding: '0.9rem',
                display: 'flex',
                alignItems: 'stretch',
                gap: '0.65rem',
                overflowX: 'auto'
              }}
            >
              {/* Left Blue Banner */}
              <div
                onClick={() => {
                  setViewMode('MOBILE_STEPS');
                  setActiveStep(1);
                }}
                style={{
                  backgroundColor: '#0f296b',
                  color: '#ffffff',
                  borderRadius: '12px',
                  padding: '0.85rem 0.75rem',
                  minWidth: '120px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  cursor: 'pointer'
                }}
              >
                <div style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>📱</div>
                <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#fde047' }}>
                  Mobile (Android)
                </div>
                <div style={{ fontWeight: 900, fontSize: '0.85rem' }}>Workflow</div>
                <div style={{ fontSize: '0.75rem', color: '#bae6fd', marginTop: '2px' }}>
                  (Step by Step)
                </div>
              </div>

              {/* Card 1: Step 1 / படி 1 */}
              <div
                style={{
                  flex: 1,
                  minWidth: '195px',
                  backgroundColor: '#ffffff',
                  border: '2.5px solid #1e293b',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.4rem', textAlign: 'center', fontWeight: 900, fontSize: '0.78rem' }}>
                  <div>Step 1 / படி 1</div>
                  <div>Diet Date &amp; Ward</div>
                </div>
                <div style={{ padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.78rem' }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>Diet Date <span style={{ color: '#dc2626' }}>*</span></div>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                      style={{ width: '100%', padding: '0.28rem', borderRadius: '6px', border: '1px solid #94a3b8', fontWeight: 800, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800 }}>Ward Name <span style={{ color: '#dc2626' }}>*</span></div>
                    <select
                      value={selectedWard}
                      onChange={(e) => setSelectedWard(e.target.value)}
                      style={{ width: '100%', padding: '0.28rem', borderRadius: '6px', border: '1px solid #94a3b8', fontWeight: 800, boxSizing: 'border-box' }}
                    >
                      {wardList.map((w) => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ padding: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('MOBILE_STEPS');
                      setActiveStep(2);
                    }}
                    style={{ width: '100%', backgroundColor: '#15803d', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.35rem', fontWeight: 900, cursor: 'pointer' }}
                  >
                    Next ➔
                  </button>
                </div>
              </div>

              {/* Card 2: Step 2 / படி 2 */}
              <div
                style={{
                  flex: 1,
                  minWidth: '195px',
                  backgroundColor: '#ffffff',
                  border: '2.5px solid #1e293b',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.4rem', textAlign: 'center', fontWeight: 900, fontSize: '0.78rem' }}>
                  <div>Step 2 / படி 2</div>
                  <div>Sevilyar Details</div>
                </div>
                <div style={{ padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.78rem' }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>Sevilyar Name <span style={{ color: '#dc2626' }}>*</span></div>
                    <select
                      value={selectedSevilyar}
                      onChange={(e) => setSelectedSevilyar(e.target.value)}
                      style={{ width: '100%', padding: '0.35rem', borderRadius: '6px', border: '1px solid #94a3b8', fontWeight: 800, marginTop: '4px', boxSizing: 'border-box' }}
                    >
                      {sevilyarList.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ padding: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('MOBILE_STEPS');
                      setActiveStep(3);
                    }}
                    style={{ width: '100%', backgroundColor: '#15803d', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.35rem', fontWeight: 900, cursor: 'pointer' }}
                  >
                    Next ➔
                  </button>
                </div>
              </div>

              {/* Card 3: Step 3 / படி 3 */}
              <div
                style={{
                  flex: 1,
                  minWidth: '205px',
                  backgroundColor: '#ffffff',
                  border: '2.5px solid #1e293b',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.4rem', textAlign: 'center', fontWeight: 900, fontSize: '0.78rem' }}>
                  <div>Step 3 / படி 3</div>
                  <div>Patient Counts</div>
                </div>
                <div style={{ padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.76rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800 }}>Diet Count <span style={{ color: '#dc2626' }}>*</span></span>
                    <input
                      type="number"
                      min="0"
                      value={formDietCount}
                      onChange={(e) => setFormDietCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      style={{ width: '64px', padding: '0.2rem', textAlign: 'center', fontWeight: 900, borderRadius: '5px', border: '1px solid #94a3b8' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800 }}>Egg Count <span style={{ color: '#dc2626' }}>*</span></span>
                    <input
                      type="number"
                      min="0"
                      value={formEggCount}
                      onChange={(e) => setFormEggCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      style={{ width: '64px', padding: '0.2rem', textAlign: 'center', fontWeight: 900, borderRadius: '5px', border: '1px solid #94a3b8' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800 }}>Self Diet Count <span style={{ color: '#dc2626' }}>*</span></span>
                    <input
                      type="number"
                      min="0"
                      value={formSelfDietCount}
                      onChange={(e) => setFormSelfDietCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      style={{ width: '64px', padding: '0.2rem', textAlign: 'center', fontWeight: 900, borderRadius: '5px', border: '1px solid #94a3b8' }}
                    />
                  </div>
                </div>
                <div style={{ padding: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSaveCurrentWard(false);
                      setViewMode('MOBILE_STEPS');
                      setActiveStep(4);
                    }}
                    style={{ width: '100%', backgroundColor: '#15803d', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.35rem', fontWeight: 900, cursor: 'pointer' }}
                  >
                    Next ➔
                  </button>
                </div>
              </div>

              {/* Card 4: Step 4 / படி 4 */}
              <div
                style={{
                  flex: 1,
                  minWidth: '195px',
                  backgroundColor: '#ffffff',
                  border: '2.5px solid #1e293b',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.4rem', textAlign: 'center', fontWeight: 900, fontSize: '0.78rem' }}>
                  <div>Step 4 / படி 4</div>
                  <div>Diet Note Photo</div>
                </div>
                <div style={{ padding: '0.5rem', fontSize: '0.74rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ backgroundColor: '#f1f5f9', padding: '0.35rem 0.5rem', borderRadius: '6px', fontWeight: 800 }}>
                    <div>{selectedWard} Diet Note</div>
                    <div>Date : {formatIsoToSlash(selectedDate)}</div>
                    <div>Diet : {formDietCount} | Self : {formSelfDietCount}</div>
                    <div>Total : {(Number(formDietCount) || 0) + (Number(formSelfDietCount) || 0)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    style={{ width: '100%', backgroundColor: '#1d4ed8', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.32rem', fontWeight: 800, fontSize: '0.73rem', cursor: 'pointer' }}
                  >
                    📷 Upload Photo (Max 20)
                  </button>
                </div>
                <div style={{ padding: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('MOBILE_STEPS');
                      setActiveStep(5);
                    }}
                    style={{ width: '100%', backgroundColor: '#15803d', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.35rem', fontWeight: 900, cursor: 'pointer' }}
                  >
                    Next ➔
                  </button>
                </div>
              </div>

              {/* Card 5: Step 5 / படி 5 */}
              <div
                style={{
                  flex: 1,
                  minWidth: '195px',
                  backgroundColor: '#ffffff',
                  border: '2.5px solid #1e293b',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.4rem', textAlign: 'center', fontWeight: 900, fontSize: '0.78rem' }}>
                  <div>Step 5 / படி 5</div>
                  <div>Save &amp; Report</div>
                </div>
                <div style={{ padding: '0.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ color: '#16a34a', fontWeight: 900, fontSize: '0.82rem' }}>
                    ✅ Saved Successfully
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMonthlyReportModal(true)}
                    style={{ width: '100%', backgroundColor: '#6b21a8', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.32rem', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer' }}
                  >
                    📊 Monthly Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdfPortrait(printReportRef, `Ward_Diet_Book_${selectedDate}.pdf`)}
                    style={{ width: '100%', backgroundColor: '#eff6ff', color: '#1e3a8a', border: '1.5px solid #93c5fd', borderRadius: '6px', padding: '0.32rem', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer' }}
                  >
                    📄 Download PDF / Print
                  </button>
                </div>
                <div style={{ padding: '0.45rem' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          DEDICATED A4 PORTRAIT PRINTABLE & PDF EXPORT SHEET
      ===================================================================== */}
      <div
        ref={printReportRef}
        className="ward-diet-printable-a4"
        style={{
          width: '210mm',
          maxWidth: '100%',
          margin: '1.5rem auto',
          backgroundColor: '#ffffff',
          padding: '10mm 12mm',
          boxSizing: 'border-box',
          border: '1px solid #cbd5e1',
          borderRadius: '8px'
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
            HOSPITAL DIET MODULE – WARD DIET BOOK (BY WARD SEVILYAR)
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
            <span>Diet Date / உணவு தேதி : {formatIsoToSlash(selectedDate)}</span>
            <span>Printed On : {new Date().toLocaleString('en-IN')}</span>
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
          <thead>
            <tr style={{ backgroundColor: '#0b2b66', color: '#ffffff' }}>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center', width: '36px' }}>Sl.No</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Ward Name (வார்டு பெயர்)</th>
              <th style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'left' }}>Sevilyar Name (செவிலியர்)</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Diet Count</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Egg Count</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Self Diet</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Diet</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Self</th>
              <th style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>Total Patient</th>
            </tr>
          </thead>
          <tbody>
            {currentWardRows.map((row, idx) => {
              const d = Number(row.dietCount) || 0;
              const e = Number(row.eggCount) || 0;
              const s = Number(row.selfDietCount) || 0;
              return (
                <tr key={`pr_${row.wardName}_${idx}`}>
                  <td style={{ border: '1px solid #64748b', padding: '4px', textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 800 }}>{row.wardName}</td>
                  <td style={{ border: '1px solid #64748b', padding: '4px 6px', fontWeight: 700 }}>{row.sevilyarName || '—'}</td>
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
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{grandTotals.dietCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{grandTotals.eggCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{grandTotals.selfDietCount}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{grandTotals.totalDiet}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{grandTotals.totalSelfDiet}</td>
              <td style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'center' }}>{grandTotals.totalPatient}</td>
            </tr>
          </tbody>
        </table>

        {/* Signature Footer on A4 Portrait Sheet */}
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
          <div>Ward Sevilyar Signature</div>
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
              type="text"
              value={newWardInput}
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
                style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1.5px solid #94a3b8', backgroundColor: '#ffffff', fontWeight: 800, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCustomWard}
                style={{ padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}
              >
                Add Ward
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ADD SEVILYAR NAME
      ===================================================================== */}
      {showAddSevilyarModal && (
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
              + Add Sevilyar Name (செவிலியர் பெயர் சேர்க்க)
            </h3>
            <input
              type="text"
              value={newSevilyarInput}
              onChange={(e) => setNewSevilyarInput(e.target.value)}
              placeholder="e.g. Tmt. R. Tamilchelvi"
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
                onClick={() => setShowAddSevilyarModal(false)}
                style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1.5px solid #94a3b8', backgroundColor: '#ffffff', fontWeight: 800, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCustomSevilyar}
                style={{ padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', backgroundColor: '#1d4ed8', color: '#ffffff', fontWeight: 900, cursor: 'pointer' }}
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: PHOTO VIEWER LIGHTBOX
      ===================================================================== */}
      {photoPreviewModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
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
              maxWidth: '760px',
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
                alignItems: 'center'
              }}
            >
              <span style={{ fontWeight: 900 }}>
                📷 {photoPreviewModal.wardName} — Diet Note Photo ({photoPreviewModal.activeIdx + 1} / {photoPreviewModal.photos.length})
              </span>
              <button
                type="button"
                onClick={() => setPhotoPreviewModal(null)}
                style={{ backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.3rem 0.7rem', fontWeight: 900, cursor: 'pointer' }}
              >
                ✕ Close
              </button>
            </div>
            <div style={{ padding: '1rem', overflowY: 'auto', textAlign: 'center', backgroundColor: '#1e293b' }}>
              {photoPreviewModal.photos[photoPreviewModal.activeIdx] && (
                <img
                  src={photoPreviewModal.photos[photoPreviewModal.activeIdx].dataUrl}
                  alt="Diet Note"
                  style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: '8px', backgroundColor: '#ffffff' }}
                />
              )}
            </div>
            {photoPreviewModal.photos.length > 1 && (
              <div style={{ padding: '0.65rem', display: 'flex', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap', backgroundColor: '#f1f5f9' }}>
                {photoPreviewModal.photos.map((p, idx) => (
                  <button
                    key={p.id || idx}
                    type="button"
                    onClick={() => setPhotoPreviewModal((prev) => ({ ...prev, activeIdx: idx }))}
                    style={{
                      padding: '0.35rem 0.75rem',
                      borderRadius: '6px',
                      border: photoPreviewModal.activeIdx === idx ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                      backgroundColor: photoPreviewModal.activeIdx === idx ? '#dbeafe' : '#ffffff',
                      fontWeight: 900,
                      cursor: 'pointer'
                    }}
                  >
                    Photo #{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: MONTHLY SHEET (REPORT) WITH EXCEL, PDF & PRINT A4 PORTRAIT
      ===================================================================== */}
      {showMonthlyReportModal && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '1100px',
              width: '100%',
              maxHeight: '94vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '2.5px solid #581c87'
            }}
          >
            <div
              style={{
                background: 'linear-gradient(90deg, #3b0764 0%, #6b21a8 100%)',
                color: '#ffffff',
                padding: '0.85rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.65rem'
              }}
            >
              <div>
                <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>
                  📊 Ward Diet Book – Monthly Sheet Report ({selectedMonth}/{selectedYear})
                </div>
                <div style={{ fontSize: '0.78rem', color: '#e9d5ff' }}>
                  Reporting Schedule: Next Day 08:00 Hrs onwards • Excel, PDF &amp; A4 Portrait Print
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  style={{ padding: '0.38rem 0.65rem', borderRadius: '6px', fontWeight: 900 }}
                >
                  {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                    <option key={m} value={m}>Month: {m}</option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  style={{ padding: '0.38rem 0.65rem', borderRadius: '6px', fontWeight: 900 }}
                >
                  {['2025', '2026', '2027'].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleDownloadMonthlyExcel}
                  style={{ backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.42rem 0.85rem', fontWeight: 900, cursor: 'pointer' }}
                >
                  📥 Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadPdfPortrait(
                      printMonthlyRef,
                      `Ward_Diet_Book_Monthly_${selectedMonth}_${selectedYear}.pdf`
                    )
                  }
                  style={{ backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.42rem 0.85rem', fontWeight: 900, cursor: 'pointer' }}
                >
                  📄 PDF (A4 Portrait)
                </button>
                <button
                  type="button"
                  onClick={() => setShowMonthlyReportModal(false)}
                  style={{ backgroundColor: '#ffffff', color: '#0f172a', border: 'none', borderRadius: '6px', padding: '0.42rem 0.85rem', fontWeight: 900, cursor: 'pointer' }}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div style={{ padding: '1rem', overflowY: 'auto', flex: 1 }}>
              <div ref={printMonthlyRef} style={{ backgroundColor: '#ffffff', padding: '8px' }}>
                <div style={{ textAlign: 'center', marginBottom: '10px', borderBottom: '2px solid #3b0764', paddingBottom: '6px' }}>
                  <div style={{ fontWeight: 900, fontSize: '1.15rem', color: '#0b2b66' }}>
                    GOVERNMENT HOSPITAL, VIRUDHACHALAM — CUDDALORE DISTRICT
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.98rem', color: '#581c87' }}>
                    WARD DIET BOOK – MONTHLY SUMMARY SHEET ({selectedMonth}/{selectedYear})
                  </div>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#3b0764', color: '#ffffff' }}>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Sl.No</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Diet Date</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Wards Entered</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Total Diet</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Total Egg</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Total Self Diet</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Total Patient (Diet + Self)</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Photos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyReportRows.map((r, i) => (
                      <tr
                        key={r.dateIso}
                        onClick={() => {
                          setSelectedDate(r.dateIso);
                          setShowMonthlyReportModal(false);
                        }}
                        style={{
                          backgroundColor: r.dateIso === selectedDate ? '#f3e8ff' : i % 2 === 0 ? '#ffffff' : '#f8fafc',
                          cursor: 'pointer'
                        }}
                      >
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 700 }}>{i + 1}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 800, color: '#1e3a8a' }}>{r.displayDate}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 700 }}>{r.activeWards || ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 800 }}>{r.diet || ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 800 }}>{r.egg || ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 800 }}>{r.self || ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 900, color: '#15803d' }}>{r.totalPatient || ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 700 }}>{r.photos || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
