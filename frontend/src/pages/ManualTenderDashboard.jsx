import React, { useState, useEffect, useRef, useMemo } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  Plus,
  Trash2,
  Save,
  Lock,
  Unlock,
  FileText,
  Eye,
  Download,
  Send,
  CheckCircle2,
  Award,
  Printer,
  X,
  Building2,
  Calendar,
  ShieldCheck,
} from 'lucide-react';
import {
  loadApprovedRateMasterList,
  upsertItemsToApprovedRateMaster,
} from '../utils/approvedRateMasterHelper';

const MANUAL_TENDER_STORAGE_KEY = 'ghvdm_manual_tenders_v1';
const HOSPITAL_AUTO_EMAIL = 'viruthachalamgh@gmail.com';

export const QUOTE_PERIOD_OPTIONS = [
  {
    value: 'Quote 1 (Jan – Mar)',
    shortQuote: 'Quote 1',
    quarterBadge: 'Quarter – 1 (Q1)',
    quarterKey: 'Q1',
    supplyPeriodTamil: (yr) => `01.01.${yr} முதல் 31.03.${yr} வரை`,
  },
  {
    value: 'Quote 2 (Apr – Jun)',
    shortQuote: 'Quote 2',
    quarterBadge: 'Quarter – 2 (Q2)',
    quarterKey: 'Q2',
    supplyPeriodTamil: (yr) => `01.04.${yr} முதல் 30.06.${yr} வரை`,
  },
  {
    value: 'Quote 3 (Jul – Sep)',
    shortQuote: 'Quote 3',
    quarterBadge: 'Quarter – 3 (Q3)',
    quarterKey: 'Q3',
    supplyPeriodTamil: (yr) => `01.07.${yr} முதல் 30.09.${yr} வரை`,
  },
  {
    value: 'Quote 4 (Oct – Dec)',
    shortQuote: 'Quote 4',
    quarterBadge: 'Quarter – 4 (Q4)',
    quarterKey: 'Q4',
    supplyPeriodTamil: (yr) => `01.10.${yr} முதல் 31.12.${yr} வரை`,
  },
];

function formatDotDate(dashOrSlashDate) {
  if (!dashOrSlashDate) return '01.11.2026';
  return String(dashOrSlashDate).trim().replace(/[-/]/g, '.');
}

function getTodayDashDate() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function extractCleanRefNo(rawRef) {
  if (!rawRef) return 'R.No.003/Quotation/M1/2026';
  return String(rawRef).split(/\s+Dated:/i)[0].trim();
}

function deriveSupplyOrderRefNo(quotationRef) {
  const clean = extractCleanRefNo(quotationRef);
  if (clean.includes('/Quotation/')) {
    return clean.replace(/^R\.No[:.]?/i, '').replace('/Quotation/', '/PO/');
  }
  return '004/PO/M1/2026';
}

