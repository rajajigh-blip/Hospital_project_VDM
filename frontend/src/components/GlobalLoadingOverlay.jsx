import React, { useState, useEffect } from 'react';

/**
 * Global Full-Screen Circular Loading Spinner for ALL Dashboards & ALL Modules.
 * - Automatically displays during user-triggered POST / PUT / PATCH / DELETE network operations
 *   (skipping background GET polls so the UI never flickers).
 * - Also exposes window.__ghvdmShowLoader(text) / window.__ghvdmHideLoader() for PDF/Excel/Print tasks.
 */
const GlobalLoadingOverlay = () => {
  const [activeCount, setActiveCount] = useState(0);
  const [customMessage, setCustomMessage] = useState('');

  useEffect(() => {
    let manualDepth = 0;
    let fetchDepth = 0;
    let hideTimer = null;

    const syncCount = () => {
      const total = manualDepth + fetchDepth;
      if (total > 0) {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
        setActiveCount(total);
      } else {
        // Tiny 120ms settle buffer so rapid chained requests don't flicker
        hideTimer = setTimeout(() => {
          setActiveCount(0);
          setCustomMessage('');
        }, 120);
      }
    };

    window.__ghvdmShowLoader = (msg = '') => {
      manualDepth += 1;
      if (msg) setCustomMessage(msg);
      syncCount();
    };
    window.__ghvdmHideLoader = () => {
      manualDepth = Math.max(0, manualDepth - 1);
      syncCount();
    };

    const originalFetch = window.fetch;
    if (originalFetch && !originalFetch.__ghvdmWrapped) {
      const wrappedFetch = async (input, init = {}) => {
        const method = String(init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
        const urlStr = typeof input === 'string' ? input : (input?.url || '');
        const isSilent =
          Boolean(init?.headers && (init.headers['X-Silent-Request'] || init.headers['x-silent-request'])) ||
          urlStr.includes('silent=true');
        const shouldTrack = !isSilent && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

        if (shouldTrack) {
          fetchDepth += 1;
          syncCount();
        }
        try {
          return await originalFetch(input, init);
        } finally {
          if (shouldTrack) {
            fetchDepth = Math.max(0, fetchDepth - 1);
            syncCount();
          }
        }
      };
      wrappedFetch.__ghvdmWrapped = true;
      window.fetch = wrappedFetch;
    }

    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      if (originalFetch && window.fetch?.__ghvdmWrapped) {
        window.fetch = originalFetch;
      }
    };
  }, []);

  if (activeCount <= 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.56)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        cursor: 'wait',
        userSelect: 'none'
      }}
    >
      <style>{`
        @keyframes ghvdmRingSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes ghvdmGearSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <div
        style={{
          position: 'relative',
          width: '256px',
          height: '256px',
          borderRadius: '50%',
          backgroundColor: '#ffffff',
          boxShadow: '0 0 42px rgba(59, 130, 246, 0.45), 0 18px 45px rgba(15, 23, 42, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.25rem',
          textAlign: 'center',
          boxSizing: 'border-box'
        }}
      >
        {/* Animated Blue-to-Purple Outer Ring */}
        <div
          style={{
            position: 'absolute',
            inset: '7px',
            borderRadius: '50%',
            border: '7px solid #e0e7ff',
            borderTopColor: '#0284c7',
            borderRightColor: '#6366f1',
            borderBottomColor: '#7c3aed',
            animation: 'ghvdmRingSpin 1.1s linear infinite',
            pointerEvents: 'none'
          }}
        />

        {/* Center Laptop + Gears Icon */}
        <svg width="64" height="48" viewBox="0 0 64 48" fill="none" style={{ marginBottom: '0.45rem', zIndex: 1 }}>
          <rect x="10" y="4" width="44" height="30" rx="3" stroke="#1e3a8a" strokeWidth="3" fill="#eff6ff" />
          <path d="M4 36H60L57 42H7L4 36Z" fill="#1e3a8a" />
          <g style={{ transformOrigin: '26px 19px', animation: 'ghvdmGearSpin 2.2s linear infinite' }}>
            <circle cx="26" cy="19" r="5.5" stroke="#16a34a" strokeWidth="3" strokeDasharray="3 2" />
            <circle cx="26" cy="19" r="2" fill="#16a34a" />
          </g>
          <g style={{ transformOrigin: '39px 15px', animation: 'ghvdmGearSpin 2.2s linear infinite reverse' }}>
            <circle cx="39" cy="15" r="4.5" stroke="#f59e0b" strokeWidth="2.8" strokeDasharray="3 2" />
            <circle cx="39" cy="15" r="1.6" fill="#f59e0b" />
          </g>
        </svg>

        <div style={{ fontSize: '1.22rem', fontWeight: 900, color: '#0f294a', lineHeight: 1.2, zIndex: 1 }}>
          {customMessage || 'Processing...'}
        </div>
        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem', zIndex: 1 }}>
          செயல் நடைபெறுகிறது...
        </div>
        <div
          style={{
            marginTop: '0.55rem',
            backgroundColor: '#dbeafe',
            color: '#1e3a8a',
            fontSize: '0.72rem',
            fontWeight: 800,
            padding: '0.24rem 0.7rem',
            borderRadius: '999px',
            zIndex: 1
          }}
        >
          Please Wait... / தயவுசெய்து காத்திருக்கவும்...
        </div>
      </div>
    </div>
  );
};

export default GlobalLoadingOverlay;
