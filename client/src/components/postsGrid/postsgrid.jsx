// Shows profile posts as square thumbnails that open the selected post.
// This compact grid lets visitors scan a profile without opening each post.
import React, { useState } from "react";
import { useNavigate } from "../../hooks/useAppNavigation";
import isVideoMediaUrl from "../../utils/isVideoMediaUrl";

export default function PostsGrid(props){
    const [hoveredPost, setHoveredPost] = useState(null);
    const posts = Array.isArray(props.posts) ? props.posts : [];
    const navigate = useNavigate();

    return (
        <div className="postsGrid">
            {posts.map((post, index) => (
                <button
                    type="button"
                    className="postsGridCell"
                    key={post._id}
                    aria-label={`Open post: ${Object.keys(post.likes || {}).length} likes, ${post.comments?.length || 0} comments`}
                    onMouseEnter={() => setHoveredPost(index)}
                    onMouseLeave={() => setHoveredPost(null)}
                    onFocus={() => setHoveredPost(index)}
                    onBlur={() => setHoveredPost(null)}
                    onClick={() => navigate(`/posts/${post._id}`)}
                >
                    {isVideoMediaUrl(post.img) ? (
                        <video src={post.img} muted playsInline preload="metadata" className="postPreview" />
                    ) : (
                        <img src={post.img} alt="" className="postPreview" loading="lazy" decoding="async"/>
                    )}
                    {hoveredPost === index && (
                        <div className="likesPreview" aria-hidden="true">
                            <p>{Object.keys(post.likes || {}).length} <span className="material-symbols-outlined">favorite</span></p>
                            <p>{post.comments?.length || 0}<span className="material-symbols-outlined">mode_comment</span></p>
                        </div>
                    )}
                </button>
            ))}
        </div>
    );
}
