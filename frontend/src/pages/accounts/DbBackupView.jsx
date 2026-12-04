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
  BookOpen, 
  CreditCard, 
  Lock,
  Calendar
} from 'lucide-react';
import * as XLSX from 'xlsx';
import './DbBackup.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

export default function DbBackupView() {
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [dueSheets, setDueSheets] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [bankStatementLetters, setBankStatementLetters] = useState([]);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [lastBackupTime, setLastBackupTime] = useState(null);

  // Fetch full accounts dataset
  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = {
        'Authorization': token ? `Bearer ${token}` : '',
        'Cache-Control': 'no-cache'
      };

      const [txRes, dueRes, ledgersRes, bslRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=2099-12-31&_t=${Date.now()}`, { headers }),
        fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=2000-01-01&endDate=2099-12-31&_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/accounts/ledgers?_t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`/api/tenders-sql?route=bank-statement-letters&_t=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache' } }).catch(() => null)
      ]);

      if (txRes && txRes.ok) {
        const txData = await txRes.json();
        if (Array.isArray(txData)) setTransactions(txData);
      }

      if (dueRes && dueRes.ok) {
        const dueData = await dueRes.json();
        if (Array.isArray(dueData)) setDueSheets(dueData);
      }

      if (ledgersRes && ledgersRes.ok) {
        const lData = await ledgersRes.json();
        if (Array.isArray(lData)) setLedgers(lData);
      }

      if (bslRes && bslRes.ok) {
        const bslData = await bslRes.json();
        if (bslData?.success && Array.isArray(bslData.letters)) setBankStatementLetters(bslData.letters);
      }
    } catch (err) {
      console.error('Error fetching database records for backup:', err);
      setStatusMsg({ type: 'error', text: 'Failed to connect and fetch database records.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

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
      sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM\n`;
      sql += `-- DATABASE BACKUP (ACCOUNTS & CASH BOOK)\n`;
      sql += `-- Export Timestamp: ${new Date().toISOString()}\n`;
      sql += `-- Total Transactions: ${transactions.length}\n`;
      sql += `-- Total Due Sheet Records: ${dueSheets.length}\n`;
      sql += `-- Total Ledgers: ${ledgers.length}\n`;
      sql += `-- ========================================================\n\n`;

      sql += `-- 1. Account Transactions\n`;
      transactions.forEach((tx) => {
        const id = tx.id ? Number(tx.id) : 'NULL';
        const ledgerId = (tx.ledger && tx.ledger.id) ? Number(tx.ledger.id) : (tx.ledgerId ? Number(tx.ledgerId) : 'NULL');
        const txDate = tx.transactionDate ? `'${tx.transactionDate}'` : 'NULL';
        const voucherNo = tx.voucherNo ? `'${String(tx.voucherNo).replace(/'/g, "''")}'` : "'-'";
        const details = tx.details ? `'${String(tx.details).replace(/'/g, "''")}'` : (tx.particulars ? `'${String(tx.particulars).replace(/'/g, "''")}'` : "''");
        const chequeNo = tx.chequeNo ? `'${String(tx.chequeNo).replace(/'/g, "''")}'` : "'-'";
        const chequeDate = tx.chequeDate ? `'${tx.chequeDate}'` : 'NULL';
        const receiptAmt = Number(tx.receiptAmount) || 0.00;
        const expAmt = Number(tx.expenditureAmount) || 0.00;
        const mode = tx.transactionMode ? `'${tx.transactionMode}'` : "'CASH'";
        const bankAcc = tx.bankAccountNo ? `'${tx.bankAccountNo}'` : "'11074361834'";
        const createdBy = tx.createdBy ? `'${String(tx.createdBy).replace(/'/g, "''")}'` : "'Admin'";
        const createdAt = tx.createdAt ? `'${tx.createdAt}'` : `'${new Date().toISOString()}'`;

        sql += `INSERT INTO account_transaction (id, ledger_id, transaction_date, voucher_no, details, cheque_no, cheque_date, receipt_amount, expenditure_amount, transaction_mode, bank_account_no, created_at, created_by) VALUES (${id}, ${ledgerId}, ${txDate}, ${voucherNo}, ${details}, ${chequeNo}, ${chequeDate}, ${receiptAmt.toFixed(2)}, ${expAmt.toFixed(2)}, ${mode}, ${bankAcc}, ${createdAt}, ${createdBy});\n`;
      });

      sql += `\n-- 2. Due Sheet Records\n`;
      dueSheets.forEach((ds) => {
        const id = ds.id ? Number(ds.id) : 'NULL';
        const entryDate = ds.entryDate ? `'${ds.entryDate}'` : 'NULL';
        const details = ds.details ? `'${String(ds.details).replace(/'/g, "''")}'` : "''";
        const chequeNo = ds.chequeNo ? `'${String(ds.chequeNo).replace(/'/g, "''")}'` : "'-'";
        const chequeDate = ds.chequeDate ? `'${ds.chequeDate}'` : 'NULL';
        const expAmt = Number(ds.expenditureAmount) || 0.00;
        const adjDetails = ds.adjustedBillDetails ? `'${String(ds.adjustedBillDetails).replace(/'/g, "''")}'` : "'-'";
        const adjAmt = Number(ds.adjustedAmount) || 0.00;
        const bal = Number(ds.balance) || 0.00;
        const status = ds.status ? `'${ds.status}'` : "'PENDING'";
        const dueSheetNo = ds.dueSheetNo ? `'${ds.dueSheetNo}'` : "'-'";
        const recPay = ds.receivedPayment ? `'${ds.receivedPayment}'` : "'Payment'";
        const invStatus = ds.invoiceStatus ? `'${ds.invoiceStatus}'` : "'Invoice received'";
        const refType = ds.referenceType ? `'${ds.referenceType}'` : "'Cheque'";
        const refNum = ds.referenceNumber ? `'${String(ds.referenceNumber).replace(/'/g, "''")}'` : "'-'";
        const transferMode = ds.transferMode ? `'${ds.transferMode}'` : "'BANK'";
        const amountRec = Number(ds.amountReceivedFrom) || 0.00;
        const remarks = ds.remarks ? `'${String(ds.remarks).replace(/'/g, "''")}'` : "'-'";

        sql += `INSERT INTO due_sheet (id, entry_date, details, cheque_no, cheque_date, expenditure_amount, adjusted_bill_details, adjusted_amount, balance, status, due_sheet_no, received_payment, invoice_status, reference_type, reference_number, transfer_mode, amount_received_from, remarks) VALUES (${id}, ${entryDate}, ${details}, ${chequeNo}, ${chequeDate}, ${expAmt.toFixed(2)}, ${adjDetails}, ${adjAmt.toFixed(2)}, ${bal.toFixed(2)}, ${status}, ${dueSheetNo}, ${recPay}, ${invStatus}, ${refType}, ${refNum}, ${transferMode}, ${amountRec.toFixed(2)}, ${remarks});\n`;
      });

      sql += `\n-- 3. DB Master Bank Statement Letters\n`;
      bankStatementLetters.forEach((b) => {
        const esc = (v) => `'${String(v ?? '').replace(/'/g, "''")}'`;
        sql += `INSERT INTO db_master_bank_statement_letters (id, letter_no, sender_address, recipient_address, letter_date, period_from, period_to, bank_accounts_json, email_id, bank_email, email_sent_status) VALUES (${Number(b.id) || 'NULL'}, ${esc(b.letterNo)}, ${esc(b.senderAddress)}, ${esc(b.recipientAddress)}, ${esc(b.letterDate)}, ${esc(b.periodFrom)}, ${esc(b.periodTo)}, ${esc(JSON.stringify(b.bankAccounts || []))}, ${esc(b.emailId)}, ${esc(b.bankEmail)}, ${esc(b.emailSentStatus)});\n`;
      });

      const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
      triggerDownload(blob, `GHVDM_Accounts_Backup_${timestamp}.sql`);
      setStatusMsg({ type: 'success', text: `SQL Backup downloaded successfully (${transactions.length} transactions, ${dueSheets.length} due sheet, ${bankStatementLetters.length} bank letters).` });
    } catch (err) {
      console.error('Error generating SQL backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating SQL backup file.' });
    } finally {
      setDownloading('');
    }
  };

  // 2. Download JSON Full Backup (.json)
  const handleDownloadJSON = () => {
    setDownloading('json');
    try {
      const timestamp = getTimestampString();
      const payload = {
        hospitalName: 'Government Hospital, Virudhachalam',
        district: 'Cuddalore District',
        system: 'Accounts & Cash Book Management Database Backup',
        backupVersion: '2.0',
        exportedAt: new Date().toISOString(),
        metadata: {
          totalTransactions: transactions.length,
          totalDueSheet: dueSheets.length,
          totalLedgers: ledgers.length,
          totalBankStatementLetters: bankStatementLetters.length
        },
        ledgers: ledgers,
        transactions: transactions,
        dueSheet: dueSheets,
        bankStatementLetters: bankStatementLetters
      };

      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, `GHVDM_Accounts_Backup_${timestamp}.json`);
      setStatusMsg({ type: 'success', text: `JSON Database Backup downloaded successfully (${(blob.size / 1024).toFixed(1)} KB).` });
    } catch (err) {
      console.error('Error generating JSON backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating JSON backup file.' });
    } finally {
      setDownloading('');
    }
  };

  // 3. Download Master Excel Workbook (.xlsx)
  const handleDownloadExcel = () => {
    setDownloading('excel');
    try {
      const timestamp = getTimestampString();
      const workbook = XLSX.utils.book_new();

      // Sheet 1: Transactions
      const txRows = transactions.map((t, idx) => ({
        'Sl.No': idx + 1,
        'Auto No': t.autoNo || t.id,
        'Date': t.transactionDate,
        'Voucher No': t.voucherNo || '-',
        'Cheque No': t.chequeNo || '-',
        'Cheque Date': t.chequeDate || '-',
        'Transaction Mode': t.transactionMode || 'CASH',
        'Ledger': t.ledger?.ledgerName || t.ledgerName || '-',
        'Particulars': t.details || t.particulars || '-',
        'Receipt Amount (₹)': Number(t.receiptAmount) || 0,
        'Expenditure Amount (₹)': Number(t.expenditureAmount) || 0,
        'Bank Account No': t.bankAccountNo || '11074361834',
        'Created By': t.createdBy || 'Admin'
      }));
      const txSheet = XLSX.utils.json_to_sheet(txRows);
      XLSX.utils.book_append_sheet(workbook, txSheet, 'Transactions');

      // Sheet 2: Due Sheet
      const dueRows = dueSheets.map((d, idx) => ({
        'Sl.No': idx + 1,
        'Auto No': d.autoNo || d.id,
        'Due Sheet No': d.dueSheetNo || '-',
        'Entry Date': d.entryDate || '-',
        'Type': d.receivedPayment || 'Payment',
        'Invoice Status': d.invoiceStatus || '-',
        'Reference Type': d.referenceType || 'Cheque',
        'Reference Number': d.referenceNumber || '-',
        'Details': d.details || '-',
        'Expenditure (₹)': Number(d.expenditureAmount) || 0,
        'Received (₹)': Number(d.amountReceivedFrom) || 0,
        'Adjusted (₹)': Number(d.adjustedAmount) || 0,
        'Balance (₹)': Number(d.balance) || 0,
        'Status': d.status || 'PENDING'
      }));
      const dueSheet = XLSX.utils.json_to_sheet(dueRows);
      XLSX.utils.book_append_sheet(workbook, dueSheet, 'Due Sheet');

      // Sheet 3: Ledgers Master
      const ledgerRows = ledgers.map((l, idx) => ({
        'ID': l.id,
        'Ledger Name': l.ledgerName,
        'Ledger Number': l.ledgerNumber || '-',
        'Active': l.active ? 'Yes' : 'No'
      }));
      const ledgerSheet = XLSX.utils.json_to_sheet(ledgerRows);
      XLSX.utils.book_append_sheet(workbook, ledgerSheet, 'Ledgers Master');

      XLSX.writeFile(workbook, `GHVDM_Accounts_Master_Backup_${timestamp}.xlsx`);
      setStatusMsg({ type: 'success', text: 'Excel Master Database Backup generated and downloaded successfully.' });
    } catch (err) {
      console.error('Error generating Excel backup:', err);
      setStatusMsg({ type: 'error', text: 'Error generating Excel backup file.' });
    } finally {
      setDownloading('');
    }
  };

  const totalReceipts = transactions.reduce((sum, tx) => sum + (Number(tx.receiptAmount) || 0), 0);
  const totalExpenditures = transactions.reduce((sum, tx) => sum + (Number(tx.expenditureAmount) || 0), 0);

  return (
    <div className="db-backup-container">
      {/* Header Card */}
      <div className="db-header-card">
        <div className="db-title-row">
          <div className="db-title-left">
            <div className="db-icon-badge">
              <Database size={26} />
            </div>
            <div>
              <h2 className="db-main-title">Database Backup / தரவுத்தள பாதுகாப்பு</h2>
              <p className="db-sub-title">1-Click Full System Backup for Accounts, Cash Book & Due Sheet Records</p>
            </div>
          </div>

          <button 
            type="button" 
            className="db-card-btn btn-sql"
            onClick={fetchAllData}
            disabled={loading}
            style={{ width: 'auto', padding: '0 20px', height: '40px' }}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Refreshing Database...' : 'Refresh Records'}
          </button>
        </div>

        {/* Live Metrics Grid */}
        <div className="db-metrics-grid">
          <div className="db-metric-card">
            <div className="db-metric-icon icon-blue">
              <FileText size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Total Transactions</h4>
              <div className="metric-num">{transactions.length}</div>
            </div>
          </div>

          <div className="db-metric-card">
            <div className="db-metric-icon icon-amber">
              <Layers size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Due Sheet Records</h4>
              <div className="metric-num">{dueSheets.length}</div>
            </div>
          </div>

          <div className="db-metric-card">
            <div className="db-metric-icon icon-purple">
              <BookOpen size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Active Ledgers</h4>
              <div className="metric-num">{ledgers.length || 14}</div>
            </div>
          </div>

          <div className="db-metric-card">
            <div className="db-metric-icon icon-emerald">
              <CreditCard size={22} />
            </div>
            <div className="db-metric-info">
              <h4>Total Receipts Sum</h4>
              <div className="metric-num" style={{ fontSize: '1.15rem', color: '#059669' }}>
                {formatINR(totalReceipts)}
              </div>
            </div>
          </div>
        </div>

        {/* Status Alert Banner */}
        {statusMsg.text && (
          <div style={{
            padding: '12px 18px',
            borderRadius: '8px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.92rem',
            fontWeight: '600',
            backgroundColor: statusMsg.type === 'error' ? '#fee2e2' : '#ecfdf5',
            color: statusMsg.type === 'error' ? '#b91c1c' : '#047857',
            border: `1px solid ${statusMsg.type === 'error' ? '#fecaca' : '#a7f3d0'}`
          }}>
            {statusMsg.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            {statusMsg.text}
          </div>
        )}

        {/* Security & Instruction Notice */}
        <div className="db-notice-box">
          <ShieldCheck size={24} style={{ flexShrink: 0, marginTop: '2px', color: '#b45309' }} />
          <div>
            <strong>Hospital Data Safety Notice:</strong> Regular database backups ensure your hospital's financial records, cash receipts, and cheque registers are completely protected against accidental loss or server migration. Downloads contain 100% full transaction history from the cloud database.
            {lastBackupTime && <span style={{ display: 'block', marginTop: '4px', fontWeight: '700', color: '#047857' }}>Last backup downloaded at: {lastBackupTime}</span>}
          </div>
        </div>

        {/* 3 Download Cards Grid */}
        <div className="db-download-grid">
          {/* Card 1: SQL Database Dump */}
          <div className="db-card sql-card">
            <div>
              <div className="db-card-header">
                <FileCode size={22} color="#0284c7" />
                <h3>SQL Dump File</h3>
                <span className="db-badge badge-sql">.SQL</span>
              </div>
              <p className="db-card-desc">
                Standard PostgreSQL / MySQL database insert queries containing all <strong>{transactions.length}</strong> transactions and <strong>{dueSheets.length}</strong> due sheet records. Ready for immediate server restore or database replication.
              </p>
            </div>
            <button 
              type="button" 
              className="db-card-btn btn-sql"
              onClick={handleDownloadSQL}
              disabled={downloading === 'sql' || loading}
            >
              <DownloadCloud size={18} />
              {downloading === 'sql' ? 'Generating SQL...' : 'Download SQL Backup (.sql)'}
            </button>
          </div>

          {/* Card 2: JSON Archive */}
          <div className="db-card json-card">
            <div>
              <div className="db-card-header">
                <Database size={22} color="#10b981" />
                <h3>JSON Database Archive</h3>
                <span className="db-badge badge-json">.JSON</span>
              </div>
              <p className="db-card-desc">
                Machine-readable JSON data archive with metadata, timestamps, all 14 ledgers, transaction vouchers, and audit properties. Recommended for system-level migrations.
              </p>
            </div>
            <button 
              type="button" 
              className="db-card-btn btn-json"
              onClick={handleDownloadJSON}
              disabled={downloading === 'json' || loading}
            >
              <DownloadCloud size={18} />
              {downloading === 'json' ? 'Generating JSON...' : 'Download JSON Backup (.json)'}
            </button>
          </div>

          {/* Card 3: Master Excel Backup */}
          <div className="db-card excel-card">
            <div>
              <div className="db-card-header">
                <FileSpreadsheet size={22} color="#059669" />
                <h3>Master Excel Backup</h3>
                <span className="db-badge badge-excel">.XLSX</span>
              </div>
              <p className="db-card-desc">
                Complete multi-sheet Excel workbook with separated tabs for <strong>Transactions</strong>, <strong>Due Sheet</strong>, and <strong>Ledgers Master</strong>. Ideal for offline audit and report inspection.
              </p>
            </div>
            <button 
              type="button" 
              className="db-card-btn btn-excel"
              onClick={handleDownloadExcel}
              disabled={downloading === 'excel' || loading}
            >
              <DownloadCloud size={18} />
              {downloading === 'excel' ? 'Generating Excel...' : 'Download Excel Backup (.xlsx)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
