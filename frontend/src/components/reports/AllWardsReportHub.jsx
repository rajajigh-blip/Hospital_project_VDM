import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  EXCEL_REPORT_23_WARDS,
  WARD_MASTER_14_DETAILS,
  mapToCanonicalWard,
  deduplicateActiveAndTemporaryPatients,
  isPatientActive,
  isTrueActivePatient
} from '../../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Map any patient record to one of the 23 Excel Ward codes (M1..SNCU)
export function mapPatientToExcel23WardCode(p) {
  if (!p) return 'M1';
  const rawWard = String(p.wardName || p.ward || p.admissionWard || p.dischargeWard || '').trim();
  const upper = rawWard.toUpperCase();
  const isFemale = String(p.gender || p.sex || '').trim().toUpperCase().startsWith('F');

  if (upper.startsWith('500-F') || upper === '500 FEMALE' || (upper.includes('500') && upper.includes('FEMALE'))) return '500-F';
  if (upper.startsWith('500-M') || upper === '500 MALE' || (upper.includes('500') && upper.includes('MALE'))) return '500-M';
  if (upper.includes('500')) return isFemale ? '500-F' : '500-M';

  const canonical = mapToCanonicalWard(rawWard, p.gender || p.sex);
  const found = EXCEL_REPORT_23_WARDS.find(
    w => w.code.toUpperCase() === canonical.toUpperCase() || w.canonical.toUpperCase() === canonical.toUpperCase()
  );
  if (found) return found.code;

  if (canonical === 'Ortho 1') return isFemale ? 'AE-F' : 'AE-M';
  return isFemale ? 'F1' : 'M1';
}

