import React, { useState, useEffect } from 'react';
import { 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Layers, 
  FileText, 
  User, 
  ClipboardCheck, 
  Clipboard, 
  ClipboardList, 
  Building2, 
  ShieldCheck, 
  CheckCheck,
  CreditCard,
  ArrowRight
} from 'lucide-react';

const DASHBOARD_STEPS = [
  {
    id: 'BILLING_ENTRY',
    name: 'Billing Entry',
    displayName: 'Billing Entry Dashboard',
    icon: FileText,
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    apiEndpoint: '/api/bills/registering?size=10000',
    fallbackEndpoint: '/api/bills'
  },
  {
    id: 'SO1',
    name: 'Stock 1',
    displayName: 'Stock 1 Dashboard',
    icon: User,
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    apiEndpoint: '/api/stock-officer-bills/officer/SO-1'
  },
  {
    id: 'SO2',
    name: 'Stock 2',
    displayName: 'Stock 2 Dashboard',
    icon: User,
    color: '#7c3aed',
    bg: '#faf5ff',
    border: '#e9d5ff',
    apiEndpoint: '/api/stock-officer-bills/officer/SO-2'
  },
  {
    id: 'SO3',
    name: 'Stock 3',
    displayName: 'Stock 3 Dashboard',
    icon: User,
    color: '#ea580c',
    bg: '#fff7ed',
    border: '#fed7aa',
    apiEndpoint: '/api/stock-officer-bills/officer/SO-3'
  },
  {
    id: 'SO4',
    name: 'Stock 4',
    displayName: 'Stock 4 Dashboard',
    icon: User,
    color: '#0891b2',
    bg: '#ecfeff',
    border: '#a5f3fc',
    apiEndpoint: '/api/stock-officer-bills/officer/SO-4'
  },
  {
    id: 'SO5',
    name: 'Stock 5',
    displayName: 'Stock 5 Dashboard',
    icon: User,
    color: '#db2777',
    bg: '#fdf2f8',
    border: '#fbcfe8',
    apiEndpoint: '/api/stock-officer-bills/officer/SO-5'
  },
  {
    id: 'RC',
    name: 'Record Clerk',
    displayName: 'Record Clerk Dashboard',
    icon: User,
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    apiEndpoint: '/api/assistant-tables/RC'
  },
  {
    id: 'A1',
    name: 'B1 (Assistant-1)',
    displayName: 'B1 (Assistant-1) Dashboard',
    icon: ClipboardCheck,
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    apiEndpoint: '/api/assistant-tables/A1'
  },
  {
    id: 'A2',
    name: 'B2 (Assistant-2)',
    displayName: 'B2 (Assistant-2) Dashboard',
    icon: Clipboard,
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    apiEndpoint: '/api/assistant-tables/A2'
  },
  {
    id: 'A3',
    name: 'B3 (Assistant-3)',
    displayName: 'B3 (Assistant-3) Dashboard',
    icon: ClipboardList,
    color: '#0891b2',
    bg: '#ecfeff',
    border: '#a5f3fc',
    apiEndpoint: '/api/assistant-tables/A3'
  },
  {
    id: 'CMCHIS',
    name: 'CMCHIS (Assistant-4)',
    displayName: 'CMCHIS (Assistant-4) Dashboard',
    icon: Building2,
    color: '#7c3aed',
    bg: '#faf5ff',
    border: '#e9d5ff',
    apiEndpoint: '/api/assistant-tables/CMCHIS'
  },
  {
    id: 'OS',
    name: 'Superintendent',
    displayName: 'Superintendent Dashboard',
    icon: ShieldCheck,
    color: '#ea580c',
    bg: '#fff7ed',
    border: '#fed7aa',
    apiEndpoint: '/api/assistant-tables/OS'
  },
  {
    id: 'JAO',
    name: 'JAO & Batch Details',
    displayName: 'JAO Dashboard & Batch Details',
    icon: CheckCheck,
    color: '#0d9488',
    bg: '#f0fdfa',
    border: '#99f6e4',
    apiEndpoint: '/api/assistant-tables/JAO'
  },
  {
    id: 'PAID_BILLS',
    name: 'Paid Bills',
    displayName: 'Paid Bills Dashboard (செலுத்தப்பட்ட பில்கள்)',
    icon: CreditCard,
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    apiEndpoint: '/api/assistant-tables/JAO'
  },
  {
    id: 'RECYCLE_BIN',
    name: 'Recycle Bin',
    displayName: 'Recycle Bin (குப்பைத் தொட்டி / நீக்கப்பட்ட பில்கள்)',
    icon: Trash2,
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    apiEndpoint: '/api/deleted-bills'
  }
];

