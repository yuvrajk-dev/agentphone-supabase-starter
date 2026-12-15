import { useState } from 'react';

/**
 * Minimal, centered SVG info icon with plain-English tooltip for technical terms.
 */
export default function InfoTip({ text, items, align = 'center' }) {
  const [open, setOpen] = useState(false);

  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  const ariaLabel =
    text ||
    (Array.isArray(items)
      ? items.map((item) => (typeof item === 'string' ? item : `${item.label}: ${item.desc}`)).join('; ')
      : 'More information');

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-white/35 transition-colors duration-150 hover:text-[#4ade80] focus:outline-none focus-visible:text-[#4ade80]"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      </button>

      {open && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute bottom-full z-50 mb-2 ${items?.length ? 'w-72' : 'w-60'} rounded-[10px] border border-white/[0.1] bg-[#141414]/95 px-3 py-2.5 text-left font-sans text-[11.5px] font-normal leading-relaxed text-white/85 shadow-[0_10px_30px_rgba(0,0,0,0.65)] backdrop-blur-md ${alignClass}`}
        >
          {text && <span className="block">{text}</span>}
          {items?.length > 0 && (
            <span className={`block space-y-1.5 ${text ? 'mt-1.5' : ''}`}>
              {items.map((item, idx) => {
                const label = typeof item === 'string' ? null : item.label;
                const desc = typeof item === 'string' ? item : item.desc;
                return (
                  <span key={label || idx} className="flex items-start gap-2">
                    <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#4ade80]" />
                    <span>
                      {label && <strong className="font-semibold text-white">{label}: </strong>}
                      <span className="text-white/75">{desc}</span>
                    </span>
                  </span>
                );
              })}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

