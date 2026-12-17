/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useRef, useState } from "react";
import { listenToAccessiblePosts } from "@/services/accessiblePosts";

import HivezLoader from "../common/HivezLoader";
import ThemeVignette from "@/components/appearance/ThemeVignette";
import FeedCard from "./FeedCard";
import type { PostMediaItem } from "./MediaGrid";
import { useAuth } from "@/context/AuthContext";
import { useUserLocation } from "@/context/LocationContext";
import {
  loadFeedBundle,
  rankFeedPosts,
  type FeedContextBundle,
} from "@/services/feedRanking";
import type { LocationSnapshot } from "@/services/location";
import { filterVisiblePosts } from "@/services/privacy";
import type { TimestampLike } from "@/types/timestamp";
import { MessageCircle } from "lucide-react";

export interface FeedPost {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  photoURL: string;
  verified: boolean;
  caption: string;
  mediaUrl: string;
  mediaUrls?: string[];
  mediaItems?: PostMediaItem[];
  mediaType: "image" | "video" | "text";
  likes: number;
  comments: number;
  shares: number;
  reHives?: number;
  saves?: number;
  views?: number;
  impressions?: number;
  confirmations?: number;
  urgency?: number | "normal" | "important" | "urgent";
  postType?: string;
  issueCategory?: string;
  issueCategoryTitle?: string;
  reportStatus?: string;
  createdAt: TimestampLike | null;
  category?: string;
  sensitive?: boolean;
  hashtags?: string[];
  location?: string | null;
  locationSnapshot?: LocationSnapshot | null;
  distanceKm?: number | null;
  issueCommunityId?: string;
}

interface FeedProps {
  category?: string;
  hashtag?: string;
  onCommentClick?: (post: FeedPost) => void;
}

export default function Feed({ category, hashtag, onCommentClick }: FeedProps) {
  const { user, profile } = useAuth();
  const { location } = useUserLocation();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [retry, setRetry] = useState(0);
  const preferences = {
    topics: profile?.preferences?.topics,
    interests: profile?.preferences?.interests,
  };

  // Ranking context reused to rank newly arriving posts without extra reads.
  const bundleRef = useRef<FeedContextBundle | null>(null);
  const postsRef = useRef<FeedPost[]>([]);
  const rerankTimerRef = useRef<number | null>(null);

  const contextKey = [
    category || "",
    hashtag || "",
    user?.uid || "",
    location?.latitude ?? "",
    location?.longitude ?? "",
    JSON.stringify(preferences),
    retry,
  ].join("|");

  // Reuse one context load for the initial feed and later live re-ranking.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setFeedError("");
    loadFeedBundle({ uid: user?.uid, location, category, hashtag, preferences })
      .then(async ({ bundle, recent }) => {
        const visible = await filterVisiblePosts(user?.uid, recent);
        if (!active) return;
        bundleRef.current = bundle;
        const ranked = rankFeedPosts(visible, bundle);
        setPosts(ranked);
        postsRef.current = ranked;
      })
      .catch((error: unknown) => {
        console.error("Failed to load Hivez feed:", error);
        if (active)
          setFeedError("Your feed couldn't be loaded. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  // Real-time layer: ONE listener for the whole feed keeps it live.
  // - edited posts  -> patched in place (ranked position preserved, no flicker)
  // - deleted posts -> removed automatically
  // - new posts     -> merged in with a light local re-rank (debounced, zero extra reads)
  useEffect(() => {
    let active = true;
    const matchesFeed = (post: FeedPost) =>
      !hashtag ||
      post.hashtags?.some((tag) => tag.toLowerCase() === hashtag.toLowerCase());

    const unsubscribe = listenToAccessiblePosts(
      {viewerId:user?.uid,category},
      async (live) => {
        const visibleLive = await filterVisiblePosts(user?.uid, live);
        if (!active) return;

        const liveById = new Map(visibleLive.map((post) => [post.id, post]));
        const current = postsRef.current;
        const currentIds = new Set(current.map((post) => post.id));

        // Patch existing posts with fresh data (keeps their ranked position).
        const next: FeedPost[] = [];
        current.forEach((post) => {
          const fresh = liveById.get(post.id);
          if (!fresh) return; // deleted -> disappears without refresh
          next.push({ ...post, ...fresh });
        });
        setPosts(next);
        postsRef.current = next;

        const hasNewPosts = visibleLive.some(
          (post) => !currentIds.has(post.id) && matchesFeed(post),
        );

        if (hasNewPosts && bundleRef.current) {
          if (rerankTimerRef.current)
            window.clearTimeout(rerankTimerRef.current);
          rerankTimerRef.current = window.setTimeout(() => {
            rerankTimerRef.current = null;
            const bundle = bundleRef.current;
            if (!bundle) return;
            // The snapshot already holds every candidate post, so re-ranking is
            // computed locally - no additional Firestore reads.
            const ranked = rankFeedPosts(visibleLive, bundle);
            setPosts(ranked);
            postsRef.current = ranked;
          }, 900);
        }
      },
      (error) => {
        console.error("Feed listener failed:", error);
      },
    );

    return () => {
      active = false;
      if (rerankTimerRef.current) {
        window.clearTimeout(rerankTimerRef.current);
        rerankTimerRef.current = null;
      }
      unsubscribe();
    };
  }, [category, hashtag, user?.uid]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <HivezLoader size="md" progress={58} label="Loading posts" />
      </div>
    );
  }

  if (feedError)
    return (
      <div className="hv-feed-empty" role="alert">
        <p>{feedError}</p>
        <button
          className="hv-button"
          type="button"
          onClick={() => setRetry((value) => value + 1)}
        >
          Try again
        </button>
      </div>
    );

  if (!posts.length) {
    return (
      <div className="hv-feed-empty">
        <ThemeVignette
          fallback={
            <MessageCircle size={25} strokeWidth={1.4} aria-hidden="true" />
          }
        />
        <h3>
          {category
            ? "Every hive starts somewhere."
            : "There’s room for your story."}
        </h3>
        <p>
          {hashtag
            ? `No posts with #${hashtag} yet.`
            : category
              ? "No posts in this hive yet. Share a concern, an idea, or a little good news."
              : "No posts yet. Your neighbours’ reports and updates will appear here."}
        </p>
      </div>
    );
  }

  return (
    <div className="app-feed">
      {posts.map((post) => (
        <FeedCard key={post.id} post={post} onCommentClick={onCommentClick} />
      ))}
    </div>
  );
}
