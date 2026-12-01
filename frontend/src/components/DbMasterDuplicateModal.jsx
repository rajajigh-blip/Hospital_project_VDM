import React, { useEffect, useRef } from 'react';
import { Database, AlertTriangle, FileText, ClipboardList, Users, Info, X } from 'lucide-react';

export default function DbMasterDuplicateModal({ isOpen, match, onClose }) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => closeBtnRef.current?.focus(), 30);
    const onKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onClose === 'function') onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !match) return null;

  const isFwd = String(match.status || '').toLowerCase() === 'forwarded';

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        backgroundColor: 'rgba(15, 23, 42, 0.52)',
        backdropFilter: 'blur(6px)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '500px',
          backgroundColor: '#ffffff',
          borderRadius: '18px',
          border: '2.5px solid #dc2626',
          boxShadow: '0 24px 55px rgba(15, 23, 42, 0.35)',
          overflow: 'hidden',
        }}
      >
        {/* Top Navy Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #002060 0%, #0b3580 100%)',
            padding: '0.85rem 1.2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            color: '#ffffff',
          }}
        >
          <Database size={32} color="#ffffff" strokeWidth={2.1} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '1.08rem', fontWeight: '900', letterSpacing: '0.01em', lineHeight: 1.2 }}>
              DB MASTER – Auto Save Registry
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: '800', color: '#fde047', marginTop: '0.1rem' }}>
              (முதலில் சரிபார்க்கப்பட்டது)
            </div>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '1.15rem 1.35rem 1.25rem', textAlign: 'center' }}>
          {/* Red Triangle Warning Icon */}
          <div
            style={{
              width: '68px',
              height: '68px',
              borderRadius: '50%',
              backgroundColor: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 0.75rem',
            }}
          >
            <AlertTriangle size={36} color="#dc2626" fill="#dc2626" stroke="#ffffff" strokeWidth={1.8} />
          </div>

          {/* Pink Duplicate Title Pill */}
          <div
            style={{
              backgroundColor: '#fecdd3',
              color: '#991b1b',
              fontSize: '1.08rem',
              fontWeight: '900',
              padding: '0.45rem 1rem',
              borderRadius: '999px',
              marginBottom: '0.65rem',
            }}
          >
            Duplicate Bill – பதிவு ஏற்கனவே உள்ளது
          </div>

          {/* Blue Sub-Banner */}
          <div
            style={{
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#0f172a',
              fontSize: '0.88rem',
              fontWeight: '700',
              padding: '0.55rem 0.85rem',
              borderRadius: '10px',
              marginBottom: '0.85rem',
              lineHeight: 1.4,
            }}
          >
            <span style={{ color: '#1e3a8a', fontWeight: '900' }}>DB MASTER – Auto Save Registry</span>-ல் இந்த Invoice Number ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது.
          </div>

          {/* 4-Row Details Table */}
          <div
            style={{
              border: '1.5px solid #cbd5e1',
              borderRadius: '10px',
              overflow: 'hidden',
              marginBottom: '0.85rem',
              textAlign: 'left',
              fontSize: '0.92rem',
            }}
          >
            {[
              { Icon: FileText, label: 'Invoice Number', value: match.invoiceNo || '—', isStatus: false },
              { Icon: ClipboardList, label: 'Bill Register Number', value: match.billRegisterNo || '—', isStatus: false },
              { Icon: Users, label: 'Assistant / Section', value: match.assistantSection || 'Pending', isStatus: false },
              { Icon: Database, label: 'Status', value: match.status || 'Pending', isStatus: true },
            ].map((row, idx) => (
              <div
                key={row.label}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 16px 1fr',
                  alignItems: 'center',
                  borderBottom: idx < 3 ? '1px solid #e2e8f0' : 'none',
                }}
              >
                <div
                  style={{
                    backgroundColor: '#f0f7ff',
                    padding: '0.5rem 0.75rem',
                    fontWeight: '800',
                    color: '#0f172a',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <row.Icon size={16} color="#1e3a8a" />
                  <span>{row.label}</span>
                </div>
                <div style={{ textAlign: 'center', fontWeight: '900', color: '#334155', backgroundColor: '#ffffff' }}>:</div>
                <div style={{ padding: '0.5rem 0.75rem', backgroundColor: '#ffffff' }}>
                  {row.isStatus ? (
                    <span
                      style={{
                        display: 'inline-block',
                        backgroundColor: isFwd ? '#dcfce7' : '#fef08a',
                        color: isFwd ? '#166534' : '#991b1b',
                        fontWeight: '900',
                        padding: '0.14rem 0.75rem',
                        borderRadius: '999px',
                        fontSize: '0.86rem',
                      }}
                    >
                      {row.value}
                    </span>
                  ) : (
                    <span style={{ fontWeight: '900', color: '#b91c1c', fontSize: '0.96rem' }}>{row.value}</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Yellow Info Notice */}
          <div
            style={{
              backgroundColor: '#fef9c3',
              border: '1.5px solid #fde047',
              borderRadius: '10px',
              padding: '0.6rem 0.85rem',
              marginBottom: '0.95rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              textAlign: 'left',
              color: '#0f172a',
              fontSize: '0.84rem',
              fontWeight: '800',
              lineHeight: 1.45,
            }}
          >
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: '#1d4ed8', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Info size={16} />
            </div>
            <span>
              இந்த Invoice-ஐ மீண்டும் பதிவு (Save) செய்ய முடியாது. தயவுசெய்து விவரங்களை சரிபார்த்து, வேறு Invoice Number-ஐ உள்ளிடவும்.
            </span>
          </div>

          {/* Red Close Button */}
          <button
            ref={closeBtnRef}
            type="button"
            autoFocus
            onClick={onClose}
            style={{
              width: '100%',
              padding: '0.72rem 1.2rem',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
              color: '#ffffff',
              fontSize: '1rem',
              fontWeight: '900',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: '0 6px 16px rgba(220, 38, 38, 0.35)',
            }}
          >
            <X size={19} strokeWidth={3} />
            <span>மூடு / சரி (Close)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
