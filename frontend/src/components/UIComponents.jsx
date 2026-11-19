import React, { useEffect } from 'react';
import { X, Check, AlertTriangle } from 'lucide-react';

export const SuccessModal = ({
  isOpen,
  title = 'Task Completed Successfully',
  message = 'The selected bill(s) have been updated.',
  buttonText = 'OK',
  autoCloseMs = 2500,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen || !onClose) return;
    const timer = setTimeout(() => {
      onClose();
    }, autoCloseMs);
    return () => clearTimeout(timer);
  }, [isOpen, autoCloseMs, onClose, message]);

  if (!isOpen) return null;
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.35)',
        zIndex: 100000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(2px)'
      }}
      onClick={onClose}
    >
      <div
        style={{
          position: 'relative',
          backgroundColor: '#ffffff',
          borderRadius: '1rem',
          padding: '1.75rem 2rem 1.5rem',
          width: '90%',
          maxWidth: '400px',
          textAlign: 'center',
          boxShadow: '0 20px 35px -5px rgba(15, 23, 42, 0.22)',
          border: '1px solid #e2e8f0',
          animation: 'modalSlideUp 0.2s ease-out'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '0.75rem',
            right: '0.75rem',
            background: 'none',
            border: 'none',
            color: '#64748b',
            cursor: 'pointer',
            padding: '0.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <div
          style={{
            width: '56px',
            height: '56px',
            backgroundColor: '#16a34a',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1rem',
            boxShadow: '0 4px 12px rgba(22, 163, 74, 0.3)'
          }}
        >
          <Check size={32} color="#ffffff" strokeWidth={3} />
        </div>
        <h2
          style={{
            fontSize: '1.25rem',
            fontWeight: '800',
            color: '#0f172a',
            margin: '0 0 0.45rem 0'
          }}
        >
          {title}
        </h2>
        <p
          style={{
            color: '#334155',
            fontSize: '0.92rem',
            fontWeight: '600',
            margin: '0 0 1.25rem 0',
            lineHeight: '1.45'
          }}
        >
          {message}
        </p>
        <button
          type="button"
          onClick={onClose}
          style={{
            minWidth: '110px',
            padding: '0.55rem 1.75rem',
            backgroundColor: '#0284c7',
            color: '#ffffff',
            border: 'none',
            borderRadius: '0.45rem',
            fontWeight: '800',
            fontSize: '0.92rem',
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(2, 132, 199, 0.3)'
          }}
        >
          {buttonText}
        </button>
      </div>
    </div>
  );
};

export const ConfirmModal = ({ isOpen, message, onConfirm, onCancel, title = "Are you sure?" }) => {
  if (!isOpen) return null;
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
      <div style={{ backgroundColor: 'white', borderRadius: '1rem', padding: '2rem', width: '90%', maxWidth: '450px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', animation: 'modalSlideUp 0.3s ease-out' }}>
        <div style={{ width: '60px', height: '60px', backgroundColor: '#fee2e2', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
          <AlertTriangle size={32} color="#dc2626" />
        </div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e293b', marginBottom: '0.5rem' }}>{title}</h2>
        <p style={{ color: '#4b5563', marginBottom: '2rem', lineHeight: '1.5' }}>{message}</p>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button 
            onClick={onCancel}
            style={{ flex: 1, padding: '0.75rem', backgroundColor: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button 
            onClick={onConfirm}
            style={{ flex: 1, padding: '0.75rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer' }}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};
