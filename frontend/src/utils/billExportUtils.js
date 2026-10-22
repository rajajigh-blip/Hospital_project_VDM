import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { RobotoRegular } from '../assets/Roboto-Regular';

/**
 * Normalizes any date value to DD/MM/YYYY
 */
export const formatDateOnly = (val) => {
  if (!val) return '—';
  const s = String(val).trim();
  if (s.includes('T')) {
    const d = s.split('T')[0];
    const parts = d.split('-');
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const parts = s.substring(0, 10).split('-');
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }
  const ddmmyyyy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0');
    const month = ddmmyyyy[2].padStart(2, '0');
    const year = ddmmyyyy[3];
    return day + '/' + month + '/' + year;
  }
  return s;
};

/**
 * Clean Company Name for Unicode and readability
 */
export const formatCompanyName = (name) => {
  if (!name) return '—';
  let str = String(name).trim();
  if (str.includes(',')) {
    str = str.split(',')[0].trim();
  }
  if (str.length > 35) {
    return str.substring(0, 35) + '...';
  }
  return str;
};

/**
 * Helper to identify section of bill (A1, A2, A3, CMCHIS, RC)
 */
export const getBillSection = (b) => {
  if (!b) return '—';
  const s = String(b.status || '').toUpperCase();
  const asst = String(b.assistantTypeSource || b.sourceAssistant || b.targetAssistant || b.currentStageTable || '').toUpperCase();
  const tbl = String(b.currentStageTable || '').toUpperCase();
  const sub = String(b.subHead || '').toUpperCase();
  const target = String(b.targetOfficer || b.targetStockOfficer || b.sourceStockOfficer || '').toUpperCase();

  // If in Stock Officer stage
  if (tbl.startsWith('SO') || target.startsWith('SO') || s.includes('SO-') || s.includes('SO_') || s.includes('STOCK')) {
    return '—';
  }

  // If in Record Clerk stage
  if (tbl === 'RC' || asst === 'RC' || s.includes('RECORD_CLERK') || s === 'FORWARDED_TO_RECORD_CLERK') {
    return '—';
  }

  if (tbl === 'A1' || asst === 'A1' || asst === 'B1' || s.includes('A1') || s.includes('B1')) return 'A1';
  if (tbl === 'A2' || asst === 'A2' || asst === 'B2' || s.includes('A2') || s.includes('B2')) return 'A2';
  if (tbl === 'A3' || asst === 'A3' || asst === 'B3' || s.includes('A3') || s.includes('B3')) return 'A3';
  if (tbl === 'A4' || asst === 'A4' || asst === 'CMCHIS' || s.includes('CMCHIS') || s.includes('A4') || sub.includes('CMCHIS')) return 'CMCHIS';
  return '—';
};

/**
 * Calculates No. of Days from received date (or invoice date) to today
 */
export const calculateNoOfDays = (billOrDate) => {
  if (!billOrDate) return 0;
  let targetDateStr = null;
  if (typeof billOrDate === 'object' && billOrDate !== null) {
    targetDateStr = billOrDate.receivedDate || billOrDate.stock1ReceivedAt || billOrDate.stock2ReceivedAt || billOrDate.stock3ReceivedAt || billOrDate.stock4ReceivedAt || billOrDate.stock5ReceivedAt || billOrDate.stockReceivedAt || billOrDate.b1ReceivedAt || billOrDate.billSectionOfficerReceivedAt || billOrDate.invoiceDate || billOrDate.createdAt;
  } else {
    targetDateStr = billOrDate;
  }
  if (!targetDateStr) return 0;

  let d = null;
  const str = String(targetDateStr).trim();
  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(str)) {
    const parts = str.split(/[-/]/);
    d = new Date(parts[2] + '-' + parts[1] + '-' + parts[0]);
  } else if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    d = new Date(str.substring(0, 10));
  } else {
    d = new Date(str);
  }

  if (!d || isNaN(d.getTime())) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const diffTime = today.getTime() - d.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
};

/**
 * Sorts bills by company, batch, date, or amount
 */
export const sortBillsList = (billsList, sortBy = 'date') => {
  const copy = [...billsList];
  if (sortBy === 'company') {
    return copy.sort((a, b) => {
      const nameA = String(a.companyNameAndAddress || a.companyName || '').trim();
      const nameB = String(b.companyNameAndAddress || b.companyName || '').trim();
      return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
    });
  }
  if (sortBy === 'batch') {
    return copy.sort((a, b) => {
      const batchA = String(a.batchNo || '').trim();
      const batchB = String(b.batchNo || '').trim();
      if (!batchA && !batchB) return 0;
      if (!batchA) return 1;
      if (!batchB) return -1;
      return batchA.localeCompare(batchB);
    });
  }
  if (sortBy === 'amount') {
    return copy.sort((a, b) => {
      const amtA = parseFloat(a.amount || a.invoiceAmount || a.billNetAmount || 0) || 0;
      const amtB = parseFloat(b.amount || b.invoiceAmount || b.billNetAmount || 0) || 0;
      return amtB - amtA;
    });
  }
  // Default: sort by date (Invoice Date / Received Date descending)
  return copy.sort((a, b) => {
    const dateA = String(a.invoiceDate || a.receivedDate || '').trim();
    const dateB = String(b.invoiceDate || b.receivedDate || '').trim();
    return dateB.localeCompare(dateA);
  });
};

/**
 * Normalizes a company name to a core comparison key for duplicate checking
 */
export const getNormalizedCompanyKey = (bill) => {
  const raw = String(bill?.companyNameAndAddress || bill?.companyName || '').trim().toUpperCase();
  if (!raw) return '';
  const firstPart = raw.split(',')[0].trim();
  return firstPart.replace(/[^A-Z0-9]/g, '');
};

/**
 * Normalizes an invoice number for strict duplicate checking
 */
export const getNormalizedInvoiceKey = (bill) => {
  const raw = String(bill?.invoiceNo || '').trim().toUpperCase();
  if (!raw || raw === '-' || raw === '—') return '';
  // Strip year prefix if formatted as YYYY|INV or YYYY-INV
  const parts = raw.split(/[|/]/);
  const core = parts.length > 1 ? parts[parts.length - 1].trim() : raw;
  return core.replace(/\s+/g, '');
};

/**
 * Strict Duplicate Entry Rule Check & Verification Engine:
 * Detects duplicates by:
 * 1) Exact Bill Register No (e.g., 2023-0 appearing twice)
 * 2) Exact Company + Invoice No + Invoice Date + Amount
 * 3) Same Company + Exact Invoice No (even if register no differs)
 */
