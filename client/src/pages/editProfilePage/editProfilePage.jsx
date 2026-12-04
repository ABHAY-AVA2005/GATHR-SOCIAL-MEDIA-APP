// Saves account details and handles profile-picture changes through separate requests.
// Separate requests let the server validate text fields and image addresses independently.
import React, { useState } from "react";
import './editProfilePage.css'
import NavBar from "../../components/navBar/navBar";
import { useSelector,useDispatch } from "react-redux";
import { setLogin } from "../../Redux/reducer";
import axios from "axios";
import FileInput from "../../components/inputContainer/fileInput";
export default function EditProfilePage(){
    const dispatch = useDispatch();
    const token = useSelector((state)=>state.token);
    const user = useSelector((state)=>state.user);
    const mode = useSelector((state)=>state.mode);
    const assets = "https://res.cloudinary.com/dl5qnhrkx/image/upload/v1705028150/Frink%20Assets/";
    const [details, setDetails] = useState({
        'username':user.username,
        'bio':user.bio,
        'city':user.city,
        'date_of_birth':user.date_of_birth.split('T')[0],
        'isPrivate':Boolean(user.isPrivate),
        'isSearchable':Boolean(user.isSearchable),
        'analyticsConsent':Boolean(user.analyticsConsent),
    });
    const [file, setFile] = useState(null);
    const [active, setActive]=useState(false);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const updateUser = async()=>{
        try{
            // Fetches the updated account after a successful profile change.
            // Saving it in Redux, the shared client-side store, refreshes visible account details.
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
            alert("Unable to refresh your account.");
        }
    }
    const updateProfile = async(e)=>{
        e.preventDefault();
        try{
            const response = await axios.patch(
                `${process.env.REACT_APP_SERVER}/profile/update-profile`, details, 
                {
                    headers:{ Authorization: `GATHR ${token}` },
                    withCredentials: true
                }
            );
            await updateUser();
            setActive(false);
            alert(response.data)
        } catch {
            alert("Unexpected Error");
        }
    }
    const updateProfilePhoto = async(e)=>{
        e.preventDefault();
        setLoading(true);
        try{
            const data = new FormData();
            data.append("file",file);
            data.append("upload_preset","sta9llrw");
            data.append("cloud_name","dl5qnhrkx");
            if (file){
                const imageResponse = await axios.post("https://api.cloudinary.com/v1_1/dl5qnhrkx/image/upload",data);
                const imagelink = imageResponse.data.secure_url;
                const response = await axios.patch(
                    `${process.env.REACT_APP_SERVER}/profile/update-profile-photo`, { imagelink: imagelink }, 
                    {
                        headers:{ Authorization: `GATHR ${token}` },
                        withCredentials: true
                    }
                );
                updateUser();
                setLoading(false);
                setOpen(false);
                setFile(null);
                alert(response.data);
            } else{
                const imagelink = "https://res.cloudinary.com/dl5qnhrkx/image/upload/v1704699496/Frink%20Assets/default%20user.png"
                const response = await axios.patch(
                    `${process.env.REACT_APP_SERVER}/profile/update-profile-photo`, { imagelink: imagelink }, 
                    {
                        headers:{ Authorization: `GATHR ${token}` },
                        withCredentials: true
                    }
                );
                updateUser();
                setLoading(false);
                setOpen(false);
                setFile(null);
                alert(response.data);
            }
        } catch {
            setOpen(false);
            alert("Unexpected Error");
        }        
    }

    return(
        <div className="editProfilePage">
            <NavBar/>
            <div className="pageWrapper">
                <div className="editProfileHeader">
                    <h2>Edit profile</h2>
                </div>
                <div className="userDetails">
                    <div className="user">
                        <img src={user.profilePhoto} alt="profile pic" className="profilephoto"/>
                        <div className="names">
                            <b className="username">{user.username}</b>
                            <p className="displayName">{user.displayName}</p>
                        </div>
                    </div>
                    <button type="button" onClick={()=>setOpen(true)}>Change photo</button>
                </div>
                {open && <div className="modalWrapper">
                    {!loading ? <div className="changeProfilePhoto">
                        <div className="modalHeader">
                            <p>Change Profile Photo</p>
                            <button type="button" className="closeModal" aria-label="Close photo options" onClick={()=>setOpen(false)}>
                                <span className="material-symbols-outlined" aria-hidden="true">close</span>
                            </button>
                        </div>
                        <div className="changeOptions">
                            <button type="button" className="remove" onClick={updateProfilePhoto}>Remove Current Photo</button>
                            <FileInput accept=".jpg, .png, .jpeg" label="Change Photo" 
                                onChange = {(e)=>{
                                    setFile(e.target.files[0]);
                                }}
                            />
                            <button type="button" onClick={updateProfilePhoto}>Click to Upload</button>
                        </div>                       
                    </div>
                    :<img src={assets+"loadingDark.gif"} className="loading" draggable="false"/>
                    }
                </div>}
                <div className="profileEditField">
                    <b>Username</b>
                    <input value={details.username} 
                        onChange={(e)=>{
                            setDetails((prev)=>({...prev,username:e.target.value.toLowerCase()}))
                            setActive(true)
                        }}
                    />
                </div>
                <div className="profileEditField">
                    <b>Bio</b>
                    <textarea className="Bio" value={details.bio} 
                        onChange={(e)=>{
                            setDetails((prev)=>({...prev,bio:e.target.value}));
                            setActive(true);
                        }}
                    ></textarea>
                </div>
                <div className="profileEditField">
                    <b>City</b>
                    <input value={details.city} 
                        onChange={(e)=>{
                            setDetails((prev)=>({...prev,city:e.target.value}));
                            setActive(true);
                        }}
                    />
                </div>
                <div className="profileEditField">
                    <b>Date of Birth</b>
                    <input type="date" value={details.date_of_birth} 
                        onChange={(e)=>{
                            setDetails((prev)=>({...prev,date_of_birth:e.target.value}));
                            setActive(true);
                        }}
                    />
                </div>
                <div className="profileEditField visibilityField">
                    <label>
                        <input
                            type="checkbox"
                            checked={details.isPrivate}
                            onChange={(e)=>{
                                const isPrivate = e.target.checked;
                                setDetails((prev)=>({
                                    ...prev,
                                    isPrivate,
                                    isSearchable: isPrivate ? false : prev.isSearchable,
                                }));
                                setActive(true);
                            }}
                        />
                        <span>Private profile</span>
                    </label>
                    <p className="fieldHelp">Only approved followers can see your posts.</p>
                    <label>
                        <input
                            type="checkbox"
                            checked={details.isSearchable}
                            disabled={details.isPrivate}
                            onChange={(e)=>{
                                setDetails((prev)=>({...prev,isSearchable:e.target.checked}));
                                setActive(true);
                            }}
                        />
                        <span>Allow search engines to index my public profile and posts</span>
                    </label>
                    <p className="fieldHelp">Your profile must be public. Private accounts are never indexed.</p>
                    <label>
                        <input
                            type="checkbox"
                            checked={details.analyticsConsent}
                            onChange={(e)=>{
                                setDetails((prev)=>({...prev,analyticsConsent:e.target.checked}));
                                setActive(true);
                            }}
                        />
                        <span>Share anonymous usage data</span>
                    </label>
                    <p className="fieldHelp">Optional. Only daily aggregate event counts are stored for up to 90 days. Message text and post content are never collected.</p>
                </div>
                <div className="buttonWrapper">
                    <button onClick={updateProfile} className="submit" disabled={!active}>Save</button>
                </div>
            </div>
        </div>
    )
}