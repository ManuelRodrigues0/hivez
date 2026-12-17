import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/firebase/firebase";

export type CivicHandoffStatus = "external_handoff_started";

export interface CivicComplaintRecord {
  id: string;
  issueCommunityId: string;
  title: string;
  categoryId: string;
  categoryName: string;
  description: string;
  location: string;
  authorityName: string;
  officialPortalUrl: string;
  sourceUrl: string;
  referenceNumber?: string | null;
  status: CivicHandoffStatus;
  createdAt?: { toDate?: () => Date } | null;
  updatedAt?: { toDate?: () => Date } | null;
}

export interface CivicComplaintActivity {
  id: string;
  issueCommunityId?: string;
  categoryName: string;
  location: string;
  authorityName: string;
  officialPortalUrl: string;
  sourceUrl: string;
  status: CivicHandoffStatus;
  createdAt?: { toDate?: () => Date } | null;
}

export async function recordExternalHandoff(input: {
  userId: string;
  issueCommunityId: string;
  volunteerGroupId?: string;
  title: string;
  categoryId: string;
  categoryName: string;
  description: string;
  location: string;
  authorityName: string;
  officialPortalUrl: string;
  sourceUrl: string;
  shareActivity: boolean;
}) {
  const privateRef = doc(collection(db, "users", input.userId, "civicComplaints"));
  const batch = writeBatch(db);
  const now = serverTimestamp();
  const status: CivicHandoffStatus = "external_handoff_started";

  batch.set(privateRef, {
    issueCommunityId: input.issueCommunityId,
    ...(input.volunteerGroupId ? { volunteerGroupId: input.volunteerGroupId } : {}),
    title: input.title.trim().slice(0, 160),
    categoryId: input.categoryId,
    categoryName: input.categoryName.trim().slice(0, 80),
    description: input.description.trim().slice(0, 3000),
    location: input.location.trim().slice(0, 240),
    authorityName: input.authorityName,
    officialPortalUrl: input.officialPortalUrl,
    sourceUrl: input.sourceUrl,
    referenceNumber: null,
    status,
    events: [{ type: status, at: new Date().toISOString() }],
    createdAt: now,
    updatedAt: now,
  });

  if (input.shareActivity) {
    // Group-visible activity is intentionally limited to category, location,
    // authority and honest handoff status. It omits the author's identity,
    // complaint text, contact details, media, and acknowledgement reference.
    const activityRef = input.volunteerGroupId
      ? doc(collection(db, "volunteerGroups", input.volunteerGroupId, "civicComplaintActivity"))
      : doc(collection(db, "issueCommunities", input.issueCommunityId, "civicComplaintActivity"));
    batch.set(activityRef, {
      issueCommunityId: input.issueCommunityId,
      categoryName: input.categoryName.trim().slice(0, 80),
      location: input.location.trim().slice(0, 240),
      authorityName: input.authorityName,
      officialPortalUrl: input.officialPortalUrl,
      sourceUrl: input.sourceUrl,
      status,
      createdAt: now,
    });
  }

  await batch.commit();
  return privateRef.id;
}

export async function recordCivicAcknowledgement(userId: string, complaintId: string, referenceNumber: string) {
  const reference = referenceNumber.trim().slice(0, 100);
  if (!reference) throw new Error("Enter the reference shown by the official authority.");
  await updateDoc(doc(db, "users", userId, "civicComplaints", complaintId), {
    referenceNumber: reference,
    referenceRecordedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function listenToUserCivicComplaints(
  userId: string,
  onNext: (records: CivicComplaintRecord[]) => void,
  onError?: (error: Error) => void,
) {
  const recordsQuery = query(
    collection(db, "users", userId, "civicComplaints"),
    orderBy("createdAt", "desc"),
    limit(30),
  );
  return onSnapshot(recordsQuery, snapshot => {
    onNext(snapshot.docs.map(item => ({ id: item.id, ...item.data() }) as CivicComplaintRecord));
  }, onError);
}

export function listenToCivicComplaintActivity(
  scope: { kind: "issue"; id: string } | { kind: "group"; id: string },
  onNext: (records: CivicComplaintActivity[]) => void,
  onError?: (error: Error) => void,
) {
  const activityQuery = query(
    scope.kind === "issue"
      ? collection(db, "issueCommunities", scope.id, "civicComplaintActivity")
      : collection(db, "volunteerGroups", scope.id, "civicComplaintActivity"),
    orderBy("createdAt", "desc"),
    limit(12),
  );
  return onSnapshot(activityQuery, snapshot => {
    onNext(snapshot.docs.map(item => ({ id: item.id, ...item.data() }) as CivicComplaintActivity));
  }, onError);
}
