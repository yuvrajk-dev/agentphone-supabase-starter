const AGENTPHONE_API_BASE = 'https://api.agentphone.ai';

/**
 * Calls AgentPhone REST API with bearer auth and parses JSON safely.
 */
export async function callAgentPhoneApi(path, payload) {
  const apiKey = process.env.AGENTPHONE_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      data: { message: 'AGENTPHONE_API_KEY is missing in server/.env' },
    };
  }

  const res = await fetch(`${AGENTPHONE_API_BASE}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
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
