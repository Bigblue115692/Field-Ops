import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "./Button.jsx";
import Icon from "./Icon.jsx";

export default function Modal({ title, onClose, children, footer, size = "md", busy = false }) {
  const titleId = useId();
  const panelRef = useRef(null);
  // Refs keep the effect from re-running (and stealing focus) when the
  // parent re-renders with a new onClose function.
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  closeRef.current = onClose;
  busyRef.current = busy;
  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const panel = panelRef.current;
    const first = panel?.querySelector("input, select, textarea, button:not([data-close])");
    (first || panel)?.focus();

    const onKey = (event) => {
      if (event.key === "Escape" && !busyRef.current) closeRef.current();
      if (event.key === "Tab" && panel) {
        const focusable = panel.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        } else if (!event.shiftKey && document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`glass-card flex max-h-[92vh] w-full ${widths[size]} flex-col rounded-b-none border-blue-500/30 bg-navy-900 sm:rounded-2xl`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-white">
            {title}
          </h2>
          <IconButton label="Close" onClick={onClose} disabled={busy} data-close>
            <Icon name="close" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
