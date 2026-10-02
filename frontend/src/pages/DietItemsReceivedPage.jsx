import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  PackageCheck,
  Calendar,
  Lock,
  Unlock,
  Save,
  Printer,
  FileSpreadsheet,
  Database,
  FileText,
  Search,
  CheckCircle2,
  AlertCircle,
  Truck,
  IndianRupee,
  RefreshCw,
  Clock,
  ShieldCheck,
  Filter
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calculateDietSupplies, getStoredContractors, getStoredDietItems } from '../utils/activePatientsHelper';
import {
  calculateChilliGrindingSupplies,
  getStoredChilliGrindingSets,
  CHILLI_GRINDING_ITEMS
} from '../utils/chilliGrindingHelper';
import {
  calculatePoriyalSupplies,
  getStoredPoriyalSelection,
  getPoriyalConfigForDate
} from '../utils/poriyalVegetableHelper';
import { DEFAULT_MANUAL_DIET_ROWS } from '../components/diet/DietListSection';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export default function DietItemsReceivedPage() {
  const navigate = useNavigate();

  // Date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  // Receiving officer / staff nurse name
  const [receivedBy, setReceivedBy] = useState(() => {
    return localStorage.getItem('dietReceivedBy') || localStorage.getItem('dietName') || 'Staff Nurse / Diet In-Charge';
  });

  // Contractor tab filter: 'ALL' or contractor code number 1, 2, 3, 4, 5
  const [selectedContractorTab, setSelectedContractorTab] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Lock status & items data
  const [isLocked, setIsLocked] = useState(false);
  const [itemsData, setItemsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Contractors list
  const contractors = useMemo(() => {
    return getStoredContractors();
  }, []);

  // Format date helper (DD/MM/YYYY)
  const formatDisplayDate = (dStr) => {
    if (!dStr) return '';
    const parts = dStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dStr;
  };

  // Load items and daily calculated quantities
  useEffect(() => {
    loadReceivedDataForDate(selectedDate);
  }, [selectedDate]);

  const loadReceivedDataForDate = async (dateStr) => {
    setLoading(true);
    setErrorMsg('');
    setSaveSuccessMsg('');

    try {
      // 1. Check if backend already has a saved record for this date
      let savedRecord = null;
      try {
        const res = await fetch(`${API_BASE_URL}/api/diet/received/${dateStr}?_t=${Date.now()}`);
        if (res.ok) {
          const resData = await res.json();
          if (resData && (resData.dataJson || resData.receivedDate)) {
            savedRecord = resData;
          }
        }
      } catch (err) {
        console.warn('Backend fetch failed, checking localStorage', err);
      }

      // Fallback to localStorage if backend record not found
      if (!savedRecord || !savedRecord.dataJson) {
        const localRaw = localStorage.getItem(`gh_diet_received_${dateStr}`);
        if (localRaw) {
          try {
            savedRecord = JSON.parse(localRaw);
          } catch (e) {
            console.error(e);
          }
        }
      }

      // If we have saved data, restore it
      if (savedRecord && savedRecord.dataJson) {
        let parsedList = [];
        try {
          parsedList = typeof savedRecord.dataJson === 'string' ? JSON.parse(savedRecord.dataJson) : savedRecord.dataJson;
        } catch (e) {
          parsedList = [];
        }

        if (Array.isArray(parsedList) && parsedList.length > 0) {
          setItemsData(parsedList);
          setIsLocked(!!savedRecord.isLocked);
          if (savedRecord.receivedBy) setReceivedBy(savedRecord.receivedBy);
          setLoading(false);
          return;
        }
      }

      // If no saved data for this date, compute from diet calculations
      // Retrieve manual diet counts for the date to compute required quantities
      let totalDiet = 0;
      let totalEgg = 0;
      const rawManual = localStorage.getItem(`gh_manual_diet_${dateStr}`);
      if (rawManual) {
        try {
          const rows = JSON.parse(rawManual);
          if (Array.isArray(rows)) {
            totalDiet = rows.reduce((sum, r) => sum + (parseInt(r.dietCount, 10) || 0), 0);
            totalEgg = rows.reduce((sum, r) => sum + (parseInt(r.eggCount, 10) || 0), 0);
          }
        } catch (e) {}
      }

      // If counts were 0, use defaults from DEFAULT_MANUAL_DIET_ROWS
      if (totalDiet === 0) {
        totalDiet = DEFAULT_MANUAL_DIET_ROWS.reduce((sum, r) => sum + (r.dietCount || 0), 0);
        totalEgg = DEFAULT_MANUAL_DIET_ROWS.reduce((sum, r) => sum + (r.eggCount || 0), 0);
      }

      const masterDietItems = getStoredDietItems();
      const calculatedSupplies = calculateDietSupplies(totalDiet, totalEgg, masterDietItems);

      // Check chilli grinding items
      const chilliSets = getStoredChilliGrindingSets(dateStr);
      let chilliItemsList = [];
      if (chilliSets > 0) {
        const chilliSupplies = calculateChilliGrindingSupplies(chilliSets);
        chilliItemsList = chilliSupplies.items.map(ci => ({
          itemId: ci.itemId,
          serialNo: ci.serialNo,
          itemName: ci.itemName,
          itemNameEn: ci.itemNameEn,
          contractorId: ci.contractorId,
          contractorCode: ci.contractorCode,
          contractorName: ci.contractorName,
          unit: ci.unit,
          perPersonQty: `${ci.totalQtyPerSet} Kg/set`,
          requiredQty: parseFloat(ci.supplyFormatted || '0') || 0,
          approvedRate: 0.0,
          isChilliGrinding: true
        }));
      }

      // Check Poriyal Vegetable for the date (Head: பொறியல் காய்கறி - 0.100 Kg / 100g)
      const poriyalSupply = calculatePoriyalSupplies(totalDiet, dateStr);
      const poriyalItem = {
        itemId: poriyalSupply.itemId,
        serialNo: poriyalSupply.serialNo,
        itemName: poriyalSupply.itemName,
        itemNameEn: poriyalSupply.itemNameEn,
        contractorId: poriyalSupply.contractorCode,
        contractorName: poriyalSupply.contractorName,
        unit: poriyalSupply.unit,
        requiredQty: poriyalSupply.totalQty,
        suppliedQty: poriyalSupply.totalQty,
        wastageQty: 0,
        netAcceptedQty: poriyalSupply.totalQty,
        approvedRate: poriyalSupply.rate,
        totalAmount: poriyalSupply.totalAmount,
        remarks: 'Head: பொறியல் காய்கறி (100g)'
      };

      // Combine standard items, chilli items and poriyal vegetable
      const combined = [...calculatedSupplies, ...chilliItemsList].map(it => {
        const reqQtyNum = parseFloat(it.supplyFormatted || it.requiredQty || '0') || 0;
        const rateNum = parseFloat(it.approvedRate || it.rate || 0) || 0;
        const suppliedQty = reqQtyNum;
        const wastageQty = 0;
        const netAcceptedQty = suppliedQty - wastageQty;
        const totalAmount = parseFloat((netAcceptedQty * rateNum).toFixed(2));

        return {
          itemId: it.itemId,
          serialNo: it.serialNo || it.itemId,
          itemName: it.itemName,
          itemNameEn: it.itemNameEn || '',
          contractorId: it.contractorId || 1,
          contractorName: it.contractorName || `Contractor ${it.contractorId || 1}`,
          unit: it.unit || 'Kg',
          requiredQty: reqQtyNum,
          suppliedQty: suppliedQty,
          wastageQty: wastageQty,
          netAcceptedQty: netAcceptedQty,
          approvedRate: rateNum,
          totalAmount: totalAmount,
          remarks: ''
        };
      });

      combined.push(poriyalItem);

      setItemsData(combined);
      setIsLocked(false);
    } catch (err) {
      console.error('Error loading diet received data', err);
      setErrorMsg('Failed to initialize items for selected date.');
    } finally {
      setLoading(false);
    }
  };

  // Handle changes in supplied quantity, wastage, or approved rate
  const handleItemValueChange = (itemId, field, value) => {
    if (isLocked) return;

    setItemsData(prev => prev.map(item => {
      if (item.itemId !== itemId) return item;

      const updated = { ...item };
      if (field === 'suppliedQty') {
        const val = Math.max(0, parseFloat(value) || 0);
        updated.suppliedQty = val;
        updated.netAcceptedQty = Math.max(0, parseFloat((val - (updated.wastageQty || 0)).toFixed(3)));
        updated.totalAmount = parseFloat((updated.netAcceptedQty * (updated.approvedRate || 0)).toFixed(2));
      } else if (field === 'wastageQty') {
        const val = Math.max(0, parseFloat(value) || 0);
        updated.wastageQty = val;
        updated.netAcceptedQty = Math.max(0, parseFloat(((updated.suppliedQty || 0) - val).toFixed(3)));
        updated.totalAmount = parseFloat((updated.netAcceptedQty * (updated.approvedRate || 0)).toFixed(2));
      } else if (field === 'approvedRate') {
        const rate = Math.max(0, parseFloat(value) || 0);
        updated.approvedRate = rate;
        updated.totalAmount = parseFloat(((updated.netAcceptedQty || 0) * rate).toFixed(2));
      } else if (field === 'remarks') {
        updated.remarks = value;
      }
      return updated;
    }));
  };

  // Save & Lock handler
  const handleSaveAndLock = async () => {
    setErrorMsg('');
    setSaveSuccessMsg('');

    const totalBillAmount = itemsData.reduce((sum, it) => sum + (it.totalAmount || 0), 0);
    const payload = {
      receivedDate: selectedDate,
      dataJson: JSON.stringify(itemsData),
      totalAmount: parseFloat(totalBillAmount.toFixed(2)),
      totalItems: itemsData.length,
      isLocked: true,
      receivedBy: receivedBy.trim(),
      updatedAt: new Date().toISOString()
    };

    // 1. Save to localStorage immediately
    localStorage.setItem(`gh_diet_received_${selectedDate}`, JSON.stringify(payload));
    localStorage.setItem('dietReceivedBy', receivedBy.trim());

    // 2. Persist to Spring Boot backend PostgreSQL
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/received`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        console.warn('Backend returned status', res.status);
      }
    } catch (e) {
      console.warn('Backend sync failed, saved locally', e);
    }

    setIsLocked(true);
    setSaveSuccessMsg('Received food items saved and locked successfully! (பதிவு செய்யப்பட்டு பூட்டப்பட்டது)');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Unlock handler
  const handleUnlock = async () => {
    setIsLocked(false);
    const totalBillAmount = itemsData.reduce((sum, it) => sum + (it.totalAmount || 0), 0);
    const payload = {
      receivedDate: selectedDate,
      dataJson: JSON.stringify(itemsData),
      totalAmount: parseFloat(totalBillAmount.toFixed(2)),
      totalItems: itemsData.length,
      isLocked: false,
      receivedBy: receivedBy.trim(),
      updatedAt: new Date().toISOString()
    };

    localStorage.setItem(`gh_diet_received_${selectedDate}`, JSON.stringify(payload));

    try {
      await fetch(`${API_BASE_URL}/api/diet/received`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {}

    setSaveSuccessMsg('Unlocked for editing. You can now modify quantities or rates and click Save & Lock. (மாற்றங்கள் செய்ய திறக்கப்பட்டது)');
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Filtered items based on contractor tab and search
  const filteredItems = useMemo(() => {
    return itemsData.filter(item => {
      // Contractor tab filter
      if (selectedContractorTab !== 'ALL') {
        const cId = parseInt(selectedContractorTab, 10);
        if (item.contractorId !== cId) return false;
      }

      // Search filter
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchName = (item.itemName || '').toLowerCase().includes(term);
        const matchEn = (item.itemNameEn || '').toLowerCase().includes(term);
        const matchContractor = (item.contractorName || '').toLowerCase().includes(term);
        if (!matchName && !matchEn && !matchContractor) return false;
      }

      return true;
    });
  }, [itemsData, selectedContractorTab, searchTerm]);

  // Summary Metrics for displayed items
  const summaryMetrics = useMemo(() => {
    const totalItems = filteredItems.length;
    const totalSupplied = filteredItems.reduce((sum, it) => sum + (it.suppliedQty || 0), 0);
    const totalWastage = filteredItems.reduce((sum, it) => sum + (it.wastageQty || 0), 0);
    const totalNetAccepted = filteredItems.reduce((sum, it) => sum + (it.netAcceptedQty || 0), 0);
    const totalAmount = filteredItems.reduce((sum, it) => sum + (it.totalAmount || 0), 0);

    return {
      totalItems,
      totalSupplied: totalSupplied.toFixed(2),
      totalWastage: totalWastage.toFixed(2),
      totalNetAccepted: totalNetAccepted.toFixed(2),
      totalAmount: totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    };
  }, [filteredItems]);

  // Contractor Counts helper
  const getContractorItemCount = (code) => {
    return itemsData.filter(it => it.contractorId === code).length;
  };

  // --- PRINT / PDF EXPORT ---
  const handlePrintPdf = () => {
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', pageWidth / 2, 15, { align: 'center' });

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('DIET ITEMS RECEIVED REGISTER / DELIVERY CHALLAN', pageWidth / 2, 22, { align: 'center' });

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const filterDesc = selectedContractorTab === 'ALL'
      ? 'All Contractors Combined'
      : `Contractor ${selectedContractorTab}: ${contractors.find(c => c.code === parseInt(selectedContractorTab, 10))?.name || ''}`;

    doc.text(`Date: ${formatDisplayDate(selectedDate)}    |    Section: ${filterDesc}    |    Received By: ${receivedBy}`, pageWidth / 2, 28, { align: 'center' });

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 31, pageWidth - 14, 31);

    // Table
    const tableData = filteredItems.map((it, idx) => [
      idx + 1,
      it.itemNameEn ? `${it.itemNameEn}\n(${it.itemName})` : it.itemName,
      `C-${it.contractorId} (${(it.contractorName || '').split(' ')[0]})`,
      it.unit,
      it.requiredQty > 0 ? it.requiredQty.toFixed(2) : '—',
      it.suppliedQty > 0 ? it.suppliedQty.toFixed(2) : '—',
      it.wastageQty > 0 ? it.wastageQty.toFixed(2) : '0.00',
      it.netAcceptedQty > 0 ? it.netAcceptedQty.toFixed(2) : '0.00',
      it.approvedRate > 0 ? `Rs. ${it.approvedRate.toFixed(2)}` : '0.00',
      it.totalAmount > 0 ? `Rs. ${it.totalAmount.toFixed(2)}` : '0.00'
    ]);

    autoTable(doc, {
      startY: 34,
      head: [['S.No', 'Item Name', 'Contractor', 'Unit', 'Req Qty', 'Supplied', 'Wastage', 'Net Accepted', 'Rate (Rs.)', 'Total (Rs.)']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'center'
      },
      bodyStyles: {
        fontSize: 7,
        cellPadding: 2,
        textColor: [15, 23, 42]
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { halign: 'left', cellWidth: 42 },
        2: { halign: 'center', cellWidth: 26 },
        3: { halign: 'center', cellWidth: 12 },
        4: { halign: 'right', cellWidth: 16 },
        5: { halign: 'right', cellWidth: 16 },
        6: { halign: 'right', cellWidth: 15 },
        7: { halign: 'right', cellWidth: 18, fontStyle: 'bold' },
        8: { halign: 'right', cellWidth: 16 },
        9: { halign: 'right', cellWidth: 20, fontStyle: 'bold' }
      },
      foot: [[
        '', 'Grand Total', '', '', '',
        summaryMetrics.totalSupplied,
        summaryMetrics.totalWastage,
        summaryMetrics.totalNetAccepted,
        '',
        `Rs. ${summaryMetrics.totalAmount}`
      ]],
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'right'
      },
      didDrawPage: (data) => {
        // Signatures area on last page
        const pageCount = doc.internal.getNumberOfPages();
        if (data.pageNumber === pageCount) {
          const finalY = Math.min(270, (data.cursor ? data.cursor.y : 220) + 18);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(30, 41, 59);

          const col1 = 18;
          const col2 = 60;
          const col3 = 100;
          const col4 = 140;
          const col5 = 175;

          doc.text('Received By / Cook', col1, finalY);
          doc.text('Staff Nurse', col2, finalY);
          doc.text('Diet Officer', col3, finalY);
          doc.text('Office Supdt (OS)', col4, finalY);
          doc.text('Superintendent', col5, finalY);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text('(Signature / Date)', col1, finalY + 5);
          doc.text('(Signature / Date)', col2, finalY + 5);
          doc.text('(Signature / Date)', col3, finalY + 5);
          doc.text('(Signature / Date)', col4, finalY + 5);
          doc.text('(Signature / Date)', col5, finalY + 5);
        }
      }
    });

    doc.save(`Diet_Items_Received_${selectedDate}_${selectedContractorTab}.pdf`);
  };

  // --- EXCEL EXPORT (.xlsx) ---
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const headers = [
      'S.No', 'Item Name (Tamil)', 'Item Name (English)', 'Contractor Code', 'Contractor Name',
      'Unit', 'Required Qty', 'Supplied / Received Qty', 'Wastage Qty', 'Net Accepted Qty',
      'Approved Rate (Rs.)', 'Total Amount (Rs.)', 'Remarks'
    ];

    const rows = filteredItems.map((it, idx) => [
      idx + 1,
      it.itemName || '',
      it.itemNameEn || '',
      it.contractorId,
      it.contractorName || '',
      it.unit,
      it.requiredQty || 0,
      it.suppliedQty || 0,
      it.wastageQty || 0,
      it.netAcceptedQty || 0,
      it.approvedRate || 0,
      it.totalAmount || 0,
      it.remarks || ''
    ]);

    // Summary row
    rows.push([
      '', 'TOTAL / GRAND TOTAL', '', '', '', '',
      parseFloat(filteredItems.reduce((s, i) => s + (i.requiredQty || 0), 0).toFixed(2)),
      parseFloat(summaryMetrics.totalSupplied),
      parseFloat(summaryMetrics.totalWastage),
      parseFloat(summaryMetrics.totalNetAccepted),
      '',
      parseFloat(filteredItems.reduce((s, i) => s + (i.totalAmount || 0), 0).toFixed(2)),
      `Status: ${isLocked ? 'LOCKED' : 'OPEN'}`
    ]);

    const wsData = [
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM'],
      ['DIET ITEMS RECEIVED REGISTER - உணவுப் பொருட்கள் வரவு பதிவேடு'],
      [`Date: ${formatDisplayDate(selectedDate)}`, `Received By: ${receivedBy}`, `Contractor: ${selectedContractorTab}`],
      [],
      headers,
      ...rows
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'Received_Diet_Items');
    XLSX.writeFile(wb, `Diet_Items_Received_${selectedDate}.xlsx`);
  };

  // --- JSON EXPORT ---
  const handleExportJson = () => {
    const backupObj = {
      module: 'diet_items_received',
      hospital: 'Government Hospital, Virudhachalam',
      date: selectedDate,
      receivedBy: receivedBy,
      isLocked: isLocked,
      timestamp: new Date().toISOString(),
      summary: summaryMetrics,
      items: filteredItems
    };

    const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diet_items_received_${selectedDate}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  // --- SQL DUMP EXPORT ---
  const handleExportSql = () => {
    let sql = `-- ================================================================\n`;
    sql += `-- Government Hospital, Virudhachalam - Diet Items Received Register\n`;
    sql += `-- Date: ${selectedDate}\n`;
    sql += `-- Generated: ${new Date().toISOString()}\n`;
    sql += `-- ================================================================\n\n`;

    sql += `CREATE TABLE IF NOT EXISTS diet_received_records (\n`;
    sql += `    received_date VARCHAR(30) PRIMARY KEY,\n`;
    sql += `    data_json TEXT,\n`;
    sql += `    total_amount DOUBLE PRECISION,\n`;
    sql += `    total_items INTEGER,\n`;
    sql += `    is_locked BOOLEAN DEFAULT FALSE,\n`;
    sql += `    received_by VARCHAR(150),\n`;
    sql += `    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n`;
    sql += `);\n\n`;

    const totalAmt = filteredItems.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const escapedJson = JSON.stringify(filteredItems).replace(/'/g, "''");
    const escapedBy = receivedBy.replace(/'/g, "''");

    sql += `INSERT INTO diet_received_records (received_date, data_json, total_amount, total_items, is_locked, received_by, updated_at) VALUES ('${selectedDate}', '${escapedJson}', ${totalAmt.toFixed(2)}, ${filteredItems.length}, ${isLocked}, '${escapedBy}', CURRENT_TIMESTAMP) ON CONFLICT (received_date) DO UPDATE SET data_json = EXCLUDED.data_json, total_amount = EXCLUDED.total_amount, total_items = EXCLUDED.total_items, is_locked = EXCLUDED.is_locked, received_by = EXCLUDED.received_by, updated_at = CURRENT_TIMESTAMP;\n`;

    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diet_received_${selectedDate}.sql`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Top Header */}
      <header style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '0.85rem 1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', position: 'sticky', top: 0, zIndex: 30 }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          
          {/* Title & Back Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              onClick={() => navigate('/departments')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#f1f5f9',
                color: '#475569',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ backgroundColor: '#059669', color: '#ffffff', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.04em' }}>
                  DIET SECTION
                </span>
                <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                  DIET ITEMS RECEIVED REGISTER
                </h1>
                {isLocked ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>
                    <Lock size={12} />
                    <span>LOCKED</span>
                  </span>
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>
                    <Unlock size={12} />
                    <span>UNLOCKED (EDITABLE)</span>
                  </span>
                )}
              </div>
              <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                உணவுப் பொருட்கள் பெறப்பட்ட பதிவேடு & ஒப்பந்ததாரர் வழங்கிய அளவுகள் சரிபார்ப்பு
              </p>
            </div>
          </div>

          {/* Date Picker & Receiving In-Charge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              <Calendar size={16} color="#059669" />
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>Date:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={{
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              <ShieldCheck size={16} color="#2563eb" />
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>Staff Nurse / Officer:</label>
              <input
                type="text"
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                placeholder="Enter staff nurse / in-charge"
                style={{
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  outline: 'none',
                  minWidth: '160px'
                }}
              />
            </div>

            {/* Action Lock / Unlock / Save Buttons */}
            {isLocked ? (
              <button
                onClick={handleUnlock}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '0.5rem 1rem',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)'
                }}
              >
                <Unlock size={16} />
                <span>Unlock Changes</span>
              </button>
            ) : (
              <button
                onClick={handleSaveAndLock}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '0.5rem 1.1rem',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(5, 150, 105, 0.25)'
                }}
              >
                <Save size={16} />
                <span>Save & Lock</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.25rem 1.5rem' }}>
        
        {/* Alert Notifications */}
        {saveSuccessMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#16a34a', fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>
            <CheckCircle2 size={18} />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Top Summary Cards Banner */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Items</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginTop: '0.2rem' }}>{summaryMetrics.totalItems}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Food items in list</div>
          </div>

          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Supplied / Received Qty</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb', marginTop: '0.2rem' }}>{summaryMetrics.totalSupplied}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Total quantity delivered</div>
          </div>

          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Wastage Qty</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#dc2626', marginTop: '0.2rem' }}>{summaryMetrics.totalWastage}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Rejected / spoiled</div>
          </div>

          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Net Accepted Qty</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669', marginTop: '0.2rem' }}>{summaryMetrics.totalNetAccepted}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Supplied - Wastage</div>
          </div>

          <div style={{ backgroundColor: '#ffffff', border: '2px solid #059669', borderRadius: '8px', padding: '1rem', boxShadow: '0 2px 8px rgba(5,150,105,0.1)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#059669', textTransform: 'uppercase' }}>Total Amount ₹</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#047857', marginTop: '0.2rem' }}>₹ {summaryMetrics.totalAmount}</div>
            <div style={{ fontSize: '0.75rem', color: '#059669' }}>Net Accepted × Approved Rate</div>
          </div>
        </div>

        {/* Contractor Tabs & Search Toolbar */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          
          {/* Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setSelectedContractorTab('ALL')}
              style={{
                backgroundColor: selectedContractorTab === 'ALL' ? '#0f172a' : '#f1f5f9',
                color: selectedContractorTab === 'ALL' ? '#ffffff' : '#475569',
                border: 'none',
                borderRadius: '6px',
                padding: '0.45rem 0.9rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              All Items ({itemsData.length})
            </button>

            {[1, 2, 3, 4, 5].map((code) => {
              const count = getContractorItemCount(code);
              const c = contractors.find(c => c.code === code);
              const isSelected = selectedContractorTab === String(code);
              return (
                <button
                  key={code}
                  onClick={() => setSelectedContractorTab(String(code))}
                  style={{
                    backgroundColor: isSelected ? '#059669' : '#f8fafc',
                    color: isSelected ? '#ffffff' : '#334155',
                    border: isSelected ? '1px solid #047857' : '1px solid #cbd5e1',
                    borderRadius: '6px',
                    padding: '0.45rem 0.85rem',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>Contractor {code}</span>
                  <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>
                    ({count})
                  </span>
                  {c && c.name && (
                    <span style={{ fontSize: '0.7rem', opacity: isSelected ? 0.9 : 0.65 }}>
                      - {c.name.split(' ')[0]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search box & Export Tools */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search food item..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: '0.4rem 0.8rem 0.4rem 2rem',
                  fontSize: '0.85rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  outline: 'none',
                  width: '180px'
                }}
              />
            </div>

            <button
              onClick={handlePrintPdf}
              title="Print Official A4 Delivery / Received Slip"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <Printer size={16} color="#059669" />
              <span>Print A4</span>
            </button>

            <button
              onClick={handleExportExcel}
              title="Download Excel Spreadsheet (.xlsx)"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <FileSpreadsheet size={16} color="#16a34a" />
              <span>Excel</span>
            </button>

            <button
              onClick={handleExportJson}
              title="Export JSON Archive"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.75rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <FileText size={16} color="#2563eb" />
              <span>JSON</span>
            </button>

            <button
              onClick={handleExportSql}
              title="Export SQL Database Dump"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.45rem 0.75rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <Database size={16} color="#9333ea" />
              <span>SQL</span>
            </button>
          </div>
        </div>

        {/* Received Items Table */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw size={24} className="spin" style={{ marginBottom: '0.5rem' }} />
              <div>Loading diet items received register...</div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <PackageCheck size={32} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
              <div>No food items found matching the selected filter.</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center', width: '45px' }}>S.No</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Food Item Name (பொருள் பெயர்)</th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center' }}>Contractor</th>
                    <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center', width: '60px' }}>Unit</th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#e2e8f0' }}>Required Qty<br /><span style={{ fontSize: '0.72rem', fontWeight: 400 }}>தேவை அளவு</span></th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center', backgroundColor: '#eff6ff', color: '#1d4ed8' }}>Supplied / Received Qty *<br /><span style={{ fontSize: '0.72rem', fontWeight: 400 }}>வரப்பெற்ற அளவு</span></th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center', backgroundColor: '#fef2f2', color: '#b91c1c' }}>Wastage Qty<br /><span style={{ fontSize: '0.72rem', fontWeight: 400 }}>கழிவு அளவு</span></th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#ecfdf5', color: '#047857' }}>Net Accepted Qty<br /><span style={{ fontSize: '0.72rem', fontWeight: 400 }}>ஏற்கப்பட்ட அளவு</span></th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#fefce8', color: '#a16207' }}>Approved Rate ₹<br /><span style={{ fontSize: '0.72rem', fontWeight: 400 }}>ஒப்பந்த விலை ₹</span></th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'right', backgroundColor: '#f0fdf4', color: '#15803d' }}>Total Amount ₹<br /><span style={{ fontSize: '0.72rem', fontWeight: 400 }}>மொத்த தொகை ₹</span></th>
                    <th style={{ padding: '0.75rem 0.75rem', textAlign: 'center' }}>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, index) => {
                    const contractor = contractors.find(c => c.code === item.contractorId);
                    return (
                      <tr
                        key={item.itemId}
                        style={{
                          borderBottom: '1px solid #e2e8f0',
                          backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8fafc'
                        }}
                      >
                        {/* S.No */}
                        <td style={{ padding: '0.65rem 0.6rem', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                          {index + 1}
                        </td>

                        {/* Item Name */}
                        <td style={{ padding: '0.65rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.itemName}</div>
                          {item.itemNameEn && (
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.itemNameEn}</div>
                          )}
                          {item.isChilliGrinding && (
                            <span style={{ display: 'inline-block', backgroundColor: '#fee2e2', color: '#b91c1c', padding: '1px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700, marginTop: '2px' }}>
                              🌶️ அறவை ஜாமான்
                            </span>
                          )}
                        </td>

                        {/* Contractor */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-block',
                            backgroundColor: '#f1f5f9',
                            color: '#334155',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontWeight: 700,
                            fontSize: '0.78rem'
                          }}>
                            {`C-${item.contractorId}`}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                            {contractor?.name ? contractor.name.split(' ')[0] : (item.contractorName || '')}
                          </div>
                        </td>

                        {/* Unit */}
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 600, color: '#475569' }}>
                          {item.unit}
                        </td>

                        {/* Required Qty (Auto calculated) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 600, color: '#334155', backgroundColor: '#f8fafc' }}>
                          {item.requiredQty > 0 ? item.requiredQty.toFixed(2) : '—'}
                        </td>

                        {/* Supplied / Received Qty (Input) */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'center', backgroundColor: '#eff6ff' }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={isLocked}
                            value={item.suppliedQty !== undefined ? item.suppliedQty : ''}
                            onChange={(e) => handleItemValueChange(item.itemId, 'suppliedQty', e.target.value)}
                            style={{
                              width: '90px',
                              padding: '0.35rem 0.5rem',
                              textAlign: 'right',
                              borderRadius: '6px',
                              border: '1px solid #bfdbfe',
                              backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                              color: isLocked ? '#64748b' : '#1e3a8a',
                              fontWeight: 700,
                              fontSize: '0.88rem',
                              outline: 'none'
                            }}
                          />
                        </td>

                        {/* Wastage Qty (Input) */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'center', backgroundColor: '#fef2f2' }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={isLocked}
                            value={item.wastageQty !== undefined ? item.wastageQty : 0}
                            onChange={(e) => handleItemValueChange(item.itemId, 'wastageQty', e.target.value)}
                            style={{
                              width: '80px',
                              padding: '0.35rem 0.5rem',
                              textAlign: 'right',
                              borderRadius: '6px',
                              border: '1px solid #fecaca',
                              backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                              color: isLocked ? '#64748b' : '#b91c1c',
                              fontWeight: 700,
                              fontSize: '0.88rem',
                              outline: 'none'
                            }}
                          />
                        </td>

                        {/* Net Accepted Qty (Supplied - Wastage) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 800, color: '#047857', backgroundColor: '#ecfdf5' }}>
                          {item.netAcceptedQty !== undefined ? item.netAcceptedQty.toFixed(2) : '0.00'}
                        </td>

                        {/* Approved Rate ₹ */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'right', backgroundColor: '#fefce8' }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={isLocked}
                            value={item.approvedRate !== undefined ? item.approvedRate : 0}
                            onChange={(e) => handleItemValueChange(item.itemId, 'approvedRate', e.target.value)}
                            style={{
                              width: '85px',
                              padding: '0.35rem 0.5rem',
                              textAlign: 'right',
                              borderRadius: '6px',
                              border: '1px solid #fef08a',
                              backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                              color: isLocked ? '#64748b' : '#854d0e',
                              fontWeight: 700,
                              fontSize: '0.88rem',
                              outline: 'none'
                            }}
                          />
                        </td>

                        {/* Total Amount ₹ (Net Accepted * Approved Rate) */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 800, color: '#15803d', backgroundColor: '#f0fdf4' }}>
                          ₹ {item.totalAmount ? item.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                        </td>

                        {/* Remarks */}
                        <td style={{ padding: '0.45rem 0.5rem', textAlign: 'center' }}>
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Optional note"
                            value={item.remarks || ''}
                            onChange={(e) => handleItemValueChange(item.itemId, 'remarks', e.target.value)}
                            style={{
                              width: '120px',
                              padding: '0.35rem 0.5rem',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                              color: '#0f172a',
                              fontSize: '0.8rem',
                              outline: 'none'
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Footer Totals */}
                <tfoot>
                  <tr style={{ backgroundColor: '#0f172a', color: '#ffffff', fontWeight: 800 }}>
                    <td colSpan={4} style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                      TOTAL SUMMARY:
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#94a3b8' }}>
                      {filteredItems.reduce((s, i) => s + (i.requiredQty || 0), 0).toFixed(2)}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'center', color: '#60a5fa' }}>
                      {summaryMetrics.totalSupplied}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'center', color: '#f87171' }}>
                      {summaryMetrics.totalWastage}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#4ade80' }}>
                      {summaryMetrics.totalNetAccepted}
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#facc15' }}>
                      —
                    </td>
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'right', color: '#4ade80', fontSize: '1rem' }}>
                      ₹ {summaryMetrics.totalAmount}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', textAlign: 'center', fontSize: '0.75rem', color: '#94a3b8' }}>
                      {isLocked ? '🔒 LOCKED' : '🔓 OPEN'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Footer Note */}
        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
          Government Hospital, Virudhachalam • Diet Items Received Register • Verified by Staff Nurse & Diet Section
        </div>
      </main>
    </div>
  );
}
