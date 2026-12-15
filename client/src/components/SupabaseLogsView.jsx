import { useEffect, useMemo, useRef, useState } from 'react';
import InfoTip from './InfoTip.jsx';

const MESSAGING_CHANNELS = new Set(['sms', 'imessage', 'whatsapp', 'mms', 'rcs']);

const STATUS_BADGE = {
  completed: 'bg-[#26b65a]/15 text-[#4ade80] ring-[#26b65a]/25',
  received: 'bg-[#26b65a]/15 text-[#4ade80] ring-[#26b65a]/25',
  sent: 'bg-[#26b65a]/15 text-[#4ade80] ring-[#26b65a]/25',
  delivered: 'bg-[#26b65a]/15 text-[#4ade80] ring-[#26b65a]/25',
  read: 'bg-sky-500/15 text-sky-300 ring-sky-500/25',
  in_progress: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
  ringing: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
  queued: 'bg-white/[0.06] text-white/75 ring-white/10',
  released: 'bg-white/[0.06] text-white/60 ring-white/10',
  failed: 'bg-red-500/15 text-red-300 ring-red-500/25',
};

function getFailureDetails(log) {
  if (!log || log.status !== 'failed') return null;
  const data = log.raw_payload?.data || log.raw_payload || {};
  const reason =
    data.failureReason || data.error || data.disconnectionReason || data.endReason || null;
  const code =
    data.disconnectionReason && data.disconnectionReason !== reason
      ? data.disconnectionReason
      : data.code || null;
  if (!reason && !code) return 'Call or message failed before completion.';
  return code ? `${reason || code} (${code})` : reason;
}

function getLifecycleStages(log) {
  if (!log) return null;

  if (log.channel === 'voice') {
    const status = log.status || 'queued';
    if (status === 'failed') {
      const wasConnected = Boolean(
        log.raw_payload?._timeline?.some(
          (item) => item.status === 'in_progress' || item.event === 'agent.call_started'
        )
      );
      return [
        { label: 'Dialing', state: wasConnected ? 'done' : 'failed' },
        { label: 'Connected', state: wasConnected ? 'failed' : 'pending' },
        { label: 'Transcript', state: 'pending' },
      ];
    }

    const activeIdx = status === 'completed' ? 3 : status === 'in_progress' ? 1 : 0;
    const labels = ['Dialing', 'Connected', 'Transcript'];
    return labels.map((label, idx) => ({
      label,
      state: idx < activeIdx ? 'done' : idx === activeIdx ? 'active' : 'pending',
    }));
  }

  if (
    log.direction === 'outbound' &&
    MESSAGING_CHANNELS.has(log.channel) &&
    ['queued', 'sent', 'delivered', 'read', 'received', 'failed'].includes(log.status)
  ) {
    const status = log.status;
    const failed = status === 'failed';
    const timeline = Array.isArray(log.raw_payload?._timeline) ? log.raw_payload._timeline : null;
    const hasTimelineStatus = (s) => timeline?.some((item) => item.status === s);

    const hasDelivered = timeline
      ? hasTimelineStatus('delivered')
      : ['delivered', 'read', 'received'].includes(status);
    const hasRead = timeline ? hasTimelineStatus('read') : ['read', 'received'].includes(status);
    const hasReplied = status === 'received' || Boolean(hasTimelineStatus('received'));

    return [
      { label: 'Sent', state: 'done' },
      {
        label: failed ? 'Failed' : 'Delivered',
        state: failed ? 'failed' : hasDelivered ? 'done' : 'pending',
      },
      { label: 'Read', state: !failed && hasRead ? 'done' : 'pending' },
      { label: 'Replied', state: !failed && hasReplied ? 'done' : 'pending' },
    ];
  }

  return null;
}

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

