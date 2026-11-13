import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { auth, db } from "@/firebase/firebase";
import {
  canCommentOnPost,
  canMessageUser,
  canUserAccessPost,
  normalizePrivacy,
} from "./privacy";
import { isBlockedBetween } from "./blocks";
import { createMissingRecord, restoredData } from "./backupStore";
import {
  DEVICE_KEYS,
  jsonValue,
  parseBackup,
  sealBackup,
  validDeviceKey,
  type BackupContent,
  type BackupRecord,
  type HivezBackup,
  type JsonRecord,
  type RestoreSelection,
} from "./backupFormat";

type Progress = (message: string) => void;
const permissionDenied = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  String(error.code).includes("permission-denied");
async function pages(
  path: string[],
  filters: QueryConstraint[] = [],
): Promise<QueryDocumentSnapshot[]> {
  const result: QueryDocumentSnapshot[] = [];
  let cursor: QueryDocumentSnapshot | undefined;
  do {
    const batch = await getDocs(
      query(
        collection(db, ...(path as [string, ...string[]])),
        ...filters,
        orderBy(documentId()),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(200),
      ),
    );
    result.push(...batch.docs);
    if (batch.docs.length < 200) break;
    cursor = batch.docs.at(-1);
  } while (cursor);
  return result;
}
const record = (snapshot: QueryDocumentSnapshot): BackupRecord => ({
  id: snapshot.id,
  data: jsonValue(snapshot.data()) as JsonRecord,
});
async function mapBounded<T>(items: T[], visit: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, items.length) }, async () => {
      while (next < items.length) await visit(items[next++]);
    }),
  );
}

export async function exportAccountBackup(
  uid: string,
  onProgress: Progress = () => {},
): Promise<HivezBackup> {
  onProgress("Reading your profile and account records…");
  const [
    profile,
    saved,
    rehives,
    followerRecords,
    followingRecords,
    conversations,
  ] = await Promise.all([
    getDoc(doc(db, "users", uid)),
    pages(["savedPosts"], [where("userId", "==", uid)]),
    pages(["reHives"], [where("userId", "==", uid)]),
    pages(["follows"], [where("followingId", "==", uid)]),
    pages(["follows"], [where("followerId", "==", uid)]),
    pages(["chats"], [where("participants", "array-contains", uid)]),
  ]);
  const content: BackupContent = {
    profile: profile.exists()
      ? (jsonValue(profile.data()) as JsonRecord)
      : null,
    posts: [],
    comments: [],
    savedPosts: saved.map(record),
    reHives: rehives.map(record),
    conversations: [],
    follows: {
      followers: followerRecords.map(record),
      following: followingRecords.map(record),
    },
    device: {},
  };
  const notes = [
    "Media files are referenced by their original URLs, not embedded. Keep the original files separately.",
    "Followers, received messages, reactions and verification information are archived for reference; they are not replayed as other people's actions.",
    "Comments on posts you can no longer access cannot be exported. Shared community projects and sign-in credentials are not part of this backup.",
  ];
  onProgress("Collecting posts and your comments from their original threads…");
  const posts = await pages(["posts"]);
  const access = new Map<string, Promise<boolean>>();
  let completed = 0;
  await mapBounded(posts, async (post) => {
    const data = post.data();
    if (data.uid === uid) content.posts.push(record(post));
    const key = `${data.uid}:${data.visibility || "public"}:${Boolean(data.deleted)}`;
    if (!access.has(key)) access.set(key, canUserAccessPost(uid, data));
    if (await access.get(key)) {
      try {
        content.comments.push(
          ...(
            await pages(
              ["posts", post.id, "comments"],
              [where("uid", "==", uid)],
            )
          ).map((comment) => ({ ...record(comment), postId: post.id })),
        );
      } catch (error) {
        if (!permissionDenied(error)) throw error;
      }
    }
    onProgress(`Checked ${++completed} of ${posts.length} post threads…`);
  });
  onProgress("Collecting your conversation archive…");
  await mapBounded(conversations, async (chat) => {
    content.conversations.push({
      ...record(chat),
      messages: (await pages(["chats", chat.id, "messages"])).map(record),
    });
  });
  for (const key of [
    ...DEVICE_KEYS,
    `hivez-local-chats:${uid}`,
    `hivez-local-messages:${uid}`,
  ]) {
    const value = localStorage.getItem(key);
    if (value !== null) content.device[key] = value;
  }
  for (const list of [
    content.posts,
    content.comments,
    content.conversations,
    content.savedPosts,
    content.reHives,
  ])
    list.sort((a, b) => a.id.localeCompare(b.id));
  onProgress("Checking and preparing your backup…");
  const backup = await sealBackup(content, uid, notes);
  await parseBackup(JSON.stringify(backup), uid);
  return backup;
}

