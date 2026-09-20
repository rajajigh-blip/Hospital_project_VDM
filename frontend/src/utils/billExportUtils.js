import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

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
 * Truncates company name to maximum 20 letters and appends dots
 * Example: "SRI RAJAYAN AGENCY T......."
 */
export const formatCompanyName = (name) => {
  if (!name) return '—';
  let str = String(name).trim();
  if (str.includes(',')) {
    str = str.split(',')[0].trim();
  }
  if (str.length > 20) {
    return str.substring(0, 20) + '.......';
  }
  return str;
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
 * Strictly allowed 8 columns with Running Total
 * 1. Sl.No
 * 2. Received Date
 * 3. Company Name (max 20 letters, e.g. SRI RAJAYAN AGENCY T.......)
 * 4. Invoice No
 * 5. Invoice Date
 * 6. Amount
 * 7. Running Total
 * 8. No. of Days
 */
export const prepareStandardBillRows = (billsList, dashboardKey = '') => {
  let runningTotal = 0;
  return billsList.map((b, idx) => {
    const amt = parseFloat(b.amount || b.invoiceAmount || b.billNetAmount || 0) || 0;
    runningTotal += amt;

    const rawRecDate = b.receivedDate || b.stockReceivedAt || b.stock1ReceivedAt || b.stock2ReceivedAt || b.stock3ReceivedAt || b.stock4ReceivedAt || b.stock5ReceivedAt || b.b1ReceivedAt || b.billSectionOfficerReceivedAt || b.createdAt || '';
    const recDate = formatDateOnly(rawRecDate);
    const compName = formatCompanyName(b.companyNameAndAddress || b.companyName);
    const invNo = b.invoiceNo || '—';
    const invDate = formatDateOnly(b.invoiceDate);
    const noOfDays = calculateNoOfDays(b);

    return {
      slNo: idx + 1,
      receivedDate: recDate,
      companyName: compName,
      invoiceNo: invNo,
      invoiceDate: invDate,
      amount: amt,
      runningTotal: runningTotal,
      noOfDays: noOfDays,
      rawBill: b
    };
  });
};

/**
 * Exports exactly the 8 standard columns with Running Total to Excel (.xlsx)
 */
export const exportStandardBillsToExcel = (billsList, filename = 'Bills_Report.xlsx', sheetName = 'Bills') => {
  const rows = prepareStandardBillRows(billsList);
  const excelData = rows.map(r => ({
    'Sl.No': r.slNo,
    'Received Date': r.receivedDate,
    'Company Name': r.companyName,
    'Invoice No': r.invoiceNo,
    'Invoice Date': r.invoiceDate,
    'Amount': r.amount,
    'Running Total': r.runningTotal,
    'No. of Days': r.noOfDays
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(excelData);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const outName = filename.endsWith('.xlsx') ? filename : filename + '.xlsx';
  XLSX.writeFile(wb, outName);
};

/**
 * Exports exactly the 8 standard columns with Running Total to PDF (.pdf)
 */
export const exportStandardBillsToPDF = (billsList, title = 'Bills Report', filename = 'Bills_Report.pdf') => {
  const rows = prepareStandardBillRows(billsList);
  const doc = new jsPDF('p', 'mm', 'a4');

  doc.setFontSize(13);
  doc.setTextColor(30, 58, 138);
  doc.text("Government Hospital Virudhachalam", 14, 12);
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(title, 14, 18);

  const headers = [['Sl.No', 'Received Date', 'Company Name', 'Invoice No', 'Invoice Date', 'Amount (₹)', 'Running Total (₹)', 'No. of Days']];
  const tableData = rows.map(r => [
    r.slNo,
    r.receivedDate,
    r.companyName,
    r.invoiceNo,
    r.invoiceDate,
    r.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    r.runningTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    r.noOfDays
  ]);

  const totalSum = rows.length > 0 ? rows[rows.length - 1].runningTotal : 0;
  tableData.push([
    '',
    '',
    'TOTAL',
    '',
    '',
    totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    totalSum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    ''
  ]);

  if (typeof doc.autoTable === 'function') {
    doc.autoTable({
      startY: 22,
      head: headers,
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 22, halign: 'center' },
        2: { cellWidth: 42, halign: 'left' },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 22, halign: 'center' },
        5: { cellWidth: 25, halign: 'right' },
        6: { cellWidth: 28, halign: 'right' },
        7: { cellWidth: 16, halign: 'center' }
      },
      didParseCell: function(data) {
        if (data.row.index === tableData.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      }
    });
  }

  const outName = filename.endsWith('.pdf') ? filename : filename + '.pdf';
  doc.save(outName);
};