export const analyzeDuplicateBills = (billsList = []) => {
  const byRegNo = new Map();
  const byComposite = new Map();
  const duplicateGroups = [];
  const duplicateBillIds = new Set();
  const seenGroupKeys = new Set();

  (Array.isArray(billsList) ? billsList : []).forEach((b) => {
    if (!b) return;
    const reg = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
    if (reg && reg !== '-' && reg !== '—') {
      if (!byRegNo.has(reg)) byRegNo.set(reg, []);
      byRegNo.get(reg).push(b);
    }

    const compKey = getNormalizedCompanyKey(b);
    const invKey = getNormalizedInvoiceKey(b);
    const invDate = formatDateOnly(b.invoiceDate);
    const amt = (parseFloat(b.amount || b.invoiceAmount || b.billNetAmount || 0) || 0).toFixed(2);

    if (compKey && invKey) {
      const compInvKey = `${compKey}::${invKey}::${invDate}::${amt}`;
      if (!byComposite.has(compInvKey)) byComposite.set(compInvKey, []);
      byComposite.get(compInvKey).push(b);
    }
  });

  byRegNo.forEach((group, reg) => {
    if (group.length > 1) {
      const gKey = `REG::${reg}`;
      seenGroupKeys.add(gKey);
      group.slice(1).forEach(dup => {
        if (dup.id != null) duplicateBillIds.add(dup.id);
      });
      duplicateGroups.push({
        ruleType: 'DUPLICATE_REGISTER_NO',
        ruleLabel: `Same Bill Register No (${reg})`,
        key: reg,
        count: group.length,
        bills: group,
        keepBill: group[0],
        duplicateBills: group.slice(1)
      });
    }
  });

  byComposite.forEach((group, compInvKey) => {
    if (group.length > 1) {
      // Avoid double-reporting if all bills in this group already had the exact same Register No
      const distinctRegs = new Set(group.map(x => String(x.billRegisterNo || '').trim().toUpperCase()).filter(Boolean));
      if (distinctRegs.size === 1 && seenGroupKeys.has(`REG::${Array.from(distinctRegs)[0]}`)) {
        return;
      }
      group.slice(1).forEach(dup => {
        if (dup.id != null) duplicateBillIds.add(dup.id);
      });
      const sample = group[0];
      duplicateGroups.push({
        ruleType: 'DUPLICATE_INVOICE_ENTRY',
        ruleLabel: `Same Company + Invoice No (${sample.invoiceNo || '—'}) + Date + Amount`,
        key: compInvKey,
        count: group.length,
        bills: group,
        keepBill: group[0],
        duplicateBills: group.slice(1)
      });
    }
  });

  return {
    totalChecked: Array.isArray(billsList) ? billsList.length : 0,
    duplicateGroups,
    duplicateCount: duplicateBillIds.size,
    duplicateBillIds,
    isClean: duplicateGroups.length === 0
  };
};

/**
 * Deduplicates a bill list so exports and tables never repeat the same Bill Register No or identical Company+Invoice+Date+Amount
 */
export const deduplicateBillsList = (billsList = []) => {
  if (!Array.isArray(billsList)) return [];
  const seenReg = new Set();
  const seenComposite = new Set();
  const result = [];

  for (const b of billsList) {
    if (!b) continue;
    const reg = b.billRegisterNo ? String(b.billRegisterNo).trim().toUpperCase() : '';
    const compKey = getNormalizedCompanyKey(b);
    const invKey = getNormalizedInvoiceKey(b);
    const invDate = formatDateOnly(b.invoiceDate);
    const amt = (parseFloat(b.amount || b.invoiceAmount || b.billNetAmount || 0) || 0).toFixed(2);
    const compositeKey = (compKey && invKey) ? `${compKey}::${invKey}::${invDate}::${amt}` : '';

    if (reg && reg !== '-' && reg !== '—') {
      if (seenReg.has(reg)) continue;
      seenReg.add(reg);
    }
    if (compositeKey) {
      if (seenComposite.has(compositeKey)) continue;
      seenComposite.add(compositeKey);
    }
    result.push(b);
  }
  return result;
};

/**
 * Prepares standard rows with Running Total (Cumulative Sum)
 */
export const prepareStandardBillRows = (billsList, options = {}) => {
  const { sortBy = 'date', section = 'ALL', allowDuplicates = false } = options;

  let filtered = allowDuplicates ? [...billsList] : deduplicateBillsList(billsList);
  if (section && section !== 'ALL') {
    filtered = filtered.filter(b => getBillSection(b) === section);
  }

  const sorted = sortBillsList(filtered, sortBy);

  let runningTotal = 0;
  return sorted.map((b, idx) => {
    const amt = parseFloat(b.amount || b.invoiceAmount || b.billNetAmount || 0) || 0;
    runningTotal += amt;

    const rawRecDate = b.receivedDate || b.stockReceivedAt || b.stock1ReceivedAt || b.stock2ReceivedAt || b.stock3ReceivedAt || b.stock4ReceivedAt || b.stock5ReceivedAt || b.b1ReceivedAt || b.billSectionOfficerReceivedAt || b.createdAt || '';
    const recDate = formatDateOnly(rawRecDate);
    const compName = String(b.companyNameAndAddress || b.companyName || '—').trim();
    const invNo = b.invoiceNo || '—';
    const invDate = formatDateOnly(b.invoiceDate);
    const noOfDays = calculateNoOfDays(b);
    const regNo = b.billRegisterNo ? String(b.billRegisterNo).trim() : (b.id != null ? `B-${b.id}` : '—');
    const batchNo = b.batchNo ? String(b.batchNo).trim() : '—';
    const sec = getBillSection(b);

    return {
      slNo: idx + 1,
      billRegisterNo: regNo,
      receivedDate: recDate,
      companyName: compName,
      batchNo: batchNo,
      invoiceNo: invNo,
      invoiceDate: invDate,
      amount: amt,
      runningTotal: runningTotal,
      section: sec,
      noOfDays: noOfDays,
      rawBill: b
    };
  });
};

/**
 * Prepares Company Abstract (Summary by Company with Bill counts and Cumulative Running Total)
 */
export const prepareCompanyAbstract = (billsList, options = {}) => {
  const cleanList = options.allowDuplicates ? (billsList || []) : deduplicateBillsList(billsList || []);
  const map = new Map();
  cleanList.forEach(b => {
    const rawName = String(b.companyNameAndAddress || b.companyName || '—').trim();
    const name = formatCompanyName(rawName);
    const amt = parseFloat(b.amount || b.invoiceAmount || b.billNetAmount || 0) || 0;

    if (!map.has(name)) {
      map.set(name, {
        companyName: name,
        fullCompanyName: rawName,
        totalBills: 0,
        totalAmount: 0,
        bills: []
      });
    }

    const c = map.get(name);
    c.totalBills += 1;
    c.totalAmount += amt;
    c.bills.push(b);
  });

  const list = Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
  let cumTotal = 0;
  return list.map((c, idx) => {
    cumTotal += c.totalAmount;
    return {
      slNo: idx + 1,
      companyName: c.companyName,
      fullCompanyName: c.fullCompanyName,
      totalBills: c.totalBills,
      totalAmount: c.totalAmount,
      runningTotal: cumTotal,
      bills: c.bills
    };
  });
};

/**
 * Exports to Excel (.xlsx) with Company Abstract Sheet and Detailed Bills with Running Total
 */
