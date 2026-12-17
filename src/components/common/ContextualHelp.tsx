import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CircleHelp, X } from "lucide-react";
import { CONTEXTUAL_HELP, type HelpTopicId } from "@/content/contextualHelp";
import "./contextual-help.css";

export default function ContextualHelp({
  topic,
  className = "",
}: {
  topic: HelpTopicId;
  className?: string;
}) {
  const content = CONTEXTUAL_HELP[topic];
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => dialog.querySelector<HTMLButtonElement>("[data-help-close]")?.focus());
    }
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, [open]);

  function dismiss() {
    if (closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      dialogRef.current?.close();
      setOpen(false);
      setClosing(false);
      requestAnimationFrame(() => triggerRef.current?.focus());
      closeTimer.current = null;
    }, 150);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`hv-context-help-trigger ${className}`}
        aria-label={`Help: ${content.title}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <CircleHelp size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {typeof document !== "undefined" && createPortal(
        <dialog
          ref={dialogRef}
          className={`hv-context-help${closing ? " is-closing" : ""}`}
          aria-labelledby={`help-title-${topic}`}
          onCancel={(event) => { event.preventDefault(); dismiss(); }}
          onClick={(event) => { if (event.target === dialogRef.current) dismiss(); }}
          onClose={() => setOpen(false)}
        >
          <header className="hv-context-help-head">
            <span className="hv-context-help-mark" aria-hidden="true"><CircleHelp size={19} /></span>
            <div className="hv-context-help-heading">
              <span className="hv-context-help-kicker">HIVEZ GUIDE</span>
              <h2 id={`help-title-${topic}`}>{content.title}</h2>
            </div>
            <button type="button" data-help-close aria-label="Close help" onClick={dismiss}>
              <X size={18} />
            </button>
          </header>
          <div className="hv-context-help-body">
            <p className="hv-context-help-summary">{content.summary}</p>
            <ol className="hv-context-help-steps">
              {content.steps.map((step, index) => (
                <li key={step} style={{ "--help-step": index } as CSSProperties}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
            {content.note && <p className="hv-context-help-note">{content.note}</p>}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
