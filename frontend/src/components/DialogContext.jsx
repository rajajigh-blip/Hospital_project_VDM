import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, AlertCircle, Info } from 'lucide-react';

const DialogContext = createContext(null);

export const useDialog = () => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return context;
};

// Global keyframe and custom animation definitions to inject into the head
const styleSheetContent = `
  @keyframes toastSlideIn {
    from {
      transform: translateX(120%) scale(0.9);
      opacity: 0;
    }
    to {
      transform: translateX(0) scale(1);
      opacity: 1;
    }
  }

  @keyframes toastSlideOut {
    from {
      transform: translateX(0) scale(1);
      opacity: 1;
    }
    to {
      transform: translateX(120%) scale(0.9);
      opacity: 0;
    }
  }

  @keyframes modalSlideUp {
    from {
      transform: translateY(30px) scale(0.95);
      opacity: 0;
    }
    to {
      transform: translateY(0) scale(1);
      opacity: 1;
    }
  }

  @keyframes modalFadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes progressTimer {
    from {
      width: 100%;
    }
    to {
      width: 0%;
    }
  }

  .toast-card {
    animation: toastSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  .toast-card.exiting {
    animation: toastSlideOut 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  .modal-overlay {
    animation: modalFadeIn 0.25s ease-out forwards;
  }

  .modal-box {
    animation: modalSlideUp 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  }

  .toast-progress-bar {
    animation: progressTimer linear forwards;
  }
`;

