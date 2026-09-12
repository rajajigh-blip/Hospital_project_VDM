import React, { useState } from 'react';
import { 
  Building2, 
  Landmark, 
  FileText, 
  Calendar, 
  Mail, 
  Hash, 
  Eye, 
  Printer, 
  Download, 
  Save, 
  X, 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import jsPDF from 'jspdf';
import './BankStatementRequestModal.css';

export default function BankStatementRequestModal({ isOpen, onClose }) {
  const getTodayFormatted = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const getTodayISO = () => new Date().toISOString().split('T')[0];

  // View Mode: 'FORM' | 'PREVIEW'
  const [viewMode, setViewMode] = useState('FORM');

  // Form State with user defaults
  const [formData, setFormData] = useState({
    officerName: 'Dr. P. Swaminathan',
    designation: 'Chief Civil Surgeon / Medical Officer',
    hospitalName: 'Government Hospital, Virudhachalam',
    bankName: 'State Bank of India',
    branchName: 'Virudhachalam Branch',
    accountType: 'General Bank Account',
    accountNumber: '11074361834',
    fromDate: '2026-01-01',
    toDate: getTodayISO(),
    email: 'viruthachalamgh@gmail.com',
    referenceNumber: '999/A3/2026',
    letterDate: getTodayFormatted()
  });

  const [validationError, setValidationError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Generate / Preview validation
  const handleProceedPreview = (e) => {
    e.preventDefault();
    setValidationError('');

    if (
      !formData.officerName.trim() ||
      !formData.designation.trim() ||
      !formData.hospitalName.trim() ||
      !formData.bankName.trim() ||
      !formData.branchName.trim() ||
      !formData.accountType.trim() ||
      !formData.accountNumber.trim() ||
      !formData.fromDate.trim() ||
      !formData.toDate.trim() ||
      !formData.email.trim() ||
      !formData.referenceNumber.trim()
    ) {
      setValidationError('All fields marked with an asterisk (*) are required.');
      return;
    }

    setViewMode('PREVIEW');
  };

  const formatDateDisplay = (isoStr) => {
    if (!isoStr) return '';
    if (isoStr.includes('-') && isoStr.length === 10) {
      const parts = isoStr.split('-');
      if (parts[0].length === 4) {
        return `${parts[2]}.${parts[1]}.${parts[0]}`;
      }
    }
    return isoStr;
  };

  const letterSubject = `Request for Bank Account Statement – ${formData.accountType} No. ${formData.accountNumber} – Regarding.`;

  // Print Letter
  const handlePrint = () => {
    window.print();
  };

  // Download PDF Letter
  const handleDownloadPDF = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      const margin = 20;
      let y = 25;

      // Header Hospital Title
      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      doc.text(formData.hospitalName.toUpperCase(), 105, y, { align: 'center' });
      y += 6;
      doc.setFontSize(10.5);
      doc.setFont('times', 'italic');
      doc.text(`Email: ${formData.email}`, 105, y, { align: 'center' });
      y += 4;
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.6);
      doc.line(margin, y, 190, y);
      y += 10;

      // Reference No & Date Row
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.text(`R. No.: ${formData.referenceNumber}`, margin, y);
      doc.text(`Date: ${formData.letterDate}`, 190, y, { align: 'right' });
      y += 10;

      // From Section
      doc.setFont('times', 'bold');
      doc.text('From:', margin, y);
      y += 5;
      doc.setFont('times', 'normal');
      doc.text(formData.officerName, margin, y);
      y += 5;
      doc.text(formData.designation, margin, y);
      y += 5;
      doc.text(formData.hospitalName, margin, y);
      y += 10;

      // To Section
      doc.setFont('times', 'bold');
      doc.text('To:', margin, y);
      y += 5;
      doc.setFont('times', 'normal');
      doc.text('The Branch Manager,', margin, y);
      y += 5;
      doc.text(formData.bankName + ',', margin, y);
      y += 5;
      doc.text(formData.branchName + '.', margin, y);
      y += 12;

      // Subject
      doc.setFont('times', 'bold');
      const splitSub = doc.splitTextToSize(`Subject: ${letterSubject}`, 170);
      doc.text(splitSub, margin, y);
      y += splitSub.length * 6 + 4;

      // Salutation
      doc.text('Sir / Madam,', margin, y);
      y += 7;

      // Body Paragraph
      doc.setFont('times', 'normal');
      const bodyText = `Submitting with respect, I request you to kindly issue the bank account statement for our hospital's ${formData.accountType} (Account Number: ${formData.accountNumber}) maintained at your branch.`;
      const splitBody = doc.splitTextToSize(bodyText, 170);
      doc.text(splitBody, margin, y);
      y += splitBody.length * 6 + 4;

      const durationText = `The required statement duration is from ${formatDateDisplay(formData.fromDate)} to ${formatDateDisplay(formData.toDate)}. This statement is urgently required for government audit, cash book reconciliation, and administrative financial verification purposes.`;
      const splitDuration = doc.splitTextToSize(durationText, 170);
      doc.text(splitDuration, margin, y);
      y += splitDuration.length * 6 + 4;

      const closingText = `Kindly arrange to furnish the statement either in hard copy with bank seal and signature or send a verified digital copy to our official hospital email: ${formData.email}.`;
      const splitClosing = doc.splitTextToSize(closingText, 170);
      doc.text(splitClosing, margin, y);
      y += splitClosing.length * 6 + 8;

      doc.text('Thanking you,', margin, y);
      y += 16;

      // Signature Block
      doc.setFont('times', 'bold');
      doc.text('Yours faithfully,', 190, y, { align: 'right' });
      y += 14;
      doc.text(formData.officerName, 190, y, { align: 'right' });
      y += 5;
      doc.setFont('times', 'normal');
      doc.text(formData.designation, 190, y, { align: 'right' });
      y += 5;
      doc.text(formData.hospitalName, 190, y, { align: 'right' });

      doc.save(`Bank_Statement_Request_${formData.accountNumber}_${formData.letterDate}.pdf`);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      alert('Error creating PDF document');
    }
  };

  // Save to browser history
  const handleSave = () => {
    try {
      const existing = JSON.parse(localStorage.getItem('bank_statement_requests_log') || '[]');
      const newEntry = {
        id: 'BSR-' + Date.now(),
        ...formData,
        savedAt: new Date().toISOString()
      };
      localStorage.setItem('bank_statement_requests_log', JSON.stringify([newEntry, ...existing]));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (e) {
      console.error('Error saving request log', e);
    }
  };

  return (
    <div className="bsr-modal-backdrop">
      <div className="bsr-modal-container">

        {/* 1. Header Bar */}
        <div className="bsr-modal-header">
          <div className="bsr-header-left">
            <Landmark size={22} className="bsr-header-icon" />
            <h3 className="bsr-header-title">
              {viewMode === 'FORM' ? 'Generate Bank Statement Request' : 'Bank Statement Request – Preview'}
            </h3>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="bsr-close-btn"
            title="Close dialog"
          >
            <X size={20} />
          </button>
        </div>

        {/* 2. Dialog Content */}
        {viewMode === 'FORM' ? (
          <form onSubmit={handleProceedPreview} className="bsr-form-body">
            {validationError && (
              <div className="bsr-alert-error">
                <AlertCircle size={17} />
                <span>{validationError}</span>
              </div>
            )}

            <div className="bsr-grid">
              {/* Officer Name */}
              <div className="bsr-field-group">
                <label className="bsr-label">From Officer Name <span className="bsr-req">*</span></label>
                <input
                  type="text"
                  name="officerName"
                  value={formData.officerName}
                  onChange={handleChange}
                  className="bsr-input"
                  required
                />
              </div>

              {/* Designation */}
              <div className="bsr-field-group">
                <label className="bsr-label">Designation <span className="bsr-req">*</span></label>
                <input
                  type="text"
                  name="designation"
                  value={formData.designation}
                  onChange={handleChange}
                  className="bsr-input"
                  required
                />
              </div>

              {/* Hospital Name */}
              <div className="bsr-field-group bsr-col-full">
                <label className="bsr-label">Hospital Name <span className="bsr-req">*</span></label>
                <input
                  type="text"
                  name="hospitalName"
                  value={formData.hospitalName}
                  onChange={handleChange}
                  className="bsr-input"
                  required
                />
              </div>

              {/* Bank Name */}
              <div className="bsr-field-group">
                <label className="bsr-label">Bank Name <span className="bsr-req">*</span></label>
                <input
                  type="text"
                  name="bankName"
                  value={formData.bankName}
                  onChange={handleChange}
                  className="bsr-input"
                  required
                />
              </div>

              {/* Branch Name */}
              <div className="bsr-field-group">
                <label className="bsr-label">Branch Name <span className="bsr-req">*</span></label>
                <input
                  type="text"
                  name="branchName"
                  value={formData.branchName}
                  onChange={handleChange}
                  className="bsr-input"
                  required
                />
              </div>

              {/* Account Type */}
              <div className="bsr-field-group">
                <label className="bsr-label">Account Type <span className="bsr-req">*</span></label>
                <select
                  name="accountType"
                  value={formData.accountType}
                  onChange={handleChange}
                  className="bsr-select"
                  required
                >
                  <option value="General Bank Account">General Bank Account</option>
                  <option value="HMF Bank Account">HMF Bank Account</option>
                  <option value="PCPNDT Act Bank Account">PCPNDT Act Bank Account</option>
                  <option value="Blood Bank Account">Blood Bank Account</option>
                  <option value="Training Fee Account">Training Fee Account</option>
                  <option value="DNB Account">DNB Account</option>
                  <option value="PWS Account">PWS Account</option>
                </select>
              </div>

              {/* Bank Account Number */}
              <div className="bsr-field-group">
                <label className="bsr-label">Bank Account Number <span className="bsr-req">*</span></label>
                <input
                  type="text"
                  name="accountNumber"
                  value={formData.accountNumber}
                  onChange={handleChange}
                  className="bsr-input bsr-ac-input"
                  required
                />
              </div>

              {/* Statement From & To Dates */}
              <div className="bsr-field-group">
                <label className="bsr-label">Statement From Date <span className="bsr-req">*</span></label>
                <div className="bsr-input-with-icon">
                  <Calendar size={16} className="bsr-input-icon" />
                  <input
                    type="date"
                    name="fromDate"
                    value={formData.fromDate}
                    onChange={handleChange}
                    className="bsr-input"
                    required
                  />
                </div>
              </div>

              <div className="bsr-field-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="bsr-label">Statement To Date <span className="bsr-req">*</span></label>
                  <button 
                    type="button" 
                    onClick={() => setFormData(p => ({ ...p, toDate: getTodayISO() }))}
                    className="bsr-btn-quick-today"
                  >
                    Today (Auto)
                  </button>
                </div>
                <div className="bsr-input-with-icon">
                  <Calendar size={16} className="bsr-input-icon" />
                  <input
                    type="date"
                    name="toDate"
                    value={formData.toDate}
                    onChange={handleChange}
                    className="bsr-input"
                    required
                  />
                </div>
              </div>

              {/* Hospital Email */}
              <div className="bsr-field-group">
                <label className="bsr-label">Hospital Email <span className="bsr-req">*</span></label>
                <div className="bsr-input-with-icon">
                  <Mail size={16} className="bsr-input-icon" />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="bsr-input"
                    required
                  />
                </div>
              </div>

              {/* Reference Number */}
              <div className="bsr-field-group">
                <label className="bsr-label">Reference Number <span className="bsr-req">*</span></label>
                <div className="bsr-input-with-icon">
                  <Hash size={16} className="bsr-input-icon" />
                  <input
                    type="text"
                    name="referenceNumber"
                    value={formData.referenceNumber}
                    onChange={handleChange}
                    className="bsr-input"
                    required
                  />
                </div>
              </div>

              {/* Letter Date */}
              <div className="bsr-field-group bsr-col-full">
                <label className="bsr-label">Letter Date (Auto)</label>
                <input
                  type="text"
                  value={formData.letterDate}
                  readOnly
                  className="bsr-input bsr-input-readonly"
                />
              </div>
            </div>

            {/* Form Footer Actions */}
            <div className="bsr-modal-footer">
              <button 
                type="button" 
                onClick={onClose} 
                className="bsr-btn-secondary"
              >
                Cancel
              </button>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  type="submit" 
                  className="bsr-btn-primary"
                >
                  <Eye size={16} /> Preview & Generate Letter
                </button>
              </div>
            </div>
          </form>
        ) : (
          /* PREVIEW VIEW */
          <div className="bsr-preview-wrapper">
            {saveSuccess && (
              <div className="bsr-alert-success">
                <CheckCircle2 size={18} />
                <span>Letter request saved to history successfully!</span>
              </div>
            )}

            <div className="bsr-paper-sheet" id="bank-statement-letter-preview">
              {/* Header */}
              <div className="bsr-paper-header">
                <div className="bsr-paper-hospital">{formData.hospitalName}</div>
                <div className="bsr-paper-email">Email: {formData.email}</div>
              </div>

              {/* Ref & Date Row */}
              <div className="bsr-paper-ref-row">
                <div><strong>R. No.:</strong> {formData.referenceNumber}</div>
                <div><strong>Date:</strong> {formData.letterDate}</div>
              </div>

              {/* From Address */}
              <div className="bsr-paper-block">
                <strong>From:</strong>
                <div>{formData.officerName}</div>
                <div>{formData.designation}</div>
                <div>{formData.hospitalName}</div>
              </div>

              {/* To Address */}
              <div className="bsr-paper-block">
                <strong>To:</strong>
                <div>The Branch Manager</div>
                <div>{formData.bankName}</div>
                <div>{formData.branchName}</div>
              </div>

              {/* Subject */}
              <div className="bsr-paper-subject">
                <strong>Subject:</strong> {letterSubject}
              </div>

              {/* Salutation */}
              <div className="bsr-paper-body">
                <p>Sir / Madam,</p>
                <p>
                  Submitting with respect, I request you to kindly issue the bank account statement for 
                  our hospital's <strong>{formData.accountType} (Account Number: {formData.accountNumber})</strong> maintained at your branch.
                </p>
                <p>
                  The required statement duration is from <strong>{formatDateDisplay(formData.fromDate)}</strong> to <strong>{formatDateDisplay(formData.toDate)}</strong>. 
                  This statement is urgently required for government audit, cash book reconciliation, and administrative financial verification purposes.
                </p>
                <p>
                  Kindly arrange to furnish the statement either in hard copy with bank seal and signature or send a verified digital copy to our official hospital email: <strong>{formData.email}</strong>.
                </p>
                <p style={{ marginTop: '16px' }}>Thanking you,</p>
              </div>

              {/* Signature Block */}
              <div className="bsr-paper-signature">
                <div>Yours faithfully,</div>
                <div style={{ height: '35px' }}></div>
                <div className="bsr-sign-name">{formData.officerName}</div>
                <div>{formData.designation}</div>
                <div>{formData.hospitalName}</div>
              </div>
            </div>

            {/* Preview Action Footer */}
            <div className="bsr-modal-footer">
              <button 
                type="button" 
                onClick={() => setViewMode('FORM')} 
                className="bsr-btn-secondary"
              >
                <ArrowLeft size={16} /> Edit Form
              </button>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  type="button" 
                  onClick={handlePrint} 
                  className="bsr-btn-print"
                >
                  <Printer size={16} /> Print Letter
                </button>

                <button 
                  type="button" 
                  onClick={handleDownloadPDF} 
                  className="bsr-btn-pdf"
                >
                  <Download size={16} /> Download PDF
                </button>

                <button 
                  type="button" 
                  onClick={handleSave} 
                  className="bsr-btn-save"
                >
                  <Save size={16} /> Save Request
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
