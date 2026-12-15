import { useState } from 'react';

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Live Dispatch</h1>
          <p className="mt-1 text-xs text-[#888]">
            Trigger real outbound calls or SMS via AgentPhone. Protected by{' '}
            <span className="font-mono text-[#bbb]">DEMO_PIN</span> + 5-attempt IP lockout.
          </p>
        </div>

        <span className="rounded-full bg-white/[0.06] px-3 py-1 font-mono text-[11px] text-[#d4d4d8] ring-1 ring-inset ring-white/10">
          POST /api/dispatch
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Outbound Task</h2>
            <div className="flex gap-1 rounded-lg border border-white/[0.06] bg-[#141414] p-0.5">
              {[
                { id: 'call', label: 'Voice Call' },
                { id: 'sms', label: 'SMS' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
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
              Recipient Phone Number (E.164)
            </label>
            <input
              type="text"
              value={toNumber}
              onChange={(e) => setToNumber(e.target.value)}
              placeholder="+14155550199"
              className="w-full rounded-lg border border-white/[0.08] bg-[#141414] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-[#22c55e]/60"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#a1a1aa]">
              {mode === 'call' ? 'Call System Prompt / Agenda' : 'SMS Message Body'}
            </label>
            <textarea
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#141414] px-3 py-2 text-xs text-white outline-none transition focus:border-[#22c55e]/60"
            />
          </div>

          {mode === 'call' && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/[0.06] bg-[#141414] px-3 py-2.5 text-xs text-[#d4d4d8]">
              <input
                type="checkbox"
                checked={autoFollowupSms}
                onChange={(e) => setAutoFollowupSms(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#22c55e]"
              />
              Auto-send confirmation SMS via <span className="font-mono">/v1/messages</span> when
              call ends
            </label>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#a1a1aa]">
              Demo PIN (server-side <span className="font-mono">x-demo-pin</span>)
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter Demo PIN"
              className="w-full rounded-lg border border-white/[0.08] bg-[#141414] px-3 py-2 font-mono text-xs text-white outline-none transition focus:border-[#22c55e]/60"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#22c55e] px-4 py-2.5 text-xs font-semibold text-black transition hover:bg-[#4ade80] disabled:opacity-50"
          >
            {busy
              ? 'Calling AgentPhone API...'
              : mode === 'call'
                ? 'Start AI Voice Call'
                : 'Send Outbound SMS'}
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
              <p className="font-mono text-[11px] text-[#a1a1aa]">
                Record ID: {result.log?.id} · Status: {result.log?.status}
              </p>
            </div>
          )}
        </form>

        <div className="space-y-4 rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5">
          <div className="border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Lifecycle &amp; Security</h2>
            <p className="mt-0.5 text-xs text-[#888]">
              How your backend executes this request without exposing API keys
            </p>
          </div>

          <ol className="space-y-3 text-xs text-[#d4d4d8]">
            <li className="rounded-lg border border-white/[0.06] bg-[#141414] p-3">
              <span className="font-semibold text-white">1. PIN Verification</span>
              <p className="mt-1 text-[#888]">
                Express checks <span className="font-mono text-[#bbb]">x-demo-pin</span> using{' '}
                <span className="font-mono text-[#bbb]">timingSafeEqual</span> (15-min lockout after
                5 failed attempts).
              </p>
            </li>
            <li className="rounded-lg border border-white/[0.06] bg-[#141414] p-3">
              <span className="font-semibold text-white">2. AgentPhone API Call</span>
              <p className="mt-1 text-[#888]">
                Server attaches your private{' '}
                <span className="font-mono text-[#bbb]">AGENTPHONE_API_KEY</span> and posts to{' '}
                <span className="font-mono text-[#bbb]">
                  https://api.agentphone.ai/v1/{mode === 'call' ? 'calls' : 'messages'}
                </span>
                .
              </p>
            </li>
            <li className="rounded-lg border border-white/[0.06] bg-[#141414] p-3">
              <span className="font-semibold text-white">3. Webhook Update</span>
              <p className="mt-1 text-[#888]">
                When the call starts and ends, AgentPhone posts signed updates to{' '}
                <span className="font-mono text-[#bbb]">/api/agentphone-webhook</span> and updates
                Supabase automatically.
              </p>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
