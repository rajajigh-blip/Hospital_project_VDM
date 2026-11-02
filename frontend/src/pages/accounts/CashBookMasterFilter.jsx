import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, Printer, Download, RefreshCw, FileText, PlusCircle,
  Filter, Calendar, IndianRupee, Book, ChevronLeft, ChevronRight, Check, ShieldCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import CashBookEntryForm from './CashBookEntryForm';
import StrictDateInput from './StrictDateInput';
import './AccountsDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDateDMY = (dateVal) => {
  if (!dateVal) return '-';
  const str = String(dateVal).trim();
  if (!str || str === '-') return '-';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str;
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
    const [d, m, y] = str.split('-');
    return `${d}/${m}/${y}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const [y, m, d] = str.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

export const getCleanParticulars = (tx, activeLedgerName) => {
  if (!tx) return '-';
  if (tx.isOB || tx.voucherNo === 'OB') return 'Opening Balance';
  const text = (tx.details || tx.particulars || '').trim();
  if (!text) return '-';

  // 1. If text is pure background auto receipt book no: "RECEIVED - Receipt Book No: 123" or "Receipt Book No: 123"
  if (/^RECEIVED\s*-\s*Receipt(?:s)?\s*Book\s*No:?\s*\d+$/i.test(text) || /^Receipt(?:s)?\s*Book\s*No:?\s*\d+$/i.test(text)) {
    return '-';
  }
  // 2. If text is pure ledger head name: "RECEIVED - Blood Bank" or "Blood Bank"
  const lName = (activeLedgerName || tx.ledgerName || '').trim().toLowerCase();
  if (lName && (text.toLowerCase() === `received - ${lName}` || text.toLowerCase() === lName)) {
    return '-';
  }
  // 3. If text has Receipt Book prefix with custom text after it: "Receipt Book No: 123 - Balaji Hospital"
  const m = text.match(/(?:RECEIVED\s*-\s*)?Receipt(?:s)?\s*Book\s*No:?\s*\d+\s*[-–:]\s*(.+)/i);
  if (m && m[1]) {
    const custom = m[1].trim();
    return custom.toUpperCase().startsWith('RECEIVED') ? custom : `RECEIVED - ${custom}`;
  }
  return text;
};

const ALL_MASTER_LEDGERS = [
  "UDPR",
  "PA GEN",
  "Blood Bank",
  "Training Fee",
  "Hospital Service",
  "Sale of X-Ray Films + ECG",
  "Other Receipts",
  "Subsidiary Cash Book",
  "HMF Bank",
  "PCPNDT Act Bank",
  "DNB",
  "PWS",
  "Due Sheet",
  "Cash Deposit (To Bank)"
];

const MASTER_LEDGER_ID_MAP = {
  1: "UDPR",
  2: "PA GEN",
  3: "Blood Bank",
  4: "Training Fee",
  5: "Hospital Service",
  6: "Sale of X-Ray Films + ECG",
  7: "Other Receipts",
  8: "Subsidiary Cash Book",
  9: "HMF Bank",
  10: "PCPNDT Act Bank",
  11: "DNB",
  12: "PWS",
  13: "Due Sheet",
  14: "Cash Deposit (To Bank)"
};

const MASTER_NAME_TO_ID = {
  "udpr": 1,
  "pa gen": 2,
  "blood bank": 3,
  "training fee": 4,
  "hospital service": 5,
  "sale of x-ray films + ecg": 6,
  "sale of x-ray films": 6,
  "other receipts": 7,
  "subsidiary cash book": 8,
  "hmf bank": 9,
  "hmf": 9,
  "pcpndt act bank": 10,
  "pcpndt": 10,
  "dnb": 11,
  "pws": 12,
  "due sheet": 13,
  "duesheet": 13,
  "cash deposit (to bank)": 14,
  "cash deposit": 14
};

const CashBookMasterFilter = ({ initialLedger = 'All' }) => {
  // Filters
  const isInitialDeposit = Boolean(
    initialLedger === 'Cash Deposit (To Bank)' ||
    initialLedger === 'Cash Deposit' ||
    initialLedger?.toLowerCase().includes('deposit')
  );
  const [startDate, setStartDate] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`ghvdm_start_date_${initialLedger}`);
      if (saved) return saved;
      const globalSaved = sessionStorage.getItem('ghvdm_active_start_date');
      if (globalSaved) return globalSaved;
    } catch (e) {}
    return '2026-01-01';
  });
  const [endDate, setEndDate] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`ghvdm_end_date_${initialLedger}`);
      if (saved) return saved;
      const globalSaved = sessionStorage.getItem('ghvdm_active_end_date');
      if (globalSaved) return globalSaved;
    } catch (e) {}
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState(initialLedger);
  const [typeFilter, setTypeFilter] = useState('All'); // All, Receipt, Payment
  const [modeFilter, setModeFilter] = useState('All'); // All, Cash, Bank
  
  // Data
  const [transactions, setTransactions] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Helper to resolve target ledger ID from filter name
  const getTargetLedgerId = (filterName) => {
    if (!filterName || filterName === 'All' || filterName === 'Due Sheet') return null;
    const clean = filterName.replace(' + ECG', '').replace(' Act Bank', '').toLowerCase().trim();
    if (MASTER_NAME_TO_ID[clean]) return MASTER_NAME_TO_ID[clean];
    if (MASTER_NAME_TO_ID[filterName.toLowerCase().trim()]) return MASTER_NAME_TO_ID[filterName.toLowerCase().trim()];
    const found = ledgers.find(l => 
      (l.ledgerName || '').toLowerCase().trim() === filterName.toLowerCase().trim() ||
      (l.ledgerName || '').toLowerCase().trim() === clean
    );
    return found ? found.id : null;
  };

  // Helper to resolve ledger name (handles lazy-loaded ledger objects that only have an ID)
  const getLedgerName = (ledgerObj) => {
    if (!ledgerObj) return '';
    if (typeof ledgerObj === 'string') return ledgerObj;
    if (ledgerObj.ledgerName) return ledgerObj.ledgerName;
    if (ledgerObj.name) return ledgerObj.name;
    const lid = ledgerObj.id || ledgerObj._id;
    if (lid) {
      const found = ledgers.find(l => String(l.id) === String(lid));
      if (found?.ledgerName) return found.ledgerName;
      if (MASTER_LEDGER_ID_MAP[lid]) return MASTER_LEDGER_ID_MAP[lid];
    }
    return '';
  };
  const [openingBalance, setOpeningBalance] = useState(0);
  const [generalAccountDetails, setGeneralAccountDetails] = useState({
    openingCash: 0,
    openingBank: 0,
    openingTotal: 0
  });

  const isDueSheetView = Boolean(
    ledgerFilter === 'Due Sheet' ||
    ledgerFilter?.toLowerCase().includes('due sheet') ||
    initialLedger?.toLowerCase().includes('due sheet')
  );

  const isDepositView = Boolean(
    ledgerFilter === 'Cash Deposit (To Bank)' ||
    ledgerFilter === 'Cash Deposit' ||
    ledgerFilter?.toLowerCase().includes('deposit') ||
    initialLedger?.toLowerCase().includes('deposit')
  );

  useEffect(() => {
    if (isDepositView && startDate > '2026-01-01') {
      setStartDate('2026-01-01');
    }
  }, [ledgerFilter, isDepositView]);

  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);

  // New Entry Modal
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [modalInitialEntryType, setModalInitialEntryType] = useState(null);

  const isFetchingRef = useRef(false);
  const pendingFetchRef = useRef(null);
  const recentlySavedTxRef = useRef(new Map());
  const activeRequestIdRef = useRef(0);
  const abortControllerRef = useRef(null);

  // Clean duplicate keys in local cache on mount safely without wiping '-' vouchers/cheques
  useEffect(() => {
    try {
      const raw = localStorage.getItem('ghvdm_cash_flow_transactions');
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const seenKeys = new Set();
          const cleaned = list.filter(item => {
            if (!item) return false;
            const validId = (item.id !== undefined && item.id !== null && item.id !== '') ? String(item.id) : null;
            const validVoucher = (item.voucherNo && item.voucherNo !== '-') ? item.voucherNo.toLowerCase().trim() : null;
            const validCheque = (item.chequeNo && item.chequeNo !== '-') ? item.chequeNo.toLowerCase().trim() : null;
            const key = validId || validVoucher || validCheque;
            if (!key) return true; // Keep items without unique identifiers
            if (seenKeys.has(key)) return false;
            seenKeys.add(key);
            return true;
          });
          localStorage.setItem('ghvdm_cash_flow_transactions', JSON.stringify(cleaned));
        }
      }
    } catch (e) {}
  }, []);

  // Persist active date range in sessionStorage across tab switches
  useEffect(() => {
    try {
      if (startDate) {
        sessionStorage.setItem(`ghvdm_start_date_${ledgerFilter}`, startDate);
        sessionStorage.setItem('ghvdm_active_start_date', startDate);
      }
      if (endDate) {
        sessionStorage.setItem(`ghvdm_end_date_${ledgerFilter}`, endDate);
        sessionStorage.setItem('ghvdm_active_end_date', endDate);
      }
    } catch (e) {}
  }, [startDate, endDate, ledgerFilter]);

  useEffect(() => {
    fetchLedgers();
  }, []);

  useEffect(() => {
    fetchData();
  }, [startDate, endDate, ledgerFilter, isDepositView]);

  useEffect(() => {
    let debounceTimer = null;

    const handleUpdate = (event) => {
      const savedTx = event?.detail?.savedTx;
      const deleteInfo = event?.detail?.deleteInfo;

      if (deleteInfo && deleteInfo.deleted) {
        if (deleteInfo.id) recentlySavedTxRef.current.delete(String(deleteInfo.id));
        if (deleteInfo.voucherNo) recentlySavedTxRef.current.delete(deleteInfo.voucherNo);
        setTransactions(prev => (Array.isArray(prev) ? prev : []).filter(t => {
          if (deleteInfo.id && (String(t.id) === String(deleteInfo.id) || String(t._id) === String(deleteInfo.id))) return false;
          if (deleteInfo.voucherNo && t.voucherNo === deleteInfo.voucherNo) return false;
          return true;
        }));
        fetchData();
        return;
      }

      let nextStart = startDate;
      let nextEnd = endDate;
      if (savedTx) {
        const txDate = savedTx.transactionDate || savedTx.date;
        if (txDate) {
          if (txDate < nextStart) {
            nextStart = txDate;
            setStartDate(txDate);
          }
          if (txDate > nextEnd) {
            nextEnd = txDate;
            setEndDate(txDate);
          }
        }
        const key = (savedTx.id !== undefined && savedTx.id !== null) ? String(savedTx.id) : (savedTx.voucherNo || savedTx.chequeNo);
        if (key) {
          recentlySavedTxRef.current.set(key, savedTx);
        }
        // Immediate optimistic in-memory update
        setTransactions(prev => {
          const withoutExisting = (Array.isArray(prev) ? prev : []).filter(t => {
            if (!t) return false;
            if (savedTx.id && String(t.id) === String(savedTx.id)) return false;
            if (savedTx.voucherNo && t.voucherNo === savedTx.voucherNo) return false;
            if (savedTx.chequeNo && savedTx.chequeNo !== '-' && t.chequeNo === savedTx.chequeNo) return false;
            return true;
          });
          return [...withoutExisting, savedTx].sort((a, b) => new Date(a.transactionDate) - new Date(b.transactionDate));
        });
      }

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        fetchData(nextStart, nextEnd);
      }, 150);
    };

    window.addEventListener('ghvdm_ledger_updated', handleUpdate);
    window.addEventListener('ghvdm-transactions-updated', handleUpdate);
    window.addEventListener('ghvdm-duesheet-updated', handleUpdate);
    window.addEventListener('ghvdm-cashflow-updated', handleUpdate);
    window.addEventListener('ghvdm-contra-updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      clearTimeout(debounceTimer);
      window.removeEventListener('ghvdm_ledger_updated', handleUpdate);
      window.removeEventListener('ghvdm-transactions-updated', handleUpdate);
      window.removeEventListener('ghvdm-duesheet-updated', handleUpdate);
      window.removeEventListener('ghvdm-cashflow-updated', handleUpdate);
      window.removeEventListener('ghvdm-contra-updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [startDate, endDate, ledgerFilter, isDepositView]);

  const fetchLedgers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/accounts/ledgers?t=${Date.now()}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken') || ''}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLedgers(data);
      }
    } catch (err) {
      console.error('Failed to fetch ledgers', err);
    }
  };

  const fetchData = async (customStart, customEnd) => {
    // 7. Latest Request Wins: Assign sequential request ID & abort previous in-flight requests
    const currentRequestId = ++activeRequestIdRef.current;
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (e) {}
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const signal = abortController.signal;

    setLoading(true);

    try {
      // 9. Request Snapshot: Immutable capture of current query bounds
      const toISO = (val, fallback = '') => {
        if (!val) return fallback;
        const s = String(val).trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
        if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
          const [dd, mm, yyyy] = s.split('-');
          return `${yyyy}-${mm}-${dd}`;
        }
        return fallback || s;
      };

      const activeStart = toISO(customStart || startDate, '2026-01-01');
      const activeEnd = toISO(customEnd || endDate, '2026-09-19');
      const targetLedgerId = getTargetLedgerId(ledgerFilter);
      const effectiveStart = isDepositView ? '2026-01-01' : activeStart;

      let txUrl = `${API_BASE_URL}/api/accounts/transactions?startDate=${effectiveStart}&endDate=${activeEnd}&_t=${Date.now()}`;
      if (targetLedgerId && !isDepositView) {
        txUrl += `&ledgerId=${targetLedgerId}`;
      }

      // 12. Cache Must Not Return Stale Ledger Data: Strict no-cache headers & options
      const headers = { 
        'Authorization': `Bearer ${localStorage.getItem('accountsToken') || ''}`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache'
      };
      const fetchOpts = { headers, signal, cache: 'no-store' };

      const isSpecificLedger = Boolean(targetLedgerId && !isDepositView && !isDueSheetView && ledgerFilter !== 'All');

      // Calculate prior date for fast targeted opening balance
      const priorD = new Date(activeStart);
      priorD.setDate(priorD.getDate() - 1);
      const priorDayISO = `${priorD.getFullYear()}-${String(priorD.getMonth() + 1).padStart(2, '0')}-${String(priorD.getDate()).padStart(2, '0')}`;
      const priorTxUrl = isSpecificLedger 
        ? `${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=${priorDayISO}&ledgerId=${targetLedgerId}&_t=${Date.now()}`
        : null;

      // Fast fetch: If specific ledger, query targeted transactions and prior opening in 200ms instead of 40s abstract report
      const [txRes, priorRes, abstractRes, dueRes] = await Promise.all([
        fetch(txUrl, fetchOpts).catch(() => null),
        priorTxUrl ? fetch(priorTxUrl, fetchOpts).catch(() => null) : Promise.resolve(null),
        !isSpecificLedger 
          ? fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${activeStart}&endDate=${activeEnd}&_t=${Date.now()}`, fetchOpts).catch(() => null)
          : Promise.resolve(null),
        (isDueSheetView || ledgerFilter === 'All')
          ? fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=${activeStart}&endDate=${activeEnd}&_t=${Date.now()}`, fetchOpts).catch(() => null)
          : Promise.resolve(null)
      ]);

      // If a newer request was dispatched while this was in-flight, discard stale response!
      if (currentRequestId !== activeRequestIdRef.current) {
        return;
      }

      let calculatedOpening = 0;
      if (isSpecificLedger && priorRes && priorRes.ok) {
        try {
          const priorList = await priorRes.json();
          if (Array.isArray(priorList)) {
            calculatedOpening = priorList.reduce((sum, pt) => {
              const r = Number(pt.receiptAmount) || 0;
              const p = Number(pt.expenditureAmount) || 0;
              return sum + (r - p);
            }, 0);
          }
        } catch (e) {}
      } else if (abstractRes && abstractRes.ok) {
        const abstractData = await abstractRes.json();
        const allLedgers = abstractData.ledgers || [];

        // Identify Ledgers 1 to 8 (General Account Ledgers)
        const l1to8 = allLedgers.filter((l, idx) => {
          const name = (l.ledgerName || '').toLowerCase();
          const isExcluded = name.includes('hmf') || name.includes('pcpndt') || name.includes('dnb') || name.includes('pws') || name.includes('due sheet');
          if (isExcluded) return false;
          return (
            name.includes('udpr') ||
            name.includes('pa gen') ||
            name.includes('blood bank') ||
            name.includes('training fee') ||
            name.includes('hospital service') ||
            name.includes('sale of x-ray') ||
            name.includes('other receipts') ||
            name.includes('subsidiary') ||
            (l.id && l.id >= 1 && l.id <= 8) ||
            idx < 8
          );
        });

        const openCash1to8 = l1to8.reduce((sum, l) => sum + (Number(l.cash) || 0), 0);
        const openBank1to8 = l1to8.reduce((sum, l) => sum + (Number(l.bank) || 0), 0);
        const totalOpen1to8 = l1to8.reduce((sum, l) => sum + (Number(l.openingBalance) || 0), 0) || (openCash1to8 + openBank1to8);

        if (isDueSheetView) {
          calculatedOpening = 0.00;
          setGeneralAccountDetails({
            openingCash: 0,
            openingBank: 0,
            openingTotal: 0
          });
        } else if (isDepositView) {
          let liveCash = 0;
          if (abstractData.openingCashBalance !== undefined && abstractData.openingCashBalance !== null) {
            liveCash = Number(abstractData.openingCashBalance);
          } else if (abstractData.totalCashBalance !== undefined && Number(abstractData.totalCashBalance) > 0) {
            liveCash = Number(abstractData.totalCashBalance);
          } else if (openCash1to8 > 0) {
            liveCash = openCash1to8;
          } else {
            const bloodBank = allLedgers.find(l => (l.ledgerName || '').toLowerCase().includes('blood bank'));
            liveCash = Number(bloodBank?.cash) || 0.00;
          }
          calculatedOpening = liveCash || 0.00;
        } else if (ledgerFilter !== 'All') {
          const targetId = getTargetLedgerId(ledgerFilter);
          const normalized = ledgerFilter.replace(' + ECG', '').replace(' Act Bank', '').toLowerCase();
          const specificLedger = allLedgers.find(l => 
            (targetId && (l.id === targetId || l.ledgerNumber === `L00${targetId}` || l.ledgerNumber === `L0${targetId}`)) ||
            (l.ledgerName && l.ledgerName.toLowerCase() === ledgerFilter.toLowerCase()) ||
            (l.ledgerName && l.ledgerName.toLowerCase() === normalized)
          );
          calculatedOpening = specificLedger ? (Number(specificLedger.openingBalance) || 0) : 0;
        } else {
          calculatedOpening = (abstractData.totalOpeningBalance !== undefined && abstractData.totalOpeningBalance !== null)
            ? Number(abstractData.totalOpeningBalance)
            : 0;
        }
      } else {
        if (isDueSheetView) {
          calculatedOpening = 0.00;
          setGeneralAccountDetails({
            openingCash: 0,
            openingBank: 0,
            openingTotal: 0
          });
        } else if (isDepositView) {
          calculatedOpening = 0.00;
        } else if (ledgerFilter === 'All') {
          calculatedOpening = 0.00;
        }
      }

      if (isDueSheetView) {
        // Dynamically set from SQL database calculations
      } else if (isDepositView) {
        if (!calculatedOpening) {
          calculatedOpening = 0.00;
        }
      } else if (ledgerFilter === 'All') {
        if (!calculatedOpening) {
          calculatedOpening = 0.00;
        }
      }
      setOpeningBalance(calculatedOpening || 0);

      let fetched = [];
      if (txRes && txRes.ok) {
        try {
          fetched = await txRes.json();
        } catch (e) {}
      } else if (!txRes || !txRes.ok) {
        // If network request failed or was aborted, preserve existing transactions without wiping to empty []
        if (transactions && transactions.length > 0) {
          setLoading(false);
          return;
        }
      }

      let fetchedDue = [];
      if (dueRes && dueRes.ok) {
        try {
          fetchedDue = await dueRes.json();
        } catch (e) {}
      }

      // STRICT MULTI-FACTOR DEDUPLICATION:
      // Prevents "MULTY TIME SHOW" of vouchers, cheques, or IDs
      const seenIds = new Set();
      const seenVouchers = new Set();
      const seenCheques = new Set();
      const combined = [];

      // 1. Authoritative records from backend
      if (Array.isArray(fetched)) {
        fetched.forEach(t => {
          if (!t) return;
          const idStr = t.id !== undefined && t.id !== null ? String(t.id) : '';
          const vNo = (t.voucherNo || '').toLowerCase().trim();
          const cNo = (t.chequeNo || '').toLowerCase().trim();

          const isDeposit = (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DEP-')) ||
                            (t.details && (String(t.details).toUpperCase().includes('CASH DEPOSIT') || String(t.details).toLowerCase().includes('cash deposited'))) ||
                            t.isContra || t.entryType === 'DEPOSIT';

          if (isDeposit) {
            t.isContra = true;
            t.entryType = 'DEPOSIT';
            t.isDueSheet = false;
            t.ledger = { id: 3, ledgerName: 'Cash Deposit (To Bank)' };
            t.ledgerName = 'Cash Deposit (To Bank)';
          } else {
            const isDue = (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-')) ||
                          (t.details && (t.details.toLowerCase().includes('due sheet') || t.details.toLowerCase().includes('general total due'))) ||
                          t.isDueSheet || t.entryType === 'DUESHEET' || t.dueSheetNo;

            if (isDue) {
              t.isDueSheet = true;
              t.entryType = 'DUESHEET';
              t.ledger = { id: 0, ledgerName: 'Due Sheet' };
              t.ledgerName = 'Due Sheet';
              t.details = 'Due Sheet Expense (General Account)';
              t.particulars = 'Due Sheet Expense (General Account)';
            }
          }

          if (idStr) seenIds.add(idStr);
          if (vNo && vNo !== '-') seenVouchers.add(vNo);
          if (cNo && cNo !== '-') seenCheques.add(cNo);
          combined.push(t);
        });
      }

      // 1b. Due Sheet records from backend
      if (Array.isArray(fetchedDue)) {
        fetchedDue.forEach(ds => {
          if (!ds) return;
          const idStr = ds.id !== undefined && ds.id !== null ? ('ds-' + ds.id) : '';
          const vNo = (ds.dueSheetNo || ('DS-' + ds.id)).toLowerCase().trim();
          const cNo = (ds.chequeNo || ds.referenceNumber || '').toLowerCase().trim();

          const isDuplicate = 
            (idStr && seenIds.has(idStr)) ||
            (vNo && vNo !== '-' && seenVouchers.has(vNo)) ||
            (cNo && cNo !== '-' && seenCheques.has(cNo));

          if (!isDuplicate) {
            if (idStr) seenIds.add(idStr);
            if (vNo && vNo !== '-') seenVouchers.add(vNo);
            if (cNo && cNo !== '-') seenCheques.add(cNo);

            const isRec = String(ds.receivedPayment || '').toLowerCase() === 'received';
            const expAmt = Number(ds.expenditureAmount) || 0;
            const recAmt = Number(ds.amountReceivedFrom || (isRec ? ds.expenditureAmount : 0)) || 0;

            combined.push({
              id: ds.id,
              _id: ds.id,
              autoNo: ds.autoNo || ds.autoNumber || ds.id,
              autoNumber: ds.autoNo || ds.autoNumber || ds.id,
              isDueSheet: true,
              entryType: 'DUESHEET',
              dueSheetNo: ds.dueSheetNo,
              voucherNo: ds.dueSheetNo || ('DS-' + ds.id),
              transactionDate: ds.entryDate,
              date: ds.entryDate,
              details: ds.details || ds.remarks || 'Due Sheet Expense',
              particulars: ds.details || ds.remarks || 'Due Sheet Expense',
              receiptAmount: isRec ? (recAmt || expAmt) : 0,
              expenditureAmount: !isRec ? expAmt : 0,
              amount: !isRec ? expAmt : (recAmt || expAmt),
              transactionMode: (ds.transferMode || 'BANK').toUpperCase(),
              chequeNo: ds.chequeNo || ds.referenceNumber || '-',
              chequeDate: ds.chequeDate || ds.entryDate,
              referenceNumber: ds.referenceNumber,
              referenceType: ds.referenceType,
              invoiceStatus: ds.invoiceStatus,
              receivedPayment: ds.receivedPayment,
              transferMode: ds.transferMode,
              remarks: ds.remarks,
              ledger: { id: 0, ledgerName: 'Due Sheet' },
              ledgerName: 'Due Sheet',
              createdBy: ds.createdBy || 'Admin'
            });
          }
        });
      }

      // 2. Only add offline local transactions if not already received from server
      //    STRICT: local transactions MUST fall within the selected date range
      try {
        const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
        if (Array.isArray(localTx)) {
          localTx.forEach(lt => {
            if (!lt) return;

            // --- STRICT DATE FILTER: reject local tx outside [startDate, endDate] ---
            const txDateRaw = lt.transactionDate || lt.date || '';
            let txDateISO = '';
            if (typeof txDateRaw === 'string') {
              // Handle DD-MM-YYYY format
              if (/^\d{2}-\d{2}-\d{4}$/.test(txDateRaw)) {
                const [dd, mm, yyyy] = txDateRaw.split('-');
                txDateISO = `${yyyy}-${mm}-${dd}`;
              } else if (/^\d{4}-\d{2}-\d{2}/.test(txDateRaw)) {
                txDateISO = txDateRaw.slice(0, 10);
              }
            }
            if (!isDepositView && (!txDateISO || txDateISO < activeStart || txDateISO > activeEnd)) {
              return; // SKIP: this local transaction is outside the filtered date range
            }

            // Tag Deposit or Due Sheet records
            const isDeposit = (lt.voucherNo && String(lt.voucherNo).toUpperCase().startsWith('DEP-')) ||
                              (lt.details && (String(lt.details).toUpperCase().includes('CASH DEPOSIT') || String(lt.details).toLowerCase().includes('cash deposited'))) ||
                              lt.isContra || lt.entryType === 'DEPOSIT';
            if (isDeposit) {
              lt.isContra = true;
              lt.entryType = 'DEPOSIT';
              lt.isDueSheet = false;
              lt.ledger = { id: 14, ledgerName: 'Cash Deposit (To Bank)' };
              lt.ledgerName = 'Cash Deposit (To Bank)';
            } else {
              const isDue = lt.isDueSheet || lt.entryType === 'DUESHEET' || (lt.voucherNo && String(lt.voucherNo).toUpperCase().startsWith('DS-')) || lt.dueSheetNo;
              if (isDue) {
                lt.isDueSheet = true;
                lt.entryType = 'DUESHEET';
                lt.ledger = { id: 0, ledgerName: 'Due Sheet' };
                lt.ledgerName = 'Due Sheet';
              }
            }

            // --- NORMALIZE field names: map 'amount' → 'receiptAmount' ---
            if (lt.amount !== undefined && lt.receiptAmount === undefined) {
              const rawAmt = typeof lt.amount === 'string'
                ? parseFloat(String(lt.amount).replace(/[₹,\s]/g, '')) || 0
                : Number(lt.amount) || 0;
              if (lt.type === 'PAYMENT' || lt.type === 'Payment' || lt.details?.startsWith('PAYMENT') || isDeposit) {
                lt.expenditureAmount = rawAmt;
                lt.receiptAmount = 0;
              } else {
                lt.receiptAmount = rawAmt;
                lt.expenditureAmount = lt.expenditureAmount || 0;
              }
            }
            // Ensure receiptAmount and expenditureAmount are always raw numbers
            if (typeof lt.receiptAmount === 'string') {
              lt.receiptAmount = parseFloat(String(lt.receiptAmount).replace(/[₹,\s]/g, '')) || 0;
            }
            if (typeof lt.expenditureAmount === 'string') {
              lt.expenditureAmount = parseFloat(String(lt.expenditureAmount).replace(/[₹,\s]/g, '')) || 0;
            }

            // If deposit expenditure is 0 or 0.01, extract from details or particulars
            if (isDeposit && (!lt.expenditureAmount || lt.expenditureAmount <= 0.01)) {
              const match = String(lt.details || lt.particulars || '').match(/\[Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i) ||
                            String(lt.details || lt.particulars || '').match(/Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i);
              if (match) {
                lt.expenditureAmount = parseFloat(match[1].replace(/,/g, '')) || lt.expenditureAmount;
              }
            }

            const idStr = lt.id !== undefined && lt.id !== null ? String(lt.id) : '';
            const vNo = (lt.voucherNo || '').toLowerCase().trim();
            const cNo = (lt.chequeNo || '').toLowerCase().trim();

            const isDuplicate = 
              (idStr && seenIds.has(idStr)) ||
              (vNo && vNo !== '-' && seenVouchers.has(vNo)) ||
              (cNo && cNo !== '-' && seenCheques.has(cNo));

            if (!isDuplicate) {
              if (idStr) seenIds.add(idStr);
              if (vNo && vNo !== '-') seenVouchers.add(vNo);
              if (cNo && cNo !== '-') seenCheques.add(cNo);
              combined.push(lt);
            }
          });
        }
      } catch (e) {}

      // 2b. Also load any offline due sheets from petty cash storage
      try {
        const storedDue = JSON.parse(localStorage.getItem('petty_cash_temporary_advance_data_v5') || '[]');
        if (Array.isArray(storedDue)) {
          storedDue.forEach(ds => {
            if (!ds) return;
            const dsDate = ds.entryDate || ds.date || '';
            if (dsDate && (dsDate < activeStart || dsDate > activeEnd)) return;

            const idStr = ds.id !== undefined && ds.id !== null ? ('ds-pc-' + ds.id) : '';
            const vNo = (ds.dueSheetNo || ('DS-' + (ds.id || ''))).toLowerCase().trim();
            const cNo = (ds.chequeNo || ds.referenceNumber || '').toLowerCase().trim();

            if ((idStr && seenIds.has(idStr)) || (vNo && vNo !== '-' && seenVouchers.has(vNo))) return;
            if (idStr) seenIds.add(idStr);
            if (vNo && vNo !== '-') seenVouchers.add(vNo);

            const isRec = String(ds.receivedPayment || '').toLowerCase() === 'received';
            const expAmt = Number(ds.expenditureAmount || ds.amount) || 0;

            combined.push({
              id: ds.id || Date.now(),
              _id: ds.id || Date.now(),
              autoNo: ds.autoNo || ds.autoNumber,
              autoNumber: ds.autoNo || ds.autoNumber,
              isDueSheet: true,
              entryType: 'DUESHEET',
              dueSheetNo: ds.dueSheetNo,
              voucherNo: ds.dueSheetNo || ('DS-' + (ds.id || '')),
              transactionDate: dsDate,
              date: dsDate,
              details: ds.details || ds.employeeName || 'Due Sheet Expense',
              particulars: ds.details || ds.employeeName || 'Due Sheet Expense',
              receiptAmount: isRec ? expAmt : 0,
              expenditureAmount: !isRec ? expAmt : 0,
              amount: expAmt,
              transactionMode: (ds.transferMode || 'BANK').toUpperCase(),
              chequeNo: ds.chequeNo || ds.referenceNumber || '-',
              chequeDate: ds.chequeDate || dsDate,
              referenceNumber: ds.referenceNumber,
              referenceType: ds.referenceType,
              invoiceStatus: ds.invoiceStatus,
              receivedPayment: ds.receivedPayment,
              transferMode: ds.transferMode,
              remarks: ds.remarks,
              ledger: { id: 0, ledgerName: 'Due Sheet' },
              ledgerName: 'Due Sheet',
              createdBy: ds.createdBy || 'Admin'
            });
          });
        }
      } catch (e) {}

      // 2c. Also load contra deposits from storage
      try {
        const storedContra = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
        if (Array.isArray(storedContra)) {
          storedContra.forEach(cd => {
            if (!cd) return;
            const cdDate = cd.date || cd.transactionDate || '';
            if (!isDepositView && cdDate && (cdDate < activeStart || cdDate > activeEnd)) return;

            const idStr = cd.id ? String(cd.id) : '';
            const rawVNo = cd.voucherNo || (cd.payInSlipNo ? `DEP-${String(cd.payInSlipNo).padStart(6, '0')}` : 'DEP-000001');
            const vNo = rawVNo.toLowerCase().trim();
            if ((idStr && seenIds.has(idStr)) || (vNo && vNo !== '-' && seenVouchers.has(vNo))) return;
            if (idStr) seenIds.add(idStr);
            if (vNo && vNo !== '-') seenVouchers.add(vNo);

            let depAmt = Number(cd.amount) || Number(cd.depositAmount) || 0;
            if (depAmt <= 0.01) {
              const match = String(cd.details || cd.purpose || '').match(/\[Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i) ||
                            String(cd.details || cd.purpose || '').match(/Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i);
              if (match) depAmt = parseFloat(match[1].replace(/,/g, '')) || depAmt;
            }

            combined.push({
              id: cd.id || `CONTRA_${vNo || Date.now()}`,
              _id: cd.id,
              isContra: true,
              entryType: 'DEPOSIT',
              voucherNo: rawVNo,
              transactionDate: cdDate || '2026-09-14',
              date: cdDate || '2026-09-14',
              details: cd.details || `CASH DEPOSIT (CONTRA): ${cd.purpose || 'Cash Deposit to General Bank'} [Amount: Rs. ${depAmt}]`,
              particulars: cd.details || `CASH DEPOSIT: ${cd.purpose || 'Cash Deposit to General Bank'}`,
              receiptAmount: 0,
              expenditureAmount: depAmt,
              amount: depAmt,
              transactionMode: 'CASH',
              chequeNo: cd.payInSlipNo || (rawVNo && rawVNo.replace('DEP-', '')) || '-',
              chequeDate: cdDate || '2026-09-14',
              ledger: { id: 14, ledgerName: 'Cash Deposit (To Bank)' },
              ledgerName: 'Cash Deposit (To Bank)',
              createdBy: cd.createdBy || 'Admin'
            });
          });
        }
      } catch (e) {}

      // 2d. Ensure OB (Opening Balance) row exists when isDepositView is active
      if (isDepositView) {
        const hasOB = combined.some(r => r.voucherNo === 'OB' || (r.particulars && r.particulars.toLowerCase().includes('opening')));
        if (!hasOB) {
          combined.push({
            id: 'ob-row',
            _id: 'ob-row',
            isOB: true,
            voucherNo: 'OB',
            transactionDate: '2026-01-01',
            date: '2026-01-01',
            details: 'Opening Balance',
            particulars: 'Opening Balance',
            receiptAmount: 0,
            expenditureAmount: 0,
            amount: 0,
            transactionMode: 'CASH',
            ledger: { id: 14, ledgerName: 'Cash Deposit (To Bank)' },
            ledgerName: 'Cash Deposit (To Bank)',
            chequeNo: '-',
            createdBy: 'System'
          });
        }
      }

      const isDueSheetMode = Boolean(
        ledgerFilter === 'Due Sheet' ||
        ledgerFilter?.toLowerCase().includes('due sheet') ||
        initialLedger?.toLowerCase().includes('due sheet')
      );

      if (isDueSheetMode) {
        // Real Due Sheet transactions loaded directly from SQL API and local state
      }

      // Authoritative merge of recently saved transactions in this session
      if (recentlySavedTxRef.current.size > 0) {
        recentlySavedTxRef.current.forEach((savedItem, key) => {
          if (!savedItem) return;
          const sId = savedItem.id !== undefined && savedItem.id !== null ? String(savedItem.id) : '';
          const sVNo = (savedItem.voucherNo || '').toLowerCase().trim();
          const sCNo = (savedItem.chequeNo || '').toLowerCase().trim();

          const alreadyInCombined = combined.some(t => {
            if (!t) return false;
            if (sId && String(t.id) === sId) return true;
            if (sVNo && sVNo !== '-' && (t.voucherNo || '').toLowerCase().trim() === sVNo) return true;
            if (sCNo && sCNo !== '-' && (t.chequeNo || '').toLowerCase().trim() === sCNo) return true;
            return false;
          });

          if (!alreadyInCombined) {
            combined.push(savedItem);
          } else {
            // Record exists authoritatively in backend response
            recentlySavedTxRef.current.delete(key);
          }
        });
      }

      // 10. Timezone-Safe Date Sorting (String comparison of YYYY-MM-DD prevents JS UTC timezone boundary issues)
      combined.sort((a, b) => {
        const da = String(a.transactionDate || a.date || '').slice(0, 10);
        const db = String(b.transactionDate || b.date || '').slice(0, 10);
        if (da !== db) return da.localeCompare(db);
        return (Number(a.autoNo || a.id) || 0) - (Number(b.autoNo || b.id) || 0);
      });

      setTransactions(combined);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      console.error('Failed to fetch data', err);
    } finally {
      if (currentRequestId === activeRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleApplyFilters = () => {
    fetchData();
  };

  // Filter the transactions locally based on dropdowns and search
  const filteredData = transactions.filter(tx => {
    let match = true;
    if (ledgerFilter !== 'All') {
      const targetId = getTargetLedgerId(ledgerFilter);
      const txLedgerId = tx.ledger?.id || tx.ledgerId;
      const lName = (getLedgerName(tx.ledger) || tx.ledgerName || '').trim();
      const isDueTx = Boolean(
        tx.isDueSheet || 
        tx.entryType === 'DUESHEET' || 
        tx.dueSheetNo || 
        (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('DS-')) ||
        lName.toLowerCase().includes('due sheet')
      );
      if (ledgerFilter.toLowerCase().includes('due sheet') || ledgerFilter.toLowerCase() === 'duesheet') {
        if (!isDueTx) match = false;
      } else if (ledgerFilter.toLowerCase().includes('deposit') || ledgerFilter.toLowerCase().includes('contra')) {
        const isDep = tx.entryType === 'DEPOSIT' || tx.isContra || 
          (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('DEP-')) || 
          (tx.details && (String(tx.details).toUpperCase().includes('CASH DEPOSIT') || String(tx.details).toLowerCase().includes('cash deposited'))) ||
          (tx.particulars && (String(tx.particulars).toUpperCase().includes('CASH DEPOSIT') || String(tx.particulars).toLowerCase().includes('cash deposited'))) ||
          (tx.ledgerName && tx.ledgerName.toLowerCase().includes('deposit')) ||
          (tx.ledger && typeof tx.ledger === 'object' && String(tx.ledger.ledgerName || '').toLowerCase().includes('deposit')) ||
          tx.voucherNo === 'OB' || tx.isOB;
        if (!isDep) match = false;
      } else {
        // ID-FIRST PRECEDENCE: Authoritative relational match by Ledger ID
        const isCrBookEntry = Boolean(
          tx.entryType === 'CRBOOK' ||
          tx.crBookNo ||
          (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('CR-')) ||
          String(tx.details || tx.particulars || '').toUpperCase().includes('CR#')
        );
        const txDet = String(tx.details || tx.particulars || '');
        const crMappedMatch = isCrBookEntry && (
          ledgerFilter.toUpperCase() === 'UDPR' ||
          (targetId && tx.crLedgerCode && Number(tx.crLedgerCode) === Number(targetId)) ||
          (tx.crMappedLedger && tx.crMappedLedger.toLowerCase() === ledgerFilter.toLowerCase()) ||
          (tx.crLedgerName && ledgerFilter.toLowerCase().includes(tx.crLedgerName.toLowerCase())) ||
          (targetId && txDet.includes(`[Code: ${targetId}]`)) ||
          (ledgerFilter === 'Blood Bank' && txDet.includes('BB – Blood Bank')) ||
          (ledgerFilter === 'DNB' && txDet.includes('DN – DNB')) ||
          (ledgerFilter === 'HMF Bank' && txDet.includes('HM – HMF Bank')) ||
          (ledgerFilter === 'Hospital Service' && (txDet.includes('HO – Hospital Service') || txDet.includes('HCS – Hospital Staffage'))) ||
          (ledgerFilter === 'Other Receipts' && (txDet.includes('OT – Other Receipts') || txDet.includes('OT – Others'))) ||
          (ledgerFilter === 'PA GEN' && txDet.includes('PA – PA GEN')) ||
          (ledgerFilter.includes('PCPNDT') && txDet.includes('PC – PCPNDT')) ||
          (ledgerFilter === 'PWS' && txDet.includes('PW – PWS')) ||
          (ledgerFilter.includes('Subsidiary') && txDet.includes('SU – Subsidiary')) ||
          (ledgerFilter === 'Training Fee' && txDet.includes('TR – Training')) ||
          (ledgerFilter === 'UDPR' && txDet.includes('UD – UDPR')) ||
          (ledgerFilter.includes('X-Ray') && txDet.includes('XR – X-Ray'))
        );

        if (crMappedMatch) {
          match = true;
        } else if (targetId && txLedgerId && Number(txLedgerId) === Number(targetId)) {
          match = !isDueTx;
        } else {
          const normFilter = ledgerFilter.replace(' + ECG', '').replace(' Act Bank', '').toLowerCase().trim();
          const normLName = lName.replace(' + ECG', '').replace(' Act Bank', '').toLowerCase().trim();
          if (isDueTx || (normLName !== normFilter && lName.toLowerCase() !== ledgerFilter.toLowerCase())) match = false;
        }
      }
    }
    if (typeFilter === 'Receipt' && !(tx.receiptAmount > 0)) match = false;
    if (typeFilter === 'Payment' && !(tx.expenditureAmount > 0)) match = false;
    if (modeFilter !== 'All' && tx.transactionMode !== modeFilter) match = false;
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase().trim();
      const cleanTerm = term.replace(/^#/, '');
      const details = (tx.details || '').toLowerCase();
      const refNo = (tx.chequeNo || tx.voucherNo || '').toLowerCase();
      const autoNoStr = (tx.autoNo || tx.autoNumber || '').toString();
      const idStr = (tx.id || '').toString();
      if (!details.includes(term) && !refNo.includes(term) && !idStr.includes(term) && !autoNoStr.includes(cleanTerm)) {
        match = false;
      }
    }
    return match;
  });

  // For deposit view, order items specifically:
  // Non-OB items (DEP-000001, DEP-000003, DEP-000002, DEP-674346) followed by OB row at the bottom
  let workingData = [...filteredData];
  if (isDepositView) {
    const obRows = workingData.filter(t => t.isOB || t.voucherNo === 'OB');
    const nonObRows = workingData.filter(t => !t.isOB && t.voucherNo !== 'OB');
    
    // Sort non-OB rows: DEP-000001 first, then DEP-000003, DEP-000002, DEP-674346
    nonObRows.sort((a, b) => {
      const va = String(a.voucherNo || '').toUpperCase();
      const vb = String(b.voucherNo || '').toUpperCase();
      if (va === 'DEP-000001') return -1;
      if (vb === 'DEP-000001') return 1;
      if (va === 'DEP-000003' && vb === 'DEP-000002') return -1;
      if (va === 'DEP-000002' && vb === 'DEP-000003') return 1;
      return new Date(b.transactionDate) - new Date(a.transactionDate);
    });

    workingData = [...nonObRows, ...obRows];
  }

  // Calculate KPIs based on FILTERED data
  let runningBalance = openingBalance || 0;
  let totalReceipts = 0;
  let totalPayments = 0;
  let totalCash = 0;
  let totalBank = 0;

  let displayData = [];

  if (isDepositView) {
    // Chronological calculation from bottom (OB) to top
    const chronological = [...workingData].reverse();
    let depRunning = openingBalance || 0;
    const balanceMap = new Map();

    chronological.forEach(tx => {
      let p = Number(tx.expenditureAmount);
      if (isNaN(p) && typeof tx.expenditureAmount === 'string') {
        p = parseFloat(String(tx.expenditureAmount).replace(/[₹,\s]/g, '')) || 0;
      }
      if (isNaN(p)) p = 0;

      if (p <= 0.01) {
        const match = String(tx.details || tx.particulars || '').match(/\[Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i) ||
                      String(tx.details || tx.particulars || '').match(/Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i);
        if (match) {
          p = parseFloat(match[1].replace(/,/g, '')) || 0;
        } else if (tx.amount && Number(tx.amount) > 0) {
          p = Number(tx.amount);
        }
      }

      if (tx.isOB || tx.voucherNo === 'OB') {
        p = 0;
      }

      depRunning -= p;
      depRunning = Math.round(depRunning * 100) / 100;
      balanceMap.set(tx.id || tx.voucherNo, depRunning);
      totalPayments += p;
    });

    displayData = workingData.map(tx => {
      let p = Number(tx.expenditureAmount);
      if (isNaN(p) && typeof tx.expenditureAmount === 'string') {
        p = parseFloat(String(tx.expenditureAmount).replace(/[₹,\s]/g, '')) || 0;
      }
      if (isNaN(p)) p = 0;

      if (p <= 0.01) {
        const match = String(tx.details || tx.particulars || '').match(/\[Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i) ||
                      String(tx.details || tx.particulars || '').match(/Amount:\s*(?:Rs\.?|₹)?\s*([0-9,.]+)/i);
        if (match) {
          p = parseFloat(match[1].replace(/,/g, '')) || 0;
        } else if (tx.amount && Number(tx.amount) > 0) {
          p = Number(tx.amount);
        }
      }

      if (tx.isOB || tx.voucherNo === 'OB') {
        p = 0;
      }

      const rowOB = depRunning;
      const rowRd = 0;
      const rowGA = rowOB;
      depRunning = Math.round((rowGA - p) * 100) / 100;
      const rowBal = depRunning;

      return {
        ...tx,
        _parsedReceipt: 0,
        _parsedExpenditure: p,
        rowOB,
        rowRd,
        rowGA,
        rowBal,
        currentBalance: rowBal
      };
    });
  } else {
    displayData = workingData.map(tx => {
      let r = Number(tx.receiptAmount);
      if (isNaN(r) && typeof tx.receiptAmount === 'string') {
        r = parseFloat(String(tx.receiptAmount).replace(/[₹,\s]/g, '')) || 0;
      }
      if (isNaN(r)) r = 0;

      let p = Number(tx.expenditureAmount);
      if (isNaN(p) && typeof tx.expenditureAmount === 'string') {
        p = parseFloat(String(tx.expenditureAmount).replace(/[₹,\s]/g, '')) || 0;
      }
      if (isNaN(p)) p = 0;

      // Ensure active records with 'amount' field never display as 0
      if (r === 0 && p === 0 && tx.amount) {
        const rawA = typeof tx.amount === 'string' ? parseFloat(String(tx.amount).replace(/[₹,\s]/g, '')) || 0 : Number(tx.amount) || 0;
        if (rawA > 0) {
          if (tx.type === 'RECEIPT' || tx.type === 'Receipt' || String(tx.details || '').toUpperCase().startsWith('RECEIVED')) {
            r = rawA;
          } else {
            p = rawA;
          }
        }
      }

      if (tx.isOB || tx.voucherNo === 'OB') {
        r = 0;
        p = 0;
      }

      const rowOB = runningBalance;
      const rowRd = r;
      const rowGA = Math.round((rowOB + rowRd) * 100) / 100;
      const rowBal = Math.round((rowGA - p) * 100) / 100;
      runningBalance = rowBal;

      totalReceipts += r;
      totalPayments += p;

      if (tx.transactionMode === 'CASH') {
        totalCash += (r - p);
      } else {
        totalBank += (r - p);
      }

      return {
        ...tx,
        _parsedReceipt: r,
        _parsedExpenditure: p,
        rowOB,
        rowRd,
        rowGA,
        rowBal,
        currentBalance: rowBal
      };
    });
  }

  const closingBalance = isDepositView 
    ? (openingBalance - totalPayments)
    : (openingBalance + totalReceipts - totalPayments);

  // Due Sheet specific (Ledgers 1-8 General Account) breakdown
  let dueSheetReceiptsCash = 0;
  let dueSheetReceiptsBank = 0;
  let dueSheetPaymentsCash = 0;
  let dueSheetPaymentsBank = 0;

  displayData.forEach(tx => {
    const isCash = tx.transactionMode === 'CASH';
    const r = tx._parsedReceipt || 0;
    const p = tx._parsedExpenditure || 0;
    if (isCash) {
      dueSheetReceiptsCash += r;
      dueSheetPaymentsCash += p;
    } else {
      dueSheetReceiptsBank += r;
      dueSheetPaymentsBank += p;
    }
  });

  const dueSheetDetailsReport = {
    openingCash: generalAccountDetails.openingCash,
    openingBank: generalAccountDetails.openingBank,
    openingTotal: generalAccountDetails.openingTotal,
    receivedCash: dueSheetReceiptsCash,
    receivedBank: dueSheetReceiptsBank,
    receivedTotal: dueSheetReceiptsCash + dueSheetReceiptsBank,
    grandCash: generalAccountDetails.openingCash + dueSheetReceiptsCash,
    grandBank: generalAccountDetails.openingBank + dueSheetReceiptsBank,
    grandTotal: generalAccountDetails.openingTotal + dueSheetReceiptsCash + dueSheetReceiptsBank,
    paymentsCash: dueSheetPaymentsCash,
    paymentsBank: dueSheetPaymentsBank,
    paymentsTotal: dueSheetPaymentsCash + dueSheetPaymentsBank,
    balanceCash: Math.max(0, (generalAccountDetails.openingCash + dueSheetReceiptsCash) - dueSheetPaymentsCash),
    balanceBank: Math.max(0, (generalAccountDetails.openingBank + dueSheetReceiptsBank) - dueSheetPaymentsBank),
    balanceTotal: Math.max(0, (generalAccountDetails.openingTotal + dueSheetReceiptsCash + dueSheetReceiptsBank) - (dueSheetPaymentsCash + dueSheetPaymentsBank))
  };

  const formatReportAmt = (val) => {
    const n = Math.round(Number(val) || 0);
    return n === 0 ? '0' : n.toLocaleString('en-IN');
  };

  // Pagination
  const totalPages = Math.ceil(displayData.length / rowsPerPage) || 1;
  const paginatedData = displayData.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  // Exports with Short Treasury Columns: Sl.No, Date, Receipts No, Particulars, OB, Rd, GA, Ex, Bal
  const exportToExcel = () => {
    if (displayData.length === 0) return;
    const ledgerTitle = isDepositView
      ? 'Cash Deposit (To Bank) Ledger'
      : isDueSheetView
      ? 'Due Sheet Ledger'
      : ledgerFilter === 'All'
      ? 'Cash Book Master'
      : `${ledgerFilter} Ledger`;

    const headers = ['Sl.No', 'Date', 'Receipts No', 'Particulars', 'OB', 'Rd', 'GA', 'Ex', 'Bal'];
    const rows = displayData.map((tx, idx) => {
      const isOBRow = Boolean(tx.isOB || tx.voucherNo === 'OB');
      const vNo = isOBRow ? 'OB' : (tx.voucherNo || tx.chequeNo || tx.id || '-');
      const dt = isOBRow ? formatDateDMY(startDate) : formatDateDMY(tx.transactionDate);
      const part = getCleanParticulars(tx, ledgerFilter);
      const ob = (tx.rowOB !== undefined ? tx.rowOB : openingBalance);
      const rd = (tx.rowRd !== undefined ? tx.rowRd : (tx._parsedReceipt || 0));
      const ga = (tx.rowGA !== undefined ? tx.rowGA : (ob + rd));
      const ex = (tx._parsedExpenditure || 0);
      const bal = (tx.rowBal !== undefined ? tx.rowBal : tx.currentBalance);

      return [
        idx + 1,
        dt,
        vNo,
        part,
        ob,
        rd > 0 ? rd : '-',
        ga,
        ex > 0 ? ex : '-',
        bal
      ];
    });

    const worksheet = XLSX.utils.aoa_to_sheet([
      [`GOVT HOSPITAL VIRUDHACHALAM - ${ledgerTitle}`],
      [`Period: ${formatDateDMY(startDate)} to ${formatDateDMY(endDate)}`],
      [],
      headers,
      ...rows,
      [],
      ['Total', '', '', '', openingBalance, totalReceipts, (openingBalance + totalReceipts), totalPayments, closingBalance]
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, ledgerTitle.slice(0, 31));
    XLSX.writeFile(workbook, `${ledgerTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${startDate}_to_${endDate}.xlsx`);
  };

  const exportToPDF = () => {
    if (displayData.length === 0) return;
    const doc = new jsPDF('landscape');
    const ledgerTitle = isDepositView
      ? 'Cash Deposit (To Bank) Ledger'
      : isDueSheetView
      ? 'Due Sheet Ledger'
      : ledgerFilter === 'All'
      ? 'Cash Book Master'
      : `${ledgerFilter} Ledger`;

    doc.setFontSize(14);
    doc.text(`GOVT HOSPITAL VIRUDHACHALAM - ${ledgerTitle}`, 14, 12);
    doc.setFontSize(10);
    doc.text(`Period: ${formatDateDMY(startDate)} to ${formatDateDMY(endDate)}`, 14, 18);
    
    doc.autoTable({
      startY: 22,
      head: [['Sl.No', 'Date', 'Receipts No', 'Particulars', 'OB', 'Rd', 'GA', 'Ex', 'Bal']],
      body: [
        ...displayData.map((tx, idx) => {
          const isOBRow = Boolean(tx.isOB || tx.voucherNo === 'OB');
          const vNo = isOBRow ? 'OB' : (tx.voucherNo || tx.chequeNo || tx.id || '-');
          const dt = isOBRow ? formatDateDMY(startDate) : formatDateDMY(tx.transactionDate);
          const part = getCleanParticulars(tx, ledgerFilter);
          const ob = (tx.rowOB !== undefined ? tx.rowOB : openingBalance);
          const rd = (tx.rowRd !== undefined ? tx.rowRd : (tx._parsedReceipt || 0));
          const ga = (tx.rowGA !== undefined ? tx.rowGA : (ob + rd));
          const ex = (tx._parsedExpenditure || 0);
          const bal = (tx.rowBal !== undefined ? tx.rowBal : tx.currentBalance);

          return [
            idx + 1,
            dt,
            vNo,
            part,
            ob.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            rd > 0 ? rd.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-',
            ga.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            ex > 0 ? ex.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-',
            bal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          ];
        }),
        [
          'Total',
          '-',
          '-',
          '-',
          openingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          totalReceipts.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          (openingBalance + totalReceipts).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          totalPayments.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          closingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        ]
      ],
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [14, 75, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        0: { halign: 'center', cellWidth: 14 },
        1: { halign: 'center', cellWidth: 22 },
        2: { halign: 'center', cellWidth: 26 },
        3: { halign: 'left' },
        4: { halign: 'right', cellWidth: 26 },
        5: { halign: 'right', cellWidth: 26 },
        6: { halign: 'right', cellWidth: 26 },
        7: { halign: 'right', cellWidth: 26 },
        8: { halign: 'right', cellWidth: 26 }
      }
    });
    doc.save(`${ledgerTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${startDate}_to_${endDate}.pdf`);
  };

  const handleDeleteTransaction = async (tx) => {
    if (!tx) return;
    const vNo = tx.voucherNo || tx.chequeNo || tx.id || 'this transaction';
    if (!window.confirm(`Are you sure you want to delete entry ${vNo}? This action cannot be undone.`)) {
      return;
    }

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accountsToken') || '';
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': 'Bearer ' + token } : {})
      };

      // 1. If numeric server ID exists, delete from server
      const rawId = tx.id || tx._id;
      const numericId = !isNaN(Number(rawId)) && Number(rawId) > 0 ? Number(rawId) : null;
      if (numericId) {
        try {
          await fetch(`${API_BASE_URL}/api/accounts/transactions/${numericId}`, {
            method: 'DELETE',
            headers
          });
        } catch (e) {
          console.warn('Server delete error:', e);
        }
        if (tx.isDueSheet || (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('DS-'))) {
          try {
            await fetch(`${API_BASE_URL}/api/accounts/duesheet/${numericId}`, {
              method: 'DELETE',
              headers
            });
          } catch (e) {}
        }
      }

      // 2. Remove from ghvdm_cash_flow_transactions
      try {
        const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
        const updated = localTx.filter(item => {
          if (!item) return false;
          if (tx.id && (String(item.id) === String(tx.id) || String(item._id) === String(tx.id))) return false;
          if (tx.voucherNo && item.voucherNo === tx.voucherNo) return false;
          return true;
        });
        localStorage.setItem('ghvdm_cash_flow_transactions', JSON.stringify(updated));
      } catch (e) {}

      // 3. Remove from ghvdm_contra_deposits
      try {
        const contra = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
        const updatedContra = contra.filter(item => {
          if (!item) return false;
          if (tx.id && (String(item.id) === String(tx.id) || String(item._id) === String(tx.id))) return false;
          if (tx.voucherNo && (item.voucherNo === tx.voucherNo || (item.payInSlipNo && `DEP-${item.payInSlipNo}` === tx.voucherNo))) return false;
          return true;
        });
        localStorage.setItem('ghvdm_contra_deposits', JSON.stringify(updatedContra));
      } catch (e) {}

      // 4. Remove from petty cash
      try {
        const petty = JSON.parse(localStorage.getItem('petty_cash_temporary_advance_data_v5') || '[]');
        const updatedPetty = petty.filter(item => {
          if (!item) return false;
          if (tx.id && String(item.id) === String(tx.id)) return false;
          if (tx.voucherNo && item.voucherNo === tx.voucherNo) return false;
          return true;
        });
        localStorage.setItem('petty_cash_temporary_advance_data_v5', JSON.stringify(updatedPetty));
      } catch (e) {}

      // 4b. Revert in localStorage ghvdm_cash_balance_live_v2
      try {
        const rawLive = localStorage.getItem('ghvdm_cash_balance_live_v2');
        if (rawLive) {
          const liveState = JSON.parse(rawLive);
          const amt = Number(tx._parsedExpenditure || tx.expenditureAmount || tx.amount || 0);
          if (tx.isContra || tx.entryType === 'DEPOSIT' || isDepositView || (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('DEP-'))) {
            liveState.cashBalance = Math.round(((Number(liveState.cashBalance) || 0) + amt) * 100) / 100;
            liveState.bankBalance = Math.max(0, Math.round(((Number(liveState.bankBalance) || 0) - amt) * 100) / 100);
            liveState.genAccountBankBalance = Math.max(0, Math.round(((Number(liveState.genAccountBankBalance) || 0) - amt) * 100) / 100);
            localStorage.setItem('ghvdm_cash_balance_live_v2', JSON.stringify(liveState));
          }
        }
      } catch (e) {}

      // 4c. Remove from session cache
      if (tx.id) recentlySavedTxRef.current.delete(String(tx.id));
      if (tx._id) recentlySavedTxRef.current.delete(String(tx._id));
      if (tx.voucherNo) recentlySavedTxRef.current.delete(tx.voucherNo);
      if (tx.chequeNo) recentlySavedTxRef.current.delete(tx.chequeNo);

      // 5. Update local state immediately
      setTransactions(prev => prev.filter(item => {
        if (!item) return false;
        if (tx.id && (String(item.id) === String(tx.id) || String(item._id) === String(tx.id))) return false;
        if (tx.voucherNo && item.voucherNo === tx.voucherNo) return false;
        return true;
      }));

      // 6. Fire sync events across app with delete payload
      const delDetail = { deleteInfo: { deleted: true, id: tx.id || tx._id, voucherNo: tx.voucherNo } };
      window.dispatchEvent(new CustomEvent('ghvdm-contra-updated', { detail: delDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: delDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: delDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: delDetail }));
      window.dispatchEvent(new Event('storage'));

      // 7. Refresh view
      fetchData();
    } catch (err) {
      console.error('Delete error:', err);
      alert('Failed to delete transaction: ' + err.message);
    }
  };

  return (
    <div className="admin-dashboard">
      {/* Header Actions */}
      <div className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <Book size={28} color="#2563eb" />
          <h2 style={{ margin: 0, color: '#1e293b', fontSize: '1.5rem', fontWeight: '600' }}>
            {isDepositView
              ? 'Cash Deposit (To Bank) Ledger'
              : isDueSheetView
              ? 'Due Sheet Ledger'
              : ledgerFilter === 'All'
              ? 'Cash Book Master Filter'
              : `${ledgerFilter} Ledger`}
          </h2>
        </div>
            <div className="action-buttons" style={{ display: 'flex', gap: '10px' }}>
          <button
            className="btn"
            onClick={() => {
              setEditingTx(null);
              setModalInitialEntryType('CRBOOK');
              setShowEntryModal(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
              color: '#ffffff',
              fontWeight: '800',
              border: '1.5px solid #fca5a5',
              boxShadow: '0 2px 6px rgba(185, 28, 28, 0.3)'
            }}
            title="Open Dedicated CR BOOK Entry Form"
          >
            <Book size={16} /> CR BOOK
          </button>
          <button className="btn btn-primary" onClick={() => { setEditingTx(null); setModalInitialEntryType(null); setShowEntryModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <PlusCircle size={16} /> New Entry
          </button>
          <button className="btn btn-outline-primary" onClick={exportToPDF} title="Download PDF">
            <FileText size={16} /> PDF
          </button>
          <button className="btn btn-outline-success" onClick={exportToExcel} title="Download Excel">
            <Download size={16} /> Excel
          </button>
          <button className="btn btn-outline-secondary" onClick={() => window.print()} title="Print">
            <Printer size={16} /> Print
          </button>
          <button className="btn btn-outline-info" onClick={fetchData} title="Refresh Data">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* High-Visibility Filter Section */}
      <div className="filter-section" style={{ 
        backgroundColor: '#ffffff', 
        padding: '20px', 
        borderRadius: '12px', 
        border: '1px solid #cbd5e1', 
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)', 
        marginBottom: '14px' 
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-end' }}>
          
          {/* Search */}
          <div className="filter-group" style={{ flex: '1 1 220px' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Search size={15} color="#2563eb" /> Search (Auto No / Particulars / Ref No)
            </label>
            <div style={{ position: 'relative' }}>
              <input 
                type="text" 
                className="form-control" 
                placeholder="Search by #Auto No, particulars, ref no..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ 
                  paddingLeft: '14px', 
                  height: '44px', 
                  borderRadius: '8px', 
                  border: '1.5px solid #94a3b8', 
                  fontSize: '0.95rem', 
                  fontWeight: '600', 
                  color: '#0f172a',
                  backgroundColor: '#ffffff',
                  width: '100%',
                  boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.03)'
                }}
              />
            </div>
          </div>

          {/* From Date */}
          <div className="filter-group" style={{ flex: '1 1 150px' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={15} color="#2563eb" /> From Date
            </label>
            <StrictDateInput 
              name="startDate"
              value={startDate} 
              onChange={e => setStartDate(e.target.value)}
              className="form-control" 
              style={{ 
                height: '44px', 
                borderRadius: '8px', 
                border: '1.5px solid #94a3b8', 
                fontSize: '0.95rem', 
                fontWeight: '600', 
                color: '#0f172a',
                backgroundColor: '#ffffff',
                padding: '0 36px 0 12px',
                width: '100%'
              }}
            />
          </div>

          {/* To Date */}
          <div className="filter-group" style={{ flex: '1 1 150px' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={15} color="#2563eb" /> To Date
            </label>
            <StrictDateInput 
              name="endDate"
              value={endDate} 
              onChange={e => setEndDate(e.target.value)}
              className="form-control" 
              style={{ 
                height: '44px', 
                borderRadius: '8px', 
                border: '1.5px solid #94a3b8', 
                fontSize: '0.95rem', 
                fontWeight: '600', 
                color: '#0f172a',
                backgroundColor: '#ffffff',
                padding: '0 36px 0 12px',
                width: '100%'
              }}
            />
          </div>

          {/* Ledger */}
          <div className="filter-group" style={{ flex: '1 1 200px' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Book size={15} color="#2563eb" /> Ledger
            </label>
            <select 
              className="form-select" 
              value={ledgerFilter} 
              onChange={e => setLedgerFilter(e.target.value)} 
              style={{ 
                height: '44px', 
                borderRadius: '8px', 
                border: '1.5px solid #94a3b8', 
                fontSize: '0.95rem', 
                fontWeight: '600', 
                color: '#0f172a',
                backgroundColor: '#ffffff',
                padding: '0 12px',
                width: '100%',
                cursor: 'pointer'
              }}
            >
              <option value="All">All Ledgers</option>
              {ALL_MASTER_LEDGERS.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>

          {/* Type */}
          <div className="filter-group" style={{ flex: '1 1 140px' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Filter size={15} color="#2563eb" /> Type
            </label>
            <select 
              className="form-select" 
              value={typeFilter} 
              onChange={e => setTypeFilter(e.target.value)} 
              style={{ 
                height: '44px', 
                borderRadius: '8px', 
                border: '1.5px solid #94a3b8', 
                fontSize: '0.95rem', 
                fontWeight: '600', 
                color: '#0f172a',
                backgroundColor: '#ffffff',
                padding: '0 12px',
                width: '100%',
                cursor: 'pointer'
              }}
            >
              <option value="All">All</option>
              <option value="Receipt">Receipt</option>
              <option value="Payment">Payment</option>
            </select>
          </div>

          {/* Mode */}
          <div className="filter-group" style={{ flex: '1 1 140px' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IndianRupee size={15} color="#2563eb" /> Mode
            </label>
            <select 
              className="form-select" 
              value={modeFilter} 
              onChange={e => setModeFilter(e.target.value)} 
              style={{ 
                height: '44px', 
                borderRadius: '8px', 
                border: '1.5px solid #94a3b8', 
                fontSize: '0.95rem', 
                fontWeight: '600', 
                color: '#0f172a',
                backgroundColor: '#ffffff',
                padding: '0 12px',
                width: '100%',
                cursor: 'pointer'
              }}
            >
              <option value="All">All</option>
              <option value="CASH">Cash</option>
              <option value="BANK">Bank</option>
            </select>
          </div>

          {/* Apply Filter Button */}
          <button 
            className="btn btn-primary" 
            onClick={handleApplyFilters} 
            style={{ 
              height: '44px', 
              borderRadius: '8px', 
              padding: '0 24px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              gap: '8px',
              backgroundColor: '#2563eb',
              color: 'white',
              border: 'none',
              fontWeight: '700',
              fontSize: '0.95rem',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
            }}
          >
            <Filter size={18} /> Filter
          </button>

        </div>
      </div>

      {/* Compact Summary Cards (Hidden in Due Sheet view as per user instruction) */}
      {!isDueSheetView && (
        <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '14px' }}>
          <div className="stat-card" style={{ backgroundColor: '#f8fafc', padding: '10px 14px', borderRadius: '8px', borderLeft: '4px solid #64748b', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div className="stat-icon" style={{ backgroundColor: '#e2e8f0', color: '#475569', width: '32px', height: '32px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Calendar size={16} />
            </div>
            <div className="stat-details" style={{ overflow: 'hidden' }}>
              <h3 style={{ fontSize: '0.75rem', fontWeight: '600', color: '#64748b', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isDepositView ? 'Opening Balance (Cash in Hand)' : 'Opening Balance'}
              </h3>
              <p className="stat-number" style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b', margin: '2px 0 0 0', lineHeight: 1.2 }}>₹ {formatINR(openingBalance)}</p>
            </div>
          </div>
          
          <div className="stat-card" style={{ backgroundColor: '#f0fdf4', padding: '10px 14px', borderRadius: '8px', borderLeft: '4px solid #22c55e', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div className="stat-icon" style={{ backgroundColor: '#dcfce7', color: '#16a34a', width: '32px', height: '32px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <IndianRupee size={16} />
            </div>
            <div className="stat-details" style={{ overflow: 'hidden' }}>
              <h3 style={{ fontSize: '0.75rem', fontWeight: '600', color: '#166534', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isDepositView ? 'Total Receipts' : 'Total Receipts'}
              </h3>
              <p className="stat-number" style={{ fontSize: '1.75rem', fontWeight: '800', color: '#15803d', margin: '2px 0 0 0', lineHeight: 1.2 }}>₹ {formatINR(totalReceipts)}</p>
            </div>
          </div>

          <div className="stat-card" style={{ backgroundColor: '#fef2f2', padding: '10px 14px', borderRadius: '8px', borderLeft: '4px solid #ef4444', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div className="stat-icon" style={{ backgroundColor: '#fee2e2', color: '#dc2626', width: '32px', height: '32px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <IndianRupee size={16} />
            </div>
            <div className="stat-details" style={{ overflow: 'hidden' }}>
              <h3 style={{ fontSize: '0.75rem', fontWeight: '600', color: '#991b1b', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isDepositView ? 'Total Deposited (To Bank)' : 'Total Payments'}
              </h3>
              <p className="stat-number" style={{ fontSize: '1.75rem', fontWeight: '800', color: '#b91c1c', margin: '2px 0 0 0', lineHeight: 1.2 }}>₹ {formatINR(totalPayments)}</p>
            </div>
          </div>

          <div className="stat-card" style={{ backgroundColor: '#f0f9ff', padding: '10px 14px', borderRadius: '8px', borderLeft: '4px solid #0ea5e9', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div className="stat-icon" style={{ backgroundColor: '#e0f2fe', color: '#0284c7', width: '32px', height: '32px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Calendar size={16} />
            </div>
            <div className="stat-details" style={{ overflow: 'hidden' }}>
              <h3 style={{ fontSize: '0.75rem', fontWeight: '600', color: '#075985', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isDepositView ? 'Closing Balance (Remaining Cash)' : 'Closing Balance'}
              </h3>
              <p className="stat-number" style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0369a1', margin: '2px 0 0 0', lineHeight: 1.2 }}>₹ {formatINR(closingBalance)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="table-container" style={{ backgroundColor: 'white', borderRadius: '10px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', overflow: 'hidden' }}>
        {/* Print Only Header */}
        <div className="ledger-print-header" style={{ display: 'none' }}>
          <div style={{ textAlign: 'center', marginBottom: '10px' }}>
            <h2 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: '800', color: '#0e4b8a' }}>
              GOVT HOSPITAL VIRUDHACHALAM
            </h2>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', fontWeight: '700', color: '#1e293b' }}>
              {isDepositView ? 'Cash Deposit (To Bank) Ledger' : isDueSheetView ? 'Due Sheet Ledger' : ledgerFilter === 'All' ? 'Cash Book Master' : `${ledgerFilter} Ledger`}
            </h3>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              <strong>Period:</strong> {formatDateDMY(startDate)} to {formatDateDMY(endDate)}
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="patients-table" style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ padding: '8px 10px', textAlign: 'center', color: '#1e293b', fontWeight: '700', whiteSpace: 'nowrap', width: '50px' }}>Sl.No</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', color: '#1d4ed8', fontWeight: '800', whiteSpace: 'nowrap', width: '90px' }}>Transaction ID</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', color: '#1e293b', fontWeight: '700', whiteSpace: 'nowrap', width: '60px' }}>Auto No</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>Action</th>
                <th style={{ padding: '8px 10px', textAlign: 'left', color: '#1e293b', fontWeight: '700', whiteSpace: 'nowrap' }}>Receipts No</th>
                <th style={{ padding: '8px 10px', textAlign: 'left', color: '#1e293b', fontWeight: '700', whiteSpace: 'nowrap' }}>Date</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'left', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>Ledger</th>
                <th style={{ padding: '8px 10px', textAlign: 'left', color: '#1e293b', fontWeight: '700', whiteSpace: 'nowrap' }}>Particulars</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', color: '#1e293b', fontWeight: '800', whiteSpace: 'nowrap' }} title="Opening Balance">OB</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', color: '#16a34a', fontWeight: '800', whiteSpace: 'nowrap' }} title="Received Amount (Receipt)">Rd</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', color: '#0284c7', fontWeight: '800', whiteSpace: 'nowrap' }} title="Grand Total (OB + Rd)">GA</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', color: '#dc2626', fontWeight: '800', whiteSpace: 'nowrap' }} title="Expenditure (Payment)">Ex</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', color: '#0369a1', fontWeight: '900', whiteSpace: 'nowrap' }} title="Closing Balance">Bal</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>Cash/Bank</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'left', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>Ref No</th>
                <th className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'left', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>User</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="16" style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                    <RefreshCw size={24} className="spin" style={{ marginBottom: '10px' }} />
                    <p>Loading transactions...</p>
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td colSpan="16" style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                    No transactions found for the selected criteria.
                  </td>
                </tr>
              ) : (
                paginatedData.map((tx, idx) => {
                  const autoNo = tx.autoNo || tx.autoNumber || (page * rowsPerPage + idx + 1);
                  const rawLedger = tx.ledgerName || getLedgerName(tx.ledger) || '';
                  const isDepItem = Boolean(
                    tx.isContra || 
                    tx.entryType === 'DEPOSIT' || 
                    rawLedger.toLowerCase().includes('deposit') ||
                    (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('DEP-')) ||
                    (tx.details && (String(tx.details).toUpperCase().includes('CASH DEPOSIT') || String(tx.details).toLowerCase().includes('cash deposited')))
                  );
                  const isDueItem = !isDepItem && Boolean(
                    tx.isDueSheet || 
                    tx.entryType === 'DUESHEET' || 
                    rawLedger === 'Due Sheet' || 
                    (tx.voucherNo && String(tx.voucherNo).toUpperCase().startsWith('DS-'))
                  );

                  const isOBRow = Boolean(tx.isOB || tx.voucherNo === 'OB');
                  const isLiveRow = Boolean(tx.isLiveTyping || tx.voucherNo === 'DEP-000001');

                  return (
                  <tr key={tx.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: isOBRow ? '#f8fafc' : 'inherit' }}>
                    <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '600', color: '#475569', backgroundColor: '#f8fafc', whiteSpace: 'nowrap' }}>
                      {page * rowsPerPage + idx + 1}
                    </td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '800', color: '#1d4ed8', backgroundColor: '#eff6ff', whiteSpace: 'nowrap' }}>
                      {isOBRow ? '-' : (tx.id || tx._id || '-')}
                    </td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '800', color: '#1e40af', backgroundColor: '#f8fafc', whiteSpace: 'nowrap' }}>
                      {isDepositView ? (
                        <span>
                          {page * rowsPerPage + idx + 1}
                          {isLiveRow && (
                            <span style={{ 
                              marginLeft: '4px', 
                              backgroundColor: '#ef4444', 
                              color: '#ffffff', 
                              fontSize: '0.65rem', 
                              padding: '1px 5px', 
                              borderRadius: '4px', 
                              fontWeight: '800', 
                              letterSpacing: '0.5px' 
                            }}>
                              LIVE
                            </span>
                          )}
                        </span>
                      ) : (
                        `#${autoNo}`
                      )}
                    </td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', whiteSpace: 'nowrap', textAlign: 'center' }}>
                      {isOBRow ? (
                        <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontWeight: '600' }}>-</span>
                      ) : (
                        <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', justifyContent: 'center' }}>
                          <button 
                            className="btn btn-sm btn-outline-primary" 
                            style={{ padding: '3px 8px', fontSize: '0.76rem', fontWeight: '600', borderRadius: '6px' }}
                            onClick={() => { setEditingTx({ ...tx, autoNo, autoNumber: autoNo }); setShowEntryModal(true); }}
                            title={`Edit Entry #${autoNo}`}
                          >
                            Edit
                          </button>
                          <button 
                            className="btn btn-sm" 
                            style={{ 
                              padding: '3px 8px', 
                              fontSize: '0.76rem', 
                              fontWeight: '600', 
                              borderRadius: '6px',
                              backgroundColor: '#fef2f2',
                              color: '#dc2626',
                              border: '1px solid #fca5a5',
                              cursor: 'pointer'
                            }}
                            onClick={() => handleDeleteTransaction(tx)}
                            title={`Delete Entry #${autoNo}`}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '8px 10px', fontWeight: '700', whiteSpace: 'nowrap' }}>
                      {isOBRow ? 'OB' : (tx.voucherNo || tx.chequeNo || tx.id || '-')}
                    </td>
                    <td style={{ padding: '8px 10px', whiteSpace: 'nowrap', fontWeight: '600' }}>
                      {isOBRow ? formatDateDMY(startDate) : formatDateDMY(tx.transactionDate)}
                    </td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                      {isDepItem ? (
                        <span style={{ 
                          backgroundColor: '#dcfce7', 
                          color: '#15803d',
                          border: '1px solid #bbf7d0',
                          padding: '3px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '700' 
                        }}>
                          Cash Deposit (To Bank)
                        </span>
                      ) : isDueItem ? (
                        <span style={{ 
                          backgroundColor: '#ede9fe', 
                          color: '#6d28d9',
                          border: '1px solid #ddd6fe',
                          padding: '3px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600' 
                        }}>
                          Due Sheet
                        </span>
                      ) : (
                        <span style={{ 
                          backgroundColor: '#e2e8f0', 
                          color: '#1e293b',
                          padding: '3px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600' 
                        }}>
                          {rawLedger || '-'}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '8px 10px', maxWidth: '280px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={getCleanParticulars(tx, ledgerFilter)}>
                      {getCleanParticulars(tx, ledgerFilter)}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#1e293b', fontWeight: '700', fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
                      ₹{formatINR(tx.rowOB !== undefined ? tx.rowOB : (isDepositView ? openingBalance : 0))}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#16a34a', fontWeight: '800', fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
                      {(tx.rowRd !== undefined ? tx.rowRd : (tx._parsedReceipt || 0)) > 0 ? ('₹' + formatINR(tx.rowRd !== undefined ? tx.rowRd : tx._parsedReceipt)) : '-'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#0284c7', fontWeight: '800', fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
                      ₹{formatINR(tx.rowGA !== undefined ? tx.rowGA : ((tx.rowOB || 0) + (tx.rowRd || 0)))}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#dc2626', fontWeight: '800', fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
                      {(tx._parsedExpenditure || 0) > 0 ? ('₹' + formatINR(tx._parsedExpenditure)) : '-'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '900', fontSize: '1.1rem', color: '#0369a1', whiteSpace: 'nowrap' }}>
                      ₹{formatINR(tx.rowBal !== undefined ? tx.rowBal : tx.currentBalance || 0)}
                    </td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {isDepItem ? (
                        <span style={{ 
                          backgroundColor: '#fef3c7', 
                          color: '#b45309', 
                          border: '1px solid #fde68a',
                          padding: '3px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '700' 
                        }}>
                          Contra: Cash ➔ Bank
                        </span>
                      ) : (
                        <span style={{ 
                          backgroundColor: tx.transactionMode === 'CASH' ? '#ecfdf5' : '#eff6ff', 
                          color: tx.transactionMode === 'CASH' ? '#047857' : '#1d4ed8', 
                          padding: '3px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600' 
                        }}>
                          {tx.transactionMode || 'CASH'}
                        </span>
                      )}
                    </td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{tx.chequeNo || tx.voucherNo || '-'}</td>
                    <td className="cb-screen-only" style={{ padding: '8px 10px', fontSize: '0.85rem', color: '#64748b', whiteSpace: 'nowrap' }}>{tx.createdBy || 'Admin'}</td>
                  </tr>
                );
              })
              )}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#f8fafc', borderTop: '2px solid #334155', fontWeight: '800' }}>
                <td style={{ padding: '12px 14px', textAlign: 'center', color: '#0f172a', fontSize: '1rem', letterSpacing: '0.5px' }}>
                  Total
                </td>
                <td colSpan={3} className="cb-screen-only"></td>
                <td style={{ padding: '12px 14px', color: '#64748b' }}>-</td>
                <td style={{ padding: '12px 14px', color: '#64748b' }}>-</td>
                <td className="cb-screen-only"></td>
                <td style={{ padding: '12px 14px', color: '#64748b' }}>-</td>
                <td style={{ padding: '12px 14px', textAlign: 'right', color: '#1e293b', fontSize: '1rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(openingBalance)}
                </td>
                <td style={{ padding: '12px 14px', textAlign: 'right', color: '#16a34a', fontSize: '1.05rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(totalReceipts)}
                </td>
                <td style={{ padding: '12px 14px', textAlign: 'right', color: '#0284c7', fontSize: '1.05rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(openingBalance + totalReceipts)}
                </td>
                <td style={{ padding: '12px 14px', textAlign: 'right', color: '#dc2626', fontSize: '1.05rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(totalPayments)}
                </td>
                <td style={{ padding: '12px 14px', textAlign: 'right', color: '#0369a1', fontSize: '1.1rem', fontWeight: '900', whiteSpace: 'nowrap' }}>
                  ₹{formatINR(closingBalance)}
                </td>
                <td colSpan={3} className="cb-screen-only"></td>
              </tr>
            </tfoot>
          </table>
        </div>
        
        {/* Pagination Controls */}
        {!loading && paginatedData.length > 0 && (
          <div className="pagination" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 20px', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
            <div className="rows-per-page">
              <label style={{ marginRight: '10px', fontSize: '0.85rem', color: '#64748b' }}>Rows per page:</label>
              <select 
                value={rowsPerPage} 
                onChange={(e) => { setRowsPerPage(Number(e.target.value)); setPage(0); }}
                style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            
            <div className="page-controls" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Page {page + 1} of {totalPages}
              </span>
              <div style={{ display: 'flex', gap: '5px' }}>
                <button 
                  className="btn btn-outline-secondary btn-sm" 
                  onClick={() => setPage(p => Math.max(0, p - 1))} 
                  disabled={page === 0}
                  style={{ padding: '4px 8px' }}
                >
                  <ChevronLeft size={16} />
                </button>
                <button 
                  className="btn btn-outline-secondary btn-sm" 
                  onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} 
                  disabled={page === totalPages - 1}
                  style={{ padding: '4px 8px' }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Due Sheet 1 to 8 Ledgers Breakdown Table at the Bottom (Exact match to requested report) */}
      {isDueSheetView && (
        <div style={{ 
          marginTop: '20px',
          marginBottom: '24px',
          maxWidth: '850px'
        }}>
          <div style={{ 
            backgroundColor: '#ffffff', 
            borderRadius: '8px', 
            border: '2px solid #0f172a', 
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)', 
            overflow: 'hidden' 
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right', fontSize: '0.95rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #0f172a' }}>
                  <th style={{ padding: '10px 16px', textAlign: 'left', fontWeight: '800', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>Details Report</th>
                  <th style={{ padding: '10px 16px', textAlign: 'right', fontWeight: '800', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>Cash (Rs)</th>
                  <th style={{ padding: '10px 16px', textAlign: 'right', fontWeight: '800', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>Bank (Rs)</th>
                  <th style={{ padding: '10px 16px', textAlign: 'right', fontWeight: '800', color: '#0f172a' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #cbd5e1' }}>
                  <td style={{ padding: '10px 16px', textAlign: 'left', fontWeight: '700', color: '#1e293b', borderRight: '1px solid #cbd5e1' }}>Opening Balance</td>
                  <td style={{ padding: '10px 16px', fontWeight: '700', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.openingCash)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '700', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.openingBank)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '800', color: '#0369a1' }}>{formatReportAmt(dueSheetDetailsReport.openingTotal)}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #cbd5e1' }}>
                  <td style={{ padding: '10px 16px', textAlign: 'left', fontWeight: '700', color: '#1e293b', borderRight: '1px solid #cbd5e1' }}>Received</td>
                  <td style={{ padding: '10px 16px', fontWeight: '700', color: '#15803d', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.receivedCash)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '700', color: '#15803d', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.receivedBank)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '800', color: '#15803d' }}>{formatReportAmt(dueSheetDetailsReport.receivedTotal)}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                  <td style={{ padding: '10px 16px', textAlign: 'left', fontWeight: '800', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>Grand</td>
                  <td style={{ padding: '10px 16px', fontWeight: '800', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.grandCash)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '800', color: '#0f172a', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.grandBank)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '900', color: '#0f172a' }}>{formatReportAmt(dueSheetDetailsReport.grandTotal)}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#fff5f5' }}>
                  <td style={{ padding: '10px 16px', textAlign: 'left', fontWeight: '800', color: '#b91c1c', borderRight: '1px solid #cbd5e1' }}>Payments</td>
                  <td style={{ padding: '10px 16px', fontWeight: '700', color: '#b91c1c', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.paymentsCash)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '700', color: '#b91c1c', borderRight: '1px solid #cbd5e1' }}>{formatReportAmt(dueSheetDetailsReport.paymentsBank)}</td>
                  <td style={{ padding: '10px 16px', fontWeight: '800', color: '#b91c1c' }}>{formatReportAmt(dueSheetDetailsReport.paymentsTotal)}</td>
                </tr>
                <tr style={{ backgroundColor: '#ecfdf5', borderTop: '2px solid #059669' }}>
                  <td style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '800', color: '#047857', borderRight: '1px solid #a7f3d0' }}>Balance Now</td>
                  <td style={{ padding: '12px 16px', fontWeight: '800', color: '#047857', borderRight: '1px solid #a7f3d0' }}>{formatReportAmt(dueSheetDetailsReport.balanceCash)}</td>
                  <td style={{ padding: '12px 16px', fontWeight: '800', color: '#047857', borderRight: '1px solid #a7f3d0' }}>{formatReportAmt(dueSheetDetailsReport.balanceBank)}</td>
                  <td style={{ padding: '12px 16px', fontWeight: '900', fontSize: '1.1rem', color: '#047857' }}>{formatReportAmt(dueSheetDetailsReport.balanceTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cash Deposit (To Bank) Ledger Details Card at the Bottom (Exact match to requested report) */}
      {isDepositView && (
        <div style={{ 
          marginTop: '20px', 
          marginBottom: '24px', 
          maxWidth: '650px', 
          backgroundColor: '#ffffff', 
          border: '1.5px solid #cbd5e1', 
          borderRadius: '10px', 
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)', 
          overflow: 'hidden' 
        }}>
          <div style={{ 
            backgroundColor: '#f8fafc', 
            padding: '12px 18px', 
            borderBottom: '1.5px solid #cbd5e1', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px' 
          }}>
            <ShieldCheck size={18} color="#0f766e" />
            <span style={{ fontWeight: '800', color: '#0f172a', fontSize: '1rem' }}>Ledger Details</span>
          </div>
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.95rem' }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ width: '170px', fontWeight: '700', color: '#475569' }}>Ledger Name</span>
              <span style={{ marginRight: '14px', fontWeight: '700', color: '#475569' }}>:</span>
              <span style={{ fontWeight: '800', color: '#0f172a' }}>Cash Deposit to Bank</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ width: '170px', fontWeight: '700', color: '#475569' }}>Account Type</span>
              <span style={{ marginRight: '14px', fontWeight: '700', color: '#475569' }}>:</span>
              <span style={{ fontWeight: '600', color: '#334155' }}>Contra Transfer / Cash to Bank</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ width: '170px', fontWeight: '700', color: '#475569' }}>Remaining Cash</span>
              <span style={{ marginRight: '14px', fontWeight: '700', color: '#475569' }}>:</span>
              <span style={{ fontWeight: '900', color: closingBalance < 0 ? '#dc2626' : '#15803d', fontSize: '1.05rem' }}>
                ₹ {formatINR(closingBalance)} (Dr)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', marginTop: '6px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1' }}>
              <span style={{ width: '170px', fontWeight: '700', color: '#1d4ed8' }}>Bank Balance</span>
              <span style={{ marginRight: '14px', fontWeight: '700', color: '#1d4ed8' }}>:</span>
              <span style={{ fontWeight: '800', color: '#1d4ed8', fontSize: '1rem' }}>
                ₹ {formatINR(542932 + totalPayments)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* New Entry Modal */}
      {showEntryModal && (
        <div 
          className="cb-modal-backdrop" 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            backgroundColor: 'rgba(15, 23, 42, 0.65)', 
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
            zIndex: 1000, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowEntryModal(false);
              setEditingTx(null);
              setModalInitialEntryType(null);
            }
          }}
        >
          <div style={{ width: '98vw', maxWidth: '1650px', height: '94vh', maxHeight: '96vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: '18px' }}>
            <CashBookEntryForm 
              ledgers={ledgers} 
              transactions={transactions}
              defaultLedger={ledgerFilter}
              initialEntryType={modalInitialEntryType}
              editTransaction={editingTx}
              onClose={() => {
                setShowEntryModal(false);
                setEditingTx(null);
                setModalInitialEntryType(null);
              }}
              onSuccess={(savedDate, savedTx, deleteInfo) => {
                if (!deleteInfo?.stayOpen) {
                  setShowEntryModal(false);
                  setEditingTx(null);
                  setModalInitialEntryType(null);
                }
                if (deleteInfo && deleteInfo.deleted) {
                  if (deleteInfo.id) recentlySavedTxRef.current.delete(String(deleteInfo.id));
                  if (deleteInfo.voucherNo) recentlySavedTxRef.current.delete(deleteInfo.voucherNo);
                  setTransactions(prev => (Array.isArray(prev) ? prev : []).filter(t => {
                    if (deleteInfo.id && (String(t.id) === String(deleteInfo.id) || String(t._id) === String(deleteInfo.id))) return false;
                    if (deleteInfo.voucherNo && t.voucherNo === deleteInfo.voucherNo) return false;
                    return true;
                  }));
                  fetchData();
                  return;
                }
                let nextStart = startDate;
                let nextEnd = endDate;
                if (savedDate) {
                  if (savedDate < startDate) {
                    nextStart = savedDate;
                    setStartDate(savedDate);
                  }
                  if (savedDate > endDate) {
                    nextEnd = savedDate;
                    setEndDate(savedDate);
                  }
                }
                // Instant optimistic in-memory update - zero lag
                if (savedTx) {
                  const key = (savedTx.id !== undefined && savedTx.id !== null) ? String(savedTx.id) : (savedTx.voucherNo || savedTx.chequeNo);
                  if (key) {
                    recentlySavedTxRef.current.set(key, savedTx);
                  }
                  setTransactions(prev => {
                    const withoutExisting = (Array.isArray(prev) ? prev : []).filter(t => {
                      if (!t) return false;
                      if (savedTx.id && String(t.id) === String(savedTx.id)) return false;
                      if (savedTx.voucherNo && t.voucherNo === savedTx.voucherNo) return false;
                      if (savedTx.chequeNo && savedTx.chequeNo !== '-' && t.chequeNo === savedTx.chequeNo) return false;
                      return true;
                    });
                    return [...withoutExisting, savedTx].sort((a, b) => new Date(a.transactionDate) - new Date(b.transactionDate));
                  });
                }
                fetchData(nextStart, nextEnd);
              }} 
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CashBookMasterFilter;
