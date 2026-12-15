import { useMemo, useState } from 'react';

const STATUS_BADGE = {
  completed: 'bg-[#22c55e]/15 text-[#4ade80] ring-[#22c55e]/25',
  received: 'bg-[#22c55e]/15 text-[#4ade80] ring-[#22c55e]/25',
  sent: 'bg-[#22c55e]/15 text-[#4ade80] ring-[#22c55e]/25',
  in_progress: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
  queued: 'bg-white/[0.06] text-zinc-300 ring-white/10',
  failed: 'bg-red-500/15 text-red-300 ring-red-500/25',
};

function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function SupabaseLogsView({
  logs,
  loading,
  error,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
  onGoToSimulator,
}) {
  const [channelFilter, setChannelFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((row) => {
      if (channelFilter !== 'all' && row.channel !== channelFilter) return false;
      if (!query) return true;
      return (
        String(row.to_number || '').toLowerCase().includes(query) ||
        String(row.call_id || '').toLowerCase().includes(query) ||
        String(row.event_type || '').toLowerCase().includes(query) ||
        String(row.summary || '').toLowerCase().includes(query)
      );
    });
  }, [logs, channelFilter, search]);

  const activeLog =
    filteredLogs.find((r) => r.id === selectedId) || filteredLogs[0] || null;

  const stats = [
    { label: 'Total Events', value: logs.length, unit: 'rows' },
    {
      label: 'HMAC Verified',
      value: logs.filter((l) => l.hmac_verified).length,
      unit: 'signed',
    },
    {
      label: 'Voice Calls',
      value: logs.filter((l) => l.channel === 'voice').length,
      unit: 'calls',
    },
    {
      label: 'Follow-Up SMS',
      value: logs.filter((l) => l.followup_sms_sent).length,
      unit: 'sent',
    },
  ];

  const transcript = Array.isArray(activeLog?.transcript) ? activeLog.transcript : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Supabase Logs</h1>
          <p className="mt-1 text-xs text-[#888]">
            Live telemetry persisted to <span className="font-mono text-[#bbb]">public.agent_logs</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              autoRefresh
                ? 'border-[#22c55e]/30 bg-[#22c55e]/10 text-[#4ade80]'
                : 'border-white/[0.08] bg-[#1c1c1c] text-[#9ca3af] hover:text-white'
            }`}
          >
            {autoRefresh ? 'Auto-sync: 3s' : 'Auto-sync: Off'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-lg border border-white/[0.08] bg-[#1c1c1c] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#242424] disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards matching AgentPhone Overview */}
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/[0.07] bg-[#1c1c1c] px-5 py-4"
          >
            <p className="text-xs font-medium text-[#9ca3af]">{stat.label}</p>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-white">
                {stat.value}
              </span>
              <span className="text-xs text-[#6b7280]">{stat.unit}</span>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Split Workspace: Enterprise Table + Side Inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#1c1c1c]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.06] bg-[#141414] p-0.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'voice', label: 'Voice' },
                { id: 'sms', label: 'SMS' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChannelFilter(tab.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    channelFilter === tab.id
                      ? 'bg-[#2a2a2a] text-white'
                      : 'text-[#888] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search number, call_id, summary..."
              className="w-full rounded-lg border border-white/[0.07] bg-[#141414] px-3 py-1.5 text-xs text-white placeholder-[#666] outline-none transition focus:border-[#22c55e]/50 sm:w-64"
            />
          </div>

          {filteredLogs.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-white">No records in Supabase yet</p>
              <p className="mt-1 text-xs text-[#888]">
                Run a free signed test in the Webhook Simulator to populate this table.
              </p>
              <button
                type="button"
                onClick={onGoToSimulator}
                className="mt-4 rounded-lg bg-[#22c55e] px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-[#4ade80]"
              >
                Open Webhook Simulator →
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-medium text-[#71717a]">
                    <th className="px-5 py-3">Channel</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Security</th>
                    <th className="px-5 py-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredLogs.map((row) => {
                    const isSelected = activeLog?.id === row.id;
                    const badgeStyle = STATUS_BADGE[row.status] || STATUS_BADGE.queued;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(row.id)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.025]'
                        }`}
                      >
                        <td className="px-5 py-3 font-mono text-[11px] uppercase text-[#d4d4d8]">
                          {row.channel || 'voice'}
                        </td>
                        <td className="px-4 py-3 font-mono text-white">
                          {row.to_number || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#9ca3af]">
                          {row.event_type}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badgeStyle}`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {row.hmac_verified ? (
                            <span className="font-mono text-[11px] text-[#4ade80]">
                              HMAC ✓
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] text-[#71717a]">
                              Outbound
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-[11px] text-[#71717a]">
                          {formatDateTime(row.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Detail Inspector */}
        <aside className="rounded-xl border border-white/[0.07] bg-[#1c1c1c] p-5">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Event Inspector</h2>
            {activeLog?.hmac_verified && (
              <span className="rounded-full bg-[#22c55e]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#4ade80] ring-1 ring-inset ring-[#22c55e]/25">
                HMAC Verified ✓
              </span>
            )}
          </div>

          {!activeLog ? (
            <p className="py-12 text-center text-xs text-[#71717a]">
              Select a row from the table to inspect its transcript and payload.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-white/[0.06] bg-[#141414] p-3 text-xs">
                <div>
                  <span className="block text-[10px] uppercase text-[#71717a]">Call / Msg ID</span>
                  <span className="mt-0.5 block truncate font-mono text-[11px] text-white">
                    {activeLog.call_id || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-[#71717a]">Direction</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-white">
                    {activeLog.direction}
                  </span>
                </div>
              </div>

              {activeLog.summary && (
                <div>
                  <p className="mb-1 text-[11px] font-medium text-[#888]">Summary</p>
                  <p className="rounded-lg border border-white/[0.06] bg-[#141414] p-3 text-xs leading-relaxed text-[#e5e5e5]">
                    {activeLog.summary}
                  </p>
                </div>
              )}

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#888]">
                  Transcript ({transcript.length})
                </p>
                {transcript.length === 0 ? (
                  <p className="rounded-lg border border-white/[0.06] bg-[#141414] p-3 text-xs text-[#71717a]">
                    No transcript turns recorded for this event.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                    {transcript.map((turn, idx) => {
                      const isAgent = turn.role === 'agent' || turn.role === 'assistant';
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border px-3 py-2 text-xs ${
                            isAgent
                              ? 'border-[#22c55e]/20 bg-[#142319] text-[#e5e5e5]'
                              : 'border-white/[0.06] bg-[#141414] text-[#d4d4d8]'
                          }`}
                        >
                          <span className="mb-0.5 block font-mono text-[10px] uppercase text-[#888]">
                            {turn.role || 'speaker'}
                          </span>
                          {turn.content || turn.text || ''}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#888]">Raw Payload</p>
                <pre className="max-h-48 overflow-auto rounded-lg border border-white/[0.06] bg-[#141414] p-3 font-mono text-[11px] leading-relaxed text-[#9ca3af]">
                  {JSON.stringify(activeLog.raw_payload || {}, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
