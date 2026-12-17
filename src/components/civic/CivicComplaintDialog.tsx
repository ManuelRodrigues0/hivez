/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clipboard, ExternalLink, MapPin, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import type { IssueCommunity } from "@/types/volunteering";
import { REPORT_CATEGORIES, getReportCategory } from "@/config/reportCategories";
import { canonicalCivicCategoryId, civicRoutingMessage, composeCivicLocation, resolveCivicAuthority } from "@/config/civicAuthorities";
import { normalizeLocation } from "@/services/location";
import {
  listenToUserCivicComplaints,
  recordCivicAcknowledgement,
  recordExternalHandoff,
  type CivicComplaintRecord,
} from "@/services/civicComplaints";
import { copyTextToClipboard } from "@/services/clipboard";
import ContextualHelp from "@/components/common/ContextualHelp";
import "./civic-complaint.css";

const STEPS = ["Issue", "Authority", "Details", "Review"];

function dateLabel(value: unknown) {
  if (value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    return value.toDate().toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  }
  return "Date not available";
}

function removeContactDetails(value: string) {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email removed]")
    .replace(/\+?\d[\d\s().-]{8,}\d/g, match =>
      match.replace(/\D/g, "").length >= 10 ? "[phone number removed]" : match,
    );
}

export default function CivicComplaintDialog({
  issue,
  userId,
  groupName,
  volunteerGroupId,
  open,
  onClose,
}: {
  issue: IssueCommunity;
  userId: string;
  groupName?: string;
  volunteerGroupId?: string;
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState(removeContactDetails(issue.title));
  const [description, setDescription] = useState(removeContactDetails(issue.description || ""));
  const [categoryId, setCategoryId] = useState(canonicalCivicCategoryId(issue.category || "other"));
  const snapshot = normalizeLocation(issue.locationSnapshot);
  const snapshotArea = snapshot?.area || "";
  const snapshotAddress = snapshot?.address || "";
  const issueLocation = issue.location || "";
  const snapshotCity = snapshot?.city || (/\bmumbai\b/i.test(issueLocation) ? "Mumbai" : "");
  const snapshotState = snapshot?.state || (snapshotCity.trim().toLowerCase() === "mumbai" ? "Maharashtra" : "");
  const snapshotCountry = snapshot?.country || (snapshotCity.trim().toLowerCase() === "mumbai" ? "India" : "");
  const [locationText, setLocationText] = useState(issueLocation || snapshotArea || snapshotAddress);
  const [city, setCity] = useState(snapshotCity);
  const [state, setState] = useState(snapshotState);
  const [country, setCountry] = useState(snapshotCountry);
  const [includeIssueReference, setIncludeIssueReference] = useState(false);
  const [includeContactDetails, setIncludeContactDetails] = useState(false);
  const [shareActivity, setShareActivity] = useState(false);
  const [consent, setConsent] = useState(false);
  const [handoffStarted, setHandoffStarted] = useState(false);
  const [recordId, setRecordId] = useState("");
  const [records, setRecords] = useState<CivicComplaintRecord[]>([]);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [savingReference, setSavingReference] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [duplicateOverride, setDuplicateOverride] = useState(false);
  const [clockAtOpen, setClockAtOpen] = useState(0);

  const routingLocation = { city, state, country };
  const route = resolveCivicAuthority(categoryId, routingLocation);
  const category = getReportCategory(categoryId)?.title || categoryId.replaceAll("_", " ");
  const fullLocation = composeCivicLocation(locationText, city, state, country);
  const complaintText = useMemo(() => {
    const lines = [
      `Subject: ${title.trim() || "Local civic issue"}`,
      `Issue category: ${category}`,
      `Location: ${fullLocation || "Please add the issue location"}`,
      `Date reported in Hivez: ${dateLabel(issue.createdAt)}`,
      "",
      "Issue details:",
      description.trim() || "Please describe what happened, when you noticed it, and what needs attention.",
    ];
    if (includeIssueReference) lines.push("", `Hivez issue reference: ${issue.id}`);
    const prepared = lines.join("\n");
    return includeContactDetails ? prepared : removeContactDetails(prepared);
  }, [category, description, fullLocation, includeContactDetails, includeIssueReference, issue.createdAt, issue.id, title]);

  useEffect(() => {
    if (open) setClockAtOpen(Date.now());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setStep(0);
      setTitle(removeContactDetails(issue.title));
      setDescription(removeContactDetails(issue.description || ""));
    setCategoryId(canonicalCivicCategoryId(issue.category || "other"));
    setLocationText(issueLocation || snapshotArea || snapshotAddress);
    setCity(snapshotCity);
    setState(snapshotState);
    setCountry(snapshotCountry);
    setIncludeIssueReference(false);
    setIncludeContactDetails(false);
    setShareActivity(false);
    setConsent(false);
    setHandoffStarted(false);
    setRecordId("");
    setReferenceNumber("");
    setHistoryLoaded(false);
    setDuplicateOverride(false);
  }, [issue.id, issue.title, issue.description, issue.category, issue.location, issueLocation, issue.createdAt, snapshotArea, snapshotAddress, snapshotCity, snapshotState, snapshotCountry, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => closeRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !userId) return;
    setHistoryError(false);
    return listenToUserCivicComplaints(userId, data => { setRecords(data); setHistoryLoaded(true); }, error => {
      console.error("Civic complaint history listener failed:", error);
      setHistoryError(true);
      setHistoryLoaded(true);
    });
  }, [issue.id, open, userId]);

  const latestRecords = records.filter(record => record.issueCommunityId === issue.id);
  const locationKey = fullLocation.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const recentDuplicate = latestRecords.some(record => {
    const recordLocation = record.location.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const timestamp = record.createdAt?.toDate?.().getTime();
    return record.categoryId === categoryId && recordLocation === locationKey && Boolean(timestamp && clockAtOpen > 0 && clockAtOpen - timestamp < 24 * 60 * 60 * 1000);
  });

  function close() {
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose();
  }

  function next() {
    if (step === 0 && (!title.trim() || !locationText.trim() || !city.trim() || !state.trim() || !country.trim())) {
      toast.error("Add the issue title and confirm its complete location first.");
      return;
    }
    if (step === 2 && !description.trim()) {
      toast.error("Add a short description of the issue before continuing.");
      return;
    }
    setStep(current => Math.min(current + 1, STEPS.length - 1));
  }

  function startExternalHandoff() {
    if (!route || !consent || handoffStarted) return;
    if (recentDuplicate && !duplicateOverride) {
      toast.error("Confirm this is a separate issue or a necessary follow-up before continuing.");
      return;
    }
    setHandoffStarted(true);
    void recordExternalHandoff({
      userId,
      issueCommunityId: issue.id,
      volunteerGroupId,
      title,
      categoryId,
      categoryName: category,
      description,
      location: fullLocation,
      authorityName: route.authorityName,
      officialPortalUrl: route.portalUrl,
      sourceUrl: route.sourceUrl,
      shareActivity,
    }).then(setRecordId).catch(error => {
      console.error("Could not save civic handoff history:", error);
      toast.error("The portal link is opening, but Hivez could not save this handoff to your history.");
    });
  }

  async function saveReference() {
    if (!recordId || !referenceNumber.trim() || savingReference) return;
    setSavingReference(true);
    try {
      await recordCivicAcknowledgement(userId, recordId, referenceNumber);
      setReferenceNumber("");
      toast.success("Reference saved to your private history");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save that reference.");
    } finally {
      setSavingReference(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="hv-civic-dialog"
      aria-labelledby="hv-civic-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === dialogRef.current) close(); }}
      onClose={onClose}
    >
      <header className="hv-civic-head">
        <div className="hv-civic-head-title">
          <span className="hv-civic-icon"><ShieldCheck size={18} /></span>
          <div>
            <span className="hv-civic-kicker">CIVIC COMPLAINT</span>
            <h2 id="hv-civic-title">Prepare an official complaint</h2>
          </div>
        </div>
        <div className="hv-civic-head-actions">
          <ContextualHelp topic="civic" />
          <button ref={closeRef} type="button" className="hv-civic-close" aria-label="Close complaint workflow" onClick={close}><X size={18} /></button>
        </div>
      </header>

      <ol className="hv-civic-progress" aria-label="Complaint preparation steps">
        {STEPS.map((label, index) => (
          <li key={label} className={index === step ? "is-current" : index < step ? "is-complete" : ""}>
            <span>{index < step ? <Check size={13} /> : String(index + 1).padStart(2, "0")}</span>
            <small>{label}</small>
          </li>
        ))}
      </ol>

      <div className="hv-civic-content">
        {step === 0 && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-issue">
            <p className="hv-civic-overline">STEP 1 · ISSUE</p>
            <h3 id="hv-civic-step-issue">Check the issue and its location</h3>
            <p className="hv-civic-description">These details come from the Hivez group. Edit them so the authority receives the right context.</p>
            {groupName && <p className="hv-civic-context">From {groupName}</p>}
            <label>Issue title<input value={title} maxLength={160} onChange={event => setTitle(event.target.value)} /></label>
            <label>Issue category<select value={categoryId} onChange={event => setCategoryId(event.target.value)}>
              {REPORT_CATEGORIES.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></label>
            <label>Local area, street, or landmark<textarea rows={2} value={locationText} onChange={event => setLocationText(event.target.value)} placeholder="Add the nearest landmark or street" /></label>
            <div className="hv-civic-location-grid">
              <label>City<input value={city} onChange={event => setCity(event.target.value)} autoComplete="address-level2" /></label>
              <label>State<input value={state} onChange={event => setState(event.target.value)} autoComplete="address-level1" /></label>
              <label className="hv-civic-country">Country<input value={country} onChange={event => setCountry(event.target.value)} autoComplete="country-name" /></label>
            </div>
            <p className="hv-civic-location-note"><MapPin size={14} /> City, state, and country are suggested from saved location details. Confirm or edit them before continuing. GPS coordinates are not included.</p>
          </section>
        )}

        {step === 1 && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-authority">
            <p className="hv-civic-overline">STEP 2 · AUTHORITY</p>
            <h3 id="hv-civic-step-authority">Confirm the official destination</h3>
            {route ? (
              <>
                <div className="hv-civic-authority-card">
                  <span className="hv-civic-verified"><ShieldCheck size={16} /> VERIFIED OFFICIAL CHANNEL</span>
                  <h4>{route.authorityName}</h4>
                  <p>{route.departmentName || "Department selection happens on the BMC portal"}</p>
                  <p className="hv-civic-route-note">{route.departmentNote}</p>
                  <a href={route.sourceUrl} target="_blank" rel="noopener noreferrer">{route.sourceLabel}<ExternalLink size={13} /></a>
                  <a href={route.secondarySourceUrl} target="_blank" rel="noopener noreferrer">{route.secondarySourceLabel}<ExternalLink size={13} /></a>
                  <span className="hv-civic-verified-date">Source checked {route.verificationDate}</span>
                </div>
                <p className="hv-civic-contact">Official complaint portal: <a href={route.portalUrl} target="_blank" rel="noreferrer">{new URL(route.portalUrl).host}<ExternalLink size={13} /></a></p>
                <p className="hv-civic-contact">BMC central complaint helpline: <a href={`tel:${route.helpline}`}>{route.helpline}</a></p>
              </>
            ) : (
              <div className="hv-civic-unverified" role="status">
                <ShieldCheck size={18} />
                <div><strong>No verified route for this category and location</strong><p>{civicRoutingMessage(categoryId, routingLocation)}</p></div>
              </div>
            )}
            <p className="hv-civic-transparency">No government API is connected. Hivez prepares your text and opens the official destination; you submit there yourself.</p>
          </section>
        )}

        {step === 2 && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-details">
            <p className="hv-civic-overline">STEP 3 · DETAILS</p>
            <h3 id="hv-civic-step-details">Prepare the complaint text</h3>
            <p className="hv-civic-description">Add the facts the authority needs. Hivez does not attach photos, private messages, or anyone’s contact details.</p>
            <p className="hv-civic-evidence-note">Email addresses and phone-number patterns from the issue text are removed from this draft. Review names and every remaining detail before continuing.</p>
            <label>What happened?<textarea rows={5} maxLength={3000} value={description} onChange={event => setDescription(event.target.value)} placeholder="Describe what you observed, when you noticed it, and what needs attention." /></label>
            <label className="hv-civic-check"><input type="checkbox" checked={includeIssueReference} onChange={event => setIncludeIssueReference(event.target.checked)} /><span>Include the Hivez issue reference in the text</span></label>
            <label className="hv-civic-check"><input type="checkbox" checked={includeContactDetails} onChange={event => setIncludeContactDetails(event.target.checked)} /><span>Keep phone numbers or email addresses in the draft (off by default)</span></label>
            <p className="hv-civic-evidence-note">When off, phone and email patterns are removed from the prepared text. Do not include another person’s contact details or private messages without their permission.</p>
            <pre className="hv-civic-preview">{complaintText}</pre>
            <button type="button" className="hv-civic-copy" onClick={() => copyTextToClipboard(complaintText).then(() => toast.success("Complaint text copied"), () => toast.error("Could not copy the complaint text"))}><Clipboard size={15} /> Copy details for the official form</button>
            <p className="hv-civic-evidence-note">If you want to attach evidence, choose your own files on the authority’s portal. Hivez will not transfer another member’s media.</p>
          </section>
        )}

        {step === 3 && (
          <section className="hv-civic-step" aria-labelledby="hv-civic-step-review">
            <p className="hv-civic-overline">STEP 4 · REVIEW & CONSENT</p>
            <h3 id="hv-civic-step-review">Review exactly what will leave Hivez</h3>
            <p className="hv-civic-description">Only the text below and the verified portal link are prepared. The portal may ask for additional information; review its own privacy notice before submitting.</p>
            <pre className="hv-civic-preview hv-civic-review-preview">{complaintText}</pre>
            {route && <div className="hv-civic-review-destination"><span>Destination</span><strong>{route.authorityName}</strong><small>{new URL(route.portalUrl).host} · {route.departmentName || "Choose a category on the portal"}</small></div>}
            {recentDuplicate && (
              <div className="hv-civic-duplicate" role="alert">
                <strong>A similar handoff was started in the last 24 hours.</strong>
                <label className="hv-civic-check"><input type="checkbox" checked={duplicateOverride} onChange={event => setDuplicateOverride(event.target.checked)} /><span>This is a separate issue or an important follow-up.</span></label>
              </div>
            )}
            {!historyLoaded && !historyError && <p className="hv-civic-transparency">Checking your recent handoffs for duplicates…</p>}
            {historyError && <p className="hv-civic-transparency">Recent history could not be checked. Please avoid duplicate submissions.</p>}
            <label className="hv-civic-check"><input type="checkbox" checked={shareActivity} onChange={event => setShareActivity(event.target.checked)} /><span>Share only the category, location, authority, and handoff status with this Hivez group. My name and complaint text stay private.</span></label>
            <label className="hv-civic-check hv-civic-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /><span>I reviewed this information and want to open the official destination. I understand this does not submit the complaint.</span></label>
          </section>
        )}

        {handoffStarted && (
          <section className="hv-civic-handoff-status" role="status">
            <Check size={16} />
            <div><strong>External handoff started</strong><p>The official destination was requested in a new tab. Hivez cannot confirm that it loaded or that a complaint was submitted.</p></div>
          </section>
        )}

        {handoffStarted && recordId && (
          <section className="hv-civic-reference">
            <label>Official reference number, if you received one<input value={referenceNumber} maxLength={100} onChange={event => setReferenceNumber(event.target.value)} placeholder="Enter the number shown by the authority" /></label>
            <button type="button" disabled={!referenceNumber.trim() || savingReference} onClick={saveReference}>{savingReference ? "Saving…" : "Save to my private history"}</button>
            <p>This number is user-entered and not independently verified by Hivez.</p>
          </section>
        )}

        <section className="hv-civic-history" aria-label="Your complaint history">
          <div className="hv-civic-history-heading"><strong>Your history for this issue</strong><span>{latestRecords.length}</span></div>
          {historyError ? <p>History is temporarily unavailable.</p> : latestRecords.length ? latestRecords.map(record => (
            <article key={record.id}>
              <span>External handoff started · {dateLabel(record.createdAt)}</span>
              {record.referenceNumber && <small>Reference entered: {record.referenceNumber}</small>}
            </article>
          )) : <p>No complaint handoffs recorded for this issue yet.</p>}
        </section>
      </div>

      <footer className="hv-civic-footer">
        {step > 0 && !handoffStarted && <button type="button" className="hv-civic-back" onClick={() => setStep(current => Math.max(0, current - 1))}><ArrowLeft size={15} /> Back</button>}
        <span className="hv-civic-footer-spacer" />
        {!handoffStarted && step < 3 && <button type="button" className="hv-civic-next" onClick={next}>Continue <ArrowRight size={15} /></button>}
        {!handoffStarted && step === 3 && route && (
          <a className={`hv-civic-next ${consent && clockAtOpen > 0 && (historyLoaded || historyError) && (!recentDuplicate || duplicateOverride) ? "" : "is-disabled"}`} href={route.portalUrl} target="_blank" rel="noopener noreferrer" aria-disabled={!consent || clockAtOpen === 0 || (!historyLoaded && !historyError) || (recentDuplicate && !duplicateOverride)} onClick={event => { if (!consent || clockAtOpen === 0 || (!historyLoaded && !historyError) || (recentDuplicate && !duplicateOverride)) { event.preventDefault(); return; } startExternalHandoff(); }}>
            Open official portal <ExternalLink size={15} />
          </a>
        )}
        {!handoffStarted && step === 3 && !route && <button type="button" className="hv-civic-next" disabled>Verified route unavailable</button>}
        {handoffStarted && <button type="button" className="hv-civic-done" onClick={close}>Done</button>}
      </footer>
    </dialog>
  );
}
