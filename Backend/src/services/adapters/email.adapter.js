import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { renderEmailTemplate } from './templates.js';

const mockEmailOutbox = [];

/**
 * Reusable Email Delivery Adapter.
 * Uses MOCK mode in local/test environments and supports configurable HTTP webhook relay
 * (without hardcoding provider credentials) when EMAIL_PROVIDER=HTTP_WEBHOOK.
 */
export const emailAdapter = {
  getOutbox() {
    return [...mockEmailOutbox];
  },

  clearOutbox() {
    mockEmailOutbox.length = 0;
  },

  async sendEmail({ to, template, data = {}, subject = null, text = null, html = null, simulateError = false }) {
    if (!to || !String(to).includes('@')) {
      return {
        status: 'SKIPPED',
        provider: env.EMAIL_PROVIDER,
        messageId: null,
        error: 'Valid recipient email address not provided',
      };
    }

    const rendered = template ? renderEmailTemplate(template, data) : {};
    const finalSubject = subject || rendered.subject || 'Notification';
    const finalText = text || rendered.text || '';
    const finalHtml = html || rendered.html || `<p>${finalText}</p>`;

    if (simulateError) {
      return {
        status: 'FAILED',
        provider: env.EMAIL_PROVIDER,
        messageId: null,
        error: 'Simulated email provider transport failure',
      };
    }

    const provider = process.env.EMAIL_PROVIDER?.trim().toUpperCase() || env.EMAIL_PROVIDER;

    if (provider === 'HTTP_WEBHOOK') {
      const apiUrl = process.env.EMAIL_API_URL?.trim() || env.EMAIL_API_URL;
      const apiKey = process.env.EMAIL_API_KEY?.trim() || env.EMAIL_API_KEY;
      if (!apiUrl || !apiKey) {
        return {
          status: 'FAILED',
          provider,
          messageId: null,
          error: 'Email HTTP webhook provider selected but EMAIL_API_URL or EMAIL_API_KEY is not configured.',
        };
      }

      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            from: env.EMAIL_FROM,
            to,
            subject: finalSubject,
            text: finalText,
            html: finalHtml,
          }),
          signal: AbortSignal.timeout(env.EMAIL_TIMEOUT_MS),
        });

        if (!res.ok) {
          return {
            status: 'FAILED',
            provider,
            messageId: null,
            error: `Email provider responded with HTTP ${res.status}`,
          };
        }

        const payload = await res.json().catch(() => ({}));
        return {
          status: 'SENT',
          provider,
          messageId: payload.messageId || `email-${crypto.randomUUID()}`,
          error: null,
        };
      } catch (err) {
        return {
          status: 'FAILED',
          provider,
          messageId: null,
          error: err.message || 'Email delivery request failed',
        };
      }
    }

    if (env.IS_PRODUCTION) {
      return {
        status: 'FAILED',
        provider,
        messageId: null,
        error: 'Mock email delivery is disabled in production. Configure EMAIL_PROVIDER=HTTP_WEBHOOK.',
      };
    }

    // Default MOCK development/test delivery
    const messageId = `mock-email-${crypto.randomUUID()}`;
    mockEmailOutbox.push({
      messageId,
      provider: 'MOCK_EMAIL',
      from: env.EMAIL_FROM,
      to: String(to).trim().toLowerCase(),
      template: template || null,
      subject: finalSubject,
      text: finalText,
      html: finalHtml,
      data,
      sentAt: new Date(),
    });

    return {
      status: 'SENT',
      provider: 'MOCK_EMAIL',
      messageId,
      error: null,
    };
  },
};
