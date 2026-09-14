import React, { useState } from 'react';
import { 
  FileText, 
  Printer, 
  Download, 
  Copy, 
  Check, 
  Sliders, 
  Landmark, 
  Calendar,
  Building,
  Mail
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './BankStatementLetter.css';

const BankStatementLetterView = () => {
  const getTodayFormattedDMY = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const [formData, setFormData] = useState({
    hospitalTitle: 'GOVERNMENT HOSPITAL, VIRUDHACHALAM',
    subHeader: 'OFFICIAL COMMUNICATION',
    fromOfficer: 'Dr. P. Saminathan, MBBS, DCH',
    fromDesignation: 'Chief Civil Surgeon / Medical Officer',
    fromHospital: 'Government Hospital, Virudhachalam',
    toRecipient: 'The Branch Manager',
    bankName: 'State Bank of India',
    branchName: 'Virudhachalam Branch',
    refNo: '999/A3/2026',
    letterDate: getTodayFormattedDMY(),
    accountName: 'Government Hospital, Virudhachalam',
    accountType: 'General Bank Account',
    accountNumber: '11074361834',
    periodFrom: '01.01.2026',
    periodTo: `${getTodayFormattedDMY()} (till date)`,
    email: 'viruthachalamgh@gmail.com'
  });

  const [showEditor, setShowEditor] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Download Microsoft Word (.doc) with Office formatting
  const handleDownloadWord = () => {
    const contentHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>Bank Statement Request Letter</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->
        <style>
          @page Section1 {
            size: 595.3pt 841.9pt; /* A4 */
            margin: 0.8in 0.8in 0.8in 0.8in;
            mso-header-margin: 0.5in;
            mso-footer-margin: 0.5in;
            mso-paper-source: 0;
          }
          div.Section1 { page: Section1; }
          body { 
            font-family: 'Times New Roman', serif; 
            font-size: 12pt; 
            color: #000000; 
            line-height: 1.4; 
          }
          .outer-box {
            border: 2pt solid #0e4b8a;
            padding: 18pt 20pt;
            min-height: 680pt;
          }
          .header-title {
            text-align: center;
            font-size: 16pt;
            font-weight: bold;
            color: #0e4b8a;
            margin: 0 0 2pt 0;
          }
          .header-sub {
            text-align: center;
            font-size: 9.5pt;
            font-weight: bold;
            color: #334155;
            letter-spacing: 1.5pt;
            margin-bottom: 12pt;
          }
          .from-to-table {
            width: 100%;
            border: 1pt dashed #64748b;
            margin-bottom: 12pt;
            border-collapse: collapse;
          }
          .from-to-table td {
            width: 50%;
            padding: 6pt 10pt;
            vertical-align: top;
            font-size: 11pt;
            line-height: 1.35;
          }
          .ref-date-row {
            text-align: center;
            font-size: 11.5pt;
            font-weight: bold;
            margin: 10pt 0 12pt 0;
          }
          .salutation {
            font-weight: bold;
            font-size: 11.5pt;
            margin-bottom: 8pt;
          }
          .subject-text {
            color: #0e4b8a;
            font-weight: bold;
            font-size: 11.5pt;
            line-height: 1.35;
            margin-bottom: 6pt;
            padding: 0 10pt;
          }
          .ref-text {
            color: #0e4b8a;
            font-weight: bold;
            font-size: 11pt;
            margin-bottom: 4pt;
            padding: 0 10pt;
          }
          .body-p {
            text-align: justify;
            font-size: 11.5pt;
            line-height: 1.45;
            margin-bottom: 10pt;
            text-indent: 20pt;
          }
          .body-p-noindent {
            text-align: justify;
            font-size: 11.5pt;
            line-height: 1.45;
            margin-bottom: 10pt;
          }
          .details-table {
            width: 100%;
            border: 1.5pt solid #0e4b8a;
            border-collapse: collapse;
            margin: 10pt 0 12pt 0;
          }
          .details-table td {
            border: 1pt solid #0e4b8a;
            padding: 5pt 10pt;
            font-size: 11pt;
          }
          .td-label {
            width: 32%;
            background-color: #e0f2fe;
            color: #0e4b8a;
            font-weight: bold;
          }
          .signature-block {
            margin-top: 25pt;
            text-align: right;
            line-height: 1.35;
            font-size: 11.5pt;
          }
        </style>
      </head>
      <body>
        <div class="Section1">
          <div class="outer-box">
            <div class="header-title">${formData.hospitalTitle}</div>
            <div class="header-sub">${formData.subHeader}</div>

            <table class="from-to-table">
              <tr>
                <td>
                  <b><u>From:</u></b><br/>
                  <b>${formData.fromOfficer}</b><br/>
                  ${formData.fromDesignation}<br/>
                  ${formData.fromHospital}
                </td>
                <td>
                  <b><u>To:</u></b><br/>
                  <b>${formData.toRecipient}</b><br/>
                  ${formData.bankName}<br/>
                  ${formData.branchName}
                </td>
              </tr>
            </table>

            <div class="ref-date-row">
              <u>R. No.: ${formData.refNo}</u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<u>Date: ${formData.letterDate}</u>
            </div>

            <div class="salutation">Sir/Madam,</div>

            <div class="subject-text">
              Sub: Request for Bank Account Statement for the period from ${formData.periodFrom} to ${formData.periodTo} – ${formData.accountType} No. ${formData.accountNumber} – Regarding.
            </div>

            <div class="ref-text">
              Ref: Account No. ${formData.accountNumber}
            </div>
            <div style="color: #0e4b8a; font-weight: bold; letter-spacing: 2pt; margin-bottom: 8pt; padding: 0 10pt;">
              ************************************
            </div>

            <div class="body-p">
              I request you to kindly furnish the Bank Account Statement of the following Government Hospital General Bank Account for the period from ${formData.periodFrom} to ${formData.periodTo} for official verification and reconciliation of Government accounts.
            </div>

            <table class="details-table">
              <tr>
                <td class="td-label">Account Name</td>
                <td>${formData.accountName}</td>
              </tr>
              <tr>
                <td class="td-label">Account No.</td>
                <td>${formData.accountNumber}</td>
              </tr>
              <tr>
                <td class="td-label">Statement Period</td>
                <td>${formData.periodFrom} to ${formData.periodTo}</td>
              </tr>
            </table>

            <div class="body-p-noindent">
              The statement may kindly include all transactions, opening balance and closing balance, duly authenticated by the bank, and may be sent to ${formData.email}.
            </div>
            <div class="body-p-noindent">
              Kindly take necessary action at the earliest.
            </div>

            <div class="signature-block">
              <b>${formData.fromDesignation}</b><br/>
              ${formData.fromHospital}
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', contentHtml], {
      type: 'application/msword;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Bank_Statement_Request_Letter_${formData.accountNumber}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download PDF with exact A4 layout, borders & colors
  const handleDownloadPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
      const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
      const margin = 16;
      const boxWidth = pageWidth - (margin * 2); // 178mm
      const boxHeight = pageHeight - (margin * 2); // 265mm

      // Outer Border (Navy Blue)
      doc.setDrawColor(14, 75, 138);
      doc.setLineWidth(0.6);
      doc.rect(margin, margin, boxWidth, boxHeight);

      let y = margin + 12;

      // 1. Hospital Header
      doc.setFont('times', 'bold');
      doc.setFontSize(14.5);
      doc.setTextColor(14, 75, 138);
      doc.text(formData.hospitalTitle, pageWidth / 2, y, { align: 'center' });

      y += 5;
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text(formData.subHeader, pageWidth / 2, y, { align: 'center' });

      y += 6;

      // 2. From & To Dashed Box
      const boxTopY = y;
      const boxH = 26;
      doc.setDrawColor(100, 116, 139);
      doc.setLineDashPattern([1.5, 1.5], 0);
      doc.rect(margin + 6, boxTopY, boxWidth - 12, boxH);
      doc.setLineDashPattern([], 0); // reset line dash

      const halfInner = (boxWidth - 12) / 2;

      // From Col
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text('From:', margin + 9, boxTopY + 5.5);
      doc.text(formData.fromOfficer, margin + 9, boxTopY + 10);
      doc.setFont('times', 'normal');
      doc.text(formData.fromDesignation, margin + 9, boxTopY + 14.5);
      doc.text(formData.fromHospital, margin + 9, boxTopY + 19);

      // To Col
      const rightColX = margin + 6 + halfInner + 4;
      doc.setFont('times', 'bold');
      doc.text('To:', rightColX, boxTopY + 5.5);
      doc.text(formData.toRecipient, rightColX, boxTopY + 10);
      doc.setFont('times', 'normal');
      doc.text(formData.bankName, rightColX, boxTopY + 14.5);
      doc.text(formData.branchName, rightColX, boxTopY + 19);

      y = boxTopY + boxH + 8;

      // 3. R. No. & Date Row
      doc.setFont('times', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(0, 0, 0);
      const refDateText = `R. No.: ${formData.refNo}          Date: ${formData.letterDate}`;
      doc.text(refDateText, pageWidth / 2, y, { align: 'center' });
      // Underline the ref and date
      doc.setLineWidth(0.25);
      doc.setDrawColor(0, 0, 0);
      doc.line(pageWidth / 2 - 40, y + 1, pageWidth / 2 + 40, y + 1);

      y += 8;

      // 4. Salutation
      doc.text('Sir/Madam,', margin + 8, y);
      y += 6;

      // 5. Subject
      doc.setTextColor(14, 75, 138);
      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      const subText = `Sub: Request for Bank Account Statement for the period from ${formData.periodFrom} to ${formData.periodTo} – ${formData.accountType} No. ${formData.accountNumber} – Regarding.`;
      const splitSub = doc.splitTextToSize(subText, boxWidth - 28);
      doc.text(splitSub, pageWidth / 2, y, { align: 'center' });
      y += splitSub.length * 4.8 + 2;

      // Reference
      doc.text(`Ref: Account No. ${formData.accountNumber}`, pageWidth / 2, y, { align: 'center' });
      y += 4;
      doc.setFontSize(9);
      doc.text('************************************', pageWidth / 2, y, { align: 'center' });
      y += 6;

      // 6. Body Text
      doc.setTextColor(0, 0, 0);
      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      const p1 = `I request you to kindly furnish the Bank Account Statement of the following Government Hospital General Bank Account for the period from ${formData.periodFrom} to ${formData.periodTo} for official verification and reconciliation of Government accounts.`;
      const splitP1 = doc.splitTextToSize(p1, boxWidth - 16);
      doc.text(splitP1, margin + 8, y);
      y += splitP1.length * 4.8 + 4;

      // 7. Account Details Table
      autoTable(doc, {
        startY: y,
        margin: { left: margin + 8, right: margin + 8 },
        body: [
          ['Account Name', formData.accountName],
          ['Account No.', formData.accountNumber],
          ['Statement Period', `${formData.periodFrom} to ${formData.periodTo}`]
        ],
        theme: 'grid',
        styles: {
          font: 'times',
          fontSize: 9.5,
          cellPadding: 2,
          lineColor: [14, 75, 138],
          lineWidth: 0.25
        },
        columnStyles: {
          0: { fillColor: [224, 242, 254], textColor: [14, 75, 138], fontStyle: 'bold', cellWidth: 50 },
          1: { textColor: [0, 0, 0], fontStyle: 'normal' }
        }
      });

      y = doc.lastAutoTable.finalY + 6;

      // 8. Closing paragraphs
      const p2 = `The statement may kindly include all transactions, opening balance and closing balance, duly authenticated by the bank, and may be sent to ${formData.email}.`;
      const splitP2 = doc.splitTextToSize(p2, boxWidth - 16);
      doc.text(splitP2, margin + 8, y);
      y += splitP2.length * 4.8 + 3;

      doc.text('Kindly take necessary action at the earliest.', margin + 8, y);

      // 9. Signature Block
      const sigY = margin + boxHeight - 22;
      doc.setFont('times', 'bold');
      doc.text(formData.fromDesignation, margin + boxWidth - 8, sigY, { align: 'right' });
      doc.setFont('times', 'normal');
      doc.text(formData.fromHospital, margin + boxWidth - 8, sigY + 5, { align: 'right' });

      doc.save(`Bank_Statement_Request_${formData.accountNumber}.pdf`);
    } catch (err) {
      console.error('PDF export error:', err);
      window.print();
    }
  };

  // Copy full text to clipboard
  const handleCopyText = () => {
    const text = `
${formData.hospitalTitle}
${formData.subHeader}

From:
${formData.fromOfficer}
${formData.fromDesignation}
${formData.fromHospital}

To:
${formData.toRecipient}
${formData.bankName}
${formData.branchName}

R. No.: ${formData.refNo}          Date: ${formData.letterDate}

Sir/Madam,

Sub: Request for Bank Account Statement for the period from ${formData.periodFrom} to ${formData.periodTo} – ${formData.accountType} No. ${formData.accountNumber} – Regarding.
Ref: Account No. ${formData.accountNumber}

I request you to kindly furnish the Bank Account Statement of the following Government Hospital General Bank Account for the period from ${formData.periodFrom} to ${formData.periodTo} for official verification and reconciliation of Government accounts.

Account Name: ${formData.accountName}
Account No.: ${formData.accountNumber}
Statement Period: ${formData.periodFrom} to ${formData.periodTo}

The statement may kindly include all transactions, opening balance and closing balance, duly authenticated by the bank, and may be sent to ${formData.email}.
Kindly take necessary action at the earliest.

${formData.fromDesignation}
${formData.fromHospital}
    `.trim();

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="bsl-container">
      {/* Top Action Toolbar */}
      <div className="bsl-toolbar">
        <div className="bsl-toolbar-title">
          <Landmark size={20} />
          <span>Bank Statement Request Letter (A4 Official Communication)</span>
        </div>

        <div className="bsl-toolbar-actions">
          <button 
            className="bsl-btn"
            onClick={() => setShowEditor(!showEditor)}
            title="Edit letter details"
          >
            <Sliders size={15} />
            {showEditor ? 'Hide Edit Fields' : 'Edit Letter Details'}
          </button>

          <button 
            className="bsl-btn"
            onClick={handleCopyText}
            title="Copy letter text to clipboard"
          >
            {copied ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
            {copied ? 'Copied!' : 'Copy Text'}
          </button>

          <button 
            className="bsl-btn bsl-btn-word"
            onClick={handleDownloadWord}
            title="Download Word file (.doc / .docx) with colors and formatting"
          >
            <Download size={15} />
            Download Word (.docx)
          </button>

          <button 
            className="bsl-btn bsl-btn-pdf"
            onClick={handleDownloadPDF}
            title="Download PDF version"
          >
            <Download size={15} />
            Download PDF
          </button>

          <button 
            className="bsl-btn bsl-btn-primary"
            onClick={() => window.print()}
            title="Print directly on A4 paper"
          >
            <Printer size={15} />
            Print Letter
          </button>
        </div>
      </div>

      <div className="bsl-scroll">
        {/* Collapsible Edit Panel */}
        {showEditor && (
          <div className="bsl-edit-panel no-print">
            <h4><Sliders size={16} /> Edit Letter Information</h4>
            <div className="bsl-edit-grid">
              <div className="bsl-field">
                <label>R. No. (Reference Number):</label>
                <input 
                  type="text" 
                  name="refNo" 
                  value={formData.refNo} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Letter Date:</label>
                <input 
                  type="text" 
                  name="letterDate" 
                  value={formData.letterDate} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Account Number:</label>
                <input 
                  type="text" 
                  name="accountNumber" 
                  value={formData.accountNumber} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Statement Period (From):</label>
                <input 
                  type="text" 
                  name="periodFrom" 
                  value={formData.periodFrom} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Statement Period (To):</label>
                <input 
                  type="text" 
                  name="periodTo" 
                  value={formData.periodTo} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Bank Name:</label>
                <input 
                  type="text" 
                  name="bankName" 
                  value={formData.bankName} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Branch Name:</label>
                <input 
                  type="text" 
                  name="branchName" 
                  value={formData.branchName} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Official Email:</label>
                <input 
                  type="email" 
                  name="email" 
                  value={formData.email} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Officer Name & Degrees:</label>
                <input 
                  type="text" 
                  name="fromOfficer" 
                  value={formData.fromOfficer} 
                  onChange={handleChange} 
                />
              </div>

              <div className="bsl-field">
                <label>Officer Designation:</label>
                <input 
                  type="text" 
                  name="fromDesignation" 
                  value={formData.fromDesignation} 
                  onChange={handleChange} 
                />
              </div>
            </div>
          </div>
        )}

        {/* The Exact A4 Color-Designed Government-Office Style Sheet (Matching Image 1) */}
        <div className="bsl-a4-sheet" id="bank-statement-letter-sheet">
          <div className="bsl-letter-border">
            {/* Header Title */}
            <div className="bsl-header-center">
              <div className="bsl-hospital-name">{formData.hospitalTitle}</div>
              <div className="bsl-sub-official">{formData.subHeader}</div>
            </div>

            {/* From & To Dashed Box */}
            <div className="bsl-from-to-box">
              <div className="bsl-from-col">
                <div className="bsl-section-label">From:</div>
                <div className="bsl-name-bold">{formData.fromOfficer}</div>
                <div>{formData.fromDesignation}</div>
                <div>{formData.fromHospital}</div>
              </div>

              <div className="bsl-to-col">
                <div className="bsl-section-label">To:</div>
                <div className="bsl-name-bold">{formData.toRecipient}</div>
                <div>{formData.bankName}</div>
                <div>{formData.branchName}</div>
              </div>
            </div>

            {/* Reference No & Date Line */}
            <div className="bsl-ref-date-row">
              <u>R. No.: {formData.refNo}</u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<u>Date: {formData.letterDate}</u>
            </div>

            {/* Salutation */}
            <div className="bsl-salutation">
              Sir/Madam,
            </div>

            {/* Subject & Reference Block */}
            <div className="bsl-subject-block">
              <div className="bsl-subject-text">
                Sub: Request for Bank Account Statement for the period from {formData.periodFrom} to {formData.periodTo} – {formData.accountType} No. {formData.accountNumber} – Regarding.
              </div>
              <div className="bsl-ref-text">
                Ref: Account No. {formData.accountNumber}
              </div>
              <div className="bsl-stars">
                ************************************
              </div>
            </div>

            {/* Body Paragraph 1 */}
            <div className="bsl-body-p">
              I request you to kindly furnish the Bank Account Statement of the following Government Hospital General Bank Account for the period from {formData.periodFrom} to {formData.periodTo} for official verification and reconciliation of Government accounts.
            </div>

            {/* Account Details Box */}
            <table className="bsl-details-table">
              <tbody>
                <tr>
                  <td className="bsl-td-label">Account Name</td>
                  <td className="bsl-td-value">{formData.accountName}</td>
                </tr>
                <tr>
                  <td className="bsl-td-label">Account No.</td>
                  <td className="bsl-td-value">{formData.accountNumber}</td>
                </tr>
                <tr>
                  <td className="bsl-td-label">Statement Period</td>
                  <td className="bsl-td-value">{formData.periodFrom} to {formData.periodTo}</td>
                </tr>
              </tbody>
            </table>

            {/* Body Paragraph 2 */}
            <div className="bsl-body-p-noindent">
              The statement may kindly include all transactions, opening balance and closing balance, duly authenticated by the bank, and may be sent to {formData.email}.
            </div>
            <div className="bsl-body-p-noindent">
              Kindly take necessary action at the earliest.
            </div>

            {/* Signature Block */}
            <div className="bsl-signature-block">
              <div className="bsl-sig-designation">{formData.fromDesignation}</div>
              <div className="bsl-sig-hospital">{formData.fromHospital}</div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default BankStatementLetterView;
