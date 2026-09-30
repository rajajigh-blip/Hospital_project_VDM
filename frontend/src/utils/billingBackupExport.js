import * as XLSX from 'xlsx';

export const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + Math.round(num).toLocaleString('en-IN');
};

export const getTimestampString = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}${m}${day}_${h}${min}${s}`;
};

export const escapeSql = (val) => {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return isNaN(val) ? 'NULL' : val;
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
};

export const triggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const downloadSqlBackup = ({ bills = [], paidBills = [], deletedBills = [] }) => {
  const timestamp = getTimestampString();
  const exportBillAmount = bills.reduce((sum, b) => sum + (Number(b.amount || b.paidInvoiceAmount || 0) || 0), 0);
  const exportPaidAmount = paidBills.reduce((sum, b) => sum + (Number(b.totalAmount || b.paidAmount || b.amount || 0) || 0), 0);
  const exportWorkflowCount = bills.filter(b => {
    const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
    return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
  }).length;

  let sql = `-- ========================================================\n`;
  sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM\n`;
  sql += `-- JAO MASTER DATABASE BACKUP (BILLING WORKFLOW & PAYMENTS)\n`;
  sql += `-- Export Timestamp: ${new Date().toISOString()}\n`;
  sql += `-- Total Registered Bills: ${bills.length} (Total: ${formatINR(exportBillAmount)})\n`;
  sql += `-- Total In-Workflow Bills: ${exportWorkflowCount}\n`;
  sql += `-- Total Final Paid Bills: ${paidBills.length} (Total: ${formatINR(exportPaidAmount)})\n`;
  sql += `-- Total Deleted / Archived Bills: ${deletedBills.length}\n`;
  sql += `-- ========================================================\n\n`;

  sql += `START TRANSACTION;\n\n`;

  // 1. Table new_bill_detail
  sql += `-- --------------------------------------------------------\n`;
  sql += `-- Table: new_bill_detail (${bills.length} records)\n`;
  sql += `-- --------------------------------------------------------\n`;
  bills.forEach((b) => {
    const id = b.id ? Number(b.id) : 'NULL';
    const billReg = escapeSql(b.billRegisterNo);
    const invNo = escapeSql(b.invoiceNo);
    const invSubNo = escapeSql(b.invoiceSubNo);
    const invDate = escapeSql(b.invoiceDate);
    const comp = escapeSql(b.companyNameAndAddress || b.companyName);
    const amt = b.amount != null ? Number(b.amount) : 0.0;
    const supNo = escapeSql(b.supplyOrderNo);
    const supDate = escapeSql(b.supplyOrderDate);
    const supTo = escapeSql(b.supplyTo);
    const fwdTo = escapeSql(b.billForwardTo);
    const targetSo = escapeSql(b.targetStockOfficer);
    const recDate = escapeSql(b.receivedDate);
    const stage = escapeSql(b.currentStage || b.status);
    const status = escapeSql(b.billStatus || b.status);
    const token = escapeSql(b.tokenNo);
    const batch = escapeSql(b.batchNo);
    const createdAt = escapeSql(b.createdAt);

    sql += `INSERT INTO \`new_bill_detail\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`invoice_sub_no\`, \`invoice_date\`, \`company_name_and_address\`, \`amount\`, \`supply_order_no\`, \`supply_order_date\`, \`supply_to\`, \`bill_forward_to\`, \`target_stock_officer\`, \`received_date\`, \`current_stage\`, \`bill_status\`, \`token_no\`, \`batch_no\`, \`created_at\`) VALUES (${id}, ${billReg}, ${invNo}, ${invSubNo}, ${invDate}, ${comp}, ${amt}, ${supNo}, ${supDate}, ${supTo}, ${fwdTo}, ${targetSo}, ${recDate}, ${stage}, ${status}, ${token}, ${batch}, ${createdAt}) ON DUPLICATE KEY UPDATE \`amount\`=VALUES(\`amount\`), \`current_stage\`=VALUES(\`current_stage\`), \`bill_status\`=VALUES(\`bill_status\`);\n`;
  });
  sql += `\n`;

  // 2. Table paid_bill
  sql += `-- --------------------------------------------------------\n`;
  sql += `-- Table: paid_bill (${paidBills.length} records)\n`;
  sql += `-- --------------------------------------------------------\n`;
  paidBills.forEach((p) => {
    const id = p.id ? Number(p.id) : 'NULL';
    const reg = escapeSql(p.billRegisterNo);
    const invNo = escapeSql(p.invoiceNo);
    const invSubNo = escapeSql(p.invoiceSubNo);
    const invDate = escapeSql(p.invoiceDate);
    const comp = escapeSql(p.companyName || p.companyNameAndAddress);
    const totAmt = p.totalAmount != null ? Number(p.totalAmount) : (p.amount != null ? Number(p.amount) : 0.0);
    const paidAmt = p.paidAmount != null ? Number(p.paidAmount) : totAmt;
    const paidDate = escapeSql(p.paidDate);
    const payMode = escapeSql(p.paymentMode);
    const chqNo = escapeSql(p.chequeNo);
    const chqDate = escapeSql(p.chequeDate);
    const subHead = escapeSql(p.subHead);
    const detHead = escapeSql(p.detailHead);
    const refDet = escapeSql(p.referenceDetail);
    const procNo = escapeSql(p.proceedingNo);
    const procDate = escapeSql(p.proceedingDate);
    const remarks = escapeSql(p.remarks);

    sql += `INSERT INTO \`paid_bill\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`invoice_sub_no\`, \`invoice_date\`, \`company_name\`, \`total_amount\`, \`paid_amount\`, \`paid_date\`, \`payment_mode\`, \`cheque_no\`, \`cheque_date\`, \`sub_head\`, \`detail_head\`, \`reference_detail\`, \`proceeding_no\`, \`proceeding_date\`, \`remarks\`) VALUES (${id}, ${reg}, ${invNo}, ${invSubNo}, ${invDate}, ${comp}, ${totAmt}, ${paidAmt}, ${paidDate}, ${payMode}, ${chqNo}, ${chqDate}, ${subHead}, ${detHead}, ${refDet}, ${procNo}, ${procDate}, ${remarks}) ON DUPLICATE KEY UPDATE \`paid_amount\`=VALUES(\`paid_amount\`), \`paid_date\`=VALUES(\`paid_date\`);\n`;
  });
  sql += `\n`;

  // 3. Table deleted_bill
  sql += `-- --------------------------------------------------------\n`;
  sql += `-- Table: deleted_bill (${deletedBills.length} records)\n`;
  sql += `-- --------------------------------------------------------\n`;
  deletedBills.forEach((d) => {
    const id = d.id ? Number(d.id) : 'NULL';
    const reg = escapeSql(d.billRegisterNo);
    const inv = escapeSql(d.invoiceNo);
    const comp = escapeSql(d.companyName || d.companyNameAndAddress);
    const amt = d.totalAmount != null ? Number(d.totalAmount) : (d.amount != null ? Number(d.amount) : 0.0);
    const delAt = escapeSql(d.deletedAt);
    const delBy = escapeSql(d.deletedBy);
    const reason = escapeSql(d.reason || d.deleteReason);

    sql += `INSERT INTO \`deleted_bill\` (\`id\`, \`bill_register_no\`, \`invoice_no\`, \`company_name\`, \`total_amount\`, \`deleted_at\`, \`deleted_by\`, \`reason\`) VALUES (${id}, ${reg}, ${inv}, ${comp}, ${amt}, ${delAt}, ${delBy}, ${reason});\n`;
  });
  sql += `\nCOMMIT;\n`;

  const blob = new Blob([sql], { type: 'application/sql;charset=utf-8;' });
  triggerDownload(blob, `GHVDM_JAO_Billing_DB_Backup_${timestamp}.sql`);
  return { success: true, count: bills.length + paidBills.length };
};

