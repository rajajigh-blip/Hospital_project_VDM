import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, Bed, CheckCircle2, AlertTriangle, LogOut, ShieldAlert,
  Calendar, Clock, ShieldCheck, ChevronDown, ChevronUp, ArrowRightLeft,
  Save, X, RefreshCw, History
} from 'lucide-react';
import tnLogo from '../../asserts/tn_logo.jpg';
import { STANDARD_WARD_LIST, STANDARD_WARD_DEFINITIONS } from './DischargeLoginPage';
import {
  mapToCanonicalWard,
  getTemporaryActiveTransfersMap,
  getTemporaryActiveTransfersList,
  isPatientTransferredToTempActive,
  recordTemporaryActiveTransfer,
  removeTemporaryActiveTransfer,
  recordRegularWardTransfer,
  getPromotedActiveIdsSet,
  getWardTransferOverridesMap,
  appendLocalWardTransferHistory,
  getLocalWardTransferHistory,
  isTrueActivePatient,
  isPatientActive,
  isPatientInActiveList,
  deduplicateActiveAndTemporaryPatients,
  getDisplayWardByRecordSource
} from '../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DISCHARGE_TYPES = [
  'Normal Discharge',
  'Abscond',
  'Death',
  'Refer Higher Institution'
];

// Canonical ward_id helper to avoid fragile string matching on display names
export function getCanonicalWardId(wardName, gender = '') {
  if (!wardName || !String(wardName).trim()) return 'WARD_UNKNOWN';
  const w = String(wardName).trim().toLowerCase().replace(/\s+/g, ' ');
  if (w === 'all ward' || w === 'all wards' || w === 'all' || w === 'all_ward') return 'ALL_WARD';
  if (
    w === 'temporary active patients' ||
    w === 'temporary active patient' ||
    w === 'temporary active' ||
    w === 'ward_temp_active' ||
    w === 'temp_active' ||
    w === 'temporary_active'
  ) {
    return 'WARD_TEMP_ACTIVE';
  }
  const code = mapToCanonicalWard(wardName, gender);
  const found = STANDARD_WARD_DEFINITIONS.find(d => d.wardName.toUpperCase() === code.toUpperCase());
  if (found) return found.wardId;
  return 'WARD_' + w.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

export function getCanonicalWardName(wardNameOrId) {
  const id = getCanonicalWardId(wardNameOrId);
  if (id === 'ALL_WARD') return 'All Ward';
  if (id === 'WARD_TEMP_ACTIVE') return 'Temporary Active Patients';
  const found = STANDARD_WARD_DEFINITIONS.find(d => d.wardId === id);
  return found ? found.wardName : (wardNameOrId ? String(wardNameOrId).trim() : '');
}

// Smoothly updates ONLY the numeric text when the count value changes without causing layout shift or parent re-renders
const SmoothCountValue = React.memo(function SmoothCountValue({ value }) {
  const safeTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [displayValue, setDisplayValue] = useState(safeTarget);
  const currentRef = useRef(safeTarget);
  const isFirstHydrationRef = useRef(safeTarget === 0);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === safeTarget) return;

    // On initial database hydration from 0, snap directly so the screen never flickers or counts from 0 on load
    if (isFirstHydrationRef.current && startVal === 0 && safeTarget > 0) {
      isFirstHydrationRef.current = false;
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }
    isFirstHydrationRef.current = false;

    let rafId = null;
    const durationMs = 240;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startVal + (safeTarget - startVal) * eased);
      if (currentRef.current !== nextVal) {
        currentRef.current = nextVal;
        setDisplayValue(nextVal);
      }
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [safeTarget]);

  return (
    <span
      style={{
        display: 'inline-block',
        fontVariantNumeric: 'tabular-nums',
        fontFeatureSettings: '"tnum"'
      }}
    >
      {displayValue}
    </span>
  );
});

