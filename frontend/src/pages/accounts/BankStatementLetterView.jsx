import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Printer,
  Download,
  Save,
  Mail,
  Plus,
  Trash2,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Landmark,
  Database,
  RefreshCw,
  Send,
  Calendar,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import './BankStatementLetter.css';

const DB_MASTER_STORAGE_KEY = 'ghvdm_db_master_bank_statement_letters_v1';

const DEFAULT_ACCOUNTS = [
  { id: 'acc-1', accountName: 'NHM Fund Account', accountNumber: '123456789012' },
  { id: 'acc-2', accountName: 'CMCHIS Account', accountNumber: '234567890123' },
  { id: 'acc-3', accountName: 'CeMONC Fund', accountNumber: '345678901234' },
  { id: 'acc-4', accountName: 'Patient Welfare Society', accountNumber: '456789012345' },
  { id: 'acc-5', accountName: 'SNCU Fund', accountNumber: '567890123456' },
];

const DEFAULT_SENDER =
  'மருத்துவர் பி. சாமிநாதன், MBBS, DCH,\nதலைமை குடிமை அறுவை சிகிச்சை நிபுணர் மற்றும்\nமருத்துவ அலுவலர்,\nஅரசு மருத்துவமனை,\nவிருத்தாசலம், கடலூர் மாவட்டம்.';

const DEFAULT_RECIPIENT =
  'கிளை மேலாளர் அவர்கள்,\nபாரத ஸ்டேட் வங்கி (SBI),\nவிருத்தாசலம் கிளை,\nவிருத்தாசலம்.';

function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoToDmySlash(isoOrStr) {
  const s = String(isoOrStr || '').trim();
  if (!s) return '';
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  return s.replace(/[-.]/g, '/');
}

