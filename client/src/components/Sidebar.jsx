import { useEffect, useState } from 'react';
import {
  BookIcon,
  ChevronLeftIcon,
  CloseIcon,
  DatabaseIcon,
  ExternalIcon,
  GitHubIcon,
  MenuIcon,
  PhoneCallIcon,
  WebhookIcon,
} from './Icons.jsx';

const REPO_URL = 'https://github.com/yuvrajk-dev/agentphone-supabase-starter';

const NAV_ITEMS = [
  { id: 'logs', label: 'Supabase Logs', Icon: DatabaseIcon },
  { id: 'simulator', label: 'Webhook Simulator', Icon: WebhookIcon },
  { id: 'dispatch', label: 'Live Dispatch', Icon: PhoneCallIcon },
];

function BrandLockup({ compact = false }) {
  return (
    <div className="flex flex-col items-start whitespace-nowrap">
      <div className="flex items-center gap-2">
        <img
          src="/wordmark.png"
          alt="AgentPhone"
          className={`${compact ? 'h-5' : 'h-6'} w-auto max-w-none shrink-0 object-contain`}
        />
        <span className="rounded-[5px] bg-[#26b65a]/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#4ade80] ring-1 ring-inset ring-[#26b65a]/25">
          Starter
        </span>
      </div>
      <span className="mt-0.5 text-[10.5px] font-medium tracking-tight text-white/45">
        Supabase + Express
      </span>
    </div>
  );
}

