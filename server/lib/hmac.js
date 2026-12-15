import crypto from 'crypto';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

/**
 * Computes AgentPhone's HMAC-SHA256 signature over "{timestamp}.{rawBody}".
 */
export function signWebhookPayload(timestamp, rawBody, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
}

/**
 * Verifies AgentPhone's HMAC-SHA256 webhook signature and 5-minute replay window.
 * Supports X-Webhook-Signature-v2 (raw hex) and legacy X-Webhook-Signature (sha256=hex).
 */
export function verifyAgentPhoneSignature(rawBody, signatureHeader, timestampHeader, secret) {
  if (!secret) {
    return { ok: false, status: 500, error: 'AGENTPHONE_WEBHOOK_SECRET is not configured' };
  }
  if (!signatureHeader || !timestampHeader) {
    return { ok: false, status: 400, error: 'Missing X-Webhook-Signature or X-Webhook-Timestamp' };
  }

  const timestampSec = Number(timestampHeader);
  if (!Number.isFinite(timestampSec)) {
    return { ok: false, status: 400, error: 'Invalid X-Webhook-Timestamp' };
  }

  if (Math.abs(Date.now() - timestampSec * 1000) > FIVE_MINUTES_MS) {
    return { ok: false, status: 401, error: 'Webhook timestamp outside 5-minute tolerance window' };
  }

  const normalizedSig = String(signatureHeader).replace(/^sha256=/, '').trim();
  const expectedSig = signWebhookPayload(timestampHeader, rawBody, secret);

  const sigBuf = Buffer.from(normalizedSig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');

  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, status: 401, error: 'Invalid HMAC signature' };
  }

  return { ok: true };
}