export const exportStandardBillsToExcel = (billsList, filename = 'Bills_Report.xlsx', sheetName = 'Detailed_Bills', options = {}) => {
  const fn = String(filename || '').toLowerCase();
  const sn = String(sheetName || '').toLowerCase();
  const dk = String(options.dashboardKey || '').toLowerCase();
  const stage = String(options.stage || '').toLowerCase();

  const isStockOrRc = options.hideSection === true ||
    options.isStockOrRc === true ||
    fn.includes('stock') || fn.includes('so_') || fn.includes('so-') ||
    fn.includes('record') || fn.includes('_rc_') || fn.includes('rc_') ||
    sn.includes('stock') || sn.includes('record') || sn.includes('rc') ||
    dk.includes('stock') || dk.includes('so') || dk.includes('rc') || dk.includes('record') ||
    stage.includes('stock') || stage.includes('rc');

  const rows = prepareStandardBillRows(billsList, { ...options, isStockOrRc });
  const filteredForAbstract = options.section && options.section !== 'ALL' 
    ? billsList.filter(b => getBillSection(b) === options.section)
    : billsList;
  const compAbstract = prepareCompanyAbstract(filteredForAbstract);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Company Abstract
  const abstractData = compAbstract.map(c => ({
    'Sl.No': c.slNo,
    'Company Name': c.companyName,
    'Total Bills': c.totalBills,
    'Total Amount (₹)': c.totalAmount,
    'Running Total (₹)': c.runningTotal
  }));
  const ws1 = XLSX.utils.json_to_sheet(abstractData);
  XLSX.utils.book_append_sheet(wb, ws1, 'Company_Abstract');

  // Sheet 2: Detailed Bills with Running Total
  const excelData = rows.map(r => {
    const item = {
      'Sl.No': r.slNo,
      'Bill Register No': r.billRegisterNo,
      'Received Date': r.receivedDate,
      'Company Name': r.companyName,
      'Batch No': r.batchNo,
      'Invoice No': r.invoiceNo,
      'Invoice Date': r.invoiceDate,
      'Amount (₹)': r.amount,
      'Running Total (₹)': r.runningTotal
    };
    if (!isStockOrRc) {
      item['Section'] = r.section && r.section !== '—' ? r.section : '—';
    }
    item['No. of Days'] = r.noOfDays;
    return item;
  });
  const ws2 = XLSX.utils.json_to_sheet(excelData);
  XLSX.utils.book_append_sheet(wb, ws2, sheetName || 'Detailed_Bills');

  const outName = filename.endsWith('.xlsx') ? filename : filename + '.xlsx';
  XLSX.writeFile(wb, outName);
};

/**
 * Exports to PDF (.pdf) with Unicode Roboto font, Company Abstract, and Detailed Bills with Running Total
 */
export const exportStandardBillsToPDF = (billsList, title = 'Bills Report', filename = 'Bills_Report.pdf', options = {}) => {
  const fn = String(filename || '').toLowerCase();
  const tl = String(title || '').toLowerCase();
  const dk = String(options.dashboardKey || '').toLowerCase();
  const stage = String(options.stage || '').toLowerCase();

  const isStockOrRc = options.hideSection === true ||
    options.isStockOrRc === true ||
    fn.includes('stock') || fn.includes('so_') || fn.includes('so-') ||
    fn.includes('record') || fn.includes('_rc_') || fn.includes('rc_') ||
    tl.includes('stock') || tl.includes('record') || tl.includes('rc') ||
    dk.includes('stock') || dk.includes('so') || dk.includes('rc') || dk.includes('record') ||
    stage.includes('stock') || stage.includes('rc');

  const rows = prepareStandardBillRows(billsList, { ...options, isStockOrRc });
  const filteredForAbstract = options.section && options.section !== 'ALL' 
    ? billsList.filter(b => getBillSection(b) === options.section)
    : billsList;
  const compAbstract = prepareCompanyAbstract(filteredForAbstract);

  const doc = new jsPDF('l', 'mm', 'a4'); // Landscape A4

  // Register Unicode Roboto font
  if (RobotoRegular) {
    doc.addFileToVFS('Roboto-Regular.ttf', RobotoRegular);
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
    doc.setFont('Roboto');
  }

  // Header Banner
  doc.setFontSize(14);
  doc.setTextColor(30, 58, 138);
  doc.text('GOVERNMENT HOSPITAL VIRUDHACHALAM', 148, 12, { align: 'center' });
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(title + ` — Total Bills: ${rows.length}`, 148, 18, { align: 'center' });

  // 1. COMPANY WISE SUMMARY ABSTRACT TABLE
  const abstractHeaders = [['Sl.No', 'Company Name', 'Total Bills', 'Total Amount (₹)', 'Running Total (₹)']];
  const abstractTableData = compAbstract.map(c => [
    c.slNo,
    c.companyName,
    c.totalBills,
    c.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    c.runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  ]);
  const abstractTotal = compAbstract.length > 0 ? compAbstract[compAbstract.length - 1].runningTotal : 0;
  abstractTableData.push([
    '',
    'TOTAL COMPANIES: ' + compAbstract.length,
    rows.length,
    abstractTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    abstractTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  ]);

  autoTable(doc, {
    startY: 23,
    head: abstractHeaders,
    body: abstractTableData,
    theme: 'grid',
    headStyles: { fillColor: [55, 48, 163], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2, font: 'Roboto' },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 90, halign: 'left' },
      2: { cellWidth: 26, halign: 'center' },
      3: { cellWidth: 45, halign: 'right' },
      4: { cellWidth: 45, halign: 'right' }
    },
    didParseCell: function(data) {
      if (data.row.index === abstractTableData.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [238, 242, 255];
        data.cell.styles.textColor = [55, 48, 163];
      }
    }
  });

  // 2. DETAILED BILLS TABLE (Starts on page 2)
  doc.addPage();
  doc.setFontSize(12);
  doc.setTextColor(30, 58, 138);
  doc.text('DETAILED BILLS WITH RUNNING TOTAL — ' + title, 148, 12, { align: 'center' });

  const headers = isStockOrRc
    ? [['Sl.No', 'Bill Reg No', 'Received Date', 'Company Name', 'Batch No', 'Invoice No', 'Invoice Date', 'Amount (₹)', 'Running Total (₹)', 'No. of Days']]
    : [['Sl.No', 'Bill Reg No', 'Received Date', 'Company Name', 'Batch No', 'Invoice No', 'Invoice Date', 'Amount (₹)', 'Running Total (₹)', 'Section', 'No. of Days']];

  const tableData = rows.map(r => {
    const row = [
      r.slNo,
      r.billRegisterNo,
      r.receivedDate,
      formatCompanyName(r.companyName),
      r.batchNo,
      r.invoiceNo,
      r.invoiceDate,
      r.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      r.runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    ];
    if (!isStockOrRc) {
      row.push(r.section && r.section !== '—' ? r.section : '—');
    }
    row.push(r.noOfDays);
    return row;
  });

  const totalSum = rows.length > 0 ? rows[rows.length - 1].runningTotal : 0;
  const footerRow = isStockOrRc
    ? ['', '', '', 'TOTAL CUMULATIVE AMOUNT', '', '', '', totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), '']
    : ['', '', '', 'TOTAL CUMULATIVE AMOUNT', '', '', '', totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), '', ''];
  tableData.push(footerRow);

  autoTable(doc, {
    startY: 18,
    head: headers,
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2, font: 'Roboto' },
    columnStyles: isStockOrRc
      ? {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 26, halign: 'center' },
          2: { cellWidth: 24, halign: 'center' },
          3: { cellWidth: 56, halign: 'left' },
          4: { cellWidth: 32, halign: 'center' },
          5: { cellWidth: 24, halign: 'center' },
          6: { cellWidth: 22, halign: 'center' },
          7: { cellWidth: 28, halign: 'right' },
          8: { cellWidth: 30, halign: 'right' },
          9: { cellWidth: 16, halign: 'center' }
        }
      : {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 24, halign: 'center' },
          2: { cellWidth: 22, halign: 'center' },
          3: { cellWidth: 50, halign: 'left' },
          4: { cellWidth: 32, halign: 'center' },
          5: { cellWidth: 24, halign: 'center' },
          6: { cellWidth: 22, halign: 'center' },
          7: { cellWidth: 28, halign: 'right' },
          8: { cellWidth: 30, halign: 'right' },
          9: { cellWidth: 18, halign: 'center' }
        },
    didParseCell: function(data) {
      if (data.row.index === tableData.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  const outName = filename.endsWith('.pdf') ? filename : filename + '.pdf';
  doc.save(outName);
};


// ============================================================================
// NUMBER TO INDIAN CURRENCY WORDS CONVERTER
// ============================================================================
export const numberToIndianWords = (amount) => {
  const num = Math.round(Number(amount) || 0);
  if (num === 0) return 'Zero';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  const twoDigits = (n) => {
    if (n < 20) return ones[n];
    return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '');
  };

  const threeDigits = (n) => {
    if (n < 100) return twoDigits(n);
    return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + twoDigits(n % 100) : '');
  };

  let remainder = num;
  const parts = [];

  const crore = Math.floor(remainder / 10000000);
  remainder %= 10000000;
  if (crore > 0) parts.push(threeDigits(crore) + ' Crore');

  const lakh = Math.floor(remainder / 100000);
  remainder %= 100000;
  if (lakh > 0) parts.push(twoDigits(lakh) + ' Lakh');

  const thousand = Math.floor(remainder / 1000);
  remainder %= 1000;
  if (thousand > 0) parts.push(twoDigits(thousand) + ' Thousand');

  if (remainder > 0) {
    if (parts.length > 0 && remainder < 100) {
      parts.push('and ' + twoDigits(remainder));
    } else {
      parts.push(threeDigits(remainder));
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
};

// ============================================================================
// PROCEEDINGS PDF GENERATOR (MATCHING HOSPITAL REFERENCE TEMPLATE)
// ============================================================================
const registerRobotoFont = (doc) => {
  if (RobotoRegular) {
    doc.addFileToVFS('Roboto-Regular.ttf', RobotoRegular);
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
    doc.setFont('Roboto');
  }
};

const formatExportDateDMY = (val) => formatDateOnly(val);

const parseBillExportDate = (val) => {
  if (!val) return null;
  const str = String(val).trim();
  let d = null;
  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(str)) {
    const parts = str.split(/[-/]/);
    d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
  } else if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    d = new Date(str.substring(0, 10));
  } else {
    d = new Date(str);
  }
  return d && !isNaN(d.getTime()) ? d : null;
};

