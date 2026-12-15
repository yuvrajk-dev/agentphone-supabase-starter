const AGENTPHONE_API_BASE = 'https://api.agentphone.ai';

async function requestAgentPhone(path, { method = 'POST', payload } = {}) {
  const apiKey = process.env.AGENTPHONE_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      data: { message: 'AGENTPHONE_API_KEY is missing in server/.env' },
    };
  }

  const headers = { Authorization: `Bearer ${apiKey}` };
  const options = { method, headers };

  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(payload);
  }

  const res = await fetch(`${AGENTPHONE_API_BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

/**
 * Sends a POST request to the AgentPhone REST API with bearer auth.
 */
export function callAgentPhoneApi(path, payload) {
  return requestAgentPhone(path, { method: 'POST', payload });
}

/**
 * Sends a GET request to the AgentPhone REST API with bearer auth.
 */
export function getAgentPhoneApi(path) {
  return requestAgentPhone(path, { method: 'GET' });
}

/**
 * Sends a follow-up SMS via AgentPhone when an outbound call opts into auto-SMS.
 */
export async function sendFollowupSms(toNumber, text) {
  const numberId = process.env.AGENTPHONE_NUMBER_ID;
  if (!numberId || !toNumber) return false;

  try {
    const res = await callAgentPhoneApi('/v1/messages', {
      number_id: numberId,
      to_number: toNumber,
      body: text,
    });
    return res.ok;
  } catch {
    return false;
  }
}
