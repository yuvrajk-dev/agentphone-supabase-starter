import { useEffect, useState } from 'react';
import InfoTip from './InfoTip.jsx';

const MODES = {
  call: {
    label: 'Voice Call',
    buttonText: 'Run Voice Call Simulation',
  },
  sms: {
    label: 'Text / SMS',
    buttonText: 'Run Text / SMS Simulation',
  },
};

function buildPreview(mode, toNumber, objective) {
  const num = toNumber || '+14155550199';
  if (mode === 'sms') {
    return {
      event: 'agent.message',
      channel: 'sms',
      data: {
        conversationId: 'conv_sim_preview',
        direction: 'inbound',
        from: num,
        message: `Reply regarding: ${objective}`,
      },
    };
  }

  return {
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
  };
}

export default function SimulatorView({ onSimulate, onViewLogs }) {
  const [mode, setMode] = useState('call');
  const [toNumber, setToNumber] = useState('+14155550199');
  const [objective, setObjective] = useState('Confirm tomorrow 4 PM product walkthrough');

  const [busy, setBusy] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const activeConfig = MODES[mode];
  const previewPayload = buildPreview(mode, toNumber, objective);

  async function handleRunSimulation(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSimulate({ mode, toNumber, objective });
      onViewLogs();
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
            Free ($0) sandbox — simulates live AgentPhone webhook events signed with{' '}
            <span className="font-mono text-white/80">AGENTPHONE_WEBHOOK_SECRET</span>.
          </p>
        </div>

        <span className="rounded-full bg-[#26b65a]/15 px-3 py-1 font-mono text-[11px] font-medium text-[#4ade80] ring-1 ring-inset ring-[#26b65a]/25">
          $0 Credits · 5s Cooldown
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
                    { label: 'Voice Call', desc: 'Streams live call status & full transcript into Supabase Logs' },
                    { label: 'Text / SMS', desc: 'Streams delivery, read receipt, and customer reply into Supabase Logs' },
                  ]}
                />
              </h2>
              <p className="mt-0.5 text-xs text-white/50">
                Redirects straight to Supabase Logs so you can watch live updates.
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
              className="w-full rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 font-mono text-base text-white outline-none transition focus:border-[#26b65a]/60 sm:text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/70">
              {mode === 'call' ? 'Simulated Call Agenda' : 'Simulated Outbound Text'}
            </label>
            <textarea
              rows={2}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full resize-none rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 text-base text-white outline-none transition focus:border-[#26b65a]/60 sm:text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={busy || cooldownSec > 0}
            className="w-full rounded-[10px] bg-[#26b65a] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2cc965] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? 'Launching Simulation...'
              : cooldownSec > 0
                ? `Cooldown Active — Wait ${cooldownSec}s`
                : activeConfig.buttonText}
          </button>

          {error && (
            <div className="rounded-[12px] border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
              {error}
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
            <p className="mb-1.5 text-[11px] font-medium text-white/55">Sample Payload</p>
            <pre className="max-h-72 overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] bg-[#151515] p-3 font-mono text-[11px] leading-relaxed text-white/65">
              {JSON.stringify(previewPayload, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
