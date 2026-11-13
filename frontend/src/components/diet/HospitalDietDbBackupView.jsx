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

  // Fetch Hospital Diet dataset from PostgreSQL Database WITHOUT Auto-Updating Diet Count or Last Updated Timestamp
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

      // Load backend PostgreSQL records (`/api/diet/records`) strictly without auto-calculating old Diet counts or modifying updatedAt
      if (recordsRes && recordsRes.ok) {
        const data = await recordsRes.json();
        if (Array.isArray(data) && data.length > 0) {
          data.forEach(rec => {
            const rawDate = String(rec.dietDate || rec.date || '').trim().slice(0, 10);
            if (!rawDate) return;
            let parsedObj = null;
            if (rec.dataJson) {
              try {
                parsedObj = JSON.parse(rec.dataJson);
              } catch (e) {}
            }
            const cSets = Math.max(0, parseInt(parsedObj?.chilliSetCount, 10) || 0);
            const cKg = (cSets * 22.063).toFixed(3);
            const chilliDisplay = `${cSets} ${cSets === 1 ? 'Set' : 'Sets'} (${cKg} Kg)`;
            mergedByDate[rawDate] = {
              ...rec,
              dietDate: rawDate,
              totalDiet: parseInt(rec.totalDiet, 10) || parseInt(parsedObj?.directTotals?.totalPatients, 10) || 0,
              totalSelfFood: parseInt(rec.totalSelfFood, 10) || parseInt(parsedObj?.directTotals?.totalSelfFood, 10) || 0,
              totalEgg: parseInt(rec.totalEgg, 10) || parseInt(parsedObj?.directTotals?.totalEgg, 10) || 0,
              chilliSetCount: cSets,
              chilliSetDisplay: chilliDisplay,
              updatedAt: rec.updatedAt || null
            };
          });
        }
      }

      const loadedRecords = Object.values(mergedByDate).sort((a, b) =>
        String(b.dietDate || '').localeCompare(String(a.dietDate || ''))
      );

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
      const rawArr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.rows) ? parsed.rows : []);
      return rawArr.map(w => ({
        ...w,
        dietCount: parseInt(w.dietCount, 10) || 0
      }));
    } catch (e) {
      return [];
    }
  };

  // Compute Metrics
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
        const tDiet = 0;
        const tSelf = Number(rec.totalSelfFood) || 0;
        const tEgg = Number(rec.totalEgg) || 0;
        const uAt = rec.updatedAt ? `'${rec.updatedAt}'` : 'NULL';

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
          dietCount: 0,
          selfFoodCount: Number(w.selfFoodCount) || 0,
          eggRequiredCount: Number(w.eggCount) || 0,
          remarks: w.remarks || '',
          createdDateTime: rec.updatedAt || '-',
          lastUpdatedDateTime: rec.updatedAt || '-'
        }));

        return {
          dietDate: rec.dietDate,
          totalDietCount: 0,
          totalSelfFoodCount: Number(rec.totalSelfFood) || 0,
          totalEggCount: Number(rec.totalEgg) || 0,
          wardCount: wardRows.length,
          lastUpdatedDateTime: rec.updatedAt || '-',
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

        {/* Database Records Table Preview */}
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
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '190px', color: '#0f3b8c', fontWeight: 700 }}>Chilli Grinding Set Quantity</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', width: '190px', color: '#0f3b8c', fontWeight: 700 }}>Last Updated</th>
                </tr>
              </thead>
              <tbody>
                {manualRecords.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      No manual diet records found in database.
                    </td>
                  </tr>
                ) : (
                  manualRecords.map((rec, idx) => {
                    const isHighlighted = initialExpandedDate && rec.dietDate === initialExpandedDate;

                    return (
                      <tr key={rec.dietDate || idx} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: isHighlighted ? '#fef9c3' : (idx % 2 === 0 ? '#ffffff' : '#f8fafc') }}>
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
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontWeight: 800, color: '#b91c1c' }}>
                          {rec.chilliSetDisplay || '0 Sets (0.000 Kg)'}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.65rem', textAlign: 'center', fontSize: '0.85rem', color: '#64748b' }}>
                          {rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('en-IN') : '-'}
                        </td>
                      </tr>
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
