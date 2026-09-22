import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Printer, 
  FileSpreadsheet, 
  RotateCcw, 
  Maximize2, 
  Minimize2, 
  CalendarRange, 
  ChevronLeft, 
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Edit2,
  Check
} from 'lucide-react';
import * as XLSX from 'xlsx';
import './MonthlyAbstractDailyView.css';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org').trim().replace(/[\r\n]/g, '');

const LEDGER_KEYS = [
  { key: 'udpr', name: 'UDPR', colNum: 2, label: 'UDPR' },
  { key: 'pa', name: 'PA GEN', colNum: 3, label: 'PA' },
  { key: 'blood', name: 'Blood Bank', colNum: 4, label: 'BLOOD' },
  { key: 'traing', name: 'Training Fee', colNum: 5, label: 'TRAING' },
  { key: 'hs', name: 'Hospital Service', colNum: 6, label: 'HS' },
  { key: 'xray', name: 'Sale of X-Ray Films', colNum: 7, label: 'X RAY' },
  { key: 'others', name: 'Other Receipts', colNum: 8, label: 'Others' },
  { key: 'subca', name: 'Subsidiary Cash Book', colNum: 9, label: 'Sub CA' },
  // GA(2-9) is Col 10
  // D Sheet is Col 11
  // Cash TRA is Col 12
  // Bal is Col 13
  { key: 'hmf', name: 'HMF Bank', colNum: 14, label: 'HMF' },
  { key: 'pcpndt', name: 'PCPNDT', colNum: 15, label: 'PCPNDT' },
  { key: 'dnb', name: 'DNB', colNum: 16, label: 'DNB' },
  { key: 'pws', name: 'PWS', colNum: 17, label: 'PWS' },
  // GA(10-17) is Col 18
  // Cash is Col 19
  // Bank is Col 20
  // Due She is Col 21
  // Total (Cash + Bank+Due She): is Col 22
];

const COLUMNS_DEF = [
  { id: 'date', title: 'Date (dd/mm/yyyy)', num: 1, isSticky: true },
  { id: 'udpr', title: 'UDPR', num: 2 },
  { id: 'pa', title: 'PA', num: 3 },
  { id: 'blood', title: 'BLOOD', num: 4 },
  { id: 'traing', title: 'TRAING', num: 5 },
  { id: 'hs', title: 'HS', num: 6 },
  { id: 'xray', title: 'X RAY', num: 7 },
  { id: 'others', title: 'Others', num: 8 },
  { id: 'subca', title: 'Sub CA', num: 9 },
  { id: 'ga_2_9', title: 'GA(2-9)', num: 10, className: 'col-ga-1-8' },
  { id: 'dsheet', title: 'D Sheet', num: 11 },
  { id: 'cashtra', title: 'Cash TRA', num: 12 },
  { id: 'bal', title: 'Bal', num: 13, className: 'col-bal' },
  { id: 'hmf', title: 'HMF', num: 14 },
  { id: 'pcpndt', title: 'PCPNDT', num: 15 },
  { id: 'dnb', title: 'DNB', num: 16 },
  { id: 'pws', title: 'PWS', num: 17 },
  { id: 'ga_10_17', title: 'GA(10-17)', num: 18, className: 'col-ga-total' },
  { id: 'cash', title: 'Cash', num: 19 },
  { id: 'bank', title: 'Bank', num: 20 },
  { id: 'dueshe', title: 'Due She', num: 21 },
  { id: 'total_grand', title: 'Total (Cash + Bank+Due She):', num: 22, className: 'col-grand-total' }
];

