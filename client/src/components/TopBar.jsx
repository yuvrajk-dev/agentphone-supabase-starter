const REPO_URL = 'https://github.com/yuvrajk-dev/agentphone-supabase-starter';

export default function TopBar({ health, healthError }) {
  const isReady = Boolean(health?.ok && health?.supabaseConnected);

  return (
    <header className="relative bg-[#0e1210]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_40%_160%_at_50%_100%,rgba(38,182,90,0.16)_0%,transparent_70%)]" />

      <div className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#0a0a0a] font-mono text-sm font-semibold text-[#26b65a] shadow-[0_0_20px_rgba(38,182,90,0.18)]">
            AP
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-base font-semibold tracking-tight text-white">
                AgentPhone + Supabase Starter
              </h1>
              <span className="hidden rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-[#888] ring-1 ring-inset ring-white/15 sm:inline-block">
                HMAC-SHA256
              </span>
            </div>
            <p className="text-xs text-[#888]">
              Outbound calls &amp; SMS · Signed webhooks · Postgres call logs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
              isReady
                ? 'bg-[#26b65a]/15 text-[#88d6a3] ring-[#26b65a]/30'
                : 'bg-[#ef4444]/15 text-red-300 ring-[#ef4444]/30'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isReady ? 'bg-[#26b65a]' : 'bg-[#ef4444]'
              }`}
            />
            {isReady
              ? 'Supabase + Webhook Ready'
              : healthError
                ? 'Backend Offline'
                : 'Checking Backend...'}
          </span>

          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-xs font-medium text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/[0.12]"
          >
            GitHub
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>

      <div className="h-px w-full bg-[linear-gradient(90deg,rgba(255,255,255,0.06)_0%,rgba(38,182,90,0.5)_50%,rgba(255,255,255,0.06)_100%)]" />
    </header>
  );
}
