// Sends a selected image to Cloudinary, an online image-hosting service, then creates the post.
// The server stores the returned web address, so the image file bypasses the app server.
import React, { useEffect, useState } from "react";
import axios from "axios";
import FileInput from "../inputContainer/fileInput";
import { useSelector } from "react-redux";
import { useNavigate } from "../../hooks/useAppNavigation";
import { useLocation } from "../../hooks/useAppNavigation";
import NavBar from "../navBar/navBar";
import LocationPicker from "../locationPicker/LocationPicker";
import trackAnalyticsEvent from "../../utils/trackAnalyticsEvent";
import geminiRequest from "../../utils/geminiRequest";
export default function NewPost() {
    const navigate = useNavigate();
    const routerLocation = useLocation();
    const assets = "https://res.cloudinary.com/dl5qnhrkx/image/upload/v1705028150/Frink%20Assets/";
    const user = useSelector((state) => state.user);
    const token = useSelector((state) => state.token);
    const mode = useSelector((state) => state.mode);
    const [image, setImage] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [uploadedImageUrl, setUploadedImageUrl] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const [altText, setAltText] = useState("");
    const [visible, setVisible] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [suggestingCaptions, setSuggestingCaptions] = useState(false);
    const [captionTone, setCaptionTone] = useState("warm");
    const [captionSuggestions, setCaptionSuggestions] = useState([]);
    const [errorMessage, setErrorMessage] = useState("");
    const isVideo = Boolean(image && image.type.startsWith("video/"));
    const selectMediaFile = (file) => {
        if (!file) return;
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
            setErrorMessage("Please choose an image or video file.");
            return;
        }
        setErrorMessage("");
        setImage(file);
        setUploadedImageUrl("");
        setAltText("");
        setVisible(false);
    };
    const changeImage = (e) => {
        selectMediaFile(e.target.files?.[0] || null);
    };
    useEffect(() => {
        const handlePaste = (e) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
                if (item.kind === "file" && (item.type.startsWith("image/") || item.type.startsWith("video/"))) {
                    const pastedFile = item.getAsFile();
                    if (pastedFile) {
                        e.preventDefault();
                        selectMediaFile(pastedFile);
                        return;
                    }
                }
            }
        };
        window.addEventListener("paste", handlePaste);
        return () => window.removeEventListener("paste", handlePaste);
    }, []);
    useEffect(() => {
        if (!image) {
            setPreviewUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(image);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);
    const [postValues, setPostValues] = useState(() => ({
        desc: routerLocation.state?.caption || "",
        location: routerLocation.state?.location || "",
    }))
    const uploadSelectedImage = async () => {
        if (uploadedImageUrl) return uploadedImageUrl;
        if (!image) throw new Error("Choose an image or video first.");
        const resourceType = image.type.startsWith("video/") ? "video" : "image";
        const data = new FormData();
        data.append("file", image);
        data.append("upload_preset", "sta9llrw");
        data.append("cloud_name", "dl5qnhrkx");
        const response = await axios.post(`https://api.cloudinary.com/v1_1/dl5qnhrkx/${resourceType}/upload`, data);
        if (typeof response.data.secure_url !== "string") {
            throw new Error("Media upload did not return a URL.");
        }
        setUploadedImageUrl(response.data.secure_url);
        return response.data.secure_url;
    }
    const suggestCaptions = async () => {
        setSuggestingCaptions(true);
        setErrorMessage("");
        try {
            const mediaUrl = image ? await uploadSelectedImage() : undefined;
            const result = await geminiRequest(token, "captions", {
                caption: postValues.desc,
                tone: captionTone,
                ...(mediaUrl ? { mediaUrl } : {}),
            });
            setCaptionSuggestions(result.suggestions);
        } catch (error) {
            setErrorMessage(error.response?.data?.message || error.message || "Unable to suggest captions.");
        } finally {
            setSuggestingCaptions(false);
        }
    }
    const submitPost = async (e) => {
        e.preventDefault();
        if (uploading) return;
        setUploading(true);
        setErrorMessage("");
        try {
            const imageUrl = await uploadSelectedImage();
            const postData = {
                ...postValues,
                img: imageUrl,
                altText: altText.trim(),
            };
            await axios.post(`${process.env.REACT_APP_SERVER}/newpost`, postData, {
                headers: { Authorization: `GATHR ${token}` },
                withCredentials: true
            });
            trackAnalyticsEvent(user?.analyticsConsent, token, "post_created");
            navigate("/home", { replace: true });
        } catch (error) {
            setErrorMessage(error.response?.data?.message || error.message || "Unable to create post. Please try again.");
        } finally {
            setUploading(false);
        }
    }
    return (
        <div className="newPostPage">
            <NavBar />
            <div className="newPost">
                <div className="newPostHeader">
                    {!visible && <button type="button" className="back" aria-label="Choose a different image" disabled={uploading} onClick={() => (setVisible(true))}><i className="material-symbols-outlined" aria-hidden="true">arrow_back</i></button>}
                    <p>Create New Post</p>
                    {!visible && (!uploading ? <button type="button" className="share" onClick={submitPost}>Share</button> : <img src={mode === "light" ? assets + "loadingLight.gif" : assets + "loadingDark.gif"} className="uploading" alt="Uploading post" />)}
                </div>
                {errorMessage && <p role="alert">{errorMessage}</p>}
                <div className={visible ? "inner active" : "inner"}>
                    <div
                        className={`section1${visible ? " active" : ""}${isDragging ? " dragging" : ""}`}
                        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                        onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
                        onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            selectMediaFile(e.dataTransfer?.files?.[0] || null);
                        }}
                    >
                        <FileInput onChange={(e) => changeImage(e)} accept="image/*,video/*" label="Image or Video" />
                        <p className="dropHint">Drag &amp; drop, paste (Ctrl+V), or choose an image or video</p>
                    </div>
                    <div className={visible ? "section2" : "section2 active"}>
                        <div className="postImage">
                            {previewUrl && (isVideo ? (
                                <video src={previewUrl} controls playsInline />
                            ) : (
                                <img src={previewUrl} alt="Selected image preview" />
                            ))}
                        </div>
                        <div className="postdetails">
                            <div className="userDetails">
                                <img src={user.profilePhoto} className="profilePic" alt="" />
                                <p className="username">{user.username}</p>
                            </div>
                            <textarea
                                aria-label="Write a caption"
                                placeholder="Write a caption"
                                className="description"
                                maxLength={500}
                                value={postValues.desc}
                                onChange={(e) => {
                                    setPostValues((prev) => ({ ...prev, desc: e.target.value }));
                                    setCaptionSuggestions([]);
                                }}
                            />
                            <div className="geminiCaptionTools">
                                <label>
                                    Caption tone
                                    <select value={captionTone} onChange={(e) => {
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
                                <button type="button" onClick={suggestCaptions} disabled={suggestingCaptions || uploading}>
                                    {suggestingCaptions ? "Analyzing media..." : "Suggest captions"}
                                </button>
                                <small>Your uploaded media, caption draft, and selected tone are sent to Gemini when requested.</small>
                                {captionSuggestions.map((suggestion, index) => (
                                    <button
                                        type="button"
                                        className="captionSuggestion"
                                        key={`${index}-${suggestion}`}
                                        onClick={() => {
                                            setPostValues((prev) => ({ ...prev, desc: suggestion }));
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
                                    onChange={(e) => setAltText(e.target.value)}
                                    placeholder="Describe this image for people using screen readers"
                                />
                            </label>
                            <LocationPicker
                                value={postValues.location}
                                onChange={(location) => setPostValues((prev) => ({ ...prev, location }))}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}