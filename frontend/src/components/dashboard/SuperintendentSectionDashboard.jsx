import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Layers, 
  LogOut, 
  ArrowLeft, 
  ChevronRight, 
  Search, 
  Eye, 
  Download, 
  RotateCcw, 
  CheckCircle2, 
  ArrowRight,
  X,
  AlertTriangle,
  FileText
} from 'lucide-react';
import { exportStandardBillsToExcel, formatCompanyName, generateProceedingsPDF, cleanBatchNumberValue, normalizeInvoiceNumberFormat } from '../../utils/billExportUtils';

export default function SuperintendentSectionDashboard({
  allBills: initialAllBills = [],
  bills: initialBills = [],
  formatCurrency = (v) => '₹' + Number(v || 0).toLocaleString('en-IN'),
  formatBillRegisterNo = (reg, rd, invD, id) => reg || `B-${id}`,
  formatStatusRdDate = () => '-',
  formatBatchNumber = (b) => b || '',
  handleLogout,
  fetchBills: parentFetchBills,
  API_BASE_URL = 'https://api.ghvdm.org'
}) {
  // Current view: 'menu' | 'batches'
  const [currentView, setCurrentView] = useState('menu');

  // Internal live state across hospital tables
  const [liveBills, setLiveBills] = useState([]);
  const [isLoadingLive, setIsLoadingLive] = useState(false);

  // Batches filter & Selection
  const [selectedBatchSection, setSelectedBatchSection] = useState('ALL'); // 'ALL' | 'A1' | 'A2' | 'A3' | 'CMCHIS' (NO RC!)
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchSearch, setBatchSearch] = useState('');
  const [batchActionMsg, setBatchActionMsg] = useState('');
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Reason for Returning Modal State & Returned Batches Tracking
  const [returnModalState, setReturnModalState] = useState({
    isOpen: false,
    batch: null,
    reason: 'Returned for verification / correction',
    returnedBy: 'Office Superintendent'
  });
  const [returnedBatchesMap, setReturnedBatchesMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hospital_returned_batches_map') || '{}');
    } catch (e) {
      return {};
    }
  });
  const [returnAuditHistory, setReturnAuditHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hospital_batch_return_audit_logs_v1') || '[]');
    } catch (e) {
      return [];
    }
  });
  const [showReturnAuditPanel, setShowReturnAuditPanel] = useState(false);

  // Helper to extract numeric amount
  const getAmt = (b) => {
    if (!b) return 0;
    const v = b.amount !== undefined ? b.amount : (b.billNetAmount !== undefined ? b.billNetAmount : 0);
    const n = parseFloat(v);
    return isNaN(n) ? 0 : n;
  };

  // Helper to check if a bill is paid
  const isBillPaid = (b) => {
    if (!b) return false;
    const s = String(b.status || '').toUpperCase();
    const p = String(b.pendingPaid || '').toUpperCase();
    return p === 'PAID' || s === 'PAID_CLOSED' || s === 'PAID' || s === 'APPROVED';
  };

  // Load all assistant tables concurrently to ensure live state
  const fetchAllHospitalTables = useCallback(async () => {
    setIsLoadingLive(true);
    try {
      const endpoints = ['A1', 'A2', 'A3', 'A4', 'RC', 'OS', 'JAO'];
      const responses = await Promise.allSettled(
        endpoints.map(ep => fetch(`${API_BASE_URL}/api/assistant-tables/${ep}`).then(r => r.json()))
      );

      const combined = [];
      responses.forEach((res, i) => {
        if (res.status === 'fulfilled' && res.value) {
          const val = res.value;
          const list = Array.isArray(val) ? val : (val.content || []);
          const sec = endpoints[i];
          list.forEach(item => {
            combined.push({
              ...item,
              assistantTypeSource: item.assistantTypeSource || sec,
              sourceAssistant: item.sourceAssistant || sec
            });
          });
        }
      });

      // Deduplicate by billRegisterNo (or sec_id if no billRegisterNo)
      const dedupMap = new Map();
      combined.forEach(b => {
        if (!b) return;
        const key = b.billRegisterNo && String(b.billRegisterNo).trim() !== ''
          ? String(b.billRegisterNo).trim()
          : (b.id != null ? `${b.currentStageTable || 'TBL'}_${b.id}` : `${b.currentStageTable || 'TBL'}_${Math.random()}`);
        if (!key) return;
        if (!dedupMap.has(key)) {
          dedupMap.set(key, b);
        } else {
          const prev = dedupMap.get(key);
          const isPaid = (b.pendingPaid === 'Paid' || b.status === 'PAID_CLOSED' || b.status === 'APPROVED') ||
                         (prev.pendingPaid === 'Paid' || prev.status === 'PAID_CLOSED' || prev.status === 'APPROVED');
          dedupMap.set(key, {
            ...prev,
            ...b,
            pendingPaid: isPaid ? 'Paid' : (b.pendingPaid || prev.pendingPaid),
            status: isPaid ? 'PAID_CLOSED' : (b.status || prev.status),
            assistantTypeSource: prev.assistantTypeSource || b.assistantTypeSource,
            sourceAssistant: prev.sourceAssistant || b.sourceAssistant
          });
        }
      });

      const uniqueList = Array.from(dedupMap.values());
      if (uniqueList.length > 0) {
        setLiveBills(uniqueList);
      }
    } catch (e) {
      console.warn('Error fetching hospital tables in Superintendent dashboard:', e);
    } finally {
      setIsLoadingLive(false);
    }
  }, [API_BASE_URL]);

  useEffect(() => {
    fetchAllHospitalTables();
    const timer = setInterval(fetchAllHospitalTables, 15000);
    let bc = null;
    try {
      bc = new BroadcastChannel('hospital_sync_channel');
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'BATCH_FORWARDED' || ev?.data?.type === 'BATCH_RETURNED') {
          try {
            setReturnedBatchesMap(JSON.parse(localStorage.getItem('hospital_returned_batches_map') || '{}'));
            setReturnAuditHistory(JSON.parse(localStorage.getItem('hospital_batch_return_audit_logs_v1') || '[]'));
          } catch (e) {}
          fetchAllHospitalTables();
        }
      };
    } catch (e) {}
    return () => {
      clearInterval(timer);
      if (bc) {
        try { bc.close(); } catch (e) {}
      }
    };
  }, [fetchAllHospitalTables]);

  // Master Bills pool
  const masterBillsPool = useMemo(() => {
    const list = liveBills.length > 0 ? liveBills : ((initialAllBills && initialAllBills.length > 0) ? initialAllBills : initialBills);
    const dedup = new Map();
    list.forEach(b => {
      if (!b) return;
      const k = b.billRegisterNo && String(b.billRegisterNo).trim() !== ''
        ? String(b.billRegisterNo).trim()
        : (b.id != null ? `ID_${b.id}` : '');
      if (k && !dedup.has(k)) dedup.set(k, b);
    });
    // Also merge any locally forwarded batch bills from hospital_forwarded_bills_map
    try {
      const fwdMap = JSON.parse(localStorage.getItem('hospital_forwarded_bills_map') || '{}');
      Object.values(fwdMap).forEach(b => {
        if (!b || !b.batchNo) return;
        const k = b.billRegisterNo && String(b.billRegisterNo).trim() !== ''
          ? String(b.billRegisterNo).trim()
          : (b.id != null ? `ID_${b.id}` : '');
        if (k) {
          if (!dedup.has(k)) {
            dedup.set(k, b);
          } else {
            const existing = dedup.get(k);
            dedup.set(k, {
              ...existing,
              batchNo: existing.batchNo || b.batchNo,
              forwardedBy: existing.forwardedBy || b.forwardedBy,
              forwardedDate: existing.forwardedDate || b.forwardedDate,
              proceedingStatus: existing.proceedingStatus || b.proceedingStatus,
              billCategory: existing.billCategory || b.billCategory,
              billDescription: existing.billDescription || b.billDescription,
              subHead: existing.subHead || b.subHead,
              paymentMode: existing.paymentMode || b.paymentMode,
              grossAmount: existing.grossAmount || b.grossAmount
            });
          }
        }
      });
    } catch (e) {}
    return Array.from(dedup.values());
  }, [liveBills, initialAllBills, initialBills]);

  // ==========================================
  // BATCHES GROUPING & SECTION LOGIC (NO RC!)
  // ==========================================
  // A batch belongs strictly to: A1, A2, A3, CMCHIS
  const getBatchSection = (batchNoStr, bill) => {
    const bStr = String(batchNoStr || '').toUpperCase();
    const asst = String(bill?.assistantTypeSource || bill?.sourceAssistant || '').toUpperCase();
    if (bStr.includes('-B1') || bStr.includes('-A1') || asst === 'A1') return 'A1';
    if (bStr.includes('-B2') || bStr.includes('-A2') || asst === 'A2') return 'A2';
    if (bStr.includes('-B3') || bStr.includes('-A3') || asst === 'A3') return 'A3';
    if (bStr.includes('-CMCHIS') || bStr.includes('-A4') || bStr.includes('-B4') || asst === 'CMCHIS' || asst === 'A4') return 'CMCHIS';
    return 'A1';
  };

  const allHospitalBatches = useMemo(() => {
    const map = new Map();
    let jaoForwardedSet = new Set();
    try {
      const rawJao = JSON.parse(localStorage.getItem('hospital_jao_forwarded_ids') || '[]');
      if (Array.isArray(rawJao)) jaoForwardedSet = new Set(rawJao.map(String));
    } catch (e) {}

    const normalizeBatchKey = (val) => {
      const cleaned = cleanBatchNumberValue(formatBatchNumber(val) || val || '');
      return String(cleaned || '').trim().toUpperCase()
        .replace(/-B1$/i, '-A1')
        .replace(/-B2$/i, '-A2')
        .replace(/-B3$/i, '-A3')
        .replace(/-B4$/i, '-CMCHIS')
        .replace(/-A4$/i, '-CMCHIS');
    };

    masterBillsPool.forEach(b => {
      if (!b || !b.batchNo) return;
      let rawBNo = String(b.batchNo).trim();
      if (!rawBNo || rawBNo === '-' || rawBNo === '—' || rawBNo === 'null' || rawBNo === 'NIL') return;
      // Strictly ignore fake batches or RC batches
      const upper = rawBNo.toUpperCase();
      if (upper.includes('MASTER') || upper.includes('RC') || upper.includes('RECORD') || upper.includes('SO')) return;

      const formatted = cleanBatchNumberValue(formatBatchNumber(rawBNo) || rawBNo);
      if (!formatted) return;

      // Exclude bills that are Returned to Assistant, Paid, or already Forwarded to JAO
      const st = String(b.status || '').toUpperCase();
      const bIdStr = b.id != null ? String(b.id) : '';
      const bRegStr = b.billRegisterNo ? String(b.billRegisterNo).trim() : '';
      if (
        st.includes('RETURNED') ||
        st.includes('PUSHBACK') ||
        st.includes('PUSHED_BACK') ||
        st.includes('JAO') ||
        isBillPaid(b) ||
        (bIdStr && jaoForwardedSet.has(bIdStr)) ||
        (bRegStr && jaoForwardedSet.has(bRegStr))
      ) {
        return;
      }

      // Check if this batch is currently marked as RETURNED_TO_ASSISTANT in returnedBatchesMap
      const normKey = normalizeBatchKey(formatted);
      const retEntry = returnedBatchesMap[formatted] || returnedBatchesMap[normKey] || Object.values(returnedBatchesMap || {}).find(r => r && normalizeBatchKey(r.batchNo) === normKey);
      if (retEntry && String(retEntry.status || '').toUpperCase().includes('RETURNED')) {
        return;
      }

      if (!map.has(formatted)) {
        const secCode = getBatchSection(formatted, b);
        const secLabel = secCode === 'A1' ? 'B1 (Assistant-1)' : (secCode === 'A2' ? 'B2 (Assistant-2)' : (secCode === 'A3' ? 'B3 (Assistant-3)' : 'CMCHIS (Assistant-4)'));
        map.set(formatted, {
          batchNo: formatted,
          sectionCode: secCode,
          sectionLabel: secLabel,
          forwardedBy: b.forwardedBy || secLabel,
          forwardedDate: b.forwardedDate || b.operatingDate || b.receivedDate || new Date().toISOString().split('T')[0],
          proceedingStatus: b.proceedingStatus || 'Proceeding Generated — Under Superintendent Review',
          subHead: b.subHead || '',
          billCategory: b.billCategory || 'Medicine',
          billDescription: b.billDescription || '',
          paymentMode: b.paymentMode || '',
          paymentRef: b.paymentRef || '',
          chequeNo: b.chequeNo || '',
          chequeDate: b.chequeDate || '',
          ifscCode: b.ifscCode || '',
          tokenNo: b.tokenNo || '',
          supportingDocName: b.supportingDocName || '',
          proceedingFileName: b.proceedingFileName || '',
          grossAmount: b.grossAmount || 0,
          operatingDate: b.operatingDate || b.receivedDate || '—',
          bills: [],
          totalAmount: 0
        });
      }

      const grp = map.get(formatted);
      grp.bills.push(b);
      grp.totalAmount += getAmt(b);
    });

    return Array.from(map.values());
  }, [masterBillsPool, formatBatchNumber, returnedBatchesMap]);

  // Filtered Batches by Section (A1, A2, A3, CMCHIS) - strictly NO RC!
  const filteredBatches = useMemo(() => {
    return allHospitalBatches.filter(grp => {
      if (selectedBatchSection !== 'ALL') {
        if (selectedBatchSection === 'A1' && grp.sectionCode !== 'A1') return false;
        if (selectedBatchSection === 'A2' && grp.sectionCode !== 'A2') return false;
        if (selectedBatchSection === 'A3' && grp.sectionCode !== 'A3') return false;
        if (selectedBatchSection === 'CMCHIS' && grp.sectionCode !== 'CMCHIS') return false;
      }
      if (batchSearch.trim()) {
        const q = batchSearch.trim().toLowerCase();
        return grp.batchNo.toLowerCase().includes(q) || grp.sectionLabel.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allHospitalBatches, selectedBatchSection, batchSearch]);

  // Section-wise Batch Stats
  const batchSectionCounts = useMemo(() => {
    const stats = { A1: 0, A2: 0, A3: 0, CMCHIS: 0 };
    allHospitalBatches.forEach(b => {
      if (b.sectionCode === 'A1') stats.A1 += 1;
      else if (b.sectionCode === 'A2') stats.A2 += 1;
      else if (b.sectionCode === 'A3') stats.A3 += 1;
      else if (b.sectionCode === 'CMCHIS') stats.CMCHIS += 1;
    });
    return stats;
  }, [allHospitalBatches]);

  // Forward Batch to JAO
  const handleForwardBatchToJao = async (batch) => {
    if (!batch || !batch.bills || batch.bills.length === 0) return;
    const formattedAmt = formatCurrency(batch.totalAmount);
    const confirmMsg = `Forward Batch "${batch.batchNo}" (${batch.bills.length} bills, Total Amount: ${formattedAmt}) to JAO / Approval?`;
    if (!window.confirm(confirmMsg)) return;

    setIsProcessingAction(true);
    try {
      const targetBills = batch.bills;
      const targetIds = new Set(targetBills.map(b => b.id != null ? String(b.id) : null).filter(Boolean));
      const targetRegNos = new Set(targetBills.map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : null).filter(Boolean));

      // Persist in localStorage
      const forwardedKey = 'hospital_forwarded_bills_map';
      const existingMap = JSON.parse(localStorage.getItem(forwardedKey) || '{}');
      targetBills.forEach(b => {
        if (b) {
          const updated = {
            ...b,
            status: 'FORWARDED_TO_JAO',
            forwardedToJaoAt: new Date().toISOString()
          };
          if (b.id != null) existingMap[String(b.id)] = updated;
          if (b.billRegisterNo) existingMap[String(b.billRegisterNo).trim()] = updated;
        }
      });
      localStorage.setItem(forwardedKey, JSON.stringify(existingMap));

      let jaoForwardedIds = JSON.parse(localStorage.getItem('hospital_jao_forwarded_ids') || '[]');
      targetBills.forEach(b => {
        if (b.id != null && !jaoForwardedIds.includes(String(b.id))) jaoForwardedIds.push(String(b.id));
        if (b.billRegisterNo && !jaoForwardedIds.includes(String(b.billRegisterNo).trim())) jaoForwardedIds.push(String(b.billRegisterNo).trim());
      });
      localStorage.setItem('hospital_jao_forwarded_ids', JSON.stringify(jaoForwardedIds));

      // Broadcast update across tabs
      try {
        const bc = new BroadcastChannel('hospital_sync_channel');
        bc.postMessage({ type: 'BATCH_FORWARDED_TO_JAO', batchNo: batch.batchNo, ids: Array.from(targetIds) });
      } catch (e) {}

      // Call backend workflow forward
      await Promise.all(
        targetBills.map(b => 
          fetch(`${API_BASE_URL}/api/bills/workflow/forward`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: b.id, targetStage: 'JAO_APPROVER' })
          }).catch(() => {})
        )
      );

      await Promise.all(
        targetBills.map(b => 
          fetch(`${API_BASE_URL}/api/assistant-tables/OS/${b.id}/forward-to-distribute`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
          }).catch(() => {})
        )
      );

      setBatchActionMsg(`Batch "${batch.batchNo}" (${batch.bills.length} bills, ${formattedAmt}) successfully forwarded to JAO / Approval!`);
      setSelectedBatch(null);
      await fetchAllHospitalTables();
      if (parentFetchBills) parentFetchBills();
    } catch (err) {
      console.error(err);
      alert('Error forwarding batch to JAO.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Open Reason for Returning Modal Window
  const handleReturnBatchToAssistant = (batch) => {
    if (!batch || !batch.bills || batch.bills.length === 0) return;
    setReturnModalState({
      isOpen: true,
      batch,
      reason: 'Returned for verification / correction',
      returnedBy: 'Office Superintendent'
    });
  };

  // Execute Return Batch to Original Sender Assistant (SQL + LocalStorage + Audit History + Live Sync)
  const handleConfirmReturnBatchToAssistant = async (e) => {
    if (e) e.preventDefault();
    const batch = returnModalState.batch;
    if (!batch || !batch.bills || batch.bills.length === 0) return;

    const reason = String(returnModalState.reason || '').trim();
    if (!reason) {
      alert('Please enter the Reason for Returning this batch.');
      return;
    }
    const returnedBy = String(returnModalState.returnedBy || 'Office Superintendent').trim() || 'Office Superintendent';
    const nowIso = new Date().toISOString();
    const nowFormatted = new Date().toLocaleString('en-IN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });

    // Determine original sender Assistant (A1, A2, A3, CMCHIS/A4) from Forwarded By / sectionCode / batchNo
    const fwdInfo = String(batch.forwardedBy || batch.sectionLabel || batch.sectionCode || batch.batchNo || '').toUpperCase();
    let targetAsstCode = batch.sectionCode || 'A1';
    if (fwdInfo.includes('B1') || fwdInfo.includes('A1') || fwdInfo.includes('ASSISTANT-1')) targetAsstCode = 'A1';
    else if (fwdInfo.includes('B2') || fwdInfo.includes('A2') || fwdInfo.includes('ASSISTANT-2')) targetAsstCode = 'A2';
    else if (fwdInfo.includes('B3') || fwdInfo.includes('A3') || fwdInfo.includes('ASSISTANT-3')) targetAsstCode = 'A3';
    else if (fwdInfo.includes('CMCHIS') || fwdInfo.includes('B4') || fwdInfo.includes('A4') || fwdInfo.includes('ASSISTANT-4')) targetAsstCode = 'CMCHIS';

    const asstStorageEndpoint = (targetAsstCode === 'CMCHIS' || targetAsstCode === 'B4' || targetAsstCode === 'A4') ? 'A4' : targetAsstCode;
    const targetLabel = targetAsstCode === 'A1' ? 'B1 (Assistant-1)'
      : targetAsstCode === 'A2' ? 'B2 (Assistant-2)'
      : targetAsstCode === 'A3' ? 'B3 (Assistant-3)'
      : 'CMCHIS (Assistant-4)';

    setIsProcessingAction(true);
    try {
      const targetBills = batch.bills;
      const targetIds = Array.from(new Set(targetBills.map(b => b.id != null ? String(b.id) : null).filter(Boolean)));
      const targetRegNos = Array.from(new Set(targetBills.map(b => b.billRegisterNo ? String(b.billRegisterNo).trim() : null).filter(Boolean)));
      const cleanBNo = cleanBatchNumberValue(formatBatchNumber(batch.batchNo) || batch.batchNo);
      const fullBatchTag = formatBatchNumber(batch.batchNo) || `Batch No:${cleanBNo}`;

      // 1. Call dedicated SQL batch return endpoint (/api/assistant-tables/OS/return-batch)
      await fetch(`${API_BASE_URL}/api/assistant-tables/OS/return-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchNo: batch.batchNo,
          ids: targetIds,
          regNos: targetRegNos,
          returnReason: reason,
          returnedBy,
          forwardedBy: batch.forwardedBy || targetLabel,
          targetAssistant: targetAsstCode
        })
      }).catch(() => {});

      // 2. Also call /api/bills/workflow/return for each bill with billRegisterNo & batchNo
      await Promise.allSettled(
        targetBills.map(b =>
          fetch(`${API_BASE_URL}/api/bills/workflow/return`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: b.id,
              billRegisterNo: b.billRegisterNo || '',
              batchNo: batch.batchNo,
              previousStage: targetAsstCode,
              returnReason: reason,
              returnedBy,
              sourceAssistant: 'OS'
            })
          })
        )
      );

      // 3. Preserve full Bill Details, Amount, Stock Book Details, and Proceeding Data with status = RETURNED_TO_ASSISTANT
      const preservedReturnedBills = targetBills.map(b => ({
        ...b,
        batchNo: fullBatchTag,
        status: 'RETURNED_TO_ASSISTANT',
        returnReason: reason,
        returnedBy,
        returnedAt: nowIso,
        returnedDateFormatted: nowFormatted,
        sourceAssistant: asstStorageEndpoint,
        assistantTypeSource: asstStorageEndpoint,
        targetAssistant: targetAsstCode,
        forwardedBy: batch.forwardedBy || targetLabel,
        subHead: b.subHead || batch.subHead || '01 – Medical Stores and Equipment',
        paymentMode: b.paymentMode || batch.paymentMode || 'IFHRMS',
        billCategory: b.billCategory || batch.billCategory || 'Medicine',
        billDescription: b.billDescription || batch.billDescription || '',
        grossAmount: b.grossAmount || batch.grossAmount || batch.totalAmount,
        billNetAmount: getAmt(b),
        amount: getAmt(b),
        stockBookName: b.stockBookName || b.stockRegisterName || 'POL',
        stockBookPageNo: b.stockBookPageNo || b.pageNo || '',
        operatingDate: b.operatingDate || batch.operatingDate || ''
      }));

      const returnedBatchRecord = {
        batchNo: fullBatchTag,
        cleanBatchNo: cleanBNo,
        assistantType: asstStorageEndpoint,
        sectionCode: targetAsstCode,
        sectionLabel: targetLabel,
        forwardedBy: batch.forwardedBy || targetLabel,
        forwardedDate: batch.forwardedDate || batch.operatingDate || '',
        batchStatus: 'RETURNED_TO_ASSISTANT',
        status: 'RETURNED_TO_ASSISTANT',
        proceedingStatus: 'Returned / Correction Required',
        isForwarded: false,
        isReturned: true,
        returnReason: reason,
        returnedBy,
        returnedAt: nowIso,
        returnedDateFormatted: nowFormatted,
        billCount: preservedReturnedBills.length,
        count: preservedReturnedBills.length,
        totalAmount: batch.totalAmount,
        netAmount: batch.totalAmount,
        grossAmount: batch.grossAmount || batch.totalAmount,
        operatingDate: batch.operatingDate || '',
        paymentMode: batch.paymentMode || preservedReturnedBills[0]?.paymentMode || 'IFHRMS',
        subHead: batch.subHead || preservedReturnedBills[0]?.subHead || '01 – Medical Stores and Equipment',
        billCategory: batch.billCategory || preservedReturnedBills[0]?.billCategory || 'Medicine',
        billDescription: batch.billDescription || preservedReturnedBills[0]?.billDescription || '',
        paymentRef: batch.paymentRef || preservedReturnedBills[0]?.paymentRef || '',
        chequeNo: batch.chequeNo || preservedReturnedBills[0]?.chequeNo || '',
        chequeDate: batch.chequeDate || preservedReturnedBills[0]?.chequeDate || '',
        ifscCode: batch.ifscCode || preservedReturnedBills[0]?.ifscCode || '',
        tokenNo: batch.tokenNo || preservedReturnedBills[0]?.tokenNo || '',
        supportingDocName: batch.supportingDocName || preservedReturnedBills[0]?.supportingDocName || '',
        proceedingFileName: batch.proceedingFileName || preservedReturnedBills[0]?.proceedingFileName || '',
        ids: targetIds,
        billIds: targetIds,
        regNos: targetRegNos,
        bills: preservedReturnedBills
      };

      // 4. Clean hospital_forwarded_bills_map & hospital_completed_batch_bill_ids so bills are no longer treated as Forwarded to OS
      try {
        const forwardedKey = 'hospital_forwarded_bills_map';
        const existingMap = JSON.parse(localStorage.getItem(forwardedKey) || '{}');
        Object.keys(existingMap).forEach(k => {
          const val = existingMap[k];
          const valBNo = cleanBatchNumberValue(formatBatchNumber(val?.batchNo || '') || val?.batchNo || '');
          if (valBNo && valBNo.toUpperCase() === cleanBNo.toUpperCase()) {
            delete existingMap[k];
          }
        });
        targetBills.forEach(b => {
          if (b.id != null) delete existingMap[String(b.id)];
          if (b.billRegisterNo) delete existingMap[String(b.billRegisterNo).trim()];
        });
        localStorage.setItem(forwardedKey, JSON.stringify(existingMap));
      } catch (e) {}

      try {
        const completedIds = JSON.parse(localStorage.getItem('hospital_completed_batch_bill_ids') || '[]');
        if (Array.isArray(completedIds)) {
          const removeSet = new Set([...targetIds.map(String), ...targetRegNos.map(String)]);
          const nextCompleted = completedIds.filter(x => !removeSet.has(String(x)));
          localStorage.setItem('hospital_completed_batch_bill_ids', JSON.stringify(nextCompleted));
        }
      } catch (e) {}

      // 5. Save in hospital_returned_batches_map & Assistant's hospital_completed_batches_${asstStorageEndpoint}
      try {
        const existingReturnedMap = JSON.parse(localStorage.getItem('hospital_returned_batches_map') || '{}');
        existingReturnedMap[cleanBNo] = returnedBatchRecord;
        existingReturnedMap[fullBatchTag] = returnedBatchRecord;
        localStorage.setItem('hospital_returned_batches_map', JSON.stringify(existingReturnedMap));
        setReturnedBatchesMap(existingReturnedMap);
      } catch (e) {}

      try {
        const asstBatchKey = `hospital_completed_batches_${asstStorageEndpoint}`;
        const existingAsstBatches = JSON.parse(localStorage.getItem(asstBatchKey) || '[]');
        const filteredAsst = (Array.isArray(existingAsstBatches) ? existingAsstBatches : []).filter(
          item => cleanBatchNumberValue(formatBatchNumber(item?.batchNo || '') || item?.batchNo || '').toUpperCase() !== cleanBNo.toUpperCase()
        );
        localStorage.setItem(asstBatchKey, JSON.stringify([returnedBatchRecord, ...filteredAsst]));
      } catch (e) {}

      // 6. Record in Audit History (Global Return Audit Log + Assistant Batch Audit Log + Tender/System Audit Log)
      const auditEntry = {
        id: `RET-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        batchNo: cleanBNo,
        fullBatchNo: fullBatchTag,
        targetAssistant: targetAsstCode,
        targetAssistantLabel: targetLabel,
        forwardedBy: batch.forwardedBy || targetLabel,
        returnedBy,
        returnedAt: nowIso,
        returnedDateTime: nowFormatted,
        returnReason: reason,
        status: 'RETURNED_TO_ASSISTANT',
        billCount: preservedReturnedBills.length,
        totalAmount: batch.totalAmount,
        regNos: targetRegNos
      };

      try {
        const existingAudits = JSON.parse(localStorage.getItem('hospital_batch_return_audit_logs_v1') || '[]');
        const nextAudits = [auditEntry, ...(Array.isArray(existingAudits) ? existingAudits : [])].slice(0, 300);
        localStorage.setItem('hospital_batch_return_audit_logs_v1', JSON.stringify(nextAudits));
        setReturnAuditHistory(nextAudits);
      } catch (e) {}

      try {
        const asstAuditKey = `hospital_batch_audit_logs_${asstStorageEndpoint}`;
        const existingAsstAudits = JSON.parse(localStorage.getItem(asstAuditKey) || '[]');
        const asstAuditEntry = {
          id: auditEntry.id,
          timestamp: nowFormatted,
          action: 'RETURNED_TO_ASSISTANT',
          batchNo: fullBatchTag,
          status: 'Returned / Correction Required',
          details: `Batch ${cleanBNo} returned by ${returnedBy} to ${targetLabel}. Reason: "${reason}". (${preservedReturnedBills.length} Bills, Total: ${formatCurrency(batch.totalAmount)})`
        };
        localStorage.setItem(asstAuditKey, JSON.stringify([asstAuditEntry, ...(Array.isArray(existingAsstAudits) ? existingAsstAudits : [])].slice(0, 250)));
      } catch (e) {}

      // 7. Immediately update local liveBills state so the batch is removed from Superintendent Pending Verification list right away
      setLiveBills(prev =>
        (prev || []).map(b => {
          const bClean = cleanBatchNumberValue(formatBatchNumber(b?.batchNo || '') || b?.batchNo || '');
          if (
            (bClean && bClean.toUpperCase() === cleanBNo.toUpperCase()) ||
            (b?.id != null && targetIds.includes(String(b.id))) ||
            (b?.billRegisterNo && targetRegNos.includes(String(b.billRegisterNo).trim()))
          ) {
            return {
              ...b,
              status: 'RETURNED_TO_ASSISTANT',
              returnReason: reason,
              returnedBy,
              returnedAt: nowIso
            };
          }
          return b;
        })
      );

      // 8. Broadcast return event across tabs so Assistant Dashboard updates immediately
      try {
        const bc = new BroadcastChannel('hospital_sync_channel');
        bc.postMessage({
          type: 'BATCH_RETURNED',
          batchNo: fullBatchTag,
          cleanBatchNo: cleanBNo,
          targetAssistant: targetAsstCode,
          returnReason: reason,
          returnedBy,
          returnedAt: nowIso,
          returnedDateFormatted: nowFormatted,
          ids: targetIds,
          regNos: targetRegNos,
          batchRecord: returnedBatchRecord
        });
      } catch (e) {}

      setReturnModalState({
        isOpen: false,
        batch: null,
        reason: 'Returned for verification / correction',
        returnedBy: 'Office Superintendent'
      });
      setSelectedBatch(null);
      setBatchActionMsg(
        `✅ Batch "${cleanBNo}" (${preservedReturnedBills.length} bills, ${formatCurrency(batch.totalAmount)}) has been set to RETURNED_TO_ASSISTANT and returned to ${targetLabel}. Reason: "${reason}"`
      );
      await fetchAllHospitalTables();
      if (parentFetchBills) parentFetchBills();
    } catch (err) {
      console.error(err);
      alert('Error returning batch to Assistant.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Back button component
  const BackButton = ({ label = '◀️ Back to Main Menu' }) => (
    <button
      onClick={() => {
        setCurrentView('menu');
        setSelectedBatch(null);
        setBatchActionMsg('');
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.4rem',
        padding: '0.45rem 0.9rem',
        backgroundColor: '#ffffff',
        border: '1.5px solid #cbd5e1',
        borderRadius: '8px',
        color: '#1e293b',
        fontWeight: '700',
        fontSize: '0.85rem',
        cursor: 'pointer',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        transition: 'all 0.15s ease'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = '#f1f5f9';
        e.currentTarget.style.borderColor = '#94a3b8';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = '#ffffff';
        e.currentTarget.style.borderColor = '#cbd5e1';
      }}
    >
      <ArrowLeft size={16} />
      <span>{label}</span>
    </button>
  );

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', padding: '1.25rem' }}>
      
      {/* ─────────────────────────────────────────────────────────────
          SUPERINTENDENT DASHBOARD HEADER
      ───────────────────────────────────────────────────────────────── */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        padding: '1.25rem 1.75rem',
        marginBottom: '1.5rem',
        boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
        border: '1.5px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <img 
            src="/tn_logo.png" 
            alt="Tamil Nadu Logo" 
            style={{ width: '56px', height: '56px', objectFit: 'contain' }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <div>
            <h1 style={{
              margin: 0,
              fontSize: '1.45rem',
              fontWeight: '900',
              color: '#0f172a',
              letterSpacing: '0.5px',
              textTransform: 'uppercase'
            }}>
              GOVERNMENT HOSPITAL VIRUDHACHALAM
            </h1>
            <div style={{
              display: 'inline-block',
              marginTop: '0.2rem',
              fontSize: '0.95rem',
              fontWeight: '800',
              color: '#581c87',
              backgroundColor: '#faf5ff',
              padding: '0.15rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #e9d5ff',
              letterSpacing: '0.5px'
            }}>
              SUPERINTENDENT DASHBOARD
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '9999px',
            padding: '0.4rem 1rem',
            fontSize: '0.85rem',
            fontWeight: '700',
            color: '#166534'
          }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block' }}></span>
            <span>Superintendent Verifier Portal</span>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MAIN MENU: EXACTLY 2 BUTTONS (BATCHES & LOGOUT)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'menu' && (
        <div style={{ maxWidth: '800px', margin: '2rem auto 0 auto' }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '1.5rem'
          }}>
            {/* 1. BATCHES BUTTON */}
            <div
              onClick={() => setCurrentView('batches')}
              style={{
                backgroundColor: '#faf5ff',
                border: '2px solid #e9d5ff',
                borderRadius: '16px',
                padding: '1.75rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(124, 58, 237, 0.08)',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                userSelect: 'none'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 10px 22px rgba(124, 58, 237, 0.18)';
                e.currentTarget.style.borderColor = '#c084fc';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 10px rgba(124, 58, 237, 0.08)';
                e.currentTarget.style.borderColor = '#e9d5ff';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <div style={{
                  color: '#9333ea',
                  backgroundColor: '#ffffff',
                  padding: '0.85rem',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                }}>
                  <Layers size={32} />
                </div>
                <div>
                  <div style={{
                    fontSize: '1.15rem',
                    fontWeight: '900',
                    color: '#581c87',
                    letterSpacing: '0.5px'
                  }}>
                    BATCHES
                  </div>
                  <div style={{
                    fontSize: '0.88rem',
                    fontWeight: '700',
                    color: '#7e22ce',
                    marginTop: '0.2rem'
                  }}>
                    {allHospitalBatches.length} Batches (A1-A4)
                  </div>
                </div>
              </div>
              <ChevronRight size={26} color="#9333ea" />
            </div>

            {/* 2. LOGOUT BUTTON */}
            <div
              onClick={() => {
                if (window.confirm('Are you sure you want to logout from Superintendent Portal?')) {
                  if (handleLogout) handleLogout();
                }
              }}
              style={{
                backgroundColor: '#fef2f2',
                border: '2px solid #fecaca',
                borderRadius: '16px',
                padding: '1.75rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(220, 38, 38, 0.08)',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                userSelect: 'none'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 10px 22px rgba(220, 38, 38, 0.18)';
                e.currentTarget.style.borderColor = '#f87171';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 10px rgba(220, 38, 38, 0.08)';
                e.currentTarget.style.borderColor = '#fecaca';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <div style={{
                  color: '#dc2626',
                  backgroundColor: '#ffffff',
                  padding: '0.85rem',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                }}>
                  <LogOut size={32} />
                </div>
                <div>
                  <div style={{
                    fontSize: '1.15rem',
                    fontWeight: '900',
                    color: '#991b1b',
                    letterSpacing: '0.5px'
                  }}>
                    LOGOUT
                  </div>
                  <div style={{
                    fontSize: '0.88rem',
                    fontWeight: '700',
                    color: '#b91c1c',
                    marginTop: '0.2rem'
                  }}>
                    Sign Out
                  </div>
                </div>
              </div>
              <ChevronRight size={26} color="#dc2626" />
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          BATCHES VIEW (A1, A2, A3, CMCHIS ONLY - STRICTLY NO RC!)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'batches' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          
          {/* Top Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#581c87' }}>
                  BATCHES MANAGEMENT – Superintendent Verification
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Official batches submitted by Assistants (A1, A2, A3, CMCHIS) for verification & forwarding to JAO
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowReturnAuditPanel(prev => !prev)}
                style={{
                  backgroundColor: showReturnAuditPanel ? '#dc2626' : '#fef2f2',
                  color: showReturnAuditPanel ? '#ffffff' : '#991b1b',
                  border: '1.5px solid #fca5a5',
                  borderRadius: '8px',
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.85rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <RotateCcw size={15} />
                <span>Return Audit History ({returnAuditHistory.length})</span>
              </button>
              <div style={{ backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#581c87' }}>
                Total Batches: {allHospitalBatches.length}
              </div>
            </div>
          </div>

          {/* Return Audit History Drawer */}
          {showReturnAuditPanel && (
            <div style={{ backgroundColor: '#fff1f2', border: '1.5px solid #fecdd3', borderRadius: '12px', padding: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ fontWeight: '900', fontSize: '0.95rem', color: '#9f1239', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <RotateCcw size={16} />
                  <span>RETURNED BATCHES AUDIT HISTORY (Superintendent → Assistant Dashboard)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReturnAuditPanel(false)}
                  style={{ background: '#ffffff', border: '1px solid #fda4af', borderRadius: '6px', padding: '0.25rem 0.6rem', fontSize: '0.78rem', fontWeight: '800', color: '#9f1239', cursor: 'pointer' }}
                >
                  Close
                </button>
              </div>
              {returnAuditHistory.length === 0 ? (
                <div style={{ padding: '1rem', textAlign: 'center', color: '#64748b', backgroundColor: '#ffffff', borderRadius: '8px', fontWeight: '700', fontSize: '0.85rem' }}>
                  No batches returned to Assistant yet.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', maxHeight: '240px', overflowY: 'auto', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #fecdd3' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                    <thead style={{ backgroundColor: '#ffe4e6', position: 'sticky', top: 0 }}>
                      <tr>
                        <th style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #fecdd3', color: '#881337' }}>Returned Date & Time</th>
                        <th style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #fecdd3', color: '#881337' }}>Batch Reference No.</th>
                        <th style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #fecdd3', color: '#881337' }}>Returned To (Assistant)</th>
                        <th style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #fecdd3', color: '#881337' }}>Returned By</th>
                        <th style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #fecdd3', color: '#881337' }}>Return Reason</th>
                        <th style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #fecdd3', color: '#881337' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {returnAuditHistory.map((log, idx) => (
                        <tr key={log.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.5rem 0.75rem', whiteSpace: 'nowrap', fontWeight: '700', color: '#475569' }}>{log.returnedDateTime || log.returnedAt}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: '900', color: '#581c87' }}>{log.batchNo}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>{log.targetAssistantLabel || log.targetAssistant}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: '700', color: '#334155' }}>{log.returnedBy}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: '700', color: '#dc2626' }}>{log.returnReason}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: '800', fontSize: '0.72rem' }}>
                              {log.status || 'RETURNED_TO_ASSISTANT'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Section Filter Buttons: A1, A2, A3, CMCHIS (STRICTLY NO RC!) */}
          <div style={{
            backgroundColor: '#f8fafc',
            borderRadius: '12px',
            padding: '0.75rem',
            marginBottom: '1.25rem',
            border: '1.5px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {[
                { id: 'ALL', label: 'All Batches', count: allHospitalBatches.length },
                { id: 'A1', label: '🔵 A1 (B1) BATCH', count: batchSectionCounts.A1 },
                { id: 'A2', label: '🟢 A2 (B2) BATCH', count: batchSectionCounts.A2 },
                { id: 'A3', label: '🟣 A3 (B3) BATCH', count: batchSectionCounts.A3 },
                { id: 'CMCHIS', label: '🟠 CMCHIS (A4) BATCH', count: batchSectionCounts.CMCHIS }
              ].map(sec => {
                const active = selectedBatchSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    onClick={() => {
                      setSelectedBatchSection(sec.id);
                      setSelectedBatch(null);
                    }}
                    style={{
                      padding: '0.5rem 0.95rem',
                      borderRadius: '8px',
                      border: active ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                      backgroundColor: active ? '#7c3aed' : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      fontWeight: active ? '800' : '600',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: active ? '0 2px 6px rgba(124, 58, 237, 0.25)' : 'none',
                      transition: 'all 0.15s'
                    }}
                  >
                    <span>{sec.label}</span>
                    <span style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                      color: active ? '#ffffff' : '#475569',
                      borderRadius: '9999px',
                      padding: '0.1rem 0.5rem',
                      fontSize: '0.75rem',
                      fontWeight: '800'
                    }}>
                      {sec.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.35rem 0.75rem' }}>
              <Search size={15} color="#64748b" />
              <input
                type="text"
                value={batchSearch}
                onChange={(e) => setBatchSearch(e.target.value)}
                placeholder="Search Batch No..."
                style={{ border: 'none', outline: 'none', fontSize: '0.82rem', width: '160px' }}
              />
            </div>
          </div>

          {/* Action notification message */}
          {batchActionMsg && (
            <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem', color: '#166534', fontWeight: '700', fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{batchActionMsg}</span>
              <X size={16} style={{ cursor: 'pointer' }} onClick={() => setBatchActionMsg('')} />
            </div>
          )}

          {/* ========================================================
              DRILLDOWN: SELECTED BATCH VIEW WITH BILLS & ACTIONS
          ============================================================ */}
          {selectedBatch ? (
            <div style={{ backgroundColor: '#fdf4ff', border: '2px solid #d8b4fe', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.5rem' }}>
              {/* Batch Banner */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setSelectedBatch(null)}
                    style={{
                      padding: '0.35rem 0.75rem',
                      backgroundColor: '#ffffff',
                      color: '#581c87',
                      border: '1.5px solid #d8b4fe',
                      borderRadius: '6px',
                      fontWeight: '700',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <ArrowLeft size={14} /> Back to Batches List
                  </button>
                  <span style={{ backgroundColor: '#581c87', color: '#ffffff', padding: '0.3rem 0.8rem', borderRadius: '6px', fontWeight: '900', fontSize: '1rem', letterSpacing: '0.5px' }}>
                    🏷️ {selectedBatch.batchNo}
                  </span>
                  <span style={{ backgroundColor: '#ffffff', color: '#7c3aed', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '800', border: '1px solid #d8b4fe', fontSize: '0.82rem' }}>
                    Forwarded By: {selectedBatch.forwardedBy || selectedBatch.sectionLabel}
                  </span>
                  <span style={{ backgroundColor: '#fef9c3', color: '#854d0e', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '800', border: '1px solid #fde047', fontSize: '0.82rem' }}>
                    📅 Forwarded Date: {selectedBatch.forwardedDate || selectedBatch.operatingDate}
                  </span>
                  <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '800', fontSize: '0.85rem' }}>
                    📋 {selectedBatch.bills.length} Bills
                  </span>
                  <span style={{ backgroundColor: '#f0fdf4', color: '#166534', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '900', border: '1px solid #bbf7d0', fontSize: '0.9rem' }}>
                    💰 Total: {formatCurrency(selectedBatch.totalAmount)}
                  </span>
                  <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '800', border: '1px solid #86efac', fontSize: '0.8rem' }}>
                    ✓ {selectedBatch.proceedingStatus || 'Proceeding Generated — Under Superintendent Review'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {/* Download Proceeding PDF */}
                  <button
                    onClick={async () => {
                      await generateProceedingsPDF(selectedBatch.bills, {
                        isTest: false,
                        batchNo: cleanBatchNumberValue(selectedBatch.batchNo),
                        subHead: selectedBatch.subHead || selectedBatch.bills?.[0]?.subHead || '',
                        billCategory: selectedBatch.billCategory || selectedBatch.bills?.[0]?.billCategory || 'Medicine',
                        billDescription: selectedBatch.billDescription || selectedBatch.bills?.[0]?.billDescription || '',
                        paymentMode: selectedBatch.paymentMode || selectedBatch.bills?.[0]?.paymentMode || '',
                        assistantSection: selectedBatch.sectionCode || 'A1'
                      });
                    }}
                    style={{
                      padding: '0.45rem 0.85rem',
                      backgroundColor: '#1e3a8a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: '800',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <FileText size={14} /> Download Proceeding PDF
                  </button>

                  {/* Download Batch Excel */}
                  <button
                    onClick={() => {
                      exportStandardBillsToExcel(selectedBatch.bills, `${selectedBatch.batchNo.replace(/[/:]/g, '_')}_Bills.xlsx`, 'Batch_Bills');
                    }}
                    style={{
                      padding: '0.45rem 0.85rem',
                      backgroundColor: '#ffffff',
                      color: '#059669',
                      border: '1.5px solid #10b981',
                      borderRadius: '6px',
                      fontWeight: '700',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Download size={14} /> Download Excel
                  </button>

                  {/* Return / Push Back to Assistant */}
                  <button
                    disabled={isProcessingAction}
                    onClick={() => handleReturnBatchToAssistant(selectedBatch)}
                    style={{
                      padding: '0.45rem 0.85rem',
                      backgroundColor: '#fef2f2',
                      color: '#dc2626',
                      border: '1.5px solid #fca5a5',
                      borderRadius: '6px',
                      fontWeight: '700',
                      fontSize: '0.82rem',
                      cursor: isProcessingAction ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      opacity: isProcessingAction ? 0.6 : 1
                    }}
                  >
                    <RotateCcw size={14} /> Return to Assistant
                  </button>

                  {/* Forward Batch to JAO */}
                  <button
                    disabled={isProcessingAction}
                    onClick={() => handleForwardBatchToJao(selectedBatch)}
                    style={{
                      padding: '0.45rem 1rem',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: '800',
                      fontSize: '0.85rem',
                      cursor: isProcessingAction ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                      opacity: isProcessingAction ? 0.6 : 1
                    }}
                  >
                    <ArrowRight size={16} /> Forward Batch to JAO
                  </button>
                </div>
              </div>

              {/* Bills Inside Selected Batch Table */}
              <div style={{ overflowX: 'auto', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                  <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                    <tr>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Sl.No</th>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Bill Register No</th>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Company Name</th>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Invoice No & Date</th>
                      <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right' }}>Amount (₹)</th>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Sub Head</th>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Stock Book Details</th>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedBatch.bills.map((b, idx) => (
                      <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>{idx + 1}</td>
                        <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>
                          {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                          {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem' }}>
                          {b.invoiceNo || '—'} {b.invoiceDate ? `(${b.invoiceDate})` : ''}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '900', color: '#15803d' }}>
                          {formatCurrency(getAmt(b))}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem' }}>{b.subHead || 'General'}</td>
                        <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>
                          {b.stockBookName || b.stockRegisterName || 'POL'} - Pg.{b.stockBookPageNo || b.pageNo || '—'}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem' }}>
                          <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800' }}>
                            {b.status || 'BATCH_PENDING'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* ========================================================
              BATCH CARDS GRID (SELECTABLE)
          ============================================================ */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
            {filteredBatches.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', padding: '3rem', textAlign: 'center', color: '#64748b', backgroundColor: '#faf5ff', borderRadius: '12px', border: '1.5px dashed #d8b4fe' }}>
                <Layers size={36} color="#9333ea" style={{ marginBottom: '0.75rem', opacity: 0.7 }} />
                <h4 style={{ margin: '0 0 0.5rem 0', color: '#581c87', fontWeight: '800' }}>
                  {selectedBatchSection !== 'ALL' 
                    ? `No active batches found in ${selectedBatchSection} section` 
                    : 'No pending batches available for verification'}
                </h4>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#6b21a8' }}>
                  {selectedBatchSection === 'A1' && 'Assistant-1 (A1 / B1) batches will appear here once submitted.'}
                  {selectedBatchSection === 'A2' && 'Assistant-2 (A2 / B2) batches will appear here once submitted.'}
                  {selectedBatchSection === 'A3' && 'Assistant-3 (A3 / B3) batches will appear here once submitted.'}
                  {selectedBatchSection === 'CMCHIS' && 'CMCHIS (A4) batches will appear here once submitted.'}
                </p>
              </div>
            ) : (
              filteredBatches.map(grp => (
                <div
                  key={grp.batchNo}
                  onClick={() => setSelectedBatch(grp)}
                  style={{
                    backgroundColor: '#faf5ff',
                    border: '2px solid #d8b4fe',
                    borderRadius: '12px',
                    padding: '1.25rem',
                    boxShadow: '0 2px 6px rgba(124, 58, 237, 0.08)',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-3px)';
                    e.currentTarget.style.boxShadow = '0 6px 14px rgba(124, 58, 237, 0.15)';
                    e.currentTarget.style.borderColor = '#9333ea';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(124, 58, 237, 0.08)';
                    e.currentTarget.style.borderColor = '#d8b4fe';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <span style={{ backgroundColor: '#581c87', color: '#ffffff', padding: '0.25rem 0.75rem', borderRadius: '6px', fontWeight: '900', fontSize: '0.9rem', letterSpacing: '0.4px' }}>
                      🏷️ {grp.batchNo}
                    </span>
                    <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#7c3aed', backgroundColor: '#ffffff', padding: '0.2rem 0.55rem', borderRadius: '4px', border: '1px solid #e9d5ff' }}>
                      {grp.sectionLabel}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.84rem' }}>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Forwarded By:</span>
                    <span style={{ fontWeight: '800', color: '#581c87' }}>{grp.forwardedBy || grp.sectionLabel}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.84rem' }}>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Forwarded Date:</span>
                    <span style={{ fontWeight: '700', color: '#334155' }}>{grp.forwardedDate || grp.operatingDate}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.86rem' }}>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Bill Count:</span>
                    <span style={{ fontWeight: '800', color: '#0f172a' }}>{grp.bills.length} Bills</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.55rem', fontSize: '0.88rem' }}>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Total Amount:</span>
                    <span style={{ fontWeight: '900', color: '#15803d', fontSize: '1rem' }}>{formatCurrency(grp.totalAmount)}</span>
                  </div>
                  <div style={{ marginBottom: '0.85rem', padding: '0.3rem 0.55rem', backgroundColor: '#dcfce7', borderRadius: '6px', border: '1px solid #86efac', fontSize: '0.74rem', fontWeight: '800', color: '#166534', textAlign: 'center' }}>
                    ✓ {grp.proceedingStatus || 'Proceeding Generated — Under Superintendent Review'}
                  </div>

                  {/* Explicit Select & View Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBatch(grp);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.55rem',
                      backgroundColor: '#7c3aed',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(124, 58, 237, 0.25)'
                    }}
                  >
                    <Eye size={15} /> 👉 Select & View Bills
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          REASON FOR RETURNING MODAL WINDOW (Return to Assistant)
      ───────────────────────────────────────────────────────────────── */}
      {returnModalState.isOpen && returnModalState.batch && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100000,
            padding: '1rem'
          }}
        >
          <form
            onSubmit={handleConfirmReturnBatchToAssistant}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '540px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              border: '2px solid #dc2626',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #991b1b 0%, #dc2626 100%)',
                color: '#ffffff',
                padding: '1rem 1.35rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <RotateCcw size={20} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900' }}>
                    Reason for Returning Batch to Assistant
                  </h3>
                  <div style={{ fontSize: '0.78rem', opacity: 0.9, marginTop: '0.1rem' }}>
                    Status will be updated to RETURNED_TO_ASSISTANT & logged in Audit History
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalState(prev => ({ ...prev, isOpen: false, batch: null }))}
                style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.25rem 1.35rem' }}>
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1.5px solid #fecaca',
                  borderRadius: '10px',
                  padding: '0.85rem 1rem',
                  marginBottom: '1rem',
                  fontSize: '0.85rem',
                  color: '#1e293b'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: '700', color: '#64748b' }}>Batch Reference No.:</span>
                  <span style={{ fontWeight: '900', color: '#991b1b', fontSize: '0.95rem' }}>{returnModalState.batch.batchNo}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: '700', color: '#64748b' }}>Original Sender (Return To):</span>
                  <span style={{ fontWeight: '900', color: '#581c87' }}>
                    {returnModalState.batch.forwardedBy || returnModalState.batch.sectionLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: '700', color: '#64748b' }}>Preserved Batch Data:</span>
                  <span style={{ fontWeight: '800', color: '#15803d' }}>
                    {returnModalState.batch.bills?.length || 0} Bills • {formatCurrency(returnModalState.batch.totalAmount)} (All Bill & Proceeding Data Preserved)
                  </span>
                </div>
              </div>

              <div style={{ marginBottom: '0.9rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1e293b', marginBottom: '0.35rem' }}>
                  Reason for returning Batch "{returnModalState.batch.batchNo}" to {returnModalState.batch.forwardedBy || returnModalState.batch.sectionLabel}: *
                </label>
                <textarea
                  rows={3}
                  autoFocus
                  required
                  value={returnModalState.reason}
                  onChange={(e) => setReturnModalState(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="Enter reason for returning batch (e.g. Returned for verification / correction)..."
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.8rem',
                    borderRadius: '8px',
                    border: '2px solid #dc2626',
                    fontSize: '0.9rem',
                    fontWeight: '700',
                    color: '#0f172a',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ marginBottom: '1.1rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', color: '#475569', marginBottom: '0.3rem' }}>
                  Returned By (Officer Designation):
                </label>
                <input
                  type="text"
                  value={returnModalState.returnedBy}
                  onChange={(e) => setReturnModalState(prev => ({ ...prev, returnedBy: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    color: '#334155',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button
                  type="button"
                  disabled={isProcessingAction}
                  onClick={() => setReturnModalState(prev => ({ ...prev, isOpen: false, batch: null }))}
                  style={{
                    padding: '0.55rem 1.25rem',
                    backgroundColor: '#f1f5f9',
                    color: '#334155',
                    border: '1.5px solid #cbd5e1',
                    borderRadius: '8px',
                    fontWeight: '800',
                    fontSize: '0.88rem',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessingAction}
                  style={{
                    padding: '0.55rem 1.45rem',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: '900',
                    fontSize: '0.9rem',
                    cursor: isProcessingAction ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 4px 10px rgba(220, 38, 38, 0.3)'
                  }}
                >
                  <RotateCcw size={16} />
                  <span>{isProcessingAction ? 'Returning Batch...' : 'OK (Return to Assistant)'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
