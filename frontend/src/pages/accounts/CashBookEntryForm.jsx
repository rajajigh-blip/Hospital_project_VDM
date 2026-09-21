import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Trash2,
  Calendar, 
  Hash, 
  FileText, 
  Building2, 
  UserCheck, 
  User, 
  CreditCard, 
  Landmark, 
  Wallet,
  ArrowLeftRight, 
  Save, 
  X, 
  CheckCircle, 
  AlertCircle,
  IndianRupee,
  Layers,
  FileCheck,
  Receipt,
  FileSpreadsheet,
  ArrowUp,
  ArrowDown,
  Calculator,
  Lock
} from 'lucide-react';
import './CashBookEntryModal.css';
import LiveLedgerReport from './LiveLedgerReport';
import { GHVDM_CASH_FLOW_STORAGE_KEY, DUE_SHEET_STORAGE_KEY } from './accountsConstants';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DEFAULT_ACCOUNT_HEADS = [
  { id: 1, ledgerName: 'UDPR' },
  { id: 2, ledgerName: 'PA GEN' },
  { id: 3, ledgerName: 'Blood Bank' },
  { id: 4, ledgerName: 'Training Fee' },
  { id: 5, ledgerName: 'Hospital Service' },
  { id: 6, ledgerName: 'Sale of X-Ray Films + ECG' },
  { id: 7, ledgerName: 'Other Receipts' },
  { id: 8, ledgerName: 'Subsidiary Cash Book' },
  { id: 9, ledgerName: 'HMF Bank' },
  { id: 10, ledgerName: 'PCPNDT Act Bank' },
  { id: 11, ledgerName: 'DNB' },
  { id: 12, ledgerName: 'PWS' },
  { id: 13, ledgerName: 'Due Sheet' },
  { id: 14, ledgerName: 'Cash Deposit (To Bank)' }
];