// Memoized Live Patient Count Report Panel — Fixed geometry, zero flickering, re-renders ONLY when patient counts change
const LivePatientCountReport = React.memo(
  function LivePatientCountReport({
    tempCount,
    activeCount,
    totalCount,
    onOpenTempModal,
    onManualSync
  }) {
    return (
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1.5px solid #cbd5e1',
          borderRadius: '10px',
          overflow: 'hidden',
          marginBottom: '1.25rem',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
          boxSizing: 'border-box',
          minHeight: '176px',
          transform: 'translateZ(0)',
          backfaceVisibility: 'hidden'
        }}
      >
        <div
          style={{
            backgroundColor: '#0f172a',
            color: '#ffffff',
            padding: '0 1rem',
            height: '38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxSizing: 'border-box'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.82rem',
              fontWeight: 800,
              letterSpacing: '0.4px',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap'
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#22c55e',
                display: 'inline-block',
                flexShrink: 0
              }}
            />
            <span>Live Patient Count Report</span>
          </div>
          <button
            type="button"
            onClick={onManualSync}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.3rem',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.25)',
              borderRadius: '5px',
              padding: '0.2rem 0.6rem',
              width: '88px',
              height: '24px',
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxSizing: 'border-box'
            }}
            title="Sync latest database counts"
          >
            <RefreshCw size={12} />
            <span>Live Sync</span>
          </button>
        </div>

        <table
          style={{
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'collapse',
            fontSize: '0.88rem'
          }}
        >
          <colgroup>
            <col style={{ width: '74%' }} />
            <col style={{ width: '26%' }} />
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1.5px solid #cbd5e1', height: '34px' }}>
              <th style={{ padding: '0 1rem', textAlign: 'left', fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>
                Patient Category
              </th>
              <th style={{ padding: '0 1rem', textAlign: 'right', fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>
                Patient Count
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              onClick={onOpenTempModal}
              style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#fffbeb', cursor: 'pointer', height: '34px' }}
              title="Click to view Temporary Active Patient Table records"
            >
              <td style={{ padding: '0 1rem', fontWeight: 800, color: '#92400e', whiteSpace: 'nowrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span>Temporary Active Patients (TAP)</span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      backgroundColor: '#fef3c7',
                      color: '#b45309',
                      border: '1px solid #f59e0b',
                      padding: '0.05rem 0.4rem',
                      borderRadius: '4px',
                      lineHeight: 1.2
                    }}
                  >
                    View Table
                  </span>
                </div>
              </td>
              <td
                style={{
                  padding: '0 1rem',
                  textAlign: 'right',
                  fontWeight: 900,
                  fontSize: '0.96rem',
                  color: '#b45309',
                  fontFamily: 'monospace',
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                <SmoothCountValue value={tempCount} />
              </td>
            </tr>
            <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f0fdf4', height: '34px' }}>
              <td style={{ padding: '0 1rem', fontWeight: 800, color: '#166534', whiteSpace: 'nowrap' }}>
                Active Patients (AP)
              </td>
              <td
                style={{
                  padding: '0 1rem',
                  textAlign: 'right',
                  fontWeight: 900,
                  fontSize: '0.96rem',
                  color: '#15803d',
                  fontFamily: 'monospace',
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                <SmoothCountValue value={activeCount} />
              </td>
            </tr>
            <tr style={{ backgroundColor: '#eff6ff', borderTop: '1.5px solid #bfdbfe', height: '36px' }}>
              <td style={{ padding: '0 1rem', fontWeight: 900, color: '#1e3a8a', whiteSpace: 'nowrap' }}>
                Total Patients
              </td>
              <td
                style={{
                  padding: '0 1rem',
                  textAlign: 'right',
                  fontWeight: 900,
                  fontSize: '1.02rem',
                  color: '#1d4ed8',
                  fontFamily: 'monospace',
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                <SmoothCountValue value={totalCount} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.tempCount === nextProps.tempCount &&
    prevProps.activeCount === nextProps.activeCount &&
    prevProps.totalCount === nextProps.totalCount
);

export default function DischargeStandalonePage() {
  const navigate = useNavigate();

  // Mutually exclusive top-level view state: 'DISCHARGE' | 'WARD_CHANGE'
  const [activeMode, setActiveMode] = useState('DISCHARGE');

  const [currentUser, setCurrentUser] = useState(null);
  const [selectedWard, setSelectedWard] = useState('All Ward');
  const [ipPrefix] = useState(`${new Date().getFullYear()}-`);
  const [ipNumber, setIpNumber] = useState('');
  
  // All active in-patients across hospital + filtered by selectedWard
  const [allActivePatients, setAllActivePatients] = useState([]);
  const [wardPatients, setWardPatients] = useState([]);
  const [totalAdmittedCount, setTotalAdmittedCount] = useState(0);
  const [isLoadingPatients, setIsLoadingPatients] = useState(false);
  const [isSelectedWardListOpen, setIsSelectedWardListOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isDischargeTypeListOpen, setIsDischargeTypeListOpen] = useState(false);

  // Discharge Patient details state
  const [patientData, setPatientData] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  
  // Discharge Form State
  const [dischargeDate, setDischargeDate] = useState('');
  const [dischargeTime, setDischargeTime] = useState('');
  const [dischargeType, setDischargeType] = useState('');
  
  // Discharge Modals & submission state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);

  // =========================================================================
  // WARD CHANGES WINDOW STATE (Step A -> Step B -> Continuous Entry)
  // =========================================================================
  const [wcDate, setWcDate] = useState('');
  const [wcTime, setWcTime] = useState('');
  const [wcManualEdit, setWcManualEdit] = useState(false);
  const [wcIpNumber, setWcIpNumber] = useState('');
  const [wcIsIpDropdownOpen, setWcIsIpDropdownOpen] = useState(false);
  const [wcPatient, setWcPatient] = useState(null); // { patientId, patientName, currentWardName, currentWardId, caseType, isFromTemporaryTable }
  const [wcCurrentWard, setWcCurrentWard] = useState('');
  const [wcDestinationWard, setWcDestinationWard] = useState('');
  const [wcDestDropdownOpen, setWcDestDropdownOpen] = useState(false);
  const [wcDestHighlightIdx, setWcDestHighlightIdx] = useState(-1);
  const [wcIsSearchingIp, setWcIsSearchingIp] = useState(false);
  const [wcIsSaving, setWcIsSaving] = useState(false);
  const [wcError, setWcError] = useState('');
  const [wcSuccessMsg, setWcSuccessMsg] = useState('');
  const [wcHistoryModalOpen, setWcHistoryModalOpen] = useState(false);
  const [wcHistoryList, setWcHistoryList] = useState([]);
  const [wcLoadingHistory, setWcLoadingHistory] = useState(false);

  // Temporary Active Patients Table Modal & State
  const [wcTempActiveModalOpen, setWcTempActiveModalOpen] = useState(false);
  const [wcTempActiveList, setWcTempActiveList] = useState(() => getTemporaryActiveTransfersList());
  const [wcLoadingTempActive, setWcLoadingTempActive] = useState(false);
  const [wcTempActiveSearch, setWcTempActiveSearch] = useState('');

  const wcIpInputRef = useRef(null);
  const wcDestTriggerRef = useRef(null);
  const wcDestListRef = useRef(null);
  const wcSaveBtnRef = useRef(null);
  const wcCardTopRef = useRef(null);
  const wcStepASectionRef = useRef(null);
  const wcStepBSectionRef = useRef(null);
  const disCardTopRef = useRef(null);
  const disSelectedWardSectionRef = useRef(null);
  const disIpSectionRef = useRef(null);
  const disTypeSectionRef = useRef(null);
  const isFetchingPatientsRef = useRef(false);
  const lastDataSignatureRef = useRef('');
  const hasLoadedOnceRef = useRef(false);

  // Close open list boxes when tapping/clicking outside their respective containers
  useEffect(() => {
    const handleOutsideInteraction = (e) => {
      const target = e.target;
      if (disSelectedWardSectionRef.current && !disSelectedWardSectionRef.current.contains(target)) {
        setIsSelectedWardListOpen(false);
      }
      if (disIpSectionRef.current && !disIpSectionRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (disTypeSectionRef.current && !disTypeSectionRef.current.contains(target)) {
        setIsDischargeTypeListOpen(false);
      }
      if (wcStepASectionRef.current && !wcStepASectionRef.current.contains(target)) {
        setWcIsIpDropdownOpen(false);
      }
      if (wcStepBSectionRef.current && !wcStepBSectionRef.current.contains(target)) {
        setWcDestDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideInteraction);
    document.addEventListener('touchstart', handleOutsideInteraction, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutsideInteraction);
      document.removeEventListener('touchstart', handleOutsideInteraction);
    };
  }, []);

  // Smoothly scroll Main Screen / Target Section to top position and then auto-open the List Box
  const scrollToTopAndOpen = useCallback((sectionRef, openCallback) => {
    if (typeof window === 'undefined') {
      if (openCallback) openCallback();
      return;
    }
    const isMobile = window.innerWidth <= 768;
    if (sectionRef && sectionRef.current) {
      const rect = sectionRef.current.getBoundingClientRect();
      const targetScrollY = Math.max(0, window.scrollY + rect.top - 12);
      const needsScroll = isMobile || rect.top < 0 || rect.top > 180;
      if (needsScroll && Math.abs(window.scrollY - targetScrollY) > 8) {
        window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
        setTimeout(() => {
          if (openCallback) openCallback();
        }, 150);
        return;
      }
    } else if (isMobile && window.scrollY > 8) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        if (openCallback) openCallback();
      }, 150);
      return;
    }
    if (openCallback) openCallback();
  }, []);

  // Format date (DD/MM/YYYY for Ward Changes, DD-MM-YYYY for Discharge)
  const formatDateSlash = (dateObj = new Date()) => {
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const getFormattedCurrentDate = (dateObj = new Date()) => {
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const getFormattedCurrentTime = (dateObj = new Date()) => {
    let hours = dateObj.getHours();
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = String(hours).padStart(2, '0');
    return `${strHours}:${minutes} ${ampm}`;
  };

  const getFormattedTimeWithSeconds = (dateObj = new Date()) => {
    let hours = dateObj.getHours();
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const seconds = String(dateObj.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = String(hours).padStart(2, '0');
    return `${strHours}:${minutes}:${seconds} ${ampm}`;
  };

  // Sync date/time with server clock (/api/patients/server-time)
  const syncServerDateTime = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/patients/server-time`).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.datetime) {
          const srvDate = new Date(data.datetime);
          if (!isNaN(srvDate.getTime())) {
            setDischargeDate(getFormattedCurrentDate(srvDate));
            setDischargeTime(getFormattedCurrentTime(srvDate));
            if (!wcManualEdit) {
              setWcDate(formatDateSlash(srvDate));
              setWcTime(getFormattedTimeWithSeconds(srvDate));
            }
            return;
          }
        }
      }
    } catch (e) {
      // fallback to local clock
    }
    const now = new Date();
    setDischargeDate(getFormattedCurrentDate(now));
    setDischargeTime(getFormattedCurrentTime(now));
    if (!wcManualEdit) {
      setWcDate(formatDateSlash(now));
      setWcTime(getFormattedTimeWithSeconds(now));
    }
  }, [wcManualEdit]);

  // Load user session and initialize selectedWard
  useEffect(() => {
    const rawUser = localStorage.getItem('dischargeUser');
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        setCurrentUser(parsed);
        if (parsed?.wardName) {
          setSelectedWard(getCanonicalWardName(parsed.wardName) || parsed.wardName);
        } else {
          setSelectedWard('All Ward');
        }
      } catch (e) {
        setSelectedWard('All Ward');
      }
    }
  }, []);

  // Auto-populate date and time on load and keep refreshed without unnecessary re-renders
  useEffect(() => {
    syncServerDateTime();
    const interval = setInterval(() => {
      const now = new Date();
      const nextDisTime = getFormattedCurrentTime(now);
      setDischargeTime(prev => (prev === nextDisTime ? prev : nextDisTime));
      if (!wcManualEdit) {
        const nextDate = formatDateSlash(now);
        const nextTime = getFormattedTimeWithSeconds(now);
        setWcDate(prev => (prev === nextDate ? prev : nextDate));
        setWcTime(prev => (prev === nextTime ? prev : nextTime));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [wcManualEdit, syncServerDateTime]);

  // Build complete, strictly deduplicated Active Patient Table & Temporary Active Patient Table from Database
  const fetchActivePatientsAndCounts = useCallback(async (wardOverride, silent = false) => {
    if (isFetchingPatientsRef.current) return;
    isFetchingPatientsRef.current = true;

    const effectiveWard = wardOverride !== undefined ? wardOverride : selectedWard;
    const targetWardId = getCanonicalWardId(effectiveWard);
    if (!silent && !hasLoadedOnceRef.current) {
      setIsLoadingPatients(true);
    }

    try {
      const ts = Date.now();
      const [allRes, dischRes, tempRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=5000&_t=${ts}`).catch(() => null),
        fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=5000&_t=${ts}`).catch(() => null),
        fetch(`${API_BASE_URL}/api/patients/temporary-active?_t=${ts}`).catch(() => null)
      ]);

      // 1. Build Discharged IDs set from database + local discharge audit logs
      const dischargedIdsSet = new Set();
      if (dischRes && dischRes.ok) {
        const dData = await dischRes.json().catch(() => ({}));
        const dList = dData.content || (Array.isArray(dData) ? dData : []);
        for (const d of dList) {
          if (!d) continue;
          const disNo = String(d.dischargeNumber || '');
          if (disNo.endsWith('-Re admitted')) continue;
          const pid = String(d.customPatientId || (d.patient && d.patient.patientId) || d.patientId || '').trim().toUpperCase();
          if (pid) {
            dischargedIdsSet.add(pid);
            if (pid.includes('-')) {
              dischargedIdsSet.add(pid.substring(pid.lastIndexOf('-') + 1).trim());
            }
          }
        }
      }
      try {
        const localDisLogs = JSON.parse(localStorage.getItem('gh_discharge_audit_logs') || '[]');
        if (Array.isArray(localDisLogs)) {
          for (const log of localDisLogs) {
            const pid = String(log?.ipNumber || log?.patientId || '').trim().toUpperCase();
            if (pid) {
              dischargedIdsSet.add(pid);
              if (pid.includes('-')) {
                dischargedIdsSet.add(pid.substring(pid.lastIndexOf('-') + 1).trim());
              }
            }
          }
        }
      } catch (e) {}

      // 2. Collect server + local explicit Temporary Active transfer records
      let serverTempList = [];
      if (tempRes && tempRes.ok) {
        const tData = await tempRes.json().catch(() => []);
        if (Array.isArray(tData)) serverTempList = tData;
      }
      const localTempTransfersMap = getTemporaryActiveTransfersMap();
      const localTempTransfersList = getTemporaryActiveTransfersList();
      const wardOverridesMap = getWardTransferOverridesMap();
      const promotedSet = getPromotedActiveIdsSet();

      const explicitTempMap = new Map();
      for (const item of [...serverTempList, ...localTempTransfersList]) {
        if (!item) continue;
        const pid = String(item.patientId || item.ipNumber || '').trim();
        if (!pid) continue;
        const upper = pid.toUpperCase();
        const numPart = upper.includes('-') ? upper.substring(upper.lastIndexOf('-') + 1).trim() : upper;
        if (dischargedIdsSet.has(upper) || (numPart && dischargedIdsSet.has(numPart))) continue;
        // If user subsequently promoted/transferred this patient to a regular ward, skip from explicit temp map
        if (!localTempTransfersMap[upper] && (promotedSet.has(upper) || (numPart && promotedSet.has(numPart)))) {
          continue;
        }
        if (!explicitTempMap.has(upper)) {
          explicitTempMap.set(upper, item);
        }
      }

      // 3. Fetch all non-discharged patient records from database (/api/patients)
      let rawDbPatients = [];
      let dbFetchSucceeded = false;
      if (allRes && allRes.ok) {
        const allData = await allRes.json().catch(() => ({}));
        rawDbPatients = allData.content || (Array.isArray(allData) ? allData : []);
        dbFetchSucceeded = true;
      } else {
        const fallbackAll = await fetch(`${API_BASE_URL}/api/patients?_t=${ts}`).catch(() => null);
        if (fallbackAll && fallbackAll.ok) {
          const fbData = await fallbackAll.json().catch(() => []);
          rawDbPatients = Array.isArray(fbData) ? fbData : [];
          dbFetchSucceeded = true;
        }
      }

      // If a background poll transiently fails to reach the server, preserve existing stable display
      if (!dbFetchSucceeded && rawDbPatients.length === 0 && hasLoadedOnceRef.current) {
        return;
      }

      // Normalize ward overrides on raw DB records
      const normalizedDbPatients = rawDbPatients.map(p => {
        if (!p || !p.patientId) return p;
        const pid = String(p.patientId).trim();
        const upperPid = pid.toUpperCase();
        const numPart = upperPid.includes('-') ? upperPid.substring(upperPid.lastIndexOf('-') + 1).trim() : upperPid;
        const override = wardOverridesMap[upperPid] || (numPart ? wardOverridesMap[`2026-${numPart}`] : null);
        const effectiveWardRaw = override?.wardName || p.wardName || p.admissionWard || '';
        const canonicalWName = getCanonicalWardName(effectiveWardRaw) || effectiveWardRaw;
        const canonicalWId = getCanonicalWardId(canonicalWName, p.gender);
        return {
          ...p,
          wardName: canonicalWName || p.wardName,
          wardId: canonicalWId,
          canonicalWardName: canonicalWName
        };
      });

      // 4. Strictly partition and deduplicate Active Patient Table vs Temporary Active Patient Table
      //    Guarantees zero duplicate counting within or across tables
      const { uniqueActivePatients, uniqueTemporaryActivePatients } = deduplicateActiveAndTemporaryPatients(
        normalizedDbPatients,
        (p) => {
          if (!isPatientActive(p, dischargedIdsSet)) return false;
          const pid = String(p.patientId || p.customPatientId || '').trim().toUpperCase();
          const numPart = pid.includes('-') ? pid.substring(pid.lastIndexOf('-') + 1).trim() : pid;
          if (dischargedIdsSet.has(pid) || (numPart && dischargedIdsSet.has(numPart))) return false;
          return true;
        },
        (p) => {
          const pid = String(p.patientId || p.customPatientId || '').trim().toUpperCase();
          if (explicitTempMap.has(pid)) return false;
          if (isPatientTransferredToTempActive(p)) return false;
          return isPatientInActiveList(p, promotedSet, dischargedIdsSet);
        }
      );

      // Build seen sets from uniqueActivePatients so no Active Patient can ever appear in Temporary Active Patients
      const activePidSet = new Set();
      const activeSeqSet = new Set();
      const formattedActiveList = uniqueActivePatients.map(p => {
        const pid = String(p.patientId || '').trim();
        const upperPid = pid.toUpperCase();
        const parts = upperPid.split('-');
        const seq = parseInt(parts[1] || parts[0] || '0', 10);
        if (upperPid) activePidSet.add(upperPid);
        if (seq > 0) activeSeqSet.add(seq);
        const cWard = getCanonicalWardName(p.wardName || p.admissionWard);
        const cWardId = getCanonicalWardId(cWard, p.gender);
        return {
          ...p,
          wardId: cWardId,
          canonicalWardName: cWard,
          tableSource: 'ACTIVE'
        };
      });

      // 5. Build complete deduplicated Temporary Active Patient Table (combining explicit transfers + DB Temporary Active records)
      const tempSeenPid = new Set();
      const tempSeenSeq = new Set();
      const formattedTempList = [];

      // First include explicit transfers (most recent transfers at top)
      for (const [, tItem] of explicitTempMap.entries()) {
        const pid = String(tItem.patientId || tItem.ipNumber || '').trim();
        if (!pid) continue;
        const upperPid = pid.toUpperCase();
        const parts = upperPid.split('-');
        const seq = parseInt(parts[1] || parts[0] || '0', 10);
        if (activePidSet.has(upperPid) || (seq > 0 && activeSeqSet.has(seq))) continue;
        if (tempSeenPid.has(upperPid) || (seq > 0 && tempSeenSeq.has(seq))) continue;
        tempSeenPid.add(upperPid);
        if (seq > 0) tempSeenSeq.add(seq);

        const prevW = getCanonicalWardName(tItem.previousWard || tItem.previousWardName || tItem.wardName) || tItem.previousWard || 'Unassigned';
        formattedTempList.push({
          ...tItem,
          patientId: pid,
          ipNumber: pid,
          patientName: tItem.patientName || '',
          wardName: prevW,
          canonicalWardName: prevW,
          wardId: getCanonicalWardId(prevW, tItem.gender),
          previousWard: prevW,
          previousWardName: prevW,
          transferDate: tItem.transferDate || (tItem.transferTimestamp ? String(tItem.transferTimestamp).split(' ')[0] : (tItem.admissionDate || '')),
          transferTime: tItem.transferTime || (tItem.transferTimestamp && String(tItem.transferTimestamp).includes(' ') ? String(tItem.transferTimestamp).substring(String(tItem.transferTimestamp).indexOf(' ') + 1) : (tItem.admissionTime || '')),
          transferTimestamp: tItem.transferTimestamp || `${tItem.transferDate || ''} ${tItem.transferTime || ''}`.trim(),
          caseType: tItem.caseType || 'NON MLC',
          age: tItem.age ?? '',
          gender: tItem.gender || '',
          transferredBy: tItem.transferredBy || 'Ward Staff',
          isExplicitTempTransfer: true,
          tableSource: 'TEMPORARY_ACTIVE'
        });
      }

      // Next include all database Temporary Active Patient Table records (uniqueTemporaryActivePatients)
      for (const p of uniqueTemporaryActivePatients) {
        const pid = String(p.patientId || p.customPatientId || '').trim();
        if (!pid) continue;
        const upperPid = pid.toUpperCase();
        const parts = upperPid.split('-');
        const seq = parseInt(parts[1] || parts[0] || '0', 10);
        if (activePidSet.has(upperPid) || (seq > 0 && activeSeqSet.has(seq))) continue;
        if (tempSeenPid.has(upperPid) || (seq > 0 && tempSeenSeq.has(seq))) continue;
        tempSeenPid.add(upperPid);
        if (seq > 0) tempSeenSeq.add(seq);

        const expInfo = explicitTempMap.get(upperPid);
        const cWard = getCanonicalWardName(expInfo?.previousWard || p.wardName || p.admissionWard) || p.wardName || 'Unassigned';
        const admDateStr = p.admissionDate ? String(p.admissionDate) : '';
        const admTimeStr = p.admissionTime ? String(p.admissionTime) : '';

        formattedTempList.push({
          ...p,
          patientId: pid,
          ipNumber: pid,
          patientName: p.patientName || expInfo?.patientName || '',
          wardName: cWard,
          canonicalWardName: cWard,
          wardId: getCanonicalWardId(cWard, p.gender),
          previousWard: cWard,
          previousWardName: cWard,
          transferDate: expInfo?.transferDate || admDateStr || '-',
          transferTime: expInfo?.transferTime || admTimeStr || '-',
          transferTimestamp: expInfo?.transferTimestamp || `${admDateStr} ${admTimeStr}`.trim(),
          caseType: p.caseType || expInfo?.caseType || 'NON MLC',
          age: p.age ?? expInfo?.age ?? '',
          gender: p.gender || expInfo?.gender || '',
          transferredBy: expInfo?.transferredBy || 'Admission / Ward',
          isExplicitTempTransfer: Boolean(expInfo || isPatientTransferredToTempActive(p)),
          tableSource: 'TEMPORARY_ACTIVE'
        });
      }

      hasLoadedOnceRef.current = true;

      // Filter Active Patients by selectedWard for the Discharge view
      const strictlyFiltered = formattedActiveList.filter(p => {
        if (targetWardId === 'ALL_WARD') return true;
        const pWardId = p.wardId || getCanonicalWardId(p.wardName || p.admissionWard, p.gender);
        return pWardId === targetWardId;
      });

      // Only trigger React state updates when patient records or counts actually change
      const activeSig = formattedActiveList.map(p => `${p.patientId}:${p.canonicalWardName}`).join('|');
      const tempSig = formattedTempList.map(p => `${p.patientId}:${p.previousWard}`).join('|');
      const nextSignature = `${targetWardId}::A(${formattedActiveList.length}):${activeSig}::T(${formattedTempList.length}):${tempSig}`;

      if (lastDataSignatureRef.current !== nextSignature) {
        lastDataSignatureRef.current = nextSignature;
        setWcTempActiveList(formattedTempList);
        setAllActivePatients(formattedActiveList);
        setWardPatients(strictlyFiltered);
        setTotalAdmittedCount(strictlyFiltered.length);
      }
    } catch (e) {
      console.warn('Could not fetch active and temporary active patients:', e);
    } finally {
      isFetchingPatientsRef.current = false;
      setIsLoadingPatients(false);
    }
  }, [selectedWard]);

  useEffect(() => {
    fetchActivePatientsAndCounts(selectedWard, false);
  }, [selectedWard, fetchActivePatientsAndCounts]);

  // Real-time event listeners & automatic background sync so Live Patient Count Report stays up to date without manual refresh or flickering
  useEffect(() => {
    const handleLiveRefresh = () => {
      fetchActivePatientsAndCounts(selectedWard, true);
    };
    window.addEventListener('gh_temp_active_updated', handleLiveRefresh);
    window.addEventListener('gh_discharge_updated', handleLiveRefresh);
    window.addEventListener('storage', handleLiveRefresh);

    const pollInterval = setInterval(() => {
      fetchActivePatientsAndCounts(selectedWard, true);
    }, 10000);

    return () => {
      window.removeEventListener('gh_temp_active_updated', handleLiveRefresh);
      window.removeEventListener('gh_discharge_updated', handleLiveRefresh);
      window.removeEventListener('storage', handleLiveRefresh);
      clearInterval(pollInterval);
    };
  }, [selectedWard, fetchActivePatientsAndCounts]);

  // Handle changing the Selected Ward dropdown in Discharge window
  const handleSelectWardChange = (newWard) => {
    setSelectedWard(newWard);
    setIpNumber('');
    setPatientData(null);
    setSearchError('');
    setIsSelectedWardListOpen(false);
    setIsDropdownOpen(false);
    setIsDischargeTypeListOpen(false);
    if (currentUser) {
      const updatedUser = { ...currentUser, wardName: newWard };
      setCurrentUser(updatedUser);
      localStorage.setItem('dischargeUser', JSON.stringify(updatedUser));
    }
  };

  // Filtered IP dropdown options in Discharge window based on typed digits
  const filteredDischargeIpPatients = useMemo(() => {
    const q = ipNumber.trim().toLowerCase();
    if (!q) return wardPatients;
    return wardPatients.filter(p => {
      const pid = String(p.patientId || '').toLowerCase();
      const pName = String(p.patientName || '').toLowerCase();
      return pid.includes(q) || pName.includes(q);
    });
  }, [wardPatients, ipNumber]);

  // Combined deduplicated list for Step A lookup dropdown in Ward Changes (Active + Temporary Active)
  const filteredWardChangeIpSuggestions = useMemo(() => {
    const q = wcIpNumber.trim().toLowerCase();
    const combined = [...allActivePatients, ...wcTempActiveList];
    if (!q) return combined.slice(0, 60);
    return combined.filter(p => {
      const pid = String(p.patientId || p.ipNumber || '').toLowerCase();
      const pName = String(p.patientName || '').toLowerCase();
      const dispWard = String(getDisplayWardByRecordSource(p) || '').toLowerCase();
      return pid.includes(q) || pName.includes(q) || dispWard.includes(q);
    }).slice(0, 60);
  }, [allActivePatients, wcTempActiveList, wcIpNumber]);

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem('dischargeToken');
    localStorage.removeItem('dischargeUser');
    navigate('/discharge-login', { replace: true });
  };

  // Switch between Ward Change and Discharge views (Mutually Exclusive) with smooth Top Auto Scroll
  const handleSwitchMode = (mode) => {
    setActiveMode(mode);
    setIsSelectedWardListOpen(false);
    setIsDropdownOpen(false);
    setIsDischargeTypeListOpen(false);
    setWcIsIpDropdownOpen(false);
    setWcDestDropdownOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    syncServerDateTime();
    fetchActivePatientsAndCounts(selectedWard, true);
    if (mode === 'WARD_CHANGE') {
      setTimeout(() => {
        if (wcIpInputRef.current) {
          wcIpInputRef.current.focus({ preventScroll: true });
        }
      }, 120);
    }
  };

  // =========================================================================
  // WARD CHANGES WORKFLOW HANDLERS (Step A -> Step B -> Save -> Step A)
  // =========================================================================

  // Step A: Lookup patient by IP Number (searches both Active Patient Table and Temporary Active Patient Table)
  const handleWardChangeLookup = async (e, directPatient = null) => {
    if (e) e.preventDefault();
    setWcError('');
    setWcSuccessMsg('');
    setWcIsIpDropdownOpen(false);

    const rawInput = directPatient
      ? String(directPatient.patientId || directPatient.ipNumber || '')
      : wcIpNumber.trim();

    if (!rawInput) {
      setWcError('Please enter an IP Number.');
      return;
    }

    const cleanDigits = rawInput.includes('-')
      ? rawInput.split('-')[1].trim()
      : rawInput.replace(/\D/g, '');
    const fullIp = rawInput.includes('-') ? rawInput.trim() : `${ipPrefix}${cleanDigits}`;

    setWcIsSearchingIp(true);
    try {
      const inActiveTable = allActivePatients.find(
        p => String(p.patientId).toLowerCase() === fullIp.toLowerCase() ||
             String(p.patientId).toLowerCase() === cleanDigits.toLowerCase()
      );
      const inTempTable = wcTempActiveList.find(
        p => String(p.patientId || p.ipNumber).toLowerCase() === fullIp.toLowerCase() ||
             String(p.patientId || p.ipNumber).toLowerCase() === cleanDigits.toLowerCase()
      );

      let found = directPatient || inActiveTable || inTempTable;

      // Always verify with backend /api/patients/id/{fullIp} for real-time concurrency accuracy
      const res = await fetch(`${API_BASE_URL}/api/patients/id/${encodeURIComponent(fullIp)}`).catch(() => null);
      if (res && res.ok) {
        const latestDbPatient = await res.json();
        if (latestDbPatient && latestDbPatient.patientId) {
          found = {
            ...(inTempTable || inActiveTable || {}),
            ...latestDbPatient
          };
        }
      } else if (!found) {
        // Check if patient was already discharged
        const disRes = await fetch(`${API_BASE_URL}/api/patients/discharge-entry/${encodeURIComponent(fullIp)}`).catch(() => null);
        if (disRes && disRes.ok) {
          const disEntry = await disRes.json();
          const isReadmitted = disEntry?.dischargeNumber && String(disEntry.dischargeNumber).endsWith('-Re admitted');
          if (!isReadmitted) {
            setWcPatient(null);
            setWcCurrentWard('');
            setWcError(`Patient IP ${fullIp} (${disEntry?.patientName || 'Patient'}) is already DISCHARGED and cannot be transferred.`);
            setWcIsSearchingIp(false);
            return;
          }
        }
      }

      if (!found) {
        setWcPatient(null);
        setWcCurrentWard('');
        setWcError(`No active or temporary active patient found with IP Number "${fullIp}".`);
        setWcIsSearchingIp(false);
        return;
      }

      if (found.status && String(found.status).toUpperCase() === 'DISCHARGED') {
        setWcPatient(null);
        setWcCurrentWard('');
        setWcError(`Patient IP ${fullIp} (${found.patientName || ''}) is already DISCHARGED and cannot be transferred.`);
        setWcIsSearchingIp(false);
        return;
      }

      const upperPid = String(found.patientId || fullIp).trim().toUpperCase();
      const numPart = upperPid.includes('-') ? upperPid.substring(upperPid.lastIndexOf('-') + 1).trim() : upperPid;
      const wardOverrides = getWardTransferOverridesMap();
      const override = wardOverrides[upperPid] || (numPart ? wardOverrides[`2026-${numPart}`] : null);

      const isExplicitlyTemp = isPatientTransferredToTempActive(found);
      const isFromTemporaryTable =
        !inActiveTable && (Boolean(inTempTable) || found.tableSource === 'TEMPORARY_ACTIVE' || isExplicitlyTemp || !isTrueActivePatient(found));
      const recordedWard = getCanonicalWardName(override?.wardName || found.wardName || found.previousWard || found.admissionWard) || found.wardName || 'Unassigned';

      // Display Logic:
      // - AP (Active Patient Table): Actual current Ward Name (e.g., M1, M2, F1, F2, LWD, HD-M, SNCU)
      // - TAP (Temporary Active Patient Table): 'TAP'
      // - Other Patient Records: Actual Ward Name
      const displayCurrentWard = isFromTemporaryTable ? 'TAP' : recordedWard;
      const currentWardId = isExplicitlyTemp
        ? 'WARD_TEMP_ACTIVE'
        : getCanonicalWardId(recordedWard, found.gender);

      setWcIpNumber(cleanDigits);
      setWcPatient({
        id: found.id,
        patientId: found.patientId || fullIp,
        patientName: found.patientName || '',
        age: found.age,
        gender: found.gender,
        caseType: found.caseType || 'NON MLC',
        currentWardName: displayCurrentWard,
        recordedWardName: recordedWard,
        currentWardId,
        isFromTemporaryTable,
        isExplicitlyTemp,
        raw: found
      });
      setWcCurrentWard(displayCurrentWard);
      setWcDestinationWard('');
      setWcDestHighlightIdx(0);
      setWcIsIpDropdownOpen(false);

      // Step B: Smoothly scroll Step B section to top on mobile & automatically open "Ward to be Transferred To" List Box
      setTimeout(() => {
        scrollToTopAndOpen(wcStepBSectionRef, () => {
          setWcDestDropdownOpen(true);
          if (wcDestTriggerRef.current) {
            wcDestTriggerRef.current.focus({ preventScroll: true });
          }
        });
      }, 40);
    } catch (err) {
      setWcError('Error looking up IP Number from server. Please try again.');
    } finally {
      setWcIsSearchingIp(false);
    }
  };

  // Destination wards list: "Temporary Active Patients" included prominently at top + all 14 standard hospital wards
  const destinationWardOptions = useMemo(() => {
    return [
      { wardId: 'WARD_TEMP_ACTIVE', wardName: 'Temporary Active Patients' },
      ...STANDARD_WARD_DEFINITIONS
    ];
  }, []);

  // Ward-wise counts for Active and Temporary Active patients
  const wardPatientCountsMap = useMemo(() => {
    const counts = {};
    for (const w of STANDARD_WARD_DEFINITIONS) {
      counts[w.wardId] = { active: 0, temp: 0 };
    }
    for (const p of allActivePatients) {
      const wid = p.wardId || getCanonicalWardId(p.wardName || p.admissionWard, p.gender);
      if (!counts[wid]) counts[wid] = { active: 0, temp: 0 };
      counts[wid].active += 1;
    }
    for (const p of wcTempActiveList) {
      const wid = p.wardId || getCanonicalWardId(p.previousWard || p.wardName || p.admissionWard, p.gender);
      if (!counts[wid]) counts[wid] = { active: 0, temp: 0 };
      counts[wid].temp += 1;
    }
    return counts;
  }, [allActivePatients, wcTempActiveList]);

  // Relevant Temporary Active Patient Table records to display dynamically in the Destination Ward List Box
  const relevantTempActiveRecordsForDropdown = useMemo(() => {
    const highlightedOption =
      wcDestHighlightIdx >= 0 && wcDestHighlightIdx < destinationWardOptions.length
        ? destinationWardOptions[wcDestHighlightIdx]
        : null;
    const filterWardId =
      highlightedOption && highlightedOption.wardId !== 'WARD_TEMP_ACTIVE'
        ? highlightedOption.wardId
        : wcDestinationWard && getCanonicalWardId(wcDestinationWard) !== 'WARD_TEMP_ACTIVE'
        ? getCanonicalWardId(wcDestinationWard)
        : null;

    if (filterWardId) {
      const wardMatches = wcTempActiveList.filter(p => {
        const pWid = p.wardId || getCanonicalWardId(p.previousWard || p.wardName, p.gender);
        return pWid === filterWardId;
      });
      if (wardMatches.length > 0) {
        return wardMatches.slice(0, 50);
      }
    }
    return wcTempActiveList.slice(0, 50);
  }, [wcTempActiveList, wcDestHighlightIdx, wcDestinationWard, destinationWardOptions]);

  // Scroll highlighted destination ward into view inside the list box only (without scrolling the page)
  useEffect(() => {
    if (wcDestDropdownOpen && wcDestListRef.current && wcDestHighlightIdx >= 0) {
      const itemEl = wcDestListRef.current.querySelector(`[data-dest-ward-idx="${wcDestHighlightIdx}"]`);
      if (itemEl && itemEl.scrollIntoView) {
        itemEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [wcDestHighlightIdx, wcDestDropdownOpen]);

  // Step B Keyboard Navigation & Shortcuts (F, M, T, ArrowUp, ArrowDown, Enter)
  const handleDestWardKeyDown = (e) => {
    const key = e.key;
    const upperKey = key.toUpperCase();

    if (key === 'ArrowDown') {
      e.preventDefault();
      if (!wcDestDropdownOpen) {
        setWcDestDropdownOpen(true);
        setWcDestHighlightIdx(0);
      } else {
        setWcDestHighlightIdx(prev => {
          const next = prev < destinationWardOptions.length - 1 ? prev + 1 : 0;
          setWcDestinationWard(destinationWardOptions[next].wardName);
          return next;
        });
      }
      return;
    }

    if (key === 'ArrowUp') {
      e.preventDefault();
      if (!wcDestDropdownOpen) {
        setWcDestDropdownOpen(true);
        setWcDestHighlightIdx(destinationWardOptions.length - 1);
      } else {
        setWcDestHighlightIdx(prev => {
          const next = prev > 0 ? prev - 1 : destinationWardOptions.length - 1;
          setWcDestinationWard(destinationWardOptions[next].wardName);
          return next;
        });
      }
      return;
    }

    if (key === 'Enter') {
      e.preventDefault();
      if (wcDestDropdownOpen && wcDestHighlightIdx >= 0 && wcDestHighlightIdx < destinationWardOptions.length) {
        const chosen = destinationWardOptions[wcDestHighlightIdx];
        const isSameActiveWard =
          wcPatient &&
          !wcPatient.isFromTemporaryTable &&
          chosen.wardId === wcPatient.currentWardId;
        const isAlreadyExplicitTemp =
          wcPatient &&
          wcPatient.isExplicitlyTemp &&
          chosen.wardId === 'WARD_TEMP_ACTIVE';
        if (isSameActiveWard || isAlreadyExplicitTemp) {
          setWcError(`Patient is already in "${chosen.wardName}". Please choose a different destination ward.`);
          return;
        }
        setWcError('');
        setWcDestinationWard(chosen.wardName);
        setWcDestDropdownOpen(false);
        setTimeout(() => {
          if (wcSaveBtnRef.current) wcSaveBtnRef.current.focus({ preventScroll: true });
        }, 40);
      } else if (wcDestinationWard) {
        setWcDestDropdownOpen(false);
        setTimeout(() => {
          if (wcSaveBtnRef.current) wcSaveBtnRef.current.focus({ preventScroll: true });
        }, 40);
      } else {
        setWcDestDropdownOpen(true);
      }
      return;
    }

    if (key === 'Escape') {
      e.preventDefault();
      setWcDestDropdownOpen(false);
      return;
    }

    // Fast First-Letter Jump Shortcuts ('F' for Female Wards, 'M' for Male Wards, 'T' for Temporary Active Patients, etc.)
    if (/^[a-zA-Z]$/.test(key) && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      if (!wcDestDropdownOpen) {
        setWcDestDropdownOpen(true);
      }
      const matchingIndices = destinationWardOptions
        .map((w, idx) => (w.wardName.toUpperCase().startsWith(upperKey) ? idx : -1))
        .filter(idx => idx !== -1);

      if (matchingIndices.length > 0) {
        const currentPos = matchingIndices.indexOf(wcDestHighlightIdx);
        const nextIdx = currentPos >= 0 && currentPos + 1 < matchingIndices.length
          ? matchingIndices[currentPos + 1]
          : matchingIndices[0];
        setWcDestHighlightIdx(nextIdx);
        setWcDestinationWard(destinationWardOptions[nextIdx].wardName);
        setWcError('');
      }
    }
  };

  // Save Ward Transfer Transaction & Continuous Entry (A -> B -> A -> B)
  // Updates both Temporary Active Patient Table and Active Patient Table counts in real time
  const handleSaveWardTransfer = async (e) => {
    if (e) e.preventDefault();
    if (wcIsSaving) return;

    setWcError('');
    setWcSuccessMsg('');

    if (!wcPatient || !wcPatient.patientId) {
      setWcError('Step A: Please enter a valid IP Number and press Enter to load the patient first.');
      scrollToTopAndOpen(wcStepASectionRef, () => {
        if (wcIpInputRef.current) wcIpInputRef.current.focus({ preventScroll: true });
      });
      return;
    }

    if (!wcDestinationWard) {
      setWcError('Step B: Please select the destination ward ("Ward to be Transferred To").');
      scrollToTopAndOpen(wcStepBSectionRef, () => {
        setWcDestDropdownOpen(true);
        if (wcDestTriggerRef.current) wcDestTriggerRef.current.focus({ preventScroll: true });
      });
      return;
    }

    const destWardId = getCanonicalWardId(wcDestinationWard);
    const isTransferToTempActive = destWardId === 'WARD_TEMP_ACTIVE';

    // Block only if patient is already in the exact same Active Ward (or already explicitly in Temporary Active Patients)
    const isSameActiveWard = !wcPatient.isFromTemporaryTable && destWardId === wcPatient.currentWardId;
    const isAlreadyExplicitTemp = wcPatient.isExplicitlyTemp && isTransferToTempActive;
    if (isSameActiveWard || isAlreadyExplicitTemp) {
      setWcError(`Patient ${wcPatient.patientId} is already admitted in "${wcCurrentWard}". Please select a different destination ward.`);
      return;
    }

    setWcIsSaving(true);
    try {
      const timestampStr = `${wcDate} ${wcTime}`.trim();
      const officerName = currentUser?.officerName || 'Ward Staff';
      const effectivePrevWard = wcPatient.recordedWardName || wcCurrentWard || 'Unassigned';

      // 1. Try primary atomic ward-transfer endpoint
      let apiData = {};
      const res = await fetch(`${API_BASE_URL}/api/patients/ward-transfer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'username': officerName
        },
        body: JSON.stringify({
          patientId: wcPatient.patientId,
          destinationWard: wcDestinationWard,
          expectedPreviousWard: '',
          transferDateTime: timestampStr,
          transferredBy: officerName
        })
      }).catch(() => null);

      if (res && res.ok) {
        apiData = await res.json().catch(() => ({}));
      } else {
        // Fallback to standard PUT /api/patients/id/{patientId} so database wardName is always updated
        const basePatient = wcPatient.raw || {};
        const getRes = await fetch(`${API_BASE_URL}/api/patients/id/${encodeURIComponent(wcPatient.patientId)}`).catch(() => null);
        const latestObj = (getRes && getRes.ok) ? await getRes.json().catch(() => basePatient) : basePatient;
        if (latestObj && latestObj.patientId) {
          await fetch(`${API_BASE_URL}/api/patients/id/${encodeURIComponent(wcPatient.patientId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...latestObj,
              wardName: isTransferToTempActive ? effectivePrevWard : wcDestinationWard,
              status: isTransferToTempActive ? 'TEMPORARY_ACTIVE' : 'ADMITTED'
            })
          }).catch(() => null);
        }
      }

      const finalPid = apiData.patientId || wcPatient.patientId;
      const finalName = apiData.patientName || wcPatient.patientName;
      const finalPrevWard = apiData.previousWardName || effectivePrevWard;
      const finalNewWard = apiData.newWardName || wcDestinationWard;
      const finalDate = apiData.transferDate || wcDate;
      const finalTime = apiData.transferTime || wcTime;
      const finalCaseType = apiData.caseType || wcPatient.caseType || 'NON MLC';

      if (isTransferToTempActive) {
        // Move to Temporary Active Patient Table & remove from Active Patient Table
        recordTemporaryActiveTransfer({
          patientId: finalPid,
          ipNumber: finalPid,
          patientName: finalName,
          previousWard: finalPrevWard,
          previousWardName: finalPrevWard,
          transferDate: finalDate,
          transferTime: finalTime,
          transferTimestamp: apiData.transferTimestamp || timestampStr,
          caseType: finalCaseType,
          age: wcPatient.age,
          gender: wcPatient.gender,
          transferredBy: officerName
        });
      } else {
        // Move to Active Patient Table in the selected Destination Ward & remove from Temporary Active Patient Table
        recordRegularWardTransfer({
          patientId: finalPid,
          ipNumber: finalPid,
          patientName: finalName,
          previousWardName: finalPrevWard,
          newWardName: finalNewWard,
          transferDate: finalDate,
          transferTime: finalTime,
          transferTimestamp: apiData.transferTimestamp || timestampStr,
          caseType: finalCaseType,
          transferredBy: officerName
        });
      }

      // Preserve full Transfer History
      appendLocalWardTransferHistory({
        transferId: apiData.transferId,
        patientId: finalPid,
        patientName: finalName,
        previousWardName: wcPatient.isFromTemporaryTable ? `Temporary Active (${finalPrevWard})` : finalPrevWard,
        newWardName: finalNewWard,
        transferTimestamp: apiData.transferTimestamp || timestampStr,
        caseType: finalCaseType,
        transferredBy: officerName
      });

      // Immediately refresh Live Patient Count Report & tables from DB
      await syncServerDateTime();
      await fetchActivePatientsAndCounts(selectedWard, true);

      const successText = isTransferToTempActive
        ? `✓ Transferred IP ${finalPid} (${finalName}) from "${finalPrevWard}" → "Temporary Active Patients" Table. Live Patient Count Report updated.`
        : wcPatient.isFromTemporaryTable
        ? `✓ Transferred IP ${finalPid} (${finalName}) from "Temporary Active Patient Table (TAP)" → Active Ward "${finalNewWard}". Live Patient Count Report updated.`
        : `✓ Transferred IP ${finalPid} (${finalName}) from "${finalPrevWard}" → "${finalNewWard}" at ${apiData.transferTimestamp || timestampStr}. Live Patient Count Report updated.`;
      setWcSuccessMsg(successText);

      // Clear previous values for Continuous Entry (A -> B -> A -> B)
      setWcIpNumber('');
      setWcPatient(null);
      setWcCurrentWard('');
      setWcDestinationWard('');
      setWcDestDropdownOpen(false);
      setWcDestHighlightIdx(-1);

      setTimeout(() => {
        if (wcIpInputRef.current) {
          wcIpInputRef.current.focus({ preventScroll: true });
        }
      }, 50);
    } catch (err) {
      setWcError('Transaction error while saving ward transfer. Please try again.');
    } finally {
      setWcIsSaving(false);
    }
  };

  // Load Ward Transfer Audit History (merges DB history + local transfer history)
  const handleOpenTransferHistory = async () => {
    setWcHistoryModalOpen(true);
    setWcLoadingHistory(true);
    try {
      const localHistory = getLocalWardTransferHistory();
      const res = await fetch(`${API_BASE_URL}/api/patients/ward-transfer/history?limit=100`).catch(() => null);
      if (res && res.ok) {
        const list = await res.json();
        const serverArr = Array.isArray(list) ? list : [];
        const seenKeys = new Set(serverArr.map(r => `${r.patientId}_${r.transferTimestamp}`));
        const combined = [...serverArr];
        for (const loc of localHistory) {
          const key = `${loc.patientId}_${loc.transferTimestamp}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            combined.push(loc);
          }
        }
        setWcHistoryList(combined);
      } else {
        setWcHistoryList(localHistory);
      }
    } catch (e) {
      console.warn('Failed to fetch ward transfer history:', e);
      setWcHistoryList(getLocalWardTransferHistory());
    } finally {
      setWcLoadingHistory(false);
    }
  };

  // Open Dedicated Temporary Active Patients Table Modal without flickering existing table data
  const handleOpenTemporaryActiveModal = useCallback(async () => {
    setWcTempActiveModalOpen(true);
    if (!hasLoadedOnceRef.current) {
      setWcLoadingTempActive(true);
    }
    try {
      await fetchActivePatientsAndCounts(selectedWard, true);
    } finally {
      setWcLoadingTempActive(false);
    }
  }, [selectedWard, fetchActivePatientsAndCounts]);

  const handleManualLiveSync = useCallback(() => {
    fetchActivePatientsAndCounts(selectedWard, true);
  }, [selectedWard, fetchActivePatientsAndCounts]);

  // =========================================================================
  // DISCHARGE PATIENT HANDLERS (Existing Discharge Workflow Preserved)
  // =========================================================================
  const handleFindPatient = async (e, directPatient = null) => {
    if (e) e.preventDefault();
    const queryNum = directPatient 
      ? (directPatient.patientId || '').replace(ipPrefix, '').replace(/\D/g, '')
      : ipNumber.trim();

    if (!queryNum) return;

    const fullIp = `${ipPrefix}${queryNum}`;
    setIsSearching(true);
    setSearchError('');
    setPatientData(null);
    setSuccessData(null);
    setIsDropdownOpen(false);

    try {
      let data = directPatient;
      if (!data) {
        data = wardPatients.find(p => (p.patientId === fullIp || p.patientId === queryNum));
      }

      if (!data) {
        const res = await fetch(`${API_BASE_URL}/api/patients/id/${fullIp}`).catch(() => null);
        if (res && res.ok) {
          data = await res.json();
        }
      }

      if (data) {
        const isDischarged = data.status && data.status.toUpperCase() === 'DISCHARGED';
        if (isDischarged) {
          setSearchError(`Patient ${fullIp} is already DISCHARGED. Only active in-patients can be discharged.`);
          setIsSearching(false);
          return;
        }

        const selectedWardId = getCanonicalWardId(selectedWard);
        const patWardRaw = data.wardName || data.admissionWard || '';
        const patWardId = getCanonicalWardId(patWardRaw);

        if (selectedWardId !== 'ALL_WARD' && patWardId !== selectedWardId) {
          setSearchError(
            `Ward Mismatch: Patient ${fullIp} (${data.patientName || ''}) is currently admitted in "${getCanonicalWardName(patWardRaw) || patWardRaw}". ` +
            `Selected Ward is "${selectedWard}". Switch to "${getCanonicalWardName(patWardRaw)}" or "All Ward", or use Ward Changes first.`
          );
          setIsSearching(false);
          return;
        }

        setPatientData({
          ipNumber: fullIp,
          patientId: data.patientId || fullIp,
          patientName: data.patientName || '',
          wardName: getCanonicalWardName(patWardRaw) || patWardRaw || selectedWard,
          caseType: data.caseType || 'NON MLC',
          raw: data
        });
      } else {
        setSearchError(`Active patient with IP Number ${fullIp} was not found.`);
      }
    } catch (err) {
      setSearchError('Error connecting to patient server.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleDischargeTypeChange = (value) => {
    const upperVal = (value || '').toUpperCase();
    let selectedType = value;
    let shouldAdvance = false;

    if (upperVal === 'N') {
      selectedType = 'Normal Discharge';
      shouldAdvance = true;
    } else if (upperVal === 'R') {
      selectedType = 'Refer Higher Institution';
      shouldAdvance = true;
    } else if (upperVal === 'D') {
      selectedType = 'Death';
      shouldAdvance = true;
    } else if (upperVal === 'A') {
      selectedType = 'Abscond';
      shouldAdvance = true;
    } else {
      const matches = DISCHARGE_TYPES.map(t => t.toUpperCase());
      const idx = matches.indexOf(upperVal);
      if (idx !== -1) {
        selectedType = DISCHARGE_TYPES[idx];
        shouldAdvance = true;
      }
    }

    setDischargeType(selectedType);

    if (shouldAdvance) {
      setIsDischargeTypeListOpen(false);
      setTimeout(() => {
        const confirmBtn = document.getElementById('confirmDischargeButton');
        if (confirmBtn) {
          confirmBtn.focus({ preventScroll: true });
        }
      }, 50);
    }
  };

  const handleOpenConfirmModal = (e) => {
    e.preventDefault();
    if (!patientData) {
      alert('Please find an active patient first.');
      return;
    }
    if (!dischargeType) {
      alert('Please select a Discharge Type.');
      return;
    }
    setShowConfirmModal(true);
  };

  const generateDischargeId = () => {
    const year = new Date().getFullYear();
    const storedCount = parseInt(localStorage.getItem('gh_discharge_counter') || '1', 10);
    const nextCount = storedCount + 1;
    localStorage.setItem('gh_discharge_counter', nextCount.toString());
    const seq = String(storedCount).padStart(6, '0');
    return `DIS-${year}-${seq}`;
  };

  const handleConfirmDischarge = async () => {
    if (isSubmitting || !patientData) return;
    if (!dischargeType || !dischargeType.trim()) {
      alert('Please select a Discharge Type before proceeding.');
      return;
    }
    setIsSubmitting(true);

    const generatedId = generateDischargeId();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      let targetTable = 'general_side_discharge';
      if (dischargeType === 'Death') {
        targetTable = 'death_discharge';
      } else if (patientData.caseType === 'MLC') {
        targetTable = 'mlc_discharge';
      } else if (['LWD', 'CH-M', 'CH-F', 'PS2', 'Labour Ward', 'CH-Children Ward', 'SNCU', 'Children Ward'].includes(patientData.wardName)) {
        targetTable = 'maternity_block_discharge';
      } else if (['CMCHIS M', 'CMCHIS F', 'HD-Dialysis ward', 'CMCHIS Male Ward', 'CMCHIS Female Ward', 'Dialysis Ward', 'Dialysis Patient admitted in AE Ward'].includes(patientData.wardName)) {
        targetTable = 'insurance_block_discharge';
      }

      const now = new Date();
      const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
      const localTime = now.toTimeString().split(' ')[0];
      const preparedBy = currentUser?.officerName || localStorage.getItem('username') || localStorage.getItem('dischargeUser') || 'Discharge Officer';

      const res = await fetch(`${API_BASE_URL}/api/discharge/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('dischargeToken') || ''}`
        },
        body: JSON.stringify({
          ipNumber: patientData.ipNumber,
          patientId: patientData.patientId,
          patientName: patientData.patientName,
          dischargeWard: patientData.wardName,
          dischargeDate,
          dischargeTime,
          dischargeType,
          caseType: patientData.caseType,
          destinationTable: targetTable,
          officerName: currentUser?.officerName || 'Discharge Officer',
          mobileNumber: currentUser?.mobileNumber || '',
          dischargeId: generatedId,
          documentCompletedDate: localToday,
          documentCompletedTime: localTime,
          documentPreparedBy: preparedBy
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      let data = null;
      if (res.ok) {
        data = await res.json();
      } else {
        const fallbackRes = await fetch(`${API_BASE_URL}/api/patients/${patientData.patientId}/discharge`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dischargeType,
            dischargeWard: patientData.wardName,
            dischargeDate: `${dischargeDate}T${dischargeTime}`,
            destinationTable: targetTable,
            caseType: patientData.caseType,
            summaryText: '',
            documentCompletedDate: localToday,
            documentCompletedTime: localTime,
            documentPreparedBy: preparedBy
          })
        }).catch(() => null);

        if (fallbackRes && fallbackRes.ok) {
          data = await fallbackRes.json();
        } else {
          let errMsg = 'Discharge failed. Please try again.';
          try { const errData = await res.json(); errMsg = errData.error || errMsg; } catch {}
          throw new Error(errMsg);
        }
      }

      let retDischargeNum = data?.dischargeNumber || data?.dischargeId || data?.destinationId;
      let retSlNo = data?.slNo;

      if (!retDischargeNum) {
        if (patientData.caseType === 'MLC') {
          retDischargeNum = `MLC-${parseInt(localStorage.getItem('gh_discharge_mlc_count') || '1890', 10)}`;
        } else if (patientData.wardName && (patientData.wardName.includes('Labour') || patientData.wardName.includes('Children') || patientData.wardName.includes('Female Ward'))) {
          retDischargeNum = `MAT-${parseInt(localStorage.getItem('gh_discharge_mat_count') || '3567', 10)}`;
        } else {
          retDischargeNum = `GEN-${parseInt(localStorage.getItem('gh_discharge_gen_count') || '2140', 10)}`;
        }
      }
      if (!retSlNo) {
        retSlNo = parseInt(localStorage.getItem('gh_discharge_sl_counter') || '14840', 10);
        localStorage.setItem('gh_discharge_sl_counter', (retSlNo + 1).toString());
      }

      // Ensure discharged patient is removed from Temporary Active transfers as well
      removeTemporaryActiveTransfer(patientData.patientId || patientData.ipNumber);

      const existingLogs = JSON.parse(localStorage.getItem('gh_discharge_audit_logs') || '[]');
      existingLogs.unshift({
        slNo: retSlNo,
        dischargeNumber: retDischargeNum,
        dischargeId: retDischargeNum,
        ipNumber: patientData.ipNumber,
        patientName: patientData.patientName,
        wardName: patientData.wardName,
        dischargeDate,
        dischargeTime,
        dischargeType,
        caseType: patientData.caseType,
        officer: currentUser?.officerName || 'Discharge Officer',
        timestamp: new Date().toISOString()
      });
      localStorage.setItem('gh_discharge_audit_logs', JSON.stringify(existingLogs));
      window.dispatchEvent(new CustomEvent('gh_discharge_updated'));

      setShowConfirmModal(false);
      setSuccessData({
        dischargeNumber: retDischargeNum,
        slNo: retSlNo,
        dischargeId: retDischargeNum,
        patientName: patientData.patientName,
        ipNumber: patientData.ipNumber,
        dischargeWard: patientData.wardName,
        dischargeType: dischargeType
      });

      // Refresh active and temporary active patients and counts after discharge
      fetchActivePatientsAndCounts(selectedWard);
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        alert('Request timed out after 30 seconds. The server may be busy. Please try again.');
      } else {
        alert('Error recording discharge transaction: ' + err.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSuccessData(null);
    setPatientData(null);
    setIpNumber('');
    setDischargeType('');
    syncServerDateTime();
    fetchActivePatientsAndCounts(selectedWard);
  };

  // Live Patient Count Report metrics (strictly disjoint & deduplicated)
  const tempActivePatientCount = wcTempActiveList.length;
  const activePatientCount = allActivePatients.length;
  const combinedTotalPatientCount = tempActivePatientCount + activePatientCount;

  return (
    <div className="gh-discharge-standalone-root" style={{ minHeight: '100vh', width: '100%', maxWidth: '100vw', overflowX: 'hidden', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', boxSizing: 'border-box' }}>
      <style>{`
        @media (max-width: 768px) {
          .gh-discharge-header {
            padding: 0.7rem 0.85rem !important;
            gap: 0.65rem !important;
          }
          .gh-discharge-header-title {
            font-size: 0.96rem !important;
          }
          .gh-discharge-header-actions {
            width: 100% !important;
            justify-content: space-between !important;
            gap: 0.45rem !important;
          }
          .gh-discharge-mode-btn {
            flex: 1 1 auto !important;
            padding: 0.4rem 0.6rem !important;
          }
          .gh-discharge-main {
            padding: 0.75rem 0.55rem 2.5rem 0.55rem !important;
          }
          .gh-wc-card-header {
            padding: 0.85rem 0.95rem !important;
          }
          .gh-wc-card-body {
            padding: 0.95rem 0.85rem !important;
          }
          .gh-dis-card {
            padding: 1rem 0.85rem !important;
          }
          .gh-dis-blue-banner {
            padding: 0.75rem 0.85rem !important;
            flex-wrap: wrap !important;
          }
          .gh-form-row-grid {
            grid-template-columns: 1fr !important;
            gap: 0.4rem !important;
          }
          .gh-date-time-grid {
            grid-template-columns: 1fr 1fr !important;
            gap: 0.6rem !important;
          }
          .gh-wc-patient-pill-row {
            margin-left: 0 !important;
            padding-left: 0 !important;
          }
          .gh-ip-action-row {
            flex-wrap: wrap !important;
          }
          .gh-ip-lookup-btn {
            padding: 0.6rem 0.8rem !important;
            font-size: 0.84rem !important;
          }
          .gh-selected-ward-box {
            width: 100% !important;
            max-width: 100% !important;
          }
          .gh-listbox-dropdown {
            left: 0 !important;
            right: 0 !important;
            max-height: min(52vh, 270px) !important;
          }
          .gh-wc-dest-dropdown {
            left: 0 !important;
            right: 0 !important;
            max-height: min(56vh, 300px) !important;
          }
          .gh-action-btns-row {
            gap: 0.75rem !important;
          }
          .gh-action-btns-row button {
            flex: 1 !important;
            min-width: 0 !important;
            padding: 0.68rem 1rem !important;
          }
        }
        @media (max-width: 420px) {
          .gh-date-time-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
      
      {/* ─────────────────────────────────────────────────────────────
          1. TOP HEADER WITH MUTUALLY EXCLUSIVE "WARD CHANGE" & "DISCHARGE" BUTTONS
          ───────────────────────────────────────────────────────────── */}
      <header className="gh-discharge-header" style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '0.85rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', flexWrap: 'wrap', gap: '1rem' }}>
        
        {/* Left: TN Emblem & Hospital Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
          <img 
            src={tnLogo} 
            alt="TN Emblem" 
            style={{ width: '46px', height: '46px', borderRadius: '50%', objectFit: 'contain', flexShrink: 0 }}
            onError={(e) => { e.target.src = '/new_logo.jpg'; }}
          />
          <div style={{ minWidth: 0 }}>
            <h1 className="gh-discharge-header-title" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', letterSpacing: '0.5px' }}>
              GOVERNMENT HOSPITAL, VIRUDHACHALAM
            </h1>
            <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.8rem', fontWeight: 700, color: '#475569', letterSpacing: '0.5px' }}>
              CUDDALORE DISTRICT
            </p>
          </div>
        </div>

        {/* Right: Mutually Exclusive Toggle Buttons (Ward Change | Discharge) & Logout */}
        <div className="gh-discharge-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          
          {/* Toggle Button 1: Ward Change */}
          <button
            type="button"
            className="gh-discharge-mode-btn"
            onClick={() => handleSwitchMode('WARD_CHANGE')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.45rem 1.05rem',
              backgroundColor: activeMode === 'WARD_CHANGE' ? '#dcfce7' : '#f0fdf4',
              border: activeMode === 'WARD_CHANGE' ? '2.5px solid #15803d' : '1.5px solid #86efac',
              borderRadius: '10px',
              cursor: 'pointer',
              boxShadow: activeMode === 'WARD_CHANGE' ? '0 3px 10px rgba(21, 128, 61, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
            title="Open Ward Changes Window"
          >
            <div style={{ color: '#15803d', display: 'flex', alignItems: 'center' }}>
              <ArrowRightLeft size={20} />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#14532d', lineHeight: 1.2 }}>
                Ward Change
              </div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#dc2626' }}>
                (Discharge Only Access)
              </div>
            </div>
          </button>

          {/* Toggle Button 2: Discharge */}
          <button
            type="button"
            className="gh-discharge-mode-btn"
            onClick={() => handleSwitchMode('DISCHARGE')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.45rem 1.05rem',
              backgroundColor: activeMode === 'DISCHARGE' ? '#fce7f3' : '#fdf2f8',
              border: activeMode === 'DISCHARGE' ? '2.5px solid #be185d' : '1.5px solid #fbcfe8',
              borderRadius: '10px',
              cursor: 'pointer',
              boxShadow: activeMode === 'DISCHARGE' ? '0 3px 10px rgba(190, 24, 93, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
            title="Open Discharge Patient Window"
          >
            <div style={{ color: '#db2777', display: 'flex', alignItems: 'center' }}>
              <Bed size={20} />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#be185d', lineHeight: 1.2 }}>
                Discharge
              </div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#dc2626' }}>
                (Discharge Only Access)
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: '#ffffff',
              color: '#dc2626',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              padding: '0.5rem 0.9rem',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
            title="Sign out of Discharge module"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. MUTUALLY EXCLUSIVE MAIN CONTENT BODY
          ───────────────────────────────────────────────────────────── */}
      <main className="gh-discharge-main" style={{ flex: 1, padding: '2rem 1.5rem', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', boxSizing: 'border-box', width: '100%' }}>
        
        {/* =============================================================
            VIEW A: WARD CHANGES WINDOW (Rendered ONLY when activeMode === 'WARD_CHANGE')
            ============================================================= */}
        {activeMode === 'WARD_CHANGE' && (
          <div ref={wcCardTopRef} style={{ width: '100%', maxWidth: '680px', backgroundColor: '#ffffff', borderRadius: '14px', border: '2px solid #cbd5e1', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)', overflow: 'visible', boxSizing: 'border-box' }}>
            
            {/* Window Title Bar: Explicitly "WARD CHANGES" */}
            <div className="gh-wc-card-header" style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flexShrink: 0 }}>
                  <ArrowRightLeft size={22} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 900, color: '#0f172a', letterSpacing: '0.6px' }}>
                    WARD CHANGES
                  </h2>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b' }}>
                    In-Patient Inter-Ward Transfer & Audit Entry (Step A → Step B → Save)
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleOpenTemporaryActiveModal}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: '#fef3c7',
                    color: '#92400e',
                    border: '1.5px solid #f59e0b',
                    borderRadius: '8px',
                    padding: '0.45rem 0.85rem',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(245, 158, 11, 0.15)'
                  }}
                  title="Open Temporary Active Patients Table"
                >
                  <Clock size={16} /> Temporary Active Patients ({tempActivePatientCount})
                </button>

                <button
                  type="button"
                  onClick={handleOpenTransferHistory}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    border: '1px solid #bfdbfe',
                    borderRadius: '8px',
                    padding: '0.45rem 0.85rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <History size={16} /> Transfer History
                </button>
              </div>
            </div>

            <div className="gh-wc-card-body" style={{ padding: '1.5rem 1.75rem' }}>

              {/* ─────────────────────────────────────────────────────────
                  LIVE PATIENT COUNT REPORT (Real-Time Database Tables)
                  ───────────────────────────────────────────────────────── */}
              <LivePatientCountReport
                tempCount={tempActivePatientCount}
                activeCount={activePatientCount}
                totalCount={combinedTotalPatientCount}
                onOpenTempModal={handleOpenTemporaryActiveModal}
                onManualSync={handleManualLiveSync}
              />
              
              {/* Auto Date & Time Bar */}
              <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '0.85rem 1rem', marginBottom: '1.35rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    Auto Date & Time (Server Synced)
                  </span>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={wcManualEdit}
                      onChange={(e) => setWcManualEdit(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    Manual Edit
                  </label>
                </div>

                <div className="gh-date-time-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.3rem' }}>
                      WARD CHANGE DATE <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={wcDate}
                        onChange={(e) => setWcDate(e.target.value)}
                        readOnly={!wcManualEdit}
                        style={{
                          width: '100%',
                          padding: '0.55rem 2rem 0.55rem 0.75rem',
                          borderRadius: '7px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.92rem',
                          fontWeight: 700,
                          color: '#0f172a',
                          backgroundColor: wcManualEdit ? '#ffffff' : '#f1f5f9',
                          boxSizing: 'border-box'
                        }}
                      />
                      <Calendar size={16} style={{ position: 'absolute', right: '10px', color: '#64748b', pointerEvents: 'none' }} />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.3rem' }}>
                      WARD CHANGE TIME <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={wcTime}
                        onChange={(e) => setWcTime(e.target.value)}
                        readOnly={!wcManualEdit}
                        style={{
                          width: '100%',
                          padding: '0.55rem 2rem 0.55rem 0.75rem',
                          borderRadius: '7px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.92rem',
                          fontWeight: 700,
                          color: '#0f172a',
                          backgroundColor: wcManualEdit ? '#ffffff' : '#f1f5f9',
                          boxSizing: 'border-box'
                        }}
                      />
                      <Clock size={16} style={{ position: 'absolute', right: '10px', color: '#64748b', pointerEvents: 'none' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Error Banner */}
              {wcError && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.8rem 1rem', backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.88rem', fontWeight: 700, marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                    <span>{wcError}</span>
                  </div>
                  {wcIpNumber && (
                    <button
                      type="button"
                      onClick={() => handleWardChangeLookup()}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        backgroundColor: '#ffffff',
                        color: '#dc2626',
                        border: '1px solid #fca5a5',
                        borderRadius: '6px',
                        padding: '0.3rem 0.6rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <RefreshCw size={13} /> Refresh
                    </button>
                  )}
                </div>
              )}

              {/* Success Banner */}
              {wcSuccessMsg && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.8rem 1rem', backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '8px', color: '#15803d', fontSize: '0.88rem', fontWeight: 700, marginBottom: '1.25rem' }}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                  <span>{wcSuccessMsg}</span>
                </div>
              )}

              {/* Step A: IP Number Entry */}
              <div ref={wcStepASectionRef} style={{ marginBottom: '1.15rem', position: 'relative' }}>
                <div className="gh-form-row-grid" style={{ display: 'grid', gridTemplateColumns: '190px 1fr', alignItems: 'center', gap: '0.85rem' }}>
                  <label htmlFor="wardChangeIpInput" style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ backgroundColor: '#dbeafe', color: '#1d4ed8', fontWeight: 900, fontSize: '0.75rem', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid #93c5fd' }}>A</span>
                    IP Number <span style={{ color: '#dc2626' }}>*</span>
                  </label>

                  <div className="gh-ip-action-row" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', position: 'relative' }}>
                    <div style={{ display: 'flex', flex: 1, minWidth: '180px', border: '1.5px solid #2563eb', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
                      <span style={{ padding: '0 0.75rem', backgroundColor: '#eff6ff', color: '#1e40af', fontWeight: 800, display: 'flex', alignItems: 'center', borderRight: '1px solid #bfdbfe', fontSize: '0.92rem' }}>
                        {ipPrefix}
                      </span>
                      <input
                        id="wardChangeIpInput"
                        ref={wcIpInputRef}
                        type="text"
                        placeholder="IP No... (Press Enter)"
                        value={wcIpNumber}
                        onChange={(e) => {
                          const nextVal = e.target.value.replace(/\D/g, '');
                          setWcIpNumber(nextVal);
                          setWcError('');
                          setWcDestDropdownOpen(false);
                          setWcIsIpDropdownOpen(true);
                        }}
                        onClick={() => {
                          setWcDestDropdownOpen(false);
                          scrollToTopAndOpen(wcStepASectionRef, () => {
                            if (!wcPatient) setWcIsIpDropdownOpen(true);
                          });
                        }}
                        onFocus={() => {
                          setWcDestDropdownOpen(false);
                          if (!wcPatient && wcIpNumber.trim().length > 0) {
                            setWcIsIpDropdownOpen(true);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleWardChangeLookup(e);
                          }
                        }}
                        autoComplete="off"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: '0.6rem 0.75rem',
                          border: 'none',
                          outline: 'none',
                          fontSize: '0.98rem',
                          fontWeight: 800,
                          color: '#0f172a'
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      className="gh-ip-lookup-btn"
                      onClick={(e) => handleWardChangeLookup(e)}
                      disabled={wcIsSearchingIp}
                      style={{
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0.62rem 1rem',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <Search size={16} />
                      <span>{wcIsSearchingIp ? 'Checking...' : 'Enter / Lookup'}</span>
                    </button>

                    {/* Step A Quick Suggestion Dropdown (Includes both Active & Temporary Active Patients) */}
                    {wcIsIpDropdownOpen && wcIpNumber.trim().length > 0 && filteredWardChangeIpSuggestions.length > 0 && (
                      <div
                        className="gh-listbox-dropdown"
                        style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          right: 0,
                          zIndex: 95,
                          marginTop: '4px',
                          backgroundColor: '#ffffff',
                          border: '2px solid #2563eb',
                          borderRadius: '8px',
                          boxShadow: '0 12px 24px rgba(15, 23, 42, 0.18)',
                          maxHeight: '220px',
                          overflowY: 'auto',
                          WebkitOverflowScrolling: 'touch'
                        }}
                      >
                        <div style={{ padding: '0.38rem 0.75rem', backgroundColor: '#eff6ff', borderBottom: '1px solid #bfdbfe', fontSize: '0.72rem', fontWeight: 800, color: '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 2 }}>
                          <span>MATCHING PATIENTS ({filteredWardChangeIpSuggestions.length})</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setWcIsIpDropdownOpen(false);
                            }}
                            style={{ background: 'none', border: 'none', color: '#1e40af', fontWeight: 800, fontSize: '0.72rem', cursor: 'pointer', padding: 0 }}
                          >
                            Close ✕
                          </button>
                        </div>
                        {filteredWardChangeIpSuggestions.map((p, idx) => {
                          const pid = p.patientId || p.ipNumber || '';
                          const isTemp = p.tableSource === 'TEMPORARY_ACTIVE';
                          const displayWard = getDisplayWardByRecordSource(p);
                          return (
                            <div
                              key={`${pid}_${idx}`}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setWcIsIpDropdownOpen(false);
                                handleWardChangeLookup(null, p);
                              }}
                              style={{
                                padding: '0.58rem 0.8rem',
                                cursor: 'pointer',
                                borderBottom: '1px solid #f1f5f9',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.5rem',
                                fontSize: '0.85rem',
                                backgroundColor: isTemp ? '#fffbeb' : '#ffffff'
                              }}
                            >
                              <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <strong style={{ color: '#1d4ed8', fontFamily: 'monospace' }}>{pid}</strong>
                                {' — '}
                                <strong style={{ color: '#0f172a' }}>{p.patientName}</strong>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                {!isTemp && (
                                  <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#334155' }}>
                                    {displayWard}
                                  </span>
                                )}
                                <span
                                  style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    padding: '0.12rem 0.42rem',
                                    borderRadius: '4px',
                                    backgroundColor: isTemp ? '#fef3c7' : '#dcfce7',
                                    color: isTemp ? '#92400e' : '#166534',
                                    border: isTemp ? '1px solid #f59e0b' : '1px solid #86efac'
                                  }}
                                >
                                  {isTemp ? 'TAP' : 'AP'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Patient Name & Active / Temporary Active Status Pill when found */}
                {wcPatient && (
                  <div className="gh-wc-patient-pill-row" style={{ marginLeft: '190px', paddingLeft: '0.85rem', marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        backgroundColor: wcPatient.isFromTemporaryTable ? '#fef3c7' : '#dcfce7',
                        color: wcPatient.isFromTemporaryTable ? '#92400e' : '#166534',
                        border: wcPatient.isFromTemporaryTable ? '1px solid #f59e0b' : '1px solid #86efac',
                        borderRadius: '6px',
                        padding: '0.2rem 0.6rem',
                        fontSize: '0.8rem',
                        fontWeight: 800
                      }}
                    >
                      ✓ {wcPatient.isFromTemporaryTable ? 'Temporary Active Patient' : 'Active Patient'}: {wcPatient.patientName} ({wcPatient.patientId})
                    </span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
                      Case: {wcPatient.caseType}
                    </span>
                  </div>
                )}
              </div>

              {/* Current Ward Name (Auto-populated from DB upon Step A) */}
              <div style={{ marginBottom: '1.15rem' }}>
                <div className="gh-form-row-grid" style={{ display: 'grid', gridTemplateColumns: '190px 1fr', alignItems: 'center', gap: '0.85rem' }}>
                  <label style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                    Current Ward Name
                  </label>
                  <input
                    type="text"
                    value={wcCurrentWard}
                    placeholder="Auto-filled when IP Number is entered"
                    readOnly
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.85rem',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.95rem',
                      fontWeight: 800,
                      backgroundColor: '#f1f5f9',
                      color: wcCurrentWard ? '#0f172a' : '#94a3b8',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* Step B: Ward to be Transferred To (Searchable Dropdown with F / M / T / Arrow / Enter Shortcuts + Temporary Active Patient Table Records) */}
              <div ref={wcStepBSectionRef} style={{ marginBottom: '1.6rem', position: 'relative' }}>
                <div className="gh-form-row-grid" style={{ display: 'grid', gridTemplateColumns: '190px 1fr', alignItems: 'center', gap: '0.85rem' }}>
                  <label style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ backgroundColor: '#dcfce7', color: '#15803d', fontWeight: 900, fontSize: '0.75rem', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid #86efac' }}>B</span>
                    <span>Ward to be Transferred To <span style={{ color: '#dc2626' }}>*</span></span>
                  </label>

                  <div style={{ position: 'relative' }}>
                    <div
                      ref={wcDestTriggerRef}
                      tabIndex={0}
                      role="combobox"
                      aria-expanded={wcDestDropdownOpen}
                      onClick={() => {
                        setWcIsIpDropdownOpen(false);
                        if (wcDestDropdownOpen) {
                          setWcDestDropdownOpen(false);
                        } else {
                          scrollToTopAndOpen(wcStepBSectionRef, () => {
                            setWcDestDropdownOpen(true);
                          });
                        }
                      }}
                      onKeyDown={handleDestWardKeyDown}
                      style={{
                        width: '100%',
                        padding: '0.62rem 0.85rem',
                        borderRadius: '8px',
                        border: wcDestDropdownOpen ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                        fontSize: '0.95rem',
                        fontWeight: 800,
                        backgroundColor: '#ffffff',
                        color: wcDestinationWard ? '#0f172a' : '#64748b',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        outline: 'none',
                        boxShadow: wcDestDropdownOpen ? '0 0 0 3px rgba(22, 163, 74, 0.15)' : 'none',
                        boxSizing: 'border-box'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '0.4rem' }}>
                        {wcDestinationWard || '-- Select Destination Ward (Press F, M, ↑/↓, Enter) --'}
                      </span>
                      {wcDestDropdownOpen ? <ChevronUp size={18} style={{ flexShrink: 0 }} /> : <ChevronDown size={18} style={{ flexShrink: 0 }} />}
                    </div>

                    <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.3rem', fontWeight: 600 }}>
                      Shortcuts: Press <strong>F</strong> for Female Wards, <strong>M</strong> for Male Wards, <strong>T</strong> for Temporary Active Patients, <strong>↑/↓</strong> to navigate, <strong>Enter</strong> to confirm.
                    </div>

                    {/* Destination Ward Dropdown List + Dynamic Temporary Active Patient Table Records */}
                    {wcDestDropdownOpen && (
                      <div
                        ref={wcDestListRef}
                        className="gh-wc-dest-dropdown"
                        style={{
                          position: 'absolute',
                          top: '44px',
                          left: 0,
                          right: 0,
                          zIndex: 90,
                          backgroundColor: '#ffffff',
                          border: '2px solid #16a34a',
                          borderRadius: '8px',
                          boxShadow: '0 14px 28px -4px rgba(0, 0, 0, 0.22)',
                          maxHeight: '330px',
                          overflowY: 'auto',
                          WebkitOverflowScrolling: 'touch'
                        }}
                      >
                        {/* Sticky List Box Header so mobile users always see the List Box title and Close button */}
                        <div
                          style={{
                            position: 'sticky',
                            top: 0,
                            zIndex: 3,
                            backgroundColor: '#15803d',
                            color: '#ffffff',
                            padding: '0.45rem 0.9rem',
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            letterSpacing: '0.3px'
                          }}
                        >
                          <span>SELECT DESTINATION WARD</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setWcDestDropdownOpen(false);
                            }}
                            style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer', padding: 0 }}
                          >
                            Close ✕
                          </button>
                        </div>

                        {destinationWardOptions.map((wObj, idx) => {
                          const isTempOption = wObj.wardId === 'WARD_TEMP_ACTIVE';
                          // Only mark a regular ward as "Current Ward" if the patient is already in the Active Patient Table for that ward
                          const isCurrentWard = wcPatient && (
                            isTempOption
                              ? wcPatient.isExplicitlyTemp
                              : (!wcPatient.isFromTemporaryTable && wObj.wardId === wcPatient.currentWardId)
                          );
                          const isHighlighted = idx === wcDestHighlightIdx;
                          const isSelected = wcDestinationWard === wObj.wardName;
                          const wCounts = wardPatientCountsMap[wObj.wardId] || { active: 0, temp: 0 };

                          return (
                            <div
                              key={wObj.wardId}
                              data-dest-ward-idx={idx}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                if (isCurrentWard) {
                                  setWcError(`Patient is already admitted in "${wObj.wardName}". Please choose a different ward.`);
                                  return;
                                }
                                setWcError('');
                                setWcDestinationWard(wObj.wardName);
                                setWcDestHighlightIdx(idx);
                                setWcDestDropdownOpen(false);
                                setTimeout(() => {
                                  if (wcSaveBtnRef.current) wcSaveBtnRef.current.focus({ preventScroll: true });
                                }, 40);
                              }}
                              onMouseEnter={() => setWcDestHighlightIdx(idx)}
                              style={{
                                padding: '0.62rem 0.9rem',
                                cursor: isCurrentWard ? 'not-allowed' : 'pointer',
                                borderBottom: isTempOption ? '2px solid #f59e0b' : '1px solid #f1f5f9',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.4rem',
                                fontSize: '0.92rem',
                                fontWeight: isHighlighted || isSelected || isTempOption ? 800 : 600,
                                backgroundColor: isHighlighted
                                  ? '#dcfce7'
                                  : isSelected
                                  ? '#f0fdf4'
                                  : isCurrentWard
                                  ? '#f8fafc'
                                  : isTempOption
                                  ? '#fffbeb'
                                  : '#ffffff',
                                color: isCurrentWard ? '#94a3b8' : isTempOption ? '#92400e' : '#0f172a'
                              }}
                            >
                              <span>{wObj.wardName}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                                {isCurrentWard ? (
                                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                                    Current Ward
                                  </span>
                                ) : isTempOption ? (
                                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#92400e', backgroundColor: '#fef3c7', border: '1px solid #f59e0b', padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                                    Temporary Active Table ({tempActivePatientCount})
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', backgroundColor: '#f1f5f9', padding: '0.08rem 0.4rem', borderRadius: '4px' }}>
                                    Active: {wCounts.active} | Temp: {wCounts.temp}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* Dynamic Temporary Active Patient Table Records inside Destination Ward List Box */}
                        <div
                          style={{
                            backgroundColor: '#fef3c7',
                            color: '#92400e',
                            padding: '0.45rem 0.9rem',
                            fontSize: '0.74rem',
                            fontWeight: 900,
                            borderTop: '2px solid #f59e0b',
                            borderBottom: '1px solid #fde68a',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span>TEMPORARY ACTIVE PATIENT TABLE RECORDS ({tempActivePatientCount})</span>
                          <span style={{ fontSize: '0.68rem', fontWeight: 700 }}>Tap record to load IP</span>
                        </div>

                        {relevantTempActiveRecordsForDropdown.length > 0 ? (
                          relevantTempActiveRecordsForDropdown.map((tempRec, rIdx) => {
                            const recIp = tempRec.patientId || tempRec.ipNumber || '-';
                            const recDisplayWard = getDisplayWardByRecordSource(tempRec);
                            const isSelectedPatient = wcPatient && String(wcPatient.patientId).toUpperCase() === String(recIp).toUpperCase();
                            return (
                              <div
                                key={`temp_opt_${recIp}_${rIdx}`}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setWcDestDropdownOpen(false);
                                  handleWardChangeLookup(null, tempRec);
                                }}
                                style={{
                                  padding: '0.52rem 0.9rem',
                                  cursor: 'pointer',
                                  borderBottom: '1px solid #fef3c7',
                                  backgroundColor: isSelectedPatient ? '#dcfce7' : (rIdx % 2 === 0 ? '#fffbeb' : '#ffffff'),
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '0.5rem',
                                  fontSize: '0.82rem'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                                  <span style={{ fontWeight: 800, color: '#1d4ed8', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                                    {recIp}
                                  </span>
                                  <span style={{ fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {tempRec.patientName || '-'}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#b45309', backgroundColor: '#fef3c7', padding: '0.08rem 0.4rem', borderRadius: '4px', border: '1px solid #fde68a' }}>
                                    {recDisplayWard}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: tempRec.caseType === 'MLC' ? '#dc2626' : '#15803d' }}>
                                    {tempRec.caseType || 'NON MLC'}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div style={{ padding: '0.65rem 0.9rem', fontSize: '0.8rem', color: '#64748b', textAlign: 'center', fontWeight: 600 }}>
                            No Temporary Active Patient records found.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Save and Close Action Buttons */}
              <div className="gh-action-btns-row" style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', paddingTop: '0.5rem', borderTop: '1px solid #e2e8f0' }}>
                <button
                  ref={wcSaveBtnRef}
                  type="button"
                  onClick={handleSaveWardTransfer}
                  disabled={wcIsSaving}
                  style={{
                    minWidth: '150px',
                    backgroundColor: wcIsSaving ? '#94a3b8' : '#16a34a',
                    color: '#ffffff',
                    border: '2px solid #15803d',
                    borderRadius: '8px',
                    padding: '0.7rem 1.75rem',
                    fontSize: '1rem',
                    fontWeight: 800,
                    cursor: wcIsSaving ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 10px rgba(22, 163, 74, 0.25)'
                  }}
                >
                  <Save size={18} />
                  <span>{wcIsSaving ? 'Saving...' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWcError('');
                    setWcSuccessMsg('');
                    setWcDestDropdownOpen(false);
                    setWcIsIpDropdownOpen(false);
                    handleSwitchMode('DISCHARGE');
                  }}
                  style={{
                    minWidth: '150px',
                    backgroundColor: '#f1f5f9',
                    color: '#0f172a',
                    border: '2px solid #64748b',
                    borderRadius: '8px',
                    padding: '0.7rem 1.75rem',
                    fontSize: '1rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <X size={18} />
                  <span>Close</span>
                </button>
              </div>

            </div>
          </div>
        )}

        {/* =============================================================
            VIEW B: DISCHARGE PATIENT WINDOW (Rendered ONLY when activeMode === 'DISCHARGE')
            ============================================================= */}
        {activeMode === 'DISCHARGE' && (
          <div ref={disCardTopRef} className="gh-dis-card" style={{ width: '100%', maxWidth: '720px', backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '2rem', boxSizing: 'border-box' }}>
            
            {/* Blue Card Header with Dynamic Admitted Patient Count on Top-Right (Compact single-line on desktop, no empty space gap) */}
            <div className="gh-dis-blue-banner" style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.8rem 1.15rem', borderRadius: '10px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'nowrap', gap: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '1.15rem', whiteSpace: 'nowrap' }}>
                <Bed size={22} /> Discharge Patient
              </div>

              {/* Bold Top-Right Dynamic Admitted Patient Count Badge */}
              <div style={{ backgroundColor: '#ffffff', color: '#0f172a', padding: '0.38rem 0.75rem', borderRadius: '8px', border: '2px solid #dc2626', fontWeight: 900, fontSize: '0.84rem', letterSpacing: '0.2px', boxShadow: '0 2px 6px rgba(0,0,0,0.12)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                <span>WARD: <span style={{ color: '#1d4ed8' }}>{(selectedWard || 'All Ward').toUpperCase()}</span></span>
                <span>|</span>
                <strong style={{ color: '#dc2626', fontWeight: 900 }}>
                  TOTAL ADMITTED PATIENTS: <SmoothCountValue value={totalAdmittedCount} />
                </strong>
              </div>
            </div>

            {/* 1. Selected Ward / Ward Name Selector (Compact Custom List Box: "All Ward" + 14 Standard Wards, no excessive blank space on right) */}
            <div ref={disSelectedWardSectionRef} style={{ marginBottom: '1.25rem', position: 'relative' }}>
              <div className="gh-form-row-grid" style={{ display: 'grid', gridTemplateColumns: '130px 1fr', alignItems: 'center', gap: '1rem' }}>
                <label style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e293b' }}>
                  Selected Ward
                </label>

                <div className="gh-selected-ward-box" style={{ position: 'relative', width: '220px', maxWidth: '100%' }}>
                  <button
                    type="button"
                    role="combobox"
                    aria-expanded={isSelectedWardListOpen}
                    onClick={() => {
                      setIsDropdownOpen(false);
                      setIsDischargeTypeListOpen(false);
                      if (isSelectedWardListOpen) {
                        setIsSelectedWardListOpen(false);
                      } else {
                        scrollToTopAndOpen(disSelectedWardSectionRef, () => {
                          setIsSelectedWardListOpen(true);
                        });
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '0.62rem 0.9rem',
                      borderRadius: '8px',
                      border: isSelectedWardListOpen ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                      fontSize: '0.95rem',
                      fontWeight: 800,
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      cursor: 'pointer',
                      outline: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      boxShadow: isSelectedWardListOpen ? '0 0 0 3px rgba(37, 99, 235, 0.15)' : 'none',
                      boxSizing: 'border-box'
                    }}
                  >
                    <span>{selectedWard || 'All Ward'}</span>
                    {isSelectedWardListOpen ? <ChevronUp size={18} style={{ color: '#2563eb' }} /> : <ChevronDown size={18} style={{ color: '#64748b' }} />}
                  </button>

                  {isSelectedWardListOpen && (
                    <div
                      className="gh-listbox-dropdown"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        width: '100%',
                        minWidth: '220px',
                        zIndex: 85,
                        backgroundColor: '#ffffff',
                        border: '2px solid #2563eb',
                        borderRadius: '8px',
                        boxShadow: '0 12px 24px rgba(15, 23, 42, 0.18)',
                        maxHeight: '280px',
                        overflowY: 'auto',
                        WebkitOverflowScrolling: 'touch'
                      }}
                    >
                      <div
                        style={{
                          position: 'sticky',
                          top: 0,
                          zIndex: 2,
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          padding: '0.42rem 0.85rem',
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <span>SELECT WARD</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSelectedWardListOpen(false);
                          }}
                          style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.74rem', cursor: 'pointer', padding: 0 }}
                        >
                          ✕
                        </button>
                      </div>

                      {['All Ward', ...STANDARD_WARD_LIST].map((w) => {
                        const isCurrentSelected = (selectedWard || 'All Ward') === w;
                        return (
                          <div
                            key={w}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectWardChange(w)}
                            style={{
                              padding: '0.58rem 0.9rem',
                              cursor: 'pointer',
                              borderBottom: '1px solid #f1f5f9',
                              fontSize: '0.92rem',
                              fontWeight: isCurrentSelected ? 800 : 600,
                              backgroundColor: isCurrentSelected ? '#eff6ff' : '#ffffff',
                              color: isCurrentSelected ? '#1d4ed8' : '#0f172a',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between'
                            }}
                          >
                            <span>{w}</span>
                            {isCurrentSelected && <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#2563eb' }}>✓</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2 & 3. IP Number Dropdown + Typing Search (Strictly restricted to Selected Ward's active patients) */}
            <div ref={disIpSectionRef} style={{ marginBottom: '1.5rem', position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e293b' }}>
                  IP Number <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#15803d' }}>
                  Showing {wardPatients.length} active patient(s) in {selectedWard}
                </span>
              </div>

              <div className="gh-ip-action-row" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <div style={{ display: 'flex', flex: 1, minWidth: '185px', border: isDropdownOpen ? '2px solid #0284c7' : '1.5px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#ffffff', position: 'relative' }}>
                  <span style={{ padding: '0 0.85rem', backgroundColor: '#f1f5f9', color: '#475569', fontWeight: 700, display: 'flex', alignItems: 'center', borderRight: '1px solid #cbd5e1', fontSize: '0.95rem' }}>
                    {ipPrefix}
                  </span>
                  <input
                    type="text"
                    placeholder="Type IP Number or select..."
                    value={ipNumber}
                    onChange={(e) => {
                      setIpNumber(e.target.value.replace(/\D/g, ''));
                      setIsSelectedWardListOpen(false);
                      setIsDischargeTypeListOpen(false);
                      setIsDropdownOpen(true);
                    }}
                    onClick={() => {
                      setIsSelectedWardListOpen(false);
                      setIsDischargeTypeListOpen(false);
                      scrollToTopAndOpen(disIpSectionRef, () => {
                        setIsDropdownOpen(true);
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleFindPatient(e);
                      }
                    }}
                    required
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '0.65rem 0.85rem',
                      border: 'none',
                      outline: 'none',
                      fontSize: '1rem',
                      fontWeight: 700,
                      color: '#0f172a'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsSelectedWardListOpen(false);
                      setIsDischargeTypeListOpen(false);
                      if (isDropdownOpen) {
                        setIsDropdownOpen(false);
                      } else {
                        scrollToTopAndOpen(disIpSectionRef, () => {
                          setIsDropdownOpen(true);
                        });
                      }
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '0 0.75rem',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    {isDropdownOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                </div>

                <button
                  type="button"
                  className="gh-ip-lookup-btn"
                  onClick={() => handleFindPatient()}
                  disabled={isSearching}
                  style={{
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.65rem 1.35rem',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Search size={18} />
                  <span>{isSearching ? 'Finding...' : 'Find Patient'}</span>
                </button>
              </div>

              {/* Dropdown list strictly showing active in-patients in the selected ward */}
              {isDropdownOpen && (
                <div 
                  className="gh-listbox-dropdown"
                  style={{ 
                    position: 'absolute', 
                    top: '100%', 
                    left: 0, 
                    right: '135px', 
                    zIndex: 75, 
                    marginTop: '4px', 
                    backgroundColor: '#ffffff', 
                    border: '2px solid #0284c7', 
                    borderRadius: '8px', 
                    boxShadow: '0 12px 24px -3px rgba(0, 0, 0, 0.18)', 
                    maxHeight: '240px', 
                    overflowY: 'auto',
                    WebkitOverflowScrolling: 'touch'
                  }}
                >
                  <div
                    style={{
                      position: 'sticky',
                      top: 0,
                      zIndex: 2,
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      padding: '0.42rem 0.9rem',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <span>ACTIVE PATIENTS IN {(selectedWard || 'All Ward').toUpperCase()} ({filteredDischargeIpPatients.length})</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsDropdownOpen(false);
                      }}
                      style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer', padding: 0 }}
                    >
                      Close ✕
                    </button>
                  </div>
                  {filteredDischargeIpPatients.length > 0 ? (
                    filteredDischargeIpPatients.map((p) => {
                      const cleanId = (p.patientId || p.ipNumber || '').replace(`${ipPrefix}`, '').replace(/\D/g, '');
                      return (
                        <div
                          key={p.patientId || cleanId}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setIpNumber(cleanId);
                            setIsDropdownOpen(false);
                            handleFindPatient(null, p);
                          }}
                          style={{
                            padding: '0.65rem 1rem',
                            cursor: 'pointer',
                            borderBottom: '1px solid #f1f5f9',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.5rem',
                            fontSize: '0.9rem'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#eff6ff'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                        >
                          <span style={{ fontWeight: 800, color: '#0284c7', whiteSpace: 'nowrap' }}>
                            {p.patientId || `${ipPrefix}${cleanId}`}
                          </span>
                          <span style={{ fontWeight: 700, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.patientName}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 700, flexShrink: 0 }}>
                            ({p.canonicalWardName || p.wardName || selectedWard})
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', color: '#64748b', textAlign: 'center', fontWeight: 600 }}>
                      No active admitted patients found in "{selectedWard}".
                    </div>
                  )}
                </div>
              )}
            </div>

            {searchError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 1rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.88rem', marginBottom: '1.5rem', fontWeight: 600 }}>
                <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                <span>{searchError}</span>
              </div>
            )}

            {/* Patient Details Card (Light Green Box) & Status Badges */}
            {patientData && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.4rem 1rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <CheckCircle2 size={18} /> Active Status: ACTIVE
                  </span>
                  <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '0.4rem 1rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <ShieldCheck size={18} /> Discharge Status: ALLOWED
                  </span>
                </div>

                <div style={{ backgroundColor: '#ecfdf5', border: '1px solid #86efac', borderRadius: '10px', padding: '1.1rem 1.35rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '140px 16px 1fr', rowGap: '0.65rem', alignItems: 'center', fontSize: '0.95rem' }}>
                    <span style={{ color: '#065f46', fontWeight: 700 }}>Patient Name</span>
                    <span style={{ color: '#065f46', fontWeight: 700 }}>:</span>
                    <span style={{ color: '#065f46', fontWeight: 800, textTransform: 'uppercase' }}>{patientData.patientName}</span>

                    <span style={{ color: '#065f46', fontWeight: 700 }}>Admission Ward</span>
                    <span style={{ color: '#065f46', fontWeight: 700 }}>:</span>
                    <span style={{ color: '#065f46', fontWeight: 800 }}>{patientData.wardName}</span>

                    <span style={{ color: '#065f46', fontWeight: 700 }}>Case Type</span>
                    <span style={{ color: '#065f46', fontWeight: 700 }}>:</span>
                    <span style={{ color: '#065f46', fontWeight: 800 }}>{patientData.caseType}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Discharge Form Fields */}
            <form onSubmit={handleOpenConfirmModal}>
              <div className="gh-date-time-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
                    Discharge Date <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={dischargeDate}
                      onChange={(e) => setDischargeDate(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 2.25rem 0.65rem 0.85rem',
                        borderRadius: '8px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.95rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        backgroundColor: '#ffffff',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Calendar size={18} style={{ position: 'absolute', right: '10px', color: '#64748b', pointerEvents: 'none' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
                    Discharge Time <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={dischargeTime}
                      onChange={(e) => setDischargeTime(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '0.65rem 2.25rem 0.65rem 0.85rem',
                        borderRadius: '8px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.95rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        backgroundColor: '#ffffff',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Clock size={18} style={{ position: 'absolute', right: '10px', color: '#64748b', pointerEvents: 'none' }} />
                  </div>
                </div>
              </div>

              <div ref={disTypeSectionRef} style={{ marginBottom: '1.75rem', position: 'relative' }}>
                <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
                  Discharge Type <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
                    <input
                      id="dischargeTypeInput"
                      value={dischargeType}
                      onChange={(e) => handleDischargeTypeChange(e.target.value)}
                      onClick={() => {
                        setIsSelectedWardListOpen(false);
                        setIsDropdownOpen(false);
                        scrollToTopAndOpen(disTypeSectionRef, () => {
                          setIsDischargeTypeListOpen(true);
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setIsDischargeTypeListOpen(false);
                          const confirmBtn = document.getElementById('confirmDischargeButton');
                          if (confirmBtn) {
                            confirmBtn.focus({ preventScroll: true });
                          }
                        } else if (e.key === 'Escape') {
                          setIsDischargeTypeListOpen(false);
                        }
                      }}
                      placeholder="Type or select (e.g. N for Normal)"
                      required
                      autoComplete="off"
                      style={{
                        width: '100%',
                        padding: '0.7rem 2.5rem 0.7rem 1rem',
                        borderRadius: '8px',
                        border: isDischargeTypeListOpen ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsSelectedWardListOpen(false);
                        setIsDropdownOpen(false);
                        if (isDischargeTypeListOpen) {
                          setIsDischargeTypeListOpen(false);
                        } else {
                          scrollToTopAndOpen(disTypeSectionRef, () => {
                            setIsDischargeTypeListOpen(true);
                          });
                        }
                      }}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748b',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0.25rem'
                      }}
                    >
                      {isDischargeTypeListOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                  </div>

                  {isDischargeTypeListOpen && (
                    <div
                      className="gh-listbox-dropdown"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        zIndex: 85,
                        backgroundColor: '#ffffff',
                        border: '2px solid #2563eb',
                        borderRadius: '8px',
                        boxShadow: '0 12px 24px rgba(15, 23, 42, 0.18)',
                        overflowY: 'auto'
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          padding: '0.42rem 0.9rem',
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <span>SELECT DISCHARGE TYPE</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsDischargeTypeListOpen(false);
                          }}
                          style={{ background: 'none', border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.74rem', cursor: 'pointer', padding: 0 }}
                        >
                          Close ✕
                        </button>
                      </div>
                      {DISCHARGE_TYPES.map((dType) => {
                        const isSelectedType = dischargeType === dType;
                        const shortcutKey = dType.charAt(0).toUpperCase();
                        return (
                          <div
                            key={dType}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setDischargeType(dType);
                              setIsDischargeTypeListOpen(false);
                              setTimeout(() => {
                                const confirmBtn = document.getElementById('confirmDischargeButton');
                                if (confirmBtn) confirmBtn.focus({ preventScroll: true });
                              }, 40);
                            }}
                            style={{
                              padding: '0.62rem 1rem',
                              cursor: 'pointer',
                              borderBottom: '1px solid #f1f5f9',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: '0.92rem',
                              fontWeight: isSelectedType ? 800 : 600,
                              backgroundColor: isSelectedType ? '#eff6ff' : '#ffffff',
                              color: isSelectedType ? '#1d4ed8' : '#0f172a'
                            }}
                          >
                            <span>{dType}</span>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', backgroundColor: '#f1f5f9', padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                              Press {shortcutKey}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <button
                id="confirmDischargeButton"
                type="submit"
                disabled={!patientData || isSubmitting}
                style={{
                  width: '100%',
                  backgroundColor: !patientData ? '#94a3b8' : '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.85rem 1rem',
                  fontSize: '1.05rem',
                  fontWeight: 800,
                  cursor: !patientData ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  boxShadow: !patientData ? 'none' : '0 4px 12px rgba(37, 99, 235, 0.3)',
                  transition: 'all 0.2s ease'
                }}
              >
                <CheckCircle2 size={22} />
                <span>Confirm Discharge</span>
              </button>
            </form>

          </div>
        )}
      </main>

      {/* ─────────────────────────────────────────────────────────────
          TEMPORARY ACTIVE PATIENTS TABLE MODAL
          Columns: Sl. No. | IP Number | Patient Name | Previous Ward | Transfer Date | Transfer Time | Case Type
          ───────────────────────────────────────────────────────────── */}
      {wcTempActiveModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', maxWidth: '960px', width: '100%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)', overflow: 'hidden', border: '2px solid #f59e0b' }}>
            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#92400e', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1.08rem' }}>
                <Clock size={20} /> Temporary Active Patients Table ({tempActivePatientCount})
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <input
                  type="text"
                  placeholder="Search IP No, Name, Previous Ward..."
                  value={wcTempActiveSearch}
                  onChange={(e) => setWcTempActiveSearch(e.target.value)}
                  style={{
                    padding: '0.38rem 0.75rem',
                    borderRadius: '6px',
                    border: '1px solid #fde68a',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: '#0f172a',
                    backgroundColor: '#ffffff',
                    minWidth: '230px',
                    outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setWcTempActiveModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  title="Close Temporary Active Patients Table"
                >
                  <X size={22} />
                </button>
              </div>
            </div>

            <div style={{ padding: '0.75rem 1.5rem', backgroundColor: '#fffbeb', borderBottom: '1px solid #fde68a', fontSize: '0.82rem', fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>
                ✓ Click any patient row to load into Ward Changes for immediate ward transfer.
              </span>
              <button
                type="button"
                onClick={handleOpenTemporaryActiveModal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: '#ffffff',
                  color: '#92400e',
                  border: '1px solid #f59e0b',
                  borderRadius: '6px',
                  padding: '0.28rem 0.65rem',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={13} /> Refresh Table
              </button>
            </div>

            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1 }}>
              {wcLoadingTempActive ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontWeight: 700 }}>
                  Loading Temporary Active Patients...
                </div>
              ) : (() => {
                const q = wcTempActiveSearch.trim().toLowerCase();
                const filteredTemp = !q
                  ? wcTempActiveList
                  : wcTempActiveList.filter(r => {
                      const dispWard = String(getDisplayWardByRecordSource(r) || '').toLowerCase();
                      return (
                        String(r.ipNumber || r.patientId || '').toLowerCase().includes(q) ||
                        String(r.patientName || '').toLowerCase().includes(q) ||
                        dispWard.includes(q) ||
                        String(r.caseType || '').toLowerCase().includes(q)
                      );
                    });

                if (filteredTemp.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b', fontWeight: 600 }}>
                      No patients currently in Temporary Active Patients Table.
                    </div>
                  );
                }

                return (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#fef3c7', textAlign: 'left', color: '#92400e' }}>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', width: '70px', textAlign: 'center', fontWeight: 800 }}>Sl. No.</th>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', fontWeight: 800 }}>IP Number</th>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', fontWeight: 800 }}>Patient Name</th>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', fontWeight: 800 }}>Ward / Previous Ward</th>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', fontWeight: 800 }}>Date</th>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', fontWeight: 800 }}>Time</th>
                        <th style={{ padding: '0.7rem 0.75rem', borderBottom: '2px solid #f59e0b', fontWeight: 800 }}>Case Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTemp.map((row, idx) => {
                        const ipVal = row.ipNumber || row.patientId || '-';
                        // Display Logic:
                        // - TAP (Temporary Active Patient Table): Display 'TAP' instead of the Ward Name
                        // - AP (Active Patient Table): Display actual current Ward Name
                        // - Other Patient Records: Display actual Ward Name
                        const displayWardVal = getDisplayWardByRecordSource(row);
                        const tDateVal = row.transferDate || row.admissionDate || (row.transferTimestamp ? String(row.transferTimestamp).split(' ')[0] : '-');
                        const tTimeVal = row.transferTime || row.admissionTime || (row.transferTimestamp && String(row.transferTimestamp).includes(' ') ? String(row.transferTimestamp).substring(String(row.transferTimestamp).indexOf(' ') + 1) : '-');
                        const caseTypeVal = row.caseType || 'NON MLC';

                        return (
                          <tr
                            key={`${ipVal}_${idx}`}
                            onClick={() => {
                              setWcTempActiveModalOpen(false);
                              handleWardChangeLookup(null, row);
                            }}
                            style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fffbeb', cursor: 'pointer' }}
                            title="Click to load this patient in Ward Changes"
                          >
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 800, color: '#92400e', textAlign: 'center' }}>{idx + 1}</td>
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 800, color: '#1d4ed8', fontFamily: 'monospace' }}>{ipVal}</td>
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 700, color: '#0f172a' }}>{row.patientName || '-'}</td>
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 800, color: '#b91c1c' }}>{displayWardVal}</td>
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 700, color: '#334155' }}>{tDateVal}</td>
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 700, color: '#334155' }}>{tTimeVal}</td>
                            <td style={{ padding: '0.65rem 0.75rem', fontWeight: 800, color: caseTypeVal === 'MLC' ? '#dc2626' : '#15803d' }}>
                              {caseTypeVal}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          WARD TRANSFER HISTORY AUDIT MODAL
          ───────────────────────────────────────────────────────────── */}
      {wcHistoryModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', maxWidth: '860px', width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)', overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#0f172a', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1.05rem' }}>
                <History size={20} /> Ward Transfer Audit History
              </div>
              <button
                type="button"
                onClick={() => setWcHistoryModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1 }}>
              {wcLoadingHistory ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontWeight: 700 }}>
                  Loading transfer history...
                </div>
              ) : wcHistoryList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontWeight: 600 }}>
                  No ward transfer records recorded yet.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left', color: '#334155' }}>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>ID</th>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>IP Number</th>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>Patient Name</th>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>Previous Ward</th>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>New Ward</th>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>Timestamp</th>
                      <th style={{ padding: '0.65rem 0.75rem', borderBottom: '2px solid #cbd5e1' }}>User</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wcHistoryList.map((row, i) => (
                      <tr key={row.transferId || i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.6rem 0.75rem', fontWeight: 700, color: '#64748b' }}>#{row.transferId}</td>
                        <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#1d4ed8' }}>{row.patientId}</td>
                        <td style={{ padding: '0.6rem 0.75rem', fontWeight: 700, color: '#0f172a' }}>{row.patientName || '-'}</td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#b91c1c', fontWeight: 700 }}>{row.previousWardName}</td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#15803d', fontWeight: 800 }}>{row.newWardName}</td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#334155', fontWeight: 600 }}>{row.transferTimestamp}</td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#475569' }}>{row.transferredBy || 'Ward Staff'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          CONFIRMATION DIALOG FOR DISCHARGE
          ───────────────────────────────────────────────────────────── */}
      {showConfirmModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', maxWidth: '420px', width: '100%', padding: '2rem', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ width: '60px', height: '60px', margin: '0 auto 1.25rem auto', borderRadius: '50%', backgroundColor: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={36} />
            </div>
            
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              Are you sure you want to discharge this patient?
            </h3>
            
            {patientData && (
              <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.9rem', color: '#64748b' }}>
                Patient: <strong style={{ color: '#0f172a' }}>{patientData.patientName}</strong> ({patientData.ipNumber})
                <br />
                Ward: <strong>{patientData.wardName}</strong> | Type: <strong>{dischargeType}</strong>
              </p>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
                style={{
                  flex: 1,
                  padding: '0.7rem 1.25rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              
              <button
                type="button"
                onClick={handleConfirmDischarge}
                disabled={isSubmitting}
                style={{
                  flex: 1.3,
                  padding: '0.7rem 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  cursor: isSubmitting ? 'not-allowed' : 'pointer'
                }}
              >
                {isSubmitting ? 'Processing...' : 'Confirm Discharge'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SUCCESS MESSAGE MODAL FOR DISCHARGE
          ───────────────────────────────────────────────────────────── */}
      {successData && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', maxWidth: '420px', width: '100%', padding: '2rem', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)' }}>
            
            <div style={{ width: '64px', height: '64px', margin: '0 auto 1rem auto', borderRadius: '50%', backgroundColor: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={40} />
            </div>

            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.3rem', fontWeight: 800, color: '#15803d' }}>
              Patient discharged successfully!
            </h3>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.88rem', color: '#64748b' }}>
              Discharge records have been generated in the database.
            </p>

            <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '1rem', margin: '0 0 1.5rem 0' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.85rem' }}>
                <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #fecaca', borderRadius: '8px', padding: '0.75rem 0.5rem', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Discharge Number
                  </span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#b91c1c', marginTop: '0.25rem' }}>
                    {successData.dischargeNumber}
                  </div>
                </div>

                <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #bbf7d0', borderRadius: '8px', padding: '0.75rem 0.5rem', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Sl.No
                  </span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#15803d', marginTop: '0.25rem' }}>
                    {successData.slNo}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'left', fontSize: '0.88rem', color: '#334155', borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem', display: 'grid', gridTemplateColumns: '90px 1fr', rowGap: '0.4rem' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Patient:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{successData.patientName} ({successData.ipNumber})</span>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Ward:</span>
                <span style={{ fontWeight: 600 }}>{successData.dischargeWard}</span>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Type:</span>
                <span style={{ fontWeight: 600, color: '#0284c7' }}>{successData.dischargeType}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetForm}
              style={{
                width: '100%',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '1rem',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.25)'
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
