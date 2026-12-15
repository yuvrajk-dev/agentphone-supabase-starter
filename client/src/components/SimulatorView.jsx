import { useEffect, useState } from 'react';
import InfoTip from './InfoTip.jsx';

const MODES = {
  call: {
    label: 'Voice Call',
    buttonText: 'Simulate Live Voice Call',
    steps: [
      { delayMs: 0, label: 'Call connected', badge: 'in_progress' },
      { delayMs: 4000, label: 'Call ended & transcript saved', badge: 'completed' },
    ],
  },
  sms: {
    label: 'Text / SMS',
    buttonText: 'Simulate Live Text Thread',
    steps: [
      { delayMs: 0, label: 'Text delivered', badge: 'delivered' },
      { delayMs: 3000, label: 'Text read by recipient', badge: 'read' },
      { delayMs: 6000, label: 'Customer reply received', badge: 'received' },
    ],
  },
};

function buildSequencePreview(mode, toNumber, objective) {
  const num = toNumber || '+14155550199';
  if (mode === 'sms') {
    return [
      {
        at: '0s',
        event: 'agent.message_delivered',
        channel: 'sms',
        data: { messageId: 'msg_sim_preview', conversationId: 'conv_sim_preview', to: num, status: 'delivered' },
      },
      {
        at: '+3s',
        event: 'agent.message_read',
        channel: 'sms',
        data: { messageId: 'msg_sim_preview', conversationId: 'conv_sim_preview', to: num, status: 'read' },
      },
      {
        at: '+6s',
        event: 'agent.message',
        channel: 'sms',
        data: {
          messageId: 'msg_sim_preview_reply',
          conversationId: 'conv_sim_preview',
          direction: 'inbound',
          from: num,
          message: `Customer reply regarding: ${objective}`,
        },
      },
    ];
  }

  return [
    {
      at: '0s',
      event: 'agent.call_started',
      channel: 'voice',
      data: { callId: 'call_sim_preview', direction: 'outbound', to: num },
    },
    {
      at: '+4s',
      event: 'agent.call_ended',
      channel: 'voice',
      objective,
      data: {
        callId: 'call_sim_preview',
        direction: 'outbound',
        to: num,
        status: 'completed',
        durationSeconds: 48,
      },
    },
  ];
}

