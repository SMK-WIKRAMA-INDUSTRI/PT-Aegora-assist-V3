import { recordAuditLog } from './tenant';

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends transactional emails via Resend (if RESEND_API_KEY is configured),
 * falling back to structured logging so local/staging onboarding flows remain testable.
 */
export async function sendTransactionalEmail(params: SendEmailParams): Promise<{ delivered: boolean; provider: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'Aegora Partner Desk <onboarding@aegora.com>').trim();

  if (apiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (res.ok) {
        return { delivered: true, provider: 'resend' };
      }
      const errBody = await res.text();
      console.error('Resend email error:', res.status, errBody);
    } catch (err) {
      console.error('Email transport error:', err);
    }
  }

  console.info(`[Aegora Email Fallback] To: ${params.to} | Subject: ${params.subject}\n${params.text}`);
  return { delivered: false, provider: 'console_fallback' };
}

export async function sendPartnerApplicationConfirmationEmail(opts: {
  to: string;
  hotelName: string;
  picName: string;
  applicationId: number;
}) {
  const subject = `Aegora Partner Application Received — ${opts.hotelName} (#${opts.applicationId})`;
  const text = [
    `Dear ${opts.picName},`,
    '',
    `Thank you for applying to join Aegora Hospitality & Journeys with ${opts.hotelName}.`,
    `Your application reference ID is #${opts.applicationId}.`,
    'Our onboarding team will review your property details and business documents shortly.',
    '',
    'Warm regards,',
    'Aegora Partner Desk',
  ].join('\n');

  const html = `
    <div style="font-family: Georgia, serif; color: #26231d; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #8c6a3e;">Aegora Partner Application Received</h2>
      <p>Dear ${opts.picName},</p>
      <p>Thank you for applying to join <strong>Aegora Hospitality &amp; Journeys</strong> with <strong>${opts.hotelName}</strong>.</p>
      <p>Application Reference: <strong>#${opts.applicationId}</strong></p>
      <p>Our Super-Admin onboarding team is reviewing your property details and documents. You will receive your partner portal credentials once approved.</p>
      <p style="margin-top: 24px; color: #6e675d;">Warm regards,<br/>Aegora Partner Desk</p>
    </div>
  `;

  const result = await sendTransactionalEmail({ to: opts.to, subject, html, text });
  await recordAuditLog({
    action: 'send_partner_application_confirmation',
    entityType: 'partner_applications',
    entityId: opts.applicationId,
    metadata: { to: opts.to, provider: result.provider, delivered: result.delivered },
  });
  return result;
}

export async function sendDeviceVerificationCodeEmail(opts: {
  to: string;
  hotelId: number;
  hotelName: string;
  code: string;
  purpose: 'new_device' | 'step_up';
}) {
  const subject =
    opts.purpose === 'step_up'
      ? `Aegora Security Code — Sensitive Menu Access (${opts.hotelName})`
      : `Aegora Device Verification Code — ${opts.hotelName}`;

  const text = [
    `Verification Code: ${opts.code}`,
    '',
    opts.purpose === 'step_up'
      ? `Use this 6-digit code to unlock sensitive hotel menus on a secondary device for ${opts.hotelName}.`
      : `A new unrecognized device is signing in to ${opts.hotelName}. Enter this 6-digit code to approve and name the device.`,
    'This code expires in 15 minutes.',
  ].join('\n');

  const html = `
    <div style="font-family: Georgia, serif; color: #26231d; max-width: 520px; margin: 0 auto;">
      <h2 style="color: #8c6a3e;">${subject}</h2>
      <p>${opts.purpose === 'step_up' ? 'Step-up verification code for sensitive menu access:' : 'New device sign-in verification code:'}</p>
      <div style="background: #f6efe4; padding: 16px; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; margin: 16px 0;">
        ${opts.code}
      </div>
      <p style="color: #6e675d; font-size: 13px;">Expires in 15 minutes.</p>
    </div>
  `;

  const result = await sendTransactionalEmail({ to: opts.to, subject, html, text });
  await recordAuditLog({
    hotelId: opts.hotelId,
    action: `send_${opts.purpose}_code`,
    entityType: 'devices',
    metadata: { to: opts.to, provider: result.provider, delivered: result.delivered },
  });
  return result;
}