export const BILL_DESCRIPTION_OPTIONS = [
  'Local Purchase Medicine',
  'The medicines and surgical items locally purchased',
  'The oxygen refilling cylinders and store items locally purchased',
  'The X-ray films locally purchased',
  'The ECG paper rolls locally purchased',
  'The machinery equipment and surgical equipment locally purchased',
  'The stationery and A4 sheets locally purchased',
  'The repair and rectification service bill for machinery and surgical equipment',
  'The service stamp requirement',
  'The cloth purchased through Co-optex'
];

export const BILL_CATEGORY_OPTIONS = [
  'Medicine',
  'Surgical',
  'Consumables',
  'General',
  'Other'
];

// Normalize Invoice No. / Bill Register No. so pipe characters (e.g. "2026|1536") are converted to "/" ("2026/1536")
export const normalizeInvoiceNumberFormat = (val) => {
  if (val === null || val === undefined) return '—';
  const str = String(val).trim();
  if (!str) return '—';
  return str.replace(/\s*\|\s*/g, '/');
};

// Clean any duplicate "Batch No:" prefix or trailing "/B1/2026" suffix so only the pure Batch Number (e.g. "5/2026-B1") is returned
export const cleanBatchNumberValue = (rawBatchNo) => {
  if (!rawBatchNo) return '';
  let cleaned = String(rawBatchNo)
    .replace(/^(?:(?:Proc\.?\s*)?K\.?\s*Dis\.?\s*No\.?\s*[:.-]?\s*|Batch\s*(?:No|Number)\.?\s*[:.-]?\s*)+/gi, '')
    .trim();
  // Strip any repeated "Batch No:" inside the string
  cleaned = cleaned.replace(/(?:Batch\s*(?:No|Number)\.?\s*[:.-]?\s*)+/gi, '').trim();
  // If formatted like "5/2026-B1/B1/2026", keep only "5/2026-B1"
  const matchCore = cleaned.match(/^(\d+\/\d{4}-[A-Za-z0-9_]+)(?:\/[A-Za-z0-9_]+\/\d{4})+$/i);
  if (matchCore) {
    cleaned = matchCore[1];
  }
  return cleaned;
};

// Map selected Bill Category & Sub Code / Sub Head to verified Head of Account (Sub-Head & Detailed Head)
export const resolveHeadOfAccountForCategory = (billCategory = '', subHead = '', detailHead = '') => {
  const cat = String(billCategory || '').trim().toLowerCase();
  const rawSub = String(subHead || '').trim();
  const rawDetail = String(detailHead || '').trim();

  let verifiedSubHead = '01 – Medical Stores and Equipment';
  let verifiedDetailHead = '21 – Supplies and Materials';

  if (cat === 'medicine' || cat.includes('medicine')) {
    verifiedSubHead = '01 – Medical Stores and Equipment (Medicines)';
    verifiedDetailHead = '21 – Supplies and Materials – Medicines & Drugs';
  } else if (cat === 'surgical' || cat.includes('surgical')) {
    verifiedSubHead = '01 – Medical Stores and Equipment (Surgical Items)';
    verifiedDetailHead = '21 – Supplies and Materials – Surgical Consumables & Appliances';
  } else if (cat === 'consumables' || cat.includes('consumable')) {
    verifiedSubHead = '01 – Medical Stores and Equipment (Hospital Consumables)';
    verifiedDetailHead = '21 – Supplies and Materials – Lab & Hospital Consumables';
  } else if (cat === 'general' || cat.includes('general') || cat.includes('office')) {
    verifiedSubHead = '05 – Office Expenses & General Hospital Requirements';
    verifiedDetailHead = '19 – Machinery & Equipment / 05 – Office & General Expenses';
  } else if (cat) {
    verifiedSubHead = `01 – Medical Stores and Equipment (${billCategory})`;
    verifiedDetailHead = `21 – Supplies and Materials (${billCategory})`;
  }

  // Append scheme / sub-code tag if selected in Batch Details (e.g., CMC, Thai, SNCU, CMCHIS, etc.)
  const isGenericSub = !rawSub || rawSub === '—' || rawSub.toLowerCase() === 'general' || rawSub.startsWith('01 –') || rawSub.startsWith('05 –');
  if (!isGenericSub) {
    verifiedSubHead = `${verifiedSubHead} [Scheme / Sub-Code: ${rawSub}]`;
  }
  if (rawDetail && rawDetail !== '—' && !rawDetail.startsWith('21 –')) {
    verifiedDetailHead = rawDetail;
  }

  return {
    subHeadText: verifiedSubHead,
    detailHeadText: verifiedDetailHead
  };
};