const getStepQuestion = (step, count = 0) => {
  const countStr = count !== undefined && count !== null ? `${count}` : '0';

  if (step.id === 'JAO') {
    return `JAO Dashboard மற்றும் Batch விவரங்களில் உள்ள ${countStr}-பட்டியல்கள் மற்றும் காண்பிக்கும் அனைத்து பதிவுகளையும் நீக்க வேண்டுமா?`;
  }
  if (step.id === 'PAID_BILLS') {
    return `Paid Bills Dashboard-ல் உள்ள ${countStr}-பட்டியல்கள் மற்றும் காண்பிக்கும் அனைத்து பதிவுகளையும் நீக்க வேண்டுமா?`;
  }
  if (step.id === 'RECYCLE_BIN') {
    return `Recycle Bin-ல் உள்ள ${countStr}-பட்டியல்கள் மற்றும் காண்பிக்கும் அனைத்து பதிவுகளையும் நீக்க வேண்டுமா?`;
  }
  return `${step.displayName}-ல் உள்ள ${countStr}-பட்டியல்கள் மற்றும் காண்பிக்கும் அனைத்து பதிவுகளையும் நீக்க வேண்டுமா?`;
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 3500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return response;
  } catch (error) {
    clearTimeout(timer);
    return null;
  }
};

const PURGED_LEGACY_REGS = new Set([
  '2026-9999', 'TEST HOSPITAL SERVICES',
  '2025-4036', '2025-5041', '2025-5040', '2025-5039', '2025-5038', '2025-5037', '2025-5036', '2025-5034', '2025-5033', '2025-5032', '2025-5031', '2025-5030', '2025-5029',
  '4036', '5041', '5040', '5039', '5038', '5037', '5036', '5034', '5033', '5032', '5031', '5030', '5029',
  '2026-287', '2026-286', '2790', '2789', 'SRA-25/10-379',
  '2025-4035', '2025-5045', '2025-5044', '5045', '5044', '2025-5043', '2025-5042', '2025-5035', '2025-5028', '2025-5027', '2025-3027', '2026-291', '2026-292',
  '2025-28', '2026-288', '2026-449', '2025-9',
  '2025-4034', '2025-4033', '2025-39', '2025-40', '2025-13', '2025-14', '2025-23', '2025-25', '2025-32',
  '2025-33', '2025-17', '2025-18', '2025-19', '2025-20', '2025-3038', '2025-4043',
  '2025-4042', '2025-4031', '2025-3045', '2025-4041', '2025-4032', '2025-4030',
  '2025-4029', '2025-4028', '2025-4027', '2025-11', '2025-12', '2025-24'
]);

