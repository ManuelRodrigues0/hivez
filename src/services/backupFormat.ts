import { z } from "zod";
import { APPEARANCE_THEMES } from "@/theme/themes";

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
export const DEVICE_KEYS = [
  "hivez-theme",
  "hivez-appearance-theme",
  "hivez-public-theme",
  "hivez-theme-details",
  "hivez-theme-effects",
  "hivez-font-size",
  "hivez-reduced-motion",
  "hivez-high-contrast",
  "hivez.manual-location",
] as const;
export const RESTORE_SECTIONS = [
  {
    key: "profile",
    name: "Profile & account preferences",
    note: "Restore profile details and settings. Your username, sign-in and verification stay current.",
  },
  {
    key: "posts",
    name: "Posts & reports",
    note: "Add missing posts with their original dates and media links. Existing posts are kept.",
  },
  {
    key: "comments",
    name: "Comments & replies",
    note: "Add your missing replies where the original post is still accessible.",
  },
  {
    key: "savedPosts",
    name: "Saved posts & ReHives",
    note: "Restore missing references to posts you can still access.",
  },
  {
    key: "messages",
    name: "Your sent messages",
    note: "Add missing messages to existing conversations. Received messages are archive-only.",
  },
  {
    key: "device",
    name: "Appearance & local chats",
    note: "Restore this device's preferences and merge local conversations without duplicates.",
  },
] as const;
export type RestoreSection = (typeof RESTORE_SECTIONS)[number]["key"];
export type RestoreSelection = Record<RestoreSection, boolean>;
export const DEFAULT_RESTORE_SELECTION: RestoreSelection = {
  profile: true,
  posts: true,
  comments: true,
  savedPosts: true,
  messages: true,
  device: true,
};
export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type JsonRecord = { [key: string]: JsonValue };
const json: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number().finite(),
    z.string().max(2_000_000),
    z.array(json).max(50_000),
    z.record(z.string(), json),
  ]),
);
const id = z
  .string()
  .min(1)
  .max(1500)
  .refine(
    (value) =>
      !value.includes("/") &&
      value !== "." &&
      value !== ".." &&
      !/^__.*__$/.test(value),
    "Invalid record ID",
  );
const record = z.object({ id, data: z.record(z.string(), json) }).strict();
const contentSchema = z
  .object({
    profile: z.record(z.string(), json).nullable(),
    posts: z.array(record).max(50_000),
    comments: z.array(record.extend({ postId: id })).max(50_000),
    savedPosts: z.array(record).max(50_000),
    reHives: z.array(record).max(50_000),
    conversations: z
      .array(record.extend({ messages: z.array(record).max(50_000) }))
      .max(10_000),
    follows: z
      .object({ followers: z.array(record), following: z.array(record) })
      .strict(),
    device: z.record(z.string(), z.string()),
  })
  .strict();
const payloadSchema = z
  .object({
    format: z.literal("hivez-backup"),
    version: z.literal(1),
    ownerUid: id,
    exportedAt: z.iso.datetime(),
    content: contentSchema,
    notes: z.array(z.string()).max(100),
  })
  .strict();
