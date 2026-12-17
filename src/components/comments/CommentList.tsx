import { useMemo, useState, type ReactNode } from "react";

import CommentCard from "./CommentCard";
import HivezLoader from "../common/HivezLoader";
import type { CommentDoc } from "@/services/comments";

interface Props {
  comments: CommentDoc[];

  loading: boolean;

  postId: string;

  /** Called when the user presses Reply on a comment. */
  onReply?: (comment: CommentDoc) => void;
  onDelete?: (commentId: string) => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

/**
 * Renders comments as a real thread: top-level comments followed by their
 * replies (nested by depth). The flat Firestore listener (createdAt asc) feeds
 * a children map so any new reply appears under its correct parent in realtime.
 */
export default function CommentList({
  comments,
  loading,
  postId,
  onReply,
  onDelete,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const childrenByParent = useMemo(() => {
    const validIds = new Set(comments.map((comment) => comment.id));
    const map = new Map<string, CommentDoc[]>();
    for (const comment of comments) {
      const parentKey = comment.parentId && validIds.has(comment.parentId) ? comment.parentId : "__root__";
      const list = map.get(parentKey) || [];
      list.push(comment);
      map.set(parentKey, list);
    }
    return map;
  }, [comments]);

  const rootComments = childrenByParent.get("__root__") || [];

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <HivezLoader size="sm" progress={54} label="Loading replies" />
      </div>
    );
  }

  if (!comments.length) {
    return (
      <div className="flex flex-1 items-center justify-center text-center text-zinc-500 dark:text-zinc-400">
        <div>
          <p className="text-base font-semibold text-zinc-900 dark:text-white">
            No comments yet
          </p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Add a useful detail or question to start the conversation.
          </p>
        </div>
      </div>
    );
  }

  function renderNode(comment: CommentDoc, depth: number): ReactNode {
    const replies = childrenByParent.get(comment.id) || [];
    return (
      <div key={comment.id}>
        <CommentCard
          comment={comment}
          postId={postId}
          depth={Math.min(depth, 6)}
          replyCount={replies.length}
          onReply={onReply}
          onDelete={onDelete}
          repliesExpanded={expanded.has(comment.id)}
          onToggleReplies={() => setExpanded(current => {
            const next = new Set(current);
            if (next.has(comment.id)) next.delete(comment.id);
            else next.add(comment.id);
            return next;
          })}
        />
        {expanded.has(comment.id) && replies.map((reply) => renderNode(reply, depth + 1))}
      </div>
    );
  }

  return (
    <div className="hv-comment-list min-h-0 flex-1 overflow-y-auto px-3 sm:px-4">
      {hasMore && (
        <button type="button" className="hv-comment-page-load" onClick={onLoadMore} disabled={loadingMore}>
          {loadingMore ? "Loading earlier comments…" : "Load earlier comments"}
        </button>
      )}
      {rootComments.map((comment) => renderNode(comment, 0))}
    </div>
  );
}
