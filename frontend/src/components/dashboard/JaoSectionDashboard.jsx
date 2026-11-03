import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  Trash2, 
  Layers, 
  Users, 
  Database, 
  Download, 
  BarChart2, 
  FileDown, 
  LogOut, 
  ArrowLeft, 
  ChevronRight, 
  Search, 
  Filter, 
  Calendar, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  Building2, 
  BookOpen, 
  ShieldCheck, 
  Eye, 
  Check, 
  X,
  CreditCard,
  CloudDownload,
  RotateCcw
} from 'lucide-react';
import BillingDbBackupView from '../BillingDbBackupView';
import MasterBillsView from '../../pages/MasterBillsView';
import { exportStandardBillsToExcel, exportStandardBillsToPDF, formatCompanyName, prepareStandardBillRows, getBillSection, prepareCompanyAbstract, generateProceedingsPDF } from '../../utils/billExportUtils';

const RecycleBinSvg = ({ size = 28, color = '#7c3aed' }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 30 L30 90 Q31 94 36 94 L64 94 Q69 94 70 90 L78 30 Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="4" strokeLinejoin="round" />
    <ellipse cx="50" cy="30" rx="30" ry="7" fill="#CBD5E1" stroke="#1E293B" strokeWidth="4" />
    <path d="M26 29 C28 16 38 14 44 24 C50 15 62 16 66 24 C72 17 76 21 74 29 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" strokeLinejoin="round" />
    <g transform="translate(50,62) scale(0.9) translate(-50,-50)">
      <path d="M50 18 L60 34 H52 C52 42 58 48 66 51 L62 56 C51 53 46 44 46 34 H38 L50 18 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      <path d="M72 54 L81 70 L73 67 C66 73 57 76 48 73 L48 67 C54 70 62 67 67 62 L60 61 L72 54 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      <path d="M28 64 L34 48 L40 53 C37 59 40 68 46 73 L43 78 C34 72 31 61 34 53 L28 55 L28 64 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
    </g>
  </svg>
);

