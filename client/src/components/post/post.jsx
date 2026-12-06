// Converts server-provided dates into short labels such as minutes or days ago.
// One formatter keeps the time display consistent on posts and their comments.
import React, { useEffect, useState } from "react";
import { useNavigate } from "../../hooks/useAppNavigation";
import axios from "axios";
import { useSelector } from "react-redux";
import Comments from "../comments/comments";
import SafetyActions from "../safetyActions/safetyActions";
import isVideoMediaUrl from "../../utils/isVideoMediaUrl";
import TranslationControl from "../translationControl/translationControl";
export function convertTime(timeStr) {
    try {
        const dateObject = new Date(timeStr);
        const secondsDifference = (Date.now() - dateObject.getTime()) / 1000;

        // Uses fixed time ranges so labels stay short and easy to compare.
        // Month and year lengths are estimates, not calendar-aware date calculations.
        const minuteThreshold = 60;
        const hourThreshold = 3600;
        const dayThreshold = 86400;
        const weekThreshold = 604800;
        const monthThreshold = 2592000;
        const yearThreshold = 31536000;

        if (secondsDifference < minuteThreshold) {
            return `${Math.floor(secondsDifference)} sec`;
        } else if (secondsDifference < hourThreshold) {
            return `${Math.floor(secondsDifference / 60)} min`;
        } else if (secondsDifference < dayThreshold) {
            return `${Math.floor(secondsDifference / 3600)} h`;
        } else if (secondsDifference < weekThreshold) {
            return `${Math.floor(secondsDifference / 86400)} d`;
        } else if (secondsDifference < monthThreshold) {
            return `${Math.floor(secondsDifference / 604800)} w`;
        } else if (secondsDifference < yearThreshold) {
            return `${Math.floor(secondsDifference / 2592000)} m`;
        } else {
            return `${Math.floor(secondsDifference / 31536000)} y`;
        }
    } catch (error) {
        return "Invalid input";
    }
}