function SidebarNav({ activeTab, onSelectTab, isCollapsed }) {
  return (
    <nav className="flex flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto">
      {NAV_ITEMS.map(({ id, label, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            title={isCollapsed ? label : undefined}
            onClick={() => onSelectTab(id)}
            className={`group flex h-10 w-full items-center gap-3 overflow-hidden px-3.5 text-[13.5px] leading-tight transition-all duration-150 active:scale-[0.98] ${
              isActive
                ? 'rounded-[12px] bg-[rgba(175,182,177,0.1)] font-semibold text-[#26b65a]'
                : 'rounded-[12px] font-medium text-white/65 hover:bg-white/[0.05] hover:text-white'
            }`}
          >
            <Icon className="shrink-0" />
            <span
              className={`truncate whitespace-nowrap transition-all duration-200 ${
                isCollapsed ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100 delay-75'
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}

      <div className="my-2 px-3.5">
        <div className="relative flex h-4 items-center">
          <div
            className={`h-px w-full bg-white/[0.07] transition-opacity duration-200 ${
              isCollapsed ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <p
            className={`absolute left-0 text-[10.5px] font-semibold uppercase tracking-wider text-white/35 transition-opacity duration-200 ${
              isCollapsed ? 'pointer-events-none opacity-0' : 'opacity-100 delay-75'
            }`}
          >
            Resources
          </p>
        </div>
      </div>

      <button
        type="button"
        title={isCollapsed ? 'Integration Guide' : undefined}
        onClick={() => onSelectTab('setup')}
        className={`group flex h-10 w-full items-center gap-3 overflow-hidden px-3.5 text-[13.5px] leading-tight transition-all duration-150 active:scale-[0.98] ${
          activeTab === 'setup'
            ? 'rounded-[12px] bg-[rgba(175,182,177,0.1)] font-semibold text-[#26b65a]'
            : 'rounded-[12px] font-medium text-white/65 hover:bg-white/[0.05] hover:text-white'
        }`}
      >
        <BookIcon className="shrink-0" />
        <span
          className={`truncate whitespace-nowrap transition-all duration-200 ${
            isCollapsed ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100 delay-75'
          }`}
        >
          Integration Guide
        </span>
      </button>

      <a
        href="https://docs.agentphone.ai/welcome"
        target="_blank"
        rel="noreferrer"
        title={isCollapsed ? 'Documentation' : undefined}
        className="group flex h-10 w-full items-center justify-between overflow-hidden rounded-[12px] px-3.5 text-[13.5px] font-medium leading-tight text-white/65 transition-colors duration-150 hover:bg-white/[0.05] hover:text-white"
      >
        <span className="flex items-center gap-3 overflow-hidden">
          <ExternalIcon className="shrink-0" />
          <span
            className={`truncate whitespace-nowrap transition-all duration-200 ${
              isCollapsed ? 'max-w-0 opacity-0' : 'max-w-[140px] opacity-100 delay-75'
            }`}
          >
            Documentation
          </span>
        </span>
      </a>

      <a
        href={REPO_URL}
        target="_blank"
        rel="noreferrer"
        title={isCollapsed ? 'GitHub Repo' : undefined}
        className="group flex h-10 w-full items-center justify-between overflow-hidden rounded-[12px] px-3.5 text-[13.5px] font-medium leading-tight text-white/65 transition-colors duration-150 hover:bg-white/[0.05] hover:text-white"
      >
        <span className="flex items-center gap-3 overflow-hidden">
          <GitHubIcon className="shrink-0" />
          <span
            className={`truncate whitespace-nowrap transition-all duration-200 ${
              isCollapsed ? 'max-w-0 opacity-0' : 'max-w-[140px] opacity-100 delay-75'
            }`}
          >
            GitHub Repo
          </span>
        </span>
      </a>
    </nav>
  );
}

function StatusCard({ isReady, healthChecking, isCollapsed }) {
  const dotClass = healthChecking
    ? 'animate-pulse bg-amber-400'
    : isReady
      ? 'bg-[#26b65a]'
      : 'bg-red-400';

  const cardTone = healthChecking
    ? 'border-amber-500/25 bg-amber-500/10'
    : isReady
      ? 'border-[#26b65a]/25 bg-[#15281c]'
      : 'border-red-500/25 bg-red-500/10';

  const statusTextClass = healthChecking
    ? 'text-amber-300'
    : isReady
      ? 'text-[#4ade80]'
      : 'text-red-300';

  const statusLabel = healthChecking ? 'Connecting...' : isReady ? 'Connected' : 'Offline';

  return (
    <div
      className={`relative flex h-14 items-center overflow-hidden rounded-[14px] border transition-colors duration-200 ${
        isCollapsed ? 'justify-center px-0' : 'px-3.5'
      } ${cardTone}`}
      title={
        healthChecking
          ? 'Checking Supabase...'
          : isReady
            ? 'Supabase Connected'
            : 'Backend / Supabase Offline'
      }
    >
      <div className="flex items-center overflow-hidden">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
        <div
          className={`min-w-0 overflow-hidden whitespace-nowrap transition-all duration-200 ${
            isCollapsed ? 'ml-0 max-w-0 opacity-0' : 'ml-2.5 max-w-[160px] opacity-100 delay-75'
          }`}
        >
          <p className="text-[10.5px] font-medium leading-none text-white/65">Supabase Starter</p>
          <p className={`mt-1 text-xs font-semibold leading-none ${statusTextClass}`}>
            {statusLabel}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  health,
  healthChecking,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isReady = Boolean(health?.ok && health?.supabaseConnected);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    function handleKeyDown(e) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  function handleSelect(tabId) {
    onSelectTab(tabId);
    setMobileOpen(false);
  }

  const mobileBadgeTone = healthChecking
    ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
    : isReady
      ? 'border-[#26b65a]/25 bg-[#15281c] text-[#4ade80]'
      : 'border-red-500/25 bg-red-500/10 text-red-300';

  const mobileDotTone = healthChecking
    ? 'animate-pulse bg-amber-400'
    : isReady
      ? 'bg-[#26b65a]'
      : 'bg-red-400';

  const mobileStatusText = healthChecking ? 'Connecting' : isReady ? 'Connected' : 'Offline';

  return (
    <>
      {/* Mobile Compact Top Header (< md) */}
      <header className="flex h-14 shrink-0 items-center justify-between px-3 pt-1.5 md:hidden">
        <button
          type="button"
          onClick={() => handleSelect('logs')}
          className="flex items-center pl-1 transition-opacity hover:opacity-85"
        >
          <BrandLockup compact />
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${mobileBadgeTone}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${mobileDotTone}`} />
            {mobileStatusText}
          </span>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/[0.08] bg-[#1f1f1f] text-white/80 transition hover:bg-white/[0.08] hover:text-white"
          >
            <MenuIcon />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer (< md) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
          />
          <aside className="fixed inset-y-0 left-0 z-10 flex w-72 max-w-[82vw] flex-col gap-4 border-r border-white/[0.06] bg-[#151515] p-4 shadow-[0_16px_48px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between pl-1">
              <button
                type="button"
                onClick={() => handleSelect('logs')}
                className="transition-opacity hover:opacity-85"
              >
                <BrandLockup />
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-white/[0.08] bg-[#1f1f1f] text-white/70 transition hover:bg-white/[0.08] hover:text-white"
              >
                <CloseIcon />
              </button>
            </div>

            <SidebarNav activeTab={activeTab} onSelectTab={handleSelect} isCollapsed={false} />
            <StatusCard isReady={isReady} healthChecking={healthChecking} isCollapsed={false} />
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Left Sidebar (>= md) */}
      <aside
        className={`relative hidden shrink-0 flex-col gap-4 p-4 transition-[width] duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1)] md:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex h-11 w-full items-center overflow-hidden">
          <button
            type="button"
            onClick={() => onSelectTab('logs')}
            className="relative flex h-11 w-full items-center transition-opacity hover:opacity-85"
          >
            <img
              src="/logo.png"
              alt="AgentPhone Supabase Starter"
              className={`absolute left-1/2 h-9 w-9 -translate-x-1/2 object-contain transition-all duration-200 ${
                collapsed
                  ? 'scale-100 opacity-100 delay-100'
                  : 'pointer-events-none scale-90 opacity-0'
              }`}
            />
            <div
              className={`ml-3 transition-all duration-200 ${
                collapsed
                  ? 'pointer-events-none -translate-x-2 opacity-0'
                  : 'translate-x-0 opacity-100 delay-100'
              }`}
            >
              <BrandLockup />
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute right-0 top-7 z-50 flex h-6 w-6 translate-x-1/2 items-center justify-center rounded-full border border-white/[0.08] bg-[#0e0e0e] text-white/40 shadow-sm transition-colors duration-150 hover:bg-white/[0.12] hover:text-white"
        >
          <ChevronLeftIcon
            className={`transition-transform duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1)] ${
              collapsed ? 'rotate-180' : ''
            }`}
          />
        </button>

        <SidebarNav activeTab={activeTab} onSelectTab={onSelectTab} isCollapsed={collapsed} />
        <StatusCard isReady={isReady} healthChecking={healthChecking} isCollapsed={collapsed} />
      </aside>
    </>
  );
}
