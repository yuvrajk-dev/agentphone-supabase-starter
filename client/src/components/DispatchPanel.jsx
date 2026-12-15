import { useEffect, useState } from 'react';

export default function DispatchPanel({ onSimulate, onDispatch }) {
  const [mode, setMode] = useState('call');
  const [toNumber, setToNumber] = useState('+14155550199');
  const [objective, setObjective] = useState('Confirm tomorrow 4 PM product walkthrough');
  const [autoFollowupSms, setAutoFollowupSms] = useState(false);
  const [pin, setPin] = useState('');

  const [busyAction, setBusyAction] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  async function handleSimulate() {
    setBusyAction('simulate');
    setFeedback(null);
    try {
      const res = await onSimulate({ mode, toNumber, objective });
      setFeedback({
        type: 'success',
        text: `Signed ${res.event} (${res.signaturePreview}) verified & saved to Supabase.`,
      });
    } catch (err) {
      if (err.retryAfterSeconds) setCooldownSec(err.retryAfterSeconds);
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDispatch(e) {
    e.preventDefault();
    setBusyAction('dispatch');
    setFeedback(null);
    try {
      const res = await onDispatch({ mode, toNumber, objective, autoFollowupSms, pin });
      setFeedback({
        type: 'success',
        text:
          mode === 'call'
            ? `Call queued (${res.log?.call_id || 'pending ID'}) — waiting for AgentPhone webhook.`
            : 'Outbound SMS dispatched via AgentPhone & logged to Supabase.',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <section className="rounded-xl border border-white/[0.06] bg-[#0a0a0a] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Trigger AI Action</h2>
          <p className="mt-0.5 text-xs text-[#888]">
            Test HMAC verification free or trigger a live call/SMS.
          </p>
        </div>
        <span className="rounded-md border border-white/[0.08] bg-[#111] px-2 py-0.5 font-mono text-[11px] text-[#888]">
          POST /v1/{mode === 'call' ? 'calls' : 'messages'}
        </span>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.06] bg-[#050505] p-1">
        {['call', 'sms'].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setMode(item)}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              mode === item
                ? 'bg-[#161616] text-white ring-1 ring-inset ring-white/15'
                : 'text-[#888] hover:text-white'
            }`}
          >
            {item === 'call' ? 'Voice Call' : 'SMS Message'}
          </button>
        ))}
      </div>

      <form onSubmit={handleDispatch} className="space-y-3.5">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#888]">
            Recipient Number (E.164)
          </label>
          <input
            type="text"
            value={toNumber}
            onChange={(e) => setToNumber(e.target.value)}
            placeholder="+14155550199"
            className="w-full rounded-lg border border-white/[0.08] bg-[#111] px-3 py-2 font-mono text-xs text-white placeholder-[#555] outline-none transition focus:border-[#26b65a]/70"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#888]">
            {mode === 'call' ? 'Call Agenda / Objective' : 'SMS Body'}
          </label>
          <textarea
            rows={3}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder={
              mode === 'call'
                ? 'Confirm tomorrow 4 PM walkthrough and ask if they have questions.'
                : 'Hi! Confirming your 4 PM slot tomorrow.'
            }
            className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#111] px-3 py-2 text-xs leading-relaxed text-white placeholder-[#555] outline-none transition focus:border-[#26b65a]/70"
          />
        </div>

        {mode === 'call' && (
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/[0.06] bg-[#0e0e0e] px-3 py-2 text-xs text-[#ccc]">
            <input
              type="checkbox"
              checked={autoFollowupSms}
              onChange={(e) => setAutoFollowupSms(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#26b65a]"
            />
            Auto-send follow-up SMS when call ends
          </label>
        )}

        <div className="pt-1">
          <button
            type="button"
            disabled={busyAction !== null || cooldownSec > 0}
            onClick={handleSimulate}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#26b65a] px-4 py-2.5 text-xs font-semibold text-black transition hover:bg-[#2cc965] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === 'simulate'
              ? 'Signing & Sending...'
              : cooldownSec > 0
                ? `Simulate Cooldown (${cooldownSec}s)`
                : 'Simulate Signed Webhook ($0)'}
          </button>
          <p className="mt-1.5 text-[11px] text-[#666]">
            Signs an <span className="font-mono text-[#888]">X-Webhook-Signature-v2</span> payload
            with HMAC-SHA256 and runs your live webhook route (2-min cooldown).
          </p>
        </div>

        <div className="border-t border-white/[0.06] pt-3.5">
          <label className="mb-1.5 block text-xs font-medium text-[#888]">
            Demo PIN (Required only for live AgentPhone calls/SMS)
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              className="w-28 rounded-lg border border-white/[0.08] bg-[#111] px-3 py-2 font-mono text-xs text-white placeholder-[#555] outline-none transition focus:border-white/25"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="flex-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/[0.09] disabled:opacity-50"
            >
              {busyAction === 'dispatch' ? 'Dispatching...' : 'Send via AgentPhone'}
            </button>
          </div>
        </div>
      </form>

      {feedback && (
        <div
          className={`mt-4 rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${
            feedback.type === 'success'
              ? 'border-[#26b65a]/30 bg-[#26b65a]/10 text-[#88d6a3]'
              : 'border-[#ef4444]/30 bg-[#ef4444]/10 text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </section>
  );
}
