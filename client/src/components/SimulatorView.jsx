import { useEffect, useState } from 'react';
import InfoTip from './InfoTip.jsx';

const CHANNEL_EVENTS = {
  call: {
    label: 'Voice Call',
    events: [
      { id: 'agent.call_started', label: 'Call started' },
      { id: 'agent.call_ended', label: 'Call ended' },
    ],
  },
  sms: {
    label: 'Text / Messaging',
    events: [
      { id: 'agent.message', label: 'SMS received' },
      { id: 'agent.message_delivered', label: 'SMS delivered' },
      { id: 'agent.message_read', label: 'Message read' },
      { id: 'agent.message_failed', label: 'SMS failed' },
      { id: 'agent.reaction', label: 'Reaction (iMessage)' },
      { id: 'agent.contact_shared', label: 'Contact shared' },
    ],
  },
  system: {
    label: 'System',
    events: [{ id: 'number.released', label: 'Number released' }],
  },
};

function buildPreview(eventType, toNumber, objective) {
  const num = toNumber || '+14155550199';
  switch (eventType) {
    case 'agent.call_started':
      return {
        event: 'agent.call_started',
        channel: 'voice',
        data: { callId: 'call_sim_preview', direction: 'outbound', to: num },
      };
    case 'agent.message':
      return {
        event: 'agent.message',
        channel: 'sms',
        data: { conversationId: 'conv_sim_preview', direction: 'inbound', from: num, message: `Reply regarding: ${objective}` },
      };
    case 'agent.message_delivered':
      return {
        event: 'agent.message_delivered',
        channel: 'sms',
        data: { messageId: 'msg_sim_preview', to: num, status: 'delivered' },
      };
    case 'agent.message_read':
      return {
        event: 'agent.message_read',
        channel: 'whatsapp',
        data: { messageId: 'msg_sim_preview', to: num, status: 'read' },
      };
    case 'agent.message_failed':
      return {
        event: 'agent.message_failed',
        channel: 'sms',
        data: { messageId: 'msg_sim_preview', to: num, status: 'failed', code: 'CARRIER_UNREGISTERED' },
      };
    case 'agent.reaction':
      return {
        event: 'agent.reaction',
        channel: 'imessage',
        data: { reactionType: 'love', fromNumber: num, messageBody: objective },
      };
    case 'agent.contact_shared':
      return {
        event: 'agent.contact_shared',
        channel: 'imessage',
        data: { address: num, displayName: 'Alex Rivera' },
      };
    case 'number.released':
      return {
        event: 'number.released',
        data: { numberId: 'num_sim_preview', phoneNumber: num, reason: 'expired' },
      };
    default:
      return {
        event: 'agent.call_ended',
        channel: 'voice',
        objective,
        data: { callId: 'call_sim_preview', direction: 'outbound', to: num, status: 'completed', durationSeconds: 48 },
      };
  }
}

export default function SimulatorView({ onSimulate, onViewLogs }) {
  const [channel, setChannel] = useState('call');
  const [selectedEvents, setSelectedEvents] = useState(['agent.call_started', 'agent.call_ended']);
  const [toNumber, setToNumber] = useState('+14155550199');
  const [objective, setObjective] = useState('Confirm tomorrow 4 PM product walkthrough');

  const activeEvents = CHANNEL_EVENTS[channel].events;
  const orderedSelected = activeEvents
    .map((ev) => ev.id)
    .filter((id) => selectedEvents.includes(id));

  function handleSelectChannel(nextChannel) {
    setChannel(nextChannel);
    const nextEvents = CHANNEL_EVENTS[nextChannel].events;
    setSelectedEvents(
      nextChannel === 'call' ? nextEvents.map((ev) => ev.id) : [nextEvents[0].id]
    );
  }

  function handleToggleEvent(eventId) {
    setSelectedEvents((prev) => {
      if (prev.includes(eventId)) {
        return prev.length > 1 ? prev.filter((id) => id !== eventId) : prev;
      }
      return [...prev, eventId];
    });
  }

  function handleSelectAllInChannel() {
    const allIds = activeEvents.map((ev) => ev.id);
    const allSelected = allIds.every((id) => selectedEvents.includes(id));
    setSelectedEvents(allSelected ? [allIds[allIds.length - 1]] : allIds);
  }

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

  const previewItems = orderedSelected.map((id) => buildPreview(id, toNumber, objective));
  const previewPayload = previewItems.length === 1 ? previewItems[0] : previewItems;

  async function handleRunSimulation(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSimulate({ events: orderedSelected, toNumber, objective });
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
            Free ($0) sandbox — test any of the 9 AgentPhone webhook events signed with{' '}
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
                <span>1. Choose Channel</span>
                <InfoTip
                  align="left"
                  items={[
                    { label: 'Voice Call', desc: 'AI phone call events' },
                    { label: 'Text / Messaging', desc: 'SMS, iMessage & WhatsApp events' },
                    { label: 'System', desc: 'Account notices (e.g. number released)' },
                  ]}
                />
              </h2>
              <p className="mt-0.5 text-xs text-white/50">
                Select Voice Call, Text / Messaging, or System to filter events.
              </p>
            </div>

            <div className="flex gap-1 rounded-[10px] bg-[#151515] p-1">
              {Object.entries(CHANNEL_EVENTS).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectChannel(key)}
                  className={`rounded-[7px] px-3 py-1 text-xs font-medium transition ${channel === key
                    ? 'bg-[#2a2a2a] text-white'
                    : 'text-white/60 hover:text-white'
                    }`}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-white/70">
                2. Select {CHANNEL_EVENTS[channel].label} Events{' '}
                <span className="text-white/40">({orderedSelected.length} selected)</span>
              </p>
              {activeEvents.length > 1 && (
                <button
                  type="button"
                  onClick={handleSelectAllInChannel}
                  className="text-[11px] font-medium text-[#4ade80] transition hover:text-[#6ee7a0]"
                >
                  {orderedSelected.length === activeEvents.length ? 'Reset to 1' : 'Select all'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeEvents.map((opt) => {
                const selected = selectedEvents.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleToggleEvent(opt.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${selected
                      ? 'bg-[#26b65a] text-white'
                      : 'border border-white/[0.08] bg-[#151515] text-white/70 hover:border-white/20 hover:text-white'
                      }`}
                  >
                    {selected ? `✓ ${opt.label}` : opt.label}
                  </button>
                );
              })}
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
              ? 'Signing & Posting to Webhook...'
              : cooldownSec > 0
                ? `Cooldown Active — Wait ${cooldownSec}s`
                : orderedSelected.length === 1
                  ? `Fire Signed ${orderedSelected[0]}`
                  : `Fire ${orderedSelected.length} Signed Events in Sequence`}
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
                  Inspect in Supabase Logs →
                </button>
              </div>
              {Array.isArray(result.results) && result.results.length > 1 ? (
                <div className="space-y-1 font-mono text-[11px] text-white/75">
                  {result.results.map((item, idx) => (
                    <div key={`${item.event}-${idx}`}>
                      {idx + 1}. {item.event} → {item.webhookResponse?.action || 'logged'} ({item.signaturePreview})
                    </div>
                  ))}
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
              {orderedSelected.length > 1 && ` · ${orderedSelected.length} sequential POSTs`}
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
              {orderedSelected.length > 1
                ? `Payload Sequence Preview (${orderedSelected.length} events)`
                : 'Payload Preview'}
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