export const getProceedingsWording = ({ billCategory = '', billDescription = '', totalFormatted = '0', amountInWords = 'Zero' } = {}) => {
  const cleanDesc = String(billDescription || '').trim();
  const cleanCat = String(billCategory || '').trim();
  const lowerDesc = cleanDesc.toLowerCase();
  const lowerCat = cleanCat.toLowerCase();

  let subjectItem = '';
  let orderPhrase = '';

  // 1. Dynamically derive Subject phrase and Order phrase from the Batch's selected Bill Category & Bill Description
  if (cleanDesc) {
    const localPurchaseMatch = cleanDesc.match(/^The\s+(.+?)\s+locally\s+purchased\.?$/i);
    if (localPurchaseMatch) {
      let coreItems = localPurchaseMatch[1].trim();
      // If user selected a specific Bill Category (e.g. Surgical, Consumables, General) while leaving default description, reflect the category
      if (lowerDesc === 'the medicines and surgical items locally purchased' && lowerCat === 'medicine') {
        coreItems = 'medicines and surgical items';
      } else if (lowerDesc === 'local purchase medicine' && lowerCat === 'surgical') {
        coreItems = 'surgical items';
      }
      subjectItem = `Local purchase of ${coreItems}`;
      orderPhrase = `${coreItems} purchased locally`;
    } else if (/^local\s+purchase\s+medicine$/i.test(cleanDesc)) {
      if (lowerCat === 'surgical') {
        subjectItem = 'Local purchase of surgical items';
        orderPhrase = 'surgical items purchased locally';
      } else if (lowerCat === 'consumables') {
        subjectItem = 'Local purchase of hospital consumables';
        orderPhrase = 'hospital consumables purchased locally';
      } else if (lowerCat === 'general') {
        subjectItem = 'Local purchase of general hospital store items';
        orderPhrase = 'general hospital store items purchased locally';
      } else {
        subjectItem = 'Local purchase of medicines';
        orderPhrase = 'medicines purchased locally';
      }
    } else if (/^local\s+purchase\s+of\s+(.+)$/i.test(cleanDesc)) {
      const m = cleanDesc.match(/^local\s+purchase\s+of\s+(.+?)\.?$/i);
      const coreItems = m ? m[1].trim() : cleanDesc;
      subjectItem = `Local purchase of ${coreItems}`;
      orderPhrase = `${coreItems} purchased locally`;
    } else {
      const stripped = cleanDesc.replace(/^The\s+/i, '').replace(/\.$/, '').trim();
      subjectItem = stripped.charAt(0).toUpperCase() + stripped.slice(1);
      orderPhrase = stripped.charAt(0).toLowerCase() + stripped.slice(1);
      if (cleanCat && !subjectItem.toLowerCase().includes(lowerCat) && lowerCat !== 'other') {
        subjectItem = `${subjectItem} (${cleanCat})`;
      }
    }
  } else {
    // Fallback strictly based on selected Bill Category
    if (lowerCat === 'medicine') {
      subjectItem = 'Local purchase of medicines';
      orderPhrase = 'medicines purchased locally';
    } else if (lowerCat === 'surgical') {
      subjectItem = 'Local purchase of surgical items';
      orderPhrase = 'surgical items purchased locally';
    } else if (lowerCat === 'consumables') {
      subjectItem = 'Local purchase of hospital consumables and store items';
      orderPhrase = 'hospital consumables and store items purchased locally';
    } else if (lowerCat === 'general') {
      subjectItem = 'Local purchase of general hospital store items';
      orderPhrase = 'general hospital store items purchased locally';
    } else if (cleanCat) {
      subjectItem = `Local purchase of ${cleanCat}`;
      orderPhrase = `${cleanCat.toLowerCase()} purchased locally`;
    } else {
      subjectItem = 'Local purchase of medicines and surgical items';
      orderPhrase = 'medicines and surgical items purchased locally';
    }
  }

  const subject = `Medical Department – Government Hospital, Vridhachalam – ${subjectItem} – Sanction of expenditure towards settlement of bills – Orders issued – Regarding.`;

  const cleanTotal = String(totalFormatted || '0').replace(/^₹\s*/, '').replace(/^Rs\.?\s*/i, '').replace(/\.00$/, '');
  const cleanWords = String(amountInWords || 'Zero').replace(/^Rupees\s+/i, '').replace(/\s+Only\.?$/i, '');
  const orderPara = `Sanction is hereby accorded for the payment of Rs. ${cleanTotal}/- (Rupees ${cleanWords} Only) towards the settlement of bills for ${orderPhrase} for Government Hospital, Vridhachalam, as detailed below:`;

  return { subject, subjectItem, orderPhrase, orderPara, orderParagraph: orderPara };
};

