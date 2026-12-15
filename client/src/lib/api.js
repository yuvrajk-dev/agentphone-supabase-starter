const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.retryAfterSeconds = data.retryAfterSeconds || 0;
    err.details = data.details || null;
    throw err;
  }

  return data;
}

export function fetchHealth() {
  return requestJson('/api/health');
}

export function fetchLogs() {
  return requestJson('/api/logs');
}

export function syncLogStatus(id) {
  return requestJson(`/api/logs/${encodeURIComponent(id)}/sync`, {
    method: 'POST',
  });
}

export function dispatchAgentAction({ mode, toNumber, objective, autoFollowupSms, pin }) {
  return requestJson('/api/dispatch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-demo-pin': pin,
    },
    body: JSON.stringify({ mode, toNumber, objective, autoFollowupSms }),
  });
}

export function simulateSignedWebhook({ mode, toNumber, objective }) {
  return requestJson('/api/simulate-webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, toNumber, objective }),
  });
}
