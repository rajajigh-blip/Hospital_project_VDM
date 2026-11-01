import tls from 'node:tls';
import crypto from 'node:crypto';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = process.env.SMTP_USER || process.env.MAIL_USERNAME || 'rajaji.gh@gmail.com';
const SMTP_PASS = (process.env.SMTP_PASS || process.env.MAIL_PASSWORD || 'qmph qclv cmle voww').replace(/\s+/g, '');

// 5 Minutes OTP Expiry (in milliseconds)
const OTP_EXPIRY_MS = 5 * 60 * 1000;

function generateSecureSixDigitOtp() {
  let code = String(crypto.randomInt(100000, 1000000));
  if (code === '123456') code = '654321';
  return code;
}

function computeEmailOtpSha256(otpCode, salt, email, expiresAt) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const payload = `${String(otpCode).trim()}:${salt}:${normalizedEmail}:${expiresAt}`;
  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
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

    const boundary = '----=_Part_GHVDM_' + Date.now();
    const cleanTo = String(to).trim();
    const encodedSubject = '=?UTF-8?B?' + Buffer.from(String(subject), 'utf8').toString('base64') + '?=';

    const mimeMessage = [
      `From: "GH Virudhachalam E-Tender Cell" <${SMTP_USER}>`,
      `To: <${cleanTo}>`,
      `Subject: ${encodedSubject}`,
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
    const registeredEmail = String(body.registeredEmail || body.email || '').trim().toLowerCase();
    const companyName = String(body.companyName || 'Registered Vendor').trim();
    const tenderReferenceNo = String(body.tenderReferenceNo || 'E-Tender Email Verification').trim();
    const stage = String(body.stage || 'EMAIL_REGISTRATION_OTP').trim();

    if (!registeredEmail || !registeredEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid registeredEmail is required.' });
    }

    // Generate fresh 6-digit OTP strictly on the server (never exposed in API response)
    const otpCode = generateSecureSixDigitOtp();
    const salt = crypto.randomBytes(16).toString('hex');
    const expiresAt = Date.now() + OTP_EXPIRY_MS; // 5 minutes validity
    const otpHash = computeEmailOtpSha256(otpCode, salt, registeredEmail, expiresAt);

    const stageTitle =
      stage.toUpperCase() === 'EMAIL_REGISTRATION_OTP'
        ? 'Email ID Registration & Change Verification OTP'
        : stage.toUpperCase() === 'RATE_SUBMISSION_OTP'
        ? 'Rate Submission Confirmation OTP (Stage 2)'
        : stage.toUpperCase() === 'RESEND_OTP'
        ? 'Resent E-Tender Verification OTP'
        : 'Company Login Authentication OTP (Stage 1)';

    const subject = `[GH Virudhachalam E-Tender] ${stageTitle} - ${tenderReferenceNo}`;

    const textBody = [
      `Dear ${companyName},`,
      ``,
      `Your 6-Digit One-Time Password (OTP) for Government Hospital, Virudhachalam E-Tender Portal is:`,
      ``,
      `OTP: ${otpCode}`,
      ``,
      `Purpose: ${stageTitle}`,
      `Reference: ${tenderReferenceNo}`,
      `Email ID: ${registeredEmail}`,
      `OTP Validity: 5 Minutes (One-Time Use Only)`,
      ``,
      `Please enter this 6-digit OTP in the E-Tender Dashboard to verify your Email ID. Do not share this OTP with anyone.`,
      ``,
      `Regards,`,
      `Government Hospital, Virudhachalam - E-Tender Cell`,
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #1e3a8a; border-radius: 10px; overflow: hidden;">
        <div style="background: #0b3558; color: #ffffff; padding: 16px 20px; text-align: center;">
          <h2 style="margin: 0; font-size: 18px; letter-spacing: 0.04em;">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: #bae6fd; font-weight: bold;">E-TENDER MANAGEMENT SYSTEM — EMAIL OTP VERIFICATION</p>
        </div>
        <div style="padding: 22px 24px; background: #ffffff; color: #0f172a; line-height: 1.6;">
          <p style="margin: 0 0 12px;">Dear <strong>${companyName}</strong>,</p>
          <p style="margin: 0 0 14px;">Your 6-Digit One-Time Password (OTP) for <strong>${stageTitle}</strong> is:</p>
          <div style="background: #eff6ff; border: 2px dashed #2563eb; border-radius: 10px; padding: 16px; text-align: center; margin: 18px 0;">
            <div style="font-size: 12px; font-weight: bold; color: #1e3a8a; text-transform: uppercase; letter-spacing: 0.06em;">6-Digit One-Time Password (OTP)</div>
            <div style="font-size: 32px; font-weight: 900; color: #1e3a8a; letter-spacing: 0.25em; margin-top: 6px;">${otpCode}</div>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin: 14px 0;">
            <tr>
              <td style="padding: 6px 8px; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: bold; width: 40%;">Reference</td>
              <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>${tenderReferenceNo}</strong></td>
            </tr>
            <tr>
              <td style="padding: 6px 8px; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: bold;">Email ID</td>
              <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">${registeredEmail}</td>
            </tr>
            <tr>
              <td style="padding: 6px 8px; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: bold;">OTP Validity</td>
              <td style="padding: 6px 8px; border: 1px solid #cbd5e1; color: #dc2626; font-weight: bold;">5 Minutes (Single Use Only)</td>
            </tr>
          </table>
          <p style="font-size: 12.5px; color: #475569; margin-top: 14px;">
            Please enter this 6-digit OTP in the E-Tender Dashboard to complete verification. This OTP expires in 5 minutes, can be used only once, and is never displayed on the screen.
          </p>
        </div>
        <div style="background: #f1f5f9; padding: 10px 20px; text-align: center; font-size: 12px; color: #475569; border-top: 1px solid #cbd5e1;">
          Government Hospital, Virudhachalam, Cuddalore District — E-Tender Cell
        </div>
      </div>
    `;

    await sendGmailSmtpOverTls({
      to: registeredEmail,
      subject,
      textBody,
      htmlBody,
    });

    // Return ONLY the salted SHA-256 hash and expiry timestamp — NEVER return otpCode!
    return res.status(200).json({
      sent: true,
      registeredEmail,
      stage,
      salt,
      otpHash,
      expiresAt,
      validitySeconds: 300,
      message: `6-Digit OTP sent to ${registeredEmail} (Valid for 5 minutes)`,
    });
  } catch (err) {
    console.error('Failed to send vendor OTP email:', err);
    return res.status(500).json({
      sent: false,
      error: err.message || 'Failed to send OTP email',
    });
  }
}