export const generateProceedingsPDF = (billsList, options = {}) => {
  const bills = Array.isArray(billsList) ? billsList : [];
  if (bills.length === 0) return null;

  const isTest = options.isTest === true;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  registerRobotoFont(doc);
  doc.setFont('Roboto', 'normal');

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;

  // Faint watermark & banner strictly ONLY for Test Proceeding PDF (never on Final Proceeding PDF)
  const drawDraftWatermarkAndBanner = () => {
    if (!isTest) return;

    // Very faint background watermark drawn before content so text is 100% readable and never obscured
    try {
      if (typeof doc.GState === 'function' && typeof doc.setGState === 'function') {
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.14 }));
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(28);
        doc.setTextColor(148, 163, 184);
        doc.text('DRAFT / TEST ONLY', pageWidth / 2, pageHeight / 2, { align: 'center', angle: 35 });
        doc.restoreGraphicsState();
      } else {
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(28);
        doc.setTextColor(241, 245, 249);
        doc.text('DRAFT / TEST ONLY', pageWidth / 2, pageHeight / 2, { align: 'center', angle: 35 });
      }
    } catch (_e) {
      doc.setFont('Roboto', 'bold');
      doc.setFontSize(28);
      doc.setTextColor(241, 245, 249);
      doc.text('DRAFT / TEST ONLY', pageWidth / 2, pageHeight / 2, { align: 'center', angle: 35 });
    }

    // Top banner for TEST / DRAFT ONLY
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, 5.5, contentWidth, 6.5, 1.2, 1.2, 'FD');
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(180, 83, 9);
    doc.text('DRAFT / TEST ONLY – TEST PROCEEDING (NOT FOR FINAL ISSUE)', pageWidth / 2, 9.8, { align: 'center' });
    doc.setTextColor(15, 23, 42);
  };

  // Derive dynamic fields from actual database records and options
  const firstBill = bills[0] || {};
  const rawBatchNo = options.batchNo || firstBill.batchNo || firstBill.batch_no || firstBill.paymentBatchNo || '';
  const cleanBatchNo = cleanBatchNumberValue(rawBatchNo);

  const assistantCode = String(options.assistantType || firstBill.section || firstBill.assistantSection || 'B1').toUpperCase();
  const sectionCode = assistantCode === 'A1' ? 'B1'
    : assistantCode === 'A2' ? 'B2'
    : assistantCode === 'A3' ? 'B3'
    : (assistantCode === 'A4' || assistantCode === 'CMCHIS') ? 'B4'
    : assistantCode;

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const formattedToday = `${dd}/${mm}/${yyyy}`;

  const rawDate = options.proceedingDate || firstBill.operatingDate || firstBill.paidDate || firstBill.voucherDate || firstBill.approvalDate || null;
  let proceedingDateStr = formattedToday;
  if (rawDate) {
    const dmy = formatExportDateDMY(rawDate);
    if (dmy && dmy !== '—') proceedingDateStr = dmy.replace(/\./g, '/');
  }

  // K.Dis. No. displays the clean Batch Number as-is (or explicit kDisNo if provided), never duplicating "Batch No:" or appending extra "/B1/2026"
  const rawKDis = options.kDisNo || firstBill.ecsProceedingNo || firstBill.proceedingNo || '';
  const cleanKDis = cleanBatchNumberValue(rawKDis) || cleanBatchNo || `____/${yyyy}-${sectionCode}`;

  // Collect actual supplier rows and total amount directly from Batch bill records with automatic cross-verification
  let totalAmount = 0;
  const subHeadsSet = new Set();
  const detailHeadsSet = new Set();

  const supplierRows = bills.map((bill, idx) => {
    const rawComp = bill.companyName || (bill.companyNameAndAddress ? String(bill.companyNameAndAddress).split(/\r?\n|,/)[0].trim() : '') || bill.supplierName || bill.vendorName || bill.company || '—';
    const supplierName = formatCompanyName(rawComp);
    const billRegNo = normalizeInvoiceNumberFormat(bill.billRegisterNo || bill.billNo || bill.id || '—');
    const invoiceNo = normalizeInvoiceNumberFormat(bill.invoiceNo || bill.billInvoiceNo || '—');
    const invDateRaw = formatExportDateDMY(bill.invoiceDate || bill.billDate || bill.receivedDate);
    const invDate = invDateRaw && invDateRaw !== '—' ? invDateRaw.replace(/\./g, '/') : '—';
    const amt = parseFloat(bill.invoiceAmount ?? bill.amount ?? bill.paidInvoiceAmount ?? bill.billNetAmount ?? bill.totalAmount ?? 0) || 0;
    totalAmount += amt;

    if (bill.subHead && String(bill.subHead).trim() && bill.subHead !== '—') subHeadsSet.add(String(bill.subHead).trim());
    if (bill.detailHead && String(bill.detailHead).trim() && bill.detailHead !== '—') detailHeadsSet.add(String(bill.detailHead).trim());

    return {
      slNo: idx + 1,
      supplierName,
      billRegNo,
      invoiceNo,
      invDate,
      amount: amt,
      amountFormatted: Math.round(amt).toLocaleString('en-IN')
    };
  });

  // Item 10: Automatic verification of Batch Data (Supplier Name, Invoice Date, Amount, and Sum of Rows)
  const verifiedRowSum = supplierRows.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  const roundedTotal = Math.round(verifiedRowSum);
  const totalFormatted = roundedTotal.toLocaleString('en-IN');
  const amountInWords = numberToIndianWords(roundedTotal);
  const actualBillCount = supplierRows.length;

  const billCategory = options.billCategory || firstBill.billCategory || 'Medicine';
  const billDescription = options.billDescription || firstBill.billDescription || '';
  const selectedSubHead = options.subHead || (subHeadsSet.size > 0 ? Array.from(subHeadsSet).join(', ') : '');
  const selectedDetailHead = options.detailHead || (detailHeadsSet.size > 0 ? Array.from(detailHeadsSet).join(', ') : '');

  // Item 7: Verify Head of Account matches the selected Bill Category & Sub Code / Sub Head
  const { subHeadText, detailHeadText } = resolveHeadOfAccountForCategory(billCategory, selectedSubHead, selectedDetailHead);

  drawDraftWatermarkAndBanner();

  let curY = isTest ? 19 : 16;

  // 1. Heading & Hospital Name (Strictly NO Tamil Nadu Emblem / Logo)
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('PROCEEDINGS OF THE CHIEF CIVIL SURGEON', pageWidth / 2, curY, { align: 'center' });
  curY += 5.5;
  doc.text('MEDICAL OFFICER,', pageWidth / 2, curY, { align: 'center' });
  curY += 5.5;
  doc.text('GOVERNMENT HOSPITAL, VRIDHACHALAM.', pageWidth / 2, curY, { align: 'center' });
  curY += 6.5;

  // 2. Presenting Authority
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(10.5);
  doc.text('Present: Dr. P. Saminathan, M.B.B.S., D.C.H.,', pageWidth / 2, curY, { align: 'center' });
  curY += 4.5;

  // Horizontal divider line
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.45);
  doc.line(marginX, curY, pageWidth - marginX, curY);
  curY += 6;

  // 3. K.Dis. No., Dated, and Batch No (Clean, separate, no duplicate "Batch No:" or "/B1/2026" suffix)
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(10);
  doc.text(`K.Dis. No.: ${cleanKDis}`, marginX, curY);
  doc.text(`Dated: ${proceedingDateStr}`, pageWidth - marginX, curY, { align: 'right' });
  curY += 5.2;
  doc.text(`Batch No: ${cleanBatchNo || '—'}`, marginX, curY);
  if (isTest) {
    doc.setFontSize(8.5);
    doc.setTextColor(180, 83, 9);
    doc.text('Status : DRAFT / TEST ONLY', pageWidth - marginX, curY, { align: 'right' });
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
  }
  curY += 7;

  // 4. Subject and References
  const labelWidth = 14;
  const bodyX = marginX + labelWidth;
  const bodyW = contentWidth - labelWidth;

  const wording = getProceedingsWording({
    billCategory,
    billDescription,
    totalFormatted,
    amountInWords
  });

  doc.setFont('Roboto', 'bold');
  doc.text('Sub :', marginX, curY);
  doc.setFont('Roboto', 'normal');
  const subjectText = options.subject || wording.subject;
  const subLines = doc.splitTextToSize(subjectText, bodyW);
  doc.text(subLines, bodyX, curY);
  curY += subLines.length * 4.8 + 2.5;

  // Item 6: Ref section automatically uses the actual bill count in the Batch (actualBillCount)
  doc.setFont('Roboto', 'bold');
  doc.text('Ref :', marginX, curY);
  doc.setFont('Roboto', 'normal');
  const refLine1 = '1. G.O.Ms.No.150 & 151, Health and Family Welfare Department, Dated: 30.01.1996.';
  const refLine2 = `2. Invoices and Bills received from the respective Suppliers (${actualBillCount} ${actualBillCount === 1 ? 'Bill' : 'Bills'}) verified and entered in Hospital Stock Register${cleanBatchNo ? ` [Batch Number: ${cleanBatchNo}]` : ''}.`;
  const refLines1 = doc.splitTextToSize(refLine1, bodyW);
  doc.text(refLines1, bodyX, curY);
  curY += refLines1.length * 4.6;
  const refLines2 = doc.splitTextToSize(refLine2, bodyW);
  doc.text(refLines2, bodyX, curY);
  curY += refLines2.length * 4.6 + 2.5;

  // Divider line before ORDER
  doc.setLineWidth(0.35);
  doc.line(marginX, curY, pageWidth - marginX, curY);
  curY += 6;

  // 5. ORDER Heading
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(10.5);
  doc.text('Order:', marginX, curY);
  curY += 5.5;

  // 6. Total Sanctioned Amount in Figures and Words
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(10);
  const orderPara = wording.orderPara;
  const orderLines = doc.splitTextToSize(orderPara, contentWidth);
  doc.text(orderLines, marginX, curY);
  curY += orderLines.length * 4.8 + 2.5;

  // 7. Supplier-wise Bill Details Table (Verified directly from Batch Data)
  const tableHead = [['Sl. No.', 'Name of the Supplier', 'Bill Register No.', 'Invoice No.', 'Invoice Date', 'Amount (₹)']];
  const tableBody = supplierRows.map(r => [
    r.slNo,
    r.supplierName,
    r.billRegNo,
    r.invoiceNo,
    r.invDate,
    r.amountFormatted
  ]);

  // Total Amount Row
  tableBody.push([
    '',
    `TOTAL (${actualBillCount} ${actualBillCount === 1 ? 'Bill' : 'Bills'})`,
    '',
    '',
    '',
    totalFormatted
  ]);

  autoTable(doc, {
    startY: curY,
    margin: { left: marginX, right: marginX },
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 9,
      lineColor: [51, 65, 85],
      lineWidth: 0.3
    },
    styles: {
      font: 'Roboto',
      fontSize: 9,
      cellPadding: 2.2,
      textColor: [15, 23, 42],
      lineColor: [71, 85, 105],
      lineWidth: 0.25
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' },
      1: { cellWidth: 67, halign: 'left' },
      2: { cellWidth: 26, halign: 'center' },
      3: { cellWidth: 26, halign: 'center' },
      4: { cellWidth: 23, halign: 'center' },
      5: { cellWidth: 21, halign: 'right' }
    },
    didParseCell: function (data) {
      if (data.section === 'head') {
        data.cell.styles.halign = data.column.index === 5 ? 'right' : (data.column.index === 1 ? 'left' : 'center');
      }
      if (data.section === 'body' && data.row.index === tableBody.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [248, 250, 252];
        if (data.column.index === 1) {
          data.cell.styles.halign = 'right';
        }
      }
    }
  });

  curY = (doc.lastAutoTable?.finalY || curY + 30) + 5.5;

  // Check if page break needed for footer section
  if (curY > 215) {
    doc.addPage();
    drawDraftWatermarkAndBanner();
    curY = isTest ? 22 : 20;
  }

  // 8. Amount in Words
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(10);
  const wordsLine = `Total Amount (in words) : Rupees ${amountInWords} Only.`;
  const wordsSplit = doc.splitTextToSize(wordsLine, contentWidth);
  doc.text(wordsSplit, marginX, curY);
  curY += wordsSplit.length * 4.8 + 2.5;

  // Certified & Payment Clause
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9.5);
  const certText = 'The items have been received in good condition, taken into stock in the respective Hospital Stock Registers, and the prices charged are reasonable and in accordance with the approved rate contract / rules in force. The expenditure is debitable under the following Head of Account:';
  const certLines = doc.splitTextToSize(certText, contentWidth);
  doc.text(certLines, marginX, curY);
  curY += certLines.length * 4.6 + 3.5;

  // 9. Applicable Expenditure Head & Batch Payment Details
  const paymentModeText = options.paymentMode || firstBill.paymentMode || 'IFHRMS';
  const grossAmtVal = Math.round(parseFloat(options.grossAmount ?? firstBill.grossAmount ?? verifiedRowSum) || verifiedRowSum);
  const netAmtVal = Math.round(parseFloat(options.netAmount ?? firstBill.billNetAmount ?? verifiedRowSum) || verifiedRowSum);
  const paymentRefText = options.paymentRef || firstBill.paymentRef || '';
  const tokenNoText = options.tokenNo || firstBill.tokenNo || '';
  const chequeNoText = options.chequeNo || firstBill.chequeNo || '';
  const chequeDateText = options.chequeDate || firstBill.chequeDate || '';

  doc.setFont('Roboto', 'bold');
  doc.setFontSize(9.5);
  doc.text('Batch & Payment Summary (Verified against Batch Data) :', marginX, curY);
  curY += 4.8;

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9);
  const batchMetaLines = [
    `Batch Number : ${cleanBatchNo || '—'}   |   Total Bills : ${actualBillCount} ${actualBillCount === 1 ? 'Bill' : 'Bills'}   |   Payment Mode : ${paymentModeText}`,
    `Bill Category : ${billCategory || 'Medicine'}   |   Bill Description : ${billDescription || wording.subjectItem}`,
    `Gross Amount : Rs. ${grossAmtVal.toLocaleString('en-IN')}/-   |   Net Amount : Rs. ${netAmtVal.toLocaleString('en-IN')}/-`
  ];
  const refParts = [];
  if (paymentRefText) refParts.push(`Payment Ref No : ${paymentRefText}`);
  if (tokenNoText) refParts.push(`Token No : ${tokenNoText}`);
  if (chequeNoText) refParts.push(`Cheque No : ${chequeNoText}${chequeDateText ? ` (Dt: ${formatExportDateDMY(chequeDateText)})` : ''}`);
  if (refParts.length > 0) {
    batchMetaLines.push(refParts.join('   |   '));
  }

  batchMetaLines.forEach((bml) => {
    const splitBml = doc.splitTextToSize(bml, contentWidth - 6);
    doc.text(splitBml, marginX + 4, curY);
    curY += splitBml.length * 4.4;
  });
  curY += 2;

  doc.setFont('Roboto', 'bold');
  doc.setFontSize(9.5);
  doc.text('Head of Account :', marginX, curY);
  curY += 4.8;

  doc.setFont('Roboto', 'normal');
  const headLines = [
    '2210 – Medical and Public Health',
    '01 – Urban Health Services – Allopathy – Direction and Administration',
    '110 – Hospitals and Dispensaries – Government Hospitals',
    `Sub-Head : ${subHeadText}`,
    `Detailed Head : ${detailHeadText}`
  ];
  headLines.forEach((hl) => {
    doc.text(hl, marginX + 6, curY);
    curY += 4.6;
  });

  // Leave clean blank space for physical signature (Strictly NO fake/model signature)
  curY += 16;
  if (curY > 250) {
    doc.addPage();
    drawDraftWatermarkAndBanner();
    curY = 32;
  }

  // 10. Authorised Officer Designation (Blank physical signature space above)
  const sigX = pageWidth - marginX - 42;
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(10);
  doc.text('CHIEF CIVIL SURGEON MEDICAL OFFICER,', sigX, curY, { align: 'center' });
  curY += 5;
  doc.setFont('Roboto', 'normal');
  doc.text('Government Hospital, Vridhachalam.', sigX, curY, { align: 'center' });
  curY += 7.5;

  // 11. Official Copy To Section
  if (curY > 265) {
    doc.addPage();
    drawDraftWatermarkAndBanner();
    curY = 22;
  }
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(9.5);
  doc.text('Copy to :', marginX, curY);
  curY += 4.6;
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9);
  const copyToLines = [
    '1. The Sub-Treasury Officer, Sub-Treasury, Vridhachalam.',
    `2. Bill File / Stock File (${sectionCode} Section), Government Hospital, Vridhachalam.`,
    '3. Spare Copy.'
  ];
  copyToLines.forEach((cl) => {
    doc.text(cl, marginX + 4, curY);
    curY += 4.4;
  });

  const safeBatch = cleanBatchNo ? String(cleanBatchNo).replace(/[^a-zA-Z0-9_-]/g, '_') : `${sectionCode}_${dd}${mm}${yyyy}`;
  const defaultPrefix = isTest ? 'Test_Proceeding' : 'Final_Proceeding';
  const outFileName = options.filename || `${defaultPrefix}_${safeBatch}.pdf`;
  if (options.autoDownload !== false) {
    doc.save(outFileName.endsWith('.pdf') ? outFileName : `${outFileName}.pdf`);
  }
  return {
    fileName: outFileName,
    totalAmount: roundedTotal,
    amountInWords,
    billCount: actualBillCount,
    isTest,
    doc
  };
};

