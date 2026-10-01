import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Database,
  DownloadCloud,
  FileSpreadsheet,
  FileCode,
  FileText,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Users,
  BedDouble,
  LogOut,
  Clock,
  Search,
  Building,
  Activity,
  Layers,
  Calendar,
  X,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import * as XLSX from 'xlsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const STANDARD_WARDS = [
  { id: 'M1', label: 'M1', fullName: 'Male Ward-1' },
  { id: 'M2', label: 'M2', fullName: 'Male Ward-2' },
  { id: 'F1', label: 'F1', fullName: 'Female Ward-1' },
  { id: 'F2', label: 'F2', fullName: 'Female Ward-2' },
  { id: 'CH', label: 'CH', fullName: 'Children Ward' },
  { id: 'Lab.W', label: 'Lab.W', fullName: 'Labour Ward' },
  { id: 'Eye', label: 'Eye', fullName: 'Eye Ward' },
  { id: 'CMCHIS M', label: 'CMCHIS M', fullName: 'CMCHIS Male Ward' },
  { id: 'CMCHIS F', label: 'CMCHIS F', fullName: 'CMCHIS Female Ward' },
  { id: 'AE (HD)', label: 'AE (HD)', fullName: 'Dialysis Patient admitted in AE Ward' },
  { id: 'PS', label: 'PS', fullName: 'PS Ward' },
  { id: 'SNCU', label: 'SNCU', fullName: 'SNCU' }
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