export const DialogProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [modalState, setModalState] = useState({
    isOpen: false,
    type: 'alert', // 'alert' | 'confirm'
    message: '',
    title: '',
    alertType: 'warning', // 'success' | 'warning' | 'error' | 'info'
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    resolve: null,
  });

  // Inject styles on mount
  useEffect(() => {
    const styleElement = document.createElement('style');
    styleElement.id = 'dialog-provider-styles';
    styleElement.innerHTML = styleSheetContent;
    document.head.appendChild(styleElement);
    return () => {
      const el = document.getElementById('dialog-provider-styles');
      if (el) el.remove();
    };
  }, []);

  // Sleek toast trigger
  const showToast = useCallback((message, alertType = 'success', duration = 4000) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, alertType, duration, isExiting: false }]);

    // Setup close timer
    setTimeout(() => {
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, isExiting: true } : t))
      );
      // Remove after slide-out animation finishes
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 300);
    }, duration);
  }, []);

  // Dismiss toast manually
  const dismissToast = useCallback((id) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isExiting: true } : t))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 300);
  }, []);

  // Alert modal trigger
  const showAlert = useCallback((message, title = 'Attention', alertType = 'warning') => {
    return new Promise((resolve) => {
      setModalState({
        isOpen: true,
        type: 'alert',
        message,
        title,
        alertType,
        confirmText: 'Got it',
        cancelText: '',
        resolve: () => {
          setModalState((prev) => ({ ...prev, isOpen: false }));
          resolve();
        },
      });
    });
  }, []);

  // Confirm modal trigger
  const showConfirm = useCallback((message, title = 'Are you sure?', confirmText = 'Confirm', cancelText = 'Cancel') => {
    return new Promise((resolve) => {
      setModalState({
        isOpen: true,
        type: 'confirm',
        message,
        title,
        alertType: 'warning',
        confirmText,
        cancelText,
        resolve: (value) => {
          setModalState((prev) => ({ ...prev, isOpen: false }));
          resolve(value);
        },
      });
    });
  }, []);

  return (
    <DialogContext.Provider value={{ showToast, showAlert, showConfirm }}>
      {children}

      {/* Floating Toasts View */}
      <div
        style={{
          position: 'fixed',
          top: '24px',
          right: '24px',
          zIndex: 999999,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          width: '100%',
          maxWidth: '380px',
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => {
          let bg, border, progressBg, text, icon;
          switch (toast.alertType) {
            case 'success':
              bg = 'rgba(240, 253, 244, 0.95)';
              border = 'rgba(74, 222, 128, 0.5)';
              progressBg = '#22c55e';
              text = '#14532d';
              icon = <CheckCircle2 size={20} color="#22c55e" />;
              break;
            case 'error':
              bg = 'rgba(254, 242, 242, 0.95)';
              border = 'rgba(248, 113, 113, 0.5)';
              progressBg = '#ef4444';
              text = '#7f1d1d';
              icon = <AlertCircle size={20} color="#ef4444" />;
              break;
            case 'warning':
              bg = 'rgba(255, 251, 235, 0.95)';
              border = 'rgba(251, 191, 36, 0.5)';
              progressBg = '#f59e0b';
              text = '#78350f';
              icon = <AlertTriangle size={20} color="#f59e0b" />;
              break;
            case 'info':
            default:
              bg = 'rgba(239, 246, 255, 0.95)';
              border = 'rgba(96, 165, 250, 0.5)';
              progressBg = '#3b82f6';
              text = '#1e3a8a';
              icon = <Info size={20} color="#3b82f6" />;
              break;
          }

          return (
            <div
              key={toast.id}
              className={`toast-card ${toast.isExiting ? 'exiting' : ''}`}
              style={{
                background: bg,
                borderLeft: `5px solid ${progressBg}`,
                borderTop: `1px solid ${border}`,
                borderRight: `1px solid ${border}`,
                borderBottom: `1px solid ${border}`,
                borderRadius: '12px',
                padding: '16px',
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.05)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                position: 'relative',
                overflow: 'hidden',
                backdropFilter: 'blur(10px)',
                pointerEvents: 'auto',
                fontFamily: "'Inter', sans-serif",
              }}
            >
              <div style={{ flexShrink: 0, marginTop: '2px' }}>{icon}</div>
              <div style={{ flexGrow: 1, fontSize: '0.925rem', fontWeight: 600, color: text, lineHeight: '1.4', paddingRight: '12px' }}>
                {toast.message}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#9ca3af',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'color 0.2s',
                  marginTop: '2px',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = '#4b5563')}
                onMouseLeave={(e) => (e.currentTarget.style.color = '#9ca3af')}
              >
                <X size={16} />
              </button>
              {/* Countdown Timer Line */}
              <div
                className="toast-progress-bar"
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  height: '3px',
                  backgroundColor: progressBg,
                  animationDuration: `${toast.duration}ms`,
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Global Interactive Modal Overlay */}
      {modalState.isOpen && (
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 9999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(8px)',
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <div
            className="modal-box"
            style={{
              backgroundColor: 'white',
              borderRadius: '20px',
              padding: '36px',
              width: '90%',
              maxWidth: '440px',
              textAlign: 'center',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Visual Header Indicator */}
            {modalState.type === 'alert' ? (
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  backgroundColor:
                    modalState.alertType === 'success'
                      ? '#dcfce7'
                      : modalState.alertType === 'error'
                      ? '#fee2e2'
                      : '#fef3c7',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 20px',
                }}
              >
                {modalState.alertType === 'success' ? (
                  <CheckCircle2 size={32} color="#16a34a" />
                ) : modalState.alertType === 'error' ? (
                  <AlertCircle size={32} color="#dc2626" />
                ) : (
                  <AlertTriangle size={32} color="#d97706" />
                )}
              </div>
            ) : (
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  backgroundColor: '#fee2e2',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 20px',
                }}
              >
                <AlertTriangle size={32} color="#dc2626" />
              </div>
            )}

            <h3
              style={{
                fontSize: '1.45rem',
                fontWeight: 800,
                color: '#1e293b',
                marginBottom: '10px',
                fontFamily: "'Outfit', sans-serif",
              }}
            >
              {modalState.title}
            </h3>
            
            <p
              style={{
                color: '#4b5563',
                fontSize: '0.975rem',
                lineHeight: 1.6,
                fontWeight: 500,
                marginBottom: '28px',
                whiteSpace: 'pre-wrap',
              }}
            >
              {modalState.message}
            </p>

            {/* Action Buttons */}
            {modalState.type === 'confirm' ? (
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => modalState.resolve(false)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    backgroundColor: '#f3f4f6',
                    color: '#374151',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.95rem',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#e5e7eb')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#f3f4f6')}
                >
                  {modalState.cancelText}
                </button>
                <button
                  onClick={() => modalState.resolve(true)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    backgroundColor: '#dc2626',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.95rem',
                    boxShadow: '0 4px 10px rgba(220, 38, 38, 0.25)',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#b91c1c')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#dc2626')}
                >
                  {modalState.confirmText}
                </button>
              </div>
            ) : (
              <button
                onClick={() => modalState.resolve()}
                style={{
                  width: '100%',
                  padding: '12px',
                  backgroundColor:
                    modalState.alertType === 'success'
                      ? '#16a34a'
                      : modalState.alertType === 'error'
                      ? '#dc2626'
                      : '#d97706',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '0.95rem',
                  boxShadow: `0 4px 10px rgba(0, 0, 0, 0.1)`,
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor =
                    modalState.alertType === 'success'
                      ? '#15803d'
                      : modalState.alertType === 'error'
                      ? '#b91c1c'
                      : '#b45309';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor =
                    modalState.alertType === 'success'
                      ? '#16a34a'
                      : modalState.alertType === 'error'
                      ? '#dc2626'
                      : '#d97706';
                }}
              >
                {modalState.confirmText}
              </button>
            )}
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};