export const downloadJsonBackup = ({ bills = [], paidBills = [], deletedBills = [], pipelineStats = null }) => {
  const timestamp = getTimestampString();
  const exportBillAmount = bills.reduce((sum, b) => sum + (Number(b.amount || b.paidInvoiceAmount || 0) || 0), 0);
  const exportPaidAmount = paidBills.reduce((sum, b) => sum + (Number(b.totalAmount || b.paidAmount || b.amount || 0) || 0), 0);
  const exportWorkflowCount = bills.filter(b => {
    const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
    return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
  }).length;

  const exportData = {
    metadata: {
      hospitalName: 'Government Hospital Virudhachalam',
      system: 'JAO Billing Workflow & Payment Management',
      exportTimestamp: new Date().toISOString(),
      version: '2.0-Enterprise',
      generatedBy: 'Junior Accounts Officer (JAO) Portal'
    },
    statistics: {
      totalRegisteredBills: bills.length,
      totalRegisteredAmount: exportBillAmount,
      inWorkflowBillsCount: exportWorkflowCount,
      totalPaidBills: paidBills.length,
      totalPaidAmount: exportPaidAmount,
      totalDeletedBills: deletedBills.length,
      pipelineStats: pipelineStats
    },
    registeredBills: bills,
    finalPaidBills: paidBills,
    deletedBills: deletedBills
  };

  const jsonStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  triggerDownload(blob, `GHVDM_JAO_Billing_DB_Backup_${timestamp}.json`);
  return { success: true, count: bills.length + paidBills.length };
};

