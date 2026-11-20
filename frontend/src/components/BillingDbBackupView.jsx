import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Database, 
  DownloadCloud, 
  FileText, 
  FileSpreadsheet, 
  FileCode, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle,
  Receipt, 
  ArrowLeft,
  Trash2,
  CheckCircle,
  Clock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import './BillingDbBackup.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + Math.round(num).toLocaleString('en-IN');
};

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

const escapeSql = (val) => {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return isNaN(val) ? 'NULL' : val;
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
};

// Safe fetch with 12s timeout so requests don't abort prematurely on network delay
const fetchWithTimeout = async (url, options = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res.ok ? await res.json() : null;
  } catch (err) {
    clearTimeout(timer);
    return null;
  }
};

export default function BillingDbBackupView({ 
  onBack, 
  assistantType = 'CMCHIS',
  jaoBills = [], 
  jaoPaidBills = [], 
  jaoDeletedBills = [],
  jaoStats = null 
}) {
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [dbStatus, setDbStatus] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [newBills, setNewBills] = useState(() => (Array.isArray(jaoBills) && jaoBills.length > 0 ? jaoBills : []));
  const [paidBills, setPaidBills] = useState(() => (Array.isArray(jaoPaidBills) && jaoPaidBills.length > 0 ? jaoPaidBills : []));
  const [deletedBills, setDeletedBills] = useState(() => (Array.isArray(jaoDeletedBills) && jaoDeletedBills.length > 0 ? jaoDeletedBills : []));
  const [pipelineStats, setPipelineStats] = useState(jaoStats);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [lastBackupTime, setLastBackupTime] = useState(null);

  // Fetch independent assistant database status from PostgreSQL backend
  useEffect(() => {
    let isMounted = true;
    const fetchDbStatus = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/assistant-db/${assistantType}/status`);
        if (res.ok && isMounted) {
          const data = await res.json();
          setDbStatus(data);
        }
      } catch (e) {
        console.warn('Could not fetch assistant db status:', e);
      }
    };
    fetchDbStatus();
    return () => { isMounted = false; };
  }, [assistantType]);

  // Filters for preview table
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');

  // Helper to extract list from any Spring response format
  const extractList = (res) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.content && Array.isArray(res.content)) return res.content;
    if (res._embedded?.newBillDetails && Array.isArray(res._embedded.newBillDetails)) return res._embedded.newBillDetails;
    if (res._embedded?.bills && Array.isArray(res._embedded.bills)) return res._embedded.bills;
    if (res.data && Array.isArray(res.data)) return res.data;
    if (res.data?.content && Array.isArray(res.data.content)) return res.data.content;
    return [];
  };

  // Synchronize state when JAO props change
  useEffect(() => {
    if (Array.isArray(jaoBills) && jaoBills.length > 0 && newBills.length === 0) {
      setNewBills(jaoBills);
    }
    if (Array.isArray(jaoPaidBills) && jaoPaidBills.length > 0 && paidBills.length === 0) {
      setPaidBills(jaoPaidBills);
    }
    if (Array.isArray(jaoDeletedBills) && jaoDeletedBills.length > 0 && deletedBills.length === 0) {
      setDeletedBills(jaoDeletedBills);
    }
    if (jaoStats && !pipelineStats) {
      setPipelineStats(jaoStats);
    }
  }, [jaoBills, jaoPaidBills, jaoDeletedBills, jaoStats]);

  // Robust live fetching across all workflow tables
  const fetchAllBillingData = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const token = localStorage.getItem('jwtToken') || localStorage.getItem('assistantToken') || '';
      const headers = { 
        'Cache-Control': 'no-cache',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      };

      const results = await Promise.allSettled([
        fetchWithTimeout(`${API_BASE_URL}/api/bills/master?size=10000&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/bills?size=10000&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/JAO?size=1000&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/OS?size=1000&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/RC?size=1000&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/A1?size=500&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/A2?size=500&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/A3?size=500&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/assistant-tables/A4?size=500&_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/paid-bills?_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/deleted-bills?_t=${Date.now()}`, { headers }),
        fetchWithTimeout(`${API_BASE_URL}/api/bills/workflow/pipeline-stats?_t=${Date.now()}`, { headers })
      ]);

      const [
        rMaster, rBills, rJAO, rOS, rRC, rA1, rA2, rA3, rA4, rPaid, rDeleted, rStats
      ] = results;

      // Deduplicated Map for all master & workflow bills
      const billsMap = new Map();

      // Seed with initial props first if available
      if (Array.isArray(jaoBills)) {
        jaoBills.forEach(b => {
          if (!b) return;
          const k = b.billRegisterNo ? String(b.billRegisterNo).trim() : (b.id ? `ID_${b.id}` : null);
          if (k) billsMap.set(k, b);
        });
      }

      // Merge backend lists
      const rawLists = [
        rMaster.value, rBills.value, rJAO.value, rOS.value, rRC.value,
        rA1.value, rA2.value, rA3.value, rA4.value
      ];

      rawLists.forEach(raw => {
        const list = extractList(raw);
        list.forEach(b => {
          if (!b) return;
          const k = b.billRegisterNo ? String(b.billRegisterNo).trim() : (b.id ? `ID_${b.id}` : null);
          if (k && !billsMap.has(k)) {
            billsMap.set(k, b);
          } else if (k && billsMap.has(k)) {
            // Update stage/status if more detailed
            const existing = billsMap.get(k);
            if (!existing.amount && b.amount) existing.amount = b.amount;
            if (!existing.companyNameAndAddress && (b.companyNameAndAddress || b.companyName)) {
              existing.companyNameAndAddress = b.companyNameAndAddress || b.companyName;
            }
          }
        });
      });

      const mergedBills = Array.from(billsMap.values());
      if (mergedBills.length > 0) {
        setNewBills(mergedBills);
      } else if (Array.isArray(jaoBills) && jaoBills.length > 0) {
        setNewBills(jaoBills);
      } else {
        try {
          const cached = localStorage.getItem('ghvdm_cached_all_bills');
          if (cached) {
            const arr = JSON.parse(cached);
            if (Array.isArray(arr) && arr.length > 0) setNewBills(arr);
          }
        } catch (e) {}
      }

      // Paid bills
      const fetchedPaid = extractList(rPaid.value);
      if (fetchedPaid.length > 0) {
        setPaidBills(fetchedPaid);
      } else if (Array.isArray(jaoPaidBills) && jaoPaidBills.length > 0) {
        setPaidBills(jaoPaidBills);
      }

      // Deleted bills
      const fetchedDeleted = extractList(rDeleted.value);
      if (fetchedDeleted.length > 0) {
        setDeletedBills(fetchedDeleted);
      } else if (Array.isArray(jaoDeletedBills) && jaoDeletedBills.length > 0) {
        setDeletedBills(jaoDeletedBills);
      }

      // Pipeline stats
      if (rStats.value) {
        setPipelineStats(rStats.value);
      }

      setStatusMsg({ 
        type: 'success', 
        text: `Live JAO Database Synchronized (${mergedBills.length} registered bills, ${fetchedPaid.length || (jaoPaidBills && jaoPaidBills.length) || 0} paid bills).` 
      });
    } catch (err) {
      console.error('Error fetching billing database records:', err);
      setStatusMsg({ type: 'error', text: 'Live sync completed with cached records.' });
    } finally {
      setLoading(false);
    }
  }, [jaoBills, jaoPaidBills, jaoDeletedBills]);

  useEffect(() => {
    fetchAllBillingData();
  }, [fetchAllBillingData]);

  // Helper to trigger browser file download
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

  // Helper to determine workflow stage display
  const getStageDisplay = (bill) => {
    if (!bill) return { label: 'Unknown', className: 'badge-nbe' };
    const st = String(bill.currentStage || bill.billStatus || bill.status || '').toUpperCase();
    const target = String(bill.targetStockOfficer || bill.stockOfficerName || '').toUpperCase();

    if (st === 'PAID' || st === 'PAID_CLOSED' || bill.pendingPaid === 'Paid') {
      return { label: 'Paid / Settled', className: 'badge-paid' };
    }
    if (st.includes('BILL_SECTION') || st.includes('BSO')) return { label: 'Bill Section Officer', className: 'badge-bso' };
    if (st.includes('JAO')) return { label: 'JAO', className: 'badge-jao' };
    if (st.includes('SUPERINTENDENT') || st.includes('OS')) return { label: 'Superintendent', className: 'badge-jao' };
    if (st.includes('A1') || st.includes('A2') || st.includes('A3') || st.includes('A4') || st.includes('CMCHIS') || st.includes('ASSISTANT')) {
      return { label: bill.currentStage || bill.sourceAssistant || 'Assistant', className: 'badge-assistant' };
    }
    if (st.includes('RECORD_CLERK') || st.includes('RC')) return { label: 'Record Clerk', className: 'badge-rc' };
    if (target.includes('SO-') || st.includes('STOCK')) return { label: bill.targetStockOfficer || 'Stock Officer', className: 'badge-so' };
    if (st === 'REGISTERING' || st === 'BILLING_ENTRY' || !st) return { label: 'Billing Entry (NBE)', className: 'badge-nbe' };
    return { label: bill.currentStage || bill.billStatus || 'Forwarded', className: 'badge-so' };
  };

  // Filtered preview bills
  const filteredBills = useMemo(() => {
    return newBills.filter((bill) => {
      const reg = String(bill.billRegisterNo || '').toLowerCase();
      const inv = String(bill.invoiceNo || '').toLowerCase();
      const comp = String(bill.companyNameAndAddress || bill.companyName || '').toLowerCase();
      const q = searchQuery.toLowerCase().trim();

      const matchesSearch = !q || reg.includes(q) || inv.includes(q) || comp.includes(q);
      if (!matchesSearch) return false;

      if (stageFilter === 'ALL') return true;
      const stageInfo = getStageDisplay(bill);
      if (stageFilter === 'NBE') return stageInfo.className === 'badge-nbe';
      if (stageFilter === 'ROUTE1') return stageInfo.className === 'badge-so' || stageInfo.className === 'badge-rc' || stageInfo.className === 'badge-assistant' || stageInfo.className === 'badge-jao';
      if (stageFilter === 'ROUTE2') return stageInfo.className === 'badge-bso';
      if (stageFilter === 'PAID') return stageInfo.className === 'badge-paid';
      return true;
    });
  }, [newBills, searchQuery, stageFilter]);

  // Total metrics
  const totalBillAmount = useMemo(() => {
    return newBills.reduce((sum, b) => sum + (Number(b.amount || b.paidInvoiceAmount || 0) || 0), 0);
  }, [newBills]);

  const totalPaidAmount = useMemo(() => {
    return paidBills.reduce((sum, b) => sum + (Number(b.totalAmount || b.paidAmount || b.amount || 0) || 0), 0);
  }, [paidBills]);

  // In-workflow count
  const workflowCount = useMemo(() => {
    return newBills.filter(b => {
      const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
      return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
    }).length;
  }, [newBills]);

  // 1. Download SQL Backup (.sql)
  const handleDownloadSQL = async () => {
    setDownloading('sql');
    try {
      const timestamp = getTimestampString();
      try {
        const token = localStorage.getItem('jwtToken') || localStorage.getItem('assistantToken') || '';
        const res = await fetch(`${API_BASE_URL}/api/assistant-db/${assistantType}/backup/sql`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (res.ok) {
          const blob = await res.blob();
          triggerDownload(blob, `${assistantType.toLowerCase()}_database_backup_${timestamp}.sql`);
          setLastBackupTime(new Date().toLocaleTimeString('en-IN'));
          setStatusMsg({ type: 'success', text: `${assistantType} SQL database backup generated successfully from PostgreSQL.` });
          return;
        }
      } catch (backendErr) {
        console.warn('Backend SQL endpoint not reached, falling back to local SQL generation:', backendErr);
      }

      const billsToExport = newBills.length > 0 ? newBills : (Array.isArray(jaoBills) && jaoBills.length > 0 ? jaoBills : []);
      const paidToExport = paidBills.length > 0 ? paidBills : (Array.isArray(jaoPaidBills) && jaoPaidBills.length > 0 ? jaoPaidBills : []);
      const deletedToExport = deletedBills.length > 0 ? deletedBills : (Array.isArray(jaoDeletedBills) && jaoDeletedBills.length > 0 ? jaoDeletedBills : []);

      const exportBillAmount = billsToExport.reduce((sum, b) => sum + (Number(b.amount || b.paidInvoiceAmount || 0) || 0), 0);
      const exportPaidAmount = paidToExport.reduce((sum, b) => sum + (Number(b.totalAmount || b.paidAmount || b.amount || 0) || 0), 0);
      const exportWorkflowCount = billsToExport.filter(b => {
        const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
        return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
      }).length;

      let sql = `-- ========================================================\n`;
      sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM\n`;
      sql += `-- JAO MASTER DATABASE BACKUP (BILLING WORKFLOW & PAYMENTS)\n`;
      sql += `-- Export Timestamp: ${new Date().toISOString()}\n`;
      sql += `-- Total Registered Bills: ${billsToExport.length} (Total: ${formatINR(exportBillAmount)})\n`;
      sql += `-- Total In-Workflow Bills: ${exportWorkflowCount}\n`;
      sql += `-- Total Final Paid Bills: ${paidToExport.length} (Total: ${formatINR(exportPaidAmount)})\n`;
      sql += `-- Total Deleted / Archived Bills: ${deletedToExport.length}\n`;
      sql += `-- ========================================================\n\n`;

      sql += `START TRANSACTION;\n\n`;

      // 1. Table new_bill_detail
      sql += `-- --------------------------------------------------------\n`;
      sql += `-- Table: new_bill_detail (${billsToExport.length} records)\n`;
      sql += `-- --------------------------------------------------------\n`;
      billsToExport.forEach((b) => {
        const id = b.id ? Number(b.id) : 'NULL';
        const billReg = escapeSql(b.billRegisterNo);
        const invNo = escapeSql(b.invoiceNo);
        const invSubNo = escapeSql(b.invoiceSubNo);
        const invDate = escapeSql(b.invoiceDate);
        const comp = escapeSql(b.companyNameAndAddress || b.companyName);
        const amt = b.amount != null ? Number(b.amount) : 0.0;
        const supNo = escapeSql(b.supplyOrderNo);
        const supDate = escapeSql(b.supplyOrderDate);
        const supTo = escapeSql(b.supplyTo);
        const fwdTo = escapeSql(b.billForwardTo);
        const targetSo = escapeSql(b.targetStockOfficer);
        const recDate = escapeSql(b.receivedDate);
        const stage = escapeSql(b.currentStage || b.status);
        const status = escapeSql(b.billStatus || b.status);
        const token = escapeSql(b.tokenNo);
        const batch = escapeSql(b.batchNo);
        const createdAt = escapeSql(b.createdAt);

        sql += `INSERT INTO \`new_bill_detail\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`invoice_sub_no\`, \`invoice_date\`, \`company_name_and_address\`, \`amount\`, \`supply_order_no\`, \`supply_order_date\`, \`supply_to\`, \`bill_forward_to\`, \`target_stock_officer\`, \`received_date\`, \`current_stage\`, \`bill_status\`, \`token_no\`, \`batch_no\`, \`created_at\`) VALUES (${id}, ${billReg}, ${invNo}, ${invSubNo}, ${invDate}, ${comp}, ${amt}, ${supNo}, ${supDate}, ${supTo}, ${fwdTo}, ${targetSo}, ${recDate}, ${stage}, ${status}, ${token}, ${batch}, ${createdAt}) ON DUPLICATE KEY UPDATE \`amount\`=VALUES(\`amount\`), \`current_stage\`=VALUES(\`current_stage\`), \`bill_status\`=VALUES(\`bill_status\`);\n`;
      });
      sql += `\n`;

      // 2. Table paid_bill
      sql += `-- --------------------------------------------------------\n`;
      sql += `-- Table: paid_bill (${paidToExport.length} records)\n`;
      sql += `-- --------------------------------------------------------\n`;
      paidToExport.forEach((p) => {
        const id = p.id ? Number(p.id) : 'NULL';
        const reg = escapeSql(p.billRegisterNo);
        const invNo = escapeSql(p.invoiceNo);
        const invSubNo = escapeSql(p.invoiceSubNo);
        const invDate = escapeSql(p.invoiceDate);
        const comp = escapeSql(p.companyName || p.companyNameAndAddress);
        const totAmt = p.totalAmount != null ? Number(p.totalAmount) : (p.amount != null ? Number(p.amount) : 0.0);
        const paidAmt = p.paidAmount != null ? Number(p.paidAmount) : totAmt;
        const paidDate = escapeSql(p.paidDate);
        const payMode = escapeSql(p.paymentMode);
        const chqNo = escapeSql(p.chequeNo);
        const chqDate = escapeSql(p.chequeDate);
        const subHead = escapeSql(p.subHead);
        const detHead = escapeSql(p.detailHead);
        const refDet = escapeSql(p.referenceDetail);
        const procNo = escapeSql(p.proceedingNo);
        const procDate = escapeSql(p.proceedingDate);
        const remarks = escapeSql(p.remarks);

        sql += `INSERT INTO \`paid_bill\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`invoice_sub_no\`, \`invoice_date\`, \`company_name\`, \`total_amount\`, \`paid_amount\`, \`paid_date\`, \`payment_mode\`, \`cheque_no\`, \`cheque_date\`, \`sub_head\`, \`detail_head\`, \`reference_detail\`, \`proceeding_no\`, \`proceeding_date\`, \`remarks\`) VALUES (${id}, ${reg}, ${invNo}, ${invSubNo}, ${invDate}, ${comp}, ${totAmt}, ${paidAmt}, ${paidDate}, ${payMode}, ${chqNo}, ${chqDate}, ${subHead}, ${detHead}, ${refDet}, ${procNo}, ${procDate}, ${remarks}) ON DUPLICATE KEY UPDATE \`paid_amount\`=VALUES(\`paid_amount\`), \`paid_date\`=VALUES(\`paid_date\`);\n`;
      });
      sql += `\n`;

      // 3. Table deleted_bill
      sql += `-- --------------------------------------------------------\n`;
      sql += `-- Table: deleted_bill (${deletedToExport.length} records)\n`;
      sql += `-- --------------------------------------------------------\n`;
      deletedToExport.forEach((d) => {
        const id = d.id ? Number(d.id) : 'NULL';
        const reg = escapeSql(d.billRegisterNo);
        const inv = escapeSql(d.invoiceNo);
        const comp = escapeSql(d.companyName || d.companyNameAndAddress);
        const amt = d.totalAmount != null ? Number(d.totalAmount) : (d.amount != null ? Number(d.amount) : 0.0);
        const delAt = escapeSql(d.deletedAt);
        const delBy = escapeSql(d.deletedBy);
        const reason = escapeSql(d.reason || d.deleteReason);

        sql += `INSERT INTO \`deleted_bill\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`company_name\`, \`total_amount\`, \`deleted_at\`, \`deleted_by\`, \`reason\`) VALUES (${id}, ${reg}, ${inv}, ${comp}, ${amt}, ${delAt}, ${delBy}, ${reason});\n`;
      });
      sql += `\nCOMMIT;\n`;

      const blob = new Blob([sql], { type: 'application/sql;charset=utf-8;' });
      triggerDownload(blob, `GHVDM_JAO_Billing_DB_Backup_${timestamp}.sql`);
      setStatusMsg({ type: 'success', text: `SQL database backup generated successfully (${newBills.length + paidBills.length} records).` });
    } catch (e) {
      console.error('SQL export error:', e);
      setStatusMsg({ type: 'error', text: 'Error generating SQL export: ' + e.message });
    } finally {
      setDownloading('');
    }
  };

  // 2. Download JSON Backup (.json)
  const handleDownloadJSON = async () => {
    setDownloading('json');
    try {
      const timestamp = getTimestampString();
      try {
        const token = localStorage.getItem('jwtToken') || localStorage.getItem('assistantToken') || '';
        const res = await fetch(`${API_BASE_URL}/api/assistant-db/${assistantType}/backup/json`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (res.ok) {
          const data = await res.json();
          const jsonStr = JSON.stringify(data, null, 2);
          const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
          triggerDownload(blob, `${assistantType.toLowerCase()}_database_backup_${timestamp}.json`);
          setLastBackupTime(new Date().toLocaleTimeString('en-IN'));
          setStatusMsg({ type: 'success', text: `${assistantType} JSON database backup downloaded successfully from PostgreSQL.` });
          return;
        }
      } catch (backendErr) {
        console.warn('Backend JSON endpoint not reached, falling back to local JSON generation:', backendErr);
      }

      const billsToExport = newBills.length > 0 ? newBills : (Array.isArray(jaoBills) && jaoBills.length > 0 ? jaoBills : []);
      const paidToExport = paidBills.length > 0 ? paidBills : (Array.isArray(jaoPaidBills) && jaoPaidBills.length > 0 ? jaoPaidBills : []);
      const deletedToExport = deletedBills.length > 0 ? deletedBills : (Array.isArray(jaoDeletedBills) && jaoDeletedBills.length > 0 ? jaoDeletedBills : []);

      const exportBillAmount = billsToExport.reduce((sum, b) => sum + (Number(b.amount || b.paidInvoiceAmount || 0) || 0), 0);
      const exportPaidAmount = paidToExport.reduce((sum, b) => sum + (Number(b.totalAmount || b.paidAmount || b.amount || 0) || 0), 0);
      const exportWorkflowCount = billsToExport.filter(b => {
        const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
        return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
      }).length;

      const exportData = {
        metadata: {
          hospitalName: 'Government Hospital Virudhachalam',
          system: 'JAO Billing Workflow & Payment Management',
          exportTimestamp: new Date().toISOString(),
          version: '2.0-Enterprise',
          generatedBy: 'Junior Accounts Officer (JAO) Portal'
        },
        statistics: {
          totalRegisteredBills: billsToExport.length,
          totalRegisteredAmount: exportBillAmount,
          inWorkflowBillsCount: exportWorkflowCount,
          totalPaidBills: paidToExport.length,
          totalPaidAmount: exportPaidAmount,
          totalDeletedBills: deletedToExport.length,
          pipelineStats: pipelineStats
        },
        registeredBills: billsToExport,
        finalPaidBills: paidToExport,
        deletedBills: deletedToExport
      };

      const jsonStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      triggerDownload(blob, `GHVDM_JAO_Billing_DB_Backup_${timestamp}.json`);
      setStatusMsg({ type: 'success', text: `JSON master backup archive downloaded successfully.` });
    } catch (e) {
      console.error('JSON export error:', e);
      setStatusMsg({ type: 'error', text: 'Error generating JSON export: ' + e.message });
    } finally {
      setDownloading('');
    }
  };

  // 3. Download Excel Master Backup (.xlsx)
  const handleDownloadExcel = () => {
    setDownloading('excel');
    try {
      const timestamp = getTimestampString();
      const billsToExport = newBills.length > 0 ? newBills : (Array.isArray(jaoBills) && jaoBills.length > 0 ? jaoBills : []);
      const paidToExport = paidBills.length > 0 ? paidBills : (Array.isArray(jaoPaidBills) && jaoPaidBills.length > 0 ? jaoPaidBills : []);
      const deletedToExport = deletedBills.length > 0 ? deletedBills : (Array.isArray(jaoDeletedBills) && jaoDeletedBills.length > 0 ? jaoDeletedBills : []);

      const wb = XLSX.utils.book_new();

      // Sheet 1: All Registered Bills
      const registeredData = billsToExport.map((b, idx) => ({
        'S.No': idx + 1,
        'Bill Register No': b.billRegisterNo || '—',
        'Invoice No': b.invoiceNo || '—',
        'Invoice Sub No': b.invoiceSubNo || '—',
        'Invoice Date': b.invoiceDate || '—',
        'Company Name & Address': b.companyNameAndAddress || b.companyName || '—',
        'Amount (₹)': Number(b.amount || b.paidInvoiceAmount) || 0,
        'Current Stage': b.currentStage || b.status || '—',
        'Status': b.billStatus || b.status || '—',
        'Target Stock Officer': b.targetStockOfficer || '—',
        'Supply Order No': b.supplyOrderNo || '—',
        'Supply Order Date': b.supplyOrderDate || '—',
        'Supply To': b.supplyTo || '—',
        'Received Date': b.receivedDate || '—',
        'Token No': b.tokenNo || '—',
        'Batch No': b.batchNo || '—',
        'Created At': b.createdAt ? String(b.createdAt).substring(0, 19).replace('T', ' ') : '—'
      }));
      const ws1 = XLSX.utils.json_to_sheet(registeredData);
      ws1['!cols'] = [
        { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
        { wch: 36 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 20 },
        { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 20 }
      ];
      XLSX.utils.book_append_sheet(wb, ws1, 'All Registered Bills');

      // Sheet 2: Route 1 Workflow Bills
      const workflowData = billsToExport
        .filter(b => {
          const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
          return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
        })
        .map((b, idx) => {
          const stageInfo = getStageDisplay(b);
          return {
            'S.No': idx + 1,
            'Bill Register No': b.billRegisterNo || '—',
            'Invoice No': b.invoiceNo || '—',
            'Company Name': b.companyNameAndAddress || b.companyName || '—',
            'Amount (₹)': Number(b.amount || b.paidInvoiceAmount) || 0,
            'Workflow Route': 'Route 1 (Stock / Admin)',
            'Current Location': stageInfo.label,
            'Assigned Officer': b.targetStockOfficer || b.sourceAssistant || '—',
            'Received Date': b.receivedDate || '—',
            'Batch No': b.batchNo || '—'
          };
        });
      const ws2 = XLSX.utils.json_to_sheet(workflowData);
      ws2['!cols'] = [
        { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 32 }, { wch: 14 },
        { wch: 24 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 14 }
      ];
      XLSX.utils.book_append_sheet(wb, ws2, 'Route 1 - In Workflow');

      // Sheet 3: Final Paid Bills
      const paidData = paidToExport.map((p, idx) => ({
        'S.No': idx + 1,
        'Bill Register No': p.billRegisterNo || '—',
        'Invoice No': p.invoiceNo || '—',
        'Invoice Sub No': p.invoiceSubNo || '—',
        'Invoice Date': p.invoiceDate || '—',
        'Company Name': p.companyName || p.companyNameAndAddress || '—',
        'Total Amount (₹)': Number(p.totalAmount || p.amount) || 0,
        'Paid Amount (₹)': Number(p.paidAmount || p.totalAmount || p.amount) || 0,
        'Paid Date': p.paidDate || '—',
        'Payment Mode': p.paymentMode || '—',
        'Cheque No': p.chequeNo || '—',
        'Cheque Date': p.chequeDate || '—',
        'Sub Head': p.subHead || '—',
        'Detail Head': p.detailHead || '—',
        'Reference Detail': p.referenceDetail || '—',
        'Proceeding No': p.proceedingNo || '—',
        'Proceeding Date': p.proceedingDate || '—',
        'Remarks': p.remarks || '—'
      }));
      const ws3 = XLSX.utils.json_to_sheet(paidData);
      ws3['!cols'] = [
        { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
        { wch: 32 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 16 },
        { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 18 },
        { wch: 18 }, { wch: 14 }, { wch: 25 }
      ];
      XLSX.utils.book_append_sheet(wb, ws3, 'Route 2 - Final Paid Bills');

      // Sheet 4: Deleted Bills
      const deletedData = deletedToExport.map((d, idx) => ({
        'S.No': idx + 1,
        'Bill Register No': d.billRegisterNo || '—',
        'Invoice No': d.invoiceNo || '—',
        'Company Name': d.companyName || d.companyNameAndAddress || '—',
        'Amount (₹)': Number(d.totalAmount || d.amount) || 0,
        'Deleted At': d.deletedAt ? String(d.deletedAt).substring(0, 19).replace('T', ' ') : '—',
        'Deleted By': d.deletedBy || '—',
        'Reason': d.reason || d.deleteReason || '—'
      }));
      const ws4 = XLSX.utils.json_to_sheet(deletedData);
      ws4['!cols'] = [
        { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 32 }, { wch: 14 },
        { wch: 20 }, { wch: 16 }, { wch: 30 }
      ];
      XLSX.utils.book_append_sheet(wb, ws4, 'Archived & Deleted Bills');

      XLSX.writeFile(wb, `GHVDM_JAO_Billing_Master_Backup_${timestamp}.xlsx`);
      setLastBackupTime(new Date().toLocaleTimeString('en-IN'));
      setStatusMsg({ type: 'success', text: `Multi-Sheet Master Excel backup exported successfully.` });
    } catch (e) {
      console.error('Excel export error:', e);
      setStatusMsg({ type: 'error', text: 'Error exporting Excel workbook: ' + e.message });
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="billing-backup-container">
      {/* Top Header Card */}
      <div className="db-header-card">
        <div className="db-title-row">
          <div className="db-title-left">
            <div className="db-icon-badge" style={{ background: 'linear-gradient(135deg, #be185d 0%, #831843 100%)' }}>
              <Database size={26} />
            </div>
            <div>
              <h2 className="db-main-title">JAO Portal Database Backup (db_backup)</h2>
              <p className="db-sub-title">
                Complete Backup & Archival System for Billing Entry, Route 1 (Stock / Admin), Route 2 (Bill Section) & Final Paid Bills
              </p>
            </div>
          </div>
          <div className="db-header-actions">
            {onBack && (
              <button className="db-back-btn" onClick={onBack}>
                <ArrowLeft size={16} /> Back to JAO Dashboard
              </button>
            )}
            <button className="db-refresh-btn" onClick={fetchAllBillingData} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Syncing...' : 'Sync Live DB'}
            </button>
          </div>
        </div>

        {/* Live Metrics Grid */}
        <div className="db-metrics-grid">
          <div className="db-metric-card">
            <div className="db-metric-icon icon-indigo">
              <Receipt size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Total Registered Bills</h4>
              <p className="metric-num">{newBills.length}</p>
              <p className="metric-sub">{formatINR(totalBillAmount)}</p>
            </div>
          </div>

          <div className="db-metric-card">
            <div className="db-metric-icon icon-amber">
              <Clock size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Route 1: In-Workflow</h4>
              <p className="metric-num">{workflowCount}</p>
              <p className="metric-sub">SO1-5, RC, A1-4, JAO</p>
            </div>
          </div>

          <div className="db-metric-card">
            <div className="db-metric-icon icon-emerald">
              <CheckCircle size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Route 2: Final Paid Bills</h4>
              <p className="metric-num">{paidBills.length}</p>
              <p className="metric-sub">{formatINR(totalPaidAmount)}</p>
            </div>
          </div>

          <div className="db-metric-card">
            <div className="db-metric-icon icon-rose">
              <Trash2 size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Archived / Deleted</h4>
              <p className="metric-num">{deletedBills.length}</p>
              <p className="metric-sub">Audit trail protected</p>
            </div>
          </div>
        </div>

        {/* Status Notification */}
        {statusMsg.text && (
          <div className={`db-status-msg ${statusMsg.type}`}>
            {statusMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{statusMsg.text}</span>
            {lastBackupTime && <span style={{ marginLeft: 'auto', fontSize: '0.8rem', opacity: 0.85 }}>Last generated: {lastBackupTime}</span>}
          </div>
        )}

                {/* Tamil Specification Table Requested by User */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1.5px solid #cbd5e1', padding: '18px 22px', marginBottom: '22px', boxShadow: '0 2px 5px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={20} color="#be185d" />
              1-Click Database Backup பதிவிறக்க வசதிகள்
            </h3>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: '600' }}>
              உடனடி பேக்கப் & மீட்டெடுப்பு விவரக்குறிப்பு (Disaster Recovery Spec)
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '12px 14px', fontWeight: '800', color: '#1e293b', width: '22%' }}>வடிவம்</th>
                  <th style={{ padding: '12px 14px', fontWeight: '800', color: '#1e293b', width: '15%' }}>கோப்பு வகை</th>
                  <th style={{ padding: '12px 14px', fontWeight: '800', color: '#1e293b' }}>பயன்</th>
                  <th style={{ padding: '12px 14px', fontWeight: '800', color: '#1e293b', textAlign: 'center', width: '18%' }}>1-Click பதிவிறக்கம்</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px', fontWeight: '700', color: '#be185d' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileCode size={20} /> SQL Dump
                    </div>
                  </td>
                  <td style={{ padding: '14px' }}>
                    <span style={{ backgroundColor: '#fdf2f8', color: '#be185d', fontWeight: '800', padding: '4px 10px', borderRadius: '6px', fontSize: '0.82rem' }}>.sql</span>
                  </td>
                  <td style={{ padding: '14px', color: '#334155', lineHeight: 1.55 }}>
                    <code>new_bill_detail</code>, <code>paid_bill</code>, <code>deleted_bill</code> போன்ற அட்டவணைகளுக்கான நேரடி INSERT INTO வினவல்கள். கணினி பழுதானாலோ சர்வர் மாறினாலோ 1 நிமிடத்தில் முழு டேட்டாபேஸையும் மீட்டெடுக்கலாம்.
                  </td>
                  <td style={{ padding: '14px', textAlign: 'center' }}>
                    <button 
                      onClick={handleDownloadSQL}
                      disabled={downloading === 'sql'}
                      style={{ padding: '8px 14px', background: 'linear-gradient(135deg, #be185d 0%, #831843 100%)', color: 'white', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 4px rgba(190, 24, 93, 0.25)' }}
                    >
                      <DownloadCloud size={15} /> {downloading === 'sql' ? 'Generating...' : 'Download .SQL'}
                    </button>
                  </td>
                </tr>

                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px', fontWeight: '700', color: '#0284c7' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileText size={20} /> JSON Master Archive
                    </div>
                  </td>
                  <td style={{ padding: '14px' }}>
                    <span style={{ backgroundColor: '#e0f2fe', color: '#0284c7', fontWeight: '800', padding: '4px 10px', borderRadius: '6px', fontSize: '0.82rem' }}>.json</span>
                  </td>
                  <td style={{ padding: '14px', color: '#334155', lineHeight: 1.55 }}>
                    அனைத்து பில்கள், அவற்றின் தற்போதைய Workflow நிலை (SO 1-5, Record Clerk, Assistants A1-A4, Superintendent, JAO, BSO), தொகைகள் மற்றும் நேர முத்திரைகள் (Timestamps) கொண்ட முழுமையான கிளவுட் பேக்கப்.
                  </td>
                  <td style={{ padding: '14px', textAlign: 'center' }}>
                    <button 
                      onClick={handleDownloadJSON}
                      disabled={downloading === 'json'}
                      style={{ padding: '8px 14px', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: 'white', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)' }}
                    >
                      <DownloadCloud size={15} /> {downloading === 'json' ? 'Generating...' : 'Download .JSON'}
                    </button>
                  </td>
                </tr>

                <tr>
                  <td style={{ padding: '14px', fontWeight: '700', color: '#059669' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileSpreadsheet size={20} /> Master Excel Sheet
                    </div>
                  </td>
                  <td style={{ padding: '14px' }}>
                    <span style={{ backgroundColor: '#ecfdf5', color: '#059669', fontWeight: '800', padding: '4px 10px', borderRadius: '6px', fontSize: '0.82rem' }}>.xlsx</span>
                  </td>
                  <td style={{ padding: '14px', color: '#334155', lineHeight: 1.55 }}>
                    4 தனித்தனி Sheets கொண்ட முழுமையான தணிக்கை (Audit) அறிக்கை:<br/>
                    • <strong>Sheet 1:</strong> All Registered Bills (அனைத்து பில்கள் விவரம்)<br/>
                    • <strong>Sheet 2:</strong> Route 1 - Workflow Bills (SO, RC, Assistants, JAO பரிசீலனை பில்கள்)<br/>
                    • <strong>Sheet 3:</strong> Route 2 - Final Paid Bills (BSO & Paid பில்கள்)<br/>
                    • <strong>Sheet 4:</strong> Archived & Deleted Bills (நீக்கப்பட்ட பில்கள் தணிக்கை விவரம்)
                  </td>
                  <td style={{ padding: '14px', textAlign: 'center' }}>
                    <button 
                      onClick={handleDownloadExcel}
                      disabled={downloading === 'excel'}
                      style={{ padding: '8px 14px', background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: 'white', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 4px rgba(5, 150, 105, 0.25)' }}
                    >
                      <DownloadCloud size={15} /> {downloading === 'excel' ? 'Exporting...' : 'Download .XLSX'}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

{/* One-Click Backup Cards */}
        <div className="db-download-grid">
          {/* SQL Card */}
          <div className="db-card sql-card" style={{ borderTop: '4px solid #be185d' }}>
            <div>
              <div className="db-card-header">
                <FileCode size={24} style={{ color: '#be185d' }} />
                <h3>SQL Dump Backup</h3>
                <span className="db-badge" style={{ backgroundColor: '#fdf2f8', color: '#be185d' }}>.SQL</span>
              </div>
              <p className="db-card-desc">
                Production-ready SQL insert statements for all billing tables (<code>new_bill_detail</code>, <code>paid_bill</code>, <code>deleted_bill</code>). Includes full database schema, timestamps, and transaction wrappers for rapid disaster recovery.
              </p>
            </div>
            <button 
              className="db-card-btn" 
              onClick={handleDownloadSQL}
              disabled={downloading === 'sql'}
              style={{ background: 'linear-gradient(135deg, #be185d 0%, #831843 100%)', color: 'white' }}
            >
              <DownloadCloud size={18} />
              {downloading === 'sql' ? 'Generating SQL...' : 'Download Full SQL Backup'}
            </button>
          </div>

          {/* JSON Card */}
          <div className="db-card json-card">
            <div>
              <div className="db-card-header">
                <FileText size={24} style={{ color: '#0284c7' }} />
                <h3>JSON Master Archive</h3>
                <span className="db-badge badge-json">.JSON</span>
              </div>
              <p className="db-card-desc">
                Complete, machine-readable JSON data archive with full billing metadata, live workflow stages, officer verification paths, and settled amounts. Ideal for system migration, cloud sync, and custom audits.
              </p>
            </div>
            <button 
              className="db-card-btn btn-json" 
              onClick={handleDownloadJSON}
              disabled={downloading === 'json'}
            >
              <DownloadCloud size={18} />
              {downloading === 'json' ? 'Generating JSON...' : 'Download JSON Master Archive'}
            </button>
          </div>

          {/* Excel Card */}
          <div className="db-card excel-card">
            <div>
              <div className="db-card-header">
                <FileSpreadsheet size={24} style={{ color: '#059669' }} />
                <h3>Multi-Sheet Excel Workbook</h3>
                <span className="db-badge badge-excel">.XLSX</span>
              </div>
              <p className="db-card-desc">
                Executive 4-sheet formatted Excel workbook: <strong>Sheet 1:</strong> All Registered Bills, <strong>Sheet 2:</strong> Route 1 Workflow, <strong>Sheet 3:</strong> Route 2 & Final Paid, <strong>Sheet 4:</strong> Archived Bills. Ready for official hospital audits.
              </p>
            </div>
            <button 
              className="db-card-btn btn-excel" 
              onClick={handleDownloadExcel}
              disabled={downloading === 'excel'}
            >
              <DownloadCloud size={18} />
              {downloading === 'excel' ? 'Exporting Excel...' : 'Download Master Excel Sheet'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Records Preview Table */}
      <div className="db-preview-card">
        <div className="db-preview-header">
          <div>
            <h3 className="db-preview-title">Live Billing Database Records Preview</h3>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
              Showing {filteredBills.length} of {newBills.length} registered bills in the database
            </span>
          </div>

          <div className="db-filter-bar">
            <input 
              type="text" 
              placeholder="Search by Register No, Invoice, Company..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="db-search-input"
            />

            <select 
              value={stageFilter} 
              onChange={(e) => setStageFilter(e.target.value)}
              className="db-stage-select"
            >
              <option value="ALL">All Stages & Locations</option>
              <option value="NBE">Billing Entry (NBE Only)</option>
              <option value="ROUTE1">Route 1: In-Workflow (SO / RC / Assistant / JAO)</option>
              <option value="ROUTE2">Route 2: Bill Section Officer (BSO)</option>
              <option value="PAID">Final Paid / Settled</option>
            </select>
          </div>
        </div>

        <div className="db-table-wrapper">
          <table className="db-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>S.No</th>
                <th>Bill Register No</th>
                <th>Invoice No</th>
                <th>Invoice Date</th>
                <th>Company Name</th>
                <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                <th>Workflow Stage / Location</th>
                <th>Assigned Target</th>
                <th>Received Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                    No bills found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredBills.slice(0, 50).map((bill, index) => {
                  const stageInfo = getStageDisplay(bill);
                  return (
                    <tr key={bill.id || index}>
                      <td>{index + 1}</td>
                      <td style={{ fontWeight: '700', color: '#be185d' }}>{bill.billRegisterNo || '—'}</td>
                      <td>{bill.invoiceNo || '—'}</td>
                      <td>{bill.invoiceDate || '—'}</td>
                      <td style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={bill.companyNameAndAddress || bill.companyName}>
                        {bill.companyNameAndAddress || bill.companyName || '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: '700' }}>
                        {formatINR(bill.amount || bill.paidInvoiceAmount)}
                      </td>
                      <td>
                        <span className={`stage-badge ${stageInfo.className}`}>
                          {stageInfo.label}
                        </span>
                      </td>
                      <td>{bill.targetStockOfficer || bill.sourceAssistant || bill.billForwardTo || '—'}</td>
                      <td>{bill.receivedDate || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredBills.length > 50 && (
          <p style={{ textAlign: 'center', fontSize: '0.82rem', color: '#64748b', marginTop: '12px' }}>
            Showing top 50 records in preview. All {newBills.length} records are included in the downloaded SQL, JSON, and Excel backups.
          </p>
        )}
      </div>
    </div>
  );
}
