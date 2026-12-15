import {
  BookIcon,
  DatabaseIcon,
  ExternalIcon,
  PhoneCallIcon,
  WebhookIcon,
} from './Icons.jsx';

const REPO_URL = 'https://github.com/yuvrajk-dev/agentphone-supabase-starter';

const NAV_ITEMS = [
  { id: 'logs', label: 'Supabase Logs', Icon: DatabaseIcon },
  { id: 'simulator', label: 'Webhook Simulator', Icon: WebhookIcon },
  { id: 'dispatch', label: 'Live Dispatch', Icon: PhoneCallIcon },
];

export default function Sidebar({ activeTab, onSelectTab, health, healthError }) {
  const isReady = Boolean(health?.ok && health?.supabaseConnected);

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between bg-[#111111] px-3 py-4 lg:w-56">
      <div>
        <div className="mb-5 flex items-center justify-between px-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#22c55e]/15 font-mono text-[11px] font-bold text-[#22c55e] ring-1 ring-inset ring-[#22c55e]/30">
              AP
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">
              agentphone
            </span>
          </div>
          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#888]">
            starter
          </span>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-[#182e20] to-[#142219] text-[#4ade80]'
                    : 'text-[#9ca3af] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className={active ? 'text-[#4ade80]' : 'text-[#6b7280]'} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-6">
          <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#52525b]">
            Resources
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectTab('setup')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition ${
                activeTab === 'setup'
                  ? 'bg-gradient-to-r from-[#182e20] to-[#142219] text-[#4ade80]'
                  : 'text-[#9ca3af] hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <BookIcon className={activeTab === 'setup' ? 'text-[#4ade80]' : 'text-[#6b7280]'} />
              <span>Integration Guide</span>
            </button>

            <a
              href="https://docs.agentphone.ai/welcome"
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#9ca3af] transition hover:bg-white/[0.04] hover:text-white"
            >
              <span>AgentPhone Docs</span>
              <ExternalIcon className="text-[#52525b]" />
            </a>

            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#9ca3af] transition hover:bg-white/[0.04] hover:text-white"
            >
              <span>GitHub Repo</span>
              <ExternalIcon className="text-[#52525b]" />
            </a>
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-2.5">
        <div
          className={`rounded-xl border px-3 py-2.5 ${
            isReady
              ? 'border-[#22c55e]/20 bg-[#142319]'
              : 'border-red-500/20 bg-red-500/[0.07]'
          }`}
        >
          <p className="text-[11px] font-medium text-[#a1a1aa]">System Status</p>
          <div className="mt-1 flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isReady ? 'bg-[#22c55e]' : 'bg-red-400'
              }`}
            />
            <span
              className={`text-xs font-semibold ${
                isReady ? 'text-[#4ade80]' : 'text-red-300'
              }`}
            >
              {isReady
                ? 'Supabase Connected'
                : healthError
                  ? 'Backend Offline'
                  : 'Connecting...'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
