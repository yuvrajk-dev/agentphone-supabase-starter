import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Viewport-clamped SVG info icon with plain-English tooltip rendered via portal
 * so backdrop-blur cards and narrow mobile screens never clip it.
 */
export default function InfoTip({ text, items, align = 'center' }) {
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);

  const open = Boolean(pos);

  function computePosition() {
    const el = btnRef.current;
    if (!el || typeof window === 'undefined') return null;

    const rect = el.getBoundingClientRect();
    const maxWidth = items?.length ? 288 : 240;
    const width = Math.min(maxWidth, window.innerWidth - 24);

    let rawLeft = rect.left + rect.width / 2 - width / 2;
    if (align === 'left') rawLeft = rect.left;
    else if (align === 'right') rawLeft = rect.right - width;

    const left = Math.max(12, Math.min(rawLeft, window.innerWidth - width - 12));
    const showBelow = rect.top < 140;

    return {
      left,
      width,
      top: showBelow ? rect.bottom + 8 : undefined,
      bottom: showBelow ? undefined : window.innerHeight - rect.top + 8,
    };
  }

  function openTip() {
    const next = computePosition();
    if (next) setPos(next);
  }

  function closeTip() {
    setPos(null);
  }

  useEffect(() => {
    if (!open) return undefined;

    function handleOutside(e) {
      if (btnRef.current && btnRef.current.contains(e.target)) return;
      setPos(null);
    }
    function handleScrollOrResize() {
      setPos(null);
    }

    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  const ariaLabel =
    text ||
    (Array.isArray(items)
      ? items.map((item) => (typeof item === 'string' ? item : `${item.label}: ${item.desc}`)).join('; ')
      : 'More information');

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') openTip();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') closeTip();
      }}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) closeTip();
          else openTip();
        }}
        onFocus={(e) => {
          if (e.target.matches(':focus-visible')) openTip();
        }}
        onBlur={closeTip}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-white/40 transition-colors duration-150 hover:text-[#4ade80] focus:outline-none focus-visible:text-[#4ade80]"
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

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{
              position: 'fixed',
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
            }}
            className="pointer-events-none z-[100] rounded-[10px] border border-white/[0.1] bg-[#141414]/95 px-3 py-2.5 text-left font-sans text-[11.5px] font-normal leading-relaxed text-white/85 shadow-[0_10px_30px_rgba(0,0,0,0.65)] backdrop-blur-md"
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
          </span>,
          document.body
        )}
    </span>
  );
}
