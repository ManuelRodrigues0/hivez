import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { listenToAccessiblePost } from "@/services/postAccess";
import { useAuth } from "@/context/AuthContext";
import FeedCard from "@/components/feed/FeedCard";
import type { FeedPost } from "@/components/feed/Feed";
import HivezLoader from "@/components/common/HivezLoader";

export default function PostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [result, setResult] = useState<{ id?: string; viewer?: string; post: FeedPost | null; error?: string }>({ post: null });
  useEffect(() => {
    if (!id || !user) return;
    return listenToAccessiblePost(id, user.uid, (post) => {
      setResult({
        id, viewer:user.uid, post,
        error: post ? undefined : "This post is private, unavailable, or has been deleted."
      });
    });
  }, [id, user]);
  if (authLoading || (user && id && (result.id !== id || result.viewer !== user.uid))) {
    return <HivezLoader fullScreen size="lg" progress={64} label="Loading post" />;
  }
  return (
    <div className="app-page hv-post-detail">
      <header className="app-sticky-header flex items-center gap-3 px-4 py-3">
        <button type="button" aria-label="Back to previous page" className="app-icon-button"
          onClick={() => window.history.length > 1 ? navigate(-1) : navigate("/")}><ArrowLeft size={20} /></button>
        <h1 className="text-base font-semibold">Post</h1>
      </header>
      {user && result.viewer === user.uid && result.post ? <FeedCard key={result.post.id} post={result.post} /> : (
        <section className="mx-auto flex min-h-80 max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
          <h2 className="text-xl font-semibold">Post unavailable</h2>
          <p>{result.error || "Sign in to view this post."}</p>
          <button type="button" className="hv-button" onClick={() => navigate(user ? "/" : "/login")}>{user ? "Back to your feed" : "Sign in"}</button>
        </section>
      )}
    </div>
  );
}
