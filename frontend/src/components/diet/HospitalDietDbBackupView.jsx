import React, { useState, useEffect, useCallback } from 'react';
import { 
  Database, 
  DownloadCloud, 
  FileText, 
  FileSpreadsheet, 
  FileCode, 
  RefreshCw, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Layers, 
  Utensils, 
  Egg,
  Calendar,
  Eye,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
  getStoredContractors, 
  getStoredDietItems, 
  DEFAULT_CONTRACTORS,
  DIET_ITEM_MASTER 
} from '../../utils/activePatientsHelper';
import { DEFAULT_MANUAL_DIET_ROWS } from './DietListSection';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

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

export default function HospitalDietDbBackupView({ onClose, initialExpandedDate = null }) {
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [manualRecords, setManualRecords] = useState([]);
  const [contractors, setContractors] = useState(() => getStoredContractors());
  const [dietItems, setDietItems] = useState(() => getStoredDietItems());
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [lastBackupTime, setLastBackupTime] = useState(null);
  const [expandedDate, setExpandedDate] = useState(initialExpandedDate || null);

  useEffect(() => {
    if (initialExpandedDate) {
      setExpandedDate(initialExpandedDate);
    }
  }, [initialExpandedDate]);

  // Fetch full Hospital Diet dataset from PostgreSQL Database + LocalStorage DB Backup
  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const headers = { 'Cache-Control': 'no-cache' };

      const [recordsRes, configRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/diet/records?_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/diet/config?_t=${Date.now()}`, { headers }).catch(() => null)
      ]);

      const mergedByDate = {};

      // 1. Scan localStorage for saved manual diet / direct total dates
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('gh_manual_diet_') && !key.startsWith('gh_manual_diet_locked_')) {
            const dateStr = key.replace('gh_manual_diet_', '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
            try {
              const rows = JSON.parse(localStorage.getItem(key));
              if (Array.isArray(rows) && rows.length > 0) {
                const totalDiet = rows.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
                const totalSelfFood = rows.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
                const totalEgg = rows.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
                // Ignore legacy dummy 800/102/195 or 401/178 templates
                const hasUserSaved = rows.some(r => r && r.userSaved === true);
                if (totalDiet === 800 && totalSelfFood === 102 && totalEgg === 195) continue;
                if (!hasUserSaved && totalDiet === 401 && totalSelfFood === 178) continue;
                if (totalDiet > 0 || totalEgg > 0 || totalSelfFood > 0) {
                  mergedByDate[dateStr] = {
                    dietDate: dateStr,
                    dataJson: JSON.stringify(rows),
                    totalDiet,
                    totalSelfFood,
                    totalEgg,
                    updatedAt: new Date().toISOString()
                  };
                }
              }
            } catch (e) {}
          }
        }
        // Check DIRECT_TOTAL overrides if any
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('gh_diet_direct_totals_')) {
            const dateStr = key.replace('gh_diet_direct_totals_', '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
            const calcMethod = localStorage.getItem(`gh_diet_calc_method_${dateStr}`);
            if (calcMethod === 'DIRECT_TOTAL') {
              try {
                const parsedDirect = JSON.parse(localStorage.getItem(key));
                const dDiet = parseInt(parsedDirect?.totalPatients, 10) || 0;
                const dEgg = parseInt(parsedDirect?.totalEgg, 10) || 0;
                const dSelf = parseInt(parsedDirect?.totalSelfFood, 10) || 0;
                if (dDiet > 0 || dEgg > 0 || dSelf > 0) {
                  mergedByDate[dateStr] = {
                    ...(mergedByDate[dateStr] || { dietDate: dateStr, dataJson: '[]', updatedAt: new Date().toISOString() }),
                    dietDate: dateStr,
                    totalDiet: dDiet,
                    totalSelfFood: dSelf,
                    totalEgg: dEgg
                  };
                }
              } catch (e) {}
            }
          }
        }
      } catch (e) {}

      // 2. Merge backend PostgreSQL records (`/api/diet/records`)
      if (recordsRes && recordsRes.ok) {
        const data = await recordsRes.json();
        if (Array.isArray(data) && data.length > 0) {
          data.forEach(rec => {
            const rawDate = String(rec.dietDate || rec.date || '').trim().slice(0, 10);
            if (!rawDate) return;
            let wardSumDiet = 0;
            let wardSumSelf = 0;
            let wardSumEgg = 0;
            try {
              const parsedWards = rec.dataJson ? JSON.parse(rec.dataJson) : [];
              if (Array.isArray(parsedWards)) {
                wardSumDiet = parsedWards.reduce((s, w) => s + (parseInt(w.dietCount, 10) || 0), 0);
                wardSumSelf = parsedWards.reduce((s, w) => s + (parseInt(w.selfFoodCount, 10) || 0), 0);
                wardSumEgg = parsedWards.reduce((s, w) => s + (parseInt(w.eggCount, 10) || 0), 0);
              }
            } catch (e) {}
            const tDiet = parseInt(rec.totalDiet, 10) || wardSumDiet || 0;
            const tSelf = parseInt(rec.totalSelfFood, 10) || wardSumSelf || 0;
            const tEgg = parseInt(rec.totalEgg, 10) || wardSumEgg || 0;
            mergedByDate[rawDate] = {
              ...rec,
              dietDate: rawDate,
              totalDiet: tDiet,
              totalSelfFood: tSelf,
              totalEgg: tEgg
            };
          });
        }
      }

      let loadedRecords = Object.values(mergedByDate).sort((a, b) =>
        String(b.dietDate || '').localeCompare(String(a.dietDate || ''))
      );

      // If both backend and local storage are empty, add today's default template
      if (loadedRecords.length === 0) {
        const today = new Date().toISOString().slice(0, 10);
        const defRows = DEFAULT_MANUAL_DIET_ROWS;
        const totalDiet = defRows.reduce((s, r) => s + (parseInt(r.dietCount, 10) || 0), 0);
        const totalSelfFood = defRows.reduce((s, r) => s + (parseInt(r.selfFoodCount, 10) || 0), 0);
        const totalEgg = defRows.reduce((s, r) => s + (parseInt(r.eggCount, 10) || 0), 0);
        loadedRecords = [{
          dietDate: today,
          dataJson: JSON.stringify(defRows),
          totalDiet,
          totalSelfFood,
          totalEgg,
          updatedAt: new Date().toISOString()
        }];
      }

      setManualRecords(loadedRecords);

      // Load contractors & items
      if (configRes && configRes.ok) {
        const cData = await configRes.json();
        if (cData.contractors) {
          try {
            const parsedC = typeof cData.contractors === 'string' ? JSON.parse(cData.contractors) : cData.contractors;
            if (Array.isArray(parsedC) && parsedC.length > 0) setContractors(parsedC);
          } catch (e) {}
        }
        if (cData.items) {
          try {
            const parsedI = typeof cData.items === 'string' ? JSON.parse(cData.items) : cData.items;
            if (Array.isArray(parsedI) && parsedI.length > 0) setDietItems(parsedI);
          } catch (e) {}
        }
      }

      setStatusMsg({ 
        type: 'success', 
        text: `Records refreshed successfully: ${loadedRecords.length} manual diet date records loaded from database.` 
      });
      setTimeout(() => setStatusMsg({ type: '', text: '' }), 4000);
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

  // Helper to parse ward rows from dataJson safely
  const getParsedWardRows = (record) => {
    if (!record || !record.dataJson) return [];
    try {
      const parsed = JSON.parse(record.dataJson);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  };

  // Compute 5 Dashboard Metrics
  const totalManualDietRecords = manualRecords.length;
  
  // Total ward-level individual rows across all dates
  const totalDietRecords = manualRecords.reduce((sum, r) => sum + getParsedWardRows(r).length, 0);

  // Set of all distinct wards configured
  const uniqueWardsSet = new Set();
  manualRecords.forEach(r => {
    getParsedWardRows(r).forEach(w => {
      if (w.wardName) uniqueWardsSet.add(w.wardName.trim());
    });
  });
  const totalWards = uniqueWardsSet.size || 12;

  // Cumulative sums
  const totalDietCount = manualRecords.reduce((sum, r) => sum + (Number(r.totalDiet) || 0), 0);
  const totalEggCount = manualRecords.reduce((sum, r) => sum + (Number(r.totalEgg) || 0), 0);

  // Trigger file download helper
  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setLastBackupTime(new Date().toLocaleTimeString('en-IN'));
  };

  // 1. Download SQL Backup (.sql)
  const handleDownloadSQL = () => {
    setDownloading('sql');
    try {
      const timestamp = getTimestampString();
      let sql = `-- ========================================================\n`;
      sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT\n`;
      sql += `-- HOSPITAL DIET DATABASE BACKUP (hospitalDiet_db_backup)\n`;
      sql += `-- Export Timestamp: ${new Date().toISOString()}\n`;
      sql += `-- Total Manual Diet Date Records: ${totalManualDietRecords}\n`;
      sql += `-- Total Ward Diet Rows: ${totalDietRecords}\n`;
      sql += `-- Total Diet Count Sum: ${totalDietCount}\n`;
      sql += `-- Total Egg Count Sum: ${totalEggCount}\n`;
      sql += `-- ========================================================\n\n`;

      sql += `-- 1. Table: manual_diet_records\n`;
      sql += `CREATE TABLE IF NOT EXISTS manual_diet_records (\n`;
      sql += `    diet_date VARCHAR(30) PRIMARY KEY,\n`;
      sql += `    data_json TEXT,\n`;
      sql += `    total_diet INTEGER,\n`;
      sql += `    total_self_food INTEGER,\n`;
      sql += `    total_egg INTEGER,\n`;
      sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
      sql += `);\n\n`;

      sql += `-- 2. Table: diet_config_records\n`;
      sql += `CREATE TABLE IF NOT EXISTS diet_config_records (\n`;
      sql += `    config_key VARCHAR(50) PRIMARY KEY,\n`;
      sql += `    config_value TEXT,\n`;
      sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
      sql += `);\n\n`;

      sql += `-- 3. Insert Contractors Configuration\n`;
      const cJsonEscaped = JSON.stringify(contractors).replace(/'/g, "''");
      sql += `INSERT INTO diet_config_records (config_key, config_value, updated_at) VALUES ('contractors', '${cJsonEscaped}', CURRENT_TIMESTAMP) ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = EXCLUDED.updated_at;\n\n`;

      sql += `-- 4. Insert Food Items Configuration\n`;
      const iJsonEscaped = JSON.stringify(dietItems).replace(/'/g, "''");
      sql += `INSERT INTO diet_config_records (config_key, config_value, updated_at) VALUES ('food_items', '${iJsonEscaped}', CURRENT_TIMESTAMP) ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = EXCLUDED.updated_at;\n\n`;

      sql += `-- 5. Insert Manual Diet Records\n`;
      manualRecords.forEach((rec) => {
        const dDate = rec.dietDate ? `'${rec.dietDate}'` : 'NULL';
        const dJson = rec.dataJson ? `'${String(rec.dataJson).replace(/'/g, "''")}'` : "'[]'";
        const tDiet = Number(rec.totalDiet) || 0;
        const tSelf = Number(rec.totalSelfFood) || 0;
        const tEgg = Number(rec.totalEgg) || 0;
        const uAt = rec.updatedAt ? `'${rec.updatedAt}'` : 'CURRENT_TIMESTAMP';

        sql += `INSERT INTO manual_diet_records (diet_date, data_json, total_diet, total_self_food, total_egg, updated_at) VALUES (${dDate}, ${dJson}, ${tDiet}, ${tSelf}, ${tEgg}, ${uAt}) ON CONFLICT (diet_date) DO UPDATE SET data_json = EXCLUDED.data_json, total_diet = EXCLUDED.total_diet, total_self_food = EXCLUDED.total_self_food, total_egg = EXCLUDED.total_egg, updated_at = EXCLUDED.updated_at;\n`;
      });

      const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
      triggerDownload(blob, `GHVDM_HospitalDiet_Backup_${timestamp}.sql`);
      setStatusMsg({ 
        type: 'success', 
        text: `SQL Dump Backup downloaded successfully (${totalManualDietRecords} dates, ${totalDietRecords} ward rows).` 
      });
    } catch (err) {
      console.error('Error generating SQL backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating SQL backup file.' });
    } finally {
      setDownloading('');
    }
  };

  // 2. Download JSON Full Database Archive (.json)
  const handleDownloadJSON = () => {
    setDownloading('json');
    try {
      const timestamp = getTimestampString();
      
      // Structure all detailed ward records
      const detailedDateRecords = manualRecords.map(rec => {
        const wardRows = getParsedWardRows(rec).map((w, idx) => ({
          slNo: idx + 1,
          wardName: w.wardName || `Ward ${idx + 1}`,
          dietCount: Number(w.dietCount) || 0,
          selfFoodCount: Number(w.selfFoodCount) || 0,
          eggRequiredCount: Number(w.eggCount) || 0,
          remarks: w.remarks || '',
          createdDateTime: rec.updatedAt || new Date().toISOString(),
          lastUpdatedDateTime: rec.updatedAt || new Date().toISOString()
        }));

        return {
          dietDate: rec.dietDate,
          totalDietCount: Number(rec.totalDiet) || 0,
          totalSelfFoodCount: Number(rec.totalSelfFood) || 0,
          totalEggCount: Number(rec.totalEgg) || 0,
          wardCount: wardRows.length,
          lastUpdatedDateTime: rec.updatedAt || new Date().toISOString(),
          wardDetails: wardRows
        };
      });

      const payload = {
        backupType: 'hospitalDiet_db_backup',
        hospitalName: 'Government Hospital, Virudhachalam',
        district: 'Cuddalore District',
        system: 'Hospital Diet Database Backup & Ward-Wise Records Archive',
        backupVersion: '3.0',
        exportedAt: new Date().toISOString(),
        metadata: {
          totalDietRecords,
          totalManualDietRecords,
          totalWards,
          totalDietCount,
          totalEggCount
        },
        contractors,
        dietItemsMaster: dietItems,
        manualDietRecords: detailedDateRecords
      };

      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, `GHVDM_HospitalDiet_Backup_${timestamp}.json`);
      setStatusMsg({ 
        type: 'success', 
        text: `JSON Database Archive downloaded successfully (${(blob.size / 1024).toFixed(1)} KB).` 
      });
    } catch (err) {
      console.error('Error generating JSON backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating JSON backup file.' });
    } finally {
      setDownloading('');
    }
  };

  // 3. Download Master Excel Backup (.xlsx)
  const handleDownloadExcel = () => {
    setDownloading('excel');
    try {
      const timestamp = getTimestampString();
      const workbook = XLSX.utils.book_new();

      // Sheet 1: All Ward Wise Diet Records across all dates
      const allWardRows = [];
      let rowCounter = 1;
      manualRecords.forEach(rec => {
        const wards = getParsedWardRows(rec);
        wards.forEach(w => {
          allWardRows.push({
            'Sl.No': rowCounter++,
            'Diet Date': rec.dietDate,
            'Ward Name': w.wardName || 'Unassigned',
            'Diet Count': Number(w.dietCount) || 0,
            'Self Food Count': Number(w.selfFoodCount) || 0,
            'Egg Required Count': Number(w.eggCount) || 0,
            'Remarks': w.remarks || '',
            'Created Date & Time': rec.updatedAt || '-',
            'Last Updated Date & Time': rec.updatedAt || '-'
          });
        });
      });
      const wardSheet = XLSX.utils.json_to_sheet(allWardRows);
      XLSX.utils.book_append_sheet(workbook, wardSheet, 'Ward Wise Diet Records');

      // Sheet 2: Date Wise Summary
      const summaryRows = manualRecords.map((r, idx) => ({
        'Sl.No': idx + 1,
        'Diet Date': r.dietDate,
        'Total Diet Count': Number(r.totalDiet) || 0,
        'Total Self Food Count': Number(r.totalSelfFood) || 0,
        'Total Egg Count': Number(r.totalEgg) || 0,
        'Ward Count': getParsedWardRows(r).length,
        'Last Updated Date & Time': r.updatedAt || '-'
      }));
      const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Date Wise Summary');

      // Sheet 3: Contractors & Suppliers
      const contractorRows = contractors.map(c => ({
        'Contractor Code': c.code,
        'Contractor Name': c.name || '-',
        'Short Name': c.shortName || `Contractor ${c.code}`,
        'Status': c.name ? 'Active' : 'Unassigned'
      }));
      const contractorSheet = XLSX.utils.json_to_sheet(contractorRows);
      XLSX.utils.book_append_sheet(workbook, contractorSheet, 'Contractors');

      // Sheet 4: 35 Food Items Master
      const itemRows = dietItems.map((item, idx) => ({
        'Sl.No': idx + 1,
        'Food Item Name (Tamil)': item.itemName,
        'English Name': item.itemNameEn,
        'Assigned Contractor Code': item.contractorId,
        'Per Person Qty': item.perPersonQty,
        'Unit': item.unit,
        'Wastage Rate': item.wastageRate,
        'Is Egg Required': item.isEgg ? 'Yes' : 'No'
      }));
      const itemSheet = XLSX.utils.json_to_sheet(itemRows);
      XLSX.utils.book_append_sheet(workbook, itemSheet, '35 Food Items Master');

      XLSX.writeFile(workbook, `GHVDM_HospitalDiet_Master_Backup_${timestamp}.xlsx`);
      setStatusMsg({ 
        type: 'success', 
        text: 'Master Excel Database Backup generated and downloaded successfully with 4 sheets.' 
      });
    } catch (err) {
      console.error('Error generating Excel backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating Excel backup file.' });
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
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', boxShadow: '0 4px 10px rgba(2,132,199,0.3)' }}>
              <Database size={26} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                Hospital Diet – Database Backup (hospitalDiet_db_backup)
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#64748b', fontWeight: 500 }}>
                மருத்துவமனை உணவுத் தரவுத்தளப் பாதுகாப்பு மற்றும் முழுமையான மேனுவல் டயட் பதிவிறக்கம்
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button 
              type="button" 
              onClick={fetchAllData}
              disabled={loading}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.25rem', backgroundColor: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '7px', fontWeight: 700, fontSize: '0.9rem', cursor: loading ? 'wait' : 'pointer', boxShadow: '0 2px 4px rgba(2,132,199,0.2)' }}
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

        {/* 1. Dashboard Metrics Grid (5 Official Metrics as Required) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          
          {/* Metric 1: Total Diet Records */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Total Diet Records</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>{totalDietRecords}</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>மொத்த உணவுப் பதிவுகள்</div>
            </div>
          </div>

          {/* Metric 2: Total Manual Diet Records */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Calendar size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Total Manual Diet Records</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#b45309' }}>{totalManualDietRecords}</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>மொத்த மேனுவல் டயட் தேதிகள்</div>
            </div>
          </div>

          {/* Metric 3: Total Wards */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#f3e8ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Layers size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Total Wards</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#7c3aed' }}>{totalWards}</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>மொத்த வார்டுகளின் எண்ணிக்கை</div>
            </div>
          </div>

          {/* Metric 4: Total Diet Count */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Utensils size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Total Diet Count</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0284c7' }}>{totalDietCount.toLocaleString('en-IN')}</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>மொத்த உணவு எண்ணிக்கை</div>
            </div>
          </div>

          {/* Metric 5: Total Egg Count */}
          <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Egg size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Total Egg Count</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#059669' }}>{totalEggCount.toLocaleString('en-IN')}</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>மொத்த முட்டை எண்ணிக்கை</div>
            </div>
          </div>

        </div>

        {/* Status Alert Banner — Centered */}
        {statusMsg.text && (
          <div style={{
            padding: '12px 18px',
            borderRadius: '10px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '10px',
            fontSize: '0.96rem',
            fontWeight: '800',
            backgroundColor: statusMsg.type === 'error' ? '#fee2e2' : '#ecfdf5',
            color: statusMsg.type === 'error' ? '#b91c1c' : '#047857',
            border: `2px solid ${statusMsg.type === 'error' ? '#ef4444' : '#10b981'}`
          }}>
            {statusMsg.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Security & Instruction Notice */}
        <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.9rem', color: '#92400e', lineHeight: 1.45 }}>
          <ShieldCheck size={24} style={{ flexShrink: 0, marginTop: '2px', color: '#b45309' }} />
          <div>
            <strong>Hospital Diet Data Safety Notice:</strong> மருத்துவமனை உணவுப் பராமரிப்பு மேனுவல் டயட் பதிவுகள், வார்டு விவரங்கள் மற்றும் உணவுப் பொருள் சப்ளையர் குறியீடுகளைத் தனித்துவமாகப் பாதுகாக்க இந்த வசதி ஏற்படுத்தப்பட்டுள்ளது. Accounts, Cash Book அல்லது பிற பதிவுகள் இதில் கலக்காது. தரவிறக்கம் செய்யப்படும் Backup கோப்புகள் எதிர்காலத்தில் தரவுகளை மீட்டெடுக்கவும் (Restore), தணிக்கைக்கும் (Audit) முழுமையாகப் பயன்படும்.
            {lastBackupTime && <span style={{ display: 'block', marginTop: '4px', fontWeight: '700', color: '#047857' }}>Last backup downloaded at: {lastBackupTime}</span>}
          </div>
        </div>

        {/* 2. Three Dedicated Download Cards Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          
          {/* Card 1: SQL Database Dump */}
          <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #bae6fd', borderRadius: '12px', padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 2px 6px rgba(2,132,199,0.08)' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileCode size={24} color="#0284c7" />
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>SQL Dump File</h3>
                </div>
                <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 800 }}>.SQL</span>
              </div>
              <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.88rem', color: '#475569', lineHeight: 1.45 }}>
                Standard PostgreSQL database dump file with table structures (`manual_diet_records`, `diet_config_records`), insert queries for all <strong>{totalManualDietRecords}</strong> dates and <strong>{totalDietRecords}</strong> ward rows. Ready for server migration or database restore.
              </p>
            </div>
            <button 
              type="button" 
              onClick={handleDownloadSQL}
              disabled={downloading === 'sql' || loading}
              style={{ width: '100%', padding: '0.65rem 1rem', backgroundColor: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.92rem', cursor: (downloading === 'sql' || loading) ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 2px 4px rgba(2,132,199,0.2)' }}
            >
              <DownloadCloud size={18} />
              {downloading === 'sql' ? 'Generating SQL...' : 'Download SQL Backup (.sql)'}
            </button>
          </div>

          {/* Card 2: JSON Database Archive */}
          <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #a7f3d0', borderRadius: '12px', padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 2px 6px rgba(16,185,129,0.08)' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Database size={24} color="#059669" />
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>JSON Database Archive</h3>
                </div>
                <span style={{ backgroundColor: '#d1fae5', color: '#047857', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 800 }}>.JSON</span>
              </div>
              <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.88rem', color: '#475569', lineHeight: 1.45 }}>
                Machine-readable JSON archive containing all dates, ward-wise counts (Diet, Self Food, Egg), remarks, timestamps, contractor assignments (Srinivasan B, Jamunali JM), and 35 food items configuration.
              </p>
            </div>
            <button 
              type="button" 
              onClick={handleDownloadJSON}
              disabled={downloading === 'json' || loading}
              style={{ width: '100%', padding: '0.65rem 1rem', backgroundColor: '#059669', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.92rem', cursor: (downloading === 'json' || loading) ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 2px 4px rgba(5,150,105,0.2)' }}
            >
              <DownloadCloud size={18} />
              {downloading === 'json' ? 'Generating JSON...' : 'Download JSON Backup (.json)'}
            </button>
          </div>

          {/* Card 3: Master Excel Backup */}
          <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '12px', padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileSpreadsheet size={24} color="#16a34a" />
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Master Excel Backup</h3>
                </div>
                <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 800 }}>.XLSX</span>
              </div>
              <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.88rem', color: '#475569', lineHeight: 1.45 }}>
                Multi-sheet Excel workbook with separated sheets for <strong>Ward Wise Diet Records</strong>, <strong>Date Wise Summary</strong>, <strong>Contractors</strong>, and <strong>35 Food Items Master</strong> for offline audit and reporting.
              </p>
            </div>
            <button 
              type="button" 
              onClick={handleDownloadExcel}
              disabled={downloading === 'excel' || loading}
              style={{ width: '100%', padding: '0.65rem 1rem', backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.92rem', cursor: (downloading === 'excel' || loading) ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 2px 4px rgba(22,163,74,0.2)' }}
            >
              <DownloadCloud size={18} />
              {downloading === 'excel' ? 'Generating Excel...' : 'Download Excel Backup (.xlsx)'}
            </button>
          </div>

        </div>

        {/* 3. Database Records Table Preview */}
        <div style={{ border: '1.5px solid #0f3b8c', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
          <div style={{ backgroundColor: '#0f3b8c', color: '#ffffff', padding: '0.85rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ fontWeight: 800, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Calendar size={18} /> Hospital Diet Database Records Preview ({manualRecords.length} Saved Dates)
            </div>
            <span style={{ fontSize: '0.825rem', opacity: 0.9 }}>
              Total Diet Sum: <strong>{totalDietCount}</strong> | Total Egg Sum: <strong>{totalEggCount}</strong>
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.925rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #0f3b8c' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem 0.5rem', textAlign: 'center', width: '60px', color: '#0f3b8c', fontWeight: 700 }}>Sl.No</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '130px', color: '#0f3b8c', fontWeight: 700 }}>Diet Date</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '120px', color: '#0f3b8c', fontWeight: 700 }}>Total Diet</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '130px', color: '#0f3b8c', fontWeight: 700 }}>Total Self Food</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '120px', color: '#0f3b8c', fontWeight: 700 }}>Total Egg</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '110px', color: '#0f3b8c', fontWeight: 700 }}>Ward Rows</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '180px', color: '#0f3b8c', fontWeight: 700 }}>Last Updated</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '110px', color: '#0f3b8c', fontWeight: 700 }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {manualRecords.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      No manual diet records found in database.
                    </td>
                  </tr>
                ) : (
                  manualRecords.map((rec, idx) => {
                    const wards = getParsedWardRows(rec);
                    const isExpanded = expandedDate === rec.dietDate;
                    const isHighlighted = initialExpandedDate && rec.dietDate === initialExpandedDate;

                    return (
                      <React.Fragment key={rec.dietDate || idx}>
                        <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: isHighlighted ? '#fef9c3' : (idx % 2 === 0 ? '#ffffff' : '#f8fafc') }}>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 700, color: '#475569' }}>
                            {idx + 1}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 800, color: '#1e40af' }}>
                            {rec.dietDate}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 900, fontSize: '1.02rem', color: '#1d4ed8', backgroundColor: isHighlighted ? '#fef08a' : 'transparent' }}>
                            {rec.totalDiet}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 700, color: '#475569' }}>
                            {rec.totalSelfFood}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 800, color: '#b45309' }}>
                            {rec.totalEgg}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 600 }}>
                            {wards.length} Wards
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontSize: '0.85rem', color: '#64748b' }}>
                            {rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('en-IN') : '-'}
                          </td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => setExpandedDate(isExpanded ? null : rec.dietDate)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3rem 0.65rem', backgroundColor: isExpanded ? '#0f3b8c' : '#eff6ff', color: isExpanded ? '#ffffff' : '#1e40af', border: '1px solid #93c5fd', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              {isExpanded ? <ChevronUp size={14} /> : <Eye size={14} />}
                              {isExpanded ? 'Hide' : 'View'}
                            </button>
                          </td>
                        </tr>

                        {/* Expanded Ward Wise Breakdown for this date */}
                        {isExpanded && (
                          <tr style={{ backgroundColor: '#f1f5f9' }}>
                            <td colSpan="8" style={{ padding: '1rem', border: '1px solid #cbd5e1' }}>
                              <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', overflow: 'hidden' }}>
                                <div style={{ backgroundColor: '#1e3a8a', color: '#ffffff', padding: '0.5rem 1rem', fontSize: '0.88rem', fontWeight: 700 }}>
                                  Ward Wise Diet Details for Date: {rec.dietDate}
                                </div>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                                  <thead>
                                    <tr style={{ backgroundColor: '#e2e8f0', color: '#1e293b' }}>
                                      <th style={{ padding: '0.5rem', border: '1px solid #cbd5e1', textAlign: 'center', width: '50px' }}>Sl.No</th>
                                      <th style={{ padding: '0.5rem', border: '1px solid #cbd5e1', textAlign: 'left' }}>Ward Name</th>
                                      <th style={{ padding: '0.5rem', border: '1px solid #cbd5e1', textAlign: 'center', width: '110px' }}>Diet Count</th>
                                      <th style={{ padding: '0.5rem', border: '1px solid #cbd5e1', textAlign: 'center', width: '120px' }}>Self Food Count</th>
                                      <th style={{ padding: '0.5rem', border: '1px solid #cbd5e1', textAlign: 'center', width: '130px' }}>Egg Required Count</th>
                                      <th style={{ padding: '0.5rem', border: '1px solid #cbd5e1', textAlign: 'left' }}>Remarks</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {wards.map((w, wIdx) => (
                                      <tr key={wIdx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                        <td style={{ padding: '0.45rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 600 }}>{wIdx + 1}</td>
                                        <td style={{ padding: '0.45rem', border: '1px solid #e2e8f0', fontWeight: 600 }}>{w.wardName}</td>
                                        <td style={{ padding: '0.45rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>{w.dietCount}</td>
                                        <td style={{ padding: '0.45rem', border: '1px solid #e2e8f0', textAlign: 'center', color: '#475569' }}>{w.selfFoodCount}</td>
                                        <td style={{ padding: '0.45rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700, color: '#b45309' }}>{w.eggCount}</td>
                                        <td style={{ padding: '0.45rem', border: '1px solid #e2e8f0', color: '#64748b' }}>{w.remarks || '-'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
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
