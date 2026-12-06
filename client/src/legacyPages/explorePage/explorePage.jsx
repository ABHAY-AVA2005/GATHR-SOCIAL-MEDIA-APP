// Fetches discoverable public and followed posts from GET /explore using cursor-based pagination.
// Reuses PostsGrid and IntersectionObserver to support smooth infinite scrolling.
import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import NavBar from "../../components/navBar/navBar";
import PostsGrid from "../../components/postsGrid/postsgrid";

export default function ExplorePage() {
  const token = useSelector((state) => state.token);
  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const sentinelRef = useRef(null);

  const loadPage = useCallback(
    async (cursor = null) => {
      if (!token) return;
      if (cursor) setLoadingMore(true);
      else setLoading(true);
      setErrorMessage("");
      try {
        const params = new URLSearchParams({ limit: "12" });
        if (cursor) params.set("cursor", String(cursor));
        const response = await axios.get(`${process.env.REACT_APP_SERVER}/explore?${params.toString()}`, {
          headers: { Authorization: `GATHR ${token}` },
          withCredentials: true,
        });
        const incoming = Array.isArray(response.data?.posts) ? response.data.posts : [];
        setPosts((prev) => (cursor ? [...prev, ...incoming] : incoming));
        setNextCursor(response.data?.nextCursor || null);
      } catch (err) {
        setErrorMessage(err?.response?.data?.message || "Unable to load explore feed.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadPage(null);
  }, [loadPage]);

  useEffect(() => {
    if (!nextCursor || loadingMore || !sentinelRef.current) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadPage(nextCursor);
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [nextCursor, loadingMore, loadPage]);

  return (
    <div className="explorePage">
      <NavBar />
      <main className="exploreContent">
        <h1 className="exploreTitle">Explore</h1>
        {loading ? (
          <p className="exploreStatus">Loading posts...</p>
        ) : errorMessage ? (
          <p className="exploreStatus" role="alert">{errorMessage}</p>
        ) : posts.length === 0 ? (
          <p className="exploreStatus">No posts to explore yet.</p>
        ) : (
          <>
            <PostsGrid posts={posts} />
            {nextCursor && (
              <div ref={sentinelRef} className="exploreStatus" style={{ padding: "16px 0", textAlign: "center" }}>
                {loadingMore ? "Loading more posts..." : ""}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
