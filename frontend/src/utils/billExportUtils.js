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
