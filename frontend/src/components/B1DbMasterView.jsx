import React, { useState, useMemo } from 'react';
import { Layers, Search, Download, ShieldCheck, ArrowLeft } from 'lucide-react';
import * as XLSX from 'xlsx';
import { B1_DB_MASTER_RECORDS } from '../data/b1DbMasterRecords';

export default function B1DbMasterView({ onBack }) {
  const [searchTerm, setSearchTerm] = useState('');

  const records = B1_DB_MASTER_RECORDS;

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      Object.values(r || {}).some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [records, searchTerm]);

  const totalAmount = useMemo(
    () => filteredRows.reduce((s, r) => s + (Number(r.invoiceAmount || r.amount) || 0), 0),
    [filteredRows]
  );

  const handleDownloadExcel = () => {
    const headers = [
      'Sl.No', 'Bill Register No', 'Company Code', 'Company Name',
      'Invoice No', 'Invoice Date', 'Invoice Amount (₹)', 'Running Total (₹)',
      'No. of Days Pending', 'Assistant Section', 'Status'
    ];
    const ws = filteredRows.length > 0
      ? XLSX.utils.json_to_sheet(filteredRows)
      : XLSX.utils.aoa_to_sheet([headers]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'B1_DB_Master');
    XLSX.writeFile(wb, 'B1_DB_Master.xlsx');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: '100%', padding: '0.85rem 1rem', backgroundColor: '#f1f5f9', overflowY: 'auto' }}>
      {/* Navy Header Banner */}
      <div style={{ background: 'linear-gradient(135deg, #162d6e 0%, #1e3a8a 100%)', color: '#ffffff', borderRadius: '0.75rem', padding: '0.85rem 1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: '0 4px 12px rgba(22, 45, 110, 0.22)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ backgroundColor: 'rgba(255,255,255,0.18)', width: '44px', height: '44px', borderRadius: '0.75rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Layers size={24} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#ffffff' }}>B1 DB Master ({records.length} Bills)</h2>
              <span style={{ fontSize: '0.68rem', fontWeight: '900', backgroundColor: '#0284c7', color: '#ffffff', padding: '0.15rem 0.55rem', borderRadius: '999px' }}>
                Dedicated Empty DB
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#dbeafe', fontWeight: '600', marginTop: '0.15rem' }}>
              Independent Empty Database • Zero Records Copied from Existing Databases
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              style={{ padding: '0.45rem 0.85rem', borderRadius: '0.45rem', border: '1px solid rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
            >
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadExcel}
            style={{ padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Download size={15} /> Download Excel ({filteredRows.length})
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #1e3a8a', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL BILLS (B1 DB MASTER)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0f172a' }}>{records.length}</div>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #2563eb', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748b' }}>TOTAL INVOICE AMOUNT</div>
          <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#1d4ed8' }}>₹{totalAmount.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderLeft: '4px solid #64748b', borderRadius: '0.55rem', padding: '0.6rem 0.85rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#475569' }}>DATABASE STATUS</div>
          <div style={{ fontSize: '1rem', fontWeight: '900', color: '#0f172a' }}>Empty (Ready)</div>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.55rem', padding: '0.5rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search B1 DB Master records..."
            style={{ width: '100%', padding: '0.42rem 0.7rem 0.42rem 2rem', borderRadius: '0.4rem', border: '1.5px solid #cbd5e1', fontSize: '0.82rem' }}
          />
        </div>
      </div>

      {/* Empty B1 DB Master Table */}
      <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '0.6rem', overflow: 'auto', flex: '1 1 auto', minHeight: '340px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: '#162d6e', color: '#ffffff' }}>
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
                <td colSpan={11} style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#475569' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '52px', height: '52px', borderRadius: '14px', backgroundColor: '#1e3a8a', marginBottom: '0.65rem' }}>
                    <Layers size={28} color="#ffffff" />
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.3rem' }}>
                    B1 DB Master — Empty Database (0 Records)
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: '600', color: '#64748b' }}>
                    புதிய Empty Database உருவாக்கப்பட்டுள்ளது. இதில் ஆரம்பத்தில் எந்தப் பதிவுகளும் இல்லை (வேறு Database-லிருந்து எந்தத் தரவும் நகலெடுக்கப்படவில்லை).
                  </div>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Footer Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.5rem', padding: '0.45rem 0.85rem', fontSize: '0.76rem', fontWeight: '700', color: '#334155' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#1e3a8a' }}>
          <ShieldCheck size={15} /> B1 DB Master • Dedicated Empty Standalone Database (0 Records)
        </span>
        <span>Grand Total: ₹0</span>
      </div>
    </div>
  );
}
