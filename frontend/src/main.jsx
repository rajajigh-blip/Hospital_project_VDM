import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './i18n';
import { installGlobalTextCaseFormatter } from './utils/globalTextCaseFormatter';

// Install Global Text Case Formatter (Title Case for all text inputs, Sentence Case for Discharge Summary)
installGlobalTextCaseFormatter();

const ETENDER_CLEAN_RESET_VERSION_KEY = 'ghvdm_etender_clean_reset_2026_11_16_empty_v2';

function cleanResetGhvdmEtenderStorageOnce() {
  try {
    localStorage.removeItem('ghvdm_etender_pre_reset_backup_snapshot_v1');
    localStorage.removeItem('ghvdm_wmo_pre_mod_backup_v1');
    if (localStorage.getItem(ETENDER_CLEAN_RESET_VERSION_KEY) !== 'COMPLETED') {
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (
          key &&
          key !== ETENDER_CLEAN_RESET_VERSION_KEY &&
          (key.startsWith('ghvdm_etender_') ||
            key.startsWith('ghvdm_wmo_') ||
            key.startsWith('ghvdm_tender_') ||
            key.startsWith('ghvdm_quotation_') ||
            key.startsWith('ghvdm_indent_') ||
            key.startsWith('ghvdm_manual_') ||
            key.startsWith('ghvdm_ref_') ||
            key.startsWith('ghvdm_16col_') ||
            key.startsWith('ghvdm_approved_rate_') ||
            key.startsWith('ghvdm_permanent_') ||
            key.startsWith('ghvdm_cp_') ||
            key.startsWith('ghvdm_rejected_'))
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {}
      });
      localStorage.setItem(ETENDER_CLEAN_RESET_VERSION_KEY, 'COMPLETED');
    }
  } catch {}
}

cleanResetGhvdmEtenderStorageOnce();

if (typeof window !== 'undefined' && window.location.search.includes('__ghvdm_storage_bridge=1')) {
  const sendBridgeDump = () => {
    try {
      cleanResetGhvdmEtenderStorageOnce();
      const entries = {};
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('ghvdm_')) {
          entries[key] = localStorage.getItem(key);
        }
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'GHVDM_STORAGE_BRIDGE_PAYLOAD',
            origin: window.location.origin,
            entries,
          },
          '*'
        );
      }
    } catch {}
  };

  sendBridgeDump();
  window.addEventListener('message', (event) => {
    try {
      const host = new URL(event.origin).hostname;
      if (host !== 'ghvdm.org' && host !== 'www.ghvdm.org' && host !== 'localhost') return;
      if (event.data?.type === 'GHVDM_STORAGE_BRIDGE_REQUEST') {
        sendBridgeDump();
      } else if (event.data?.type === 'GHVDM_STORAGE_BRIDGE_WRITE' && event.data?.entries) {
        if (event.data.entries[ETENDER_CLEAN_RESET_VERSION_KEY] !== 'COMPLETED') return;
        Object.entries(event.data.entries).forEach(([k, v]) => {
          if (k && k.startsWith('ghvdm_') && typeof v === 'string') {
            localStorage.setItem(k, v);
          }
        });
      }
    } catch {}
  });
}

// Safeguard Storage.prototype.clear so login/logout flows never wipe persistent E-Tender, WMO Quotation & Audit History data
try {
  const originalLocalStorageClear = Storage.prototype.clear;
  Storage.prototype.clear = function () {
    if (this === window.localStorage) {
      const preserved = [];
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (
            key &&
            (key.startsWith('ghvdm_etender_') ||
              key.startsWith('ghvdm_wmo_') ||
              key.startsWith('ghvdm_tender_') ||
              key.startsWith('ghvdm_quotation_') ||
              key.startsWith('ghvdm_indent_') ||
              key.startsWith('ghvdm_manual_') ||
              key.startsWith('ghvdm_ref_') ||
              key.startsWith('ghvdm_16col_') ||
              key.startsWith('ghvdm_approved_rate_') ||
              key.startsWith('ghvdm_rejected_'))
          ) {
            preserved.push([key, window.localStorage.getItem(key)]);
          }
        }
      } catch {}
      originalLocalStorageClear.call(this);
      try {
        for (const [k, v] of preserved) {
          if (v !== null) window.localStorage.setItem(k, v);
        }
      } catch {}
      return;
    }
    return originalLocalStorageClear.call(this);
  };
} catch {}

// Global Fetch Interceptor for JWT Security
const originalFetch = window.fetch;
window.fetch = async function (url, options = {}) {
  options.headers = options.headers || {};

  // ✅ Pick whichever token is available — jwtToken (other sections) OR lettersToken
  const token = localStorage.getItem('jwtToken') || localStorage.getItem('lettersToken');

  if (token) {
    if (options.headers instanceof Headers) {
      if (!options.headers.has('Authorization')) {
        options.headers.set('Authorization', `Bearer ${token}`);
      }
    } else {
      if (!options.headers['Authorization']) {
        options.headers['Authorization'] = `Bearer ${token}`;
      }
    }
  }

  const response = await originalFetch(url, options);

  // ✅ On 401 — clear ALL tokens and redirect to correct login (preserve /e-tender quotation work)
  if (response.status === 401) {
    const path = window.location.pathname;
    if (path.includes('/e-tender') || path.includes('/etender')) {
      try {
        window.dispatchEvent(
          new CustomEvent('ghvdm-etender-session-expired', { detail: { url: String(url || '') } })
        );
      } catch {}
    } else if (path !== '/' && !path.includes('/login') && !path.includes('/register')) {
      // Clear main section tokens
      localStorage.removeItem('jwtToken');

      // ✅ Also clear letter section tokens & session data
      localStorage.removeItem('lettersToken');
      sessionStorage.removeItem('letterRole');
      sessionStorage.removeItem('letterUsername');

      // Redirect to correct login based on current path
      if (path.includes('/letters')) {
        window.location.href = '/letters-login';
      } else {
        window.location.href = '/';
      }
    }
  }

  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
