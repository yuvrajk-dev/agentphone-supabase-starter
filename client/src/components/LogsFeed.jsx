import LogCard from './LogCard.jsx';

export default function LogsFeed({
  logs,
  loading,
  error,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
}) {
  const total = logs.length;
  const verified = logs.filter((l) => l.hmac_verified).length;
  const completed = logs.filter((l) => l.status === 'completed').length;
  const smsSent = logs.filter((l) => l.followup_sms_sent).length;

  const stats = [
    { label: 'Total Events', value: total },
    { label: 'HMAC Verified', value: verified, accent: true },
    { label: 'Completed Calls', value: completed },
    { label: 'Follow-Up SMS', value: smsSent },
  ];

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/[0.06] bg-[#0a0a0a] px-3.5 py-3"
          >
            <p className="text-[11px] text-[#888]">{stat.label}</p>
            <p
              className={`mt-1 font-mono text-xl font-semibold ${
                stat.accent ? 'text-[#26b65a]' : 'text-white'
              }`}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0a0a0a] px-4 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-white">Live Supabase Event Log</h2>
          <p className="text-[11px] text-[#888]">
            Stored in <span className="font-mono text-[#ccc]">public.agent_logs</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`rounded-full px-3 py-1 text-[11px] font-medium ring-1 ring-inset transition ${
              autoRefresh
                ? 'bg-[#26b65a]/15 text-[#88d6a3] ring-[#26b65a]/30'
                : 'bg-white/[0.04] text-[#888] ring-white/10 hover:text-white'
            }`}
          >
            {autoRefresh ? 'Live Poll: ON (3s)' : 'Live Poll: OFF'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {logs.length === 0 && !loading ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-[#0a0a0a] px-6 py-12 text-center">
          <p className="text-sm font-medium text-white">No events logged yet</p>
          <p className="mt-1 text-xs text-[#888]">
            Click <span className="font-medium text-[#26b65a]">Simulate Signed Webhook ($0)</span>{' '}
            on the left to watch HMAC verification and Supabase logging in action.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <LogCard key={log.id} log={log} />
          ))}
        </div>
      )}
    </section>
  );
}
