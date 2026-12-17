import { Copy, Flag, Heart, MessageCircle, MoreHorizontal, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { useLiveProfile } from "@/hooks/useLiveProfile";
import { useAuth } from "@/context/AuthContext";
import {
  deleteComment,
  listenToCommentLikeState,
  reportComment,
  toggleCommentLike,
  type CommentDoc,
} from "@/services/comments";
import type { TimestampLike } from "@/types/timestamp";
import { copyTextToClipboard } from "@/services/clipboard";

interface Props {
  comment: CommentDoc;
  postId: string;
  depth?: number;
  replyCount?: number;
  repliesExpanded?: boolean;
  onToggleReplies?: () => void;
  /** Invoked when the user presses Reply on this comment. */
  onReply?: (comment: CommentDoc) => void;
  onDelete?: (commentId: string) => void;
}

function timeAgo(timestamp?: TimestampLike | null) {
  if (!timestamp?.toDate) return "Now";

  const seconds = Math.floor(
    (Date.now() - timestamp.toDate().getTime()) / 1000
  );

  if (seconds < 60) return "Now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 52) return `${weeks}w`;
  const years = Math.floor(days / 365);
  return `${years}y`;
}

export default function CommentCard({ comment, postId, depth = 0, replyCount = 0, onReply, onDelete, repliesExpanded = false, onToggleReplies }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(comment.likes || 0);
  const [likeBusy, setLikeBusy] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const optionsButtonRef = useRef<HTMLButtonElement>(null);
  // Live commenter profile falls back to the snapshot stored on the comment.
  const author = useLiveProfile(comment.uid, comment) as CommentDoc;
  const mentionMap = useMemo(
    () => new Map((comment.mentions || []).map((mention) => [mention.username.toLowerCase(), mention.uid])),
    [comment.mentions]
  );

  const marginLeft = Math.min(depth * 16, 48);

  useEffect(() => {
    return listenToCommentLikeState(user?.uid, postId, comment.id, setLiked, setLikesCount);
  }, [comment.id, postId, user?.uid]);

  async function handleLike() {
    if (!user || likeBusy) return;
    setLikeBusy(true);
    try {
      await toggleCommentLike(postId, comment.id, user.uid);
    } catch (err) {
      console.error("Failed to like comment:", err);
      toast.error("Could not update comment like");
    } finally {
      setLikeBusy(false);
    }
  }

  async function copyText() {
    try {
      await copyTextToClipboard(comment.text);
      setShowActions(false);
      toast.success("Comment copied");
    } catch { toast.error("Could not copy this comment."); }
  }

  async function report() {
    if (!user) {
      navigate("/login", { state: { from: window.location.pathname } });
      return;
    }
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await reportComment({ postId, commentId: comment.id, reporterId: user.uid });
      setShowActions(false);
      toast.success("Comment reported");
    } catch { toast.error("Could not report this comment."); }
    finally { setActionBusy(false); }
  }

  async function remove() {
    if (!user || user.uid !== comment.uid || actionBusy) return;
    setActionBusy(true);
    try {
      await deleteComment(postId, comment.id);
      onDelete?.(comment.id);
      setShowActions(false);
      toast.success("Comment deleted");
    } catch { toast.error("Could not delete this comment."); }
    finally { setActionBusy(false); }
  }

  function renderCommentText() {
    const pieces = comment.text.split(/(@[a-z0-9_]{3,24})/gi);
    return pieces.map((piece, index) => {
      if (!piece.startsWith("@")) return <span key={`${piece}-${index}`}>{piece}</span>;
      const username = piece.slice(1).toLowerCase();
      const uid = mentionMap.get(username);
      if (!uid) return <span key={`${piece}-${index}`}>{piece}</span>;
      return (
        <button
          key={`${piece}-${index}`}
          type="button"
          onClick={() => navigate(`/profile?uid=${uid}`)}
          className="font-bold text-[#3d654c] hover:underline dark:text-[#f2c14e]"
        >
          {piece}
        </button>
      );
    });
  }

  return (
    <div className="relative" style={{ marginLeft }}>
      {depth > 0 && (
        <span
          aria-hidden="true"
          className="absolute bottom-3 left-2 top-0 w-px bg-zinc-200 dark:bg-zinc-800"
        />
      )}
      <article className="hv-comment-card group relative flex gap-2.5 rounded-xl px-3 py-3 transition hover:bg-zinc-100 dark:hover:bg-zinc-900/50" aria-label={`Comment by ${author.displayName || author.username}`}>
        <button type="button" className="hv-comment-avatar" aria-label={`Open @${author.username || "user"} profile`} onClick={() => navigate(`/profile?uid=${comment.uid}`)}>
          <img src={author.photoURL || "https://ui-avatars.com/api/?name=Hivez&background=27272a&color=fff"} alt="" className="mt-0.5 h-9 w-9 flex-shrink-0 rounded-full object-cover" loading="lazy" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <button type="button" className="hv-comment-author truncate text-left text-sm font-semibold text-zinc-900 dark:text-white hover:underline" onClick={() => navigate(`/profile?uid=${comment.uid}`)}>
              {author.displayName}
            </button>
            <span className="hv-comment-username truncate text-xs text-zinc-500 dark:text-zinc-400">
              @{author.username}
            </span>
            <span className="text-xs text-zinc-400 dark:text-zinc-600">·</span>
            <time dateTime={comment.createdAt?.toDate?.().toISOString()} className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
              {timeAgo(comment.createdAt)}
            </time>
          </div>

          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-5 text-zinc-900 dark:text-zinc-100">
            {renderCommentText()}
          </p>

          <div className="mt-1.5 flex items-center gap-4">
            <button
              type="button"
              onClick={handleLike}
              aria-label={liked ? "Unlike comment" : "Like comment"}
              aria-pressed={liked}
              disabled={!user || likeBusy}
              className="flex items-center gap-1 rounded-full p-1 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Heart
                size={14}
                className={liked ? "fill-red-500 text-red-500" : "text-zinc-500 dark:text-zinc-400"}
              />
              {Boolean(likesCount) && (
                <span className={`text-[11px] font-bold ${liked ? "text-red-500" : "text-zinc-500 dark:text-zinc-400"}`}>
                  {likesCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => user ? onReply?.(comment) : navigate("/login", { state: { from: window.location.pathname } })}
              aria-label={`Reply to @${author.username || "this comment"}`}
              className="flex items-center gap-1 rounded-full p-1 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <MessageCircle size={14} className="text-zinc-500 dark:text-zinc-400" />
              {replyCount > 0 && (
                <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                  {replyCount}
                </span>
              )}
            </button>
            {replyCount > 0 && (
              <button
                type="button"
                onClick={onToggleReplies}
                aria-expanded={repliesExpanded}
                className="hv-comment-thread-toggle rounded-md px-1 py-1 text-[11px] font-semibold text-[#3d654c] hover:underline dark:text-[#f2c14e]"
              >
                {repliesExpanded ? "Hide replies" : `View ${replyCount} ${replyCount === 1 ? "reply" : "replies"}`}
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                ref={optionsButtonRef}
                onClick={() => setShowActions(!showActions)}
                aria-label="Comment options"
                aria-expanded={showActions}
                aria-haspopup="menu"
                className="rounded-full p-1 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <MoreHorizontal size={14} className="text-zinc-500 dark:text-zinc-400" />
              </button>
              {showActions && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowActions(false)}
                  />
                  <div role="menu" className="app-popover-menu absolute bottom-full right-0 z-50 mb-1 w-40 rounded-xl border border-zinc-200 bg-white py-1 shadow-xl dark:border-zinc-800 dark:bg-zinc-900" onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); setShowActions(false); requestAnimationFrame(() => optionsButtonRef.current?.focus()); } }}>
                    <button role="menuitem" onClick={copyText} className="flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                      <Copy size={12} />
                      Copy text
                    </button>
                    {user?.uid === comment.uid && (
                      <button role="menuitem" onClick={remove} className="flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-600 dark:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                        <Trash2 size={12} />
                        Delete
                      </button>
                    )}
                    <button role="menuitem" onClick={report} className="flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-600 dark:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                      <Flag size={12} />
                      Report
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
