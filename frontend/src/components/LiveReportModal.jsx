import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, RefreshCw, AlertCircle, FileText, 
  ArrowRight, Users, ChevronRight, Eye, IndianRupee,
  CheckCircle2, Clock, Building2, ShieldCheck, Download, Search,
  ArrowLeft, Layers, FileCheck2
} from 'lucide-react';
import './LiveReportModal.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const formatCurrency = (amt) => {
  return '₹' + Math.round(Number(amt) || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

export const formatStageRdDate = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  if (!s || s.toUpperCase() === 'NIL' || s.toUpperCase() === 'NULL' || s === '—') {
    return '';
  }
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
    const parts = s.substring(0, 10).split('-');
    const day = parts[2].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[0];
    return `Rd (${day}/${month}/${year})`;
  }
  const dotMatch = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (dotMatch) {
    const day = dotMatch[1].padStart(2, '0');
    const month = dotMatch[2].padStart(2, '0');
    const year = dotMatch[3];
    return `Rd (${day}/${month}/${year})`;
  }
  const m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) {
    const day = m[1].padStart(2, '0');
    const month = m[2].padStart(2, '0');
    const year = m[3];
    return `Rd (${day}/${month}/${year})`;
  }
  return '';
};

export const getBillRdBadgeDate = (bill, stage = '') => {
  if (!bill) return 'Rd (dd/mm/yyyy)';
  const sKey = String(stage || '').toUpperCase().trim();

  let stageDate = '';

  if (sKey === 'RC' || sKey.includes('RECORD')) {
    const raw = bill.recordClerkReceivedAt || bill.recordClerkRdDate || bill.rcReceivedAt || bill.rcDate || bill.receivedDate || bill.createdAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey === 'A1' || sKey === 'B1' || sKey.includes('ASSISTANT-1') || sKey.includes('ASSISTANT_1')) {
    const raw = bill.b1ReceivedAt || bill.a1Date || bill.assistant1ReceivedAt || bill.assistantRdDate || bill.operatingDate || bill.forwardedAt || bill.updatedAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey === 'A2' || sKey === 'B2' || sKey.includes('ASSISTANT-2') || sKey.includes('ASSISTANT_2')) {
    const raw = bill.b2ReceivedAt || bill.a2Date || bill.assistant2ReceivedAt || bill.assistantRdDate || bill.operatingDate || bill.forwardedAt || bill.updatedAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey === 'A3' || sKey === 'B3' || sKey.includes('ASSISTANT-3') || sKey.includes('ASSISTANT_3')) {
    const raw = bill.b3ReceivedAt || bill.a3Date || bill.assistant3ReceivedAt || bill.assistantRdDate || bill.operatingDate || bill.forwardedAt || bill.updatedAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey === 'CMCHIS' || sKey === 'A4' || sKey.includes('CMCHIS')) {
    const raw = bill.cmchisReceivedAt || bill.cmchisDate || bill.assistant4ReceivedAt || bill.assistantRdDate || bill.operatingDate || bill.forwardedAt || bill.updatedAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey === 'SUPERINTENDENT' || sKey === 'OS' || sKey.includes('SUPERINTENDENT') || sKey.includes('VERIFIER')) {
    const raw = bill.superintendentReceivedAt || bill.superintendentRdDate || bill.osReceivedAt || bill.osDate || bill.superintendentDate || bill.operatingDate || bill.updatedAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey === 'JAO' || sKey.includes('JAO') || sKey.includes('APPROVAL')) {
    const raw = bill.jaoReceivedAt || bill.jaoRdDate || bill.paidDate || bill.jaoDate || bill.operatingDate || bill.updatedAt;
    stageDate = formatStageRdDate(raw);
  } else if (sKey.startsWith('SO') || sKey.includes('STOCK')) {
    const raw = bill.stockOfficerRdDate || bill.stock1ReceivedAt || bill.stock2ReceivedAt || bill.stock3ReceivedAt || bill.stock4ReceivedAt || bill.stock5ReceivedAt || bill.stockReceivedAt;
    stageDate = formatStageRdDate(raw);
  }

  if (stageDate) return stageDate;

  // Fallback to general received date or invoice date
  const fallback = formatStageRdDate(bill.receivedDate || bill.createdAt || bill.invoiceDate);
  return fallback || 'Rd (dd/mm/yyyy)';
};

const formatHumanStatus = (status, pendingPaid, bill = null) => {
  if (!status && !pendingPaid) return '⏳ Pending';
  const s = String(status || '').toUpperCase().trim();
  const p = String(pendingPaid || '').toUpperCase().trim();

  if (p === 'PAID' || s === 'PAID_CLOSED' || s === 'PAID' || s === 'APPROVED') {
    return '✓ Paid / Completed';
  }
  if (s === 'REJECTED' || s.startsWith('REJECTED_')) {
    return '❌ Rejected';
  }
  if (s.includes('RETURNED') || s.includes('PUSHED_BACK') || s.includes('PUSHBACK')) {
    return '↩ Pushed Back / Correction';
  }

  if (s === 'FORWARDED_TO_JAO' || s.includes('JAO')) {
    return `✓ Received from JAO ${getBillRdBadgeDate(bill, 'JAO')}`;
  }
  if (s === 'FORWARDED_TO_OS_VERIFIER' || s === 'FORWARDED_TO_OS' || s === 'FORWARDED_TO_SUPERINTENDENT' || s.includes('SUPERINTENDENT')) {
    return `✓ Received from Superintendent ${getBillRdBadgeDate(bill, 'SUPERINTENDENT')}`;
  }
  if (s === 'FORWARDED_TO_CMCHIS' || s === 'FORWARDED_TO_A4') {
    return `✓ Received from CMCHIS ${getBillRdBadgeDate(bill, 'CMCHIS')}`;
  }
  if (s === 'FORWARDED_TO_A1') {
    return `✓ Received from Assistant-1 ${getBillRdBadgeDate(bill, 'A1')}`;
  }
  if (s === 'FORWARDED_TO_A2') {
    return `✓ Received from Assistant-2 ${getBillRdBadgeDate(bill, 'A2')}`;
  }
  if (s === 'FORWARDED_TO_A3') {
    return `✓ Received from Assistant-3 ${getBillRdBadgeDate(bill, 'A3')}`;
  }
  if (s === 'FORWARDED_TO_RECORD_CLERK' || s === 'FORWARDED_TO_RC' || s === 'FORWARDED_TO_DISTRIBUTE' || s.includes('DISTRIBUTE') || s.includes('RECORD_CLERK')) {
    return `✓ Received from Record Clerk ${getBillRdBadgeDate(bill, 'RC')}`;
  }
  if (s.startsWith('FORWARDED_TO_SO') || s.includes('STOCK')) {
    return `✓ Received from Stock Officer ${getBillRdBadgeDate(bill, 'SO')}`;
  }
  if (s === 'ACTIVE' || s === 'PENDING') {
    return '⏳ Pending';
  }
  return status;
};

