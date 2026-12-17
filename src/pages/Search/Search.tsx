import PostActions from "@/components/feed/PostActions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Flame,
  Image as ImageIcon,
  Search as SearchIcon,
  Sparkles,
  User,
  X,
} from "lucide-react";

import HivezLoader from "@/components/common/HivezLoader";
import ExploreGrid from "@/components/search/ExploreGrid";
import { useAuth } from "@/context/AuthContext";
import { useLiveProfiles } from "@/hooks/useLiveProfile";
import type { FeedPost } from "@/components/feed/Feed";
import { getAccessiblePosts, listenToAccessiblePosts } from "@/services/accessiblePosts";
import { filterVisiblePosts, normalizePrivacy, searchUsers, sensitiveContentPreference, type SearchableUser } from "@/services/privacy";
import PageIntro from "@/components/layout/PageIntro";
import "./Explore.css";

const TRENDING_TOPICS = ["Lost Pets", "Road Safety", "Water Leakage", "Street Lights", "Blood Requests"];

export default function SearchPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [queryText, setQueryText] = useState("");
  const [users, setUsers] = useState<SearchableUser[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"top" | "users" | "posts">("top");
  const [discoveryTab, setDiscoveryTab] = useState<"explore" | "topics">("explore");
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | null>(null);
  const searchRunRef = useRef(0);
  const stopAudience = useRef<(() => void) | null>(null);

  const liveProfileIds = useMemo(
    () =>
      [
        ...new Set([
          ...users.map((candidate) => candidate.uid),
          ...posts.map((post) => post.uid || "").filter(Boolean),
        ]),
      ].slice(0, 60),
    [users, posts]
  );
  const liveProfiles = useLiveProfiles(liveProfileIds);
  const visibleUsers = users.filter(candidate => !liveProfiles[candidate.uid] || normalizePrivacy(liveProfiles[candidate.uid]).discoverable);
  const visiblePosts = posts.filter(post => !(post.sensitive && sensitiveContentPreference(profile) === "hide"));
  const searching = Boolean(queryText.trim());

  useEffect(() => {
    return () => {
      searchRunRef.current += 1;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      stopAudience.current?.();
    };
  }, []);

  const performSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim().toLowerCase().replace(/^[#@]+/, "");
      const runId = ++searchRunRef.current;
      stopAudience.current?.();
      stopAudience.current=null;
      if (!trimmed) {
        setUsers([]);
        setPosts([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const [matchedUsers, postsSnapshot] = await Promise.all([
          searchUsers(trimmed, user?.uid, 20),
          getAccessiblePosts({viewerId:user?.uid}),
        ]);

        const candidates = postsSnapshot;
        const visiblePosts = await filterVisiblePosts(user?.uid, candidates);
        const matchedPosts = visiblePosts.filter((post) => {
          const caption = (post.caption || "").toLowerCase();
          const hashtags = (post.hashtags || []).map((tag) => tag.toLowerCase());
          return caption.includes(trimmed) || hashtags.some((tag) => tag === trimmed || tag === `#${trimmed}`);
        });

        if (runId !== searchRunRef.current) return;
        setUsers(matchedUsers);
        setPosts(matchedPosts.slice(0, 30));
        stopAudience.current=listenToAccessiblePosts({viewerId:user?.uid},live=>{
          if(runId !== searchRunRef.current) return;
          setPosts(live.filter(post=>(post.caption || "").toLowerCase().includes(trimmed) || (post.hashtags || []).some(tag=>tag.toLowerCase().replace(/^#/,"")===trimmed.replace(/^#/,""))).slice(0,30));
        },()=>{if(runId===searchRunRef.current)setPosts([]);});
      } catch (err) {
        console.error("Search error:", err);
        if (runId === searchRunRef.current) {
          setUsers([]);
          setPosts([]);
          setError("Search could not load. Please try again.");
        }
      } finally {
        if (runId === searchRunRef.current) setLoading(false);
      }
    },
    [user?.uid]
  );

  function handleQueryChange(value: string) {
    searchRunRef.current += 1;
    stopAudience.current?.();
    stopAudience.current = null;
    setQueryText(value);
    setUsers([]);
    setPosts([]);
    setError("");
    setLoading(Boolean(value.trim()));
    setActiveTab("top");
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (value.trim()) debounceRef.current = window.setTimeout(() => void performSearch(value), 260);
  }

  function clearSearch() {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    stopAudience.current?.();
    searchRunRef.current += 1;
    setQueryText("");
    setUsers([]);
    setPosts([]);
    setActiveTab("top");
    setLoading(false);
    setError("");
    inputRef.current?.focus();
  }

  const hasResults = activeTab === "users" ? visibleUsers.length > 0 : activeTab === "posts" ? visiblePosts.length > 0 : visibleUsers.length > 0 || visiblePosts.length > 0;

  return (
    <div className="app-page app-search-page hv-search-page hv-explore-refined flex flex-col">
      <PageIntro eyebrow="FOLLOW YOUR CURIOSITY" title={<>Find a little <em>common ground.</em></>} description="Discover people, shared concerns, and conversations worth joining."/>
      <div className="app-sticky-header">
        <div className="px-4 pb-3 pt-4">
          <form className="relative hv-explore-search" role="search" onSubmit={event => { event.preventDefault(); if (debounceRef.current) window.clearTimeout(debounceRef.current); void performSearch(queryText); }}>
            <SearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              ref={inputRef}
              type="search"
              value={queryText}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Search people, posts, and hives"
              aria-label="Search people, posts, and hives"
              onKeyDown={event => { if (event.key === "Escape") clearSearch(); }}
              autoComplete="off"
              className="w-full rounded-full border border-transparent bg-zinc-100 py-3 pl-12 pr-12 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-300 dark:bg-zinc-900 dark:text-white dark:focus:border-zinc-700"
            />
            {queryText && (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 transition hover:bg-zinc-200 dark:hover:bg-zinc-800"
                aria-label="Clear search"
              >
                <X size={16} className="text-zinc-500" />
              </button>
            )}
          </form>
        </div>

        {searching ? (
          <div className="flex hv-explore-tabs" aria-label="Search results">
            {(["top", "users", "posts"] as const).map((tab) => (
              <button key={tab} type="button" aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)} className={`app-tab capitalize ${activeTab === tab ? "app-tab-active" : ""}`}>
                {tab}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex px-4 pb-3 hv-explore-tabs" aria-label="Explore views">
            {(["explore", "topics"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDiscoveryTab(tab)}
                aria-pressed={discoveryTab === tab}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-3 py-2 text-xs font-black uppercase tracking-wider transition ${
                  discoveryTab === tab
                    ? "border-[#3d654c] text-[#3d654c] dark:border-[#f2c14e] dark:text-[#f2c14e]"
                    : "border-transparent text-[#1c1d1a]/45 hover:text-[#1c1d1a] dark:text-neutral-500 dark:hover:text-white"
                }`}
              >
                {tab === "explore" ? <Sparkles size={14} /> : <Flame size={14} />}
                {tab}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 hv-explore-content">
        {!searching ? (
          discoveryTab === "explore" ? (
            <ExploreGrid />
          ) : (
            <div className="space-y-6 p-4 hv-explore-topics">
              <section>
                <div className="mb-4 flex items-center gap-2">
                  <Flame size={18} className="text-[#3d654c] dark:text-[#f2c14e]" />
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Trending Hives</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_TOPICS.map((topic) => (
                    <button key={topic} type="button" onClick={() => handleQueryChange(topic)} className="app-secondary-button">
                      <span>{topic}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="app-surface p-4">
                <div className="mb-2 flex items-center gap-2">
                  <User size={18} className="text-zinc-400" />
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Suggested</h2>
                </div>
                <p className="text-sm leading-5 text-zinc-500 dark:text-zinc-400">
                  Search for local reports, people, and community topics. Explore uses real public Hivez posts.
                </p>
              </section>
            </div>
          )
        ) : loading ? (
          <div className="flex items-center justify-center py-20">
            <HivezLoader size="sm" progress={62} label="Searching" />
          </div>
        ) : error ? (
          <div className="app-empty-state" role="alert"><p>{error}</p><button type="button" className="app-secondary-button mt-3" onClick={() => void performSearch(queryText)}>Try again</button></div>
        ) : !hasResults ? (
          <div className="app-empty-state">
            <SearchIcon size={40} className="mb-4 text-zinc-300 dark:text-zinc-600" />
            <p className="text-lg font-semibold">No results found</p>
            <p className="mt-1 text-sm">Try another name, topic, or keyword.</p>
          </div>
        ) : (
          <div>
            {(activeTab === "top" || activeTab === "users") && visibleUsers.length > 0 && (
              <section>
                {activeTab === "top" && <h3 className="app-section-label px-4 py-3">People</h3>}
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {visibleUsers.map((candidate) => {
                    const live = liveProfiles[candidate.uid];
                    const name = live?.displayName || candidate.displayName || candidate.username;
                    const username = live?.username || candidate.username;
                    const photo = live?.photoURL || candidate.photoURL;
                    const bio = live?.bio ?? candidate.bio;
                    const verified = live?.verified ?? candidate.verified;
                    return (
                      <button
                        key={candidate.uid}
                        type="button"
                        onClick={() => navigate(`/profile?uid=${candidate.uid}`)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      >
                        <img
                          src={photo || "https://ui-avatars.com/api/?name=Hivez&background=27272a&color=fff"}
                          alt={username}
                          className="h-11 w-11 flex-shrink-0 rounded-full object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">{name}</span>
                            {verified && <BadgeCheck size={14} className="flex-shrink-0 text-sky-500" />}
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">@{username}</p>
                          {bio && <p className="mt-0.5 truncate text-xs text-zinc-600 dark:text-zinc-400">{bio}</p>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {(activeTab === "top" || activeTab === "posts") && visiblePosts.length > 0 && (
              <section className={activeTab === "top" && visibleUsers.length > 0 ? "border-t border-zinc-200 dark:border-zinc-800" : ""}>
                {activeTab === "top" && <h3 className="app-section-label px-4 py-3">Posts</h3>}
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {visiblePosts.map((post) => {
                    const live = post.uid ? liveProfiles[post.uid] : undefined;
                    const authorName = live?.displayName || post.displayName || post.username;
                    const authorPhoto = live?.photoURL || post.photoURL;
                    const mediaItem = post.mediaItems?.[0];
                    const mediaUrl = mediaItem?.url || post.mediaUrls?.[0] || post.mediaUrl;
                    const isVideo = mediaItem?.type === "video" || post.mediaType === "video";

                    return (
                      <article
                        key={post.id}
                        className="relative flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      >
                        <button type="button" className="absolute inset-0 z-0"
                          aria-label={`Open post by ${authorName}: ${post.caption?.slice(0, 100) || "Community update"}`}
                          onClick={() => navigate(`/post/${post.id}`)} />
                        {mediaUrl ? (
                          <div className={`h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900 ${post.sensitive && sensitiveContentPreference(profile) === "blur" ? "hv-explore-blurred" : ""}`}>
                            {isVideo ? (
                              <video src={mediaUrl} className="h-full w-full object-cover" muted playsInline preload="metadata" disablePictureInPicture />
                            ) : (
                              <img src={mediaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                            )}
                          </div>
                        ) : (
                          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-xl bg-zinc-100 dark:bg-zinc-900">
                            <ImageIcon size={20} className="text-zinc-400" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <img
                              src={authorPhoto || "https://ui-avatars.com/api/?name=Hivez&background=27272a&color=fff"}
                              alt=""
                              className="h-5 w-5 rounded-full object-cover"
                            />
                            <span className="truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">{authorName}</span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-sm text-zinc-900 dark:text-white">{post.caption || "Community update"}</p>
                          <div className="relative z-10 mt-1 w-fit">
                            <PostActions post={post} compact />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
