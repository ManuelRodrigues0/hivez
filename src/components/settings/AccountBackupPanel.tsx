import { useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  FileJson,
  RefreshCw,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useUserLocation } from "@/context/LocationContext";
import { createLocationSnapshot } from "@/services/location";
import {
  downloadBackup,
  exportAccountBackup,
  restoreAccountBackup,
  type RestoreResult,
} from "@/services/accountBackup";
import {
  DEFAULT_RESTORE_SELECTION,
  MAX_BACKUP_BYTES,
  parseBackup,
  RESTORE_SECTIONS,
  type HivezBackup,
  type RestoreSelection,
} from "@/services/backupFormat";
import { toast } from "sonner";
import "./account-backup.css";

export default function AccountBackupPanel({
  onRestored,
}: {
  onRestored: () => void;
}) {
  const { user } = useAuth();
  const { reloadDevicePreferences } = useTheme();
  const { setManualLocation } = useUserLocation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "read" | "restore" | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [backup, setBackup] = useState<HivezBackup | null>(null);
  const [filename, setFilename] = useState("");
  const [selection, setSelection] = useState<RestoreSelection>({
    ...DEFAULT_RESTORE_SELECTION,
  });
  const [result, setResult] = useState<RestoreResult | null>(null);
  async function handleExport() {
    if (!user || busy) return;
    setBusy("export");
    setError("");
    setResult(null);
    try {
      downloadBackup(await exportAccountBackup(user.uid, setProgress));
      toast.success("Your Hivez backup has been downloaded.");
    } catch (issue) {
      setError(
        issue instanceof Error
          ? issue.message
          : "Could not export your data. Please try again.",
      );
    } finally {
      setBusy(null);
      setProgress("");
    }
  }
  async function choose(file?: File) {
    if (!file || !user || busy) return;
    setBusy("read");
    setError("");
    setResult(null);
    setBackup(null);
    setProgress("Checking this backup…");
    try {
      if (file.size > MAX_BACKUP_BYTES)
        throw new Error("Choose a Hivez backup smaller than 20 MB.");
      const parsed = await parseBackup(await file.text(), user.uid);
      setBackup(parsed);
      setFilename(file.name);
      setSelection({ ...DEFAULT_RESTORE_SELECTION });
    } catch (issue) {
      setError(
        issue instanceof Error
          ? issue.message
          : "This backup could not be read.",
      );
    } finally {
      setBusy(null);
      setProgress("");
      if (input.current) input.current.value = "";
    }
  }
  async function restore() {
    if (!user || !backup || busy || !Object.values(selection).some(Boolean))
      return;
    setBusy("restore");
    setError("");
    setResult(null);
    try {
      const summary = await restoreAccountBackup(
        backup,
        user.uid,
        selection,
        setProgress,
      );
      if (selection.device) reloadDevicePreferences();
      if (
        summary.sections.includes("Device preferences and local chats") &&
        backup.content.device["hivez.manual-location"]
      ) {
        setManualLocation(
          createLocationSnapshot(
            JSON.parse(backup.content.device["hivez.manual-location"]),
          ),
        );
      }
      onRestored();
      setResult(summary);
      setBackup(null);
      if (!summary.issues.length)
        toast.success("Restore complete. Your existing content was kept.");
    } catch (issue) {
      setError(
        issue instanceof Error
          ? issue.message
          : "Restore stopped. You can retry the same file without creating duplicates.",
      );
    } finally {
      setBusy(null);
      setProgress("");
    }
  }
  const content = backup?.content;
  return (
    <section className="account-backup" aria-label="Backup and restore">
      <div className="backup-intro">
        <span>YOUR HIVE. YOUR COPY.</span>
        <h2>A little peace of mind.</h2>
        <p>
          Keep a portable copy of your Hivez data, then bring it back when you
          need it.
        </p>
      </div>
      <div className="backup-actions">
        <div>
          <ArrowDownToLine size={22} aria-hidden="true" />
          <h3>Take it with you.</h3>
          <p>
            Profile, preferences, posts, replies, saved posts, ReHives and your
            conversation archive.
          </p>
          <button
            className="settings-button"
            disabled={!!busy || !user}
            onClick={() => void handleExport()}
          >
            {busy === "export" ? "Exporting…" : "Export"}
          </button>
        </div>
        <div>
          <ArrowUpFromLine size={22} aria-hidden="true" />
          <h3>Pick up where you left off.</h3>
          <p>
            Choose an original Hivez backup. Review its contents and select what
            to restore.
          </p>
          <button
            className="settings-button secondary"
            disabled={!!busy || !user}
            onClick={() => input.current?.click()}
          >
            {busy === "read" ? "Checking…" : "Choose backup"}
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            aria-label="Choose Hivez backup"
            hidden
            disabled={!!busy}
            onChange={(event) => void choose(event.target.files?.[0])}
          />
        </div>
      </div>
      <p className="backup-footnote">
        <FileJson size={14} aria-hidden="true" /> Versioned JSON · Same-account
        restore · Duplicate detection
      </p>
      {busy && (
        <div className="backup-progress" role="status">
          <RefreshCw size={15} aria-hidden="true" />
          {progress || "Preparing…"}
          {busy === "restore" && (
            <small>Keep this page open until the restore finishes.</small>
          )}
        </div>
      )}
      {error && (
        <div className="backup-feedback error" role="alert">
          <strong>We couldn't finish that.</strong>
          <p>{error}</p>
        </div>
      )}
      {backup && content && (
        <div className="backup-review" aria-labelledby="backup-review-heading">
          <div className="backup-review-heading">
            <div>
              <span>CHECKED & READY TO REVIEW</span>
              <h3 id="backup-review-heading">Your backup, unpacked.</h3>
              <p>
                {filename} · {new Date(backup.exportedAt).toLocaleString()}
              </p>
            </div>
            <button
              className="settings-icon-button"
              aria-label="Close backup preview"
              disabled={!!busy}
              onClick={() => setBackup(null)}
            >
              <X size={18} />
            </button>
          </div>
          <dl className="backup-counts">
            {[
              ["Posts", content.posts.length],
              ["Replies", content.comments.length],
              [
                "Saved & ReHives",
                content.savedPosts.length + content.reHives.length,
              ],
              ["Conversations", content.conversations.length],
            ].map(([label, count]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{count}</dd>
              </div>
            ))}
          </dl>
          <fieldset disabled={!!busy}>
            <legend>What would you like to bring back?</legend>
            {RESTORE_SECTIONS.map((section) => (
              <label className="backup-choice" key={section.key}>
                <input
                  type="checkbox"
                  checked={selection[section.key]}
                  onChange={(event) =>
                    setSelection((previous) => ({
                      ...previous,
                      [section.key]: event.target.checked,
                    }))
                  }
                />
                <span>
                  <strong>{section.name}</strong>
                  <small>{section.note}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="backup-restore-note">
            <p>
              Missing records are added. Existing posts, replies and messages
              are kept. Selected profile and preference values are replaced by
              this backup.
            </p>
            <p>
              Media links are included; image/video files are not embedded.
              Followers, received messages and reactions stay in the archive.
              Restored reports return to pending verification.
            </p>
          </div>
          {backup.notes.length > 3 && (
            <details>
              <summary>Export notes</summary>
              {backup.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </details>
          )}
          <div className="backup-review-actions">
            <button
              className="settings-button secondary"
              disabled={!!busy}
              onClick={() => setBackup(null)}
            >
              Cancel
            </button>
            <button
              className="settings-button"
              disabled={!!busy || !Object.values(selection).some(Boolean)}
              onClick={() => void restore()}
            >
              {busy === "restore" ? "Restoring…" : "Restore selected data"}
            </button>
          </div>
        </div>
      )}
      {result && (
        <div className="backup-feedback" role="status">
          <Check size={20} aria-hidden="true" />
          <div>
            <h3>
              {result.issues.length
                ? "Restore finished with some items to review."
                : "You're back in your hive."}
            </h3>
            <p>
              {result.restored} items restored · {result.kept} existing items
              kept · {result.issues.length} items need attention.
            </p>
            {result.issues.length > 0 && (
              <details>
                <summary>Review items that weren't restored</summary>
                <ul>
                  {result.issues.map((issue, index) => (
                    <li key={index}>{issue}</li>
                  ))}
                </ul>
                <p>You can retry this backup. Existing content will be kept.</p>
              </details>
            )}
          </div>
        </div>
      )}
      <p className="backup-privacy-note">
        Backups contain personal data and chat history. Store the file somewhere
        private. Sign-in credentials are never included.
      </p>
    </section>
  );
}
