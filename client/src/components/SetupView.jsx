import InfoTip from './InfoTip.jsx';

export default function SetupView({ health, logs = [] }) {
  const cfg = health?.configured || {};
  const hasLiveWebhook = logs.some(
    (row) =>
      row.hmac_verified &&
      !row.raw_payload?.simulated &&
      !String(row.call_id || '').includes('_sim_')
  );

  const isWebhookRegistered = hasLiveWebhook || Boolean(cfg.webhookRegistered);

  const steps = [
    {
      title: 'Supabase table created (public.agent_logs)',
      desc: 'RLS enabled; Express connects using sb_secret_... key.',
      tip: 'Row Level Security blocks browser visitors from accessing your database; only your Express server has the secret key.',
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
      tip: 'Reads the exact raw request bytes first because even adding one extra space would break the HMAC signature check.',
      done: Boolean(cfg.webhookSecret),
    },
    {
      title: 'Register production webhook URL in agentphone.ai',
      desc: isWebhookRegistered
        ? 'Verified production webhook secret (whsec_...) active from AgentPhone.'
        : 'Once server/ is deployed to Render, paste https://<your-app>/api/agentphone-webhook in AgentPhone.',
      done: isWebhookRegistered,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-bold leading-tight text-white md:text-[28px]">
          Integration Guide
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Environment readiness &amp; webhook registration checklist
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 md:p-6 backdrop-blur-[2px]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Get started</h2>
            <span className="font-mono text-xs text-white/55">
              {completedCount}/{steps.length}
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[#26b65a] transition-all"
              style={{ width: `${(completedCount / steps.length) * 100}%` }}
            />
          </div>

          <div className="mt-4 space-y-2.5">
            {steps.map((step) => (
              <div
                key={step.title}
                className={`flex items-start gap-3 rounded-[12px] p-3 ${step.done ? 'bg-[#151515]/70' : 'border border-white/[0.08] bg-[#2f2f2f]'
                  }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${step.done
                    ? 'bg-[#26b65a]/20 text-[#4ade80]'
                    : 'border border-white/25 text-white/60'
                    }`}
                >
                  {step.done ? '✓' : '•'}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <span>{step.title}</span>
                    {step.tip && <InfoTip text={step.tip} />}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/55">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 md:p-6 backdrop-blur-[2px]">
          <h2 className="text-sm font-semibold text-white">API Routes Summary</h2>
          <div className="space-y-2 font-mono text-xs">
            {[
              ['GET  /api/health', 'Server + Supabase connection status'],
              ['GET  /api/logs', 'Latest 50 rows from public.agent_logs'],
              ['POST /api/logs/:id/sync', 'Sync live call status & transcript from AgentPhone'],
              ['POST /api/agentphone-webhook', 'Raw-body HMAC-SHA256 receiver'],
              ['POST /api/simulate-webhook', '$0 signed test event (5s cooldown)'],
              ['POST /api/dispatch', 'PIN-protected live Calls & SMS'],
            ].map(([route, desc]) => (
              <div key={route} className="rounded-[12px] bg-[#151515] px-3.5 py-2.5">
                <p className="text-[#4ade80]">{route}</p>
                <p className="mt-0.5 font-sans text-[11px] text-white/55">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
