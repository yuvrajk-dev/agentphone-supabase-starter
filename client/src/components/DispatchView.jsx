import { useState } from 'react';
import InfoTip from './InfoTip.jsx';

export default function DispatchView({ onDispatch, onViewLogs }) {
  const [mode, setMode] = useState('call');
  const [toNumber, setToNumber] = useState('+14155550199');
  const [objective, setObjective] = useState(
    'Confirm tomorrow 4 PM walkthrough and ask if they have any questions.'
  );
  const [autoFollowupSms, setAutoFollowupSms] = useState(false);
  const [pin, setPin] = useState('');

  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await onDispatch({ mode, toNumber, objective, autoFollowupSms, pin });
      setResult(res);
    } catch (err) {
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
            Launch Real Call / SMS
          </h1>
          <p className="mt-1 text-[13px] text-white/55">
            Have the Demo PIN? Enter any US/Canada <span className="font-mono text-white/80">+1</span>{' '}
            number below to make your AgentPhone agent place a real call or SMS right now.
          </p>
        </div>

        <span className="rounded-full bg-white/[0.06] px-3 py-1 font-mono text-[11px] text-white/75 ring-1 ring-inset ring-white/10">
          POST /api/dispatch
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 md:p-6 backdrop-blur-[2px]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5">
            <h2 className="text-sm font-semibold text-white">Outbound Task</h2>
            <div className="flex gap-1 rounded-[10px] bg-[#151515] p-1">
              {[
                { id: 'call', label: 'Voice Call' },
                { id: 'sms', label: 'SMS' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-[7px] px-3 py-1 text-xs font-medium transition ${
                    mode === item.id
                      ? 'bg-[#2a2a2a] text-white'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-white/70">
              <span>Recipient Phone Number (E.164)</span>
              <InfoTip
                align="left"
                text="E.164 is the international phone format starting with + and country code, e.g. +14155550199."
              />
            </label>
            <input
              type="text"
              value={toNumber}
              onChange={(e) => setToNumber(e.target.value)}
              placeholder="+14155550199"
              className="w-full rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-[#26b65a]/60"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/70">
              {mode === 'call' ? 'Call System Prompt / Agenda' : 'SMS Message Body'}
            </label>
            <textarea
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full resize-none rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 text-xs text-white outline-none transition focus:border-[#26b65a]/60"
            />
          </div>

          {mode === 'call' && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-[10px] bg-[#151515] px-3 py-2.5 text-xs text-white/80">
              <input
                type="checkbox"
                checked={autoFollowupSms}
                onChange={(e) => setAutoFollowupSms(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#26b65a]"
              />
              Auto-send confirmation SMS via <span className="font-mono">/v1/messages</span> when
              call ends
            </label>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-white/70">
              <span>
                Demo PIN (server-side <span className="font-mono">x-demo-pin</span>)
              </span>
              <InfoTip
                align="left"
                text="A private passcode stored on your backend so strangers online cannot spend your call credits."
              />
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter Demo PIN"
              className="w-full rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-[#26b65a]/60"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-[10px] bg-[#26b65a] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2cc965] disabled:opacity-50"
          >
            {busy
              ? 'Calling AgentPhone API...'
              : mode === 'call'
                ? 'Start AI Voice Call'
                : 'Send Outbound SMS'}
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
                  Dispatched &amp; Logged to Supabase ✓
                </span>
                <button
                  type="button"
                  onClick={onViewLogs}
                  className="font-medium text-white underline underline-offset-2 hover:text-[#4ade80]"
                >
                  Track Live in Logs →
                </button>
              </div>
              <p className="font-mono text-[11px] text-white/70">
                Record ID: {result.log?.id} · Status: {result.log?.status}
              </p>
            </div>
          )}
        </form>

        <div className="space-y-4 rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 md:p-6 backdrop-blur-[2px]">
          <div className="border-b border-white/[0.06] pb-3.5">
            <h2 className="text-sm font-semibold text-white">Lifecycle &amp; Security</h2>
            <p className="mt-0.5 text-xs text-white/55">
              How your backend executes this request without exposing API keys
            </p>
          </div>

          <ol className="space-y-3 text-xs text-white/80">
            <li className="rounded-[12px] bg-[#151515] p-3.5">
              <span className="font-semibold text-white">1. PIN Verification</span>
              <p className="mt-1 text-white/55">
                Express checks <span className="font-mono text-white/80">x-demo-pin</span> using{' '}
                <span className="font-mono text-white/80">timingSafeEqual</span> (15-min lockout
                after 5 failed attempts).
              </p>
            </li>
            <li className="rounded-[12px] bg-[#151515] p-3.5">
              <span className="font-semibold text-white">2. AgentPhone API Call</span>
              <p className="mt-1 text-white/55">
                Server attaches your private{' '}
                <span className="font-mono text-white/80">AGENTPHONE_API_KEY</span> and posts to{' '}
                <span className="font-mono text-white/80">
                  https://api.agentphone.ai/v1/{mode === 'call' ? 'calls' : 'messages'}
                </span>
                .
              </p>
            </li>
            <li className="rounded-[12px] bg-[#151515] p-3.5">
              <span className="font-semibold text-white">3. Webhook Update</span>
              <p className="mt-1 text-white/55">
                When the call starts and ends, AgentPhone posts signed updates to{' '}
                <span className="font-mono text-white/80">/api/agentphone-webhook</span> and updates
                Supabase automatically.
              </p>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
