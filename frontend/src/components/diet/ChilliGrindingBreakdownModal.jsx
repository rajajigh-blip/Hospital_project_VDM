import React from 'react';
import * as XLSX from 'xlsx';
import { X, Printer, FileSpreadsheet, Check, Building2, Package } from 'lucide-react';
import {
  calculateChilliGrindingSupplies,
  TOTAL_SET_WEIGHT_KG
} from '../../utils/chilliGrindingHelper';

export default function ChilliGrindingBreakdownModal({
  isOpen,
  onClose,
  selectedDate,
  setCount,
  onSetCountChange
}) {
  if (!isOpen) return null;

  const currentCount = Math.max(1, parseInt(setCount, 10) || 1);
  const data = calculateChilliGrindingSupplies(currentCount);

  const formattedDate = selectedDate ? selectedDate.split('-').reverse().join('-') : '';

  // Export to Excel
  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const wsData = [
        ['அரசு மருத்துவமனை, விருத்தாசலம் - கடலூர் மாவட்டம்'],
        ['GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT'],
        ['மிளகாய் அறவை – செட் அடிப்படையிலான கொள்முதல் அறிக்கை (CHILLI GRINDING SET REPORT)'],
        [`தேதி (Date): ${formattedDate}`, `தேர்வு செய்யப்பட்ட செட் (Selected Sets): ${currentCount} Set(s)`],
        [`மொத்த எடை (Total Weight): ${data.totalKgFormatted} Kg`, `Contractor 1 (Srinivasan B): ${data.contractor1TotalFormatted} Kg`, `Contractor 2 (Jamunali JM): ${data.contractor2TotalFormatted} Kg`],
        [],
        ['--- ஒப்பந்ததாரர் குறியீடு 1: Srinivasan B (4 பொருட்கள்) ---'],
        ['Sl.No', 'பொருளின் பெயர் (Item Name)', 'ஆங்கிலப் பெயர் (English Name)', 'அடிப்படை அளவு (Base Qty)', 'கழிவு அளவு (Wastage Qty)', '1 செட் அளவு (1 Set Total)', `மொத்த அளவு (${currentCount} Sets)`, 'Unit', 'ஒப்பந்ததாரர்']
      ];

      data.contractor1Items.forEach((it, idx) => {
        wsData.push([
          idx + 1,
          it.itemName,
          it.itemNameEn,
          it.baseQty.toFixed(3),
          it.wastageQty > 0 ? it.wastageQty.toFixed(3) : '0.000',
          it.totalQtyPerSet.toFixed(3),
          it.supplyFormatted,
          it.unit,
          it.contractorName
        ]);
      });

      wsData.push([
        '',
        'Srinivasan B Subtotal:',
        '',
        '',
        '',
        (20.063).toFixed(3),
        data.contractor1TotalFormatted,
        'Kg',
        'Contractor 1'
      ]);

      wsData.push([]);
      wsData.push(['--- ஒப்பந்ததாரர் குறியீடு 2: Jamunali JM (2 பொருட்கள்) ---']);
      wsData.push(['Sl.No', 'பொருளின் பெயர் (Item Name)', 'ஆங்கிலப் பெயர் (English Name)', 'அடிப்படை அளவு (Base Qty)', 'கழிவு அளவு (Wastage Qty)', '1 செட் அளவு (1 Set Total)', `மொத்த அளவு (${currentCount} Sets)`, 'Unit', 'ஒப்பந்ததாரர்']);

      data.contractor2Items.forEach((it, idx) => {
        wsData.push([
          idx + 1,
          it.itemName,
          it.itemNameEn,
          it.baseQty.toFixed(3),
          it.wastageQty > 0 ? it.wastageQty.toFixed(3) : '0.000',
          it.totalQtyPerSet.toFixed(3),
          it.supplyFormatted,
          it.unit,
          it.contractorName
        ]);
      });

      wsData.push([
        '',
        'Jamunali JM Subtotal:',
        '',
        '',
        '',
        (2.000).toFixed(3),
        data.contractor2TotalFormatted,
        'Kg',
        'Contractor 2'
      ]);

      wsData.push([]);
      wsData.push([
        'GRAND TOTAL (மிளகாய் அறவை மொத்தம்):',
        '',
        '',
        '',
        '',
        TOTAL_SET_WEIGHT_KG.toFixed(3),
        data.totalKgFormatted,
        'Kg',
        'All Suppliers'
      ]);

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws['!cols'] = [
        { wch: 8 },
        { wch: 32 },
        { wch: 28 },
        { wch: 16 },
        { wch: 16 },
        { wch: 18 },
        { wch: 18 },
        { wch: 8 },
        { wch: 20 }
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Chilli Grinding Set');
      XLSX.writeFile(wb, `Chilli_Grinding_Set_${currentCount}Sets_${selectedDate}.xlsx`);
    } catch (e) {
      console.error('Error generating Chilli Grinding Excel', e);
      alert('Error exporting Excel: ' + e.message);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(3px)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '960px',
          maxHeight: '94vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
          overflow: 'hidden',
          border: '1.5px solid #cbd5e1'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1rem 1.5rem',
            backgroundColor: '#0f3b8c',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2px solid #0b2d6b'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Package size={24} style={{ color: '#fbbf24' }} />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
                மிளகாய் அறவை – செட் அடிப்படையிலான கொள்முதல் அறிக்கை
              </h3>
              <div style={{ fontSize: '0.825rem', color: '#cbd5e1', marginTop: '2px' }}>
                Chilli Grinding Set - 6 Items / Multi-Supplier Procurement Breakdown | Date: {formattedDate}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              cursor: 'pointer',
              padding: '0.4rem',
              borderRadius: '6px'
            }}
            title="Close"
          >
            <X size={22} />
          </button>
        </div>

        {/* Set Selector Controls Bar (Interactive) */}
        <div
          className="no-print"
          style={{
            backgroundColor: '#f8fafc',
            padding: '0.85rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
              தேவையான செட் எண்ணிக்கை (Select Sets):
            </span>
            {[1, 2, 3].map((num) => {
              const isSelected = currentCount === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onSetCountChange && onSetCountChange(num)}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '7px',
                    border: isSelected ? '2px solid #dc2626' : '1px solid #cbd5e1',
                    backgroundColor: isSelected ? '#dc2626' : '#ffffff',
                    color: isSelected ? '#ffffff' : '#334155',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    boxShadow: isSelected ? '0 2px 4px rgba(220, 38, 38, 0.25)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {num} Set ({ (TOTAL_SET_WEIGHT_KG * num).toFixed(3) } Kg)
                </button>
              );
            })}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Custom:</span>
              <input
                type="number"
                min="1"
                max="20"
                value={currentCount}
                onChange={(e) => onSetCountChange && onSetCountChange(Math.max(1, parseInt(e.target.value, 10) || 1))}
                style={{
                  width: '60px',
                  padding: '0.35rem 0.5rem',
                  borderRadius: '5px',
                  border: '1.5px solid #cbd5e1',
                  textAlign: 'center',
                  fontWeight: 700,
                  fontSize: '0.9rem'
                }}
              />
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Sets</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                padding: '0.45rem 0.9rem',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
              title="Print A4 Sheet"
            >
              <Printer size={16} /> A4 Print
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                border: 'none',
                padding: '0.45rem 0.9rem',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
              title="Export to Excel"
            >
              <FileSpreadsheet size={16} /> Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flexGrow: 1 }} className="printable-chilli-report">
          {/* Summary Metric Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
            <div style={{ backgroundColor: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '8px', padding: '0.85rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase' }}>
                மொத்த எடை (Total Weight)
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#1e3a8a', marginTop: '2px' }}>
                {data.totalKgFormatted} <span style={{ fontSize: '0.9rem' }}>Kg</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                ({currentCount} Set × {TOTAL_SET_WEIGHT_KG} Kg/Set)
              </div>
            </div>

            <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: '8px', padding: '0.85rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
                Contractor 1: Srinivasan B
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#14532d', marginTop: '2px' }}>
                {data.contractor1TotalFormatted} <span style={{ fontSize: '0.9rem' }}>Kg</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                4 பொருட்கள் (மிளகாய், மல்லி, மிளகு, மஞ்சள்)
              </div>
            </div>

            <div style={{ backgroundColor: '#fdf4ff', border: '1.5px solid #f5d0fe', borderRadius: '8px', padding: '0.85rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#86198f', textTransform: 'uppercase' }}>
                Contractor 2: Jamunali JM
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#701a75', marginTop: '2px' }}>
                {data.contractor2TotalFormatted} <span style={{ fontSize: '0.9rem' }}>Kg</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                2 பொருட்கள் (சீரகம், வெந்தயம்)
              </div>
            </div>
          </div>

          {/* TABLE 1: Contractor 1 - Srinivasan B */}
          <div style={{ marginBottom: '1.5rem', border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#2563eb', color: '#ffffff', padding: '0.65rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                🏢 Contractor Code 1: Srinivasan B (4 பொருட்கள்)
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                Subtotal: {data.contractor1TotalFormatted} Kg
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '40px' }}>Sl</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'left' }}>பொருளின் பெயர் (Item Name)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>அடிப்படை (Base)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>கழிவு (Wastage)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '95px' }}>1 செட் அளவு</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '110px', backgroundColor: '#eff6ff', color: '#1e40af', fontWeight: 800 }}>
                    {currentCount} செட் அளவு
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '60px' }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {data.contractor1Items.map((item, idx) => (
                  <tr key={item.itemId || idx} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.itemName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.itemNameEn}</div>
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>{item.baseQty.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', color: item.wastageQty > 0 ? '#dc2626' : '#64748b', fontWeight: item.wastageQty > 0 ? 700 : 400 }}>
                      {item.wastageQty > 0 ? item.wastageQty.toFixed(3) : '—'}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.totalQtyPerSet.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#1e3a8a', backgroundColor: '#f0f9ff' }}>
                      {item.supplyFormatted}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.unit}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#eff6ff', fontWeight: 800, borderTop: '2px solid #2563eb' }}>
                  <td colSpan="5" style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.8rem', textAlign: 'right', color: '#1e40af' }}>
                    Contractor 1 (Srinivasan B) Subtotal:
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#1e3a8a', fontSize: '1rem' }}>
                    {data.contractor1TotalFormatted}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>Kg</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* TABLE 2: Contractor 2 - Jamunali JM */}
          <div style={{ marginBottom: '1.5rem', border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#0284c7', color: '#ffffff', padding: '0.65rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                🏢 Contractor Code 2: Jamunali JM (2 பொருட்கள்)
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                Subtotal: {data.contractor2TotalFormatted} Kg
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '40px' }}>Sl</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'left' }}>பொருளின் பெயர் (Item Name)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>அடிப்படை (Base)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '90px' }}>கழிவு (Wastage)</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '95px' }}>1 செட் அளவு</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '110px', backgroundColor: '#f0f9ff', color: '#0369a1', fontWeight: 800 }}>
                    {currentCount} செட் அளவு
                  </th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.55rem', textAlign: 'center', width: '60px' }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {data.contractor2Items.map((item, idx) => (
                  <tr key={item.itemId || idx} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.itemName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.itemNameEn}</div>
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center' }}>{item.baseQty.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', color: '#64748b' }}>—</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.totalQtyPerSet.toFixed(3)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#0369a1', backgroundColor: '#f0f9ff' }}>
                      {item.supplyFormatted}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{item.unit}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#f0f9ff', fontWeight: 800, borderTop: '2px solid #0284c7' }}>
                  <td colSpan="5" style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.8rem', textAlign: 'right', color: '#0369a1' }}>
                    Contractor 2 (Jamunali JM) Subtotal:
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#0369a1', fontSize: '1rem' }}>
                    {data.contractor2TotalFormatted}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>Kg</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* COMBINED GRAND TOTAL ROW */}
          <div style={{ backgroundColor: '#fef2f2', border: '2px solid #ef4444', borderRadius: '8px', padding: '0.85rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '1.05rem' }}>
                மொத்த மிளகாய் அறவை கொள்முதல் (Grand Total - {currentCount} Sets):
              </div>
              <div style={{ fontSize: '0.8rem', color: '#7f1d1d' }}>
                Srinivasan B: {data.contractor1TotalFormatted} Kg + Jamunali JM: {data.contractor2TotalFormatted} Kg
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 900, color: '#dc2626', fontSize: '1.5rem' }}>
                {data.totalKgFormatted} <span style={{ fontSize: '1rem' }}>Kg</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="no-print"
          style={{
            padding: '0.85rem 1.5rem',
            backgroundColor: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.55rem 1.25rem',
              backgroundColor: '#334155',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            மூடு (Close)
          </button>
        </div>
      </div>
    </div>
  );
}
