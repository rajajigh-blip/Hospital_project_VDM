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
  if (!b) return 'A1';
  const s = String(b.status || '').toUpperCase();
  const asst = String(b.assistantTypeSource || b.sourceAssistant || b.targetAssistant || b.currentStageTable || '').toUpperCase();
  const sub = String(b.subHead || '').toUpperCase();

  if (asst === 'A1' || asst === 'B1' || s.includes('A1') || s.includes('B1')) return 'A1';
  if (asst === 'A2' || asst === 'B2' || s.includes('A2') || s.includes('B2')) return 'A2';
  if (asst === 'A3' || asst === 'B3' || s.includes('A3') || s.includes('B3')) return 'A3';
  if (asst === 'A4' || asst === 'CMCHIS' || s.includes('CMCHIS') || s.includes('A4') || sub.includes('CMCHIS')) return 'CMCHIS';
  if (asst === 'RC' || s.includes('RC') || s.includes('RECORD_CLERK')) return 'RC';
  return 'A1';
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
 * Prepares standard rows with Running Total (Cumulative Sum)
 */
export const prepareStandardBillRows = (billsList, options = {}) => {
  const { sortBy = 'date', section = 'ALL' } = options;

  let filtered = [...billsList];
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
 * Exports to Excel (.xlsx) with Unicode, Company, Batch, Date, and Running Total
 */
export const exportStandardBillsToExcel = (billsList, filename = 'Bills_Report.xlsx', sheetName = 'Bills', options = {}) => {
  const rows = prepareStandardBillRows(billsList, options);
  const excelData = rows.map(r => ({
    'Sl.No': r.slNo,
    'Bill Register No': r.billRegisterNo,
    'Received Date': r.receivedDate,
    'Company Name': r.companyName,
    'Batch No': r.batchNo,
    'Invoice No': r.invoiceNo,
    'Invoice Date': r.invoiceDate,
    'Amount (₹)': r.amount,
    'Running Total (₹)': r.runningTotal,
    'Section': r.section,
    'No. of Days': r.noOfDays
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(excelData);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const outName = filename.endsWith('.xlsx') ? filename : filename + '.xlsx';
  XLSX.writeFile(wb, outName);
};

/**
 * Exports to PDF (.pdf) with Unicode Roboto font, Company, Batch, Date, and Running Total
 */
export const exportStandardBillsToPDF = (billsList, title = 'Bills Report', filename = 'Bills_Report.pdf', options = {}) => {
  const rows = prepareStandardBillRows(billsList, options);
  const doc = new jsPDF('l', 'mm', 'a4'); // Landscape A4 for 10 columns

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

  const headers = [['Sl.No', 'Bill Reg No', 'Received Date', 'Company Name', 'Batch No', 'Invoice No', 'Invoice Date', 'Amount (₹)', 'Running Total (₹)', 'Section']];
  const tableData = rows.map(r => [
    r.slNo,
    r.billRegisterNo,
    r.receivedDate,
    formatCompanyName(r.companyName),
    r.batchNo,
    r.invoiceNo,
    r.invoiceDate,
    r.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    r.runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    r.section
  ]);

  const totalSum = rows.length > 0 ? rows[rows.length - 1].runningTotal : 0;
  tableData.push([
    '',
    '',
    '',
    'TOTAL CUMULATIVE AMOUNT',
    '',
    '',
    '',
    totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    ''
  ]);

  autoTable(doc, {
    startY: 22,
    head: headers,
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2, font: 'Roboto' },
    columnStyles: {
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
