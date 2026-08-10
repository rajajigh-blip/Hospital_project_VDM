import { formatTime12Hour } from '../../utils/timeFormat';
import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Download, FileText, FileSpreadsheet, Calendar, Filter } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const standardWards = [
  'Male Ward-1', 'Male Ward-2', 'Female Ward-1', 'Female Ward-2',
  'Children Ward', 'Labour Ward', 'Eye Ward', 'CMCHIS Male Ward',
  'CMCHIS Female Ward', 'Dialysis Patient admitted in AE Ward',
  'PS Ward', 'SNCU'
];

export default function AdmissionReport() {
  const [periodType, setPeriodType] = useState('Daily');
  const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedWard, setSelectedWard] = useState('All Wards');
  
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(50);

  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAdmissions();
    setCurrentPage(1);
  }, [periodType, fromDate, toDate, selectedMonth]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedWard]);

  const fetchAdmissions = async () => {
    setLoading(true);
    try {
      let startStr = fromDate;
      let endStr = toDate;
      
      if (periodType === 'Daily') {
        endStr = fromDate;
      } else if (periodType === 'Monthly') {
        const year = parseInt(selectedMonth.split('-')[0], 10);
        const month = parseInt(selectedMonth.split('-')[1], 10);
        const lastDay = new Date(year, month, 0).getDate();
        const pad = (n) => n.toString().padStart(2, '0');
        startStr = `${year}-${pad(month)}-01`;
        endStr = `${year}-${pad(month)}-${pad(lastDay)}`;
      }

      const res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-date-range?startDate=${startStr}&endDate=${endStr}`);
      if (!res.ok) throw new Error('Failed to fetch admissions');
      const data = await res.json();
      setAdmissions(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const parseAge = (ageStr) => {
    if (ageStr === null || ageStr === undefined) return 0;
    const str = String(ageStr).toLowerCase();
    const num = parseInt(str, 10);
    if (str.includes('m') || str.includes('d')) {
      return 0; // infant
    }
    return isNaN(num) ? 0 : num;
  };

  const isChild = (ageStr) => {
    return parseAge(ageStr) <= 12;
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

  const getFilteredData = () => {
    return admissions.filter(p => {
      if (selectedWard !== 'All Wards') {
        let w = p.wardName || p.ward || p.admissionWard || 'Other';
        w = w.replace('Male Ward 1', 'Male Ward-1').replace('Male Ward 2', 'Male Ward-2').replace('Female Ward 1', 'Female Ward-1').replace('Female Ward 2', 'Female Ward-2');
        return w === selectedWard;
      }
      return true;
    });
  };

  const filteredData = getFilteredData();

  let totalMale = 0, totalFemale = 0, totalMaleChild = 0, totalFemaleChild = 0;
  
  const wardAbstractMap = {};
  standardWards.forEach(w => wardAbstractMap[w] = { Male: 0, Female: 0, MaleChild: 0, FemaleChild: 0, Total: 0 });

  filteredData.forEach(p => {
    const isCh = isChild(p.age);
    const g = String(p.gender || '').toLowerCase();
    let cat = '';
    
    if (g.startsWith('m')) {
      if (isCh) { totalMaleChild++; cat = 'MaleChild'; }
      else { totalMale++; cat = 'Male'; }
    } else if (g.startsWith('f')) {
      if (isCh) { totalFemaleChild++; cat = 'FemaleChild'; }
      else { totalFemale++; cat = 'Female'; }
    }

    let w = p.wardName || p.ward || p.admissionWard || 'Other';
    w = w.replace('Male Ward 1', 'Male Ward-1').replace('Male Ward 2', 'Male Ward-2').replace('Female Ward 1', 'Female Ward-1').replace('Female Ward 2', 'Female Ward-2');
    if (!wardAbstractMap[w]) {
      wardAbstractMap[w] = { Male: 0, Female: 0, MaleChild: 0, FemaleChild: 0, Total: 0 };
    }
    if (cat) {
      wardAbstractMap[w][cat]++;
      wardAbstractMap[w].Total++;
    }
  });

  const grandTotal = totalMale + totalFemale + totalMaleChild + totalFemaleChild;

  const wardAbstractArray = Object.keys(wardAbstractMap).map(w => ({
    wardName: w,
    ...wardAbstractMap[w]
  })).filter(w => standardWards.includes(w.wardName) || w.Total > 0);

  const exportPDF = () => {
    const doc = new jsPDF('p', 'pt', 'a4');
    
    const addHeader = (pageNumber, totalPages) => {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("GOVERNMENT HOSPITAL, VIRUDHACHALAM", doc.internal.pageSize.getWidth()/2, 40, { align: 'center' });
      doc.setFontSize(12);
      doc.text("PATIENT ADMISSION REPORT", doc.internal.pageSize.getWidth()/2, 60, { align: 'center' });
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("Cuddalore District", doc.internal.pageSize.getWidth()/2, 75, { align: 'center' });
      
      const periodStr = periodType === 'Daily' ? `Daily (${fromDate})` : 
                        periodType === 'Monthly' ? `Monthly (${new Date(fromDate).toLocaleString('default', { month: 'long', year: 'numeric' })})` :
                        `From: ${fromDate} To: ${toDate}`;
      
      doc.text(`Period: ${periodType}    ${periodStr}`, 40, 100);
      doc.text(`Ward: ${selectedWard}`, doc.internal.pageSize.getWidth() - 40, 100, { align: 'right' });
      doc.line(40, 110, doc.internal.pageSize.getWidth() - 40, 110);
    };

    const addFooter = (doc, pageNumber) => {
      const pageHeight = doc.internal.pageSize.getHeight();
      const pageWidth = doc.internal.pageSize.getWidth();
      doc.setFontSize(10);
      doc.line(40, pageHeight - 80, pageWidth - 40, pageHeight - 80);
      doc.text("Prepared By: ______________________", 40, pageHeight - 60);
      doc.text("Verified By: ______________________", pageWidth - 40, pageHeight - 60, { align: 'right' });
      
      doc.setFont("helvetica", "bold");
      doc.text("Chief Civil Surgeon & Medical Officer", 40, pageHeight - 40);
      doc.setFont("helvetica", "normal");
      doc.text("Government Hospital, Virudhachalam", 40, pageHeight - 25);
      
      const today = new Date().toLocaleDateString('en-GB');
      doc.text(`Printed On: ${today}    Page: ${pageNumber}`, pageWidth - 40, pageHeight - 25, { align: 'right' });
    };

    addHeader(1, 1);
    
    doc.setFont("helvetica", "bold");
    doc.text("ADMISSION ABSTRACT", 40, 135);
    doc.autoTable({
      startY: 145,
      head: [['Male', 'Female', 'Male Child', 'Female Child', 'Total Admissions']],
      body: [[totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]],
      theme: 'grid',
      headStyles: { fillColor: [60, 60, 60] }
    });

    doc.setFont("helvetica", "bold");
    doc.text("WARD-WISE ADMISSION ABSTRACT", 40, doc.lastAutoTable.finalY + 30);
    
    const wardBody = wardAbstractArray.map((w, i) => [
      i + 1, w.wardName, w.Male, w.Female, w.MaleChild, w.FemaleChild, w.Total
    ]);
    wardBody.push(['', 'Grand Total', totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]);

    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 40,
      head: [['Sl.No', 'Ward Name', 'Male', 'Female', 'Male Child', 'Female Child', 'Total']],
      body: wardBody,
      theme: 'grid',
      headStyles: { fillColor: [60, 60, 60] },
      didParseCell: function (data) {
        if (data.row.index === wardBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });
    addFooter(doc, 1);

    doc.addPage();
    let currentPage = 2;
    addHeader(currentPage, 0);
    doc.setFont("helvetica", "bold");
    doc.text("PATIENT ADMISSION DETAILS", 40, 135);

    const detailsBody = filteredData.map((p, i) => [
      i + 1,
      p.admissionDate || '',
      formatTime12Hour(p.admissionTime || ''),
      p.patientId || '',
      p.patientName || '',
      `${p.age || ''} / ${p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}`,
      p.wardName || p.ward || p.admissionWard || '',
      p.caseType || p.admissionType || 'General'
    ]);

    doc.autoTable({
      startY: 145,
      head: [['Sl.No', 'Admission Date', 'Time', 'IP No.', 'Patient Name', 'Age/Sex', 'Ward Name', 'Admission Type']],
      body: detailsBody,
      theme: 'grid',
      headStyles: { fillColor: [60, 60, 60] },
      margin: { bottom: 90 },
      didDrawPage: function (data) {
        
      }
    });
    
    const pageCount = doc.internal.getNumberOfPages();
    for(let i = 2; i <= pageCount; i++) {
      doc.setPage(i);
      if (i > 2) addHeader(i, pageCount); 
      addFooter(doc, i);
    }

    doc.save('Patient_Admission_Report.pdf');
  };

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    
    const wsAbstract = XLSX.utils.aoa_to_sheet([
      ['GOVERNMENT HOSPITAL, VIRUDHACHALAM'],
      ['PATIENT ADMISSION REPORT'],
      [`Period: ${periodType}`, `From: ${fromDate}`, `To: ${toDate}`, `Ward: ${selectedWard}`],
      [],
      ['ADMISSION ABSTRACT'],
      ['Male', 'Female', 'Male Child', 'Female Child', 'Total Admissions'],
      [totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal],
      [],
      ['WARD-WISE ADMISSION ABSTRACT'],
      ['Sl.No', 'Ward Name', 'Male', 'Female', 'Male Child', 'Female Child', 'Total'],
      ...wardAbstractArray.map((w, i) => [i + 1, w.wardName, w.Male, w.Female, w.MaleChild, w.FemaleChild, w.Total]),
      ['', 'Grand Total', totalMale, totalFemale, totalMaleChild, totalFemaleChild, grandTotal]
    ]);
    XLSX.utils.book_append_sheet(wb, wsAbstract, "Abstracts");

    const detailsData = [
      ['Sl.No', 'Admission Date', 'Admission Time', 'IP No.', 'Patient Name', 'Age / Sex', 'Ward Name', 'Admission Type'],
      ...filteredData.map((p, i) => [
        i + 1, p.admissionDate, formatTime12Hour(p.admissionTime), p.patientId, p.patientName, `${p.age}/${p.gender}`, p.wardName || p.ward || p.admissionWard, p.caseType || p.admissionType
      ])
    ];
    const wsDetails = XLSX.utils.aoa_to_sheet(detailsData);
    XLSX.utils.book_append_sheet(wb, wsDetails, "Admission Details");

    XLSX.writeFile(wb, 'Patient_Admission_Report.xlsx');
  };

  return (
    <div className="report-container" style={{ padding: '1rem', backgroundColor: '#fff', borderRadius: '8px', minHeight: '80vh', border: '1px solid #e1e8ed', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '2px solid #f0f0f0', paddingBottom: '1rem' }}>
        <h2 style={{ margin: 0, color: '#2c3e50', fontSize: '1.5rem' }}>Patient Admission Report</h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={exportPDF} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}>
            <FileText size={18} /> Export PDF
          </button>
          <button onClick={exportExcel} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: '#27ae60', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}>
            <FileSpreadsheet size={18} /> Export Excel
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '2rem', flexWrap: 'wrap', background: '#f8f9fa', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e9ecef' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Period</label>
          <select value={periodType} onChange={e => setPeriodType(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '150px' }}>
            <option value="Daily">Daily</option>
            <option value="Monthly">Monthly</option>
            <option value="Custom">Custom (From - To)</option>
          </select>
        </div>

        {periodType === 'Monthly' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Select Month</label>
            <input type="month" value={fromDate.substring(0, 7)} onChange={e => {
              setFromDate(`${e.target.value}-01`);
            }} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '150px' }} />
          </div>
        )}

        {(periodType === 'Daily' || periodType === 'Custom') && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>{periodType === 'Daily' ? 'Date' : 'From Date'}</label>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '150px' }} />
          </div>
        )}

        {periodType === 'Custom' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>To Date</label>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '150px' }} />
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontWeight: 'bold', fontSize: '0.85rem', color: '#495057' }}>Ward Filter</label>
          <select value={selectedWard} onChange={e => setSelectedWard(e.target.value)} style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ced4da', minWidth: '200px' }}>
            <option value="All Wards">All Wards</option>
            {standardWards.map(w => <option key={w} value={w}>{w}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6c757d' }}>Loading admission data...</div>
      ) : error ? (
        <div style={{ color: '#e74c3c', textAlign: 'center', padding: '2rem', background: '#fadbd8', borderRadius: '4px' }}>Error loading data: {error}</div>
      ) : (
        <div className="report-preview">
          <h3 style={{ borderBottom: '1px solid #e1e8ed', paddingBottom: '0.5rem', marginBottom: '1.5rem', color: '#34495e', fontSize: '1.25rem' }}>Report Preview</h3>
          
          <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem' }}>ADMISSION ABSTRACT</h4>
          <table style={{ width: '100%', marginBottom: '2.5rem', borderCollapse: 'collapse', border: '1px solid #dee2e6' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6' }}>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Male</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Female</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Male Child</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Female Child</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Total Admissions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalMale}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalFemale}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalMaleChild}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalFemaleChild}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', fontWeight: 'bold' }}>{grandTotal}</td>
              </tr>
            </tbody>
          </table>

          <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem' }}>WARD-WISE ADMISSION ABSTRACT</h4>
          <table style={{ width: '100%', marginBottom: '2.5rem', borderCollapse: 'collapse', border: '1px solid #dee2e6' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6' }}>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Sl.No</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Ward Name</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Male</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Female</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Male Child</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Female Child</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {wardAbstractArray.map((w, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #dee2e6' }}>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{i + 1}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.wardName}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.Male}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.Female}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.MaleChild}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{w.FemaleChild}</td>
                  <td style={{ padding: '0.75rem', border: '1px solid #dee2e6', fontWeight: 'bold' }}>{w.Total}</td>
                </tr>
              ))}
              <tr style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold', borderTop: '2px solid #dee2e6' }}>
                <td colSpan="2" style={{ padding: '0.75rem', border: '1px solid #dee2e6', textAlign: 'right' }}>Grand Total</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalMale}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalFemale}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalMaleChild}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{totalFemaleChild}</td>
                <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{grandTotal}</td>
              </tr>
            </tbody>
          </table>

          <h4 style={{ color: '#2c3e50', marginBottom: '0.75rem', fontSize: '1rem' }}>PATIENT ADMISSION DETAILS</h4>
          <div style={{ overflowX: 'auto', border: '1px solid #dee2e6', borderRadius: '4px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Date & Time</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>IP No.</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Patient Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Age/Sex</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Ward</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#495057', border: '1px solid #dee2e6' }}>Type</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length > 0 ? filteredData.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage).map((p, i) => {
                  const globalIndex = (currentPage - 1) * rowsPerPage + i;
                  return (
                    <tr key={globalIndex} style={{ borderBottom: '1px solid #dee2e6' }}>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{globalIndex + 1}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>
                        {p.admissionDate}<br/>
                        <small style={{color: '#6c757d'}}>{formatTime12Hour(formatTime12Hour(p.admissionTime))}</small>
                      </td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.patientId}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.patientName}</td>
                      <td style={{ padding: '0.75rem' }}>{p.age} / {p.gender ? String(p.gender).charAt(0).toUpperCase() : ''}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.wardName || p.ward || p.admissionWard}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #dee2e6' }}>{p.caseType || p.admissionType || 'General'}</td>
                    </tr>
                  )
                }) : (
                  <tr>
                    <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: '#6c757d', border: '1px solid #dee2e6' }}>
                      No admissions found for the selected criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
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
      )}
    </div>
  );
}
