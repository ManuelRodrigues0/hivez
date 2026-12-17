import { useEffect, useId, useRef, useState } from "react";
import { HelpCircle, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { getContextualHelp } from "@/config/contextualHelp";
import "./contextual-help.css";

export default function ContextualHelpButton({ area }: { area?: string }) {
  const { pathname } = useLocation();
  const content = getContextualHelp(pathname, area);
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (open && !dialog.open) {
      dialog.showModal();
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => dialog.querySelector<HTMLElement>("[data-help-close]")?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    setOpen(false);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="hv-help-trigger hv-motion-press"
        aria-label={`Help: ${content.title}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <HelpCircle size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        className="hv-help-dialog hv-motion-dialog hv-motion-sheet"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onClose={() => {
          setOpen(false);
          triggerRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
      >
        <header className="hv-help-heading">
          <div>
            <p className="hv-help-eyebrow">HIVEZ GUIDE</p>
            <h2 id={titleId}>{content.title}</h2>
          </div>
          <button data-help-close type="button" className="hv-help-close hv-motion-press" onClick={close} aria-label="Close help">
            <X size={19} />
          </button>
        </header>
        <section className="hv-help-body" id={bodyId}>
          <p>{content.summary}</p>
          <p>{content.actions}</p>
          <ol className="hv-help-steps" aria-label="How to use this section">
            {content.steps.map((step, index) => (
              <li key={step}>
                <span aria-hidden="true">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="hv-help-note">{content.note}</p>
        </section>
      </dialog>
    </>
  );
}
