import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './i18n';
import { installGlobalTextCaseFormatter } from './utils/globalTextCaseFormatter';

// Install Global Text Case Formatter (Title Case for all text inputs, Sentence Case for Discharge Summary)
installGlobalTextCaseFormatter();

// Automatic Pre-Reset Snapshot Recovery & Cross-Domain (ghvdm.org <-> www.ghvdm.org) Storage Bridge
function restoreGhvdmPreResetSnapshotInStorage() {
  try {
    const snapRaw = localStorage.getItem('ghvdm_etender_pre_reset_backup_snapshot_v1');
    if (!snapRaw) return;
    const snap = JSON.parse(snapRaw);
    const snapKeys = snap && snap.keys && typeof snap.keys === 'object' ? snap.keys : {};
    const arrayKeys = [
      'ghvdm_etender_files',
      'ghvdm_etender_companies',
      'ghvdm_etender_company_mappings_v1',
      'ghvdm_etender_emails',
      'ghvdm_indent_email_dispatch_v1',
      'ghvdm_indent_audit_trail_v1',
      'ghvdm_approved_rate_master_v1',
      'ghvdm_approved_rate_permanent_vault_v1',
    ];
    const objectKeys = [
      'ghvdm_manual_tenders_v1',
      'ghvdm_ref_company_links_v1',
      'ghvdm_etender_confidential_vault_v2',
      'ghvdm_16col_approved_rate_backup_v1',
      'ghvdm_wmo_locked_indent_ref_v1',
      'ghvdm_wmo_locked_quotation_ref_v1',
    ];
    const serialKeys = [
      'ghvdm_etender_quotation_serial_v1',
      'ghvdm_etender_global_serial_v1',
      'ghvdm_etender_indent_serial_v1',
    ];

    arrayKeys.forEach((k) => {
      if (!snapKeys[k]) return;
      try {
        const snapArr = JSON.parse(snapKeys[k]);
        if (!Array.isArray(snapArr) || snapArr.length === 0) return;
        const curRaw = localStorage.getItem(k);
        const curArr = curRaw ? JSON.parse(curRaw) : [];
        const map = new Map();
        const getKey = (item, idx) =>
          k === 'ghvdm_approved_rate_master_v1'
            ? `${String(item?.referenceNo || '').split(/\s+Dated:/i)[0].trim().toLowerCase()}::${String(item?.itemName || item?.drugCode || item?.id || idx).trim().toLowerCase()}`
            : String(
                item?.id ||
                  item?.originalRefNo ||
                  item?.tenderFileNo ||
                  item?.drugCode ||
                  item?.companyCode ||
                  item?.name ||
                  `idx-${idx}`
              );
        snapArr.forEach((it, idx) => {
          if (it) map.set(getKey(it, idx), it);
        });
        (Array.isArray(curArr) ? curArr : []).forEach((it, idx) => {
          if (it) map.set(getKey(it, `cur-${idx}`), it);
        });
        localStorage.setItem(k, JSON.stringify(Array.from(map.values())));
      } catch {}
    });

    objectKeys.forEach((k) => {
      if (!snapKeys[k]) return;
      try {
        const snapObj = JSON.parse(snapKeys[k]);
        if (!snapObj || typeof snapObj !== 'object') return;
        const curRaw = localStorage.getItem(k);
        const curObj = curRaw ? JSON.parse(curRaw) : {};
        const merged = { ...snapObj, ...(curObj && typeof curObj === 'object' ? curObj : {}) };
        localStorage.setItem(k, JSON.stringify(merged));
      } catch {}
    });

    serialKeys.forEach((k) => {
      if (!snapKeys[k]) return;
      const snapNum = parseInt(snapKeys[k], 10);
      const curNum = parseInt(localStorage.getItem(k) || '0', 10);
      if (!isNaN(snapNum) && snapNum > (isNaN(curNum) ? 0 : curNum)) {
        localStorage.setItem(k, String(snapNum));
      }
    });
  } catch {}
}

restoreGhvdmPreResetSnapshotInStorage();

if (typeof window !== 'undefined' && window.location.search.includes('__ghvdm_storage_bridge=1')) {
  const sendBridgeDump = () => {
    try {
      restoreGhvdmPreResetSnapshotInStorage();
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
