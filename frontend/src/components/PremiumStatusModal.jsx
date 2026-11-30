import React, { useEffect, useRef } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, ShieldCheck, Check, Info } from 'lucide-react';

/**
 * Reusable Premium Glassmorphism Modal for Success, Warning, Error, and Confirmation messages.
 * Closes ONLY when the user explicitly clicks the action button or presses Enter (never on backdrop click).
 */
export default function PremiumStatusModal({
  isOpen,
  variant = 'success', // 'success' | 'warning' | 'error' | 'confirm'
  title = 'Successfully Forwarded!',
  subtitle = 'All selected bills have been forwarded successfully.',
  statusBadge = 'COMPLETED',
  stats = null, // { totalSelected, forwarded, failed, destination }
  confirmationStrip = 'All records safely forwarded',
  detailsList = [],
  confirmLabel = 'OK – CONTINUE',
  cancelLabel = 'CANCEL',
  secondaryAction = null, // { label, sublabel, onClick }
  onConfirm,
  onCancel,
}) {
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 30);

    const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onConfirm === 'function') onConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, onConfirm]);

  if (!isOpen) return null;

  const palette = {
    success: {
      haloBg: '#dcfce7',
      iconColor: '#16a34a',
      titleColor: '#166534',
      badgeBg: '#dcfce7',
      badgeColor: '#15803d',
      stripBg: '#ecfdf5',
      stripColor: '#166534',
      btnBg: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
      btnHoverShadow: '0 10px 24px -4px rgba(21, 128, 61, 0.45)',
      Icon: CheckCircle2,
    },
    warning: {
      haloBg: '#fef3c7',
      iconColor: '#d97706',
      titleColor: '#92400e',
      badgeBg: '#fef3c7',
      badgeColor: '#b45309',
      stripBg: '#fffbeb',
      stripColor: '#92400e',
      btnBg: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
      btnHoverShadow: '0 10px 24px -4px rgba(217, 119, 6, 0.42)',
      Icon: AlertTriangle,
    },
    error: {
      haloBg: '#fee2e2',
      iconColor: '#dc2626',
      titleColor: '#991b1b',
      badgeBg: '#fee2e2',
      badgeColor: '#b91c1c',
      stripBg: '#fef2f2',
      stripColor: '#991b1b',
      btnBg: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
      btnHoverShadow: '0 10px 24px -4px rgba(220, 38, 38, 0.42)',
      Icon: XCircle,
    },
    confirm: {
      haloBg: '#dbeafe',
      iconColor: '#2563eb',
      titleColor: '#1e3a8a',
      badgeBg: '#dbeafe',
      badgeColor: '#1d4ed8',
      stripBg: '#eff6ff',
      stripColor: '#1e40af',
      btnBg: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
      btnHoverShadow: '0 10px 24px -4px rgba(37, 99, 235, 0.42)',
      Icon: Info,
    },
  }[variant] || {
    haloBg: '#dcfce7',
    iconColor: '#16a34a',
    titleColor: '#166534',
    badgeBg: '#dcfce7',
    badgeColor: '#15803d',
    stripBg: '#ecfdf5',
    stripColor: '#166534',
    btnBg: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
    btnHoverShadow: '0 10px 24px -4px rgba(21, 128, 61, 0.45)',
    Icon: CheckCircle2,
  };

  const StatusIcon = palette.Icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-status-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        backgroundColor: 'rgba(15, 23, 42, 0.42)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        animation: 'psmFadeIn 0.22s ease-out forwards',
      }}
    >
      <style>{`
        @keyframes psmFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes psmScaleIn {
          0% { opacity: 0; transform: scale(0.9) translateY(12px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes psmIconPop {
          0% { opacity: 0; transform: scale(0.5); }
          70% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: '470px',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderRadius: '20px',
          border: '1px solid rgba(255, 255, 255, 0.85)',
          boxShadow: '0 25px 60px -12px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(148, 163, 184, 0.14)',
          padding: '2rem 1.75rem 1.65rem',
          textAlign: 'center',
          animation: 'psmScaleIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
      >
        {/* Animated Status Icon */}
        <div
          style={{
            width: '74px',
            height: '74px',
            borderRadius: '50%',
            backgroundColor: palette.haloBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1rem',
            animation: 'psmIconPop 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        >
          <StatusIcon size={36} color={palette.iconColor} strokeWidth={2.4} />
        </div>

        {/* Heading */}
        <h2
          id="premium-status-modal-title"
          style={{
            margin: '0 0 0.4rem',
            fontSize: '1.48rem',
            fontWeight: '800',
            color: palette.titleColor,
            letterSpacing: '-0.015em',
          }}
        >
          {title}
        </h2>

        {/* Subtitle */}
        {subtitle && (
          <p
            style={{
              margin: '0 0 0.8rem',
              fontSize: '0.9rem',
              color: '#64748b',
              fontWeight: '500',
              lineHeight: 1.45,
            }}
          >
            {subtitle}
          </p>
        )}

        {/* Status Badge */}
        {statusBadge && (
          <div style={{ marginBottom: '1.25rem' }}>
            <span
              style={{
                display: 'inline-block',
                backgroundColor: palette.badgeBg,
                color: palette.badgeColor,
                fontSize: '0.76rem',
                fontWeight: '800',
                letterSpacing: '0.06em',
                padding: '0.28rem 0.9rem',
                borderRadius: '9999px',
                textTransform: 'uppercase',
              }}
            >
              {statusBadge}
            </span>
          </div>
        )}

        {/* Divider */}
        <div style={{ height: '1px', backgroundColor: '#e2e8f0', margin: '0 0 1.2rem' }} />

        {/* 2x2 Bill Statistics Grid */}
        {stats && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.1rem',
              textAlign: 'left',
            }}
          >
            <div style={{ backgroundColor: '#eff6ff', borderRadius: '14px', padding: '0.85rem 1rem', border: '1px solid #dbeafe' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>
                Total Selected
              </div>
              <div style={{ fontSize: '1.55rem', fontWeight: '800', color: '#1d4ed8', lineHeight: 1.15 }}>
                {stats.totalSelected ?? 0}
              </div>
            </div>

            <div style={{ backgroundColor: '#ecfdf5', borderRadius: '14px', padding: '0.85rem 1rem', border: '1px solid #d1fae5' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>
                Successfully Forwarded
              </div>
              <div style={{ fontSize: '1.55rem', fontWeight: '800', color: '#15803d', lineHeight: 1.15 }}>
                {stats.forwarded ?? 0}
              </div>
            </div>

            <div style={{ backgroundColor: '#fef2f2', borderRadius: '14px', padding: '0.85rem 1rem', border: '1px solid #fee2e2' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>
                Failed
              </div>
              <div style={{ fontSize: '1.55rem', fontWeight: '800', color: '#dc2626', lineHeight: 1.15 }}>
                {stats.failed ?? 0}
              </div>
            </div>

            <div style={{ backgroundColor: '#f5f3ff', borderRadius: '14px', padding: '0.85rem 1rem', border: '1px solid #ede9fe' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#475569', marginBottom: '0.3rem' }}>
                Destination
              </div>
              <div style={{ fontSize: '0.98rem', fontWeight: '800', color: '#0f172a', lineHeight: 1.25, wordBreak: 'break-word' }}>
                {stats.destination || '—'}
              </div>
            </div>
          </div>
        )}

        {/* Optional Details List (e.g. blocked duplicate reasons) */}
        {Array.isArray(detailsList) && detailsList.length > 0 && (
          <div
            style={{
              textAlign: 'left',
              backgroundColor: '#fff7ed',
              border: '1px solid #fed7aa',
              borderRadius: '12px',
              padding: '0.65rem 0.85rem',
              marginBottom: '1rem',
              maxHeight: '110px',
              overflowY: 'auto',
              fontSize: '0.76rem',
              color: '#9a3412',
              lineHeight: 1.45,
            }}
          >
            {detailsList.map((line, i) => (
              <div key={i} style={{ marginBottom: i < detailsList.length - 1 ? '0.25rem' : 0 }}>
                {line}
              </div>
            ))}
          </div>
        )}

        {/* Confirmation Strip */}
        {confirmationStrip && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              backgroundColor: palette.stripBg,
              color: palette.stripColor,
              borderRadius: '12px',
              padding: '0.7rem 1rem',
              marginBottom: '1.15rem',
              fontSize: '0.88rem',
              fontWeight: '700',
            }}
          >
            <ShieldCheck size={17} color={palette.iconColor} />
            <span>{confirmationStrip}</span>
          </div>
        )}

        {/* Optional Clickable Secondary Action Card (e.g. Open Dashboard for already-existing duplicate bills) */}
        {secondaryAction && typeof secondaryAction.onClick === 'function' && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.2rem',
              padding: '0.78rem 1rem',
              marginBottom: '0.85rem',
              borderRadius: '14px',
              border: '2px solid #f59e0b',
              background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
              color: '#92400e',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.22)',
              transition: 'transform 0.15s ease',
            }}
          >
            <span style={{ fontSize: '0.94rem', fontWeight: '900', color: '#92400e' }}>
              {secondaryAction.label}
            </span>
            {secondaryAction.sublabel && (
              <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#b45309' }}>
                {secondaryAction.sublabel}
              </span>
            )}
          </button>
        )}

        {/* Action Button(s) */}
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          {variant === 'confirm' && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              style={{
                flex: 1,
                padding: '0.88rem 1.2rem',
                borderRadius: '9999px',
                border: '1.5px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                fontSize: '0.94rem',
                fontWeight: '800',
                cursor: 'pointer',
                letterSpacing: '0.03em',
              }}
            >
              {cancelLabel}
            </button>
          )}
          <button
            ref={confirmBtnRef}
            type="button"
            autoFocus
            onClick={onConfirm}
            style={{
              flex: 1,
              width: '100%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              padding: '0.92rem 1.4rem',
              borderRadius: '9999px',
              border: 'none',
              background: palette.btnBg,
              color: '#ffffff',
              fontSize: '0.96rem',
              fontWeight: '800',
              letterSpacing: '0.04em',
              cursor: 'pointer',
              boxShadow: palette.btnHoverShadow,
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
          >
            <Check size={18} strokeWidth={2.8} />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