const PURGED_LEGACY_REGS = new Set([
  '2023-1', '2023-2', '2023-3', '2023-4', '2023-5', '2023-6',
  '2023-411', '2023-409', '2023-416', '2023-417', '2023-410', '2023-404',
  '2026-9999', 'TEST HOSPITAL SERVICES',
  '2001-1', '2080-1', '2001-2',
  '2001|5', '2025-20806', '2026-20018'
]);

const PURGED_LEGACY_IDS = new Set();

const isPurgedBill = (b) => {
  if (!b) return true;
  const reg = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
  const inv = b.invoiceNo ? String(b.invoiceNo).trim().toUpperCase() : '';
  const id = b.id != null ? String(b.id).trim() : '';
  const batch = b.batchNo ? String(b.batchNo).trim().toUpperCase() : '';
  return PURGED_LEGACY_REGS.has(reg) || PURGED_LEGACY_REGS.has(inv) || PURGED_LEGACY_IDS.has(id) ||
         batch.includes('CMCHIS-25-10') || batch.includes('25/2026-CMCHIS');
};

export const LiveReportModal = ({ isOpen, onClose, roleTitle = 'JAO / SUPERINTENDENT LEVEL', initialStageKey = null }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [selectedStage, setSelectedStage] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const [rA1, rA2, rA3, rA4, rRC, rOS, rJAO, rMaster, rSO1, rSO2, rSO3, rSO4, rSO5] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/assistant-tables/A1`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A2`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A3`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/A4`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/RC`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/OS`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/assistant-tables/JAO`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/bills/master?size=10000`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-1`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-2`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-3`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-4`).then(r => r.ok ? r.json() : []),
        fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/SO-5`).then(r => r.ok ? r.json() : [])
      ]);

      const getList = (resObj) => {
        if (!resObj || resObj.status !== 'fulfilled') return [];
        const val = resObj.value;
        if (Array.isArray(val)) return val;
        if (val && Array.isArray(val.content)) return val.content;
        if (val && Array.isArray(val._embedded?.newBillDetails)) return val._embedded.newBillDetails;
        if (val && Array.isArray(val._embedded?.newBillDetailList)) return val._embedded.newBillDetailList;
        if (val && Array.isArray(val._embedded?.bills)) return val._embedded.bills;
        if (val && Array.isArray(val.data)) return val.data;
        if (val && Array.isArray(val.data?.content)) return val.data.content;
        return [];
      };

      const masterList = getList(rMaster);
      const listA1 = getList(rA1).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'A1', currentStage: b.currentStage || 'A1' }));
      const listA2 = getList(rA2).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'A2', currentStage: b.currentStage || 'A2' }));
      const listA3 = getList(rA3).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'A3', currentStage: b.currentStage || 'A3' }));
      const listA4 = getList(rA4).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'CMCHIS', currentStage: b.currentStage || 'CMCHIS' }));
      const listRC = getList(rRC).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'RC', currentStage: b.currentStage || 'RC' }));
      const listOS = getList(rOS).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'OS', currentStage: b.currentStage || 'OS' }));
      const listJAO = getList(rJAO).map(b => ({ ...b, assistantTypeSource: b.assistantTypeSource || 'JAO', currentStage: b.currentStage || 'JAO' }));
      const listSO1 = getList(rSO1);
      const listSO2 = getList(rSO2);
      const listSO3 = getList(rSO3);
      const listSO4 = getList(rSO4);
      const listSO5 = getList(rSO5);

      const isPaid = (b) => {
        if (!b) return false;
        const s = String(b.status || '').toUpperCase();
        const p = String(b.pendingPaid || '').toUpperCase();
        const bs = String(b.billStatus || '').toUpperCase();
        return p === 'PAID' || s === 'PAID_CLOSED' || s === 'APPROVED' || s === 'PAID' || bs === 'PAID';
      };

      const getBillAmount = (b) => {
        if (!b) return 0;
        const raw = b.amount !== undefined ? b.amount : (b.billNetAmount !== undefined ? b.billNetAmount : (b.netAmount || b.totalAmount || 0));
        const num = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(/[^0-9.-]+/g, ''));
        return isNaN(num) ? 0 : num;
      };

      const getSum = (arr) => (arr || []).reduce((sum, b) => sum + getBillAmount(b), 0);

      // Classify master bills accurately
      const billingEntryPending = [];
      const so1Bills = [];
      const so2Bills = [];
      const so3Bills = [];
      const so4Bills = [];
      const so5Bills = [];
      const rcPendingBills = [];
      const a1PendingBills = [];
      const a2PendingBills = [];
      const a3PendingBills = [];
      const cmchisPendingBills = [];
      const osPendingBills = [];
      const jaoPendingBills = [];
      const allPaidBills = [];

      const allSourceBills = [];
      const seenBillKeys = new Set();
      const addUniqueBill = (b) => {
        if (!b || isPurgedBill(b)) return;
        const reg = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
        const inv = b.invoiceNo ? String(b.invoiceNo).trim().toUpperCase() : '';
        const comp = (b.companyNameAndAddress || b.companyName || '').trim().toUpperCase();
        let key = null;
        if (reg && !reg.startsWith('NIL')) key = `REG_${reg}`;
        else if (inv && comp) key = `INV_${inv}_${comp}`;
        else if (inv) key = `INV_${inv}`;
        else if (b.id != null) key = `ID_${b.id}`;

        if (key && !seenBillKeys.has(key)) {
          seenBillKeys.add(key);
          allSourceBills.push(b);
        }
      };

      listJAO.forEach(addUniqueBill);
      listOS.forEach(addUniqueBill);
      listA4.forEach(addUniqueBill);
      listA3.forEach(addUniqueBill);
      listA2.forEach(addUniqueBill);
      listA1.forEach(addUniqueBill);
      listRC.forEach(addUniqueBill);
      listSO1.forEach(addUniqueBill);
      listSO2.forEach(addUniqueBill);
      listSO3.forEach(addUniqueBill);
      listSO4.forEach(addUniqueBill);
      listSO5.forEach(addUniqueBill);
      masterList.forEach(addUniqueBill);

      allSourceBills.forEach(b => {
        if (isPaid(b)) {
          allPaidBills.push(b);
          return;
        }
        const st = String(b.billStatus || b.status || '').toUpperCase();
        const stage = String(b.currentStage || '').toUpperCase();
        const fwd = String(b.billForwardTo || b.targetStockOfficer || b.targetOfficer || '').toUpperCase();

        const hasValidBatch = b.batchNo && String(b.batchNo).trim() !== '' && String(b.batchNo).trim() !== '-' && String(b.batchNo).trim() !== '—' && String(b.batchNo).trim() !== 'null';

        if (stage === 'JAO' || stage === 'JAO_APPROVER' || st.includes('JAO')) {
          jaoPendingBills.push(b);
        } else if ((stage === 'OS' || stage === 'OS_VERIFIER' || stage === 'SUPERINTENDENT' || st.includes('OS') || st.includes('DISTRIBUTE') || st.includes('SUPERINTENDENT')) && hasValidBatch) {
          // Assistant லெவிலிருந்து Batch complete ஆன பிறகுதான் Superintendent லெவலுக்கு செல்ல வேண்டும்
          osPendingBills.push(b);
        } else if (stage === 'A4' || stage === 'CMCHIS' || st.includes('CMCHIS') || st.includes('A4') || b.assistantTypeSource === 'CMCHIS' || b.sourceAssistant === 'CMCHIS' || b.subHead?.includes('CMCHIS')) {
          cmchisPendingBills.push(b);
        } else if (stage === 'A1' || st.includes('A1') || b.assistantTypeSource === 'A1' || b.sourceAssistant === 'A1') {
          a1PendingBills.push(b);
        } else if (stage === 'A2' || st.includes('A2') || b.assistantTypeSource === 'A2' || b.sourceAssistant === 'A2') {
          a2PendingBills.push(b);
        } else if (stage === 'A3' || st.includes('A3') || b.assistantTypeSource === 'A3' || b.sourceAssistant === 'A3') {
          a3PendingBills.push(b);
        } else if (stage === 'RECORD_CLERK' || stage === 'RC' || st.includes('RECORD_CLERK')) {
          rcPendingBills.push(b);
        } else if (stage === 'STOCK_OFFICER' || st.startsWith('FORWARDED_TO_SO') || fwd.includes('SO')) {
          if (fwd.includes('SO-1') || fwd.includes('SO_1')) so1Bills.push(b);
          else if (fwd.includes('SO-2') || fwd.includes('SO_2')) so2Bills.push(b);
          else if (fwd.includes('SO-3') || fwd.includes('SO_3')) so3Bills.push(b);
          else if (fwd.includes('SO-4') || fwd.includes('SO_4')) so4Bills.push(b);
          else if (fwd.includes('SO-5') || fwd.includes('SO_5')) so5Bills.push(b);
          else so1Bills.push(b);
        } else {
          billingEntryPending.push(b);
        }
      });

      const paidBillsCount = allPaidBills.length;
      const paidBillsAmount = getSum(allPaidBills);

      const totalPendingCount = billingEntryPending.length + so1Bills.length + so2Bills.length + so3Bills.length + so4Bills.length + so5Bills.length + rcPendingBills.length + a1PendingBills.length + a2PendingBills.length + a3PendingBills.length + cmchisPendingBills.length + osPendingBills.length + jaoPendingBills.length;
      const totalPendingAmount = getSum(billingEntryPending) + getSum(so1Bills) + getSum(so2Bills) + getSum(so3Bills) + getSum(so4Bills) + getSum(so5Bills) + getSum(rcPendingBills) + getSum(a1PendingBills) + getSum(a2PendingBills) + getSum(a3PendingBills) + getSum(cmchisPendingBills) + getSum(osPendingBills) + getSum(jaoPendingBills);

      const billsWithoutJAO = [
        ...billingEntryPending,
        ...so1Bills,
        ...so2Bills,
        ...so3Bills,
        ...so4Bills,
        ...so5Bills,
        ...rcPendingBills,
        ...a1PendingBills,
        ...a2PendingBills,
        ...a3PendingBills,
        ...cmchisPendingBills,
        ...osPendingBills
      ];
      const totalWithoutJAOCount = billingEntryPending.length + so1Bills.length + so2Bills.length + so3Bills.length + so4Bills.length + so5Bills.length + rcPendingBills.length + a1PendingBills.length + a2PendingBills.length + a3PendingBills.length + cmchisPendingBills.length + osPendingBills.length;
      const totalWithoutJAOAmount = getSum(billingEntryPending) + getSum(so1Bills) + getSum(so2Bills) + getSum(so3Bills) + getSum(so4Bills) + getSum(so5Bills) + getSum(rcPendingBills) + getSum(a1PendingBills) + getSum(a2PendingBills) + getSum(a3PendingBills) + getSum(cmchisPendingBills) + getSum(osPendingBills);

      const mergedStats = {
        billingEntry: { name: 'Billing Entry', code: 'BILLING_ENTRY', count: billingEntryPending.length, amount: getSum(billingEntryPending), bills: billingEntryPending, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', icon: '📝' },
        so1: { name: 'SO-1', code: 'SO-1', count: so1Bills.length, amount: getSum(so1Bills), bills: so1Bills, color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', icon: '👨‍⚕️' },
        so2: { name: 'SO-2', code: 'SO-2', count: so2Bills.length, amount: getSum(so2Bills), bills: so2Bills, color: '#7c3aed', bg: '#faf5ff', border: '#e9d5ff', icon: '👨‍⚕️' },
        so3: { name: 'SO-3', code: 'SO-3', count: so3Bills.length, amount: getSum(so3Bills), bills: so3Bills, color: '#ea580c', bg: '#fff7ed', border: '#ffedd5', icon: '👨‍⚕️' },
        so4: { name: 'SO-4', code: 'SO-4', count: so4Bills.length, amount: getSum(so4Bills), bills: so4Bills, color: '#0d9488', bg: '#f0fdfa', border: '#ccfbf1', icon: '👨‍⚕️' },
        so5: { name: 'SO-5', code: 'SO-5', count: so5Bills.length, amount: getSum(so5Bills), bills: so5Bills, color: '#db2777', bg: '#fdf2f8', border: '#fce7f3', icon: '👨‍⚕️' },
        rc: { name: 'RC (Record Clerk)', code: 'RC', count: rcPendingBills.length, amount: getSum(rcPendingBills), bills: rcPendingBills, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', icon: '📋' },
        
        b1: { name: 'B1 (Assistant-1)', code: 'A1', count: a1PendingBills.length, amount: getSum(a1PendingBills), bills: a1PendingBills, color: '#15803d', bg: '#f0fdf4', border: '#86efac', icon: '📋' },
        b2: { name: 'B2 (Assistant-2)', code: 'A2', count: a2PendingBills.length, amount: getSum(a2PendingBills), bills: a2PendingBills, color: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd', icon: '📋' },
        b3: { name: 'B3 (Assistant-3)', code: 'A3', count: a3PendingBills.length, amount: getSum(a3PendingBills), bills: a3PendingBills, color: '#0891b2', bg: '#ecfeff', border: '#a5f3fc', icon: '📋' },
        cmchis: { name: 'CMCHIS (A4)', code: 'CMCHIS', count: cmchisPendingBills.length, amount: getSum(cmchisPendingBills), bills: cmchisPendingBills, color: '#6b21a8', bg: '#faf5ff', border: '#d8b4fe', icon: '🏢' },
        os: { name: 'OS / Superintendent', code: 'OS', count: osPendingBills.length, amount: getSum(osPendingBills), bills: osPendingBills, color: '#c2410c', bg: '#fff7ed', border: '#fed7aa', icon: '🛡️' },
        jao: { name: 'JAO (Junior Accounts Officer)', code: 'JAO', count: jaoPendingBills.length, amount: getSum(jaoPendingBills), bills: jaoPendingBills, color: '#be123c', bg: '#fff1f2', border: '#fecdd3', icon: '⚖️' },
        
        withoutJAO: { name: 'Total Dashboard Bills (Without JAO)', code: 'WITHOUT_JAO', count: totalWithoutJAOCount, amount: totalWithoutJAOAmount, bills: billsWithoutJAO, color: '#d97706', bg: '#fffbeb', border: '#fde68a', icon: '📊' },
        totalAvailable: { name: 'Total Available Bills (Button 1 to 12)', code: 'TOTAL_AVAILABLE', count: totalWithoutJAOCount, amount: totalWithoutJAOAmount, bills: billsWithoutJAO, color: '#7c3aed', bg: '#faf5ff', border: '#d8b4fe', icon: '📋' },

        paid: { name: 'Paid / Completed Bills', code: 'PAID', count: paidBillsCount, amount: paidBillsAmount, bills: allPaidBills, color: '#059669', bg: '#ecfdf5', border: '#a7f3d0', icon: '✅' },
        
        summary: {
          totalPendingCount,
          totalPendingAmount,
          totalWithoutJAOCount,
          totalWithoutJAOAmount,
          paidBillsCount,
          paidBillsAmount
        }
      };

      setStats(mergedStats);
      if (selectedStage && mergedStats[selectedStage.code?.toLowerCase()] || (selectedStage && selectedStage.code)) {
        const found = Object.values(mergedStats).find(s => s.code === selectedStage.code);
        if (found) setSelectedStage(found);
      }
      const now = new Date();
      const formattedDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const formattedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      setLastUpdated(`${formattedDate} | ${formattedTime}`);
    } catch (err) {
      console.error('Error in fetchStats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStats();
      const interval = setInterval(fetchStats, 15000);
      return () => clearInterval(interval);
    } else {
      setSelectedStage(null);
      setSearchQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && stats) {
      if (initialStageKey && stats[initialStageKey]) {
        setSelectedStage(stats[initialStageKey]);
      } else if (!initialStageKey) {
        setSelectedStage(null);
      }
    }
  }, [isOpen, initialStageKey, stats]);

  // Filter bills in selected stage table
  const filteredBills = useMemo(() => {
    if (!selectedStage || !selectedStage.bills) return [];
    if (!searchQuery.trim()) return selectedStage.bills;
    const q = searchQuery.toLowerCase();
    return selectedStage.bills.filter(b => {
      const reg = String(b.billRegisterNo || '').toLowerCase();
      const comp = String(b.companyName || b.companyNameAndAddress || '').toLowerCase();
      const inv = String(b.invoiceNo || '').toLowerCase();
      const amt = String(b.amount || b.billNetAmount || '').toLowerCase();
      return reg.includes(q) || comp.includes(q) || inv.includes(q) || amt.includes(q);
    });
  }, [selectedStage, searchQuery]);

  if (!isOpen) return null;

  const summary = stats?.summary || {};
  const totalPendingCount = summary.totalPendingCount || 0;
  const totalPendingAmount = summary.totalPendingAmount || 0;
  const paidBillsCount = summary.paidBillsCount || 0;
  const paidBillsAmount = summary.paidBillsAmount || 0;

  const totalWithoutJAOCount = summary.totalWithoutJAOCount || 0;
  const totalWithoutJAOAmount = summary.totalWithoutJAOAmount || 0;

  const stageList = stats ? [
    stats.billingEntry,
    stats.so1,
    stats.so2,
    stats.so3,
    stats.so4,
    stats.so5,
    stats.rc,
    stats.b1,
    stats.b2,
    stats.b3,
    stats.cmchis,
    stats.os,
    stats.jao
  ].filter(Boolean) : [];

  const tickerItems = [...stageList, ...stageList];

  const getBatchDisplay = (b) => {
    const curYr = new Date().getFullYear();
    if (b.batchNo && String(b.batchNo).trim()) {
      const raw = String(b.batchNo).trim();
      const exactMatch = raw.match(/^Batch No:\s*(\d+)\/(\d{4})-([A-Za-z0-9_]+)/i);
      if (exactMatch) {
        return `Batch No:${exactMatch[1]}/${exactMatch[2]}-${exactMatch[3].toUpperCase()}`;
      }
      const slashMatch = raw.match(/^(\d+)\/(\d{4})-([A-Za-z0-9_]+)/i);
      if (slashMatch) {
        return `Batch No:${slashMatch[1]}/${slashMatch[2]}-${slashMatch[3].toUpperCase()}`;
      }
      const legacyMatch = raw.match(/^([A-Za-z0-9_]+)(?:-Batch No\.|\/|-)(\d+)(?:\/(\d{4}))?/i);
      if (legacyMatch) {
        const [, rawPfx, seq, yr] = legacyMatch;
        return `Batch No:${seq}/${yr || curYr}-${rawPfx.toUpperCase()}`;
      }
      return raw.startsWith('Batch No:') ? raw : `Batch No:${raw}`;
    }
    if (b.assistantTypeSource) return `Batch No:1/${curYr}-${b.assistantTypeSource.toUpperCase()}`;
    if (b.status?.includes('A1')) return `Batch No:1/${curYr}-A1`;
    if (b.status?.includes('A2')) return `Batch No:1/${curYr}-A2`;
    if (b.status?.includes('A3')) return `Batch No:1/${curYr}-A3`;
    if (b.status?.includes('A4') || b.status?.includes('CMCHIS')) return `Batch No:1/${curYr}-CMCHIS`;
    return '-';
  };

  const handleExportStageCsv = () => {
    if (!selectedStage || !filteredBills.length) return;
    const headers = ["S.No", "Batch No", "Bill Register No", "Received Date", "Company Name", "Invoice No", "Invoice Date", "Amount (Rs)", "Status", "Supply To/Order"];
    const rows = filteredBills.map((b, idx) => [
      idx + 1,
      `"${getBatchDisplay(b)}"`,
      `"${b.billRegisterNo || '-'}"`,
      `"${b.receivedDate || '-'}"`,
      `"${(b.companyName || b.companyNameAndAddress || '-').replace(/"/g, '""')}"`,
      `"${b.invoiceNo || '-'}"`,
      `"${b.invoiceDate || '-'}"`,
      b.amount || b.billNetAmount || 0,
      `"${b.status || b.pendingPaid || 'Pending'}"`,
      `"${b.supplyTo || b.supplyOrderNo || '-'}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${selectedStage.name.replace(/\s+/g, '_')}_Live_Bills_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDeleteStageBill = async (bill) => {
    if (!bill) return;
    const bBatchNo = bill.batchNo && String(bill.batchNo).trim() !== '' && String(bill.batchNo).trim() !== '-' && String(bill.batchNo).trim() !== 'null' && String(bill.batchNo).trim() !== '—' ? String(bill.batchNo).trim() : null;
    if (bBatchNo) {
      alert(`🔒 தொகுதி எண் "${bBatchNo}" இல் உள்ள பில்லை நீக்க அனுமதி இல்லை! தொகுதி முழுமையாக மட்டுமே செயல்படுத்தப்பட வேண்டும்.\n(This bill belongs to Batch "${bBatchNo}". Deleting individual bills from an active batch is strictly prohibited!)`);
      return;
    }
    const regNo = bill.billRegisterNo || `ID-${bill.id}`;
    const confirmed = window.confirm(`⚠️ Bill "${regNo}" (${bill.companyName || bill.companyNameAndAddress || 'Bill'}) - ஐ நீக்க விரும்புகிறீர்களா?\n\n(Are you sure you want to delete this bill? It will be moved to JAO Dashboard Recycle Bin with deleter tracking.)`);
    if (!confirmed) return;

    const personName = window.prompt("Delete செய்பவர் பெயர் / பதவி (Deleter Name & Designation):", selectedStage?.name || roleTitle);
    if (personName === null) return;

    const reason = window.prompt("நீக்குவதற்கான காரணம் (Reason for deletion):", `Deleted from ${selectedStage?.name || 'Live Dashboard'}`);
    if (reason === null) return;

    try {
      setDeletingId(bill.id || bill.billRegisterNo);
      const res = await fetch(`${API_BASE_URL}/api/bills/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: [bill.id].filter(Boolean),
          regNos: [bill.billRegisterNo].filter(Boolean),
          deletedBy: (personName && personName.trim()) ? personName.trim() : (selectedStage?.name || 'Dashboard User'),
          deletedFromStage: selectedStage?.name || 'LIVE_REPORT',
          deleteReason: (reason && reason.trim()) ? reason.trim() : 'Deleted from live report'
        })
      });

      if (res.ok) {
        alert(`✓ Bill "${regNo}" வெற்றிகரமாக நீக்கப்பட்டு JAO Dashboard Recycle Bin-க்கு மாற்றப்பட்டது!`);
        await fetchStats();
      } else {
        alert('Failed to delete bill.');
      }
    } catch (err) {
      console.error('Delete bill error:', err);
      alert('Error deleting bill: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="live-report-overlay" onClick={onClose}>
      <div className="live-report-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '1360px', width: '96vw' }}>
        {/* Modal Header */}
        <div className="live-report-header">
          <div className="live-report-title-group">
            <div className="live-pill-badge">
              <span className="live-dot-pulse"></span>
              LIVE REPORT
            </div>
            <span className="live-report-level">{roleTitle}</span>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600', marginLeft: '0.5rem' }}>
              (அனைத்து பொத்தான்களின் நேரலை அறிக்கை / All Buttons Live Pipeline)
            </span>
          </div>

          <div className="live-report-actions">
            {lastUpdated && (
              <span className="live-report-timestamp">
                Last Updated : <strong>{lastUpdated}</strong>
              </span>
            )}
            <button className="live-refresh-btn" onClick={fetchStats} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'spinning-icon' : ''} />
              Refresh Live
            </button>
            <button className="live-close-btn" onClick={onClose} title="Close Report">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="live-report-content">
          {/* Top 4 Main KPI Cards */}
          <div className="live-main-kpi-grid">
            {/* Card 1: Total Pending Bills (All 12 Buttons) */}
            <div 
              className="live-kpi-box box-purple"
              onClick={() => setSelectedStage(null)}
              title="Total Pending Bills across Button 1 to 12"
            >
              <div className="kpi-icon-container icon-bg-purple">
                <Layers size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">TOTAL PENDING BILLS</div>
                <div className="kpi-stat-number text-purple">{totalPendingCount}</div>
                <div className="kpi-sub-text text-purple-sub">This Total for Buttan No.1 to 12</div>
              </div>
            </div>

            {/* Card 2: Total Pending Amount (All 12 Buttons) */}
            <div 
              className="live-kpi-box box-green"
              onClick={() => setSelectedStage(null)}
              title="Total Pending Amount across Button 1 to 12"
            >
              <div className="kpi-icon-container icon-bg-green">
                <IndianRupee size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">TOTAL PENDING AMOUNT</div>
                <div className="kpi-stat-number text-green">{formatCurrency(totalPendingAmount)}</div>
                <div className="kpi-sub-text text-green-sub">This Total for Buttan No.1 to 12</div>
              </div>
            </div>

            {/* Card 3: Paid Amount */}
            <div 
              className="live-kpi-box box-blue"
              onClick={() => stats?.paid && setSelectedStage(stats.paid)}
              title="Click to view Paid Bills list"
            >
              <div className="kpi-icon-container icon-bg-blue">
                <CheckCircle2 size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">PAID AMOUNT</div>
                <div className="kpi-stat-number text-blue">{formatCurrency(paidBillsAmount)}</div>
                <div className="kpi-sub-text text-blue-sub">Settled & Closed Amount</div>
              </div>
            </div>

            {/* Card 4: Paid Bills */}
            <div 
              className="live-kpi-box box-teal"
              onClick={() => stats?.paid && setSelectedStage(stats.paid)}
              title="Click to view Paid Bills count"
            >
              <div className="kpi-icon-container icon-bg-teal">
                <FileCheck2 size={26} />
              </div>
              <div className="kpi-content-wrap">
                <div className="kpi-header-label">PAID BILLS</div>
                <div className="kpi-stat-number text-teal">{paidBillsCount}</div>
                <div className="kpi-sub-text text-teal-sub">Settled Bills (தீர்க்கப்பட்டவை)</div>
              </div>
            </div>
          </div>
          {/* If a stage is selected for detailed inspection, show table view */}
          {selectedStage ? (
            <div className="stage-detail-container">
              <div className="stage-detail-header" style={{ borderLeft: `6px solid ${selectedStage.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => setSelectedStage(null)}
                    className="stage-back-btn"
                    title="Back to all stages"
                  >
                    <ArrowLeft size={16} /> Back to All Buttons
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.4rem' }}>{selectedStage.icon}</span>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: '800' }}>
                      {selectedStage.name}
                    </h3>
                  </div>
                  <span className="stage-badge-count" style={{ backgroundColor: selectedStage.color, color: 'white' }}>
                    {selectedStage.count} Available Bills
                  </span>
                  <span className="stage-badge-amt" style={{ backgroundColor: selectedStage.bg, color: selectedStage.color, border: `1.5px solid ${selectedStage.border}` }}>
                    Total: {formatCurrency(selectedStage.amount)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="stage-search-box">
                    <Search size={16} color="#64748b" />
                    <input 
                      type="text"
                      placeholder="Search Bill No, Company, Invoice..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <button 
                    onClick={handleExportStageCsv}
                    className="stage-export-btn"
                    disabled={filteredBills.length === 0}
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              {/* Detail Table */}
              <div className="stage-table-wrapper">
                <table className="stage-live-table">
                  <thead>
                    <tr>
                      <th style={{ width: '45px', textAlign: 'center' }}>S.No</th>
                      <th style={{ whiteSpace: 'nowrap' }}>Batch No (தொகுதி எண்)</th>
                      <th>Bill Register No</th>
                      <th>Received Date</th>
                      <th>Company Name</th>
                      <th>Invoice No & Date</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                      <th>Supply Details / Target</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'center', width: '90px' }}>Action (நீக்கு)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBills.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                          <AlertCircle size={24} style={{ display: 'inline', marginBottom: '0.5rem', color: '#94a3b8' }} /><br />
                          {searchQuery ? 'No matching bills found for the search query.' : 'No bills currently in this stage.'}
                        </td>
                      </tr>
                    ) : (
                      filteredBills.map((bill, index) => {
                        const billAmt = bill.amount !== undefined ? bill.amount : (bill.billNetAmount || bill.netAmount || 0);
                        const isDeletingThis = deletingId === (bill.id || bill.billRegisterNo);
                        return (
                          <tr key={bill.id || index} className="stage-table-row">
                            <td style={{ textAlign: 'center', fontWeight: '700', color: '#64748b' }}>{index + 1}</td>
                            <td style={{ fontWeight: '800', color: '#be185d' }}>{getBatchDisplay(bill)}</td>
                            <td style={{ fontWeight: '800', color: '#1e3a8a' }}>
                              {bill.billRegisterNo || `ID-${bill.id}`}
                            </td>
                            <td>{bill.receivedDate || '-'}</td>
                            <td style={{ fontWeight: '600', color: '#1e293b' }}>
                              {bill.companyName || bill.companyNameAndAddress || '-'}
                            </td>
                            <td>
                              <div style={{ fontWeight: '600' }}>{bill.invoiceNo || '-'}</div>
                              {bill.invoiceDate && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Date: {bill.invoiceDate}</div>}
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: '800', color: '#059669' }}>
                              {formatCurrency(billAmt)}
                            </td>
                            <td style={{ fontSize: '0.85rem' }}>
                              {bill.supplyTo || bill.billForwardTo || bill.targetOfficer || bill.supplyOrderNo || '-'}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span className="stage-status-pill" style={{ backgroundColor: selectedStage.bg, color: selectedStage.color, border: `1.5px solid ${selectedStage.border}`, padding: '0.3rem 0.75rem', fontSize: '0.78rem', fontWeight: '800', borderRadius: '9999px' }}>
                                {formatHumanStatus(bill.status, bill.pendingPaid, bill)}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <button
                                onClick={() => handleDeleteStageBill(bill)}
                                disabled={isDeletingThis}
                                style={{
                                  backgroundColor: '#fee2e2',
                                  color: '#dc2626',
                                  border: '1px solid #fca5a5',
                                  padding: '0.35rem 0.6rem',
                                  borderRadius: '0.375rem',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  fontSize: '0.75rem',
                                  fontWeight: '700'
                                }}
                                title="Delete this bill (நீக்கு)"
                              >
                                🗑️ {isDeletingThis ? '...' : 'Delete'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <>
              {/* Row 1: Entry & Stock Officers (Billing Entry, SO-1, SO-2, SO-3, SO-4, SO-5, RC) - 7 Columns */}
              <div className="live-section-container">
                <div className="live-section-title-bar">
                  <span className="section-title-badge bg-badge-blue">
                    1. BILLING ENTRY, STOCK OFFICERS & RECORD CLERK (பில்லிங் நுழைவு, ஸ்டாக் அலுவலர்கள் & ஆர்.சி)
                  </span>
                  <span className="section-hint-text">👆 கிளிக் செய்து பில்களை பார்வையிடவும் (Click any button to view stage bills)</span>
                </div>

                <div className="stage-cards-grid-7">
                  {/* Billing Entry */}
                  {stats?.billingEntry && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.billingEntry.bg, borderColor: stats.billingEntry.border }}
                      onClick={() => setSelectedStage(stats.billingEntry)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.billingEntry.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.billingEntry.color }}>Billing Entry</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.billingEntry.color }}>{stats.billingEntry.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.billingEntry.amount)}</div>
                    </div>
                  )}

                  {/* SO-1 */}
                  {stats?.so1 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so1.bg, borderColor: stats.so1.border }}
                      onClick={() => setSelectedStage(stats.so1)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so1.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so1.color }}>SO-1</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so1.color }}>{stats.so1.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so1.amount)}</div>
                    </div>
                  )}

                  {/* SO-2 */}
                  {stats?.so2 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so2.bg, borderColor: stats.so2.border }}
                      onClick={() => setSelectedStage(stats.so2)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so2.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so2.color }}>SO-2</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so2.color }}>{stats.so2.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so2.amount)}</div>
                    </div>
                  )}

                  {/* SO-3 */}
                  {stats?.so3 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so3.bg, borderColor: stats.so3.border }}
                      onClick={() => setSelectedStage(stats.so3)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so3.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so3.color }}>SO-3</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so3.color }}>{stats.so3.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so3.amount)}</div>
                    </div>
                  )}

                  {/* SO-4 */}
                  {stats?.so4 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so4.bg, borderColor: stats.so4.border }}
                      onClick={() => setSelectedStage(stats.so4)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so4.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so4.color }}>SO-4</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so4.color }}>{stats.so4.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so4.amount)}</div>
                    </div>
                  )}

                  {/* SO-5 */}
                  {stats?.so5 && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.so5.bg, borderColor: stats.so5.border }}
                      onClick={() => setSelectedStage(stats.so5)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.so5.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.so5.color }}>SO-5</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.so5.color }}>{stats.so5.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.so5.amount)}</div>
                    </div>
                  )}

                  {/* RC */}
                  {stats?.rc && (
                    <div 
                      className="stage-card" 
                      style={{ backgroundColor: stats.rc.bg, borderColor: stats.rc.border }}
                      onClick={() => setSelectedStage(stats.rc)}
                    >
                      <div className="stage-card-top">
                        <span className="stage-card-icon">{stats.rc.icon}</span>
                        <span className="stage-card-title" style={{ color: stats.rc.color }}>RC</span>
                      </div>
                      <div className="stage-card-sub">AVAILABLE BILLS</div>
                      <div className="stage-card-count" style={{ color: stats.rc.color }}>{stats.rc.count}</div>
                      <div className="stage-card-amt">{formatCurrency(stats.rc.amount)}</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Section Officers & Higher Authorities (B1, B2, CMCHIS, OS / Superintendent) - 4 Wide Columns */}
              <div className="live-section-container">
                <div className="live-section-title-bar">
                  <span className="section-title-badge bg-badge-indigo">
                    2. SECTION ASSISTANTS & SUPERINTENDENT (பிரிவு உதவியாளர்கள் & கண்காணிப்பாளர்)
                  </span>
                  <span className="section-hint-text">நேரலை நிலுவை மற்றும் தொகை (Live Available Bills & Amount)</span>
                </div>

                <div className="stage-cards-grid-6">
                  {/* B1 / Assistant 1 */}
                  {stats?.b1 && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.b1.bg, borderColor: stats.b1.border }}
                      onClick={() => setSelectedStage(stats.b1)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.b1.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.b1.color }}>B1</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.b1.color }}>{stats.b1.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.b1.color }}>{formatCurrency(stats.b1.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* B2 / Assistant 2 */}
                  {stats?.b2 && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.b2.bg, borderColor: stats.b2.border }}
                      onClick={() => setSelectedStage(stats.b2)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.b2.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.b2.color }}>B2</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.b2.color }}>{stats.b2.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.b2.color }}>{formatCurrency(stats.b2.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* B3 / Assistant 3 */}
                  {stats?.b3 && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.b3.bg, borderColor: stats.b3.border }}
                      onClick={() => setSelectedStage(stats.b3)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.b3.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.b3.color }}>B3</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.b3.color }}>{stats.b3.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.b3.color }}>{formatCurrency(stats.b3.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* CMCHIS / A4 */}
                  {stats?.cmchis && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.cmchis.bg, borderColor: stats.cmchis.border }}
                      onClick={() => setSelectedStage(stats.cmchis)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.cmchis.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.cmchis.color }}>CMCHIS</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.cmchis.color }}>{stats.cmchis.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.cmchis.color }}>{formatCurrency(stats.cmchis.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* OS / Superintendent */}
                  {stats?.os && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.os.bg, borderColor: stats.os.border }}
                      onClick={() => setSelectedStage(stats.os)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.os.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.os.color }}>OS / Superintendent</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.os.color }}>{stats.os.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.os.color }}>{formatCurrency(stats.os.amount)}</div>
                      </div>
                    </div>
                  )}

                  {/* JAO / Accounts Officer */}
                  {stats?.jao && (
                    <div 
                      className="section-wide-card" 
                      style={{ backgroundColor: stats.jao.bg, borderColor: stats.jao.border }}
                      onClick={() => setSelectedStage(stats.jao)}
                    >
                      <div className="section-card-header">
                        <span className="section-icon">{stats.jao.icon}</span>
                        <div>
                          <div className="section-title" style={{ color: stats.jao.color }}>JAO</div>
                          <div className="section-sub">AVAILABLE BILLS</div>
                        </div>
                      </div>
                      <div className="section-card-count" style={{ color: stats.jao.color }}>{stats.jao.count}</div>
                      <div className="section-card-amount-block">
                        <div className="amount-label">AMOUNT</div>
                        <div className="amount-val" style={{ color: stats.jao.color }}>{formatCurrency(stats.jao.amount)}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* TV News Marquee Live Ticker */}
              <div className="live-ticker-section">
                <div className="ticker-header-bar">
                  <span className="ticker-badge">LIVE FLOWING TICKER (நேரலை நகர்வு அறிக்கை)</span>
                  <span className="ticker-sub">சுட்டியை வைத்தால் நிற்கும் (Hover to pause ticker ⏸️)</span>
                </div>

                <div className="live-ticker-container" title="Pause ticker by hovering mouse">
                  <div className="live-ticker-track">
                    {tickerItems.map((stage, idx) => (
                      <React.Fragment key={`${stage.code}-${idx}`}>
                        <div 
                          className="live-ticker-node"
                          onClick={() => setSelectedStage(stage)}
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="ticker-node-icon" style={{ backgroundColor: stage.bg, borderColor: stage.border }}>
                            {stage.icon}
                          </div>
                          <div className="ticker-node-name">{stage.name}</div>
                          <div className="ticker-node-count" style={{ color: stage.color }}>
                            {stage.count} <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 'normal' }}>Bills</span>
                          </div>
                          <div className="ticker-node-amt">
                            {formatCurrency(stage.amount)}
                          </div>
                        </div>
                        <div className="ticker-divider">
                          <ArrowRight size={15} color="#f97316" />
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
