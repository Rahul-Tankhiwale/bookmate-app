import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildNotificationEmailHtml({
  recipientName,
  title,
  message,
  ctaLabel = 'View on BookMate',
  ctaUrl,
}) {
  const safeName = escapeHtml(recipientName || 'Reader');
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeCtaLabel = escapeHtml(ctaLabel);
  const safeUrl = escapeHtml(ctaUrl || env.FRONTEND_ORIGIN);

  return `
    <div style="font-family: Arial, sans-serif; background: #FAF9F6; padding: 24px; color: #1F2937;">
      <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 10px; overflow: hidden;">
        <div style="background: #1B4332; color: #FFFFFF; padding: 16px 24px;">
          <h2 style="margin: 0; font-size: 20px;">BookMate Notification</h2>
        </div>
        <div style="padding: 24px;">
          <p style="margin-top: 0;">Hi ${safeName},</p>
          <h3 style="margin: 0 0 8px 0; color: #1B4332;">${safeTitle}</h3>
          <p style="line-height: 1.5; margin: 0 0 20px 0;">${safeMessage}</p>
          <a href="${safeUrl}" style="display: inline-block; background: #D97706; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: bold;">
            ${safeCtaLabel}
          </a>
        </div>
        <div style="padding: 12px 24px; background: #F9FAFB; font-size: 12px; color: #6B7280;">
          You received this email because email notifications are enabled in your BookMate profile.
        </div>
      </div>
    </div>
  `.trim();
}

export function normalizeSmtpPass(rawPass) {
  return String(rawPass || '').replace(/\s+/g, '');
}

function isSmtpConfigured() {
  if (env.NODE_ENV === 'test' && process.env.ENABLE_EMAIL_IN_TEST !== 'true') {
    return false;
  }
  if (env.EMAIL_ENABLED === 'false') return false;
  return Boolean(env.SMTP_USER && normalizeSmtpPass(env.SMTP_PASS));
}

function getSmtpTransporter() {
  if (cachedTransporter) return cachedTransporter;
  cachedTransporter = nodemailer.createTransport({
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: env.SMTP_PORT || 587,
    secure: Boolean(env.SMTP_SECURE),
    auth: {
      user: env.SMTP_USER,
      pass: normalizeSmtpPass(env.SMTP_PASS),
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });
  return cachedTransporter;
}

export function resetEmailTransporterCache() {
  cachedTransporter = null;
}

/**
 * Best-effort transactional email dispatch via Gmail / Nodemailer SMTP.
 * Never throws so core business transactions never fail due to email outages.
 */
export async function sendTransactionalEmail({ toEmail, toName, subject, htmlContent }) {
  if (!isSmtpConfigured()) {
    if (env.NODE_ENV === 'development') {
      console.log(`[BookMate Email Preview -> ${toEmail}] ${subject}`);
    }
    return { sent: false, skipped: true };
  }

  try {
    const fromAddress =
      env.EMAIL_FROM_ADDRESS && env.EMAIL_FROM_ADDRESS !== 'noreply@bookmate.local'
        ? env.EMAIL_FROM_ADDRESS
        : env.SMTP_USER;

    const transporter = getSmtpTransporter();
    await transporter.sendMail({
      from: `"${env.EMAIL_FROM_NAME}" <${fromAddress}>`,
      to: toName ? `"${toName}" <${toEmail}>` : toEmail,
      subject,
      html: htmlContent,
    });
    if (env.NODE_ENV === 'development') {
      console.log(`[BookMate Email Sent -> ${toEmail}] ${subject}`);
    }
    return { sent: true, provider: 'smtp' };
  } catch (err) {
    console.warn('Gmail SMTP email dispatch failed (non-fatal):', err.message);
    return { sent: false, error: err.message };
  }
}
