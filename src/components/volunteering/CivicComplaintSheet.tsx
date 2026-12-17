import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clipboard, ExternalLink, FileText, MapPin, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import type { IssueCommunity, VolunteerGroup } from "@/types/volunteering";
import {
  categoryTitle,
  civicCategoryId,
  resolveCivicAuthority,
  type CivicJurisdictionChoice,
} from "@/config/civicAuthorities";
import { copyTextToClipboard } from "@/services/clipboard";
import ContextualHelpButton from "@/components/help/ContextualHelpButton";
import "./civic-complaint.css";

interface Props {
  open: boolean;
  onClose: () => void;
  group: VolunteerGroup;
  issues: IssueCommunity[];
}

function issueLocation(issue: IssueCommunity, group: VolunteerGroup) {
  const snapshot = issue.locationSnapshot;
  return issue.location?.trim()
    || [snapshot?.area, snapshot?.city, snapshot?.state, snapshot?.country].filter(Boolean).join(", ")
    || snapshot?.address?.trim()
    || group.location?.trim()
    || "";
}

function reportedDate(issue: IssueCommunity) {
  const date = issue.createdAt?.toDate?.();
  return date instanceof Date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : "Not provided";
}

export default function CivicComplaintSheet({ open, onClose, group, issues }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [issueId, setIssueId] = useState(issues[0]?.id || "");
  const [locationEdits, setLocationEdits] = useState<Record<string, string>>({});
  const [detailsEdits, setDetailsEdits] = useState<Record<string, string>>({});
  const [jurisdictionChoice, setJurisdictionChoice] = useState<CivicJurisdictionChoice>("auto");
  const [consent, setConsent] = useState(false);

  const issue = issues.find((item) => item.id === issueId) || issues[0] || null;
  const categoryId = issue ? civicCategoryId(issue) : "other";
  const locationText = issue ? (locationEdits[issue.id] ?? issueLocation(issue, group)) : "";
  const details = issue ? (detailsEdits[issue.id] ?? issue.description ?? "") : "";
  const route = useMemo(
    () => issue ? resolveCivicAuthority({ issue, locationText, jurisdictionChoice }) : null,
    [issue, locationText, jurisdictionChoice],
  );
  const draft = issue
    ? [
        `Subject: ${issue.title || categoryTitle(categoryId)}`,
        `Category: ${categoryTitle(categoryId)}`,
        `Location: ${locationText || "Please add the issue location"}`,
        `Date reported: ${reportedDate(issue)}`,
        "",
        "Issue details:",
        details.trim() || "Please add a description before submitting.",
        "",
        `Hivez issue reference: ${issue.issueId || issue.id}`,
        ...(issue.postId ? [`Related Hivez report: ${window.location.origin}/post/${encodeURIComponent(issue.postId)}`] : []),
      ].join("\n")
    : "";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (open && !dialog.open) {
      dialog.showModal();
      document.body.style.overflow = "hidden";
      setStep(0);
      setConsent(false);
      requestAnimationFrame(() => dialog.querySelector<HTMLElement>("[data-civic-close]")?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose();
  };

  async function copyDraft() {
    if (!draft) return;
    try {
      await copyTextToClipboard(draft);
      toast.success("Complaint draft copied");
    } catch {
      toast.error("Could not copy the complaint draft");
    }
  }

  function chooseIssue(nextId: string) {
    setIssueId(nextId);
    setConsent(false);
  }

  return (
    <dialog
      ref={dialogRef}
      className="hv-civic-dialog hv-motion-dialog hv-motion-sheet"
      aria-label="Prepare an official complaint"
      data-step={step}
      onClose={onClose}
      onClick={(event) => { if (event.target === dialogRef.current) close(); }}
    >
      <header className="hv-civic-heading">
        <div className="hv-civic-heading-copy">
          <span className="hv-civic-icon" aria-hidden="true"><FileText size={18} /></span>
          <div>
            <p className="hv-civic-eyebrow">GROUP ACTION · OFFICIAL CHANNEL</p>
            <h2>Prepare a complaint</h2>
          </div>
        </div>
        <div className="hv-civic-heading-actions">
          <ContextualHelpButton area="civic" />
          <button data-civic-close type="button" className="hv-civic-close hv-motion-press" onClick={close} aria-label="Close complaint preparation">
            <X size={19} />
          </button>
        </div>
      </header>

      <ol className="hv-civic-progress" aria-label={`Step ${step + 1} of 3`}>
        {["Issue & place", "Authority", "Review"].map((label, index) => (
          <li key={label} className={index === step ? "is-current" : index < step ? "is-complete" : ""}>
            <span>{index < step ? <Check size={13} /> : index + 1}</span>{label}
          </li>
        ))}
      </ol>

      <div className="hv-civic-content">
        {step === 0 && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-one">
            <div>
              <p className="hv-civic-step-count">STEP 01</p>
              <h3 id="hv-civic-step-one">Confirm the issue and location</h3>
              <p className="hv-civic-muted">The draft uses the linked issue only. Private group messages and member details are never included.</p>
            </div>
            {!issues.length ? (
              <div className="hv-civic-empty" role="status">
                <strong>No linked issue yet</strong>
                <p>Link an issue community in this group before preparing a complaint.</p>
              </div>
            ) : (
              <>
                <label className="hv-civic-field">
                  <span>Linked issue</span>
                  <select value={issue?.id || ""} onChange={(event) => chooseIssue(event.target.value)}>
                    {issues.map((item) => (
                      <option key={item.id} value={item.id}>{item.title} · {categoryTitle(civicCategoryId(item))}</option>
                    ))}
                  </select>
                </label>
                <label className="hv-civic-field">
                  <span><MapPin size={14} aria-hidden="true" /> Locality, city, and state</span>
                  <input
                    value={locationText}
                    onChange={(event) => { setLocationEdits((current) => ({ ...current, [issue!.id]: event.target.value })); setConsent(false); }}
                    placeholder="Add the affected street, area, city, and state"
                    autoComplete="street-address"
                  />
                </label>
                <label className="hv-civic-field">
                  <span>Jurisdiction match</span>
                  <select value={jurisdictionChoice} onChange={(event) => { setJurisdictionChoice(event.target.value as CivicJurisdictionChoice); setConsent(false); }}>
                    <option value="auto">Match from issue location</option>
                    <option value="bihar">Bihar, India</option>
                    <option value="maharashtra">Maharashtra, India</option>
                    <option value="india">India · sanitation channel only</option>
                  </select>
                  <small>Only select a state if this issue is actually within it. The official portal will ask you to confirm the local ULB and ward.</small>
                </label>
                {issue && (
                  <div className="hv-civic-issue-summary">
                    <span className="hv-civic-category">{categoryTitle(categoryId)}</span>
                    <p>{issue.description || "No report description was provided."}</p>
                    {issue.mediaUrl && <small>Supporting photo/video exists on the Hivez report. It will not be sent automatically; attach it on the official service if accepted.</small>}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {step === 1 && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-two">
            <div>
              <p className="hv-civic-step-count">STEP 02</p>
              <h3 id="hv-civic-step-two">Check the official destination</h3>
              <p className="hv-civic-muted">The selection is based on the issue category and the jurisdiction you confirmed.</p>
            </div>
            {route ? (
              <article className="hv-civic-authority">
                <div className="hv-civic-authority-top">
                  <span className="hv-civic-verified"><ShieldCheck size={16} /> Verified public channel</span>
                  <span className="hv-civic-verified-date">Checked {new Date(`${route.verifiedAt}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</span>
                </div>
                <h4>{route.authority}</h4>
                <dl>
                  <div><dt>Jurisdiction</dt><dd>{route.jurisdiction}{locationText ? ` · ${locationText}` : ""}</dd></div>
                  <div><dt>Department</dt><dd>{route.department}</dd></div>
                  <div><dt>Portal category</dt><dd>{route.categoryLabel(issue!)}</dd></div>
                </dl>
                <p className="hv-civic-authority-note">{route.serviceNote}</p>
                <p className="hv-civic-authority-note">{route.channelNote}</p>
                {route.helpline && <p className="hv-civic-helpline">Helpline <a href={`tel:+91${route.helpline.number}`}>{route.helpline.number}</a> · {route.helpline.hours}</p>}
                <a className="hv-civic-source" href={route.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Source: {route.sourceLabel} <ExternalLink size={14} aria-hidden="true" />
                </a>
                <p className="hv-civic-no-api">No government API or direct submission is enabled in Hivez.</p>
              </article>
            ) : (
              <div className="hv-civic-unverified" role="status">
                <strong>No verified route for this location and issue type</strong>
                <p>Hivez will not guess a municipality, department, email, or portal. You can still copy the complaint draft, then use a local authority source you trust.</p>
              </div>
            )}
          </section>
        )}

        {step === 2 && issue && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-three">
            <div>
              <p className="hv-civic-step-count">STEP 03</p>
              <h3 id="hv-civic-step-three">Review the complaint text</h3>
              <p className="hv-civic-muted">Edit the issue description if needed. Hivez excludes member names, private messages, and unrelated community content.</p>
            </div>
            <label className="hv-civic-field">
              <span>Issue description</span>
              <textarea value={details} onChange={(event) => { setDetailsEdits((current) => ({ ...current, [issue.id]: event.target.value })); setConsent(false); }} rows={4} maxLength={4000} />
            </label>
            <div className="hv-civic-draft-block">
              <div className="hv-civic-draft-head"><strong>Complaint draft</strong><button className="hv-motion-press" type="button" onClick={() => void copyDraft()}><Clipboard size={14} /> Copy text</button></div>
              <pre>{draft}</pre>
            </div>
            <p className="hv-civic-not-submitted"><ShieldCheck size={16} /> Prepared in Hivez — not submitted. The official service will receive information only if you choose to submit it there.</p>
            {route && (
              <label className="hv-civic-consent">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                <span>I reviewed this draft and understand the official authority, not Hivez, handles any information I submit.</span>
              </label>
            )}
          </section>
        )}
      </div>

      <footer className="hv-civic-footer">
        {step > 0 ? <button type="button" className="hv-civic-back hv-motion-press" onClick={() => { setStep((value) => Math.max(0, value - 1)); setConsent(false); }}><ArrowLeft size={16} /> Back</button> : <span className="hv-civic-group-label">{group.name}</span>}
        {step < 2 ? (
          <button
            type="button"
            className="hv-civic-next hv-motion-press"
            disabled={step === 0 && (!issue || !locationText.trim())}
            onClick={() => { setStep((value) => Math.min(2, value + 1)); setConsent(false); }}
          >
            {step === 0 ? "Check authority" : "Review complaint"} <ArrowRight size={16} />
          </button>
        ) : route ? (
          <a className={`hv-civic-next hv-motion-press ${!consent ? "is-disabled" : ""}`} href={consent ? route.portalUrl : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!consent} onClick={(event) => { if (!consent) event.preventDefault(); }}>
            Continue to official service <ExternalLink size={15} />
          </a>
        ) : (
          <button type="button" className="hv-civic-next hv-motion-press" onClick={() => void copyDraft()}><Clipboard size={15} /> Copy draft</button>
        )}
      </footer>
    </dialog>
  );
}
