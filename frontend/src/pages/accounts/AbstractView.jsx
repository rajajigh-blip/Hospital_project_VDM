import React, { useState, useEffect } from 'react';
import { Printer, FileSpreadsheet, FileIcon, Layers, Landmark, ChevronDown, ChevronUp, ClipboardList } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useTranslation } from 'react-i18next';
import './LedgerView.css';
import './DailyAbstractReport.css';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org').trim().replace(/[\r\n]/g, '');

const ABSTRACT_ROWS = [
  'UDPR', 'PA GEN', 'Blood Bank', 'Training Fee', 'Hospital Service', 
  'Sale of X-Ray Films', 'Other Receipts', 'Subsidiary Cash Book', 
  'HMF Bank', 'PCPNDT', 'DNB', 'PWS'
];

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

const AbstractView = ({ reportType = 'Daily Abstract' }) => {
  const { t } = useTranslation();
  const [asOnDate, setAsOnDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [report, setReport] = useState({});
  const [loading, setLoading] = useState(false);
  const [showReconciliation, setShowReconciliation] = useState(false);
  const [dueSheetTotals, setDueSheetTotals] = useState({
    total: 0.00,
    bank: 0.00,
    cash: 0.00,
    expTotal: 0.00,
    expBank: 0.00,
    expCash: 0.00,
    recTotal: 0.00,
    recBank: 0.00,
    recCash: 0.00
  });
  const [cashTransferTotal, setCashTransferTotal] = useState(0.00);

  const fetchAbstract = async () => {
    setLoading(true);
    let apiSuccess = false;
    let baseLedgers = [];
    let totalDueSheetExp = 0.00;
    let dueSheetBankExp = 0.00;
    let dueSheetCashExp = 0.00;
    let dueSheetRecTotal = 0.00;
    let dueSheetRecBank = 0.00;
    let dueSheetRecCash = 0.00;

    let sumBankExp = 0;
    let sumCashExp = 0;
    let sumBankRec = 0;
    let sumCashRec = 0;
    const seenDueKeys = new Set();
    const seenServerTxKeys = new Set();

    let sumCashTransfer = 0.00;
    const seenContraKeys = new Set();

    const normAsOn = normalizeDate(asOnDate) || new Date().toISOString().split('T')[0];
    let allTxData = null;

    try {
      const token = localStorage.getItem('accountsToken') || localStorage.getItem('token') || '';
      const headers = (token && token.trim() && token !== 'null' && token !== 'undefined')
        ? { 'Authorization': `Bearer ${token.trim()}` }
        : {};

      const [abstractRes, dueRes, txRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/abstract?startDate=${normAsOn}&endDate=${normAsOn}&t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=2000-01-01&endDate=${normAsOn}&t=${Date.now()}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=${normAsOn}&t=${Date.now()}`, { headers }).catch(() => null)
      ]);

      if (abstractRes && abstractRes.ok) {
        const data = await abstractRes.json();
        if (data && data.ledgers && data.ledgers.length > 0) {
          baseLedgers = data.ledgers;
          apiSuccess = true;
          if (Number(data.dueSheetExpense || data.dueSheetTotalExpenditure) > 0) {
            totalDueSheetExp = Number(data.dueSheetExpense || data.dueSheetTotalExpenditure);
            dueSheetBankExp = Number(data.dueSheetBankExpenditure) || totalDueSheetExp;
            dueSheetCashExp = Number(data.dueSheetCashExpenditure) || 0;
          }
          if (Number(data.dueSheetReceived || data.dueSheetTotalReceipt) > 0) {
            dueSheetRecTotal = Number(data.dueSheetReceived || data.dueSheetTotalReceipt);
            dueSheetRecBank = Number(data.dueSheetBankReceipt) || dueSheetRecTotal;
            dueSheetRecCash = Number(data.dueSheetCashReceipt) || 0;
          }
        }
      }

      // Accumulate Due Sheet entries up to asOnDate from txRes, dueRes, and localStorage with deduplication
      // 1. Process account_transaction table (txRes)
      if (txRes && txRes.ok) {
        const txData = await txRes.json();
        if (Array.isArray(txData) && txData.length > 0) {
          allTxData = txData;
          txData.forEach(t => {
            if (t.id) seenServerTxKeys.add(String(t.id));
            if (t.voucherNo && t.voucherNo !== '-') seenServerTxKeys.add(String(t.voucherNo).trim().toUpperCase());
            if (t.chequeNo && t.chequeNo !== '-') seenServerTxKeys.add(String(t.chequeNo).trim().toUpperCase());
          });

          const dueTx = txData.filter(t => {
            const tDate = normalizeDate(t.transactionDate || t.date);
            if (tDate && tDate > normAsOn) return false;
            const lName = (typeof t.ledger === 'object' && t.ledger?.ledgerName) ? t.ledger.ledgerName : (t.ledgerName || t.ledger || '');
            const vNo = String(t.voucherNo || '').trim().toUpperCase();
            return Boolean(
              t.isDueSheet ||
              t.entryType === 'DUESHEET' ||
              vNo.startsWith('DS-') ||
              vNo.startsWith('DUE-') ||
              lName.toLowerCase() === 'due sheet' ||
              (t.particulars && t.particulars.toLowerCase().includes('due sheet'))
            );
          });

          dueTx.forEach(t => {
            const vNo = String(t.voucherNo || t.dueSheetNo || '').trim().toUpperCase();
            const key = vNo || `TX_${t.id}`;
            if (vNo) seenDueKeys.add(vNo);
            seenDueKeys.add(key);

            const exp = Number(t.expenditureAmount || (t.type === 'PAYMENT' ? t.amount : 0)) || 0;
            const rec = Number(t.receiptAmount || (t.type === 'RECEIPT' ? t.amount : 0)) || 0;
            if (t.transactionMode === 'CASH' || t.transferMode === 'CASH') {
              sumCashExp += exp;
              sumCashRec += rec;
            } else {
              sumBankExp += exp;
              sumBankRec += rec;
            }
          });
        }
      }

      // 2. Process due_sheet table (dueRes)
      if (dueRes && dueRes.ok) {
        const dueData = await dueRes.json();
        if (Array.isArray(dueData) && dueData.length > 0) {
          const dateDueSheets = dueData.filter(d => {
            const dDate = normalizeDate(d.entryDate || d.chequeDate || d.date);
            return !dDate || dDate <= normAsOn;
          });

          dateDueSheets.forEach(ds => {
            const vNo = String(ds.dueSheetNo || ds.voucherNo || '').trim().toUpperCase();
            const key = vNo || `DS_${ds.id}`;
            if (vNo && seenDueKeys.has(vNo)) return;
            if (seenDueKeys.has(key)) return;
            if (vNo) seenDueKeys.add(vNo);
            seenDueKeys.add(key);

            const exp = Number(ds.expenditureAmount || 0);
            const rec = Number(ds.amountReceivedFrom || ds.adjustedAmount || 0);
            const isCash = (ds.transferMode || ds.referenceType || '').toUpperCase().includes('CASH');
            if (isCash) {
              sumCashExp += exp;
              sumCashRec += rec;
            } else {
              sumBankExp += exp;
              sumBankRec += rec;
            }
          });
        }
      }
    } catch (error) {
      console.error('Failed to fetch abstract report', error);
    } finally {
      setLoading(false);
    }

    // If backend abstract API failed or returned empty ledgers, compute from transactions
    if (!apiSuccess || !baseLedgers || baseLedgers.length === 0) {
      let sourceTx = (allTxData && Array.isArray(allTxData) && allTxData.length > 0) ? allTxData : [];
      if (sourceTx.length === 0) {
        try {
          sourceTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || localStorage.getItem('ghvdm_transactions') || '[]');
        } catch (e) {
          sourceTx = [];
        }
      }

      if (Array.isArray(sourceTx) && sourceTx.length > 0) {
        baseLedgers = ABSTRACT_ROWS.map(name => {
          let ob = 0, obCash = 0, obBank = 0;
          let rec = 0, exp = 0, curCash = 0, curBank = 0;

          sourceTx.forEach(t => {
            const lName = (typeof t.ledger === 'object' && t.ledger?.ledgerName) ? t.ledger.ledgerName : (t.ledgerName || t.ledger || '');
            const match = lName.toLowerCase() === name.toLowerCase() ||
              (name === 'Sale of X-Ray Films' && lName.toLowerCase().includes('sale of x-ray')) ||
              (name === 'PCPNDT' && lName.toLowerCase().includes('pcpndt'));
            if (!match) return;
            if (t.isDueSheet || t.entryType === 'DUESHEET' || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-')) || lName.toLowerCase() === 'due sheet') return;

            const r = Number(t.receiptAmount || (t.type === 'RECEIPT' ? t.amount : 0)) || 0;
            const e = Number(t.expenditureAmount || (t.type === 'PAYMENT' ? t.amount : 0)) || 0;
            const isCash = (t.transactionMode === 'CASH' || t.transferMode === 'CASH');
            const net = r - e;
            const tDate = normalizeDate(t.transactionDate || t.date);

            if (tDate && tDate < normAsOn) {
              ob += net;
              if (isCash) obCash += net; else obBank += net;
            } else if (tDate && tDate === normAsOn) {
              rec += r;
              exp += e;
              if (isCash) curCash += net; else curBank += net;
            }
          });

          const cb = ob + rec - exp;
          const cash = obCash + curCash;
          const bank = obBank + curBank;
          return {
            ledgerName: name,
            openingBalance: ob,
            received: rec,
            expenditure: exp,
            closingBalance: cb,
            cash: cash,
            bank: bank
          };
        });
      } else {
        baseLedgers = ABSTRACT_ROWS.map(name => ({
          ledgerName: name,
          openingBalance: 0.00,
          received: 0,
          expenditure: 0,
          closingBalance: 0.00,
          cash: 0.00,
          bank: 0.00
        }));
      }
    }

    // Check localStorage Manager Due Sheet Register entries
    try {
      const localDueSheets = JSON.parse(localStorage.getItem('petty_cash_temporary_advance_data_v5') || '[]');
      if (Array.isArray(localDueSheets) && localDueSheets.length > 0) {
        const normAsOn = normalizeDate(asOnDate);
        const dateDueSheets = localDueSheets.filter(d => {
          const dDate = normalizeDate(d.entryDate || d.chequeDate || d.date);
          return !dDate || dDate <= normAsOn;
        });
        dateDueSheets.forEach(ds => {
          const vNo = String(ds.dueSheetNo || ds.voucherNo || '').trim().toUpperCase();
          const key = vNo || `LDS_${ds.id}`;
          if (vNo && seenDueKeys.has(vNo)) return;
          if (seenDueKeys.has(key)) return;
          if (vNo) seenDueKeys.add(vNo);
          seenDueKeys.add(key);

          const exp = Number(ds.expenditureAmount || 0);
          const rec = Number(ds.amountReceivedFrom || ds.adjustedAmount || 0);
          const isCash = (ds.transferMode || ds.referenceType || '').toUpperCase().includes('CASH');
          if (isCash) {
            sumCashExp += exp;
            sumCashRec += rec;
          } else {
            sumBankExp += exp;
            sumBankRec += rec;
          }
        });
      }
    } catch (e) {}

    // Merge offline/local transactions if any exist for asOnDate
    try {
      const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || localStorage.getItem('ghvdm_transactions') || '[]');
      if (Array.isArray(localTx) && localTx.length > 0) {
        const normAsOn = normalizeDate(asOnDate);
        const dateTx = localTx.filter(t => normalizeDate(t.transactionDate || t.date) === normAsOn);
        if (dateTx.length > 0) {
          dateTx.forEach(t => {
            const isDue = t.isDueSheet || t.entryType === 'DUESHEET' || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-')) || t.dueSheetNo;
            if (isDue) {
              const vNo = String(t.voucherNo || t.dueSheetNo || '').trim().toUpperCase();
              const key = vNo || `LTX_${t.id}`;
              if (vNo && seenDueKeys.has(vNo)) return;
              if (seenDueKeys.has(key)) return;
              if (vNo) seenDueKeys.add(vNo);
              seenDueKeys.add(key);

              const p = Number(t.expenditureAmount || (t.type === 'PAYMENT' ? t.amount : 0)) || 0;
              const r = Number(t.receiptAmount || (t.type === 'RECEIPT' ? t.amount : 0)) || 0;
              if (t.transactionMode === 'CASH' || t.transferMode === 'CASH') {
                sumCashExp += p;
                sumCashRec += r;
              } else {
                sumBankExp += p;
                sumBankRec += r;
              }
              return;
            }

            const lName = (typeof t.ledger === 'object' && t.ledger?.ledgerName) ? t.ledger.ledgerName : (t.ledgerName || t.ledger || '');
            const target = baseLedgers.find(l => l.ledgerName.toLowerCase() === lName.toLowerCase());
            if (target) {
              const vNo = String(t.voucherNo || '').trim().toUpperCase();
              const cNo = String(t.chequeNo || '').trim().toUpperCase();
              const idStr = (t.id !== undefined && t.id !== null) ? String(t.id) : '';
              const isAlreadyOnServer = (idStr && seenServerTxKeys.has(idStr)) ||
                                        (vNo && vNo !== '-' && seenServerTxKeys.has(vNo)) ||
                                        (cNo && cNo !== '-' && seenServerTxKeys.has(cNo));

              if (!isAlreadyOnServer) {
                const r = Number(t.receiptAmount || (t.type === 'RECEIPT' ? t.amount : 0)) || 0;
                const p = Number(t.expenditureAmount || (t.type === 'PAYMENT' ? t.amount : 0)) || 0;
                if (r > 0 || p > 0) {
                  target.received = (Number(target.received) || 0) + r;
                  target.expenditure = (Number(target.expenditure) || 0) + p;
                  if (t.transactionMode === 'CASH') {
                    target.cash = (Number(target.cash) || 0) + (r - p);
                  } else {
                    target.bank = (Number(target.bank) || 0) + (r - p);
                  }
                  target.closingBalance = (Number(target.openingBalance) || 0) + target.received - target.expenditure;
                }
              }
            }
          });
        }
      }
    } catch (e) {}

    if (seenDueKeys.size > 0 || (sumBankExp + sumCashExp + sumBankRec + sumCashRec) > 0) {
      totalDueSheetExp = sumBankExp + sumCashExp;
      dueSheetBankExp = sumBankExp;
      dueSheetCashExp = sumCashExp;
      dueSheetRecTotal = sumBankRec + sumCashRec;
      dueSheetRecBank = sumBankRec;
      dueSheetRecCash = sumCashRec;
    }

    // Guard: Ensure UDPR and individual ledgers never have Due Sheet expenditure assigned
    if (baseLedgers && baseLedgers.length > 0) {
      const udprLedger = baseLedgers.find(l => l.ledgerName === 'UDPR');
      if (udprLedger && (Number(udprLedger.expenditure) || 0) > 0) {
        try {
          const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
          const normAsOn = normalizeDate(asOnDate);
          const hasDueMatch = localTx.some(t => 
            normalizeDate(t.transactionDate || t.date) === normAsOn &&
            (t.isDueSheet || t.entryType === 'DUESHEET' || (t.voucherNo && String(t.voucherNo).toUpperCase().startsWith('DS-'))) &&
            (Number(t.expenditureAmount || t.amount) === Number(udprLedger.expenditure))
          );
          if (hasDueMatch) {
            const strippedAmt = Number(udprLedger.expenditure);
            if (totalDueSheetExp === 0) totalDueSheetExp = strippedAmt;
            if (dueSheetBankExp === 0) dueSheetBankExp = strippedAmt;
            udprLedger.expenditure = 0.00;
            udprLedger.bank = (Number(udprLedger.bank) || 0) + strippedAmt;
            udprLedger.closingBalance = (Number(udprLedger.openingBalance) || 0) + (Number(udprLedger.received) || 0);
          }
        } catch (e) {}
      }
    }

    // Scan Cash Transfer / Contra Deposit transactions up to normAsOn
    if (allTxData && Array.isArray(allTxData)) {
      allTxData.forEach(t => {
        const tDate = normalizeDate(t.transactionDate || t.date);
        if (tDate && tDate > normAsOn) return;
        const vNo = String(t.voucherNo || '').trim().toUpperCase();
        const details = String(t.details || t.particulars || '').toUpperCase();
        const isDep = t.entryType === 'DEPOSIT' || t.isContra || vNo.startsWith('DEP-') || details.includes('CASH DEPOSIT');
        if (isDep) {
          const key = vNo || `CTX_${t.id}`;
          if (!seenContraKeys.has(key)) {
            seenContraKeys.add(key);
            const match = String(t.details || t.particulars || '').match(/\[Amount:\s*([0-9.]+)\]/i);
            const amt = match ? parseFloat(match[1]) : (Number(t.amount) || Number(t.expenditureAmount) || 0);
            sumCashTransfer += amt;
          }
        }
      });
    }

    try {
      const localContra = JSON.parse(localStorage.getItem('ghvdm_contra_deposits') || '[]');
      if (Array.isArray(localContra)) {
        localContra.forEach(c => {
          const cDate = normalizeDate(c.date || c.transactionDate);
          if (cDate && cDate > normAsOn) return;
          const vNo = String(c.voucherNo || '').trim().toUpperCase();
          const key = vNo || `LCD_${c.id}`;
          if (!seenContraKeys.has(key)) {
            seenContraKeys.add(key);
            sumCashTransfer += Number(c.amount || 0);
          }
        });
      }
    } catch (e) {}

    try {
      const localTx = JSON.parse(localStorage.getItem('ghvdm_cash_flow_transactions') || '[]');
      if (Array.isArray(localTx)) {
        localTx.forEach(t => {
          const tDate = normalizeDate(t.transactionDate || t.date);
          if (tDate && tDate > normAsOn) return;
          const vNo = String(t.voucherNo || '').trim().toUpperCase();
          const details = String(t.details || t.particulars || '').toUpperCase();
          const isDep = t.entryType === 'DEPOSIT' || t.isContra || vNo.startsWith('DEP-') || details.includes('CASH DEPOSIT');
          if (isDep) {
            const key = vNo || `LTX_${t.id}`;
            if (!seenContraKeys.has(key)) {
              seenContraKeys.add(key);
              const match = String(t.details || t.particulars || '').match(/\[Amount:\s*([0-9.]+)\]/i);
              const amt = match ? parseFloat(match[1]) : (Number(t.amount) || Number(t.expenditureAmount) || 0);
              sumCashTransfer += amt;
            }
          }
        });
      }
    } catch (e) {}

    setCashTransferTotal(sumCashTransfer);

    const netDueSheetBank = dueSheetBankExp - dueSheetRecBank;
    const netDueSheetCash = dueSheetCashExp - dueSheetRecCash;
    const netDueSheetTotal = netDueSheetBank + netDueSheetCash;

    setDueSheetTotals({
      total: netDueSheetTotal,
      bank: netDueSheetBank,
      cash: netDueSheetCash,
      expTotal: totalDueSheetExp,
      expBank: dueSheetBankExp,
      expCash: dueSheetCashExp,
      recTotal: dueSheetRecTotal,
      recBank: dueSheetRecBank,
      recCash: dueSheetRecCash
    });
    setReport({ ledgers: baseLedgers });
  };

  useEffect(() => {
    fetchAbstract();
    const handleLiveSync = (event) => {
      const savedTx = event?.detail?.savedTx;
      if (savedTx) {
        const txDate = savedTx.transactionDate || savedTx.date;
        if (txDate && txDate !== asOnDate) {
          setAsOnDate(txDate);
          return;
        }
      }
      fetchAbstract();
    };

    window.addEventListener('storage', handleLiveSync);
    window.addEventListener('ghvdm-cashflow-updated', handleLiveSync);
    window.addEventListener('ghvdm-transactions-updated', handleLiveSync);
    window.addEventListener('ghvdm-duesheet-updated', handleLiveSync);
    window.addEventListener('ghvdm-contra-updated', handleLiveSync);
    window.addEventListener('ghvdm_ledger_updated', handleLiveSync);
    return () => {
      window.removeEventListener('storage', handleLiveSync);
      window.removeEventListener('ghvdm-cashflow-updated', handleLiveSync);
      window.removeEventListener('ghvdm-transactions-updated', handleLiveSync);
      window.removeEventListener('ghvdm-duesheet-updated', handleLiveSync);
      window.removeEventListener('ghvdm-contra-updated', handleLiveSync);
      window.removeEventListener('ghvdm_ledger_updated', handleLiveSync);
    };
  }, [asOnDate]);

  // Compute Grand Totals
  const ledgersData = ABSTRACT_ROWS.map(row => {
    const rn = row.trim().toLowerCase();
    const l = report.ledgers?.find(x => {
      if (!x || !x.ledgerName) return false;
      const xn = x.ledgerName.trim().toLowerCase();
      return xn === rn ||
        (rn.includes('sale of x-ray') && xn.includes('sale of x-ray')) ||
        (rn.includes('pcpndt') && xn.includes('pcpndt'));
    }) || {};
    const openingBalance = Number(l.openingBalance) || 0;
    const received = Number(l.received) || 0;
    const expenditure = Number(l.expenditure) || 0;
    const cash = Number(l.cash) || 0;
    const bank = Number(l.bank) || 0;

    const balance = openingBalance + received - expenditure;
    const totalCashBank = cash + bank;
    return {
      name: row,
      openingBalance,
      received,
      expenditure,
      balance,
      cash,
      bank,
      totalCashBank
    };
  });

  const ledgers1to8 = ledgersData.slice(0, 8);
  const ledgers9to12 = ledgersData.slice(8);

  const subtotal1to8 = {
    openingBalance: ledgers1to8.reduce((sum, l) => sum + l.openingBalance, 0),
    received: ledgers1to8.reduce((sum, l) => sum + l.received, 0),
    expenditure: ledgers1to8.reduce((sum, l) => sum + l.expenditure, 0),
    balance: ledgers1to8.reduce((sum, l) => sum + l.balance, 0),
    cash: ledgers1to8.reduce((sum, l) => sum + l.cash, 0),
    bank: ledgers1to8.reduce((sum, l) => sum + l.bank, 0),
    totalCashBank: ledgers1to8.reduce((sum, l) => sum + l.totalCashBank, 0)
  };

  const dueSheetTotal = Number(dueSheetTotals.total) || 0;
  const dueSheetCash = Number(dueSheetTotals.cash) || 0;
  const dueSheetBank = Number(dueSheetTotals.bank) || 0;
  const dueSheetExp = Number(dueSheetTotals.expTotal) || dueSheetTotal;
  const dueSheetRec = Number(dueSheetTotals.recTotal) || 0;
  const cashTransferAmt = Number(cashTransferTotal) || 0;

  const balance1to8AfterDue = {
    openingBalance: subtotal1to8.openingBalance,
    received: subtotal1to8.received + dueSheetRec,
    expenditure: subtotal1to8.expenditure + dueSheetExp,
    balance: subtotal1to8.openingBalance + (subtotal1to8.received + dueSheetRec) - (subtotal1to8.expenditure + dueSheetExp),
    cash: subtotal1to8.cash - dueSheetCash - cashTransferAmt,
    bank: subtotal1to8.bank - dueSheetBank + cashTransferAmt,
    totalCashBank: (subtotal1to8.cash - dueSheetCash - cashTransferAmt) + (subtotal1to8.bank - dueSheetBank + cashTransferAmt)
  };

  const total1to12LedgersOnly = {
    openingBalance: ledgersData.reduce((sum, l) => sum + l.openingBalance, 0),
    received: ledgersData.reduce((sum, l) => sum + l.received, 0),
    expenditure: ledgersData.reduce((sum, l) => sum + l.expenditure, 0),
    balance: ledgersData.reduce((sum, l) => sum + l.balance, 0),
    cash: ledgersData.reduce((sum, l) => sum + l.cash, 0),
    bank: ledgersData.reduce((sum, l) => sum + l.bank, 0),
    totalCashBank: ledgersData.reduce((sum, l) => sum + l.totalCashBank, 0)
  };

  const grandTotal = {
    openingBalance: total1to12LedgersOnly.openingBalance,
    received: total1to12LedgersOnly.received + dueSheetRec,
    expenditure: total1to12LedgersOnly.expenditure + dueSheetExp,
    dueSheetExpense: dueSheetExp,
    cashTransfer: cashTransferAmt,
    balance: total1to12LedgersOnly.openingBalance + (total1to12LedgersOnly.received + dueSheetRec) - (total1to12LedgersOnly.expenditure + dueSheetExp),
    cash: total1to12LedgersOnly.cash - dueSheetCash - cashTransferAmt,
    bank: total1to12LedgersOnly.bank - dueSheetBank + cashTransferAmt,
    totalCashBank: (total1to12LedgersOnly.cash - dueSheetCash - cashTransferAmt) + (total1to12LedgersOnly.bank - dueSheetBank + cashTransferAmt)
  };

  // Export to Excel
  const exportExcel = () => {
    const rows = [];
    ledgers1to8.forEach((l, idx) => {
      rows.push({
        'Sl. No.': idx + 1,
        'Ledger': l.name,
        'Opening Balance (Rs.)': l.openingBalance,
        'Total Received (Rs.)': l.received,
        'Total Expenditure (Rs.)': l.expenditure,
        'Closing Balance (Rs.)': l.balance,
        'Cash Balance (Rs.)': l.cash,
        'Bank Balance (Rs.)': l.bank,
        'Total Balance (Rs.)': l.totalCashBank
      });
    });

    rows.push({
      'Sl. No.': '-',
      'Ledger': 'TOTAL (1-8)',
      'Opening Balance (Rs.)': subtotal1to8.openingBalance,
      'Total Received (Rs.)': subtotal1to8.received,
      'Total Expenditure (Rs.)': subtotal1to8.expenditure,
      'Closing Balance (Rs.)': subtotal1to8.balance,
      'Cash Balance (Rs.)': subtotal1to8.cash,
      'Bank Balance (Rs.)': subtotal1to8.bank,
      'Total Balance (Rs.)': subtotal1to8.totalCashBank
    });

    rows.push({
      'Sl. No.': '•',
      'Ledger': 'Due Sheet - Pending (Net)',
      'Opening Balance (Rs.)': '-',
      'Total Received (Rs.)': dueSheetRec > 0 ? dueSheetRec : '-',
      'Total Expenditure (Rs.)': dueSheetExp > 0 ? dueSheetExp : 0,
      'Closing Balance (Rs.)': dueSheetTotal > 0 ? -dueSheetTotal : (dueSheetTotal < 0 ? -dueSheetTotal : 0),
      'Cash Balance (Rs.)': dueSheetCash > 0 ? -dueSheetCash : (dueSheetCash < 0 ? -dueSheetCash : 0),
      'Bank Balance (Rs.)': dueSheetBank > 0 ? -dueSheetBank : (dueSheetBank < 0 ? -dueSheetBank : 0),
      'Total Balance (Rs.)': dueSheetTotal > 0 ? -dueSheetTotal : (dueSheetTotal < 0 ? -dueSheetTotal : 0)
    });

    rows.push({
      'Sl. No.': '•',
      'Ledger': 'Cash Transfer to Bank (Deposit)',
      'Opening Balance (Rs.)': '-',
      'Total Received (Rs.)': '-',
      'Total Expenditure (Rs.)': 0,
      'Closing Balance (Rs.)': 0,
      'Cash Balance (Rs.)': cashTransferAmt > 0 ? -cashTransferAmt : 0,
      'Bank Balance (Rs.)': cashTransferAmt > 0 ? cashTransferAmt : 0,
      'Total Balance (Rs.)': 0
    });

    rows.push({
      'Sl. No.': '-',
      'Ledger': 'BALANCE (1-8 After Due Sheet)',
      'Opening Balance (Rs.)': balance1to8AfterDue.openingBalance,
      'Total Received (Rs.)': balance1to8AfterDue.received,
      'Total Expenditure (Rs.)': balance1to8AfterDue.expenditure,
      'Closing Balance (Rs.)': balance1to8AfterDue.balance,
      'Cash Balance (Rs.)': balance1to8AfterDue.cash,
      'Bank Balance (Rs.)': balance1to8AfterDue.bank,
      'Total Balance (Rs.)': balance1to8AfterDue.totalCashBank
    });

    ledgers9to12.forEach((l, idx) => {
      rows.push({
        'Sl. No.': idx + 9,
        'Ledger': l.name,
        'Opening Balance (Rs.)': l.openingBalance,
        'Total Received (Rs.)': l.received,
        'Total Expenditure (Rs.)': l.expenditure,
        'Closing Balance (Rs.)': l.balance,
        'Cash Balance (Rs.)': l.cash,
        'Bank Balance (Rs.)': l.bank,
        'Total Balance (Rs.)': l.totalCashBank
      });
    });

    rows.push({
      'Sl. No.': '-',
      'Ledger': 'TOTAL (1-12 LEDGERS ONLY)',
      'Opening Balance (Rs.)': total1to12LedgersOnly.openingBalance,
      'Total Received (Rs.)': total1to12LedgersOnly.received,
      'Total Expenditure (Rs.)': total1to12LedgersOnly.expenditure,
      'Closing Balance (Rs.)': total1to12LedgersOnly.balance,
      'Cash Balance (Rs.)': total1to12LedgersOnly.cash,
      'Bank Balance (Rs.)': total1to12LedgersOnly.bank,
      'Total Balance (Rs.)': total1to12LedgersOnly.totalCashBank
    });

    rows.push({
      'Sl. No.': 'TOTAL',
      'Ledger': '(1-12)',
      'Opening Balance (Rs.)': grandTotal.openingBalance,
      'Total Received (Rs.)': grandTotal.received,
      'Total Expenditure (Rs.)': grandTotal.expenditure,
      'Closing Balance (Rs.)': grandTotal.balance,
      'Cash Balance (Rs.)': grandTotal.cash,
      'Bank Balance (Rs.)': grandTotal.bank,
      'Total Balance (Rs.)': grandTotal.totalCashBank
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Daily Abstract");
    XLSX.writeFile(wb, `Cash_Book_Daily_Abstract_Report_${asOnDate}.xlsx`);
  };

  // Export to PDF with exact matching Landscape layout & colors
  const exportPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth(); // 297mm

      // 1. Title: Bold, center aligned, big font
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('GOVT HOSPITAL VIRUDHACHALAM - Cash Book - Daily Abstract Report', pageWidth / 2, 13, { align: 'center' });

      // Sub-bar
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('As on Date: ', 14, 19);
      doc.setFont('helvetica', 'normal');
      doc.text(`${asOnDate || new Date().toISOString().split('T')[0]}`, 32, 19);

      doc.setFont('helvetica', 'bold');
      doc.text(`Report Type: ${reportType || 'Daily Abstract'}`, pageWidth - 14, 19, { align: 'right' });

      const head = [[
        'Sl.\nNo.',
        'Ledger',
        'Opening\nBalance\n(Rs.)',
        'Total\nReceived\n(Rs.)',
        'Total\nExpenditure\n(Rs.)',
        'Closing\nBalance\n(Rs.)',
        'Cash\nBalance\n(Rs.)',
        'Bank\nBalance\n(Rs.)',
        'Total\nBalance\n(Rs.)'
      ]];

      const tableRows = [];
      ledgers1to8.forEach((l, idx) => {
        tableRows.push([
          idx + 1,
          l.name,
          formatINR(l.openingBalance),
          formatINR(l.received),
          formatINR(l.expenditure),
          formatINR(l.balance),
          formatINR(l.cash),
          formatINR(l.bank),
          formatINR(l.totalCashBank)
        ]);
      });

      tableRows.push([
        '-',
        'TOTAL (1-8)',
        formatINR(subtotal1to8.openingBalance),
        formatINR(subtotal1to8.received),
        formatINR(subtotal1to8.expenditure),
        formatINR(subtotal1to8.balance),
        formatINR(subtotal1to8.cash),
        formatINR(subtotal1to8.bank),
        formatINR(subtotal1to8.totalCashBank)
      ]);

      tableRows.push([
        '•',
        'Due Sheet - Pending (Net)',
        '-',
        dueSheetRec > 0 ? formatINR(dueSheetRec) : '-',
        dueSheetExp > 0 ? formatINR(dueSheetExp) : '0.00',
        dueSheetTotal > 0 ? `-${formatINR(dueSheetTotal)}` : (dueSheetTotal < 0 ? formatINR(-dueSheetTotal) : '0.00'),
        dueSheetCash > 0 ? `-${formatINR(dueSheetCash)}` : (dueSheetCash < 0 ? formatINR(-dueSheetCash) : '0.00'),
        dueSheetBank > 0 ? `-${formatINR(dueSheetBank)}` : (dueSheetBank < 0 ? formatINR(-dueSheetBank) : '0.00'),
        dueSheetTotal > 0 ? `-${formatINR(dueSheetTotal)}` : (dueSheetTotal < 0 ? formatINR(-dueSheetTotal) : '0.00')
      ]);

      tableRows.push([
        '•',
        'Cash Transfer to Bank (Deposit)',
        '-',
        '-',
        '0.00',
        '0.00',
        cashTransferAmt > 0 ? `-${formatINR(cashTransferAmt)}` : '0.00',
        cashTransferAmt > 0 ? `+${formatINR(cashTransferAmt)}` : '0.00',
        '0.00'
      ]);

      tableRows.push([
        '-',
        'BALANCE (1-8 After Due Sheet)',
        formatINR(balance1to8AfterDue.openingBalance),
        formatINR(balance1to8AfterDue.received),
        formatINR(balance1to8AfterDue.expenditure),
        formatINR(balance1to8AfterDue.balance),
        formatINR(balance1to8AfterDue.cash),
        formatINR(balance1to8AfterDue.bank),
        formatINR(balance1to8AfterDue.totalCashBank)
      ]);

      ledgers9to12.forEach((l, idx) => {
        tableRows.push([
          idx + 9,
          l.name,
          formatINR(l.openingBalance),
          formatINR(l.received),
          formatINR(l.expenditure),
          formatINR(l.balance),
          formatINR(l.cash),
          formatINR(l.bank),
          formatINR(l.totalCashBank)
        ]);
      });

      tableRows.push([
        '-',
        'TOTAL (1-12 LEDGERS ONLY)',
        formatINR(total1to12LedgersOnly.openingBalance),
        formatINR(total1to12LedgersOnly.received),
        formatINR(total1to12LedgersOnly.expenditure),
        formatINR(total1to12LedgersOnly.balance),
        formatINR(total1to12LedgersOnly.cash),
        formatINR(total1to12LedgersOnly.bank),
        formatINR(total1to12LedgersOnly.totalCashBank)
      ]);

      tableRows.push([
        'TOTAL',
        '(1-12)',
        formatINR(grandTotal.openingBalance),
        formatINR(grandTotal.received),
        formatINR(grandTotal.expenditure),
        formatINR(grandTotal.balance),
        formatINR(grandTotal.cash),
        formatINR(grandTotal.bank),
        formatINR(grandTotal.totalCashBank)
      ]);

      const tableOptions = {
        startY: 22,
        head: head,
        body: tableRows,
        theme: 'grid',
        headStyles: {
          fillColor: [14, 75, 138],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'center',
          cellPadding: 1.8
        },
        styles: {
          fontSize: 7.2,
          cellPadding: 1.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.1
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 12 },
          1: { halign: 'left', cellWidth: 47 },
          2: { halign: 'right', cellWidth: 30 },
          3: { halign: 'right', cellWidth: 30 },
          4: { halign: 'right', cellWidth: 30 },
          5: { halign: 'right', cellWidth: 30 },
          6: { halign: 'right', cellWidth: 30 },
          7: { halign: 'right', cellWidth: 30 },
          8: { halign: 'right', cellWidth: 30 }
        },
        didParseCell: (data) => {
          const rowIdx = data.row.index;
          if (data.section === 'body') {
            if (rowIdx === 8) {
              data.cell.styles.fillColor = [219, 234, 254];
              data.cell.styles.fontStyle = 'bold';
            } else if (rowIdx === 9) {
              data.cell.styles.fillColor = [255, 237, 213];
            } else if (rowIdx === 10) {
              data.cell.styles.fillColor = [240, 253, 244];
              data.cell.styles.fontStyle = 'bold';
            } else if (rowIdx === 11) {
              data.cell.styles.fillColor = [220, 252, 231];
              data.cell.styles.fontStyle = 'bold';
            } else if (rowIdx === 16) {
              data.cell.styles.fillColor = [219, 234, 254];
              data.cell.styles.fontStyle = 'bold';
            } else if (rowIdx === 17) {
              data.cell.styles.fontStyle = 'bold';
              data.cell.styles.lineWidth = { top: 0.4, bottom: 0.4 };
              data.cell.styles.lineColor = [15, 23, 42];
            }
          }
        }
      };

      if (typeof autoTable === 'function') {
        autoTable(doc, tableOptions);
      } else if (typeof doc.autoTable === 'function') {
        doc.autoTable(tableOptions);
      }

      const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 3 : 154;
      const boxWidth = pageWidth - 28;
      const halfBox = boxWidth / 2;

      // Banner Header: Grand Total Summary:
      doc.setFillColor(14, 75, 138);
      doc.rect(14, finalY, boxWidth, 5.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text('Grand Total Summary:', 17, finalY + 4);

      // Summary Box Border & Divider
      doc.setDrawColor(14, 75, 138);
      doc.setLineWidth(0.3);
      doc.rect(14, finalY + 5.5, boxWidth, 23);
      doc.setDrawColor(203, 213, 225);
      doc.line(14 + halfBox, finalY + 5.5, 14 + halfBox, finalY + 28.5);

      // Left Column content
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);

      const leftY = finalY + 10.5;
      doc.text('Opening Balance', 18, leftY);
      doc.text(`:   Rs. ${formatINR(grandTotal.openingBalance)}`, 52, leftY);

      doc.text('Total Receipt', 18, leftY + 4.8);
      doc.text(`:   Rs. ${formatINR(grandTotal.received)}`, 52, leftY + 4.8);

      doc.text('Total Expenditure', 18, leftY + 9.6);
      doc.text(`:   Rs. ${formatINR(grandTotal.expenditure)}`, 52, leftY + 9.6);

      doc.text('Closing Balance', 18, leftY + 14.4);
      doc.text(`:   Rs. ${formatINR(grandTotal.balance)}`, 52, leftY + 14.4);

      // Right Column content
      const rightX = 14 + halfBox + 4;
      const rightValX = rightX + 38;
      doc.text('Cash Balance', rightX, leftY);
      doc.text(`:   Rs. ${formatINR(grandTotal.cash)}`, rightValX, leftY);

      doc.text('Bank Balance', rightX, leftY + 4.8);
      doc.text(`:   Rs. ${formatINR(grandTotal.bank)}`, rightValX, leftY + 4.8);

      doc.text('Due Sheet Expense', rightX, leftY + 9.6);
      doc.text(`:   Rs. ${formatINR(grandTotal.dueSheetExpense)}`, rightValX, leftY + 9.6);

      // Highlighted Total (Cash + Bank)
      doc.setFillColor(219, 234, 254);
      doc.rect(14 + halfBox + 1, leftY + 11.5, halfBox - 2, 5.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.text('Total (Cash + Bank)', rightX, leftY + 15.2);
      doc.text(`:   Rs. ${formatINR(grandTotal.totalCashBank)}`, rightValX, leftY + 15.2);

      // Footer
      const footerY = 196;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Generated On: ${asOnDate} 10:30 AM`, 14, footerY);
      doc.text('GOVT HOSPITAL VIRUDHACHALAM', pageWidth / 2, footerY, { align: 'center' });
      doc.text('Page 1 of 1', pageWidth - 14, footerY, { align: 'right' });

      doc.save(`Cash_Book_Daily_Abstract_Report_${asOnDate}.pdf`);
    } catch (err) {
      console.error('PDF export error, triggering print fallback', err);
      window.print();
    }
  };

  return (
    <div className="daily-abstract-container">
      {/* Sticky top toolbar */}
      <div className="daily-abstract-topbar">
        <div className="daily-abstract-controls">
          <strong>{t('as_on_date', 'As on Date')}:</strong>
          <input 
            type="date" 
            value={normalizeDate(asOnDate) || asOnDate} 
            onChange={e => setAsOnDate(e.target.value)} 
          />
          <span style={{ fontWeight: '700', color: '#0e4b8a', fontSize: '13px' }}>
            ({formatDateDMY(asOnDate)})
          </span>
          <button 
            className="daily-abstract-btn-run"
            onClick={fetchAbstract} 
            disabled={loading}
          >
            {loading ? 'Running...' : 'Run'}
          </button>
        </div>

        <div className="daily-abstract-actions">
          <button 
            className="daily-btn daily-btn-nav" 
            onClick={() => window.location.href = '/accounts?tab=Plan%20Map'}
            style={{ color: '#92400e', borderColor: '#fde68a', backgroundColor: '#fef3c7' }}
          >
            <Layers size={14} /> Plan Map
          </button>
          <button 
            className="daily-btn daily-btn-nav" 
            onClick={() => window.location.href = '/accounts?tab=Tally%20Dashboard'}
            style={{ color: '#0369a1', borderColor: '#bae6fd', backgroundColor: '#e0f2fe' }}
          >
            <Landmark size={14} /> Tally & Cash
          </button>
          <button 
            className="daily-btn daily-btn-nav" 
            onClick={() => window.location.href = '/accounts?tab=Due%20Sheet'}
            style={{ color: '#047857', borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }}
            title="Open Due Sheet Ledger"
          >
            <ClipboardList size={14} /> Due Sheet Ledger
          </button>
          <button 
            className="daily-btn"
            onClick={() => setShowReconciliation(!showReconciliation)}
            title="Toggle Detailed Reconciliation & Physical Verification Notes"
          >
            {showReconciliation ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {showReconciliation ? 'Hide Notes' : 'Auditor Notes'}
          </button>
          <button className="daily-btn" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
          <button className="daily-btn daily-btn-excel" onClick={exportExcel}>
            <FileSpreadsheet size={14} /> Excel
          </button>
          <button className="daily-btn daily-btn-pdf" onClick={exportPDF}>
            <FileIcon size={14} /> PDF
          </button>
        </div>
      </div>

      {/* Main Document / Report Sheet Area */}
      <div className="daily-abstract-scroll">
        <div className="daily-abstract-sheet">
          {/* 1. Title: Bold, center aligned, clearly large text */}
          <h1 className="report-title-header">
            GOVT HOSPITAL VIRUDHACHALAM - Cash Book - Daily Abstract Report
          </h1>

          {/* Sub-bar below Title */}
          <div className="report-meta-bar">
            <span><strong>As on Date:</strong> {asOnDate}</span>
            <span><strong>Report Type:</strong> {reportType || 'Daily Abstract'}</span>
          </div>

          {/* 2 & 3 & 4. Main 9-Column Table (Landscape, 12px font, exact column headers) */}
          <table className="abstract-report-table">
            <thead>
              <tr>
                <th className="col-sl col-center">
                  Sl.<br />No.
                </th>
                <th className="col-ledger col-left">
                  Ledger
                </th>
                <th className="col-op-bal col-right">
                  Opening<br />Balance<br />(Rs.)
                </th>
                <th className="col-tot-rec col-right">
                  Total<br />Received<br />(Rs.)
                </th>
                <th className="col-tot-exp col-right">
                  Total<br />Expenditure<br />(Rs.)
                </th>
                <th className="col-cl-bal col-right">
                  Closing<br />Balance<br />(Rs.)
                </th>
                <th className="col-cash-bal col-right">
                  Cash<br />Balance<br />(Rs.)
                </th>
                <th className="col-bank-bal col-right">
                  Bank<br />Balance<br />(Rs.)
                </th>
                <th className="col-tot-bal col-right">
                  Total<br />Balance<br />(Rs.)
                </th>
              </tr>
            </thead>
            <tbody>
              {/* LEDGERS 1 TO 8 */}
              {ledgers1to8.map((l, index) => (
                <tr key={l.name} className="row-white">
                  <td className="col-center">{index + 1}</td>
                  <td className="col-left">{l.name}</td>
                  <td className="col-right">{formatINR(l.openingBalance)}</td>
                  <td className="col-right">{formatINR(l.received)}</td>
                  <td className="col-right">{formatINR(l.expenditure)}</td>
                  <td className="col-right">{formatINR(l.balance)}</td>
                  <td className="col-right">{formatINR(l.cash)}</td>
                  <td className="col-right">{formatINR(l.bank)}</td>
                  <td className="col-right">{formatINR(l.totalCashBank)}</td>
                </tr>
              ))}

              {/* TOTAL (1-8) ROW */}
              <tr className="row-total-1to8">
                <td className="col-center">-</td>
                <td className="col-left">TOTAL (1-8)</td>
                <td className="col-right">{formatINR(subtotal1to8.openingBalance)}</td>
                <td className="col-right">{formatINR(subtotal1to8.received)}</td>
                <td className="col-right">{formatINR(subtotal1to8.expenditure)}</td>
                <td className="col-right">{formatINR(subtotal1to8.balance)}</td>
                <td className="col-right">{formatINR(subtotal1to8.cash)}</td>
                <td className="col-right">{formatINR(subtotal1to8.bank)}</td>
                <td className="col-right">{formatINR(subtotal1to8.totalCashBank)}</td>
              </tr>

              {/* DUESHEET EXPENSE / NET PENDING ROW */}
              <tr className="row-due-sheet">
                <td className="col-center">•</td>
                <td className="col-left">Due Sheet - Pending (Net)</td>
                <td className="col-right">-</td>
                <td className="col-right">{dueSheetRec > 0 ? formatINR(dueSheetRec) : '-'}</td>
                <td className="col-right">{dueSheetExp > 0 ? formatINR(dueSheetExp) : '0.00'}</td>
                <td className="col-right">{dueSheetTotal > 0 ? `-${formatINR(dueSheetTotal)}` : (dueSheetTotal < 0 ? formatINR(-dueSheetTotal) : '0.00')}</td>
                <td className="col-right">{dueSheetCash > 0 ? `-${formatINR(dueSheetCash)}` : (dueSheetCash < 0 ? formatINR(-dueSheetCash) : '0.00')}</td>
                <td className="col-right">{dueSheetBank > 0 ? `-${formatINR(dueSheetBank)}` : (dueSheetBank < 0 ? formatINR(-dueSheetBank) : '0.00')}</td>
                <td className="col-right">{dueSheetTotal > 0 ? `-${formatINR(dueSheetTotal)}` : (dueSheetTotal < 0 ? formatINR(-dueSheetTotal) : '0.00')}</td>
              </tr>

              {/* CASH TRANSFER (CONTRA) ROW - EXACT MATCHING USER SCREENSHOT */}
              <tr className="row-cash-transfer" style={{ background: '#f0fdf4', fontWeight: '600' }}>
                <td className="col-center">•</td>
                <td className="col-left" style={{ fontWeight: '700', color: '#166534' }}>Cash Transfer to Bank (Deposit)</td>
                <td className="col-right">-</td>
                <td className="col-right">-</td>
                <td className="col-right">0.00</td>
                <td className="col-right">0.00</td>
                <td className="col-right" style={{ color: '#dc2626', fontWeight: '700' }}>
                  {cashTransferAmt > 0 ? `-${formatINR(cashTransferAmt)}` : '0.00'}
                </td>
                <td className="col-right" style={{ color: '#16a34a', fontWeight: '700' }}>
                  {cashTransferAmt > 0 ? `+${formatINR(cashTransferAmt)}` : '0.00'}
                </td>
                <td className="col-right" style={{ color: '#0f172a', fontWeight: '700' }}>
                  0.00
                </td>
              </tr>

              {/* BALANCE ROW (1-8 AFTER DUESHEET) */}
              <tr className="row-balance-due">
                <td className="col-center">-</td>
                <td className="col-left">BALANCE (1-8 After Due Sheet)</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.openingBalance)}</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.received)}</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.expenditure)}</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.balance)}</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.cash)}</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.bank)}</td>
                <td className="col-right">{formatINR(balance1to8AfterDue.totalCashBank)}</td>
              </tr>

              {/* LEDGERS 9 TO 12 */}
              {ledgers9to12.map((l, index) => (
                <tr key={l.name} className="row-white">
                  <td className="col-center">{index + 9}</td>
                  <td className="col-left">{l.name}</td>
                  <td className="col-right">{formatINR(l.openingBalance)}</td>
                  <td className="col-right">{formatINR(l.received)}</td>
                  <td className="col-right">{formatINR(l.expenditure)}</td>
                  <td className="col-right">{formatINR(l.balance)}</td>
                  <td className="col-right">{formatINR(l.cash)}</td>
                  <td className="col-right">{formatINR(l.bank)}</td>
                  <td className="col-right">{formatINR(l.totalCashBank)}</td>
                </tr>
              ))}

              {/* TOTAL (1-12 LEDGERS ONLY) */}
              <tr className="row-total-12-ledgers">
                <td className="col-center">-</td>
                <td className="col-left">TOTAL (1-12 LEDGERS ONLY)</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.openingBalance)}</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.received)}</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.expenditure)}</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.balance)}</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.cash)}</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.bank)}</td>
                <td className="col-right">{formatINR(total1to12LedgersOnly.totalCashBank)}</td>
              </tr>

              {/* TOTAL (1-12) FINAL ROW (Colspan 2 as shown in image) */}
              <tr className="row-final-total">
                <td colSpan="2" className="col-left" style={{ paddingLeft: '12px' }}>TOTAL (1-12)</td>
                <td className="col-right">{formatINR(grandTotal.openingBalance)}</td>
                <td className="col-right">{formatINR(grandTotal.received)}</td>
                <td className="col-right">{formatINR(grandTotal.expenditure)}</td>
                <td className="col-right">{formatINR(grandTotal.balance)}</td>
                <td className="col-right">{formatINR(grandTotal.cash)}</td>
                <td className="col-right">{formatINR(grandTotal.bank)}</td>
                <td className="col-right">{formatINR(grandTotal.totalCashBank)}</td>
              </tr>
            </tbody>
          </table>

          {/* Grand Total Summary Box (Exact matching layout from image) */}
          <div className="grand-total-card">
            <div className="grand-total-banner">
              Grand Total Summary:
            </div>
            <div className="grand-total-body">
              {/* Left Column */}
              <div className="grand-total-col">
                <div className="summary-row">
                  <span className="summary-label">Opening Balance</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.openingBalance)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Total Receipt</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.received)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Total Expenditure</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.expenditure)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Closing Balance</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.balance)}</span>
                </div>
              </div>

              {/* Right Column */}
              <div className="grand-total-col">
                <div className="summary-row">
                  <span className="summary-label">Cash Balance</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.cash)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Bank Balance</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.bank)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Due Sheet Expense</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.dueSheetExpense)}</span>
                </div>
                <div className="summary-row summary-row-highlight">
                  <span className="summary-label">Total (Cash + Bank)</span>
                  <span className="summary-colon">:</span>
                  <span className="summary-value">Rs. {formatINR(grandTotal.totalCashBank)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Bar */}
          <div className="report-footer">
            <span>Generated On: {asOnDate} 10:30 AM</span>
            <span style={{ fontWeight: '600' }}>GOVT HOSPITAL VIRUDHACHALAM</span>
            <span>Page 1 of 1</span>
          </div>

          {/* Collapsible Detailed Auditor Reconciliation Notes */}
          {showReconciliation && (
            <div className="reconciliation-section no-print" style={{ marginTop: '30px', borderTop: '2px dashed #94a3b8', paddingTop: '20px' }}>
              <h3 style={{ fontSize: '15px', color: '#0e4b8a', marginBottom: '10px' }}>Auditor Physical Verification & Reconciliation Details</h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '20px', alignItems: 'start' }}>
                <div style={{ backgroundColor: '#ffffff', padding: '12px 14px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '12px', lineHeight: '1.6' }}>
                  <p style={{ margin: '0 0 10px 0' }}>
                    <strong>Cash Balance:</strong> An amount of <strong>Rs. {formatINR(grandTotal.cash)}/-</strong> was physically verified and found to be correct. The said cash balance is available in the cash box and has been duly verified.
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong>Bank Balance:</strong> An amount of <strong>Rs. {formatINR(grandTotal.bank)}/-</strong> was verified with the Bank Passbook, and the balance was found to be correct and duly matched with the Passbook balance.
                  </p>
                </div>

                <div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', border: '1px solid #cbd5e1' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f1f5f9' }}>
                        <th style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'left' }}>Ledger</th>
                        <th style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right' }}>Amount (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledgers9to12.map(l => (
                        <tr key={l.name}>
                          <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px' }}>{l.name}</td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'right' }}>{formatINR(l.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default AbstractView;