export default function Post(props){
    const post = props.post
    const onDelete = props.onDelete;
    const token = useSelector((state)=>state.token);
    const user = useSelector((state)=>state.user);
    const mode = useSelector((state)=>state.mode);
    const assets = "https://res.cloudinary.com/dl5qnhrkx/image/upload/v1705028150/Frink%20Assets/";
    const userId = user?.id;
    const [currentPost,setCurrentPost] = useState(post);
    const [newComment,setNewComment] = useState("");
    const [isLiked, setIsLiked] = useState(Boolean(userId && currentPost.likes?.[userId]))
    const [commentLoading, setCommentLoading]=useState(false);
    const [comments, setComments]=useState(null);
    const [showComments, setShowComments] = useState(false);
    const [gettingComments, setGettingComments] = useState(false);
    const [moreActive, setMoreActive] = useState(false);
    const [actionError, setActionError] = useState("");
    const navigate = useNavigate();
    const likepost = async()=>{
        if(!token){
            navigate("/")
        } else{
            try{
                setActionError("");
                const response = await axios.patch(`${process.env.REACT_APP_SERVER}/${post._id}/like`,null,{headers: {Authorization: `GATHR ${token}`,},});
                setCurrentPost((prev)=>({...prev,likes:response.data.likes}));
            } catch {
                setActionError("Unable to update like. Please try again.");
            }
        }

    }
    const handlePostComment = async() => {
        if(!token){
            navigate("/")
        } else{
            setCommentLoading(true);
            try{
                setActionError("");
                const response = await axios.patch(`${process.env.REACT_APP_SERVER}/${post._id}/comment`,{comment:newComment},{headers: {Authorization: `GATHR ${token}`,},});
                setCurrentPost((prev)=>({...prev,comments:response.data.comments}));
                getComments();
            } catch {
                setActionError("Unable to post comment. Please try again.");
            }
            setNewComment("");
            setCommentLoading(false);
        }
    }
    const getComments = async() => {
        if (!token) {
            navigate("/");
            return;
        }
        setGettingComments(true);        
        try{
            setActionError("");
            const response=await axios.get(`${process.env.REACT_APP_SERVER}/${post._id}/comments`,{headers: {Authorization: `GATHR ${token}`,},});
            setComments(response.data);            
            setShowComments(true);
        } catch {
            setActionError("Unable to load comments. Please try again.");
        }
        setGettingComments(false);
    }
    const handleViewComments = ()=>{
        if (!comments){
            getComments();
        } else{
            setShowComments(true);
        }
    }
    const handleDelete = ()=>{
        onDelete();
    }
    useEffect(()=>{
        // Rechecks whether the current user liked the post after its data changes.
        // This keeps the heart icon aligned with the latest server response.
        setIsLiked(Boolean(userId && currentPost.likes?.[userId]));
    },[currentPost, userId]);
    return(
        <div className="post">
            <div className="postHeader">
                <div className="userDetails">
                    <img src={currentPost.userId.profilePhoto} alt="profile pic"/>
                    <div className="names">
                        <div className="nameAndTime">
                            <button type="button" className="username" onClick={()=>{navigate(`/profile/${currentPost.userId.username}`)}}>{currentPost.userId.username}</button>
                            <div className="dot"></div>
                            <p className="time">{convertTime(currentPost.createdAt)}</p>
                        </div>
                        <p className="location">{currentPost.location}</p>
                    </div>
                </div>
                <div className="postOptions">
                    <button type="button" className="more" aria-label="Post options" aria-expanded={moreActive} onClick={()=>setMoreActive(!moreActive)}>
                        <i className="material-symbols-outlined" aria-hidden="true">more_vert</i>
                    </button>
                    <div className={moreActive?"options active":"options"}>
                        {userId && String(post.userId._id) === String(userId)
                            ? <button type="button" className="option delete" onClick={handleDelete}>
                                <i className="material-symbols-outlined" aria-hidden="true">delete</i>
                                <p>Delete</p>
                            </button>
                            : <SafetyActions userId={currentPost.userId._id} postId={post._id} compact/>}
                    </div>
                </div>
            </div>
            <div className="postbody">
                {isVideoMediaUrl(post.img) ? (
                    <video
                        src={post.img}
                        controls
                        playsInline
                        preload="metadata"
                        aria-label={currentPost.altText || currentPost.desc || `Video posted by @${currentPost.userId.username}`}
                    />
                ) : (
                    <img
                        src={post.img}
                        alt={currentPost.altText || currentPost.desc || `Photo posted by @${currentPost.userId.username}`}
                        loading="lazy"
                        decoding="async"
                    />
                )}
            </div>
            <div className="postActions">
                <div className="likesAndComments">
                    <button type="button" aria-label={isLiked ? "Unlike post" : "Like post"} aria-pressed={isLiked} onClick={likepost}>
                        <i className={isLiked?"material-symbols-outlined liked":"material-symbols-outlined"} aria-hidden="true">favorite</i>
                    </button>
                    <button type="button" aria-label={`View ${currentPost.comments?.length || 0} comments`} onClick={handleViewComments}>
                        <i className="material-symbols-outlined" aria-hidden="true">mode_comment</i>
                    </button>            
                </div>
                {currentPost.likes && Object.keys(currentPost.likes).length>0 && <p className="likes">{Object.keys(currentPost.likes).length+" likes"}</p>}
                {currentPost.desc!==""&&
                <div className="description">
                    <p className="descriptionText">
                        <span className="username">{currentPost.userId.username}</span>{" "}
                        {currentPost.desc}
                    </p>
                    <TranslationControl text={currentPost.desc}/>
                </div>}
                {!showComments && currentPost.comments && currentPost.comments.length>0 &&
                <div className="viewCommentsDiv">
                    <button type="button" onClick={handleViewComments} className="viewComments">{"view "+currentPost.comments.length+" comments"}</button>
                    {gettingComments && <img src={mode==="light" ? assets+"loadingLight.gif" : assets+"loadingDark.gif"} className="gettingComments" alt="Loading comments"/>}
                </div>}
            </div>            
            {comments && showComments && <div className="comments">
                <div className="viewAndHideComments">
                    <p className="commentsHeading">Comments</p>
                    <button type="button" className="hideComments" onClick={()=>setShowComments(false)}>Hide</button>
                </div>
                {comments.map((comment)=>(<Comments key={comment._id} comment={comment} />))}
            </div>}
            {actionError && <p role="alert">{actionError}</p>}
            <div className="commentField">
                <textarea aria-label="Add a comment" placeholder="Add a comment" onChange={(e) => setNewComment(e.target.value)} value={newComment}></textarea>
                {
                    !commentLoading
                    ?<button type="button" className={newComment.trim()==="" ? "commentPost" : "commentPost active"} onClick={handlePostComment} disabled={newComment.trim()===""}>Post</button>
                    :<button type="button" className="commentPost active" disabled>Loading</button>
                }
            </div>

        </div>
    )
}