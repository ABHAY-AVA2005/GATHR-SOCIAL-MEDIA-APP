// Checks registration details, optionally uploads a picture, and requests email confirmation.
// Uploading the picture separately keeps its file data out of the account request.
import React, { useState } from "react";
import { useNavigate } from 'react-router-dom';
import { useSelector } from "react-redux";
import "../loginPage/loginPage.css";
import "./registerPage.css"
import InputContainer from "../../components/inputContainer/inputContainer";
import FileInput from "../../components/inputContainer/fileInput";
import ThemeSwitch from "../../components/themeSwitch/themeSwitch";
import axios from "axios";
export default function RegisterPage(){ 
    const [loading,setLoading] = useState(false);
    const navigate = useNavigate();
    const mode = useSelector((state)=>state.mode);
    const [errorMsg, setErrorMsg] = useState();
    const [file,setFile] = useState(null);
    const [registerValues,setRegisterValues] = useState({
        email:"",
        password:"",
        confirmPassword:"",
        firstName:"",
        lastName:"",
        username:"",
        date_of_birth:""
    });
    const handleRegisterSubmission=async(e)=>{
        e.preventDefault();
        setLoading(true);
        const data = new FormData();
        data.append("file",file);
        data.append("upload_preset","sta9llrw");
        data.append("cloud_name","dl5qnhrkx");
        if (!registerValues.email || !registerValues.password || !registerValues.confirmPassword 
            || !registerValues.firstName || !registerValues.username || !registerValues.date_of_birth){
            setErrorMsg("Fill all the fields");
            setLoading(false);
            return;
        }
        if (registerValues.password!==registerValues.confirmPassword){
            setErrorMsg("Passwords not matched");
            setLoading(false);
            return;
        }
        if (registerValues.password.length < 8 || !/[A-Z]/.test(registerValues.password) || !/[a-z]/.test(registerValues.password) || !/[0-9]/.test(registerValues.password) || !/[!@#$%^&*]/.test(registerValues.password)) {
            // The server repeats these password checks before it creates an account.
            // Checking here gives immediate feedback but does not replace server validation.
            setErrorMsg("Password should have a minimum of 8 characters, including at least 1 uppercase letter, 1 lowercase letter, 1 numerical digit, and 1 special character");
            setLoading(false);
            return;
        }
        setErrorMsg("");
        const registrationData = { ...registerValues };
        try{
            if (file){
                const imageResponse = await axios.post("https://api.cloudinary.com/v1_1/dl5qnhrkx/image/upload",data);
                const imagelink = imageResponse.data.secure_url;
                registrationData.profilePhoto = imagelink;
            }
            const response=await(axios.post(`${process.env.REACT_APP_SERVER}/register`,registrationData,{withCredentials:true}));
            alert(response.data.message); 
            setLoading(false);
            window.location.href="/";
            alert("Logged In Successfully");
        } catch(err){
            const responseData = err && err.response && err.response.data;
            const message = typeof responseData === "string"
                ? responseData
                : responseData && typeof responseData.message === "string"
                    ? responseData.message
                    : "Internal Server Error 😔";
            setErrorMsg(message);
            setLoading(false);
        }
        setLoading(false);
    }

    return(
        <div className="loginpage registerpage">
            <ThemeSwitch/>
            <div className="logincontent">
                {mode==="light"?
                    <img src="/assets/logo.jpeg" alt="GATHR logo" className="loginPhoto"/>
                    : <img src="/assets/darkLogo.png" alt="GATHR logo" className="loginPhoto"/>
                }                   
                <div className="outerbox">
                    <span className="gathr-wordmark loginLogo">GATHR</span>
                    <p className="registertag">Sign up to see photos and videos from your friends.</p>   
                    <form className="loginForm" onSubmit={handleRegisterSubmission}>
                        <InputContainer type="text" label="First Name *" onChange = {(e)=>setRegisterValues((prev)=>({...prev,firstName: e.target.value.toLowerCase()}))}/>
                        <InputContainer type="text" label="Last Name" onChange = {(e)=>setRegisterValues((prev)=>({...prev,lastName: e.target.value.toLowerCase()}))}/>
                        <InputContainer type="text" label="Username *" onChange = {(e)=>setRegisterValues((prev)=>({...prev,username: e.target.value.toLowerCase()}))}/>
                        <InputContainer type="text" label="Email *" onChange = {(e)=>setRegisterValues((prev)=>({...prev,email: e.target.value.toLowerCase()}))}/>
                        <InputContainer type="password" label="Password *" onChange = {(e)=>setRegisterValues((prev)=>({...prev,password: e.target.value}))}/>
                        <InputContainer type="password" label="Confirm Password *" onChange = {(e)=>setRegisterValues((prev)=>({...prev,confirmPassword: e.target.value}))}/>
                        <InputContainer type="date" label="Date of Birth *" onChange = {(e)=>setRegisterValues((prev)=>({...prev,date_of_birth: e.target.value}))}/>
                        <FileInput accept=".jpg, .png, .jpeg" onChange = {(e)=>setFile(e.target.files[0])} label="Profile Photo"/>              
                        <b role="alert">{errorMsg}</b>
                        {
                            loading ?  <button type="submit" disabled><img src={mode==="light"?"/assets/loading light.gif":"/assets/loading dark.gif"} 
                                                    alt="loading" className="loadingAnimation" draggable="false"/>
                                    </button>
                            : <button type="submit">Signup</button>
                        }                     
                        <p>Have an account? </p>
                        <button type="button" onClick={()=>{navigate("/")}}>Login</button>
                    </form>  
                </div>
            </div>
        </div>
    )
}