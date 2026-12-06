// Sends login details to the server and saves the returned user and login token.
// The token is a server-issued code proving identity; Redux shares it across pages.
import React, { useCallback, useRef, useState } from "react";
import { useNavigate } from "../../hooks/useAppNavigation";
import { useDispatch, useSelector } from "react-redux";
import axios from 'axios';
import { setLogin } from "../../Redux/reducer";
import InputContainer from "../../components/inputContainer/inputContainer";
import ThemeSwitch from "../../components/themeSwitch/themeSwitch";
import GoogleSignInButton from "../../components/googleSignInButton/googleSignInButton";
export default function LoginPage(){ 
    const [loading,setLoading] = useState(false);
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const mode = useSelector((state)=>state.mode);
    const [errorMsg, setErrorMsg] = useState();
    const [signInValues,setSignInValues] = useState({
        email:"",
        password:""
    });
    const googleLoginInProgress = useRef(false);
    const handleSignInSubmission=async(e)=>{
        e.preventDefault();
        setLoading(true);
        if (!signInValues.email || !signInValues.password){
            setErrorMsg("Fill all the fields");
            setLoading(false);
            return;
        }
        setErrorMsg("");
        try{
            const loggedInResponse = await axios.post(
                `${process.env.REACT_APP_SERVER}/login`, signInValues, 
                {
                    withCredentials: true
                }
                );
            const loggedIn = loggedInResponse.data;
            if (loggedIn){
                dispatch(setLogin({
                    user:loggedIn.user,
                    token:loggedIn.token
                }))
            }
            setLoading(false);
            navigate("/home");
        } catch(err){
            const responseData = err && err.response && err.response.data;
            const message = typeof responseData === "string"
                ? responseData
                : responseData && typeof responseData.message === "string"
                    ? responseData.message
                    : "Unable to connect to GATHR. Please make sure the server is running.";
            setErrorMsg(message);
            setLoading(false);
        }
        setLoading(false);
    } 
    const handleGoogleCredential = useCallback(async (credential) => {
        if (googleLoginInProgress.current) {
            return;
        }

        googleLoginInProgress.current = true;
        setLoading(true);
        setErrorMsg("");
        try {
            const response = await axios.post(
                `${process.env.REACT_APP_SERVER}/auth/google`,
                { credential },
                { withCredentials: true }
            );
            const loggedIn = response.data;
            if (!loggedIn || !loggedIn.user || !loggedIn.token) {
                throw new Error("Google sign-in returned an invalid response.");
            }
            dispatch(setLogin({ user: loggedIn.user, token: loggedIn.token }));
            navigate("/home");
        } catch (err) {
            const responseData = err && err.response && err.response.data;
            const message = typeof responseData === "string"
                ? responseData
                : responseData && typeof responseData.message === "string"
                    ? responseData.message
                    : err && err.message === "Google sign-in returned an invalid response."
                        ? err.message
                        : "Google sign-in failed. Please try again.";
            setErrorMsg(message);
        } finally {
            googleLoginInProgress.current = false;
            setLoading(false);
        }
    }, [dispatch, navigate]);
    const handleGoogleError = useCallback((message) => {
        setErrorMsg(message);
    }, []);

    return(
        <div className="loginpage">

            <ThemeSwitch/>
            <div className="logincontent">
                {mode==="light"?
                    <img src="/assets/logo.jpeg" alt="GATHR logo" className="loginPhoto"/>
                    : <img src="/assets/darkLogo.png" alt="GATHR logo" className="loginPhoto"/>
                }                   
                <div className="outerbox">
                    <span className="gathr-wordmark loginLogo">GATHR</span>
                    <form className="loginForm" onSubmit={handleSignInSubmission}>
                        <InputContainer type="email" label="Email" inputProps={{ autoComplete: "email", name: "email" }} onChange = {(e)=>setSignInValues((prev)=>({...prev,email: e.target.value.toLowerCase()}))}/>
                        <InputContainer type="password" label="Password" inputProps={{ autoComplete: "current-password", name: "password" }} onChange = {(e)=>setSignInValues((prev)=>({...prev,password: e.target.value}))}/>
                        <button type="button" className="forgotPasswordLink" onClick={()=>{navigate("/forgot-password")}}>Forgot password?</button>
                        <b role="alert">{errorMsg}</b>
                        {
                            loading ?  <button type="submit" disabled><img src={mode==="light"?"/assets/loading light.gif":"/assets/loading dark.gif"} 
                                                    alt="loading" className="loadingAnimation" draggable="false"/>
                                    </button>
                            : <button type="submit">Login</button>
                        }
                        <div className="loginDivider" aria-hidden="true"><span>or</span></div>
                        <GoogleSignInButton
                            mode={mode}
                            onCredential={handleGoogleCredential}
                            onError={handleGoogleError}
                            disabled={loading}
                        />
                        <p>Don't have an account? </p>
                        <button type="button" onClick={()=>{navigate("/signup")}}>SignUp</button>
                    </form>  
                </div>
            </div>
        </div>
    )
}