import { useEffect, useState } from "react";
import { Laptop } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  browserDetails,
  listenSignIns,
  type SignInRecord,
} from "@/services/signInHistory";
import { timestampMillis } from "@/types/timestamp";

export default function SignInActivity() {
  const { user } = useAuth();
  const [state, setState] = useState<{
    loading: boolean;
    records: SignInRecord[];
    error: boolean;
  }>({ loading: true, records: [], error: false });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!user) return;
    return listenSignIns(
      user.uid,
      (records) => setState({ loading: false, records, error: false }),
      () => setState({ loading: false, records: [], error: true }),
    );
  }, [user, revision]);
  const details = browserDetails();
  return (
    <section>
      <h2 className="settings-section-title">Recent sign-ins</h2>
      <div className="settings-panel">
        <div className="settings-row">
          <div className="settings-row-info">
            <span className="settings-row-icon">
              <Laptop size={19} />
            </span>
            <div>
              <p className="settings-row-title">
                {details.browser} on {details.platform}
              </p>
              <p className="settings-row-description">
                {user?.metadata.lastSignInTime
                  ? `Last signed in ${new Date(user.metadata.lastSignInTime).toLocaleString()}`
                  : "Your current signed-in browser"}
              </p>
            </div>
          </div>
          <span className="settings-badge">This browser</span>
        </div>
        {state.loading ? (
          <p className="settings-inline-note" role="status">
            Loading sign-in history…
          </p>
        ) : state.error ? (
          <div className="settings-inline-note" role="alert">
            Sign-in history couldn't be loaded.{" "}
            <button
              className="settings-text-button"
              onClick={() => setRevision((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        ) : state.records.length ? (
          <ul className="settings-signin-list" aria-label="Recorded sign-ins">
            {state.records.map((record) => (
              <li key={record.id}>
                <div>
                  <strong>
                    {record.browser} on {record.platform}
                  </strong>
                  <span>{record.method}</span>
                </div>
                <time
                  dateTime={
                    timestampMillis(record.createdAt)
                      ? new Date(
                          timestampMillis(record.createdAt),
                        ).toISOString()
                      : undefined
                  }
                >
                  {timestampMillis(record.createdAt)
                    ? new Date(
                        timestampMillis(record.createdAt),
                      ).toLocaleString()
                    : "Just now"}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="settings-inline-note">
            New sign-ins will appear here as you use Hivez.
          </p>
        )}
      </div>
      <p className="settings-section-description">
        This is sign-in history. Signing out removes access from this browser.
      </p>
    </section>
  );
}
