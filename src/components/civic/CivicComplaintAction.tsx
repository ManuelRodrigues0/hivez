import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { IssueCommunity } from "@/types/volunteering";
import CivicComplaintDialog from "./CivicComplaintDialog";
import "./civic-complaint.css";

export default function CivicComplaintAction({
  issue,
  userId,
  groupName,
  volunteerGroupId,
  isMember,
}: {
  issue: IssueCommunity;
  userId?: string;
  groupName?: string;
  volunteerGroupId?: string;
  isMember: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!userId) return null;
  return (
    <>
      <button
        type="button"
        className="hv-civic-launch"
        disabled={!isMember}
        title={isMember ? "Prepare an official complaint for this issue" : "Join this group to prepare a complaint"}
        onClick={() => setOpen(true)}
      >
        <ShieldCheck size={15} />
        {isMember ? "Raise official complaint" : "Join to raise complaint"}
      </button>
      <CivicComplaintDialog
        issue={issue}
        userId={userId}
        groupName={groupName}
        volunteerGroupId={volunteerGroupId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