export interface RestoreResult {
  restored: number;
  kept: number;
  issues: string[];
  sections: string[];
}
function pick(data: DocumentData, keys: string[]) {
  return Object.fromEntries(
    keys
      .filter((key) => data[key] !== undefined)
      .map((key) => [key, data[key]]),
  );
}
function url(value: unknown) {
  return typeof value === "string" &&
    (/^https:\/\//.test(value) || /^\/(?!\/)/.test(value))
    ? value
    : "";
}
function profileFields(data: DocumentData) {
  const fields = pick(data, [
    "displayName",
    "bio",
    "photoURL",
    "bannerURL",
    "website",
    "location",
    "phone",
  ]);
  for (const key of Object.keys(fields))
    if (typeof fields[key] !== "string") delete fields[key];
  for (const key of ["photoURL", "bannerURL", "website"])
    if (key in fields) fields[key] = url(fields[key]);
  if (fields.displayName)
    fields.displayNameLower = fields.displayName.toLowerCase();
  return fields;
}
function cleanPost(data: DocumentData, uid: string, current: DocumentData) {
  const value = pick(data, [
    "caption",
    "hashtags",
    "category",
    "location",
    "locationSnapshot",
    "mediaType",
    "postType",
    "issueCategory",
    "issueCategoryTitle",
    "reportFields",
    "urgency",
    "sensitive",
    "createdAt",
    "reportedAt",
    "deleted",
  ]);
  if (typeof value.caption !== "string" || value.caption.length > 100_000)
    throw new Error("Post text is missing or invalid.");
  value.uid = uid;
  value.username = current.username || "";
  value.displayName = current.displayName || "";
  value.photoURL = url(current.photoURL);
  value.verified = current.verified === true;
  value.mediaUrl = url(data.mediaUrl);
  value.mediaUrls = Array.isArray(data.mediaUrls)
    ? data.mediaUrls.map(url).filter(Boolean).slice(0, 30)
    : value.mediaUrl
      ? [value.mediaUrl]
      : [];
  value.mediaItems = Array.isArray(data.mediaItems)
    ? data.mediaItems
        .filter((item: DocumentData) => item && url(item.url))
        .slice(0, 30)
        .map((item: DocumentData) => ({
          url: url(item.url),
          type: item.type === "video" ? "video" : "image",
          muted: item.muted === true,
        }))
    : [];
  value.visibility =
    data.visibility === "followers" || data.visibility === "private"
      ? data.visibility
      : "public";
  value.createdAt ||= Timestamp.now();
  for (const key of [
    "likes",
    "comments",
    "shares",
    "reHives",
    "saves",
    "views",
    "impressions",
    "confirmations",
  ])
    value[key] = 0;
  if (value.postType === "photo_report") value.verificationStatus = "pending";
  return value;
}

function mergeById(backup: unknown[], existing: unknown[]) {
  const valid = (value: unknown): value is Record<string, unknown> =>
    !!value &&
    typeof value === "object" &&
    typeof (value as Record<string, unknown>).id === "string";
  const map = new Map<string, Record<string, unknown>>();
  for (const item of [...backup, ...existing].filter(valid))
    map.set(item.id as string, item);
  return [...map.values()];
}
export function restoreDeviceState(
  values: Record<string, string>,
  uid: string,
) {
  const changes: [string, string][] = [];
  for (const [key, value] of Object.entries(values)) {
    if (!validDeviceKey(key, uid))
      throw new Error("Unsupported device preference.");
    if (key === `hivez-local-chats:${uid}`) {
      const incoming = JSON.parse(value) as unknown;
      if (
        !Array.isArray(incoming) ||
        incoming.some(
          (item) =>
            !item ||
            typeof item.id !== "string" ||
            !Array.isArray(item.participants) ||
            !item.participants.includes(uid),
        )
      )
        throw new Error("Local conversation data is invalid.");
      let existing: unknown = [];
      try {
        existing = JSON.parse(localStorage.getItem(key) || "[]");
      } catch {
        /* An unusable old cache can be recovered from the backup. */
      }
      changes.push([
        key,
        JSON.stringify(
          mergeById(incoming, Array.isArray(existing) ? existing : []),
        ),
      ]);
    } else if (key === `hivez-local-messages:${uid}`) {
      const incoming: unknown = JSON.parse(value);
      if (
        !incoming ||
        typeof incoming !== "object" ||
        Array.isArray(incoming) ||
        Object.values(incoming).some(
          (list) =>
            !Array.isArray(list) ||
            list.some(
              (item) =>
                !item ||
                typeof item.id !== "string" ||
                typeof item.text !== "string",
            ),
        )
      )
        throw new Error("Local message data is invalid.");
      let existing: Record<string, unknown[]> = {};
      try {
        const parsed: unknown = JSON.parse(localStorage.getItem(key) || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
          existing = parsed as Record<string, unknown[]>;
      } catch {
        /* Recover from an unusable local cache. */
      }
      const merged = { ...existing };
      for (const [chatId, messages] of Object.entries(incoming))
        if (!["__proto__", "constructor", "prototype"].includes(chatId))
          merged[chatId] = mergeById(
            messages as unknown[],
            Array.isArray(existing[chatId]) ? existing[chatId] : [],
          );
      changes.push([key, JSON.stringify(merged)]);
    } else changes.push([key, value]);
  }
  const previous = changes.map(
    ([key]) => [key, localStorage.getItem(key)] as const,
  );
  try {
    for (const [key, value] of changes) localStorage.setItem(key, value);
  } catch (error) {
    for (const [key, value] of previous) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
}

export async function restoreAccountBackup(
  backup: HivezBackup,
  uid: string,
  selected: RestoreSelection,
  onProgress: Progress = () => {},
): Promise<RestoreResult> {
  const verified = await parseBackup(JSON.stringify(backup), uid);
  if (auth.currentUser?.uid !== uid)
    throw new Error("Your account changed. Please sign in again.");
  const result: RestoreResult = {
    restored: 0,
    kept: 0,
    issues: [],
    sections: [],
  };
  const attempt = async (
    label: string,
    action: () => Promise<boolean | void>,
  ) => {
    if (auth.currentUser?.uid !== uid)
      throw new Error(
        "Restore stopped because your signed-in account changed.",
      );
    onProgress(label);
    try {
      const changed = await action();
      if (changed === true) result.restored++;
      else if (changed === false) result.kept++;
    } catch (error) {
      result.issues.push(
        `${label}: ${error instanceof Error ? error.message : "Could not restore this record."}`,
      );
    }
  };
  let current = (await getDoc(doc(db, "users", uid))).data() || {};
  if (selected.profile && verified.content.profile)
    await attempt("Profile & account preferences", async () => {
      const original = restoredData(verified.content.profile!);
      const data = {
        ...profileFields(original),
        ...pick(original, ["notificationPreferences", "preferences"]),
        privacy: normalizePrivacy(original),
        updatedAt: serverTimestamp(),
      };
      await setDoc(
        doc(db, "users", uid),
        {
          ...data,
          accountPrivacy: data.privacy.account,
          isPrivate: data.privacy.account === "private",
          privateAccount: data.privacy.account === "private",
        },
        { merge: true },
      );
      current = { ...current, ...data };
      result.sections.push("Profile and account preferences");
      return true;
    });
  if (selected.posts)
    for (const item of verified.content.posts)
      await attempt(`Post ${item.id}`, () =>
        createMissingRecord(
          uid,
          ["posts", item.id],
          cleanPost(restoredData(item.data), uid, current),
        ),
      );
  const touched = new Set<string>();
  if (selected.comments)
    for (const item of [...verified.content.comments].sort(
      (a, b) => Number(a.data.depth || 0) - Number(b.data.depth || 0),
    ))
      await attempt(`Reply ${item.id}`, async () => {
        const post = await getDoc(doc(db, "posts", item.postId));
        if (
          !post.exists() ||
          !(await canUserAccessPost(uid, post.data())) ||
          !(await canCommentOnPost(uid, post.data()!))
        )
          throw new Error(
            "The original post is unavailable or no longer accepts your comments.",
          );
        const data = restoredData(item.data);
        if (typeof data.text !== "string" || data.text.length > 100_000)
          throw new Error("Reply text is invalid.");
        const parentId =
          typeof data.parentId === "string" && !data.parentId.includes("/")
            ? data.parentId
            : null;
        let depth = 0;
        if (parentId) {
          const parent = await getDoc(
            doc(db, "posts", item.postId, "comments", parentId),
          );
          if (parent.exists())
            depth = Math.min(Number(parent.data().depth || 0) + 1, 6);
          else
            throw new Error(
              "The original parent reply is unavailable. This reply was kept in the backup instead of changing its thread.",
            );
        }
        const created = await createMissingRecord(
          uid,
          ["posts", item.postId, "comments", item.id],
          {
            uid,
            username: current.username || "",
            displayName: current.displayName || "",
            photoURL: url(current.photoURL),
            text: data.text,
            parentId,
            depth,
            likes: 0,
            createdAt: data.createdAt || TimestampNow(),
          },
        );
        touched.add(item.postId);
        return created;
      });
  if (selected.savedPosts)
    for (const [kind, records, counter] of [
      ["savedPosts", verified.content.savedPosts, "saves"],
      ["reHives", verified.content.reHives, "reHives"],
    ] as const)
      for (const item of records)
        await attempt(
          `${kind === "savedPosts" ? "Saved post" : "ReHive"} ${item.id}`,
          async () => {
            const postId = item.data.postId;
            if (typeof postId !== "string" || !postId || postId.includes("/"))
              throw new Error("Invalid post reference.");
            const postRef = doc(db, "posts", postId),
              target = doc(db, kind, `${uid}_${postId}`);
            const post = await getDoc(postRef);
            if (!post.exists() || !(await canUserAccessPost(uid, post.data())))
              throw new Error("The original post is unavailable.");
            return runTransaction(db, async (tx) => {
              const [p, existing] = await Promise.all([
                tx.get(postRef),
                tx.get(target),
              ]);
              if (existing.exists()) return false;
              tx.set(target, {
                userId: uid,
                postId,
                postAuthorId: p.data()?.uid || "",
                createdAt: restoredData(item.data).createdAt || TimestampNow(),
              });
              tx.update(postRef, { [counter]: increment(1) });
              return true;
            });
          },
        );
  if (selected.messages)
    for (const chat of verified.content.conversations) {
      const owned = chat.messages.filter(
        (message) => message.data.senderId === uid,
      );
      for (const message of owned)
        await attempt(`Message ${message.id}`, async () => {
          const live = await getDoc(doc(db, "chats", chat.id));
          const participants: unknown = live.data()?.participants;
          if (
            !live.exists() ||
            !Array.isArray(participants) ||
            !participants.includes(uid)
          )
            throw new Error(
              "Restore messages only into an existing conversation you belong to.",
            );
          for (const target of participants)
            if (
              target !== uid &&
              target !== "ultra-bee" &&
              (typeof target !== "string" ||
                (await isBlockedBetween(uid, target)) ||
                !(await canMessageUser(uid, target)))
            )
              throw new Error("This conversation no longer allows messages.");
          const data = restoredData(message.data);
          if (typeof data.text !== "string" || data.text.length > 100_000)
            throw new Error("Message text is invalid.");
          return createMissingRecord(
            uid,
            ["chats", chat.id, "messages", message.id],
            {
              ...pick(data, [
                "text",
                "messageType",
                "postId",
                "postAuthorId",
                "clientId",
              ]),
              senderId: uid,
              readBy: [uid],
              createdAt: data.createdAt || TimestampNow(),
            },
          );
        });
    }
  if (selected.device)
    await attempt("Device preferences & local chats", async () => {
      restoreDeviceState(verified.content.device, uid);
      result.sections.push("Device preferences and local chats");
      return true;
    });
  if (selected.posts)
    await attempt("Refresh your post total", async () => {
      const own = await pages(["posts"], [where("uid", "==", uid)]);
      await updateDoc(doc(db, "users", uid), { posts: own.length });
    });
  for (const postId of touched)
    await attempt(`Refresh reply count for ${postId}`, async () => {
      await updateDoc(doc(db, "posts", postId), {
        comments: (await pages(["posts", postId, "comments"])).length,
      });
    });
  return result;
}
function TimestampNow() {
  return Timestamp.now();
}

export function downloadBackup(backup: HivezBackup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = `hivez-backup-${backup.ownerUid}-${backup.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}
