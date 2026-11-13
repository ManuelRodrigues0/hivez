import { doc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import type { FeedPost } from "@/components/feed/Feed";
import { canUserAccessPost } from "@/services/privacy";
import { blockIdFor } from "@/services/blocks";

/** Shared post references always resolve against the current post and audience. */
export function listenToAccessiblePost(
  postId: string,
  viewerId: string | undefined,
  next: (post: FeedPost | null) => void,
  authorHint?: string,
  error?: (error:Error)=>void,
) {
  if (!viewerId) { next(null); return () => {}; }
  let active = true;
  let revision = 0;
  let authorId = "";
  let denied = false;
  let loaded = false;
  let value: FeedPost | null = null;
  let stopPost: Unsubscribe = () => {};
  let stopDependencies: Unsubscribe[] = [];
  const check = async () => {
    const current = ++revision;
    if (!value) { if(loaded && active) next(null); return; }
    const candidate = value;
    try {
      const allowed = await canUserAccessPost(viewerId, candidate);
      if (active && current === revision) next(allowed ? candidate : null);
    } catch { if (active && current === revision) next(null); }
  };
  const changed = () => {
    if (!active) return;
    if (denied) subscribePost();
    else void check();
  };
  const watchAuthor = (uid: string) => {
    if (!uid || uid === authorId) return;
    authorId = uid;
    stopDependencies.forEach(stop => stop());
    stopDependencies = [onSnapshot(doc(db,"users",uid),changed,() => next(null))];
    if (uid !== viewerId) {
      stopDependencies.push(onSnapshot(doc(db,"follows",`${viewerId}_${uid}`),changed,() => next(null)));
      stopDependencies.push(onSnapshot(doc(db,"blocks",blockIdFor(viewerId,uid)),changed,() => next(null)));
    }
  };
  function subscribePost() {
    stopPost(); denied = false; loaded = false;
    stopPost = onSnapshot(doc(db,"posts",postId), snap => {
      value = snap.exists() ? { ...snap.data(), id:snap.id } as FeedPost : null;
      loaded = true;
      if (value?.uid) watchAuthor(value.uid);
      void check();
    }, issue => { denied = true; loaded = true; value = null; revision++; if(active) {next(null); if(issue.code !== "permission-denied") error?.(issue);} });
  }
  if (authorHint) watchAuthor(authorHint);
  subscribePost();
  return () => { active=false; revision++; stopPost(); stopDependencies.forEach(stop=>stop()); };
}