export default function SimulatorView({ onSimulate, onViewLogs }) {
  const [mode, setMode] = useState('call');
  const [toNumber, setToNumber] = useState('+14155550199');
  const [objective, setObjective] = useState('Confirm tomorrow 4 PM product walkthrough');

  const [busy, setBusy] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [result, setResult] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const maxTimelineMs = result?.timeline?.length
    ? Math.max(...result.timeline.map((s) => s.delayMs || 0))
    : 0;

  useEffect(() => {
    if (!result || maxTimelineMs <= 0 || elapsedMs >= maxTimelineMs) return undefined;
    const timer = setInterval(() => {
      setElapsedMs((prev) => prev + 500);
    }, 500);
    return () => clearInterval(timer);
  }, [result, maxTimelineMs, elapsedMs]);

  const activeConfig = MODES[mode];
  const previewPayload = buildSequencePreview(mode, toNumber, objective);

  async function handleRunSimulation(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSimulate({ mode, toNumber, objective });
      setElapsedMs(0);
      setResult(res);
    } catch (err) {
      if (err.retryAfterSeconds) setCooldownSec(err.retryAfterSeconds);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-white md:text-[28px]">
            Webhook Simulator
          </h1>
          <p className="mt-1 text-[13px] text-white/55">
            Free ($0) sandbox — replicates live AgentPhone call & text timers signed with{' '}
            <span className="font-mono text-white/80">AGENTPHONE_WEBHOOK_SECRET</span>.
          </p>
        </div>

        <span className="rounded-full bg-[#26b65a]/15 px-3 py-1 font-mono text-[11px] font-medium text-[#4ade80] ring-1 ring-inset ring-[#26b65a]/25">
          $0 Credits · 2-Min Cooldown
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleRunSimulation}
          className="space-y-4 rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 md:p-6 backdrop-blur-[2px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3.5">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <span>Choose Channel</span>
                <InfoTip
                  align="left"
                  items={[
                    { label: 'Voice Call', desc: 'Connects at 0s (in_progress), then sends transcript at 4s (completed)' },
                    { label: 'Text / SMS', desc: 'Delivered at 0s, read at 3s, then customer reply at 6s' },
                  ]}
                />
              </h2>
              <p className="mt-0.5 text-xs text-white/50">
                All webhook events are enabled automatically by default.
              </p>
            </div>

            <div className="flex gap-1 rounded-[10px] bg-[#151515] p-1">
              {Object.entries(MODES).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={`rounded-[7px] px-3 py-1 text-xs font-medium transition ${
                    mode === key ? 'bg-[#2a2a2a] text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-white/[0.06] bg-[#151515] p-3.5">
            <p className="mb-2 text-[11px] font-medium text-white/55">
              Automatic Timed Webhook Sequence
            </p>
            <div className="space-y-2">
              {activeConfig.steps.map((step) => (
                <div
                  key={step.label}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 text-white/80">
                    <span className="inline-block w-8 font-mono text-[11px] text-[#4ade80]">
                      {step.delayMs === 0 ? '0s' : `+${step.delayMs / 1000}s`}
                    </span>
                    <span>{step.label}</span>
                  </div>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-white/60">
                    {step.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-white/70">
              <span>Simulated Counterparty Number (E.164)</span>
              <InfoTip
                align="left"
                text="E.164 is the international phone format starting with + and country code, e.g. +14155550199."
              />
            </label>
            <input
              type="text"
              value={toNumber}
              onChange={(e) => setToNumber(e.target.value)}
              className="w-full rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-[#26b65a]/60"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/70">
              Simulated Scenario / Objective
            </label>
            <textarea
              rows={2}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full resize-none rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 text-xs text-white outline-none transition focus:border-[#26b65a]/60"
            />
          </div>

          <button
            type="submit"
            disabled={busy || cooldownSec > 0}
            className="w-full rounded-[10px] bg-[#26b65a] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2cc965] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? 'Starting Live Simulation...'
              : cooldownSec > 0
                ? `Cooldown Active — Wait ${cooldownSec}s`
                : activeConfig.buttonText}
          </button>

          {error && (
            <div className="rounded-[12px] border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-[12px] border border-[#26b65a]/25 bg-[#15281c] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#4ade80]">
                  HMAC Verification Passed ✓
                </span>
                <button
                  type="button"
                  onClick={onViewLogs}
                  className="font-medium text-white underline underline-offset-2 hover:text-[#4ade80]"
                >
                  Watch Live in Supabase Logs →
                </button>
              </div>
              {Array.isArray(result.timeline) ? (
                <div className="space-y-1 font-mono text-[11px]">
                  {result.timeline.map((step) => {
                    const done = step.delayMs === 0 || elapsedMs >= step.delayMs;
                    return (
                      <div
                        key={step.event}
                        className={done ? 'text-[#4ade80]' : 'text-amber-300/90'}
                      >
                        {done ? '✓' : '◷'} {step.delayMs === 0 ? '0s' : `+${step.delayMs / 1000}s`}{' '}
                        {step.event} — {done ? 'sent to Supabase' : 'firing shortly...'}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="font-mono text-[11px] text-white/70">
                  Signature: {result.signaturePreview} · Event: {result.event}
                </p>
              )}
            </div>
          )}
        </form>

        <div className="space-y-4 rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 md:p-6 backdrop-blur-[2px]">
          <div className="border-b border-white/[0.06] pb-3.5">
            <h2 className="text-sm font-semibold text-white">Signed Request Preview</h2>
            <p className="mt-0.5 text-xs text-white/55">
              Headers and body verified via <span className="font-mono">express.raw()</span> +{' '}
              <span className="font-mono">crypto.timingSafeEqual</span>
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-white/55">Headers Sent</p>
            <pre className="overflow-x-hidden whitespace-pre-wrap break-words rounded-[12px] bg-[#151515] p-3 font-mono text-[11px] leading-relaxed text-white/65">
              {`POST /api/agentphone-webhook
Content-Type: application/json
X-Webhook-Timestamp: <unix_seconds_within_5m>
X-Webhook-Signature: sha256=HMAC_SHA256("{timestamp}.{rawBody}")`}
            </pre>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-white/55">
              Timed Sequence Preview ({previewPayload.length} webhooks)
            </p>
            <pre className="max-h-72 overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] bg-[#151515] p-3 font-mono text-[11px] leading-relaxed text-white/65">
              {JSON.stringify(previewPayload, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
