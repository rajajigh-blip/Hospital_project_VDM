import React, { useState, useMemo } from 'react';
import { Database, Clock, Search, Download, ShieldCheck } from 'lucide-react';
import * as XLSX from 'xlsx';
import { DB_MASTER_521_RECORDS } from '../data/dbMaster521Records';

export default function DbMaster521View() {
  const [searchTerm, setSearchTerm] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL'); // 'ALL' | 'B1' | 'B4'

  const summary = useMemo(() => {
    const all = DB_MASTER_521_RECORDS;
    const b1 = all.filter((r) => r.assistantSection.includes('B1'));
    const b4 = all.filter((r) => r.assistantSection.includes('B4'));
    return {
      totalCount: all.length,
      totalAmount: all.reduce((s, r) => s + r.invoiceAmount, 0),
      b1Count: b1.length,
      b1Amount: b1.reduce((s, r) => s + r.invoiceAmount, 0),
      b4Count: b4.length,
      b4Amount: b4.reduce((s, r) => s + r.invoiceAmount, 0),
    };
  }, []);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return DB_MASTER_521_RECORDS.filter((r) => {
      if (sectionFilter === 'B1' && !r.assistantSection.includes('B1')) return false;
      if (sectionFilter === 'B4' && !r.assistantSection.includes('B4')) return false;
      if (!q) return true;
      return (
        String(r.slNo).includes(q) ||
        r.billRegisterNo.toLowerCase().includes(q) ||
        r.companyCode.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.invoiceNo.toLowerCase().includes(q) ||
        r.invoiceDate.toLowerCase().includes(q) ||
        r.assistantSection.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  }, [searchTerm, sectionFilter]);

  const filteredAmount = useMemo(
    () => filteredRows.reduce((s, r) => s + r.invoiceAmount, 0),
    [filteredRows]
  );

  const handleDownloadExcel = () => {
    const exportData = filteredRows.map((r) => ({
      'Sl.No': r.slNo,
      'Bill Register No': r.billRegisterNo,
      'Company Code': r.companyCode,
      'Company Name': r.companyName,
      'Invoice No': r.invoiceNo,
      'Invoice Date': r.invoiceDate,
      'Invoice Amount (₹)': r.invoiceAmount,
      'Running Total (₹)': r.runningTotal,
      'No. of Days Pending': r.daysPending,
      'Assistant Section': r.assistantSection,
      'Status': r.status,
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DB_Master_521');
    XLSX.writeFile(wb, `DB_Master_521_Bills.xlsx`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: '100%', padding: '0.85rem 1rem', backgroundColor: '#f1f5f9', overflowY: 'auto' }}>
      {/* Header Banner */}
      <div style={{ background: 'linear-gradient(135deg, #0f294a 0%, #1d4ed8 100%)', color: '#ffffff', borderRadius: '0.75rem', padding: '0.85rem 1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: '0 4px 12px rgba(15, 41, 74, 0.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ position: 'relative', backgroundColor: 'rgba(255,255,255,0.16)', padding: '0.5rem', borderRadius: '0.55rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <Database size={24} color="#ffffff" />
            <Clock size={12} color="#0f294a" style={{ position: 'absolute', right: 3, bottom: 3, backgroundColor: '#ffffff', borderRadius: '50%' }} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900' }}>DB MASTER — Standalone Registry (521 Bills)</h2>
              <span style={{ fontSize: '0.68rem', fontWeight: '900', backgroundColor: '#16a34a', color: '#ffffff', padding: '0.15rem 0.55rem', borderRadius: '999px' }}>
                Auto Save • Isolated Dataset
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#dbeafe', fontWeight: '600', marginTop: '0.15rem' }}>
              Exact 521 Records Only • Independent from SQL / External DB / Previous Uploads
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadExcel}
          style={{ padding: '0.48rem 0.95rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', boxShadow: '0 2px 6px rgba(5, 150, 105, 0.35)' }}
        >
          <Download size={15} /> Download Excel ({filteredRows.length})
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #0f294a', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL BILLS (DB MASTER)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0f172a' }}>{summary.totalCount}</div>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #2563eb', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL INVOICE AMOUNT</div>
          <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#1d4ed8' }}>₹{summary.totalAmount.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderLeft: '4px solid #1d4ed8', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#1e40af' }}>B1 (ASSISTANT-1)</div>
          <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#1e3a8a' }}>{summary.b1Count} Bills • ₹{summary.b1Amount.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderLeft: '4px solid #059669', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#065f46' }}>B4 (CMCHIS)</div>
          <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#047857' }}>{summary.b4Count} Bills • ₹{summary.b4Amount.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Search & Section Filter Bar */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.55rem', padding: '0.5rem 0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Sl.No, Bill Register No, Company Code, Company Name, Invoice No..."
            style={{ width: '100%', padding: '0.42rem 0.7rem 0.42rem 2rem', borderRadius: '0.4rem', border: '1.5px solid #cbd5e1', fontSize: '0.82rem' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `All (${summary.totalCount})` },
            { id: 'B1', label: `B1 Assistant-1 (${summary.b1Count})` },
            { id: 'B4', label: `B4 CMCHIS (${summary.b4Count})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setSectionFilter(btn.id)}
              style={{
                padding: '0.32rem 0.7rem',
                borderRadius: '0.38rem',
                border: sectionFilter === btn.id ? 'none' : '1px solid #cbd5e1',
                backgroundColor: sectionFilter === btn.id ? '#1e3a8a' : '#f8fafc',
                color: sectionFilter === btn.id ? '#ffffff' : '#334155',
                fontWeight: '800',
                fontSize: '0.76rem',
                cursor: 'pointer',
              }}
            >
              {btn.label}
            </button>
          ))}
          <span style={{ fontSize: '0.76rem', fontWeight: '800', color: '#475569', marginLeft: '0.35rem' }}>
            Showing {filteredRows.length} • ₹{filteredAmount.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Standalone 521 Records Table */}
      <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '0.6rem', overflow: 'auto', flex: '1 1 auto', minHeight: '420px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: '#0f294a', color: '#ffffff' }}>
            <tr>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Sl.No</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Bill Register No</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Company Code</th>
              <th style={{ padding: '0.55rem 0.55rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Company Name</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Invoice No</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Invoice Date</th>
              <th style={{ padding: '0.55rem 0.55rem', textAlign: 'right', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Invoice Amount (₹)</th>
              <th style={{ padding: '0.55rem 0.55rem', textAlign: 'right', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Running Total (₹)</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>No. of Days Pending</th>
              <th style={{ padding: '0.55rem 0.5rem', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Assistant Section</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'center' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontWeight: '700' }}>
                  No matching records found in DB Master (521).
                </td>
              </tr>
            ) : (
              filteredRows.map((r, idx) => (
                <tr key={r.slNo} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center', fontWeight: '700', color: '#475569' }}>{r.slNo}</td>
                  <td style={{ padding: '0.38rem 0.5rem', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>{r.billRegisterNo}</td>
                  <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center' }}>
                    <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '0.1rem 0.42rem', borderRadius: '0.28rem', fontWeight: '800', fontSize: '0.73rem' }}>
                      {r.companyCode}
                    </span>
                  </td>
                  <td style={{ padding: '0.38rem 0.55rem', fontWeight: '700', color: '#1e293b' }}>{r.companyName}</td>
                  <td style={{ padding: '0.38rem 0.5rem', fontWeight: '800', color: '#1d4ed8', whiteSpace: 'nowrap' }}>{r.invoiceNo}</td>
                  <td style={{ padding: '0.38rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap', color: '#334155' }}>{r.invoiceDate}</td>
                  <td style={{ padding: '0.38rem 0.55rem', textAlign: 'right', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                    ₹{r.invoiceAmount.toLocaleString('en-IN')}
                  </td>
                  <td style={{ padding: '0.38rem 0.55rem', textAlign: 'right', fontWeight: '700', color: '#4338ca', whiteSpace: 'nowrap' }}>
                    ₹{r.runningTotal.toLocaleString('en-IN')}
                  </td>
                  <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center', fontWeight: '800', color: r.daysPending > 300 ? '#b91c1c' : '#0f766e' }}>
                    {r.daysPending}
                  </td>
                  <td style={{ padding: '0.38rem 0.5rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '0.12rem 0.48rem',
                        borderRadius: '999px',
                        fontSize: '0.7rem',
                        fontWeight: '800',
                        backgroundColor: r.assistantSection.includes('B4') ? '#d1fae5' : '#dbeafe',
                        color: r.assistantSection.includes('B4') ? '#065f46' : '#1e40af',
                      }}
                    >
                      {r.assistantSection}
                    </span>
                  </td>
                  <td style={{ padding: '0.38rem 0.45rem', textAlign: 'center' }}>
                    <span style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '0.12rem 0.45rem', borderRadius: '0.3rem', fontSize: '0.7rem', fontWeight: '800' }}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Verification Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.5rem', padding: '0.45rem 0.85rem', fontSize: '0.76rem', fontWeight: '700', color: '#334155' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#15803d' }}>
          <ShieldCheck size={15} /> Standalone DB Master Dataset Loaded (521 Verified Records • Zero External SQL / DB Dependency)
        </span>
        <span>Grand Total: ₹{summary.totalAmount.toLocaleString('en-IN')}</span>
      </div>
    </div>
  );
}
