import tls from 'node:tls';
import crypto from 'node:crypto';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = process.env.SMTP_USER || process.env.MAIL_USERNAME || 'rajaji.gh@gmail.com';
const SMTP_PASS = (process.env.SMTP_PASS || process.env.MAIL_PASSWORD || 'qmph qclv cmle voww').replace(/\s+/g, '');
const BACKEND_API_URL = process.env.VITE_API_BASE_URL || process.env.BACKEND_API_URL || 'https://api.ghvdm.org';
const SERVER_HMAC_SECRET = process.env.OTP_HMAC_SECRET || `ghvdm-etender-otp-secret-${SMTP_PASS}`;

function normalizeCompanyIdKey(companyId) {
  const raw = String(companyId ?? '')
    .trim()
    .toLowerCase()
    .replace(/^comp-0*/, '')
    .replace(/^comp-/, '')
    .replace(/^0+/, '');
  return raw || 'new';
}

function computeVerificationProofHmac(companyId, email, verifiedAt) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedCompanyId = normalizeCompanyIdKey(companyId);
  const data = `VERIFIED_EMAIL_PROOF:${normalizedCompanyId}:${normalizedEmail}:${verifiedAt}`;
  return crypto.createHmac('sha256', SERVER_HMAC_SECRET).update(data, 'utf8').digest('hex');
}