const backupSchema = payloadSchema.extend({
  integrity: z
    .object({
      algorithm: z.literal("SHA-256"),
      digest: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .strict(),
});
export type BackupContent = z.infer<typeof contentSchema>;
export type BackupRecord = z.infer<typeof record>;
export type HivezBackup = z.infer<typeof backupSchema>;

export function jsonValue(value: unknown, depth = 0): JsonValue {
  if (depth > 18) throw new Error("Backup contains data nested too deeply.");
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (Array.isArray(value))
    return value.map((item) => jsonValue(item, depth + 1));
  if (typeof value === "object") {
    const item = value as Record<string, unknown>;
    if (typeof item.toDate === "function" && typeof item.seconds === "number")
      return {
        __hivezType: "timestamp",
        seconds: item.seconds,
        nanoseconds: Number(item.nanoseconds) || 0,
      };
    if (
      typeof item.latitude === "number" &&
      typeof item.longitude === "number" &&
      typeof item.isEqual === "function"
    )
      return {
        __hivezType: "geopoint",
        latitude: item.latitude,
        longitude: item.longitude,
      };
    if (value instanceof Date)
      return {
        __hivezType: "timestamp",
        seconds: Math.floor(value.getTime() / 1000),
        nanoseconds: value.getMilliseconds() * 1_000_000,
      };
    return Object.fromEntries(
      Object.entries(item)
        .filter(
          ([key, v]) =>
            v !== undefined &&
            !["__proto__", "constructor", "prototype"].includes(key),
        )
        .map(([key, v]) => [key, jsonValue(v, depth + 1)]),
    );
  }
  throw new Error("This record contains an unsupported data type.");
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
async function digest(value: unknown) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical(value)),
  );
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
export async function sealBackup(
  content: BackupContent,
  ownerUid: string,
  notes: string[] = [],
): Promise<HivezBackup> {
  const payload = payloadSchema.parse({
    format: "hivez-backup",
    version: 1,
    ownerUid,
    exportedAt: new Date().toISOString(),
    content,
    notes,
  });
  return {
    ...payload,
    integrity: { algorithm: "SHA-256", digest: await digest(payload) },
  };
}

export function validDeviceKey(key: string, uid: string) {
  return (
    (DEVICE_KEYS as readonly string[]).includes(key) ||
    key === `hivez-local-chats:${uid}` ||
    key === `hivez-local-messages:${uid}`
  );
}
function inspectTree(value: unknown, depth = 0) {
  if (depth > 18) throw new Error("This backup is nested too deeply.");
  if (value && typeof value === "object")
    for (const [key, item] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor"].includes(key))
        throw new Error("This backup contains an invalid field.");
      inspectTree(item, depth + 1);
    }
}
function checkDeviceValues(values: Record<string, string>, uid: string) {
  const enums: Record<string, readonly string[]> = {
    "hivez-theme": ["dark", "light", "system"],
    "hivez-appearance-theme": APPEARANCE_THEMES.map((theme) => theme.id),
    "hivez-public-theme": ["light", "forest", "midnight"],
    "hivez-font-size": ["small", "default", "large"],
    "hivez-theme-details": ["true", "false"],
    "hivez-reduced-motion": ["true", "false"],
    "hivez-high-contrast": ["true", "false"],
  };
  for (const [key, value] of Object.entries(values)) {
    if (!validDeviceKey(key, uid))
      throw new Error("This backup contains unsupported device settings.");
    if (enums[key]) {
      if (!enums[key].includes(value))
        throw new Error(
          "This backup contains an invalid appearance preference.",
        );
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error(
        "This backup contains damaged device or local chat data.",
      );
    }
    inspectTree(parsed);
    if (
      key === "hivez-theme-effects" &&
      (!parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed) ||
        Object.entries(parsed).some(
          ([effect, enabled]) =>
            ![
              "taps",
              "arrivals",
              "loaders",
              "illustrations",
              "accents",
              "transitions",
            ].includes(effect) || typeof enabled !== "boolean",
        ))
    )
      throw new Error("This backup contains invalid effect preferences.");
    if (
      key === "hivez.manual-location" &&
      (!parsed ||
        typeof parsed !== "object" ||
        !("latitude" in parsed) ||
        !("longitude" in parsed) ||
        typeof parsed.latitude !== "number" ||
        Math.abs(parsed.latitude) > 90 ||
        typeof parsed.longitude !== "number" ||
        Math.abs(parsed.longitude) > 180)
    )
      throw new Error("This backup contains an invalid saved location.");
    if (
      key === `hivez-local-chats:${uid}` &&
      (!Array.isArray(parsed) ||
        parsed.some(
          (chat) =>
            !chat ||
            typeof chat.id !== "string" ||
            !Array.isArray(chat.participants) ||
            !chat.participants.includes(uid),
        ))
    )
      throw new Error("This backup contains invalid local conversations.");
    if (
      key === `hivez-local-messages:${uid}` &&
      (!parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed) ||
        Object.values(parsed).some(
          (messages) =>
            !Array.isArray(messages) ||
            messages.some(
              (message) =>
                !message ||
                typeof message.id !== "string" ||
                typeof message.text !== "string",
            ),
        ))
    )
      throw new Error("This backup contains invalid local messages.");
  }
}
export async function parseBackup(
  text: string,
  uid: string,
): Promise<HivezBackup> {
  if (new Blob([text]).size > MAX_BACKUP_BYTES)
    throw new Error("Choose a Hivez backup smaller than 20 MB.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(
      "This file is not valid JSON. Choose the original Hivez backup.",
    );
  }
  inspectTree(raw);
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error(
      "This is not a supported Hivez backup (version 1). Older data exports can be read as JSON but cannot be restored automatically.",
    );
  const { integrity, ...payload } = parsed.data;
  if (payload.ownerUid !== uid)
    throw new Error(
      "This backup belongs to another account. Sign in to the account that created it.",
    );
  if ((await digest(payload)) !== integrity.digest)
    throw new Error(
      "This backup has changed or is damaged. Choose an unmodified export.",
    );
  const content = payload.content;
  if (
    content.posts.some((item) => item.data.uid !== uid) ||
    content.comments.some((item) => item.data.uid !== uid) ||
    [...content.savedPosts, ...content.reHives].some(
      (item) => item.data.userId !== uid,
    ) ||
    content.conversations.some(
      (item) =>
        !Array.isArray(item.data.participants) ||
        !item.data.participants.includes(uid),
    )
  )
    throw new Error(
      "Some records in this backup do not belong to your account.",
    );
  checkDeviceValues(content.device, uid);
  for (const records of [
    content.posts,
    content.comments.map((item) => ({
      ...item,
      id: `${item.postId}/${item.id}`,
    })),
    content.savedPosts,
    content.reHives,
    content.conversations,
  ])
    if (new Set(records.map((item) => item.id)).size !== records.length)
      throw new Error("This backup contains duplicate record IDs.");
  return parsed.data;
}
