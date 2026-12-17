/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { listenToCivicComplaintActivity, type CivicComplaintActivity } from "@/services/civicComplaints";
import "./civic-complaint.css";

function dateLabel(value?: { toDate?: () => Date } | null) {
  return value?.toDate?.().toLocaleDateString([], { day: "numeric", month: "short" }) || "Recently";
}

export default function CivicComplaintActivityPanel({
  issueCommunityId,
  volunteerGroupId,
  enabled,
}: {
  issueCommunityId?: string;
  volunteerGroupId?: string;
  enabled: boolean;
}) {
  const [items, setItems] = useState<CivicComplaintActivity[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled || (!issueCommunityId && !volunteerGroupId)) { setItems([]); return; }
    setError(false);
    const scope = volunteerGroupId
      ? { kind: "group" as const, id: volunteerGroupId }
      : { kind: "issue" as const, id: issueCommunityId! };
    return listenToCivicComplaintActivity(scope, setItems, err => {
      console.error("Civic complaint activity listener failed:", err);
      setError(true);
    });
  }, [enabled, issueCommunityId, volunteerGroupId]);

  if (!enabled) return null;
  return (
    <section className="hv-civic-activity" aria-labelledby="hv-civic-activity-title">
      <div className="hv-civic-activity-head">
        <span className="hv-civic-icon"><ShieldCheck size={16} /></span>
        <div><h2 id="hv-civic-activity-title">Official complaint activity</h2><p>Only members who opt in share a category, area, and handoff status. No names or complaint text appear here.</p></div>
        <span className="hv-civic-activity-count">{items.length}</span>
      </div>
      {error ? <p className="hv-civic-activity-empty">Shared activity is temporarily unavailable.</p> : items.length ? (
        <ul>
          {items.map(item => (
            <li key={item.id}>
              <div><strong>{item.categoryName}</strong><span>{item.location} · {dateLabel(item.createdAt)}</span><small>External handoff started · submission not confirmed</small></div>
              <a href={item.officialPortalUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.authorityName} complaint portal`}><ExternalLink size={14} /></a>
            </li>
          ))}
        </ul>
      ) : <p className="hv-civic-activity-empty">No group-visible complaint handoffs yet.</p>}
    </section>
  );
}
