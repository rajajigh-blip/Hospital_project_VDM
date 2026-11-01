import React, { useState, useEffect, useMemo, useRef, memo } from 'react';
import { 
  RefreshCw, 
  IndianRupee, 
  ShieldCheck, 
  ArrowUpRight, 
  ArrowDownRight, 
  Layers, 
  CheckCircle2,
  Calendar,
  Building2,
  Landmark,
  Wallet,
  Calculator,
  Receipt
} from 'lucide-react';
import './LiveLedgerReport.css';
import { GHVDM_CASH_FLOW_STORAGE_KEY } from './accountsConstants';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDateDMY = (dateVal) => {
  if (!dateVal) return '-';
  const str = String(dateVal).trim();
  if (!str || str === '-') return '-';
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) return str;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const [y, m, d] = str.slice(0, 10).split('-');
    return `${d}-${m}-${y}`;
  }
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

function LiveLedgerReport({
  ledgerName = 'UDPR',
  ledgers = [],
  currentFormData = {},
  isCurrentModeReceipt = false,
  editTransaction = null,
  transactions = [],
  entryType = 'CASH',
  currentBalances = {},
  onRefresh
}) {
  const [localTxList, setLocalTxList] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sqlBalances, setSqlBalances] = useState(null);

  // Fetch Authoritative Balances from backend SQL Abstract endpoint
  const fetchLiveSQLReport = async () => {
    try {
      const qDate = currentFormData?.date || currentFormData?.dueSheetEntryDate || new Date().toISOString().split('T')[0];
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const res = await fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${qDate}&endDate=${qDate}&t=${Date.now()}`, {
        headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
      });
      if (res.ok) {
        const data = await res.json();
        setSqlBalances(data);
      }
    } catch (e) {
      console.warn('LiveLedgerReport error fetching SQL balances:', e);
    }
  };

  // Read stored transactions from local storage or API
  const loadTransactions = () => {
    try {
      if (transactions && transactions.length > 0) {
        setLocalTxList(transactions);
        return;
      }
      const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.entries)) {
          setLocalTxList(parsed.entries);
          return;
        }
      }
    } catch (e) {
      console.warn('LiveLedgerReport error loading transactions:', e);
    }
  };

  useEffect(() => {
    loadTransactions();
    fetchLiveSQLReport();
    const handleSync = () => {
      loadTransactions();
      fetchLiveSQLReport();
    };
    window.addEventListener('storage', handleSync);
    window.addEventListener('ghvdm-cashflow-updated', handleSync);
    window.addEventListener('ghvdm-transactions-updated', handleSync);
    window.addEventListener('ghvdm-duesheet-updated', handleSync);
    window.addEventListener('ghvdm_ledger_updated', handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('ghvdm-cashflow-updated', handleSync);
      window.removeEventListener('ghvdm-transactions-updated', handleSync);
      window.removeEventListener('ghvdm-duesheet-updated', handleSync);
      window.removeEventListener('ghvdm_ledger_updated', handleSync);
    };
  }, [transactions, currentFormData?.date]);

  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  // 10s Auto Refresh Live Balances directly from SQL
  useEffect(() => {
    const timer = setInterval(() => {
      fetchLiveSQLReport();
      if (onRefreshRef.current) onRefreshRef.current();
    }, 10000);
    return () => clearInterval(timer);
  }, [currentFormData?.date]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    loadTransactions();
    await fetchLiveSQLReport();
    if (onRefresh) onRefresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const effectiveLedger = entryType === 'DEPOSIT' ? 'Cash Deposit to Bank' : (entryType === 'CRBOOK' ? 'UDPR' : (ledgerName || 'UDPR'));

  // 1. Filter existing transactions for this ledger
  const existingLedgerTx = useMemo(() => {
    if (entryType === 'DEPOSIT') {
      const list = [];
      try {
        const contra = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
        if (Array.isArray(contra)) {
          contra.forEach(c => {
            list.push({
              id: c.id || `DEP_${c.voucherNo || Date.now()}`,
              transactionDate: c.date || c.transactionDate || new Date().toISOString().split('T')[0],
              voucherNo: c.voucherNo || (c.payInSlipNo ? `DEP-${c.payInSlipNo}` : 'DEP-000001'),
              particulars: c.details || `CASH DEPOSIT - ${c.purpose || 'General Bank'}`,
              receiptAmount: 0,
              expenditureAmount: Number(c.amount) || 0
            });
          });
        }
      } catch (e) {}

      (localTxList || []).forEach(t => {
        if (!t) return false;
        const isDep = t.entryType === 'DEPOSIT' || t.isContra || 
          (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DEP-')) || 
          (t.details && String(t.details).toUpperCase().includes('CASH DEPOSIT'));
        if (isDep) {
          const vNo = t.voucherNo || `DEP_${t.id}`;
          if (!list.some(x => x.voucherNo === vNo || (t.id && x.id === t.id))) {
            const match = String(t.details || '').match(/\[Amount:\s*([0-9.]+)\]/i);
            const amt = match ? parseFloat(match[1]) : (Number(t.amount) || Number(t.expenditureAmount) || 0);
            list.push({
              id: t.id || `TX_${vNo}`,
              transactionDate: t.transactionDate || t.date,
              voucherNo: t.voucherNo,
              particulars: t.details || 'CASH DEPOSIT to General Bank',
              receiptAmount: 0,
              expenditureAmount: amt
            });
          }
        }
      });
      return list;
    }

    return (localTxList || []).filter(t => {
      if (!t) return false;
      // Exclude Due Sheet transactions from individual ledger preview (UDPR, etc.)
      const isDue = t.isDueSheet || t.entryType === 'DUESHEET' || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-')) || t.dueSheetNo;
      if (isDue) return false;

      // If in edit mode, exclude the one being edited from base list so we don't duplicate
      if (editTransaction) {
        const isMatchId = (editTransaction.id && (String(t.id) === String(editTransaction.id) || String(t._id) === String(editTransaction.id)));
        const isMatchVoucher = (editTransaction.voucherNo && t.voucherNo === editTransaction.voucherNo);
        const isMatchCheque = (editTransaction.chequeNo && editTransaction.chequeNo !== '-' && t.chequeNo === editTransaction.chequeNo);
        if (isMatchId || isMatchVoucher || isMatchCheque) return false;
      }
      const isCrBookTx = t.entryType === 'CRBOOK' || String(t.voucherNo || '').toUpperCase().startsWith('CR-');
      if (isCrBookTx && String(effectiveLedger).trim().toUpperCase() === 'UDPR') {
        return true;
      }
      const lName = (typeof t.ledger === 'object' && t.ledger?.ledgerName) ? t.ledger.ledgerName : (t.ledgerName || t.ledger || t.head || '');
      return String(lName).trim().toLowerCase() === String(effectiveLedger).trim().toLowerCase();
    });
  }, [localTxList, effectiveLedger, editTransaction, entryType]);

  // 2. Active Typing Entry (Updates Immediately on Every Keystroke)
  const activeTypingRow = useMemo(() => {
    const rawAmt = currentFormData?.amount;
    const numericAmt = parseFloat(rawAmt) || 0;

    if (entryType === 'CRBOOK') {
      const crNum = String(currentFormData?.crBookNo || '').trim();
      const vNo = crNum ? `CR-${crNum}` : 'CHQ-000001';
      const headPart = String(currentFormData?.crHead || '').trim();
      const specPart = headPart.startsWith('OT') && currentFormData?.crSpecificType ? ` (${currentFormData.crSpecificType.trim()})` : '';
      const remitterPart = currentFormData?.remitterName && String(currentFormData.remitterName).trim()
        ? `${String(currentFormData.remitterName).trim()} - `
        : '';
      const crDesc = (remitterPart || headPart)
        ? `RECEIVED - ${remitterPart}${headPart}${specPart}`
        : 'PAYMENT';
      const dt = currentFormData?.date || new Date().toISOString().split('T')[0];
      return {
        id: 'active-typing-draft',
        isLiveTyping: true,
        transactionDate: dt,
        voucherNo: vNo,
        particulars: numericAmt > 0 || remitterPart ? crDesc : 'PAYMENT',
        receiptAmount: numericAmt,
        expenditureAmount: 0
      };
    }

    if (entryType === 'DEPOSIT') {
      const vNo = currentFormData?.payInSlipNo 
        ? ('DEP-' + String(currentFormData.payInSlipNo).padStart(6, '0')) 
        : (currentFormData?.voucherNo || 'DEP-000001');
      const depPurpose = (currentFormData?.depositPurpose || 'Cash Deposit to General Bank').trim();
      const dt = currentFormData?.date || new Date().toISOString().split('T')[0];
      return {
        id: 'active-typing-draft',
        isLiveTyping: true,
        transactionDate: dt,
        voucherNo: vNo,
        particulars: `CASH DEPOSIT - ${depPurpose}`,
        receiptAmount: 0,
        expenditureAmount: numericAmt
      };
    }
    
    // Always show in table when typing or editing
    const vNo = currentFormData?.chequeNo ? ('CHQ-' + String(currentFormData.chequeNo).padStart(6, '0')) :
                currentFormData?.refUtrNo ? ('ONL-' + String(currentFormData.refUtrNo).padStart(6, '0')) :
                currentFormData?.dueSheetNo || 
                (editTransaction ? (editTransaction.voucherNo || ('CHQ-' + String(editTransaction.chequeNo || '1').padStart(6, '0'))) : 'CHQ-000001');

    let rawParticulars = (
      currentFormData?.chequePurpose || 
      currentFormData?.onlinePurpose || 
      currentFormData?.purposeParticulars || 
      currentFormData?.payee || 
      currentFormData?.paidToReceivedFrom || 
      currentFormData?.onlinePayee || 
      currentFormData?.dueSheetDetails || 
      ''
    ).trim();

    if (rawParticulars.toUpperCase().startsWith('RECEIVED - ')) {
      rawParticulars = rawParticulars.substring(11).trim();
    } else if (rawParticulars.toUpperCase().startsWith('RECEIVED-')) {
      rawParticulars = rawParticulars.substring(9).trim();
    }

    const particulars = isCurrentModeReceipt
      ? (rawParticulars ? `RECEIVED - ${rawParticulars}` : 'RECEIVED')
      : (rawParticulars || 'PAYMENT');

    const dt = currentFormData?.date || new Date().toISOString().split('T')[0];

    return {
      id: 'active-typing-draft',
      isLiveTyping: true,
      transactionDate: dt,
      voucherNo: vNo,
      particulars: particulars,
      receiptAmount: isCurrentModeReceipt ? numericAmt : 0,
      expenditureAmount: !isCurrentModeReceipt ? numericAmt : 0
    };
  }, [currentFormData, isCurrentModeReceipt, editTransaction, entryType]);

  // 3. Merged List with Live Active Entry at the top
  const displayRows = useMemo(() => {
    // If there is an active typing row with amount or in edit mode, include it
    const list = [activeTypingRow, ...existingLedgerTx];

    // Also ensure an Opening Balance entry exists if list has few items
    const hasOB = list.some(r => r.voucherNo === 'OB' || (r.particulars && r.particulars.toLowerCase().includes('opening')));
    if (!hasOB) {
      list.push({
        id: 'ob-row',
        isOB: true,
        transactionDate: '2026-01-01',
        voucherNo: 'OB',
        particulars: 'Opening Balance',
        receiptAmount: 0,
        expenditureAmount: 0
      });
    }

    // Sort descending by date (newest first, live typing always at top)
    return list;
  }, [activeTypingRow, existingLedgerTx]);

  // 4. Calculate Live Running Totals
  const { openingBalance, totalReceipts, totalPayments, closingBalance, calculatedRows } = useMemo(() => {
    let opBal = 0.00;
    if (entryType === 'DEPOSIT') {
      opBal = Number(currentBalances?.cashBalance) || Number(sqlBalances?.totalCashBalance) || 0.00;
    } else {
      const ledgerFromSQL = (currentBalances?.ledgers || sqlBalances?.ledgers || []).find(l => 
        l.ledgerName && l.ledgerName.toLowerCase() === effectiveLedger.toLowerCase()
      );
      if (ledgerFromSQL && ledgerFromSQL.openingBalance !== undefined) {
        opBal = Number(ledgerFromSQL.openingBalance) || 0;
      }
    }

    let totRec = 0.00;
    let totPay = 0.00;

    displayRows.forEach(r => {
      totRec += Number(r.receiptAmount) || 0;
      totPay += Number(r.expenditureAmount) || 0;
    });

    totRec = Math.round(totRec * 100) / 100;
    totPay = Math.round(totPay * 100) / 100;
    const closeBal = Math.round((opBal + totRec - totPay) * 100) / 100;

    // Calculate row balances from oldest to newest
    let running = opBal;
    // Process chronologically for running balance
    const chronological = [...displayRows].reverse();
    const withBalMap = new Map();

    chronological.forEach(item => {
      const rec = Number(item.receiptAmount) || 0;
      const pay = Number(item.expenditureAmount) || 0;
      running += (rec - pay);
      withBalMap.set(item.id, running);
    });

    const rowsWithBalance = displayRows.map(item => ({
      ...item,
      runningBalance: withBalMap.get(item.id) !== undefined ? withBalMap.get(item.id) : closeBal
    }));

    return {
      openingBalance: opBal,
      totalReceipts: totRec,
      totalPayments: totPay,
      closingBalance: closeBal,
      calculatedRows: rowsWithBalance
    };
  }, [displayRows]);

  // Ledger details
  const accountType = entryType === 'DEPOSIT' 
    ? 'Contra Transfer / Cash to Bank' 
    : (isCurrentModeReceipt ? 'Income / Receipt' : 'Expense / Payment');

  // ─────────────────────────────────────────────────────────────
  // SPECIAL DUE SHEET MODE: LIVE GENERAL ACCOUNT REPORT
  // (Deducted ONLY from General Account Grand Total; never from individual ledgers)
  if (entryType === 'DUESHEET') {
    let genBankOB = 0;
    if (currentBalances?.genAccountBankBalance !== undefined && Number(currentBalances.genAccountBankBalance) > 0) {
      genBankOB = Number(currentBalances.genAccountBankBalance);
    } else if (sqlBalances?.generalBankBalance !== undefined && Number(sqlBalances.generalBankBalance) > 0) {
      genBankOB = Number(sqlBalances.generalBankBalance);
    } else if (currentBalances?.bankBalance !== undefined && Number(currentBalances.bankBalance) > 0) {
      genBankOB = Number(currentBalances.bankBalance);
    }

    let genCashOB = 0;
    if (currentBalances?.cashBalance !== undefined && Number(currentBalances.cashBalance) > 0) {
      genCashOB = Number(currentBalances.cashBalance);
    } else if (sqlBalances?.totalCashBalance !== undefined && Number(sqlBalances.totalCashBalance) > 0) {
      genCashOB = Number(sqlBalances.totalCashBalance);
    } else if (currentBalances?.cashBalance !== undefined) {
      genCashOB = Number(currentBalances.cashBalance) || 0;
    }

    const rawTypedAmt = currentFormData?.amount;
    const typedPaymentAmt = parseFloat(String(rawTypedAmt || '').replace(/[^0-9.]/g, '')) || 0;
    const transferMode = (currentFormData?.dueSheetTransferMode || 'BANK').toUpperCase();
    const isReceiptDue = String(currentFormData?.dueSheetReceivedPayment || '').toLowerCase() === 'received';

    const paidBank = !isReceiptDue && transferMode !== 'CASH' ? typedPaymentAmt : 0;
    const paidCash = !isReceiptDue && transferMode === 'CASH' ? typedPaymentAmt : 0;
    const receivedBank = isReceiptDue && transferMode !== 'CASH' ? typedPaymentAmt : 0;
    const receivedCash = isReceiptDue && transferMode === 'CASH' ? typedPaymentAmt : 0;

    const currentBankBal = Math.max(0, genBankOB + receivedBank - paidBank);
    const currentCashBal = Math.max(0, genCashOB + receivedCash - paidCash);
    const totalAvailableBal = currentBankBal + currentCashBal;

    return (
      <div className="llr-container llr-duesheet-container">
        {/* 1. Header Bar */}
        <div className="llr-header-bar llr-header-general">
          <div className="llr-header-title">
            <div className="llr-header-icon-pill" style={{ background: 'rgba(255, 255, 255, 0.25)' }}>
              <Receipt size={20} color="#ffffff" />
            </div>
            <div>
              <h3 className="llr-main-title">Live General Account Report</h3>
              <span className="llr-live-indicator">
                <span className="llr-pulse-dot"></span> Live Instant Sync
              </span>
            </div>
          </div>

          <button 
            type="button" 
            className="llr-btn-auto-refresh"
            onClick={handleRefresh}
            title="Refresh General Account data"
          >
            <RefreshCw size={14} className={isRefreshing ? 'llr-spin' : ''} />
            <span>Auto Refresh (10s)</span>
          </button>
        </div>

        {/* 2. General Account Particulars Table (Matching User Screenshot 2) */}
        <div className="llr-table-wrapper llr-general-table-card">
          <table className="llr-general-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left', width: '38%' }}>Particulars</th>
                <th style={{ textAlign: 'right', width: '31%' }}>Bank (₹)</th>
                <th style={{ textAlign: 'right', width: '31%' }}>Cash (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ fontWeight: '700', color: '#334155' }}>Opening Balance (OB)</td>
                <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '0.88rem', color: '#1d4ed8' }}>
                  {formatINR(genBankOB)}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '0.88rem', color: '#15803d' }}>
                  {formatINR(genCashOB)}
                </td>
              </tr>
              <tr style={{ background: typedPaymentAmt > 0 ? '#fef2f2' : '#ffffff' }}>
                <td style={{ fontWeight: '700', color: '#991b1b' }}>
                  {isReceiptDue ? 'Received (Total)' : 'Paid (Total)'}
                  {typedPaymentAmt > 0 && <span className="llr-live-tag">LIVE</span>}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '0.88rem', color: '#dc2626' }}>
                  {paidBank > 0 ? formatINR(paidBank) : '0.00'}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '0.88rem', color: '#dc2626' }}>
                  {paidCash > 0 ? formatINR(paidCash) : '0.00'}
                </td>
              </tr>
              <tr style={{ background: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                <td style={{ fontWeight: '800', color: '#0f172a' }}>Current Balance</td>
                <td style={{ textAlign: 'right', fontWeight: '800', fontSize: '0.92rem', color: '#1d4ed8' }}>
                  {formatINR(currentBankBal)}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '800', fontSize: '0.92rem', color: '#15803d' }}>
                  {formatINR(currentCashBal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3. Balances Cards (Bank & Cash) */}
        <div className="llr-duesheet-cards-grid">
          <div className="llr-card-bank-box">
            <div className="llr-box-header">
              <Landmark size={24} color="#2563eb" />
              <span className="llr-box-title">Current Bank Balance</span>
            </div>
            <div className="llr-box-amount text-bank">
              ₹ {formatINR(currentBankBal)}
            </div>
          </div>

          <div className="llr-card-cash-box">
            <div className="llr-box-header">
              <Wallet size={24} color="#16a34a" />
              <span className="llr-box-title">Current Cash Balance</span>
            </div>
            <div className="llr-box-amount text-cash">
              ₹ {formatINR(currentCashBal)}
            </div>
          </div>
        </div>

        {/* 4. Total Available Balance Highlight Banner */}
        <div className="llr-total-avail-card">
          <div className="llr-avail-icon-wrap">
            <Calculator size={34} color="#854d0e" />
          </div>
          <div className="llr-avail-content">
            <div className="llr-avail-label">Total Available Balance (Cash + Bank)</div>
            <div className="llr-avail-amount">₹ {formatINR(totalAvailableBal)}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="llr-container">
      {/* 1. Header Bar */}
      <div className="llr-header-bar">
        <div className="llr-header-title">
          <div className="llr-header-icon-pill">
            <span style={{ fontSize: '1.2rem' }}>{entryType === 'DEPOSIT' ? '🏦' : '🌿'}</span>
          </div>
          <div>
            <h3 className="llr-main-title">Live Ledger Report – {effectiveLedger}</h3>
            <span className="llr-live-indicator">
              <span className="llr-pulse-dot"></span> Live Instant Sync
            </span>
          </div>
        </div>

        <button 
          type="button" 
          className="llr-btn-auto-refresh"
          onClick={handleRefresh}
          title="Refresh ledger data from storage and API"
        >
          <RefreshCw size={14} className={isRefreshing ? 'llr-spin' : ''} />
          <span>Auto Refresh</span>
        </button>
      </div>

      {/* 2. Top Summary Metric Cards (4 Cards) */}
      <div className="llr-metrics-grid">
        {/* Card 1: Opening Balance */}
        <div className="llr-card card-opening">
          <div className="llr-card-header">
            <span className="llr-card-title">{entryType === 'DEPOSIT' ? 'Available Cash (OB)' : 'Opening Balance'}</span>
          </div>
          <div className="llr-card-amount amount-opening">
            ₹ {formatINR(openingBalance)}
          </div>
        </div>

        {/* Card 2: Total Receipt */}
        <div className="llr-card card-receipt">
          <div className="llr-card-header">
            <span className="llr-card-title">Total Receipt</span>
          </div>
          <div className="llr-card-amount amount-receipt">
            ₹ {formatINR(totalReceipts)}
          </div>
        </div>

        {/* Card 3: Total Payment */}
        <div className="llr-card card-payment">
          <div className="llr-card-header">
            <span className="llr-card-title">{entryType === 'DEPOSIT' ? 'Cash Deposited' : 'Total Payment'}</span>
          </div>
          <div className="llr-card-amount amount-payment">
            ₹ {formatINR(totalPayments)}
          </div>
        </div>

        {/* Card 4: Closing Balance */}
        <div className="llr-card card-closing">
          <div className="llr-card-header">
            <span className="llr-card-title">{entryType === 'DEPOSIT' ? 'Remaining Cash' : 'Closing Balance'}</span>
          </div>
          <div className="llr-card-amount amount-closing">
            ₹ {formatINR(closingBalance)}
          </div>
        </div>
      </div>

      {/* 3. Recent Transactions Table */}
      <div className="llr-table-wrapper">
        <div className="llr-table-header-title">
          <span>Recent Transactions ({effectiveLedger})</span>
          <span className="llr-table-count-badge">{calculatedRows.length} Records</span>
        </div>

        <div className="llr-table-scroll">
          <table className="llr-data-table">
            <thead>
              <tr>
                <th style={{ width: '50px', textAlign: 'center' }}>S.No</th>
                <th style={{ width: '70px', textAlign: 'center', color: '#1d4ed8' }}>Tx ID</th>
                <th style={{ width: '105px', textAlign: 'center' }}>Date</th>
                <th style={{ width: '120px' }}>Voucher No</th>
                <th>Particulars</th>
                <th style={{ width: '110px', textAlign: 'right' }}>Receipt (₹)</th>
                <th style={{ width: '110px', textAlign: 'right' }}>Payment (₹)</th>
                <th style={{ width: '110px', textAlign: 'right' }}>Balance (₹)</th>
              </tr>
            </thead>
            <tbody>
              {calculatedRows.map((row, idx) => {
                const isLive = row.isLiveTyping;
                return (
                  <tr 
                    key={row.id || idx} 
                    className={isLive ? 'llr-row-live-active' : (idx % 2 === 0 ? 'llr-row-even' : 'llr-row-odd')}
                  >
                    <td style={{ textAlign: 'center', fontWeight: '600' }}>
                      {idx + 1}
                      {isLive && <span className="llr-live-tag">LIVE</span>}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: '800', color: '#1d4ed8' }}>
                      {row.id || '-'}
                    </td>
                    <td style={{ textAlign: 'center', whiteSpace: 'nowrap', fontWeight: '600' }}>
                      {formatDateDMY(row.transactionDate)}
                    </td>
                    <td style={{ fontWeight: '700', color: '#1e293b' }}>
                      {row.voucherNo || '-'}
                    </td>
                    <td style={{ maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.particulars}>
                      {row.particulars || '-'}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: '600', fontSize: '0.85rem', color: '#15803d', whiteSpace: 'nowrap' }}>
                      {Number(row.receiptAmount) > 0 ? `₹${formatINR(row.receiptAmount)}` : '-'}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: '600', fontSize: '0.85rem', color: '#dc2626', whiteSpace: 'nowrap' }}>
                      {Number(row.expenditureAmount) > 0 ? `₹${formatINR(row.expenditureAmount)}` : '-'}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '0.85rem', color: '#0369a1', whiteSpace: 'nowrap' }}>
                      ₹{formatINR(row.runningBalance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="llr-total-row">
                <td colSpan="5" style={{ textAlign: 'right', fontWeight: '800', letterSpacing: '0.5px' }}>
                  Total
                </td>
                <td style={{ textAlign: 'right', fontWeight: '800', fontSize: '0.90rem', color: '#15803d', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(totalReceipts)}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '800', fontSize: '0.90rem', color: '#dc2626', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(totalPayments)}
                </td>
                <td style={{ textAlign: 'right', fontWeight: '800', fontSize: '0.90rem', color: '#0369a1', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(closingBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 4. Ledger Details Card */}
      <div className="llr-details-card">
        <div className="llr-details-header">
          <ShieldCheck size={18} color="#0f766e" />
          <span>Ledger Details</span>
        </div>
        <div className="llr-details-grid">
          <div className="llr-detail-row">
            <span className="llr-detail-label">Ledger Name</span>
            <span className="llr-detail-colon">:</span>
            <span className="llr-detail-val" style={{ fontWeight: '800', color: '#0f172a' }}>{effectiveLedger}</span>
          </div>
          <div className="llr-detail-row">
            <span className="llr-detail-label">Account Type</span>
            <span className="llr-detail-colon">:</span>
            <span className="llr-detail-val" style={{ fontWeight: '600', color: '#334155' }}>{accountType}</span>
          </div>
          <div className="llr-detail-row">
            <span className="llr-detail-label">{entryType === 'DEPOSIT' ? 'Remaining Cash' : 'Current Balance'}</span>
            <span className="llr-detail-colon">:</span>
            <span className="llr-detail-val" style={{ fontWeight: '900', color: '#15803d', fontSize: '1.05rem' }}>
              ₹ {formatINR(closingBalance)} (Dr)
            </span>
          </div>
          {entryType === 'DEPOSIT' && (
            <div className="llr-detail-row" style={{ marginTop: '4px', paddingTop: '4px', borderTop: '1px dashed #cbd5e1' }}>
              <span className="llr-detail-label" style={{ color: '#1d4ed8' }}>Bank Balance</span>
              <span className="llr-detail-colon">:</span>
              <span className="llr-detail-val" style={{ fontWeight: '800', color: '#1d4ed8' }}>
                ₹ {formatINR((Number(currentBalances?.bankBalance || sqlBalances?.generalBankBalance || 542932) + totalPayments))}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(LiveLedgerReport);
