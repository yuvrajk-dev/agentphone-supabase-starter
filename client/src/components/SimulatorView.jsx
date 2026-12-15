import { useEffect, useState } from 'react';

export default function SimulatorView({ onSimulate, onViewLogs }) {
  const [mode, setMode] = useState('call');
  const [toNumber, setToNumber] = useState('+14155550199');
  const [objective, setObjective] = useState('Confirm tomorrow 4 PM product walkthrough');

  const [busy, setBusy] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const previewPayload =
    mode === 'sms'
      ? {
          event: 'agent.message',
          channel: 'sms',
          data: {
            direction: 'inbound',
            from: toNumber || '+14155550199',
            body: `Yes, 4 PM tomorrow works great! (${objective})`,
          },
        }
      : {
          event: 'agent.call_ended',
          channel: 'voice',
          objective,
          data: {
            direction: 'outbound',
            to: toNumber || '+14155550199',
            status: 'completed',
            callSuccessful: true,
            durationSeconds: 48,
          },
        };

  async function handleRunSimulation(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSimulate({ mode, toNumber, objective });
      setResult(res);
    } catch (err) {
      if (err.retryAfterSeconds) setCooldownSec(err.retryAfterSeconds);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Webhook Simulator
          </h1>
          <p className="mt-1 text-xs text-[#888]">
            Free ($0) sandbox — signs a real payload with{' '}
            <span className="font-mono text-[#bbb]">AGENTPHONE_WEBHOOK_SECRET</span> and tests{' '}
            <span className="font-mono text-[#bbb]">POST /api/agentphone-webhook</span>.
          </p>
        </div>

        <span className="rounded-full bg-[#22c55e]/15 px-3 py-1 font-mono text-[11px] font-medium text-[#4ade80] ring-1 ring-inset ring-[#22c55e]/25">
          $0 Credits · 2-Min Cooldown
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleRunSimulation}
          className="space-y-4 rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Event Parameters</h2>
            <div className="flex gap-1 rounded-lg border border-white/[0.06] bg-[#141414] p-0.5">
              {[
                { id: 'call', label: 'agent.call_ended' },
                { id: 'sms', label: 'agent.message' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition ${
                    mode === item.id
                      ? 'bg-[#2a2a2a] text-white'
                      : 'text-[#888] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#a1a1aa]">
              Simulated Counterparty Number (E.164)
            </label>
            <input
              type="text"
              value={toNumber}
              onChange={(e) => setToNumber(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-[#141414] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-[#22c55e]/60"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#a1a1aa]">
              Simulated Scenario / Objective
            </label>
            <textarea
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#141414] px-3 py-2 text-xs text-white outline-none transition focus:border-[#22c55e]/60"
            />
          </div>

          <button
            type="submit"
            disabled={busy || cooldownSec > 0}
            className="w-full rounded-lg bg-[#22c55e] px-4 py-2.5 text-xs font-semibold text-black transition hover:bg-[#4ade80] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? 'Signing & Posting to Webhook...'
              : cooldownSec > 0
                ? `Cooldown Active — Wait ${cooldownSec}s`
                : 'Fire Signed Webhook Event'}
          </button>

          {error && (
            <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-lg border border-[#22c55e]/25 bg-[#142319] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#4ade80]">
                  HMAC Verification Passed ✓
                </span>
                <button
                  type="button"
                  onClick={onViewLogs}
                  className="font-medium text-white underline underline-offset-2 hover:text-[#4ade80]"
                >
                  Inspect in Supabase Logs →
                </button>
              </div>
              <p className="font-mono text-[11px] text-[#a1a1aa]">
                Signature: {result.signaturePreview} · Event: {result.event}
              </p>
            </div>
          )}
        </form>

        <div className="space-y-4 rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5">
          <div className="border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Signed Request Preview</h2>
            <p className="mt-0.5 text-xs text-[#888]">
              Headers and body verified via <span className="font-mono">express.raw()</span> +{' '}
              <span className="font-mono">crypto.timingSafeEqual</span>
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-[#888]">Headers Sent</p>
            <pre className="rounded-lg border border-white/[0.06] bg-[#141414] p-3 font-mono text-[11px] leading-relaxed text-[#9ca3af]">
              {`POST /api/agentphone-webhook
Content-Type: application/json
X-Webhook-Timestamp: <unix_seconds_within_5m>
X-Webhook-Signature-v2: HMAC_SHA256("{timestamp}.{rawBody}")`}
            </pre>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-[#888]">Payload Preview</p>
            <pre className="max-h-56 overflow-auto rounded-lg border border-white/[0.06] bg-[#141414] p-3 font-mono text-[11px] leading-relaxed text-[#9ca3af]">
              {JSON.stringify(previewPayload, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
