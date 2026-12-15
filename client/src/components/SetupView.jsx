export default function SetupView({ health }) {
  const cfg = health?.configured || {};

  const steps = [
    {
      title: 'Supabase table created (public.agent_logs)',
      desc: 'RLS enabled; Express connects using sb_secret_... key.',
      done: Boolean(health?.supabaseConnected),
    },
    {
      title: 'AgentPhone API key, Agent ID, and US Number configured',
      desc: 'Stored strictly in server/.env — never exposed to React.',
      done: Boolean(cfg.agentphoneApi && cfg.agentId && cfg.numberId),
    },
    {
      title: 'HMAC-SHA256 webhook verifier mounted before express.json()',
      desc: 'POST /api/agentphone-webhook validates timestamp ≤ 5 min + raw body signature.',
      done: Boolean(cfg.webhookSecret),
    },
    {
      title: 'Register production webhook URL in agentphone.ai',
      desc: 'Once server/ is deployed to Render, paste https://<your-app>/api/agentphone-webhook in AgentPhone.',
      done: false,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Integration Guide</h1>
        <p className="mt-1 text-xs text-[#888]">
          Environment readiness &amp; webhook registration checklist
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Setup Checklist</h2>
            <span className="font-mono text-xs text-[#888]">
              {completedCount}/{steps.length}
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full rounded-full bg-[#22c55e] transition-all"
              style={{ width: `${(completedCount / steps.length) * 100}%` }}
            />
          </div>

          <div className="mt-4 space-y-2.5">
            {steps.map((step) => (
              <div
                key={step.title}
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  step.done
                    ? 'border-white/[0.05] bg-[#141414]'
                    : 'border-white/[0.1] bg-[#222222]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    step.done
                      ? 'bg-[#22c55e]/20 text-[#4ade80]'
                      : 'border border-white/25 text-[#888]'
                  }`}
                >
                  {step.done ? '✓' : '•'}
                </span>
                <div>
                  <p className="text-xs font-medium text-white">{step.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#888]">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5">
          <h2 className="text-sm font-semibold text-white">API Routes Summary</h2>
          <div className="space-y-2 font-mono text-xs">
            {[
              ['GET  /api/health', 'Server + Supabase connection status'],
              ['GET  /api/logs', 'Latest 50 rows from public.agent_logs'],
              ['POST /api/agentphone-webhook', 'Raw-body HMAC-SHA256 receiver'],
              ['POST /api/simulate-webhook', '$0 signed test event (2m cooldown)'],
              ['POST /api/dispatch', 'PIN-protected live Calls & SMS'],
            ].map(([route, desc]) => (
              <div
                key={route}
                className="rounded-lg border border-white/[0.06] bg-[#141414] px-3 py-2.5"
              >
                <p className="text-[#4ade80]">{route}</p>
                <p className="mt-0.5 font-sans text-[11px] text-[#888]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
