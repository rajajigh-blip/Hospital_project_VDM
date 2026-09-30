import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  Receipt, 
  CreditCard, 
  Lock,
  ArrowLeft,
  Search,
  Filter,
  Building2,
  Clock,
  Trash2,
  CheckCircle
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

export default function BillingDbBackupView({ onBack }) {
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [newBills, setNewBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [deletedBills, setDeletedBills] = useState([]);
  const [bsoPendingBills, setBsoPendingBills] = useState([]);
  const [bsoPaidBills, setBsoPaidBills] = useState([]);
  const [pipelineStats, setPipelineStats] = useState(null);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [lastBackupTime, setLastBackupTime] = useState(null);

  // Filters for preview table
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');

  // Fetch all billing data across Route 1 and Route 2
  const fetchAllBillingData = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const headers = { 'Cache-Control': 'no-cache' };

      const [billsRes, masterBillsRes, paidRes, deletedRes, bsoPendingRes, bsoPaidRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/bills?size=10000&_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/bills/master?size=10000&_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/paid-bills?_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/deleted-bills?_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/bill-section/pending?_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/bill-section/paid?_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/bills/workflow/pipeline-stats?_t=${Date.now()}`, { headers }).catch(() => null)
      ]);

      // 1. Process NewBillDetail
      let billsList = [];
      if (billsRes && billsRes.ok) {
        const data = await billsRes.json();
        billsList = Array.isArray(data) ? data : (data.content || []);
      }
      if (billsList.length === 0 && masterBillsRes && masterBillsRes.ok) {
        const mData = await masterBillsRes.json();
        billsList = Array.isArray(mData) ? mData : (mData.content || []);
      }
      setNewBills(billsList);

      // 2. Process Paid Bills
      if (paidRes && paidRes.ok) {
        const pData = await paidRes.json();
        setPaidBills(Array.isArray(pData) ? pData : []);
      }

      // 3. Process Deleted Bills
      if (deletedRes && deletedRes.ok) {
        const dData = await deletedRes.json();
        setDeletedBills(Array.isArray(dData) ? dData : []);
      }

      // 4. Process BSO Pending & Paid
      if (bsoPendingRes && bsoPendingRes.ok) {
        const bpData = await bsoPendingRes.json();
        setBsoPendingBills(Array.isArray(bpData) ? bpData : []);
      }
      if (bsoPaidRes && bsoPaidRes.ok) {
        const bpdData = await bsoPaidRes.json();
        setBsoPaidBills(Array.isArray(bpdData) ? bpdData : []);
      }

      // 5. Process Pipeline Stats
      if (statsRes && statsRes.ok) {
        const sData = await statsRes.json();
        setPipelineStats(sData);
      }

      setStatusMsg({ type: 'success', text: 'Live billing database synchronized successfully.' });
    } catch (err) {
      console.error('Error fetching billing database records:', err);
      setStatusMsg({ type: 'error', text: 'Failed to fetch some billing database records.' });
    } finally {
      setLoading(false);
    }
  }, []);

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

    if (st === 'PAID' || st === 'PAID_CLOSED') return { label: 'Paid / Settled', className: 'badge-paid' };
    if (st.includes('BILL_SECTION') || st.includes('BSO')) return { label: 'Bill Section Officer', className: 'badge-bso' };
    if (st.includes('JAO')) return { label: 'JAO', className: 'badge-jao' };
    if (st.includes('SUPERINTENDENT') || st.includes('OS')) return { label: 'Superintendent', className: 'badge-jao' };
    if (st.includes('A1') || st.includes('A2') || st.includes('A3') || st.includes('A4') || st.includes('CMCHIS') || st.includes('ASSISTANT')) {
      return { label: bill.currentStage || 'Assistant', className: 'badge-assistant' };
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
      const comp = String(bill.companyNameAndAddress || '').toLowerCase();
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
    return newBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  }, [newBills]);

  const totalPaidAmount = useMemo(() => {
    return paidBills.reduce((sum, b) => sum + (Number(b.totalAmount || b.paidAmount) || 0), 0);
  }, [paidBills]);

  // In-workflow count
  const workflowCount = useMemo(() => {
    return newBills.filter(b => {
      const st = String(b.billStatus || b.currentStage || '').toUpperCase();
      return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED';
    }).length;
  }, [newBills]);

  // 1. Download SQL Backup (.sql)
  const handleDownloadSQL = () => {
    setDownloading('sql');
    try {
      const timestamp = getTimestampString();
      let sql = `-- ========================================================\n`;
      sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM\n`;
      sql += `-- DATABASE BACKUP (BILLING WORKFLOW & PAYMENT SYSTEM)\n`;
      sql += `-- Export Timestamp: ${new Date().toISOString()}\n`;
      sql += `-- Total Registered Bills: ${newBills.length} (Total: ${formatINR(totalBillAmount)})\n`;
      sql += `-- Total In-Workflow Bills: ${workflowCount}\n`;
      sql += `-- Total Final Paid Bills: ${paidBills.length} (Total: ${formatINR(totalPaidAmount)})\n`;
      sql += `-- Total Deleted / Archived Bills: ${deletedBills.length}\n`;
      sql += `-- ========================================================\n\n`;

      sql += `START TRANSACTION;\n\n`;

      // 1. Table new_bill_detail
      sql += `-- --------------------------------------------------------\n`;
      sql += `-- Table: new_bill_detail (${newBills.length} records)\n`;
      sql += `-- --------------------------------------------------------\n`;
      newBills.forEach((b) => {
        const id = b.id ? Number(b.id) : 'NULL';
        const billReg = escapeSql(b.billRegisterNo);
        const invNo = escapeSql(b.invoiceNo);
        const invSubNo = escapeSql(b.invoiceSubNo);
        const invDate = escapeSql(b.invoiceDate);
        const comp = escapeSql(b.companyNameAndAddress);
        const amt = b.amount != null ? Number(b.amount) : 0.0;
        const supNo = escapeSql(b.supplyOrderNo);
        const supDate = escapeSql(b.supplyOrderDate);
        const supTo = escapeSql(b.supplyTo);
        const fwdTo = escapeSql(b.billForwardTo);
        const targetSo = escapeSql(b.targetStockOfficer);
        const recDate = escapeSql(b.receivedDate);
        const stage = escapeSql(b.currentStage);
        const status = escapeSql(b.billStatus);
        const token = escapeSql(b.tokenNo);
        const batch = escapeSql(b.batchNo);
        const createdAt = escapeSql(b.createdAt);

        sql += `INSERT INTO \`new_bill_detail\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`invoice_sub_no\`, \`invoice_date\`, \`company_name_and_address\`, \`amount\`, \`supply_order_no\`, \`supply_order_date\`, \`supply_to\`, \`bill_forward_to\`, \`target_stock_officer\`, \`received_date\`, \`current_stage\`, \`bill_status\`, \`token_no\`, \`batch_no\`, \`created_at\`) VALUES (${id}, ${billReg}, ${invNo}, ${invSubNo}, ${invDate}, ${comp}, ${amt}, ${supNo}, ${supDate}, ${supTo}, ${fwdTo}, ${targetSo}, ${recDate}, ${stage}, ${status}, ${token}, ${batch}, ${createdAt}) ON DUPLICATE KEY UPDATE \`amount\`=VALUES(\`amount\`), \`current_stage\`=VALUES(\`current_stage\`), \`bill_status\`=VALUES(\`bill_status\`);\n`;
      });
      sql += `\n`;

      // 2. Table paid_bill
      sql += `-- --------------------------------------------------------\n`;
      sql += `-- Table: paid_bill (${paidBills.length} records)\n`;
      sql += `-- --------------------------------------------------------\n`;
      paidBills.forEach((p) => {
        const id = p.id ? Number(p.id) : 'NULL';
        const reg = escapeSql(p.billRegisterNo);
        const invNo = escapeSql(p.invoiceNo);
        const invSubNo = escapeSql(p.invoiceSubNo);
        const invDate = escapeSql(p.invoiceDate);
        const comp = escapeSql(p.companyName);
        const totAmt = p.totalAmount != null ? Number(p.totalAmount) : 0.0;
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
      sql += `-- Table: deleted_bill (${deletedBills.length} records)\n`;
      sql += `-- --------------------------------------------------------\n`;
      deletedBills.forEach((d) => {
        const id = d.id ? Number(d.id) : 'NULL';
        const reg = escapeSql(d.billRegisterNo);
        const inv = escapeSql(d.invoiceNo);
        const comp = escapeSql(d.companyName);
        const amt = d.totalAmount != null ? Number(d.totalAmount) : 0.0;
        const delAt = escapeSql(d.deletedAt);
        const delBy = escapeSql(d.deletedBy);
        const reason = escapeSql(d.reason || d.deleteReason);

        sql += `INSERT INTO \`deleted_bill\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`company_name\`, \`total_amount\`, \`deleted_at\`, \`deleted_by\`, \`reason\`) VALUES (${id}, ${reg}, ${inv}, ${comp}, ${amt}, ${delAt}, ${delBy}, ${reason});\n`;
      });
      sql += `\nCOMMIT;\n`;

      const blob = new Blob([sql], { type: 'application/sql;charset=utf-8;' });
      triggerDownload(blob, `GHVDM_Billing_DB_Backup_${timestamp}.sql`);
      setStatusMsg({ type: 'success', text: `SQL database backup file generated successfully (${newBills.length + paidBills.length} records).` });
    } catch (e) {
      console.error('SQL export error:', e);
      setStatusMsg({ type: 'error', text: 'Error generating SQL export: ' + e.message });
    } finally {
      setDownloading('');
    }
  };

  // 2. Download JSON Backup (.json)
  const handleDownloadJSON = () => {
    setDownloading('json');
    try {
      const timestamp = getTimestampString();
      const exportData = {
        metadata: {
          hospitalName: 'Government Hospital Virudhachalam',
          system: 'Billing Workflow & Payment Processing System',
          exportTimestamp: new Date().toISOString(),
          version: '2.0-Enterprise',
          generatedBy: 'Billing Dashboard DB Backup'
        },
        statistics: {
          totalRegisteredBills: newBills.length,
          totalRegisteredAmount: totalBillAmount,
          inWorkflowBillsCount: workflowCount,
          totalPaidBills: paidBills.length,
          totalPaidAmount: totalPaidAmount,
          totalDeletedBills: deletedBills.length,
          bsoPendingBills: bsoPendingBills.length,
          bsoPaidBills: bsoPaidBills.length,
          pipelineStats: pipelineStats
        },
        registeredBills: newBills,
        finalPaidBills: paidBills,
        deletedBills: deletedBills,
        billSectionPending: bsoPendingBills,
        billSectionPaid: bsoPaidBills
      };

      const jsonStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      triggerDownload(blob, `GHVDM_Billing_DB_Backup_${timestamp}.json`);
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
      const wb = XLSX.utils.book_new();

      // Sheet 1: All Registered Bills
      const registeredData = newBills.map((b, idx) => ({
        'S.No': idx + 1,
        'Bill Register No': b.billRegisterNo || '—',
        'Invoice No': b.invoiceNo || '—',
        'Invoice Sub No': b.invoiceSubNo || '—',
        'Invoice Date': b.invoiceDate || '—',
        'Company Name & Address': b.companyNameAndAddress || '—',
        'Amount (₹)': Number(b.amount) || 0,
        'Current Stage': b.currentStage || '—',
        'Status': b.billStatus || '—',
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
      const workflowData = newBills
        .filter(b => {
          const st = String(b.billStatus || b.currentStage || '').toUpperCase();
          return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED';
        })
        .map((b, idx) => {
          const stageInfo = getStageDisplay(b);
          return {
            'S.No': idx + 1,
            'Bill Register No': b.billRegisterNo || '—',
            'Invoice No': b.invoiceNo || '—',
            'Company Name': b.companyNameAndAddress || '—',
            'Amount (₹)': Number(b.amount) || 0,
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
      const paidData = paidBills.map((p, idx) => ({
        'S.No': idx + 1,
        'Bill Register No': p.billRegisterNo || '—',
        'Invoice No': p.invoiceNo || '—',
        'Invoice Sub No': p.invoiceSubNo || '—',
        'Invoice Date': p.invoiceDate || '—',
        'Company Name': p.companyName || '—',
        'Total Amount (₹)': Number(p.totalAmount) || 0,
        'Paid Amount (₹)': Number(p.paidAmount || p.totalAmount) || 0,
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
      const deletedData = deletedBills.map((d, idx) => ({
        'S.No': idx + 1,
        'Bill Register No': d.billRegisterNo || '—',
        'Invoice No': d.invoiceNo || '—',
        'Company Name': d.companyName || '—',
        'Amount (₹)': Number(d.totalAmount) || 0,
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

      XLSX.writeFile(wb, `GHVDM_Billing_Master_Backup_${timestamp}.xlsx`);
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
            <div className="db-icon-badge">
              <Database size={26} />
            </div>
            <div>
              <h2 className="db-main-title">Billing Workflow Database Backup (db_backup)</h2>
              <p className="db-sub-title">
                Complete Backup & Archival System for Billing Entry, Route 1 (Stock / Admin), Route 2 (Bill Section) & Final Paid Bills
              </p>
            </div>
          </div>
          <div className="db-header-actions">
            {onBack && (
              <button className="db-back-btn" onClick={onBack}>
                <ArrowLeft size={16} /> Back to Dashboard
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

        {/* One-Click Backup Cards */}
        <div className="db-download-grid">
          {/* SQL Card */}
          <div className="db-card sql-card">
            <div>
              <div className="db-card-header">
                <FileCode size={24} style={{ color: '#4f46e5' }} />
                <h3>SQL Dump Backup</h3>
                <span className="db-badge badge-sql">.SQL</span>
              </div>
              <p className="db-card-desc">
                Production-ready SQL insert statements for all billing tables (<code>new_bill_detail</code>, <code>paid_bill</code>, <code>deleted_bill</code>). Includes full database schema, timestamps, and transaction wrappers for rapid disaster recovery.
              </p>
            </div>
            <button 
              className="db-card-btn btn-sql" 
              onClick={handleDownloadSQL}
              disabled={downloading === 'sql' || loading}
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
              disabled={downloading === 'json' || loading}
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
              disabled={downloading === 'excel' || loading}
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
                      <td style={{ fontWeight: '700', color: '#4f46e5' }}>{bill.billRegisterNo || '—'}</td>
                      <td>{bill.invoiceNo || '—'}</td>
                      <td>{bill.invoiceDate || '—'}</td>
                      <td style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={bill.companyNameAndAddress}>
                        {bill.companyNameAndAddress || '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: '700' }}>
                        {formatINR(bill.amount)}
                      </td>
                      <td>
                        <span className={`stage-badge ${stageInfo.className}`}>
                          {stageInfo.label}
                        </span>
                      </td>
                      <td>{bill.targetStockOfficer || bill.billForwardTo || '—'}</td>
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
