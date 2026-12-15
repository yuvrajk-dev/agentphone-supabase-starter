import {
  BookIcon,
  ChevronLeftIcon,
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

export default function Sidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  health,
  healthError,
}) {
  const isReady = Boolean(health?.ok && health?.supabaseConnected);

  return (
    <aside
      className={`relative flex shrink-0 flex-col gap-4 p-4 transition-[width] duration-300 ${
        collapsed ? 'w-[76px]' : 'w-full md:w-64'
      }`}
    >
      {/* Logo */}
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'px-4'}`}>
        <button
          type="button"
          onClick={() => onSelectTab('logs')}
          className="flex items-center transition-opacity hover:opacity-80"
        >
          {collapsed ? (
            <img src="/logo.png" alt="AgentPhone" className="h-9 w-9 object-contain" />
          ) : (
            <img src="/wordmark.png" alt="AgentPhone" className="h-8 object-contain" />
          )}
        </button>
      </div>

      {/* Exact AgentPhone edge collapse button */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute right-0 top-7 z-50 hidden h-6 w-6 translate-x-1/2 items-center justify-center rounded-full border border-white/[0.08] bg-[#0e0e0e] text-white/40 transition-colors hover:bg-white/[0.1] hover:text-white md:flex"
      >
        <ChevronLeftIcon className={`transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`} />
      </button>

      {/* Main Nav */}
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              title={collapsed ? label : undefined}
              onClick={() => onSelectTab(id)}
              className={`group relative flex items-center ${
                collapsed ? 'justify-center' : 'gap-2.5'
              } px-4 py-2.5 text-[14px] leading-tight transition-[transform,background-color,color] duration-200 active:scale-[0.98] ${
                isActive
                  ? 'rounded-[12px] bg-[rgba(175,182,177,0.1)] font-semibold text-[#26b65a]'
                  : 'rounded-full font-medium text-white/70 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Icon className="shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}

        <div className={`mt-4 mb-1 ${collapsed ? 'px-2' : 'px-4'}`}>
          {collapsed ? (
            <div className="h-px bg-white/[0.07]" />
          ) : (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/35">
              Resources
            </p>
          )}
        </div>

        <button
          type="button"
          title={collapsed ? 'Integration Guide' : undefined}
          onClick={() => onSelectTab('setup')}
          className={`group relative flex items-center ${
            collapsed ? 'justify-center' : 'gap-2.5'
          } px-4 py-2.5 text-[14px] leading-tight transition-[transform,background-color,color] duration-200 active:scale-[0.98] ${
            activeTab === 'setup'
              ? 'rounded-[12px] bg-[rgba(175,182,177,0.1)] font-semibold text-[#26b65a]'
              : 'rounded-full font-medium text-white/70 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          <BookIcon className="shrink-0" />
          {!collapsed && <span className="truncate">Integration Guide</span>}
        </button>

        <a
          href="https://docs.agentphone.ai/welcome"
          target="_blank"
          rel="noreferrer"
          title={collapsed ? 'Documentation' : undefined}
          className={`group flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } rounded-full px-4 py-2.5 text-[14px] font-medium leading-tight text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white`}
        >
          {collapsed ? (
            <ExternalIcon className="shrink-0" />
          ) : (
            <>
              <span>Documentation</span>
              <ExternalIcon className="shrink-0 text-white/40" />
            </>
          )}
        </a>

        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          title={collapsed ? 'GitHub Repo' : undefined}
          className={`group flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } rounded-full px-4 py-2.5 text-[14px] font-medium leading-tight text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white`}
        >
          {collapsed ? (
            <span className="font-mono text-[11px] font-semibold">GH</span>
          ) : (
            <>
              <span>GitHub Repo</span>
              <ExternalIcon className="shrink-0 text-white/40" />
            </>
          )}
        </a>
      </nav>

      {/* Bottom Status Card (mirrors AgentPhone Credits card) */}
      <div
        className={`rounded-[14px] border transition-colors ${
          isReady
            ? 'border-[#26b65a]/25 bg-[#15281c]'
            : 'border-red-500/25 bg-red-500/10'
        } ${collapsed ? 'flex justify-center p-2.5' : 'px-3.5 py-3'}`}
        title={isReady ? 'Supabase Connected' : 'Backend Offline'}
      >
        {collapsed ? (
          <span
            className={`h-2.5 w-2.5 rounded-full ${isReady ? 'bg-[#26b65a]' : 'bg-red-400'}`}
          />
        ) : (
          <div>
            <p className="text-[11px] font-medium text-[#86efac]/80">Supabase Starter</p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${isReady ? 'bg-[#26b65a]' : 'bg-red-400'}`}
              />
              <span
                className={`text-sm font-bold ${isReady ? 'text-[#4ade80]' : 'text-red-300'}`}
              >
                {isReady
                  ? 'Connected'
                  : healthError
                    ? 'Offline'
                    : 'Connecting...'}
              </span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
