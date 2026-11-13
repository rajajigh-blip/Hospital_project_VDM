import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Database,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Search,
  RotateCcw,
  Upload,
  Edit2,
  Trash2,
  Save,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const MONTH_OPTIONS = [
  { value: 'ALL', label: 'All Months' },
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' }
];

const getTimestampString = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}${m}${day}_${h}${min}${s}`;
};

// Format YYYY-MM-DD -> DD/MM/YYYY
const formatDateDDMMYYYY = (isoDate) => {
  if (!isoDate) return '—';
  const clean = String(isoDate).trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [yyyy, mm, dd] = clean.split('-');
    return `${dd}/${mm}/${yyyy}`;
  }
  return clean;
};

// Normalize any date input (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or Excel serial number) -> YYYY-MM-DD
const normalizeToIsoDate = (rawVal) => {
  if (rawVal === null || rawVal === undefined || rawVal === '') return null;

  // Handle Excel serial date number
  if (typeof rawVal === 'number' && rawVal > 20000 && rawVal < 90000) {
    const utcDays = Math.floor(rawVal - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!isNaN(d.getTime())) {
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  }

  const str = String(rawVal).trim();
  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, yyyy, mm, dd] = isoMatch;
    return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch;
    return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  }

  return null;
};

// Format Chilli Grinding Set Quantity without Kg suffix (e.g. "2 Sets", "3 Sets", "5 Sets", or "—")
const formatChilliSetLabel = (setsVal) => {
  const num = parseInt(setsVal, 10);
  if (isNaN(num) || num <= 0) return '—';
  return `${num} ${num === 1 ? 'Set' : 'Sets'}`;
};

// Parse Chilli Grinding Set Quantity from Excel cell (e.g. "2 Sets", "3 Sets (66.189 Kg)", 2, "" or "—")
const parseChilliSetValue = (rawVal) => {
  if (rawVal === null || rawVal === undefined) return 0;
  const str = String(rawVal).trim();
  if (!str || str === '—' || str === '-' || str.toLowerCase().includes('not required')) return 0;
  const match = str.match(/(\d+)/);
  if (match) {
    return Math.max(0, parseInt(match[1], 10) || 0);
  }
  return 0;
};

// Parse optional numeric count while preserving blank ('') when not uploaded
const parseOptionalCount = (rawVal) => {
  if (rawVal === null || rawVal === undefined) return null;
  const str = String(rawVal).trim();
  if (str === '' || str === '—' || str === '-') return null;
  const num = parseInt(str.replace(/,/g, ''), 10);
  return isNaN(num) ? null : Math.max(0, num);
};

export default function HospitalDietDbBackupView({ onClose, initialExpandedDate = null }) {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [manualRecords, setManualRecords] = useState([]);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Pending & Applied Month / Year / Date filter states
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedDateFilter, setSelectedDateFilter] = useState('');

  const [appliedMonth, setAppliedMonth] = useState('ALL');
  const [appliedYear, setAppliedYear] = useState('ALL');
  const [appliedDateFilter, setAppliedDateFilter] = useState('');

  // Individual Date Record Edit & Delete states
  const [editingDate, setEditingDate] = useState(null);
  const [editForm, setEditForm] = useState({
    totalDiet: 0,
    totalSelfFood: 0,
    totalEgg: 0,
    chilliSetCount: 0
  });
  const [rowActionLoading, setRowActionLoading] = useState(null);

  const fileInputRef = useRef(null);

  // One-time selective localStorage count reset (clears Total Diet, Egg, Self Food & Chilli Grinding Set Quantity in local cache; preserves Food Items, Contractors, Vegetable Items, etc.)
  useEffect(() => {
    try {
      if (localStorage.getItem('gh_selective_diet_counts_reset_v2') !== 'true') {
        const allKeys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) allKeys.push(k);
        }
        allKeys.forEach(k => {
          if (k.startsWith('gh_diet_direct_totals_')) {
            localStorage.setItem(
              k,
              JSON.stringify({
                totalPatients: 0,
                totalEgg: 0,
                totalSelfFood: 0,
                isManualEntry: true
              })
            );
          } else if (k.startsWith('gh_chilli_grinding_sets_') || k.startsWith('gh_chilli_grinding_kg_')) {
            localStorage.setItem(k, '0');
          } else if (k.startsWith('gh_chilli_grinding_lock_')) {
            localStorage.setItem(k, 'false');
          } else if (k.startsWith('gh_manual_diet_v1_') || (k.startsWith('gh_manual_diet_') && !k.startsWith('gh_manual_diet_lock_'))) {
            try {
              const raw = localStorage.getItem(k);
              const parsed = raw ? JSON.parse(raw) : null;
              if (Array.isArray(parsed)) {
                const zeroed = parsed.map(r => ({
                  ...r,
                  dietCount: 0,
                  selfFoodCount: 0,
                  eggCount: 0
                }));
                localStorage.setItem(k, JSON.stringify(zeroed));
              }
            } catch (e) {}
          }
        });
        localStorage.setItem('gh_selective_diet_counts_reset_v2', 'true');
      }
    } catch (e) {}
  }, []);

  // Fetch Hospital Diet dataset from PostgreSQL Database WITHOUT Auto-Updating Diet Count or Last Updated Timestamp
  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const headers = { 'Cache-Control': 'no-cache' };
      const recordsRes = await fetch(`${API_BASE_URL}/api/diet/records?_t=${Date.now()}`, { headers }).catch(() => null);

      let deletedSet = new Set();
      try {
        const rawDel = localStorage.getItem('gh_deleted_diet_dates_v1');
        if (rawDel) {
          const parsedDel = JSON.parse(rawDel);
          if (Array.isArray(parsedDel)) {
            deletedSet = new Set(parsedDel);
          }
        }
      } catch (e) {}

      const mergedByDate = {};

      if (recordsRes && recordsRes.ok) {
        const data = await recordsRes.json();
        if (Array.isArray(data) && data.length > 0) {
          data.forEach(rec => {
            const rawDate = normalizeToIsoDate(rec.dietDate || rec.date);
            if (!rawDate) return;
            let parsedObj = null;
            if (rec.dataJson) {
              try {
                parsedObj = JSON.parse(rec.dataJson);
              } catch (e) {}
            }

            if (parsedObj?.isDeleted === true || deletedSet.has(rawDate)) {
              return;
            }

            const cSets = Math.max(0, parseInt(parsedObj?.chilliSetCount, 10) || 0);
            const hasExplicitBlankDiet = parsedObj?.blankFields?.totalDiet === true;
            const hasExplicitBlankSelf = parsedObj?.blankFields?.totalSelfFood === true;
            const hasExplicitBlankEgg = parsedObj?.blankFields?.totalEgg === true;

            const rawDietVal = rec.totalDiet !== undefined && rec.totalDiet !== null
              ? parseInt(rec.totalDiet, 10)
              : parseInt(parsedObj?.directTotals?.totalPatients, 10);
            const rawSelfVal = rec.totalSelfFood !== undefined && rec.totalSelfFood !== null
              ? parseInt(rec.totalSelfFood, 10)
              : parseInt(parsedObj?.directTotals?.totalSelfFood, 10);
            const rawEggVal = rec.totalEgg !== undefined && rec.totalEgg !== null
              ? parseInt(rec.totalEgg, 10)
              : parseInt(parsedObj?.directTotals?.totalEgg, 10);

            const dietNum = hasExplicitBlankDiet || isNaN(rawDietVal) ? 0 : rawDietVal;
            const selfNum = hasExplicitBlankSelf || isNaN(rawSelfVal) ? 0 : rawSelfVal;
            const eggNum = hasExplicitBlankEgg || isNaN(rawEggVal) ? 0 : rawEggVal;
            const isClearedRow =
              parsedObj?.isCleared === true ||
              (dietNum <= 0 && selfNum <= 0 && eggNum <= 0 && cSets <= 0);

            mergedByDate[rawDate] = {
              ...rec,
              dietDate: rawDate,
              displayDate: formatDateDDMMYYYY(rawDate),
              isCleared: isClearedRow,
              totalDiet: hasExplicitBlankDiet || dietNum <= 0 ? '' : dietNum,
              totalSelfFood: hasExplicitBlankSelf || selfNum <= 0 ? '' : selfNum,
              totalEgg: hasExplicitBlankEgg || eggNum <= 0 ? '' : eggNum,
              chilliSetCount: cSets,
              chilliSetDisplay: cSets > 0 ? formatChilliSetLabel(cSets) : '',
              updatedAt: isClearedRow ? null : (parsedObj?.preservedUpdatedAt || rec.updatedAt || null)
            };
          });
        }
      }

      const loadedRecords = Object.values(mergedByDate).sort((a, b) =>
        String(b.dietDate || '').localeCompare(String(a.dietDate || ''))
      );

      setManualRecords(loadedRecords);
    } catch (err) {
      console.error('Error fetching hospital diet database records:', err);
      setStatusMsg({ type: 'error', text: 'Failed to connect and fetch Hospital Diet database records.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Available Years dynamically derived from records + standard years
  const yearOptions = useMemo(() => {
    const yearsSet = new Set(['2023', '2024', '2025', '2026', '2027']);
    manualRecords.forEach(r => {
      if (r.dietDate && r.dietDate.length >= 4) {
        yearsSet.add(r.dietDate.slice(0, 4));
      }
    });
    return Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
  }, [manualRecords]);

  // Filtered Records based on applied Month / Year / Date filter
  const filteredRecords = useMemo(() => {
    return manualRecords.filter(rec => {
      const iso = String(rec.dietDate || '');
      if (appliedDateFilter) {
        if (iso !== appliedDateFilter) return false;
      }
      if (appliedYear !== 'ALL') {
        if (!iso.startsWith(`${appliedYear}-`)) return false;
      }
      if (appliedMonth !== 'ALL') {
        const recMonth = iso.slice(5, 7);
        if (recMonth !== appliedMonth) return false;
      }
      return true;
    });
  }, [manualRecords, appliedMonth, appliedYear, appliedDateFilter]);

  const totalDietCount = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + (parseInt(r.totalDiet, 10) || 0), 0),
    [filteredRecords]
  );

  const totalEggCount = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + (parseInt(r.totalEgg, 10) || 0), 0),
    [filteredRecords]
  );

  // Search & Clear handlers
  const handleSearch = () => {
    setAppliedMonth(selectedMonth);
    setAppliedYear(selectedYear);
    setAppliedDateFilter(selectedDateFilter);
  };

  const handleClearFilter = () => {
    setSelectedMonth('ALL');
    setSelectedYear('ALL');
    setSelectedDateFilter('');
    setAppliedMonth('ALL');
    setAppliedYear('ALL');
    setAppliedDateFilter('');
  };

  // Get human-readable filter label for exports
  const getFilterSummaryLabel = () => {
    if (appliedDateFilter) {
      return `Date: ${formatDateDDMMYYYY(appliedDateFilter)}`;
    }
    const mObj = MONTH_OPTIONS.find(m => m.value === appliedMonth);
    const mName = mObj ? mObj.label : 'All Months';
    const yName = appliedYear === 'ALL' ? 'All Years' : appliedYear;
    if (appliedMonth === 'ALL' && appliedYear === 'ALL') return 'All Records';
    return `${mName} ${yName}`;
  };

  // 2. Download Excel (.xlsx) matching Database Preview Table columns
  const handleDownloadExcel = () => {
    try {
      const timestamp = getTimestampString();
      const workbook = XLSX.utils.book_new();

      const excelRows = filteredRecords.map((rec, idx) => ({
        'Sl.No': rec.isCleared ? '' : idx + 1,
        'Diet Date': rec.isCleared ? '' : (rec.displayDate || formatDateDDMMYYYY(rec.dietDate)),
        'Total Diet': Number(rec.totalDiet) > 0 ? Number(rec.totalDiet) : '',
        'Total Self Food': Number(rec.totalSelfFood) > 0 ? Number(rec.totalSelfFood) : '',
        'Total Egg': Number(rec.totalEgg) > 0 ? Number(rec.totalEgg) : '',
        'Chilli Grinding Set Quantity': rec.chilliSetCount > 0 ? formatChilliSetLabel(rec.chilliSetCount) : '',
        'Last Updated': !rec.isCleared && rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('en-IN') : ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelRows);
      worksheet['!cols'] = [
        { wch: 8 },
        { wch: 15 },
        { wch: 14 },
        { wch: 16 },
        { wch: 14 },
        { wch: 28 },
        { wch: 24 }
      ];
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Hospital Diet DB Records');

      const suffix = appliedMonth !== 'ALL' || appliedYear !== 'ALL'
        ? `_${appliedMonth}_${appliedYear}`
        : '';
      XLSX.writeFile(workbook, `Hospital_Diet_DB_Backup${suffix}_${timestamp}.xlsx`);

      setStatusMsg({
        type: 'success',
        text: `Excel downloaded successfully (${filteredRecords.length} records).`
      });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 4000);
    } catch (err) {
      console.error('Error generating Excel:', err);
      setStatusMsg({ type: 'error', text: 'Failed to generate Excel file.' });
    }
  };

  // 3. Download PDF (.pdf) in Landscape Layout with Hospital Diet Database Header
  const handleDownloadPDF = () => {
    try {
      const timestamp = getTimestampString();
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

      // Official Hospital Diet Database Header
      doc.setFillColor(15, 59, 140);
      doc.rect(10, 10, 277, 22, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT', 148.5, 18, { align: 'center' });

      doc.setFontSize(10.5);
      doc.text('HOSPITAL DIET – DATABASE BACKUP RECORDS (hospitalDiet_db_backup)', 148.5, 25, { align: 'center' });

      // Sub-header metadata bar
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`Filter: ${getFilterSummaryLabel()}   |   Saved Dates: ${filteredRecords.length}`, 12, 38);
      doc.text(
        `Total Diet Sum: ${totalDietCount.toLocaleString('en-IN')}   |   Total Egg Sum: ${totalEggCount.toLocaleString('en-IN')}   |   Exported: ${new Date().toLocaleString('en-IN')}`,
        285,
        38,
        { align: 'right' }
      );

      const tableBody = filteredRecords.map((rec, idx) => [
        rec.isCleared ? '' : idx + 1,
        rec.isCleared ? '' : (rec.displayDate || formatDateDDMMYYYY(rec.dietDate)),
        Number(rec.totalDiet) > 0 ? rec.totalDiet : '',
        Number(rec.totalSelfFood) > 0 ? rec.totalSelfFood : '',
        Number(rec.totalEgg) > 0 ? rec.totalEgg : '',
        rec.chilliSetCount > 0 ? formatChilliSetLabel(rec.chilliSetCount) : '',
        !rec.isCleared && rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('en-IN') : ''
      ]);

      autoTable(doc, {
        startY: 42,
        head: [[
          'Sl.No',
          'Diet Date',
          'Total Diet',
          'Total Self Food',
          'Total Egg',
          'Chilli Grinding Set Quantity',
          'Last Updated'
        ]],
        body: tableBody,
        theme: 'grid',
        styles: {
          fontSize: 9.5,
          cellPadding: 3,
          halign: 'center',
          valign: 'middle',
          lineColor: [203, 213, 225],
          lineWidth: 0.25
        },
        headStyles: {
          fillColor: [15, 59, 140],
          textColor: [255, 255, 255],
          fontStyle: 'bold'
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        columnStyles: {
          0: { cellWidth: 18 },
          1: { cellWidth: 34, fontStyle: 'bold', textColor: [30, 64, 175] },
          2: { cellWidth: 32, fontStyle: 'bold', textColor: [29, 78, 216] },
          3: { cellWidth: 36 },
          4: { cellWidth: 32, fontStyle: 'bold', textColor: [180, 83, 9] },
          5: { cellWidth: 55, fontStyle: 'bold' },
          6: { cellWidth: 60 }
        },
        margin: { left: 10, right: 10 }
      });

      const suffix = appliedMonth !== 'ALL' || appliedYear !== 'ALL'
        ? `_${appliedMonth}_${appliedYear}`
        : '';
      doc.save(`Hospital_Diet_DB_Backup${suffix}_${timestamp}.pdf`);

      setStatusMsg({
        type: 'success',
        text: `PDF downloaded successfully (${filteredRecords.length} records in Landscape layout).`
      });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 4000);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setStatusMsg({ type: 'error', text: 'Failed to generate PDF file.' });
    }
  };

  // 4. Bulk Upload Excel (.xlsx / .xls / .csv) -> Save directly to hospitalDiet_db_backup table without duplicates
  const handleBulkUploadExcel = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    setUploading(true);
    setStatusMsg({ type: '', text: '' });

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error('Excel file has no sheets.');
      }
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        throw new Error('No rows found in the selected Excel file.');
      }

      // Deduplicate rows by normalized ISO date (last row in Excel for a given date wins)
      const uniqueDateMap = new Map();

      rawRows.forEach(row => {
        // Normalize keys case-insensitively
        const normRow = {};
        Object.keys(row).forEach(k => {
          normRow[String(k).trim().toLowerCase()] = row[k];
        });

        const rawDateVal =
          normRow['diet date'] ??
          normRow['date'] ??
          normRow['diet_date'] ??
          normRow['dietdate'] ??
          normRow['தேதி'] ??
          '';

        const isoDate = normalizeToIsoDate(rawDateVal);
        if (!isoDate) return;

        const rawDiet =
          normRow['total diet'] ??
          normRow['total diet count'] ??
          normRow['diet count'] ??
          normRow['diet'] ??
          normRow['total_diet'] ??
          '';

        const rawSelf =
          normRow['total self food'] ??
          normRow['total self food count'] ??
          normRow['self food count'] ??
          normRow['self food'] ??
          normRow['total_self_food'] ??
          '';

        const rawEgg =
          normRow['total egg'] ??
          normRow['total egg count'] ??
          normRow['egg required count'] ??
          normRow['egg count'] ??
          normRow['egg'] ??
          normRow['total_egg'] ??
          '';

        const rawChilli =
          normRow['chilli grinding set quantity'] ??
          normRow['chilli grinding'] ??
          normRow['chilli sets'] ??
          normRow['chilli set'] ??
          normRow['chilli'] ??
          '';

        const parsedDiet = parseOptionalCount(rawDiet);
        const parsedSelf = parseOptionalCount(rawSelf);
        const parsedEgg = parseOptionalCount(rawEgg);
        const parsedChilliSets = parseChilliSetValue(rawChilli);

        uniqueDateMap.set(isoDate, {
          isoDate,
          parsedDiet,
          parsedSelf,
          parsedEgg,
          parsedChilliSets
        });
      });

      if (uniqueDateMap.size === 0) {
        throw new Error('No valid Diet Date rows found in the Excel file.');
      }

      // Save each deduplicated record directly to the database (`POST /api/diet/manual`)
      const entries = Array.from(uniqueDateMap.values());
      let savedCount = 0;

      for (const item of entries) {
        const dietNum = item.parsedDiet !== null ? item.parsedDiet : 0;
        const selfNum = item.parsedSelf !== null ? item.parsedSelf : 0;
        const eggNum = item.parsedEgg !== null ? item.parsedEgg : 0;

        const payload = {
          date: item.isoDate,
          isNewEntryAttempt: false,
          dataJson: JSON.stringify({
            isDeleted: false,
            rows: [],
            calculationMethod: 'DIRECT_TOTAL',
            directTotals: {
              totalPatients: dietNum,
              totalSelfFood: selfNum,
              totalEgg: eggNum,
              isManualEntry: true
            },
            blankFields: {
              totalDiet: item.parsedDiet === null,
              totalSelfFood: item.parsedSelf === null,
              totalEgg: item.parsedEgg === null
            },
            chilliSetCount: item.parsedChilliSets,
            isChilliLocked: true,
            isLocked: true,
            bulkUploadedAt: new Date().toISOString()
          }),
          totalDiet: dietNum,
          totalSelfFood: selfNum,
          totalEgg: eggNum
        };

        const res = await fetch(`${API_BASE_URL}/api/diet/manual`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          savedCount++;
        }
      }

      await fetchAllData();
      setStatusMsg({
        type: 'success',
        text: `Bulk Upload completed: ${savedCount} unique date record(s) saved directly to hospitalDiet_db_backup.`
      });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 5000);
    } catch (err) {
      console.error('Error during Excel Bulk Upload:', err);
      setStatusMsg({
        type: 'error',
        text: err.message || 'Failed to upload Excel file.'
      });
    } finally {
      setUploading(false);
    }
  };

  // Start inline editing for a single date record without affecting any other date
  const handleStartEdit = (rec) => {
    setEditingDate(rec.dietDate);
    setEditForm({
      totalDiet: rec.totalDiet === '' ? 0 : (Number(rec.totalDiet) || 0),
      totalSelfFood: rec.totalSelfFood === '' ? 0 : (Number(rec.totalSelfFood) || 0),
      totalEgg: rec.totalEgg === '' ? 0 : (Number(rec.totalEgg) || 0),
      chilliSetCount: Number(rec.chilliSetCount) || 0
    });
  };

  const handleCancelEdit = () => {
    setEditingDate(null);
  };

  // Save edited values for ONLY the targeted date record
  const handleSaveEdit = async (rec) => {
    const targetDate = rec.dietDate;
    if (!targetDate) return;

    const newDiet = Math.max(0, parseInt(editForm.totalDiet, 10) || 0);
    const newSelf = Math.max(0, parseInt(editForm.totalSelfFood, 10) || 0);
    const newEgg = Math.max(0, parseInt(editForm.totalEgg, 10) || 0);
    const newChilliSets = Math.max(0, parseInt(editForm.chilliSetCount, 10) || 0);
    const isNowCleared = newDiet <= 0 && newSelf <= 0 && newEgg <= 0 && newChilliSets <= 0;

    setRowActionLoading(targetDate);
    setStatusMsg({ type: '', text: '' });

    try {
      const nowIso = new Date().toISOString();
      const payload = {
        date: targetDate,
        isNewEntryAttempt: false,
        clearRecordValues: isNowCleared,
        dataJson: JSON.stringify({
          isDeleted: false,
          isCleared: isNowCleared,
          rows: [],
          calculationMethod: 'DIRECT_TOTAL',
          directTotals: {
            totalPatients: newDiet,
            totalSelfFood: newSelf,
            totalEgg: newEgg,
            isManualEntry: true
          },
          blankFields: {
            slNo: isNowCleared,
            dietDate: isNowCleared,
            totalDiet: newDiet <= 0,
            totalSelfFood: newSelf <= 0,
            totalEgg: newEgg <= 0,
            chilliSetCount: newChilliSets <= 0,
            updatedAt: isNowCleared
          },
          chilliSetCount: newChilliSets,
          isChilliLocked: newChilliSets > 0,
          isLocked: !isNowCleared,
          preservedUpdatedAt: isNowCleared ? null : nowIso,
          updatedViaDbBackupAt: isNowCleared ? null : nowIso
        }),
        totalDiet: newDiet,
        totalSelfFood: newSelf,
        totalEgg: newEgg
      };

      const res = await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error(`Failed to update record for ${rec.displayDate || targetDate}`);
      }

      // Sync localStorage for this date only
      try {
        localStorage.setItem(`gh_diet_calc_method_${targetDate}`, 'DIRECT_TOTAL');
        localStorage.setItem(
          `gh_diet_direct_totals_${targetDate}`,
          JSON.stringify({
            totalPatients: newDiet,
            totalSelfFood: newSelf,
            totalEgg: newEgg,
            isManualEntry: true
          })
        );
        localStorage.setItem(`gh_chilli_grinding_sets_${targetDate}`, String(newChilliSets));
        localStorage.setItem(`gh_chilli_grinding_lock_${targetDate}`, newChilliSets > 0 ? 'true' : 'false');
        const rawDeleted = localStorage.getItem('gh_deleted_diet_dates_v1');
        if (rawDeleted) {
          const arr = JSON.parse(rawDeleted);
          if (Array.isArray(arr) && arr.includes(targetDate)) {
            localStorage.setItem('gh_deleted_diet_dates_v1', JSON.stringify(arr.filter(d => d !== targetDate)));
          }
        }
      } catch (e) {}

      setManualRecords(prev =>
        prev.map(item =>
          item.dietDate === targetDate
            ? {
                ...item,
                isCleared: isNowCleared,
                totalDiet: newDiet > 0 ? newDiet : '',
                totalSelfFood: newSelf > 0 ? newSelf : '',
                totalEgg: newEgg > 0 ? newEgg : '',
                chilliSetCount: newChilliSets,
                updatedAt: isNowCleared ? null : nowIso
              }
            : item
        )
      );
      setEditingDate(null);
      setStatusMsg({
        type: 'success',
        text: `Record for ${rec.displayDate || formatDateDDMMYYYY(targetDate)} updated successfully (Diet: ${newDiet}, Self Food: ${newSelf}, Egg: ${newEgg}, Chilli Grinding: ${newChilliSets > 0 ? formatChilliSetLabel(newChilliSets) : '—'}).`
      });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 4500);
    } catch (err) {
      console.error('Error updating date record:', err);
      setStatusMsg({
        type: 'error',
        text: err.message || 'Failed to update record.'
      });
    } finally {
      setRowActionLoading(null);
    }
  };

  // Delete ONLY the targeted date record without affecting any other date
  const handleDeleteRecord = async (rec) => {
    const targetDate = rec.dietDate;
    if (!targetDate) return;
    const displayLabel = rec.displayDate || formatDateDDMMYYYY(targetDate);

    const confirmed = window.confirm(
      `Are you sure you want to delete the diet record for ${displayLabel}?\n\nOnly ${displayLabel} will be removed. All other dates will remain unchanged.`
    );
    if (!confirmed) return;

    setRowActionLoading(targetDate);
    setStatusMsg({ type: '', text: '' });

    try {
      // 1. Mark record as deleted & zeroed in backend PostgreSQL dataJson (works immediately even before container restart)
      await fetch(`${API_BASE_URL}/api/diet/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: targetDate,
          isNewEntryAttempt: false,
          dataJson: JSON.stringify({
            isDeleted: true,
            rows: [],
            calculationMethod: 'DIRECT_TOTAL',
            directTotals: { totalPatients: 0, totalSelfFood: 0, totalEgg: 0, isManualEntry: true },
            chilliSetCount: 0,
            isChilliLocked: false,
            isLocked: false,
            deletedAt: new Date().toISOString()
          }),
          totalDiet: 0,
          totalSelfFood: 0,
          totalEgg: 0
        })
      });

      // 2. Also call DELETE endpoint for hard deletion when supported by backend
      try {
        await fetch(`${API_BASE_URL}/api/diet/manual?date=${encodeURIComponent(targetDate)}`, {
          method: 'DELETE'
        });
      } catch (e) {}

      // 3. Clean up localStorage keys ONLY for targetDate and record in deleted dates set
      try {
        const keysToRemove = [
          `gh_manual_diet_v1_${targetDate}`,
          `gh_manual_diet_lock_v1_${targetDate}`,
          `gh_diet_calc_method_${targetDate}`,
          `gh_diet_direct_totals_${targetDate}`,
          `gh_chilli_grinding_sets_${targetDate}`,
          `gh_chilli_grinding_lock_${targetDate}`,
          `gh_chilli_grinding_kg_${targetDate}`,
          `gh_poriyal_selection_v1_${targetDate}`,
          `gh_poriyal_lock_v1_${targetDate}`,
          `gh_diet_saved_steps_v1_${targetDate}`
        ];
        keysToRemove.forEach(k => localStorage.removeItem(k));

        const rawDeleted = localStorage.getItem('gh_deleted_diet_dates_v1');
        const arr = rawDeleted ? JSON.parse(rawDeleted) : [];
        const nextDeleted = Array.isArray(arr) ? Array.from(new Set([...arr, targetDate])) : [targetDate];
        localStorage.setItem('gh_deleted_diet_dates_v1', JSON.stringify(nextDeleted));
      } catch (e) {}

      setManualRecords(prev => prev.filter(item => item.dietDate !== targetDate));
      if (editingDate === targetDate) {
        setEditingDate(null);
      }
      setStatusMsg({
        type: 'success',
        text: `Record for ${displayLabel} has been deleted.`
      });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 4500);
    } catch (err) {
      console.error('Error deleting date record:', err);
      setStatusMsg({
        type: 'error',
        text: err.message || 'Failed to delete record.'
      });
    } finally {
      setRowActionLoading(null);
    }
  };

  // Render colored pill badge for Chilli Grinding Set Quantity; return empty when 0/cleared
  const renderChilliSetBadge = (setsCount) => {
    const count = parseInt(setsCount, 10) || 0;
    if (count <= 0) {
      return '';
    }

    let bg = '#fee2e2';
    let fg = '#991b1b';
    if (count === 3 || count === 4) {
      bg = '#dbeafe';
      fg = '#1e40af';
    } else if (count >= 5) {
      bg = '#dcfce7';
      fg = '#166534';
    }

    return (
      <span
        style={{
          display: 'inline-block',
          minWidth: '130px',
          padding: '0.28rem 0.85rem',
          borderRadius: '999px',
          backgroundColor: bg,
          color: fg,
          fontWeight: 800,
          fontSize: '0.88rem',
          textAlign: 'center'
        }}
      >
        {formatChilliSetLabel(count)}
      </span>
    );
  };

  return (
    <div style={{ padding: '1rem', backgroundColor: '#f8fafc', minHeight: '85vh', boxSizing: 'border-box' }}>
      {/* Main Card Container */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          padding: '1.25rem 1.5rem',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
          border: '1.5px solid #cbd5e1'
        }}
      >
        {/* 1. Top Title Bar with Refresh Records & Close Button */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.1rem',
            flexWrap: 'wrap',
            gap: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 4px 10px rgba(2,132,199,0.3)'
              }}
            >
              <Database size={26} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, color: '#0f172a' }}>
                Hospital Diet – Database Backup (hospitalDiet_db_backup)
              </h2>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.88rem', color: '#475569', fontWeight: 600 }}>
                மருத்துவமனை உணவு தரவுத்தள காப்புப்பிரதி – பதிவுகள் பார்வை, தேடல், பதிவிறக்கம் மற்றும் தொகுதி பதிவேற்றம்
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
            <button
              type="button"
              onClick={fetchAllData}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 1.15rem',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: loading ? 'wait' : 'pointer',
                boxShadow: '0 2px 5px rgba(2,132,199,0.25)'
              }}
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Refreshing...' : 'Refresh Records'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (typeof onClose === 'function') {
                  onClose();
                } else {
                  window.history.back();
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.55rem 1.05rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1.5px solid #cbd5e1',
                borderRadius: '8px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <X size={16} /> Close
            </button>
          </div>
        </div>

        {/* 2. Search, Filter, Download & Bulk Upload Toolbar Row */}
        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1.5px solid #cbd5e1',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            marginBottom: '1.15rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          {/* Left: Month & Year Selection + Search & Clear */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, fontSize: '0.92rem', color: '#1e3a8a' }}>
              <Calendar size={17} color="#1d4ed8" />
              <span>Month &amp; Year / மாதம் &amp; ஆண்டு :</span>
            </div>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              title="Select Month"
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '7px',
                border: '1.5px solid #94a3b8',
                backgroundColor: '#ffffff',
                fontWeight: 700,
                fontSize: '0.9rem',
                color: '#0f172a',
                cursor: 'pointer'
              }}
            >
              {MONTH_OPTIONS.map(m => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              title="Select Year"
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '7px',
                border: '1.5px solid #94a3b8',
                backgroundColor: '#ffffff',
                fontWeight: 700,
                fontSize: '0.9rem',
                color: '#0f172a',
                cursor: 'pointer'
              }}
            >
              <option value="ALL">All Years</option>
              {yearOptions.map(yr => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={selectedDateFilter}
              onChange={(e) => setSelectedDateFilter(e.target.value)}
              title="Optional Date-wise Filter"
              style={{
                padding: '0.4rem 0.65rem',
                borderRadius: '7px',
                border: '1.5px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
                color: '#334155'
              }}
            />

            <button
              type="button"
              onClick={handleSearch}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.48rem 1rem',
                backgroundColor: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(21,128,61,0.25)'
              }}
            >
              <Search size={15} /> Search
            </button>

            <button
              type="button"
              onClick={handleClearFilter}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.48rem 0.9rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1.5px solid #94a3b8',
                borderRadius: '7px',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={14} /> Clear
            </button>
          </div>

          {/* Right: Download Excel, Download PDF & Bulk Upload Excel */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 1.05rem',
                backgroundColor: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: loading ? 'wait' : 'pointer',
                boxShadow: '0 2px 4px rgba(21,128,61,0.25)'
              }}
            >
              <FileSpreadsheet size={16} /> Download Excel
            </button>

            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 1.05rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                border: 'none',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: loading ? 'wait' : 'pointer',
                boxShadow: '0 2px 4px rgba(220,38,38,0.25)'
              }}
            >
              <FileText size={16} /> Download PDF
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleBulkUploadExcel}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 1.1rem',
                backgroundColor: '#1d4ed8',
                color: '#ffffff',
                border: 'none',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: uploading || loading ? 'wait' : 'pointer',
                boxShadow: '0 2px 4px rgba(29,78,216,0.25)'
              }}
            >
              <Upload size={16} />
              {uploading ? 'Uploading...' : 'Bulk Upload Excel'}
            </button>
          </div>
        </div>

        {/* Status Alert Banner */}
        {statusMsg.text && (
          <div
            style={{
              padding: '10px 16px',
              borderRadius: '9px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '8px',
              fontSize: '0.94rem',
              fontWeight: 800,
              backgroundColor: statusMsg.type === 'error' ? '#fee2e2' : '#ecfdf5',
              color: statusMsg.type === 'error' ? '#b91c1c' : '#047857',
              border: `2px solid ${statusMsg.type === 'error' ? '#ef4444' : '#10b981'}`
            }}
          >
            {statusMsg.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* 3. Hospital Diet Database Records Preview Table */}
        <div
          style={{
            border: '1.5px solid #0f3b8c',
            borderRadius: '10px',
            overflow: 'hidden',
            backgroundColor: '#ffffff'
          }}
        >
          <div
            style={{
              backgroundColor: '#0f3b8c',
              color: '#ffffff',
              padding: '0.8rem 1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem'
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Calendar size={18} />
              <span>
                Hospital Diet Database Records Preview ({filteredRecords.length} Saved Dates)
              </span>
            </div>
            <span style={{ fontSize: '0.92rem', fontWeight: 700 }}>
              Total Diet Sum: <strong>{totalDietCount.toLocaleString('en-IN')}</strong> &nbsp;|&nbsp; Total Egg Sum:{' '}
              <strong>{totalEggCount.toLocaleString('en-IN')}</strong>
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #0f3b8c' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem 0.5rem', textAlign: 'center', width: '65px', color: '#0f3b8c', fontWeight: 800 }}>
                    Sl.No
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '140px', color: '#0f3b8c', fontWeight: 800 }}>
                    Diet Date
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '130px', color: '#0f3b8c', fontWeight: 800 }}>
                    Total Diet
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '140px', color: '#0f3b8c', fontWeight: 800 }}>
                    Total Self Food
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '130px', color: '#0f3b8c', fontWeight: 800 }}>
                    Total Egg
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '220px', color: '#0f3b8c', fontWeight: 800 }}>
                    Chilli Grinding Set Quantity
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '200px', color: '#0f3b8c', fontWeight: 800 }}>
                    Last Updated
                  </th>
                  <th className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.7rem', textAlign: 'center', width: '175px', color: '#0f3b8c', fontWeight: 800 }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ padding: '2.25rem', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                      No manual diet records found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec, idx) => {
                    const isHighlighted = initialExpandedDate && rec.dietDate === initialExpandedDate;
                    const isEditing = editingDate === rec.dietDate;
                    const isBusy = rowActionLoading === rec.dietDate;

                    return (
                      <tr
                        key={rec.dietDate || idx}
                        style={{
                          borderBottom: '1px solid #cbd5e1',
                          backgroundColor: isEditing
                            ? '#eff6ff'
                            : isHighlighted
                              ? '#fef9c3'
                              : idx % 2 === 0
                                ? '#ffffff'
                                : '#f8fafc'
                        }}
                      >
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', fontWeight: 800, color: '#0f172a' }}>
                          {rec.isCleared && !isEditing ? '' : idx + 1}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', fontWeight: 800, color: '#1e3a8a' }}>
                          {rec.isCleared && !isEditing ? '' : (rec.displayDate || formatDateDDMMYYYY(rec.dietDate))}
                        </td>
                        <td
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '0.6rem',
                            textAlign: 'center',
                            fontWeight: 900,
                            fontSize: '1.02rem',
                            color: '#1d4ed8',
                            backgroundColor: isHighlighted && !isEditing ? '#fef08a' : 'transparent'
                          }}
                        >
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editForm.totalDiet}
                              onChange={(e) => setEditForm(prev => ({ ...prev, totalDiet: e.target.value }))}
                              style={{
                                width: '90px',
                                padding: '0.32rem 0.45rem',
                                textAlign: 'center',
                                fontWeight: 900,
                                fontSize: '0.98rem',
                                color: '#1e40af',
                                backgroundColor: '#ffffff',
                                border: '2px solid #2563eb',
                                borderRadius: '6px'
                              }}
                            />
                          ) : (
                            Number(rec.totalDiet) > 0 ? rec.totalDiet : ''
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', fontWeight: 800, color: '#334155' }}>
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editForm.totalSelfFood}
                              onChange={(e) => setEditForm(prev => ({ ...prev, totalSelfFood: e.target.value }))}
                              style={{
                                width: '90px',
                                padding: '0.32rem 0.45rem',
                                textAlign: 'center',
                                fontWeight: 800,
                                fontSize: '0.98rem',
                                color: '#334155',
                                backgroundColor: '#ffffff',
                                border: '2px solid #64748b',
                                borderRadius: '6px'
                              }}
                            />
                          ) : (
                            Number(rec.totalSelfFood) > 0 ? rec.totalSelfFood : ''
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', fontWeight: 900, color: '#c2410c' }}>
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editForm.totalEgg}
                              onChange={(e) => setEditForm(prev => ({ ...prev, totalEgg: e.target.value }))}
                              style={{
                                width: '90px',
                                padding: '0.32rem 0.45rem',
                                textAlign: 'center',
                                fontWeight: 900,
                                fontSize: '0.98rem',
                                color: '#9a3412',
                                backgroundColor: '#ffffff',
                                border: '2px solid #ea580c',
                                borderRadius: '6px'
                              }}
                            />
                          ) : (
                            Number(rec.totalEgg) > 0 ? rec.totalEgg : ''
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>
                          {isEditing ? (
                            <select
                              value={editForm.chilliSetCount}
                              onChange={(e) => setEditForm(prev => ({ ...prev, chilliSetCount: parseInt(e.target.value, 10) || 0 }))}
                              style={{
                                padding: '0.35rem 0.6rem',
                                borderRadius: '6px',
                                border: '2px solid #0f3b8c',
                                fontWeight: 800,
                                fontSize: '0.9rem',
                                backgroundColor: '#ffffff',
                                color: '#0f172a'
                              }}
                            >
                              <option value={0}>— (0 Set)</option>
                              <option value={1}>1 Set</option>
                              <option value={2}>2 Sets</option>
                              <option value={3}>3 Sets</option>
                              <option value={4}>4 Sets</option>
                              <option value={5}>5 Sets</option>
                            </select>
                          ) : (
                            renderChilliSetBadge(rec.chilliSetCount)
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>
                          {!rec.isCleared && rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('en-IN') : ''}
                        </td>
                        <td className="no-print" style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>
                          {isEditing ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSaveEdit(rec)}
                                title="Save changes for this date"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  padding: '0.32rem 0.65rem',
                                  borderRadius: '6px',
                                  border: '1px solid #15803d',
                                  backgroundColor: '#16a34a',
                                  color: '#ffffff',
                                  fontWeight: 800,
                                  fontSize: '0.8rem',
                                  cursor: isBusy ? 'wait' : 'pointer'
                                }}
                              >
                                <Save size={13} /> Save
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleCancelEdit}
                                title="Cancel editing"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  padding: '0.32rem 0.55rem',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                  backgroundColor: '#f1f5f9',
                                  color: '#334155',
                                  fontWeight: 700,
                                  fontSize: '0.8rem',
                                  cursor: 'pointer'
                                }}
                              >
                                <X size={13} /> Cancel
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleStartEdit(rec)}
                                title={`Edit record for ${rec.displayDate || rec.dietDate}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  padding: '0.32rem 0.65rem',
                                  borderRadius: '6px',
                                  border: '1px solid #2563eb',
                                  backgroundColor: '#eff6ff',
                                  color: '#1d4ed8',
                                  fontWeight: 800,
                                  fontSize: '0.8rem',
                                  cursor: isBusy ? 'wait' : 'pointer'
                                }}
                              >
                                <Edit2 size={13} /> Edit
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteRecord(rec)}
                                title={`Delete record for ${rec.displayDate || rec.dietDate}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  padding: '0.32rem 0.65rem',
                                  borderRadius: '6px',
                                  border: '1px solid #dc2626',
                                  backgroundColor: '#fef2f2',
                                  color: '#b91c1c',
                                  fontWeight: 800,
                                  fontSize: '0.8rem',
                                  cursor: isBusy ? 'wait' : 'pointer'
                                }}
                              >
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