export const ClearAllStepModal = ({
  isOpen,
  onClose,
  onComplete,
  apiBaseUrl = 'https://api.ghvdm.org',
  assistantName = 'JAO',
  assistantType = 'JAO'
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [clearedSections, setClearedSections] = useState({});
  const [stageCounts, setStageCounts] = useState({});
  const [stageItems, setStageItems] = useState({});
  const [isLoadingCounts, setIsLoadingCounts] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stepSuccessMsg, setStepSuccessMsg] = useState('');
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadAllCounts = async () => {
      setIsLoadingCounts(true);
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken') || localStorage.getItem('jwtToken') || '';
      const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };

      let clearedStages = {};
      try {
        clearedStages = JSON.parse(localStorage.getItem('ghvdm_cleared_stages') || '{}');
      } catch (e) {}

      let deletedRegsSet = new Set();
      try {
        deletedRegsSet = new Set(JSON.parse(localStorage.getItem('ghvdm_deleted_regs') || '[]'));
      } catch (e) {}

      let deletedIdsSet = new Set();
      try {
        deletedIdsSet = new Set(JSON.parse(localStorage.getItem('ghvdm_deleted_ids') || '[]'));
      } catch (e) {}

      const counts = {};
      const items = {};

      try {
        await Promise.allSettled(
          DASHBOARD_STEPS.map(async (step) => {
            try {
              const isStageCleared = clearedStages[step.id] ||
                (step.id === 'OS' && (clearedStages['SUPERINTENDENT'] || clearedStages['OS_VERIFIER'] || clearedStages['SD'] || clearedStages['DO'])) ||
                (step.id === 'CMCHIS' && (clearedStages['A4'] || clearedStages['ASSISTANT_4'])) ||
                (step.id === 'JAO' && clearedStages['JAO_APPROVER']);

              if (isStageCleared && step.id !== 'RECYCLE_BIN') {
                items[step.id] = [];
                counts[step.id] = 0;
                return;
              }

              if (step.id === 'RECYCLE_BIN') {
                let list = [];
                try {
                  const res = await fetchWithTimeout(`${apiBaseUrl}/api/deleted-bills`, { headers });
                  if (res && res.ok) {
                    const data = await res.json();
                    list = Array.isArray(data) ? data : (data.content || []);
                  }
                } catch (e) {}

                if (list.length === 0) {
                  try {
                    const deletedRegs = JSON.parse(localStorage.getItem('ghvdm_deleted_regs') || '[]');
                    const deletedObjs = JSON.parse(localStorage.getItem('ghvdm_deleted_bills_objects') || '[]');
                    if (deletedObjs.length > 0) {
                      list = deletedObjs;
                    } else if (deletedRegs.length > 0) {
                      list = deletedRegs.map((reg, i) => ({ id: `del-${i}`, billRegisterNo: reg }));
                    }
                  } catch (e) {}
                }
                items[step.id] = list;
                counts[step.id] = list.length;
                return;
              }

              if (step.id === 'PAID_BILLS') {
                if (clearedStages['PAID_BILLS']) {
                  items[step.id] = [];
                  counts[step.id] = 0;
                  return;
                }
                let paidList = [];
                try {
                  const [resJao, resAll] = await Promise.allSettled([
                    fetchWithTimeout(`${apiBaseUrl}/api/assistant-tables/JAO`, { headers }),
                    fetchWithTimeout(`${apiBaseUrl}/api/bills?size=5000`, { headers })
                  ]);
                  if (resJao.status === 'fulfilled' && resJao.value && resJao.value.ok) {
                    const data = await resJao.value.json();
                    const list = Array.isArray(data) ? data : (data.content || []);
                    paidList.push(...list.filter(b => {
                      const p = String(b.pendingPaid || '').toUpperCase();
                      const s = String(b.status || '').toUpperCase();
                      const bs = String(b.billStatus || '').toUpperCase();
                      return p === 'PAID' || s === 'PAID_CLOSED' || s === 'APPROVED' || s === 'PAID' || bs === 'PAID';
                    }));
                  }
                  if (resAll.status === 'fulfilled' && resAll.value && resAll.value.ok) {
                    const data = await resAll.value.json();
                    const list = Array.isArray(data) ? data : (data.content || []);
                    paidList.push(...list.filter(b => {
                      const p = String(b.pendingPaid || '').toUpperCase();
                      const s = String(b.status || '').toUpperCase();
                      const bs = String(b.billStatus || '').toUpperCase();
                      return p === 'PAID' || s === 'PAID_CLOSED' || s === 'APPROVED' || s === 'PAID' || bs === 'PAID';
                    }));
                  }
                } catch (e) {}
                
                const seen = new Set();
                const uniquePaidList = paidList.filter(b => {
                  if (!b) return false;
                  const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : '';
                  const id = b.id != null ? String(b.id) : '';
                  if (reg && (PURGED_LEGACY_REGS.has(reg) || deletedRegsSet.has(reg))) return false;
                  if (id && deletedIdsSet.has(id)) return false;
                  const key = b.id || b.billRegisterNo;
                  if (!key || seen.has(key)) return false;
                  seen.add(key);
                  return true;
                });
                items[step.id] = uniquePaidList;
                counts[step.id] = uniquePaidList.length;
                return;
              }

              // Standard stages
              let list = [];
              const res = await fetchWithTimeout(apiBaseUrl + step.apiEndpoint, { headers });
              if (res && res.ok) {
                const data = await res.json();
                list = Array.isArray(data) ? data : (data.content || []);
              } else if (step.fallbackEndpoint) {
                const res2 = await fetchWithTimeout(apiBaseUrl + step.fallbackEndpoint, { headers });
                if (res2 && res2.ok) {
                  const data2 = await res2.json();
                  list = Array.isArray(data2) ? data2 : (data2.content || []);
                }
              }

              const cleanList = list.filter(b => {
                if (!b) return false;
                const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : '';
                const id = b.id != null ? String(b.id) : '';
                if (reg && (PURGED_LEGACY_REGS.has(reg) || deletedRegsSet.has(reg))) return false;
                if (id && deletedIdsSet.has(id)) return false;

                const hasCompany = !!(b.companyNameAndAddress && String(b.companyNameAndAddress).trim());
                const hasInvoice = !!(b.invoiceNo && String(b.invoiceNo).trim());
                const hasAmount = (parseFloat(b.amount || b.billNetAmount || 0) || 0) > 0;
                if (!hasCompany && !hasInvoice && !hasAmount) return false;

                const st = String(b.status || '').toUpperCase();
                const p = String(b.pendingPaid || '').toUpperCase();
                const isPaid = p === 'PAID' || st === 'PAID_CLOSED' || st === 'APPROVED' || st === 'PAID';

                if (isPaid) return false;

                if (step.id === 'RC') {
                  return !st.startsWith('FORWARDED') && !st.includes('FORWARDED');
                }
                if (['A1', 'A2', 'A3', 'CMCHIS'].includes(step.id)) {
                  return st !== 'FORWARDED_TO_DISTRIBUTE' && st !== 'FORWARDED_TO_JAO' && !st.startsWith('FORWARDED_TO_JAO');
                }
                if (step.id === 'OS') {
                  return st !== 'FORWARDED_TO_JAO' && !st.startsWith('FORWARDED_TO_JAO') && !st.includes('JAO');
                }
                if (['SO1', 'SO2', 'SO3', 'SO4', 'SO5'].includes(step.id)) {
                  return st !== 'FORWARDED_TO_DISTRIBUTE' && st !== 'FORWARDED' && st !== 'FORWARDED_TO_RC' && st !== 'REJECTED' && st !== 'REJECTED_BY_STOCK';
                }
                return true;
              });

              items[step.id] = cleanList;
              counts[step.id] = cleanList.length;
            } catch (err) {
              items[step.id] = [];
              counts[step.id] = 0;
            }
          })
        );

        if (isMounted) {
          setStageCounts(counts);
          setStageItems(items);
          setIsLoadingCounts(false);
        }
      } catch (e) {
        if (isMounted) {
          setIsLoadingCounts(false);
        }
      }
    };

    loadAllCounts();

    return () => {
      isMounted = false;
    };
  }, [isOpen, apiBaseUrl]);

  if (!isOpen) return null;

  const currentStep = DASHBOARD_STEPS[currentStepIndex];
  const totalSteps = DASHBOARD_STEPS.length;
  const progressPercent = Math.round(((currentStepIndex) / totalSteps) * 100);

  const clearSectionData = async (stepItem) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('adminToken') || localStorage.getItem('jwtToken') || '';
      const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };

      // Get items directly from loaded state or fetch fallback
      let itemsToClear = stageItems[stepItem.id] || [];

      if (itemsToClear.length === 0) {
        try {
          const res = await fetchWithTimeout(apiBaseUrl + stepItem.apiEndpoint, { headers });
          if (res && res.ok) {
            const data = await res.json();
            itemsToClear = Array.isArray(data) ? data : (data.content || []);
          }
        } catch (e) {}
      }

      // 1. Mark this stage and all its role aliases as cleared in localStorage
      let clearedStages = JSON.parse(localStorage.getItem('ghvdm_cleared_stages') || '{}');
      clearedStages[stepItem.id] = true;
      if (stepItem.id === 'OS') {
        clearedStages['SUPERINTENDENT'] = true;
        clearedStages['OS_VERIFIER'] = true;
        clearedStages['SD'] = true;
        clearedStages['DO'] = true;
      }
      if (stepItem.id === 'CMCHIS') {
        clearedStages['A4'] = true;
        clearedStages['ASSISTANT_4'] = true;
      }
      if (stepItem.id === 'JAO') {
        clearedStages['JAO_APPROVER'] = true;
      }
      localStorage.setItem('ghvdm_cleared_stages', JSON.stringify(clearedStages));

      // 2. Special Handling: RECYCLE_BIN
      if (stepItem.id === 'RECYCLE_BIN') {
        try {
          localStorage.removeItem('ghvdm_deleted_bills_objects');
          localStorage.removeItem('ghvdm_deleted_regs');
          localStorage.removeItem('ghvdm_deleted_ids');
        } catch (e) {}

        await Promise.allSettled([
          fetchWithTimeout(`${apiBaseUrl}/api/deleted-bills/purge-all`, { method: 'POST', headers }),
          fetchWithTimeout(`${apiBaseUrl}/api/deleted-bills/purge-all`, { method: 'DELETE', headers }),
          fetchWithTimeout(`${apiBaseUrl}/api/deleted-bills/bulk-permanent-delete`, {
            method: 'POST',
            headers,
            body: JSON.stringify([])
          })
        ]);

        try {
          const bc = new BroadcastChannel('hospital_sync_channel');
          bc.postMessage({ type: 'RECYCLE_BIN_EMPTIED' });
        } catch (bcErr) {}
        return;
      }

      // 3. Special Handling: PAID_BILLS
      if (stepItem.id === 'PAID_BILLS') {
        try {
          localStorage.removeItem('ghvdm_paid_bills');
        } catch (e) {}
      }

      // 4. Special Handling: OS / Superintendent
      if (stepItem.id === 'OS') {
        try {
          localStorage.removeItem('ghvdm_superintendent_batches');
          localStorage.removeItem('hospital_forwarded_bills_map');
        } catch (e) {}
      }

      // 5. Special Handling: JAO & Batch Details
      if (stepItem.id === 'JAO') {
        try {
          localStorage.removeItem('ghvdm_jao_batches');
          localStorage.removeItem('ghvdm_superintendent_batches');
          localStorage.removeItem('hospital_jao_forwarded_ids');
          localStorage.removeItem('hospital_forwarded_bills_map');
          localStorage.removeItem('ghvdm_custom_batches');
        } catch (e) {}
      }

      const ids = Array.from(new Set(itemsToClear.map(b => b.id).filter(Boolean)));
      const regNos = Array.from(new Set(itemsToClear.map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : '').filter(Boolean)));

      // Save to localStorage deleted storage so tables filter them out immediately
      try {
        let deletedRegs = JSON.parse(localStorage.getItem('ghvdm_deleted_regs') || '[]');
        let deletedIds = JSON.parse(localStorage.getItem('ghvdm_deleted_ids') || '[]');
        let deletedObjs = JSON.parse(localStorage.getItem('ghvdm_deleted_bills_objects') || '[]');

        regNos.forEach(r => {
          if (r && !deletedRegs.includes(r)) deletedRegs.push(r);
        });
        ids.forEach(id => {
          const sId = String(id);
          if (sId && !deletedIds.includes(sId)) deletedIds.push(sId);
        });

        itemsToClear.forEach(item => {
          const entry = {
            ...item,
            id: item.id || `id_${Date.now()}_${Math.random()}`,
            billRegisterNo: item.billRegisterNo || '',
            deletedAt: new Date().toISOString(),
            deletedBy: assistantName || assistantType || 'JAO',
            deletedFromStage: stepItem.id,
            deleteReason: 'Clear All Step - ' + stepItem.displayName
          };
          deletedObjs = deletedObjs.filter(x => (x.id !== entry.id || !entry.id) && (x.billRegisterNo !== entry.billRegisterNo || !entry.billRegisterNo));
          deletedObjs.unshift(entry);
        });

        localStorage.setItem('ghvdm_deleted_regs', JSON.stringify(deletedRegs));
        localStorage.setItem('ghvdm_deleted_ids', JSON.stringify(deletedIds));
        localStorage.setItem('ghvdm_deleted_bills_objects', JSON.stringify(deletedObjs));
      } catch (e) {}

      // If Stock Officer stage, use the forward-bills REJECT endpoint
      if (['SO1', 'SO2', 'SO3', 'SO4', 'SO5'].includes(stepItem.id) && ids.length > 0) {
        await fetchWithTimeout(`${apiBaseUrl}/api/stock-officer-bills/forward-bills`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            operation: 'REJECT',
            ids: ids,
            stockBookName: 'Cleared',
            pageNo: '-'
          })
        });
      }

      // Call backend bulk-delete
      if (ids.length > 0 || regNos.length > 0) {
        await fetchWithTimeout(apiBaseUrl + '/api/bills/bulk-delete', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ids,
            regNos,
            deletedBy: assistantName || assistantType || 'JAO',
            deletedFromStage: stepItem.id,
            deleteReason: 'Clear All Step - ' + stepItem.displayName
          })
        });
      }

      // Broadcast update across open tabs
      try {
        const bc = new BroadcastChannel('hospital_sync_channel');
        bc.postMessage({ type: 'HOSPITAL_DATA_UPDATED', stage: stepItem.id });
      } catch (e) {}

    } catch (e) {
      console.error('Failed to clear stage ' + stepItem.id + ':', e);
    }
  };

  const advanceToNext = () => {
    setStepSuccessMsg('');
    if (currentStepIndex + 1 < totalSteps) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      setIsDone(true);
      if (onComplete) {
        onComplete();
      }
    }
  };

  const handleChoice = async (shouldClear) => {
    setIsProcessing(true);
    const stepItem = DASHBOARD_STEPS[currentStepIndex];

    try {
      let clearedStages = JSON.parse(localStorage.getItem('ghvdm_cleared_stages') || '{}');
      clearedStages[stepItem.id] = shouldClear;
      localStorage.setItem('ghvdm_cleared_stages', JSON.stringify(clearedStages));
    } catch (e) {}

    if (shouldClear) {
      await clearSectionData(stepItem);
      setClearedSections(prev => ({ ...prev, [stepItem.id]: true }));
      setStageCounts(prev => ({ ...prev, [stepItem.id]: 0 }));
      setStageItems(prev => ({ ...prev, [stepItem.id]: [] }));
      setStepSuccessMsg(`✅ ${stepItem.displayName} – பதிவுகள் வெற்றிகரமாக நீக்கப்பட்டன.`);
      setIsProcessing(false);

      if (onComplete) {
        onComplete();
      }

      // Brief delay to allow the user to see the success message
      setTimeout(() => {
        advanceToNext();
      }, 1200);
    } else {
      setClearedSections(prev => ({ ...prev, [stepItem.id]: false }));
      setIsProcessing(false);
      advanceToNext();
    }
  };

  const handleResetModal = () => {
    setCurrentStepIndex(0);
    setClearedSections({});
    setStepSuccessMsg('');
    setIsDone(false);
    setIsProcessing(false);
    if (onComplete) {
      onComplete();
    }
    onClose();
  };

  const CurrentIcon = currentStep?.icon || Layers;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.75)',
      backdropFilter: 'blur(6px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '1.25rem',
        width: '100%',
        maxWidth: '680px',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
        border: '2px solid #e2e8f0',
        overflow: 'hidden'
      }}>

        {/* Modal Header */}
        <div style={{
          background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
          color: '#ffffff',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              backgroundColor: '#ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 8px rgba(239, 68, 68, 0.35)'
            }}>
              <Trash2 size={20} color="#ffffff" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', letterSpacing: '0.3px' }}>
                Clear All Confirmation Flow
              </h2>
              <div style={{ fontSize: '0.75rem', color: '#c7d2fe', fontWeight: '600' }}>
                Dashboard-by-Dashboard உறுதிப்படுத்தி நீக்கும் செயல்முறை
              </div>
            </div>
          </div>

          {!isProcessing && (
            <button
              onClick={handleResetModal}
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: 'none',
                color: '#ffffff',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.1rem',
                fontWeight: 'bold',
                transition: 'all 0.2s'
              }}
              title="Close"
            >
              ✕
            </button>
          )}
        </div>

        {/* Modal Body */}
        {!isDone ? (
          <div style={{ padding: '1.5rem', overflowY: 'auto' }}>

            {/* Step Progress Bar */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#4338ca' }}>
                  படி {currentStepIndex + 1} / {totalSteps} (Step {currentStepIndex + 1} of {totalSteps})
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#64748b' }}>
                  {progressPercent}% முடிந்தது
                </span>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '9999px', overflow: 'hidden' }}>
                <div style={{
                  width: `${((currentStepIndex + 1) / totalSteps) * 100}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #4f46e5, #06b6d4)',
                  borderRadius: '9999px',
                  transition: 'width 0.3s ease-in-out'
                }} />
              </div>
            </div>

            {/* Dashboard Card Box */}
            <div style={{
              backgroundColor: currentStep.bg,
              border: `2px solid ${currentStep.border}`,
              borderRadius: '1rem',
              padding: '1.25rem',
              marginBottom: '1.5rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
              textAlign: 'center'
            }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#ffffff',
                border: `1.5px solid ${currentStep.border}`,
                padding: '0.4rem 1rem',
                borderRadius: '9999px',
                marginBottom: '0.75rem',
                boxShadow: '0 2px 5px rgba(0,0,0,0.04)'
              }}>
                <CurrentIcon size={20} color={currentStep.color} />
                <span style={{ fontWeight: '900', fontSize: '1.05rem', color: currentStep.color }}>
                  {currentStep.displayName}
                </span>
              </div>

              <div style={{
                fontSize: '1.18rem',
                fontWeight: '800',
                color: '#1e293b',
                lineHeight: 1.5,
                margin: '0.35rem 0'
              }}>
                {getStepQuestion(currentStep, stageCounts[currentStep.id])}
              </div>

              {/* List of items/records to be deleted */}
              {(() => {
                const currentItems = stageItems[currentStep.id] || [];
                const count = currentItems.length;

                return (
                  <div style={{
                    marginTop: '1rem',
                    backgroundColor: '#ffffff',
                    border: '1.5px solid #e2e8f0',
                    borderRadius: '0.75rem',
                    overflow: 'hidden',
                    textAlign: 'left',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.03)'
                  }}>
                    <div style={{
                      backgroundColor: '#f8fafc',
                      padding: '0.5rem 0.85rem',
                      borderBottom: '1px solid #e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#334155' }}>
                        📋 நீக்கப்பட உள்ள பதிவுகள் / பட்டியல்கள் ({count}):
                      </span>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: '700',
                        backgroundColor: count > 0 ? '#fee2e2' : '#f1f5f9',
                        color: count > 0 ? '#b91c1c' : '#64748b',
                        padding: '0.15rem 0.5rem',
                        borderRadius: '9999px'
                      }}>
                        {count} பதிவுகள்
                      </span>
                    </div>

                    <div style={{
                      maxHeight: '160px',
                      overflowY: 'auto',
                      padding: '0.35rem 0.5rem'
                    }}>
                      {isLoadingCounts ? (
                        <div style={{ textAlign: 'center', padding: '1rem', color: '#64748b', fontSize: '0.85rem', fontWeight: '700' }}>
                          ⏳ பதிவுகள் ஏற்றப்படுகின்றன (Loading records)...
                        </div>
                      ) : count === 0 ? (
                        <div style={{ textAlign: 'center', padding: '1rem', color: '#94a3b8', fontSize: '0.85rem', fontWeight: '700' }}>
                          ✨ இந்த Dashboard-ல் நீக்குவதற்கு பதிவுகள் ஏதுமில்லை (Empty).
                        </div>
                      ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                          <thead>
                            <tr style={{ borderBottom: '1.5px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                              <th style={{ padding: '0.35rem 0.4rem', width: '35px' }}>#</th>
                              <th style={{ padding: '0.35rem 0.4rem' }}>பதிவு / பில் எண்</th>
                              <th style={{ padding: '0.35rem 0.4rem' }}>விவரம் / பெயர்</th>
                              <th style={{ padding: '0.35rem 0.4rem', textAlign: 'right' }}>தொகை (₹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentItems.map((item, idx) => {
                              const regNo = item.billRegisterNo || item.regNo || item.id || `Ref-${idx + 1}`;
                              const name = item.supplierName || item.firmName || item.patientName || item.itemDescription || item.stockBookName || item.dashboardStage || '-';
                              const amt = item.billAmount || item.totalAmount || item.netAmount || item.grossAmount || item.amount;
                              const formattedAmt = amt ? Number(amt).toLocaleString('en-IN') : '-';

                              return (
                                <tr key={item.id || idx} style={{
                                  borderBottom: '1px solid #f1f5f9',
                                  backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc'
                                }}>
                                  <td style={{ padding: '0.35rem 0.4rem', color: '#94a3b8', fontWeight: '700' }}>{idx + 1}</td>
                                  <td style={{ padding: '0.35rem 0.4rem', fontWeight: '800', color: '#2563eb' }}>{regNo}</td>
                                  <td style={{ padding: '0.35rem 0.4rem', color: '#334155', fontWeight: '600', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {name}
                                  </td>
                                  <td style={{ padding: '0.35rem 0.4rem', textAlign: 'right', fontWeight: '800', color: '#16a34a' }}>
                                    {formattedAmt !== '-' ? `₹${formattedAmt}` : '-'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Instant Success Banner if OK was clicked */}
              {stepSuccessMsg && (
                <div style={{
                  marginTop: '0.85rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#ecfdf5',
                  border: '2px solid #10b981',
                  borderRadius: '0.65rem',
                  color: '#065f46',
                  fontWeight: '900',
                  fontSize: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.15)',
                  animation: 'pulse 1s infinite'
                }}>
                  <span>{stepSuccessMsg}</span>
                </div>
              )}
            </div>

            {/* Two Big Attractive Action Buttons: ஆம் (OK) & வேண்டாம் (Cancel) */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '1rem',
              marginBottom: '1rem'
            }}>
              {/* வேண்டாம் (Cancel / NO) Button */}
              <button
                disabled={isProcessing || !!stepSuccessMsg}
                onClick={() => handleChoice(false)}
                style={{
                  backgroundColor: '#fff1f2',
                  border: '2.5px solid #e11d48',
                  borderRadius: '0.85rem',
                  padding: '1rem 1.25rem',
                  color: '#9f1239',
                  cursor: (isProcessing || stepSuccessMsg) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 4px 12px rgba(225, 29, 72, 0.12)',
                  transition: 'all 0.15s ease',
                  opacity: (isProcessing || stepSuccessMsg) ? 0.6 : 1
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <XCircle size={24} color="#e11d48" />
                  <span style={{ fontSize: '1.35rem', fontWeight: '900', letterSpacing: '0.5px' }}>
                    வேண்டாம்
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#be123c' }}>
                  (Cancel - மாற்றமின்றி தொடர்)
                </span>
              </button>

              {/* ஆம் (OK) Button */}
              <button
                disabled={isProcessing || !!stepSuccessMsg}
                onClick={() => handleChoice(true)}
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '2.5px solid #16a34a',
                  borderRadius: '0.85rem',
                  padding: '1rem 1.25rem',
                  color: '#14532d',
                  cursor: (isProcessing || stepSuccessMsg) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 4px 12px rgba(22, 163, 74, 0.18)',
                  transition: 'all 0.15s ease',
                  opacity: (isProcessing || stepSuccessMsg) ? 0.6 : 1
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <CheckCircle2 size={24} color="#16a34a" />
                  <span style={{ fontSize: '1.35rem', fontWeight: '900', letterSpacing: '0.5px' }}>
                    ஆம்
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#15803d' }}>
                  (OK - பதிவுகளை நீக்கு)
                </span>
              </button>
            </div>

            {/* Bottom note */}
            <div style={{
              textAlign: 'center',
              fontSize: '0.75rem',
              color: '#94a3b8',
              fontWeight: '600'
            }}>
              💡 குறிப்பு: <strong style={{ color: '#475569' }}>வேண்டாம்</strong> கொடுத்தால் பதிவுகள் நீக்கப்படாமல் அடுத்த Dashboard-க்கு செல்லும்.
            </div>

          </div>
        ) : (
          /* Completion Screen */
          <div style={{ padding: '2rem 1.5rem', textAlign: 'center' }}>
            <div style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              backgroundColor: '#ecfdf5',
              border: '3px solid #10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem',
              boxShadow: '0 8px 16px rgba(16, 185, 129, 0.2)'
            }}>
              <CheckCheck size={40} color="#059669" />
            </div>

            <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#065f46', margin: '0 0 0.5rem' }}>
              Clear All செயல்முறை நிறைவடைந்தது!
            </h3>

            <p style={{ fontSize: '0.92rem', color: '#475569', fontWeight: '700', margin: '0 0 1.5rem', lineHeight: 1.5 }}>
              அனைத்து Dashboard-களும் சரிபார்க்கப்பட்டுள்ளன. தேர்ந்தெடுக்கப்பட்ட Dashboard-களின் பதிவுகள் வெற்றிகரமாக நீக்கப்பட்டுள்ளன.
            </p>

            {/* Summary List */}
            <div style={{
              maxHeight: '220px',
              overflowY: 'auto',
              backgroundColor: '#f8fafc',
              border: '1.5px solid #e2e8f0',
              borderRadius: '0.75rem',
              padding: '0.75rem 1rem',
              marginBottom: '1.5rem',
              textAlign: 'left'
            }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '800', color: '#64748b', marginBottom: '0.5rem' }}>
                செயல்முறை முடிவுகள் (Summary):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.4rem' }}>
                {DASHBOARD_STEPS.map(s => {
                  const wasCleared = clearedSections[s.id];
                  return (
                    <div key={s.id} style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                      fontWeight: '700',
                      padding: '0.25rem 0.5rem',
                      backgroundColor: wasCleared ? '#f0fdf4' : '#ffffff',
                      borderRadius: '0.35rem',
                      border: wasCleared ? '1px solid #bbf7d0' : '1px solid #f1f5f9'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {wasCleared ? (
                          <CheckCircle2 size={15} color="#16a34a" />
                        ) : (
                          <XCircle size={15} color="#94a3b8" />
                        )}
                        <span style={{ color: '#1e293b' }}>{s.displayName}</span>
                      </div>
                      <span style={{ fontWeight: '800', color: wasCleared ? '#16a34a' : '#64748b' }}>
                        {wasCleared ? 'பதிவுகள் நீக்கப்பட்டன' : 'மாற்றமில்லை (பாதுகாக்கப்பட்டது)'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Done Button */}
            <button
              onClick={handleResetModal}
              style={{
                width: '100%',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '0.75rem',
                padding: '0.85rem 1.5rem',
                fontSize: '1.1rem',
                fontWeight: '900',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)',
                transition: 'all 0.2s'
              }}
            >
              முடிந்தது (Done / Close)
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

