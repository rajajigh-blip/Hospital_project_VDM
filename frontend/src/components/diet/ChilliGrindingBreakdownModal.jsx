import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  X,
  Printer,
  FileSpreadsheet,
  Check,
  Building2,
  Package,
  Lock,
  Unlock,
  Mail,
  KeyRound,
  AlertCircle,
  FileText,
  Calendar
} from 'lucide-react';
import {
  calculateChilliGrindingSupplies,
  TOTAL_SET_WEIGHT_KG,
  CHILLI_SET_MASTER_ITEM,
  CHILLI_GRINDING_ITEMS,
  getStoredChilliGrindingSets,
  saveStoredChilliGrindingSets,
  getStoredChilliGrindingLock,
  saveStoredChilliGrindingLock
} from '../../utils/chilliGrindingHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export default function ChilliGrindingBreakdownModal({
  isOpen,
  onClose,
  selectedDate,
  setCount,
  onSetCountChange,
  isLocked: propIsLocked,
  onSaveAndLock,
  onUnlockOtpSuccess
}) {
  if (!isOpen) return null;

  // Local state for set count and lock
  const [currentCount, setCurrentCount] = useState(() => {
    if (setCount !== undefined && setCount !== null) return parseInt(setCount, 10);
    return getStoredChilliGrindingSets(selectedDate) || 0;
  });

  const [isLocked, setIsLocked] = useState(() => {
    if (propIsLocked !== undefined) return !!propIsLocked;
    return getStoredChilliGrindingLock(selectedDate);
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // OTP Modal State for unlocking with rajaji.gh@gmail.com
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Sync when selectedDate changes or modal opens
  useEffect(() => {
    const storedCount = getStoredChilliGrindingSets(selectedDate);
    const storedLock = getStoredChilliGrindingLock(selectedDate);
    if (setCount !== undefined && setCount !== null) {
      setCurrentCount(parseInt(setCount, 10));
    } else {
      setCurrentCount(storedCount || 0);
    }
    if (propIsLocked !== undefined) {
      setIsLocked(!!propIsLocked);
    } else {
      setIsLocked(storedLock);
    }
  }, [selectedDate, setCount, propIsLocked, isOpen]);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer;
    if (otpCountdown > 0) {
      timer = setTimeout(() => setOtpCountdown(c => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const effectiveCount = Math.max(0, parseInt(currentCount, 10) || 0);
  const displayCount = effectiveCount > 0 ? effectiveCount : 1; // For preview calculation if 0
  const data = calculateChilliGrindingSupplies(displayCount);

  // Formatted date string: e.g. 02.10.2026 and 02-10-2026
  const dateParts = selectedDate ? selectedDate.split('-') : [];
  const formattedDateDots = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : selectedDate;
  const formattedDateHyphens = dateParts.length === 3 ? `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}` : selectedDate;

  // Handle set count selection in list box
  const handleSelectCountChange = (val) => {
    if (isLocked) {
      alert('இந்த பதிவு லாக் செய்யப்பட்டுள்ளது! மாற்ற விரும்பினால் UNLOCK பட்டனை கிளிக் செய்து OTP மூலம் திறக்கவும்.');
      return;
    }
    const num = Math.max(0, parseInt(val, 10) || 0);
    setCurrentCount(num);
    saveStoredChilliGrindingSets(selectedDate, num);
    if (onSetCountChange) {
      onSetCountChange(num);
    }
  };

  // SAVE & AUTO-LOCK IMMEDIATELY (User requirement: "இதனை Save செய்தவுடன் lock செய்யவெண்டும்")
  const handleSaveAndLock = async () => {
    setIsSaving(true);
    setSaveSuccessMsg('');
    try {
      // 1. Local Storage persistence
      saveStoredChilliGrindingSets(selectedDate, currentCount);
      saveStoredChilliGrindingLock(selectedDate, true);
      setIsLocked(true);

      if (onSetCountChange) {
        onSetCountChange(currentCount);
      }
      if (onSaveAndLock) {
        await onSaveAndLock(currentCount);
      } else {
        // 2. Sync to Backend PostgreSQL Database (/api/diet/manual) independently without altering saved Patient Counts
        try {
          let existingDiet = 0;
          let existingSelf = 0;
          let existingEgg = 0;
          try {
            const rawLocal = localStorage.getItem(`gh_diet_direct_totals_${selectedDate}`);
            if (rawLocal) {
              const parsedLocal = JSON.parse(rawLocal);
              existingDiet = Math.max(0, parseInt(parsedLocal?.totalPatients, 10) || 0);
              existingEgg = Math.max(0, parseInt(parsedLocal?.totalEgg, 10) || 0);
              existingSelf = Math.max(0, parseInt(parsedLocal?.totalSelfFood, 10) || 0);
            }
          } catch (e) {}

          try {
            const existingRes = await fetch(`${API_BASE_URL}/api/diet/manual?date=${selectedDate}`);
            if (existingRes.ok) {
              const existingData = await existingRes.json();
              if (existingData && existingData.found !== false) {
                if (existingData.totalDiet !== undefined && existingData.totalDiet !== null) {
                  existingDiet = Math.max(0, parseInt(existingData.totalDiet, 10) || 0);
                }
                if (existingData.totalSelfFood !== undefined && existingData.totalSelfFood !== null) {
                  existingSelf = Math.max(0, parseInt(existingData.totalSelfFood, 10) || 0);
                }
                if (existingData.totalEgg !== undefined && existingData.totalEgg !== null) {
                  existingEgg = Math.max(0, parseInt(existingData.totalEgg, 10) || 0);
                }
              }
            }
          } catch (e) {}

          const payload = {
            date: selectedDate,
            dataJson: JSON.stringify({
              rows: [],
              calculationMethod: 'DIRECT_TOTAL',
              directTotals: {
                totalPatients: existingDiet,
                totalEgg: existingEgg,
                totalSelfFood: existingSelf
              },
              chilliSetCount: currentCount,
              isChilliLocked: true,
              chilliTotalKg: (currentCount * TOTAL_SET_WEIGHT_KG).toFixed(3),
              contractor1Total: (currentCount * 20.063).toFixed(3),
              contractor2Total: (currentCount * 2.000).toFixed(3)
            }),
            totalDiet: existingDiet,
            totalSelfFood: existingSelf,
            totalEgg: existingEgg
          };
          await fetch(`${API_BASE_URL}/api/diet/manual`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } catch (e) {
          console.warn('Backend sync warning on chilli save and lock', e);
        }
      }

      setSaveSuccessMsg('சேமிக்கப்பட்டது ,saved');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (err) {
      setSaveSuccessMsg(`Saved locally! (Backend sync error: ${err.message})`);
      setTimeout(() => setSaveSuccessMsg(''), 6000);
    } finally {
      setIsSaving(false);
    }
  };

  // Lock / Unlock toggle button handler
  const handleLockToggle = () => {
    if (isLocked) {
      // If locked, request OTP to unlock
      setShowOtpModal(true);
      setOtpInput('');
      setOtpError('');
      if (!otpSent) {
        handleRequestOtp();
      }
    } else {
      // If unlocked, save and lock immediately
      handleSaveAndLock();
    }
  };

  // Request OTP for rajaji.gh@gmail.com
  const handleRequestOtp = async () => {
    setOtpSending(true);
    setOtpError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/unlock-otp/request`, { method: 'POST' });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setOtpSent(true);
        setOtpCountdown(60);
      } else {
        setOtpError(resData.message || 'Failed to send OTP to rajaji.gh@gmail.com');
      }
    } catch (err) {
      setOtpError(`Network error: ${err.message || 'Failed to contact server'}`);
    } finally {
      setOtpSending(false);
    }
  };

  // Verify OTP and unlock
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    if (!otpInput || otpInput.trim().length === 0) {
      setOtpError('தயவுசெய்து 6-இலக்க OTP குறியீட்டை உள்ளிடவும் (Please enter OTP)');
      return;
    }

    setOtpVerifying(true);
    setOtpError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/unlock-otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: otpInput.trim() })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setIsLocked(false);
        saveStoredChilliGrindingLock(selectedDate, false);
        if (onUnlockOtpSuccess) {
          onUnlockOtpSuccess();
        }
        setShowOtpModal(false);
        setOtpInput('');
        setOtpSent(false);
        setSaveSuccessMsg('🔓 அனுமதி சரிபார்க்கப்பட்டது! மிளகாய் அறவை பதிவு அன்லாக் செய்யப்பட்டது (Unlocked for editing!)');
        setTimeout(() => setSaveSuccessMsg(''), 5000);
      } else {
        setOtpError(resData.message || 'தவறான OTP! தயவுசெய்து மீண்டும் முயற்சிக்கவும் (Invalid OTP)');
      }
    } catch (err) {
      setOtpError(`Network error: ${err.message || 'Verification failed'}`);
    } finally {
      setOtpVerifying(false);
    }
  };

  // Dedicated PDF Download (Matching user's red circle "PDF")
  const handleDownloadPdf = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const effectiveSets = effectiveCount > 0 ? effectiveCount : 1;
      const pdfData = calculateChilliGrindingSupplies(effectiveSets);

      // 1. Hospital Header Banner
      doc.setFillColor(15, 59, 140); // #0f3b8c
      doc.rect(8, 8, 194, 15, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(255, 255, 255);
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 14.5, { align: 'center' });
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text('CHILLI GRINDING SET - MULTI-SUPPLIER PROCUREMENT BREAKDOWN', 105, 19.5, { align: 'center' });

      // 2. Metadata Sub-banner
      doc.setFillColor(241, 245, 249);
      doc.rect(8, 23, 194, 9, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(8, 23, 194, 9, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(`DATE: ${formattedDateDots}   |   SELECTED: ${effectiveCount} SET(S)   |   TOTAL WEIGHT: ${(effectiveCount * TOTAL_SET_WEIGHT_KG).toFixed(3)} KG`, 105, 28.5, { align: 'center' });

      // Contractor 1 Rows
      const c1Rows = pdfData.contractor1Items.map((it, idx) => [
        idx + 1,
        `${it.itemName} (${it.itemNameEn})`,
        it.baseQty.toFixed(3),
        it.wastageQty > 0 ? it.wastageQty.toFixed(3) : '—',
        it.totalQtyPerSet.toFixed(3),
        (it.totalQtyPerSet * effectiveCount).toFixed(3),
        it.unit,
        'Srinivasan B'
      ]);
      c1Rows.push([
        '',
        'Contractor 1 (Srinivasan B) Subtotal:',
        (19.000 * effectiveCount).toFixed(3),
        (1.063 * effectiveCount).toFixed(3),
        (20.063).toFixed(3),
        (20.063 * effectiveCount).toFixed(3),
        'Kg',
        'Srinivasan B'
      ]);

      // Contractor 2 Rows
      const c2Rows = pdfData.contractor2Items.map((it, idx) => [
        idx + 1,
        `${it.itemName} (${it.itemNameEn})`,
        it.baseQty.toFixed(3),
        '—',
        it.totalQtyPerSet.toFixed(3),
        (it.totalQtyPerSet * effectiveCount).toFixed(3),
        it.unit,
        'Jamunali JM'
      ]);
      c2Rows.push([
        '',
        'Contractor 2 (Jamunali JM) Subtotal:',
        (2.000 * effectiveCount).toFixed(3),
        '0.000',
        (2.000).toFixed(3),
        (2.000 * effectiveCount).toFixed(3),
        'Kg',
        'Jamunali JM'
      ]);

      // Call autoTable for Contractor 1
      autoTable(doc, {
        startY: 35,
        margin: { left: 8, right: 8 },
        head: [['Contractor Code 1: Srinivasan B (4 Items)', '', '', '', '', '', '', `Subtotal: ${(20.063 * effectiveCount).toFixed(3)} Kg`]],
        body: c1Rows,
        theme: 'grid',
        headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
        styles: { fontSize: 7.8, cellPadding: 1.4 },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 70 },
          2: { cellWidth: 22, halign: 'right' },
          3: { cellWidth: 20, halign: 'center' },
          4: { cellWidth: 20, halign: 'right' },
          5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
          6: { cellWidth: 12, halign: 'center' },
          7: { cellWidth: 14, halign: 'center' }
        },
        didParseCell: function(dataCell) {
          if (dataCell.row.index === c1Rows.length - 1) {
            dataCell.cell.styles.fontStyle = 'bold';
            dataCell.cell.styles.fillColor = [239, 246, 255];
            dataCell.cell.styles.textColor = [30, 58, 138];
          }
        }
      });

      const finalY1 = doc.lastAutoTable.finalY || 100;

      // Call autoTable for Contractor 2
      autoTable(doc, {
        startY: finalY1 + 6,
        margin: { left: 8, right: 8 },
        head: [['Contractor Code 2: Jamunali JM (2 Items)', '', '', '', '', '', '', `Subtotal: ${(2.000 * effectiveCount).toFixed(3)} Kg`]],
        body: c2Rows,
        theme: 'grid',
        headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
        styles: { fontSize: 7.8, cellPadding: 1.4 },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 70 },
          2: { cellWidth: 22, halign: 'right' },
          3: { cellWidth: 20, halign: 'center' },
          4: { cellWidth: 20, halign: 'right' },
          5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
          6: { cellWidth: 12, halign: 'center' },
          7: { cellWidth: 14, halign: 'center' }
        },
        didParseCell: function(dataCell) {
          if (dataCell.row.index === c2Rows.length - 1) {
            dataCell.cell.styles.fontStyle = 'bold';
            dataCell.cell.styles.fillColor = [240, 249, 255];
            dataCell.cell.styles.textColor = [3, 105, 161];
          }
        }
      });

      const finalY2 = doc.lastAutoTable.finalY || 160;

      // Grand Total Banner
      doc.setFillColor(254, 242, 242);
      doc.rect(8, finalY2 + 6, 194, 11, 'F');
      doc.setDrawColor(239, 68, 68);
      doc.setLineWidth(0.4);
      doc.rect(8, finalY2 + 6, 194, 11, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(153, 27, 27);
      doc.text(`GRAND TOTAL (${effectiveCount} SETS): ${(effectiveCount * TOTAL_SET_WEIGHT_KG).toFixed(3)} KG`, 14, finalY2 + 13);
      doc.setFontSize(8.5);
      doc.text(`(Srinivasan B: ${(20.063 * effectiveCount).toFixed(3)} Kg  +  Jamunali JM: ${(2.000 * effectiveCount).toFixed(3)} Kg)`, 120, finalY2 + 13);

      // Official 3-Designation Signature Block in Red with Dedicated Signing Space
      const sigY = finalY2 + 38;
      doc.setDrawColor(220, 38, 38);
      doc.setLineDashPattern([1.2, 1.2], 0);
      doc.line(20, sigY, 58, sigY);
      doc.line(85, sigY, 123, sigY);
      doc.line(148, sigY, 186, sigY);
      doc.setLineDashPattern([], 0);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(220, 38, 38);
      doc.text('RC', 39, sigY + 5.5, { align: 'center' });
      doc.text('OS', 104, sigY + 5.5, { align: 'center' });
      doc.text('JAO   (or)   CMO', 167, sigY + 5.5, { align: 'center' });

      doc.save(`Chilli_Grinding_Set_Report_${formattedDateDots}.pdf`);
    } catch (err) {
      console.error('PDF generation error', err);
      alert('Error creating PDF: ' + err.message);
    }
  };

  // Export to Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const wsData = [
        ['அரசு மருத்துவமனை, விருத்தாசலம் - கடலூர் மாவட்டம்'],
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT'],
        ['மிளகாய் அறவை – செட் அடிப்படையிலான கொள்முதல் அறிக்கை (CHILLI GRINDING SET REPORT)'],
        [`தேதி (Date): ${formattedDateDots}`, `தேர்வு செய்யப்பட்ட செட் (Selected Sets): ${effectiveCount} Set(s)`],
        [`மொத்த எடை (Total Weight): ${(effectiveCount * TOTAL_SET_WEIGHT_KG).toFixed(3)} Kg`, `Contractor 1 (Srinivasan B): ${(effectiveCount * 20.063).toFixed(3)} Kg`, `Contractor 2 (Jamunali JM): ${(effectiveCount * 2.000).toFixed(3)} Kg`],
        [],
        ['--- ஒப்பந்ததாரர் குறியீடு 1: Srinivasan B (4 பொருட்கள்) ---'],
        ['Sl.No', 'பொருளின் பெயர் (Item Name)', 'ஆங்கிலப் பெயர் (English Name)', 'அடிப்படை அளவு (Base Qty)', 'கழிவு அளவு (Wastage Qty)', '1 செட் அளவு (1 Set Total)', `மொத்த அளவு (${effectiveCount} Sets)`, 'Unit', 'ஒப்பந்ததாரர்']
      ];

      data.contractor1Items.forEach((it, idx) => {
        wsData.push([
          idx + 1,
          it.itemName,
          it.itemNameEn,
          (it.baseQty * effectiveCount).toFixed(3),
          it.wastageQty > 0 ? (it.wastageQty * effectiveCount).toFixed(3) : '0.000',
          it.totalQtyPerSet.toFixed(3),
          (it.totalQtyPerSet * effectiveCount).toFixed(3),
          it.unit,
          it.contractorName
        ]);
      });

      wsData.push([
        '',
        'Srinivasan B Subtotal:',
        (19.000 * effectiveCount).toFixed(3),
        (1.063 * effectiveCount).toFixed(3),
        (20.063).toFixed(3),
        (20.063 * effectiveCount).toFixed(3),
        'Kg',
        'Contractor 1'
      ]);

      wsData.push([]);
      wsData.push(['--- ஒப்பந்ததாரர் குறியீடு 2: Jamunali JM (2 பொருட்கள்) ---']);
      wsData.push(['Sl.No', 'பொருளின் பெயர் (Item Name)', 'ஆங்கிலப் பெயர் (English Name)', 'அடிப்படை அளவு (Base Qty)', 'கழிவு அளவு (Wastage Qty)', '1 செட் அளவு (1 Set Total)', `மொத்த அளவு (${effectiveCount} Sets)`, 'Unit', 'ஒப்பந்ததாரர்']);

      data.contractor2Items.forEach((it, idx) => {
        wsData.push([
          idx + 1,
          it.itemName,
          it.itemNameEn,
          (it.baseQty * effectiveCount).toFixed(3),
          '0.000',
          it.totalQtyPerSet.toFixed(3),
          (it.totalQtyPerSet * effectiveCount).toFixed(3),
          it.unit,
          it.contractorName
        ]);
      });

      wsData.push([
        '',
        'Jamunali JM Subtotal:',
        (2.000 * effectiveCount).toFixed(3),
        '0.000',
        (2.000).toFixed(3),
        (2.000 * effectiveCount).toFixed(3),
        'Kg',
        'Contractor 2'
      ]);

      wsData.push([]);
      wsData.push([
        'GRAND TOTAL (மிளகாய் அறவை மொத்தம்):',
        '',
        (21.000 * effectiveCount).toFixed(3),
        (1.063 * effectiveCount).toFixed(3),
        TOTAL_SET_WEIGHT_KG.toFixed(3),
        (effectiveCount * TOTAL_SET_WEIGHT_KG).toFixed(3),
        'Kg',
        'All Suppliers'
      ]);

      wsData.push([]);
      wsData.push([]);
      wsData.push(['', 'RC', '', 'OS', '', 'JAO (or) CMO']);

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws['!cols'] = [
        { wch: 8 },
        { wch: 32 },
        { wch: 28 },
        { wch: 16 },
        { wch: 16 },
        { wch: 18 },
        { wch: 18 },
        { wch: 8 },
        { wch: 20 }
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Chilli Grinding Set');
      XLSX.writeFile(wb, `Chilli_Grinding_Set_${effectiveCount}Sets_${formattedDateDots}.xlsx`);
    } catch (e) {
      console.error('Error generating Chilli Grinding Excel', e);
      alert('Error exporting Excel: ' + e.message);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(3px)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.75rem'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '1040px',
          maxHeight: '95vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
          overflow: 'hidden',
          border: '1.5px solid #cbd5e1'
        }}
      >
        {/* Header with ENLARGED DATE as requested: "Date , font size incres need" */}
        <div
          style={{
            padding: '1rem 1.5rem',
            backgroundColor: '#0f3b8c',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2px solid #0b2d6b',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Package size={26} style={{ color: '#fbbf24', flexShrink: 0 }} />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
                மிளகாய் அறவை – செட் அடிப்படையிலான கொள்முதல் அறிக்கை
              </h3>
              <div style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '3px' }}>
                Chilli Grinding Set - 6 Items / Multi-Supplier Procurement Breakdown
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {/* ENLARGED PROMINENT DATE BADGE */}
            <div
              style={{
                backgroundColor: '#1e3a8a',
                border: '2px solid #60a5fa',
                borderRadius: '8px',
                padding: '0.4rem 1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#ffffff',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
            >
              <Calendar size={18} color="#93c5fd" />
              <span style={{ fontSize: '1.15rem', fontWeight: 900, letterSpacing: '0.5px' }}>
                Date: {formattedDateDots}
              </span>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                padding: '0.4rem',
                borderRadius: '6px'
              }}
              title="Close"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        {/* Set Selector Controls Bar (LIST BOX as requested: "this need list box") */}
        <div
          className="no-print"
          style={{
            backgroundColor: '#f8fafc',
            padding: '0.85rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.85rem'
          }}
        >
          {/* LIST BOX FOR SET SELECTION */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e293b' }}>
              தேவையான செட் எண்ணிக்கை (Select Sets):
            </label>
            <select
              disabled={isLocked}
              value={currentCount}
              onChange={(e) => handleSelectCountChange(e.target.value)}
              style={{
                padding: '0.5rem 1.25rem',
                borderRadius: '8px',
                border: isLocked ? '2px solid #cbd5e1' : '2px solid #2563eb',
                backgroundColor: isLocked ? '#f1f5f9' : '#ffffff',
                color: isLocked ? '#64748b' : '#0f172a',
                fontWeight: 800,
                fontSize: '0.98rem',
                cursor: isLocked ? 'not-allowed' : 'pointer',
                outline: 'none',
                boxShadow: isLocked ? 'none' : '0 2px 4px rgba(37,99,235,0.15)',
                minWidth: '220px'
              }}
            >
              <option value={0}>❌ 0 Set (இல்லை - 0.000 Kg)</option>
              <option value={1}>🌶️ 1 Set (22.063 Kg - 1 மடங்கு)</option>
              <option value={2}>🌶️ 2 Sets (44.126 Kg - 2 மடங்கு)</option>
              <option value={3}>🌶️ 3 Sets (66.189 Kg - 3 மடங்கு)</option>
              <option value={4}>🌶️ 4 Sets (88.252 Kg - 4 மடங்கு)</option>
              <option value={5}>🌶️ 5 Sets (110.315 Kg - 5 மடங்கு)</option>
              <option value={6}>🌶️ 6 Sets (132.378 Kg - 6 மடங்கு)</option>
              <option value={7}>🌶️ 7 Sets (154.441 Kg - 7 மடங்கு)</option>
              <option value={8}>🌶️ 8 Sets (176.504 Kg - 8 மடங்கு)</option>
              <option value={9}>🌶️ 9 Sets (198.567 Kg - 9 மடங்கு)</option>
              <option value={10}>🌶️ 10 Sets (220.630 Kg - 10 மடங்கு)</option>
            </select>

            {isLocked && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: '#16a34a',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  backgroundColor: '#f0fdf4',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '6px',
                  border: '1.5px solid #86efac'
                }}
              >
                <Lock size={15} /> லாக் செய்யப்பட்டுள்ளது (LOCKED)
              </span>
            )}
          </div>

          {/* 4 NEW BUTTONS MATCHING USER IMAGE: [PDF] [SAVE] [LOCK] [DATE: 02.10.2026] */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            
            {/* 1. PDF BUTTON (Red Box matching user's diagram) */}
            <button
              type="button"
              onClick={handleDownloadPdf}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                border: '2px solid #b91c1c',
                padding: '0.5rem 0.95rem',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
                transition: 'all 0.15s ease'
              }}
              title="Download Official PDF Report"
            >
              <FileText size={17} /> PDF
            </button>

            {/* 2. SAVE BUTTON (Green Box matching user's diagram - "Save செய்தவுடன் உடனே லாக் ஆக வேண்டும்") */}
            <button
              type="button"
              onClick={handleSaveAndLock}
              disabled={isSaving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                border: '2px solid #15803d',
                padding: '0.5rem 1.05rem',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: isSaving ? 'wait' : 'pointer',
                boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                transition: 'all 0.15s ease'
              }}
              title="Save current Chilli Grinding Set and Auto-Lock immediately into Database, SQL, Excel, and JS tables"
            >
              <Check size={17} /> {isSaving ? 'Saving...' : 'SAVE'}
            </button>

            {/* 3. LOCK BUTTON (Green Box matching user's diagram - Lock / Unlock with OTP) */}
            <button
              type="button"
              onClick={handleLockToggle}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: isLocked ? '#f0fdf4' : '#16a34a',
                color: isLocked ? '#15803d' : '#ffffff',
                border: isLocked ? '2px solid #16a34a' : '2px solid #15803d',
                padding: '0.5rem 0.95rem',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)',
                transition: 'all 0.15s ease'
              }}
              title={isLocked ? "Locked! Click to Unlock with OTP to rajaji.gh@gmail.com" : "Click to Lock this record"}
            >
              {isLocked ? <Lock size={16} /> : <Unlock size={16} />}
              {isLocked ? 'LOCK' : 'LOCK'}
            </button>

            {/* 4. DATE BUTTON / BADGE (Blue Box matching user's diagram: DATE:02.10.2026) */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: '2px solid #0369a1',
                padding: '0.5rem 0.95rem',
                borderRadius: '7px',
                fontWeight: 900,
                fontSize: '0.92rem',
                letterSpacing: '0.5px',
                boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)'
              }}
              title={`Active Diet Date: ${formattedDateDots}`}
            >
              DATE:{formattedDateDots}
            </div>

            {/* Additional Standard Export Buttons */}
            <button
              type="button"
              onClick={handleExportExcel}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#ffffff',
                color: '#16a34a',
                border: '1.5px solid #16a34a',
                padding: '0.48rem 0.85rem',
                borderRadius: '7px',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
              title="Export complete breakdown to Excel (.xlsx)"
            >
              <FileSpreadsheet size={16} /> Excel (.xlsx)
            </button>

            <button
              type="button"
              onClick={handlePrint}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#334155',
                color: '#ffffff',
                border: 'none',
                padding: '0.48rem 0.85rem',
                borderRadius: '7px',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
              title="Print A4 Sheet"
            >
              <Printer size={16} /> A4 Print
            </button>

          </div>
        </div>

        {/* Success / Status Notification Banner */}
        {saveSuccessMsg && (
          <div
            className="no-print"
            style={{
              backgroundColor: '#ecfdf5',
              borderBottom: '1px solid #a7f3d0',
              padding: '0.75rem 1.5rem',
              color: '#065f46',
              fontWeight: 700,
              fontSize: '0.92rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <Check size={18} color="#059669" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flexGrow: 1 }} className="printable-chilli-report">
          
          {/* Summary Metric Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
            <div style={{ backgroundColor: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '8px', padding: '0.85rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase' }}>
                மொத்த எடை (Total Weight)
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#1e3a8a', marginTop: '2px' }}>
                {(effectiveCount * TOTAL_SET_WEIGHT_KG).toFixed(3)} <span style={{ fontSize: '0.9rem' }}>Kg</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                ({effectiveCount} Set × {TOTAL_SET_WEIGHT_KG} Kg/Set)
              </div>
            </div>

            <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: '8px', padding: '0.85rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
                Contractor 1: Srinivasan B
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#14532d', marginTop: '2px' }}>
                {(effectiveCount * 20.063).toFixed(3)} <span style={{ fontSize: '0.9rem' }}>Kg</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                4 பொருட்கள் (மிளகாய், மல்லி, மிளகு, மஞ்சள்)
              </div>
            </div>

            <div style={{ backgroundColor: '#fdf4ff', border: '1.5px solid #f5d0fe', borderRadius: '8px', padding: '0.85rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#86198f', textTransform: 'uppercase' }}>
                Contractor 2: Jamunali JM
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#701a75', marginTop: '2px' }}>
                {(effectiveCount * 2.000).toFixed(3)} <span style={{ fontSize: '0.9rem' }}>Kg</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                2 பொருட்கள் (சீரகம், வெந்தயம்)
              </div>
            </div>
          </div>

          {/* TABLE 1: Contractor 1 - Srinivasan B */}
          <div style={{ marginBottom: '1.5rem', border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#2563eb', color: '#ffffff', padding: '0.65rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                🏢 Contractor Code 1: Srinivasan B (4 பொருட்கள்)
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                Subtotal: {(effectiveCount * 20.063).toFixed(3)} Kg
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '40px' }}>Sl</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'left' }}>பொருளின் பெயர் (Item Name)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>அடிப்படை (Base)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>கழிவு (Wastage)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '95px' }}>1 செட் அளவு</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '120px', backgroundColor: '#eff6ff', color: '#1e40af', fontWeight: 800 }}>
                    {effectiveCount} செட் அளவு
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '60px' }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {data.contractor1Items.map((item, idx) => (
                  <tr key={item.itemId || idx} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.itemName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.itemNameEn}</div>
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>{item.baseQty.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', color: item.wastageQty > 0 ? '#dc2626' : '#64748b', fontWeight: item.wastageQty > 0 ? 700 : 400 }}>
                      {item.wastageQty > 0 ? item.wastageQty.toFixed(3) : '—'}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.totalQtyPerSet.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#1e3a8a', backgroundColor: '#f0f9ff' }}>
                      {(item.totalQtyPerSet * effectiveCount).toFixed(3)}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.unit}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#eff6ff', fontWeight: 800, borderTop: '2px solid #2563eb' }}>
                  <td colSpan="5" style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.8rem', textAlign: 'right', color: '#1e40af' }}>
                    Contractor 1 (Srinivasan B) Subtotal:
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#1e3a8a', fontSize: '1rem' }}>
                    {(effectiveCount * 20.063).toFixed(3)}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>Kg</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* TABLE 2: Contractor 2 - Jamunali JM */}
          <div style={{ marginBottom: '1.5rem', border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#0284c7', color: '#ffffff', padding: '0.65rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                🏢 Contractor Code 2: Jamunali JM (2 பொருட்கள்)
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                Subtotal: {(effectiveCount * 2.000).toFixed(3)} Kg
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '40px' }}>Sl</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'left' }}>பொருளின் பெயர் (Item Name)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>அடிப்படை (Base)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>கழிவு (Wastage)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '95px' }}>1 செட் அளவு</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '120px', backgroundColor: '#f0f9ff', color: '#0369a1', fontWeight: 800 }}>
                    {effectiveCount} செட் அளவு
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '60px' }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {data.contractor2Items.map((item, idx) => (
                  <tr key={item.itemId || idx} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.itemName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.itemNameEn}</div>
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>{item.baseQty.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', color: '#64748b' }}>—</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.totalQtyPerSet.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#0369a1', backgroundColor: '#f0f9ff' }}>
                      {(item.totalQtyPerSet * effectiveCount).toFixed(3)}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.unit}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#f0f9ff', fontWeight: 800, borderTop: '2px solid #0284c7' }}>
                  <td colSpan="5" style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.8rem', textAlign: 'right', color: '#0369a1' }}>
                    Contractor 2 (Jamunali JM) Subtotal:
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#0369a1', fontSize: '1rem' }}>
                    {(effectiveCount * 2.000).toFixed(3)}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>Kg</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* COMBINED GRAND TOTAL ROW */}
          <div style={{ backgroundColor: '#fef2f2', border: '2px solid #ef4444', borderRadius: '8px', padding: '0.85rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '1.05rem' }}>
                மொத்த மிளகாய் அறவை கொள்முதல் (Grand Total - {effectiveCount} Sets):
              </div>
              <div style={{ fontSize: '0.84rem', color: '#7f1d1d', marginTop: '2px' }}>
                Srinivasan B: {(effectiveCount * 20.063).toFixed(3)} Kg + Jamunali JM: {(effectiveCount * 2.000).toFixed(3)} Kg
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 900, color: '#dc2626', fontSize: '1.55rem' }}>
                {(effectiveCount * TOTAL_SET_WEIGHT_KG).toFixed(3)} <span style={{ fontSize: '1rem' }}>Kg</span>
              </div>
            </div>
          </div>

          {/* Official 3-Designation Signature Block in Red with Dedicated Signing Space */}
          <div style={{ marginTop: '2.5rem', marginBottom: '1.5rem', padding: '0 1rem', pageBreakInside: 'avoid' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.5rem' }}>
              <div style={{ textAlign: 'center', width: '24%' }}>
                <div style={{ borderBottom: '1.5px dotted #dc2626', height: '42px', marginBottom: '6px' }}></div>
              </div>
              <div style={{ textAlign: 'center', width: '24%' }}>
                <div style={{ borderBottom: '1.5px dotted #dc2626', height: '42px', marginBottom: '6px' }}></div>
              </div>
              <div style={{ textAlign: 'center', width: '38%' }}>
                <div style={{ borderBottom: '1.5px dotted #dc2626', height: '42px', marginBottom: '6px' }}></div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#dc2626', fontWeight: 800, fontSize: '1.1rem', letterSpacing: '1px' }}>
              <div style={{ textAlign: 'center', width: '24%' }}>RC</div>
              <div style={{ textAlign: 'center', width: '24%' }}>OS</div>
              <div style={{ textAlign: 'center', width: '38%' }}>JAO &nbsp;&nbsp;&nbsp;&nbsp; (or) &nbsp;&nbsp;&nbsp;&nbsp; CMO</div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div
          className="no-print"
          style={{
            padding: '0.85rem 1.5rem',
            backgroundColor: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
            *Save கொடுத்தவுடன் உடனே லாக் ஆகும். SQL, Excel மற்றும் JS வழங்கள் பட்டியலில் தானாகப் பதிவாகும்.
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.55rem 1.25rem',
              backgroundColor: '#334155',
              color: '#ffffff',
              border: 'none',
              borderRadius: '7px',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            மூடு (Close)
          </button>
        </div>
      </div>

      {/* EMBEDDED OTP MODAL FOR UNLOCKING (rajaji.gh@gmail.com) */}
      {showOtpModal && (
        <div
          className="modal-overlay no-print"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            zIndex: 9999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            backdropFilter: 'blur(4px)'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              maxWidth: '460px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
              overflow: 'hidden',
              border: '1px solid #cbd5e1'
            }}
          >
            {/* Header */}
            <div
              style={{
                backgroundColor: '#0f3b8c',
                color: '#ffffff',
                padding: '1rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <KeyRound size={22} color="#fbbf24" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                  பாதுகாப்பு அனுமதி சரிபார்ப்பு (Unlock Chilli Grinding Set)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowOtpModal(false);
                  setOtpError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  borderRadius: '6px'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.5rem' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  marginBottom: '1.25rem'
                }}
              >
                <Mail size={22} color="#2563eb" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                    AUTHORIZED OFFICIAL EMAIL:
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                    rajaji.gh@gmail.com
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.875rem', color: '#475569', lineHeight: '1.5', marginBottom: '1.25rem' }}>
                மிளகாய் அறவை கொள்முதல் பதிவை அன்லாக் செய்ய (Unlock) <strong>rajaji.gh@gmail.com</strong> மின்னஞ்சலுக்கு அனுப்பப்படும் பாதுகாப்பு OTP குறியீட்டை உள்ளிடவும்.
              </div>

              {otpError && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: '#dc2626',
                    fontSize: '0.85rem',
                    fontWeight: 600
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{otpError}</span>
                </div>
              )}

              {otpSent && (
                <div
                  style={{
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    marginBottom: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: '#065f46',
                    fontSize: '0.85rem',
                    fontWeight: 600
                  }}
                >
                  <Check size={16} color="#059669" />
                  <span>OTP rajaji.gh@gmail.com மின்னஞ்சலுக்கு அனுப்பப்பட்டது!</span>
                </div>
              )}

              <form onSubmit={handleVerifyOtp}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.825rem',
                      fontWeight: 700,
                      color: '#334155',
                      marginBottom: '0.4rem'
                    }}
                  >
                    Enter 6-Digit OTP Code:
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    autoFocus
                    placeholder="• • • • • •"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      fontSize: '1.5rem',
                      letterSpacing: '0.5rem',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: '#0f172a',
                      borderRadius: '8px',
                      border: '2px solid #3b82f6',
                      outline: 'none',
                      backgroundColor: '#f8fafc',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={otpSending || otpCountdown > 0}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: otpCountdown > 0 ? '#94a3b8' : '#2563eb',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: otpCountdown > 0 ? 'not-allowed' : 'pointer',
                      padding: 0
                    }}
                  >
                    {otpSending
                      ? 'Sending OTP...'
                      : otpCountdown > 0
                      ? `Resend OTP in ${otpCountdown}s`
                      : 'Resend OTP to Email'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOtpModal(false);
                      setOtpError('');
                    }}
                    style={{
                      padding: '0.6rem 1rem',
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      borderRadius: '7px',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={otpVerifying || !otpInput || otpInput.length < 6}
                    style={{
                      padding: '0.6rem 1.25rem',
                      backgroundColor: (otpVerifying || !otpInput || otpInput.length < 6) ? '#94a3b8' : '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '7px',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: (otpVerifying || !otpInput || otpInput.length < 6) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)'
                    }}
                  >
                    <Unlock size={16} />
                    {otpVerifying ? 'Verifying...' : 'Verify & Unlock'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
