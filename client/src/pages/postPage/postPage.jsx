// Loads the post named in the address bar using a login token, a code proving user identity.
// The server checks that code before returning posts from private accounts.
import React, { useState, useEffect } from "react";
import axios from 'axios';
import Post from "../../components/post/post";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import NavBar from "../../components/navBar/navBar";
import './postPage.css';
import usePageMetadata from "../../hooks/usePageMetadata";
export default function PostPage(){
    const [post, setPost] = useState(null);
    const {postId} = useParams();
    const token = useSelector((state)=>state.token);
    const [errorMessage, setErrorMessage] = useState("");
    useEffect(()=>{
        let isCurrentRequest = true;
        const getPost = async()=>{
            setPost(null);
            setErrorMessage("");
            try{
                const config = token
                    ? { headers:{ Authorization: `GATHR ${token}` } }
                    : undefined;
                const response = await axios.get(
                    `${process.env.REACT_APP_SERVER}/${postId}`,
                    config
                );
                if (isCurrentRequest) {
                    setPost(response.data);
                }
            } catch (err) {
                if (isCurrentRequest) {
                    setErrorMessage(
                        err.response && err.response.data && typeof err.response.data.message === "string"
                            ? err.response.data.message
                            : "Unable to load this post."
                    );
                }
            }
        };
        getPost();
        return () => {
            isCurrentRequest = false;
        };
    },[postId,token]);
    const isIndexable = Boolean(
        post &&
        post.userId &&
        post.userId.isSearchable &&
        !post.userId.isPrivate
    );
    usePageMetadata({
        title: isIndexable ? `Post by @${post.userId.username} | GATHR` : "",
        description: isIndexable
            ? (post.desc || `A public post by @${post.userId.username} on GATHR.`)
                .trim()
                .slice(0, 160)
            : "",
        indexable: isIndexable,
        imageUrl: post?.img,
        type: "article",
        canonicalUrl: isIndexable
            ? `${window.location.origin}/posts/${encodeURIComponent(post._id)}`
            : "",
    });
    if (post){
        return(
            <div className="postPage">
                <NavBar/>
                <div className="pageWrapper">
                    <Post post={post}/>
                </div>
            </div>
        )
    } else if (errorMessage) {
        return (
            <div className="postPage">
                <NavBar/>
                <div className="pageWrapper" role="alert">{errorMessage}</div>
            </div>
        );
    } else {
        return (
            <div className="postPage">
                <NavBar/>
                <div className="pageWrapper">Loading post...</div>
            </div>
        );
    }
}