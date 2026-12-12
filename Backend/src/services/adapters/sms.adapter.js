import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { renderSmsTemplate } from './templates.js';

const mockSmsOutbox = [];

/**
 * Reusable SMS Delivery Adapter.
 * Uses MOCK mode in local/test environments and supports configurable HTTP gateway integration
 * without hardcoding or leaking SMS credentials.
 */
export const smsAdapter = {
  getOutbox() {
    return [...mockSmsOutbox];
  },

  clearOutbox() {
    mockSmsOutbox.length = 0;
  },

  async sendSms({ to, template, data = {}, message = null, simulateError = false }) {
    if (!to || String(to).trim().length < 7) {
      return {
        status: 'SKIPPED',
        provider: env.SMS_PROVIDER,
        messageId: null,
        error: 'Valid recipient phone number not provided',
      };
    }

    const bodyText = message || (template ? renderSmsTemplate(template, data) : data.message || '');

    if (simulateError) {
      return {
        status: 'FAILED',
        provider: env.SMS_PROVIDER,
        messageId: null,
        error: 'Simulated SMS provider delivery failure',
      };
    }

    const provider = process.env.SMS_PROVIDER?.trim().toUpperCase() || env.SMS_PROVIDER;

    if (provider === 'HTTP_WEBHOOK') {
      const apiUrl = process.env.SMS_API_URL?.trim() || env.SMS_API_URL;
      const apiKey = process.env.SMS_API_KEY?.trim() || env.SMS_API_KEY;
      const apiSecret = process.env.SMS_API_SECRET?.trim() || env.SMS_API_SECRET;
      if (!apiUrl || !apiKey) {
        return {
          status: 'FAILED',
          provider,
          messageId: null,
          error: 'SMS HTTP provider selected but SMS_API_URL or SMS_API_KEY is not configured.',
        };
      }

      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            ...(apiSecret ? { 'x-api-secret': apiSecret } : {}),
          },
          body: JSON.stringify({
            from: env.SMS_FROM,
            to: String(to).trim(),
            message: bodyText,
          }),
          signal: AbortSignal.timeout(env.SMS_TIMEOUT_MS),
        });

        if (!res.ok) {
          return {
            status: 'FAILED',
            provider,
            messageId: null,
            error: `SMS provider responded with HTTP ${res.status}`,
          };
        }

        const payload = await res.json().catch(() => ({}));
        return {
          status: 'SENT',
          provider,
          messageId: payload.messageId || `sms-${crypto.randomUUID()}`,
          error: null,
        };
      } catch (err) {
        return {
          status: 'FAILED',
          provider,
          messageId: null,
          error: err.message || 'SMS delivery request failed',
        };
      }
    }

    if (env.IS_PRODUCTION) {
      return {
        status: 'FAILED',
        provider,
        messageId: null,
        error: 'Mock SMS delivery is disabled in production. Configure SMS_PROVIDER=HTTP_WEBHOOK.',
      };
    }

    // Default MOCK development/test delivery
    const messageId = `mock-sms-${crypto.randomUUID()}`;
    mockSmsOutbox.push({
      messageId,
      provider: 'MOCK_SMS',
      from: env.SMS_FROM,
      to: String(to).trim(),
      template: template || null,
      message: bodyText,
      data,
      sentAt: new Date(),
    });

    return {
      status: 'SENT',
      provider: 'MOCK_SMS',
      messageId,
      error: null,
    };
  },
};