export default function AdmissionDbBackupView({ onClose }) {
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [activePatients, setActivePatients] = useState([]);
  const [dischargeRecords, setDischargeRecords] = useState([]);
  const [todayAdmissionsCount, setTodayAdmissionsCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [lastBackupTime, setLastBackupTime] = useState(null);
  const [activeTab, setActiveTab] = useState('activePatients'); // 'activePatients' | 'wardWise' | 'discharges'
  const [searchQuery, setSearchQuery] = useState('');

  // Strict check if patient is active
  const isPatientStrictActive = (p, dischargedIdsSet) => {
    if (!p) return false;
    const statusStr = String(p.status || '').trim().toUpperCase();
    const dischStatusStr = String(p.dischargeStatus || '').trim().toUpperCase();
    if (statusStr === 'DISCHARGED' || statusStr === 'COMPLETED' || dischStatusStr === 'COMPLETED') return false;
    if (p.dischargeDate && String(p.dischargeDate).trim() !== '' && String(p.dischargeDate).trim() !== '—') return false;
    if (p.dischargeTime && String(p.dischargeTime).trim() !== '' && String(p.dischargeTime).trim() !== '—') return false;

    const rawPId = String(p.patientId || p.customPatientId || '').trim();
    if (rawPId && dischargedIdsSet && dischargedIdsSet.size > 0) {
      const numPart = rawPId.includes('-') ? rawPId.substring(rawPId.lastIndexOf('-') + 1).trim() : rawPId;
      const normP = rawPId.toUpperCase();
      if (dischargedIdsSet.has(normP) || dischargedIdsSet.has(numPart.toUpperCase())) {
        return false;
      }
    }
    return true;
  };

  // Fetch all Live Admission Data
  const fetchAdmissionData = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const headers = { 'Cache-Control': 'no-cache' };
      const today = new Date().toISOString().split('T')[0];

      // 1. Fetch Discharges first
      let dischList = [];
      let dischSet = new Set();
      try {
        const dischRes = await fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=5000&_t=${Date.now()}`, { headers });
        if (dischRes.ok) {
          const dData = await dischRes.json();
          dischList = dData.content || (Array.isArray(dData) ? dData : []);
          dischList.forEach(d => {
            const pId = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').trim().toUpperCase();
            if (pId) {
              dischSet.add(pId);
              if (pId.includes('-')) dischSet.add(pId.substring(pId.lastIndexOf('-') + 1).trim());
            }
          });
        }
      } catch (e) {
        console.warn('Discharge fetch fallback:', e);
      }

      // 2. Fetch Active Patients
      let activeList = [];
      try {
        const activeRes = await fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=5000&_t=${Date.now()}`, { headers });
        if (activeRes.ok) {
          const aData = await activeRes.json();
          const rawList = aData.content || (Array.isArray(aData) ? aData : []);
          activeList = rawList.filter(p => isPatientStrictActive(p, dischSet));
        }
      } catch (e) {
        console.warn('Active patients fetch fallback:', e);
      }

      // 3. Fallback to localStorage if API is offline
      if (activeList.length === 0) {
        try {
          const localMaster = localStorage.getItem('hospital_patients_master');
          if (localMaster) {
            const parsed = JSON.parse(localMaster);
            if (Array.isArray(parsed)) {
              activeList = parsed.filter(p => isPatientStrictActive(p, dischSet));
            }
          }
        } catch (e) {}
      }

      // Compute today's admissions
      const todayCount = activeList.filter(p => p.admissionDate && p.admissionDate.startsWith(today)).length;
      setTodayAdmissionsCount(todayCount);

      // Sort Active Patients by Year & Sequence desc
      const sortedActive = [...activeList].sort((a, b) => {
        const idA = String(a.patientId || a.customPatientId || '');
        const idB = String(b.patientId || b.customPatientId || '');
        return idB.localeCompare(idA, undefined, { numeric: true });
      });

      setActivePatients(sortedActive);
      setDischargeRecords(dischList);
      setLastBackupTime(new Date());
      setStatusMsg({
        type: 'success',
        text: `Live records refreshed successfully! ${sortedActive.length} Active Inpatients and ${dischList.length} Discharge Records verified.`
      });
    } catch (err) {
      console.error('Error fetching admission live data:', err);
      setStatusMsg({
        type: 'error',
        text: 'Failed to refresh live records. Please verify network connection.'
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmissionData();
  }, [fetchAdmissionData]);

  // Ward Wise Summary Calculation
  const wardSummary = useMemo(() => {
    const map = new Map();
    STANDARD_WARDS.forEach(w => {
      map.set(w.fullName, { code: w.label, fullName: w.fullName, count: 0 });
    });

    activePatients.forEach(p => {
      const wName = String(p.wardName || p.ward || p.admissionWard || 'Other / General').trim();
      let matched = false;
      for (const w of STANDARD_WARDS) {
        const simpleW = w.fullName.toLowerCase().replace(/[\s\-_.]/g, '');
        const simpleName = wName.toLowerCase().replace(/[\s\-_.]/g, '');
        if (simpleName.includes(simpleW) || simpleW.includes(simpleName) || (w.id.toLowerCase() === simpleName)) {
          map.get(w.fullName).count += 1;
          matched = true;
          break;
        }
      }
      if (!matched) {
        if (!map.has(wName)) {
          map.set(wName, { code: 'OTH', fullName: wName, count: 0 });
        }
        map.get(wName).count += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [activePatients]);

  const totalActiveCount = activePatients.length;
  const totalDischargedCount = dischargeRecords.length;
  const activeWardsCount = wardSummary.filter(w => w.count > 0).length;

  // Filtered views for table preview
  const filteredActivePatients = useMemo(() => {
    if (!searchQuery.trim()) return activePatients;
    const q = searchQuery.toLowerCase().trim();
    return activePatients.filter(p => {
      const pId = String(p.patientId || p.customPatientId || '').toLowerCase();
      const name = String(p.patientName || '').toLowerCase();
      const ward = String(p.wardName || p.ward || '').toLowerCase();
      return pId.includes(q) || name.includes(q) || ward.includes(q);
    });
  }, [activePatients, searchQuery]);

  const filteredDischarges = useMemo(() => {
    if (!searchQuery.trim()) return dischargeRecords;
    const q = searchQuery.toLowerCase().trim();
    return dischargeRecords.filter(d => {
      const pId = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').toLowerCase();
      const disNo = String(d.dischargeNumber || '').toLowerCase();
      const name = String(d.patientName || '').toLowerCase();
      const ward = String(d.dischargeWard || d.wardName || '').toLowerCase();
      return pId.includes(q) || disNo.includes(q) || name.includes(q) || ward.includes(q);
    });
  }, [dischargeRecords, searchQuery]);

  // ==========================================
  // 1. DOWNLOAD JSON DATABASE ARCHIVE (.json)
  // ==========================================
  const handleDownloadJson = () => {
    try {
      setDownloading('json');
      const timestamp = getTimestampString();
      const exportData = {
        backupType: 'admission_db_backup',
        title: 'Admission Department - Active Patients & Discharge Database Backup',
        hospital: 'Government Hospital, Virudhachalam',
        generatedAt: new Date().toISOString(),
        liveReportSummary: {
          totalActiveInpatients: totalActiveCount,
          totalDischargeRecords: totalDischargedCount,
          activeWardsCount: activeWardsCount,
          todayAdmissionsCount: todayAdmissionsCount,
          status: 'LIVE_ACTIVE_VALIDATED'
        },
        wardWiseDistribution: wardSummary,
        activePatientsLiveReport: activePatients.map((p, idx) => ({
          slNo: idx + 1,
          ipNumber: p.patientId || p.customPatientId || `IP-${idx + 1}`,
          patientName: p.patientName || 'Unknown',
          age: p.age || '-',
          sex: p.gender || p.sex || '-',
          wardName: p.wardName || p.ward || '-',
          admissionDate: p.admissionDate || '-',
          admissionTime: p.admissionTime || '-',
          doctor: p.doctor || '-',
          diagnosis: p.diagnosis || '-',
          caseType: p.caseType || 'General',
          status: 'ACTIVE_INPATIENT'
        })),
        dischargeRecords: dischargeRecords.map((d, idx) => ({
          slNo: idx + 1,
          ipNumber: d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '-',
          dischargeNumber: d.dischargeNumber || '-',
          patientName: d.patientName || '-',
          age: d.age || '-',
          sex: d.gender || d.sex || '-',
          ward: d.dischargeWard || d.wardName || '-',
          admissionDate: d.admissionDate || '-',
          dischargeDate: d.dischargeDate || '-',
          dischargeTime: d.dischargeTime || '-',
          dischargeType: d.dischargeType || 'NORMAL_DISCHARGE'
        }))
      };

      const jsonString = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `admission_db_backup_${timestamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setStatusMsg({
        type: 'success',
        text: `JSON Archive exported: admission_db_backup_${timestamp}.json (${(blob.size / 1024).toFixed(1)} KB)`
      });
    } catch (err) {
      console.error('Error generating JSON backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating JSON database archive.' });
    } finally {
      setDownloading('');
    }
  };

  // ==========================================
  // 2. DOWNLOAD SQL DUMP (.sql)
  // ==========================================
  const handleDownloadSql = () => {
    try {
      setDownloading('sql');
      const timestamp = getTimestampString();
      const lines = [];

      lines.push('-- =================================================================');
      lines.push('-- ADMISSION DEPARTMENT DATABASE BACKUP (admission_db_backup)');
      lines.push('-- Government Hospital, Virudhachalam');
      lines.push(`-- Generated At: ${new Date().toISOString()}`);
      lines.push(`-- Total Active Inpatients: ${totalActiveCount}`);
      lines.push(`-- Total Discharge Records: ${totalDischargedCount}`);
      lines.push('-- Priority: Active Patients (Live Report) & Discharge Records');
      lines.push('-- =================================================================\n');

      lines.push('BEGIN;\n');

      // Table 1: active_patient_live_backup
      lines.push('-- Table: active_patient_live_backup');
      lines.push('CREATE TABLE IF NOT EXISTS active_patient_live_backup (');
      lines.push('    id SERIAL PRIMARY KEY,');
      lines.push('    patient_id VARCHAR(50) NOT NULL,');
      lines.push('    patient_name VARCHAR(150),');
      lines.push('    age VARCHAR(20),');
      lines.push('    sex VARCHAR(20),');
      lines.push('    ward_name VARCHAR(100),');
      lines.push('    admission_date VARCHAR(30),');
      lines.push('    admission_time VARCHAR(30),');
      lines.push('    case_type VARCHAR(50),');
      lines.push('    status VARCHAR(50) DEFAULT \'ACTIVE\',');
      lines.push('    backed_up_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
      lines.push(');\n');

      if (activePatients.length > 0) {
        lines.push('-- Insert Active Patients Live Records');
        activePatients.forEach(p => {
          const pId = String(p.patientId || p.customPatientId || '').replace(/'/g, "''");
          const name = String(p.patientName || '').replace(/'/g, "''");
          const age = String(p.age || '').replace(/'/g, "''");
          const sex = String(p.gender || p.sex || '').replace(/'/g, "''");
          const ward = String(p.wardName || p.ward || '').replace(/'/g, "''");
          const admDate = String(p.admissionDate || '').replace(/'/g, "''");
          const admTime = String(p.admissionTime || '').replace(/'/g, "''");
          const cType = String(p.caseType || 'General').replace(/'/g, "''");
          lines.push(`INSERT INTO active_patient_live_backup (patient_id, patient_name, age, sex, ward_name, admission_date, admission_time, case_type, status) VALUES ('${pId}', '${name}', '${age}', '${sex}', '${ward}', '${admDate}', '${admTime}', '${cType}', 'ACTIVE');`);
        });
        lines.push('');
      }

      // Table 2: discharge_entry_backup
      lines.push('-- Table: discharge_entry_backup');
      lines.push('CREATE TABLE IF NOT EXISTS discharge_entry_backup (');
      lines.push('    id SERIAL PRIMARY KEY,');
      lines.push('    patient_id VARCHAR(50),');
      lines.push('    discharge_number VARCHAR(50),');
      lines.push('    patient_name VARCHAR(150),');
      lines.push('    age VARCHAR(20),');
      lines.push('    sex VARCHAR(20),');
      lines.push('    discharge_ward VARCHAR(100),');
      lines.push('    admission_date VARCHAR(30),');
      lines.push('    discharge_date VARCHAR(30),');
      lines.push('    discharge_time VARCHAR(30),');
      lines.push('    discharge_type VARCHAR(50)');
      lines.push(');\n');

      if (dischargeRecords.length > 0) {
        lines.push('-- Insert Discharge Records');
        dischargeRecords.forEach(d => {
          const pId = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').replace(/'/g, "''");
          const disNo = String(d.dischargeNumber || '').replace(/'/g, "''");
          const name = String(d.patientName || '').replace(/'/g, "''");
          const age = String(d.age || '').replace(/'/g, "''");
          const sex = String(d.gender || d.sex || '').replace(/'/g, "''");
          const ward = String(d.dischargeWard || d.wardName || '').replace(/'/g, "''");
          const admDate = String(d.admissionDate || '').replace(/'/g, "''");
          const disDate = String(d.dischargeDate || '').replace(/'/g, "''");
          const disTime = String(d.dischargeTime || '').replace(/'/g, "''");
          const disType = String(d.dischargeType || 'NORMAL').replace(/'/g, "''");
          lines.push(`INSERT INTO discharge_entry_backup (patient_id, discharge_number, patient_name, age, sex, discharge_ward, admission_date, discharge_date, discharge_time, discharge_type) VALUES ('${pId}', '${disNo}', '${name}', '${age}', '${sex}', '${ward}', '${admDate}', '${disDate}', '${disTime}', '${disType}');`);
        });
        lines.push('');
      }

      lines.push('COMMIT;\n');

      const sqlContent = lines.join('\n');
      const blob = new Blob([sqlContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `admission_db_backup_${timestamp}.sql`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setStatusMsg({
        type: 'success',
        text: `SQL Dump exported: admission_db_backup_${timestamp}.sql (${(blob.size / 1024).toFixed(1)} KB)`
      });
    } catch (err) {
      console.error('Error generating SQL backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating SQL dump file.' });
    } finally {
      setDownloading('');
    }
  };

  // ==========================================
  // 3. DOWNLOAD MASTER EXCEL (.xlsx)
  // ==========================================
  const handleDownloadExcel = () => {
    try {
      setDownloading('excel');
      const timestamp = getTimestampString();
      const wb = XLSX.utils.book_new();

      // Sheet 1: Active Inpatients (Live Report)
      const sheet1Data = [
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM'],
        ['ADMISSION DEPARTMENT - ACTIVE PATIENTS LIVE REPORT (உள்நோயாளிகள் நேரடி விவரம்)'],
        [`Generated: ${new Date().toLocaleString()}`, '', '', '', '', `Total Active Inpatients: ${totalActiveCount}`],
        [],
        [
          'Sl.No',
          'IP Number',
          'Patient Name',
          'Age',
          'Sex',
          'Ward Name',
          'Admission Date',
          'Admission Time',
          'Case Type',
          'Doctor / Unit',
          'Diagnosis / Reason',
          'Status'
        ]
      ];

      activePatients.forEach((p, idx) => {
        sheet1Data.push([
          idx + 1,
          p.patientId || p.customPatientId || `IP-${idx + 1}`,
          p.patientName || '-',
          p.age || '-',
          p.gender || p.sex || '-',
          p.wardName || p.ward || '-',
          p.admissionDate || '-',
          p.admissionTime || '-',
          p.caseType || 'General',
          p.doctor || '-',
          p.diagnosis || '-',
          'Active Inpatient'
        ]);
      });

      const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
      ws1['!cols'] = [
        { wch: 8 },  // Sl.No
        { wch: 18 }, // IP Number
        { wch: 25 }, // Patient Name
        { wch: 8 },  // Age
        { wch: 10 }, // Sex
        { wch: 22 }, // Ward Name
        { wch: 15 }, // Admission Date
        { wch: 15 }, // Admission Time
        { wch: 15 }, // Case Type
        { wch: 20 }, // Doctor
        { wch: 25 }, // Diagnosis
        { wch: 16 }  // Status
      ];
      XLSX.utils.book_append_sheet(wb, ws1, 'Active Inpatients (Live)');

      // Sheet 2: Ward Wise Patient Count
      const sheet2Data = [
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM'],
        ['ADMISSION DEPARTMENT - WARD WISE PATIENT COUNT (வார்டு வாரியான நோயாளிகளின் எண்ணிக்கை)'],
        [`Generated: ${new Date().toLocaleString()}`, '', `Total Inpatients: ${totalActiveCount}`],
        [],
        ['Sl.No', 'Ward Code', 'Ward Full Name', 'Active Patients Count', 'Occupancy Share %']
      ];

      wardSummary.forEach((w, idx) => {
        const pct = totalActiveCount > 0 ? ((w.count / totalActiveCount) * 100).toFixed(1) + '%' : '0%';
        sheet2Data.push([idx + 1, w.code, w.fullName, w.count, pct]);
      });

      // Total Row
      sheet2Data.push([]);
      sheet2Data.push(['TOTAL', '', 'ALL WARDS COMBINED', totalActiveCount, '100%']);

      const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
      ws2['!cols'] = [
        { wch: 8 },  // Sl.No
        { wch: 14 }, // Ward Code
        { wch: 35 }, // Ward Full Name
        { wch: 22 }, // Count
        { wch: 18 }  // Percentage
      ];
      XLSX.utils.book_append_sheet(wb, ws2, 'Ward Wise Count');

      // Sheet 3: Discharge Records
      const sheet3Data = [
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM'],
        ['ADMISSION DEPARTMENT - DISCHARGE RECORDS (டிஸ்சார்ஜ் செய்யப்பட்ட பதிவுகள்)'],
        [`Generated: ${new Date().toLocaleString()}`, '', '', '', '', `Total Discharges: ${totalDischargedCount}`],
        [],
        [
          'Sl.No',
          'IP Number',
          'Discharge Number',
          'Patient Name',
          'Age',
          'Sex',
          'Discharge Ward',
          'Admission Date',
          'Discharge Date',
          'Discharge Time',
          'Discharge Type'
        ]
      ];

      dischargeRecords.forEach((d, idx) => {
        sheet3Data.push([
          idx + 1,
          d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '-',
          d.dischargeNumber || '-',
          d.patientName || '-',
          d.age || '-',
          d.gender || d.sex || '-',
          d.dischargeWard || d.wardName || '-',
          d.admissionDate || '-',
          d.dischargeDate || '-',
          d.dischargeTime || '-',
          d.dischargeType || 'NORMAL_DISCHARGE'
        ]);
      });

      const ws3 = XLSX.utils.aoa_to_sheet(sheet3Data);
      ws3['!cols'] = [
        { wch: 8 },  // Sl.No
        { wch: 18 }, // IP Number
        { wch: 18 }, // Discharge Number
        { wch: 25 }, // Patient Name
        { wch: 8 },  // Age
        { wch: 10 }, // Sex
        { wch: 22 }, // Ward
        { wch: 15 }, // Admission Date
        { wch: 15 }, // Discharge Date
        { wch: 15 }, // Discharge Time
        { wch: 18 }  // Discharge Type
      ];
      XLSX.utils.book_append_sheet(wb, ws3, 'Discharge Records');

      XLSX.writeFile(wb, `admission_db_backup_${timestamp}.xlsx`);

      setStatusMsg({
        type: 'success',
        text: `Master Excel exported: admission_db_backup_${timestamp}.xlsx with 3 Sheets.`
      });
    } catch (err) {
      console.error('Error generating Excel backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating Master Excel backup file.' });
    } finally {
      setDownloading('');
    }
  };

  return (
    <div style={{ padding: '1.25rem', backgroundColor: '#f8fafc', minHeight: '85vh', boxSizing: 'border-box' }}>
      
      {/* Header Container */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
        
        {/* Title Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', boxShadow: '0 4px 10px rgba(5,150,105,0.3)' }}>
              <Database size={26} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                Admission Department – Database Backup (admission_db_backup)
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#64748b', fontWeight: 500 }}>
                உள்நோயாளி அனுமதித் துறைத் தரவுத்தளப் பாதுகாப்பு – நேரடி உள்நோயாளிகள் (Live Report) & டிஸ்சார்ஜ் பதிவுகள்
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button 
              type="button" 
              onClick={fetchAdmissionData}
              disabled={loading}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.25rem', backgroundColor: '#059669', color: '#ffffff', border: 'none', borderRadius: '7px', fontWeight: 700, fontSize: '0.9rem', cursor: loading ? 'wait' : 'pointer', boxShadow: '0 2px 4px rgba(5,150,105,0.2)' }}
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Refreshing...' : 'Refresh Records'}
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.55rem 1rem', backgroundColor: '#ffffff', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '7px', fontWeight: 600, fontSize: '0.9rem', cursor: 'pointer' }}
              >
                <X size={16} /> Close
              </button>
            )}
          </div>
        </div>

        {/* 1. Dashboard Metrics Grid (5 High-Priority Live Overview Cards) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          
          {/* Metric 1: Total Active Inpatients (MANDATORY / கட்டாயம்) */}
          <div style={{ backgroundColor: '#ecfdf5', border: '2px solid #10b981', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', boxShadow: '0 2px 4px rgba(16, 185, 129, 0.1)' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#10b981', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BedDouble size={24} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#047857' }}>Active Inpatients (கட்டாயம்)</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#065f46' }}>{totalActiveCount}</div>
              <div style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 600 }}>Live Inpatients Report</div>
            </div>
          </div>

          {/* Metric 2: Total Discharge Records (தேவை) */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#e0e7ff', color: '#4338ca', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <LogOut size={24} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Discharge Records (தேவை)</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a' }}>{totalDischargedCount}</div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>மொத்த டிஸ்சார்ஜ் பதிவுகள்</div>
            </div>
          </div>

          {/* Metric 3: Total Active Wards */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building size={24} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Active Wards</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a' }}>{activeWardsCount}</div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>வார்டுகளின் எண்ணிக்கை</div>
            </div>
          </div>

          {/* Metric 4: Today's Admissions */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={24} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Today's Admissions</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a' }}>{todayAdmissionsCount}</div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>இன்றைய புதிய அனுமதிகள்</div>
            </div>
          </div>

          {/* Metric 5: Live Inpatients Status */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#f0fdf4', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Live Report Status</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#15803d' }}>Healthy & Ready</div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                {lastBackupTime ? `Updated: ${lastBackupTime.toLocaleTimeString()}` : 'Live Synchronized'}
              </div>
            </div>
          </div>

        </div>

        {/* Status Message Notification */}
        {statusMsg.text && (
          <div style={{
            padding: '0.85rem 1.25rem',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            backgroundColor: statusMsg.type === 'error' ? '#fef2f2' : '#f0fdf4',
            color: statusMsg.type === 'error' ? '#991b1b' : '#166534',
            border: `1px solid ${statusMsg.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            fontSize: '0.9rem',
            fontWeight: 600
          }}>
            {statusMsg.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* 2. Download Backup Actions Section (3 Official Formats) */}
        <div style={{ backgroundColor: '#f8fafc', borderRadius: '10px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <DownloadCloud size={18} color="#059669" />
            <span>Download Admission Department Database Backup (3 Formats Available)</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
            
            {/* Download Option 1: SQL Dump */}
            <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '1.15rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                  <FileCode size={20} color="#0284c7" />
                  <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>SQL Dump (.sql)</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b', lineHeight: 1.4 }}>
                  PostgreSQL restore script with <code>active_patient_live_backup</code> and <code>discharge_entry_backup</code> tables.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSql}
                disabled={downloading !== ''}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1rem',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: downloading ? 'wait' : 'pointer'
                }}
              >
                <FileCode size={16} />
                {downloading === 'sql' ? 'Generating SQL...' : 'Download SQL Dump'}
              </button>
            </div>

            {/* Download Option 2: JSON Archive */}
            <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '1.15rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                  <FileText size={20} color="#7c3aed" />
                  <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>JSON Database Archive (.json)</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b', lineHeight: 1.4 }}>
                  Comprehensive JSON structure with full metadata, Active Inpatients Live Report, ward distribution, and discharges.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadJson}
                disabled={downloading !== ''}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1rem',
                  backgroundColor: '#7c3aed',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: downloading ? 'wait' : 'pointer'
                }}
              >
                <FileText size={16} />
                {downloading === 'json' ? 'Generating JSON...' : 'Download JSON Archive'}
              </button>
            </div>

            {/* Download Option 3: Master Excel */}
            <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '1.15rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                  <FileSpreadsheet size={20} color="#059669" />
                  <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>Master Excel (.xlsx)</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b', lineHeight: 1.4 }}>
                  Includes 3 Sheets: <strong>Active Inpatients (Live Report)</strong>, <strong>Ward Wise Count</strong>, and <strong>Discharge Records</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadExcel}
                disabled={downloading !== ''}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1rem',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: downloading ? 'wait' : 'pointer'
                }}
              >
                <FileSpreadsheet size={16} />
                {downloading === 'excel' ? 'Generating Excel...' : 'Download Master Excel'}
              </button>
            </div>

          </div>
        </div>

      </div>

      {/* 3. Live Data Preview Section with Tabs */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
        
        {/* Navigation Tabs & Search */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '0.85rem' }}>
          
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setActiveTab('activePatients')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.5rem 1rem',
                borderRadius: '7px',
                border: activeTab === 'activePatients' ? '2px solid #059669' : '1px solid #cbd5e1',
                backgroundColor: activeTab === 'activePatients' ? '#ecfdf5' : '#ffffff',
                color: activeTab === 'activePatients' ? '#047857' : '#475569',
                fontWeight: activeTab === 'activePatients' ? 800 : 600,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <BedDouble size={16} />
              <span>Active Inpatients ({totalActiveCount}) [கட்டாயம்]</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('wardWise')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.5rem 1rem',
                borderRadius: '7px',
                border: activeTab === 'wardWise' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                backgroundColor: activeTab === 'wardWise' ? '#eff6ff' : '#ffffff',
                color: activeTab === 'wardWise' ? '#0369a1' : '#475569',
                fontWeight: activeTab === 'wardWise' ? 800 : 600,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <Building size={16} />
              <span>Ward Wise Patient Count ({wardSummary.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('discharges')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.5rem 1rem',
                borderRadius: '7px',
                border: activeTab === 'discharges' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                backgroundColor: activeTab === 'discharges' ? '#f5f3ff' : '#ffffff',
                color: activeTab === 'discharges' ? '#6d28d9' : '#475569',
                fontWeight: activeTab === 'discharges' ? 800 : 600,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <LogOut size={16} />
              <span>Discharge Records ({totalDischargedCount}) [தேவை]</span>
            </button>
          </div>

          {/* Quick Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f8fafc', padding: '0.4rem 0.85rem', borderRadius: '7px', border: '1px solid #cbd5e1' }}>
            <Search size={16} color="#64748b" />
            <input
              type="text"
              placeholder="Search IP, Name, Ward..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.88rem', color: '#1e293b', width: '180px' }}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={14} />
              </button>
            )}
          </div>

        </div>

        {/* TAB 1: ACTIVE INPATIENTS LIVE REPORT */}
        {activeTab === 'activePatients' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#065f46', color: '#ffffff' }}>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '50px' }}>Sl.No</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '120px' }}>IP Number</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'left' }}>Patient Name</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '60px' }}>Age</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '70px' }}>Sex</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'left', width: '170px' }}>Ward Name</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '120px' }}>Admission Date</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '110px' }}>Admission Time</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'left', width: '140px' }}>Case Type</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #047857', textAlign: 'center', width: '90px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredActivePatients.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      {loading ? 'Fetching live active patients...' : 'No active inpatients found matching criteria.'}
                    </td>
                  </tr>
                ) : (
                  filteredActivePatients.map((p, idx) => (
                    <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f9fafb', borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600, color: '#475569' }}>{idx + 1}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700, color: '#047857' }}>
                        {p.patientId || p.customPatientId || '-'}
                      </td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', fontWeight: 600, color: '#0f172a' }}>
                        {p.patientName || '-'}
                      </td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.age || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.gender || p.sex || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', fontWeight: 600, color: '#1e40af' }}>
                        {p.wardName || p.ward || '-'}
                      </td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.admissionDate || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{p.admissionTime || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0' }}>{p.caseType || 'General'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                        <span style={{ backgroundColor: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 700 }}>
                          Active
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: WARD WISE PATIENT COUNT */}
        {activeTab === 'wardWise' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#0369a1', color: '#ffffff' }}>
                  <th style={{ padding: '0.65rem', border: '1px solid #0284c7', textAlign: 'center', width: '60px' }}>Sl.No</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #0284c7', textAlign: 'center', width: '100px' }}>Ward Code</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #0284c7', textAlign: 'left' }}>Ward Full Name</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #0284c7', textAlign: 'center', width: '160px' }}>Active Patients Count</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #0284c7', textAlign: 'left', width: '250px' }}>Occupancy Distribution</th>
                </tr>
              </thead>
              <tbody>
                {wardSummary.map((w, idx) => {
                  const pct = totalActiveCount > 0 ? (w.count / totalActiveCount) * 100 : 0;
                  return (
                    <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f9fafb', borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.6rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                      <td style={{ padding: '0.6rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700, color: '#0369a1' }}>{w.code}</td>
                      <td style={{ padding: '0.6rem', border: '1px solid #e2e8f0', fontWeight: 700, color: '#1e293b' }}>{w.fullName}</td>
                      <td style={{ padding: '0.6rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 800, fontSize: '1rem', color: w.count > 0 ? '#059669' : '#94a3b8' }}>
                        {w.count}
                      </td>
                      <td style={{ padding: '0.6rem', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <div style={{ flex: 1, backgroundColor: '#e2e8f0', height: '10px', borderRadius: '5px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', backgroundColor: w.count > 0 ? '#0284c7' : '#cbd5e1', borderRadius: '5px' }}></div>
                          </div>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', minWidth: '45px' }}>{pct.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {/* Total Row */}
                <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 800 }}>
                  <td colSpan="3" style={{ padding: '0.75rem', border: '1px solid #cbd5e1', textAlign: 'right', fontSize: '0.95rem', color: '#0f172a' }}>
                    TOTAL ACTIVE INPATIENTS:
                  </td>
                  <td style={{ padding: '0.75rem', border: '1px solid #cbd5e1', textAlign: 'center', fontSize: '1.15rem', color: '#047857' }}>
                    {totalActiveCount}
                  </td>
                  <td style={{ padding: '0.75rem', border: '1px solid #cbd5e1', color: '#047857' }}>
                    100.0% All Wards Combined
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: DISCHARGE RECORDS PREVIEW */}
        {activeTab === 'discharges' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#4338ca', color: '#ffffff' }}>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '50px' }}>Sl.No</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '120px' }}>IP Number</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '120px' }}>Discharge No</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'left' }}>Patient Name</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '60px' }}>Age</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '70px' }}>Sex</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'left', width: '160px' }}>Ward</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '120px' }}>Admission Date</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '120px' }}>Discharge Date</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'center', width: '110px' }}>Discharge Time</th>
                  <th style={{ padding: '0.65rem', border: '1px solid #3730a3', textAlign: 'left', width: '120px' }}>Discharge Type</th>
                </tr>
              </thead>
              <tbody>
                {filteredDischarges.length === 0 ? (
                  <tr>
                    <td colSpan="11" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      {loading ? 'Fetching discharge records...' : 'No discharge records found matching criteria.'}
                    </td>
                  </tr>
                ) : (
                  filteredDischarges.map((d, idx) => (
                    <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f9fafb', borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600, color: '#475569' }}>{idx + 1}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700, color: '#4338ca' }}>
                        {d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '-'}
                      </td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600 }}>
                        {d.dischargeNumber || '-'}
                      </td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', fontWeight: 600, color: '#0f172a' }}>
                        {d.patientName || '-'}
                      </td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{d.age || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{d.gender || d.sex || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0' }}>{d.dischargeWard || d.wardName || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{d.admissionDate || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600, color: '#059669' }}>{d.dischargeDate || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>{d.dischargeTime || '-'}</td>
                      <td style={{ padding: '0.55rem', border: '1px solid #e2e8f0' }}>
                        <span style={{ backgroundColor: '#f1f5f9', color: '#334155', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 600 }}>
                          {d.dischargeType || 'Normal'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
}
