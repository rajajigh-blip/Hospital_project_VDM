import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  Clock, 
  Search, 
  Download, 
  Printer, 
  RefreshCw, 
  FileText, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  CheckCircle2, 
  Users, 
  ArrowUpDown,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
  normalizeDateToYYYYMMDD, 
  getLocalTodayDateStr, 
  formatTime12Hour, 
  getDischargeEffectiveDate, 
  getDischargeEffectiveTime,
  compareDischargeAscending 
} from '../../utils/dailySerialHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export default function DisCurrentView({ onOpenPatientDetails, onClose, initialDischarges = [] }) {
  const [loading, setLoading] = useState(false);
  const [discharges, setDischarges] = useState(initialDischarges);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selected Year & Month (Defaults to current year and month)
  const todayStr = getLocalTodayDateStr(); // YYYY-MM-DD
  const [todayYear, todayMonth] = todayStr.split('-').map(Number);
  const [selectedYear, setSelectedYear] = useState(todayYear);
  const [selectedMonth, setSelectedMonth] = useState(todayMonth); // 1 to 12
  
  // Selected Day Filter (Defaults to today's day number so today 28-10-2026 is shown immediately!)
  const todayDayNum = Number(todayStr.split('-')[2]);
  const [selectedDayFilter, setSelectedDayFilter] = useState(todayDayNum);

  // Sorting state for the table (Default: Date desc, Serial No desc)
  const [sortConfig, setSortConfig] = useState({ key: 'dateSerial', direction: 'desc' });

  // Fetch discharge records
  const fetchDischarges = async () => {
    try {
      setLoading(true);
      // Fetch latest 5000 discharge entries to ensure we cover the month workload
      const res = await fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=5000&_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        const content = data.content || [];
        setDischarges(content);
        window.dispatchEvent(new CustomEvent('gh_discharge_updated'));
      }
    } catch (err) {
      console.error('Failed to fetch discharges in DisCurrentView:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDischarges();
    const handleSync = () => {
      fetchDischarges();
    };
    window.addEventListener('gh_discharge_updated', handleSync);
    return () => {
      window.removeEventListener('gh_discharge_updated', handleSync);
    };
  }, []);

  // Compute daily serial numbers for all discharges
  // Group by effective completion date -> sort ascending by completed time -> assign 1, 2, 3...
  const { recordsWithSerial, monthDayCounts, daysInMonth } = useMemo(() => {
    const totalDays = new Date(selectedYear, selectedMonth, 0).getDate();
    const dayCounts = {};
    for (let d = 1; d <= totalDays; d++) {
      dayCounts[d] = 0;
    }

    // Group all discharges by effective date
    const byDate = new Map();
    (discharges || []).forEach(d => {
      if (!d) return;
      let dateStr = getDischargeEffectiveDate(d);
      if (!dateStr) return;

      // Internet / Today Guard: Clamp any future date to today's real date
      if (dateStr > todayStr) {
        dateStr = todayStr;
      }

      if (!byDate.has(dateStr)) {
        byDate.set(dateStr, []);
      }
      byDate.get(dateStr).push(d);
    });

    const enrichedList = [];

    // For each date, sort chronologically ascending and assign serial numbers
    for (const [dateStr, list] of byDate.entries()) {
      const sortedAsc = [...list].sort(compareDischargeAscending);
      
      // Check if date belongs to selected month & year
      const [y, m, d] = dateStr.split('-').map(Number);
      if (y === selectedYear && m === selectedMonth) {
        dayCounts[d] = sortedAsc.length;
      }

      sortedAsc.forEach((rec, idx) => {
        const serialNo = idx + 1;
        enrichedList.push({
          ...rec,
          _effectiveDate: dateStr,
          _effectiveTime: getDischargeEffectiveTime(rec),
          _todaySerialNo: serialNo,
          _dayNumber: d,
          _monthNumber: m,
          _yearNumber: y
        });
      });
    }

    return {
      recordsWithSerial: enrichedList,
      monthDayCounts: dayCounts,
      daysInMonth: totalDays
    };
  }, [discharges, selectedYear, selectedMonth]);

  // Filter records for the selected month
  const currentMonthRecords = useMemo(() => {
    return recordsWithSerial.filter(r => r._yearNumber === selectedYear && r._monthNumber === selectedMonth);
  }, [recordsWithSerial, selectedYear, selectedMonth]);

  // Apply Day Filter and Search Filter
  const filteredRecords = useMemo(() => {
    let result = currentMonthRecords;

    if (selectedDayFilter !== null) {
      result = result.filter(r => r._dayNumber === selectedDayFilter);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      result = result.filter(r => {
        const name = String(r.patientName || r.patient?.patientName || '').toLowerCase();
        const dno = String(r.dischargeNumber || '').toLowerCase();
        const pid = String(r.customPatientId || r.patientId || '').toLowerCase();
        return name.includes(q) || dno.includes(q) || pid.includes(q);
      });
    }

    // Default Sort: Date Descending, then Today Serial No Descending (as in the screenshot!)
    return [...result].sort((a, b) => {
      if (sortConfig.key === 'dateSerial') {
        if (a._effectiveDate !== b._effectiveDate) {
          return sortConfig.direction === 'desc' 
            ? b._effectiveDate.localeCompare(a._effectiveDate)
            : a._effectiveDate.localeCompare(b._effectiveDate);
        }
        return sortConfig.direction === 'desc'
          ? b._todaySerialNo - a._todaySerialNo
          : a._todaySerialNo - b._todaySerialNo;
      }

      if (sortConfig.key === 'serialNo') {
        return sortConfig.direction === 'desc'
          ? b._todaySerialNo - a._todaySerialNo
          : a._todaySerialNo - b._todaySerialNo;
      }

      if (sortConfig.key === 'patientId') {
        const pidA = String(a.customPatientId || a.patient?.patientId || a.patientId || '');
        const pidB = String(b.customPatientId || b.patient?.patientId || b.patientId || '');
        const cmp = pidA.localeCompare(pidB, undefined, { numeric: true });
        return sortConfig.direction === 'desc' ? -cmp : cmp;
      }

      if (sortConfig.key === 'dischargeNo') {
        const strA = String(a.dischargeNumber || '');
        const strB = String(b.dischargeNumber || '');
        const cmp = strA.localeCompare(strB, undefined, { numeric: true });
        return sortConfig.direction === 'desc' ? -cmp : cmp;
      }

      if (sortConfig.key === 'name') {
        const nameA = String(a.patientName || '');
        const nameB = String(b.patientName || '');
        return sortConfig.direction === 'desc' 
          ? nameB.localeCompare(nameA)
          : nameA.localeCompare(nameB);
      }

      return 0;
    });
  }, [currentMonthRecords, selectedDayFilter, searchTerm, sortConfig]);

  // Format Date and Time for table display: "29-10-2026 (11:15 AM)"
  const formatDateTimeDisplay = (record) => {
    const dStr = record.documentCompletedDate || record.dischargeDate || record._effectiveDate;
    const tStr = record.documentCompletedTime || record.dischargeTime || record._effectiveTime;
    
    const norm = normalizeDateToYYYYMMDD(dStr);
    if (!norm) return '—';
    const [y, m, d] = norm.split('-');
    const dmy = `${d}-${m}-${y}`;
    const tFormatted = formatTime12Hour(tStr);
    return tFormatted ? `${dmy} (${tFormatted})` : dmy;
  };

  // Month navigation helpers
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    setSelectedDayFilter(null);
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDayFilter(null);
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const handleResetToCurrentMonth = () => {
    setSelectedDayFilter(null);
    setSelectedYear(todayYear);
    setSelectedMonth(todayMonth);
  };

  // Excel Export
  const handleExportExcel = () => {
    if (filteredRecords.length === 0) {
      alert('No records available to export.');
      return;
    }

    const headers = [
      'Today Serial No.',
      'Document Completed Date & Time',
      'IP Number',
      'Discharge No',
      'நோயாளி பெயர் (Patient Name)',
      'Age',
      'Gender',
      'Case Type',
      'Ward',
      'Discharge Type'
    ];

    const rows = filteredRecords.map(r => [
      r._todaySerialNo,
      formatDateTimeDisplay(r),
      r.customPatientId || r.patient?.patientId || r.patientId || '',
      r.dischargeNumber || 'N/A',
      r.patientName || r.patient?.patientName || '',
      r.age || '',
      r.gender || '',
      r.caseType || '',
      r.dischargeWard || r.wardName || '',
      r.dischargeType || ''
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Dis-Current');
    XLSX.writeFile(workbook, `Dis_Current_${monthNames[selectedMonth - 1]}_${selectedYear}.xlsx`);
  };

  // Print Register
  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
      
      {/* 1. Header Toolbar */}
      <div style={{ 
        padding: '1.25rem 1.5rem', 
        borderBottom: '1px solid #e2e8f0', 
        backgroundColor: '#f8fafc',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ 
            width: '42px', 
            height: '42px', 
            borderRadius: '10px', 
            backgroundColor: '#2563eb', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 2px 6px rgba(37,99,235,0.3)'
          }}>
            <Clock size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                Dis-Current
              </h2>
              <span style={{ 
                backgroundColor: '#dbeafe', 
                color: '#1d4ed8', 
                padding: '0.15rem 0.6rem', 
                borderRadius: '6px', 
                fontSize: '0.75rem', 
                fontWeight: 700 
              }}>
                Daily Serial Register
              </span>
            </div>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
              Document Completed Date &amp; Time அடிப்படையில் தானாக கணக்கிடப்படும் தொடர் வரிசை எண்
            </p>
          </div>
        </div>

        {/* Month Selector & Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            backgroundColor: '#ffffff', 
            border: '1px solid #cbd5e1', 
            borderRadius: '8px', 
            overflow: 'hidden',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
          }}>
            <button 
              type="button" 
              onClick={handlePrevMonth}
              title="Previous Month"
              style={{ border: 'none', background: 'transparent', padding: '0.45rem 0.75rem', cursor: 'pointer', color: '#475569' }}
            >
              <ChevronLeft size={18} />
            </button>
            <div style={{ padding: '0.45rem 0.85rem', fontWeight: 700, fontSize: '0.95rem', color: '#0f172a', borderLeft: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', minWidth: '150px', textAlign: 'center' }}>
              {monthNames[selectedMonth - 1]} {selectedYear}
            </div>
            <button 
              type="button" 
              onClick={handleNextMonth}
              title="Next Month"
              style={{ border: 'none', background: 'transparent', padding: '0.45rem 0.75rem', cursor: 'pointer', color: '#475569' }}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {(selectedYear !== todayYear || selectedMonth !== todayMonth) && (
            <button
              type="button"
              onClick={handleResetToCurrentMonth}
              style={{
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Current Month
            </button>
          )}

          <button
            type="button"
            onClick={fetchDischarges}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: '#f1f5f9',
              color: '#334155',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '0.45rem 0.85rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
            title="Refresh Records"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: '#16a34a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.45rem 0.95rem',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(22,163,74,0.25)'
            }}
          >
            <Download size={15} />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.45rem 0.95rem',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Printer size={15} />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary Bar (Current Month: 1- 2- 3- ... 28-3 29-2) */}
      <div style={{ 
        padding: '1.25rem 1.5rem', 
        backgroundColor: '#ffffff', 
        borderBottom: '2px solid #e2e8f0',
        userSelect: 'none'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#16a34a' }}>
              Current Month:
            </span>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
              (மொத்த பதிவுகள்: <strong style={{ color: '#16a34a', fontSize: '0.95rem' }}>{currentMonthRecords.length}</strong>)
            </span>
            <span style={{ 
              fontSize: '0.8rem', 
              color: '#15803d', 
              backgroundColor: '#dcfce7', 
              border: '1px solid #86efac',
              padding: '0.2rem 0.65rem', 
              borderRadius: '999px', 
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}>
              🟢 பச்சை நிற எண் = டிஸ்சார்ஜ் எண்ணிக்கை (Green = Discharge Count)
            </span>
          </div>

          {selectedDayFilter !== null && (
            <button
              type="button"
              onClick={() => setSelectedDayFilter(null)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#f0fdf4',
                color: '#16a34a',
                border: '1px solid #86efac',
                borderRadius: '6px',
                padding: '0.3rem 0.75rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <X size={14} /> Clear Day Filter (Show All Days)
            </button>
          )}
        </div>

        {/* Days Ribbon matching user's image exactly with GREEN font for all discharge counts */}
        <div style={{ 
          display: 'flex', 
          flexWrap: 'wrap', 
          gap: '0.45rem 0.65rem', 
          alignItems: 'center',
          lineHeight: '1.7'
        }}>
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
            const count = monthDayCounts[day] || 0;
            const isToday = (selectedYear === todayYear && selectedMonth === todayMonth && day === Number(todayStr.split('-')[2]));
            const isSelected = selectedDayFilter === day;

            // Green colors for all discharge counts as requested:
            // "Live report 1-Green,2-Green,3-Green(Green = discharge count), 1,2,3=Date, font clour need Green"
            let textColor = count > 0 ? '#15803d' : '#94a3b8';
            let bgColor = count > 0 ? '#ecfdf5' : '#f8fafc';
            let borderColor = count > 0 ? '#86efac' : '#e2e8f0';
            let fontWeight = count > 0 ? 800 : 500;

            if (isToday) {
              if (count > 0) {
                bgColor = '#dcfce7';
                borderColor = '#16a34a';
                textColor = '#15803d';
              }
            }

            if (isSelected) {
              bgColor = '#16a34a';
              textColor = '#ffffff';
              borderColor = '#15803d';
            }

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDayFilter(isSelected ? null : day)}
                title={`Day ${day}: ${count} Discharges. Click to filter.`}
                style={{
                  border: `1px solid ${borderColor}`,
                  backgroundColor: bgColor,
                  color: textColor,
                  fontWeight: fontWeight,
                  fontSize: '0.96rem',
                  padding: count > 0 ? '0.18rem 0.55rem' : '0.12rem 0.35rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontFamily: 'monospace, sans-serif',
                  boxShadow: isSelected ? '0 2px 4px rgba(22,163,74,0.3)' : (isToday && count > 0 ? '0 0 0 2px rgba(22,163,74,0.2)' : 'none')
                }}
              >
                {count > 0 ? (
                  <span>
                    <span style={{ color: isSelected ? '#ffffff' : '#1e293b', fontWeight: 700 }}>{day}-</span>
                    <span style={{ color: isSelected ? '#ffffff' : '#16a34a', fontWeight: 900 }}>{count}</span>
                  </span>
                ) : (
                  <span style={{ color: '#94a3b8', fontWeight: 500 }}>{day}-</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Search and Active Filter Indicator */}
      <div style={{ 
        padding: '0.85rem 1.5rem', 
        backgroundColor: '#f8fafc', 
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '260px', maxWidth: '420px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Discharge No or Patient Name..."
              style={{
                width: '100%',
                padding: '0.45rem 0.75rem 0.45rem 2.25rem',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '0.88rem',
                backgroundColor: '#ffffff',
                boxSizing: 'border-box'
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#64748b' }}>
          {selectedDayFilter !== null && (
            <span style={{ 
              backgroundColor: '#eff6ff', 
              color: '#1e40af', 
              padding: '0.2rem 0.6rem', 
              borderRadius: '6px', 
              fontWeight: 700,
              border: '1px solid #bfdbfe'
            }}>
              தேதி {selectedDayFilter}-{selectedMonth}-{selectedYear} பதிவுகள் மட்டும்
            </span>
          )}
          <span>காட்டப்படுவது: <strong style={{ color: '#0f172a' }}>{filteredRecords.length}</strong> பதிவுகள்</span>
        </div>
      </div>

      {/* 4. The Dedicated Dis-Current Table matching Image 1 */}
      <div style={{ overflowX: 'auto', width: '100%' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontFamily: 'inherit' }}>
          <thead>
            {/* Header matching Image 1: Black background, white bold text */}
            <tr style={{ backgroundColor: '#111827', color: '#ffffff', borderBottom: '2px solid #374151' }}>
              <th 
                style={{ 
                  padding: '1rem 1.25rem', 
                  fontSize: '0.98rem', 
                  fontWeight: 800, 
                  textAlign: 'center',
                  width: '180px',
                  letterSpacing: '0.02em',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
                onClick={() => setSortConfig({
                  key: 'serialNo',
                  direction: sortConfig.key === 'serialNo' && sortConfig.direction === 'desc' ? 'asc' : 'desc'
                })}
                title="Click to sort by Today Serial No."
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  Today Serial No.
                  <ArrowUpDown size={14} style={{ opacity: 0.7 }} />
                </div>
              </th>

              <th 
                style={{ 
                  padding: '1rem 1.25rem', 
                  fontSize: '0.98rem', 
                  fontWeight: 800, 
                  letterSpacing: '0.02em',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
                onClick={() => setSortConfig({
                  key: 'dateSerial',
                  direction: sortConfig.key === 'dateSerial' && sortConfig.direction === 'desc' ? 'asc' : 'desc'
                })}
                title="Click to sort by Document Completed Date & Time"
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  Document Completed Date &amp; Time
                  <ArrowUpDown size={14} style={{ opacity: 0.7 }} />
                </div>
              </th>

              <th 
                style={{ 
                  padding: '1rem 1.25rem', 
                  fontSize: '0.98rem', 
                  fontWeight: 800, 
                  letterSpacing: '0.02em',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
                onClick={() => setSortConfig({
                  key: 'patientId',
                  direction: sortConfig.key === 'patientId' && sortConfig.direction === 'desc' ? 'asc' : 'desc'
                })}
                title="Click to sort by IP Number (Patient ID)"
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  IP Number
                  <ArrowUpDown size={14} style={{ opacity: 0.7 }} />
                </div>
              </th>

              <th 
                style={{ 
                  padding: '1rem 1.25rem', 
                  fontSize: '0.98rem', 
                  fontWeight: 800, 
                  letterSpacing: '0.02em',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
                onClick={() => setSortConfig({
                  key: 'dischargeNo',
                  direction: sortConfig.key === 'dischargeNo' && sortConfig.direction === 'desc' ? 'asc' : 'desc'
                })}
                title="Click to sort by Discharge No"
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  Discharge No
                  <ArrowUpDown size={14} style={{ opacity: 0.7 }} />
                </div>
              </th>

              <th 
                style={{ 
                  padding: '1rem 1.25rem', 
                  fontSize: '0.98rem', 
                  fontWeight: 800, 
                  letterSpacing: '0.02em',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
                onClick={() => setSortConfig({
                  key: 'name',
                  direction: sortConfig.key === 'name' && sortConfig.direction === 'desc' ? 'asc' : 'desc'
                })}
                title="Click to sort by Patient Name"
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  நோயாளி பெயர்
                  <ArrowUpDown size={14} style={{ opacity: 0.7 }} />
                </div>
              </th>

              {onOpenPatientDetails && (
                <th style={{ padding: '1rem 1.25rem', fontSize: '0.92rem', fontWeight: 700, textAlign: 'center', width: '130px' }}>
                  Action
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={onOpenPatientDetails ? 6 : 5} style={{ textAlign: 'center', padding: '3.5rem', color: '#64748b' }}>
                  <RefreshCw size={28} className="animate-spin" style={{ margin: '0 auto 0.75rem', display: 'block', color: '#2563eb' }} />
                  <div style={{ fontWeight: 600, fontSize: '1rem' }}>பதிவுகள் ஏற்றப்படுகின்றன... (Loading records...)</div>
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={onOpenPatientDetails ? 6 : 5} style={{ textAlign: 'center', padding: '3.5rem', color: '#64748b' }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    பதிவுகள் ஏதும் இல்லை (No discharge records found)
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>
                    {selectedDayFilter !== null 
                      ? `தேர்ந்தெடுக்கப்பட்ட நாள் ${selectedDayFilter}-${selectedMonth}-${selectedYear}-ல் எந்த டிஸ்சார்ஜ் பதிவும் இல்லை.` 
                      : `இந்த மாதத்தில் (${monthNames[selectedMonth - 1]} ${selectedYear}) எந்த டிஸ்சார்ஜ் பதிவும் இல்லை.`}
                  </p>
                </td>
              </tr>
            ) : (
              filteredRecords.map((record, index) => {
                const isEven = index % 2 === 0;
                const rowBg = isEven ? '#1e293b' : '#0f172a'; // Deep slate dark rows matching Image 1
                const textWhite = '#f8fafc';

                return (
                  <tr 
                    key={record.id || `${record.dischargeNumber}_${index}`}
                    style={{ 
                      backgroundColor: rowBg, 
                      color: textWhite,
                      borderBottom: '1px solid #334155',
                      transition: 'background-color 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#334155'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = rowBg; }}
                  >
                    {/* 1. Today Serial No. (Large bold centered) */}
                    <td style={{ 
                      padding: '1.1rem 1.25rem', 
                      fontSize: '1.25rem', 
                      fontWeight: 900, 
                      textAlign: 'center',
                      color: '#ffffff'
                    }}>
                      {record._todaySerialNo}
                    </td>

                    {/* 2. Document Completed Date & Time */}
                    <td style={{ 
                      padding: '1.1rem 1.25rem', 
                      fontSize: '1.02rem', 
                      fontWeight: 700,
                      color: '#ffffff'
                    }}>
                      {formatDateTimeDisplay(record)}
                    </td>

                    {/* 3. IP Number (Patient ID) */}
                    <td style={{ 
                      padding: '1.1rem 1.25rem', 
                      fontSize: '1.05rem', 
                      fontWeight: 800,
                      color: '#38bdf8' // Vibrant sky blue
                    }}>
                      {record.customPatientId || record.patient?.patientId || record.patientId || '—'}
                    </td>

                    {/* 4. Discharge No */}
                    <td style={{ 
                      padding: '1.1rem 1.25rem', 
                      fontSize: '1.02rem', 
                      fontWeight: 600,
                      color: '#93c5fd' // Soft light blue for contrast
                    }}>
                      {record.dischargeNumber || 'N/A'}
                    </td>

                    {/* 5. நோயாளி பெயர் */}
                    <td style={{ 
                      padding: '1.1rem 1.25rem', 
                      fontSize: '1.08rem', 
                      fontWeight: 700,
                      color: '#ffffff'
                    }}>
                      {record.patientName || record.patient?.patientName || 'N/A'}
                    </td>

                    {/* Optional Action Details */}
                    {onOpenPatientDetails && (
                      <td style={{ padding: '0.85rem 1.25rem', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => onOpenPatientDetails(record.patient || record)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.4rem 0.75rem',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(37,99,235,0.4)'
                          }}
                        >
                          📄 Full Details
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 5. Footer info */}
      <div style={{ 
        padding: '0.85rem 1.5rem', 
        backgroundColor: '#f8fafc', 
        borderTop: '1px solid #e2e8f0', 
        display: 'flex', 
        flexWrap: 'wrap', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        fontSize: '0.82rem',
        color: '#64748b'
      }}>
        <div>
          ℹ️ <strong>குறிப்பு:</strong> ஒவ்வொரு தேதியிலும் டிஸ்சார்ஜ் ஆவணம் முடிக்கப்பட்ட நேரத்தின் அடிப்படையில் 
          (09:00 AM, 10:00 AM, 11:00 AM...) தொடர் வரிசை எண் (1, 2, 3...) தானாக ஒதுக்கப்படுகிறது.
        </div>
        <div>
          மாதம்: <strong>{monthNames[selectedMonth - 1]} {selectedYear}</strong> | மொத்தம்: <strong>{filteredRecords.length}</strong>
        </div>
      </div>

    </div>
  );
}
