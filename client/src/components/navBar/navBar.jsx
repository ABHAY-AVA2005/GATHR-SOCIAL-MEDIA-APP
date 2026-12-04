// Shows page links, user search, and the signed-in user's profile shortcut.
// Sharing this bar keeps navigation consistent as users move between pages.
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./navBar.css"
import { useSelector } from "react-redux";
import ThemeSwitch from "../themeSwitch/themeSwitch";
import axios from 'axios';

export default function NavBar(){
    const navigate = useNavigate()
    const mode = useSelector((state)=>state.mode);
    const user = useSelector((state)=>state.user);
    const [compressNav, setCompressNav] = useState(false);
    const [activeSearch, setActiveSearch] = useState(false);
    const [profilePhoto, setProfilePhoto] = useState("/assets/logo.jpeg");
    const [unreadNotifications, setUnreadNotifications] = useState(0);
    useEffect(()=>{
        user && setProfilePhoto(user.profilePhoto);    
    },[user]);
    useEffect(() => {
        if (!token) {
            setUnreadNotifications(0);
            return undefined;
        }
        let cancelled = false;
        let timer;
        const loadUnreadCount = async () => {
            try {
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/notifications`, {
                    headers: { Authorization: `GATHR ${token}` },
                });
                if (!cancelled) setUnreadNotifications(response.data.unreadCount);
            } catch (error) {
                if (!cancelled) console.error("Unable to refresh notification count:", error.message);
            }
            if (!cancelled) timer = setTimeout(loadUnreadCount, 30000);
        };
        loadUnreadCount();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    },[token]);
    const [searchTerm, setSearchTerm] = useState("");
    const [searchResults, setsearchResults]=useState([]);
    const handleSearch = useCallback(async()=>{
        try{
            if (searchTerm!==""){
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/users/searchuser/${encodeURIComponent(searchTerm)}`);
                setsearchResults(response.data);
            } else{
                setsearchResults([]);
            }
        } catch(err){
            setsearchResults([]);
        }
    },[searchTerm]);
    const handleSearchClick = (user)=>{
        navigate(`/profile/${user.username}`);
        toggleSearch();
    }
    useEffect(()=>{
        // Waits briefly after typing before sending a search request to the server.
        // Cancelling the prior timer prevents a request for every individual keystroke.
        const timer = setTimeout(handleSearch, 200);
        return () => clearTimeout(timer);
    },[handleSearch]);
    const toggleSearch = ()=>{
        if(compressNav===activeSearch){
            setActiveSearch(!activeSearch);
            setCompressNav(!compressNav);
        }
    }
    return (
        <div className={compressNav? "navbar compressed" : "navbar"}>
            <div className="upperNav">
                <div className="uppernavDiv">
                    <span className="gathr-wordmark navlogo large">GATHR</span>
                </div>
                {/* <img src={mode==="light"?"./assets/navLogoSmallLight.png":"./assets/darklogo.png"} className="navlogo small"/> */}        
                <div className="uppernavDiv">
                    <i className="material-symbols-outlined">notifications</i>
                    <ThemeSwitch/>
                </div>
            </div>
            <div className="options">
                <div className="logoAndSwitch">
                    <span className="gathr-wordmark navlogo large">GATHR</span>
                    <img src={mode==="light" ? "/assets/navLogoSmallLight.png" : "/assets/darkLogo.png"} className="navlogo small" alt="GATHR logo"/>
                    <ThemeSwitch/>
                </div>
                <button type="button" className="navOptions home" onClick={()=>{navigate("/home")}}>
                    <i className="material-symbols-outlined" aria-hidden="true">Home</i>
                    <p> Home </p>
                </button>            
                <button type="button" className="navOptions search" aria-expanded={activeSearch} aria-controls="navbar-search" onClick={toggleSearch}>
                    <i className="material-symbols-outlined" aria-hidden="true">search</i>
                    <p> Search </p>
                </button> 
                <button type="button" className="navOptions notif" onClick={()=>{
                    setUnreadNotifications(0);
                    navigate("/notifications");
                }}>
                    <i className="material-symbols-outlined" aria-hidden="true">notifications</i>
                    <p> Notifications </p>
                    {unreadNotifications > 0 && <span className="navNotificationCount" aria-label={`${unreadNotifications} unread notifications`}>{unreadNotifications > 99 ? "99+" : unreadNotifications}</span>}
                </button>
                <button type="button" className="navOptions messages" onClick={()=>navigate("/messages")}>
                    <i className="material-symbols-outlined" aria-hidden="true">chat</i>
                    <p> Messages </p>
                </button>
                <div className="navOptions explore">
                    <i className="material-symbols-outlined" aria-hidden="true">explore</i>
                    <p> Explore </p>
                </div>
                <button type="button" className="navOptions gatherPlanner" onClick={()=>navigate("/gather")}>
                    <i className="material-symbols-outlined" aria-hidden="true">event</i>
                    <p> Plan a gathering </p>
                </button>
                <button type="button" className="navOptions newpost" onClick={()=>{navigate("/newpost")}}>
                    <i className="material-symbols-outlined" aria-hidden="true">add</i>
                    <p> New Post </p>
                </button>
                {user?.isModerator && <button type="button" className="navOptions moderation" onClick={()=>navigate("/moderation")}>
                    <i className="material-symbols-outlined" aria-hidden="true">shield</i>
                    <p> Moderation </p>
                </button>}
                <button type="button" className="navOptions prof" onClick={()=>{user ? navigate(`/profile/${user.username}`) : navigate("/")}}>
                    <img src={profilePhoto} alt="profile pic" className="profilePhoto"/>
                    <p> Profile </p>
                </button>            
            </div>
            <div id="navbar-search" className={activeSearch?"searchBox active":"searchBox"} aria-label="Search users" aria-hidden={!activeSearch}>
                <input aria-label="Search users" placeholder="Search" className="searchBoxSearch" type="text" tabIndex={activeSearch ? 0 : -1} onChange={(e)=>{setSearchTerm(e.target.value)}}/>
                <div className="searchresults">
                    {searchResults.map((user)=>(
                        <button type="button" className="searchedUser" key={user._id} tabIndex={activeSearch ? 0 : -1} onClick={()=>handleSearchClick(user)}>
                            <img className="profilePhoto" alt="" src={user.profilePhoto}/>
                            <div className="userdetails">
                                <p className="username">{user.username}</p>
                                <p className="displayname">{user.firstName+" "+user.lastName}</p>
                            </div>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    )
}