function scrollInspectorOnMobile(element) {
  if (window.innerWidth < 1280) {
    element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export default function SupabaseLogsView({
  logs,
  loading,
  error,
  lastSyncedAt,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
  onGoToSimulator,
  onGoToDispatch,
  onSyncLog,
  focusInspectorTick = 0,
}) {
  const [channelFilter, setChannelFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [syncingId, setSyncingId] = useState(null);
  const [syncError, setSyncError] = useState(null);
  const inspectorRef = useRef(null);

  useEffect(() => {
    if (!focusInspectorTick || !inspectorRef.current) return undefined;
    const rafId = requestAnimationFrame(() => {
      scrollInspectorOnMobile(inspectorRef.current);
    });
    return () => cancelAnimationFrame(rafId);
  }, [focusInspectorTick]);

  async function handleSyncClick(logId) {
    if (!onSyncLog || !logId) return;
    setSyncingId(logId);
    setSyncError(null);
    try {
      await onSyncLog(logId);
    } catch (err) {
      setSyncError(err.message);
    } finally {
      setSyncingId(null);
    }
  }

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((row) => {
      if (channelFilter === 'voice' && row.channel !== 'voice') return false;
      if (channelFilter === 'messaging' && !MESSAGING_CHANNELS.has(row.channel)) return false;
      if (channelFilter === 'system' && row.channel !== 'system') return false;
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
  const lifecycleStages = getLifecycleStages(activeLog);
  const failureDetails = getFailureDetails(activeLog);
  const rawSummary = activeLog?.summary || '';
  const isRedundantFailureSummary =
    activeLog?.status === 'failed' &&
    Boolean(failureDetails) &&
    (rawSummary === 'Call completed.' ||
      rawSummary.startsWith('Call failed') ||
      failureDetails.includes(rawSummary));
  const displaySummary = isRedundantFailureSummary ? null : activeLog?.summary;
  const eventTimeline = Array.isArray(activeLog?.raw_payload?._timeline)
    ? activeLog.raw_payload._timeline
    : [];

  const stats = [
    { label: 'Total Events', value: logs.length, unit: 'rows' },
    {
      label: 'HMAC Verified',
      value: logs.filter((l) => l.hmac_verified).length,
      unit: 'signed',
      tip: 'Proves each incoming message genuinely came from AgentPhone using a secret cryptographic seal—never forged.',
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
    <div className="flex min-h-0 w-full flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-white md:text-[28px]">
            Supabase Logs
          </h1>
          <p className="mt-1 text-[13px] text-white/55">
            Live call &amp; message telemetry persisted in{' '}
            <span className="font-mono text-white/80">public.agent_logs</span>
            {lastSyncedAt && (
              <span className="ml-2 text-xs text-white/40">
                · Synced {lastSyncedAt.toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGoToSimulator}
            className="rounded-[10px] border border-white/[0.08] bg-[#262626cc] px-3 py-2 text-xs font-medium text-white/85 transition hover:bg-white/[0.08] hover:text-white sm:py-1.5"
          >
            Simulate ($0)
          </button>

          <button
            type="button"
            onClick={onGoToDispatch}
            className="rounded-[10px] bg-[#26b65a] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2cc965] sm:py-1.5"
          >
            Launch Live Call (PIN)
          </button>

          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`rounded-[10px] border px-3 py-2 text-xs font-medium transition sm:py-1.5 ${autoRefresh
              ? 'border-[#26b65a]/30 bg-[#26b65a]/10 text-[#4ade80]'
              : 'border-white/[0.08] bg-[#262626cc] text-white/70 hover:text-white'
              }`}
          >
            {autoRefresh ? 'Auto-sync: 3s' : 'Auto-sync: Off'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-[10px] border border-white/[0.08] bg-[#262626cc] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/[0.08] disabled:opacity-50 sm:py-1.5"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Exact AgentPhone KPI cards (tb) */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="relative min-h-[124px] rounded-[18px] border border-white/[0.04] bg-[#262626cc] backdrop-blur-[2px] transition-colors duration-150 hover:border-white/[0.08] hover:bg-[#2c2c2ccc] sm:h-[124px] md:h-[136px]"
          >
            <p className="absolute left-4 right-4 top-4 flex items-center gap-1.5 text-[13px] font-medium leading-[1.3] text-white/85 sm:left-5 sm:right-5 sm:top-5 md:text-[15px]">
              <span>{stat.label}</span>
              {stat.tip && <InfoTip align="left" text={stat.tip} />}
            </p>
            <div className="absolute bottom-5 left-5 flex items-end gap-2">
              <span className="text-[26px] font-bold leading-none tracking-[-0.64px] tabular-nums text-white md:text-[30px]">
                {stat.value}
              </span>
              <span className="text-[13px] font-medium leading-[1.3] text-white/55">
                {stat.unit}
              </span>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-[14px] border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Split Workspace: Table + Side Inspector */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <div className="flex flex-col overflow-hidden rounded-[18px] border border-white/[0.04] bg-[#262626cc] backdrop-blur-[2px]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
            <div className="flex items-center gap-1 rounded-[10px] bg-[#151515] p-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'voice', label: 'Voice' },
                { id: 'messaging', label: 'Messaging' },
                { id: 'system', label: 'System' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChannelFilter(tab.id)}
                  className={`rounded-[7px] px-3 py-1.5 text-xs font-medium transition sm:py-1 ${channelFilter === tab.id
                    ? 'bg-[#2a2a2a] text-white'
                    : 'text-white/60 hover:text-white'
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
              className="w-full rounded-[10px] border border-white/[0.08] bg-[#151515] px-3 py-2 text-base text-white placeholder-white/35 outline-none transition focus:border-[#26b65a]/60 sm:w-64 sm:py-1.5 sm:text-xs"
            />
          </div>

          {filteredLogs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <p className="text-sm font-semibold text-white">No records in Supabase yet</p>
              <p className="mt-1 max-w-md text-xs text-white/55">
                Test HMAC webhook logging for free, or enter your Demo PIN to make your AgentPhone
                agent place a real call or SMS.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onGoToSimulator}
                  className="rounded-[10px] border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/[0.1]"
                >
                  Test Webhook Simulator ($0)
                </button>
                <button
                  type="button"
                  onClick={onGoToDispatch}
                  className="rounded-[10px] bg-[#26b65a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2cc965]"
                >
                  Launch Real Call (Have PIN) →
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-medium text-white/45">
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
                        onClick={() => {
                          setSelectedId(row.id);
                          setSyncError(null);
                          scrollInspectorOnMobile(inspectorRef.current);
                        }}
                        className={`cursor-pointer transition-colors duration-150 ${isSelected
                          ? 'bg-white/[0.06] shadow-[inset_2px_0_0_#26b65a]'
                          : 'hover:bg-white/[0.03]'
                          }`}
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[11px] uppercase text-white/80">
                          {row.channel || 'voice'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-white">
                          {row.to_number || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-white/60">
                          {row.event_type}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badgeStyle}`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          {row.hmac_verified ? (
                            <span className="font-mono text-[11px] text-[#4ade80]">
                              HMAC ✓
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] text-white/45">
                              Outbound
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-[11px] text-white/45">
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

        {/* Side Event Inspector */}
        <aside
          ref={inspectorRef}
          className="scroll-mt-4 rounded-[18px] border border-white/[0.04] bg-[#262626cc] p-5 backdrop-blur-[2px] md:p-6"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5">
            <h2 className="text-sm font-semibold text-white">Event Inspector</h2>
            {activeLog?.hmac_verified && (
              <span className="rounded-full bg-[#26b65a]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#4ade80] ring-1 ring-inset ring-[#26b65a]/25">
                HMAC Verified ✓
              </span>
            )}
          </div>

          {!activeLog ? (
            <p className="py-12 text-center text-xs text-white/45">
              Select a row from the table to inspect its transcript and payload.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-[12px] bg-[#151515] p-3 text-xs">
                <div>
                  <span className="block text-[10px] uppercase text-white/45">Call / Msg ID</span>
                  <span className="mt-0.5 block truncate font-mono text-[11px] text-white">
                    {activeLog.call_id || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-white/45">Direction</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-white">
                    {activeLog.direction}
                  </span>
                </div>
              </div>

              {lifecycleStages && (
                <div
                  className={`grid gap-1.5 rounded-[12px] bg-[#151515] p-2 ${
                    lifecycleStages.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                  }`}
                >
                  {lifecycleStages.map((stage, idx) => {
                    const pillClass =
                      stage.state === 'done'
                        ? 'border-[#26b65a]/30 bg-[#15281c] text-[#4ade80]'
                        : stage.state === 'active'
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          : stage.state === 'failed'
                            ? 'border-red-500/30 bg-red-500/10 text-red-300'
                            : 'border-white/[0.06] bg-white/[0.02] text-white/40';
                    const mark =
                      stage.state === 'done'
                        ? '✓'
                        : stage.state === 'active'
                          ? '●'
                          : stage.state === 'failed'
                            ? '✕'
                            : `${idx + 1}`;
                    return (
                      <div
                        key={stage.label}
                        className={`flex items-center justify-center gap-1 rounded-[8px] border px-2 py-1.5 text-[11px] font-medium ${pillClass}`}
                      >
                        <span className="text-[10px]">{mark}</span>
                        <span>{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeLog.channel === 'voice' &&
                ['queued', 'ringing', 'in_progress'].includes(activeLog.status) &&
                activeLog.call_id &&
                !activeLog.call_id.startsWith('call_sim_') && (
                  <div className="space-y-1.5 rounded-[12px] border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-amber-200/85">
                        Awaiting webhook — sync manually if Call ended is off.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSyncClick(activeLog.id)}
                        disabled={syncingId === activeLog.id}
                        className="shrink-0 rounded-[8px] border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 font-medium text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                      >
                        {syncingId === activeLog.id ? 'Syncing...' : 'Sync Status'}
                      </button>
                    </div>
                    {syncError && <p className="text-red-300">{syncError}</p>}
                  </div>
                )}

              {eventTimeline.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-white/55">
                    Live Event Updates ({eventTimeline.length})
                  </p>
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-[12px] bg-[#151515] p-2.5 pr-1 font-mono text-[11px]">
                    {eventTimeline.map((item, idx) => (
                      <div
                        key={`${item.event}-${idx}`}
                        className="flex items-center justify-between gap-2 text-white/75"
                      >
                        <span className="truncate">
                          <span className="text-[#4ade80]">✓</span> {item.event}
                        </span>
                        <span className="shrink-0 text-[10px] text-white/45">
                          {item.status} ·{' '}
                          {item.at ? new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {failureDetails && (
                <div className="rounded-[12px] border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-200">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-red-300">
                    Failure Reason
                  </span>
                  <span className="mt-0.5 block">{failureDetails}</span>
                </div>
              )}

              {displaySummary && (
                <div>
                  <p className="mb-1 text-[11px] font-medium text-white/55">Summary</p>
                  <p className="rounded-[12px] bg-[#151515] p-3 text-xs leading-relaxed text-white/90">
                    {displaySummary}
                  </p>
                </div>
              )}

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-white/55">
                  Transcript ({transcript.length})
                </p>
                {transcript.length === 0 ? (
                  <p className="rounded-[12px] bg-[#151515] p-3 text-xs text-white/45">
                    No transcript turns recorded for this event.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                    {transcript.map((turn, idx) => {
                      const isAgent = turn.role === 'agent' || turn.role === 'assistant';
                      return (
                        <div
                          key={idx}
                          className={`rounded-[12px] border px-3 py-2 text-xs ${isAgent
                            ? 'border-[#26b65a]/25 bg-[#15281c] text-white'
                            : 'border-white/[0.05] bg-[#151515] text-white/80'
                            }`}
                        >
                          <span className="mb-0.5 block font-mono text-[10px] uppercase text-white/45">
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
                <p className="mb-1.5 text-[11px] font-medium text-white/55">Raw Payload</p>
                <pre className="max-h-56 overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] bg-[#151515] p-3 font-mono text-[11px] leading-relaxed text-white/65">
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
