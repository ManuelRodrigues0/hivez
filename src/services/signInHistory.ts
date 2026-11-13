import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/firebase/firebase";
import { timestampMillis, type TimestampLike } from "@/types/timestamp";

export interface SignInRecord {
  id: string;
  method: string;
  browser: string;
  platform: string;
  createdAt?: TimestampLike;
}
export function browserDetails(agent = navigator.userAgent) {
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Firefox\//.test(agent)
      ? "Firefox"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Safari\//.test(agent)
          ? "Safari"
          : "Web browser";
  const platform = /Android/.test(agent)
    ? "Android"
    : /iPhone|iPad/.test(agent)
      ? "iOS"
      : /Windows/.test(agent)
        ? "Windows"
        : /Macintosh/.test(agent)
          ? "macOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "This device";
  return { browser, platform };
}
/** Login success stays independent of this optional owner-only audit write. */
export async function recordSignIn(user: User, method: string) {
  try {
    await addDoc(collection(db, "users", user.uid, "sessions"), {
      uid: user.uid,
      method,
      ...browserDetails(),
      createdAt: serverTimestamp(),
    });
  } catch {
    /* Authentication succeeded; an unavailable history must not reject sign-in. */
  }
}
export function listenSignIns(
  uid: string,
  next: (records: SignInRecord[]) => void,
  error: () => void,
) {
  return onSnapshot(
    query(
      collection(db, "users", uid, "sessions"),
      orderBy("createdAt", "desc"),
      limit(12),
    ),
    (snapshot) =>
      next(
        snapshot.docs
          .map(
            (record) => ({ id: record.id, ...record.data() }) as SignInRecord,
          )
          .sort(
            (a, b) =>
              timestampMillis(b.createdAt) - timestampMillis(a.createdAt),
          ),
      ),
    error,
  );
}