export default function AllWardsReportHub({ initialMode = 'IP_REPORT', activePatientsProp = [] }) {
  const [reportMode, setReportMode] = useState(initialMode); // 'IP_REPORT' | 'DIET_REPORT' | 'BED_OCCUPIED'
  const [dataSourceMode, setDataSourceMode] = useState('ACTIVE_PATIENTS'); // 'ACTIVE_PATIENTS' | 'ALL_ADMISSIONS'
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(() => {
    return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
  });
  const [loading, setLoading] = useState(false);
  const [activeList, setActiveList] = useState([]);
  const [masterList, setMasterList] = useState([]);

  useEffect(() => {
    setReportMode(initialMode);
  }, [initialMode]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const [resActive, resDisch, resMaster] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000&_t=${Date.now()}`).catch(() => null),
        fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=5000&_t=${Date.now()}`).catch(() => null),
        fetch(`${API_BASE_URL}/api/patients/master-admissions?startDate=${fromDate}&endDate=${toDate}`).catch(() => null)
      ]);

      const dischSet = new Set();
      if (resDisch && resDisch.ok) {
        const dJson = await resDisch.json().catch(() => ({}));
        const dArr = dJson.content || (Array.isArray(dJson) ? dJson : []);
        dArr.forEach(d => {
          const pid = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').trim();
          if (pid) {
            dischSet.add(pid);
            if (pid.includes('-')) dischSet.add(pid.substring(pid.lastIndexOf('-') + 1).trim());
          }
        });
      }

      if (resActive && resActive.ok) {
        const aJson = await resActive.json().catch(() => ({}));
        const rawActive = aJson.content || (Array.isArray(aJson) ? aJson : []);
        const { uniqueActivePatients } = deduplicateActiveAndTemporaryPatients(
          rawActive,
          (p) => isPatientActive(p, dischSet),
          (p) => isTrueActivePatient(p)
        );
        setActiveList(uniqueActivePatients);
      } else if (Array.isArray(activePatientsProp) && activePatientsProp.length > 0) {
        setActiveList(activePatientsProp);
      }

      if (resMaster && resMaster.ok) {
        const mJson = await resMaster.json().catch(() => []);
        setMasterList(Array.isArray(mJson) ? mJson : (mJson.content || []));
      }
    } catch (e) {
      console.error('Error loading report data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [fromDate, toDate]);

  const effectiveRecords = useMemo(() => {
    if (reportMode === 'BED_OCCUPIED' || dataSourceMode === 'ACTIVE_PATIENTS') {
      return activeList;
    }
    return masterList.length > 0 ? masterList : activeList;
  }, [reportMode, dataSourceMode, activeList, masterList]);

  // Helper to format YYYY-MM-DD -> DD-MM-YYYY
  const formatDateDisplay = (dStr) => {
    if (!dStr) return '—';
    const clean = String(dStr).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return clean;
  };

  // ============================================================================
  // 1. IP REPORT (ADMISSION REPORT - ALL 23 WARD NAMES BY DATE)
  // ============================================================================
  const ipDateRows = useMemo(() => {
    const mapByDate = new Map();

    // If viewing Active Patients Snapshot, also include a top "Active Patients (Current)" summary row or group by admissionDate
    for (const p of effectiveRecords) {
      const rawDate = p.admissionDate ? String(p.admissionDate).split('T')[0] : 'Unknown';
      if (dataSourceMode === 'ALL_ADMISSIONS' && rawDate !== 'Unknown') {
        if (fromDate && rawDate < fromDate) continue;
        if (toDate && rawDate > toDate) continue;
      }
      if (!mapByDate.has(rawDate)) {
        const initCounts = {};
        EXCEL_REPORT_23_WARDS.forEach(w => { initCounts[w.code] = 0; });
        mapByDate.set(rawDate, initCounts);
      }
      const wCode = mapPatientToExcel23WardCode(p);
      const rowObj = mapByDate.get(rawDate);
      if (rowObj[wCode] !== undefined) {
        rowObj[wCode] += 1;
      }
    }

    const sortedDates = Array.from(mapByDate.keys()).sort((a, b) => b.localeCompare(a));
    return sortedDates.map(dateKey => {
      const counts = mapByDate.get(dateKey);
      const total = EXCEL_REPORT_23_WARDS.reduce((s, w) => s + (counts[w.code] || 0), 0);
      return { dateKey, displayDate: formatDateDisplay(dateKey), counts, total };
    });
  }, [effectiveRecords, dataSourceMode, fromDate, toDate]);

  const ipColumnTotals = useMemo(() => {
    const totals = {};
    EXCEL_REPORT_23_WARDS.forEach(w => { totals[w.code] = 0; });
    let grandTotal = 0;
    ipDateRows.forEach(r => {
      EXCEL_REPORT_23_WARDS.forEach(w => {
        totals[w.code] += r.counts[w.code] || 0;
      });
      grandTotal += r.total;
    });
    return { totals, grandTotal };
  }, [ipDateRows]);

  // Download IP Report Excel with exact Columns A..Y and =SUM(B3:X3) formula!
  const handleDownloadIpReportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Row 1: Ward Codes (A: DATE, B: M1 .. X: SNCU, Y: TOTAL)
    const row1Codes = ['DATE', ...EXCEL_REPORT_23_WARDS.map(w => w.code), 'TOTAL'];
    // Row 2: Full Ward Names (A: Admission Date, B: Male Ward-1 .. X: Special Newborn Care Unit, Y: Total Admissions)
    const row2Names = ['Admission Date', ...EXCEL_REPORT_23_WARDS.map(w => w.fullName), 'Total Admissions'];

    const aoa = [row1Codes, row2Names];

    ipDateRows.forEach((r) => {
      const rowValues = [
        r.displayDate,
        ...EXCEL_REPORT_23_WARDS.map(w => r.counts[w.code] || 0),
        r.total
      ];
      aoa.push(rowValues);
    });

    // Grand Total Row
    const totalRowIndex = aoa.length + 1;
    aoa.push([
      'GRAND TOTAL',
      ...EXCEL_REPORT_23_WARDS.map(w => ipColumnTotals.totals[w.code] || 0),
      ipColumnTotals.grandTotal
    ]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Inject Excel Formula =SUM(B{row}:X{row}) into Column Y (index 24) for each data row (starting at Excel row 3)
    for (let i = 0; i < ipDateRows.length; i++) {
      const excelRowNum = i + 3; // Row 1 = Codes, Row 2 = Full Names, Row 3+ = Data
      const cellRef = XLSX.utils.encode_cell({ r: excelRowNum - 1, c: 24 }); // Col Y = 24
      ws[cellRef] = {
        t: 'n',
        f: `SUM(B${excelRowNum}:X${excelRowNum})`,
        v: ipDateRows[i].total
      };
    }

    // Inject Column Sum Formulas in Grand Total Row
    if (ipDateRows.length > 0) {
      const lastDataExcelRow = ipDateRows.length + 2;
      for (let c = 1; c <= 24; c++) {
        const colLetter = XLSX.utils.encode_col(c);
        const cellRef = XLSX.utils.encode_cell({ r: totalRowIndex - 1, c });
        const val = c === 24 ? ipColumnTotals.grandTotal : (ipColumnTotals.totals[EXCEL_REPORT_23_WARDS[c - 1].code] || 0);
        ws[cellRef] = {
          t: 'n',
          f: `SUM(${colLetter}3:${colLetter}${lastDataExcelRow})`,
          v: val
        };
      }
    }

    ws['!cols'] = [{ wch: 15 }, ...EXCEL_REPORT_23_WARDS.map(() => ({ wch: 11 })), { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Admission Report All Wards');
    XLSX.writeFile(wb, `Admission_Report_All_23_Wards_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // ============================================================================
  // 2. DIET REPORT (ALL 23 WARDS - DIET & EGG FORMAT + FORMULAS)
  // ============================================================================
  const isBabyName = (name) => {
    const n = String(name || '').toLowerCase();
    return n.includes('b/o') || n.includes('baby of');
  };

  const dietWardSummary = useMemo(() => {
    const map = {};
    EXCEL_REPORT_23_WARDS.forEach(w => {
      map[w.code] = {
        ...w,
        totalPatients: 0,
        dietCount: 0,
        selfFoodCount: 0,
        eggCount: 0
      };
    });

    for (const p of activeList) {
      const wCode = mapPatientToExcel23WardCode(p);
      const entry = map[wCode];
      if (!entry) continue;
      entry.totalPatients += 1;

      // HD-M and HD-F: Neither DIET nor EGG is counted
      if (!entry.dietEligible) {
        entry.selfFoodCount += 1;
        continue;
      }

      const isSelf =
        isBabyName(p.patientName) ||
        p.selfFood === true ||
        p.selfFood === 'true' ||
        p.selfFood === 'Yes' ||
        p.dietRequired === false ||
        p.dietRequired === 'false' ||
        p.dietRequired === 'No';

      if (isSelf) {
        entry.selfFoodCount += 1;
      } else {
        entry.dietCount += 1;
        // EGG is counted ONLY for CH-M, CH-F, LW, PS
        if (entry.eggEligible && p.eggRequired !== false && p.eggRequired !== 'false' && p.eggRequired !== 'No') {
          entry.eggCount += 1;
        }
      }
    }

    const rows = EXCEL_REPORT_23_WARDS.map(w => map[w.code]);
    const totalActive = rows.reduce((s, r) => s + r.totalPatients, 0);
    const totalDiet = rows.reduce((s, r) => s + (r.dietEligible ? r.dietCount : 0), 0);
    const totalSelf = rows.reduce((s, r) => s + r.selfFoodCount, 0);
    const totalEgg = rows.reduce((s, r) => s + (r.eggEligible ? r.eggCount : 0), 0);

    return { rows, totalActive, totalDiet, totalSelf, totalEgg };
  }, [activeList]);

  // Download Diet Report Excel (Both Sheet 1: Exact A..Z Matrix & Sheet 2: Separate DIET & EGG Columns with Formulas)
  const handleDownloadDietReportExcel = () => {
    const wb = XLSX.utils.book_new();
    const todayDisplay = formatDateDisplay(new Date().toISOString().split('T')[0]);

    // --------------------------------------------------------------------------
    // SHEET 1: Exact Column A to Z Matrix Format (Row 1: Code, Row 2: Full Name, Row 3: Type, Row 4: DIET Row, Row 5: EGG Row)
    // --------------------------------------------------------------------------
    const s1Row1 = ['Date', ...EXCEL_REPORT_23_WARDS.map(w => w.code), 'TOTAL DIET', 'TOTAL EGG'];
    const s1Row2 = ['Ward Name', ...EXCEL_REPORT_23_WARDS.map(w => w.fullName), 'மொத்தம் (DIET)', 'மொத்தம் (EGG)'];
    const s1Row3 = [
      'Category',
      ...EXCEL_REPORT_23_WARDS.map(w => {
        if (!w.dietEligible) return '— (No Diet/Egg)';
        if (w.eggEligible) return 'DIET + EGG';
        return 'DIET';
      }),
      'DIET TOTAL',
      'EGG TOTAL (CH-M, CH-F, LW, PS)'
    ];

    const s1DietRow = [
      `${todayDisplay} (DIET)`,
      ...dietWardSummary.rows.map(r => (r.dietEligible ? r.dietCount : 0)),
      dietWardSummary.totalDiet,
      0
    ];

    const s1EggRow = [
      `${todayDisplay} (EGG)`,
      ...dietWardSummary.rows.map(r => (r.eggEligible ? r.eggCount : 0)),
      0,
      dietWardSummary.totalEgg
    ];

    const ws1 = XLSX.utils.aoa_to_sheet([s1Row1, s1Row2, s1Row3, s1DietRow, s1EggRow]);

    // Formula in Y4 (TOTAL DIET = SUM(B4:M4,P4:X4) excluding N4=HD-M and O4=HD-F)
    ws1['Y4'] = {
      t: 'n',
      f: 'SUM(B4:M4,P4:X4)',
      v: dietWardSummary.totalDiet
    };
    // Formula in Z5 (TOTAL EGG = SUM(F5:I5) for CH-M, CH-F, LW, PS)
    ws1['Z5'] = {
      t: 'n',
      f: 'SUM(F5:I5)',
      v: dietWardSummary.totalEgg
    };
    ws1['!cols'] = [{ wch: 20 }, ...EXCEL_REPORT_23_WARDS.map(() => ({ wch: 12 })), { wch: 16 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'Diet Report A-Z Matrix');

    // --------------------------------------------------------------------------
    // SHEET 2: Ward-wise Table (Excel Column A..Z Reference + DIET & EGG Columns)
    // --------------------------------------------------------------------------
    const s2Header = ['Excel Column', 'Ward Code', 'Ward Name', 'Active Patients', 'DIET', 'EGG', 'Self Food / Remarks'];
    const s2Rows = [
      ['A', 'Date', todayDisplay, '—', '—', '—', 'Active Patients Reference Date'],
      ...dietWardSummary.rows.map(r => [
        r.col,
        r.code,
        r.fullName,
        r.totalPatients,
        r.dietEligible ? r.dietCount : '—',
        r.eggEligible ? r.eggCount : '—',
        !r.dietEligible ? 'HD Unit (No DIET / No EGG)' : (r.selfFoodCount > 0 ? `Self Food: ${r.selfFoodCount}` : '—')
      ]),
      ['Y', 'TOTAL DIET', 'மொத்தம் (All Eligible Wards)', dietWardSummary.totalActive, dietWardSummary.totalDiet, '—', 'Formula: =SUM(E3:E25)'],
      ['Z', 'TOTAL EGG', 'மொத்தம் (CH-M, CH-F, LW, PS)', '—', '—', dietWardSummary.totalEgg, 'Formula: =SUM(F7:F10)']
    ];
    const ws2 = XLSX.utils.aoa_to_sheet([s2Header, ...s2Rows]);
    // Set SUM formulas on Sheet 2 total rows (Rows 26 and 27 in 1-based Excel indexing)
    ws2['E26'] = { t: 'n', f: 'SUM(E3:E25)', v: dietWardSummary.totalDiet };
    ws2['F27'] = { t: 'n', f: 'SUM(F7:F10)', v: dietWardSummary.totalEgg };
    ws2['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'Ward Wise Diet & Egg');

    XLSX.writeFile(wb, `Diet_Report_All_23_Wards_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // ============================================================================
  // 3. BED OCCUPIED REPORT (ACTIVE PATIENTS TABLE - ALL WARDS)
  // ============================================================================
  const bedOccupiedSummary = useMemo(() => {
    const map = {};
    WARD_MASTER_14_DETAILS.forEach(w => {
      map[w.code] = {
        ...w,
        male: 0,
        female: 0,
        maleChild: 0,
        femaleChild: 0,
        total: 0
      };
    });

    for (const p of activeList) {
      const code = mapToCanonicalWard(p.wardName || p.ward || p.admissionWard, p.gender || p.sex);
      if (!map[code]) continue;
      const ageNum = parseInt(p.age, 10) || 0;
      const isChild = p.isNewborn || ageNum <= 12;
      const isFem = String(p.gender || p.sex || '').trim().toUpperCase().startsWith('F');
      if (isChild) {
        if (isFem) map[code].femaleChild += 1;
        else map[code].maleChild += 1;
      } else {
        if (isFem) map[code].female += 1;
        else map[code].male += 1;
      }
      map[code].total += 1;
    }

    const rows = WARD_MASTER_14_DETAILS.map(w => map[w.code]);
    const grandTotal = rows.reduce((s, r) => s + r.total, 0);
    const totalMale = rows.reduce((s, r) => s + r.male, 0);
    const totalFemale = rows.reduce((s, r) => s + r.female, 0);
    const totalMChild = rows.reduce((s, r) => s + r.maleChild, 0);
    const totalFChild = rows.reduce((s, r) => s + r.femaleChild, 0);
    return { rows, grandTotal, totalMale, totalFemale, totalMChild, totalFChild };
  }, [activeList]);

  const handleDownloadBedOccupiedExcel = () => {
    const wb = XLSX.utils.book_new();
    const header = ['Sl.No', 'Ward Code', 'Full Ward Name', 'Male', 'Female', 'Male Child', 'Female Child', 'Occupied Beds'];
    const dataRows = bedOccupiedSummary.rows.map((r, i) => [
      i + 1,
      r.code,
      r.fullName,
      r.male,
      r.female,
      r.maleChild,
      r.femaleChild,
      r.total
    ]);
    const totalRow = [
      '',
      'TOTAL',
      'Grand Total Occupied Beds',
      bedOccupiedSummary.totalMale,
      bedOccupiedSummary.totalFemale,
      bedOccupiedSummary.totalMChild,
      bedOccupiedSummary.totalFChild,
      bedOccupiedSummary.grandTotal
    ];
    const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows, totalRow]);
    const lastRow = dataRows.length + 1;
    const totExcelRow = lastRow + 1;
    ['D', 'E', 'F', 'G', 'H'].forEach((colLetter) => {
      ws[`${colLetter}${totExcelRow}`] = {
        t: 'n',
        f: `SUM(${colLetter}2:${colLetter}${lastRow})`
      };
    });
    ws['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Bed Occupied Report');
    XLSX.writeFile(wb, `Bed_Occupied_Report_All_Wards_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div style={{ background: '#ffffff', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', border: '1px solid #cbd5e1' }}>
      {/* Top Mode Switcher Bar matching Sidebar Buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem', paddingBottom: '0.85rem', borderBottom: '2px solid #e2e8f0' }}>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setReportMode('IP_REPORT')}
            style={{
              padding: '0.5rem 1.15rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.92rem',
              cursor: 'pointer',
              border: '2px solid #dc2626',
              backgroundColor: reportMode === 'IP_REPORT' ? '#dc2626' : '#ffffff',
              color: reportMode === 'IP_REPORT' ? '#ffffff' : '#dc2626'
            }}
          >
            📊 IP Report (All 23 Wards)
          </button>
          <button
            type="button"
            onClick={() => setReportMode('DIET_REPORT')}
            style={{
              padding: '0.5rem 1.15rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.92rem',
              cursor: 'pointer',
              border: '2px solid #16a34a',
              backgroundColor: reportMode === 'DIET_REPORT' ? '#16a34a' : '#ffffff',
              color: reportMode === 'DIET_REPORT' ? '#ffffff' : '#15803d'
            }}
          >
            🍲 Diet Report (DIET & EGG - 23 Wards)
          </button>
          <button
            type="button"
            onClick={() => setReportMode('BED_OCCUPIED')}
            style={{
              padding: '0.5rem 1.15rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.92rem',
              cursor: 'pointer',
              border: '2px solid #dc2626',
              backgroundColor: reportMode === 'BED_OCCUPIED' ? '#dc2626' : '#ffffff',
              color: reportMode === 'BED_OCCUPIED' ? '#ffffff' : '#dc2626'
            }}
          >
            🛏️ Bed Occupied ({bedOccupiedSummary.grandTotal} Active Patients)
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {reportMode === 'IP_REPORT' && (
            <>
              <select
                value={dataSourceMode}
                onChange={(e) => setDataSourceMode(e.target.value)}
                style={{ padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1.5px solid #94a3b8', fontWeight: 700, fontSize: '0.85rem' }}
              >
                <option value="ACTIVE_PATIENTS">Active Patients Table ({activeList.length})</option>
                <option value="ALL_ADMISSIONS">Date Range Admissions</option>
              </select>
              {dataSourceMode === 'ALL_ADMISSIONS' && (
                <>
                  <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                  <span style={{ fontWeight: 700 }}>to</span>
                  <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={{ padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                </>
              )}
              <button
                type="button"
                onClick={handleDownloadIpReportExcel}
                style={{ padding: '0.5rem 1rem', borderRadius: '8px', backgroundColor: '#15803d', color: '#ffffff', border: 'none', fontWeight: 800, cursor: 'pointer' }}
              >
                📥 Download Excel (A–Y with =SUM(B3:X3))
              </button>
            </>
          )}

          {reportMode === 'DIET_REPORT' && (
            <button
              type="button"
              onClick={handleDownloadDietReportExcel}
              style={{ padding: '0.5rem 1rem', borderRadius: '8px', backgroundColor: '#15803d', color: '#ffffff', border: 'none', fontWeight: 800, cursor: 'pointer' }}
            >
              📥 Download Diet & Egg Excel (A–Z with Formulas)
            </button>
          )}

          {reportMode === 'BED_OCCUPIED' && (
            <button
              type="button"
              onClick={handleDownloadBedOccupiedExcel}
              style={{ padding: '0.5rem 1rem', borderRadius: '8px', backgroundColor: '#15803d', color: '#ffffff', border: 'none', fontWeight: 800, cursor: 'pointer' }}
            >
              📥 Download Bed Occupied Excel
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: IP REPORT (ALL 23 WARD NAMES MATRIX) */}
      {reportMode === 'IP_REPORT' && (
        <div>
          <div style={{ marginBottom: '0.75rem', padding: '0.65rem 1rem', backgroundColor: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, color: '#1e3a8a', fontSize: '0.95rem' }}>
              Admission Report – All Ward Names (Excel Columns A to Y | Formula: <code>=SUM(B3:X3)</code>)
            </span>
            <span style={{ fontWeight: 800, color: '#1d4ed8', fontSize: '0.95rem' }}>
              Total Admissions: {ipColumnTotals.grandTotal}
            </span>
          </div>
          <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'center' }}>
              <thead>
                <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
                  <th style={{ padding: '6px 8px', border: '1px solid #3b82f6' }}>Col A</th>
                  {EXCEL_REPORT_23_WARDS.map(w => (
                    <th key={w.col} style={{ padding: '6px 4px', border: '1px solid #3b82f6' }}>Col {w.col}</th>
                  ))}
                  <th style={{ padding: '6px 8px', border: '1px solid #3b82f6', backgroundColor: '#dc2626' }}>Col Y</th>
                </tr>
                <tr style={{ backgroundColor: '#0f172a', color: '#f8fafc' }}>
                  <th style={{ padding: '6px 8px', border: '1px solid #334155', whiteSpace: 'nowrap' }}>DATE</th>
                  {EXCEL_REPORT_23_WARDS.map(w => (
                    <th key={w.code} title={w.fullName} style={{ padding: '6px 4px', border: '1px solid #334155', whiteSpace: 'nowrap' }}>
                      <div>{w.code}</div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 500, color: '#cbd5e1' }}>{w.fullName}</div>
                    </th>
                  ))}
                  <th style={{ padding: '6px 8px', border: '1px solid #334155', backgroundColor: '#991b1b', whiteSpace: 'nowrap' }}>
                    <div>TOTAL</div>
                    <div style={{ fontSize: '0.68rem', color: '#fecaca' }}>=SUM(B:X)</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ipDateRows.map((r, idx) => (
                  <tr key={r.dateKey} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 700, whiteSpace: 'nowrap' }}>{r.displayDate}</td>
                    {EXCEL_REPORT_23_WARDS.map(w => (
                      <td key={w.code} style={{ padding: '6px 4px', border: '1px solid #cbd5e1', fontWeight: r.counts[w.code] > 0 ? 800 : 400, color: r.counts[w.code] > 0 ? '#1e40af' : '#94a3b8' }}>
                        {r.counts[w.code] || 0}
                      </td>
                    ))}
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 900, backgroundColor: '#fef2f2', color: '#dc2626' }}>
                      {r.total}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#eff6ff', fontWeight: 900, borderTop: '2px solid #1e3a8a' }}>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', color: '#1e3a8a' }}>TOTAL</td>
                  {EXCEL_REPORT_23_WARDS.map(w => (
                    <td key={w.code} style={{ padding: '8px 4px', border: '1px solid #cbd5e1', color: '#1e3a8a' }}>
                      {ipColumnTotals.totals[w.code] || 0}
                    </td>
                  ))}
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '0.95rem' }}>
                    {ipColumnTotals.grandTotal}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: DIET REPORT (ALL 23 WARDS - DIET & EGG) */}
      {reportMode === 'DIET_REPORT' && (
        <div>
          <div style={{ marginBottom: '0.75rem', padding: '0.65rem 1rem', backgroundColor: '#f0fdf4', borderRadius: '8px', border: '1px solid #86efac', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontWeight: 800, color: '#065f46', fontSize: '0.95rem' }}>
              Diet Report – All 23 Wards (Active Patients Table Reference | EGG Only for CH-M, CH-F, LW, PS | HD-M & HD-F Excluded)
            </span>
            <div style={{ display: 'flex', gap: '1.25rem', fontWeight: 900, fontSize: '0.95rem' }}>
              <span style={{ color: '#1d4ed8' }}>TOTAL DIET: {dietWardSummary.totalDiet}</span>
              <span style={{ color: '#b45309' }}>TOTAL EGG: {dietWardSummary.totalEgg}</span>
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#065f46', color: '#ffffff' }}>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'center', width: '90px' }}>Excel Column</th>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'left', width: '110px' }}>Ward Code</th>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'left' }}>Full Ward Name</th>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'center', width: '130px' }}>Active Patients</th>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'center', width: '130px', backgroundColor: '#1e40af' }}>DIET Count</th>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'center', width: '130px', backgroundColor: '#b45309' }}>EGG Count</th>
                  <th style={{ padding: '8px', border: '1px solid #047857', textAlign: 'left' }}>Rule / Status</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700 }}>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>A</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>Date</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{formatDateDisplay(new Date().toISOString().split('T')[0])}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>—</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>—</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>—</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', color: '#64748b' }}>Report Date</td>
                </tr>
                {dietWardSummary.rows.map((r, idx) => (
                  <tr key={r.code} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 800, color: '#334155' }}>{r.col}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 800, color: '#0f172a' }}>{r.code}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 600, color: '#1e293b' }}>{r.fullName}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 700 }}>{r.totalPatients}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 800, color: r.dietEligible ? '#1d4ed8' : '#94a3b8', backgroundColor: r.dietEligible ? '#eff6ff' : '#f1f5f9' }}>
                      {r.dietEligible ? r.dietCount : '—'}
                    </td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 800, color: r.eggEligible ? '#b45309' : '#94a3b8', backgroundColor: r.eggEligible ? '#fffbeb' : '#f1f5f9' }}>
                      {r.eggEligible ? r.eggCount : '—'}
                    </td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', color: !r.dietEligible ? '#dc2626' : (r.eggEligible ? '#047857' : '#475569'), fontWeight: 600 }}>
                      {!r.dietEligible ? 'No DIET / No EGG (HD Unit)' : (r.eggEligible ? 'DIET + EGG Eligible' : 'DIET Only')}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#eff6ff', fontWeight: 900, borderTop: '2px solid #1e3a8a' }}>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Y</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', color: '#1e3a8a' }}>TOTAL DIET</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', color: '#1e3a8a' }}>மொத்தம் (All Eligible DIET Wards)</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{dietWardSummary.totalActive}</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', backgroundColor: '#1d4ed8', color: '#ffffff', fontSize: '1rem' }}>
                    {dietWardSummary.totalDiet}
                  </td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>—</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', color: '#1e3a8a' }}>Excel Formula: <code>=SUM(B4:M4,P4:X4)</code></td>
                </tr>
                <tr style={{ backgroundColor: '#fffbeb', fontWeight: 900 }}>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>Z</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', color: '#b45309' }}>TOTAL EGG</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', color: '#b45309' }}>மொத்தம் (CH-M, CH-F, LW, PS Only)</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>—</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>—</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', backgroundColor: '#d97706', color: '#ffffff', fontSize: '1rem' }}>
                    {dietWardSummary.totalEgg}
                  </td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', color: '#b45309' }}>Excel Formula: <code>=SUM(F5:I5)</code></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: BED OCCUPIED REPORT (ACTIVE PATIENTS TABLE - ALL WARDS) */}
      {reportMode === 'BED_OCCUPIED' && (
        <div>
          <div style={{ marginBottom: '0.75rem', padding: '0.65rem 1rem', backgroundColor: '#f5f3ff', borderRadius: '8px', border: '1px solid #ddd6fe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, color: '#4c1d95', fontSize: '0.95rem' }}>
              Bed Occupied Report – All Wards (Strictly from Active Patients Table)
            </span>
            <span style={{ fontWeight: 900, color: '#6d28d9', fontSize: '0.95rem' }}>
              Occupied Beds: {bedOccupiedSummary.grandTotal} / 368 ({((bedOccupiedSummary.grandTotal / 368) * 100).toFixed(2)}%)
            </span>
          </div>
          <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#1e1b4b', color: '#ffffff' }}>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'center', width: '60px' }}>Sl.No</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'left', width: '120px' }}>Ward Code</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'left' }}>Full Ward Name</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'center', width: '100px' }}>Male</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'center', width: '100px' }}>Female</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'center', width: '110px' }}>Male Child</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'center', width: '110px' }}>Female Child</th>
                  <th style={{ padding: '8px', border: '1px solid #312e81', textAlign: 'center', width: '140px', backgroundColor: '#4f46e5' }}>Occupied Beds</th>
                </tr>
              </thead>
              <tbody>
                {bedOccupiedSummary.rows.map((r, idx) => (
                  <tr key={r.code} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 800, color: '#1e1b4b' }}>{r.code}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 600 }}>{r.fullName}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{r.male}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{r.female}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{r.maleChild}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{r.femaleChild}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 900, color: r.total > 0 ? '#4338ca' : '#94a3b8', backgroundColor: r.total > 0 ? '#eef2ff' : 'transparent' }}>
                      {r.total}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#eef2ff', fontWeight: 900, borderTop: '2px solid #312e81' }}>
                  <td colSpan="3" style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'right', color: '#1e1b4b' }}>GRAND TOTAL OCCUPIED BEDS:</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{bedOccupiedSummary.totalMale}</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{bedOccupiedSummary.totalFemale}</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{bedOccupiedSummary.totalMChild}</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>{bedOccupiedSummary.totalFChild}</td>
                  <td style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center', backgroundColor: '#4f46e5', color: '#ffffff', fontSize: '1rem' }}>
                    {bedOccupiedSummary.grandTotal}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
