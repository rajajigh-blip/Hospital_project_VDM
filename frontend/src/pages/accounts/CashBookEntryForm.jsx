import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
  ChevronDown,
  Calculator,
  Lock
} from 'lucide-react';
import './CashBookEntryModal.css';
import LiveLedgerReport from './LiveLedgerReport';
import StrictDateInput from './StrictDateInput';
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

export const CR_LEDGER_MASTER_META = {
  1: { code: 'UD', ledger: 'UD', ledgerName: 'UDPR', ledgerCode: 1, oldName: '', mappedLedger: 'UDPR' },
  2: { code: 'PA', ledger: 'PA', ledgerName: 'PA GEN', ledgerCode: 2, oldName: '', mappedLedger: 'PA GEN' },
  3: { code: 'BB', ledger: 'BB', ledgerName: 'Blood Bank', ledgerCode: 3, oldName: '', mappedLedger: 'Blood Bank' },
  4: { code: 'TR', ledger: 'TR', ledgerName: 'Training Fee', ledgerCode: 4, oldName: '', mappedLedger: 'Training Fee' },
  5: { code: 'HO', ledger: 'HO', ledgerName: 'Hospital Service', ledgerCode: 5, oldName: '', mappedLedger: 'Hospital Service' },
  6: { code: 'XR', ledger: 'XR', ledgerName: 'X-Ray Films', ledgerCode: 6, oldName: 'Sale of X-Ray Films', mappedLedger: 'Sale of X-Ray Films + ECG' },
  7: { code: 'OT', ledger: 'OT', ledgerName: 'Other Receipts', ledgerCode: 7, oldName: '', mappedLedger: 'Other Receipts' },
  8: { code: 'SU', ledger: 'SU', ledgerName: 'Subsidiary', ledgerCode: 8, oldName: 'Subsidiary Cash Book', mappedLedger: 'Subsidiary Cash Book' },
  9: { code: 'HM', ledger: 'HM', ledgerName: 'HMF Bank', ledgerCode: 9, oldName: '', mappedLedger: 'HMF Bank' },
  10: { code: 'PC', ledger: 'PC', ledgerName: 'PCPNDT', ledgerCode: 10, oldName: '', mappedLedger: 'PCPNDT Act Bank' },
  11: { code: 'DN', ledger: 'DN', ledgerName: 'DNB', ledgerCode: 11, oldName: '', mappedLedger: 'DNB' },
  12: { code: 'PW', ledger: 'PW', ledgerName: 'PWS', ledgerCode: 12, oldName: '', mappedLedger: 'PWS' }
};

export const buildCrLedgerMasterOptions = (masterList = DEFAULT_ACCOUNT_HEADS) => {
  const source = Array.isArray(masterList) && masterList.length > 0 ? masterList : DEFAULT_ACCOUNT_HEADS;
  const byCode = new Map();

  source.forEach((item) => {
    if (!item) return;
    const rawNum = item.ledgerNumber
      ? parseInt(String(item.ledgerNumber).replace(/[^0-9]/g, ''), 10)
      : Number(item.id);
    const nameLower = String(item.ledgerName || '').trim().toLowerCase();

    let meta = (!isNaN(rawNum) && CR_LEDGER_MASTER_META[rawNum]) ? CR_LEDGER_MASTER_META[rawNum] : null;
    if (!meta) {
      meta = Object.values(CR_LEDGER_MASTER_META).find(m =>
        m.mappedLedger.toLowerCase() === nameLower ||
        m.ledgerName.toLowerCase() === nameLower ||
        (m.oldName && m.oldName.toLowerCase() === nameLower)
      ) || null;
    }

    if (meta && !byCode.has(meta.ledgerCode)) {
      byCode.set(meta.ledgerCode, {
        ...meta,
        masterId: item.id || meta.ledgerCode,
        label: `${meta.code} – ${meta.ledgerName}`
      });
    }
  });

  // Ensure all 12 Ledger Master records are present without duplicates
  Object.values(CR_LEDGER_MASTER_META).forEach((meta) => {
    if (!byCode.has(meta.ledgerCode)) {
      byCode.set(meta.ledgerCode, {
        ...meta,
        masterId: meta.ledgerCode,
        label: `${meta.code} – ${meta.ledgerName}`
      });
    }
  });

  return Array.from(byCode.values()).sort((a, b) => a.ledger.localeCompare(b.ledger));
};

export const CR_BOOK_HEAD_OPTIONS = buildCrLedgerMasterOptions(DEFAULT_ACCOUNT_HEADS);

export const resolveCrHeadOption = (rawVal, optionsList = CR_BOOK_HEAD_OPTIONS) => {
  const s = String(rawVal || '').trim();
  if (!s) return null;
  const upper = s.toUpperCase();
  const list = Array.isArray(optionsList) && optionsList.length > 0 ? optionsList : CR_BOOK_HEAD_OPTIONS;

  // 1. Direct match by code, label, ledgerName, oldName, mappedLedger, or numeric code
  const direct = list.find(opt =>
    opt.code.toUpperCase() === upper ||
    opt.label.toUpperCase() === upper ||
    opt.ledgerName.toUpperCase() === upper ||
    (opt.oldName && opt.oldName.toUpperCase() === upper) ||
    opt.mappedLedger.toUpperCase() === upper ||
    String(opt.ledgerCode) === upper ||
    `L${String(opt.ledgerCode).padStart(3, '0')}` === upper ||
    upper.startsWith(`${opt.code} –`) ||
    upper.startsWith(`${opt.code} -`) ||
    upper.startsWith(`${opt.code} `)
  );
  if (direct) return direct;

  // 2. Legacy alias support (HCS -> HO Hospital Service)
  if (upper === 'HCS' || upper.startsWith('HCS ') || upper.startsWith('HCS–') || upper.startsWith('HCS-') || upper.includes('STAFFAGE')) {
    return list.find(opt => opt.code === 'HO') || null;
  }

  // 3. Match inside transaction details string
  for (const opt of list) {
    if (
      upper.includes(`${opt.code} – ${opt.ledgerName.toUpperCase()}`) ||
      upper.includes(`${opt.code} - ${opt.ledgerName.toUpperCase()}`) ||
      (opt.oldName && upper.includes(opt.oldName.toUpperCase())) ||
      upper.includes(opt.mappedLedger.toUpperCase()) ||
      upper.includes(opt.ledgerName.toUpperCase())
    ) {
      return opt;
    }
  }

  if (upper.includes('BLOOD')) return list.find(opt => opt.code === 'BB') || null;
  if (upper.includes('X-RAY') || upper.includes('XRAY')) return list.find(opt => opt.code === 'XR') || null;
  if (upper.includes('HOSPITAL SERVICE')) return list.find(opt => opt.code === 'HO') || null;
  if (upper.includes('TRAINING')) return list.find(opt => opt.code === 'TR') || null;
  if (upper.includes('OTHER')) return list.find(opt => opt.code === 'OT') || null;
  if (upper.includes('SUBSIDIARY')) return list.find(opt => opt.code === 'SU') || null;
  if (upper.includes('PCPNDT')) return list.find(opt => opt.code === 'PC') || null;
  if (upper.includes('HMF')) return list.find(opt => opt.code === 'HM') || null;

  return null;
};

