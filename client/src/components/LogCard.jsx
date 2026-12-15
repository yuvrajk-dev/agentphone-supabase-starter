import { useState } from 'react';

const STATUS_STYLES = {
  completed: 'bg-[#26b65a]/15 text-[#88d6a3] ring-[#26b65a]/30',
  received: 'bg-[#26b65a]/15 text-[#88d6a3] ring-[#26b65a]/30',
  sent: 'bg-[#26b65a]/15 text-[#88d6a3] ring-[#26b65a]/30',
  in_progress: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  queued: 'bg-white/[0.06] text-[#ccc] ring-white/15',
  failed: 'bg-[#ef4444]/15 text-red-300 ring-[#ef4444]/30',
};

function formatTime(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function LogCard({ log }) {
  const [expanded, setExpanded] = useState(false);
  const statusClass = STATUS_STYLES[log.status] || STATUS_STYLES.queued;
  const transcript = Array.isArray(log.transcript) ? log.transcript : [];

  return (
    <article className="rounded-xl border border-white/[0.06] bg-[#0a0a0a] p-4 transition hover:border-white/[0.12] hover:bg-[#0f0f0f]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-white/10 bg-[#111] px-2 py-0.5 font-mono text-[11px] uppercase text-[#ccc]">
            {log.channel || 'voice'}
          </span>

          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${statusClass}`}
          >
            {log.status}
          </span>

          {log.hmac_verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#26b65a]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#88d6a3] ring-1 ring-inset ring-[#26b65a]/30">
              HMAC Verified ✓
            </span>
          )}

          {log.followup_sms_sent && (
            <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-[#ccc] ring-1 ring-inset ring-white/15">
              Follow-Up SMS ✓
            </span>
          )}
        </div>

        <span className="font-mono text-[11px] text-[#666]">{formatTime(log.created_at)}</span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-mono font-medium text-white">
          {log.to_number || 'Unknown number'}
        </span>
        <span className="font-mono text-[11px] text-[#666]">{log.event_type}</span>
        {log.call_id && (
          <span className="font-mono text-[11px] text-[#555]">{log.call_id}</span>
        )}
      </div>

      {log.summary && (
        <p className="mt-2 text-xs leading-relaxed text-[#b5b5b5]">{log.summary}</p>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-white/[0.05] pt-2.5">
        <span className="text-[11px] text-[#666]">
          {transcript.length > 0
            ? `${transcript.length} transcript turn${transcript.length === 1 ? '' : 's'}`
            : 'No transcript yet'}
        </span>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="font-mono text-[11px] text-[#88d6a3] transition hover:text-[#26b65a]"
        >
          {expanded ? 'Hide Transcript & JSON ▲' : 'Transcript & Raw JSON ▼'}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-white/[0.06] pt-3">
          {transcript.length > 0 && (
            <div className="space-y-2">
              {transcript.map((turn, idx) => {
                const isAgent = turn.role === 'agent' || turn.role === 'assistant';
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      isAgent
                        ? 'border-[#26b65a]/20 bg-[#26b65a]/[0.06] text-[#e8e8e8]'
                        : 'border-white/[0.06] bg-[#111] text-[#ccc]'
                    }`}
                  >
                    <span className="mb-0.5 block font-mono text-[10px] uppercase tracking-wider text-[#888]">
                      {turn.role || 'speaker'}
                    </span>
                    {turn.content || turn.text || ''}
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#666]">
              Raw Webhook / API Payload
            </p>
            <pre className="max-h-56 overflow-auto rounded-lg border border-white/[0.06] bg-[#050505] p-3 font-mono text-[11px] leading-relaxed text-[#9ca3af]">
              {JSON.stringify(log.raw_payload || {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </article>
  );
}
