// Loads the signed-in user's feed, a list of recent posts, and shows its loading or errors.
// Removing deleted posts from this list avoids reloading all of its contents.
import React, { useEffect } from "react";
import { useState } from "react";
import { useSelector } from "react-redux";
import "./homepage.css";
import NavBar from "../../components/navBar/navBar";
import Post from "../../components/post/post";
import axios from 'axios'
import Recommendations from "../../components/recommendations/recommendations";
import trackAnalyticsEvent from "../../utils/trackAnalyticsEvent";

export default function HomePage(){
    const[feed,setFeed] = useState(null);
    const [feedError, setFeedError] = useState("");
    const token = useSelector((state)=>state.token);
    const user = useSelector((state)=>state.user);
    const getFeed = async()=>{
        try{
            const response = await axios.get(`${process.env.REACT_APP_SERVER}/feed`,{headers: { Authorization: `GATHR ${token}` }});
            setFeed(response.data);
            setFeedError("");
        } catch(err){
            setFeedError(
                err.response && err.response.data && typeof err.response.data.message === "string"
                    ? err.response.data.message
                    : "Unable to load your feed."
            );
        }
    }
    useEffect(()=>{
        getFeed();
        trackAnalyticsEvent(user?.analyticsConsent, token, "feed_viewed");
    },[token,user?.analyticsConsent])
    const deletePost = async(postId)=>{
        try{
            await axios.delete(`${process.env.REACT_APP_SERVER}/${postId}/delete`,{headers: { Authorization: `GATHR ${token}` }});
            setFeed((currentFeed) => currentFeed.filter(post => post._id !== postId));
        } catch(err){
            setFeedError("Unable to delete this post.");
        }
    }
    if (feedError) {
        return (
            <div className="homepage">
                <NavBar/>
                <div className="outerDiv" role="alert">{feedError}</div>
            </div>
        );
    }
    if (feed === null) {
        return (
            <div className="homepage">
                <NavBar/>
                <div className="outerDiv">Loading feed...</div>
            </div>
        );
    }
    if (feed && feed.length>0){
        return(
            <div className="homepage">
                <NavBar/>
                <div className="outerDiv">
                    <div className="innerDiv">
                        {
                            feed && (feed.length>2 ? 
                            <div className="feed">
                                {feed.slice(0,2).map((post)=>(<Post key={post._id} post={post} onDelete={()=>deletePost(post._id)}/>))}
                                <Recommendations class="smallScreen"/>
                                {feed.slice(2).map((post)=>(<Post key={post._id} post={post} onDelete={()=>deletePost(post._id)}/>))}
                            </div> : 
                            feed.length>0 && <div className="feed">
                                {feed.map((post)=>(<Post key={post._id} post={post} onDelete={()=>deletePost(post._id)}/>))}
                                <Recommendations class="smallScreen"/>
                            </div>
                            )
                        }
                        <Recommendations class="largeScreen"/>
                    </div>
                </div>          
            </div>
        )
    } else if(feed&&feed.length<1){
        return(
            <div className="homepage">
                <NavBar/>
                <div className="outerDiv newUser">
                    <h1>Follow people to get posts from them</h1>
                    <Recommendations/>
                </div>
            </div>
        )
    }
}