function sendGmailSmtpOverTls({ to, subject, textBody, htmlBody }) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: SMTP_HOST,
        port: SMTP_PORT,
        servername: SMTP_HOST,
        rejectUnauthorized: false,
      },
      () => {}
    );

    socket.setTimeout(15000);

    let buffer = '';
    let step = 0;
    let finished = false;

    const finish = (err, result) => {
      if (finished) return;
      finished = true;
      try {
        socket.end();
      } catch {}
      if (err) reject(err);
      else resolve(result);
    };

    const sendLine = (line) => {
      socket.write(line + '\r\n');
    };

    const boundary = '----=_Part_GHVDM_ETENDER_' + Date.now();
    const cleanTo = String(to).trim();
    const encodedSubject = '=?UTF-8?B?' + Buffer.from(String(subject), 'utf8').toString('base64') + '?=';
    const msgId = `<etender-${Date.now()}-${ crypto.randomBytes(6).toString('hex') }@ghvdm.org>`;

    const mimeMessage = [
      `From: "GH Virudhachalam E-Tender Cell" <${SMTP_USER}>`,
      `To: <${cleanTo}>`,
      `Subject: ${encodedSubject}`,
      `Message-ID: ${msgId}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset="UTF-8"`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      textBody,
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset="UTF-8"`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      htmlBody,
      ``,
      `--${boundary}--`,
      `.`,
    ].join('\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line) continue;
        if (line.length >= 4 && line[3] === '-') continue;
        const code = parseInt(line.slice(0, 3), 10);

        if (step === 0 && code === 220) {
          step = 1;
          sendLine('EHLO ghvdm.org');
        } else if (step === 1 && code === 250) {
          step = 2;
          sendLine('AUTH LOGIN');
        } else if (step === 2 && code === 334) {
          step = 3;
          sendLine(Buffer.from(SMTP_USER, 'utf8').toString('base64'));
        } else if (step === 3 && code === 334) {
          step = 4;
          sendLine(Buffer.from(SMTP_PASS, 'utf8').toString('base64'));
        } else if (step === 4 && code === 235) {
          step = 5;
          sendLine(`MAIL FROM:<${SMTP_USER}>`);
        } else if (step === 5 && code === 250) {
          step = 6;
          sendLine(`RCPT TO:<${cleanTo}>`);
        } else if (step === 6 && (code === 250 || code === 251)) {
          step = 7;
          sendLine('DATA');
        } else if (step === 7 && code === 354) {
          step = 8;
          sendLine(mimeMessage);
        } else if (step === 8 && code === 250) {
          step = 9;
          sendLine('QUIT');
          finish(null, { sent: true });
        } else if (code >= 400) {
          finish(new Error(`SMTP Error (${code}): ${line}`));
        }
      }
    });

    socket.on('timeout', () => finish(new Error('SMTP connection timed out')));
    socket.on('error', (err) => finish(err));
    socket.on('end', () => {
      if (!finished) finish(null, { sent: step >= 8 });
    });
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const registeredEmail = String(
      body.to || body.companyEmail || body.toEmail || body.registeredEmail || body.email || ''
    )
      .trim()
      .toLowerCase();
    const rawCompanyId = body.companyId ?? body.company_id ?? '';
    const normalizedCompanyId = normalizeCompanyIdKey(rawCompanyId);
    const companyName = String(body.companyName || 'Registered Vendor').trim();
    const subject = String(body.subject || '[GH Virudhachalam E-Tender] Quotation Call Invitation').trim();
    const content = String(body.content || body.text || '').trim();
    const customHtml = String(body.html || '').trim();
    const refNo = String(body.refNumber || body.refNo || 'E-Tender').trim();
    const quarterLabel = String(body.quarterLabel || '').trim();
    const quotationPeriod = String(body.quotationPeriod || '').trim();
    const verifiedAt = String(body.verified_at || body.verifiedAt || '').trim();
    const verificationProof = String(body.verificationProof || '').trim();

    if (!registeredEmail || !registeredEmail.includes('@')) {
      return res.status(400).json({
        sent: false,
        blocked: true,
        error: 'A valid recipient email address is required.',
      });
    }

    // Direct SMTP dispatch for Official Hospital / Admin OTP, User Registration, Approval & Manual Tender Letters
    // when no vendor companyId is required (or when sending to official hospital emails rajaji.gh@gmail.com / viruthachalamgh@gmail.com)
    if (
      !rawCompanyId ||
      registeredEmail === 'rajaji.gh@gmail.com' ||
      registeredEmail === 'viruthachalamgh@gmail.com'
    ) {
      const directHtmlBody =
        customHtml ||
        `
        <div style="font-family: 'Noto Sans Tamil', Arial, sans-serif; max-width: 680px; margin: 0 auto; border: 2px solid #0b3558; border-radius: 10px; overflow: hidden;">
          <div style="background: #0b3558; color: #ffffff; padding: 16px 20px; text-align: center;">
            <h2 style="margin: 0; font-size: 18px;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: #bae6fd; font-weight: bold;">E-TENDER OFFICIAL NOTIFICATION</p>
          </div>
          <div style="padding: 20px 24px; background: #ffffff; color: #0f172a; line-height: 1.65;">
            <div style="white-space: pre-line; font-size: 14px; color: #1e293b;">${content || subject}</div>
          </div>
        </div>
      `;

      await sendGmailSmtpOverTls({
        to: registeredEmail,
        subject,
        textBody: content || subject,
        htmlBody: directHtmlBody,
      });

      return res.status(200).json({
        success: true,
        sent: true,
        ok: true,
        registeredEmail,
        message: `Email sent successfully to ${registeredEmail}`,
      });
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // MANDATORY SERVER-SIDE & DATABASE VALIDATION
    // Final Mandatory Rule:
    // IF email_verified = TRUE AND verified email matches the current Company Email ID (for this exact Company ID) -> ALLOW EMAIL SENDING.
    // ELSE -> BLOCK EMAIL SENDING.
    // ═══════════════════════════════════════════════════════════════════════════
    let dbStrictlyVerified = false;
    let dbEmailMismatch = false;

    try {
      const statusUrl = `${BACKEND_API_URL}/api/companies/email-otp/status?companyId=${encodeURIComponent(
        String(rawCompanyId)
      )}&companyEmail=${encodeURIComponent(registeredEmail)}`;
      const dbRes = await fetch(statusUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      if (dbRes.ok) {
        const dbData = await dbRes.json().catch(() => null);
        if (dbData && dbData.found) {
          const dbEmail = String(dbData.company_email || '').trim().toLowerCase();
          if (dbEmail && dbEmail !== registeredEmail) {
            dbEmailMismatch = true;
          }
          if (
            dbData.email_verified === true &&
            String(dbData.verification_status || '').toUpperCase() === 'VERIFIED' &&
            dbEmail === registeredEmail
          ) {
            dbStrictlyVerified = true;
          }
        }
      }
    } catch {}

    // Also verify cryptographic HMAC-SHA256 verificationProof bound to (company_id, company_email, verified_at)
    let hmacProofValid = false;
    if (verificationProof && verifiedAt && !dbEmailMismatch) {
      const expectedProof = computeVerificationProofHmac(normalizedCompanyId, registeredEmail, verifiedAt);
      if (verificationProof === expectedProof) {
        hmacProofValid = true;
      }
    }

    if (dbEmailMismatch || (!dbStrictlyVerified && !hmacProofValid)) {
      return res.status(403).json({
        sent: false,
        blocked: true,
        company_id: normalizedCompanyId,
        company_email: registeredEmail,
        email_verified: false,
        verification_status: 'PENDING',
        error:
          'BLOCKED: E-Tender Emails can ONLY be sent when email_verified = TRUE and the verified email matches the current Company Email ID for this exact Company ID.',
      });
    }

    const htmlBody = `
      <div style="font-family: 'Noto Sans Tamil', Arial, sans-serif; max-width: 680px; margin: 0 auto; border: 2px solid #0b3558; border-radius: 10px; overflow: hidden;">
        <div style="background: #0b3558; color: #ffffff; padding: 16px 20px; text-align: center;">
          <h2 style="margin: 0; font-size: 18px;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: #bae6fd; font-weight: bold;">E-TENDER QUOTATION INVITATION LETTER</p>
        </div>
        <div style="padding: 20px 24px; background: #ffffff; color: #0f172a; line-height: 1.65;">
          <p style="margin: 0 0 10px;">To: <strong>${companyName}</strong> (${registeredEmail}) [Company ID: ${normalizedCompanyId}]</p>
          <p style="margin: 0 0 10px;">Reference No: <strong>${refNo}</strong> ${quarterLabel ? `| Quarter: <strong>${quarterLabel} (${quotationPeriod})</strong>` : ''}</p>
          <hr style="border: none; border-top: 1px solid #cbd5e1; margin: 12px 0;" />
          <div style="white-space: pre-line; font-size: 14px; color: #1e293b;">${content}</div>
        </div>
        <div style="background: #f1f5f9; padding: 10px 20px; text-align: center; font-size: 12px; color: #475569; border-top: 1px solid #cbd5e1;">
          Government Hospital, Virudhachalam, Cuddalore District — E-Tender Cell (Sent to OTP-Verified Email ID)
        </div>
      </div>
    `;

    await sendGmailSmtpOverTls({
      to: registeredEmail,
      subject,
      textBody: content || subject,
      htmlBody,
    });

    return res.status(200).json({
      success: true,
      sent: true,
      ok: true,
      company_id: normalizedCompanyId,
      company_email: registeredEmail,
      registeredEmail,
      email_verified: true,
      verification_status: 'VERIFIED',
      message: `E-Tender Quotation Email sent to verified email ${registeredEmail}`,
    });
  } catch (err) {
    console.error('Failed to send E-Tender email:', err.message);
    return res.status(500).json({
      sent: false,
      error: err.message || 'Failed to send E-Tender email',
    });
  }
}
