import { formatTime12Hour } from '../../utils/timeFormat';
import { DIET_WARD_OPTIONS_14, getWardDisplayWithFull, mapToCanonicalWard, deduplicateActiveAndTemporaryPatients, isPatientActive, isTrueActivePatient } from '../../utils/activePatientsHelper';
import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const standardWards = DIET_WARD_OPTIONS_14;

export default function DietReport() {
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
  const [neCurrentPage, setNeCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(50);

  useEffect(() => {
    fetchData();
    setCurrentPage(1);
    setNeCurrentPage(1);
  }, [periodType, fromDate, toDate, selectedMonth]);

  useEffect(() => {
    setCurrentPage(1);
    setNeCurrentPage(1);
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

      const [resActive, resDisch] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000&_t=${Date.now()}`),
        fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=5000&_t=${Date.now()}`).catch(() => ({ ok: false }))
      ]);
      if (!resActive.ok) throw new Error('Failed to fetch active patient data');
      const rawActiveJson = await resActive.json();
      const rawActiveList = rawActiveJson.content || (Array.isArray(rawActiveJson) ? rawActiveJson : []);
      const dischSet = new Set();
      if (resDisch && resDisch.ok) {
        const dJson = await resDisch.json().catch(() => ({}));
        const dList = dJson.content || (Array.isArray(dJson) ? dJson : []);
        dList.forEach(d => {
          const pid = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').trim();
          if (pid) {
            dischSet.add(pid);
            if (pid.includes('-')) dischSet.add(pid.substring(pid.lastIndexOf('-') + 1).trim());
          }
        });
      }
      const { uniqueActivePatients } = deduplicateActiveAndTemporaryPatients(
        rawActiveList,
        (p) => isPatientActive(p, dischSet),
        (p) => isTrueActivePatient(p)
      );
      setAdmissions(uniqueActivePatients);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const parseDateRobust = (dateStr) => {
    if (!dateStr) return null;
    if (typeof dateStr !== 'string') return new Date(dateStr);
    
    // Explicitly parse YYYY-MM-DD to avoid UTC timezone shift
    const ymdMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) {
      return new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10));
    }

    if (dateStr.match(/^\d{2}-\d{2}-\d{4}$/)) {
      const [day, month, year] = dateStr.split('-');
      return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    }
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  };

  const formatDateLocal = (date) => {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parseTime24 = (timeStr) => {
    if (!timeStr) return 0;
    const isPM = timeStr.toLowerCase().includes('pm');
    const isAM = timeStr.toLowerCase().includes('am');
    const parts = timeStr.replace(/[^0-9:]/g, '').split(':').map(Number);
    let hh = parts[0] || 0;
    let mm = parts[1] || 0;
    if (isPM && hh !== 12) hh += 12;
    if (isAM && hh === 12) hh = 0;
    return hh * 60 + mm;
  };

  const getDietStartDate = (p) => {
    const admDate = parseDateRobust(p.admissionDate);
    if (!admDate) return null;
    admDate.setHours(0, 0, 0, 0);
    const mins = parseTime24(formatTime12Hour(p.admissionTime));
    // <= 01:59 PM (13:59 -> 839 mins) -> next day
    // >= 02:00 PM (14:00 -> 840 mins) -> day after next
    const addDays = mins >= 840 ? 2 : 1;
    admDate.setDate(admDate.getDate() + addDays);
    return admDate;
  };

  const isBabyName = (name) => {
    if (!name) return false;
    const lowerName = name.toLowerCase();
    return lowerName.includes('b/o') || lowerName.includes('baby of');
  };

  const getReportData = () => {
    const eligiblePatients = [];
    const notEligiblePatients = [];

    const fDate = parseDateRobust(fromDate);
    if (fDate) fDate.setHours(0,0,0,0);
    const tDate = parseDateRobust(toDate);
    if (tDate) tDate.setHours(0,0,0,0);

    admissions.forEach(p => {
      // Filter by Ward if applicable
      if (selectedWard !== 'All Wards') {
        let w = getWardDisplayWithFull(p.wardName || p.ward || p.admissionWard, p.gender || p.sex) || 'Other';
        if (w !== selectedWard) return;
      }

      const dietStart = getDietStartDate(p);
      if (!dietStart) return;

      const isDischarged = p.dischargeDate || p.status === 'Discharged';
      const dischDate = parseDateRobust(p.dischargeDate);
      if (dischDate) dischDate.setHours(0,0,0,0);
      
      const admDate = parseDateRobust(p.admissionDate);
      if (admDate) admDate.setHours(0,0,0,0);

      if (fDate && tDate) {
        if (dietStart <= tDate) {
          if (isDischarged) {
            // Discharged patients are NEVER eligible for the Diet Count.
            // They are only added to 'Not Eligible' if discharged BEFORE their diet started,
            // AND their diet would have started within the selected period (to avoid showing years of history).
            if (dischDate && dischDate < dietStart && dietStart >= fDate) {
              notEligiblePatients.push({ 
                ...p, 
                calculatedDietDate: dietStart,
                notEligibleReason: 'Discharged before Diet Date'
              });
            }
          } else {
            // Active patient whose diet has started on or before the end of the report period
            eligiblePatients.push({ ...p, calculatedDietDate: dietStart });
          }
        } else {
          // If active and admitted within the period but diet hasn't started yet
          if (!isDischarged && admDate && admDate >= fDate && admDate <= tDate) {
            notEligiblePatients.push({ 
              ...p, 
              calculatedDietDate: dietStart,
              notEligibleReason: 'Diet Starts After Report Date'
            });
          }
        }
      }
    });

    return { eligiblePatients, notEligiblePatients };
  };

  const { eligiblePatients, notEligiblePatients } = getReportData();

  // Compute Abstracts
  const wardAbstractMap = {};
  standardWards.forEach(w => {
    wardAbstractMap[w] = { Total: 0, DietRequired: 0, SelfFood: 0, Egg: 0 };
  });

  eligiblePatients.forEach(p => {
    let w = getWardDisplayWithFull(p.wardName || p.ward || p.admissionWard, p.gender || p.sex) || 'Other';
    if (!wardAbstractMap[w]) {
      wardAbstractMap[w] = { Total: 0, DietRequired: 0, SelfFood: 0, Egg: 0 };
    }
    
    wardAbstractMap[w].Total++;

    // Diet overrides based on hospital rules
    let dReq = p.dietRequired === true || p.dietRequired === "true" || p.dietRequired === "Yes";
    let sFood = p.selfFood === true || p.selfFood === "true" || p.selfFood === "Yes";
    let eReq = p.eggRequired === true || p.eggRequired === "true" || p.eggRequired === "Yes";
    
    if (mapToCanonicalWard(w) === 'PS2' || isBabyName(p.patientName)) {
      dReq = false;
      sFood = true;
      eReq = false;
    }
    
    const isEggWard = ['LWD', 'PS1', 'CH-M', 'CH-F'].includes(mapToCanonicalWard(w));
    if (!isEggWard || isBabyName(p.patientName)) {
      eReq = false;
    }
    
    if (!dReq && !sFood) {
      dReq = true;
    }

    if (dReq) wardAbstractMap[w].DietRequired++;
    if (sFood) wardAbstractMap[w].SelfFood++;
    if (eReq) wardAbstractMap[w].Egg++;
  });

  const wardAbstractArray = Object.keys(wardAbstractMap).map(w => ({
    wardName: w,
    ...wardAbstractMap[w]
  })).filter(w => standardWards.includes(w.wardName) || w.Total > 0);

  let grandTotal = 0, grandDiet = 0, grandSelf = 0, grandEgg = 0;
  wardAbstractArray.forEach(w => {
    grandTotal += w.Total;
    grandDiet += w.DietRequired;
    grandSelf += w.SelfFood;
    grandEgg += w.Egg;
  });

  // Compute Not Eligible Abstract
  let neMale = 0, neFemale = 0, neMaleChild = 0, neFemaleChild = 0;
  notEligiblePatients.forEach(p => {
    const isCh = parseAge(p.age) <= 12;
    const g = String(p.gender || '').toLowerCase();
    if (g.startsWith('m')) {
      if (isCh) neMaleChild++; else neMale++;
    } else if (g.startsWith('f')) {
      if (isCh) neFemaleChild++; else neFemale++;
    }
  });

  function parseAge(ageStr) {
    if (ageStr === null || ageStr === undefined) return 0;
    const str = String(ageStr).toLowerCase();
    const num = parseInt(str, 10);
    if (str.includes('m') || str.includes('d')) return 0;
    return isNaN(num) ? 0 : num;
  }

  const generatePDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("GOVERNMENT HOSPITAL, VIRUDHACHALAM", pageWidth / 2, 20, { align: 'center' });
    doc.setFontSize(14);
    doc.text("DIET PATIENT REPORT", pageWidth / 2, 28, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Cuddalore District", pageWidth / 2, 35, { align: 'center' });
    
    doc.line(15, 40, pageWidth - 15, 40);

    doc.setFontSize(10);
    doc.text(`Period: ${periodType}`, 15, 50);
    if (periodType === 'Daily') {
      doc.text(`Diet Date: ${fromDate}`, 15, 58);
    } else {
      doc.text(`From: ${fromDate}    To: ${toDate}`, 15, 58);
    }
    doc.text(`Ward: ${selectedWard}`, pageWidth - 15, 50, { align: 'right' });

    doc.setFont("helvetica", "bold");
    doc.text("WARD-WISE DIET ABSTRACT", 15, 70);
    doc.setFont("helvetica", "normal");

    const abstractBody = wardAbstractArray.map((w, i) => [
      i + 1, w.wardName, w.Total, w.DietRequired, w.SelfFood, w.Egg, w.DietRequired
    ]);
    abstractBody.push(['', 'Grand Total', grandTotal, grandDiet, grandSelf, grandEgg, grandDiet]);

    autoTable(doc, {
      startY: 75,
      head: [['Sl.No', 'Ward Name', 'Total Patients', 'Diet Required', 'Self Food', 'Egg', 'Total Diet']],
      body: abstractBody,
      theme: 'grid',
      headStyles: { fillColor: [44, 62, 80], textColor: 255, halign: 'center' },
      columnStyles: { 0: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'center' } },
      didParseCell: function(data) {
        if (data.row.index === abstractBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 240, 240];
        }
      }
    });

    doc.addPage();
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("DIET PATIENT DETAILS", 15, 20);

    const detailsBody = eligiblePatients.map((p, i) => {
      let dReq = p.dietRequired === true || p.dietRequired === "true" || p.dietRequired === "Yes";
      let sFood = p.selfFood === true || p.selfFood === "true" || p.selfFood === "Yes";
      let eReq = p.eggRequired === true || p.eggRequired === "true" || p.eggRequired === "Yes";
      let w = getWardDisplayWithFull(p.wardName || p.ward || p.admissionWard, p.gender || p.sex) || 'Other';
      if (w === 'HD Unit' || w === 'SNCU' || isBabyName(p.patientName)) { dReq = false; sFood = true; eReq = false; }
      const isEggWard = ['Labour Ward', 'Maternity Ward', 'Family Welfare Ward'].includes(w);
      if (!isEggWard || isBabyName(p.patientName)) eReq = false;
      if (!dReq && !sFood) dReq = true;
      const calcDate = formatDateLocal(p.calculatedDietDate);
      return [
        i + 1, p.patientId, p.patientName || '', `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
        w, p.admissionDate || '', formatTime12Hour(p.admissionTime || ''), calcDate, p.dischargeDate ? p.dischargeDate : 'Live',
        dReq ? 'Yes' : 'No', sFood ? 'Yes' : 'No', eReq ? 'Yes' : 'No'
      ];
    });

    autoTable(doc, {
      startY: 25,
      head: [['Sl.No', 'IP No.', 'Patient Name', 'Age / Sex', 'Ward Name', 'Adm Date', 'Time', 'Diet Start Date', 'Diet End Date', 'Diet Req', 'Self Food', 'Egg']],
      body: detailsBody,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [44, 62, 80], textColor: 255 }
    });

    if (notEligiblePatients.length > 0) {
      doc.addPage();
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("PATIENTS NOT ELIGIBLE FOR DIET (Discharged Before Diet Date)", 15, 20);
      
      const neBody = notEligiblePatients.map((p, i) => {
        const calcDate = formatDateLocal(p.calculatedDietDate);
        return [
          i + 1, p.patientId, p.patientName || '', `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
          p.wardName || p.ward || p.admissionWard || '', p.admissionDate || '', formatTime12Hour(p.admissionTime || ''),
          calcDate, p.dischargeDate ? p.dischargeDate : 'Live', p.notEligibleReason || 'Discharged before Diet Date'
        ];
      });

      autoTable(doc, {
        startY: 25,
        head: [['Sl.No', 'IP No.', 'Patient Name', 'Age / Sex', 'Ward Name', 'Adm Date', 'Time', 'Diet Date', 'Diet End Date', 'Reason']],
        body: neBody,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [180, 50, 50], textColor: 255 }
      });

      const neAbstract = [
        ['Total Not Eligible Patients', notEligiblePatients.length],
        ['Male', neMale],
        ['Female', neFemale],
        ['Male Child', neMaleChild],
        ['Female Child', neFemaleChild]
      ];

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 15,
        head: [['Particulars', 'Count']],
        body: neAbstract,
        theme: 'grid',
        tableWidth: 100,
        headStyles: { fillColor: [180, 50, 50] }
      });
    }

    doc.save(`Diet_Report_${fromDate}_to_${toDate}.pdf`);
  };

  const generateExcel = () => {
    const abstractData = [
      ['WARD-WISE DIET ABSTRACT'],
      ['Sl.No', 'Ward Name', 'Total Patients', 'Diet Required', 'Self Food', 'Egg', 'Total Diet'],
      ...wardAbstractArray.map((w, i) => [i + 1, w.wardName, w.Total, w.DietRequired, w.SelfFood, w.Egg, w.DietRequired]),
      ['', 'Grand Total', grandTotal, grandDiet, grandSelf, grandEgg, grandDiet]
    ];
    
    const detailsData = [
      ['DIET PATIENT DETAILS'],
      ['Sl.No', 'IP No.', 'Patient Name', 'Age / Sex', 'Ward Name', 'Adm Date', 'Time', 'Diet Start Date', 'Diet End Date', 'Diet Req', 'Self Food', 'Egg'],
      ...eligiblePatients.map((p, i) => {
        let dReq = p.dietRequired === true || p.dietRequired === "true" || p.dietRequired === "Yes";
        let sFood = p.selfFood === true || p.selfFood === "true" || p.selfFood === "Yes";
        let eReq = p.eggRequired === true || p.eggRequired === "true" || p.eggRequired === "Yes";
        let w = getWardDisplayWithFull(p.wardName || p.ward || p.admissionWard, p.gender || p.sex) || 'Other';
        if (w === 'HD Unit' || w === 'SNCU' || isBabyName(p.patientName)) { dReq = false; sFood = true; eReq = false; }
        const isEggWard = ['Labour Ward', 'Maternity Ward', 'Family Welfare Ward'].includes(w);
        if (!isEggWard || isBabyName(p.patientName)) eReq = false;
        if (!dReq && !sFood) dReq = true;
        const calcDate = formatDateLocal(p.calculatedDietDate);

        return [
          i + 1, p.patientId, p.patientName || '', `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
          w, p.admissionDate || '', formatTime12Hour(p.admissionTime || ''), calcDate, p.dischargeDate ? p.dischargeDate : 'Live',
          dReq ? 'Yes' : 'No', sFood ? 'Yes' : 'No', eReq ? 'Yes' : 'No'
        ];
      })
    ];

    const wb = XLSX.utils.book_new();
    const wsAbstract = XLSX.utils.aoa_to_sheet(abstractData);
    const wsDetails = XLSX.utils.aoa_to_sheet(detailsData);
    XLSX.utils.book_append_sheet(wb, wsAbstract, "Diet Abstract");
    XLSX.utils.book_append_sheet(wb, wsDetails, "Diet Details");

    if (notEligiblePatients.length > 0) {
      const neData = [
        ['PATIENTS NOT ELIGIBLE FOR DIET'],
        ['Sl.No', 'IP No.', 'Patient Name', 'Age / Sex', 'Ward Name', 'Admission Date', 'Time', 'Diet Date', 'Diet End Date', 'Reason'],
        ...notEligiblePatients.map((p, i) => {
          const calcDate = formatDateLocal(p.calculatedDietDate);
          return [
            i + 1, p.patientId, p.patientName || '', `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
            p.wardName || p.ward || p.admissionWard || '', p.admissionDate || '', formatTime12Hour(p.admissionTime || ''),
            calcDate, p.dischargeDate ? p.dischargeDate : 'Live', p.notEligibleReason || 'Discharged before Diet Date'
          ];
        })
      ];
      const wsNE = XLSX.utils.aoa_to_sheet(neData);
      XLSX.utils.book_append_sheet(wb, wsNE, "Not Eligible");
    }

    XLSX.writeFile(wb, `Diet_Report_${fromDate}_to_${toDate}.xlsx`);
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>;
  if (error) return <div style={{ padding: '2rem', color: 'red' }}>Error: {error}</div>;

  return (
    <div className="report-container" style={{ padding: '2rem', backgroundColor: '#f8f9fa', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        
        <div style={{ textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid #e1e8ed', paddingBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1a202c', marginBottom: '0.5rem' }}>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h1>
          <h2 style={{ fontSize: '1.25rem', color: '#2d3748', marginBottom: '0.5rem' }}>DIET PATIENT REPORT</h2>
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
              <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Diet Date</label>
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
                <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>From Diet Date</label>
                <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>To Diet Date</label>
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
          <div style={{ marginBottom: '3rem' }}>
            <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>WARD-WISE DIET ABSTRACT</h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8f9fa' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Ward Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Total Patients</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Diet Required</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Self Food</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Egg</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', color: '#495057', border: '1px solid #dee2e6' }}>Total Diet</th>
                </tr>
              </thead>
              <tbody>
                {wardAbstractArray.map((w, i) => (
                  <tr key={w.wardName}>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{i + 1}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.wardName}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.Total}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.DietRequired}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.SelfFood}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.Egg}</td>
                    <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{w.DietRequired}</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: '#e9ecef', fontWeight: 'bold' }}>
                  <td colSpan="2" style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'right' }}>Grand Total</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandTotal}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandDiet}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandSelf}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandEgg}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{grandDiet}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginBottom: '3rem', overflowX: 'auto' }}>
            <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>DIET PATIENT DETAILS</h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8f9fa' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>IP No.</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Patient Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Age / Sex</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Ward Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Adm Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Time</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Diet Start Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', border: '1px solid #dee2e6' }}>Diet End Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #dee2e6' }}>Diet Req</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #dee2e6' }}>Self Food</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #dee2e6' }}>Egg</th>
                </tr>
              </thead>
              <tbody>
                {eligiblePatients.length > 0 ? eligiblePatients.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage).map((p, i) => {
                  let dReq = p.dietRequired === true || p.dietRequired === "true" || p.dietRequired === "Yes";
                  let sFood = p.selfFood === true || p.selfFood === "true" || p.selfFood === "Yes";
                  let eReq = p.eggRequired === true || p.eggRequired === "true" || p.eggRequired === "Yes";
                  let w = getWardDisplayWithFull(p.wardName || p.ward || p.admissionWard, p.gender || p.sex) || 'Other';
                  if (w === 'HD Unit' || w === 'SNCU' || isBabyName(p.patientName)) { dReq = false; sFood = true; eReq = false; }
                  const isEggWard = ['Labour Ward', 'Maternity Ward', 'Family Welfare Ward'].includes(w);
                  if (!isEggWard || isBabyName(p.patientName)) eReq = false;
                  if (!dReq && !sFood) dReq = true;
                  const calcDate = formatDateLocal(p.calculatedDietDate);
                  
                  const globalIndex = (currentPage - 1) * rowsPerPage + i;
                  return (
                    <tr key={p.patientId}>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{globalIndex + 1}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.patientId}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.patientName}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.age} / {p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.admissionDate}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{formatTime12Hour(formatTime12Hour(p.admissionTime))}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', fontWeight: 'bold' }}>{calcDate}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', fontWeight: 'bold', color: p.dischargeDate ? 'inherit' : '#27ae60' }}>{p.dischargeDate ? p.dischargeDate : 'Live'}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{dReq ? 'Yes' : 'No'}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{sFood ? 'Yes' : 'No'}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'center' }}>{eReq ? 'Yes' : 'No'}</td>
                    </tr>
                  )
                }) : (
                  <tr><td colSpan="12" style={{ padding: '1rem', textAlign: 'center', color: '#6c757d', border: '1px solid #dee2e6' }}>No eligible patients found for this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {eligiblePatients.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '3rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button 
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} 
                  disabled={currentPage === 1}
                  style={{ padding: '0.5rem 1.25rem', backgroundColor: currentPage === 1 ? '#f1f5f9' : '#e2e8f0', color: currentPage === 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                >
                  Previous
                </button>
                <button 
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(eligiblePatients.length / rowsPerPage)))} 
                  disabled={currentPage >= Math.ceil(eligiblePatients.length / rowsPerPage)}
                  style={{ padding: '0.5rem 1.25rem', backgroundColor: currentPage >= Math.ceil(eligiblePatients.length / rowsPerPage) ? '#f1f5f9' : '#e2e8f0', color: currentPage >= Math.ceil(eligiblePatients.length / rowsPerPage) ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: currentPage >= Math.ceil(eligiblePatients.length / rowsPerPage) ? 'not-allowed' : 'pointer' }}
                >
                  Next
                </button>
              </div>
              <span style={{ color: '#475569', fontWeight: '500' }}>
                Page {currentPage} of {Math.ceil(eligiblePatients.length / rowsPerPage) || 1}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                <select 
                  value={rowsPerPage} 
                  onChange={(e) => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); setNeCurrentPage(1); }}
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

          {notEligiblePatients.length > 0 && (
            <div style={{ marginBottom: '3rem' }}>
              <h4 style={{ color: '#c0392b', marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 'bold' }}>PATIENTS NOT ELIGIBLE FOR DIET (Discharged Before Diet Date)</h4>
              
              <div style={{ display: 'flex', gap: '2rem', marginBottom: '1.5rem' }}>
                <table style={{ width: '300px', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#fdf0ed' }}>
                      <th colSpan="2" style={{ padding: '0.5rem', textAlign: 'center', color: '#c0392b', border: '1px solid #f5b7b1' }}>ABSTRACT</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td style={{ padding: '0.5rem', border: '1px solid #f5b7b1' }}>Total Not Eligible</td><td style={{ padding: '0.5rem', textAlign: 'center', border: '1px solid #f5b7b1', fontWeight: 'bold' }}>{notEligiblePatients.length}</td></tr>
                    <tr><td style={{ padding: '0.5rem', border: '1px solid #f5b7b1' }}>Male</td><td style={{ padding: '0.5rem', textAlign: 'center', border: '1px solid #f5b7b1' }}>{neMale}</td></tr>
                    <tr><td style={{ padding: '0.5rem', border: '1px solid #f5b7b1' }}>Female</td><td style={{ padding: '0.5rem', textAlign: 'center', border: '1px solid #f5b7b1' }}>{neFemale}</td></tr>
                    <tr><td style={{ padding: '0.5rem', border: '1px solid #f5b7b1' }}>Male Child</td><td style={{ padding: '0.5rem', textAlign: 'center', border: '1px solid #f5b7b1' }}>{neMaleChild}</td></tr>
                    <tr><td style={{ padding: '0.5rem', border: '1px solid #f5b7b1' }}>Female Child</td><td style={{ padding: '0.5rem', textAlign: 'center', border: '1px solid #f5b7b1' }}>{neFemaleChild}</td></tr>
                  </tbody>
                </table>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#fdf0ed' }}>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Sl.No</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>IP No.</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Patient Name</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Age / Sex</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Ward Name</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Adm Date</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Time</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Diet Date</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Diet End Date</th>
                      <th style={{ padding: '0.75rem', textAlign: 'left', color: '#c0392b', border: '1px solid #f5b7b1' }}>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notEligiblePatients.slice((neCurrentPage - 1) * rowsPerPage, neCurrentPage * rowsPerPage).map((p, i) => {
                      const calcDate = formatDateLocal(p.calculatedDietDate);
                      const globalIndex = (neCurrentPage - 1) * rowsPerPage + i;
                      return (
                        <tr key={p.patientId}>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{globalIndex + 1}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{p.patientId}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{p.patientName}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{p.age} / {p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{p.wardName || p.ward || p.admissionWard}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{p.admissionDate}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1' }}>{formatTime12Hour(formatTime12Hour(p.admissionTime))}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1', fontWeight: 'bold' }}>{calcDate}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1', fontWeight: 'bold', color: p.dischargeDate ? 'inherit' : '#27ae60' }}>{p.dischargeDate ? p.dischargeDate : 'Live'}</td>
                          <td style={{ padding: '0.75rem', border: '1px solid #f5b7b1', color: '#c0392b' }}>{p.notEligibleReason}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {notEligiblePatients.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <button 
                      onClick={() => setNeCurrentPage(prev => Math.max(prev - 1, 1))} 
                      disabled={neCurrentPage === 1}
                      style={{ padding: '0.5rem 1.25rem', backgroundColor: neCurrentPage === 1 ? '#fdf0ed' : '#f5b7b1', color: neCurrentPage === 1 ? '#e67e22' : '#c0392b', border: '1px solid #e74c3c', borderRadius: '6px', fontWeight: 'bold', cursor: neCurrentPage === 1 ? 'not-allowed' : 'pointer' }}
                    >
                      Previous
                    </button>
                    <button 
                      onClick={() => setNeCurrentPage(prev => Math.min(prev + 1, Math.ceil(notEligiblePatients.length / rowsPerPage)))} 
                      disabled={neCurrentPage >= Math.ceil(notEligiblePatients.length / rowsPerPage)}
                      style={{ padding: '0.5rem 1.25rem', backgroundColor: neCurrentPage >= Math.ceil(notEligiblePatients.length / rowsPerPage) ? '#fdf0ed' : '#f5b7b1', color: neCurrentPage >= Math.ceil(notEligiblePatients.length / rowsPerPage) ? '#e67e22' : '#c0392b', border: '1px solid #e74c3c', borderRadius: '6px', fontWeight: 'bold', cursor: neCurrentPage >= Math.ceil(notEligiblePatients.length / rowsPerPage) ? 'not-allowed' : 'pointer' }}
                    >
                      Next
                    </button>
                  </div>
                  <span style={{ color: '#c0392b', fontWeight: 'bold' }}>
                    Page {neCurrentPage} of {Math.ceil(notEligiblePatients.length / rowsPerPage) || 1}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.85rem', color: '#c0392b', fontWeight: 'bold' }}>Records per page:</label>
                    <select 
                      value={rowsPerPage} 
                      onChange={(e) => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); setNeCurrentPage(1); }}
                      style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #f5b7b1', color: '#c0392b', backgroundColor: '#fdf0ed', cursor: 'pointer' }}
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
          )}

        </div>
      </div>
    </div>
  );
}