export const resolveEntryType = (tx) => {
  if (!tx) return 'CASH';
  const vNo = String(tx.voucherNo || '').toUpperCase().trim();
  const eType = String(tx.entryType || '').toUpperCase().trim();
  const tMode = String(tx.transactionMode || '').toUpperCase().trim();
  const pMode = String(tx.paymentMode || '').toUpperCase().trim();

  // 0. Explicit CR Book indicator
  if (
    eType === 'CRBOOK' ||
    vNo.startsWith('CR-') ||
    Boolean(tx.crBookNo) ||
    (tx.details && String(tx.details).toUpperCase().includes('CR#'))
  ) {
    return 'CRBOOK';
  }

  // 1. Explicit Cash indicator
  const isExplicitCash = eType === 'CASH' || vNo.startsWith('CSH-') || (tMode === 'CASH' && !tx.isContra && !tx.isDueSheet && eType !== 'DEPOSIT' && eType !== 'DUESHEET');

  // 2. Deposit indicator
  const isDep = Boolean(
    tx.isContra || 
    eType === 'DEPOSIT' ||
    vNo.startsWith('DEP-') ||
    (tx.details && (String(tx.details).toUpperCase().includes('CASH DEPOSIT') || String(tx.details).toLowerCase().includes('cash deposited')))
  );

  // 3. Due Sheet indicator
  const isDue = Boolean(
    tx.isDueSheet || 
    tx.dueSheetNo || 
    eType === 'DUESHEET' || 
    vNo.startsWith('DS-') || 
    String(tx.ledgerName || '').toLowerCase().includes('due sheet') ||
    (typeof tx.ledger === 'object' && String(tx.ledger?.ledgerName || '').toLowerCase().includes('due sheet'))
  );

  if (isExplicitCash && !isDep && !isDue) return 'CASH';
  if (isDep) return 'DEPOSIT';
  if (isDue) return 'DUESHEET';

  // 4. Online indicator
  const hasRef = Boolean(tx.refNo && tx.refNo !== '-' && tx.refNo !== 'null' && tx.refNo !== 'undefined');
  const hasUtr = Boolean(tx.utrNo && tx.utrNo !== '-' && tx.utrNo !== 'null' && tx.utrNo !== 'undefined');
  if (eType === 'ONLINE' || vNo.startsWith('ONL-') || pMode === 'ONLINE' || hasRef || hasUtr) return 'ONLINE';

  // 5. Cheque indicator (ensure chequeNo is valid and not '-')
  const hasChqNo = Boolean(tx.chequeNo && tx.chequeNo !== '-' && tx.chequeNo !== 'null' && tx.chequeNo !== 'undefined');
  if (eType === 'CHEQUE' || vNo.startsWith('CHQ-') || (hasChqNo && tMode === 'BANK')) return 'CHEQUE';

  if (tMode === 'BANK') return 'CHEQUE';

  return eType || 'CASH';
};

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
      return resolveEntryType(editTransaction);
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

  // Complete 12-item Ledger Master list for CR Book Head / Account Head 4-column table dropdown
  const crBookLedgerOptions = useMemo(() => buildCrLedgerMasterOptions(accountHeads), [accountHeads]);
  const [isCrHeadDropdownOpen, setIsCrHeadDropdownOpen] = useState(true);
  const crDropdownTableRef = useRef(null);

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

  // Last saved CR Book Number tracking (First entry is manual; subsequent entries auto-generate from lastSavedCrNo + 1)
  const [lastSavedCrNo, setLastSavedCrNo] = useState(() => {
    try {
      const saved = localStorage.getItem('ghvdm_last_saved_cr_book_no');
      if (saved && !isNaN(Number(saved)) && Number(saved) > 0) {
        return Number(saved);
      }
    } catch (e) {}
    return null;
  });

  const [formData, setFormData] = useState(() => {
    let initialCrNo = '';
    try {
      const saved = localStorage.getItem('ghvdm_last_saved_cr_book_no');
      if (saved && !isNaN(Number(saved)) && Number(saved) > 0) {
        initialCrNo = String(Number(saved) + 1);
      }
    } catch (e) {}

    return {
      // Common
      autoNo: '',
      date: getTodayISO(),
      head: defaultLedger && defaultLedger !== 'All' ? defaultLedger : (accountHeads[0]?.ledgerName || 'UDPR'),
      amount: '',
      
      // CR BOOK Entry Specific
      crBookNo: initialCrNo,
      remitterName: '',
      crHead: 'HCS – Hospital Staffage',
      crHeadCode: 'HO',
      crLedgerCode: 5,
      crLedgerName: 'Hospital Service',
      crOldName: '',
      crMappedLedger: 'Hospital Service',
      crSpecificType: '',
      crMode: 'CASH', // 'CASH' (default) or 'CHEQUE'
      crChequeNo: '',
      crChequeDate: getTodayISO(),
      crBankName: 'State Bank of India',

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
    };
  });

  // Clear ONLY the UI Form input values for next clean entry (Preserve Date across session)
  const resetFormInputs = (nextServerAutoNo, nextCrBookNoVal = null) => {
    setFormData(prev => ({
      ...prev,
      autoNo: nextServerAutoNo || (Number(prev.autoNo) ? Number(prev.autoNo) + 1 : ''),
      // Session Date remains strictly preserved until manually changed
      date: prev.date || getTodayISO(),
      // Head / Account Head: for CASH preserve, for CHEQUE reset to blank for new entry
      head: entryType === 'CHEQUE' ? '' : (prev.head || (defaultLedger && defaultLedger !== 'All' ? defaultLedger : (accountHeads[0]?.ledgerName || 'UDPR'))),
      amount: '',
      
      // CR BOOK Reset: generate next CR number automatically, reset Head, Specific Type, Amount, Remitter Name, and set Mode to CASH
      crBookNo: nextCrBookNoVal !== null ? String(nextCrBookNoVal) : (Number(prev.crBookNo) ? String(Number(prev.crBookNo) + 1) : ''),
      remitterName: '',
      crHead: 'HCS – Hospital Staffage',
      crHeadCode: 'HO',
      crLedgerCode: 5,
      crLedgerName: 'Hospital Service',
      crOldName: '',
      crMappedLedger: 'Hospital Service',
      crSpecificType: '',
      crMode: 'CASH',
      crChequeNo: '',
      crChequeDate: prev.date || getTodayISO(),
      crBankName: 'State Bank of India',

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
    if (entryType === 'CRBOOK') return true;
    if (entryType === 'CASH') return formData.cashFlowType === 'Received';
    if (entryType === 'CHEQUE' || entryType === 'ONLINE') return String(formData.paymentDetails || '').includes('Receipt');
    if (entryType === 'DUESHEET') return String(formData.dueSheetReceivedPayment || formData.dueSheetType || '').toLowerCase() === 'receipt';
    return false;
  }, [entryType, formData.cashFlowType, formData.paymentDetails, formData.dueSheetReceivedPayment, formData.dueSheetType]);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [lastSavedSuccessText, setLastSavedSuccessText] = useState('');
  const [sessionReceiptsBookNos, setSessionReceiptsBookNos] = useState(() => new Set());
  const [sessionCrBookNos, setSessionCrBookNos] = useState(() => new Set());

  // Pre-index all known CR Book Numbers to prevent duplicates and support simultaneous users safely
  const existingCrBookNosMap = useMemo(() => {
    const map = new Map();

    const indexCr = (t) => {
      if (!t) return;
      const directCr = String(t.crBookNo || '').trim();
      if (directCr) {
        const info = { autoNo: t.autoNo || t.autoNumber || '', id: t.id || t._id || '', voucherNo: t.voucherNo || '' };
        map.set(directCr, info);
        if (!isNaN(Number(directCr))) map.set(String(Number(directCr)), info);
      }
      if (t.voucherNo) {
        const m = String(t.voucherNo).match(/^CR-0*(\d+)$/i);
        if (m) {
          const nStr = String(Number(m[1]));
          const info = { autoNo: t.autoNo || t.autoNumber || '', id: t.id || t._id || '', voucherNo: t.voucherNo };
          map.set(nStr, info);
          map.set(m[1], info);
        }
      }
      const det = String(t.details || t.particulars || '');
      const dm = det.match(/CR#0*(\d+)/i);
      if (dm) {
        const nStr = String(Number(dm[1]));
        const info = { autoNo: t.autoNo || t.autoNumber || '', id: t.id || t._id || '', voucherNo: t.voucherNo || '' };
        map.set(nStr, info);
      }
    };

    (Array.isArray(transactions) ? transactions : []).forEach(indexCr);
    try {
      const localList = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
      if (Array.isArray(localList)) localList.forEach(indexCr);
    } catch (e) {}
    try {
      const liveState = JSON.parse(localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY) || '{}');
      if (Array.isArray(liveState?.entries)) liveState.entries.forEach(indexCr);
    } catch (e) {}

    return map;
  }, [transactions]);

  const findDuplicateCrBookNo = useCallback((crNoVal, excludeId) => {
    if (!crNoVal) return null;
    const clean = String(crNoVal).trim();
    if (!clean) return null;
    const numStr = !isNaN(Number(clean)) ? String(Number(clean)) : clean;
    const match = existingCrBookNosMap.get(clean) || existingCrBookNosMap.get(numStr);
    if (match) {
      if (excludeId && String(match.id) === String(excludeId)) return null;
      return match;
    }
    if (sessionCrBookNos.has(clean) || sessionCrBookNos.has(numStr)) {
      return { autoNo: 'Current Session', id: 'Session' };
    }
    return null;
  }, [existingCrBookNosMap, sessionCrBookNos]);

  const duplicateCrRecord = useMemo(() => {
    if (entryType !== 'CRBOOK') return null;
    return findDuplicateCrBookNo(formData.crBookNo, editTransaction?.id || editTransaction?._id);
  }, [entryType, formData.crBookNo, findDuplicateCrBookNo, editTransaction]);

  // Compute Next Sequential CR Book Number based on last saved CR Book Number
  const nextAutoCrBookNo = useMemo(() => {
    const currentTyped = Number(formData.crBookNo);
    if (!isNaN(currentTyped) && currentTyped > 0) {
      return currentTyped + 1;
    }
    if (lastSavedCrNo && !isNaN(Number(lastSavedCrNo))) {
      return Number(lastSavedCrNo) + 1;
    }
    return 102;
  }, [formData.crBookNo, lastSavedCrNo]);

  // Pre-index all known Receipts Book Numbers into an in-memory Map (runs ONCE or when transactions prop changes, NEVER on keystrokes)
  const existingReceiptsBookNosMap = useMemo(() => {
    const map = new Map();

    const indexItem = (t) => {
      if (!t) return;
      const bNo = String(t.receiptsBookNo || t.receiptNo || '').trim();
      if (bNo) {
        const itemInfo = { autoNo: t.autoNo || t.autoNumber || '', id: t.id || t._id || '' };
        map.set(bNo, itemInfo);
        const num = Number(bNo);
        if (!isNaN(num)) {
          map.set(String(num), itemInfo);
        }
      }
      if (t.voucherNo) {
        const vMatch = String(t.voucherNo).match(/CSH-0*(\d+)/i);
        if (vMatch) {
          const numStr = String(Number(vMatch[1]));
          map.set(numStr, { autoNo: t.autoNo || t.autoNumber || '', id: t.id || t._id || '' });
        }
      }
      const detailsStr = String(t.particulars || t.details || t.purposeParticulars || '');
      const dMatch = detailsStr.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i);
      if (dMatch) {
        const numStr = String(Number(dMatch[1]));
        map.set(numStr, { autoNo: t.autoNo || t.autoNumber || '', id: t.id || t._id || '' });
      }
    };

    (Array.isArray(transactions) ? transactions : []).forEach(indexItem);

    try {
      const localList = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
      if (Array.isArray(localList)) localList.forEach(indexItem);
    } catch (e) {}

    try {
      const liveState = JSON.parse(localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY) || '{}');
      if (Array.isArray(liveState?.entries)) liveState.entries.forEach(indexItem);
    } catch (e) {}

    return map;
  }, [transactions]);

  // Lightning-fast O(1) duplicate checker (0ms, no JSON parse or disk access)
  const findDuplicateReceiptsBookNo = (bookNo, excludeId, excludeVoucher) => {
    if (!bookNo) return null;
    const cleanNo = String(bookNo).trim();
    if (!cleanNo) return null;

    const numClean = String(Number(cleanNo));
    const match = existingReceiptsBookNosMap.get(cleanNo) || (numClean !== 'NaN' ? existingReceiptsBookNosMap.get(numClean) : null);
    if (match) {
      if (excludeId && String(match.id) === String(excludeId)) return null;
      return match;
    }
    if (sessionReceiptsBookNos.has(cleanNo) || (numClean !== 'NaN' && sessionReceiptsBookNos.has(numClean))) {
      return { autoNo: 'Recent', id: 'Session' };
    }
    return null;
  };

  // Debounced duplicate warning: input updates instantaneously on keystroke, check runs after typing pauses
  const [debouncedDuplicateRecord, setDebouncedDuplicateRecord] = useState(null);
  const duplicateReceiptRecord = debouncedDuplicateRecord;

  useEffect(() => {
    if (entryType !== 'CASH') {
      setDebouncedDuplicateRecord(null);
      return;
    }
    const val = String(formData.receiptsBookNo || '').trim();
    if (!val) {
      setDebouncedDuplicateRecord(null);
      return;
    }

    const timer = setTimeout(() => {
      const dup = findDuplicateReceiptsBookNo(val, editTransaction?.id || editTransaction?._id, editTransaction?.voucherNo);
      setDebouncedDuplicateRecord(dup);
    }, 250);

    return () => clearTimeout(timer);
  }, [formData.receiptsBookNo, entryType, existingReceiptsBookNosMap, sessionReceiptsBookNos, editTransaction]);

  // Debounce formData sent to heavy LiveLedgerReport so typing is 100% lag-free
  const [debouncedFormDataForReport, setDebouncedFormDataForReport] = useState(formData);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFormDataForReport(formData);
    }, 250);
    return () => clearTimeout(timer);
  }, [formData]);

  const handleLiveReportRefresh = useCallback(() => {
    fetchLiveBalancesFromSQL(formData.date);
  }, [formData.date]);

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

  // CR BOOK Mode Navigation Refs (CR Number -> Date -> Remitter Name -> Head -> Specific Type -> Amount -> Save)
  const crNoInputRef = useRef(null);
  const crDateInputRef = useRef(null);
  const crRemitterInputRef = useRef(null);
  const crHeadSelectRef = useRef(null);
  const crSpecificTypeInputRef = useRef(null);
  const crAmountInputRef = useRef(null);
  const crSaveBtnRef = useRef(null);
  const crCsvFileInputRef = useRef(null);

  // Excel Bulk Upload (CSV) state for CR BOOK
  const [crCsvFileName, setCrCsvFileName] = useState('');
  const [crCsvValidRows, setCrCsvValidRows] = useState([]);
  const [crCsvInvalidRows, setCrCsvInvalidRows] = useState([]);
  const [showCrCsvPreview, setShowCrCsvPreview] = useState(false);
  const [crCsvImportResult, setCrCsvImportResult] = useState(null);
  const [crCsvImporting, setCrCsvImporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (entryType === 'CRBOOK' && !editTransaction) {
        if (!formData.crBookNo) {
          crNoInputRef.current?.focus();
        } else {
          crRemitterInputRef.current?.focus();
        }
      } else if (entryType === 'CHEQUE' && !editTransaction) {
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
      const resolvedMode = resolveEntryType(editTransaction);
      const isDep = resolvedMode === 'DEPOSIT';
      const isDue = resolvedMode === 'DUESHEET';
      const isOnline = resolvedMode === 'ONLINE';
      const isChq = resolvedMode === 'CHEQUE';
      
      setEntryType(resolvedMode);
      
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
      
      // Clean background auto text from particulars so field 4 only has what user explicitly typed
      let cleanPaidTo = (particularsVal || '').trim();
      const isAutoReceipt = /^RECEIVED\s*-\s*Receipt(?:s)?\s*Book\s*No:?\s*\d+$/i.test(cleanPaidTo) || /^Receipt(?:s)?\s*Book\s*No:?\s*\d+$/i.test(cleanPaidTo);
      const isAutoHead = ledgerNameResolved && (
        cleanPaidTo.toLowerCase() === `received - ${ledgerNameResolved.trim().toLowerCase()}` ||
        cleanPaidTo.toLowerCase() === ledgerNameResolved.trim().toLowerCase()
      );
      if (isAutoReceipt || isAutoHead) {
        cleanPaidTo = '';
      } else {
        const customMatch = cleanPaidTo.match(/(?:RECEIVED\s*-\s*)?Receipt(?:s)?\s*Book\s*No:?\s*\d+\s*[-–:]\s*(.+)/i);
        if (customMatch && customMatch[1]) {
          cleanPaidTo = customMatch[1].trim();
        }
      }

      const extractedCrNo =
        editTransaction.crBookNo ||
        String(editTransaction.voucherNo || '').match(/^CR-0*(\d+)$/i)?.[1] ||
        particularsVal.match(/CR#0*(\d+)/i)?.[1] ||
        '';
      const extractedRemitter =
        editTransaction.remitterName ??
        particularsVal.match(/Remitter:\s*([^|]+)$/i)?.[1]?.trim() ??
        '';
      const matchedCrHeadOpt =
        resolveCrHeadOption(editTransaction.crHead || editTransaction.crHeadCode || editTransaction.crLedgerCode || particularsVal, crBookLedgerOptions) ||
        crBookLedgerOptions.find(o => o.code === 'HO') ||
        CR_BOOK_HEAD_OPTIONS[0];

      setFormData(prev => ({
        ...prev,
        autoNo: editTransaction.autoNo || editTransaction.autoNumber || editTransaction.id || prev.autoNo,
        date: formattedDate,
        head: ledgerNameResolved,
        amount: amountVal,

        crBookNo: extractedCrNo || prev.crBookNo,
        remitterName: extractedRemitter || '',
        crHead: matchedCrHeadOpt.label,
        crHeadCode: matchedCrHeadOpt.code,
        crLedgerCode: matchedCrHeadOpt.ledgerCode,
        crLedgerName: matchedCrHeadOpt.ledgerName,
        crOldName: matchedCrHeadOpt.oldName || '',
        crMappedLedger: matchedCrHeadOpt.mappedLedger,
        crSpecificType: editTransaction.crSpecificType || '',
        crMode: (editTransaction.transactionMode === 'BANK' || (chequeNoVal && chequeNoVal !== '-')) ? 'CHEQUE' : 'CASH',
        crChequeNo: chequeNoVal && chequeNoVal !== '-' ? chequeNoVal : '',
        crChequeDate: editTransaction.chequeDate ? String(editTransaction.chequeDate).slice(0, 10) : formattedDate,
        crBankName: editTransaction.bankDetails || 'State Bank of India',
        
        paidToReceivedFrom: cleanPaidTo,
        receiptsBookNo: editTransaction.receiptsBookNo || editTransaction.receiptNo || (particularsVal.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i)?.[1] || purposeVal.match(/Receipt(?:s)?\s*Book\s*No:?\s*(\d+)/i)?.[1] || (String(editTransaction.voucherNo || '').match(/^CSH-(\d+)/i)?.[1] || '')),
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
    }
  };

  // =========================================================
  // Keyboard Navigation for CR BOOK Mode:
  // CR Number -> Date -> Remitter Name (Optional) -> Head -> Specific Type (if Others) -> Amount -> Focus Save Button
  // =========================================================
  const handleCrBookNoKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      crDateInputRef.current?.focus();
    }
  };

  const handleCrDateKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      crRemitterInputRef.current?.focus();
    }
  };

  const handleCrRemitterKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      crHeadSelectRef.current?.focus();
    }
  };

  const handleCrHeadKeyDown = (e) => {
    const selectedOpt = resolveCrHeadOption(formData.crHead, crBookLedgerOptions);
    if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedOpt?.code === 'OT') {
        crSpecificTypeInputRef.current?.focus();
      } else {
        crAmountInputRef.current?.focus();
        crAmountInputRef.current?.select?.();
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setIsCrHeadDropdownOpen(true);
      const currentIdx = crBookLedgerOptions.findIndex(opt => opt.code === selectedOpt?.code);
      let nextIdx = 0;
      if (e.key === 'ArrowDown') {
        nextIdx = currentIdx < crBookLedgerOptions.length - 1 ? currentIdx + 1 : 0;
      } else {
        nextIdx = currentIdx > 0 ? currentIdx - 1 : crBookLedgerOptions.length - 1;
      }
      const nextOpt = crBookLedgerOptions[nextIdx];
      if (nextOpt) {
        setFormData(prev => ({
          ...prev,
          crHead: nextOpt.label,
          crHeadCode: nextOpt.code,
          crLedgerCode: nextOpt.ledgerCode,
          crLedgerName: nextOpt.ledgerName,
          crOldName: nextOpt.oldName || '',
          crMappedLedger: nextOpt.mappedLedger,
          crSpecificType: nextOpt.code === 'OT' ? prev.crSpecificType : ''
        }));
      }
      return;
    }
    if (e.key.length === 1 && /[a-zA-Z0-9]/.test(e.key)) {
      const char = e.key.toUpperCase();
      const matches = crBookLedgerOptions.filter(opt =>
        opt.code.toUpperCase().startsWith(char) ||
        opt.ledgerName.toUpperCase().startsWith(char) ||
        String(opt.ledgerCode) === char
      );
      if (matches.length > 0) {
        e.preventDefault();
        const currMatchIdx = matches.findIndex(opt => opt.code === selectedOpt?.code);
        const match = (currMatchIdx !== -1 && currMatchIdx + 1 < matches.length)
          ? matches[currMatchIdx + 1]
          : matches[0];
        setFormData(prev => ({
          ...prev,
          crHead: match.label,
          crHeadCode: match.code,
          crLedgerCode: match.ledgerCode,
          crLedgerName: match.ledgerName,
          crOldName: match.oldName || '',
          crMappedLedger: match.mappedLedger,
          crSpecificType: match.code === 'OT' ? prev.crSpecificType : ''
        }));
      }
    }
  };

  const handleCrSpecificTypeKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      crAmountInputRef.current?.focus();
      crAmountInputRef.current?.select?.();
    }
  };

  // Requirement 6 & 8: Pressing ENTER in Amount focuses the Save CR Book Entry button
  const handleCrAmountKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (crSaveBtnRef.current) {
        crSaveBtnRef.current.focus();
      } else {
        handleSubmit(e);
      }
    }
  };

  // Requirement 9: Cancel must clear unsaved data after confirmation
  const handleCancelClick = () => {
    if (entryType === 'CRBOOK') {
      const hasUnsaved = Boolean(
        String(formData.remitterName || '').trim() ||
        String(formData.amount || '').trim() ||
        String(formData.crSpecificType || '').trim() ||
        String(formData.crChequeNo || '').trim()
      );
      if (hasUnsaved) {
        if (!window.confirm('Are you sure you want to clear unsaved CR Book entry details?')) {
          return;
        }
        setFormData(prev => ({
          ...prev,
          crBookNo: lastSavedCrNo ? String(Number(lastSavedCrNo) + 1) : prev.crBookNo,
          remitterName: '',
          crHead: 'HCS – Hospital Staffage',
          crHeadCode: 'HO',
          crLedgerCode: 5,
          crLedgerName: 'Hospital Service',
          crOldName: '',
          crMappedLedger: 'Hospital Service',
          crSpecificType: '',
          amount: '',
          crMode: 'CASH',
          crChequeNo: '',
          crChequeDate: prev.date || getTodayISO(),
          crBankName: 'State Bank of India'
        }));
        setMsg({ type: '', text: '' });
        return;
      }
    }
    if (onClose) onClose();
  };

  // =========================================================
  // Requirement 10: Excel Bulk Upload (CSV) for CR BOOK
  // =========================================================
  const handleDownloadCrCsvTemplate = () => {
    const startNo = lastSavedCrNo ? Number(lastSavedCrNo) + 1 : (Number(formData.crBookNo) || 101);
    const todayParts = (formData.date || getTodayISO()).split('-');
    const ddMmYyyy = todayParts.length === 3 ? `${todayParts[2]}/${todayParts[1]}/${todayParts[0]}` : '02/11/2026';
    const csvLines = [
      'CR Number,Date,Remitter Name,Head,Specific Type,Amount,Mode',
      `${startNo},${ddMmYyyy},S. Muthukumar,HCS,,5000.00,CASH`,
      `${startNo + 1},${ddMmYyyy},,BB,,1500.00,CASH`,
      `${startNo + 2},${ddMmYyyy},R. Karthik,OT,Miscellaneous Receipt,750.50,CASH`
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CR_Book_Bulk_Upload_Template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const parseCsvLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const normalizeCsvDateToISO = (rawDate) => {
    const s = String(rawDate || '').trim();
    if (!s) return null;
    const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      const yyyy = dmy[3];
      const dNum = Number(dd), mNum = Number(mm), yNum = Number(yyyy);
      if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31 && yNum >= 1900 && yNum <= 2100) {
        return `${yyyy}-${mm}-${dd}`;
      }
      return null;
    }
    const ymd = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (ymd) {
      return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    }
    return null;
  };

  const handleCrCsvFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCrCsvFileName(file.name);
    setCrCsvImportResult(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = String(evt.target?.result || '').replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        setCrCsvValidRows([]);
        setCrCsvInvalidRows([{ rowNo: 1, rawCrNo: '-', error: 'CSV file is empty or contains only headers.' }]);
        setShowCrCsvPreview(true);
        return;
      }

      const valid = [];
      const invalid = [];
      const seenCrNosInFile = new Set();

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (cols.every(c => !c)) continue;

        const [rawCrNo = '', rawDate = '', rawRemitter = '', rawHead = '', rawSpec = '', rawAmt = '', rawMode = 'CASH'] = cols;
        const errors = [];

        const cleanCrNo = String(rawCrNo).replace(/[^0-9]/g, '');
        if (!cleanCrNo || Number(cleanCrNo) <= 0) {
          errors.push('Invalid CR Number');
        } else {
          const normCr = String(Number(cleanCrNo));
          if (seenCrNosInFile.has(normCr)) {
            errors.push(`Duplicate CR Number #${normCr} in CSV`);
          } else if (findDuplicateCrBookNo(normCr, null)) {
            errors.push(`CR Number #${normCr} already exists in Ledger`);
          }
          seenCrNosInFile.add(normCr);
        }

        const isoDate = normalizeCsvDateToISO(rawDate);
        if (!isoDate) {
          errors.push('Invalid Date (Use DD/MM/YYYY)');
        }

        const headOpt = resolveCrHeadOption(rawHead, crBookLedgerOptions);
        if (!headOpt) {
          errors.push('Invalid Head (Use BB, DN, HM, HO, OT, PA, PC, PW, SU, TR, UD, or XR)');
        }

        const cleanSpec = String(rawSpec || '').trim();
        if (headOpt?.code === 'OT' && !cleanSpec) {
          errors.push('Specific Type is mandatory when Head is OT (Others)');
        }

        const cleanAmtStr = String(rawAmt || '').replace(/[^0-9.]/g, '');
        const numAmt = Math.round(parseFloat(cleanAmtStr) * 100) / 100;
        if (isNaN(numAmt) || numAmt <= 0) {
          errors.push('Invalid Amount (Must be > 0)');
        }

        const cleanMode = String(rawMode || 'CASH').trim().toUpperCase();
        const modeVal = cleanMode === 'CHEQUE' ? 'CHEQUE' : (cleanMode === 'CASH' || !cleanMode ? 'CASH' : null);
        if (!modeVal) {
          errors.push('Invalid Mode (Only CASH or CHEQUE allowed)');
        }

        const rowObj = {
          rowNo: i + 1,
          crBookNo: cleanCrNo ? String(Number(cleanCrNo)) : rawCrNo,
          dateISO: isoDate || getTodayISO(),
          displayDate: rawDate || '-',
          remitterName: String(rawRemitter || '').trim(),
          headOpt: headOpt,
          headLabel: headOpt ? headOpt.label : rawHead,
          specificType: headOpt?.code === 'OT' ? cleanSpec : '',
          amount: isNaN(numAmt) ? 0 : numAmt,
          mode: modeVal || 'CASH'
        };

        if (errors.length > 0) {
          invalid.push({ ...rowObj, error: errors.join('; ') });
        } else {
          valid.push(rowObj);
        }
      }

      setCrCsvValidRows(valid);
      setCrCsvInvalidRows(invalid);
      setShowCrCsvPreview(true);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmCrBulkImport = async () => {
    if (crCsvValidRows.length === 0 || crCsvImporting) return;
    setCrCsvImporting(true);

    const token = localStorage.getItem('token') || localStorage.getItem('accountsToken');
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': 'Bearer ' + token } : {})
    };

    let baseAutoNo = calculateNextAutoNo();
    let successCount = 0;
    let failCount = crCsvInvalidRows.length;
    const importedRecords = [];
    let maxImportedCrNo = lastSavedCrNo ? Number(lastSavedCrNo) : 0;

    for (const row of crCsvValidRows) {
      if (findDuplicateCrBookNo(row.crBookNo, null)) {
        failCount++;
        continue;
      }

      const currentAutoNo = baseAutoNo++;
      const voucherNo = 'CR-' + String(row.crBookNo).padStart(4, '0');
      const specPart = row.headOpt?.code === 'OT' && row.specificType ? ` (${row.specificType})` : '';
      const remitterPart = row.remitterName ? ` | ${row.remitterName}` : '';
      const descriptionText = `RECEIVED - CR#${row.crBookNo}${remitterPart} | ${row.headOpt.label}${specPart}`;
      const udprLedger = accountHeads.find(h => h.ledgerName === 'UDPR') || { id: 1, ledgerName: 'UDPR' };

      const apiPayload = {
        autoNo: currentAutoNo,
        ledger: { id: udprLedger.id || 1, ledgerName: 'UDPR' },
        transactionDate: row.dateISO,
        voucherNo,
        details: descriptionText,
        chequeNo: '-',
        chequeDate: row.dateISO,
        receiptAmount: row.amount,
        expenditureAmount: 0,
        transactionMode: row.mode === 'CHEQUE' ? 'BANK' : 'CASH',
        bankAccountNo: '11074361834',
        createdBy: 'Admin'
      };

      let savedFromApi = null;
      try {
        const res = await fetch(`${API_BASE_URL}/api/accounts/transactions`, {
          method: 'POST',
          headers,
          body: JSON.stringify(apiPayload)
        });
        if (res.ok) {
          savedFromApi = await res.json();
        }
      } catch (e) {
        console.warn('Bulk CR row API sync notice:', e);
      }

      const finalId = savedFromApi?.id || (`CR-${Date.now()}-${row.crBookNo}`);
      const txRecord = {
        ...apiPayload,
        ...(savedFromApi || {}),
        id: finalId,
        _id: finalId,
        autoNo: currentAutoNo,
        autoNumber: currentAutoNo,
        voucherNo,
        ledger: { id: udprLedger.id || 1, ledgerName: 'UDPR' },
        ledgerName: 'UDPR',
        head: 'UDPR',
        crBookNo: String(row.crBookNo),
        remitterName: row.remitterName || null,
        crHead: row.headOpt.label,
        crHeadCode: row.headOpt.code,
        crLedgerCode: row.headOpt.ledgerCode,
        crLedgerName: row.headOpt.ledgerName,
        crOldName: row.headOpt.oldName || '',
        crMappedLedger: row.headOpt.mappedLedger,
        crSpecificType: row.specificType || '',
        crMode: row.mode,
        particulars: descriptionText,
        details: descriptionText,
        amount: row.amount,
        receiptAmount: row.amount,
        expenditureAmount: 0,
        type: 'RECEIPT',
        cashFlowType: 'Received',
        paymentDetails: 'Receipt (In)',
        entryType: 'CRBOOK',
        user: 'Admin',
        _updated: true,
        timestamp: new Date().toISOString()
      };

      importedRecords.push(txRecord);
      successCount++;
      if (Number(row.crBookNo) > maxImportedCrNo) {
        maxImportedCrNo = Number(row.crBookNo);
      }
    }

    if (importedRecords.length > 0) {
      localStorage.setItem('ghvdm_highest_auto_no', String(baseAutoNo - 1));
      try {
        const rawLocal = localStorage.getItem('ghvdm_cash_flow_transactions');
        let localList = rawLocal ? JSON.parse(rawLocal) : [];
        if (!Array.isArray(localList)) localList = [];
        localList = [...importedRecords.slice().reverse(), ...localList];
        localStorage.setItem('ghvdm_cash_flow_transactions', JSON.stringify(localList));
      } catch (e) {}

      try {
        const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
        let liveState = stored ? JSON.parse(stored) : { cashBalance: 0, bankBalance: 0, totalReceipt: 0, totalExpenditure: 0, genAccountBankBalance: 0, entries: [] };
        for (const rec of importedRecords) {
          if (rec.transactionMode === 'CASH') {
            liveState.cashBalance = (Number(liveState.cashBalance) || 0) + rec.amount;
          } else {
            liveState.bankBalance = (Number(liveState.bankBalance) || 0) + rec.amount;
            liveState.genAccountBankBalance = (Number(liveState.genAccountBankBalance) || 0) + rec.amount;
          }
          liveState.totalReceipt = (Number(liveState.totalReceipt) || 0) + rec.amount;
        }
        liveState.entries = [...importedRecords.slice().reverse(), ...(liveState.entries || [])];
        localStorage.setItem(GHVDM_CASH_FLOW_STORAGE_KEY, JSON.stringify(liveState));
      } catch (e) {}

      if (maxImportedCrNo > 0) {
        setLastSavedCrNo(String(maxImportedCrNo));
        localStorage.setItem('ghvdm_last_saved_cr_book_no', String(maxImportedCrNo));
        setFormData(prev => ({
          ...prev,
          autoNo: baseAutoNo,
          crBookNo: String(maxImportedCrNo + 1)
        }));
      }

      setSessionCrBookNos(prev => new Set([...prev, ...importedRecords.map(r => String(r.crBookNo))]));

      const lastRecord = importedRecords[importedRecords.length - 1];
      window.dispatchEvent(new CustomEvent('ghvdm-transactions-updated', { detail: { savedTx: lastRecord } }));
      window.dispatchEvent(new CustomEvent('ghvdm-cashflow-updated', { detail: { savedTx: lastRecord } }));
      window.dispatchEvent(new CustomEvent('ghvdm_ledger_updated', { detail: { savedTx: lastRecord } }));
      window.dispatchEvent(new Event('storage'));
      if (onSuccess) {
        onSuccess(formData.date, lastRecord, { stayOpen: true });
      }
    }

    setCrCsvImportResult({
      total: crCsvValidRows.length + crCsvInvalidRows.length,
      successful: successCount,
      failed: failCount
    });
    setLastSavedSuccessText(`✅ Bulk Import Completed: Total ${crCsvValidRows.length + crCsvInvalidRows.length} | Successful: ${successCount} | Failed: ${failCount}`);
    setCrCsvValidRows([]);
    setCrCsvImporting(false);
  };

  // Amount Handling: Enter key moves directly to 4. Paid To / Received From in Cash mode or submits in Cheque mode
  const handleAmountKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (entryType === 'CASH') {
        paidToReceivedSelectRef.current?.focus();
      } else if (entryType === 'CHEQUE') {
        handleSubmit(e);
      }
    }
  };

  const handleAmountChange = (e) => {
    const raw = e.target.value;
    // Keep digits and at most one decimal point with up to 2 decimal places (e.g. 34456.56, 1000)
    let cleaned = raw.replace(/[^0-9.]/g, '');
    const dotIdx = cleaned.indexOf('.');
    if (dotIdx !== -1) {
      cleaned = cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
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

    // Receipts Book No validation for CASH mode (5. Receipts Book No) — Duplicate allowed, warning notice showed
    let duplicateNotice = '';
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
        duplicateNotice = ` | ⚠️ Notice: Duplicate Book No #${recBookNo} (Previous Auto #${dupAuto})`;
      }
    }

    // Validation for CRBOOK mode (1. CR Book Number, 2. Date, 3. Remitter Name [Optional], 4. Head, 5. Amount, 6. Mode)
    const resolvedCrHeadOpt = resolveCrHeadOption(formData.crHead, crBookLedgerOptions);
    if (entryType === 'CRBOOK') {
      const cleanCrNo = String(formData.crBookNo || '').trim();
      if (!cleanCrNo || isNaN(Number(cleanCrNo)) || Number(cleanCrNo) <= 0) {
        setMsg({ type: 'error', text: '1. CR Book Number is compulsory. Please enter a valid CR Book Number (e.g. 101, 200).' });
        crNoInputRef.current?.focus();
        return;
      }
      const dupCr = findDuplicateCrBookNo(cleanCrNo, currentEditId);
      if (dupCr) {
        setMsg({ type: 'error', text: `Duplicate CR Book Number #${cleanCrNo} is not allowed. It already exists in Ledger (Auto #${dupCr.autoNo || dupCr.voucherNo || 'Existing'}).` });
        crNoInputRef.current?.focus();
        return;
      }
      if (!formData.date) {
        setMsg({ type: 'error', text: '2. Date is compulsory. Please select Date using the calendar.' });
        crDateInputRef.current?.focus();
        return;
      }
      if (!resolvedCrHeadOpt) {
        setMsg({ type: 'error', text: '4. Head / Account Head is compulsory. Please select a valid Ledger from the Head dropdown.' });
        crHeadSelectRef.current?.focus();
        return;
      }
      if (resolvedCrHeadOpt.code === 'OT' && !String(formData.crSpecificType || '').trim()) {
        setMsg({ type: 'error', text: 'Specific Type is compulsory when Head is "OT – Other Receipts". Please enter Specific Type.' });
        crSpecificTypeInputRef.current?.focus();
        return;
      }
      if (formData.crMode === 'CHEQUE') {
        if (!String(formData.crChequeNo || '').trim()) {
          setMsg({ type: 'error', text: 'Cheque Number is compulsory when Mode is CHEQUE.' });
          return;
        }
        if (!String(formData.crChequeDate || '').trim()) {
          setMsg({ type: 'error', text: 'Cheque Date is compulsory when Mode is CHEQUE.' });
          return;
        }
        if (!String(formData.crBankName || '').trim()) {
          setMsg({ type: 'error', text: 'Bank Name is compulsory when Mode is CHEQUE.' });
          return;
        }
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

      // Simultaneous multi-user safety check against SQL backend for CR Book Number before saving
      if (entryType === 'CRBOOK') {
        const cleanCrNo = String(Number(String(formData.crBookNo || '').trim()));
        try {
          const checkRes = await fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=2099-12-31&t=${Date.now()}`, { headers });
          if (checkRes.ok) {
            const serverList = await checkRes.json();
            const serverDup = (Array.isArray(serverList) ? serverList : []).find(st => {
              if (currentEditId && String(st.id) === String(currentEditId)) return false;
              const vMatch = String(st.voucherNo || '').match(/^CR-0*(\d+)$/i);
              if (vMatch && String(Number(vMatch[1])) === cleanCrNo) return true;
              const dMatch = String(st.details || '').match(/CR#0*(\d+)/i);
              if (dMatch && String(Number(dMatch[1])) === cleanCrNo) return true;
              return false;
            });
            if (serverDup) {
              setLoading(false);
              setMsg({ type: 'error', text: `Duplicate CR Book Number #${cleanCrNo} was just saved by another user (Voucher ${serverDup.voucherNo}). Please use the next available number.` });
              crNoInputRef.current?.focus();
              return;
            }
          }
        } catch (concurrentErr) {
          console.warn('Concurrent CR check notice:', concurrentErr);
        }
      }

      let ledgerObj;
      if (entryType === 'CRBOOK') {
        const udprLedger = accountHeads.find(h => h.ledgerName === 'UDPR') || accountHeads[0];
        ledgerObj = udprLedger?.id ? { id: udprLedger.id, ledgerName: 'UDPR' } : { id: 1, ledgerName: 'UDPR' };
      } else if (entryType === 'DUESHEET') {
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
      if (entryType === 'CRBOOK') {
        isReceipt = true;
      } else if (entryType === 'CASH') {
        isReceipt = formData.cashFlowType === 'Received';
      } else if (entryType === 'CHEQUE') {
        isReceipt = String(formData.paymentDetails || '').includes('Receipt');
      } else if (entryType === 'ONLINE') {
        isReceipt = String(formData.onlinePaymentDetails || '').includes('Receipt');
      } else if (entryType === 'DUESHEET') {
        isReceipt = String(formData.dueSheetReceivedPayment || '').toLowerCase() === 'received';
      }

      const effectiveChequeNo = (entryType === 'CHEQUE')
        ? (formData.chequeNo || nextChequeNo)
        : (entryType === 'CRBOOK' && formData.crMode === 'CHEQUE' ? (formData.crChequeNo || '-') : '-');
      const effectiveRefNo = (entryType === 'ONLINE') ? (formData.refUtrNo || nextOnlineNo) : '-';

      const txVoucherNo = (
        (entryType === 'CRBOOK' && formData.crBookNo) ? ('CR-' + String(formData.crBookNo).trim().padStart(4, '0')) :
        (entryType === 'CHEQUE' && effectiveChequeNo && effectiveChequeNo !== '-') ? ('CHQ-' + String(effectiveChequeNo).padStart(6, '0')) :
        (entryType === 'ONLINE' && effectiveRefNo && effectiveRefNo !== '-') ? ('ONL-' + String(effectiveRefNo).padStart(6, '0')) :
        (entryType === 'DUESHEET' && formData.dueSheetNo) ? formData.dueSheetNo :
        (entryType === 'DEPOSIT' && formData.payInSlipNo) ? ('DEP-' + String(formData.payInSlipNo).padStart(6, '0')) :
        (editTransaction?.voucherNo || (
          entryType === 'CRBOOK' ? ('CR-' + String(formData.crBookNo || '101').padStart(4, '0')) :
          entryType === 'CHEQUE' ? ('CHQ-' + String(effectiveChequeNo).padStart(6, '0')) :
          entryType === 'ONLINE' ? ('ONL-' + String(effectiveRefNo).padStart(6, '0')) :
          entryType === 'DEPOSIT' ? ('DEP-' + Date.now().toString().slice(-6)) :
          entryType === 'DUESHEET' ? (formData.dueSheetNo || nextDueSheetNo) :
          ('CSH-' + (formData.receiptsBookNo ? String(formData.receiptsBookNo).padStart(4, '0') : Date.now().toString().slice(-6)))
        ))
      );

      let rawParticulars = '';
      if (entryType === 'CRBOOK') {
        const cleanCrNo = String(formData.crBookNo || '').trim();
        const cleanRemitter = String(formData.remitterName || '').trim();
        const headText = resolvedCrHeadOpt ? resolvedCrHeadOpt.label : (formData.crHead || 'HO – Hospital Service');
        const codeTag = resolvedCrHeadOpt?.ledgerCode ? ` [Code: ${resolvedCrHeadOpt.ledgerCode}]` : '';
        const specPart = resolvedCrHeadOpt?.code === 'OT' && String(formData.crSpecificType || '').trim()
          ? ` (${String(formData.crSpecificType).trim()})`
          : '';
        const remitterPart = cleanRemitter ? ` | ${cleanRemitter}` : '';
        const chqPart = formData.crMode === 'CHEQUE' && formData.crChequeNo
          ? ` [Chq: ${formData.crChequeNo}${formData.crBankName ? ', ' + formData.crBankName : ''}]`
          : '';
        rawParticulars = `CR#${cleanCrNo}${remitterPart} | ${headText}${codeTag}${specPart}${chqPart}`;
      } else if (entryType === 'CASH') {
        // Only use what the user explicitly typed in paidToReceivedFrom (e.g. RECEIVED - Balaji Hospital)
        // Background receipt book no or ledger head must NOT be injected into particulars
        rawParticulars = (formData.paidToReceivedFrom || '').trim();
      } else if (entryType === 'CHEQUE') {
        rawParticulars = (formData.payee || formData.chequePurpose || '').trim();
      } else if (entryType === 'ONLINE') {
        rawParticulars = (formData.onlinePayee || formData.onlinePurpose || '').trim();
      } else if (entryType === 'DUESHEET') {
        rawParticulars = (formData.dueSheetDetails || '').trim();
      } else if (entryType === 'DEPOSIT') {
        rawParticulars = (formData.depositPurpose || formData.depositRemarks || 'Cash Deposit to General Bank').trim();
      }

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
        chequeDate: entryType === 'CRBOOK'
          ? (formData.crMode === 'CHEQUE' ? (formData.crChequeDate || formData.date) : formData.date)
          : (entryType === 'CHEQUE' ? (formData.chequeDate || formData.date) : (entryType === 'ONLINE' ? (formData.onlineBankDate || formData.date) : formData.date)),
        receiptAmount: entryType === 'DEPOSIT' ? 0 : (isReceipt ? numericAmount : 0),
        expenditureAmount: entryType === 'DEPOSIT' ? 0 : (!isReceipt ? numericAmount : 0),
        transactionMode: (entryType === 'CASH' || (entryType === 'CRBOOK' && formData.crMode !== 'CHEQUE')) ? 'CASH' : 'BANK',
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
        ledgerName: (entryType === 'DUESHEET') ? 'General Account' : (entryType === 'DEPOSIT' ? 'Cash Deposit (To Bank)' : (entryType === 'CRBOOK' ? 'UDPR' : formData.head)),
        head: (entryType === 'CRBOOK') ? 'UDPR' : formData.head,
        ...(entryType === 'CRBOOK' ? {
          crBookNo: String(formData.crBookNo || '').trim(),
          remitterName: String(formData.remitterName || '').trim() ? String(formData.remitterName).trim() : null,
          crHead: resolvedCrHeadOpt ? resolvedCrHeadOpt.label : formData.crHead,
          crHeadCode: resolvedCrHeadOpt ? resolvedCrHeadOpt.code : 'HO',
          crLedgerCode: resolvedCrHeadOpt ? resolvedCrHeadOpt.ledgerCode : 5,
          crLedgerName: resolvedCrHeadOpt ? resolvedCrHeadOpt.ledgerName : 'Hospital Service',
          crOldName: resolvedCrHeadOpt ? (resolvedCrHeadOpt.oldName || '') : '',
          crMappedLedger: resolvedCrHeadOpt ? resolvedCrHeadOpt.mappedLedger : 'Hospital Service',
          crSpecificType: resolvedCrHeadOpt?.code === 'OT' ? String(formData.crSpecificType || '').trim() : '',
          crMode: formData.crMode || 'CASH',
          bankDetails: formData.crMode === 'CHEQUE' ? (formData.crBankName || 'State Bank of India') : undefined
        } : {}),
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
        } else if (entryType === 'CASH' || (entryType === 'CRBOOK' && formData.crMode !== 'CHEQUE') || (entryType === 'DUESHEET' && formData.dueSheetTransferMode === 'CASH')) {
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
      if (entryType === 'CRBOOK') {
        const crNo = savedTxRecord.crBookNo || formData.crBookNo || '-';
        const crHeadLabel = savedTxRecord.crHead || formData.crHead || '-';
        const remitterPart = savedTxRecord.remitterName ? ` | Remitter: ${savedTxRecord.remitterName}` : '';
        detailSuffix = ` | CR Book No: #${crNo}${remitterPart} | Head: ${crHeadLabel} | Amount: ₹${formattedAmount}`;
      } else if (entryType === 'CASH') {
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
        ? `✅ Transaction #${savedTxRecord.autoNo || ''} (Transaction ID: ${confirmedDbId}) Updated Successfully!${detailSuffix}${duplicateNotice}`
        : `✅ Transaction Saved Successfully – Transaction ID: ${confirmedDbId} | Auto Number: #${savedTxRecord.autoNo}${detailSuffix}${duplicateNotice}`;

      setLastSavedSuccessText(successText);
      setMsg({ type: '', text: '' });

      // Track the saved receiptsBookNo / crBookNo to prevent duplicate repeat entry
      if (formData.receiptsBookNo) {
        setSessionReceiptsBookNos(prev => new Set([...prev, String(formData.receiptsBookNo).trim()]));
      }
      if (entryType === 'CRBOOK' && formData.crBookNo) {
        const savedCrStr = String(Number(String(formData.crBookNo).trim()));
        setSessionCrBookNos(prev => new Set([...prev, savedCrStr, String(formData.crBookNo).trim()]));
        setLastSavedCrNo(savedCrStr);
        localStorage.setItem('ghvdm_last_saved_cr_book_no', savedCrStr);
      }

      // Clear ONLY the UI Form input values for next clean entry (Preserve Date & Head, Auto Number increments)
      resetFormInputs(parsedAutoNo + 1, entryType === 'CRBOOK' ? String(formData.crBookNo).trim() : undefined);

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
          if (entryType === 'CRBOOK') {
            if (crRemitterInputRef.current) {
              crRemitterInputRef.current.focus();
            }
          } else if (entryType === 'CHEQUE') {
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
    if (entryType === 'CRBOOK') return 'theme-cheque';
    if (entryType === 'CHEQUE') return 'theme-cheque';
    if (entryType === 'ONLINE') return 'theme-online';
    if (entryType === 'DEPOSIT') return 'theme-deposit';
    if (entryType === 'DUESHEET') return 'theme-duesheet';
    return 'theme-cash';
  };

  return (
    <div className={'cb-modal-card ' + getThemeClass()}>
      {/* 1. TOP HEADER */}
      <div className="cb-modal-header" style={entryType === 'CRBOOK' ? { position: 'relative' } : undefined}>
        <div className="cb-header-left">
          <div className="cb-header-icon-book">
            {entryType === 'CRBOOK' && <Landmark size={22} />}
            {entryType === 'CASH' && <IndianRupee size={22} />}
            {entryType === 'CHEQUE' && <Landmark size={22} />}
            {entryType === 'ONLINE' && <CreditCard size={22} />}
            {entryType === 'DEPOSIT' && <ArrowLeftRight size={22} />}
            {entryType === 'DUESHEET' && <Receipt size={22} />}
          </div>
          <div className="cb-header-titles">
            <h2 className="cb-modal-main-title">
              {entryType === 'CRBOOK' && (editTransaction ? `CR BOOK Entry Form (Edit Mode - CR #${formData.crBookNo || editTransaction.crBookNo || 101})` : 'CR BOOK Entry Form')}
              {entryType === 'CASH' && (editTransaction ? `Cash Book Entry Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Cash Book Entry Form')}
              {entryType === 'CHEQUE' && (editTransaction ? `Cheque Entry Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Cheque Entry Form')}
              {entryType === 'ONLINE' && (editTransaction ? `Online Transaction Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Online Transaction Form')}
              {entryType === 'DEPOSIT' && (editTransaction ? `Cash Deposit to General Bank (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Cash Deposit to General Bank (Contra Entry)')}
              {entryType === 'DUESHEET' && (editTransaction ? `Due Sheet Entry Form (Edit Mode - Auto #${editTransaction.autoNumber || 1})` : 'Due Sheet Entry Form (1st Input)')}
            </h2>
            <p className="cb-modal-sub-title">
              {entryType === 'CRBOOK' && 'Standard Treasury Cash Receipt (CR) Book Registration'}
              {entryType === 'CASH' && 'Sequential 5-Step Cash Registration (Integer Only)'}
              {entryType === 'CHEQUE' && 'Standard 11-Step Treasury Cheque Registration'}
              {entryType === 'ONLINE' && '11-Step Digital UTR / NEFT / RTGS Transfer Registration'}
              {entryType === 'DEPOSIT' && 'Cash Deposit: Cash balance ===>>> Bank balance (Total remains unchanged)'}
              {entryType === 'DUESHEET' && 'Payment / Due Sheet Entry with Primary Key ' + (formData.dueSheetNo || nextDueSheetNo)}
            </p>
          </div>
        </div>

        {entryType === 'CRBOOK' && (
          <div style={{
            background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
            color: '#ffffff',
            fontWeight: '900',
            fontSize: '1.35rem',
            letterSpacing: '0.06em',
            padding: '5px 24px',
            borderRadius: '10px',
            border: '2px solid #fca5a5',
            boxShadow: '0 4px 12px rgba(185, 28, 28, 0.45)',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap'
          }}>
            CR BOOK
          </div>
        )}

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

          {/* 2. MODE SELECTOR (Show ONLY CR BOOK button when in CRBOOK mode; hide Cash, Cheque, Online, Deposit, Due Sheet) */}
          {entryType === 'CRBOOK' ? (
            <div className="cb-type-selector-bar" style={{ justifyContent: 'center', padding: '10px 16px', backgroundColor: '#f8fafc', borderBottom: '1.5px solid #cbd5e1' }}>
              <button
                type="button"
                className="cb-type-btn active-cheque"
                style={{
                  minWidth: '240px',
                  justifyContent: 'center',
                  padding: '8px 28px',
                  background: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
                  border: '2px solid #60a5fa',
                  borderRadius: '10px',
                  color: '#1e3a8a',
                  fontWeight: '900',
                  fontSize: '1.08rem',
                  letterSpacing: '0.03em',
                  boxShadow: '0 2px 6px rgba(37, 99, 235, 0.16)'
                }}
              >
                <span>CR BOOK ENTRY</span>
              </button>
            </div>
          ) : (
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

                <button
                  type="button"
                  className={'cb-type-btn ' + (entryType === 'CRBOOK' ? 'active-cheque' : '')}
                  onClick={() => { setEntryType('CRBOOK'); setMsg({ type: '', text: '' }); }}
                  style={{ borderColor: '#ef4444', backgroundColor: '#fef2f2', color: '#b91c1c', fontWeight: '800' }}
                >
                  <input type="radio" checked={entryType === 'CRBOOK'} readOnly />
                  <span>CR BOOK</span>
                </button>
              </div>
            </div>
          )}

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

          {/* Universal Common Auto Number Row (Hidden in CRBOOK mode so Field 1 CR Book Number starts at top) */}
          {entryType !== 'CRBOOK' && (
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
          )}

        {/* ========================================================= */}
        {/* MODE 0: CR BOOK ENTRY FORM (DEDICATED 6-STEP REGISTRATION) */}
        {/* ========================================================= */}
        {entryType === 'CRBOOK' && (
          <>
            {/* 1. CR Book Number * */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">1</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">CR Book Number <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                  Manual Initial Number<br />(e.g. 101, 200)
                </div>
              </div>
              <div className="cb-control-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '165px' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      ref={crNoInputRef}
                      name="crBookNo"
                      placeholder="e.g. 101, 200"
                      value={formData.crBookNo || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, '');
                        setFormData(prev => ({ ...prev, crBookNo: val }));
                        if (msg.type === 'error') setMsg({ type: '', text: '' });
                      }}
                      onKeyDown={handleCrBookNoKeyDown}
                      required
                      className="cb-text-input"
                      style={{
                        fontWeight: '800',
                        fontSize: '1.08rem',
                        paddingRight: '32px',
                        ...(duplicateCrRecord ? { borderColor: '#dc2626', backgroundColor: '#fef2f2', color: '#991b1b' } : {})
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#475569',
                        fontSize: '0.9rem',
                        pointerEvents: 'none'
                      }}
                      title="Editable CR Book Number"
                    >
                      ✏️
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextNo = lastSavedCrNo ? Number(lastSavedCrNo) + 1 : nextAutoCrBookNo;
                      setFormData(prev => ({ ...prev, crBookNo: String(nextNo) }));
                      crNoInputRef.current?.focus();
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: '1.5px solid #93c5fd',
                      background: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
                      color: '#1e40af',
                      fontWeight: '800',
                      fontSize: '0.84rem',
                      cursor: 'pointer'
                    }}
                    title="Fill next sequential CR Book Number"
                  >
                    <span>🔄 Auto (Next: {nextAutoCrBookNo})</span>
                  </button>
                </div>

                {duplicateCrRecord && (
                  <div style={{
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
                    <AlertCircle size={15} color="#dc2626" />
                    <span>
                      Duplicate CR Book Number #{formData.crBookNo} already exists in Ledger (Auto #{duplicateCrRecord.autoNo || duplicateCrRecord.voucherNo || 'Existing'}). Duplicate numbers are blocked.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Date * (Changed using mouse & calendar icon only, DD/MM/YYYY) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">2</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Date <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap">
                <StrictDateInput
                  ref={crDateInputRef}
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  onKeyDown={handleCrDateKeyDown}
                  mouseOnly={true}
                  required
                  className="cb-text-input"
                />
              </div>
            </div>

            {/* 3. Remitter Name (Optional — NO mandatory red star) */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">3</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Remitter Name</div>
              </div>
              <div className="cb-control-wrap">
                <input
                  type="text"
                  ref={crRemitterInputRef}
                  name="remitterName"
                  placeholder="Optional (e.g. S. Muthukumar)"
                  value={formData.remitterName || ''}
                  onChange={handleChange}
                  onKeyDown={handleCrRemitterKeyDown}
                  className="cb-text-input"
                />
              </div>
            </div>

            {/* 4. Head / Account Head * + 4-Column Ledger Master Table Dropdown + Specific Type (If Head = Others) */}
            <div className="cb-form-row" style={{ alignItems: 'flex-start' }}>
              <div className="cb-number-badge cb-num-cheque" style={{ marginTop: '6px' }}>4</div>
              <div className="cb-label-wrap" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div className="cb-field-label">Head / Account Head <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.76rem', color: '#334155', marginTop: isCrHeadDropdownOpen ? '195px' : '22px', fontWeight: '600' }}>
                  Specific Type<br />
                  <span style={{ fontSize: '0.72rem', color: '#64748b' }}>(If Head = Others)</span>
                  {resolveCrHeadOption(formData.crHead, crBookLedgerOptions)?.code === 'OT' && <span className="cb-req-star"> *</span>}
                </div>
              </div>
              <div className="cb-control-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {(() => {
                  const activeCrOpt = resolveCrHeadOption(formData.crHead, crBookLedgerOptions);
                  const displayHeaderText = formData.crHead === 'HCS – Hospital Staffage'
                    ? 'HCS – Hospital Staffage'
                    : (activeCrOpt
                        ? `${activeCrOpt.ledger} – ${activeCrOpt.ledgerName} (Code: ${activeCrOpt.ledgerCode}${activeCrOpt.oldName ? ` | ${activeCrOpt.oldName}` : ''})`
                        : (formData.crHead || 'HCS – Hospital Staffage'));

                  return (
                    <>
                      {/* Head / Account Head Selector Trigger Box */}
                      <div
                        ref={crHeadSelectRef}
                        role="combobox"
                        aria-expanded={isCrHeadDropdownOpen}
                        tabIndex={0}
                        onClick={() => setIsCrHeadDropdownOpen(prev => !prev)}
                        onKeyDown={handleCrHeadKeyDown}
                        className="cb-text-input"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          fontWeight: '800',
                          fontSize: '0.95rem',
                          color: '#0f172a',
                          backgroundColor: '#ffffff',
                          userSelect: 'none',
                          padding: '8px 12px'
                        }}
                        title="Click to select Head / Account Head from Ledger Master"
                      >
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {displayHeaderText}
                        </span>
                        <ChevronDown
                          size={18}
                          color="#1e293b"
                          style={{
                            flexShrink: 0,
                            marginLeft: '8px',
                            transform: isCrHeadDropdownOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                            transition: 'transform 0.15s ease'
                          }}
                        />
                      </div>

                      {/* 4-Column Ledger Master Table Dropdown Directly Below Head / Account Head Field */}
                      {isCrHeadDropdownOpen && (
                        <div
                          style={{
                            border: '1.5px solid #475569',
                            borderRadius: '6px',
                            backgroundColor: '#ffffff',
                            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.12)',
                            overflow: 'hidden'
                          }}
                        >
                          <div
                            ref={crDropdownTableRef}
                            style={{
                              maxHeight: '254px',
                              overflowY: 'scroll',
                              overflowX: 'auto'
                            }}
                          >
                            <table
                              style={{
                                width: '100%',
                                borderCollapse: 'collapse',
                                fontSize: '0.78rem',
                                lineHeight: '1.25'
                              }}
                            >
                              <thead
                                style={{
                                  position: 'sticky',
                                  top: 0,
                                  zIndex: 2,
                                  background: 'linear-gradient(180deg, #17376e 0%, #0d2247 100%)',
                                  color: '#ffffff'
                                }}
                              >
                                <tr>
                                  <th style={{ textAlign: 'left', padding: '5px 7px', fontWeight: '800', whiteSpace: 'nowrap', borderRight: '1px solid rgba(255,255,255,0.18)' }}>
                                    Ledger
                                  </th>
                                  <th style={{ textAlign: 'left', padding: '5px 8px', fontWeight: '800', whiteSpace: 'nowrap', borderRight: '1px solid rgba(255,255,255,0.18)' }}>
                                    Ledger Name
                                  </th>
                                  <th style={{ textAlign: 'center', padding: '5px 7px', fontWeight: '800', whiteSpace: 'nowrap', borderRight: '1px solid rgba(255,255,255,0.18)' }}>
                                    Code
                                  </th>
                                  <th style={{ textAlign: 'left', padding: '5px 8px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                    Old Name
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {crBookLedgerOptions.map((opt, idx) => {
                                  const isSelected = formData.crHead === 'HCS – Hospital Staffage'
                                    ? opt.code === 'BB'
                                    : activeCrOpt?.code === opt.code;
                                  const isActiveHead = activeCrOpt?.code === opt.code;

                                  return (
                                    <tr
                                      key={opt.code}
                                      onClick={() => {
                                        setFormData(prev => ({
                                          ...prev,
                                          crHead: opt.label,
                                          crHeadCode: opt.code,
                                          crLedgerCode: opt.ledgerCode,
                                          crLedgerName: opt.ledgerName,
                                          crOldName: opt.oldName || '',
                                          crMappedLedger: opt.mappedLedger,
                                          crSpecificType: opt.code === 'OT' ? prev.crSpecificType : ''
                                        }));
                                        if (msg.type === 'error') setMsg({ type: '', text: '' });
                                        if (opt.code === 'OT') {
                                          setTimeout(() => crSpecificTypeInputRef.current?.focus(), 30);
                                        } else {
                                          setTimeout(() => {
                                            crAmountInputRef.current?.focus();
                                            crAmountInputRef.current?.select?.();
                                          }, 30);
                                        }
                                      }}
                                      style={{
                                        backgroundColor: isSelected
                                          ? '#cfe2ff'
                                          : (isActiveHead ? '#dbeafe' : (idx % 2 === 0 ? '#ffffff' : '#f8fafc')),
                                        cursor: 'pointer',
                                        borderBottom: '1px solid #cbd5e1',
                                        transition: 'background-color 0.1s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        if (!isSelected && !isActiveHead) {
                                          e.currentTarget.style.backgroundColor = '#e0f2fe';
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        if (!isSelected && !isActiveHead) {
                                          e.currentTarget.style.backgroundColor = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                                        }
                                      }}
                                    >
                                      <td style={{ padding: '3.5px 7px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', borderRight: '1px solid #e2e8f0' }}>
                                        {opt.ledger}
                                      </td>
                                      <td style={{ padding: '3.5px 8px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', borderRight: '1px solid #e2e8f0' }}>
                                        {opt.ledgerName}
                                      </td>
                                      <td style={{ padding: '3.5px 7px', fontWeight: '800', color: '#0f172a', textAlign: 'center', whiteSpace: 'nowrap', borderRight: '1px solid #e2e8f0' }}>
                                        {opt.ledgerCode}
                                      </td>
                                      <td style={{ padding: '3.5px 8px', fontWeight: '600', color: '#1e293b', whiteSpace: 'nowrap' }}>
                                        {opt.oldName || ''}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Specific Type input when Head = OT (Other Receipts) or when dropdown is collapsed */}
                      {(activeCrOpt?.code === 'OT' || !isCrHeadDropdownOpen) && (
                        <input
                          type="text"
                          ref={crSpecificTypeInputRef}
                          name="crSpecificType"
                          placeholder={activeCrOpt?.code === 'OT' ? 'Enter Specific Type (Mandatory for Other Receipts) *' : 'Specific Type (If Head = Others)'}
                          value={formData.crSpecificType || ''}
                          onChange={handleChange}
                          onKeyDown={handleCrSpecificTypeKeyDown}
                          disabled={activeCrOpt?.code !== 'OT'}
                          required={activeCrOpt?.code === 'OT'}
                          className="cb-text-input"
                          style={{
                            marginTop: '4px',
                            backgroundColor: activeCrOpt?.code === 'OT' ? '#ffffff' : '#f1f5f9',
                            cursor: activeCrOpt?.code === 'OT' ? 'text' : 'not-allowed'
                          }}
                        />
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* 5. Amount (₹) * */}
            <div className="cb-form-row">
              <div className="cb-number-badge cb-num-cheque">5</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Amount (₹) <span className="cb-req-star">*</span></div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>(e.g. 1000, 2500.50)</div>
              </div>
              <div className="cb-control-wrap">
                <div className="cb-currency-wrap">
                  <input
                    type="text"
                    inputMode="decimal"
                    ref={crAmountInputRef}
                    name="amount"
                    placeholder="0.00"
                    value={formData.amount}
                    onKeyDown={handleCrAmountKeyDown}
                    onChange={handleAmountChange}
                    required
                    className="cb-text-input cb-currency-input"
                    style={{ textAlign: 'right', paddingRight: '14px', fontWeight: '800', fontSize: '1.12rem' }}
                  />
                </div>
                {formData.amount && !isNaN(Number(formData.amount)) && Number(formData.amount) > 0 && (
                  <div style={{ fontSize: '0.78rem', color: '#15803d', fontWeight: '700', marginTop: '4px', textAlign: 'right' }}>
                    Indian Currency Format: ₹ {Number(formData.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                )}
              </div>
            </div>

            {/* 6. Mode * (Cash / Cheque — Mouse selection only, Cash default) */}
            <div className="cb-form-row" style={{ alignItems: 'flex-start' }}>
              <div className="cb-number-badge cb-num-cheque" style={{ marginTop: '4px' }}>6</div>
              <div className="cb-label-wrap">
                <div className="cb-field-label">Mode <span className="cb-req-star">*</span></div>
              </div>
              <div className="cb-control-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setFormData(prev => ({ ...prev, crMode: 'CASH' }))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 22px',
                      borderRadius: '8px',
                      border: formData.crMode !== 'CHEQUE' ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                      backgroundColor: formData.crMode !== 'CHEQUE' ? '#dbeafe' : '#f8fafc',
                      color: formData.crMode !== 'CHEQUE' ? '#1e3a8a' : '#334155',
                      fontWeight: '800',
                      fontSize: '0.95rem',
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="radio"
                      checked={formData.crMode !== 'CHEQUE'}
                      readOnly
                      tabIndex={-1}
                      style={{ accentColor: '#2563eb', width: '16px', height: '16px', pointerEvents: 'none' }}
                    />
                    <span>Cash</span>
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setFormData(prev => ({ ...prev, crMode: 'CHEQUE', crChequeDate: prev.crChequeDate || prev.date }))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 22px',
                      borderRadius: '8px',
                      border: formData.crMode === 'CHEQUE' ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                      backgroundColor: formData.crMode === 'CHEQUE' ? '#dbeafe' : '#f8fafc',
                      color: formData.crMode === 'CHEQUE' ? '#1e3a8a' : '#334155',
                      fontWeight: '800',
                      fontSize: '0.95rem',
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="radio"
                      checked={formData.crMode === 'CHEQUE'}
                      readOnly
                      tabIndex={-1}
                      style={{ accentColor: '#2563eb', width: '16px', height: '16px', pointerEvents: 'none' }}
                    />
                    <span>Cheque</span>
                  </button>
                </div>

                {/* Conditional Cheque Fields when CHEQUE is selected */}
                {formData.crMode === 'CHEQUE' && (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '10px',
                    padding: '10px 12px',
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px'
                  }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#1e3a8a', marginBottom: '4px' }}>
                        Cheque Number <span className="cb-req-star">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        name="crChequeNo"
                        placeholder="e.g. 001245"
                        value={formData.crChequeNo || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, crChequeNo: e.target.value.replace(/[^0-9]/g, '') }))}
                        className="cb-text-input"
                        required
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#1e3a8a', marginBottom: '4px' }}>
                        Cheque Date <span className="cb-req-star">*</span>
                      </label>
                      <StrictDateInput
                        name="crChequeDate"
                        value={formData.crChequeDate || formData.date}
                        onChange={handleChange}
                        mouseOnly={true}
                        required
                        className="cb-text-input"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#1e3a8a', marginBottom: '4px' }}>
                        Bank Name <span className="cb-req-star">*</span>
                      </label>
                      <input
                        type="text"
                        name="crBankName"
                        placeholder="e.g. State Bank of India"
                        value={formData.crBankName || ''}
                        onChange={handleChange}
                        className="cb-text-input"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Excel Bulk Upload (CR Entries) Section */}
            <div style={{
              margin: '10px 0',
              padding: '12px 14px',
              border: '1.5px dashed #60a5fa',
              borderRadius: '10px',
              backgroundColor: '#f8fafc'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: '900',
                    fontSize: '1rem',
                    flexShrink: 0
                  }}>
                    <FileSpreadsheet size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: '800', color: '#1e3a8a', fontSize: '0.92rem' }}>
                      Excel Bulk Upload (CR Entries)
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                      Upload CR entries in bulk using Excel (<span style={{ color: '#dc2626', fontWeight: '700' }}>.csv</span>) file.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    ref={crCsvFileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCrCsvFileSelect}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    onClick={() => crCsvFileInputRef.current?.click()}
                    style={{
                      backgroundColor: '#1d4ed8',
                      color: '#ffffff',
                      fontWeight: '700',
                      fontSize: '0.82rem',
                      padding: '7px 14px',
                      borderRadius: '7px',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 2px 5px rgba(29, 78, 216, 0.25)'
                    }}
                  >
                    <span>↑ Choose CSV File</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCrCsvTemplate}
                    style={{
                      backgroundColor: '#ffffff',
                      color: '#1e40af',
                      fontWeight: '700',
                      fontSize: '0.78rem',
                      padding: '6px 10px',
                      borderRadius: '7px',
                      border: '1.5px solid #93c5fd',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="Download CSV Template (CR Number, Date, Remitter Name, Head, Specific Type, Amount, Mode)"
                  >
                    <span>⬇ Template</span>
                  </button>
                </div>
              </div>

              {/* CSV Preview, Validation & Confirm Import Box */}
              {showCrCsvPreview && (
                <div style={{
                  marginTop: '12px',
                  padding: '10px 12px',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '8px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#0f172a' }}>
                      📄 File: {crCsvFileName || 'CSV Upload'} — Valid: <span style={{ color: '#15803d' }}>{crCsvValidRows.length}</span> | Invalid: <span style={{ color: '#dc2626' }}>{crCsvInvalidRows.length}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {crCsvValidRows.length > 0 && (
                        <button
                          type="button"
                          onClick={handleConfirmCrBulkImport}
                          disabled={crCsvImporting}
                          style={{
                            backgroundColor: '#16a34a',
                            color: '#ffffff',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            padding: '5px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            cursor: 'pointer'
                          }}
                        >
                          {crCsvImporting ? 'Importing...' : `✅ Confirm Import (${crCsvValidRows.length} Valid)`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowCrCsvPreview(false);
                          setCrCsvValidRows([]);
                          setCrCsvInvalidRows([]);
                        }}
                        style={{
                          backgroundColor: '#f1f5f9',
                          color: '#475569',
                          fontWeight: '700',
                          fontSize: '0.76rem',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          cursor: 'pointer'
                        }}
                      >
                        Close Preview
                      </button>
                    </div>
                  </div>

                  {crCsvInvalidRows.length > 0 && (
                    <div style={{ marginBottom: '8px', padding: '6px 10px', backgroundColor: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '6px', fontSize: '0.76rem', color: '#991b1b' }}>
                      <div style={{ fontWeight: '800', marginBottom: '3px' }}>⚠️ Invalid / Duplicate Records ({crCsvInvalidRows.length} skipped):</div>
                      <div style={{ maxHeight: '85px', overflowY: 'auto' }}>
                        {crCsvInvalidRows.map((ir, idx) => (
                          <div key={idx}>Row {ir.rowNo} (CR#{ir.crBookNo || '-'}): {ir.error}</div>
                        ))}
                      </div>
                    </div>
                  )}

                  {crCsvValidRows.length > 0 && (
                    <div style={{ maxHeight: '120px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#eff6ff', color: '#1e3a8a', textAlign: 'left' }}>
                            <th style={{ padding: '4px 6px' }}>CR No</th>
                            <th style={{ padding: '4px 6px' }}>Date</th>
                            <th style={{ padding: '4px 6px' }}>Remitter Name</th>
                            <th style={{ padding: '4px 6px' }}>Head</th>
                            <th style={{ padding: '4px 6px', textAlign: 'right' }}>Amount (₹)</th>
                            <th style={{ padding: '4px 6px' }}>Mode</th>
                          </tr>
                        </thead>
                        <tbody>
                          {crCsvValidRows.map((vr, idx) => (
                            <tr key={idx} style={{ borderTop: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 6px', fontWeight: '700' }}>#{vr.crBookNo}</td>
                              <td style={{ padding: '4px 6px' }}>{vr.displayDate}</td>
                              <td style={{ padding: '4px 6px', color: vr.remitterName ? '#0f172a' : '#94a3b8' }}>{vr.remitterName || '(Blank)'}</td>
                              <td style={{ padding: '4px 6px' }}>{vr.headLabel}{vr.specificType ? ` (${vr.specificType})` : ''}</td>
                              <td style={{ padding: '4px 6px', textAlign: 'right', fontWeight: '700', color: '#15803d' }}>
                                ₹{vr.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td style={{ padding: '4px 6px' }}>{vr.mode}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {crCsvImportResult && (
                    <div style={{ marginTop: '8px', padding: '6px 10px', backgroundColor: '#dcfce7', border: '1px solid #86efac', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', color: '#166534' }}>
                      ✅ Import Summary — Total Records: {crCsvImportResult.total} | Successful: {crCsvImportResult.successful} | Failed: {crCsvImportResult.failed}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Entry Flow Info Box (Exact match to Screenshot 1) */}
            <div style={{
              margin: '8px 0 4px 0',
              padding: '10px 14px',
              backgroundColor: '#eff6ff',
              border: '1.5px solid #bfdbfe',
              borderRadius: '10px',
              fontSize: '0.8rem',
              color: '#1e3a8a',
              lineHeight: '1.45'
            }}>
              <div style={{ fontWeight: '800', color: '#1d4ed8', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>ℹ️ Entry Flow :</span>
              </div>
              <div style={{ fontWeight: '700', color: '#0f172a', marginBottom: '4px', paddingLeft: '18px' }}>
                Number → Date → Remitter Name → Head → Amount → Save
              </div>
              <ul style={{ margin: 0, paddingLeft: '32px', color: '#334155', fontWeight: '600', fontSize: '0.77rem' }}>
                <li>First time enter Manual Number (e.g. 101, 200).</li>
                <li>Next entries will be Auto Number (editable).</li>
                <li>Default Mode is Cash. Select Cheque only if required.</li>
              </ul>
            </div>
          </>
        )}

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
                <StrictDateInput 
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
                    ...(duplicateReceiptRecord ? { borderColor: '#f97316', backgroundColor: '#fffaf5', color: '#9a3412' } : {})
                  }}
                />
                {duplicateReceiptRecord && (
                  <div style={{
                    marginTop: '6px',
                    color: '#c2410c',
                    backgroundColor: '#fff7ed',
                    border: '1.5px solid #fdba74',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <AlertCircle size={15} color="#ea580c" />
                    <span>
                      ⚠️ Duplicate Entry Notice: Receipts Book No '{formData.receiptsBookNo}' was already used in Auto #{duplicateReceiptRecord.autoNo || duplicateReceiptRecord.autoNumber || '?'}. (Duplicate entry is allowed).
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
                <StrictDateInput 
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
                <StrictDateInput 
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
                <StrictDateInput 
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
                <StrictDateInput 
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
                <StrictDateInput 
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
                <StrictDateInput 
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
        <div className="cb-action-row" style={entryType === 'CRBOOK' ? { justifyContent: 'center' } : undefined}>
          {entryType !== 'CRBOOK' && (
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
          )}

          {entryType === 'CHEQUE' && !editTransaction && (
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

          <div className="cb-action-right-buttons" style={entryType === 'CRBOOK' ? { justifyContent: 'center', width: '100%' } : undefined}>
            <button 
              type="submit" 
              ref={entryType === 'CRBOOK' ? crSaveBtnRef : undefined}
              disabled={loading} 
              className={'cb-btn-submit ' + 
                (entryType === 'CRBOOK' || entryType === 'CHEQUE' ? 'btn-save-cheque' : 
                 entryType === 'ONLINE' ? 'btn-save-online' : 
                 entryType === 'DEPOSIT' ? 'btn-save-deposit' : 
                 entryType === 'DUESHEET' ? 'btn-save-duesheet' : 'btn-save-cash')}
            >
              <Save size={18} />
              <span>
                {loading ? 'Posting...' : 
                  editTransaction ? 'Update Entry' :
                  (entryType === 'CRBOOK' ? 'Save CR Book Entry' :
                   entryType === 'DUESHEET' ? 'Save 1st Input Entry (' + (formData.dueSheetNo || nextDueSheetNo) + ')' :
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

            {(onClose || entryType === 'CRBOOK') && (
              <button 
                type="button" 
                onClick={handleCancelClick} 
                className="cb-btn-cancel"
                style={entryType === 'CRBOOK' ? { borderColor: '#f87171', color: '#dc2626', backgroundColor: '#ffffff', fontWeight: '800' } : undefined}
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
            ledgerName={entryType === 'CRBOOK' ? 'UDPR' : (entryType === 'DEPOSIT' ? 'CASH DEPOSIT' : (entryType === 'DUESHEET' ? 'General Account' : (formData.head || defaultLedger || 'UDPR')))}
            ledgers={accountHeads}
            currentFormData={debouncedFormDataForReport}
            isCurrentModeReceipt={isCurrentModeReceipt}
            editTransaction={editTransaction}
            transactions={transactions}
            entryType={entryType}
            currentBalances={currentBalances}
            onRefresh={handleLiveReportRefresh}
          />
        </div>
      </div>
    </div>
  );
}