export default function CashBookEntryForm({ 
  ledgers = [], 
  transactions = [],
  onSuccess, 
  onClose, 
  defaultLedger = '', 
  editTransaction = null,
  initialEntryType = 'CASH',
  initialCashBalance,
  initialGenAccountBankBalance,
  initialBankBalance
}) {
  const [entryType, setEntryType] = useState(() => {
    if (editTransaction) {
      const isDep = Boolean(
        editTransaction.isContra || 
        editTransaction.entryType === 'DEPOSIT' ||
        (editTransaction.voucherNo && String(editTransaction.voucherNo).toUpperCase().startsWith('DEP-')) ||
        (editTransaction.details && (String(editTransaction.details).toUpperCase().includes('CASH DEPOSIT') || String(editTransaction.details).toLowerCase().includes('cash deposited')))
      );
      if (isDep) return 'DEPOSIT';
      const isDue = Boolean(
        editTransaction.isDueSheet || 
        editTransaction.dueSheetNo || 
        editTransaction.entryType === 'DUESHEET' || 
        (editTransaction.voucherNo && String(editTransaction.voucherNo).toUpperCase().startsWith('DS-')) || 
        String(editTransaction.ledgerName || '').toLowerCase().includes('due sheet') ||
        (typeof editTransaction.ledger === 'object' && String(editTransaction.ledger?.ledgerName || '').toLowerCase().includes('due sheet'))
      );
      if (isDue) return 'DUESHEET';
      if (editTransaction.paymentMode === 'ONLINE' || editTransaction.refNo || editTransaction.utrNo) return 'ONLINE';
      if (editTransaction.chequeNo || editTransaction.transactionMode === 'BANK') return 'CHEQUE';
      return 'CASH';
    }
    if (defaultLedger && defaultLedger.toLowerCase().includes('due sheet')) return 'DUESHEET';
    if (defaultLedger && (defaultLedger.toLowerCase().includes('deposit') || defaultLedger.toLowerCase().includes('contra'))) return 'DEPOSIT';
    return initialEntryType || 'CASH';
  });

  const formScrollRef = useRef(null);

  const scrollFormUp = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (formScrollRef.current) {
      formScrollRef.current.scrollBy({ top: -280, behavior: 'smooth' });
    }
  };

  const scrollFormDown = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (formScrollRef.current) {
      formScrollRef.current.scrollBy({ top: 280, behavior: 'smooth' });
    }
  };

  const getTodayISO = () => new Date().toISOString().split('T')[0];

  // Combined Account Heads (from API ledgers or defaults)
  const accountHeads = useMemo(() => {
    const list = ledgers && ledgers.length > 0 ? [...ledgers] : [...DEFAULT_ACCOUNT_HEADS];
    if (!list.some(h => (h.ledgerName || '').toLowerCase().includes('due sheet'))) {
      list.push({ id: 13, ledgerName: 'Due Sheet' });
    }
    if (!list.some(h => (h.ledgerName || '').toLowerCase().includes('deposit'))) {
      list.push({ id: 14, ledgerName: 'Cash Deposit (To Bank)' });
    }
    return list;
  }, [ledgers]);

  // Calculate Next Due Sheet Number from local storage / state
  const [existingDueSheets, setExistingDueSheets] = useState([]);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(DUE_SHEET_STORAGE_KEY);
      if (stored) {
        setExistingDueSheets(JSON.parse(stored));
      }
    } catch (e) {
      console.warn('Could not read existing due sheets:', e);
    }
  }, []);

  const nextDueSheetNo = useMemo(() => {
    let maxNum = 0;
    (existingDueSheets || []).forEach(ds => {
      if (ds.dueSheetNo) {
        const match = ds.dueSheetNo.match(/DS-(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
    });
    return 'DS-' + String(maxNum + 1).padStart(4, '0');
  }, [existingDueSheets]);

  // Dynamically calculate Next Cheque Number and Next Online UTR from transactions
  const nextChequeNo = useMemo(() => {
    let maxNum = 0;
    const all = [
      ...(Array.isArray(transactions) ? transactions : []),
      ...(JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]'))
    ];
    all.forEach(t => {
      const c = t.chequeNo;
      if (c && c !== '-' && !isNaN(Number(c))) {
        const n = parseInt(c, 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return String(maxNum + 1).padStart(6, '0');
  }, [transactions]);

  const nextOnlineNo = useMemo(() => {
    let maxNum = 0;
    const all = [
      ...(Array.isArray(transactions) ? transactions : []),
      ...(JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]'))
    ];
    all.forEach(t => {
      const u = t.refNo || t.utrNo || t.voucherNo;
      if (u) {
        const match = String(u).match(/ONL-(\d+)/i);
        if (match) {
          const n = parseInt(match[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
    });
    return String(maxNum + 1).padStart(6, '0');
  }, [transactions]);

  // Auto Number calculation and sequence sync (Cross-Ledger Scope 1 -> 2 -> 3 ...)
  const calculateNextAutoNo = () => {
    let max = 0;
    const combined = [
      ...(Array.isArray(transactions) ? transactions : []),
      ...(Array.isArray(existingDueSheets) ? existingDueSheets : [])
    ];

    combined.forEach(t => {
      const n = Number(t.autoNo || t.autoNumber);
      if (!isNaN(n) && n > max) {
        max = n;
      }
    });

    return max + 1;
  };

  const [formData, setFormData] = useState({
    // Common
    autoNo: '',
    date: getTodayISO(),
    head: defaultLedger && defaultLedger !== 'All' ? defaultLedger : (accountHeads[0]?.ledgerName || 'UDPR'),
    amount: '',
    
    // Cash Specific (5 fields)
    paidToReceivedFrom: '',
    receiptsBookNo: '',
    purposeParticulars: '',
    cashFlowType: 'Received', // 'Received' (Default) or 'Payment'

    // Cheque Specific (11 fields)
    chequeNo: '',
    drawingOfficer: 'Medical Superintendent / Issuing Officer',
    payee: '',
    accountChequeDetails: 'SBI A/C: 11074361834 / Treasury Code: 0401',
    chequeDate: getTodayISO(),
    bankDetails: 'State Bank of India - 11074361834',
    paymentDetails: 'Payment (Out)',
    chequePurpose: '',

    // Online Transaction Specific (11 fields)
    refUtrNo: '',
    onlineDrawingOfficer: 'Medical Superintendent / DDO',
    onlinePayee: '',
    onlineAccountTreasury: 'SBI A/C: 11074361834 / Treasury Code: 0401',
    onlineBankDate: getTodayISO(),
    onlineBankDetails: 'SBI Main Branch - Account: 11074361834',
    onlinePaymentDetails: 'Online Transfer (NEFT/RTGS/IMPS)',
    onlinePurpose: '',

    // Cash Deposit to General Bank (5 fields)
    depositDate: getTodayISO(),
    depositBank: 'General Bank (SBI A/C: 11074361834)',
    depositFlowType: 'Receipt',
    depositBankLedger: 'General Bank',
    depositAmount: '',
    payInSlipNo: '',
    depositChallanRef: '',
    depositRemarks: 'Cash deposited to General Bank SBI A/C: 11074361834',
    depositPurpose: 'Cash deposited to General Bank SBI A/C: 11074361834',

    // Due Sheet Entry Specific (1st Input - 9 fields)
    dueSheetNo: '',
    dueSheetReceivedPayment: 'Payment',
    dueSheetInvoiceStatus: 'Invoice received',
    dueSheetEntryDate: getTodayISO(),
    dueSheetReferenceType: 'Cheque',
    dueSheetReferenceNumber: '',
    dueSheetDetails: '',
    dueSheetTransferMode: 'BANK'
  });

  // Clear ONLY the UI Form input values for next clean entry (Preserve Date across session)
  const resetFormInputs = (nextServerAutoNo) => {
    setFormData(prev => ({
      ...prev,
      autoNo: nextServerAutoNo || (Number(prev.autoNo) ? Number(prev.autoNo) + 1 : ''),
      // Session Date remains strictly preserved until manually changed
      date: prev.date || getTodayISO(),
      // Head / Account Head: for CASH preserve, for CHEQUE reset to blank for new entry
      head: entryType === 'CHEQUE' ? '' : (prev.head || (defaultLedger && defaultLedger !== 'All' ? defaultLedger : (accountHeads[0]?.ledgerName || 'UDPR'))),
      amount: '',
      
      // Cash Specific - Always reset to Received (In) by default for the next entry
      paidToReceivedFrom: '',
      receiptsBookNo: '',
      purposeParticulars: '',
      cashFlowType: 'Received',

      // Cheque Specific - Cheque No, Head, Cheque Date, Amount blanked out for new entry
      chequeNo: '',
      chequeDate: '',
      payee: '',
      drawingOfficer: 'Medical Superintendent / Issuing Officer',
      accountChequeDetails: 'SBI A/C: 11074361834 / Treasury Code: 0401',
      bankDetails: 'State Bank of India - 11074361834',
      paymentDetails: 'Payment (Out)',
      chequePurpose: '',

      // Online Transaction Specific
      refUtrNo: '',
      onlineDrawingOfficer: 'Medical Superintendent / DDO',
      onlinePayee: '',
      onlineAccountTreasury: 'SBI A/C: 11074361834 / Treasury Code: 0401',
      onlineBankDate: prev.date || getTodayISO(),
      onlineBankDetails: 'SBI Main Branch - Account: 11074361834',
      onlinePaymentDetails: 'Online Transfer (NEFT/RTGS/IMPS)',
      onlinePurpose: '',

      // Cash Deposit to General Bank
      depositDate: prev.date || getTodayISO(),
      depositBank: 'General Bank (SBI A/C: 11074361834)',
      depositFlowType: 'Receipt',
      depositBankLedger: 'General Bank',
      depositAmount: '',
      payInSlipNo: '',
      depositChallanRef: '',
      depositRemarks: 'Cash deposited to General Bank SBI A/C: 11074361834',
      depositPurpose: 'Cash deposited to General Bank SBI A/C: 11074361834',

      // Due Sheet Entry Specific
      dueSheetNo: '',
      dueSheetReceivedPayment: 'Payment',
      dueSheetInvoiceStatus: 'Invoice received',
      dueSheetEntryDate: prev.date || getTodayISO(),
      dueSheetReferenceType: 'Cheque',
      dueSheetReferenceNumber: '',
      dueSheetDetails: '',
      dueSheetTransferMode: 'BANK'
    }));
  };

  // Sync next Auto Number from local sequence and API sequence
  useEffect(() => {
    if (editTransaction) {
      const num = editTransaction.autoNo || editTransaction.autoNumber || editTransaction.id || '';
      setFormData(prev => ({ ...prev, autoNo: num }));
    } else {
      // Authoritative sequence sync from PostgreSQL backend
      const token = localStorage.getItem('token') || localStorage.getItem('accountsToken') || '';
      fetch(`${API_BASE_URL}/api/accounts/next-auto-no`, {
        headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
      })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data && data.nextAutoNo) {
            const serverNum = Number(data.nextAutoNo) || 1;
            setFormData(prev => {
              if (!editTransaction) {
                return { ...prev, autoNo: serverNum };
              }
              return prev;
            });
          }
        })
        .catch(err => {
          console.warn('Could not fetch next autoNo:', err);
          const localNext = calculateNextAutoNo();
          setFormData(prev => ({ ...prev, autoNo: localNext }));
        });
    }
  }, [editTransaction]);

  // Live balance snapshot for deposit & ledger calculation
  const [currentBalances, setCurrentBalances] = useState({
    cashBalance: initialCashBalance !== undefined ? initialCashBalance : 0,
    bankBalance: initialBankBalance !== undefined ? initialBankBalance : 0,
    genAccountBankBalance: initialGenAccountBankBalance !== undefined ? initialGenAccountBankBalance : 0,
    totalClosingBalance: 0,
    totalOpeningBalance: 0,
    dueSheetExpense: 0,
    ledgers: []
  });

  const fetchLiveBalancesFromSQL = async (targetDate) => {
    try {
      const qDate = targetDate || formData?.date || getTodayISO();
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const res = await fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${qDate}&endDate=${qDate}&t=${Date.now()}`, {
        headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
      });
      if (res.ok) {
        const data = await res.json();
        const cashBal = Number(data.totalCashBalance) || 0;
        const bankBal = Number(data.generalBankBalance) || 0;
        const closingBal = Number(data.totalClosingBalance) || 0;
        const opBal = Number(data.totalOpeningBalance) || 0;
        const dueExp = Number(data.dueSheetExpense) || 0;

        const newBalances = {
          cashBalance: initialCashBalance !== undefined ? initialCashBalance : cashBal,
          bankBalance: initialBankBalance !== undefined ? initialBankBalance : bankBal,
          genAccountBankBalance: initialGenAccountBankBalance !== undefined ? initialGenAccountBankBalance : bankBal,
          totalClosingBalance: closingBal,
          totalOpeningBalance: opBal,
          dueSheetExpense: dueExp,
          ledgers: data.ledgers || []
        };

        setCurrentBalances(prev => ({
          ...prev,
          ...newBalances
        }));

        try {
          const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
          const parsed = stored ? JSON.parse(stored) : {};
          localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify({
            ...parsed,
            ...newBalances,
            lastUpdated: new Date().toISOString()
          }));
        } catch (e) {}
      }
    } catch (err) {
      console.warn('fetchLiveBalancesFromSQL error:', err);
    }
  };

  // Sync balances on mount, date change, and external events
  useEffect(() => {
    const syncBalances = () => {
      try {
        const storedData = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
        if (storedData) {
          const parsed = JSON.parse(storedData);
          setCurrentBalances(prev => ({
            ...prev,
            cashBalance: initialCashBalance !== undefined ? initialCashBalance : (Number(parsed.cashBalance) || 0),
            bankBalance: initialBankBalance !== undefined ? initialBankBalance : (Number(parsed.bankBalance) || 0),
            genAccountBankBalance: initialGenAccountBankBalance !== undefined ? initialGenAccountBankBalance : (Number(parsed.genAccountBankBalance) || 0)
          }));
        }
      } catch (e) {
        console.warn('Error reading balances for form:', e);
      }
      fetchLiveBalancesFromSQL(formData?.date);
    };

    syncBalances();
    window.addEventListener('storage', syncBalances);
    window.addEventListener('ghvdm-cashflow-updated', syncBalances);
    window.addEventListener('ghvdm_ledger_updated', syncBalances);
    window.addEventListener('ghvdm-transactions-updated', syncBalances);
    window.addEventListener('petty_cash_data_updated', syncBalances);

    return () => {
      window.removeEventListener('storage', syncBalances);
      window.removeEventListener('ghvdm-cashflow-updated', syncBalances);
      window.removeEventListener('ghvdm_ledger_updated', syncBalances);
      window.removeEventListener('ghvdm-transactions-updated', syncBalances);
      window.removeEventListener('petty_cash_data_updated', syncBalances);
    };
  }, [initialCashBalance, initialBankBalance, initialGenAccountBankBalance, formData?.date]);

  // Check if current mode and selection is Received Type
  const isCurrentModeReceipt = useMemo(() => {
    if (entryType === 'CASH') return formData.cashFlowType === 'Received';
    if (entryType === 'CHEQUE' || entryType === 'ONLINE') return String(formData.paymentDetails || '').includes('Receipt');
    if (entryType === 'DUESHEET') return String(formData.dueSheetReceivedPayment || formData.dueSheetType || '').toLowerCase() === 'receipt';
    return false;
  }, [entryType, formData.cashFlowType, formData.paymentDetails, formData.dueSheetReceivedPayment, formData.dueSheetType]);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [lastSavedSuccessText, setLastSavedSuccessText] = useState('');
  const [sessionReceiptsBookNos, setSessionReceiptsBookNos] = useState(() => new Set());

  // Check for duplicate Receipts Book No across transactions prop, localStorage, and current session
  const findDuplicateReceiptsBookNo = (bookNo, excludeId, excludeVoucher) => {
    if (!bookNo) return null;
    const cleanNo = String(bookNo).trim();
    if (!cleanNo) return null;
    const numCleanNo = Number(cleanNo);

    // 1. Check in props transactions
    const txList = Array.isArray(transactions) ? transactions : [];
    for (const t of txList) {
      if (!t) continue;
      const tId = t.id || t._id;
      if (excludeId && String(tId) === String(excludeId)) continue;
      if (excludeVoucher && (t.voucherNo === excludeVoucher || t.dueSheetNo === excludeVoucher)) continue;

      const tBookNo = String(t.receiptsBookNo || t.receiptNo || '').trim();
      if (tBookNo && (tBookNo === cleanNo || (!isNaN(numCleanNo) && Number(tBookNo) === numCleanNo))) {
        return t;
      }
      if (t.voucherNo && !isNaN(numCleanNo) && t.voucherNo === `CSH-${String(numCleanNo).padStart(4, '0')}`) {
        return t;
      }
      const detailsStr = String(t.particulars || t.details || t.purposeParticulars || '');
      const match = detailsStr.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i);
      if (match && (match[1] === cleanNo || (!isNaN(numCleanNo) && Number(match[1]) === numCleanNo))) {
        return t;
      }
    }

    // 2. Check in localStorage ghvdm_cash_flow_transactions
    try {
      const localRaw = localStorage.getItem('ghvdm_cash_flow_transactions');
      if (localRaw) {
        const localList = JSON.parse(localRaw);
        if (Array.isArray(localList)) {
          for (const t of localList) {
            if (!t) continue;
            const tId = t.id || t._id;
            if (excludeId && String(tId) === String(excludeId)) continue;
            if (excludeVoucher && (t.voucherNo === excludeVoucher || t.dueSheetNo === excludeVoucher)) continue;

            const tBookNo = String(t.receiptsBookNo || t.receiptNo || '').trim();
            if (tBookNo && (tBookNo === cleanNo || (!isNaN(numCleanNo) && Number(tBookNo) === numCleanNo))) {
              return t;
            }
            if (t.voucherNo && !isNaN(numCleanNo) && t.voucherNo === `CSH-${String(numCleanNo).padStart(4, '0')}`) {
              return t;
            }
            const detailsStr = String(t.particulars || t.details || t.purposeParticulars || '');
            const match = detailsStr.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i);
            if (match && (match[1] === cleanNo || (!isNaN(numCleanNo) && Number(match[1]) === numCleanNo))) {
              return t;
            }
          }
        }
      }
    } catch (e) {}

    // 3. Check in localStorage GHVDM_CASH_FLOW_STORAGE_KEY entries
    try {
      const liveRaw = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
      if (liveRaw) {
        const liveState = JSON.parse(liveRaw);
        const entries = Array.isArray(liveState?.entries) ? liveState.entries : [];
        for (const t of entries) {
          if (!t) continue;
          const tId = t.id || t._id;
          if (excludeId && String(tId) === String(excludeId)) continue;
          if (excludeVoucher && (t.voucherNo === excludeVoucher || t.dueSheetNo === excludeVoucher)) continue;

          const tBookNo = String(t.receiptsBookNo || t.receiptNo || '').trim();
          if (tBookNo && (tBookNo === cleanNo || (!isNaN(numCleanNo) && Number(tBookNo) === numCleanNo))) {
            return t;
          }
          if (t.voucherNo && !isNaN(numCleanNo) && t.voucherNo === `CSH-${String(numCleanNo).padStart(4, '0')}`) {
            return t;
          }
          const detailsStr = String(t.particulars || t.details || t.purposeParticulars || '');
          const match = detailsStr.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i);
          if (match && (match[1] === cleanNo || (!isNaN(numCleanNo) && Number(match[1]) === numCleanNo))) {
            return t;
          }
        }
      }
    } catch (e) {}

    // 4. Check in session-saved Receipts Book Nos
    if (sessionReceiptsBookNos.has(cleanNo) || (!isNaN(numCleanNo) && sessionReceiptsBookNos.has(String(numCleanNo)))) {
      return { autoNo: 'Session', id: 'Recent', receiptsBookNo: cleanNo };
    }

    return null;
  };

  const duplicateReceiptRecord = useMemo(() => {
    if (entryType !== 'CASH') return null;
    const val = String(formData.receiptsBookNo || '').trim();
    if (!val) return null;
    return findDuplicateReceiptsBookNo(val, editTransaction?.id || editTransaction?._id, editTransaction?.voucherNo);
  }, [entryType, formData.receiptsBookNo, transactions, editTransaction, sessionReceiptsBookNos]);

  // Focus refs for Fast Continuous Keyboard Entry
  const firstInputRef = useRef(null);
  const dateInputRef = useRef(null);
  const headSelectRef = useRef(null);
  const amountInputRef = useRef(null);
  const paidToReceivedSelectRef = useRef(null);
  const paidToReceivedInputRef = useRef(null);
  const receiptsBookNoRef = useRef(null);

  // Cheque Mode Navigation Refs
  const chequeDateInputRef = useRef(null);
  const chequeNoInputRef = useRef(null);
  const chequeHeadSelectRef = useRef(null);
  const chequeBankDateInputRef = useRef(null);
  const chequeAmountInputRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (entryType === 'CHEQUE' && !editTransaction) {
        if (chequeNoInputRef.current) chequeNoInputRef.current.focus();
      } else if (entryType === 'CASH' && !editTransaction) {
        if (amountInputRef.current) amountInputRef.current.focus();
      } else if (firstInputRef.current) {
        firstInputRef.current.focus();
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [entryType, editTransaction]);

  // If editing an existing transaction
  useEffect(() => {
    if (editTransaction) {
      const isDep = Boolean(
        editTransaction.isContra || 
        editTransaction.entryType === 'DEPOSIT' ||
        (editTransaction.voucherNo && String(editTransaction.voucherNo).toUpperCase().startsWith('DEP-')) ||
        (editTransaction.details && (String(editTransaction.details).toUpperCase().includes('CASH DEPOSIT') || String(editTransaction.details).toLowerCase().includes('cash deposited')))
      );
      const isDue = !isDep && Boolean(
        editTransaction.isDueSheet || 
        editTransaction.dueSheetNo || 
        editTransaction.entryType === 'DUESHEET' ||
        (editTransaction.voucherNo && String(editTransaction.voucherNo).toUpperCase().startsWith('DS-')) ||
        String(editTransaction.ledgerName || '').toLowerCase().includes('due sheet') ||
        (typeof editTransaction.ledger === 'object' && String(editTransaction.ledger?.ledgerName || '').toLowerCase().includes('due sheet'))
      );
      const isOnline = !isDep && !isDue && (editTransaction.paymentMode === 'ONLINE' || editTransaction.refNo || editTransaction.utrNo);
      const isChq = !isDep && !isOnline && !isDue && (editTransaction.chequeNo || editTransaction.transactionMode === 'BANK');
      
      setEntryType(isDep ? 'DEPOSIT' : isDue ? 'DUESHEET' : isOnline ? 'ONLINE' : isChq ? 'CHEQUE' : 'CASH');
      
      // Accurately resolve transaction date
      const rawDate = editTransaction.transactionDate || editTransaction.date || editTransaction.chequeDate || editTransaction.entryDate;
      const formattedDate = rawDate ? (String(rawDate).includes('T') ? rawDate.split('T')[0] : String(rawDate).slice(0, 10)) : getTodayISO();

      // Accurately resolve ledger name
      const ledgerNameResolved = (typeof editTransaction.ledger === 'object' && editTransaction.ledger?.ledgerName)
        ? editTransaction.ledger.ledgerName
        : (editTransaction.ledgerName || (typeof editTransaction.ledger === 'string' ? editTransaction.ledger : '') || editTransaction.head || (isDue ? 'Due Sheet' : 'UDPR'));

      // Accurately resolve Receipt vs Payment
      const isReceipt = editTransaction.type === 'RECEIPT' ||
        editTransaction.cashFlowType === 'Received' ||
        (Number(editTransaction.receiptAmount) > 0 && Number(editTransaction.expenditureAmount) === 0) ||
        String(editTransaction.receivedPayment || '').toLowerCase() === 'received' ||
        String(editTransaction.details || '').toUpperCase().startsWith('RECEIVED') ||
        String(editTransaction.particulars || '').toUpperCase().startsWith('RECEIVED') ||
        String(editTransaction.paymentDetails || '').includes('Receipt');

      // Accurately resolve amount
      let amountVal = (editTransaction.amount !== undefined && editTransaction.amount !== null && String(editTransaction.amount) !== '')
        ? String(editTransaction.amount)
        : (editTransaction.expenditureAmount ? String(editTransaction.expenditureAmount) : (editTransaction.receiptAmount ? String(editTransaction.receiptAmount) : ''));
      if (isDep && (!amountVal || Number(amountVal) <= 0.01)) {
        const match = String(editTransaction.details || editTransaction.particulars || '').match(/(?:\[Amount:\s*([0-9.]+)|(?:rs\.?|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?))/i);
        if (match) {
          amountVal = match[1] || match[2]?.replace(/,/g, '') || amountVal;
        }
      }

      // Accurately resolve description / particulars / notes
      const particularsVal = editTransaction.details || editTransaction.particulars || editTransaction.payee || editTransaction.paidTo || editTransaction.employeeName || '';
      const purposeVal = editTransaction.notes || editTransaction.purpose || editTransaction.chequePurpose || editTransaction.details || '';
      const chequeNoVal = editTransaction.chequeNo || editTransaction.referenceNumber || editTransaction.refNo || '';
      
      setFormData(prev => ({
        ...prev,
        autoNo: editTransaction.autoNo || editTransaction.autoNumber || editTransaction.id || prev.autoNo,
        date: formattedDate,
        head: ledgerNameResolved,
        amount: amountVal,
        
        paidToReceivedFrom: particularsVal,
        receiptsBookNo: editTransaction.receiptsBookNo || editTransaction.receiptNo || (particularsVal.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i)?.[1] || purposeVal.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i)?.[1] || ''),
        purposeParticulars: purposeVal,
        cashFlowType: isReceipt ? 'Received' : 'Payment',
        
        chequeNo: chequeNoVal,
        drawingOfficer: editTransaction.drawingOfficer || prev.drawingOfficer,
        payee: particularsVal,
        accountChequeDetails: editTransaction.accountChequeDetails || prev.accountChequeDetails,
        chequeDate: editTransaction.chequeDate ? (String(editTransaction.chequeDate).includes('T') ? editTransaction.chequeDate.split('T')[0] : String(editTransaction.chequeDate).slice(0, 10)) : formattedDate,
        bankDetails: editTransaction.bankDetails || prev.bankDetails,
        paymentDetails: isReceipt ? 'Receipt (In)' : 'Payment (Out)',
        chequePurpose: purposeVal,

        refUtrNo: editTransaction.refNo || editTransaction.utrNo || chequeNoVal,
        onlineDrawingOfficer: editTransaction.drawingOfficer || prev.onlineDrawingOfficer,
        onlinePayee: particularsVal,
        onlineAccountTreasury: editTransaction.accountChequeDetails || prev.onlineAccountTreasury,
        onlineBankDate: formattedDate,
        onlineBankDetails: editTransaction.bankDetails || prev.onlineBankDetails,
        onlinePaymentDetails: isReceipt ? 'Receipt (In)' : 'Online Transfer (NEFT/RTGS/IMPS)',
        onlinePurpose: purposeVal,

        depositBank: editTransaction.bankDetails || prev.depositBank || 'General Bank (SBI A/C: 11074361834)',
        depositFlowType: 'Receipt',
        depositDate: formattedDate,
        depositAmount: amountVal,
        payInSlipNo: editTransaction.challanNo || (chequeNoVal !== '-' ? chequeNoVal : '') || '',
        depositPurpose: editTransaction.notes || purposeVal || prev.depositPurpose || 'Cash deposited to General Bank SBI A/C: 11074361834',

        dueSheetNo: editTransaction.dueSheetNo || editTransaction.voucherNo || prev.dueSheetNo,
        dueSheetReceivedPayment: editTransaction.receivedPayment || (isReceipt ? 'Received' : 'Payment'),
        dueSheetInvoiceStatus: editTransaction.invoiceStatus || prev.dueSheetInvoiceStatus || 'Invoice received',
        dueSheetEntryDate: formattedDate,
        dueSheetReferenceType: editTransaction.referenceType || (chequeNoVal && chequeNoVal !== '-' ? 'Cheque' : 'Transfer'),
        dueSheetReferenceNumber: editTransaction.referenceNumber || (chequeNoVal !== '-' ? chequeNoVal : '') || prev.dueSheetReferenceNumber,
        dueSheetDetails: particularsVal || purposeVal || prev.dueSheetDetails,
        dueSheetTransferMode: (editTransaction.transferMode || editTransaction.transactionMode || prev.dueSheetTransferMode || 'BANK').toUpperCase()
      }));
    }
  }, [editTransaction]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = {
        ...prev,
        [name]: value
      };
      if (name === 'dueSheetEntryDate') {
        updated.date = value;
      } else if (name === 'date' && entryType === 'DUESHEET') {
        updated.dueSheetEntryDate = value;
      } else if (name === 'dueSheetReferenceType') {
        if (value === 'Cash') {
          updated.dueSheetTransferMode = 'CASH';
        } else if (value === 'Cheque') {
          updated.dueSheetTransferMode = 'BANK';
        } else if (value === 'Online' || value === 'Transfer') {
          updated.dueSheetTransferMode = 'ONLINE';
        }
      } else if (name === 'dueSheetTransferMode') {
        if (value === 'CASH') {
          updated.dueSheetReferenceType = 'Cash';
        } else if (value === 'BANK' && updated.dueSheetReferenceType === 'Cash') {
          updated.dueSheetReferenceType = 'Cheque';
        } else if (value === 'ONLINE' && updated.dueSheetReferenceType === 'Cash') {
          updated.dueSheetReferenceType = 'Online';
        }
      }
      return updated;
    });
  };

  // Keyboard Navigation: Date -> Enter -> Head
  const handleDateKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      headSelectRef.current?.focus();
    }
  };

  // Keyboard Navigation: Head -> Type letter to jump/search, Enter moves to Amount
  const handleHeadKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      amountInputRef.current?.focus();
      amountInputRef.current?.select?.();
      return;
    }
    if (e.key.length === 1 && /[a-zA-Z0-9]/.test(e.key)) {
      const char = e.key.toLowerCase();
      const matches = accountHeads.filter(h => (h.ledgerName || '').toLowerCase().startsWith(char));
      if (matches.length > 0) {
        const currentMatchIdx = matches.findIndex(h => (h.ledgerName || '').toLowerCase() === (formData.head || '').toLowerCase());
        const nextMatch = (currentMatchIdx !== -1 && currentMatchIdx + 1 < matches.length)
          ? matches[currentMatchIdx + 1]
          : matches[0];
        setFormData(prev => ({ ...prev, head: nextMatch.ledgerName }));
      }
    }
  };

  // Keyboard Navigation: 4. Paid To / Received From: 'r' for Received (In), 'p' for Payment (Out), Enter moves to 5. Receipts Book No
  const handleCashFlowTypeKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      receiptsBookNoRef.current?.focus();
      receiptsBookNoRef.current?.select?.();
      return;
    }
    const char = e.key.toLowerCase();
    if (char === 'r') {
      e.preventDefault();
      setFormData(prev => ({ ...prev, cashFlowType: 'Received' }));
    } else if (char === 'p') {
      e.preventDefault();
      setFormData(prev => ({ ...prev, cashFlowType: 'Payment' }));
    }
  };

  // Keyboard Navigation: 5. Receipts Book No: Enter triggers immediate SAVE
  const handleReceiptsBookNoKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Keyboard Navigation for Cheque Mode:
  // 1. Date -> Enter -> 2. Cheque No
  const handleChequeDateKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      chequeNoInputRef.current?.focus();
      chequeNoInputRef.current?.select?.();
    }
  };

  // 2. Cheque No -> Enter -> 3. Head
  const handleChequeNoKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      chequeHeadSelectRef.current?.focus();
    }
  };

  // 3. Head -> Type letter to jump, Enter -> 4. Cheque Date / Bank Date
  const handleChequeHeadKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      chequeBankDateInputRef.current?.focus();
      return;
    }
    if (e.key.length === 1 && /[a-zA-Z0-9]/.test(e.key)) {
      const char = e.key.toLowerCase();
      const matches = accountHeads.filter(h => (h.ledgerName || '').toLowerCase().startsWith(char));
      if (matches.length > 0) {
        const currentMatchIdx = matches.findIndex(h => (h.ledgerName || '').toLowerCase() === (formData.head || '').toLowerCase());
        const nextMatch = (currentMatchIdx !== -1 && currentMatchIdx + 1 < matches.length)
          ? matches[currentMatchIdx + 1]
          : matches[0];
        setFormData(prev => ({ ...prev, head: nextMatch.ledgerName }));
      }
    }
  };

  // 4. Cheque Date / Bank Date -> Enter -> 5. Amount
  const handleChequeBankDateKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      chequeAmountInputRef.current?.focus();
      chequeAmountInputRef.current?.select?.();
    }
  };

  // 5. Amount -> Enter triggers immediate SAVE for Cheque Entry
  const handleChequeAmountKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(e);
      return;
    }
    if (e.key === '.' || e.key === 'Decimal') {
      if (String(formData.amount || '').includes('.')) {
        e.preventDefault();
      }
      return;
    }
    if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.metaKey) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  // Amount Handling: Support decimal values up to 2 digits across all modes (e.g. 3,44,56,456.56)
  // Enter key moves directly to 4. Paid To / Received From in Cash mode or submits in Cheque mode
  const handleAmountKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (entryType === 'CASH') {
        paidToReceivedSelectRef.current?.focus();
      } else if (entryType === 'CHEQUE') {
        handleSubmit(e);
      }
      return;
    }
    if (e.key === '.' || e.key === 'Decimal') {
      if (String(formData.amount || '').includes('.')) {
        e.preventDefault();
      }
      return;
    }
    if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.metaKey) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleAmountChange = (e) => {
    const raw = e.target.value;
    // Allow decimal numbers only, up to 2 decimal places. Example: 3,44,56,456.56
    let cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    if (cleaned.includes('.')) {
      const [intPart, decPart] = cleaned.split('.');
      cleaned = intPart + '.' + decPart.slice(0, 2);
    }
    if (cleaned.length > 1 && cleaned.startsWith('0') && !cleaned.startsWith('0.')) {
      cleaned = cleaned.replace(/^0+/, '') || '0';
    }
    setFormData(prev => ({
      ...prev,
      amount: cleaned
    }));
  };

    // Delete Entry in Edit Mode
  const handleDelete = async () => {
    if (!editTransaction) return;
    const vNo = editTransaction.voucherNo || editTransaction.id || 'this transaction';
    if (!window.confirm(`Are you sure you want to delete entry ${vNo}? This action cannot be undone.`)) {
      return;
    }

    setLoading(true);
    try {
      const txId = editTransaction._id || editTransaction.id;
      if (txId && !String(txId).startsWith('local-')) {
        const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
        const endpoint = editTransaction.isDueSheet 
          ? `${API_BASE_URL}/api/accounts/duesheet/${txId}`
          : `${API_BASE_URL}/api/accounts/transactions/${txId}`;
        const delRes = await fetch(endpoint, {
          method: 'DELETE',
          headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
        });
        if (!delRes.ok && delRes.status !== 404) {
          const errText = await delRes.text();
          throw new Error(errText || `Server delete failed with status ${delRes.status}`);
        }
      }

      // Also delete linked transaction from account_transaction if DueSheet
      if (editTransaction.isDueSheet || entryType === 'DUESHEET') {
        try {
          const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
          const headers = { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
          const lookupRes = await fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=2099-12-31`, { headers });
          if (lookupRes.ok) {
            const list = await lookupRes.json();
            const vNo = editTransaction.dueSheetNo || editTransaction.voucherNo;
            const aNo = editTransaction.autoNo || editTransaction.autoNumber;
            const match = (Array.isArray(list) ? list : []).find(st => 
              (vNo && st.voucherNo === vNo) ||
              (aNo && st.autoNo && Number(st.autoNo) === Number(aNo))
            );
            if (match && match.id && String(match.id) !== String(txId)) {
              await fetch(`${API_BASE_URL}/api/accounts/transactions/${match.id}`, { method: 'DELETE', headers });
            }
          }
        } catch (linkDelErr) {
          console.warn('Linked transaction delete notice:', linkDelErr);
        }
      }

      // Revert in DUE_SHEET_STORAGE_KEY if DueSheet
      if (editTransaction.isDueSheet || entryType === 'DUESHEET') {
        try {
          const storedDue = localStorage.getItem(DUE_SHEET_STORAGE_KEY);
          if (storedDue) {
            const parsedDue = JSON.parse(storedDue);
            const filteredDue = (Array.isArray(parsedDue) ? parsedDue : []).filter(item => {
              const matchId = (item.id && (String(item.id) === String(editTransaction.id) || String(item.id) === String(editTransaction._id)));
              const matchNo = item.dueSheetNo && (item.dueSheetNo === editTransaction.dueSheetNo || item.dueSheetNo === editTransaction.voucherNo);
              return !matchId && !matchNo;
            });
            localStorage.setItem(DUE_SHEET_STORAGE_KEY, JSON.stringify(filteredDue));
            window.dispatchEvent(new CustomEvent('petty_cash_data_updated', { detail: filteredDue }));
          }
        } catch (dueCleanErr) {
          console.warn('Error clearing due sheet storage:', dueCleanErr);
        }
      }

      // Revert in localStorage GHVDM_CASH_FLOW_STORAGE_KEY
      const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
      if (stored) {
        const liveState = JSON.parse(stored);
        const prevAmt = parseFloat(editTransaction.amount || editTransaction.expenditureAmount || editTransaction.receiptAmount || 0) || 0;

        if (editTransaction.isContra || editTransaction.entryType === 'DEPOSIT') {
          liveState.cashBalance = Math.round(((Number(liveState.cashBalance) || 0) + prevAmt) * 100) / 100;
          liveState.bankBalance = Math.max(0, Math.round(((Number(liveState.bankBalance) || 0) - prevAmt) * 100) / 100);
          liveState.genAccountBankBalance = Math.max(0, Math.round(((Number(liveState.genAccountBankBalance) || 0) - prevAmt) * 100) / 100);
        } else if (editTransaction.transactionMode === 'CASH') {
          if (editTransaction.type === 'RECEIPT') {
            liveState.cashBalance = Math.max(0, Math.round(((Number(liveState.cashBalance) || 0) - prevAmt) * 100) / 100);
            liveState.totalReceipt = Math.max(0, Math.round(((Number(liveState.totalReceipt) || 0) - prevAmt) * 100) / 100);
          } else {
            liveState.cashBalance = Math.round(((Number(liveState.cashBalance) || 0) + prevAmt) * 100) / 100;
            liveState.totalExpenditure = Math.max(0, Math.round(((Number(liveState.totalExpenditure) || 0) - prevAmt) * 100) / 100);
          }
        } else {
          if (editTransaction.type === 'RECEIPT') {
            liveState.bankBalance = Math.max(0, Math.round(((Number(liveState.bankBalance) || 0) - prevAmt) * 100) / 100);
            liveState.genAccountBankBalance = Math.max(0, Math.round(((Number(liveState.genAccountBankBalance) || 0) - prevAmt) * 100) / 100);
            liveState.totalReceipt = Math.max(0, Math.round(((Number(liveState.totalReceipt) || 0) - prevAmt) * 100) / 100);
          } else {
            liveState.bankBalance = Math.round(((Number(liveState.bankBalance) || 0) + prevAmt) * 100) / 100;
            liveState.genAccountBankBalance = Math.round(((Number(liveState.genAccountBankBalance) || 0) + prevAmt) * 100) / 100;
            liveState.totalExpenditure = Math.max(0, Math.round(((Number(liveState.totalExpenditure) || 0) - prevAmt) * 100) / 100);
          }
        }

        liveState.entries = (liveState.entries || []).filter(e => {
          const matchId = (e.id && e.id === editTransaction.id) || (e._id && e._id === editTransaction._id);
          const matchVoucher = e.voucherNo && editTransaction.voucherNo && e.voucherNo === editTransaction.voucherNo;
          return !matchId && !matchVoucher;
        });

        localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(liveState));
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: liveState }));
        window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: liveState }));
        window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: editTransaction }));
        window.dispatchEvent(new CustomEvent('ghvdm-duesheet-updated', { detail: editTransaction }));
      }

      // Also clean from ghvdm_contra_deposits and ghvdm_cash_flow_transactions
      try {
        const contra = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
        const updatedContra = contra.filter(item => {
          if (!item) return false;
          if (editTransaction.id && (String(item.id) === String(editTransaction.id) || String(item._id) === String(editTransaction.id))) return false;
          if (editTransaction.voucherNo && (item.voucherNo === editTransaction.voucherNo || (item.payInSlipNo && `DEP-${String(item.payInSlipNo).padStart(6, '0')}` === editTransaction.voucherNo))) return false;
          return true;
        });
        localStorage.setItem('ghvdm_contra_deposits', JSON.stringify(updatedContra));
        window.dispatchEvent(new Event('ghvdm-contra-updated'));
      } catch (e) {}

      try {
        const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
        const updatedTx = localTx.filter(item => {
          if (!item) return false;
          if (editTransaction.id && (String(item.id) === String(editTransaction.id) || String(item._id) === String(editTransaction.id))) return false;
          if (editTransaction.voucherNo && item.voucherNo === editTransaction.voucherNo) return false;
          return true;
        });
        localStorage.setItem('ghvdm_cash_flow_transactions', JSON.stringify(updatedTx));
        window.dispatchEvent(new Event('ghvdm-cashflow-updated'));
      } catch (e) {}

      if (onSuccess) {
        onSuccess(null, null, { deleted: true, id: editTransaction.id || editTransaction._id, voucherNo: editTransaction.voucherNo });
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      console.error('Delete failed:', err);
      setMsg({ type: 'error', text: 'Delete failed: ' + err.message });
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (msg.type === 'error') setMsg({ type: '', text: '' });

    // Sequential Auto Number determination (auto-assign if blank)
    let parsedAutoNo = Number(formData.autoNo);
    if (!parsedAutoNo || isNaN(parsedAutoNo) || parsedAutoNo <= 0) {
      parsedAutoNo = calculateNextAutoNo();
    }

    // Duplicate check strictly across active database records only
    const allKnownTransactions = [
      ...(Array.isArray(transactions) ? transactions : []),
      ...(Array.isArray(existingDueSheets) ? existingDueSheets : [])
    ];

    const currentEditId = editTransaction?.id || editTransaction?._id;
    const currentVoucher = editTransaction?.voucherNo;
    const currentDueSheetNo = editTransaction?.dueSheetNo;

    const dupRecord = allKnownTransactions.find(t => {
      const itemAutoNo = Number(t.autoNo || t.autoNumber);
      if (!itemAutoNo || itemAutoNo !== parsedAutoNo) return false;

      // Check if it's the exact same entry currently being edited
      if (editTransaction) {
        if (currentEditId && (String(t.id) === String(currentEditId) || String(t._id) === String(currentEditId))) {
          return false;
        }
        if (currentVoucher && t.voucherNo === currentVoucher) {
          return false;
        }
        if (currentDueSheetNo && t.dueSheetNo === currentDueSheetNo) {
          return false;
        }
      }
      return true;
    });

    if (dupRecord) {
      // Auto-increment to next free number rather than blocking
      parsedAutoNo = calculateNextAutoNo();
    }

    // Amount validation
    if (formData.amount === '' || formData.amount === null || formData.amount === undefined) {
      setMsg({ type: 'error', text: 'Please enter a valid amount (e.g. 1000.00).' });
      amountInputRef.current?.focus();
      return;
    }

    const cleanedAmtStr = String(formData.amount || '').replace(/[^0-9.]/g, '');
    const numericAmount = Math.round(parseFloat(cleanedAmtStr) * 100) / 100;
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setMsg({ type: 'error', text: 'Please enter a valid positive amount greater than 0.' });
      amountInputRef.current?.focus();
      return;
    }

    // Receipts Book No validation for CASH mode (5. Receipts Book No) — Reject duplicates
    if (entryType === 'CASH') {
      const recBookNo = String(formData.receiptsBookNo || '').trim();
      if (!recBookNo) {
        setMsg({ type: 'error', text: 'Please enter Receipts Book No (5. Receipts Book No).' });
        receiptsBookNoRef.current?.focus();
        return;
      }

      const dupRec = findDuplicateReceiptsBookNo(recBookNo, currentEditId, currentVoucher);
      if (dupRec) {
        const dupAuto = dupRec.autoNo || dupRec.autoNumber || dupRec.voucherNo || '';
        const dupId = dupRec.id || dupRec._id || '';
        setMsg({ 
          type: 'error', 
          text: `❌ Duplicate Receipts Book No! Book No '${recBookNo}' has already been entered in Auto #${dupAuto}${dupId ? ` (ID: ${dupId})` : ''}. Duplicate repeat entry is not allowed!` 
        });
        receiptsBookNoRef.current?.focus();
        receiptsBookNoRef.current?.select?.();
        return;
      }
    }

    // Validation for CHEQUE mode (1–5 compulsory fields)
    if (entryType === 'CHEQUE') {
      if (!formData.date) {
        setMsg({ type: 'error', text: '1. Date is compulsory. Please select Date.' });
        chequeDateInputRef.current?.focus();
        return;
      }
      if (!formData.chequeNo || String(formData.chequeNo).trim() === '') {
        setMsg({ type: 'error', text: '2. Cheque Number is compulsory. Please enter Cheque Number (numeric only).' });
        chequeNoInputRef.current?.focus();
        return;
      }
      if (!formData.head || String(formData.head).trim() === '') {
        setMsg({ type: 'error', text: '3. Head / Account Head is compulsory. Please select Head / Account Head.' });
        chequeHeadSelectRef.current?.focus();
        return;
      }
      if (!formData.chequeDate || String(formData.chequeDate).trim() === '') {
        setMsg({ type: 'error', text: '4. Cheque Date / Bank Date is compulsory. Please select Cheque Date.' });
        chequeBankDateInputRef.current?.focus();
        return;
      }
      const cleanedChequeAmt = String(formData.amount || '').replace(/[^0-9.]/g, '');
      const numChequeAmt = parseFloat(cleanedChequeAmt);
      if (!formData.amount || isNaN(numChequeAmt) || numChequeAmt <= 0) {
        setMsg({ type: 'error', text: '5. Amount (₹) is compulsory. Please enter a valid amount greater than 0.' });
        chequeAmountInputRef.current?.focus();
        return;
      }
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accountsToken');
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': 'Bearer ' + token } : {})
      };

      let ledgerObj;
      if (entryType === 'DUESHEET') {
        // Due Sheet Expense is funded strictly from General Account Grand Total (Cash + Bank).
        // It must NEVER be deducted from UDPR or any individual ledger.
        ledgerObj = { id: 0, ledgerName: 'General Account' };
      } else if (entryType === 'DEPOSIT') {
        const depHead = accountHeads.find(h => 
          h.ledgerName === 'Cash Deposit (To Bank)' || 
          h.ledgerName?.toLowerCase().includes('deposit')
        );
        ledgerObj = depHead ? { id: depHead.id, ledgerName: depHead.ledgerName } : { id: 14, ledgerName: 'Cash Deposit (To Bank)' };
      } else {
        const matchedLedger = accountHeads.find(h => h.ledgerName === formData.head) || accountHeads[0];
        ledgerObj = matchedLedger?.id ? { id: matchedLedger.id, ledgerName: matchedLedger.ledgerName } : { id: 1, ledgerName: formData.head };
      }

      let isReceipt = false;
      if (entryType === 'CASH') {
        isReceipt = formData.cashFlowType === 'Received';
      } else if (entryType === 'CHEQUE') {
        isReceipt = String(formData.paymentDetails || '').includes('Receipt');
      } else if (entryType === 'ONLINE') {
        isReceipt = String(formData.onlinePaymentDetails || '').includes('Receipt');
      } else if (entryType === 'DUESHEET') {
        isReceipt = String(formData.dueSheetReceivedPayment || '').toLowerCase() === 'received';
      }

      const effectiveChequeNo = (entryType === 'CHEQUE') ? (formData.chequeNo || nextChequeNo) : '-';
      const effectiveRefNo = (entryType === 'ONLINE') ? (formData.refUtrNo || nextOnlineNo) : '-';

      const txVoucherNo = (
        (entryType === 'CHEQUE' && effectiveChequeNo && effectiveChequeNo !== '-') ? ('CHQ-' + String(effectiveChequeNo).padStart(6, '0')) :
        (entryType === 'ONLINE' && effectiveRefNo && effectiveRefNo !== '-') ? ('ONL-' + String(effectiveRefNo).padStart(6, '0')) :
        (entryType === 'DUESHEET' && formData.dueSheetNo) ? formData.dueSheetNo :
        (entryType === 'DEPOSIT' && formData.payInSlipNo) ? ('DEP-' + String(formData.payInSlipNo).padStart(6, '0')) :
        (editTransaction?.voucherNo || (
          entryType === 'CHEQUE' ? ('CHQ-' + String(effectiveChequeNo).padStart(6, '0')) :
          entryType === 'ONLINE' ? ('ONL-' + String(effectiveRefNo).padStart(6, '0')) :
          entryType === 'DEPOSIT' ? ('DEP-' + Date.now().toString().slice(-6)) :
          entryType === 'DUESHEET' ? (formData.dueSheetNo || nextDueSheetNo) :
          ('CSH-' + (formData.receiptsBookNo ? String(formData.receiptsBookNo).padStart(4, '0') : Date.now().toString().slice(-6)))
        ))
      );

      let rawParticulars = (
        (entryType === 'CHEQUE' ? formData.payee || formData.chequePurpose : '') ||
        (entryType === 'ONLINE' ? formData.onlinePayee || formData.onlinePurpose : '') ||
        (entryType === 'CASH' ? (
          formData.receiptsBookNo
            ? (formData.paidToReceivedFrom ? `Receipt Book No: ${formData.receiptsBookNo} - ${formData.paidToReceivedFrom}` : `Receipt Book No: ${formData.receiptsBookNo}`)
            : (formData.paidToReceivedFrom || formData.purposeParticulars || '')
        ) : '') ||
        (entryType === 'DUESHEET' ? formData.dueSheetDetails : '') ||
        (entryType === 'DEPOSIT' ? (formData.depositPurpose || formData.depositRemarks || 'Cash Deposit to General Bank') : '') ||
        formData.payee || 
        formData.paidToReceivedFrom || 
        formData.onlinePayee || 
        formData.head || 
        'Entry'
      ).trim();

      // Clean existing prefix if already present to prevent duplicate "RECEIVED - RECEIVED - ..."
      if (rawParticulars.toUpperCase().startsWith('RECEIVED - ')) {
        rawParticulars = rawParticulars.substring(11).trim();
      } else if (rawParticulars.toUpperCase().startsWith('RECEIVED-')) {
        rawParticulars = rawParticulars.substring(9).trim();
      } else if (rawParticulars.toUpperCase().startsWith('RECEIVED:')) {
        rawParticulars = rawParticulars.substring(9).trim();
      }

      const descriptionText = entryType === 'DEPOSIT'
        ? `CASH DEPOSIT (CONTRA): ${rawParticulars} [Amount: Rs. ${numericAmount}] [Challan: ${formData.payInSlipNo || '-'}]`
        : (isReceipt 
            ? (rawParticulars ? `RECEIVED - ${rawParticulars}` : 'RECEIVED')
            : (rawParticulars || 'PAYMENT'));

      const rawId = editTransaction?.id || editTransaction?._id;
      const isNumericId = rawId !== undefined && rawId !== null && !isNaN(Number(rawId)) && Number(rawId) > 0;
      let numericId = isNumericId ? Number(rawId) : null;
      if (!numericId && typeof rawId === 'string') {
        const cleanedId = rawId.replace(/[^0-9]/g, '');
        if (cleanedId && !isNaN(Number(cleanedId)) && Number(cleanedId) > 0) {
          numericId = Number(cleanedId);
        }
      }

      // If not yet numeric ID, check local transactions or cached lists
      if (!numericId) {
        const allKnown = [
          ...(Array.isArray(transactions) ? transactions : []),
          ...(JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]'))
        ];
        const match = allKnown.find(t => {
          if (!t.id || isNaN(Number(t.id)) || Number(t.id) <= 0) return false;
          if (editTransaction?.voucherNo && t.voucherNo === editTransaction.voucherNo) return true;
          if (effectiveChequeNo && effectiveChequeNo !== '-' && t.chequeNo === effectiveChequeNo) return true;
          if (txVoucherNo && t.voucherNo === txVoucherNo) return true;
          return false;
        });
        if (match) {
          numericId = Number(match.id);
        }
      }

      const apiPayload = {
        ...(numericId ? { id: numericId } : {}),
        autoNo: parsedAutoNo,
        ledger: ledgerObj,
        transactionDate: formData.date || getTodayISO(),
        voucherNo: txVoucherNo,
        details: descriptionText,
        chequeNo: entryType === 'DEPOSIT' ? (formData.payInSlipNo || '-') : effectiveChequeNo,
        chequeDate: entryType === 'CHEQUE' ? (formData.chequeDate || formData.date) : (entryType === 'ONLINE' ? (formData.onlineBankDate || formData.date) : formData.date),
        receiptAmount: entryType === 'DEPOSIT' ? 0 : (isReceipt ? numericAmount : 0),
        expenditureAmount: entryType === 'DEPOSIT' ? 0 : (!isReceipt ? numericAmount : 0),
        transactionMode: (entryType === 'CASH') ? 'CASH' : 'BANK',
        bankAccountNo: '11074361834',
        createdBy: editTransaction?.user || editTransaction?.createdBy || 'Admin'
      };

      // 1. Post or Put to Backend API
      let savedFromApi = null;
      if (entryType === 'DUESHEET') {
        const currentDueSheetNo = formData.dueSheetNo || nextDueSheetNo;
        const duePayload = {
          ...(numericId ? { id: numericId } : {}),
          autoNo: parsedAutoNo,
          dueSheetNo: currentDueSheetNo,
          receivedPayment: formData.dueSheetReceivedPayment || 'Payment',
          invoiceStatus: formData.dueSheetInvoiceStatus || 'Invoice received',
          entryDate: formData.dueSheetEntryDate || formData.date || getTodayISO(),
          referenceType: formData.dueSheetReferenceType || 'Cheque',
          referenceNumber: formData.dueSheetReferenceNumber || '-',
          details: formData.dueSheetDetails || 'General total due',
          transferMode: formData.dueSheetTransferMode || 'BANK',
          expenditureAmount: !isReceipt ? numericAmount : 0,
          amountReceivedFrom: isReceipt ? numericAmount : 0,
          chequeNo: (formData.dueSheetReferenceType === 'Cheque' ? formData.dueSheetReferenceNumber : null),
          chequeDate: formData.dueSheetEntryDate || formData.date,
          remarks: formData.dueSheetReferenceNumber || '-'
        };
        const dueEndpoint = numericId 
          ? `${API_BASE_URL}/api/accounts/duesheet/${numericId}` 
          : `${API_BASE_URL}/api/accounts/duesheet`;
        const dueMethod = numericId ? 'PUT' : 'POST';

        const apiRes = await fetch(dueEndpoint, {
          method: dueMethod,
          headers,
          body: JSON.stringify(duePayload)
        });
        if (apiRes.ok) {
          savedFromApi = await apiRes.json();
        } else {
          const errText = await apiRes.text();
          throw new Error(errText || `Failed to save Due Sheet entry in SQL (Status ${apiRes.status})`);
        }

        // Also ensure linked transaction in account_transaction table is updated
        try {
          const txLookupRes = await fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=2099-12-31`, { headers });
          if (txLookupRes.ok) {
            const serverList = await txLookupRes.json();
            const foundMatch = (Array.isArray(serverList) ? serverList : []).find(st => 
              (st.voucherNo && st.voucherNo === currentDueSheetNo) ||
              (st.autoNo && parsedAutoNo && Number(st.autoNo) === Number(parsedAutoNo)) ||
              (numericId && Number(st.id) === Number(numericId))
            );
            if (foundMatch && foundMatch.id) {
              await fetch(`${API_BASE_URL}/api/accounts/transactions/${foundMatch.id}`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({ ...apiPayload, id: foundMatch.id, voucherNo: currentDueSheetNo })
              });
            } else {
              await fetch(`${API_BASE_URL}/api/accounts/transactions`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ ...apiPayload, voucherNo: currentDueSheetNo })
              });
            }
          }
        } catch (syncTxErr) {
          console.warn('Account transaction sync notice:', syncTxErr);
        }
      } else {
        let endpoint = numericId 
          ? `${API_BASE_URL}/api/accounts/transactions/${numericId}` 
          : `${API_BASE_URL}/api/accounts/transactions`;
        let method = numericId ? 'PUT' : 'POST';

        let apiRes = await fetch(endpoint, {
          method,
          headers,
          body: JSON.stringify(apiPayload)
        });

        // If POST was rejected due to existing duplicate cheque/voucher, look up server ID and PUT
        if (!apiRes.ok && !numericId) {
          try {
            const lookupRes = await fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=2099-12-31`, { headers });
            if (lookupRes.ok) {
              const serverList = await lookupRes.json();
              const foundMatch = (Array.isArray(serverList) ? serverList : []).find(st => 
                (effectiveChequeNo && effectiveChequeNo !== '-' && st.chequeNo === effectiveChequeNo) ||
                (txVoucherNo && st.voucherNo === txVoucherNo)
              );
              if (foundMatch && foundMatch.id) {
                numericId = Number(foundMatch.id);
                apiPayload.id = numericId;
                endpoint = `${API_BASE_URL}/api/accounts/transactions/${numericId}`;
                method = 'PUT';
                apiRes = await fetch(endpoint, {
                  method: 'PUT',
                  headers,
                  body: JSON.stringify(apiPayload)
                });
              }
            }
          } catch (lookupErr) {
            console.warn('Cheque/voucher fallback lookup failed:', lookupErr);
          }
        }

        if (apiRes.ok) {
          savedFromApi = await apiRes.json();
        } else {
          const errText = await apiRes.text();
          throw new Error(errText || `Failed to save transaction (Status ${apiRes.status})`);
        }
      }

      // Update highest auto number in localStorage to prevent number reuse across all sessions
      const prevHighestAuto = Number(localStorage.getItem('ghvdm_highest_auto_no') || 0);
      localStorage.setItem('ghvdm_highest_auto_no', Math.max(prevHighestAuto, parsedAutoNo));

      // 2. Build local authoritative transaction record
      const finalId = savedFromApi?.id || (numericId ? numericId : (editTransaction?.id || editTransaction?._id || ((entryType === 'DUESHEET' ? 'DS-' : 'TXN-') + Date.now())));
      const savedTxRecord = {
        ...apiPayload,
        ...(savedFromApi || {}),
        id: finalId,
        _id: finalId,
        autoNo: parsedAutoNo,
        autoNumber: parsedAutoNo,
        voucherNo: (entryType === 'DUESHEET') ? (formData.dueSheetNo || nextDueSheetNo) : (savedFromApi?.voucherNo || txVoucherNo),
        dueSheetNo: (entryType === 'DUESHEET') ? (formData.dueSheetNo || nextDueSheetNo) : undefined,
        ledger: (entryType === 'DUESHEET') ? { id: 0, ledgerName: 'General Account' } : ledgerObj,
        ledgerName: (entryType === 'DUESHEET') ? 'General Account' : (entryType === 'DEPOSIT' ? 'Cash Deposit (To Bank)' : formData.head),
        particulars: descriptionText,
        details: descriptionText,
        amount: numericAmount,
        type: isReceipt ? 'RECEIPT' : 'PAYMENT',
        cashFlowType: isReceipt ? 'Received' : 'Payment',
        paymentDetails: formData.paymentDetails || (isReceipt ? 'Receipt (In)' : 'Payment (Out)'),
        isDueSheet: entryType === 'DUESHEET',
        entryType: entryType,
        receiptsBookNo: formData.receiptsBookNo || '',
        receiptNo: formData.receiptsBookNo || '',
        user: editTransaction?.user || 'Admin',
        _updated: true,
        timestamp: new Date().toISOString()
      };

      // 3. Update ghvdm_cash_flow_transactions in localStorage (authoritative source for master filter)
      try {
        const rawLocal = localStorage.getItem('ghvdm_cash_flow_transactions');
        let localList = rawLocal ? JSON.parse(rawLocal) : [];
        if (!Array.isArray(localList)) localList = [];

        if (editTransaction || numericId) {
          let replaced = false;
          localList = localList.map(item => {
            if ((editTransaction?.id && String(item.id) === String(editTransaction.id)) ||
                (editTransaction?._id && String(item._id) === String(editTransaction._id)) ||
                (numericId && String(item.id) === String(numericId)) ||
                (savedTxRecord.id && String(item.id) === String(savedTxRecord.id)) ||
                (savedTxRecord.voucherNo && item.voucherNo === savedTxRecord.voucherNo) ||
                (savedTxRecord.chequeNo && savedTxRecord.chequeNo !== '-' && item.chequeNo === savedTxRecord.chequeNo)) {
              replaced = true;
              return { ...item, ...savedTxRecord };
            }
            return item;
          });
          if (!replaced) {
            localList.unshift(savedTxRecord);
          }
        } else {
          localList.unshift(savedTxRecord);
        }

        localStorage.setItem('ghvdm_cash_flow_transactions', JSON.stringify(localList));
      } catch (e) {
        console.warn('Error updating ghvdm_cash_flow_transactions:', e);
      }

      // 4. Update Due Sheet store if DUESHEET mode
      if (entryType === 'DUESHEET') {
        const currentDueSheetNo = formData.dueSheetNo || nextDueSheetNo;
        try {
          const storedDue = localStorage.getItem(DUE_SHEET_STORAGE_KEY);
          const currentList = storedDue ? JSON.parse(storedDue) : [];
          const newDueRecord = {
            id: editTransaction ? editTransaction.id : Date.now(),
            autoNo: parsedAutoNo,
            autoNumber: parsedAutoNo,
            dueSheetNo: currentDueSheetNo,
            receivedPayment: formData.dueSheetReceivedPayment,
            invoiceStatus: formData.dueSheetInvoiceStatus,
            entryDate: formData.dueSheetEntryDate,
            referenceType: formData.dueSheetReferenceType,
            referenceNumber: formData.dueSheetReferenceNumber || '-',
            details: formData.dueSheetDetails,
            transferMode: formData.dueSheetTransferMode,
            expenditureAmount: numericAmount,
            employeeName: formData.dueSheetDetails,
            employeeCode: '',
            designation: 'Staff',
            department: 'General',
            invoices: [
              {
                id: 'inv-' + Date.now() + '-1',
                companyName: formData.dueSheetDetails || 'General Vendor',
                invoiceDate: formData.dueSheetEntryDate,
                invoiceNo: '101',
                invoiceAmount: numericAmount,
                balance: 0
              }
            ],
            adjustedDate: formData.dueSheetEntryDate,
            amountReceivedFrom: numericAmount,
            referenceScheme: 'CMCHIS',
            remarks: formData.dueSheetReferenceNumber || '-',
            finalStatus: 'Partially Adjusted'
          };

          const updatedDueList = editTransaction
            ? currentList.map(ds => (ds.dueSheetNo === currentDueSheetNo ? { ...ds, ...newDueRecord } : ds))
            : [newDueRecord, ...currentList];

          localStorage.setItem(DUE_SHEET_STORAGE_KEY, JSON.stringify(updatedDueList));
          window.dispatchEvent(new CustomEvent('petty_cash_data_updated', { detail: updatedDueList }));
        } catch (dueStorageErr) {
          console.error('Due sheet storage error:', dueStorageErr);
        }
      }

      // 5. Update Cash Flow Dashboard State
      try {
        const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
        let liveState = stored ? JSON.parse(stored) : {
          cashBalance: 24500,
          bankBalance: 1854200,
          totalReceipt: 1450000,
          totalExpenditure: 1120000,
          genAccountBankBalance: 1250000,
          entries: []
        };

        if (editTransaction) {
          const prevAmt = Number(editTransaction.amount || editTransaction.expenditureAmount || editTransaction.receiptAmount) || 0;
          const prevWasReceipt = editTransaction.type === 'RECEIPT' || Number(editTransaction.receiptAmount) > 0;
          if (editTransaction.transactionMode === 'CASH') {
            if (prevWasReceipt) {
              liveState.cashBalance -= prevAmt;
              liveState.totalReceipt -= prevAmt;
            } else {
              liveState.cashBalance += prevAmt;
              liveState.totalExpenditure -= prevAmt;
            }
          } else {
            if (prevWasReceipt) {
              liveState.bankBalance -= prevAmt;
              liveState.genAccountBankBalance -= prevAmt;
              liveState.totalReceipt -= prevAmt;
            } else {
              liveState.bankBalance += prevAmt;
              liveState.genAccountBankBalance += prevAmt;
              liveState.totalExpenditure += prevAmt;
            }
          }
          liveState.entries = (liveState.entries || []).filter(e => (e.id || e._id) !== (editTransaction.id || editTransaction._id));
        }

        if (entryType === 'DEPOSIT') {
          liveState.cashBalance = Math.max(0, (Number(liveState.cashBalance) || 0) - numericAmount);
          liveState.bankBalance = (Number(liveState.bankBalance) || 0) + numericAmount;
          liveState.genAccountBankBalance = (Number(liveState.genAccountBankBalance) || 0) + numericAmount;

          try {
            const contraList = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
            const contraRecord = {
              id: savedTxRecord?.id || `DEP_${Date.now()}`,
              date: formData.date || getTodayISO(),
              voucherNo: txVoucherNo,
              payInSlipNo: formData.payInSlipNo || '-',
              amount: numericAmount,
              purpose: formData.depositPurpose || 'Cash Deposit to General Bank',
              details: descriptionText,
              transferMode: 'CONTRA_CASH_TO_BANK',
              bankAccountNo: '11074361834'
            };
            const updatedContra = [contraRecord, ...contraList.filter(c => c.voucherNo !== txVoucherNo && c.id !== contraRecord.id)];
            localStorage.setItem('ghvdm_contra_deposits', JSON.stringify(updatedContra));
            window.dispatchEvent(new CustomEvent('ghvdm-contra-updated', { detail: contraRecord }));
          } catch (e) {}
        } else if (entryType === 'CASH' || (entryType === 'DUESHEET' && formData.dueSheetTransferMode === 'CASH')) {
          if (isReceipt) {
            liveState.cashBalance = (Number(liveState.cashBalance) || 0) + numericAmount;
            liveState.totalReceipt = (Number(liveState.totalReceipt) || 0) + numericAmount;
          } else {
            liveState.cashBalance = Math.max(0, (Number(liveState.cashBalance) || 0) - numericAmount);
            liveState.totalExpenditure = (Number(liveState.totalExpenditure) || 0) + numericAmount;
          }
          if (entryType === 'DUESHEET') {
            liveState.dueSheetExpenseTotal = (Number(liveState.dueSheetExpenseTotal) || 0) + numericAmount;
          }
        } else if (entryType === 'DUESHEET') {
          // Due Sheet via BANK or ONLINE mode
          if (isReceipt) {
            liveState.bankBalance = (Number(liveState.bankBalance) || 0) + numericAmount;
            liveState.genAccountBankBalance = (Number(liveState.genAccountBankBalance) || 0) + numericAmount;
            liveState.totalReceipt = (Number(liveState.totalReceipt) || 0) + numericAmount;
          } else {
            liveState.bankBalance = Math.max(0, (Number(liveState.bankBalance) || 0) - numericAmount);
            liveState.genAccountBankBalance = Math.max(0, (Number(liveState.genAccountBankBalance) || 0) - numericAmount);
            liveState.totalExpenditure = (Number(liveState.totalExpenditure) || 0) + numericAmount;
          }
          liveState.dueSheetExpenseTotal = (Number(liveState.dueSheetExpenseTotal) || 0) + numericAmount;
        } else {
          if (isReceipt) {
            liveState.bankBalance = (Number(liveState.bankBalance) || 0) + numericAmount;
            liveState.genAccountBankBalance = (Number(liveState.genAccountBankBalance) || 0) + numericAmount;
            liveState.totalReceipt = (Number(liveState.totalReceipt) || 0) + numericAmount;
          } else {
            liveState.bankBalance = Math.max(0, (Number(liveState.bankBalance) || 0) - numericAmount);
            liveState.genAccountBankBalance = Math.max(0, (Number(liveState.genAccountBankBalance) || 0) - numericAmount);
            liveState.totalExpenditure = (Number(liveState.totalExpenditure) || 0) + numericAmount;
          }
        }

        // Recalculate General Account Closing Balance and Total Available Balance
        liveState.closingBalance = (Number(liveState.openingBalance) || 0) + (Number(liveState.totalReceipt) || 0) - (Number(liveState.totalExpenditure) || 0);
        liveState.totalCashBank = (Number(liveState.cashBalance) || 0) + (Number(liveState.bankBalance) || 0);
        liveState.entries = [savedTxRecord, ...(liveState.entries || [])];
        localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(liveState));
      } catch (storageErr) {
        console.error('Storage write error:', storageErr);
      }

      // Authoritative Real-Time Recalculation from PostgreSQL Backend API
      const txDate = formData.date || getTodayISO();
      let freshAbstract = null;
      let freshTxList = null;
      try {
        const [abstractRes, txListRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${txDate}&endDate=${txDate}&t=${Date.now()}`, { headers }).catch(() => null),
          fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=${txDate}&endDate=${txDate}&t=${Date.now()}`, { headers }).catch(() => null)
        ]);
        if (abstractRes && abstractRes.ok) {
          freshAbstract = await abstractRes.json();
        }
        if (txListRes && txListRes.ok) {
          freshTxList = await txListRes.json();
        }
      } catch (recalcErr) {
        console.warn('Calculation engine sync notice:', recalcErr);
      }

      if (freshAbstract) {
        const cashBal = Number(freshAbstract.totalCashBalance) || 0;
        const bankBal = Number(freshAbstract.generalBankBalance) || 0;
        const closingBal = Number(freshAbstract.totalClosingBalance) || 0;
        const opBal = Number(freshAbstract.totalOpeningBalance) || 0;
        const dueExp = Number(freshAbstract.dueSheetExpense) || 0;
        const totRec = Number(freshAbstract.totalReceived) || 0;
        const totExp = Number(freshAbstract.totalExpenditure) || 0;

        setCurrentBalances({
          cashBalance: cashBal,
          bankBalance: bankBal,
          genAccountBankBalance: bankBal,
          totalClosingBalance: closingBal,
          totalOpeningBalance: opBal,
          dueSheetExpense: dueExp,
          ledgers: freshAbstract.ledgers || []
        });

        try {
          const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
          const parsed = stored ? JSON.parse(stored) : {};
          localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify({
            ...parsed,
            cashBalance: cashBal,
            bankBalance: bankBal,
            genAccountBankBalance: bankBal,
            totalClosingBalance: closingBal,
            totalOpeningBalance: opBal,
            totalReceipt: totRec,
            totalExpenditure: totExp,
            dueSheetExpenseTotal: dueExp,
            lastUpdated: new Date().toISOString()
          }));
        } catch (e) {}
      }

      // Dispatch cross-component real-time recalculation events
      const syncDetail = {
        savedTx: savedTxRecord,
        abstract: freshAbstract,
        transactions: freshTxList
      };
      window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: syncDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm-duesheet-updated', { detail: syncDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: syncDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: syncDetail }));
      window.dispatchEvent(new CustomEvent('ghvdm-contra-updated', { detail: syncDetail }));
      window.dispatchEvent(new Event('storage'));

      // Verified confirmation message (Database -> API -> Calculation Engine -> Ledger -> Abstract -> Balance confirmed)
      const confirmedDbId = savedTxRecord.id || savedFromApi?.id || numericId || '';

      const formattedAmount = Number(numericAmount).toLocaleString('en-IN', {
        minimumFractionDigits: Number.isInteger(numericAmount) ? 0 : 2,
        maximumFractionDigits: 2
      });

      let detailSuffix = '';
      if (entryType === 'CASH') {
        const bookNo = savedTxRecord.receiptsBookNo || formData.receiptsBookNo || '-';
        detailSuffix = ` | 5. Receipts Book No: ${bookNo} | 3. Amount: ₹${formattedAmount}`;
      } else if (entryType === 'CHEQUE') {
        const chqNo = savedTxRecord.chequeNo || formData.chequeNo || '-';
        const chqHead = savedTxRecord.head || formData.head || '-';
        detailSuffix = ` | 2. Cheque No: ${chqNo} | 3. Head: ${chqHead} | 5. Amount: ₹${formattedAmount}`;
      } else if (entryType === 'ONLINE') {
        const refNo = savedTxRecord.refNo || formData.refUtrNo || '-';
        const onlHead = savedTxRecord.head || formData.head || '-';
        detailSuffix = ` | Ref / UTR No: ${refNo} | Head: ${onlHead} | Amount: ₹${formattedAmount}`;
      } else if (entryType === 'DEPOSIT') {
        const slipNo = savedTxRecord.challanNo || formData.payInSlipNo || '-';
        detailSuffix = ` | Pay-in Slip No: ${slipNo} | Amount: ₹${formattedAmount}`;
      } else if (entryType === 'DUESHEET') {
        const dueNo = savedTxRecord.dueSheetNo || formData.dueSheetNo || '-';
        detailSuffix = ` | Due Sheet No: ${dueNo} | Amount: ₹${formattedAmount}`;
      }

      const successText = editTransaction
        ? `✅ Transaction #${savedTxRecord.autoNo || ''} (Transaction ID: ${confirmedDbId}) Updated Successfully!${detailSuffix}`
        : `✅ Transaction Saved Successfully – Transaction ID: ${confirmedDbId} | Auto Number: #${savedTxRecord.autoNo}${detailSuffix}`;

      setLastSavedSuccessText(successText);
      setMsg({ type: '', text: '' });

      // Track the saved receiptsBookNo to prevent duplicate repeat entry
      if (formData.receiptsBookNo) {
        setSessionReceiptsBookNos(prev => new Set([...prev, String(formData.receiptsBookNo).trim()]));
      }

      // Clear ONLY the UI Form input values for next clean entry (Preserve Date & Head, Auto Number increments)
      resetFormInputs(parsedAutoNo + 1);

      if (onSuccess) {
        onSuccess(formData.date, savedTxRecord, { stayOpen: !editTransaction });
      }

      if (editTransaction) {
        if (onClose) {
          setTimeout(() => onClose(), 700);
        }
      } else {
        // Continuous Fast Keyboard Entry: Stay on this form, immediately focus next entry field
        setTimeout(() => {
          if (entryType === 'CHEQUE') {
            if (chequeNoInputRef.current) {
              chequeNoInputRef.current.focus();
              chequeNoInputRef.current.select?.();
            }
          } else if (entryType === 'CASH') {
            if (amountInputRef.current) {
              amountInputRef.current.focus();
              amountInputRef.current.select?.();
            }
          }
        }, 60);
      }

    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to save entry. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const getThemeClass = () => {
    if (entryType === 'CHEQUE') return 'theme-cheque';
    if (entryType === 'ONLINE') return 'theme-online';
    if (entryType === 'DEPOSIT') return 'theme-deposit';
    if (entryType === 'DUESHEET') return 'theme-duesheet';
    return 'theme-cash';
  };

  return (
    <div className={'cb-modal-card ' + getThemeClass()}>
      {/* 1. TOP HEADER */}
      <div className="cb-modal-header">
        <div className="cb-header-left">
          <div className="cb-header-icon-book">
            {entryType === 'CASH' && <IndianRupee size={22} />}
            {entryType === 'CHEQUE' && <Landmark size={22} />}
            {entryType === 'ONLINE' && <CreditCard size={22} />}
            {entryType === 'DEPOSIT' && <ArrowLeftRight size={22} />}
            {entryType === 'DUESHEET' && <Receipt size={22} />}
          </div>
          <div className="cb-header-titles">
            <h2 className="cb-modal-main-title">
              {entryType === 'CASH' && (editTransaction ? `Cash Book Entry Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Cash Book Entry Form')}
              {entryType === 'CHEQUE' && (editTransaction ? `Cheque Entry Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Cheque Entry Form')}
              {entryType === 'ONLINE' && (editTransaction ? `Online Transaction Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Online Transaction Form')}
              {entryType === 'DEPOSIT' && (editTransaction ? `Cash Deposit to General Bank (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Cash Deposit to General Bank (Contra Entry)')}
              {entryType === 'DUESHEET' && (editTransaction ? `Due Sheet Entry Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Due Sheet Entry Form (1st Input)')}
            </h2>
            <p className="cb-modal-sub-title">
              {entryType === 'CASH' && 'Sequential 5-Step Cash Registration (Integer Only)'}
              {entryType === 'CHEQUE' && 'Standard 11-Step Treasury Cheque Registration'}
              {entryType === 'ONLINE' && '11-Step Digital UTR / NEFT / RTGS Transfer Registration'}
              {entryType === 'DEPOSIT' && 'Cash Deposit: Cash balance ===>>> Bank balance (Total remains unchanged)'}
              {entryType === 'DUESHEET' && 'Payment / Due Sheet Entry with Primary Key ' + (formData.dueSheetNo || nextDueSheetNo)}
            </p>
          </div>
        </div>

        <div className="cb-header-right">
          <div className="cb-header-balances">
            {editTransaction && (
              <div className="cb-header-balance-chip" style={{ background: 'rgba(0, 0, 0, 0.28)', border: '1.5px solid #fde047' }} title="Current Record Auto Number">
                <div className="cb-chip-label" style={{ color: '#fde047' }}>
                  <Hash size={11} /> Auto Number
                </div>
                <div className="cb-chip-amount" style={{ color: '#ffffff' }}>
                  #{editTransaction.autoNumber || 1}
                </div>
              </div>
            )}

            {entryType === 'DUESHEET' ? (
              <div className="cb-header-balance-chip" style={{ background: 'rgba(0, 0, 0, 0.35)', border: '1.5px solid #fde047' }} title="General Account Available Balance (Cash + Bank)">
                <div className="cb-chip-label" style={{ color: '#fde047', fontWeight: '800' }}>
                  <Calculator size={13} />
                  <span>General Account Available Balance</span>
                </div>
                <div className="cb-chip-amount" style={{ color: '#ffffff', fontWeight: '900', fontSize: '1.08rem' }}>
                  ₹ {Number((currentBalances.genAccountBankBalance || currentBalances.bankBalance || 0) + (currentBalances.cashBalance || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            ) : (
              <>
                <div className="cb-header-balance-chip chip-bank" title="General Bank SBI A/C: 11074361834">
                  <div className="cb-chip-label">
                    <Landmark size={12} />
                    <span>Balance Bank ₹ Genaral</span>
                  </div>
                  <div className="cb-chip-amount">
                    ₹ {Number(currentBalances.genAccountBankBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>

                <div className="cb-header-balance-chip chip-cash" title="General Cash in Hand">
                  <div className="cb-chip-label">
                    <Wallet size={12} />
                    <span>Cash ₹ Genaral</span>
                  </div>
                  <div className="cb-chip-amount">
                    ₹ {Number(currentBalances.cashBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </>
            )}
          </div>

          {onClose && (
            <button 
              type="button" 
              onClick={onClose} 
              className="cb-modal-close-btn"
              title="Close dialog"
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {/* SPLIT 2-COLUMN BODY CONTAINER (Form Left, Live Ledger Report Right) */}
      <div className="cb-split-body">
        {/* LEFT PANE: ENTRY FORM */}
        <div className="cb-form-pane">
          {editTransaction && (
            <div style={{
              margin: '10px 16px 4px 16px',
              padding: '8px 14px',
              backgroundColor: '#eff6ff',
              border: '1.5px solid #93c5fd',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.88rem',
              color: '#1e40af',
              fontWeight: '600',
              flexWrap: 'wrap',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <Hash size={16} color="#2563eb" />
                <span>Auto Number: <strong style={{ color: '#1d4ed8', fontSize: '1.05rem' }}>#{formData.autoNo || editTransaction.autoNo || editTransaction.autoNumber || 1}</strong></span>
                <span style={{ color: '#93c5fd' }}>|</span>
                <span>Voucher No: <strong style={{ color: '#0f172a' }}>{editTransaction.voucherNo || editTransaction.id || 'N/A'}</strong></span>
                <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '700' }}>
                  EDIT MODE
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={scrollFormDown}
                  style={{
                    backgroundColor: '#e0f2fe',
                    color: '#0369a1',
                    border: '1.5px solid #7dd3fc',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                  title="Scroll Down to Questions 8-11 (கீழே செல்ல)"
                >
                  <ArrowDown size={15} strokeWidth={2.6} />
                  <span>Fields 8-11</span>
                </button>
                <button
                  type="submit"
                  form="cb-active-form"
                  disabled={loading}
                  style={{
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)'
                  }}
                  title="Update this transaction entry now"
                >
                  <Save size={15} /> {loading ? 'Saving...' : 'Update Entry'}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={loading}
                  style={{
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)'
                  }}
                  title="Delete this transaction entry"
                >
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            </div>
          )}

          {/* 2. MODE SELECTOR (ONE FORM ONLY - 5 MODES) */}
          <div className="cb-type-selector-bar">
        <div className="cb-type-label">Select Mode:</div>
        <div className="cb-type-options">
          <button
            type="button"
            className={'cb-type-btn ' + (entryType === 'CASH' ? 'active-cash' : '')}
            onClick={() => { setEntryType('CASH'); setMsg({ type: '', text: '' }); }}
          >
            <input type="radio" checked={entryType === 'CASH'} readOnly />
            <span>Cash Entry</span>
          </button>

          <button
            type="button"
            className={'cb-type-btn ' + (entryType === 'CHEQUE' ? 'active-cheque' : '')}
            onClick={() => { setEntryType('CHEQUE'); setMsg({ type: '', text: '' }); }}
          >
            <input type="radio" checked={entryType === 'CHEQUE'} readOnly />
            <span>Cheque Entry</span>
          </button>

          <button
            type="button"
            className={'cb-type-btn ' + (entryType === 'ONLINE' ? 'active-online' : '')}
            onClick={() => { setEntryType('ONLINE'); setMsg({ type: '', text: '' }); }}
          >
            <input type="radio" checked={entryType === 'ONLINE'} readOnly />
            <span>Online Transaction</span>
          </button>

          <button
            type="button"
            className={'cb-type-btn ' + (entryType === 'DEPOSIT' ? 'active-deposit' : '')}
            onClick={() => { setEntryType('DEPOSIT'); setMsg({ type: '', text: '' }); }}
          >
            <input type="radio" checked={entryType === 'DEPOSIT'} readOnly />
            <span>Cash Deposit (To Bank)</span>
          </button>

          <button
            type="button"
            className={'cb-type-btn ' + (entryType === 'DUESHEET' ? 'active-duesheet' : '')}
            onClick={() => { setEntryType('DUESHEET'); setMsg({ type: '', text: '' }); }}
          >
            <input type="radio" checked={entryType === 'DUESHEET'} readOnly />
            <span>Due Sheet Entry</span>
          </button>
        </div>
      </div>

      {/* Feedback Alert: Red Error Banner */}
      {msg.text && msg.type === 'error' && (
        <div className="cb-alert-msg cb-alert-error">
          <AlertCircle size={18} />
          <span>{msg.text}</span>
        </div>
      )}

      {/* Persistent Green Success Banner - Stays visible continuously until next value/entry is saved */}
      {lastSavedSuccessText && (
        <div className="cb-alert-msg cb-alert-success">
          <CheckCircle size={18} />
          <span>{lastSavedSuccessText}</span>
        </div>
      )}

      {/* FORM BODY */}
      <form id="cb-active-form" onSubmit={handleSubmit} className="cb-modal-form">
        <div ref={formScrollRef} className="cb-form-scrollable">

          {/* Universal Common Auto Number Row (Across all 13 Ledgers & Modes) — System Generated & Read Only */}
          <div className="cb-form-row" style={{ backgroundColor: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px' }}>
            <div className="cb-number-badge" style={{ backgroundColor: '#475569', color: '#ffffff', fontWeight: '800' }}>#</div>
            <div className="cb-label-wrap">
              <div className="cb-field-label" style={{ color: '#0f172a', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                Auto Number / வரிசை எண்
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                Common sequential number across all 13 Ledgers
              </div>
              <div style={{ fontSize: '0.72rem', color: '#0369a1', fontWeight: '600', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Lock size={11} /> System Generated — Cannot be edited
              </div>
            </div>
            <div className="cb-control-wrap" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', width: '180px' }}>
                <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontWeight: '800', color: '#475569', fontSize: '1rem' }}>#</span>
                <input 
                  type="text" 
                  name="autoNo"
                  value={formData.autoNo || (editTransaction ? (editTransaction.autoNo || editTransaction.autoNumber) : 1)} 
                  readOnly
                  tabIndex={-1}
                  className="cb-text-input" 
                  style={{ 
                    paddingLeft: '28px', 
                    fontWeight: '800', 
                    fontSize: '1.1rem', 
                    color: '#0f172a', 
                    borderColor: '#cbd5e1', 
                    backgroundColor: '#f1f5f9',
                    cursor: 'not-allowed',
                    userSelect: 'none',
                    pointerEvents: 'none'
                  }}
                  placeholder="1"
                  title="System Generated Sequential Auto Number — Cannot be edited"
                />
              </div>
              <span style={{ fontSize: '0.78rem', color: '#334155', backgroundColor: '#e2e8f0', border: '1px solid #cbd5e1', padding: '5px 12px', borderRadius: '6px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Lock size={12} color="#475569" /> System Generated (Read Only)
              </span>
            </div>
          </div>

        {/* ========================================================= */}
        {/* MODE 1: CASH ENTRY FORM (5 QUESTIONS) */}
        {/* ========================================================= */}
        {entryType === 'CASH' && (
          <>
            {/* 1. Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Select once per session</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={dateInputRef}
                  name="date"
                  value={formData.date} 
                  onChange={handleChange} 
                  onKeyDown={handleDateKeyDown}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 2. Head */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Head / Account Head <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>First letter jump (e.g. U → UDPR, P → PA GEN)</div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  ref={headSelectRef}
                  name="head"
                  value={formData.head} 
                  onChange={handleChange}
                  onKeyDown={handleHeadKeyDown}
                  className="cb-select-input"
                  required
                >
                  {accountHeads.map((h, idx) => (
                    <option key={h.id || idx} value={h.ledgerName}>
                      {h.ledgerName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3. Amount */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Amount (₹) <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    ref={amountInputRef}
                    name="amount"
                    placeholder="0.00 (e.g. 3,44,56,456.56)" 
                    value={formData.amount} 
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
              </div>
            </div>

            {/* 4. Paid To / Received From */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Paid To / Received From</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Default: Received (In) | R / P to switch</div>
              </div>
              <div className="cb-control-wrap" style={{ display: 'flex', gap: '8px' }}>
                <select 
                  ref={paidToReceivedSelectRef}
                  name="cashFlowType"
                  value={formData.cashFlowType} 
                  onChange={handleChange}
                  onKeyDown={handleCashFlowTypeKeyDown}
                  className="cb-select-input"
                  style={{ width: '155px', flexShrink: 0, fontWeight: '700' }}
                >
                  <option value="Received">Received (In)</option>
                  <option value="Payment">Payment (Out)</option>
                </select>
                <input 
                  ref={paidToReceivedInputRef}
                  type="text" 
                  name="paidToReceivedFrom"
                  placeholder="Vendor name, Patient, Staff, Supplier (Optional)" 
                  value={formData.paidToReceivedFrom} 
                  onChange={handleChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      receiptsBookNoRef.current?.focus();
                      receiptsBookNoRef.current?.select?.();
                    }
                  }}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 5. Receipts Book No */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cash">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Receipts Book No <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Quick Numeric Entry (Numbers Only) — No Duplicates</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  inputMode="numeric"
                  pattern="[0-9]*"
                  ref={receiptsBookNoRef}
                  name="receiptsBookNo"
                  placeholder="e.g. 101, 102..." 
                  value={formData.receiptsBookNo || ''} 
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    setFormData(prev => ({ ...prev, receiptsBookNo: val, purposeParticulars: val }));
                    if (msg.type === 'error') {
                      setMsg({ type: '', text: '' });
                    }
                  }}
                  onKeyDown={handleReceiptsBookNoKeyDown}
                  required 
                  className="cb-text-input" 
                  style={{ 
                    fontWeight: '700', 
                    fontSize: '1.05rem', 
                    maxWidth: '280px',
                    ...(duplicateReceiptRecord ? { borderColor: '#dc2626', backgroundColor: '#fef2f2', color: '#991b1b' } : {})
                  }}
                />
                {duplicateReceiptRecord && (
                  <div style={{
                    marginTop: '6px',
                    color: '#b91c1c',
                    backgroundColor: '#fef2f2',
                    border: '1.5px solid #fca5a5',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <AlertCircle size={15} />
                    <span>
                      ⚠️ Duplicate Entry: Receipts Book No '{formData.receiptsBookNo}' already exists (Auto #{duplicateReceiptRecord.autoNo || duplicateReceiptRecord.autoNumber || '?'}). Duplicate repeat entry is not allowed!
                    </span>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ========================================================= */}
        {/* MODE 2: CHEQUE ENTRY FORM (11 QUESTIONS) */}
        {/* 1–5 COMPULSORY FIELDS: 1. Date, 2. Cheque No, 3. Head, 4. Cheque Date, 5. Amount */}
        {/* ========================================================= */}
        {entryType === 'CHEQUE' && (
          <>
            {/* 1. Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Select once per session (Preserved on save)</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={chequeDateInputRef}
                  name="date"
                  value={formData.date} 
                  onChange={handleChange} 
                  onKeyDown={handleChequeDateKeyDown}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 2. Cheque No */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Cheque Number <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Numeric digits only (e.g. 001245, 582104)</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  inputMode="numeric"
                  pattern="[0-9]*"
                  ref={chequeNoInputRef}
                  name="chequeNo"
                  placeholder="e.g. 001245 or 582104" 
                  value={formData.chequeNo || ''} 
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    setFormData(prev => ({ ...prev, chequeNo: val }));
                  }}
                  onKeyDown={handleChequeNoKeyDown}
                  required 
                  className="cb-text-input" 
                  style={{ fontWeight: '700', fontSize: '1.05rem' }}
                />
              </div>
            </div>

            {/* 3. Head */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Head / Account Head <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>First letter jump (e.g. U → UDPR, P → PA GEN)</div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  ref={chequeHeadSelectRef}
                  name="head"
                  value={formData.head || ''} 
                  onChange={handleChange}
                  onKeyDown={handleChequeHeadKeyDown}
                  className="cb-select-input"
                  required
                >
                  <option value="">-- Select Head --</option>
                  {accountHeads.map((h, idx) => (
                    <option key={h.id || idx} value={h.ledgerName}>
                      {h.ledgerName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4. Cheque Date / Bank Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Cheque Date / Bank Date <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Bank / Cheque issue date</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={chequeBankDateInputRef}
                  name="chequeDate"
                  value={formData.chequeDate || ''} 
                  onChange={handleChange} 
                  onKeyDown={handleChequeBankDateKeyDown}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 5. Amount */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Amount (₹) <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Decimal allowed (e.g. 34456.56, 3,44,56,456.56)</div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    ref={chequeAmountInputRef}
                    name="amount"
                    placeholder="0.00 (e.g. 3,44,56,456.56)" 
                    value={formData.amount} 
                    onKeyDown={handleChequeAmountKeyDown}
                    onChange={handleAmountChange}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
              </div>
            </div>

            {/* 6. Drawing Officer */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">6</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Drawing / Issuing Officer</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="drawingOfficer"
                  value={formData.drawingOfficer} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 7. Payee */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">7</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payee / Person</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="payee"
                  placeholder="e.g. ABC Traders / Hospital Supplies / Person Name" 
                  value={formData.payee} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 8. Account No / Treasury */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">8</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Account No. / Treasury</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="accountChequeDetails"
                  value={formData.accountChequeDetails} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 9. Bank Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">9</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Bank / Branch Details</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="bankDetails"
                  value={formData.bankDetails} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 10. Payment Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">10</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payment / Receipt Details</div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="paymentDetails"
                  value={formData.paymentDetails} 
                  onChange={handleChange}
                  className="cb-select-input"
                >
                  <option value="Payment (Out)">Payment (Out)</option>
                  <option value="Receipt (In)">Receipt (In)</option>
                </select>
              </div>
            </div>

            {/* 11. Purpose */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">11</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Purpose / Reason</div>
              </div>
              <div className="cb-control-wrap">
                <textarea 
                  rows={2}
                  name="chequePurpose"
                  placeholder="Enter purpose, invoice number, or particulars" 
                  value={formData.chequePurpose} 
                  onChange={handleChange}
                  className="cb-text-input cb-textarea-input" 
                />
              </div>
            </div>
          </>
        )}

        {/* ========================================================= */}
        {/* MODE 3: ONLINE TRANSACTION (11 QUESTIONS) */}
        {/* ========================================================= */}
        {entryType === 'ONLINE' && (
          <>
            {/* 1. Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={firstInputRef}
                  name="date"
                  value={formData.date} 
                  onChange={handleChange} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 2. Ref No / UTR No */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Ref No. / UTR No. <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="refUtrNo"
                  placeholder="e.g. UTR128392819 / TXN9823019" 
                  value={formData.refUtrNo} 
                  onChange={handleChange}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 3. Head */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Head / Account Head <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="head"
                  value={formData.head} 
                  onChange={handleChange}
                  className="cb-select-input"
                  required
                >
                  {accountHeads.map((h, idx) => (
                    <option key={h.id || idx} value={h.ledgerName}>
                      {h.ledgerName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4. Drawing Officer */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Drawing / Issuing Officer</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="onlineDrawingOfficer"
                  value={formData.onlineDrawingOfficer} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 5. Amount */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Amount (₹) <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    name="amount"
                    placeholder="0.00 (e.g. 3,44,56,456.56)" 
                    value={formData.amount} 
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
              </div>
            </div>

            {/* 6. Payee */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">6</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payee / Beneficiary</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="onlinePayee"
                  placeholder="Recipient or Vendor Name" 
                  value={formData.onlinePayee} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 7. Account No / Treasury */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">7</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Account No. / Treasury</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="onlineAccountTreasury"
                  value={formData.onlineAccountTreasury} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 8. Bank Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">8</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Bank Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  name="onlineBankDate"
                  value={formData.onlineBankDate} 
                  onChange={handleChange} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 9. Bank Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">9</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Bank Details</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="onlineBankDetails"
                  value={formData.onlineBankDetails} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 10. Payment Details */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">10</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payment Details</div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="onlinePaymentDetails"
                  value={formData.onlinePaymentDetails} 
                  onChange={handleChange}
                  className="cb-select-input"
                >
                  <option value="Online Transfer (NEFT/RTGS/IMPS)">Payment (Out) - NEFT / RTGS / IMPS</option>
                  <option value="Online Direct Debit">Payment (Out) - Direct Debit / PFMS</option>
                  <option value="Online Receipt (Credit)">Receipt (In) - Online Bank Credit</option>
                </select>
              </div>
            </div>

            {/* 11. Purpose */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-online">11</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Purpose / Reference</div>
              </div>
              <div className="cb-control-wrap">
                <textarea 
                  rows={2}
                  name="onlinePurpose"
                  placeholder="Purpose of online transfer / invoice reference" 
                  value={formData.onlinePurpose} 
                  onChange={handleChange}
                  className="cb-text-input cb-textarea-input" 
                />
              </div>
            </div>
          </>
        )}

        {/* ========================================================= */}
        {/* MODE 4: GENERAL BANK DEPOSIT (CONTRA ENTRY) */}
        {/* ========================================================= */}
        {entryType === 'DEPOSIT' && (
          <>
            {/* 1. Deposit Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-deposit">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Deposit Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={firstInputRef}
                  name="depositDate"
                  value={formData.depositDate} 
                  onChange={handleChange} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 2. Deposit Bank & Type (Auto fitted to Receipt, Payment not allowed) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-deposit">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Deposit To Bank <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <label 
                    style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '6px', 
                      fontWeight: '700', 
                      color: '#15803d', 
                      backgroundColor: '#dcfce7', 
                      padding: '5px 12px', 
                      borderRadius: '6px', 
                      border: '1.5px solid #86efac',
                      cursor: 'default'
                    }}
                    title="Auto fitted to Receipt for General Bank"
                  >
                    <input 
                      type="radio" 
                      name="depositFlowType" 
                      value="Receipt"
                      checked={true} 
                      readOnly
                      style={{ accentColor: '#16a34a', width: '15px', height: '15px' }}
                    />
                    <span style={{ fontSize: '0.9rem' }}>Receipt (₹)</span>
                    <span style={{ fontSize: '0.7rem', backgroundColor: '#15803d', color: '#ffffff', padding: '1px 5px', borderRadius: '4px', fontWeight: '800' }}>
                      Auto Fitted
                    </span>
                  </label>

                  <label 
                    style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '6px', 
                      fontWeight: '600', 
                      color: '#94a3b8', 
                      backgroundColor: '#f8fafc', 
                      padding: '5px 12px', 
                      borderRadius: '6px', 
                      border: '1px dashed #cbd5e1',
                      cursor: 'not-allowed',
                      textDecoration: 'line-through'
                    }}
                    title="Payment option is not allowed for Cash Deposit"
                  >
                    <input 
                      type="radio" 
                      name="depositFlowType" 
                      value="Payment"
                      disabled
                      style={{ width: '15px', height: '15px' }}
                    />
                    <span style={{ fontSize: '0.9rem' }}>Payment (₹)</span>
                    <span style={{ fontSize: '0.7rem', color: '#ef4444', textDecoration: 'none', marginLeft: '4px', fontWeight: '700' }}>
                      (Not Allowed)
                    </span>
                  </label>
                </div>

                <input 
                  type="text" 
                  name="depositBank"
                  value={formData.depositBank || 'General Bank (SBI A/C: 11074361834)'} 
                  onChange={handleChange}
                  className="cb-text-input" 
                  placeholder="General Bank (SBI A/C: 11074361834)"
                  required
                />
              </div>
            </div>

            {/* 3. Deposit Amount */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-deposit">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Deposit Amount (₹) <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    name="amount"
                    placeholder="0.00 (e.g. 3,44,56,456.56)" 
                    value={formData.amount} 
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '3px' }}>
                  Available Cash in Hand: ₹{Number(currentBalances.cashBalance).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* 4. Pay-in Slip / Challan No (NOT mandatory) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-deposit">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Pay-in Slip / Challan No.</div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="payInSlipNo"
                  placeholder="e.g. CHAL-829102 / Slip #4821 (Optional)" 
                  value={formData.payInSlipNo} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 5. Purpose */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-deposit">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Purpose / Particulars</div>
              </div>
              <div className="cb-control-wrap">
                <textarea 
                  rows={2}
                  name="depositPurpose"
                  value={formData.depositPurpose} 
                  onChange={handleChange}
                  className="cb-text-input cb-textarea-input" 
                />
              </div>
            </div>
          </>
        )}

        {/* ========================================================= */}
        {/* MODE 5: DUE SHEET ENTRY (1ST INPUT - 9 QUESTIONS) */}
        {/* ========================================================= */}
        {entryType === 'DUESHEET' && (
          <>
            {/* 1. Due Sheet No. (Primary Key) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Due Sheet No. <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  value={formData.dueSheetNo || nextDueSheetNo} 
                  readOnly
                  className="cb-text-input" 
                  style={{ background: '#f8fafc', fontWeight: 'bold', color: '#15803d' }}
                />
              </div>
            </div>

            {/* 2. Received / Payment */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Received / Payment <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="dueSheetReceivedPayment"
                  value={formData.dueSheetReceivedPayment} 
                  onChange={handleChange}
                  className="cb-select-input"
                  required
                >
                  <option value="Payment">Payment</option>
                  <option value="Received">Received</option>
                </select>
              </div>
            </div>

            {/* 3. Invoice Status */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Invoice Status <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="dueSheetInvoiceStatus"
                  value={formData.dueSheetInvoiceStatus} 
                  onChange={handleChange}
                  className="cb-select-input"
                  required
                >
                  <option value="Invoice received">Invoice received</option>
                  <option value="Pending">Pending</option>
                  <option value="changed invoice">changed invoice</option>
                </select>
              </div>
            </div>

            {/* 4. Date */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">4</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="date" 
                  ref={firstInputRef}
                  name="dueSheetEntryDate"
                  value={formData.dueSheetEntryDate} 
                  onChange={handleChange} 
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 5. Reference Type */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Reference Type / குறிப்பு வகை <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="dueSheetReferenceType"
                  value={formData.dueSheetReferenceType} 
                  onChange={handleChange}
                  className="cb-select-input"
                  required
                >
                  <option value="Cheque">Cheque (காசோலை)</option>
                  <option value="Cash">Cash (ரொக்கம்)</option>
                  <option value="Transfer">Bank Transfer (வங்கி பரிமாற்றம்)</option>
                  <option value="Online">Online / NEFT / UPI (ஆன்லைன்)</option>
                  <option value="Others">Others (மற்றவை)</option>
                </select>
              </div>
            </div>

            {/* 6. Reference Number */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">6</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">
                  {formData.dueSheetReferenceType === 'Cheque' ? 'Cheque No. / காசோலை எண்' : (formData.dueSheetReferenceType === 'Cash' ? 'Voucher / Receipt Ref' : 'Reference Number / UTR')}
                </div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="dueSheetReferenceNumber"
                  placeholder={formData.dueSheetReferenceType === 'Cheque' ? 'e.g. 456123' : (formData.dueSheetReferenceType === 'Cash' ? 'e.g. CASH-VOUCHER / -' : 'e.g. TRF789 / UTR')} 
                  value={formData.dueSheetReferenceNumber} 
                  onChange={handleChange}
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 7. Details / Reasons */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">7</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Details / Reasons <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <input 
                  type="text" 
                  name="dueSheetDetails"
                  placeholder="e.g. Printing machine / Computer purchase / General Supplies" 
                  value={formData.dueSheetDetails} 
                  onChange={handleChange}
                  required 
                  className="cb-text-input" 
                />
              </div>
            </div>

            {/* 8. Transfer Mode */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">8</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Transfer Mode / பரிமாற்ற முறை <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <select 
                  name="dueSheetTransferMode"
                  value={formData.dueSheetTransferMode} 
                  onChange={handleChange}
                  className="cb-select-input"
                  required
                >
                  <option value="BANK">Cheque / காசோலை (வங்கி - BANK)</option>
                  <option value="CASH">Cash / ரொக்கம் (CASH)</option>
                  <option value="ONLINE">Online / NEFT / RTGS / UPI (ஆன்லைன்)</option>
                </select>
              </div>
            </div>

            {/* 9. Payment (₹) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-duesheet">9</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Payment (₹) <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input 
                    type="text" 
                    inputMode="numeric"
                    name="amount"
                    placeholder="0.00 (e.g. 3,44,56,456.56)" 
                    value={formData.amount} 
                    onKeyDown={handleAmountKeyDown}
                    onChange={handleAmountChange}
                    required 
                    className="cb-text-input cb-currency-input" 
                  />
                  <span className="cb-rupee-symbol">₹</span>
                </div>
              </div>
            </div>
          </>
        )}
        </div>

        {/* FLOATING UP/DOWN CIRCULAR BUTTONS (CIRCLED IN RED BY USER) */}
        <div className="cb-floating-nav-container">
          <button
            type="button"
            onClick={scrollFormUp}
            className="cb-nav-circle-btn cb-nav-up"
            title="Scroll Up / மேலே செல்ல (↑)"
            aria-label="Scroll Up"
          >
            <ArrowUp size={24} strokeWidth={2.8} />
          </button>
          <button
            type="button"
            onClick={scrollFormDown}
            className="cb-nav-circle-btn cb-nav-down"
            title="Scroll Down to Questions 8-11 / கீழே செல்ல (↓)"
            aria-label="Scroll Down"
          >
            <ArrowDown size={24} strokeWidth={2.8} />
          </button>
        </div>

        {/* 4. FORM ACTIONS */}
        <div className="cb-action-row">
          <div className="cb-action-left-nav">
            <button
              type="button"
              onClick={scrollFormUp}
              className="cb-btn-nav-action"
              title="Scroll Up (மேலே செல்ல)"
            >
              <ArrowUp size={16} strokeWidth={2.5} />
              <span>Up</span>
            </button>
            <button
              type="button"
              onClick={scrollFormDown}
              className="cb-btn-nav-action cb-btn-nav-action-down"
              title="Scroll Down to Questions 8-11 (கீழே செல்ல)"
            >
              <ArrowDown size={16} strokeWidth={2.5} />
              <span>Down (8-11)</span>
            </button>
          </div>

          {entryType === 'CHEQUE' && (
            <div style={{
              fontSize: '0.78rem',
              color: '#1e40af',
              backgroundColor: '#eff6ff',
              border: '1.5px solid #93c5fd',
              borderRadius: '8px',
              padding: '6px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
              lineHeight: '1.3',
              flex: 1,
              maxWidth: '560px'
            }}>
              <span style={{ fontWeight: '800', color: '#1d4ed8' }}>
                💡 Entry Help: Enter Cheque Number → Head → Cheque Date → Amount → Save. Date remains unchanged for the next entry.
              </span>
              <span style={{ fontSize: '0.73rem', color: '#475569', fontWeight: '600' }}>
                Required Fields: Cheque Number, Head / Account Head, Cheque Date / Bank Date and Amount.
              </span>
            </div>
          )}

          <div className="cb-action-right-buttons">
            <button 
              type="submit" 
              disabled={loading} 
              className={'cb-btn-submit ' + 
                (entryType === 'CHEQUE' ? 'btn-save-cheque' : 
                 entryType === 'ONLINE' ? 'btn-save-online' : 
                 entryType === 'DEPOSIT' ? 'btn-save-deposit' : 
                 entryType === 'DUESHEET' ? 'btn-save-duesheet' : 'btn-save-cash')}
            >
              <Save size={18} />
              <span>
                {loading ? 'Posting...' : 
                  editTransaction ? 'Update Entry' :
                  (entryType === 'DUESHEET' ? 'Save 1st Input Entry (' + (formData.dueSheetNo || nextDueSheetNo) + ')' :
                   entryType === 'DEPOSIT' ? 'Save Deposit to Bank' :
                   entryType === 'ONLINE' ? 'Save Online Transaction' :
                   entryType === 'CHEQUE' ? 'Save Cheque Entry' : 'Save Cash Entry')}
              </span>
            </button>

            {editTransaction && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="cb-btn-delete"
                title="Delete this transaction entry"
              >
                <Trash2 size={16} />
                <span>Delete Entry</span>
              </button>
            )}

            {onClose && (
              <button 
                type="button" 
                onClick={onClose} 
                className="cb-btn-cancel"
              >
                <X size={18} />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>
      </form>
        </div>

        {/* RIGHT PANE: LIVE LEDGER REPORT */}
        <div className="cb-report-pane">
          <LiveLedgerReport 
            ledgerName={entryType === 'DEPOSIT' ? 'CASH DEPOSIT' : (entryType === 'DUESHEET' ? 'General Account' : (formData.head || defaultLedger || 'UDPR'))}
            ledgers={accountHeads}
            currentFormData={formData}
            isCurrentModeReceipt={isCurrentModeReceipt}
            editTransaction={editTransaction}
            transactions={transactions}
            entryType={entryType}
            currentBalances={currentBalances}
            onRefresh={() => fetchLiveBalancesFromSQL(formData.date)}
          />
        </div>
      </div>
    </div>
  );
}