export default function ManualTenderDashboard({
  forwardedTendersList = [],
  onOpenApprovedRateModal,
  onSyncApprovedMaster,
  showToast = (msg) => alert(msg),
}) {
  // Filter non-indent requirements forwarded by Chief Pharmacist
  const eligibleRequirements = useMemo(() => {
    const list = (forwardedTendersList || []).filter(
      (t) => t && !t.isDeleted && !t.isIndentRequisition && !String(t.originalRefNo || t.tenderFileNo || '').includes('/Indent/')
    );
    return list;
  }, [forwardedTendersList]);

  // Load persisted Manual Tender records
  const [manualTendersMap, setManualTendersMap] = useState(() => {
    try {
      const raw = localStorage.getItem(MANUAL_TENDER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  const [selectedRefId, setSelectedRefId] = useState(() => {
    return eligibleRequirements[0]?.id || 'DEFAULT_MANUAL_REF';
  });

  // Ensure selectedRefId stays valid when eligibleRequirements changes
  useEffect(() => {
    if (
      eligibleRequirements.length > 0 &&
      (!selectedRefId || (selectedRefId === 'DEFAULT_MANUAL_REF' && eligibleRequirements.length > 0) || !eligibleRequirements.some((r) => r.id === selectedRefId))
    ) {
      setSelectedRefId(eligibleRequirements[0].id);
    }
  }, [eligibleRequirements, selectedRefId]);

  const activeSourceTender = useMemo(() => {
    const found = eligibleRequirements.find((t) => t.id === selectedRefId);
    if (found) return found;
    // Fallback demo requirement matching the screenshot if no CP requirement is forwarded yet
    return {
      id: 'DEFAULT_MANUAL_REF',
      originalRefNo: 'R.No.003/Quotation/M1/2026',
      tenderFileNo: 'R.No.003/Quotation/M1/2026',
      wardName: 'Male Ward – 1 (M1)',
      fullWardName: 'Male Ward – 1 (M1)',
      category: 'Equipment & Hospital Supplies',
      requirementDate: '01-11-2026',
      items: [
        { id: 'm-item-1', itemName: 'HP Printer', unit: 'Nos', requiredQty: 2, tnmscRate: 0, oldRate: 5500 },
        { id: 'm-item-2', itemName: 'Canon Printer', unit: 'Nos', requiredQty: 2, tnmscRate: 0, oldRate: 6800 },
        { id: 'm-item-3', itemName: 'AFO Sheet', unit: 'Box', requiredQty: 1, tnmscRate: 0, oldRate: 1450 },
        { id: 'm-item-4', itemName: 'AF6 Sheet', unit: 'Box', requiredQty: 1, tnmscRate: 0, oldRate: 1950 },
        { id: 'm-item-5', itemName: 'Syringe 5 ml', unit: 'Nos', requiredQty: 100, tnmscRate: 7.5, oldRate: 8.0 },
        { id: 'm-item-6', itemName: 'Ores Powder', unit: 'Pkt', requiredQty: 50, tnmscRate: 18.0, oldRate: 20.0 },
      ],
    };
  }, [eligibleRequirements, selectedRefId]);

  // Build or retrieve current Manual Tender state for the selected Reference No.
  const currentManualRecord = useMemo(() => {
    const key = activeSourceTender.id;
    const saved = manualTendersMap[key];
    const sourceItems = (activeSourceTender.items || []).filter((it) => !it.removedByPharmacist);

    const mergedItems = sourceItems.map((srcIt, idx) => {
      const savedIt = saved?.items?.find(
        (s) => s.id === srcIt.id || String(s.itemName).toLowerCase() === String(srcIt.itemName).toLowerCase()
      );
      return {
        id: srcIt.id || `m-row-${idx + 1}`,
        slNo: idx + 1,
        itemName: srcIt.itemName || `Item ${idx + 1}`,
        unit: srcIt.unit || 'Nos',
        requiredQty: Number(srcIt.requiredQty ?? 1),
        tnmscRate: Number(savedIt?.tnmscRate ?? srcIt.tnmscRate ?? 0),
        oldRate: Number(savedIt?.oldRate ?? srcIt.oldRate ?? srcIt.marketRate ?? 0),
      };
    });

    const cleanRef = extractCleanRefNo(activeSourceTender.originalRefNo || activeSourceTender.tenderFileNo);

    return {
      refId: key,
      referenceNo: saved?.referenceNo || cleanRef,
      quotationPeriod: saved?.quotationPeriod || 'Quote 1 (Jan – Mar)',
      wardName: saved?.wardName || activeSourceTender.fullWardName || activeSourceTender.wardName || 'Male Ward – 1 (M1)',
      quotationDate: saved?.quotationDate || '01-11-2026',
      lastDateForReceipt: saved?.lastDateForReceipt || '10-11-2026',
      comparativeDate: saved?.comparativeDate || '11-11-2026',
      supplyOrderNo: saved?.supplyOrderNo || deriveSupplyOrderRefNo(cleanRef),
      supplyOrderDate: saved?.supplyOrderDate || '12-11-2026',
      signatoryDesignation: saved?.signatoryDesignation || 'CCSMO', // 'CCSMO' | 'WMO'
      companies: Array.isArray(saved?.companies) ? saved.companies : [],
      // ratesMap: { [companyId]: { [itemId]: numberOrString } }
      ratesMap: saved?.ratesMap && typeof saved.ratesMap === 'object' ? saved.ratesMap : {},
      isLocked: Boolean(saved?.isLocked),
      isFinalApproved: Boolean(saved?.isFinalApproved),
      unlockHistory: Array.isArray(saved?.unlockHistory) ? saved.unlockHistory : [],
      items: mergedItems,
    };
  }, [activeSourceTender, manualTendersMap]);

  const updateCurrentManualRecord = (updater) => {
    setManualTendersMap((prev) => {
      const current = prev[activeSourceTender.id] || currentManualRecord;
      const nextPatch = typeof updater === 'function' ? updater(current) : updater;
      const updatedRecord = { ...current, ...nextPatch, updatedAt: new Date().toISOString() };
      const nextMap = { ...prev, [activeSourceTender.id]: updatedRecord };
      try {
        localStorage.setItem(MANUAL_TENDER_STORAGE_KEY, JSON.stringify(nextMap));
      } catch {}
      return nextMap;
    });
  };

  // Add Company inputs (strict 10-character limit on Company Name as specified)
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyAddress, setNewCompanyAddress] = useState(
    'எண். 12, மருத்துவ உபகரணங்கள் விற்பனை மையம், அண்ணா சாலை, சென்னை – 600 002.'
  );
  const [newCompanyEmail, setNewCompanyEmail] = useState('');

  // Document Preview / PDF / Mail state
  const [activePreviewModal, setActivePreviewModal] = useState(null); // 'QUOTATION_LETTER' | 'COMPARATIVE_STATEMENT' | 'SUPPLY_ORDER' | null
  const [selectedQuotationCompanyId, setSelectedQuotationCompanyId] = useState('ALL');
  const [selectedSupplyOrderCompany, setSelectedSupplyOrderCompany] = useState('');
  const [recipientEmailOverride, setRecipientEmailOverride] = useState(HOSPITAL_AUTO_EMAIL);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const quotationLetterPrintRef = useRef(null);
  const comparativeStatementPrintRef = useRef(null);
  const supplyOrderPrintRef = useRef(null);

  // Active Quote Period details
  const activeQuoteOption = useMemo(() => {
    return (
      QUOTE_PERIOD_OPTIONS.find((o) => o.value === currentManualRecord.quotationPeriod) ||
      QUOTE_PERIOD_OPTIONS[0]
    );
  }, [currentManualRecord.quotationPeriod]);

  const refYear = useMemo(() => {
    const m = String(currentManualRecord.quotationDate || '').match(/(\d{4})/);
    return m ? m[1] : String(new Date().getFullYear());
  }, [currentManualRecord.quotationDate]);

  // Automatic L1 Calculation per item & overall summary
  const computedRows = useMemo(() => {
    const comps = currentManualRecord.companies || [];
    const rMap = currentManualRecord.ratesMap || {};

    return (currentManualRecord.items || []).map((item) => {
      let lowestRate = null;
      let winningCompany = null;
      const companyRates = {};

      comps.forEach((comp) => {
        const rawVal = rMap?.[comp.id]?.[item.id];
        const numVal = rawVal !== undefined && rawVal !== '' ? Number(rawVal) : NaN;
        companyRates[comp.id] = rawVal ?? '';
        if (!isNaN(numVal) && numVal > 0) {
          if (lowestRate === null || numVal < lowestRate) {
            lowestRate = numVal;
            winningCompany = comp;
          }
        }
      });

      const lineLowestTotal = lowestRate !== null ? lowestRate * Number(item.requiredQty || 0) : 0;

      return {
        ...item,
        companyRates,
        lowestRate,
        selectedCompanyName: winningCompany ? winningCompany.name : '—',
        selectedCompanyId: winningCompany ? winningCompany.id : null,
        lineLowestTotal,
      };
    });
  }, [currentManualRecord.items, currentManualRecord.companies, currentManualRecord.ratesMap]);

  const totalLowestQuotedAmount = useMemo(() => {
    return computedRows.reduce((sum, r) => sum + (r.lineLowestTotal || 0), 0);
  }, [computedRows]);

  // Group winning items by Selected Company for Supply Order generation
  const winningCompanyGroups = useMemo(() => {
    const map = new Map();
    computedRows.forEach((row) => {
      if (!row.selectedCompanyId || row.lowestRate === null) return;
      const compObj = (currentManualRecord.companies || []).find((c) => c.id === row.selectedCompanyId);
      const compName = compObj?.name || row.selectedCompanyName;
      if (!map.has(compName)) {
        map.set(compName, {
          companyId: row.selectedCompanyId,
          companyName: compName,
          address:
            compObj?.address ||
            'எண். 12, மருத்துவ உபகரணங்கள் விற்பனை மையம், அண்ணா சாலை, சென்னை – 600 002.',
          email: compObj?.email || '',
          items: [],
          totalAmount: 0,
        });
      }
      const grp = map.get(compName);
      const itemTotal = Number(row.lowestRate) * Number(row.requiredQty || 0);
      grp.items.push({
        ...row,
        approvedRate: Number(row.lowestRate),
        lineAmount: itemTotal,
      });
      grp.totalAmount += itemTotal;
    });
    return Array.from(map.values());
  }, [computedRows, currentManualRecord.companies]);

  const recommendedCompanyLabel = useMemo(() => {
    if (winningCompanyGroups.length === 0) return 'Pending Rate Entry';
    return winningCompanyGroups.map((g) => g.companyName).join(', ');
  }, [winningCompanyGroups]);

  // Keep selectedSupplyOrderCompany synced with winning companies
  useEffect(() => {
    if (
      winningCompanyGroups.length > 0 &&
      (!selectedSupplyOrderCompany || !winningCompanyGroups.some((g) => g.companyName === selectedSupplyOrderCompany))
    ) {
      setSelectedSupplyOrderCompany(winningCompanyGroups[0].companyName);
    }
  }, [winningCompanyGroups, selectedSupplyOrderCompany]);

  // Handlers
  const handleAddCompany = () => {
    const trimmed = newCompanyName.trim().slice(0, 10);
    if (!trimmed) {
      showToast('⚠️ தயவுசெய்து Company Name உள்ளிடவும் (அதிகபட்சம் 10 எழுத்துகள்).');
      return;
    }
    if (
      (currentManualRecord.companies || []).some(
        (c) => String(c.name).trim().toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      showToast(`⚠️ "${trimmed}" ஏற்கனவே சேர்க்கப்பட்டுள்ளது.`);
      return;
    }
    const nextIdx = (currentManualRecord.companies || []).length + 1;
    const newComp = {
      id: `mcomp-${Date.now()}-${nextIdx}`,
      label: `Company ${nextIdx}`,
      name: trimmed,
      address:
        newCompanyAddress.trim() ||
        'எண். 12, மருத்துவ உபகரணங்கள் விற்பனை மையம், அண்ணா சாலை, சென்னை – 600 002.',
      email: newCompanyEmail.trim(),
    };

    updateCurrentManualRecord((rec) => ({
      companies: [...(rec.companies || []), newComp],
    }));
    setNewCompanyName('');
    setNewCompanyEmail('');
    showToast(`✓ "${trimmed}" (${newComp.label}) Table-ல் சேர்க்கப்பட்டது!`);
  };

  const handleRemoveCompany = (companyId, companyName) => {
    if (currentManualRecord.isLocked) {
      showToast('🔒 Table Lock செய்யப்பட்டுள்ளது. மாற்றம் செய்ய Authorised Unlock பயன்படுத்தவும்.');
      return;
    }
    updateCurrentManualRecord((rec) => {
      const nextComps = (rec.companies || [])
        .filter((c) => c.id !== companyId)
        .map((c, idx) => ({ ...c, label: `Company ${idx + 1}` }));
      const nextRates = { ...(rec.ratesMap || {}) };
      delete nextRates[companyId];
      return {
        companies: nextComps,
        ratesMap: nextRates,
      };
    });
    showToast(`✓ "${companyName}" நீக்கப்பட்டது.`);
  };

  const handleRateChange = (companyId, itemId, value) => {
    if (currentManualRecord.isLocked) return;
    updateCurrentManualRecord((rec) => {
      const prevCompRates = rec.ratesMap?.[companyId] || {};
      return {
        ratesMap: {
          ...(rec.ratesMap || {}),
          [companyId]: {
            ...prevCompRates,
            [itemId]: value,
          },
        },
      };
    });
  };

  const handleSaveAndProceed = () => {
    if ((currentManualRecord.companies || []).length === 0) {
      showToast('⚠️ முதலில் குறைந்தது ஒரு நிறுவனத்தையாவது "Add Company" மூலம் சேர்க்கவும்.');
      return;
    }
    const hasAnyRate = computedRows.some((r) => r.lowestRate !== null && r.lowestRate > 0);
    if (!hasAnyRate) {
      showToast('⚠️ குறைந்தது ஒரு பொருளுக்காவது Company Rate பதிவு செய்யவும்.');
      return;
    }
    updateCurrentManualRecord({
      isLocked: true,
      savedAt: new Date().toISOString(),
    });
    showToast(
      `🔒 Save and Proceed முடிந்தது! Lowest Rate (L1: ₹${totalLowestQuotedAmount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}) கணக்கிடப்பட்டு அனைத்து Rate Input-களும் Lock செய்யப்பட்டன.`
    );
  };

  const handleAuthorisedUnlock = () => {
    const reason = window.prompt(
      'Authorised Unlock-க்கான காரணத்தை உள்ளிடவும் (Enter Authorisation Reason to Unlock Rate Inputs):',
      'Rate correction authorised by Officer'
    );
    if (reason === null) return;
    updateCurrentManualRecord((rec) => ({
      isLocked: false,
      unlockHistory: [
        {
          unlockedAt: new Date().toISOString(),
          reason: reason.trim() || 'Authorised Unlock',
        },
        ...(rec.unlockHistory || []),
      ],
    }));
    showToast('🔓 Authorised Unlock செய்யப்பட்டது! இப்போது Rate விவரங்களைத் திருத்தலாம்.');
  };

  const handleFinalApproveAndSyncMaster = () => {
    const validApprovedRows = computedRows.filter((r) => r.lowestRate !== null && r.lowestRate > 0);
    if (validApprovedRows.length === 0) {
      showToast('⚠️ Approved Rate List-ல் சேர்க்க முதலில் Company Rate உள்ளிட்டு Save and Proceed செய்யவும்.');
      return;
    }
    const itemsPayload = validApprovedRows.map((r) => ({
      itemName: r.itemName,
      unit: r.unit,
      approvedRate: r.lowestRate,
      companyName: r.selectedCompanyName,
      quotePeriod: currentManualRecord.quotationPeriod,
      referenceNo: currentManualRecord.referenceNo,
      category: activeSourceTender.category || 'MEDICINES',
      tenderMode: 'Manual Tender',
      qRates: {
        Q1: { rate: r.lowestRate, company: r.selectedCompanyName },
        Q2: { rate: r.lowestRate, company: r.selectedCompanyName },
        Q3: { rate: r.lowestRate, company: r.selectedCompanyName },
        Q4: { rate: r.lowestRate, company: r.selectedCompanyName },
      },
    }));

    const masterList = upsertItemsToApprovedRateMaster(itemsPayload, {
      quotePeriod: currentManualRecord.quotationPeriod,
      referenceNo: currentManualRecord.referenceNo,
      category: activeSourceTender.category || 'MEDICINES',
      tenderMode: 'Manual Tender',
    });

    updateCurrentManualRecord({
      isLocked: true,
      isFinalApproved: true,
      approvedAt: new Date().toISOString(),
    });

    if (typeof onSyncApprovedMaster === 'function') {
      onSyncApprovedMaster(masterList);
    }

    showToast(
      `🏆 கொள்முதல் அனுமதி மற்றும் ஒப்புதல் (Approved)! ${validApprovedRows.length} பொருட்கள் நிலையான 4-Digit Drug Code (0001, 0002...) உடன் Approved Rate List-ல் சேர்க்கப்பட்டன!`
    );
  };

  // PDF Download helper using html2canvas + jsPDF (supports multi-page letter cards cleanly)
  const handleDownloadElementAsPdf = async (elementRef, fileName, orientation = 'portrait', autoMailPayload = null) => {
    if (!elementRef?.current) return;
    if (autoMailPayload) {
      handleSendDocumentEmail(autoMailPayload);
    }
    try {
      setDownloadingPdf(true);
      const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 6;
      const usableW = pageWidth - margin * 2;
      const usableH = pageHeight - margin * 2;

      const pageElements = elementRef.current.querySelectorAll('[data-pdf-page="true"]');
      const targets = pageElements && pageElements.length > 0 ? Array.from(pageElements) : [elementRef.current];

      for (let i = 0; i < targets.length; i += 1) {
        if (i > 0) {
          pdf.addPage();
        }
        const canvas = await html2canvas(targets[i], {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        const imgH = (canvas.height * usableW) / canvas.width;

        if (imgH <= usableH) {
          pdf.addImage(imgData, 'PNG', margin, margin, usableW, imgH);
        } else {
          let heightLeft = imgH;
          let position = margin;
          pdf.addImage(imgData, 'PNG', margin, position, usableW, imgH);
          heightLeft -= usableH;
          while (heightLeft > 0) {
            position = heightLeft - imgH + margin;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', margin, position, usableW, imgH);
            heightLeft -= usableH;
          }
        }
      }

      pdf.save(fileName);
      showToast(`✓ PDF Downloaded: ${fileName} (நகல் ${HOSPITAL_AUTO_EMAIL}-க்கு அனுப்பப்பட்டது)`);
    } catch (err) {
      console.error('PDF generation error:', err);
      showToast('⚠️ PDF தயாரிப்பதில் பிழை ஏற்பட்டது.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Automatic Email Dispatch helper using /api/send-etender-email (Always sends copy to viruthachalamgh@gmail.com without prompt)
  const executeEmailSend = async (toEmail, docType, subject, htmlBody) => {
    try {
      setSendingEmail(true);
      const resp = await fetch('/api/send-etender-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail,
          subject,
          html: htmlBody,
          text: subject,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.success !== false) {
        showToast(`✓ ${docType} நகல் ஆட்டோமேட்டிக்காக ${toEmail}-க்கு Mail அனுப்பப்பட்டது!`);
      } else {
        showToast(`⚠️ Mail அனுப்புவதில் சிக்கல்: ${data.error || 'Please check email configuration'}`);
      }
    } catch (err) {
      console.error('Failed to send email:', err);
      showToast('⚠️ Mail சேவையகத்தைத் தொடர்பு கொள்ள முடியவில்லை.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendDocumentEmail = async ({ docType, subject, htmlBody, defaultToEmail }) => {
    const recipients = new Set([HOSPITAL_AUTO_EMAIL]);
    const customEmail = (recipientEmailOverride || '').trim();
    const companyEmail = (defaultToEmail || '').trim();
    if (customEmail && customEmail.includes('@')) recipients.add(customEmail);
    if (companyEmail && companyEmail.includes('@')) recipients.add(companyEmail);

    const recipientList = Array.from(recipients).join(', ');
    return executeEmailSend(recipientList, docType, subject, htmlBody);
  };

  const masterApprovedList = useMemo(() => {
    return loadApprovedRateMasterList();
  }, [currentManualRecord.isFinalApproved, manualTendersMap]);

  // Signatory text for Quotation Request Letter (Strictly ONLY ONE officer as selected)
  const quotationSignatoryTamil =
    currentManualRecord.signatoryDesignation === 'WMO'
      ? 'வார்டு மருத்துவ அலுவலர்,'
      : 'முதன்மை குடிமை மருத்துவ அலுவலர்,';

  const companiesForQuotationLetter = useMemo(() => {
    const all = currentManualRecord.companies || [];
    if (all.length === 0) {
      return [
        {
          id: 'sample-comp',
          name: 'Medi Search',
          address: 'No. 12, மருத்துவ உபகரணங்கள் விற்பனை மையம், அண்ணா சாலை, சென்னை – 600 002.',
          email: '',
        },
      ];
    }
    if (selectedQuotationCompanyId === 'ALL') return all;
    return all.filter((c) => c.id === selectedQuotationCompanyId);
  }, [currentManualRecord.companies, selectedQuotationCompanyId]);

  const activeSupplyOrderGroup = useMemo(() => {
    if (winningCompanyGroups.length === 0) {
      return {
        companyName: currentManualRecord.companies?.[0]?.name || 'Medi Search',
        address:
          currentManualRecord.companies?.[0]?.address ||
          'எண். 12, மருத்துவ உபகரணங்கள் விற்பனை மையம், அண்ணா சாலை, சென்னை – 600 002.',
        email: currentManualRecord.companies?.[0]?.email || '',
        items: computedRows.map((r) => ({
          ...r,
          approvedRate: r.lowestRate || r.oldRate || 0,
          lineAmount: (r.lowestRate || r.oldRate || 0) * Number(r.requiredQty || 0),
        })),
        totalAmount: computedRows.reduce(
          (s, r) => s + (r.lowestRate || r.oldRate || 0) * Number(r.requiredQty || 0),
          0
        ),
      };
    }
    return (
      winningCompanyGroups.find((g) => g.companyName === selectedSupplyOrderCompany) ||
      winningCompanyGroups[0]
    );
  }, [winningCompanyGroups, selectedSupplyOrderCompany, currentManualRecord.companies, computedRows]);

  // Open preview modal AND automatically dispatch email copy to viruthachalamgh@gmail.com immediately on click
  const handleOpenDocumentAndAutoEmail = (modalType) => {
    setActivePreviewModal(modalType);
    setTimeout(() => {
      if (modalType === 'QUOTATION_LETTER') {
        const companyEmails = companiesForQuotationLetter
          .map((c) => (c.email || '').trim())
          .filter(Boolean)
          .join(', ');
        handleSendDocumentEmail({
          docType: 'Quotation Request Letter (விலைப்புள்ளி கோரும் கடிதம்)',
          subject: `[GH Virudhachalam] விலைப்புள்ளி கோரும் கடிதம் – ${currentManualRecord.referenceNo}`,
          htmlBody: quotationLetterPrintRef.current?.innerHTML || '<p>Quotation Request Letter</p>',
          defaultToEmail: companyEmails,
        });
      } else if (modalType === 'COMPARATIVE_STATEMENT') {
        handleSendDocumentEmail({
          docType: 'Comparative Statement',
          subject: `[GH Virudhachalam] Comparative Statement – ${currentManualRecord.referenceNo}`,
          htmlBody: comparativeStatementPrintRef.current?.innerHTML || '<p>Comparative Statement</p>',
          defaultToEmail: '',
        });
      } else if (modalType === 'SUPPLY_ORDER') {
        handleSendDocumentEmail({
          docType: 'Supply Order Letter (பொருள் வழங்க உத்தரவு)',
          subject: `[GH Virudhachalam] பொருள் வழங்க உத்தரவு (Supply Order) – ${currentManualRecord.supplyOrderNo}`,
          htmlBody: supplyOrderPrintRef.current?.innerHTML || '<p>Supply Order Letter</p>',
          defaultToEmail: activeSupplyOrderGroup.email || '',
        });
      }
    }, 80);
  };

  // Renderers for the 3 Official Printable Templates
  const renderComparativeStatementTemplate = (refProp = null) => (
    <div
      ref={refProp}
      data-pdf-page="true"
      style={{
        backgroundColor: '#ffffff',
        border: '2.5px solid #052e5c',
        borderRadius: '14px',
        overflow: 'hidden',
        fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
        color: '#0f172a',
        boxShadow: '0 4px 18px rgba(5, 46, 92, 0.1)',
      }}
    >
      {/* Top Dark Navy Banner matching Screenshot 1 */}
      <div
        style={{
          backgroundColor: '#052e5c',
          background: 'linear-gradient(90deg, #04244b 0%, #0b3b75 50%, #04244b 100%)',
          color: '#ffffff',
          padding: '0.85rem 1.35rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          position: 'relative',
        }}
      >
        {/* Left Emblem */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '27px',
              backgroundColor: '#ffffff',
              border: '2px solid #facc15',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
              flexShrink: 0,
            }}
          >
            <img
              src="/tn-emblem.png"
              alt="TN Emblem"
              style={{ width: '44px', height: '44px', objectFit: 'contain' }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        </div>

        {/* Center Title & Comparative Statement Pill */}
        <div style={{ textAlign: 'center', flex: 1 }}>
          <div
            style={{
              fontSize: '1.45rem',
              fontWeight: '900',
              letterSpacing: '0.03em',
              fontFamily: 'Georgia, serif',
              textTransform: 'uppercase',
              color: '#ffffff',
            }}
          >
            GOVERNMENT HOSPITAL, VIRUDHACHALAM
          </div>
          <div
            style={{
              fontSize: '0.95rem',
              fontWeight: '800',
              letterSpacing: '0.05em',
              color: '#e2e8f0',
              marginTop: '2px',
            }}
          >
            CUDDALORE DISTRICT
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '6px' }}>
            <div
              style={{
                backgroundColor: '#fce7f3',
                color: '#be185d',
                padding: '5px 28px',
                borderRadius: '16px',
                fontWeight: '900',
                fontSize: '1.05rem',
                letterSpacing: '0.04em',
                border: '2px solid #f9a8d4',
                textAlign: 'center',
              }}
            >
              COMPARATIVE STATEMENT
            </div>
          </div>
        </div>

        {/* Right Badge: Manual Tender */}
        <div style={{ flexShrink: 0 }}>
          <span
            style={{
              backgroundColor: '#f3e8ff',
              color: '#3b0764',
              padding: '7px 18px',
              borderRadius: '10px',
              fontWeight: '900',
              fontSize: '0.98rem',
              border: '1.5px solid #d8b4fe',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
            }}
          >
            Manual Tender
          </span>
        </div>
      </div>

      {/* Top Info Bar: Left (List Boxes) & Right (Typing Dates) */}
      <div
        style={{
          padding: '0.9rem 1.25rem',
          backgroundColor: '#f8fafc',
          borderBottom: '2px solid #cbd5e1',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '1rem 2rem',
        }}
      >
        {/* Left Column: Reference No (List Box), Quotation Period (List Box), Ward */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '155px 14px 1fr',
              alignItems: 'center',
              backgroundColor: '#e0f2fe',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #bae6fd',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '0.86rem', color: '#0f172a' }}>Reference No.</span>
            <span style={{ fontWeight: '900' }}>:</span>
            {refProp ? (
              <span style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>
                {currentManualRecord.referenceNo}
              </span>
            ) : (
              <select
                value={selectedRefId}
                onChange={(e) => setSelectedRefId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '5px',
                  border: '1.5px solid #0284c7',
                  fontWeight: '800',
                  fontSize: '0.84rem',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                }}
              >
                {eligibleRequirements.length > 0 ? (
                  eligibleRequirements.map((req) => {
                    const cleanR = extractCleanRefNo(req.originalRefNo || req.tenderFileNo);
                    return (
                      <option key={req.id} value={req.id}>
                        {cleanR} — {req.wardName || 'Ward'}
                      </option>
                    );
                  })
                ) : (
                  <option value="DEFAULT_MANUAL_REF">{currentManualRecord.referenceNo}</option>
                )}
              </select>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '155px 14px 1fr',
              alignItems: 'center',
              backgroundColor: '#e0f2fe',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #bae6fd',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '0.86rem', color: '#0f172a' }}>Quotation Period</span>
            <span style={{ fontWeight: '900' }}>:</span>
            {refProp ? (
              <span style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>
                {currentManualRecord.quotationPeriod}
              </span>
            ) : (
              <select
                value={currentManualRecord.quotationPeriod}
                disabled={currentManualRecord.isLocked}
                onChange={(e) => updateCurrentManualRecord({ quotationPeriod: e.target.value })}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '5px',
                  border: '1.5px solid #0284c7',
                  fontWeight: '800',
                  fontSize: '0.84rem',
                  backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
                  color: '#0f172a',
                }}
              >
                {QUOTE_PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '155px 14px 1fr',
              alignItems: 'center',
              backgroundColor: '#e0f2fe',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #bae6fd',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '0.86rem', color: '#0f172a' }}>Ward</span>
            <span style={{ fontWeight: '900' }}>:</span>
            <span style={{ fontWeight: '800', fontSize: '0.86rem', color: '#0f172a' }}>
              {currentManualRecord.wardName}
            </span>
          </div>
        </div>

        {/* Right Column: Quotation Date, Last Date for Receipt of Quotation, Comparative Date (Typing) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '235px 14px 1fr',
              alignItems: 'center',
              backgroundColor: '#e0f2fe',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #bae6fd',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '0.86rem', color: '#0f172a' }}>Quotation Date</span>
            <span style={{ fontWeight: '900' }}>:</span>
            {refProp ? (
              <span style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>
                {currentManualRecord.quotationDate}
              </span>
            ) : (
              <input
                type="text"
                placeholder="DD-MM-YYYY"
                disabled={currentManualRecord.isLocked}
                value={currentManualRecord.quotationDate}
                onChange={(e) => updateCurrentManualRecord({ quotationDate: e.target.value })}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '5px',
                  border: '1.5px solid #0284c7',
                  fontWeight: '800',
                  fontSize: '0.84rem',
                  boxSizing: 'border-box',
                  backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
                }}
              />
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '235px 14px 1fr',
              alignItems: 'center',
              backgroundColor: '#e0f2fe',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #bae6fd',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '0.86rem', color: '#0f172a' }}>
              Last Date for Receipt of Quotation
            </span>
            <span style={{ fontWeight: '900' }}>:</span>
            {refProp ? (
              <span style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>
                {currentManualRecord.lastDateForReceipt}
              </span>
            ) : (
              <input
                type="text"
                placeholder="DD-MM-YYYY"
                disabled={currentManualRecord.isLocked}
                value={currentManualRecord.lastDateForReceipt}
                onChange={(e) => updateCurrentManualRecord({ lastDateForReceipt: e.target.value })}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '5px',
                  border: '1.5px solid #0284c7',
                  fontWeight: '800',
                  fontSize: '0.84rem',
                  boxSizing: 'border-box',
                  backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
                }}
              />
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '235px 14px 1fr',
              alignItems: 'center',
              backgroundColor: '#e0f2fe',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #bae6fd',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '0.86rem', color: '#0f172a' }}>Comparative Date</span>
            <span style={{ fontWeight: '900' }}>:</span>
            {refProp ? (
              <span style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>
                {currentManualRecord.comparativeDate}
              </span>
            ) : (
              <input
                type="text"
                placeholder="DD-MM-YYYY"
                disabled={currentManualRecord.isLocked}
                value={currentManualRecord.comparativeDate}
                onChange={(e) => updateCurrentManualRecord({ comparativeDate: e.target.value })}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  borderRadius: '5px',
                  border: '1.5px solid #0284c7',
                  fontWeight: '800',
                  fontSize: '0.84rem',
                  boxSizing: 'border-box',
                  backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Main Comparative Statement Table */}
      <div style={{ padding: '0.9rem 1.1rem', overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '0.85rem',
            border: '2px solid #052e5c',
          }}
        >
          <thead>
            <tr>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#052e5c',
                  color: '#ffffff',
                  padding: '8px 6px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '48px',
                  fontWeight: '900',
                }}
              >
                Sl.
                <br />
                No.
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#052e5c',
                  color: '#ffffff',
                  padding: '8px 10px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  minWidth: '150px',
                  fontWeight: '900',
                }}
              >
                Item Name
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#052e5c',
                  color: '#ffffff',
                  padding: '8px 6px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '65px',
                  fontWeight: '900',
                }}
              >
                Unit
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#052e5c',
                  color: '#ffffff',
                  padding: '8px 6px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '78px',
                  fontWeight: '900',
                }}
              >
                Required
                <br />
                Qty.
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#6b21a8',
                  color: '#ffffff',
                  padding: '8px 8px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '88px',
                  fontWeight: '900',
                }}
              >
                TNMSC
                <br />
                Rate (₹)
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#78350f',
                  color: '#ffffff',
                  padding: '8px 8px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '88px',
                  fontWeight: '900',
                }}
              >
                Old
                <br />
                Rate (₹)
              </th>
              <th
                colSpan={Math.max(1, (currentManualRecord.companies || []).length)}
                style={{
                  backgroundColor: '#052e5c',
                  color: '#ffffff',
                  padding: '7px 10px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  fontWeight: '900',
                  fontSize: '0.9rem',
                }}
              >
                Quoted Rate by Companies (₹)
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#166534',
                  color: '#ffffff',
                  padding: '8px 8px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '96px',
                  fontWeight: '900',
                }}
              >
                Lowest
                <br />
                Rate (₹)
              </th>
              <th
                rowSpan={2}
                style={{
                  backgroundColor: '#facc15',
                  color: '#0f172a',
                  padding: '8px 10px',
                  border: '1px solid #475569',
                  textAlign: 'center',
                  width: '125px',
                  fontWeight: '900',
                }}
              >
                Selected
                <br />
                Company
              </th>
            </tr>
            <tr>
              {(currentManualRecord.companies || []).length === 0 ? (
                <th
                  style={{
                    backgroundColor: '#0b4f8a',
                    color: '#ffffff',
                    padding: '6px 10px',
                    border: '1px solid #475569',
                    textAlign: 'center',
                    fontSize: '0.78rem',
                    fontWeight: '800',
                  }}
                >
                  Add Company Above (Company 1, Company 2...)
                </th>
              ) : (
                (currentManualRecord.companies || []).map((comp, cIdx) => (
                  <th
                    key={comp.id}
                    style={{
                      backgroundColor: '#0b4f8a',
                      color: '#ffffff',
                      padding: '6px 8px',
                      border: '1px solid #475569',
                      textAlign: 'center',
                      minWidth: '105px',
                      fontWeight: '800',
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', color: '#bae6fd', fontWeight: '700' }}>
                      Company {cIdx + 1}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        marginTop: '1px',
                      }}
                    >
                      <span style={{ fontSize: '0.84rem', fontWeight: '900' }}>{comp.name}</span>
                      {!refProp && !currentManualRecord.isLocked && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCompany(comp.id, comp.name)}
                          title={`Remove ${comp.name}`}
                          style={{
                            backgroundColor: '#ef4444',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            padding: '1px 5px',
                            fontSize: '0.66rem',
                            fontWeight: '900',
                            cursor: 'pointer',
                            lineHeight: 1.2,
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody>
            {computedRows.map((row, idx) => (
              <tr
                key={row.id}
                style={{
                  backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                }}
              >
                {/* Read-Only Item Columns */}
                <td
                  style={{
                    padding: '7px 6px',
                    border: '1px solid #64748b',
                    textAlign: 'center',
                    fontWeight: '800',
                  }}
                >
                  {idx + 1}
                </td>
                <td
                  style={{
                    padding: '7px 10px',
                    border: '1px solid #64748b',
                    fontWeight: '900',
                    color: '#0f172a',
                  }}
                >
                  {row.itemName}
                </td>
                <td
                  style={{
                    padding: '7px 6px',
                    border: '1px solid #64748b',
                    textAlign: 'center',
                    fontWeight: '700',
                  }}
                >
                  {row.unit}
                </td>
                <td
                  style={{
                    padding: '7px 6px',
                    border: '1px solid #64748b',
                    textAlign: 'center',
                    fontWeight: '900',
                  }}
                >
                  {row.requiredQty}
                </td>
                <td
                  style={{
                    padding: '7px 8px',
                    border: '1px solid #64748b',
                    textAlign: 'right',
                    fontWeight: '700',
                    backgroundColor: '#faf5ff',
                  }}
                >
                  {Number(row.tnmscRate) > 0 ? Number(row.tnmscRate).toFixed(2) : '—'}
                </td>
                <td
                  style={{
                    padding: '7px 8px',
                    border: '1px solid #64748b',
                    textAlign: 'right',
                    fontWeight: '700',
                    backgroundColor: '#fff7ed',
                  }}
                >
                  {Number(row.oldRate) > 0
                    ? Number(row.oldRate).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : '0'}
                </td>

                {/* Dynamic Company Rate Columns */}
                {(currentManualRecord.companies || []).length === 0 ? (
                  <td
                    style={{
                      padding: '7px 8px',
                      border: '1px solid #64748b',
                      textAlign: 'center',
                      color: '#94a3b8',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                    }}
                  >
                    —
                  </td>
                ) : (
                  (currentManualRecord.companies || []).map((comp) => {
                    const val = row.companyRates[comp.id];
                    const numVal = val !== '' && val !== undefined ? Number(val) : NaN;
                    const isL1Cell =
                      !isNaN(numVal) &&
                      numVal > 0 &&
                      row.lowestRate !== null &&
                      numVal === row.lowestRate;

                    return (
                      <td
                        key={comp.id}
                        style={{
                          padding: '5px 6px',
                          border: '1px solid #64748b',
                          textAlign: 'right',
                          backgroundColor: isL1Cell ? '#bbf7d0' : '#ffffff',
                          fontWeight: isL1Cell ? '900' : '700',
                        }}
                      >
                        {refProp || currentManualRecord.isLocked ? (
                          <span
                            style={{
                              display: 'block',
                              padding: '2px 4px',
                              fontWeight: isL1Cell ? '900' : '700',
                              color: isL1Cell ? '#064e3b' : '#0f172a',
                            }}
                          >
                            {!isNaN(numVal) && numVal > 0
                              ? numVal.toLocaleString('en-IN', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })
                              : '—'}
                          </span>
                        ) : (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={val}
                            onChange={(e) => handleRateChange(comp.id, row.id, e.target.value)}
                            style={{
                              width: '100%',
                              padding: '5px 6px',
                              borderRadius: '4px',
                              border: isL1Cell ? '2px solid #16a34a' : '1px solid #94a3b8',
                              backgroundColor: isL1Cell ? '#dcfce7' : '#ffffff',
                              fontWeight: isL1Cell ? '900' : '700',
                              color: '#0f172a',
                              textAlign: 'right',
                              fontSize: '0.84rem',
                              boxSizing: 'border-box',
                            }}
                          />
                        )}
                      </td>
                    );
                  })
                )}

                {/* Lowest Rate (Green) */}
                <td
                  style={{
                    padding: '7px 8px',
                    border: '1px solid #64748b',
                    textAlign: 'right',
                    backgroundColor: '#bbf7d0',
                    color: '#064e3b',
                    fontWeight: '900',
                  }}
                >
                  {row.lowestRate !== null
                    ? row.lowestRate.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : '—'}
                </td>

                {/* Selected Company */}
                <td
                  style={{
                    padding: '7px 8px',
                    border: '1px solid #64748b',
                    textAlign: 'center',
                    backgroundColor: '#fef9c3',
                    color: '#0f172a',
                    fontWeight: '900',
                  }}
                >
                  {row.selectedCompanyName}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Total Lowest Quoted Amount & Recommended Company Bar (Yellow Highlights) */}
        <div
          style={{
            marginTop: '0.75rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            border: '1.5px solid #94a3b8',
            borderRadius: '10px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              backgroundColor: '#fce7f3',
              padding: '0.65rem 1.1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              borderRight: '2px solid #be185d',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '1rem', color: '#831843' }}>
              Total Lowest Quoted Amount (₹) :
            </span>
            <span
              style={{
                backgroundColor: '#facc15',
                color: '#991b1b',
                padding: '5px 18px',
                borderRadius: '8px',
                fontWeight: '900',
                fontSize: '1.12rem',
                border: '1.5px solid #eab308',
                boxShadow: '0 2px 4px rgba(0,0,0,0.08)',
              }}
            >
              ₹{' '}
              {totalLowestQuotedAmount.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>

          <div
            style={{
              backgroundColor: '#dbeafe',
              padding: '0.65rem 1.1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <span style={{ fontWeight: '900', fontSize: '1rem', color: '#1e3a8a' }}>
              Recommended Company :
            </span>
            <span
              style={{
                backgroundColor: '#facc15',
                color: '#be185d',
                padding: '5px 22px',
                borderRadius: '8px',
                fontWeight: '900',
                fontSize: '1.1rem',
                border: '1.5px solid #eab308',
                boxShadow: '0 2px 4px rgba(0,0,0,0.08)',
              }}
            >
              {recommendedCompanyLabel}
            </span>
          </div>
        </div>

        {/* Bottom Remarks & 5 Signature Boxes matching Screenshot 1 */}
        <div
          style={{
            marginTop: '0.85rem',
            display: 'grid',
            gridTemplateColumns: '1fr 1.45fr',
            gap: '0.85rem',
            alignItems: 'stretch',
          }}
        >
          {/* Left Remarks Box */}
          <div
            style={{
              backgroundColor: '#f3e8ff',
              border: '1.5px solid #c084fc',
              borderRadius: '10px',
              padding: '0.7rem 1rem',
              fontSize: '0.8rem',
              lineHeight: 1.55,
            }}
          >
            <div style={{ fontWeight: '900', fontSize: '0.92rem', color: '#1e1b4b', marginBottom: '4px' }}>
              Remarks :
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700' }}>
              <span style={{ color: '#16a34a', fontWeight: '900' }}>✔</span>
              <span>
                The lowest rate for each item has been indicated in <strong>Green</strong>.
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700' }}>
              <span style={{ color: '#16a34a', fontWeight: '900' }}>✔</span>
              <span>
                The overall lowest quoted amount is{' '}
                <strong>
                  ₹{' '}
                  {totalLowestQuotedAmount.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
                .
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700' }}>
              <span style={{ color: '#16a34a', fontWeight: '900' }}>✔</span>
              <span>
                The supply order may be placed with <strong>M/s. {recommendedCompanyLabel}</strong> for the above
                items.
              </span>
            </div>
          </div>

          {/* Right 5 Official Signature Boxes */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              border: '1.5px solid #94a3b8',
              borderRadius: '10px',
              overflow: 'hidden',
              backgroundColor: '#faf5ff',
            }}
          >
            {[
              'Tender Assistant',
              'Chief Pharmacist',
              'Hospital Superintendent',
              'JAO',
              'Chief Civil Surgeon / Medical Officer',
            ].map((sigTitle, sIdx) => (
              <div
                key={sigTitle}
                style={{
                  borderRight: sIdx < 4 ? '1px solid #94a3b8' : 'none',
                  padding: '2.2rem 0.35rem 0.55rem',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  textAlign: 'center',
                  fontWeight: '900',
                  fontSize: '0.74rem',
                  color: '#1e3a8a',
                }}
              >
                {sigTitle}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  // Template 2: Tamil Quotation Request Letter (விலைப்புள்ளி கோரும் கடிதம்) matching Screenshot 4
  const renderQuotationRequestLetterTemplate = (refProp = null) => (
    <div
      ref={refProp}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        maxWidth: '794px',
        margin: '0 auto',
      }}
    >
      {companiesForQuotationLetter.map((comp, cIdx) => (
        <div
          key={comp.id || cIdx}
          data-pdf-page="true"
          style={{
            backgroundColor: '#ffffff',
            border: '2.5px solid #052e5c',
            borderRadius: '14px',
            overflow: 'hidden',
            fontFamily: "'Noto Sans Tamil', 'Latha', 'Segoe UI', sans-serif",
            color: '#0f172a',
            boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
          }}
        >
          {/* Top Navy Header */}
          <div
            style={{
              backgroundColor: '#052e5c',
              background: 'linear-gradient(180deg, #04244b 0%, #0b3b75 100%)',
              color: '#ffffff',
              padding: '1rem 1.25rem',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '1.4rem', fontWeight: '900', color: '#ffffff' }}>
              அரசு மருத்துவமனை, விருத்தாசலம்
            </div>
            <div style={{ fontSize: '1rem', fontWeight: '800', color: '#e2e8f0', marginTop: '2px' }}>
              கடலூர் மாவட்டம்
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
              <div
                style={{
                  backgroundColor: '#831843',
                  color: '#ffffff',
                  padding: '8px 34px',
                  borderRadius: '18px',
                  border: '2.5px solid #f9a8d4',
                  fontWeight: '900',
                  textAlign: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                }}
              >
                <div style={{ fontSize: '1.12rem', color: '#ffffff', lineHeight: 1.3 }}>
                  விலைப்புள்ளி கோரும் கடிதம்
                </div>
                <div style={{ fontSize: '0.9rem', color: '#fce7f3', lineHeight: 1.3, marginTop: '2px' }}>
                  (Quotation Request Letter)
                </div>
              </div>
            </div>
          </div>

          <div style={{ padding: '1.15rem 1.5rem' }}>
            {/* Ref No & Date Row */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '2px solid #1e3a8a',
                paddingBottom: '0.55rem',
                marginBottom: '0.9rem',
                fontWeight: '900',
                fontSize: '0.95rem',
                color: '#0b3558',
              }}
            >
              <span>ந.க.எண் : {currentManualRecord.referenceNo.replace(/^R\.No[:.]?/i, '')}</span>
              <span>நாள் : {formatDotDate(currentManualRecord.quotationDate)}</span>
            </div>

            {/* Recipient (பெறுநர்) */}
            <div style={{ marginBottom: '0.9rem' }}>
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: '#e0f2fe',
                  color: '#0b3558',
                  padding: '3px 14px',
                  borderRadius: '12px',
                  fontWeight: '900',
                  fontSize: '0.9rem',
                  marginBottom: '6px',
                }}
              >
                பெறுநர் :
              </span>
              <div style={{ paddingLeft: '1.5rem', lineHeight: 1.55, fontSize: '0.92rem', fontWeight: '700' }}>
                <div style={{ fontWeight: '900', color: '#0b3558', fontSize: '1rem' }}>{comp.name},</div>
                <div>நிறுவனத்தின் உரிமையாளர் / மேலாளர் அவர்கள்,</div>
                <div>
                  {comp.address ||
                    'No. 12, மருத்துவ உபகரணங்கள் விற்பனை மையம், அண்ணா சாலை, சென்னை – 600 002.'}
                </div>
              </div>
            </div>

            {/* Subject (பொருள்) */}
            <div
              style={{
                backgroundColor: '#dbeafe',
                border: '1px solid #93c5fd',
                borderRadius: '10px',
                padding: '0.65rem 1rem',
                marginBottom: '0.95rem',
                fontSize: '0.9rem',
                fontWeight: '800',
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: '#0b3558' }}>பொருள் : </strong>
              அரசு மருத்துவமனை, விருத்தாசலம் – மருத்துவமனைத் தேவைக்கான பொருட்கள் கொள்முதல் செய்வது – விலைப்புள்ளி
              கோருதல் – தொடர்பாக. ({activeQuoteOption.quarterBadge})
            </div>

            {/* Body Paragraph with Yellow Highlighted Last Date */}
            <p
              style={{
                textIndent: '2rem',
                fontSize: '0.92rem',
                lineHeight: 1.75,
                fontWeight: '700',
                textAlign: 'justify',
                margin: '0 0 1rem 0',
              }}
            >
              அரசு மருத்துவமனை, விருத்தாசலத்தில் கீழ்க்கண்ட பொருட்கள் கொள்முதல் செய்யப்பட உள்ளதால், தாங்கள்
              வழங்கக்கூடிய குறைந்தபட்ச விலைப்புள்ளியினை{' '}
              <span
                style={{
                  backgroundColor: '#facc15',
                  color: '#991b1b',
                  padding: '2px 10px',
                  borderRadius: '6px',
                  fontWeight: '900',
                }}
              >
                {formatDotDate(currentManualRecord.lastDateForReceipt)}
              </span>{' '}
              தேதிக்குள் இம்மருத்துவமனைக்கு அனுப்பி வைக்குமாறு கேட்டுக் கொள்ளப்படுகிறது.
            </p>

            {/* Section Pill: தேவையான பொருட்களின் விவரம் */}
            <div style={{ textAlign: 'center', marginBottom: '0.65rem' }}>
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: '#9d174d',
                  color: '#ffffff',
                  padding: '5px 24px',
                  borderRadius: '14px',
                  fontWeight: '900',
                  fontSize: '0.92rem',
                }}
              >
                தேவையான பொருட்களின் விவரம்
              </span>
            </div>

            {/* 4-Column Items Table */}
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.88rem',
                marginBottom: '1rem',
                border: '1.5px solid #052e5c',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: '#052e5c', color: '#ffffff' }}>
                  <th style={{ padding: '8px', border: '1px solid #475569', width: '70px', textAlign: 'center' }}>
                    வ.எண்.
                  </th>
                  <th style={{ padding: '8px 12px', border: '1px solid #475569', textAlign: 'center' }}>
                    பொருளின் பெயர்
                  </th>
                  <th style={{ padding: '8px', border: '1px solid #475569', width: '110px', textAlign: 'center' }}>
                    அலகு
                  </th>
                  <th style={{ padding: '8px', border: '1px solid #475569', width: '150px', textAlign: 'center' }}>
                    தேவையான அளவு
                  </th>
                </tr>
              </thead>
              <tbody>
                {(currentManualRecord.items || []).map((it, idx) => (
                  <tr
                    key={it.id}
                    style={{ backgroundColor: idx % 2 === 0 ? '#e0f2fe' : '#ffffff' }}
                  >
                    <td
                      style={{
                        padding: '7px 8px',
                        border: '1px solid #64748b',
                        textAlign: 'center',
                        fontWeight: '900',
                      }}
                    >
                      {idx + 1}
                    </td>
                    <td
                      style={{
                        padding: '7px 12px',
                        border: '1px solid #64748b',
                        fontWeight: '900',
                      }}
                    >
                      {it.itemName}
                    </td>
                    <td
                      style={{
                        padding: '7px 8px',
                        border: '1px solid #64748b',
                        textAlign: 'center',
                        fontWeight: '800',
                      }}
                    >
                      {it.unit}
                    </td>
                    <td
                      style={{
                        padding: '7px 8px',
                        border: '1px solid #64748b',
                        textAlign: 'center',
                        fontWeight: '900',
                      }}
                    >
                      {it.requiredQty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Footer Instruction */}
            <p
              style={{
                fontSize: '0.88rem',
                fontWeight: '800',
                lineHeight: 1.6,
                margin: '0 0 1.35rem 0',
              }}
            >
              மேற்கண்ட பொருட்களுக்கான விலைப்புள்ளியில் பொருளின் விலை, வரிகள் மற்றும் இதர கட்டண விவரங்களைத்
              தெளிவாகக் குறிப்பிடுமாறு கேட்டுக் கொள்ளப்படுகிறது.
            </p>

            {/* Signatory Block — Strictly ONLY the selected officer designation */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <div style={{ textAlign: 'center', minWidth: '290px' }}>
                <div style={{ fontWeight: '900', fontSize: '0.92rem', marginBottom: '0.5rem' }}>இப்படிக்கு,</div>
                <div
                  style={{
                    backgroundColor: '#dbeafe',
                    color: '#0b3558',
                    padding: '5px 16px',
                    borderRadius: '14px',
                    fontWeight: '900',
                    fontSize: '0.92rem',
                    display: 'inline-block',
                    marginBottom: '4px',
                  }}
                >
                  {quotationSignatoryTamil}
                </div>
                <div style={{ fontWeight: '800', fontSize: '0.88rem' }}>அரசு மருத்துவமனை,</div>
                <div style={{ fontWeight: '800', fontSize: '0.88rem' }}>விருத்தாசலம்.</div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  // Template 3: Tamil Supply Order Letter (பொருள் வழங்க உத்தரவு / SUPPLY ORDER) matching Screenshots 2 & 3
  const renderSupplyOrderLetterTemplate = (refProp = null) => {
    const grp = activeSupplyOrderGroup;
    return (
      <div
        ref={refProp}
        data-pdf-page="true"
        style={{
          maxWidth: '794px',
          margin: '0 auto',
          backgroundColor: '#ffffff',
          border: '2.5px solid #052e5c',
          borderRadius: '14px',
          overflow: 'hidden',
          fontFamily: "'Noto Sans Tamil', 'Latha', 'Segoe UI', sans-serif",
          color: '#0f172a',
          boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
        }}
      >
        {/* Top Navy Header */}
        <div
          style={{
            backgroundColor: '#052e5c',
            background: 'linear-gradient(180deg, #04244b 0%, #0b3b75 100%)',
            color: '#ffffff',
            padding: '0.95rem 1.25rem',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '1.4rem', fontWeight: '900', color: '#ffffff' }}>
            அரசு மருத்துவமனை, விருத்தாசலம்
          </div>
          <div style={{ fontSize: '1rem', fontWeight: '800', color: '#e2e8f0', marginTop: '2px' }}>
            கடலூர் மாவட்டம்
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
            <div
              style={{
                backgroundColor: '#f3e8ff',
                color: '#831843',
                padding: '8px 36px',
                borderRadius: '18px',
                border: '2.5px solid #f9a8d4',
                fontWeight: '900',
                textAlign: 'center',
                boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
              }}
            >
              <div style={{ fontSize: '1.1rem', color: '#831843', lineHeight: 1.3 }}>
                பொருள் வழங்க உத்தரவு
              </div>
              <div style={{ fontSize: '1.02rem', color: '#831843', letterSpacing: '0.04em', lineHeight: 1.3, marginTop: '2px' }}>
                SUPPLY ORDER
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: '1.15rem 1.5rem' }}>
          {/* PO Number & Date Row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '2px solid #3b82f6',
              paddingBottom: '0.55rem',
              marginBottom: '0.85rem',
              fontWeight: '900',
              fontSize: '0.95rem',
              color: '#0b3558',
            }}
          >
            <span>ந.க.எண் : {currentManualRecord.supplyOrderNo}</span>
            <span>நாள் : {formatDotDate(currentManualRecord.supplyOrderDate)}</span>
          </div>

          {/* Recipient (பெறுநர்) */}
          <div style={{ marginBottom: '0.85rem' }}>
            <span
              style={{
                display: 'inline-block',
                backgroundColor: '#e0f2fe',
                color: '#0b3558',
                padding: '3px 14px',
                borderRadius: '12px',
                fontWeight: '900',
                fontSize: '0.9rem',
                marginBottom: '6px',
              }}
            >
              பெறுநர் :
            </span>
            <div style={{ paddingLeft: '1.5rem', lineHeight: 1.55, fontSize: '0.9rem', fontWeight: '700' }}>
              <div>நிறுவனத்தின் உரிமையாளர் / மேலாளர் அவர்கள்,</div>
              <div style={{ fontWeight: '900', color: '#0f172a', fontSize: '0.98rem' }}>{grp.companyName},</div>
              <div>{grp.address}</div>
            </div>
          </div>

          {/* Subject (பொருள்) */}
          <div
            style={{
              backgroundColor: '#e0f2fe',
              border: '1px solid #bae6fd',
              borderRadius: '10px',
              padding: '0.55rem 0.95rem',
              marginBottom: '0.5rem',
              fontSize: '0.88rem',
              fontWeight: '800',
            }}
          >
            <strong style={{ color: '#0b3558' }}>பொருள் : </strong>
            அரசு மருத்துவமனை, விருத்தாசலம் – மருத்துவப் பொருட்கள் வழங்குவதற்கு அங்கீகாரம் – தொடர்பாக.
          </div>

          <div style={{ textAlign: 'center', fontWeight: '900', color: '#1e3a8a', margin: '4px 0' }}>*****</div>

          {/* Body Paragraph */}
          <p
            style={{
              textIndent: '2rem',
              fontSize: '0.88rem',
              lineHeight: 1.68,
              fontWeight: '700',
              textAlign: 'justify',
              margin: '0 0 0.85rem 0',
            }}
          >
            தாங்கள் சமர்ப்பித்த விலைப்புள்ளி(Quotation) பரிசீலனை செய்யப்பட்டு, அதில் வழங்கியுள்ள குறைந்த விலை
            அடிப்படையில், கீழ்காணும் பொருட்கள் தங்களிடமிருந்து கொள்முதல் செய்து வழங்க ஒப்புதல் அளிக்கப்பட்டுள்ளது.
            எனவே, கீழ்க்காணும் பொருட்களை குறிப்பிட்ட காலத்திற்குள் (Quarter-wise) சப்ளை செய்து வழங்குமாறு இதன்மூலம்
            அறிவுறுத்தப்படுகிறது.
          </p>

          {/* Section Pill */}
          <div style={{ textAlign: 'center', marginBottom: '0.6rem' }}>
            <span
              style={{
                display: 'inline-block',
                backgroundColor: '#831843',
                color: '#ffffff',
                padding: '5px 24px',
                borderRadius: '14px',
                fontWeight: '900',
                fontSize: '0.9rem',
              }}
            >
              சப்ளை செய்ய அனுமதிக்கப்பட்ட பொருட்கள்
            </span>
          </div>

          {/* 6-Column Supply Order Table */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.85rem',
              marginBottom: '0.85rem',
              border: '1.5px solid #052e5c',
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#052e5c', color: '#ffffff' }}>
                <th style={{ padding: '7px 6px', border: '1px solid #475569', width: '55px', textAlign: 'center' }}>
                  வ.எண்
                </th>
                <th style={{ padding: '7px 10px', border: '1px solid #475569', textAlign: 'center' }}>
                  பொருளின் பெயர்
                </th>
                <th style={{ padding: '7px 6px', border: '1px solid #475569', width: '75px', textAlign: 'center' }}>
                  அலகு
                </th>
                <th style={{ padding: '7px 8px', border: '1px solid #475569', width: '125px', textAlign: 'center' }}>
                  அனுமதிக்கப்பட்ட
                  <br />
                  அளவு
                </th>
                <th style={{ padding: '7px 8px', border: '1px solid #475569', width: '135px', textAlign: 'center' }}>
                  அங்கீகரிக்கப்பட்ட
                  <br />
                  விலை (₹)
                </th>
                <th style={{ padding: '7px 8px', border: '1px solid #475569', width: '135px', textAlign: 'center' }}>
                  மொத்தத் தொகை
                  <br />
                  (₹)
                </th>
              </tr>
            </thead>
            <tbody>
              {(grp.items || []).map((it, idx) => (
                <tr key={it.id || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f0f9ff' }}>
                  <td
                    style={{
                      padding: '6px 6px',
                      border: '1px solid #64748b',
                      textAlign: 'center',
                      fontWeight: '900',
                    }}
                  >
                    {idx + 1}
                  </td>
                  <td
                    style={{
                      padding: '6px 10px',
                      border: '1px solid #64748b',
                      fontWeight: '900',
                    }}
                  >
                    {it.itemName}
                  </td>
                  <td
                    style={{
                      padding: '6px 6px',
                      border: '1px solid #64748b',
                      textAlign: 'center',
                      fontWeight: '700',
                    }}
                  >
                    {it.unit}
                  </td>
                  <td
                    style={{
                      padding: '6px 8px',
                      border: '1px solid #64748b',
                      textAlign: 'center',
                      fontWeight: '800',
                    }}
                  >
                    {it.requiredQty}
                  </td>
                  <td
                    style={{
                      padding: '6px 8px',
                      border: '1px solid #64748b',
                      textAlign: 'right',
                      fontWeight: '800',
                    }}
                  >
                    {Number(it.approvedRate).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td
                    style={{
                      padding: '6px 8px',
                      border: '1px solid #64748b',
                      textAlign: 'right',
                      fontWeight: '900',
                    }}
                  >
                    {Number(it.lineAmount).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              ))}
              {/* Total Row with Yellow Box */}
              <tr style={{ backgroundColor: '#dbeafe' }}>
                <td
                  colSpan={5}
                  style={{
                    padding: '8px 14px',
                    border: '1px solid #64748b',
                    textAlign: 'right',
                    fontWeight: '900',
                    fontSize: '0.94rem',
                    color: '#0b3558',
                  }}
                >
                  மொத்தத் தொகை (வ.அ.வரி உட்பட) :
                </td>
                <td
                  style={{
                    padding: '6px 8px',
                    border: '1px solid #64748b',
                    textAlign: 'right',
                    backgroundColor: '#facc15',
                    color: '#991b1b',
                    fontWeight: '900',
                    fontSize: '0.98rem',
                  }}
                >
                  ₹{' '}
                  {Number(grp.totalAmount).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Quotation Period & Supply Period Box */}
          <div
            style={{
              border: '1.5px solid #94a3b8',
              borderRadius: '10px',
              padding: '0.6rem 0.9rem',
              marginBottom: '0.85rem',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.75rem',
              alignItems: 'center',
              backgroundColor: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', borderRight: '1.5px solid #cbd5e1', paddingRight: '0.75rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0b3558' }}>
                📅 விலைப்புள்ளி காலாண்டு
                <br />
                (Quotation Period) :
              </div>
              <span
                style={{
                  backgroundColor: '#fef08a',
                  color: '#0f172a',
                  padding: '5px 12px',
                  borderRadius: '8px',
                  fontWeight: '900',
                  fontSize: '0.84rem',
                  border: '1px solid #facc15',
                }}
              >
                {activeQuoteOption.quarterBadge}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0b3558' }}>
                📅 சப்ளை செய்ய வேண்டிய காலம்
                <br />
                (Supply Period) :
              </div>
              <span
                style={{
                  backgroundColor: '#fef08a',
                  color: '#0f172a',
                  padding: '5px 12px',
                  borderRadius: '8px',
                  fontWeight: '900',
                  fontSize: '0.8rem',
                  border: '1px solid #facc15',
                  textAlign: 'center',
                }}
              >
                {activeQuoteOption.supplyPeriodTamil(refYear)}
              </span>
            </div>
          </div>

          {/* Pink Instruction Banner */}
          <div
            style={{
              backgroundColor: '#fce7f3',
              border: '1px solid #f9a8d4',
              borderRadius: '10px',
              padding: '0.6rem 0.95rem',
              marginBottom: '1rem',
              fontSize: '0.85rem',
              fontWeight: '800',
              color: '#0f172a',
              lineHeight: 1.55,
            }}
          >
            <span style={{ color: '#e11d48', marginRight: '6px' }}>➤</span>
            மேற்கண்ட பொருட்களை, மேற்கூறிய காலத்திற்குள், முறையாகவும், தரநிலைகளுக்கு இணங்கவும் இம்மருத்துவமனைக்கு சப்ளை
            செய்து வழங்க வேண்டும்.
          </div>

          {/* Signatory Block */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
            <div style={{ textAlign: 'center', minWidth: '290px' }}>
              <div style={{ fontWeight: '900', fontSize: '0.9rem', marginBottom: '0.45rem' }}>இப்படிக்கு,</div>
              <div
                style={{
                  backgroundColor: '#dbeafe',
                  color: '#0b3558',
                  padding: '5px 16px',
                  borderRadius: '14px',
                  fontWeight: '900',
                  fontSize: '0.9rem',
                  display: 'inline-block',
                  marginBottom: '4px',
                }}
              >
                முதன்மை குடிமை மருத்துவ அலுவலர்,
              </div>
              <div style={{ fontWeight: '800', fontSize: '0.86rem' }}>அரசு மருத்துவமனை,</div>
              <div style={{ fontWeight: '800', fontSize: '0.86rem' }}>விருத்தாசலம்.</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* ── STEP 3: ADD COMPANY BAR ABOVE THE TABLE (Max 10 Characters for Company Name) ── */}
      <div
        style={{
          backgroundColor: '#eff6ff',
          border: '2px solid #2563eb',
          borderRadius: '12px',
          padding: '0.95rem 1.2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Building2 size={18} color="#1e3a8a" />
            <span style={{ fontWeight: '900', fontSize: '0.95rem', color: '#0b3558' }}>
              3. Add Company (Manual Tender – நேரடியாக நிறுவனங்களைச் சேர்த்தல் &amp; நீக்குதல்)
            </span>
            <span
              style={{
                backgroundColor: '#dbeafe',
                color: '#1e3a8a',
                padding: '2px 10px',
                borderRadius: '999px',
                fontSize: '0.75rem',
                fontWeight: '800',
              }}
            >
              Added Companies: {(currentManualRecord.companies || []).length}
            </span>
          </div>

          {currentManualRecord.isLocked && (
            <span
              style={{
                backgroundColor: '#fef2f2',
                color: '#dc2626',
                border: '1px solid #fecaca',
                padding: '3px 12px',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: '900',
              }}
            >
              🔒 Rate Table Locked (Use Authorised Unlock to Edit)
            </span>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '0.75rem',
            alignItems: 'end',
          }}
        >
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.76rem',
                fontWeight: '800',
                color: '#0f172a',
                marginBottom: '4px',
              }}
            >
              Company Name *{' '}
              <span style={{ color: '#dc2626' }}>
                (Max 10 Chars: {newCompanyName.length}/10)
              </span>
            </label>
            <input
              type="text"
              maxLength={10}
              disabled={currentManualRecord.isLocked}
              placeholder="e.g. MediSearch (Max 10)"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value.slice(0, 10))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCompany();
                }
              }}
              style={{
                width: '100%',
                padding: '0.52rem 0.7rem',
                borderRadius: '8px',
                border: '2px solid #1d4ed8',
                fontWeight: '800',
                fontSize: '0.86rem',
                boxSizing: 'border-box',
                backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.76rem',
                fontWeight: '800',
                color: '#0f172a',
                marginBottom: '4px',
              }}
            >
              Company Address (கடித முகவரி)
            </label>
            <input
              type="text"
              disabled={currentManualRecord.isLocked}
              placeholder="Enter company address for letters..."
              value={newCompanyAddress}
              onChange={(e) => setNewCompanyAddress(e.target.value)}
              style={{
                width: '100%',
                padding: '0.52rem 0.7rem',
                borderRadius: '8px',
                border: '1.5px solid #93c5fd',
                fontWeight: '700',
                fontSize: '0.82rem',
                boxSizing: 'border-box',
                backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.76rem',
                fontWeight: '800',
                color: '#0f172a',
                marginBottom: '4px',
              }}
            >
              Company Email ID (For Send to Mail)
            </label>
            <input
              type="email"
              disabled={currentManualRecord.isLocked}
              placeholder="company@gmail.com"
              value={newCompanyEmail}
              onChange={(e) => setNewCompanyEmail(e.target.value)}
              style={{
                width: '100%',
                padding: '0.52rem 0.7rem',
                borderRadius: '8px',
                border: '1.5px solid #93c5fd',
                fontWeight: '700',
                fontSize: '0.82rem',
                boxSizing: 'border-box',
                backgroundColor: currentManualRecord.isLocked ? '#f1f5f9' : '#ffffff',
              }}
            />
          </div>

          <div>
            <button
              type="button"
              disabled={currentManualRecord.isLocked}
              onClick={handleAddCompany}
              style={{
                width: '100%',
                backgroundColor: currentManualRecord.isLocked ? '#94a3b8' : '#1d4ed8',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.56rem 1rem',
                fontWeight: '900',
                fontSize: '0.86rem',
                cursor: currentManualRecord.isLocked ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: '0 2px 6px rgba(29, 78, 216, 0.25)',
              }}
            >
              <Plus size={16} /> Add Company (Company {(currentManualRecord.companies || []).length + 1})
            </button>
          </div>
        </div>
      </div>

      {/* ── STEP 2 & 5: MANUAL TENDER COMPARATIVE STATEMENT TABLE (EXACT SCREENSHOT 1 DESIGN) ── */}
      {renderComparativeStatementTemplate(null)}

      {/* ── ACTION BAR: SAVE AND PROCEED (AUTO L1 + LOCK) | AUTHORISED UNLOCK | FINAL APPROVAL TO MASTER ── */}
      <div
        style={{
          backgroundColor: '#f8fafc',
          border: '2px solid #cbd5e1',
          borderRadius: '12px',
          padding: '0.9rem 1.25rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <button
            type="button"
            disabled={currentManualRecord.isLocked}
            onClick={handleSaveAndProceed}
            style={{
              backgroundColor: currentManualRecord.isLocked ? '#94a3b8' : '#16a34a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.65rem 1.35rem',
              fontWeight: '900',
              fontSize: '0.88rem',
              cursor: currentManualRecord.isLocked ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              boxShadow: '0 3px 8px rgba(22, 163, 74, 0.28)',
            }}
          >
            <Save size={16} />
            {currentManualRecord.isLocked ? '🔒 Saved & Locked' : 'Save and Proceed (Calculate L1 & Lock)'}
          </button>

          {currentManualRecord.isLocked && (
            <button
              type="button"
              onClick={handleAuthorisedUnlock}
              style={{
                backgroundColor: '#4f46e5',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.65rem 1.2rem',
                fontWeight: '900',
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Unlock size={15} /> Authorised Unlock
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={handleFinalApproveAndSyncMaster}
            style={{
              backgroundColor: currentManualRecord.isFinalApproved ? '#15803d' : '#7c3aed',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.65rem 1.35rem',
              fontWeight: '900',
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              boxShadow: '0 3px 8px rgba(124, 58, 237, 0.28)',
            }}
          >
            <Award size={16} />
            {currentManualRecord.isFinalApproved
              ? '✓ Approved & Added to Approved Rate List (Master)'
              : '✓ Approve & Add to Approved Rate List (0001, 0002...)'}
          </button>

          {typeof onOpenApprovedRateModal === 'function' && (
            <button
              type="button"
              onClick={onOpenApprovedRateModal}
              style={{
                backgroundColor: '#0b3558',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.65rem 1.15rem',
                fontWeight: '800',
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              📋 View Approved Rate List ({masterApprovedList.length})
            </button>
          )}
        </div>
      </div>

      {/* ── STEP 4, 6 & 7: THREE OFFICIAL LETTERS & STATEMENTS (QUOTATION REQUEST, COMPARATIVE STATEMENT, SUPPLY ORDER) ── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* CARD 1: 4. Quotation Request Letter (விலைப்புள்ளி கோரும் கடிதம்) */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '2px solid #9d174d',
            borderRadius: '12px',
            padding: '1rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#fdf2f8',
              border: '1px solid #fbcfe8',
              borderRadius: '8px',
              padding: '0.55rem 0.8rem',
              fontWeight: '900',
              color: '#831843',
              fontSize: '0.9rem',
            }}
          >
            4. விலைப்புள்ளி கோரும் கடிதம் (Quotation Request Letter)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '3px' }}>
                1. Quotation Last Date *
              </label>
              <input
                type="text"
                value={currentManualRecord.lastDateForReceipt}
                onChange={(e) => updateCurrentManualRecord({ lastDateForReceipt: e.target.value })}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #cbd5e1',
                  fontWeight: '800',
                  fontSize: '0.8rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '3px' }}>
                2. Quotation Period *
              </label>
              <select
                value={currentManualRecord.quotationPeriod}
                onChange={(e) => updateCurrentManualRecord({ quotationPeriod: e.target.value })}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #cbd5e1',
                  fontWeight: '800',
                  fontSize: '0.8rem',
                }}
              >
                {QUOTE_PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.shortQuote} → {opt.quarterBadge}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Signatory Selection (Strictly ONLY ONE Officer Designation appears at the bottom) */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '0.55rem 0.75rem',
            }}
          >
            <label
              style={{
                display: 'block',
                fontSize: '0.75rem',
                fontWeight: '900',
                color: '#0b3558',
                marginBottom: '5px',
              }}
            >
              கடிதக் கையொப்ப அதிகாரி தேர்வு (Select Officer Designation – Only Selected Appears) *
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.78rem', fontWeight: '800' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="manualSignatory"
                  checked={currentManualRecord.signatoryDesignation !== 'WMO'}
                  onChange={() => updateCurrentManualRecord({ signatoryDesignation: 'CCSMO' })}
                />
                <span>Chief Civil Surgeon Medical Officer (முதன்மை குடிமை மருத்துவ அலுவலர்)</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="manualSignatory"
                  checked={currentManualRecord.signatoryDesignation === 'WMO'}
                  onChange={() => updateCurrentManualRecord({ signatoryDesignation: 'WMO' })}
                />
                <span>Ward Medical Officer (வார்டு மருத்துவ அலுவலர்)</span>
              </label>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '3px' }}>
              Select Company for Letter:
            </label>
            <select
              value={selectedQuotationCompanyId}
              onChange={(e) => setSelectedQuotationCompanyId(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 8px',
                borderRadius: '6px',
                border: '1.5px solid #9d174d',
                fontWeight: '800',
                fontSize: '0.8rem',
              }}
            >
              <option value="ALL">
                All Added Companies ({(currentManualRecord.companies || []).length || 1})
              </option>
              {(currentManualRecord.companies || []).map((c, i) => (
                <option key={c.id} value={c.id}>
                  Company {i + 1}: {c.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: 'auto' }}>
            <button
              type="button"
              onClick={() => handleOpenDocumentAndAutoEmail('QUOTATION_LETTER')}
              style={{
                gridColumn: '1 / -1',
                backgroundColor: '#9d174d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.55rem',
                fontWeight: '900',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              📄 Generate Quotation Request Letter / View PDF
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() =>
                handleDownloadElementAsPdf(
                  quotationLetterPrintRef,
                  `Quotation_Request_Letter_${currentManualRecord.referenceNo.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                  'portrait',
                  {
                    docType: 'Quotation Request Letter',
                    subject: `[GH Virudhachalam] விலைப்புள்ளி கோரும் கடிதம் – ${currentManualRecord.referenceNo}`,
                    htmlBody: quotationLetterPrintRef.current?.innerHTML || '<p>Quotation Request Letter attached.</p>',
                    defaultToEmail: companiesForQuotationLetter
                      .map((c) => (c.email || '').trim())
                      .filter(Boolean)
                      .join(', '),
                  }
                )
              }
              style={{
                backgroundColor: '#1e3a8a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
            >
              <Download size={14} /> Download PDF
            </button>
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() =>
                handleSendDocumentEmail({
                  docType: 'Quotation Request Letter',
                  subject: `[GH Virudhachalam] விலைப்புள்ளி கோரும் கடிதம் – ${currentManualRecord.referenceNo}`,
                  htmlBody: quotationLetterPrintRef.current?.innerHTML || '<p>Quotation Request Letter attached.</p>',
                  defaultToEmail: companiesForQuotationLetter
                    .map((c) => (c.email || '').trim())
                    .filter(Boolean)
                    .join(', '),
                })
              }
              style={{
                backgroundColor: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
            >
              <Send size={14} /> Send to Mail
            </button>
          </div>
        </div>

        {/* CARD 2: 6. Comparative Statement – PDF & Mail */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '2px solid #052e5c',
            borderRadius: '12px',
            padding: '1rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '8px',
              padding: '0.55rem 0.8rem',
              fontWeight: '900',
              color: '#052e5c',
              fontSize: '0.9rem',
            }}
          >
            6. Comparative Statement – PDF &amp; Send to Mail
          </div>

          <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.55, fontWeight: '700' }}>
            <div>
              • <strong>Reference No.:</strong> {currentManualRecord.referenceNo}
            </div>
            <div>
              • <strong>Quotation Period:</strong> {currentManualRecord.quotationPeriod}
            </div>
            <div>
              • <strong>Total Lowest Quoted Amount:</strong>{' '}
              <span style={{ backgroundColor: '#fef08a', padding: '1px 6px', borderRadius: '4px', fontWeight: '900' }}>
                ₹{' '}
                {totalLowestQuotedAmount.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
            <div>
              • <strong>Recommended Company:</strong>{' '}
              <span style={{ backgroundColor: '#dcfce7', padding: '1px 6px', borderRadius: '4px', fontWeight: '900', color: '#166534' }}>
                {recommendedCompanyLabel}
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: 'auto' }}>
            <button
              type="button"
              onClick={() => handleOpenDocumentAndAutoEmail('COMPARATIVE_STATEMENT')}
              style={{
                gridColumn: '1 / -1',
                backgroundColor: '#052e5c',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.55rem',
                fontWeight: '900',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              👁️ View Comparative Statement PDF
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() =>
                handleDownloadElementAsPdf(
                  comparativeStatementPrintRef,
                  `Comparative_Statement_${currentManualRecord.referenceNo.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                  'landscape',
                  {
                    docType: 'Comparative Statement',
                    subject: `[GH Virudhachalam] Comparative Statement – ${currentManualRecord.referenceNo}`,
                    htmlBody:
                      comparativeStatementPrintRef.current?.innerHTML || '<p>Comparative Statement attached.</p>',
                    defaultToEmail: '',
                  }
                )
              }
              style={{
                backgroundColor: '#1d4ed8',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
            >
              <Download size={14} /> Download PDF
            </button>
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() =>
                handleSendDocumentEmail({
                  docType: 'Comparative Statement',
                  subject: `[GH Virudhachalam] Comparative Statement – ${currentManualRecord.referenceNo}`,
                  htmlBody:
                    comparativeStatementPrintRef.current?.innerHTML || '<p>Comparative Statement attached.</p>',
                  defaultToEmail: '',
                })
              }
              style={{
                backgroundColor: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
            >
              <Send size={14} /> Send to Mail
            </button>
          </div>
        </div>

        {/* CARD 3: 7. Supply Order Letter (பொருள் வழங்க உத்தரவு / SUPPLY ORDER) */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '2px solid #15803d',
            borderRadius: '12px',
            padding: '1rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#f0fdf4',
              border: '1px solid #86efac',
              borderRadius: '8px',
              padding: '0.55rem 0.8rem',
              fontWeight: '900',
              color: '#14532d',
              fontSize: '0.9rem',
            }}
          >
            7. பொருள் வழங்க உத்தரவு (Supply Order Letter – PDF &amp; Mail)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '3px' }}>
                Supply Order ந.க.எண் :
              </label>
              <input
                type="text"
                value={currentManualRecord.supplyOrderNo}
                onChange={(e) => updateCurrentManualRecord({ supplyOrderNo: e.target.value })}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #cbd5e1',
                  fontWeight: '800',
                  fontSize: '0.8rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '3px' }}>
                Supply Order நாள் :
              </label>
              <input
                type="text"
                value={currentManualRecord.supplyOrderDate}
                onChange={(e) => updateCurrentManualRecord({ supplyOrderDate: e.target.value })}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1.5px solid #cbd5e1',
                  fontWeight: '800',
                  fontSize: '0.8rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '3px' }}>
              Selected L1 Company (Consolidated Supply Order):
            </label>
            <select
              value={activeSupplyOrderGroup.companyName}
              onChange={(e) => setSelectedSupplyOrderCompany(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 8px',
                borderRadius: '6px',
                border: '1.5px solid #16a34a',
                fontWeight: '800',
                fontSize: '0.8rem',
              }}
            >
              {winningCompanyGroups.length > 0 ? (
                winningCompanyGroups.map((g) => (
                  <option key={g.companyName} value={g.companyName}>
                    {g.companyName} ({g.items.length} Items — ₹{g.totalAmount.toFixed(2)})
                  </option>
                ))
              ) : (
                <option value={activeSupplyOrderGroup.companyName}>
                  {activeSupplyOrderGroup.companyName}
                </option>
              )}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: 'auto' }}>
            <button
              type="button"
              onClick={() => handleOpenDocumentAndAutoEmail('SUPPLY_ORDER')}
              style={{
                gridColumn: '1 / -1',
                backgroundColor: '#15803d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.55rem',
                fontWeight: '900',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              👁️ View Supply Order PDF
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() =>
                handleDownloadElementAsPdf(
                  supplyOrderPrintRef,
                  `Supply_Order_${activeSupplyOrderGroup.companyName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                  'portrait',
                  {
                    docType: 'Supply Order Letter',
                    subject: `[GH Virudhachalam] பொருள் வழங்க உத்தரவு (Supply Order) – ${currentManualRecord.supplyOrderNo}`,
                    htmlBody: supplyOrderPrintRef.current?.innerHTML || '<p>Supply Order Letter attached.</p>',
                    defaultToEmail: activeSupplyOrderGroup.email || '',
                  }
                )
              }
              style={{
                backgroundColor: '#1e3a8a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
            >
              <Download size={14} /> Download PDF
            </button>
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() =>
                handleSendDocumentEmail({
                  docType: 'Supply Order Letter',
                  subject: `[GH Virudhachalam] பொருள் வழங்க உத்தரவு (Supply Order) – ${currentManualRecord.supplyOrderNo}`,
                  htmlBody: supplyOrderPrintRef.current?.innerHTML || '<p>Supply Order Letter attached.</p>',
                  defaultToEmail: activeSupplyOrderGroup.email || '',
                })
              }
              style={{
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
            >
              <Send size={14} /> Send to Mail
            </button>
          </div>
        </div>
      </div>

      {/* ── STEP 8 & 9: APPROVED RATE LIST MASTER TABLE (PERMANENT 4-DIGIT DRUG CODE 0001, 0002...) ── */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '2px solid #4c1d95',
          borderRadius: '12px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            backgroundColor: '#4c1d95',
            color: '#ffffff',
            padding: '0.75rem 1.15rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <div style={{ fontWeight: '900', fontSize: '0.95rem' }}>
              8 &amp; 9. Approved Rate List – Master Database (Permanent 4-Digit Drug Code: 0001, 0002, 0003...)
            </div>
            <div style={{ fontSize: '0.75rem', color: '#ddd6fe' }}>
              ஒரு பொருளுக்கு ஒரு முறை உருவாக்கப்பட்ட Drug Code எண் எப்போதும் மாறாது. புதிய விலை ஒப்புதல் பெறப்படும்போது
              அதே Drug Code-ல் புதிய விலை புதுப்பிக்கப்படும்.
            </div>
          </div>
          <span
            style={{
              backgroundColor: '#ffffff',
              color: '#4c1d95',
              padding: '4px 12px',
              borderRadius: '999px',
              fontWeight: '900',
              fontSize: '0.78rem',
            }}
          >
            Total Master Items: {masterApprovedList.length}
          </span>
        </div>

        <div style={{ overflowX: 'auto', padding: '0.85rem 1rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f3e8ff', color: '#3b0764' }}>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '60px', textAlign: 'center' }}>
                  Sl.No
                </th>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '130px', textAlign: 'center' }}>
                  Drug Code No.
                </th>
                <th style={{ padding: '8px 10px', border: '1px solid #cbd5e1', textAlign: 'left' }}>
                  Item Name
                </th>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '90px', textAlign: 'center' }}>
                  Unit
                </th>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '140px', textAlign: 'right' }}>
                  Approved Rate
                </th>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '170px', textAlign: 'center' }}>
                  Company Name
                </th>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', width: '160px', textAlign: 'center' }}>
                  Quote Period
                </th>
                <th style={{ padding: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                  Reference No.
                </th>
              </tr>
            </thead>
            <tbody>
              {masterApprovedList.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      padding: '1.1rem',
                      textAlign: 'center',
                      color: '#64748b',
                      fontWeight: '700',
                    }}
                  >
                    Approved Rate List காலியாக உள்ளது. மேலே உள்ள &quot;Approve &amp; Add to Approved Rate List&quot; பட்டனை
                    Click செய்தவுடன் 0001, 0002 வரிசை எண்ணுடன் இங்கே சேமிக்கப்படும்.
                  </td>
                </tr>
              ) : (
                masterApprovedList.map((rec, idx) => (
                  <tr key={rec.drugCode || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>
                      {idx + 1}
                    </td>
                    <td
                      style={{
                        padding: '7px 8px',
                        border: '1px solid #cbd5e1',
                        textAlign: 'center',
                        fontWeight: '900',
                        color: '#4c1d95',
                        backgroundColor: '#f5f3ff',
                        letterSpacing: '0.05em',
                      }}
                    >
                      {rec.drugCode}
                    </td>
                    <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '900', color: '#0f172a' }}>
                      {rec.itemName}
                    </td>
                    <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700' }}>
                      {rec.unit}
                    </td>
                    <td
                      style={{
                        padding: '7px 10px',
                        border: '1px solid #cbd5e1',
                        textAlign: 'right',
                        fontWeight: '900',
                        color: '#15803d',
                        backgroundColor: '#f0fdf4',
                      }}
                    >
                      ₹{Number(rec.approvedRate).toFixed(2)}
                    </td>
                    <td
                      style={{
                        padding: '7px 8px',
                        border: '1px solid #cbd5e1',
                        textAlign: 'center',
                        fontWeight: '800',
                        color: '#1e3a8a',
                      }}
                    >
                      {rec.companyName}
                    </td>
                    <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '700' }}>
                      {rec.quotePeriod}
                    </td>
                    <td style={{ padding: '7px 8px', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: '800' }}>
                      {rec.referenceNo}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Off-screen render targets for one-click PDF generation */}
      <div style={{ position: 'absolute', left: '-10000px', top: 0, width: '1080px', pointerEvents: 'none' }}>
        {renderComparativeStatementTemplate(comparativeStatementPrintRef)}
      </div>
      <div style={{ position: 'absolute', left: '-10000px', top: 0, width: '794px', pointerEvents: 'none' }}>
        {renderQuotationRequestLetterTemplate(quotationLetterPrintRef)}
      </div>
      <div style={{ position: 'absolute', left: '-10000px', top: 0, width: '794px', pointerEvents: 'none' }}>
        {renderSupplyOrderLetterTemplate(supplyOrderPrintRef)}
      </div>

      {/* Modal Preview for View PDF / Download PDF / Send to Mail */}
      {activePreviewModal && (
        <div
          onClick={() => setActivePreviewModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            zIndex: 9999,
            overflowY: 'auto',
            padding: '3vh 1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: activePreviewModal === 'COMPARATIVE_STATEMENT' ? '1140px' : '840px',
              margin: '0 auto',
              backgroundColor: '#f8fafc',
              borderRadius: '14px',
              padding: '1rem',
              boxShadow: '0 20px 50px rgba(0,0,0,0.4)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '1rem',
                backgroundColor: '#052e5c',
                color: '#ffffff',
                padding: '0.75rem 1.1rem',
                borderRadius: '10px',
              }}
            >
              <strong style={{ fontSize: '0.95rem' }}>
                {activePreviewModal === 'QUOTATION_LETTER' &&
                  '📄 விலைப்புள்ளி கோரும் கடிதம் (Quotation Request Letter)'}
                {activePreviewModal === 'COMPARATIVE_STATEMENT' &&
                  '📊 Comparative Statement – Manual Tender'}
                {activePreviewModal === 'SUPPLY_ORDER' &&
                  '📦 பொருள் வழங்க உத்தரவு (Supply Order Letter)'}
              </strong>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="email"
                  placeholder="Recipient Email for Send to Mail..."
                  value={recipientEmailOverride}
                  onChange={(e) => setRecipientEmailOverride(e.target.value)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '6px',
                    border: '1px solid #93c5fd',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    width: '220px',
                  }}
                />
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={() => {
                    if (activePreviewModal === 'QUOTATION_LETTER') {
                      handleDownloadElementAsPdf(
                        quotationLetterPrintRef,
                        `Quotation_Request_Letter_${currentManualRecord.referenceNo.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                        'portrait'
                      );
                    } else if (activePreviewModal === 'COMPARATIVE_STATEMENT') {
                      handleDownloadElementAsPdf(
                        comparativeStatementPrintRef,
                        `Comparative_Statement_${currentManualRecord.referenceNo.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                        'landscape'
                      );
                    } else if (activePreviewModal === 'SUPPLY_ORDER') {
                      handleDownloadElementAsPdf(
                        supplyOrderPrintRef,
                        `Supply_Order_${activeSupplyOrderGroup.companyName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                        'portrait'
                      );
                    }
                  }}
                  style={{
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontWeight: '800',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  📥 Download PDF
                </button>
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => {
                    if (activePreviewModal === 'QUOTATION_LETTER') {
                      handleSendDocumentEmail({
                        docType: 'Quotation Request Letter',
                        subject: `[GH Virudhachalam] விலைப்புள்ளி கோரும் கடிதம் – ${currentManualRecord.referenceNo}`,
                        htmlBody: quotationLetterPrintRef.current?.innerHTML || '',
                        defaultToEmail: companiesForQuotationLetter[0]?.email || '',
                      });
                    } else if (activePreviewModal === 'COMPARATIVE_STATEMENT') {
                      handleSendDocumentEmail({
                        docType: 'Comparative Statement',
                        subject: `[GH Virudhachalam] Comparative Statement – ${currentManualRecord.referenceNo}`,
                        htmlBody: comparativeStatementPrintRef.current?.innerHTML || '',
                        defaultToEmail: '',
                      });
                    } else if (activePreviewModal === 'SUPPLY_ORDER') {
                      handleSendDocumentEmail({
                        docType: 'Supply Order Letter',
                        subject: `[GH Virudhachalam] பொருள் வழங்க உத்தரவு – ${currentManualRecord.supplyOrderNo}`,
                        htmlBody: supplyOrderPrintRef.current?.innerHTML || '',
                        defaultToEmail: activeSupplyOrderGroup.email || '',
                      });
                    }
                  }}
                  style={{
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontWeight: '800',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  ✉️ Send to Mail
                </button>
                <button
                  type="button"
                  onClick={() => setActivePreviewModal(null)}
                  style={{
                    backgroundColor: '#ef4444',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontWeight: '800',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            {activePreviewModal === 'QUOTATION_LETTER' && renderQuotationRequestLetterTemplate(null)}
            {activePreviewModal === 'COMPARATIVE_STATEMENT' && renderComparativeStatementTemplate(null)}
            {activePreviewModal === 'SUPPLY_ORDER' && renderSupplyOrderLetterTemplate(null)}
          </div>
        </div>
      )}
    </div>
  );
}
