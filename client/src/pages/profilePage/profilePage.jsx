// Shows the account owner's profile or a visitor's view using server visibility data.
// This hides private posts unless the current viewer has permission to see them.
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import './profilePage.css';
import NavBar from "../../components/navBar/navBar";
import { setLogin } from "../../Redux/reducer";
import PostsGrid from "../../components/postsGrid/postsgrid";
import usePageMetadata from "../../hooks/usePageMetadata";
import SafetyActions from "../../components/safetyActions/safetyActions";
import trackAnalyticsEvent from "../../utils/trackAnalyticsEvent";

export default function ProfilePage(){
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const {username} = useParams();
    const user = useSelector((state)=>state.user);
    const token = useSelector((state)=>state.token);
    const [userProfile,setUserProfile] = useState(null);
    const [profileError, setProfileError] = useState("");
    const logout = () => {
        setUserProfile(null);
        dispatch(setLogin({
            user:null,
            token:null
        }));
        navigate("/");
    }
    const getFollowersAndFollowings = async(userProfile, type)=>{
        // Stops navigation when the loaded profile says this viewer cannot see the list.
        // The server checks permission again and does not trust this browser-side decision.
        const canViewList = !userProfile.isPrivate || userProfile.isFollowing || userProfile.id === user?.id;
        if (user && user.id && token && canViewList){
                navigate(`/profile/${userProfile.username}/${type}`)
        } else {
            setProfileError("Follow this private account to view its followers and following.");
        }
    }
    const follow = async () => {
        if (user && user.id && token) {
            try {
                await axios.patch(
                    `${process.env.REACT_APP_SERVER}/users/follow/${user.id}/${userProfile.id}`,
                    {
                        id: user.id
                    },
                    {
                        headers: { Authorization: `GATHR ${token}` }
                    }
                );
                getUserProfile();
                updateUser();
            } catch {
                setProfileError("Unable to update follow status.");
            }
        } else {
            navigate("/");
        }
    };
    const updateUser = async()=>{
        try{
            const response = await axios.post(`${process.env.REACT_APP_SERVER}/updateuser`,
                {
                    id:user.id
                },
                {
                    headers: { Authorization: `GATHR ${token}` }
                }
            )
            const data = response.data;
            if (data){
                dispatch(setLogin({
                    user:data.user,
                    token:data.token
                }))
            }
        } catch {
            setProfileError("Unable to refresh your account.");
        }
    }
    const getUserProfile = async() =>{
        if (user && user.username === username){
            setUserProfile(user);
        } else{
            try{
                setProfileError("");
                const config = token
                    ? { headers: { Authorization: `GATHR ${token}` } }
                    : undefined;
                const response = await axios.get(
                    `${process.env.REACT_APP_SERVER}/users/${encodeURIComponent(username)}`,
                    config
                );
                setUserProfile(response.data);
            } catch(err){
                setProfileError(
                    err.response && typeof err.response.data === "string"
                        ? err.response.data
                        : err.response && err.response.data && err.response.data.message
                            ? err.response.data.message
                            : "Unable to load this profile."
                );
            }
        }
    }
    useEffect(()=>{
        getUserProfile();
        trackAnalyticsEvent(user?.analyticsConsent, token, "profile_viewed");
    },[username,token,user?.analyticsConsent]);

    const isIndexable = Boolean(
        userProfile &&
        userProfile.username === username &&
        userProfile.isSearchable &&
        !userProfile.isPrivate
    );
    const profileTitle = isIndexable
        ? `${userProfile.displayName} (@${userProfile.username}) | GATHR`
        : "";
    const profileDescription = isIndexable
        ? (userProfile.bio || `View public posts from ${userProfile.displayName} on GATHR.`)
            .trim()
            .slice(0, 160)
        : "";
    usePageMetadata({
        title: profileTitle,
        description: profileDescription,
        indexable: isIndexable,
        imageUrl: userProfile?.profilePhoto,
        type: "profile",
        canonicalUrl: isIndexable
            ? `${window.location.origin}/profile/${encodeURIComponent(username)}`
            : "",
    });

    if (user && userProfile && user.username === userProfile.username){
        return(
            <div className="profilepage">
                <NavBar/>
                <div className="wrapper">
                    <div className="profile">
                        {user && 
                        <div className="profileHeader">
                            <img src={user.profilePhoto} className="profilePageProfilePhoto" alt="profile pic"/>
                            <div className="profileDetails">
                                <div className="row">
                                    <img src={user.profilePhoto} className="profilePageProfilePhoto small" alt="profile pic"/>
                                    <div className="innerRow">
                                        <p className="username">{user.username}</p>
                                        <div className="buttons">
                                            <button onClick={()=>navigate("/acoounts/edit")}>Edit profile</button>
                                            <button className="logout" onClick={logout}>Log Out</button>
                                        </div>
                                        
                                    </div>
                                </div>
                                <div className="row countsRow">
                                    <div className="counts">
                                        <p className="count">{user.posts}</p>
                                        <p className="field">posts</p>
                                    </div>
                                    <button type="button" className="counts" onClick={() => getFollowersAndFollowings(user,"followers")}>
                                        <p className="count" >{user.followers}</p>
                                        <p className="field">followers</p>
                                    </button>
                                    <button type="button" className="counts" onClick={() => getFollowersAndFollowings(user,"following")}>
                                        <p className="count">{user.followings}</p>
                                        <p className="field">following</p>
                                    </button>
                                </div>
                                <div className="row">
                                    <p className="displayname">{user.displayName}</p>
                                    <p>{user.bio}</p>
                                </div>
                            </div>
                        </div>}
                        <PostsGrid posts={user.userPosts}/>
                    </div>
                </div>
            </div>
        )
    } else if (userProfile){
        return(
            <div className="profilepage">
                <NavBar/>
                <div className="wrapper">
                    <div className="profile otherUser">
                        {userProfile?.isBlocked
                            ? <div className="blockedAccount">
                                <h2>Profile unavailable</h2>
                                <p>{userProfile.isBlockedByViewer ? "You blocked this account." : "This account is unavailable to you."}</p>
                                <SafetyActions
                                    userId={userProfile.id}
                                    initialBlocked={userProfile.isBlockedByViewer}
                                    onBlockChange={(blocked) => {
                                        if (blocked) {
                                            setUserProfile((current) => ({ ...current, isBlocked: true, isBlockedByViewer: true }));
                                        } else {
                                            getUserProfile();
                                        }
                                    }}
                                />
                            </div>
                            : userProfile &&
                        <div className="profileHeader">
                            <img src={userProfile.profilePhoto} className="profilePageProfilePhoto" alt="profile pic"/>
                            <div className="profileDetails">
                                <div className="row">
                                    <img src={userProfile.profilePhoto} className="profilePageProfilePhoto small" alt="profile pic"/>
                                    <div className="innerRow">
                                        <p className="username">{userProfile.username}</p>
                                        {
                                            userProfile.isFollowing 
                                                ? <button type="button" onClick={follow}>Unfollow</button>
                                                : userProfile.isRequested 
                                                    ? <button type="button" disabled>Requested</button>
                                                    : <button type="button" className="follow" onClick={follow}>Follow</button>
                                        }
                                        <SafetyActions
                                            userId={userProfile.id}
                                            initialMuted={userProfile.isMuted}
                                            onBlockChange={(blocked) => {
                                                if (blocked) {
                                                    setUserProfile((current) => ({ ...current, isBlocked: true, isBlockedByViewer: true }));
                                                } else {
                                                    getUserProfile();
                                                }
                                            }}
                                        />
                                    </div>
                                </div>
                                <div className="row countsRow">
                                    <div className="counts">
                                        <p className="count">{userProfile.posts}</p>
                                        <p className="field">posts</p>
                                    </div>
                                    <button type="button" className="counts" onClick={() => getFollowersAndFollowings(userProfile,"followers")}>
                                        <p className="count">{userProfile.followers}</p>
                                        <p className="field">followers</p>
                                    </button>
                                    <button type="button" className="counts" onClick={() => getFollowersAndFollowings(userProfile,"following")}>
                                        <p className="count">{userProfile.followings}</p>
                                        <p className="field">following</p>
                                    </button>
                                </div>
                                <div className="row">
                                    <p className="displayname">{userProfile.displayName}</p>
                                    <p>{userProfile.bio}</p>
                                </div>
                            </div>
                        </div>}
                        {!userProfile.isBlocked && (!userProfile.isPrivate || userProfile.isFollowing)
                        ? <div>
                        {<PostsGrid posts={userProfile.profileposts}/>}
                        </div>                    
                        : !userProfile.isBlocked && <div>This account is Private</div>}
                        {profileError && <p role="alert">{profileError}</p>}
                    </div>
                </div>
            </div>
        )
    } else if (profileError) {
        return (
            <div className="profilepage">
                <NavBar/>
                <div className="wrapper">
                    <p role="alert">{profileError}</p>
                </div>
            </div>
        );
    }
}