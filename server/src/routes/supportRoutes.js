import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { contactLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { escapeHtml, sendTransactionalEmail } from '../services/emailService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const contactSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Please provide a valid email address').max(150),
    topic: z
      .enum(['General Question', 'Technical Issue', 'Account & Location', 'Safety & Dispute', 'Feedback'])
      .default('General Question'),
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(150),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
  }),
};

router.post(
  '/contact',
  contactLimiter,
  validateRequest(contactSchema),
  asyncHandler(async (req, res) => {
    const { name, email, topic, subject, message } = req.body;
    const recipient = env.SMTP_USER || env.EMAIL_FROM_ADDRESS;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; padding: 20px; background: #FAF9F6; color: #1F2937;">
        <div style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 10px; overflow: hidden;">
          <div style="background: #1B4332; color: #FFFFFF; padding: 16px 24px;">
            <h2 style="margin: 0;">BookMate Contact Form Submission</h2>
          </div>
          <div style="padding: 24px;">
            <p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
            <p><strong>Category:</strong> ${escapeHtml(topic)}</p>
            <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 16px 0;" />
            <p style="white-space: pre-wrap; line-height: 1.6;">${escapeHtml(message)}</p>
          </div>
        </div>
      </div>
    `.trim();

    const emailResult = await sendTransactionalEmail({
      toEmail: recipient,
      toName: 'BookMate Support',
      subject: `[BookMate ${topic}] ${subject}`,
      htmlContent,
    });

    res.status(200).json({
      success: true,
      message: 'Thank you for reaching out! Your message has been received by the BookMate team.',
      data: {
        received: true,
        deliveredByEmail: Boolean(emailResult?.sent),
      },
    });
  })
);

export default router;
