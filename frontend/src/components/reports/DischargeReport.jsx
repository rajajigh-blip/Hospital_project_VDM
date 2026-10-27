import { formatTime12Hour } from '../../utils/timeFormat';
import { WARD_MASTER_14, mapToCanonicalWard } from '../../utils/activePatientsHelper';
import { getDischargeEffectiveDate, getDischargeEffectiveTime, compareDischargeAscending, computeDailyDischargeSerialMap, getTodayDischargeSerialNo } from '../../utils/dailySerialHelper';
import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const standardWards = WARD_MASTER_14;

export default function DischargeReport() {
  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [periodType, setPeriodType] = useState('Daily');
  const [fromDate, setFromDate] = useState(new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedWard, setSelectedWard] = useState('All Wards');
  
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(50);

  useEffect(() => {
    fetchData();
    setCurrentPage(1);
  }, [periodType, fromDate, toDate, selectedMonth]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedWard]);

  const fetchData = async () => {
    try {
      setLoading(true);
      let startStr = fromDate;
      let endStr = toDate;
      
      if (periodType === 'Daily') {
        endStr = fromDate;
      } else if (periodType === 'Monthly') {
        const year = parseInt(selectedMonth.split('-')[0], 10);
        const month = parseInt(selectedMonth.split('-')[1], 10);
        const lastDay = new Date(year, month, 0).getDate();
        const pad = (n) => String(n).padStart(2, '0');
        startStr = `${year}-${pad(month)}-01`;
        endStr = `${year}-${pad(month)}-${pad(lastDay)}`;
      }

      const res = await fetch(`${API_BASE_URL}/api/patients/discharge-entries/by-date-range?startDate=${startStr}&endDate=${endStr}`);
      if (!res.ok) throw new Error('Failed to fetch admissions');
      const data = await res.json();
      setAdmissions(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const parseDateRobust = (dateStr) => {
    if (!dateStr) return null;
    if (dateStr.match(/^\d{2}-\d{2}-\d{4}$/)) {
      const [day, month, year] = dateStr.split('-');
      return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    }
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  };

  const formatDateToDDMMYYYY = (dateStr) => {
    const d = parseDateRobust(dateStr);
    if (!d) return '';
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  };

  function parseAge(ageStr) {
    if (ageStr === null || ageStr === undefined) return 0;
    const str = String(ageStr).toLowerCase();
    const num = parseInt(str, 10);
    if (str.includes('m') || str.includes('d')) return 0;
    return isNaN(num) ? 0 : num;
  }

  const dischargeDailySerialMap = React.useMemo(() => {
    return computeDailyDischargeSerialMap(admissions || []);
  }, [admissions]);

  const getFilteredData = () => {
    return (admissions || [])
      .filter(p => {
        // Must be discharged (either dischargeDate or documentCompletedDate)
        if (!p.dischargeDate && !p.documentCompletedDate) return false;

        // Filter by Ward
        if (selectedWard !== 'All Wards') {
          let w = mapToCanonicalWard(p.dischargeWard || p.admissionWard || p.wardName || p.ward, p.gender || p.sex) || 'Other';
          if (w !== selectedWard) return false;
        }

        return true;
      })
      .sort(compareDischargeAscending);
  };

  const filteredData = getFilteredData();

  // 1. Discharge Abstract
  let totalMale = 0, totalFemale = 0, totalMaleChild = 0, totalFemaleChild = 0;
  filteredData.forEach(p => {
    const isCh = parseAge(p.age) <= 12;
    const g = String(p.gender || '').toLowerCase();
    if (g.startsWith('m')) {
      if (isCh) totalMaleChild++; else totalMale++;
    } else if (g.startsWith('f')) {
      if (isCh) totalFemaleChild++; else totalFemale++;
    }
  });
  const grandTotal = totalMale + totalFemale + totalMaleChild + totalFemaleChild;

  // 2. Ward-wise Discharge Abstract
  const wardAbstractMap = {};
  standardWards.forEach(w => {
    wardAbstractMap[w] = { Male: 0, Female: 0, MaleChild: 0, FemaleChild: 0, Total: 0 };
  });

  filteredData.forEach(p => {
    let w = mapToCanonicalWard(p.dischargeWard || p.admissionWard || p.wardName || p.ward, p.gender || p.sex) || 'Other';
    if (!wardAbstractMap[w]) {
      wardAbstractMap[w] = { Male: 0, Female: 0, MaleChild: 0, FemaleChild: 0, Total: 0 };
    }
    const isCh = parseAge(p.age) <= 12;
    const g = String(p.gender || '').toLowerCase();
    if (g.startsWith('m')) {
      if (isCh) wardAbstractMap[w].MaleChild++; else wardAbstractMap[w].Male++;
    } else if (g.startsWith('f')) {
      if (isCh) wardAbstractMap[w].FemaleChild++; else wardAbstractMap[w].Female++;
    }
    wardAbstractMap[w].Total++;
  });

  const wardAbstractArray = Object.keys(wardAbstractMap).map(w => ({
    wardName: w,
    ...wardAbstractMap[w]
  })).filter(w => w.Total > 0);

  // 3. Discharge Type Abstract
  const dischargeTypeMap = {};
  filteredData.forEach(p => {
    const type = p.dischargeType || 'Other';
    dischargeTypeMap[type] = (dischargeTypeMap[type] || 0) + 1;
  });
  const dischargeTypeArray = Object.keys(dischargeTypeMap).map(t => ({
    type: t,
    count: dischargeTypeMap[t]
  }));

  const calculateLOS = (adm, dis) => {
    const a = parseDateRobust(adm);
    const d = parseDateRobust(dis);
    if (!a || !d) return 1;
    a.setHours(0,0,0,0);
    d.setHours(0,0,0,0);
    const diffTime = Math.abs(d - a);
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return diffDays === 0 ? 1 : diffDays; // Default 1
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("GOVERNMENT HOSPITAL, VIRUDHACHALAM", pageWidth / 2, 20, { align: 'center' });
    doc.setFontSize(14);
    doc.text("PATIENT DISCHARGE REPORT", pageWidth / 2, 28, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Cuddalore District", pageWidth / 2, 35, { align: 'center' });
    
    doc.line(15, 40, pageWidth - 15, 40);

    // Filters
    doc.setFontSize(10);
    doc.text(`Period: ${periodType}`, 15, 50);
    if (periodType === 'Daily') {
      doc.text(`Discharge Date: ${fromDate}`, 15, 58);
    } else {
      doc.text(`From: ${fromDate}    To: ${toDate}`, 15, 58);
    }
    doc.text(`Ward: ${selectedWard}`, pageWidth - 15, 50, { align: 'right' });

    // DISCHARGE ABSTRACT
    doc.setFont("helvetica", "bold");
    doc.text("DISCHARGE ABSTRACT", 15, 70);
    autoTable(doc, {
      startY: 75,
      head: [['Male', 'Female', 'Male Child', 'Female Child', 'Total Discharges']],
      body: [[totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]],
      theme: 'grid',
      headStyles: { fillColor: [44, 62, 80], textColor: 255, halign: 'center' },
      bodyStyles: { halign: 'center' }
    });

    // WARD-WISE DISCHARGE ABSTRACT
    doc.setFont("helvetica", "bold");
    doc.text("WARD-WISE DISCHARGE ABSTRACT", 15, doc.lastAutoTable.finalY + 15);
    
    const wardBody = wardAbstractArray.map((w, i) => [
      i + 1, w.wardName, w.Male, w.Female, w.MaleChild, w.FemaleChild, w.Total
    ]);
    wardBody.push(['', 'Grand Total', totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]);

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 20,
      head: [['Sl.No', 'Ward Name', 'Male', 'Female', 'Male Child', 'Female Child', 'Total']],
      body: wardBody,
      theme: 'grid',
      headStyles: { fillColor: [44, 62, 80], textColor: 255 },
      columnStyles: { 0: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'center' } },
      didParseCell: function(data) {
        if (data.row.index === wardBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 240, 240];
        }
      }
    });

    // PATIENT DISCHARGE DETAILS
    doc.addPage();
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("PATIENT DISCHARGE DETAILS", 15, 20);

    const detailsBody = filteredData.map((p, i) => {
      let w = mapToCanonicalWard(p.dischargeWard || p.admissionWard || p.wardName || p.ward, p.gender || p.sex) || 'Other';
      const los = calculateLOS(p.admissionDate, p.dischargeDate);
      return [
        i + 1,
        getTodayDischargeSerialNo(p, dischargeDailySerialMap),
        formatDateToDDMMYYYY(p.admissionDate),
        formatDateToDDMMYYYY(p.dischargeDate),
        formatDateToDDMMYYYY(p.documentCompletedDate || p.dischargeDate),
        formatTime12Hour(p.documentCompletedTime || p.dischargeTime || ''),
        p.customPatientId || p.patientId || '',
        p.patientName || '',
        `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
        w, los, p.dischargeType || 'Other'
      ];
    });

    autoTable(doc, {
      startY: 25,
      head: [['Sl.No', 'Daily Work No.', 'Adm Date', 'Disch Date', 'Doc Completed', 'Time', 'IP No.', 'Patient Name', 'Age/Sex', 'Ward Name', 'LOS (Days)', 'Type']],
      body: detailsBody,
      theme: 'grid',
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [44, 62, 80], textColor: 255 }
    });

    // DISCHARGE TYPE ABSTRACT
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("DISCHARGE TYPE ABSTRACT", 15, doc.lastAutoTable.finalY + 20);

    const typeBody = dischargeTypeArray.map(t => [t.type, t.count]);
    typeBody.push(['Total', grandTotal]);

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 25,
      head: [['Discharge Type', 'Count']],
      body: typeBody,
      theme: 'grid',
      tableWidth: 100,
      headStyles: { fillColor: [44, 62, 80], textColor: 255 },
      didParseCell: function(data) {
        if (data.row.index === typeBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 240, 240];
        }
      }
    });

    // Footer Signatures
    let currentY = doc.lastAutoTable.finalY + 40;
    if (currentY > 250) {
      doc.addPage();
      currentY = 40;
    }

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    
    doc.text("Prepared By: _______________________", 15, currentY);
    doc.text("Verified By: _______________________", pageWidth - 85, currentY);
    
    currentY += 20;
    doc.setFont("helvetica", "bold");
    doc.text("Chief Civil Surgeon & Medical Officer", pageWidth / 2, currentY, { align: 'center' });
    doc.setFont("helvetica", "normal");
    doc.text("Government Hospital, Virudhachalam", pageWidth / 2, currentY + 6, { align: 'center' });

    currentY += 20;
    const now = new Date();
    const printDate = `${String(now.getDate()).padStart(2, '0')} / ${String(now.getMonth() + 1).padStart(2, '0')} / ${now.getFullYear()}`;
    
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.text(`Printed On: ${printDate}`, 15, doc.internal.pageSize.getHeight() - 10);
      doc.text(`Page: ${i} of ${pageCount}`, pageWidth - 30, doc.internal.pageSize.getHeight() - 10);
    }

    doc.save(`Discharge_Report_${fromDate}_to_${toDate}.pdf`);
  };

  const generateExcel = () => {
    const abstractData = [
      ['DISCHARGE ABSTRACT'],
      ['Male', 'Female', 'Male Child', 'Female Child', 'Total Discharges'],
      [totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]
    ];
    
    const wardData = [
      ['WARD-WISE DISCHARGE ABSTRACT'],
      ['Sl.No', 'Ward Name', 'Male', 'Female', 'Male Child', 'Female Child', 'Total'],
      ...wardAbstractArray.map((w, i) => [i + 1, w.wardName, w.Male, w.Female, w.MaleChild, w.FemaleChild, w.Total]),
      ['', 'Grand Total', totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]
    ];

    const typeData = [
      ['DISCHARGE TYPE ABSTRACT'],
      ['Discharge Type', 'Count'],
      ...dischargeTypeArray.map(t => [t.type, t.count]),
      ['Total', grandTotal]
    ];
    
    const detailsData = [
      ['PATIENT DISCHARGE DETAILS'],
      ['Sl.No', 'Daily Work Serial No.', 'Admission Date', 'Actual Discharge Date', 'Document Completed Date', 'Completed Time', 'IP No.', 'Patient Name', 'Age / Sex', 'Ward Name', 'Length of Stay (Days)', 'Discharge Type'],
      ...filteredData.map((p, i) => {
        let w = mapToCanonicalWard(p.dischargeWard || p.admissionWard || p.wardName || p.ward, p.gender || p.sex) || 'Other';
        const los = calculateLOS(p.admissionDate, p.dischargeDate);
        return [
          i + 1,
          getTodayDischargeSerialNo(p, dischargeDailySerialMap),
          formatDateToDDMMYYYY(p.admissionDate),
          formatDateToDDMMYYYY(p.dischargeDate),
          formatDateToDDMMYYYY(p.documentCompletedDate || p.dischargeDate),
          formatTime12Hour(p.documentCompletedTime || p.dischargeTime || ''),
          p.customPatientId || p.patientId || '',
          p.patientName || '',
          `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
          w, los, p.dischargeType || 'Other'
        ];
      })
    ];

    const wb = XLSX.utils.book_new();
    const wsAbstract = XLSX.utils.aoa_to_sheet([...abstractData, [], ...wardData, [], ...typeData]);
    const wsDetails = XLSX.utils.aoa_to_sheet(detailsData);
    XLSX.utils.book_append_sheet(wb, wsAbstract, "Abstracts");
    XLSX.utils.book_append_sheet(wb, wsDetails, "Details");

    XLSX.writeFile(wb, `Discharge_Report_${fromDate}_to_${toDate}.xlsx`);
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>;
  if (error) return <div style={{ padding: '2rem', color: 'red' }}>Error: {error}</div>;

  return (
    <div className="report-container" style={{ padding: '2rem', backgroundColor: '#f8f9fa', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        
        <div style={{ textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid #e1e8ed', paddingBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1a202c', marginBottom: '0.5rem' }}>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h1>
          <h2 style={{ fontSize: '1.25rem', color: '#2d3748', marginBottom: '0.5rem' }}>PATIENT DISCHARGE REPORT</h2>
          <h3 style={{ fontSize: '1rem', color: '#4a5568' }}>Cuddalore District</h3>
        </div>

        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', marginBottom: '2rem', backgroundColor: '#f1f5f9', padding: '1.5rem', borderRadius: '8px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Period Type</label>
            <select value={periodType} onChange={e => setPeriodType(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '150px' }}>
              <option value="Daily">Daily</option>
              <option value="Monthly">Monthly</option>
              <option value="Custom">Custom Period</option>
            </select>
          </div>

          {periodType === 'Daily' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Discharge Date</label>
              <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da' }} />
            </div>
          )}

          {periodType === 'Monthly' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Select Month</label>
              <input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da' }} />
            </div>
          )}

          {periodType === 'Custom' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>From Date</label>
                <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>To Date</label>
                <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da' }} />
              </div>
            </>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Ward Filter</label>
            <select value={selectedWard} onChange={e => setSelectedWard(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '200px' }}>
              <option value="All Wards">All Wards</option>
              {standardWards.map(w => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', marginLeft: 'auto' }}>
            <button onClick={generatePDF} style={{ padding: '0.5rem 1rem', backgroundColor: '#e74c3c', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Export PDF</button>
            <button onClick={generateExcel} style={{ padding: '0.5rem 1rem', backgroundColor: '#27ae60', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Export Excel</button>
          </div>
        </div>

        <div className="report-preview">
          
          <div style={{ marginBottom: '3rem', display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
            <div style={{ flex: '1', minWidth: '400px' }}>
              <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>DISCHARGE ABSTRACT</h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8f9fa' }}>
                    <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Male</th>
                    <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Female</th>
                    <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Male Child</th>
                    <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Female Child</th>
                    <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Total Discharges</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalMale}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalFemale}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalMaleChild}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalFemaleChild}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center', fontWeight: 'bold' }}>{grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div style={{ flex: '1', minWidth: '300px' }}>
              <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>DISCHARGE TYPE ABSTRACT</h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8f9fa' }}>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Discharge Type</th>
                    <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Count</th>
                  </tr>
                </thead>
                <tbody>
                  {dischargeTypeArray.map(t => (
                    <tr key={t.type}>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{t.type}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{t.count}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#e9ecef', fontWeight: 'bold' }}>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'right' }}>Total</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ marginBottom: '3rem' }}>
            <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>WARD-WISE DISCHARGE ABSTRACT</h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8f9fa' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Ward Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Male</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Female</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Male Child</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Female Child</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {wardAbstractArray.map((w, i) => (
                  <tr key={w.wardName}>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{i + 1}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.wardName}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.Male}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.Female}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.MaleChild}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.FemaleChild}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.Total}</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: '#e9ecef', fontWeight: 'bold' }}>
                  <td colSpan="2" style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'right' }}>Grand Total</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalMale}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalFemale}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalMaleChild}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{totalFemaleChild}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandTotal}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginBottom: '3rem', overflowX: 'auto' }}>
            <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>PATIENT DISCHARGE DETAILS</h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8f9fa' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #dee2e6', color: '#166534', fontWeight: 'bold' }}>Daily Work No.</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Adm Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Actual Disch Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6', color: '#1e40af' }}>Doc Completed Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Time</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>IP No.</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Patient Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Age / Sex</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Ward Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #dee2e6' }}>LOS (Days)</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Discharge Type</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length > 0 ? filteredData.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage).map((p, i) => {
                  let w = mapToCanonicalWard(p.dischargeWard || p.admissionWard || p.wardName || p.ward, p.gender || p.sex) || 'Other';
                  const los = calculateLOS(p.admissionDate, p.dischargeDate);
                  const globalIndex = (currentPage - 1) * rowsPerPage + i;
                  
                  return (
                    <tr key={p.patientId || p.customPatientId || globalIndex}>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{globalIndex + 1}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center', fontWeight: 'bold', color: '#166534' }}>
                        {getTodayDischargeSerialNo(p, dischargeDailySerialMap)}
                      </td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{formatDateToDDMMYYYY(p.admissionDate)}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatDateToDDMMYYYY(p.dischargeDate)}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', color: '#1e40af', fontWeight: '600' }}>
                        {formatDateToDDMMYYYY(p.documentCompletedDate || p.dischargeDate)}
                      </td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{formatTime12Hour(p.documentCompletedTime || p.dischargeTime || '')}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.customPatientId || p.patientId}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.patientName}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.age} / {p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center', fontWeight: 'bold' }}>{los}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.dischargeType || 'Other'}</td>
                    </tr>
                  )
                }) : (
                  <tr><td colSpan="12" style={{ padding: '1rem', textAlign: 'center', color: '#6c757d', border: '1px solid #dee2e6' }}>No discharged patients found for this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredData.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button 
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} 
                  disabled={currentPage === 1}
                  style={{ padding: '0.5rem 1.25rem', backgroundColor: currentPage === 1 ? '#f1f5f9' : '#e2e8f0', color: currentPage === 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                >
                  Previous
                </button>
                <button 
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredData.length / rowsPerPage)))} 
                  disabled={currentPage >= Math.ceil(filteredData.length / rowsPerPage)}
                  style={{ padding: '0.5rem 1.25rem', backgroundColor: currentPage >= Math.ceil(filteredData.length / rowsPerPage) ? '#f1f5f9' : '#e2e8f0', color: currentPage >= Math.ceil(filteredData.length / rowsPerPage) ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: currentPage >= Math.ceil(filteredData.length / rowsPerPage) ? 'not-allowed' : 'pointer' }}
                >
                  Next
                </button>
              </div>
              <span style={{ color: '#475569', fontWeight: '500' }}>
                Page {currentPage} of {Math.ceil(filteredData.length / rowsPerPage) || 1}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                <select 
                  value={rowsPerPage} 
                  onChange={(e) => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                  style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                >
                  <option value={10}>10 (Load Less)</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={500}>500</option>
                  <option value={10000}>All</option>
                </select>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
