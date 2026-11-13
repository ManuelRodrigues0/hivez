import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { deleteToken, getToken, onMessage } from "firebase/messaging";

import { db, getFirebaseMessaging } from "@/firebase/firebase";

const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
const registrationKey = (uid: string) => `hivez-push-registration:${uid}`;
export function pushAvailability() {
  return {
    supported:
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator,
    configured: Boolean(vapidKey),
    permission:
      typeof Notification !== "undefined"
        ? Notification.permission
        : "unsupported",
  };
}
export async function browserPushEnabled(uid: string) {
  if (pushAvailability().permission !== "granted") return false;
  let token = localStorage.getItem(registrationKey(uid));
  // Older Hivez versions registered FCM without a local reference. Recover only
  // an existing subscription; checking settings must never ask for permission
  // or subscribe a browser that hasn't opted in.
  if (!token && vapidKey && "serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.getRegistration(
      "/firebase-messaging-sw.js",
    );
    if (registration && (await registration.pushManager.getSubscription())) {
      const messaging = await getFirebaseMessaging();
      if (messaging)
        token = await getToken(messaging, {
          vapidKey,
          serviceWorkerRegistration: registration,
        });
    }
  }
  if (!token) return false;
  const enabled = (
    await getDoc(doc(db, "users", uid, "pushTokens", token))
  ).exists();
  if (enabled) localStorage.setItem(registrationKey(uid), token);
  return enabled;
}

export async function enablePushNotifications(uid: string) {
  if (!("Notification" in window)) {
    throw new Error("This browser does not support system notifications.");
  }

  if (!("serviceWorker" in navigator)) {
    throw new Error("This browser does not support service workers.");
  }

  if (!vapidKey) {
    throw new Error("Push notifications are not configured for this build.");
  }

  if (Notification.permission === "denied")
    throw new Error(
      "Notifications are blocked in your browser. Allow them in this site's browser permissions, then try again.",
    );
  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }

  const registration = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js",
  );
  const messaging = await getFirebaseMessaging();
  if (!messaging) {
    throw new Error("Firebase messaging is not supported in this browser.");
  }

  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error("Could not create a push notification token.");
  }

  await setDoc(
    doc(db, "users", uid, "pushTokens", token),
    {
      token,
      enabled: true,
      platform: "web",
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  localStorage.setItem(registrationKey(uid), token);

  return token;
}

export async function disablePushNotifications(uid: string) {
  const token = localStorage.getItem(registrationKey(uid));
  if (token) await deleteDoc(doc(db, "users", uid, "pushTokens", token));
  localStorage.removeItem(registrationKey(uid));
  try {
    const messaging = await getFirebaseMessaging();
    if (messaging) await deleteToken(messaging);
  } catch {
    /* Removing the owner-only server registration already stops delivery here. */
  }
}

export async function listenForForegroundPushNotifications() {
  const messaging = await getFirebaseMessaging();
  if (!messaging || Notification.permission !== "granted") return () => {};

  return onMessage(messaging, (payload) => {
    const title = payload.notification?.title || payload.data?.title || "Hivez";
    const body = payload.notification?.body || payload.data?.body || "";
    const link = payload.fcmOptions?.link || payload.data?.link || "/";

    const notification = new Notification(title, {
      body,
      icon: "/favicon.svg",
      badge: "/favicon.svg",
      data: { link },
    });

    notification.onclick = () => {
      window.focus();
      window.location.href = link;
      notification.close();
    };
  });
}
