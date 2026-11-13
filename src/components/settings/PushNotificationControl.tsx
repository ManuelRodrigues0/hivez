import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  browserPushEnabled,
  disablePushNotifications,
  enablePushNotifications,
  pushAvailability,
} from "@/services/pushNotifications";
import { toast } from "sonner";

export default function PushNotificationControl() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [support, setSupport] = useState(pushAvailability);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (!user) return;
      const available = pushAvailability();
      if (active) setSupport(available);
      try {
        const value = await browserPushEnabled(user.uid);
        if (active) {
          setEnabled(value);
          setError("");
        }
      } catch {
        if (active)
          setError("Notification status couldn't be checked. Try again.");
      } finally {
        if (active) setChecking(false);
      }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
    };
  }, [user, revision]);
  async function toggle() {
    if (!user || busy) return;
    setBusy(true);
    setError("");
    try {
      if (enabled) {
        await disablePushNotifications(user.uid);
        setEnabled(false);
        toast.success("Push notifications turned off for this browser.");
      } else {
        await enablePushNotifications(user.uid);
        setEnabled(true);
        toast.success("Push notifications enabled for this browser.");
      }
      setSupport(pushAvailability());
    } catch (issue) {
      setSupport(pushAvailability());
      setError(
        issue instanceof Error
          ? issue.message
          : "Could not change notifications.",
      );
    } finally {
      setBusy(false);
    }
  }
  const unavailable = !support.supported || !support.configured;
  return (
    <div>
      <div className="settings-row">
        <div className="settings-row-info">
          <span className="settings-row-icon">
            <Bell size={19} />
          </span>
          <div>
            <p className="settings-row-title">Push notifications</p>
            <p className="settings-row-description">
              {!support.supported
                ? "This browser doesn't support push notifications."
                : !support.configured
                  ? "Push is not configured for this build. In-app alerts remain available."
                  : support.permission === "denied"
                    ? "Blocked by your browser. Allow notifications in site permissions to enable them."
                    : enabled
                      ? "Enabled on this browser. You can turn it off here."
                      : "Receive device alerts on this browser, even outside Hivez."}
            </p>
          </div>
        </div>
        <button
          type="button"
          className={`settings-button ${enabled ? "secondary" : ""}`}
          disabled={
            busy || checking || unavailable || support.permission === "denied"
          }
          onClick={() => void toggle()}
          aria-label={
            enabled ? "Disable push notifications" : "Enable push notifications"
          }
        >
          {checking
            ? "Checking…"
            : busy
              ? "Saving…"
              : unavailable
                ? "Unavailable"
                : support.permission === "denied"
                  ? "Blocked"
                  : enabled
                    ? "Turn off"
                    : "Enable"}
        </button>
      </div>
      {error && (
        <p className="settings-error settings-inline-note" role="alert">
          {error}{" "}
          <button
            type="button"
            className="settings-text-button"
            disabled={busy}
            onClick={() => setRevision((value) => value + 1)}
          >
            Check again
          </button>
        </p>
      )}
    </div>
  );
}