export const downloadExcelBackup = ({ bills = [], paidBills = [], deletedBills = [] }) => {
  const timestamp = getTimestampString();
  const wb = XLSX.utils.book_new();

  // Sheet 1: All Registered Bills (அனைத்து பில்கள் விவரம்)
  const registeredData = bills.map((b, idx) => ({
    'S.No': idx + 1,
    'Bill Register No': b.billRegisterNo || '—',
    'Invoice No': b.invoiceNo || '—',
    'Invoice Sub No': b.invoiceSubNo || '—',
    'Invoice Date': b.invoiceDate || '—',
    'Company Name & Address': b.companyNameAndAddress || b.companyName || '—',
    'Amount (₹)': Number(b.amount || b.paidInvoiceAmount) || 0,
    'Current Stage': b.currentStage || b.status || '—',
    'Status': b.billStatus || b.status || '—',
    'Target Stock Officer': b.targetStockOfficer || '—',
    'Supply Order No': b.supplyOrderNo || '—',
    'Supply Order Date': b.supplyOrderDate || '—',
    'Supply To': b.supplyTo || '—',
    'Received Date': b.receivedDate || '—',
    'Token No': b.tokenNo || '—',
    'Batch No': b.batchNo || '—',
    'Created At': b.createdAt ? String(b.createdAt).substring(0, 19).replace('T', ' ') : '—'
  }));
  const ws1 = XLSX.utils.json_to_sheet(registeredData);
  ws1['!cols'] = [
    { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
    { wch: 36 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 20 },
    { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 20 }
  ];
  XLSX.utils.book_append_sheet(wb, ws1, 'All Registered Bills');

  // Sheet 2: Route 1 - Workflow Bills (SO, RC, Assistants, JAO பரிசீலனை பில்கள்)
  const workflowData = bills
    .filter(b => {
      const st = String(b.billStatus || b.currentStage || b.status || '').toUpperCase();
      return st !== 'REGISTERING' && st !== 'PAID' && st !== 'PAID_CLOSED' && b.pendingPaid !== 'Paid';
    })
    .map((b, idx) => ({
      'S.No': idx + 1,
      'Bill Register No': b.billRegisterNo || '—',
      'Invoice No': b.invoiceNo || '—',
      'Company Name': b.companyNameAndAddress || b.companyName || '—',
      'Amount (₹)': Number(b.amount || b.paidInvoiceAmount) || 0,
      'Workflow Route': 'Route 1 (Stock / Admin)',
      'Current Location': b.currentStage || b.status || '—',
      'Assigned Officer': b.targetStockOfficer || b.sourceAssistant || '—',
      'Received Date': b.receivedDate || '—',
      'Batch No': b.batchNo || '—'
    }));
  const ws2 = XLSX.utils.json_to_sheet(workflowData);
  ws2['!cols'] = [
    { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 32 }, { wch: 14 },
    { wch: 24 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 14 }
  ];
  XLSX.utils.book_append_sheet(wb, ws2, 'Route 1 - Workflow Bills');

  // Sheet 3: Route 2 - Final Paid Bills (BSO & Paid பில்கள்)
  const paidData = paidBills.map((p, idx) => ({
    'S.No': idx + 1,
    'Bill Register No': p.billRegisterNo || '—',
    'Invoice No': p.invoiceNo || '—',
    'Invoice Sub No': p.invoiceSubNo || '—',
    'Invoice Date': p.invoiceDate || '—',
    'Company Name': p.companyName || p.companyNameAndAddress || '—',
    'Total Amount (₹)': Number(p.totalAmount || p.amount) || 0,
    'Paid Amount (₹)': Number(p.paidAmount || p.totalAmount || p.amount) || 0,
    'Paid Date': p.paidDate || '—',
    'Payment Mode': p.paymentMode || '—',
    'Cheque No': p.chequeNo || '—',
    'Cheque Date': p.chequeDate || '—',
    'Sub Head': p.subHead || '—',
    'Detail Head': p.detailHead || '—',
    'Reference Detail': p.referenceDetail || '—',
    'Proceeding No': p.proceedingNo || '—',
    'Proceeding Date': p.proceedingDate || '—',
    'Remarks': p.remarks || '—'
  }));
  const ws3 = XLSX.utils.json_to_sheet(paidData);
  ws3['!cols'] = [
    { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
    { wch: 32 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 16 },
    { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 18 },
    { wch: 18 }, { wch: 14 }, { wch: 25 }
  ];
  XLSX.utils.book_append_sheet(wb, ws3, 'Route 2 - Final Paid Bills');

  // Sheet 4: Archived & Deleted Bills (நீக்கப்பட்ட பில்கள் தணிக்கை விவரம்)
  const deletedData = deletedBills.map((d, idx) => ({
    'S.No': idx + 1,
    'Bill Register No': d.billRegisterNo || '—',
    'Invoice No': d.invoiceNo || '—',
    'Company Name': d.companyName || d.companyNameAndAddress || '—',
    'Amount (₹)': Number(d.totalAmount || d.amount) || 0,
    'Deleted At': d.deletedAt ? String(d.deletedAt).substring(0, 19).replace('T', ' ') : '—',
    'Deleted By': d.deletedBy || '—',
    'Reason': d.reason || d.deleteReason || '—'
  }));
  const ws4 = XLSX.utils.json_to_sheet(deletedData);
  ws4['!cols'] = [
    { wch: 6 }, { wch: 18 }, { wch: 16 }, { wch: 32 }, { wch: 14 },
    { wch: 20 }, { wch: 20 }, { wch: 30 }
  ];
  XLSX.utils.book_append_sheet(wb, ws4, 'Archived & Deleted Bills');

  XLSX.writeFile(wb, `GHVDM_JAO_Billing_Master_Backup_${timestamp}.xlsx`);
  return { success: true };
};