const formatINR = (val) => {
  if (val === undefined || val === null || val === '') return '-';
  const num = Number(val);
  if (isNaN(num)) return String(val);
  if (num === 0) return '0.00';
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const normalizeDate = (dateVal) => {
  if (!dateVal) return '';
  const str = String(dateVal).trim();
  if (!str || str === '-') return '';
  if (str.includes('T')) return str.split('T')[0];
  if (/^\d{2}[-./]\d{2}[-./]\d{4}$/.test(str)) {
    const [d, m, y] = str.split(/[-./]/);
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  if (/^\d{4}[-./]\d{2}[-./]\d{2}$/.test(str)) {
    const [y, m, d] = str.split(/[-./]/);
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return str.slice(0, 10);
};

// Render string or expression with + in Green and - in Red
const renderFormattedExpression = (val) => {
  if (val === undefined || val === null || val === '') return '-';
  const str = String(val).trim();
  if (!str) return '-';

  // Check if string contains + or - with digits
  const hasPlus = str.includes('+');
  const hasMinus = str.includes('-');

  if (!hasPlus && !hasMinus) {
    const n = Number(str);
    return isNaN(n) ? str : formatINR(n);
  }

  // Tokenize string e.g. "5000+500" or "5500-250" or "5000 + 500 - 250"
  // Split keeping delimiters
  const tokens = str.split(/([+-]\s*\d+(?:\.\d+)?)/g).filter(Boolean);

  return (
    <span>
      {tokens.map((token, idx) => {
        const trimmed = token.trim();
        if (trimmed.startsWith('+')) {
          return (
            <span key={idx} className="val-positive">
              {trimmed}
            </span>
          );
        } else if (trimmed.startsWith('-')) {
          return (
            <span key={idx} className="val-negative">
              {trimmed}
            </span>
          );
        }
        const num = Number(trimmed);
        return (
          <span key={idx} className="val-base">
            {!isNaN(num) && trimmed !== '' ? formatINR(num) : token}
          </span>
        );
      })}
    </span>
  );
};

// Parse an expression to evaluate its numeric total e.g. "5000+500" -> 5500, "5500-250" -> 5250
const evaluateExpression = (expr) => {
  if (expr === undefined || expr === null || expr === '') return 0;
  if (typeof expr === 'number') return expr;
  const str = String(expr).replace(/,/g, '').trim();
  if (!str || str === '-') return 0;

  // Simple safe evaluation of + and - operations
  try {
    const tokens = str.match(/([+-]?\s*\d+(?:\.\d+)?)/g);
    if (!tokens) {
      const n = parseFloat(str);
      return isNaN(n) ? 0 : n;
    }
    let total = 0;
    tokens.forEach(tok => {
      const clean = tok.replace(/\s+/g, '');
      const val = parseFloat(clean);
      if (!isNaN(val)) total += val;
    });
    return total;
  } catch (e) {
    return 0;
  }
};

const MonthlyAbstractDailyView = () => {
  // Current month: YYYY-MM
  const now = new Date();
  const defaultMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const [selectedMonth, setSelectedMonth] = useState(defaultMonthStr);
  const [gridSize, setGridSize] = useState('normal'); // 'small' | 'normal' | 'large'
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [dueSheets, setDueSheets] = useState([]);
  const [contraDeposits, setContraDeposits] = useState([]);
  const [editingCell, setEditingCell] = useState(null); // { dayKey, colId }
  const [editValue, setEditValue] = useState('');
  
  // Local manual cell overrides
  const storageKey = `ghvdm_monthly_abstract_overrides_${selectedMonth}`;
  const [manualOverrides, setManualOverrides] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || '{}');
    } catch (e) {
      return {};
    }
  });

  // Reload overrides when month changes
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      setManualOverrides(saved);
    } catch (e) {
      setManualOverrides({});
    }
  }, [storageKey]);

  // Fetch all accounts data up to the end of the selected month
  const fetchData = async () => {
    setLoading(true);
    try {
      const [yearStr, monthStr] = selectedMonth.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      // Last day of month
      const lastDate = new Date(year, month, 0).getDate();
      const monthEndDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDate).padStart(2, '0')}`;

      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = (token && token.trim() && token !== 'null' && token !== 'undefined')
        ? { 'Authorization': `Bearer ${token.trim()}` }
        : {};

      const [txRes, dueRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=${monthEndDate}&t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=2000-01-01&endDate=${monthEndDate}&t=${Date.now()}`, { headers }).catch(() => null)
      ]);

      let allTx = [];
      if (txRes && txRes.ok) {
        const data = await txRes.json();
        if (Array.isArray(data)) allTx = data;
      }

      // Also incorporate offline / local transactions
      try {
        const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || localStorage.getItem('ghvdm_transactions') || '[]');
        if (Array.isArray(localTx)) {
          const seen = new Set(allTx.map(t => String(t.id || t.voucherNo || '')));
          localTx.forEach(lt => {
            const k = String(lt.id || lt.voucherNo || '');
            if (!k || !seen.has(k)) {
              allTx.push(lt);
              if (k) seen.add(k);
            }
          });
        }
      } catch (e) {}
      setTransactions(allTx);

      let allDue = [];
      if (dueRes && dueRes.ok) {
        const data = await dueRes.json();
        if (Array.isArray(data)) allDue = data;
      }

      // Offline due sheets
      try {
        const localDue = JSON.parse(localStorage.getItem('petty_cash_temporary_advance_data_v5') || '[]');
        if (Array.isArray(localDue)) {
          const seenDue = new Set(allDue.map(d => String(d.id || d.dueSheetNo || d.voucherNo || '')));
          localDue.forEach(ld => {
            const k = String(ld.id || ld.dueSheetNo || ld.voucherNo || '');
            if (!k || !seenDue.has(k)) {
              allDue.push(ld);
              if (k) seenDue.add(k);
            }
          });
        }
      } catch (e) {}
      setDueSheets(allDue);

      // Local contra deposits
      try {
        const localContra = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
        if (Array.isArray(localContra)) setContraDeposits(localContra);
      } catch (e) {}

    } catch (err) {
      console.error('Failed to fetch monthly transactions', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const handleSync = () => fetchData();
    window.addEventListener('storage', handleSync);
    window.addEventListener('ghvdm-cashflow-updated', handleSync);
    window.addEventListener('ghvdm-transactions-updated', handleSync);
    window.addEventListener('ghvdm-duesheet-updated', handleSync);
    window.addEventListener('ghvdm-contra-updated', handleSync);

    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('ghvdm-cashflow-updated', handleSync);
      window.removeEventListener('ghvdm-transactions-updated', handleSync);
      window.removeEventListener('ghvdm-duesheet-updated', handleSync);
      window.removeEventListener('ghvdm-contra-updated', handleSync);
    };
  }, [selectedMonth]);

  // Compute daily rows (Day 01 to Day 28/29/30/31)
  const daysData = useMemo(() => {
    if (!selectedMonth) return [];
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const totalDays = new Date(year, month, 0).getDate();

    // Group transactions by normalized date
    // Also compute opening balances prior to Day 1
    const firstDayStr = `${year}-${String(month).padStart(2, '0')}-01`;

    // Initialize ledger running balances prior to month start
    const runningBalances = {};
    const runningCash = {};
    const runningBank = {};

    LEDGER_KEYS.forEach(l => {
      runningBalances[l.key] = 0;
      runningCash[l.key] = 0;
      runningBank[l.key] = 0;
    });

    let runningDueSheetTotal = 0;
    let runningDueSheetCash = 0;
    let runningDueSheetBank = 0;
    let runningCashTransfer = 0;

    // Process all transactions prior to firstDayStr
    transactions.forEach(t => {
      const tDate = normalizeDate(t.transactionDate || t.date);
      if (!tDate || tDate >= firstDayStr) return;

      const lName = (typeof t.ledger === 'object' && t.ledger?.ledgerName) ? t.ledger.ledgerName : (t.ledgerName || t.ledger || '');
      const isDue = t.isDueSheet || t.entryType === 'DUESHEET' || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-')) || lName.toLowerCase() === 'due sheet';
      const isContra = t.entryType === 'DEPOSIT' || t.isContra || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DEP-'));

      const r = Number(t.receiptAmount || (t.type === 'RECEIPT' ? t.amount : 0)) || 0;
      const e = Number(t.expenditureAmount || (t.type === 'PAYMENT' ? t.amount : 0)) || 0;
      const isCash = (t.transactionMode === 'CASH' || t.transferMode === 'CASH');

      if (isContra) {
        runningCashTransfer += (r || e);
        return;
      }

      if (isDue) {
        const net = e - r;
        runningDueSheetTotal += net;
        if (isCash) runningDueSheetCash += net;
        else runningDueSheetBank += net;
        return;
      }

      // Match ledger
      const target = LEDGER_KEYS.find(lk => {
        const cleanL = lName.trim().toLowerCase();
        const cleanT = lk.name.toLowerCase();
        return cleanL === cleanT || 
          (lk.key === 'xray' && cleanL.includes('sale of x-ray')) ||
          (lk.key === 'pcpndt' && cleanL.includes('pcpndt'));
      });

      if (target) {
        const net = r - e;
        runningBalances[target.key] += net;
        if (isCash) runningCash[target.key] += net;
        else runningBank[target.key] += net;
      }
    });

    // Also process dueSheets prior to firstDayStr
    dueSheets.forEach(ds => {
      const dDate = normalizeDate(ds.entryDate || ds.chequeDate || ds.date);
      if (!dDate || dDate >= firstDayStr) return;
      const exp = Number(ds.expenditureAmount || 0);
      const rec = Number(ds.amountReceivedFrom || ds.adjustedAmount || 0);
      const net = exp - rec;
      const isCash = (ds.transferMode || ds.referenceType || '').toUpperCase().includes('CASH');
      runningDueSheetTotal += net;
      if (isCash) runningDueSheetCash += net;
      else runningDueSheetBank += net;
    });

    // Contra deposits prior
    contraDeposits.forEach(cd => {
      const cDate = normalizeDate(cd.date || cd.transactionDate);
      if (cDate && cDate < firstDayStr) {
        runningCashTransfer += Number(cd.amount || 0);
      }
    });

    // Now iterate days 1 to totalDays
    const rows = [];

    for (let d = 1; d <= totalDays; d++) {
      const dayNumStr = String(d).padStart(2, '0');
      const curDateISO = `${year}-${String(month).padStart(2, '0')}-${dayNumStr}`;
      // Display date format: DD-MM-YYYY
      const curDateDisplay = `${dayNumStr}-${String(month).padStart(2, '0')}-${year}`;

      // Daily transactions on this exact day
      const dayTx = transactions.filter(t => normalizeDate(t.transactionDate || t.date) === curDateISO);
      const dayDue = dueSheets.filter(ds => normalizeDate(ds.entryDate || ds.chequeDate || ds.date) === curDateISO);
      const dayContra = contraDeposits.filter(cd => normalizeDate(cd.date || cd.transactionDate) === curDateISO);

      // Ledger daily movements
      const dayMovements = {};
      LEDGER_KEYS.forEach(lk => {
        dayMovements[lk.key] = { rec: 0, exp: 0, cashNet: 0, bankNet: 0 };
      });

      let dayDueSheetNet = 0;
      let dayDueSheetCash = 0;
      let dayDueSheetBank = 0;
      let dayCashTransfer = 0;

      // Process dayContra
      dayContra.forEach(cd => {
        dayCashTransfer += Number(cd.amount || 0);
      });

      // Process dayDue
      dayDue.forEach(ds => {
        const exp = Number(ds.expenditureAmount || 0);
        const rec = Number(ds.amountReceivedFrom || ds.adjustedAmount || 0);
        const net = exp - rec;
        const isCash = (ds.transferMode || ds.referenceType || '').toUpperCase().includes('CASH');
        dayDueSheetNet += net;
        if (isCash) dayDueSheetCash += net;
        else dayDueSheetBank += net;
      });

      // Process dayTx
      dayTx.forEach(t => {
        const lName = (typeof t.ledger === 'object' && t.ledger?.ledgerName) ? t.ledger.ledgerName : (t.ledgerName || t.ledger || '');
        const isDue = t.isDueSheet || t.entryType === 'DUESHEET' || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-')) || lName.toLowerCase() === 'due sheet';
        const isContra = t.entryType === 'DEPOSIT' || t.isContra || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DEP-'));

        const r = Number(t.receiptAmount || (t.type === 'RECEIPT' ? t.amount : 0)) || 0;
        const e = Number(t.expenditureAmount || (t.type === 'PAYMENT' ? t.amount : 0)) || 0;
        const isCash = (t.transactionMode === 'CASH' || t.transferMode === 'CASH');

        if (isContra) {
          dayCashTransfer += (r || e);
          return;
        }

        if (isDue) {
          const net = e - r;
          dayDueSheetNet += net;
          if (isCash) dayDueSheetCash += net;
          else dayDueSheetBank += net;
          return;
        }

        const target = LEDGER_KEYS.find(lk => {
          const cleanL = lName.trim().toLowerCase();
          const cleanT = lk.name.toLowerCase();
          return cleanL === cleanT || 
            (lk.key === 'xray' && cleanL.includes('sale of x-ray')) ||
            (lk.key === 'pcpndt' && cleanL.includes('pcpndt'));
        });

        if (target) {
          dayMovements[target.key].rec += r;
          dayMovements[target.key].exp += e;
          if (isCash) dayMovements[target.key].cashNet += (r - e);
          else dayMovements[target.key].bankNet += (r - e);
        }
      });

      // Apply to running balances
      const dayRow = {
        day: d,
        date: curDateDisplay,
        isoDate: curDateISO,
      };

      // Ledgers 1 to 8 keys
      const keys1to8 = ['udpr', 'pa', 'blood', 'traing', 'hs', 'xray', 'others', 'subca'];
      let ga_2_9_val = 0;

      // Fill ledgers 1 to 8 (cols 2 to 9)
      keys1to8.forEach(k => {
        const prevBal = runningBalances[k];
        const mov = dayMovements[k];
        runningBalances[k] += (mov.rec - mov.exp);
        runningCash[k] += mov.cashNet;
        runningBank[k] += mov.bankNet;

        const curBal = runningBalances[k];
        ga_2_9_val += curBal;

        // Display string: e.g. 5000+500 or 5500-250 or 5000
        let displayStr = '';
        if (mov.rec > 0 && mov.exp > 0) {
          displayStr = `${prevBal}+${mov.rec}-${mov.exp}`;
        } else if (mov.rec > 0) {
          displayStr = `${prevBal}+${mov.rec}`;
        } else if (mov.exp > 0) {
          displayStr = `${prevBal}-${mov.exp}`;
        } else {
          displayStr = curBal !== 0 ? String(curBal) : '';
        }

        dayRow[k] = {
          raw: curBal,
          prev: prevBal,
          rec: mov.rec,
          exp: mov.exp,
          display: displayStr || (curBal !== 0 ? String(curBal) : '')
        };
      });

      // Col 10: GA(2-9) = Sum of ledgers 1 to 8
      dayRow['ga_2_9'] = {
        raw: ga_2_9_val,
        display: ga_2_9_val !== 0 ? String(ga_2_9_val) : ''
      };

      // Col 11: D Sheet = Due Sheet Net
      runningDueSheetTotal += dayDueSheetNet;
      runningDueSheetCash += dayDueSheetCash;
      runningDueSheetBank += dayDueSheetBank;
      dayRow['dsheet'] = {
        raw: runningDueSheetTotal,
        dayNet: dayDueSheetNet,
        display: runningDueSheetTotal !== 0 ? String(runningDueSheetTotal) : ''
      };

      // Col 12: Cash TRA = Cash Transfer
      runningCashTransfer += dayCashTransfer;
      dayRow['cashtra'] = {
        raw: runningCashTransfer,
        dayAmount: dayCashTransfer,
        display: runningCashTransfer !== 0 ? String(runningCashTransfer) : ''
      };

      // Col 13: Bal = GA(2-9) - D Sheet
      const balVal = ga_2_9_val - runningDueSheetTotal;
      dayRow['bal'] = {
        raw: balVal,
        display: balVal !== 0 ? String(balVal) : ''
      };

      // Ledgers 9 to 12 (Cols 14 to 17)
      const keys9to12 = ['hmf', 'pcpndt', 'dnb', 'pws'];
      let ga_10_17_val = ga_2_9_val;

      keys9to12.forEach(k => {
        const prevBal = runningBalances[k];
        const mov = dayMovements[k];
        runningBalances[k] += (mov.rec - mov.exp);
        runningCash[k] += mov.cashNet;
        runningBank[k] += mov.bankNet;

        const curBal = runningBalances[k];
        ga_10_17_val += curBal;

        let displayStr = '';
        if (mov.rec > 0 && mov.exp > 0) {
          displayStr = `${prevBal}+${mov.rec}-${mov.exp}`;
        } else if (mov.rec > 0) {
          displayStr = `${prevBal}+${mov.rec}`;
        } else if (mov.exp > 0) {
          displayStr = `${prevBal}-${mov.exp}`;
        } else {
          displayStr = curBal !== 0 ? String(curBal) : '';
        }

        dayRow[k] = {
          raw: curBal,
          prev: prevBal,
          rec: mov.rec,
          exp: mov.exp,
          display: displayStr || (curBal !== 0 ? String(curBal) : '')
        };
      });

      // Col 18: GA(10-17) = Total 1-12 Ledgers
      dayRow['ga_10_17'] = {
        raw: ga_10_17_val,
        display: ga_10_17_val !== 0 ? String(ga_10_17_val) : ''
      };

      // Total Cash and Bank across all 12 ledgers after due sheet and cash transfer
      const totalAllLedgersCash = Object.values(runningCash).reduce((sum, v) => sum + v, 0);
      const totalAllLedgersBank = Object.values(runningBank).reduce((sum, v) => sum + v, 0);

      // Col 19: Cash = totalAllLedgersCash - runningDueSheetCash - runningCashTransfer
      const netCash = totalAllLedgersCash - runningDueSheetCash - runningCashTransfer;
      dayRow['cash'] = {
        raw: netCash,
        display: netCash !== 0 ? String(netCash) : ''
      };

      // Col 20: Bank = totalAllLedgersBank - runningDueSheetBank + runningCashTransfer
      const netBank = totalAllLedgersBank - runningDueSheetBank + runningCashTransfer;
      dayRow['bank'] = {
        raw: netBank,
        display: netBank !== 0 ? String(netBank) : ''
      };

      // Col 21: Due She = Due Sheet Net
      dayRow['dueshe'] = {
        raw: runningDueSheetTotal,
        display: runningDueSheetTotal !== 0 ? String(runningDueSheetTotal) : ''
      };

      // Col 22: Total (Cash + Bank+Due She): = netCash + netBank + runningDueSheetTotal
      const grandTotalVal = netCash + netBank + runningDueSheetTotal;
      dayRow['total_grand'] = {
        raw: grandTotalVal,
        display: grandTotalVal !== 0 ? String(grandTotalVal) : ''
      };

      // Apply manual overrides if any for this day
      const dayOverrides = manualOverrides[d] || {};
      Object.keys(dayOverrides).forEach(colId => {
        const customVal = dayOverrides[colId];
        if (dayRow[colId]) {
          dayRow[colId].isOverridden = true;
          dayRow[colId].overrideDisplay = customVal;
          dayRow[colId].raw = evaluateExpression(customVal);
        }
      });

      rows.push(dayRow);
    }

    return rows;
  }, [selectedMonth, transactions, dueSheets, contraDeposits, manualOverrides]);

  // Compute Total Row for all columns
  const columnTotals = useMemo(() => {
    const totals = {};
    COLUMNS_DEF.forEach(col => {
      if (col.id === 'date') return;
      let sum = 0;
      daysData.forEach(row => {
        const cell = row[col.id];
        if (!cell) return;
        if (cell.isOverridden && cell.overrideDisplay) {
          sum += evaluateExpression(cell.overrideDisplay);
        } else {
          sum += Number(cell.raw || 0);
        }
      });
      totals[col.id] = sum;
    });
    return totals;
  }, [daysData]);

  // Handle cell edit save
  const handleSaveCell = (day, colId, value) => {
    const newOverrides = { ...manualOverrides };
    if (!newOverrides[day]) newOverrides[day] = {};

    const trimmed = value.trim();
    if (trimmed === '') {
      delete newOverrides[day][colId];
      if (Object.keys(newOverrides[day]).length === 0) {
        delete newOverrides[day];
      }
    } else {
      newOverrides[day][colId] = trimmed;
    }

    setManualOverrides(newOverrides);
    try {
      localStorage.setItem(storageKey, JSON.stringify(newOverrides));
    } catch (e) {}

    setEditingCell(null);
    setEditValue('');
  };

  // Reset all manual overrides for the month
  const handleResetOverrides = () => {
    if (window.confirm('இந்த மாதத்திற்கான அனைத்து மேனுவல் பதிவுகளையும் நீக்கி ஆட்டோமேட்டிக் கணக்கீட்டை மீட்டமைக்கவா? (Reset all manual overrides?)')) {
      setManualOverrides({});
      try {
        localStorage.removeItem(storageKey);
      } catch (e) {}
    }
  };

  // Export to Excel (Full 22 columns)
  const handleExportExcel = () => {
    const exportRows = [];

    // Header Row with column numbers
    const headerRow = {};
    COLUMNS_DEF.forEach(c => {
      headerRow[c.title] = `${c.title} [${c.num}]`;
    });

    daysData.forEach(row => {
      const rObj = {};
      COLUMNS_DEF.forEach(c => {
        if (c.id === 'date') {
          rObj[c.title] = row.date;
        } else {
          const cell = row[c.id];
          if (!cell) {
            rObj[c.title] = '';
          } else if (cell.isOverridden && cell.overrideDisplay) {
            rObj[c.title] = cell.overrideDisplay;
          } else {
            rObj[c.title] = cell.display || cell.raw || '';
          }
        }
      });
      exportRows.push(rObj);
    });

    // Total Row
    const totalRowObj = { 'Date (dd/mm/yyyy)': 'TOTAL' };
    COLUMNS_DEF.forEach(c => {
      if (c.id !== 'date') {
        totalRowObj[c.title] = columnTotals[c.id] || 0;
      }
    });
    exportRows.push(totalRowObj);

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `01_TO_30_DAYS_${selectedMonth}`);
    XLSX.writeFile(wb, `Monthly_Abstract_01_TO_30_DAYS_${selectedMonth}.xlsx`);
  };

  // Print view
  const handlePrint = () => {
    window.print();
  };

  // Month navigation
  const handlePrevMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const prev = new Date(y, m - 2, 1);
    setSelectedMonth(`${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const next = new Date(y, m, 1);
    setSelectedMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
  };

  const monthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const date = new Date(y, m - 1, 1);
    return date.toLocaleString('default', { month: 'long', year: 'numeric' });
  }, [selectedMonth]);

  return (
    <div className={`monthly-abstract-container size-${gridSize}`}>
      {/* Top Header & Toolbar */}
      <div className="monthly-abstract-header no-print">
        <div className="monthly-abstract-title-area">
          <h2>
            <CalendarRange size={22} color="#0284c7" />
            01 TO 30 DAYS (Monthly Abstract Grid)
          </h2>
          <span className="monthly-abstract-badge">22 Columns Full Abstract</span>
        </div>

        <div className="monthly-abstract-controls">
          {/* Month Navigator */}
          <div className="control-group">
            <button className="action-btn refresh-btn" onClick={handlePrevMonth} title="Previous Month">
              <ChevronLeft size={16} />
            </button>
            <input 
              type="month" 
              className="month-picker-input" 
              value={selectedMonth} 
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            />
            <button className="action-btn refresh-btn" onClick={handleNextMonth} title="Next Month">
              <ChevronRight size={16} />
            </button>
            <span style={{ fontWeight: 700, color: '#1e293b', marginLeft: '4px', fontSize: '0.9rem' }}>
              {monthLabel}
            </span>
          </div>

          {/* Size Switcher: பெரியது / இயல்பானது / சிறியது */}
          <div className="control-group" title="கட்டம் தேவைப்படும் போது பெரியதாகவும், சிறியதாகவும் மாற்ற">
            <span className="control-label">கட்டம் அளவு:</span>
            <div className="size-toggle-group">
              <button 
                type="button"
                className={`size-btn ${gridSize === 'small' ? 'active' : ''}`}
                onClick={() => setGridSize('small')}
                title="சிறியது (Compact)"
              >
                சிறியது
              </button>
              <button 
                type="button"
                className={`size-btn ${gridSize === 'normal' ? 'active' : ''}`}
                onClick={() => setGridSize('normal')}
                title="இயல்பானது (Normal)"
              >
                இயல்பானது
              </button>
              <button 
                type="button"
                className={`size-btn ${gridSize === 'large' ? 'active' : ''}`}
                onClick={() => setGridSize('large')}
                title="பெரியது (Large)"
              >
                பெரியது
              </button>
            </div>
          </div>

          {/* Actions */}
          <button 
            className="action-btn excel-btn" 
            onClick={handleExportExcel}
            title="Excel கோப்பாக பதிவிறக்கு (Export to Excel)"
          >
            <FileSpreadsheet size={16} /> Excel
          </button>

          <button 
            className="action-btn print-btn" 
            onClick={handlePrint}
            title="அச்சு செய்க (Print Landscape)"
          >
            <Printer size={16} /> Print
          </button>

          {Object.keys(manualOverrides).length > 0 && (
            <button 
              className="action-btn refresh-btn" 
              onClick={handleResetOverrides}
              style={{ color: '#b91c1c', borderColor: '#fca5a5' }}
              title="மேனுவல் மாற்றங்களை மீட்டமை"
            >
              <RotateCcw size={15} /> மீட்டமை
            </button>
          )}
        </div>
      </div>

      {/* Grid View */}
      <div className="monthly-grid-wrapper">
        {loading && (
          <div className="loading-overlay">
            <div className="spinner"></div>
            <span>மாதாந்திர தரவுகள் ஏற்றப்படுகின்றன... (Loading Monthly Abstract)</span>
          </div>
        )}

        <table className="monthly-abstract-table">
          <thead>
            <tr>
              {COLUMNS_DEF.map(col => (
                <th 
                  key={col.id} 
                  className={`col-header ${col.isSticky ? 'sticky-col' : ''} ${col.className || ''}`}
                >
                  <div>{col.title}</div>
                  <span className="col-num-sub">{col.num}</span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {daysData.map(row => (
              <tr key={row.day}>
                {COLUMNS_DEF.map(col => {
                  if (col.id === 'date') {
                    return (
                      <td key={col.id} className="sticky-col">
                        {row.date}
                      </td>
                    );
                  }

                  const cell = row[col.id];
                  const isEditing = editingCell?.day === row.day && editingCell?.colId === col.id;

                  // Value to show
                  const displayValue = (cell?.isOverridden && cell?.overrideDisplay) 
                    ? cell.overrideDisplay 
                    : (cell?.display || (cell?.raw !== undefined && cell.raw !== 0 ? cell.raw : ''));

                  return (
                    <td 
                      key={col.id} 
                      className={col.className || ''}
                      onDoubleClick={() => {
                        setEditingCell({ day: row.day, colId: col.id });
                        setEditValue(displayValue ? String(displayValue) : '');
                      }}
                      title="இரட்டை சொடுக்கினால் திருத்தலாம் (Double-click to edit/add override)"
                    >
                      {isEditing ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                          <input 
                            autoFocus
                            type="text" 
                            className="cell-edit-input" 
                            value={editValue} 
                            placeholder="e.g. 5000+500"
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveCell(row.day, col.id, editValue);
                              if (e.key === 'Escape') setEditingCell(null);
                            }}
                            onBlur={() => handleSaveCell(row.day, col.id, editValue)}
                          />
                        </div>
                      ) : (
                        <div className="cell-content-interactive">
                          {renderFormattedExpression(displayValue)}
                          {cell?.isOverridden && (
                            <span style={{ fontSize: '0.65rem', color: '#2563eb', marginLeft: '3px' }} title="Manual Entry">
                              *
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          {/* Totals Footer Row */}
          <tfoot>
            <tr>
              <td className="sticky-col">TOTAL</td>
              {COLUMNS_DEF.map(col => {
                if (col.id === 'date') return null;
                const totalVal = columnTotals[col.id] || 0;
                return (
                  <td key={col.id} className={col.className || ''}>
                    {formatINR(totalVal)}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default MonthlyAbstractDailyView;