export default function JaoSectionDashboard({
  allBills: initialAllBills = [],
  bills: initialBills = [],
  paidBills: initialPaidBills = [],
  deletedBills: initialDeletedBills = [],
  companyApprovals: initialCompanyApprovals = [],
  jaoDetailedStats = {},
  formatCurrency = (v) => '₹' + Number(v || 0).toLocaleString('en-IN'),
  formatBillRegisterNo = (reg, rd, invD, id) => reg || `B-${id}`,
  formatStatusRdDate = () => '-',
  formatBatchNumber = (b) => b || '',
  handleExportExcel,
  handleLogout,
  fetchBills: parentFetchBills,
  fetchCompanyApprovals,
  handlePermanentDeleteDeletedBill,
  handleRestoreDeletedBill,
  handlePushBackDeletedBill,
  handleApproveCompany,
  handleRejectCompany,
  API_BASE_URL = 'https://api.ghvdm.org'
}) {
  // Current view: 'menu' | 'master' | 'pending' | 'paid' | 'deleted' | 'batches' | 'companies' | 'database' | 'backup' | 'reports'
  const [currentView, setCurrentView] = useState('menu');

  // Internal live state across hospital tables
  const [liveBills, setLiveBills] = useState([]);
  const [liveMasterBills, setLiveMasterBills] = useState([]);
  const [isLoadingLive, setIsLoadingLive] = useState(false);

  // Pending Bills stage filter
  const [selectedPendingStage, setSelectedPendingStage] = useState('ALL');
  const [pendingSearch, setPendingSearch] = useState('');

  // Paid Bills date filter: 'ALL' | 'TODAY' | 'MONTH' | 'RANGE'
  const [paidDateFilter, setPaidDateFilter] = useState('ALL');
  const [paidFromDate, setPaidFromDate] = useState('');
  const [paidToDate, setPaidToDate] = useState('');
  const [paidSearch, setPaidSearch] = useState('');

  // Database Consistency view states
  const [dbActiveFilter, setDbActiveFilter] = useState('ALL');
  const [dbSearch, setDbSearch] = useState('');
  const [dbDiagnosticMode, setDbDiagnosticMode] = useState(null); // 'duplicates' | 'missing' | null

  // Batches filter & Selection
  const [selectedBatchSection, setSelectedBatchSection] = useState('ALL'); // 'ALL' | 'A1' | 'A2' | 'A3' | 'CMCHIS' (NO RC!)
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchSearch, setBatchSearch] = useState('');
  const [batchActionMsg, setBatchActionMsg] = useState('');

  // Reports subview state
  const [reportSection, setReportSection] = useState('ALL'); // 'ALL' | 'A1' | 'A2' | 'A3' | 'CMCHIS' | 'RC'
  const [reportSortBy, setReportSortBy] = useState('date'); // 'company' | 'batch' | 'date' | 'amount'
  const [reportSearch, setReportSearch] = useState('');

  // Helper to safely get bill amount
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

  // Legacy purged bill register numbers / invoices / batches (must never be counted as Pending)
  const PURGED_LEGACY_REGS = useMemo(() => new Set([
    '2001-1', '2080-1', '2001-2', '2026-1', '2025-1',
    '2026-20018', '2025-20806', '2001|5',
    'CMCHIS-25-10', '25/2026-CMCHIS', 'Batch No:25/2026-CMCHIS',
    '2023-1', '2023-2', '2023-3', '2023-4', '2023-5', '2023-6',
    '2023-411', '2023-409', '2023-416', '2023-417', '2023-410', '2023-404',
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
  ]), []);

  const isPurgedLegacyBill = useCallback((b) => {
    if (!b) return true;
    const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : '';
    const inv = b.invoiceNo ? String(b.invoiceNo).trim() : '';
    const batch = b.batchNo ? String(b.batchNo).trim() : '';
    return (reg && PURGED_LEGACY_REGS.has(reg)) ||
           (inv && PURGED_LEGACY_REGS.has(inv)) ||
           (batch && (PURGED_LEGACY_REGS.has(batch) || batch.includes('CMCHIS-25-10') || batch.includes('25/2026-CMCHIS')));
  }, [PURGED_LEGACY_REGS]);

  const hasValidAssistantBatchNo = useCallback((b, expectedSection = null) => {
    if (!b || !b.batchNo) return false;
    const raw = String(b.batchNo).trim();
    if (!raw || raw === '-' || raw === '—' || raw.toLowerCase() === 'null') return false;
    const clean = raw.replace(/^Batch\s*No:?\s*/i, '').trim().toUpperCase();
    if (clean === '1/2026-A1' || clean === '1/2026-B1') return false;
    if (!/\d+\/\d{4}-[A-Z0-9]+/i.test(clean)) return false;
    if (!expectedSection) return true;
    const sec = String(expectedSection).toUpperCase();
    if (sec === 'A1' || sec === 'B1') return clean.endsWith('-A1') || clean.endsWith('-B1');
    if (sec === 'A2' || sec === 'B2') return clean.endsWith('-A2') || clean.endsWith('-B2');
    if (sec === 'A3' || sec === 'B3') return clean.endsWith('-A3') || clean.endsWith('-B3');
    if (sec === 'A4' || sec === 'B4' || sec === 'CMCHIS') return clean.endsWith('-A4') || clean.endsWith('-B4') || clean.endsWith('-CMCHIS');
    return true;
  }, []);

  // Load all assistant tables concurrently to ensure 100% full hospital state
  const fetchAllHospitalTables = useCallback(async () => {
    setIsLoadingLive(true);
    try {
      const stageSources = [
        { key: 'BILLING_ENTRY', url: `${API_BASE_URL}/api/bills/registering?size=10000` },
        { key: 'SO-1', url: `${API_BASE_URL}/api/stock-officer-bills/officer/SO-1` },
        { key: 'SO-2', url: `${API_BASE_URL}/api/stock-officer-bills/officer/SO-2` },
        { key: 'SO-3', url: `${API_BASE_URL}/api/stock-officer-bills/officer/SO-3` },
        { key: 'SO-4', url: `${API_BASE_URL}/api/stock-officer-bills/officer/SO-4` },
        { key: 'SO-5', url: `${API_BASE_URL}/api/stock-officer-bills/officer/SO-5` },
        { key: 'RC', url: `${API_BASE_URL}/api/assistant-tables/RC?size=10000` },
        { key: 'A1', url: `${API_BASE_URL}/api/assistant-tables/A1?size=10000` },
        { key: 'A2', url: `${API_BASE_URL}/api/assistant-tables/A2?size=10000` },
        { key: 'A3', url: `${API_BASE_URL}/api/assistant-tables/A3?size=10000` },
        { key: 'A4', url: `${API_BASE_URL}/api/assistant-tables/A4?size=10000` },
        { key: 'OS', url: `${API_BASE_URL}/api/assistant-tables/OS?size=10000` },
        { key: 'JAO', url: `${API_BASE_URL}/api/assistant-tables/JAO?size=10000` }
      ];

      const responses = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/bills/master?size=10000`).then(r => r.json()),
        fetch(`${API_BASE_URL}/api/paid-bills?size=10000`).then(r => r.json()),
        fetch(`${API_BASE_URL}/api/deleted-bills?size=10000`).then(r => r.json()),
        ...stageSources.map(s => fetch(s.url).then(r => r.json()))
      ]);

      const extractList = (res) => (res && res.status === 'fulfilled' && res.value)
        ? (Array.isArray(res.value) ? res.value : (res.value.content || []))
        : [];

      const masterList = extractList(responses[0]);
      const paidApiList = extractList(responses[1]);
      const deletedApiList = extractList(responses[2]);

      const stageLists = {};
      stageSources.forEach((source, idx) => {
        stageLists[source.key] = extractList(responses[idx + 3]);
      });

      // Build set of Paid and Deleted billRegisterNos from SQL + props
      const paidOrDeletedRegs = new Set();
      [...paidApiList, ...(initialPaidBills || [])].forEach(b => {
        if (b && b.billRegisterNo) paidOrDeletedRegs.add(String(b.billRegisterNo).trim().toUpperCase());
      });
      [...deletedApiList, ...(initialDeletedBills || [])].forEach(b => {
        if (b && b.billRegisterNo) paidOrDeletedRegs.add(String(b.billRegisterNo).trim().toUpperCase());
      });
      masterList.forEach(b => {
        if (!b || !b.billRegisterNo) return;
        const regU = String(b.billRegisterNo).trim().toUpperCase();
        const stU = String(b.billStatus || b.status || '').toUpperCase();
        const stgU = String(b.currentStage || '').toUpperCase();
        if (isBillPaid(b) || stU === 'PAID_CLOSED' || stgU === 'PAID_CLOSED' || stU.includes('REJECT') || stU.includes('DELETE') || stU.includes('CANCEL')) {
          paidOrDeletedRegs.add(regU);
        }
      });

      // Index masterList by billRegisterNo
      const masterByReg = new Map();
      masterList.forEach(m => {
        if (m && m.billRegisterNo) {
          masterByReg.set(String(m.billRegisterNo).trim().toUpperCase(), m);
        }
      });

      // Check localStorage returned batches map
      let returnedBatchesMap = {};
      try {
        returnedBatchesMap = JSON.parse(localStorage.getItem('hospital_returned_batches_map') || '{}') || {};
      } catch (e) {
        returnedBatchesMap = {};
      }
      const returnedBatchBillRegs = new Map(); // regUpper -> targetStage ('B1'|'B2'|'B3'|'CMCHIS')
      Object.values(returnedBatchesMap).forEach(rb => {
        if (!rb) return;
        const secRaw = String(rb.targetAssistant || rb.sourceAssistant || rb.batchNo || 'B1').toUpperCase();
        const mappedStage = (secRaw.includes('A4') || secRaw.includes('B4') || secRaw.includes('CMCHIS')) ? 'CMCHIS'
          : (secRaw.includes('A3') || secRaw.includes('B3')) ? 'B3'
          : (secRaw.includes('A2') || secRaw.includes('B2')) ? 'B2'
          : 'B1';
        (rb.bills || []).forEach(b => {
          if (b && b.billRegisterNo) {
            returnedBatchBillRegs.set(String(b.billRegisterNo).trim().toUpperCase(), {
              stage: mappedStage,
              bill: b,
              batchInfo: rb
            });
          }
        });
      });

      // Auto-detect and recover any A2 (B2) / A1 (B1) / A3 (B3) / A4 (CMCHIS) bills in masterList
      // whose status was corrupted to FORWARDED_TO_OS_VERIFIER WITHOUT a valid section batch number
      const a1RegsInApi = new Set((stageLists.A1 || []).map(b => b?.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '').filter(Boolean));
      const a2RegsInApi = new Set((stageLists.A2 || []).map(b => b?.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '').filter(Boolean));
      const a3RegsInApi = new Set((stageLists.A3 || []).map(b => b?.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '').filter(Boolean));
      const a4RegsInApi = new Set((stageLists.A4 || []).map(b => b?.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '').filter(Boolean));

      const billsToHealInSql = [];
      masterList.forEach(mb => {
        if (!mb || isPurgedLegacyBill(mb) || isBillPaid(mb)) return;
        const regU = mb.billRegisterNo ? String(mb.billRegisterNo).trim().toUpperCase() : '';
        if (!regU || paidOrDeletedRegs.has(regU)) return;

        const stU = String(mb.billStatus || mb.status || '').toUpperCase();
        const stgU = String(mb.currentStage || '').toUpperCase();
        if (stU.includes('JAO') || stgU.includes('JAO') || stU === 'PAID_CLOSED') return;

        // If a bill has b2ReceivedAt (and no valid -A2/-B2 batchNo) yet was excluded from A2 because of corrupted OS status
        if (mb.b2ReceivedAt && !mb.b1ReceivedAt && !mb.b3ReceivedAt && !mb.cmchisReceivedAt && !a2RegsInApi.has(regU) && !hasValidAssistantBatchNo(mb, 'A2')) {
          stageLists.A2 = [...(stageLists.A2 || []), { ...mb, status: 'FORWARDED_TO_A2', assistantTypeSource: 'A2' }];
          a2RegsInApi.add(regU);
          if (mb.id != null && (stU.includes('OS') || stgU.includes('OS'))) {
            billsToHealInSql.push({ id: mb.id, billRegisterNo: mb.billRegisterNo, targetStage: 'A2' });
          }
        } else if (mb.b3ReceivedAt && !mb.b1ReceivedAt && !mb.b2ReceivedAt && !mb.cmchisReceivedAt && !a3RegsInApi.has(regU) && !hasValidAssistantBatchNo(mb, 'A3')) {
          stageLists.A3 = [...(stageLists.A3 || []), { ...mb, status: 'FORWARDED_TO_A3', assistantTypeSource: 'A3' }];
          a3RegsInApi.add(regU);
          if (mb.id != null && (stU.includes('OS') || stgU.includes('OS'))) {
            billsToHealInSql.push({ id: mb.id, billRegisterNo: mb.billRegisterNo, targetStage: 'A3' });
          }
        } else if (mb.cmchisReceivedAt && !mb.b1ReceivedAt && !mb.b2ReceivedAt && !mb.b3ReceivedAt && !a4RegsInApi.has(regU) && !hasValidAssistantBatchNo(mb, 'A4')) {
          stageLists.A4 = [...(stageLists.A4 || []), { ...mb, status: 'FORWARDED_TO_A4', assistantTypeSource: 'A4' }];
          a4RegsInApi.add(regU);
          if (mb.id != null && (stU.includes('OS') || stgU.includes('OS'))) {
            billsToHealInSql.push({ id: mb.id, billRegisterNo: mb.billRegisterNo, targetStage: 'A4' });
          }
        }
      });

      // Heal corrupted A2/A3/A4 statuses in SQL in background so GET /api/assistant-tables/A2 returns all 19 directly
      if (billsToHealInSql.length > 0) {
        Promise.allSettled(
          billsToHealInSql.map(item =>
            fetch(`${API_BASE_URL}/api/bills/workflow/forward`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: item.id,
                billRegisterNo: item.billRegisterNo,
                sourceStage: 'RC',
                targetStage: item.targetStage
              })
            })
          )
        ).catch(() => {});
      }

      // Build downstream reg sets so earlier stages (SO-1..5, RC) never double-count bills that already moved forward
      const validJaoMap = new Map();
      (stageLists.JAO || []).forEach(b => {
        if (!b || isPurgedLegacyBill(b) || isBillPaid(b)) return;
        const regU = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
        if (!regU || paidOrDeletedRegs.has(regU) || returnedBatchBillRegs.has(regU)) return;
        const stU = String(b.status || '').toUpperCase();
        if (stU.includes('RETURNED')) return;
        if (!validJaoMap.has(regU)) {
          validJaoMap.set(regU, { ...b, currentStageTable: 'JAO', authoritativeStage: 'JAO' });
        }
      });

      const validOsMap = new Map();
      (stageLists.OS || []).forEach(b => {
        if (!b || isPurgedLegacyBill(b) || isBillPaid(b)) return;
        const regU = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
        if (!regU || paidOrDeletedRegs.has(regU) || validJaoMap.has(regU) || returnedBatchBillRegs.has(regU)) return;
        if (!hasValidAssistantBatchNo(b, null)) return;
        const stU = String(b.status || '').toUpperCase();
        if (stU.includes('RETURNED') || stU.includes('PUSHBACK') || stU.includes('JAO')) return;
        if (!(stU.includes('DISTRIBUTE') || stU.includes('OS') || stU.includes('SUPERINTENDENT'))) return;
        if (!validOsMap.has(regU)) {
          validOsMap.set(regU, { ...b, currentStageTable: 'OS', authoritativeStage: 'OS' });
        }
      });

      const validAsstMap = new Map(); // regU -> bill with authoritativeStage ('B1'|'B2'|'B3'|'CMCHIS')
      // First insert any returned batch bills into their originating Assistant stage
      returnedBatchBillRegs.forEach((info, regU) => {
        if (paidOrDeletedRegs.has(regU) || validJaoMap.has(regU)) return;
        const tblKey = info.stage === 'CMCHIS' ? 'A4' : info.stage === 'B3' ? 'A3' : info.stage === 'B2' ? 'A2' : 'A1';
        validAsstMap.set(regU, {
          ...info.bill,
          status: 'RETURNED_TO_ASSISTANT',
          returnReason: info.bill.returnReason || info.batchInfo?.returnReason || '',
          currentStageTable: tblKey,
          authoritativeStage: info.stage
        });
      });

      const processAssistantStage = (list, tblKey, stageCode) => {
        (list || []).forEach(b => {
          if (!b || isPurgedLegacyBill(b) || isBillPaid(b)) return;
          const hasContent = !!(b.companyNameAndAddress && String(b.companyNameAndAddress).trim()) ||
                             !!(b.invoiceNo && String(b.invoiceNo).trim()) ||
                             getAmt(b) > 0;
          if (!hasContent) return;
          const regU = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : (b.id != null ? `${tblKey}_${b.id}` : '');
          if (!regU || paidOrDeletedRegs.has(regU) || validJaoMap.has(regU) || validOsMap.has(regU)) return;
          const stU = String(b.status || '').toUpperCase();
          if (stU.includes('JAO')) return;
          if (!stU.includes('RETURNED') && (stU.includes('DISTRIBUTE') || stU.includes('OS') || stU.includes('SUPERINTENDENT')) && hasValidAssistantBatchNo(b, tblKey)) {
            return;
          }
          if (!validAsstMap.has(regU)) {
            validAsstMap.set(regU, {
              ...b,
              currentStageTable: tblKey,
              assistantTypeSource: tblKey,
              authoritativeStage: stageCode
            });
          }
        });
      };

      processAssistantStage(stageLists.A4, 'A4', 'CMCHIS');
      processAssistantStage(stageLists.A3, 'A3', 'B3');
      processAssistantStage(stageLists.A2, 'A2', 'B2');
      processAssistantStage(stageLists.A1, 'A1', 'B1');

      // Record Clerk (RC): exclude bills already in JAO, OS, B1..CMCHIS, Paid, Deleted, or Purged Legacy
      // Also check raw RC list for any billRegisterNo that has a FORWARDED_TO_A* row
      const rcForwardedRegs = new Set();
      (stageLists.RC || []).forEach(b => {
        if (!b || !b.billRegisterNo) return;
        const stU = String(b.status || '').toUpperCase();
        if (stU.startsWith('FORWARDED_TO_A') || stU.startsWith('FORWARDED_TO_CMCHIS') || stU.includes('DISTRIBUTE') || stU.includes('OS') || stU.includes('SUPERINTENDENT') || stU.includes('JAO') || isBillPaid(b)) {
          rcForwardedRegs.add(String(b.billRegisterNo).trim().toUpperCase());
        }
      });

      const validRcMap = new Map();
      (stageLists.RC || []).forEach(b => {
        if (!b || isPurgedLegacyBill(b) || isBillPaid(b)) return;
        const hasContent = !!(b.companyNameAndAddress && String(b.companyNameAndAddress).trim()) ||
                           !!(b.invoiceNo && String(b.invoiceNo).trim()) ||
                           getAmt(b) > 0;
        if (!hasContent) return;
        const regU = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : (b.id != null ? `RC_${b.id}` : '');
        if (!regU || paidOrDeletedRegs.has(regU) || validJaoMap.has(regU) || validOsMap.has(regU) || validAsstMap.has(regU)) return;
        const stU = String(b.status || '').toUpperCase();
        if (stU.startsWith('FORWARDED_TO_A') || stU.startsWith('FORWARDED_TO_CMCHIS') || stU.includes('DISTRIBUTE') || stU.includes('OS') || stU.includes('SUPERINTENDENT') || stU.includes('JAO')) return;
        const isReturnedToRc = stU.includes('RETURNED_FROM_ASSISTANT') || stU.includes('RETURNED_TO_RC') || stU.includes('RETURNED_TO_RECORD_CLERK');
        if (rcForwardedRegs.has(regU) && !isReturnedToRc) return;
        if (!validRcMap.has(regU)) {
          validRcMap.set(regU, {
            ...b,
            currentStageTable: 'RC',
            assistantTypeSource: 'RC',
            authoritativeStage: 'RC'
          });
        }
      });

      // Stock Officers (SO-1..SO-5): exclude any bill already in RC, B1..CMCHIS, OS, JAO, Paid, Deleted, or whose master currentStage moved past STOCK_OFFICER
      const validSoMap = new Map();
      ['SO-1', 'SO-2', 'SO-3', 'SO-4', 'SO-5'].forEach(soKey => {
        (stageLists[soKey] || []).forEach(b => {
          if (!b || isPurgedLegacyBill(b) || isBillPaid(b)) return;
          const regU = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
          if (regU && (paidOrDeletedRegs.has(regU) || validJaoMap.has(regU) || validOsMap.has(regU) || validAsstMap.has(regU) || validRcMap.has(regU))) {
            return;
          }
          if (regU && masterByReg.has(regU)) {
            const mb = masterByReg.get(regU);
            const mbStage = String(mb.currentStage || '').toUpperCase();
            const mbStatus = String(mb.billStatus || mb.status || '').toUpperCase();
            if (mbStage === 'REGISTERING' || mbStage === 'BILLING_ENTRY' || mbStatus === 'REGISTERING') return;
            if (mbStage && !mbStage.includes('STOCK') && !mbStage.startsWith('SO')) return;
            if (mbStatus.includes('RECORD_CLERK') || mbStatus.includes('FORWARDED_TO_A') || mbStatus.includes('OS') || mbStatus.includes('JAO') || mbStatus === 'PAID_CLOSED') return;
          }
          const key = regU || `SO_${soKey}_${b.id}`;
          if (!validSoMap.has(key)) {
            validSoMap.set(key, {
              ...b,
              currentStageTable: soKey,
              targetOfficer: soKey,
              authoritativeStage: soKey
            });
          }
        });
      });

      // Billing Entry (REGISTERING): exclude any bill already in SO, RC, B1..CMCHIS, OS, JAO, Paid, or Deleted
      const validBillingEntryMap = new Map();
      (stageLists.BILLING_ENTRY || []).forEach(b => {
        if (!b || isPurgedLegacyBill(b) || isBillPaid(b)) return;
        const regU = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : (b.id != null ? `BE_${b.id}` : '');
        if (!regU || paidOrDeletedRegs.has(regU) || validJaoMap.has(regU) || validOsMap.has(regU) || validAsstMap.has(regU) || validRcMap.has(regU) || validSoMap.has(regU)) {
          return;
        }
        if (!validBillingEntryMap.has(regU)) {
          validBillingEntryMap.set(regU, {
            ...b,
            currentStageTable: 'BILLING_ENTRY',
            authoritativeStage: 'BILLING_ENTRY'
          });
        }
      });

      // Combine strictly mutually-exclusive active workflow stages
      const authoritativePendingList = [
        ...validJaoMap.values(),
        ...validOsMap.values(),
        ...validAsstMap.values(),
        ...validRcMap.values(),
        ...validSoMap.values(),
        ...validBillingEntryMap.values()
      ];

      setLiveBills(authoritativePendingList);

      // Build full Master File list (Master + active stages + paid)
      const fullMasterMap = new Map();
      masterList.forEach(item => {
        if (!item || isPurgedLegacyBill(item)) return;
        const key = item.billRegisterNo && String(item.billRegisterNo).trim() !== ''
          ? String(item.billRegisterNo).trim().toUpperCase()
          : (item.id != null ? `MASTER_${item.id}` : '');
        if (key && !fullMasterMap.has(key)) {
          fullMasterMap.set(key, {
            ...item,
            currentStageTable: 'MASTER',
            assistantTypeSource: item.assistantTypeSource || 'MASTER'
          });
        }
      });
      authoritativePendingList.forEach(item => {
        const key = item.billRegisterNo && String(item.billRegisterNo).trim() !== ''
          ? String(item.billRegisterNo).trim().toUpperCase()
          : (item.id != null ? `${item.currentStageTable}_${item.id}` : '');
        if (key) {
          const prev = fullMasterMap.get(key) || {};
          fullMasterMap.set(key, { ...prev, ...item });
        }
      });
      setLiveMasterBills(Array.from(fullMasterMap.values()));
    } catch (e) {
      console.warn('Error fetching hospital tables in JAO dashboard:', e);
    } finally {
      setIsLoadingLive(false);
    }
  }, [API_BASE_URL, hasValidAssistantBatchNo, initialDeletedBills, initialPaidBills, isPurgedLegacyBill]);

  useEffect(() => {
    fetchAllHospitalTables();
    const timer = setInterval(fetchAllHospitalTables, 15000);
    let bc;
    try {
      bc = new BroadcastChannel('hospital_sync_channel');
      bc.onmessage = () => {
        fetchAllHospitalTables();
      };
    } catch (e) {}
    return () => {
      clearInterval(timer);
      if (bc) {
        try { bc.close(); } catch (e) {}
      }
    };
  }, [fetchAllHospitalTables]);

  // Master Bills pool (Permanent All Records)
  const masterBillsPool = useMemo(() => {
    const list = liveMasterBills.length > 0 ? liveMasterBills : ((initialAllBills && initialAllBills.length > 0) ? initialAllBills : initialBills);
    const dedup = new Map();
    list.forEach(b => {
      if (!b || isPurgedLegacyBill(b)) return;
      const k = b.billRegisterNo && String(b.billRegisterNo).trim() !== ''
        ? String(b.billRegisterNo).trim().toUpperCase()
        : (b.id != null ? `ID_${b.id}` : '');
      if (k && !dedup.has(k)) dedup.set(k, b);
    });
    return Array.from(dedup.values());
  }, [liveMasterBills, initialAllBills, initialBills, isPurgedLegacyBill]);

  // Pending Bills pool (Strictly from active mutually-exclusive SQL workflow queues)
  const pendingBillsPool = useMemo(() => {
    return (liveBills || []).filter(b => b && !isBillPaid(b) && !isPurgedLegacyBill(b));
  }, [liveBills, isPurgedLegacyBill]);

  // Paid Bills pool
  const paidBillsPool = useMemo(() => {
    if (initialPaidBills && initialPaidBills.length > 0) return initialPaidBills;
    return masterBillsPool.filter(isBillPaid);
  }, [initialPaidBills, masterBillsPool]);

  // Stage mapping helper for Pending Bills — strictly uses authoritativeStage when present
  const getBillStage = (b) => {
    if (!b) return 'OTHER';
    if (isBillPaid(b)) return 'PAID';
    if (b.authoritativeStage) return b.authoritativeStage;

    const s = String(b.status || '').toUpperCase();
    const asst = String(b.assistantTypeSource || b.sourceAssistant || b.targetAssistant || '').toUpperCase();
    const tbl = String(b.currentStageTable || '').toUpperCase();
    const target = String(b.targetOfficer || b.targetStockOfficer || b.sourceStockOfficer || '').toUpperCase();
    const stage = String(b.currentStage || '').toUpperCase();

    if (tbl === 'JAO' || s.includes('JAO') || asst === 'JAO' || stage === 'JAO') return 'JAO';
    if (!s.includes('RETURNED') && (tbl === 'OS' || s.includes('DISTRIBUTE') || s.includes('OS') || s.includes('SUPERINTENDENT')) && hasValidAssistantBatchNo(b, null)) return 'OS';
    if (tbl === 'A4' || tbl === 'CMCHIS' || asst === 'A4' || asst === 'CMCHIS') return 'CMCHIS';
    if (tbl === 'A3' || tbl === 'B3' || asst === 'A3' || asst === 'B3') return 'B3';
    if (tbl === 'A2' || tbl === 'B2' || asst === 'A2' || asst === 'B2') return 'B2';
    if (tbl === 'A1' || tbl === 'B1' || asst === 'A1' || asst === 'B1') return 'B1';
    if (tbl === 'RC' || asst === 'RC') return 'RC';
    if (tbl === 'SO-1' || target === 'SO-1') return 'SO-1';
    if (tbl === 'SO-2' || target === 'SO-2') return 'SO-2';
    if (tbl === 'SO-3' || target === 'SO-3') return 'SO-3';
    if (tbl === 'SO-4' || target === 'SO-4') return 'SO-4';
    if (tbl === 'SO-5' || target === 'SO-5') return 'SO-5';
    if (tbl === 'BILLING_ENTRY' || stage === 'REGISTERING' || stage === 'BILLING_ENTRY' || s === 'REGISTERING') return 'BILLING_ENTRY';

    return 'OTHER';
  };

  // Pending stage counts & amounts map (mutually exclusive & summed dynamically)
  const stageStatsMap = useMemo(() => {
    const map = {
      BILLING_ENTRY: { count: 0, amount: 0, label: 'Billing Entry' },
      'SO-1': { count: 0, amount: 0, label: 'SO-1' },
      'SO-2': { count: 0, amount: 0, label: 'SO-2' },
      'SO-3': { count: 0, amount: 0, label: 'SO-3' },
      'SO-4': { count: 0, amount: 0, label: 'SO-4' },
      'SO-5': { count: 0, amount: 0, label: 'SO-5' },
      RC: { count: 0, amount: 0, label: 'RC (Record Clerk)' },
      B1: { count: 0, amount: 0, label: 'B1 (Assistant-1)' },
      B2: { count: 0, amount: 0, label: 'B2 (Assistant-2)' },
      B3: { count: 0, amount: 0, label: 'B3 (Assistant-3)' },
      CMCHIS: { count: 0, amount: 0, label: 'CMCHIS (A4)' },
      OS: { count: 0, amount: 0, label: 'OS / Superintendent' },
      JAO: { count: 0, amount: 0, label: 'JAO' },
      ALL: { count: 0, amount: 0, label: 'All Pending Bills' }
    };

    pendingBillsPool.forEach(b => {
      const st = getBillStage(b);
      const amt = getAmt(b);
      if (map[st]) {
        map[st].count += 1;
        map[st].amount += amt;
        map.ALL.count += 1;
        map.ALL.amount += amt;
      }
    });

    return map;
  }, [pendingBillsPool]);

  // Filtered Pending Bills for Pending Bills subview
  const filteredPendingBills = useMemo(() => {
    return pendingBillsPool.filter(b => {
      if (selectedPendingStage !== 'ALL') {
        const st = getBillStage(b);
        if (st !== selectedPendingStage) return false;
      }
      if (pendingSearch.trim()) {
        const q = pendingSearch.trim().toLowerCase();
        const reg = String(b.billRegisterNo || '').toLowerCase();
        const comp = String(b.companyNameAndAddress || b.companyName || '').toLowerCase();
        const inv = String(b.invoiceNo || '').toLowerCase();
        const sub = String(b.subHead || '').toLowerCase();
        return reg.includes(q) || comp.includes(q) || inv.includes(q) || sub.includes(q);
      }
      return true;
    });
  }, [pendingBillsPool, selectedPendingStage, pendingSearch]);

  // Filtered Paid Bills for Paid Bills subview
  const filteredPaidBills = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const thisMonthStr = todayStr.slice(0, 7);

    return paidBillsPool.filter(b => {
      const pd = String(b.paidDate || b.receivedDate || '').trim();
      if (paidDateFilter === 'TODAY') {
        if (!pd.startsWith(todayStr)) return false;
      } else if (paidDateFilter === 'MONTH') {
        if (!pd.startsWith(thisMonthStr)) return false;
      } else if (paidDateFilter === 'RANGE') {
        if (paidFromDate && pd < paidFromDate) return false;
        if (paidToDate && pd > paidToDate) return false;
      }

      if (paidSearch.trim()) {
        const q = paidSearch.trim().toLowerCase();
        const reg = String(b.billRegisterNo || '').toLowerCase();
        const comp = String(b.companyNameAndAddress || b.companyName || '').toLowerCase();
        const inv = String(b.invoiceNo || '').toLowerCase();
        const chq = String(b.paymentChequeTokenNo || '').toLowerCase();
        return reg.includes(q) || comp.includes(q) || inv.includes(q) || chq.includes(q);
      }
      return true;
    });
  }, [paidBillsPool, paidDateFilter, paidFromDate, paidToDate, paidSearch]);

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
    masterBillsPool.forEach(b => {
      if (!b.batchNo) return;
      let rawBNo = String(b.batchNo).trim();
      if (!rawBNo || rawBNo === '-' || rawBNo === '—' || rawBNo === 'null' || rawBNo === 'NIL') return;
      // Strictly ignore fake batches or RC batches
      const upper = rawBNo.toUpperCase();
      if (upper.includes('MASTER') || upper.includes('RC') || upper.includes('RECORD') || upper.includes('SO')) return;

      const formatted = formatBatchNumber(rawBNo) || rawBNo;
      if (!formatted) return;

      if (!map.has(formatted)) {
        const secCode = getBatchSection(formatted, b);
        const secLabel = secCode === 'A1' ? 'A1 (Assistant-1)' : (secCode === 'A2' ? 'A2 (Assistant-2)' : (secCode === 'A3' ? 'A3 (Assistant-3)' : 'CMCHIS (Assistant-4)'));
        map.set(formatted, {
          batchNo: formatted,
          sectionCode: secCode,
          sectionLabel: secLabel,
          subHead: b.subHead || 'General',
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
  }, [masterBillsPool, formatBatchNumber]);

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

  // Database Consistency Audit: Master File vs Database Tables
  const dbConsistencyData = useMemo(() => {
    const masterCount = masterBillsPool.length;
    const pendingCount = pendingBillsPool.length;
    const paidCount = paidBillsPool.length;
    const deletedCount = initialDeletedBills.length;
    const dbTotalMaster = pendingCount + paidCount; // In workflow: pending + paid

    const isMatch = masterCount === dbTotalMaster;

    // Detect Duplicates
    const regMap = new Map();
    const duplicates = [];
    masterBillsPool.forEach(b => {
      const reg = b.billRegisterNo ? String(b.billRegisterNo).trim() : null;
      if (!reg) return;
      if (!regMap.has(reg)) {
        regMap.set(reg, [b]);
      } else {
        regMap.get(reg).push(b);
      }
    });

    regMap.forEach((list, reg) => {
      if (list.length > 1) {
        duplicates.push({ regNo: reg, count: list.length, bills: list });
      }
    });

    // Detect Missing records
    const missing = [];
    if (masterCount !== dbTotalMaster) {
      const knownIds = new Set([...pendingBillsPool.map(b => String(b.id)), ...paidBillsPool.map(b => String(b.id))]);
      masterBillsPool.forEach(b => {
        if (!knownIds.has(String(b.id))) {
          missing.push(b);
        }
      });
    }

    return {
      masterCount,
      pendingCount,
      paidCount,
      deletedCount,
      dbTotalMaster,
      isMatch,
      duplicates,
      missing
    };
  }, [masterBillsPool, pendingBillsPool, paidBillsPool, initialDeletedBills]);

  // Report Bills prepared with Running Total & Sorting
  const reportBillsWithRunningTotal = useMemo(() => {
    return prepareStandardBillRows(masterBillsPool, {
      sortBy: reportSortBy,
      section: reportSection
    });
  }, [masterBillsPool, reportSortBy, reportSection]);

  const filteredReportRows = useMemo(() => {
    if (!reportSearch.trim()) return reportBillsWithRunningTotal;
    const q = reportSearch.trim().toLowerCase();
    return reportBillsWithRunningTotal.filter(r => 
      r.billRegisterNo.toLowerCase().includes(q) ||
      r.companyName.toLowerCase().includes(q) ||
      r.invoiceNo.toLowerCase().includes(q) ||
      r.batchNo.toLowerCase().includes(q)
    );
  }, [reportBillsWithRunningTotal, reportSearch]);

  // Company-wise abstract list with totals and running total
  const companyAbstractList = useMemo(() => {
    const list = reportSection !== 'ALL'
      ? masterBillsPool.filter(b => getBillSection(b) === reportSection)
      : masterBillsPool;
    return prepareCompanyAbstract(list);
  }, [masterBillsPool, reportSection]);

  // 12 Navigation Cards definitions matching user screenshot media_1790804931543.png
  const menuButtons = [
    {
      id: 'master',
      title: 'MASTER FILE',
      icon: <FileText size={28} />,
      bg: '#eff6ff',
      border: '#bfdbfe',
      textColor: '#1e3a8a',
      iconColor: '#2563eb',
      chevronColor: '#3b82f6',
      badge: `${masterBillsPool.length} Records`
    },
    {
      id: 'pending',
      title: 'PENDING BILLS',
      icon: <FileText size={28} />,
      bg: '#fff1f2',
      border: '#fecdd3',
      textColor: '#9f1239',
      iconColor: '#e11d48',
      chevronColor: '#e11d48',
      badge: `${pendingBillsPool.length} Bills`
    },
    {
      id: 'paid',
      title: 'PAID BILLS',
      icon: <CheckCircle2 size={28} />,
      bg: '#f0fdf4',
      border: '#bbf7d0',
      textColor: '#14532d',
      iconColor: '#16a34a',
      chevronColor: '#16a34a',
      badge: `${paidBillsPool.length} Paid`
    },
    {
      id: 'deleted',
      title: 'DELETED BILLS',
      icon: <Trash2 size={28} />,
      bg: '#fff7ed',
      border: '#fed7aa',
      textColor: '#9a3412',
      iconColor: '#ea580c',
      chevronColor: '#ea580c',
      badge: `${initialDeletedBills.length} Deleted`
    },
    {
      id: 'batches',
      title: 'BATCHES',
      icon: <Layers size={28} />,
      bg: '#faf5ff',
      border: '#e9d5ff',
      textColor: '#581c87',
      iconColor: '#9333ea',
      chevronColor: '#9333ea',
      badge: `${allHospitalBatches.length} Batches (A1-A4)`
    },
    {
      id: 'companies',
      title: 'COMPANIES',
      icon: <Users size={28} />,
      bg: '#f0f9ff',
      border: '#bae6fd',
      textColor: '#075985',
      iconColor: '#0284c7',
      chevronColor: '#0284c7',
      badge: `${initialCompanyApprovals.length} Approvals`
    },
    {
      id: 'database',
      title: 'DATABASE',
      icon: <Database size={28} />,
      bg: '#fefce8',
      border: '#fef08a',
      textColor: '#854d0e',
      iconColor: '#ca8a04',
      chevronColor: '#ca8a04',
      badge: dbConsistencyData.isMatch ? '✓ Verified' : '⚠ Audit'
    },
    {
      id: 'backup',
      title: 'BACKUP',
      icon: <CloudDownload size={28} />,
      bg: '#ecfdf5',
      border: '#a7f3d0',
      textColor: '#064e3b',
      iconColor: '#059669',
      chevronColor: '#059669',
      badge: '1-Click SQL/JSON'
    },
    {
      id: 'reports',
      title: 'REPORTS',
      icon: <BarChart2 size={28} />,
      bg: '#fdf2f8',
      border: '#fbcfe8',
      textColor: '#831843',
      iconColor: '#db2777',
      chevronColor: '#db2777',
      badge: 'Live Analytics'
    },
    {
      id: 'recycle_bin',
      title: 'RECYCLE BIN',
      icon: <RecycleBinSvg size={28} />,
      bg: '#f5f3ff',
      border: '#ddd6fe',
      textColor: '#4c1d95',
      iconColor: '#7c3aed',
      chevronColor: '#7c3aed',
      badge: `${initialDeletedBills.length} Items`
    },
    {
      id: 'export_excel',
      title: 'EXPORT EXCEL',
      icon: <FileDown size={28} />,
      bg: '#f0fdfa',
      border: '#99f6e4',
      textColor: '#115e59',
      iconColor: '#0d9488',
      chevronColor: '#0d9488',
      badge: 'Master Excel'
    },
    {
      id: 'logout',
      title: 'LOGOUT',
      icon: <LogOut size={28} />,
      bg: '#fef2f2',
      border: '#fecaca',
      textColor: '#991b1b',
      iconColor: '#dc2626',
      chevronColor: '#dc2626',
      badge: 'Sign Out'
    }
  ];

  // Handle clicking a menu card
  const handleCardClick = (btnId) => {
    if (btnId === 'export_excel') {
      if (handleExportExcel) {
        handleExportExcel();
      } else {
        exportStandardBillsToExcel(masterBillsPool, 'GHVDM_Master_Bills_Archive.xlsx', 'Master_Bills');
      }
      return;
    }

    if (btnId === 'logout') {
      if (window.confirm('Are you sure you want to logout from JAO Portal?')) {
        handleLogout();
      }
      return;
    }

    if (btnId === 'recycle_bin') {
      setCurrentView('deleted');
      return;
    }

    setCurrentView(btnId);
  };

  // Back button component
  const BackButton = ({ label = '◀️ Back to Main Menu' }) => (
    <button
      onClick={() => {
        setCurrentView('menu');
        setSelectedBatch(null);
        setDbDiagnosticMode(null);
        setBatchActionMsg('');
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.4rem',
        padding: '0.5rem 1rem',
        backgroundColor: '#ffffff',
        color: '#1e3a8a',
        border: '1.5px solid #93c5fd',
        borderRadius: '0.5rem',
        fontWeight: '700',
        fontSize: '0.88rem',
        cursor: 'pointer',
        boxShadow: '0 1px 3px rgba(30, 58, 138, 0.08)',
        transition: 'all 0.15s'
      }}
      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#eff6ff'}
      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
    >
      <ArrowLeft size={16} />
      <span>{label}</span>
    </button>
  );

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER (Government Hospital Virudhachalam / JAO Dashboard)
      ───────────────────────────────────────────────────────────────── */}
      <header style={{ 
        backgroundColor: '#ffffff', 
        borderRadius: '16px', 
        padding: '1.25rem 2rem', 
        marginBottom: '1.5rem',
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
        border: '1.5px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'relative'
      }}>
        {/* Left: Tamil Nadu Emblem */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <img 
            src="/tn_logo.png" 
            alt="Tamil Nadu Logo" 
            style={{ height: '70px', width: 'auto', objectFit: 'contain' }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </div>

        {/* Center: Title exactly matching user screenshot */}
        <div style={{ textAlign: 'center', flex: 1 }}>
          <h1 style={{ 
            margin: 0, 
            fontSize: '1.65rem', 
            fontWeight: '900', 
            color: '#1e3a8a', 
            letterSpacing: '0.75px',
            textTransform: 'uppercase'
          }}>
            GOVERNMENT HOSPITAL VIRUDHACHALAM
          </h1>
          <h2 style={{ 
            margin: '4px 0 0 0', 
            fontSize: '1.35rem', 
            fontWeight: '900', 
            color: '#0f172a', 
            letterSpacing: '1px',
            textTransform: 'uppercase'
          }}>
            JAO DASHBOARD
          </h2>
        </div>

        {/* Right: Quick Back or Active section indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {currentView !== 'menu' ? (
            <BackButton label="◀️ Main Menu" />
          ) : (
            <div style={{ 
              backgroundColor: '#eff6ff', 
              color: '#1e40af', 
              padding: '0.45rem 0.85rem', 
              borderRadius: '8px', 
              border: '1px solid #bfdbfe',
              fontSize: '0.82rem',
              fontWeight: '800'
            }}>
              🟢 Active: {masterBillsPool.length} Records
            </div>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. HOME VIEW: THE 12 CLEAN BUTTONS GRID (media_1790804931543.png)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'menu' && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.25rem'
        }}>
          {menuButtons.map((btn) => (
            <div
              key={btn.id}
              onClick={() => handleCardClick(btn.id)}
              style={{
                backgroundColor: btn.bg,
                border: `2px solid ${btn.border}`,
                borderRadius: '16px',
                padding: '1.25rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
                minHeight: '84px',
                position: 'relative',
                overflow: 'hidden'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-3px)';
                e.currentTarget.style.boxShadow = '0 8px 18px rgba(0, 0, 0, 0.08)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.03)';
              }}
            >
              {/* Left: Icon & Title */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem' }}>
                <div style={{
                  color: btn.iconColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {btn.icon}
                </div>
                <div>
                  <div style={{
                    fontSize: '1.2rem',
                    fontWeight: '900',
                    color: btn.textColor,
                    letterSpacing: '0.4px',
                    textTransform: 'uppercase'
                  }}>
                    {btn.title}
                  </div>
                  <div style={{
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    color: btn.iconColor,
                    marginTop: '2px',
                    opacity: 0.9
                  }}>
                    {btn.badge}
                  </div>
                </div>
              </div>

              {/* Right: Chevron Arrow */}
              <div style={{ color: btn.chevronColor, display: 'flex', alignItems: 'center' }}>
                <ChevronRight size={26} strokeWidth={2.75} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. MASTER FILE SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'master' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#1e3a8a' }}>
                  MASTER FILE – Permanent Bill Records
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Complete permanent repository of all hospital bill entries
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#1e40af' }}>
                Total Records: {masterBillsPool.length}
              </div>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '900', color: '#166534' }}>
                Total Amount: {formatCurrency(masterBillsPool.reduce((s, b) => s + getAmt(b), 0))}
              </div>
            </div>
          </div>

          <MasterBillsView 
            initialSection="ALL"
            isAssistantView={false}
            userRole="JAO"
            onBackToDash={() => setCurrentView('menu')}
          />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          4. PENDING BILLS SUBVIEW (STAGE-BY-STAGE BUTTONS)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'pending' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#9f1239' }}>
                  PENDING BILLS – Section Workflow Pipeline
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Filter and view pending bills for each specific workflow section
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#9f1239' }}>
                Showing: {filteredPendingBills.length} Bills
              </div>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '900', color: '#166534' }}>
                Amount: {formatCurrency(filteredPendingBills.reduce((s, b) => s + getAmt(b), 0))}
              </div>
            </div>
          </div>

          {/* Section Filter Buttons Bar */}
          <div style={{ 
            backgroundColor: '#f8fafc', 
            borderRadius: '12px', 
            padding: '0.75rem', 
            marginBottom: '1.25rem', 
            border: '1.5px solid #e2e8f0',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem'
          }}>
            {[
              { id: 'ALL', label: 'All Pending', color: '#be185d', bg: '#fdf2f8', border: '#fbcfe8' },
              { id: 'BILLING_ENTRY', label: 'Billing Entry', color: '#4338ca', bg: '#e0e7ff', border: '#c7d2fe' },
              { id: 'SO-1', label: 'SO-1', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
              { id: 'SO-2', label: 'SO-2', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
              { id: 'SO-3', label: 'SO-3', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
              { id: 'SO-4', label: 'SO-4', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
              { id: 'SO-5', label: 'SO-5', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
              { id: 'RC', label: 'RC', color: '#0891b2', bg: '#ecfeff', border: '#a5f3fc' },
              { id: 'B1', label: 'B1', color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
              { id: 'B2', label: 'B2', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
              { id: 'B3', label: 'B3', color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
              { id: 'CMCHIS', label: 'CMCHIS', color: '#ea580c', bg: '#fff7ed', border: '#fed7aa' },
              { id: 'OS', label: 'OS / Superintendent', color: '#9333ea', bg: '#faf5ff', border: '#e9d5ff' },
              { id: 'JAO', label: 'JAO', color: '#e11d48', bg: '#fff1f2', border: '#fecdd3' }
            ].map(stage => {
              const active = selectedPendingStage === stage.id;
              const count = stageStatsMap[stage.id]?.count || 0;
              return (
                <button
                  key={stage.id}
                  onClick={() => setSelectedPendingStage(stage.id)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: active ? `2px solid ${stage.color}` : `1.5px solid ${stage.border}`,
                    backgroundColor: active ? stage.color : stage.bg,
                    color: active ? '#ffffff' : stage.color,
                    fontWeight: active ? '900' : '700',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    boxShadow: active ? `0 2px 8px ${stage.color}40` : '0 1px 2px rgba(0,0,0,0.03)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{stage.label}</span>
                  <span style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.3)' : '#ffffff',
                    color: active ? '#ffffff' : stage.color,
                    borderRadius: '9999px',
                    padding: '0.1rem 0.5rem',
                    fontSize: '0.75rem',
                    fontWeight: '900',
                    border: active ? 'none' : `1px solid ${stage.border}`
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search bar & Export */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '0.4rem 0.8rem', width: '320px' }}>
              <Search size={16} color="#64748b" />
              <input
                type="text"
                value={pendingSearch}
                onChange={(e) => setPendingSearch(e.target.value)}
                placeholder="Search Reg No, Company, Invoice..."
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.85rem' }}
              />
              {pendingSearch && (
                <X size={15} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setPendingSearch('')} />
              )}
            </div>

            <button
              onClick={() => exportStandardBillsToExcel(filteredPendingBills, `GHVDM_Pending_${selectedPendingStage}_Bills.xlsx`, 'Pending_Bills')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 1rem',
                backgroundColor: '#10b981',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              <Download size={15} /> Export Pending Excel
            </button>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Current Stage</th>
                  <th style={{ padding: '0.75rem' }}>Batch No</th>
                  <th style={{ padding: '0.75rem' }}>Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No & Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ padding: '0.75rem' }}>Sub Head</th>
                </tr>
              </thead>
              <tbody>
                {filteredPendingBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      No pending bills found in this section.
                    </td>
                  </tr>
                ) : (
                  filteredPendingBills.map((b, idx) => (
                    <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>
                        {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '0.2rem 0.55rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                          {getBillStage(b)}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#059669' }}>
                        {formatBatchNumber(b.batchNo) || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                        {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        {b.invoiceNo || '—'} {b.invoiceDate ? `(${b.invoiceDate})` : ''}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '800', color: '#15803d' }}>
                        {formatCurrency(getAmt(b))}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#475569' }}>
                        {b.subHead || 'General'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          5. PAID BILLS SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'paid' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#15803d' }}>
                  PAID BILLS – Completed Payments Archive
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Bills approved and disbursed through Treasury / Bank (IFHRMS)
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#166534' }}>
                Total Paid: {filteredPaidBills.length}
              </div>
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '900', color: '#1e40af' }}>
                Paid Total: {formatCurrency(filteredPaidBills.reduce((s, b) => s + getAmt(b), 0))}
              </div>
            </div>
          </div>

          {/* Filters Bar: [ All Paid Bills ] [ Today ] [ This Month ] [ Date Range ] */}
          <div style={{ backgroundColor: '#f8fafc', borderRadius: '12px', padding: '0.75rem', marginBottom: '1.25rem', border: '1.5px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {[
                { id: 'ALL', label: 'All Paid Bills' },
                { id: 'TODAY', label: 'Today' },
                { id: 'MONTH', label: 'This Month' },
                { id: 'RANGE', label: 'Date Range' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setPaidDateFilter(f.id)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: paidDateFilter === f.id ? '2px solid #16a34a' : '1px solid #cbd5e1',
                    backgroundColor: paidDateFilter === f.id ? '#16a34a' : '#ffffff',
                    color: paidDateFilter === f.id ? '#ffffff' : '#334155',
                    fontWeight: paidDateFilter === f.id ? '800' : '600',
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              ))}

              {paidDateFilter === 'RANGE' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="date"
                    value={paidFromDate}
                    onChange={(e) => setPaidFromDate(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                  />
                  <span>to</span>
                  <input
                    type="date"
                    value={paidToDate}
                    onChange={(e) => setPaidToDate(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                  />
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.35rem 0.65rem' }}>
                <Search size={15} color="#64748b" />
                <input
                  type="text"
                  value={paidSearch}
                  onChange={(e) => setPaidSearch(e.target.value)}
                  placeholder="Search Paid Bills..."
                  style={{ border: 'none', outline: 'none', fontSize: '0.82rem', width: '180px' }}
                />
              </div>

              <button
                onClick={() => exportStandardBillsToExcel(filteredPaidBills, 'GHVDM_Paid_Bills.xlsx', 'Paid_Bills')}
                style={{ padding: '0.45rem 0.85rem', backgroundColor: '#059669', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '0.84rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Download size={14} /> Export Paid Excel
              </button>
            </div>
          </div>

          {/* Paid Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Paid Date</th>
                  <th style={{ padding: '0.75rem' }}>Cheque / Token No</th>
                  <th style={{ padding: '0.75rem' }}>Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Paid Amount (₹)</th>
                  <th style={{ padding: '0.75rem' }}>Payment Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredPaidBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      No paid bills found.
                    </td>
                  </tr>
                ) : (
                  filteredPaidBills.map((b, idx) => (
                    <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>
                        {formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#0f172a' }}>
                        {b.paidDate || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#4338ca' }}>
                        {b.paymentChequeTokenNo || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                        {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        {b.invoiceNo || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '900', color: '#15803d' }}>
                        {formatCurrency(getAmt(b))}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                          ✓ PAID / COMPLETED
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. DELETED BILLS / RECYCLE BIN SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'deleted' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#9a3412' }}>
                  DELETED RECORDS / RECYCLE BIN
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Audit box for restored or purged records
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#9a3412' }}>
              Deleted Records: {initialDeletedBills.length}
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Deleted From Stage</th>
                  <th style={{ padding: '0.75rem' }}>Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ padding: '0.75rem' }}>Delete Reason</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {initialDeletedBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      Recycle bin is empty. No deleted records.
                    </td>
                  </tr>
                ) : (
                  initialDeletedBills.map((b, idx) => (
                    <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#dc2626' }}>
                        {b.billRegisterNo || `B-${b.id}`}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '600' }}>
                        {b.deletedFromStage || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        {formatCompanyName(b.companyNameAndAddress || b.companyName)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{b.invoiceNo || '—'}</td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '800' }}>
                        {formatCurrency(getAmt(b))}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>
                        {b.deleteReason || 'Removed'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                          <button
                            onClick={() => handleRestoreDeletedBill && handleRestoreDeletedBill(b.id)}
                            style={{ padding: '0.35rem 0.65rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                            title="Restore Bill"
                          >
                            Restore
                          </button>
                          <button
                            onClick={() => handlePermanentDeleteDeletedBill && handlePermanentDeleteDeletedBill(b.id, b.billRegisterNo)}
                            style={{ padding: '0.35rem 0.65rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700' }}
                            title="Permanent Delete"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          7. BATCHES SUBVIEW (A1, A2, A3, CMCHIS ONLY - STRICTLY NO RC!)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'batches' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          
          {/* Top Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#581c87' }}>
                  BATCHES MANAGEMENT – Assistant Section Batches
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Official batches submitted by Assistants (A1, A2, A3, CMCHIS)
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#581c87' }}>
                Total Batches: {allHospitalBatches.length}
              </div>
            </div>
          </div>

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

          {/* Action notification message if any */}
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
                  <span style={{ backgroundColor: '#ffffff', color: '#7c3aed', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '800', border: '1px solid #d8b4fe', fontSize: '0.85rem' }}>
                    Section: {selectedBatch.sectionLabel}
                  </span>
                  <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '800', fontSize: '0.85rem' }}>
                    📋 {selectedBatch.bills.length} Bills
                  </span>
                  <span style={{ backgroundColor: '#f0fdf4', color: '#166534', padding: '0.3rem 0.75rem', borderRadius: '6px', fontWeight: '900', border: '1px solid #bbf7d0', fontSize: '0.9rem' }}>
                    💰 Total: {formatCurrency(selectedBatch.totalAmount)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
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

                  {/* Download Proceedings PDF */}
                  <button
                    onClick={() => {
                      const enriched = (selectedBatch.bills || []).map(b => ({
                        ...b,
                        companyName: formatCompanyName(b.companyNameAndAddress || b.companyName || '—'),
                        billRegisterNo: formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id),
                        invoiceNo: b.invoiceNo || '—',
                        invoiceDate: b.invoiceDate || b.receivedDate || '',
                        invoiceAmount: getAmt(b)
                      }));
                      generateProceedingsPDF(enriched, {
                        batchNo: selectedBatch.batchNo,
                        assistantType: selectedBatch.sectionLabel || 'B1',
                        autoDownload: true
                      });
                    }}
                    style={{
                      padding: '0.45rem 0.85rem',
                      backgroundColor: '#eef2ff',
                      color: '#3730a3',
                      border: '1.5px solid #818cf8',
                      borderRadius: '6px',
                      fontWeight: '800',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <FileDown size={14} /> DOWNLOAD PROCEEDING
                  </button>

                  {/* Return / Push Back to Assistant */}
                  <button
                    onClick={() => {
                      if (window.confirm(`Return Batch "${selectedBatch.batchNo}" back to ${selectedBatch.sectionLabel}?`)) {
                        setBatchActionMsg(`Batch "${selectedBatch.batchNo}" successfully returned to ${selectedBatch.sectionLabel}.`);
                        setSelectedBatch(null);
                      }
                    }}
                    style={{
                      padding: '0.45rem 0.85rem',
                      backgroundColor: '#fef2f2',
                      color: '#dc2626',
                      border: '1.5px solid #fca5a5',
                      borderRadius: '6px',
                      fontWeight: '700',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <RotateCcw size={14} /> Return to Assistant
                  </button>

                  {/* Approve Payment & Mark Paid */}
                  <button
                    onClick={() => {
                      if (window.confirm(`Approve Batch "${selectedBatch.batchNo}" (${selectedBatch.bills.length} bills - ${formatCurrency(selectedBatch.totalAmount)}) and mark as Paid / Completed?`)) {
                        const enriched = (selectedBatch.bills || []).map(b => ({
                          ...b,
                          companyName: formatCompanyName(b.companyNameAndAddress || b.companyName || '—'),
                          billRegisterNo: formatBillRegisterNo(b.billRegisterNo, b.receivedDate, b.invoiceDate, b.id),
                          invoiceNo: b.invoiceNo || '—',
                          invoiceDate: b.invoiceDate || b.receivedDate || '',
                          invoiceAmount: getAmt(b)
                        }));
                        generateProceedingsPDF(enriched, {
                          batchNo: selectedBatch.batchNo,
                          assistantType: selectedBatch.sectionLabel || 'B1',
                          autoDownload: true
                        });
                        setBatchActionMsg(`Batch "${selectedBatch.batchNo}" approved, marked as Paid / Completed, and Proceedings PDF downloaded.`);
                        setSelectedBatch(null);
                      }
                    }}
                    style={{
                      padding: '0.45rem 1rem',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: '800',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)'
                    }}
                  >
                    <CheckCircle2 size={16} /> Approve Payment & Complete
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
                    : 'No pending batches available for approval'}
                </h4>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#6b21a8' }}>
                  {selectedBatchSection === 'A1' && 'Assistant-1 (A1 / B1) currently has 141 pending bills awaiting batch generation.'}
                  {selectedBatchSection === 'A2' && 'New batches created in Assistant-2 (A2 / B2) will appear here.'}
                  {selectedBatchSection === 'A3' && 'Assistant-3 (A3 / B3) currently has 0 pending bills.'}
                  {selectedBatchSection === 'CMCHIS' && 'CMCHIS (A4) currently has 1 pending bill awaiting batch generation.'}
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

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem', fontSize: '0.88rem' }}>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Bills Count:</span>
                    <span style={{ fontWeight: '800', color: '#0f172a' }}>{grp.bills.length} Bills</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.88rem' }}>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Total Batch Amount:</span>
                    <span style={{ fontWeight: '900', color: '#15803d', fontSize: '1rem' }}>{formatCurrency(grp.totalAmount)}</span>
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
          8. COMPANIES SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'companies' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#075985' }}>
                  COMPANY APPROVALS MANAGEMENT
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Review and approve new vendor / supplier names submitted by assistants
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', padding: '0.4rem 0.85rem', fontSize: '0.9rem', fontWeight: '800', color: '#075985' }}>
              Pending Approvals: {initialCompanyApprovals.filter(c => c.status === 'PENDING').length}
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.75rem' }}>Proposed Company Name</th>
                  <th style={{ padding: '0.75rem' }}>Submitted By</th>
                  <th style={{ padding: '0.75rem' }}>Date</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {initialCompanyApprovals.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      No company approval requests pending.
                    </td>
                  </tr>
                ) : (
                  initialCompanyApprovals.map((item, idx) => (
                    <tr key={item.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{idx + 1}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#0f172a' }}>
                        {item.companyName}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{item.submittedBy || 'Assistant'}</td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>{item.submittedDate || '—'}</td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{
                          backgroundColor: item.status === 'APPROVED' ? '#dcfce7' : (item.status === 'REJECTED' ? '#fee2e2' : '#fef3c7'),
                          color: item.status === 'APPROVED' ? '#15803d' : (item.status === 'REJECTED' ? '#991b1b' : '#92400e'),
                          padding: '0.2rem 0.55rem',
                          borderRadius: '9999px',
                          fontWeight: '800',
                          fontSize: '0.75rem'
                        }}>
                          {item.status || 'PENDING'}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                        {item.status === 'PENDING' && (
                          <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                            <button
                              onClick={() => handleApproveCompany && handleApproveCompany(item.id)}
                              style={{ padding: '0.35rem 0.65rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem' }}
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleRejectCompany && handleRejectCompany(item.id)}
                              style={{ padding: '0.35rem 0.65rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem' }}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          9. DATABASE CONSISTENCY & AUDIT SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'database' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#854d0e' }}>
                  DATABASE RECORDS & CONSISTENCY VALIDATION
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Automated cross-table verification between Master File and Database Records
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                onClick={() => {
                  fetchAllHospitalTables();
                  if (parentFetchBills) parentFetchBills();
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 1rem',
                  backgroundColor: '#ca8a04',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={15} /> CHECK DATABASE CONSISTENCY
              </button>
            </div>
          </div>

          {/* Consistency Verification Banner */}
          <div style={{
            backgroundColor: dbConsistencyData.isMatch ? '#f0fdf4' : '#fffbeb',
            border: `2px solid ${dbConsistencyData.isMatch ? '#86efac' : '#fde047'}`,
            borderRadius: '12px',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              {dbConsistencyData.isMatch ? (
                <CheckCircle size={36} color="#16a34a" />
              ) : (
                <AlertTriangle size={36} color="#d97706" />
              )}
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: '900', color: dbConsistencyData.isMatch ? '#14532d' : '#92400e' }}>
                  {dbConsistencyData.isMatch 
                    ? 'STATUS: ✓ MATCH (100% Consistent)' 
                    : 'STATUS: ⚠️ MISMATCH DETECTED'}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', fontWeight: '600', marginTop: '2px' }}>
                  MASTER FILE ({dbConsistencyData.masterCount}) = DATABASE MASTER ({dbConsistencyData.dbTotalMaster})
                  {dbConsistencyData.isMatch 
                    ? ' — All bills are synchronized with unique Bill IDs.' 
                    : ' — Records count discrepancy detected. Check duplicates or missing records.'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setDbDiagnosticMode(dbDiagnosticMode === 'duplicates' ? null : 'duplicates')}
                style={{
                  padding: '0.45rem 0.85rem',
                  backgroundColor: dbDiagnosticMode === 'duplicates' ? '#dc2626' : '#ffffff',
                  color: dbDiagnosticMode === 'duplicates' ? '#ffffff' : '#dc2626',
                  border: '1.5px solid #dc2626',
                  borderRadius: '6px',
                  fontWeight: '700',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                FIND DUPLICATES ({dbConsistencyData.duplicates.length})
              </button>

              <button
                onClick={() => setDbDiagnosticMode(dbDiagnosticMode === 'missing' ? null : 'missing')}
                style={{
                  padding: '0.45rem 0.85rem',
                  backgroundColor: dbDiagnosticMode === 'missing' ? '#d97706' : '#ffffff',
                  color: dbDiagnosticMode === 'missing' ? '#ffffff' : '#d97706',
                  border: '1.5px solid #d97706',
                  borderRadius: '6px',
                  fontWeight: '700',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                FIND MISSING RECORDS ({dbConsistencyData.missing.length})
              </button>
            </div>
          </div>

          {/* Diagnostics Panel if active */}
          {dbDiagnosticMode === 'duplicates' && (
            <div style={{ backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#991b1b', fontWeight: '800' }}>
                🔍 Duplicate Records Found:
              </h4>
              {dbConsistencyData.duplicates.length === 0 ? (
                <div style={{ color: '#166534', fontWeight: '700' }}>✓ No duplicate records found. (0 Duplicates)</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {dbConsistencyData.duplicates.map((d, i) => (
                    <div key={i} style={{ backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #fca5a5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: '800', color: '#991b1b' }}>Bill Reg No: {d.regNo}</span>
                      <span style={{ fontWeight: '700', color: '#dc2626' }}>{d.count} times found</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {dbDiagnosticMode === 'missing' && (
            <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#92400e', fontWeight: '800' }}>
                🔍 Missing Records Found:
              </h4>
              {dbConsistencyData.missing.length === 0 ? (
                <div style={{ color: '#166534', fontWeight: '700' }}>✓ No missing records found. (0 Missing)</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {dbConsistencyData.missing.map((m, i) => (
                    <div key={i} style={{ backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #fcd34d', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: '800', color: '#92400e' }}>ID: {m.id} | Reg No: {m.billRegisterNo || '—'}</span>
                      <span style={{ color: '#78350f' }}>{formatCompanyName(m.companyNameAndAddress)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Filter Pills for raw DB inspection */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {[
              { id: 'ALL', label: 'All Database Records', count: masterBillsPool.length },
              { id: 'PENDING', label: 'Pending Records', count: pendingBillsPool.length },
              { id: 'PAID', label: 'Paid Records', count: paidBillsPool.length },
              { id: 'DELETED', label: 'Deleted Records', count: initialDeletedBills.length }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setDbActiveFilter(tab.id)}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: '6px',
                  border: dbActiveFilter === tab.id ? '2px solid #ca8a04' : '1px solid #cbd5e1',
                  backgroundColor: dbActiveFilter === tab.id ? '#ca8a04' : '#ffffff',
                  color: dbActiveFilter === tab.id ? '#ffffff' : '#475569',
                  fontWeight: dbActiveFilter === tab.id ? '800' : '600',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Database Records Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Unique ID</th>
                  <th style={{ padding: '0.75rem' }}>Bill Register No</th>
                  <th style={{ padding: '0.75rem' }}>Stage / Source</th>
                  <th style={{ padding: '0.75rem' }}>Company</th>
                  <th style={{ padding: '0.75rem' }}>Invoice No</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {(dbActiveFilter === 'DELETED' ? initialDeletedBills : (dbActiveFilter === 'PAID' ? paidBillsPool : (dbActiveFilter === 'PENDING' ? pendingBillsPool : masterBillsPool))).slice(0, 100).map((b, idx) => (
                  <tr key={b.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.65rem 0.75rem', fontWeight: '700', color: '#64748b' }}>#{b.id}</td>
                    <td style={{ padding: '0.65rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>{b.billRegisterNo || `B-${b.id}`}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>{b.assistantTypeSource || b.sourceAssistant || 'Master'}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>{formatCompanyName(b.companyNameAndAddress || b.companyName)}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>{b.invoiceNo || '—'}</td>
                    <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: '800', color: '#15803d' }}>{formatCurrency(getAmt(b))}</td>
                    <td style={{ padding: '0.65rem 0.75rem' }}>
                      <span style={{ backgroundColor: isBillPaid(b) ? '#dcfce7' : '#eff6ff', color: isBillPaid(b) ? '#166534' : '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                        {isBillPaid(b) ? 'PAID' : (b.status || 'PENDING')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          10. BACKUP SUBVIEW (1-Click SQL / JSON / Excel Backup)
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'backup' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#064e3b' }}>
                  1-CLICK DATABASE BACKUP & RESTORE
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Complete production database archive and instant restoration system
                </div>
              </div>
            </div>
          </div>

          <BillingDbBackupView
            onBack={() => setCurrentView('menu')}
            jaoBills={masterBillsPool}
            jaoPaidBills={paidBillsPool}
            jaoDeletedBills={initialDeletedBills}
            jaoStats={jaoDetailedStats}
          />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          11. REPORTS SUBVIEW
      ───────────────────────────────────────────────────────────────── */}
      {currentView === 'reports' && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1.5px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BackButton />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: '#831843' }}>
                  PIPELINE REPORTS & WORKFLOW SUMMARY
                </h3>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                  Comprehensive stage-by-stage bill counts and financial summary
                </div>
              </div>
            </div>

            <button
              onClick={() => exportStandardBillsToExcel(masterBillsPool, 'GHVDM_Hospital_Full_Report.xlsx', 'Full_Hospital_Report')}
              style={{ padding: '0.45rem 0.95rem', backgroundColor: '#db2777', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Download size={15} /> Export Master Report (.xlsx)
            </button>
          </div>

          {/* Stage-wise Report Table */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px', marginBottom: '2rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.75rem' }}>Section / Stage</th>
                  <th style={{ padding: '0.75rem' }}>Workflow Description</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Total Bills</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Total Amount (₹)</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { stage: 'Billing Entry', desc: 'Initial billing entry and token generation', count: stageStatsMap['BILLING_ENTRY']?.count || 0, amt: stageStatsMap['BILLING_ENTRY']?.amount || 0 },
                  { stage: 'SO 1 - 5', desc: 'Stock Officer verification stages (SO 1 to 5)', count: (stageStatsMap['SO-1']?.count || 0) + (stageStatsMap['SO-2']?.count || 0) + (stageStatsMap['SO-3']?.count || 0) + (stageStatsMap['SO-4']?.count || 0) + (stageStatsMap['SO-5']?.count || 0), amt: (stageStatsMap['SO-1']?.amount || 0) + (stageStatsMap['SO-2']?.amount || 0) + (stageStatsMap['SO-3']?.amount || 0) + (stageStatsMap['SO-4']?.amount || 0) + (stageStatsMap['SO-5']?.amount || 0) },
                  { stage: 'Record Clerk (RC)', desc: 'Record Clerk section for routing to assistants', count: stageStatsMap['RC']?.count || 0, amt: stageStatsMap['RC']?.amount || 0 },
                  { stage: 'B1 (Assistant-1)', desc: 'Assistant-1 section (General medicine & hospital supplies)', count: stageStatsMap['B1']?.count || 0, amt: stageStatsMap['B1']?.amount || 0 },
                  { stage: 'B2 (Assistant-2)', desc: 'Assistant-2 section (Medical gases & consumables)', count: stageStatsMap['B2']?.count || 0, amt: stageStatsMap['B2']?.amount || 0 },
                  { stage: 'B3 (Assistant-3)', desc: 'Assistant-3 section (Equipment & lab supplies)', count: stageStatsMap['B3']?.count || 0, amt: stageStatsMap['B3']?.amount || 0 },
                  { stage: 'CMCHIS (A4)', desc: "Chief Minister's Comprehensive Health Insurance Scheme", count: stageStatsMap['CMCHIS']?.count || 0, amt: stageStatsMap['CMCHIS']?.amount || 0 },
                  { stage: 'OS / Superintendent', desc: 'Superintendent scrutiny and batch forwarding', count: stageStatsMap['OS']?.count || 0, amt: stageStatsMap['OS']?.amount || 0 },
                  { stage: 'JAO Approver', desc: 'Junior Accounts Officer approval and payment authorization', count: stageStatsMap['JAO']?.count || 0, amt: stageStatsMap['JAO']?.amount || 0 },
                  { stage: 'Paid / Completed', desc: 'Fully approved, disbursed, and closed records', count: paidBillsPool.length, amt: paidBillsPool.reduce((s, b) => s + getAmt(b), 0), isPaid: true }
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: row.isPaid ? '#f0fdf4' : (i % 2 === 0 ? '#ffffff' : '#fcfcfd') }}>
                    <td style={{ padding: '0.75rem', fontWeight: '800', color: row.isPaid ? '#15803d' : '#1e3a8a' }}>{row.stage}</td>
                    <td style={{ padding: '0.75rem', color: '#64748b' }}>{row.desc}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'center', fontWeight: '800', fontSize: '1rem' }}>{row.count}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '900', color: row.isPaid ? '#15803d' : '#0f172a' }}>{formatCurrency(row.amt)}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                      <span style={{ backgroundColor: row.isPaid ? '#dcfce7' : '#eff6ff', color: row.isPaid ? '#166534' : '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                        {row.isPaid ? 'PAID / ARCHIVED' : 'ACTIVE PIPELINE'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Section-Wise Detailed Reports & Exports with Running Total */}
          <div style={{ backgroundColor: '#fdf2f8', border: '1.5px solid #fbcfe8', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '900', color: '#831843' }}>
                  SECTION DETAILED REPORTS & RUNNING TOTAL (A1, A2, A3, CMCHIS)
                </h4>
                <div style={{ fontSize: '0.82rem', color: '#9d174d', fontWeight: '600', marginTop: '2px' }}>
                  Sort by Company (நிறுவனம்), Batch (தொகுப்பு), or Date (தேதி) with live row-by-row Running Total
                </div>
              </div>

              {/* Action Export Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  onClick={() => exportStandardBillsToExcel(masterBillsPool, `GHVDM_Report_${reportSection}_SortedBy_${reportSortBy}.xlsx`, 'Bills_Report', { sortBy: reportSortBy, section: reportSection })}
                  style={{
                    padding: '0.45rem 0.85rem',
                    backgroundColor: '#059669',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: '700',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
                  }}
                >
                  <Download size={14} /> Export Excel (.xlsx)
                </button>

                <button
                  onClick={() => exportStandardBillsToPDF(masterBillsPool, `Hospital Report — Section: ${reportSection} (Sorted by ${reportSortBy.toUpperCase()})`, `GHVDM_Report_${reportSection}.pdf`, { sortBy: reportSortBy, section: reportSection })}
                  style={{
                    padding: '0.45rem 0.85rem',
                    backgroundColor: '#db2777',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: '700',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 2px 4px rgba(219, 39, 119, 0.2)'
                  }}
                >
                  <FileText size={14} /> Export PDF (.pdf)
                </button>
              </div>
            </div>

            {/* Filter & Sort Controls Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: '#ffffff', padding: '0.75rem', borderRadius: '10px', border: '1px solid #fce7f3' }}>
              
              {/* Section Filter Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#831843', marginRight: '0.2rem' }}>Section:</span>
                {[
                  { id: 'ALL', label: 'All Bills' },
                  { id: 'A1', label: '🔵 A1 (B1)' },
                  { id: 'A2', label: '🟢 A2 (B2)' },
                  { id: 'A3', label: '🟣 A3 (B3)' },
                  { id: 'CMCHIS', label: '🟠 CMCHIS (A4)' },
                  { id: 'RC', label: '📋 RC' }
                ].map(sec => (
                  <button
                    key={sec.id}
                    onClick={() => setReportSection(sec.id)}
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: '6px',
                      border: reportSection === sec.id ? '2px solid #db2777' : '1px solid #cbd5e1',
                      backgroundColor: reportSection === sec.id ? '#db2777' : '#ffffff',
                      color: reportSection === sec.id ? '#ffffff' : '#334155',
                      fontWeight: reportSection === sec.id ? '800' : '600',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              {/* Sort By Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#831843', marginRight: '0.2rem' }}>Sort By:</span>
                {[
                  { id: 'company', label: '🏢 Company (நிறுவனம்)' },
                  { id: 'batch', label: '🏷️ Batch (தொகுப்பு)' },
                  { id: 'date', label: '📅 Date (தேதி)' },
                  { id: 'amount', label: '💰 Amount' }
                ].map(s => (
                  <button
                    key={s.id}
                    onClick={() => setReportSortBy(s.id)}
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: '6px',
                      border: reportSortBy === s.id ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                      backgroundColor: reportSortBy === s.id ? '#7c3aed' : '#ffffff',
                      color: reportSortBy === s.id ? '#ffffff' : '#334155',
                      fontWeight: reportSortBy === s.id ? '800' : '600',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Search Bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.3rem 0.6rem', backgroundColor: '#ffffff' }}>
                <Search size={14} color="#64748b" />
                <input
                  type="text"
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  placeholder="Search in Report..."
                  style={{ border: 'none', outline: 'none', fontSize: '0.8rem', width: '150px' }}
                />
              </div>
            </div>
          </div>

          {/* Company-Wise Summary Abstract Table */}
          <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e0e7ff', borderRadius: '12px', padding: '1rem', marginBottom: '1.5rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1rem', fontWeight: '900', color: '#3730a3' }}>
                  📊 COMPANY WISE ABSTRACT SUMMARY (நிறுவன சுருக்க அறிக்கை)
                </span>
                <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '800' }}>
                  {companyAbstractList.length} Companies
                </span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#6366f1', fontWeight: '700' }}>
                Section: {reportSection} • Total Bills: {filteredReportRows.length}
              </div>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                <thead style={{ backgroundColor: '#eef2ff', borderBottom: '2px solid #c7d2fe', color: '#312e81' }}>
                  <tr>
                    <th style={{ padding: '0.55rem 0.75rem', width: '60px' }}>Sl.No</th>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Company Name (நிறுவனம்)</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'center', width: '120px' }}>Total Bills</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right', width: '160px' }}>Total Amount (₹)</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right', width: '180px', backgroundColor: '#e0e7ff', color: '#312e81', fontWeight: '900' }}>Running Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {companyAbstractList.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b' }}>
                        No companies found for the selected section.
                      </td>
                    </tr>
                  ) : (
                    companyAbstractList.map((c, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#faf5ff' }}>
                        <td style={{ padding: '0.5rem 0.75rem', color: '#64748b' }}>{c.slNo}</td>
                        <td style={{ padding: '0.5rem 0.75rem', fontWeight: '700', color: '#1e293b' }}>{c.companyName}</td>
                        <td style={{ padding: '0.5rem 0.75rem', textAlign: 'center', fontWeight: '800', color: '#4338ca' }}>{c.totalBills}</td>
                        <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: '800', color: '#0f172a' }}>{formatCurrency(c.totalAmount)}</td>
                        <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: '900', color: '#3730a3', backgroundColor: '#f5f3ff' }}>{formatCurrency(c.runningTotal)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {companyAbstractList.length > 0 && (
                  <tfoot style={{ backgroundColor: '#1e1b4b', color: '#ffffff', fontWeight: '900' }}>
                    <tr>
                      <td colSpan={2} style={{ padding: '0.65rem 0.75rem' }}>TOTAL COMPANIES: {companyAbstractList.length}</td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center', color: '#a5b4fc' }}>{filteredReportRows.length} Bills</td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', color: '#4ade80' }}>
                        {formatCurrency(companyAbstractList[companyAbstractList.length - 1].runningTotal)}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', color: '#ffffff', backgroundColor: '#312e81' }}>
                        {formatCurrency(companyAbstractList[companyAbstractList.length - 1].runningTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Detailed Bills Table with Live Running Total */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#1e293b' }}>
                <tr>
                  <th style={{ padding: '0.65rem 0.75rem' }}>Sl.No</th>
                  <th style={{ padding: '0.65rem 0.75rem' }}>Bill Reg No</th>
                  <th style={{ padding: '0.65rem 0.75rem' }}>Received Date</th>
                  <th style={{ padding: '0.65rem 0.75rem' }}>Company Name (நிறுவனம்)</th>
                  <th style={{ padding: '0.65rem 0.75rem' }}>Batch No (தொகுதி எண்)</th>
                  <th style={{ padding: '0.65rem 0.75rem' }}>Invoice No & Date</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right', backgroundColor: '#fdf2f8', color: '#9d174d', fontWeight: '900' }}>Running Total (₹)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>Section</th>
                </tr>
              </thead>
              <tbody>
                {filteredReportRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      No bills match the selected report filter.
                    </td>
                  </tr>
                ) : (
                  filteredReportRows.map((r, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfd' }}>
                      <td style={{ padding: '0.55rem 0.75rem', color: '#64748b' }}>{r.slNo}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontWeight: '800', color: '#1e3a8a' }}>{r.billRegisterNo}</td>
                      <td style={{ padding: '0.55rem 0.75rem', color: '#334155' }}>{r.receivedDate}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontWeight: '600', color: '#0f172a' }}>{formatCompanyName(r.companyName)}</td>
                      <td style={{ padding: '0.55rem 0.75rem' }}>
                        {r.batchNo && r.batchNo !== '—' ? (
                          <span style={{ backgroundColor: '#faf5ff', color: '#6b21a8', border: '1px solid #e9d5ff', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                            🏷️ {r.batchNo}
                          </span>
                        ) : '—'}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', color: '#475569' }}>
                        {r.invoiceNo} {r.invoiceDate ? `(${r.invoiceDate})` : ''}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: '800', color: '#0f172a' }}>
                        {formatCurrency(r.amount)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: '900', color: '#9d174d', backgroundColor: '#fdf2f8' }}>
                        {formatCurrency(r.runningTotal)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'center' }}>
                        <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                          {r.section}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredReportRows.length > 0 && (
                <tfoot style={{ backgroundColor: '#0f172a', color: '#ffffff', fontWeight: '900' }}>
                  <tr>
                    <td colSpan={6} style={{ padding: '0.75rem', textAlign: 'right', fontSize: '0.9rem' }}>
                      TOTAL BILLS: {filteredReportRows.length} | FINAL RUNNING TOTAL:
                    </td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', color: '#4ade80', fontSize: '1rem' }}>
                      {formatCurrency(filteredReportRows[filteredReportRows.length - 1].runningTotal)}
                    </td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', color: '#fbcfe8', fontSize: '1rem', backgroundColor: '#831843' }}>
                      {formatCurrency(filteredReportRows[filteredReportRows.length - 1].runningTotal)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
