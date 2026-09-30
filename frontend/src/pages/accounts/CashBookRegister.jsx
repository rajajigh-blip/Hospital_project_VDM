import React, { useState, useEffect } from 'react';
import { Printer, FileSpreadsheet, FileIcon, Search, Calendar } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useTranslation } from 'react-i18next';
import './LedgerView.css'; 
import CashBookEntryForm from './CashBookEntryForm';
import StrictDateInput from './StrictDateInput';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DEFAULT_LEDGERS = [
  { id: 1, ledgerName: 'UDPR', ledgerNumber: '51' },
  { id: 2, ledgerName: 'PA GEN', ledgerNumber: '52' },
  { id: 3, ledgerName: 'Blood Bank', ledgerNumber: '54' },
  { id: 4, ledgerName: 'Training Fee', ledgerNumber: '55' },
  { id: 5, ledgerName: 'Hospital Service', ledgerNumber: '56' },
  { id: 6, ledgerName: 'Sale of X-Ray Films', ledgerNumber: '57' },
  { id: 7, ledgerName: 'Other Receipts', ledgerNumber: '58' },
  { id: 8, ledgerName: 'Subsidiary Cash Book', ledgerNumber: '59' },
  { id: 9, ledgerName: 'HMF Bank', ledgerNumber: '60' },
  { id: 10, ledgerName: 'PCPNDT', ledgerNumber: '61' },
  { id: 11, ledgerName: 'DNB', ledgerNumber: '62' },
  { id: 12, ledgerName: 'PWS', ledgerNumber: '63' }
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

const CashBookRegister = () => {
  const { t } = useTranslation();
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [ledgers, setLedgers] = useState(DEFAULT_LEDGERS);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchMasterData = async (newEntryDate) => {
    setLoading(true);
    let currentStartDate = startDate;
    let currentEndDate = endDate;

    if (newEntryDate && typeof newEntryDate === 'string') {
      if (newEntryDate < currentStartDate) {
        currentStartDate = newEntryDate;
        setStartDate(newEntryDate);
      }
      if (newEntryDate > currentEndDate) {
        currentEndDate = newEntryDate;
        setEndDate(newEntryDate);
      }
    }

    let apiSuccess = false;
    try {
      const [ledgersRes, txRes, dsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/ledgers?t=${Date.now()}`, { headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` } }),
        fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=${currentStartDate}&endDate=${currentEndDate}&t=${Date.now()}`, { headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` } }),
        fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=${currentStartDate}&endDate=${currentEndDate}&t=${Date.now()}`, { headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` } })
      ]);

      let ledgersData = DEFAULT_LEDGERS;
      if (ledgersRes.ok) {
        const apiLedgers = await ledgersRes.json();
        if (apiLedgers && apiLedgers.length > 0) {
          ledgersData = apiLedgers;
        }
      }
      setLedgers(ledgersData);

      if (txRes.ok && dsRes.ok) {
        const txData = await txRes.json();
        const dsData = await dsRes.json();

        // Normalize and merge transactions and due sheets
        const merged = [
          ...txData.map(t => ({
            ...t,
            dateObj: new Date(t.transactionDate),
            isDueSheet: false
          })),
          ...dsData.map(d => ({
            id: `ds-${d.id}`,
            transactionDate: d.entryDate,
            dateObj: new Date(d.entryDate),
            voucherNo: d.remarks || '-',
            particulars: d.particulars,
            transactionMode: 'BANK', // Assume Due Sheets affect Bank
            isDueSheet: true,
            dsExpenditure: d.expenditureAmount || 0,
            dsAdjusted: d.adjustedAmount || 0,
            receiptAmount: d.adjustedAmount || 0, // for total sum
            expenditureAmount: d.expenditureAmount || 0 // for total sum
          }))
        ];

        merged.sort((a, b) => a.dateObj - b.dateObj);
        
        setTransactions(merged);
        apiSuccess = true;
      }
    } catch (error) {
      console.error('Failed to fetch data', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMasterData();
  }, []);

  const exportExcel = () => {
    const ws = XLSX.utils.table_to_sheet(document.getElementById('cashbook-table'));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "CashBook");
    XLSX.writeFile(wb, `CashBookRegister.xlsx`);
  };

  const exportPDF = () => {
    try {
      const doc = new jsPDF('landscape');
      doc.text(`Cash Book Register (Master)`, 14, 15);
      if (typeof autoTable === 'function') {
        autoTable(doc, { html: '#cashbook-table', startY: 20, styles: { fontSize: 7 } });
      } else if (typeof doc.autoTable === 'function') {
        doc.autoTable({ html: '#cashbook-table', startY: 20, styles: { fontSize: 7 } });
      }
      doc.save(`CashBookRegister.pdf`);
    } catch (err) {
      console.error('CashBook PDF export error', err);
      window.print();
    }
  };

  const scrollTable = (direction) => {
    const container = document.getElementById('cashbook-table-container');
    if (container) {
      const scrollAmount = 400; // Scroll by 400px
      container.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

  // Compute running balances
  let runningCash = 0;
  let runningBank = 0;
  let runningDueSheet = 0;

  const processedTransactions = transactions.map(tx => {
    if (tx.isDueSheet) {
      runningDueSheet += tx.dsExpenditure - tx.dsAdjusted;
      runningBank += tx.dsAdjusted - tx.dsExpenditure;
    } else {
      const net = (tx.receiptAmount || 0) - (tx.expenditureAmount || 0);
      if (tx.transactionMode === 'CASH') {
        runningCash += net;
      } else {
        runningBank += net;
      }
    }
    return {
      ...tx,
      runCash: runningCash,
      runBank: runningBank,
      runDue: runningDueSheet,
      runTotal: runningCash + runningBank + runningDueSheet
    };
  });

  return (
    <div className="ledger-container">
      <CashBookEntryForm ledgers={ledgers} onSuccess={fetchMasterData} />
      
      {/* Sticky Header */}
      <div className="ledger-header-sticky">
        <div className="ledger-header-top">
          <div className="ledger-hospital-name">{t('hospital_name', 'GOVT HOSPITAL VIRUDHACHALAM')}</div>
          <div className="ledger-title">{t('cash_book_register', 'CASH BOOK REGISTER (Master Log)')}</div>
        </div>
          <div className="ledger-header-metrics">
            <div className="metric" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
              <div style={{ display: 'flex', alignItems: 'center', width: '260px' }}>
                <strong style={{ fontSize: '1.2rem', marginRight: '8px' }}>{t('from', 'From')}:</strong> 
                <StrictDateInput 
                  name="startDate" 
                  value={startDate} 
                  onChange={e => setStartDate(e.target.value)} 
                  style={{ border: '1px solid #ccc', borderRadius: '4px', padding: '6px 12px', fontSize: '1.1rem' }} 
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', width: '260px' }}>
                <strong style={{ fontSize: '1.2rem', marginRight: '8px' }}>{t('to', 'To')}:</strong> 
                <StrictDateInput 
                  name="endDate" 
                  value={endDate} 
                  onChange={e => setEndDate(e.target.value)} 
                  style={{ border: '1px solid #ccc', borderRadius: '4px', padding: '6px 12px', fontSize: '1.1rem' }} 
                />
              </div>
              <button 
                onClick={() => fetchMasterData()} 
                disabled={loading}
                style={{ backgroundColor: '#19539d', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '1.3rem' }}
              >
                {loading ? 'Running...' : 'Run'}
              </button>
            </div>
          <div className="header-actions">
            <button className="icon-btn" onClick={() => scrollTable('left')} style={{ backgroundColor: '#e2e8f0', color: '#1e293b' }}>◀ {t('scroll_left', 'Left Scroll')}</button>
            <button className="icon-btn" onClick={() => scrollTable('right')} style={{ backgroundColor: '#e2e8f0', color: '#1e293b' }}>{t('scroll_right', 'Right Scroll')} ▶</button>
            <div style={{ width: '1px', backgroundColor: '#ccc', margin: '0 5px' }}></div>
            <button className="icon-btn" onClick={() => window.print()}><Printer size={16} /> {t('print')}</button>
            <button className="icon-btn excel-btn" onClick={exportExcel}><FileSpreadsheet size={16} /> {t('excel')}</button>
            <button className="icon-btn pdf-btn" onClick={exportPDF}><FileIcon size={16} /> {t('pdf')}</button>
          </div>
        </div>
      </div>

      <div className="ledger-content" style={{ padding: '0', backgroundColor: '#f8fafc' }}>
        <div id="cashbook-table-container" className="table-responsive" style={{ overflowX: 'auto', maxHeight: '70vh', scrollBehavior: 'smooth' }}>
          <table id="cashbook-table" className="ledger-table complex-header-table" style={{ whiteSpace: 'nowrap', minWidth: '1500px' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
              <tr style={{ backgroundColor: '#1e3a8a', color: 'white' }}>
                <th rowSpan="2" className="sticky-col first-col">{t('date', 'Date')}</th>
                <th rowSpan="2" className="sticky-col second-col text-center">Reference Type</th>
                <th rowSpan="2" className="sticky-col text-center" style={{ left: '190px' }}>Ref. Number</th>
                <th rowSpan="2" className="sticky-col third-col text-center" style={{ left: '290px' }}>{t('details', 'Details')}</th>
                <th rowSpan="2" className="sticky-col fourth-col text-center" style={{ left: '540px' }}>{t('transfer_mode', 'Transfer Mode')}</th>
                <th rowSpan="2" className="sticky-col fifth-col text-center text-success" style={{ left: '640px' }}>{t('receipt', 'Receipt (₹)')}</th>
                <th rowSpan="2" className="sticky-col sixth-col text-center text-danger" style={{ left: '740px' }}>{t('payment', 'Payment (₹)')}</th>
                {ledgers.map(l => (
                  <th key={l.id} className="text-center" style={{ borderLeft: '1px solid #3b82f6', borderBottom: '1px solid #3b82f6', backgroundColor: '#1e3a8a' }}>
                    {l.ledgerName}
                  </th>
                ))}
                <th rowSpan="2" className="text-center" style={{ backgroundColor: '#1e3a8a', borderLeft: '2px solid white' }}>Cash Balance</th>
                <th rowSpan="2" className="text-center" style={{ backgroundColor: '#1e3a8a' }}>Gen. Bank Balance</th>
                <th rowSpan="2" className="text-center" style={{ backgroundColor: '#1e3a8a' }}>Due Sheet Balance</th>
                <th rowSpan="2" className="text-center" style={{ backgroundColor: '#1e3a8a', borderLeft: '2px solid white' }}>Total Balance</th>
              </tr>
              <tr style={{ backgroundColor: '#1e3a8a', color: 'white' }}>
                {ledgers.map(l => (
                  <th key={`code-${l.id}`} className="text-center" style={{ borderLeft: '1px solid #3b82f6', fontSize: '0.8rem', backgroundColor: '#1e40af' }}>
                    {l.ledgerNumber || '-'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {processedTransactions.length === 0 ? (
                <tr><td colSpan={6 + ledgers.length + 4} className="text-center empty-state" style={{ padding: '2rem' }}>No transactions found for this period.</td></tr>
              ) : (
                processedTransactions.map((tx, index) => (
                  <tr key={index} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: tx.isDueSheet ? '#fdf4ff' : 'white' }}>
                    <td className="sticky-col first-col bg-white" style={{ fontWeight: '600' }}>{formatDateDMY(tx.transactionDate)}</td>
                    <td className="sticky-col second-col bg-white text-center">
                      {tx.chequeNo ? 'Cheque No' : (tx.voucherNo ? (tx.voucherNo.startsWith('CR') ? 'CR No' : 'Vr No') : '-')}
                    </td>
                    <td className="sticky-col bg-white text-center" style={{ left: '190px', position: 'sticky', zIndex: 1 }}>{tx.chequeNo || tx.voucherNo || '-'}</td>
                    <td className="sticky-col third-col bg-white" style={{ left: '290px', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tx.particulars}</td>
                    <td className="sticky-col fourth-col bg-white text-center" style={{ left: '540px' }}>{tx.isDueSheet ? 'Adjustment' : (tx.transactionMode === 'BANK' ? 'Bank' : 'Cash')}</td>
                    <td className="sticky-col fifth-col bg-white text-center text-success" style={{ left: '640px', fontWeight: '800', fontSize: '1.25rem' }}>{tx.receiptAmount > 0 ? ('₹' + formatINR(tx.receiptAmount)) : '-'}</td>
                    <td className="sticky-col sixth-col bg-white text-center text-danger" style={{ left: '740px', fontWeight: '800', fontSize: '1.25rem' }}>{tx.expenditureAmount > 0 ? ('₹' + formatINR(tx.expenditureAmount)) : '-'}</td>
                    
                    {/* Pivot Data Across Ledgers */}
                    {ledgers.map(l => {
                      const amount = (!tx.isDueSheet && l.id === (tx.ledger?.id || tx.ledgerId)) ? (tx.receiptAmount > 0 ? tx.receiptAmount : tx.expenditureAmount) : null;
                      const isReceipt = tx.receiptAmount > 0;
                      return (
                        <td key={`cell-${index}-${l.id}`} className={`text-center ${amount ? (isReceipt ? 'text-success' : 'text-danger') : 'text-muted'}`} style={{ borderLeft: '1px solid #e2e8f0', backgroundColor: amount ? (isReceipt ? '#f0fdf4' : '#fef2f2') : 'transparent', fontWeight: '800', fontSize: '1.2rem' }}>
                          {amount ? ('₹' + formatINR(amount)) : '-'}
                        </td>
                      );
                    })}

                    <td className="text-center font-bold" style={{ borderLeft: '2px solid #cbd5e1', color: tx.runCash < 0 ? '#dc2626' : '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>₹{formatINR(tx.runCash)}</td>
                    <td className="text-center font-bold" style={{ color: tx.runBank < 0 ? '#dc2626' : '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>₹{formatINR(tx.runBank)}</td>
                    <td className="text-center font-bold" style={{ color: tx.runDue > 0 ? '#dc2626' : '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>₹{formatINR(tx.runDue)}</td>
                    <td className="text-center font-bold" style={{ borderLeft: '2px solid #cbd5e1', color: tx.runTotal < 0 ? '#dc2626' : '#19539d', fontWeight: '900', fontSize: '1.3rem' }}>₹{formatINR(tx.runTotal)}</td>
                  </tr>
                ))
              )}
              
              {/* Grand Totals Footer */}
              {transactions.length > 0 && (
                <tr style={{ position: 'sticky', bottom: 0, backgroundColor: '#f1f5f9', fontWeight: 'bold', borderTop: '2px solid #94a3b8', zIndex: 11 }}>
                  <td colSpan="5" className="sticky-col text-right" style={{ backgroundColor: '#f1f5f9', left: 0 }}>GRAND TOTAL</td>
                  <td className="sticky-col fifth-col bg-white text-center text-success" style={{ backgroundColor: '#f1f5f9', left: '640px' }}>
                    {transactions.reduce((s, t) => s + (t.receiptAmount || 0), 0).toFixed(2)}
                  </td>
                  <td className="sticky-col sixth-col bg-white text-center text-danger" style={{ backgroundColor: '#f1f5f9', left: '740px' }}>
                    {transactions.reduce((s, t) => s + (t.expenditureAmount || 0), 0).toFixed(2)}
                  </td>
                  {ledgers.map(l => {
                    const ledgerTotal = transactions
                      .filter(t => !t.isDueSheet && (t.ledger?.id || t.ledgerId) === l.id)
                      .reduce((s, t) => s + (t.receiptAmount > 0 ? t.receiptAmount : 0) - (t.expenditureAmount > 0 ? t.expenditureAmount : 0), 0);
                    return (
                      <td key={`total-${l.id}`} className={`text-center ${ledgerTotal >= 0 ? 'text-success' : 'text-danger'}`} style={{ borderLeft: '1px solid #cbd5e1', backgroundColor: '#f1f5f9' }}>
                        {ledgerTotal !== 0 ? ledgerTotal.toFixed(2) : '-'}
                      </td>
                    );
                  })}
                  <td className="text-center font-bold text-primary" style={{ borderLeft: '2px solid #cbd5e1', backgroundColor: '#f1f5f9' }}>{runningCash.toFixed(2)}</td>
                  <td className="text-center font-bold text-primary" style={{ backgroundColor: '#f1f5f9' }}>{runningBank.toFixed(2)}</td>
                  <td className="text-center font-bold text-primary" style={{ backgroundColor: '#f1f5f9' }}>{runningDueSheet.toFixed(2)}</td>
                  <td className="text-center font-bold" style={{ borderLeft: '2px solid #cbd5e1', backgroundColor: '#e2e8f0', color: '#19539d', fontSize: '1.1rem' }}>{runningCash + runningBank + runningDueSheet}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CashBookRegister;
