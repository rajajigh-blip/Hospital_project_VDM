import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bed,
  Users,
  Calendar,
  Clock,
  RefreshCw,
  LogOut,
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  Building2,
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  UserCheck,
  Utensils
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import './PatientSummaryDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export const STANDARD_WARDS = [
  { id: 'MW1', name: 'Male Ward-1', beds: 40 },
  { id: 'MW2', name: 'Male Ward-2', beds: 40 },
  { id: 'FW1', name: 'Female Ward-1', beds: 40 },
  { id: 'FW2', name: 'Female Ward-2', beds: 40 },
  { id: 'CW',  name: 'Children Ward', beds: 30 },
  { id: 'LW',  name: 'Labour Ward', beds: 25 },
  { id: 'EW',  name: 'Eye Ward', beds: 20 },
  { id: 'CMW', name: 'CMCHIS Male Ward', beds: 30 },
  { id: 'CFW', name: 'CMCHIS Female Ward', beds: 30 },
  { id: 'DIA', name: 'Dialysis Patient admitted in AE Ward', beds: 15 },
  { id: 'PSW', name: 'PS Ward', beds: 20 },
  { id: 'SNCU',name: 'SNCU', beds: 20 }
];

export default function PatientSummaryDashboard() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('WARD_SUMMARY'); // 'WARD_SUMMARY' | 'ACTIVE_PATIENTS' | 'TODAY_ADMISSIONS' | 'TODAY_DISCHARGES'
  
  // Data states
  const [activePatients, setActivePatients] = useState([]);
  const [todayAdmissions, setTodayAdmissions] = useState([]);
  const [todayDischarges, setTodayDischarges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWardFilter, setSelectedWardFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 20;

  // Session check
  useEffect(() => {
    const rawUser = localStorage.getItem('patientSummaryUser');
    if (rawUser) {
      try {
        setCurrentUser(JSON.parse(rawUser));
      } catch (e) {}
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('patientSummaryToken');
    localStorage.removeItem('patientSummaryUser');
    navigate('/departments', { replace: true });
  };

  // Fetch hospital data
  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch active patients
      const resActive = await fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000`).catch(() => null);
      if (resActive && resActive.ok) {
        const json = await resActive.json();
        const list = json.content || json || [];
        setActivePatients(Array.isArray(list) ? list : []);
      }

      // 2. Fetch stats for today's counts
      const resStats = await fetch(`${API_BASE_URL}/api/patients/stats`).catch(() => null);
      if (resStats && resStats.ok) {
        const stats = await resStats.json();
        // Today admissions list if returned
        if (Array.isArray(stats.todayAdmissionsList)) {
          setTodayAdmissions(stats.todayAdmissionsList);
        }
      }

      // 3. Fetch discharges
      const resDischarge = await fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=500`).catch(() => null);
      if (resDischarge && resDischarge.ok) {
        const json = await resDischarge.json();
        const list = json.content || json || [];
        setTodayDischarges(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      console.error('Error fetching patient summary data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Compute ward-wise breakdown
  const wardBreakdown = useMemo(() => {
    return STANDARD_WARDS.map(w => {
      const wardPatients = activePatients.filter(p => {
        const pWard = String(p.wardName || p.ward || '').toLowerCase().trim();
        const targetWard = w.name.toLowerCase().trim();
        return pWard === targetWard || pWard.includes(targetWard) || targetWard.includes(pWard);
      });

      const todayAdm = todayAdmissions.filter(p => {
        const pWard = String(p.wardName || p.ward || '').toLowerCase().trim();
        const targetWard = w.name.toLowerCase().trim();
        return pWard === targetWard || pWard.includes(targetWard) || targetWard.includes(pWard);
      });

      const todayDis = todayDischarges.filter(p => {
        const pWard = String(p.wardName || p.ward || '').toLowerCase().trim();
        const targetWard = w.name.toLowerCase().trim();
        return pWard === targetWard || pWard.includes(targetWard) || targetWard.includes(pWard);
      });

      const occupied = wardPatients.length;
      const rate = w.beds > 0 ? Math.round((occupied / w.beds) * 100) : 0;

      return {
        ...w,
        occupied,
        todayAdmissions: todayAdm.length,
        todayDischarges: todayDis.length,
        occupancyRate: rate
      };
    });
  }, [activePatients, todayAdmissions, todayDischarges]);

  // Aggregate stats
  const totalOccupied = activePatients.length;
  const totalBeds = STANDARD_WARDS.reduce((acc, curr) => acc + curr.beds, 0);
  const totalDietEligible = activePatients.filter(p => p.dietRequired || p.isDietEligible).length;
  const overallOccupancyRate = totalBeds > 0 ? Math.round((totalOccupied / totalBeds) * 100) : 0;

  // Filtered active patients for table
  const filteredActivePatients = useMemo(() => {
    return activePatients.filter(p => {
      const q = searchQuery.toLowerCase().trim();
      const ip = String(p.patientId || p.customPatientId || '').toLowerCase();
      const name = String(p.patientName || p.name || '').toLowerCase();
      const ward = String(p.wardName || p.ward || '').toLowerCase();

      const matchesSearch = !q || ip.includes(q) || name.includes(q) || ward.includes(q);
      const matchesWard = selectedWardFilter === 'ALL' || ward.includes(selectedWardFilter.toLowerCase());

      return matchesSearch && matchesWard;
    });
  }, [activePatients, searchQuery, selectedWardFilter]);

  const totalPages = Math.ceil(filteredActivePatients.length / rowsPerPage) || 1;
  const paginatedPatients = filteredActivePatients.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  // Export to Excel
  const handleExportExcel = () => {
    if (activeTab === 'WARD_SUMMARY') {
      const data = wardBreakdown.map((w, idx) => ({
        'Sl No': idx + 1,
        'Ward Name': w.name,
        'Sanctioned Beds': w.beds,
        'Occupied Beds (Inpatients)': w.occupied,
        'Today Admissions': w.todayAdmissions,
        'Today Discharges': w.todayDischarges,
        'Occupancy Rate (%)': `${w.occupancyRate}%`
      }));
      data.push({
        'Sl No': 'TOTAL',
        'Ward Name': 'GRAND TOTAL',
        'Sanctioned Beds': totalBeds,
        'Occupied Beds (Inpatients)': totalOccupied,
        'Today Admissions': todayAdmissions.length,
        'Today Discharges': todayDischarges.length,
        'Occupancy Rate (%)': `${overallOccupancyRate}%`
      });
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Ward Summary');
      XLSX.writeFile(wb, `Hospital_Ward_Summary_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const data = filteredActivePatients.map((p, idx) => ({
        'Sl No': idx + 1,
        'IP Number': p.patientId || p.customPatientId || '—',
        'Patient Name': p.patientName || p.name || '—',
        'Age / Gender': `${p.age || '—'} / ${p.gender || '—'}`,
        'Ward Name': p.wardName || p.ward || '—',
        'Admission Date': p.admissionDate || '—',
        'Diet Eligible': (p.dietRequired || p.isDietEligible) ? 'YES' : 'NO'
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Active Patients');
      XLSX.writeFile(wb, `Active_Patients_Summary_${new Date().toISOString().split('T')[0]}.xlsx`);
    }
  };

  // Export to PDF
  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const todayStr = new Date().toLocaleDateString('en-GB');

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 14, { align: 'center' });

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`PATIENT SUMMARY REPORT • ${todayStr}`, 105, 20, { align: 'center' });

    if (activeTab === 'WARD_SUMMARY') {
      const body = wardBreakdown.map((w, idx) => [
        idx + 1,
        w.name,
        w.beds,
        w.occupied,
        w.todayAdmissions,
        w.todayDischarges,
        `${w.occupancyRate}%`
      ]);
      body.push([
        '',
        'GRAND TOTAL',
        totalBeds,
        totalOccupied,
        todayAdmissions.length,
        todayDischarges.length,
        `${overallOccupancyRate}%`
      ]);

      autoTable(doc, {
        startY: 26,
        head: [['#', 'Ward Name', 'Beds', 'Occupied', 'Adm', 'Dis', 'Occupancy %']],
        body: body,
        theme: 'striped',
        styles: { fontSize: 8.5, cellPadding: 2.2 },
        headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold' }
      });
      doc.save(`Ward_Summary_${new Date().toISOString().split('T')[0]}.pdf`);
    } else {
      const body = filteredActivePatients.slice(0, 150).map((p, idx) => [
        idx + 1,
        p.patientId || p.customPatientId || '—',
        p.patientName || p.name || '—',
        `${p.age || '—'} / ${p.gender || '—'}`,
        p.wardName || p.ward || '—',
        p.admissionDate ? String(p.admissionDate).split('T')[0] : '—'
      ]);

      autoTable(doc, {
        startY: 26,
        head: [['#', 'IP Number', 'Patient Name', 'Age/Sex', 'Ward', 'Admission Date']],
        body: body,
        theme: 'striped',
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold' }
      });
      doc.save(`Active_Patients_${new Date().toISOString().split('T')[0]}.pdf`);
    }
  };

  return (
    <div className="ps-container">
      {/* Top Navbar */}
      <header className="ps-header">
        <div className="ps-header-left">
          <div className="ps-logo-icon">
            <Activity size={26} color="#ffffff" />
          </div>
          <div>
            <h1 className="ps-title">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h1>
            <p className="ps-subtitle">Patient Summary & Ward Occupancy Portal</p>
          </div>
        </div>

        <div className="ps-header-right">
          <button 
            className="ps-btn-refresh" 
            onClick={fetchData} 
            disabled={loading}
            title="Refresh Data"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
            <span>Refresh</span>
          </button>

          <button 
            className="ps-btn-logout" 
            onClick={handleLogout}
            title="Exit Portal"
          >
            <LogOut size={16} />
            <span>Exit Portal</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="ps-main">
        {/* Metric Cards Row */}
        <section className="ps-metrics-grid">
          {/* 1. Active Inpatients */}
          <div className="ps-card ps-card--blue" onClick={() => setActiveTab('ACTIVE_PATIENTS')}>
            <div className="ps-card-icon">
              <Bed size={28} />
            </div>
            <div className="ps-card-info">
              <span className="ps-card-label">Total Inpatients (Active)</span>
              <strong className="ps-card-val">{totalOccupied}</strong>
              <small className="ps-card-desc">{overallOccupancyRate}% Bed Occupancy</small>
            </div>
          </div>

          {/* 2. Today's Admissions */}
          <div className="ps-card ps-card--green" onClick={() => setActiveTab('TODAY_ADMISSIONS')}>
            <div className="ps-card-icon">
              <UserCheck size={28} />
            </div>
            <div className="ps-card-info">
              <span className="ps-card-label">Today's Admissions</span>
              <strong className="ps-card-val">{todayAdmissions.length}</strong>
              <small className="ps-card-desc">Newly Admitted Today</small>
            </div>
          </div>

          {/* 3. Today's Discharges */}
          <div className="ps-card ps-card--orange" onClick={() => setActiveTab('TODAY_DISCHARGES')}>
            <div className="ps-card-icon">
              <CheckCircle2 size={28} />
            </div>
            <div className="ps-card-info">
              <span className="ps-card-label">Today's Discharges</span>
              <strong className="ps-card-val">{todayDischarges.length}</strong>
              <small className="ps-card-desc">Discharged Patients</small>
            </div>
          </div>

          {/* 4. Diet Count */}
          <div className="ps-card ps-card--purple">
            <div className="ps-card-icon">
              <Utensils size={28} />
            </div>
            <div className="ps-card-info">
              <span className="ps-card-label">Diet Eligible Patients</span>
              <strong className="ps-card-val">{totalDietEligible}</strong>
              <small className="ps-card-desc">Active Diet List</small>
            </div>
          </div>
        </section>

        {/* Tab Controls & Export Bar */}
        <div className="ps-toolbar">
          <div className="ps-tabs">
            <button
              className={`ps-tab-btn ${activeTab === 'WARD_SUMMARY' ? 'active' : ''}`}
              onClick={() => { setActiveTab('WARD_SUMMARY'); setCurrentPage(1); }}
            >
              <Building2 size={16} />
              <span>Ward-wise Summary</span>
            </button>

            <button
              className={`ps-tab-btn ${activeTab === 'ACTIVE_PATIENTS' ? 'active' : ''}`}
              onClick={() => { setActiveTab('ACTIVE_PATIENTS'); setCurrentPage(1); }}
            >
              <Users size={16} />
              <span>Active Patients ({activePatients.length})</span>
            </button>
          </div>

          <div className="ps-actions">
            <button className="ps-btn-export ps-btn-excel" onClick={handleExportExcel}>
              <FileSpreadsheet size={16} />
              <span>Excel Export</span>
            </button>
            <button className="ps-btn-export ps-btn-pdf" onClick={handleExportPdf}>
              <FileText size={16} />
              <span>PDF Report</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'WARD_SUMMARY' && (
          <section className="ps-table-wrapper">
            <table className="ps-table">
              <thead>
                <tr>
                  <th style={{ width: '60px', textAlign: 'center' }}>Sl.No</th>
                  <th>Ward Name</th>
                  <th style={{ textAlign: 'center' }}>Sanctioned Beds</th>
                  <th style={{ textAlign: 'center' }}>Occupied Beds (Inpatients)</th>
                  <th style={{ textAlign: 'center' }}>Today Admissions</th>
                  <th style={{ textAlign: 'center' }}>Today Discharges</th>
                  <th style={{ textAlign: 'center' }}>Occupancy %</th>
                </tr>
              </thead>
              <tbody>
                {wardBreakdown.map((w, idx) => (
                  <tr key={w.id}>
                    <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#64748b' }}>{idx + 1}</td>
                    <td style={{ fontWeight: '600', color: '#0f172a' }}>{w.name}</td>
                    <td style={{ textAlign: 'center' }}>{w.beds}</td>
                    <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#0284c7' }}>{w.occupied}</td>
                    <td style={{ textAlign: 'center', color: '#16a34a' }}>{w.todayAdmissions}</td>
                    <td style={{ textAlign: 'center', color: '#dc2626' }}>{w.todayDischarges}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`ps-occupancy-pill ${w.occupancyRate > 90 ? 'high' : w.occupancyRate > 50 ? 'med' : 'low'}`}>
                        {w.occupancyRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ps-tr-total">
                  <td colSpan={2} style={{ textAlign: 'center', fontWeight: 'bold' }}>GRAND TOTAL</td>
                  <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{totalBeds}</td>
                  <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#0284c7', fontSize: '1.05rem' }}>{totalOccupied}</td>
                  <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#16a34a' }}>{todayAdmissions.length}</td>
                  <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#dc2626' }}>{todayDischarges.length}</td>
                  <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{overallOccupancyRate}%</td>
                </tr>
              </tfoot>
            </table>
          </section>
        )}

        {activeTab === 'ACTIVE_PATIENTS' && (
          <section className="ps-table-wrapper">
            {/* Search & Filter row */}
            <div className="ps-filter-bar">
              <div className="ps-search-box">
                <Search size={18} />
                <input
                  type="text"
                  placeholder="Search by IP Number, Patient Name, or Ward..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                />
              </div>

              <div className="ps-select-wrap">
                <select 
                  value={selectedWardFilter} 
                  onChange={(e) => { setSelectedWardFilter(e.target.value); setCurrentPage(1); }}
                >
                  <option value="ALL">All Wards ({activePatients.length})</option>
                  {STANDARD_WARDS.map(w => (
                    <option key={w.id} value={w.name}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <table className="ps-table">
              <thead>
                <tr>
                  <th style={{ width: '60px', textAlign: 'center' }}>Sl.No</th>
                  <th>IP Number</th>
                  <th>Patient Name</th>
                  <th style={{ textAlign: 'center' }}>Age / Sex</th>
                  <th>Ward Name</th>
                  <th>Admission Date</th>
                  <th style={{ textAlign: 'center' }}>Diet Status</th>
                </tr>
              </thead>
              <tbody>
                {paginatedPatients.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No active patients found matching your search.
                    </td>
                  </tr>
                ) : (
                  paginatedPatients.map((p, idx) => (
                    <tr key={p.id || idx}>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>
                        {(currentPage - 1) * rowsPerPage + idx + 1}
                      </td>
                      <td style={{ fontWeight: 'bold', color: '#0f172a' }}>
                        {p.patientId || p.customPatientId || '—'}
                      </td>
                      <td style={{ fontWeight: '600', color: '#1e293b' }}>
                        {p.patientName || p.name || '—'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {p.age || '—'} / {p.gender || '—'}
                      </td>
                      <td>
                        <span className="ps-ward-badge">
                          {p.wardName || p.ward || 'General Ward'}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.9rem', color: '#475569' }}>
                        {p.admissionDate ? String(p.admissionDate).replace('T', ' ').substring(0, 16) : '—'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`ps-diet-pill ${p.dietRequired || p.isDietEligible ? 'yes' : 'no'}`}>
                          {p.dietRequired || p.isDietEligible ? 'Diet Req' : 'Standard'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="ps-pagination">
                <button 
                  disabled={currentPage === 1} 
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                >
                  Previous
                </button>
                <span>Page {currentPage} of {totalPages} ({filteredActivePatients.length} total)</span>
                <button 
                  disabled={currentPage === totalPages} 
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                >
                  Next
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
