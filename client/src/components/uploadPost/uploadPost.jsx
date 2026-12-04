// Sends a selected image to Cloudinary, an online image-hosting service, then creates the post.
// The server stores the returned web address, so the image file bypasses the app server.
import React, { useEffect, useState } from "react";
import axios from "axios";
import './uploadPost.css';
import FileInput from "../inputContainer/fileInput";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import NavBar from "../navBar/navBar";
import trackAnalyticsEvent from "../../utils/trackAnalyticsEvent";
import geminiRequest from "../../utils/geminiRequest";
export default function NewPost(){
    const navigate = useNavigate();
    const routerLocation = useLocation();
    const assets = "https://res.cloudinary.com/dl5qnhrkx/image/upload/v1705028150/Frink%20Assets/";
    const user = useSelector((state)=>state.user);
    const token = useSelector((state)=>state.token);
    const mode = useSelector((state)=>state.mode);
    const [image,setImage]=useState(null);
    const [previewUrl,setPreviewUrl]=useState(null);
    const [uploadedImageUrl,setUploadedImageUrl]=useState("");
    const [altText,setAltText]=useState("");
    const [visible,setVisible]=useState(true);
    const [uploading,setUploading]=useState(false);
    const [suggestingAltText,setSuggestingAltText]=useState(false);
    const [suggestingCaptions,setSuggestingCaptions]=useState(false);
    const [captionTone,setCaptionTone]=useState("warm");
    const [captionSuggestions,setCaptionSuggestions]=useState([]);
    const [errorMessage,setErrorMessage]=useState("");
    const changeImage = (e)=>{
        setImage(e.target.files?.[0] || null);
        setUploadedImageUrl("");
        setAltText("");
        setVisible(false);
    }
    useEffect(() => {
        if (!image) {
            setPreviewUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(image);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);
    const [postValues, setPostValues]=useState(()=>({
        desc:routerLocation.state?.caption || "",
        location:routerLocation.state?.location || "",
    }))
    const uploadSelectedImage = async()=>{
        if(uploadedImageUrl) return uploadedImageUrl;
        if(!image) throw new Error("Choose an image first.");
        const data = new FormData();
        data.append("file",image);
        data.append("upload_preset","sta9llrw");
        data.append("cloud_name","dl5qnhrkx");
        const response = await axios.post("https://api.cloudinary.com/v1_1/dl5qnhrkx/image/upload",data);
        if(typeof response.data.secure_url !== "string"){
            throw new Error("Image upload did not return an image URL.");
        }
        setUploadedImageUrl(response.data.secure_url);
        return response.data.secure_url;
    }
    const suggestAltText = async()=>{
        setSuggestingAltText(true);
        setErrorMessage("");
        try{
            const imageUrl = await uploadSelectedImage();
            const result = await geminiRequest(token,"alt-text",{imageUrl});
            setAltText(result.altText);
        }catch(error){
            setErrorMessage(error.response?.data?.message || error.message || "Unable to suggest alt text.");
        }finally{
            setSuggestingAltText(false);
        }
    }
    const suggestCaptions = async()=>{
        setSuggestingCaptions(true);
        setErrorMessage("");
        try{
            const result = await geminiRequest(token,"captions",{
                caption:postValues.desc,
                tone:captionTone,
            });
            setCaptionSuggestions(result.suggestions);
        }catch(error){
            setErrorMessage(error.response?.data?.message || "Unable to suggest captions.");
        }finally{
            setSuggestingCaptions(false);
        }
    }
    const submitPost = async(e)=>{
        e.preventDefault();
        if(uploading || suggestingAltText) return;
        setUploading(true);
        setErrorMessage("");
        try{
            const imageUrl = await uploadSelectedImage();
            const postData = {
                ...postValues,
                img:imageUrl,
                altText:altText.trim(),
            };
            await axios.post(`${process.env.REACT_APP_SERVER}/newpost`, postData, {
                headers: { Authorization: `GATHR ${token}` },
                withCredentials: true
            });
            trackAnalyticsEvent(user?.analyticsConsent, token, "post_created");
            navigate("/home", { replace: true });
        } catch(error) {
            setErrorMessage(error.response?.data?.message || error.message || "Unable to create post. Please try again.");
        } finally{
            setUploading(false);
        }
    }
    return(
        <div className="newPostPage">
            <NavBar/>
            <div className="newPost">
                <div className="newPostHeader">
                    {!visible&&<button type="button" className="back" aria-label="Choose a different image" disabled={suggestingAltText || uploading} onClick={()=>(setVisible(true))}><i className="material-symbols-outlined" aria-hidden="true">arrow_back</i></button>}
                    <p>Create New Post</p>
                    {!visible && (!uploading ? <button type="button" className="share" disabled={suggestingAltText} onClick={submitPost}>Share</button> : <img src={mode==="light" ? assets+"loadingLight.gif" : assets+"loadingDark.gif"} className="uploading" alt="Uploading post"/>)}
                </div>
                {errorMessage && <p role="alert">{errorMessage}</p>}
                <div className={visible?"inner active":"inner"}>
                    <div className={visible ? "section1 active" : "section1"}>             
                        <FileInput onChange={(e)=>changeImage(e)} accept=".jpg, .png, .jpeg"/>
                    </div>
                    <div className={visible ? "section2" : "section2 active"}>
                        <div className="postImage">
                            {previewUrl && <img src={previewUrl} alt="Selected image preview"/>}
                        </div>
                        <div className="postdetails">
                            <div className="userDetails">
                                <img src={user.profilePhoto} className="profilePic" alt=""/>
                                <p className="username">{user.username}</p>
                            </div>
                            <textarea
                                aria-label="Write a caption"
                                placeholder="Write a caption"
                                className="description"
                                maxLength={500}
                                value={postValues.desc}
                                onChange={(e)=>{
                                    setPostValues((prev)=>({...prev,desc:e.target.value}));
                                    setCaptionSuggestions([]);
                                }}
                            />
                            <div className="geminiCaptionTools">
                                <label>
                                    Caption tone
                                    <select value={captionTone} onChange={(e)=>{
                                        setCaptionTone(e.target.value);
                                        setCaptionSuggestions([]);
                                    }}>
                                        <option value="warm">Warm</option>
                                        <option value="playful">Playful</option>
                                        <option value="thoughtful">Thoughtful</option>
                                        <option value="concise">Concise</option>
                                        <option value="witty">Witty</option>
                                    </select>
                                </label>
                                <button type="button" onClick={suggestCaptions} disabled={suggestingCaptions}>
                                    {suggestingCaptions ? "Thinking..." : "Suggest captions"}
                                </button>
                                <small>Only your caption draft and selected tone are sent when requested.</small>
                                {captionSuggestions.map((suggestion,index)=>(
                                    <button
                                        type="button"
                                        className="captionSuggestion"
                                        key={`${index}-${suggestion}`}
                                        onClick={()=>{
                                            setPostValues((prev)=>({...prev,desc:suggestion}));
                                            setCaptionSuggestions([]);
                                        }}
                                    >
                                        Use: {suggestion}
                                    </button>
                                ))}
                            </div>
                            <label className="altTextEditor">
                                Image description (alt text)
                                <textarea
                                    value={altText}
                                    maxLength={300}
                                    onChange={(e)=>setAltText(e.target.value)}
                                    placeholder="Describe this image for people using screen readers"
                                />
                            </label>
                            <button
                                type="button"
                                className="suggestAltText"
                                onClick={suggestAltText}
                                disabled={!image || suggestingAltText || uploading}
                            >
                                {suggestingAltText ? "Describing image..." : "Suggest alt text with Gemini"}
                            </button>
                            <small className="altTextPrivacy">This uploads your image and sends it to Gemini only when you request a suggestion. Review and edit the result.</small>
                            <input placeholder="Add location" className="location" onChange={(e)=>setPostValues((prev)=>({...prev,location:e.target.value}))}/>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}