function dmyToIso(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2})[-/.](\d{2})[-/.](\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function deriveSignatureLines(senderText) {
  const lines = String(senderText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) return lines;
  // Drop first line (doctor personal name) for designation signature block, matching official TN letter style
  return lines.slice(1);
}

const BankStatementLetterView = () => {
  const todayIso = getTodayIso();
  const currentYear = new Date().getFullYear();

  const [senderAddress, setSenderAddress] = useState(DEFAULT_SENDER);
  const [recipientAddress, setRecipientAddress] = useState(DEFAULT_RECIPIENT);
  const [letterDateIso, setLetterDateIso] = useState(todayIso);
  const [periodFromIso, setPeriodFromIso] = useState(`${currentYear}-01-01`);
  const [periodToIso, setPeriodToIso] = useState(todayIso);
  const [bankAccounts, setBankAccounts] = useState(DEFAULT_ACCOUNTS);
  const [emailId, setEmailId] = useState('viruthachalamgh@gmail.com');
  const [bankEmail, setBankEmail] = useState('');
  const [editingLetterId, setEditingLetterId] = useState(null);
  const [editingLetterNo, setEditingLetterNo] = useState('');

  // Saved DB Master Records
  const [savedRecords, setSavedRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [savingDb, setSavingDb] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'success' | 'error' | 'info', text }

  const previewSheetRef = useRef(null);

  const showStatus = (type, text) => {
    setStatusBanner({ type, text });
    if (type !== 'error') {
      setTimeout(() => {
        setStatusBanner((prev) => (prev?.text === text ? null : prev));
      }, 5000);
    }
  };

  // Load saved records from PostgreSQL DB MASTER on mount
  const fetchDbMasterRecords = async () => {
    setLoadingRecords(true);
    try {
      const res = await fetch(`/api/tenders-sql?route=bank-statement-letters&_t=${Date.now()}`, {
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.letters)) {
          setSavedRecords(data.letters);
          try {
            localStorage.setItem(DB_MASTER_STORAGE_KEY, JSON.stringify(data.letters));
          } catch {}
          setLoadingRecords(false);
          return;
        }
      }
    } catch (err) {
      console.warn('DB Master fetch fallback to localStorage:', err?.message);
    }
    try {
      const cached = JSON.parse(localStorage.getItem(DB_MASTER_STORAGE_KEY) || '[]');
      if (Array.isArray(cached)) setSavedRecords(cached);
    } catch {}
    setLoadingRecords(false);
  };

  useEffect(() => {
    fetchDbMasterRecords();
  }, []);

  const letterDateDisplay = isoToDmySlash(letterDateIso);
  const periodFromDisplay = isoToDmySlash(periodFromIso);
  const periodToDisplay = isoToDmySlash(periodToIso);
  const senderLines = String(senderAddress || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const recipientLines = String(recipientAddress || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const signatureLines = deriveSignatureLines(senderAddress);

  // Account row handlers
  const handleAddAccountRow = () => {
    setBankAccounts((prev) => [
      ...prev,
      { id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, accountName: '', accountNumber: '' },
    ]);
  };

  const handleUpdateAccountRow = (id, field, value) => {
    setBankAccounts((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleDeleteAccountRow = (id) => {
    setBankAccounts((prev) => {
      if (prev.length <= 1) {
        showStatus('error', 'குறைந்தபட்சம் ஒரு வங்கி கணக்கு விவரமாவது இருக்க வேண்டும்.');
        return prev;
      }
      return prev.filter((row) => row.id !== id);
    });
  };

  const handleResetForm = () => {
    setEditingLetterId(null);
    setEditingLetterNo('');
    setSenderAddress(DEFAULT_SENDER);
    setRecipientAddress(DEFAULT_RECIPIENT);
    setLetterDateIso(todayIso);
    setPeriodFromIso(`${currentYear}-01-01`);
    setPeriodToIso(todayIso);
    setBankAccounts(DEFAULT_ACCOUNTS);
    setEmailId('viruthachalamgh@gmail.com');
    setBankEmail('');
    showStatus('info', 'படிவம் இயல்புநிலை மதிப்புகளுக்கு (Default) மீட்டமைக்கப்பட்டது.');
  };

  // Generate crisp A4 Tamil PDF via html2canvas + jsPDF (returns { doc, filename, base64 })
  const buildA4TamilPdf = async () => {
    const el = previewSheetRef.current;
    if (!el) throw new Error('Preview sheet not ready');
    const canvas = await html2canvas(el, {
      scale: 2.2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });
    const imgData = canvas.toDataURL('image/png', 1.0);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth(); // 210mm
    const pageH = doc.internal.pageSize.getHeight(); // 297mm
    const imgRatio = canvas.height / canvas.width;
    let renderW = pageW;
    let renderH = renderW * imgRatio;
    if (renderH > pageH) {
      renderH = pageH;
      renderW = renderH / imgRatio;
    }
    const xOffset = (pageW - renderW) / 2;
    doc.addImage(imgData, 'PNG', xOffset, 0, renderW, renderH, undefined, 'FAST');
    const safeDate = letterDateDisplay.replace(/\//g, '-') || todayIso;
    const filename = `Bank_Statement_Letter_${safeDate}.pdf`;
    const dataUri = doc.output('datauristring');
    const base64 = dataUri.split(',')[1] || '';
    return { doc, filename, base64 };
  };

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true);
    try {
      const { doc, filename } = await buildA4TamilPdf();
      doc.save(filename);
      showStatus('success', `✓ A4 தமிழ் கடிதம் PDF பதிவிறக்கம் செய்யப்பட்டது (${filename}).`);
    } catch (err) {
      console.error('PDF generation failed:', err);
      showStatus('error', `PDF உருவாக்க முடியவில்லை: ${err?.message || 'Error'}`);
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Save permanently to PostgreSQL DB MASTER
  const handleSaveToDbMaster = async ({ silent = false, emailSentStatus = '', emailSentAt = '' } = {}) => {
    const cleanedAccounts = bankAccounts
      .map((a) => ({
        accountName: String(a.accountName || '').trim(),
        accountNumber: String(a.accountNumber || '').trim(),
      }))
      .filter((a) => a.accountName || a.accountNumber);

    if (!senderAddress.trim() || !recipientAddress.trim() || !letterDateDisplay || !periodFromDisplay || !periodToDisplay) {
      showStatus('error', 'அனுப்புநர், பெறுநர், நாள் மற்றும் அறிக்கை பீரியட் ஆகியவற்றை நிரப்பவும்.');
      return null;
    }
    if (cleanedAccounts.length === 0) {
      showStatus('error', 'குறைந்தபட்சம் ஒரு வங்கி கணக்கு விவரமாவது உள்ளிடவும்.');
      return null;
    }

    setSavingDb(true);
    try {
      const isUpdatingExisting = Boolean(editingLetterId);
      const payload = {
        id: editingLetterId || undefined,
        letterNo: editingLetterNo || undefined,
        senderAddress: senderAddress.trim(),
        recipientAddress: recipientAddress.trim(),
        letterDate: letterDateDisplay,
        periodFrom: periodFromDisplay,
        periodTo: periodToDisplay,
        bankAccounts: cleanedAccounts,
        emailId: emailId.trim(),
        bankEmail: bankEmail.trim(),
        emailSentStatus: emailSentStatus || (isUpdatingExisting ? 'Updated in DB Master' : 'Saved in DB Master'),
        emailSentAt,
      };

      const res = await fetch('/api/tenders-sql?route=bank-statement-letters', {
        method: isUpdatingExisting ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'DB Master Save Failed');
      }

      const savedLetter = data.letter;
      if (savedLetter?.id) {
        setEditingLetterId(Number(savedLetter.id));
        if (savedLetter.letter_no || savedLetter.letterNo) {
          setEditingLetterNo(savedLetter.letter_no || savedLetter.letterNo);
        }
      }

      await fetchDbMasterRecords();
      if (!silent) {
        showStatus(
          'success',
          `✓ DB MASTER-ல் நிரந்தரமாகச் சேமிக்கப்பட்டது! (${savedLetter?.letterNo || savedLetter?.letter_no || 'Saved'} • ${cleanedAccounts.length} கணக்குகள்)`
        );
      }
      return savedLetter;
    } catch (err) {
      console.error('Save DB Master error:', err);
      if (!silent) {
        showStatus('error', `DB Master-ல் சேமிக்க முடியவில்லை: ${err?.message || 'Network Error'}`);
      }
      return null;
    } finally {
      setSavingDb(false);
    }
  };

  // Send Email with Generated A4 Tamil PDF Attachment
  const handleSendEmailWithPdf = async () => {
    const targetTo = (bankEmail || emailId || '').trim();
    if (!targetTo || !targetTo.includes('@')) {
      showStatus('error', 'சரியான மின்னஞ்சல் முகவரியை (Recipient Email ID) உள்ளிடவும்.');
      return;
    }

    setSendingEmail(true);
    try {
      const { filename, base64 } = await buildA4TamilPdf();
      const subject = `Bank Statement Request (${periodFromDisplay} to ${periodToDisplay}) – Government Hospital, Virudhachalam`;
      const accSummary = bankAccounts
        .filter((a) => a.accountName || a.accountNumber)
        .map((a, idx) => `${idx + 1}. ${a.accountName} — A/c No: ${a.accountNumber}`)
        .join('\n');

      const textBody = [
        `அனுப்புநர்:`,
        senderAddress,
        ``,
        `பெறுநர்:`,
        recipientAddress,
        ``,
        `நாள்: ${letterDateDisplay}`,
        `பொருள்: வங்கி அறிக்கை - அரசு மருத்துவமனை, விருத்தாசலம் நிர்வாகப் பயன்பாட்டில் உள்ள வங்கி கணக்குகளுக்கான ${periodFromDisplay} முதல் ${periodToDisplay} வரையிலான வங்கி கணக்கு அறிக்கைகள் கோருதல் - தொடர்பாக.`,
        ``,
        `வங்கி கணக்குகள்:`,
        accSummary,
        ``,
        `மேற்கண்ட வங்கி கணக்கு அறிக்கைகளை ${emailId} என்ற மின்னஞ்சல் முகவரிக்கு அனுப்பி வைக்குமாறு அன்புடன் கேட்டுக்கொள்கிறோம்.`,
      ].join('\n');

      const htmlBody = `
        <div style="font-family: 'Noto Sans Tamil', Arial, sans-serif; max-width: 720px; margin: 0 auto; border: 2px solid #0e4b8a; border-radius: 10px; overflow: hidden;">
          <div style="background: #0e4b8a; color: #ffffff; padding: 14px 20px; text-align: center;">
            <h2 style="margin: 0; font-size: 17px;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
            <p style="margin: 4px 0 0; font-size: 12.5px; color: #bae6fd; font-weight: bold;">வங்கி கணக்கு அறிக்கை கோரும் கடிதம் (Bank Statement Letter – A4 PDF Attached)</p>
          </div>
          <div style="padding: 18px 22px; background: #ffffff; color: #0f172a; line-height: 1.6; font-size: 13.5px;">
            <p style="margin: 0 0 8px;"><strong>நாள்:</strong> ${letterDateDisplay} &nbsp;|&nbsp; <strong>அறிக்கை பீரியட்:</strong> ${periodFromDisplay} முதல் ${periodToDisplay}</p>
            <p style="margin: 0 0 10px;"><strong>பொருள்:</strong> அரசு மருத்துவமனை, விருத்தாசலம் நிர்வாகப் பயன்பாட்டில் உள்ள வங்கி கணக்குகளுக்கான ${periodFromDisplay} முதல் ${periodToDisplay} வரையிலான வங்கி கணக்கு அறிக்கைகள் கோருதல் - தொடர்பாக.</p>
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; white-space: pre-line;">${accSummary}</div>
            <p style="margin: 0;">இணைக்கப்பட்டுள்ள <strong>${filename}</strong> (A4 தமிழ் கடிதம்) பார்த்து, வங்கி கணக்கு அறிக்கைகளை <strong>${emailId}</strong> என்ற மின்னஞ்சல் முகவரிக்கு அனுப்பி வைக்குமாறு கேட்டுக்கொள்கிறோம்.</p>
          </div>
        </div>
      `;

      const emailRes = await fetch('/api/send-etender-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: targetTo,
          companyName: 'Branch Manager / Bank Official',
          refNumber: editingLetterNo || `BSL-${letterDateDisplay}`,
          subject,
          content: textBody,
          html: htmlBody,
          pdfBase64: base64,
          pdfFilename: filename,
          manualTenderDispatch: true,
        }),
      });

      const emailJson = await emailRes.json().catch(() => null);
      if (!emailRes.ok || !emailJson?.sent) {
        throw new Error(emailJson?.error || 'Email Dispatch Failed');
      }

      const nowStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      await handleSaveToDbMaster({
        silent: true,
        emailSentStatus: `Sent to ${targetTo}`,
        emailSentAt: nowStr,
      });

      setEmailModalOpen(false);
      showStatus('success', `✓ மின்னஞ்சல் (PDF இணைப்புடன்) வெற்றிகரமாக ${targetTo}-க்கு அனுப்பப்பட்டது & DB Master-ல் பதிவானது!`);
    } catch (err) {
      console.error('Send email error:', err);
      showStatus('error', `மின்னஞ்சல் அனுப்ப முடியவில்லை: ${err?.message || 'Error'}`);
    } finally {
      setSendingEmail(false);
    }
  };

  // Load a saved record from DB Master back into Form + Live Preview
  const handleLoadRecord = (rec) => {
    setEditingLetterId(rec.id);
    setEditingLetterNo(rec.letterNo || '');
    setSenderAddress(rec.senderAddress || DEFAULT_SENDER);
    setRecipientAddress(rec.recipientAddress || DEFAULT_RECIPIENT);
    setLetterDateIso(dmyToIso(rec.letterDate) || todayIso);
    setPeriodFromIso(dmyToIso(rec.periodFrom) || `${currentYear}-01-01`);
    setPeriodToIso(dmyToIso(rec.periodTo) || todayIso);
    const loadedAccs =
      Array.isArray(rec.bankAccounts) && rec.bankAccounts.length > 0
        ? rec.bankAccounts.map((a, idx) => ({
            id: `loaded-${rec.id}-${idx}`,
            accountName: a.accountName || '',
            accountNumber: a.accountNumber || '',
          }))
        : DEFAULT_ACCOUNTS;
    setBankAccounts(loadedAccs);
    setEmailId(rec.emailId || 'viruthachalamgh@gmail.com');
    setBankEmail(rec.bankEmail || '');
    showStatus('info', `✓ ${rec.letterNo || `Record #${rec.id}`} ஏற்றப்பட்டது — Live Preview தயாராக உள்ளது.`);
  };

  const handleDeleteRecord = async (rec) => {
    if (!window.confirm(`"${rec.letterNo || `Record #${rec.id}`}" பதிவை DB Master-லிருந்து நிரந்தரமாக நீக்கவா?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/tenders-sql?route=bank-statement-letters&id=${rec.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      if (editingLetterId === rec.id) {
        setEditingLetterId(null);
        setEditingLetterNo('');
      }
      await fetchDbMasterRecords();
      showStatus('success', `✓ பதிவு ${rec.letterNo || `#${rec.id}`} நீக்கப்பட்டது.`);
    } catch (err) {
      showStatus('error', `நீக்க முடியவில்லை: ${err?.message || 'Error'}`);
    }
  };

  return (
    <div className="bsl-container">
      {/* Top Action Toolbar */}
      <div className="bsl-toolbar no-print">
        <div className="bsl-toolbar-title">
          <Landmark size={22} />
          <div>
            <div>Bank Statement Letter – வங்கி அறிக்கை கடிதம்</div>
            <div className="bsl-toolbar-sub">
              Input Form-ல் உள்ளிடும் அனைத்து விவரங்களும் வலதுபுற A4 தமிழ் கடிதத்தில் தானாகத் தோன்றும் &amp; DB Master-ல் சேமிக்கப்படும்
            </div>
          </div>
        </div>

        <div className="bsl-toolbar-actions">
          <button
            type="button"
            className="bsl-btn bsl-btn-save"
            disabled={savingDb}
            onClick={() => handleSaveToDbMaster({ silent: false })}
            title="Save permanently to PostgreSQL DB Master"
          >
            <Save size={15} />
            {savingDb ? 'Saving...' : editingLetterId ? 'Update DB Master' : 'Save (DB Master)'}
          </button>

          <button
            type="button"
            className="bsl-btn bsl-btn-pdf"
            disabled={generatingPdf}
            onClick={handleDownloadPdf}
            title="Generate & Download A4 Tamil PDF"
          >
            <Download size={15} />
            {generatingPdf ? 'Creating PDF...' : 'Download PDF'}
          </button>

          <button
            type="button"
            className="bsl-btn bsl-btn-primary"
            onClick={() => window.print()}
            title="Print A4 Letter"
          >
            <Printer size={15} />
            Print A4
          </button>

          <button
            type="button"
            className="bsl-btn bsl-btn-email"
            disabled={sendingEmail}
            onClick={() => setEmailModalOpen(true)}
            title="Send Letter with PDF Attachment via Email"
          >
            <Mail size={15} />
            Send Email
          </button>
        </div>
      </div>

      {/* Compact 6-Step Workflow Strip */}
      <div className="bsl-workflow-strip no-print">
        {[
          '1. Open Bank Statement Letter',
          '2. Enter Input Form Details',
          '3. Live Tamil Letter Preview',
          '4. Save (DB Master)',
          '5. Print / PDF (A4)',
          '6. Send Email (PDF Attachment)',
        ].map((step, i) => (
          <React.Fragment key={step}>
            <span className="bsl-wf-pill">{step}</span>
            {i < 5 && <span className="bsl-wf-arrow">→</span>}
          </React.Fragment>
        ))}
      </div>

      {/* Status Notification */}
      {statusBanner && (
        <div className={`bsl-status-banner bsl-status-${statusBanner.type} no-print`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {statusBanner.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{statusBanner.text}</span>
          </div>
          <button type="button" onClick={() => setStatusBanner(null)} className="bsl-status-close">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main Split View: Left Input Form + Right Live A4 Tamil Letter Preview */}
      <div className="bsl-scroll">
        <div className="bsl-split-layout">
          {/* LEFT: Proceedings / Letter Input Form */}
          <div className="bsl-form-card no-print">
            <div className="bsl-form-header">
              <span>📋 Proceedings / Letter Input Form (உள்ளீட்டு படிவம்)</span>
              {editingLetterNo && <span className="bsl-ref-chip">{editingLetterNo}</span>}
            </div>

            <div className="bsl-form-body">
              {/* 1. Sender Address */}
              <div className="bsl-input-row">
                <label className="bsl-input-label">
                  அனுப்புநர் முகவரி <span className="bsl-req">*</span>
                </label>
                <textarea
                  rows={5}
                  value={senderAddress}
                  onChange={(e) => setSenderAddress(e.target.value)}
                  className="bsl-textarea"
                  placeholder="அனுப்புநர் பெயர், பதவி, மருத்துவமனை முகவரி..."
                />
              </div>

              {/* 2. Recipient Address */}
              <div className="bsl-input-row">
                <label className="bsl-input-label">
                  பெறுநர் முகவரி <span className="bsl-req">*</span>
                </label>
                <textarea
                  rows={4}
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  className="bsl-textarea"
                  placeholder="கிளை மேலாளர், வங்கியின் பெயர், கிளை முகவரி..."
                />
              </div>

              {/* 3. Letter Date */}
              <div className="bsl-input-row">
                <label className="bsl-input-label">
                  நாள் <span className="bsl-req">*</span>
                </label>
                <div className="bsl-date-flex">
                  <div className="bsl-date-wrap">
                    <Calendar size={15} className="bsl-date-icon" />
                    <input
                      type="date"
                      value={letterDateIso}
                      onChange={(e) => setLetterDateIso(e.target.value)}
                      className="bsl-date-input"
                    />
                  </div>
                  <span className="bsl-date-dmy-badge">{letterDateDisplay}</span>
                </div>
              </div>

              {/* 4. Statement Period (From - To) */}
              <div className="bsl-input-row">
                <label className="bsl-input-label">
                  அறிக்கை பீரியட் <span className="bsl-req">*</span>
                </label>
                <div className="bsl-period-flex">
                  <div className="bsl-date-wrap">
                    <input
                      type="date"
                      value={periodFromIso}
                      onChange={(e) => setPeriodFromIso(e.target.value)}
                      className="bsl-date-input"
                    />
                  </div>
                  <span className="bsl-period-sep">முதல்</span>
                  <div className="bsl-date-wrap">
                    <input
                      type="date"
                      value={periodToIso}
                      onChange={(e) => setPeriodToIso(e.target.value)}
                      className="bsl-date-input"
                    />
                  </div>
                </div>
                <div className="bsl-period-preview-hint">
                  Display: <strong>{periodFromDisplay}</strong> முதல் <strong>{periodToDisplay}</strong>
                </div>
              </div>

              {/* 5. Bank Accounts List (Dynamic Add / Edit / Remove) */}
              <div className="bsl-accounts-section">
                <div className="bsl-accounts-header">
                  <span>
                    வங்கி கணக்குகள் – பட்டியல் <span className="bsl-req">*</span> ({bankAccounts.length})
                  </span>
                  <button type="button" onClick={handleAddAccountRow} className="bsl-add-acc-btn">
                    <Plus size={15} /> Add Row
                  </button>
                </div>

                <table className="bsl-acc-input-table">
                  <thead>
                    <tr>
                      <th style={{ width: '48px', textAlign: 'center' }}>வ. எண்.</th>
                      <th>வங்கி கணக்கின் பெயர்</th>
                      <th>வங்கி கணக்கு எண்.</th>
                      <th style={{ width: '44px', textAlign: 'center' }}>நீக்கு</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bankAccounts.map((acc, idx) => (
                      <tr key={acc.id}>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}.</td>
                        <td>
                          <input
                            type="text"
                            value={acc.accountName}
                            onChange={(e) => handleUpdateAccountRow(acc.id, 'accountName', e.target.value)}
                            placeholder="உதா: NHM Fund Account"
                            className="bsl-cell-input"
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={acc.accountNumber}
                            onChange={(e) => handleUpdateAccountRow(acc.id, 'accountNumber', e.target.value)}
                            placeholder="கணக்கு எண்..."
                            className="bsl-cell-input bsl-mono"
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteAccountRow(acc.id)}
                            className="bsl-del-row-btn"
                            title="Delete Row"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 6. Email ID */}
              <div className="bsl-input-row">
                <label className="bsl-input-label">
                  மின்னஞ்சல் முகவரி <span className="bsl-req">*</span>
                </label>
                <div className="bsl-email-wrap">
                  <Mail size={16} color="#0e4b8a" />
                  <input
                    type="email"
                    value={emailId}
                    onChange={(e) => setEmailId(e.target.value)}
                    className="bsl-email-input"
                    placeholder="viruthachalamgh@gmail.com"
                  />
                </div>
              </div>

              {/* Bottom Form Action Buttons */}
              <div className="bsl-form-actions">
                <button
                  type="button"
                  disabled={savingDb}
                  onClick={() => handleSaveToDbMaster({ silent: false })}
                  className="bsl-form-btn bsl-fbtn-save"
                >
                  <Save size={16} />
                  {savingDb ? 'Saving...' : 'சேமி (Save DB Master)'}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bsl-form-btn bsl-fbtn-print"
                >
                  <Printer size={16} />
                  அச்சிடு (Print)
                </button>

                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => setEmailModalOpen(true)}
                  className="bsl-form-btn bsl-fbtn-email"
                >
                  <Send size={16} />
                  மின்னஞ்சல் (Email)
                </button>

                <button
                  type="button"
                  onClick={handleResetForm}
                  className="bsl-form-btn bsl-fbtn-cancel"
                >
                  <X size={16} />
                  ரத்துசெய் (Reset)
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live A4 Tamil Official Letter Preview */}
          <div className="bsl-preview-wrapper">
            <div className="bsl-preview-badge no-print">
              <Eye size={15} /> Live A4 தமிழ் கடிதம் முன்னோட்டம் (தானியங்கி புதுப்பிப்பு)
            </div>

            <div className="bsl-a4-tamil-sheet" ref={previewSheetRef} id="bsl-a4-tamil-sheet">
              <div className="bsl-tamil-inner">
                {/* Sender + Date Row */}
                <div className="bsl-tamil-top-row">
                  <div className="bsl-tamil-addr-block">
                    <div className="bsl-tamil-label">அனுப்புநர் :</div>
                    <div className="bsl-tamil-lines">
                      {senderLines.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                  <div className="bsl-tamil-date-box">
                    <strong>நாள் : {letterDateDisplay}</strong>
                  </div>
                </div>

                {/* Recipient Row */}
                <div className="bsl-tamil-addr-block" style={{ marginTop: '14px' }}>
                  <div className="bsl-tamil-label">பெறுநர் :</div>
                  <div className="bsl-tamil-lines">
                    {recipientLines.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                </div>

                {/* Subject (பொருள்) */}
                <div className="bsl-tamil-subject-row">
                  <div className="bsl-tamil-label" style={{ textDecoration: 'underline' }}>பொருள் :</div>
                  <div className="bsl-tamil-subject-text">
                    வங்கி அறிக்கை – அரசு மருத்துவமனை, விருத்தாசலம் நிர்வாகப் பயன்பாட்டில் உள்ள வங்கி கணக்குகளுக்கான{' '}
                    <strong>{periodFromDisplay}</strong> முதல் <strong>{periodToDisplay}</strong> வரையிலான வங்கி கணக்கு அறிக்கைகள் கோருதல் – தொடர்பாக.
                  </div>
                </div>

                {/* Intro Paragraph */}
                <p className="bsl-tamil-para">
                  விருத்தாசலம் அரசு மருத்துவமனையின் பல்வேறு நிர்வாக மற்றும் மருத்துவமனை சார்ந்த பணிகளுக்காக தங்களது வங்கிக் கிளையில் கீழ்க்கண்ட வங்கி கணக்குகள் பராமரிக்கப்பட்டு வருகின்றன என்பதைத் தெரிவித்துக் கொள்கிறோம்.
                </p>

                {/* Bank Accounts Table */}
                <table className="bsl-tamil-accounts-table">
                  <thead>
                    <tr>
                      <th style={{ width: '14%' }}>வ. எண்.</th>
                      <th style={{ width: '50%' }}>வங்கி கணக்கின் பெயர்</th>
                      <th style={{ width: '36%' }}>வங்கி கணக்கு எண்.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bankAccounts.map((acc, idx) => (
                      <tr key={acc.id}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}.</td>
                        <td style={{ textAlign: 'left', paddingLeft: '14px' }}>{acc.accountName || '—'}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{acc.accountNumber || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Audit Period Paragraph */}
                <p className="bsl-tamil-para">
                  மேற்கண்ட வங்கிக் கணக்குகளை ஆய்வு செய்தல் மற்றும் தணிக்கைப் பணிகளுக்காக,{' '}
                  <strong>{periodFromDisplay}</strong> முதல் <strong>{periodToDisplay}</strong> வரையிலான காலத்திற்கான முழுமையான வங்கி கணக்கு அறிக்கைகளை (Bank Statements) வழங்குமாறு கனிவுடன் கேட்டுக்கொள்கிறோம்.
                </p>

                {/* Email Delivery Paragraph */}
                <p className="bsl-tamil-para">
                  மேலும், மேற்கண்ட வங்கிக் கணக்கு அறிக்கைகளை எங்களின் மின்னஞ்சல் முகவரியான{' '}
                  <strong className="bsl-tamil-email">{emailId || '—'}</strong> என்ற மின்னஞ்சல் முகவரிக்கு அனுப்பி வைக்குமாறு அன்புடன் கேட்டுக்கொள்கிறோம்.
                </p>

                {/* Bottom-Right Official Signature Block */}
                <div className="bsl-tamil-signature">
                  {signatureLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Saved Records Table in PostgreSQL DB MASTER */}
        <div className="bsl-db-card no-print">
          <div className="bsl-db-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={18} color="#0e4b8a" />
              <span>DB MASTER – Saved Bank Statement Letters ({savedRecords.length})</span>
            </div>
            <button type="button" onClick={fetchDbMasterRecords} className="bsl-refresh-btn" disabled={loadingRecords}>
              <RefreshCw size={14} className={loadingRecords ? 'bsl-spin' : ''} />
              Refresh DB Master
            </button>
          </div>

          {savedRecords.length === 0 ? (
            <div className="bsl-db-empty">
              இதுவரை எந்தக் கடிதமும் DB Master-ல் சேமிக்கப்படவில்லை. மேலே உள்ள <strong>Save (DB Master)</strong> பட்டனை அழுத்தி நிரந்தரமாகச் சேமிக்கவும்.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="bsl-db-table">
                <thead>
                  <tr>
                    <th>Sl. No.</th>
                    <th>Letter No.</th>
                    <th>Letter Date</th>
                    <th>Statement Period</th>
                    <th>Accounts</th>
                    <th>Email ID</th>
                    <th>DB / Email Status</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {savedRecords.map((rec, idx) => (
                    <tr key={rec.id} className={editingLetterId === rec.id ? 'bsl-db-row-active' : ''}>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                      <td style={{ fontWeight: 800, color: '#0e4b8a' }}>{rec.letterNo || `BSL-${rec.id}`}</td>
                      <td>{rec.letterDate}</td>
                      <td>{rec.periodFrom} முதல் {rec.periodTo}</td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>
                        {Array.isArray(rec.bankAccounts) ? rec.bankAccounts.length : 0} Accounts
                      </td>
                      <td>{rec.emailId}</td>
                      <td>
                        <span className="bsl-db-status-pill">
                          {rec.emailSentStatus || 'Saved in DB Master'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => handleLoadRecord(rec)}
                          className="bsl-tbl-btn bsl-tbl-view"
                          title="Load into Input Form & Preview"
                        >
                          <Eye size={13} /> Load / View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec)}
                          className="bsl-tbl-btn bsl-tbl-del"
                          title="Delete from DB Master"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Send Email Modal (Sends Generated A4 Tamil PDF as Attachment) */}
      {emailModalOpen && (
        <div className="bsl-modal-backdrop no-print" onClick={() => setEmailModalOpen(false)}>
          <div className="bsl-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="bsl-modal-head">
              <span>✉️ Send Bank Statement Letter (PDF Attached)</span>
              <button type="button" onClick={() => setEmailModalOpen(false)} className="bsl-modal-close">
                <X size={18} />
              </button>
            </div>
            <div className="bsl-modal-body">
              <div className="bsl-modal-field">
                <label>பெறும் மின்னஞ்சல் முகவரி (Recipient / Bank Manager Email) *</label>
                <input
                  type="email"
                  value={bankEmail || emailId}
                  onChange={(e) => setBankEmail(e.target.value)}
                  placeholder="sbi.branch@sbi.co.in or viruthachalamgh@gmail.com"
                  className="bsl-modal-input"
                />
              </div>
              <div className="bsl-modal-info">
                <div>• Attachment: <strong>Bank_Statement_Letter_{letterDateDisplay.replace(/\//g, '-')}.pdf</strong> (A4 தமிழ் கடிதம்)</div>
                <div>• Statement Period: <strong>{periodFromDisplay} முதல் {periodToDisplay}</strong></div>
                <div>• Accounts Included: <strong>{bankAccounts.length} Accounts</strong></div>
                <div>• அனுப்பியவுடன் <strong>DB Master</strong>-ல் நிரந்தரமாகப் பதிவாகும்.</div>
              </div>
              <div className="bsl-modal-actions">
                <button
                  type="button"
                  onClick={() => setEmailModalOpen(false)}
                  className="bsl-btn"
                  disabled={sendingEmail}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendEmailWithPdf}
                  disabled={sendingEmail}
                  className="bsl-btn bsl-btn-email"
                >
                  <Send size={15} />
                  {sendingEmail ? 'Sending PDF Email...' : 'Send Email Now (PDF)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BankStatementLetterView;
