import { auth, db } from "@/firebase/firebase";
import {
  collection,
  documentId,
  getDocs,
  query,
  where,
  Timestamp,
  GeoPoint,
  type DocumentData,
} from "firebase/firestore";
import type { JsonRecord, JsonValue } from "./backupFormat";

export function fromBackupValue(value: JsonValue): unknown {
  if (Array.isArray(value)) return value.map(fromBackupValue);
  if (value && typeof value === "object") {
    if (value.__hivezType === "timestamp") {
      if (
        !Number.isInteger(value.seconds) ||
        !Number.isInteger(value.nanoseconds)
      )
        throw new Error("Invalid timestamp in backup.");
      return new Timestamp(
        value.seconds as number,
        value.nanoseconds as number,
      );
    }
    if (value.__hivezType === "geopoint")
      return new GeoPoint(Number(value.latitude), Number(value.longitude));
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, fromBackupValue(item)]),
    );
  }
  return value;
}
function field(value: unknown): Record<string, unknown> {
  if (value === null) return { nullValue: null };
  if (value instanceof Timestamp)
    return {
      timestampValue: `${new Date(value.seconds * 1000).toISOString().slice(0, 19)}.${String(value.nanoseconds).padStart(9, "0")}Z`,
    };
  if (value instanceof GeoPoint)
    return {
      geoPointValue: { latitude: value.latitude, longitude: value.longitude },
    };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number")
    return Number.isSafeInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(field) } };
  if (value && typeof value === "object")
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(value)
            .filter(([, item]) => item !== undefined)
            .map(([key, item]) => [key, field(item)]),
        ),
      },
    };
  throw new Error("Unsupported backup field.");
}

/** Atomic create-only REST call: unlike setDoc, this can never overwrite a record. */
export async function createMissingRecord(
  uid: string,
  path: string[],
  data: DocumentData,
): Promise<boolean> {
  const account = auth.currentUser;
  if (!account || account.uid !== uid)
    throw new Error("Your account changed. Sign in again before restoring.");
  const existing = await getDocs(
    query(
      collection(db, ...(path.slice(0, -1) as [string, ...string[]])),
      where(documentId(), "==", path.at(-1)!),
    ),
  );
  if (existing.docs.length) return false;
  const config = db.toJSON() as {
    settings: { host: string; ssl: boolean };
    databaseId: { database: string };
  };
  const base = `${config.settings.ssl ? "https" : "http"}://${config.settings.host}/v1/projects/${encodeURIComponent(db.app.options.projectId || "")}/databases/${encodeURIComponent(config.databaseId.database)}/documents`;
  const collectionPath = path.slice(0, -1).map(encodeURIComponent).join("/");
  const fields = Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, field(value)]),
  );
  const token = await account.getIdToken();
  if (auth.currentUser?.uid !== uid)
    throw new Error("Your account changed. Restore stopped.");
  const response = await fetch(
    `${base}/${collectionPath}?documentId=${encodeURIComponent(path.at(-1)!)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (response.status === 409) return false;
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      response.status === 403
        ? "Current permissions do not allow this record to be restored."
        : result?.error?.message ||
            "This record could not be restored. Try again.",
    );
  }
  return true;
}
export function restoredData(record: JsonRecord) {
  return fromBackupValue(record) as DocumentData;
}