export async function sendPartnerCredentialsEmail(opts: {
  to: string;
  hotelId: number;
  hotelName: string;
  picName: string;
  loginId: string;
  tempPassword: string;
  loginUrl: string;
}) {
  const subject = `Welcome to Aegora Partner Portal — ${opts.hotelName}`;
  const text = [
    `Dear ${opts.picName},`,
    '',
    `Congratulations! ${opts.hotelName} has been approved on Aegora.`,
    'Please sign in using your generated credentials and change your password on first login:',
    `- Portal URL: ${opts.loginUrl}`,
    `- Login ID: ${opts.loginId}`,
    `- Email: ${opts.to}`,
    `- Temporary Password: ${opts.tempPassword}`,
    '',
    'Warm regards,',
    'Aegora Partner Desk',
  ].join('\n');

  const html = `
    <div style="font-family: Georgia, serif; color: #26231d; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #8c6a3e;">Welcome to Aegora Partner Portal</h2>
      <p>Dear ${opts.picName},</p>
      <p>Your property <strong>${opts.hotelName}</strong> has been approved and is now in <strong>onboarding</strong> status.</p>
      <div style="background: #f6efe4; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Portal URL:</strong> <a href="${opts.loginUrl}">${opts.loginUrl}</a></p>
        <p style="margin: 4px 0;"><strong>Login ID:</strong> ${opts.loginId}</p>
        <p style="margin: 4px 0;"><strong>Email:</strong> ${opts.to}</p>
        <p style="margin: 4px 0;"><strong>Temporary Password:</strong> ${opts.tempPassword}</p>
      </div>
      <p>For security, you will be required to set a new password upon your first sign-in.</p>
      <p style="margin-top: 24px; color: #6e675d;">Warm regards,<br/>Aegora Partner Desk</p>
    </div>
  `;

  const result = await sendTransactionalEmail({ to: opts.to, subject, html, text });
  await recordAuditLog({
    hotelId: opts.hotelId,
    action: 'send_partner_credentials',
    entityType: 'hotels',
    entityId: opts.hotelId,
    metadata: { to: opts.to, loginId: opts.loginId, provider: result.provider, delivered: result.delivered },
  });
  return result;
}

export async function sendBookingReceiptEmail(opts: {
  to: string;
  hotelId: number;
  hotelName: string;
  guestName: string;
  bookingCode: string;
  receiptNumber: string;
  receiptPdfUrl: string;
  totalFormatted: string;
  type: 'payment' | 'cancellation';
}) {
  const isCancel = opts.type === 'cancellation';
  const subject = isCancel
    ? `Aegora Cancellation & Refund Receipt — ${opts.bookingCode} (${opts.hotelName})`
    : `Aegora Payment Receipt & Check-In Pass — ${opts.bookingCode} (${opts.hotelName})`;

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const fullPdfUrl = `${baseUrl}${opts.receiptPdfUrl}`;

  const text = [
    `Dear ${opts.guestName},`,
    '',
    isCancel
      ? `Your reservation ${opts.bookingCode} at ${opts.hotelName} has been cancelled and processed.`
      : `Thank you! Your payment for reservation ${opts.bookingCode} at ${opts.hotelName} is confirmed (PAID).`,
    `Receipt Number: ${opts.receiptNumber}`,
    `Amount: ${opts.totalFormatted}`,
    `Download PDF Receipt: ${fullPdfUrl}`,
    '',
    'Warm regards,',
    'Aegora Hospitality & Partner Desk',
  ].join('\n');

  const html = `
    <div style="font-family: Georgia, serif; color: #26231d; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #7e5c34;">${isCancel ? 'Cancellation & Refund Receipt' : 'Booking Confirmed — Official Receipt'}</h2>
      <p>Dear ${opts.guestName},</p>
      <p>${
        isCancel
          ? `Reservation <strong>${opts.bookingCode}</strong> at <strong>${opts.hotelName}</strong> has been cancelled.`
          : `Payment for reservation <strong>${opts.bookingCode}</strong> at <strong>${opts.hotelName}</strong> has been confirmed.`
      }</p>
      <div style="background: #f6efe4; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Receipt Number:</strong> ${opts.receiptNumber}</p>
        <p style="margin: 4px 0;"><strong>Amount:</strong> ${opts.totalFormatted}</p>
        <p style="margin: 8px 0 0;"><a href="${fullPdfUrl}" style="color: #7e5c34; font-weight: bold;">Download PDF Receipt &amp; QR Pass</a></p>
      </div>
      <p style="color: #625b4f;">Warm regards,<br/>Aegora Hospitality</p>
    </div>
  `;

  const result = await sendTransactionalEmail({ to: opts.to, subject, html, text });
  await recordAuditLog({
    hotelId: opts.hotelId,
    action: isCancel ? 'send_cancellation_receipt_email' : 'send_payment_receipt_email',
    entityType: 'receipts',
    entityId: opts.receiptNumber,
    metadata: { to: opts.to, bookingCode: opts.bookingCode, provider: result.provider, delivered: result.delivered },
  });
  return result;
}