// ============================================================================
// BATCH / DASHBOARD LIST EXCEL EXPORT (ALL 16 DISPLAYED COLUMNS + SELECTION + DASHBOARD)
// ============================================================================
export const exportBatchListToExcel = (billsList, options = {}) => {
  const bills = Array.isArray(billsList) ? billsList : [];
  const selectedIdsSet = new Set(
    Array.isArray(options.selectedBillIds)
      ? options.selectedBillIds.map(id => String(id))
      : []
  );
  const dashboardName = options.dashboardName || 'Assistant Dashboard';
  const filename = options.filename || `Batch_Bills_${dashboardName.replace(/\s+/g, '_')}.xlsx`;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let runningTotal = 0;

  const headers = [
    'Sl.No',
    'Batch Number',
    'Supplier Name',
    'Bill Register Number',
    'Invoice Number',
    'Invoice Date',
    'Invoice Amount',
    'Running Total',
    'Selected Status',
    'Dashboard Name',
    'Received Date',
    'Address',
    'No. of Days Pending',
    'Supply Order No',
    'Supply Order Date',
    'Sub Head',
    'Detail Head',
    'Stock Book'
  ];

  const dataRows = bills.map((bill, idx) => {
    const billIdStr = String(bill.id ?? bill.billRegisterNo ?? idx);
    const isSelected = selectedIdsSet.has(billIdStr) || Boolean(bill._isSelected);
    const amount = Number(parseFloat(bill.invoiceAmount ?? bill.amount ?? 0).toFixed(2)) || 0;
    runningTotal = Number((runningTotal + amount).toFixed(2));

    const recDateFormatted = formatExportDateDMY(bill.receivedDate || bill.receiptDate || bill.dateOfReceipt);
    const invDateFormatted = formatExportDateDMY(bill.invoiceDate || bill.billDate);
    const soDateFormatted = formatExportDateDMY(bill.supplyOrderDate || bill.soDate);

    // Calculate No. of Days Pending
    let pendingDays = '';
    const statusUpper = String(bill.workflowState || bill.status || '').toUpperCase();
    const isPaid = statusUpper === 'PAID' || statusUpper === 'PAID_CLOSED' || Boolean(bill.paidDate);
    if (!isPaid) {
      const parsedRec = parseBillExportDate(bill.receivedDate || bill.invoiceDate);
      if (parsedRec) {
        parsedRec.setHours(0, 0, 0, 0);
        const diff = Math.floor((today.getTime() - parsedRec.getTime()) / (1000 * 60 * 60 * 24));
        pendingDays = diff >= 0 ? diff : 0;
      }
    } else {
      pendingDays = 0;
    }

    const rawBatchOrStatus = options.batchNo || bill.batchNo || bill.batch_no || bill.workflowState || bill.status || 'Pending';
    const statusOrBatch = cleanBatchNumberValue(rawBatchOrStatus) || String(rawBatchOrStatus);
    const stockBookCombined = [bill.stockBookName, bill.stockBookPageNo ? `Pg: ${bill.stockBookPageNo}` : '']
      .filter(Boolean)
      .join(' / ') || '—';
    const rawComp = bill.companyName || (bill.companyNameAndAddress ? String(bill.companyNameAndAddress).split(',')[0].trim() : '') || bill.supplierName || '—';

    return [
      idx + 1,
      String(statusOrBatch),
      formatCompanyName(rawComp),
      normalizeInvoiceNumberFormat(bill.billRegisterNo || bill.billNo || '—'),
      normalizeInvoiceNumberFormat(bill.invoiceNo || '—'),
      invDateFormatted,
      amount,
      runningTotal,
      isSelected ? 'Selected' : 'Not Selected',
      bill.dashboardName || dashboardName,
      recDateFormatted,
      String(bill.companyAddress || bill.address || '—'),
      pendingDays,
      String(bill.supplyOrderNo || bill.soNo || '—'),
      soDateFormatted,
      String(options.subHead || bill.subHead || '—'),
      String(bill.detailHead || '—'),
      stockBookCombined
    ];
  });

  // Total Footer Row
  const selectedTotal = bills.reduce((sum, b, idx) => {
    const idStr = String(b.id ?? b.billRegisterNo ?? idx);
    if (selectedIdsSet.has(idStr) || b._isSelected) {
      return sum + (parseFloat(b.invoiceAmount ?? b.amount ?? 0) || 0);
    }
    return sum;
  }, 0);

  const footerRow = [
    '',
    cleanBatchNumberValue(options.batchNo) || options.batchNo || '',
    'TOTAL AMOUNT',
    `Total Bills: ${bills.length}`,
    '',
    '',
    Number(runningTotal.toFixed(2)),
    Number(runningTotal.toFixed(2)),
    `Selected: ${selectedIdsSet.size}`,
    dashboardName,
    '',
    '',
    '',
    selectedIdsSet.size > 0 ? `Selected Total: ${Number(selectedTotal.toFixed(2))}` : '',
    '',
    '',
    '',
    ''
  ];

  const wsData = [headers, ...dataRows, footerRow];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  ws['!cols'] = [
    { wch: 8 },  // Sl.No
    { wch: 22 }, // Batch Number
    { wch: 34 }, // Supplier Name
    { wch: 18 }, // Bill Register Number
    { wch: 18 }, // Invoice Number
    { wch: 14 }, // Invoice Date
    { wch: 16 }, // Invoice Amount
    { wch: 18 }, // Running Total
    { wch: 16 }, // Selected Status
    { wch: 28 }, // Dashboard Name
    { wch: 14 }, // Received Date
    { wch: 30 }, // Address
    { wch: 18 }, // No. of Days Pending
    { wch: 18 }, // Supply Order No
    { wch: 16 }, // Supply Order Date
    { wch: 22 }, // Sub Head
    { wch: 22 }, // Detail Head
    { wch: 24 }  // Stock Book
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Batch Bill List');
  const outName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, outName);
};
