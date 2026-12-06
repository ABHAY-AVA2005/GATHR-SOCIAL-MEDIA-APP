// Validates account registration fields and submits new accounts to POST /register.
// Persists non-sensitive draft fields in sessionStorage so page refreshes do not clear user input.
import React, { useEffect, useState } from "react";
import { useNavigate } from "../../hooks/useAppNavigation";
import { useSelector } from "react-redux";
import InputContainer from "../../components/inputContainer/inputContainer";
import ThemeSwitch from "../../components/themeSwitch/themeSwitch";
import axios from "axios";

const REGISTER_DRAFT_KEY = "gathr_register_draft";

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const mode = useSelector((state) => state.mode);
  const [errorMsg, setErrorMsg] = useState();
  const [registerValues, setRegisterValues] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    username: "",
  });

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(REGISTER_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setRegisterValues((prev) => ({
          ...prev,
          email: parsed.email || "",
          firstName: parsed.firstName || "",
          username: parsed.username || "",
        }));
      }
    } catch {
      // Ignore storage errors in restricted browser contexts.
    }
  }, []);

  useEffect(() => {
    try {
      const { email, firstName, username } = registerValues;
      sessionStorage.setItem(
        REGISTER_DRAFT_KEY,
        JSON.stringify({ email, firstName, username })
      );
    } catch {
      // Ignore storage errors in restricted browser contexts.
    }
  }, [registerValues.email, registerValues.firstName, registerValues.username]);

  const handleRegisterSubmission = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (
      !registerValues.email ||
      !registerValues.password ||
      !registerValues.confirmPassword ||
      !registerValues.firstName ||
      !registerValues.username
    ) {
      setErrorMsg("Fill all the fields");
      setLoading(false);
      return;
    }
    if (registerValues.firstName.trim().length < 2 || registerValues.firstName.trim().length > 50) {
      setErrorMsg("First Name must be between 2 and 50 characters.");
      setLoading(false);
      return;
    }
    if (!/^[a-z0-9_.]{5,20}$/.test(registerValues.username.trim())) {
      setErrorMsg("Username must be 5–20 characters (lowercase letters, numbers, _ or .).");
      setLoading(false);
      return;
    }
    if (registerValues.password !== registerValues.confirmPassword) {
      setErrorMsg("Passwords not matched");
      setLoading(false);
      return;
    }
    if (
      registerValues.password.length < 8 ||
      !/[A-Z]/.test(registerValues.password) ||
      !/[a-z]/.test(registerValues.password) ||
      !/[0-9]/.test(registerValues.password) ||
      !/[!@#$%^&*]/.test(registerValues.password)
    ) {
      setErrorMsg(
        "Password should have a minimum of 8 characters, including at least 1 uppercase letter, 1 lowercase letter, 1 numerical digit, and 1 special character"
      );
      setLoading(false);
      return;
    }

    setErrorMsg("");
    try {
      const response = await axios.post(
        `${process.env.REACT_APP_SERVER}/register`,
        { ...registerValues },
        { withCredentials: true }
      );
      try {
        sessionStorage.removeItem(REGISTER_DRAFT_KEY);
      } catch {
        // Ignore storage errors.
      }
      alert(response.data.message);
      setLoading(false);
      navigate("/");
    } catch (err) {
      const responseData = err && err.response && err.response.data;
      const message =
        typeof responseData === "string"
          ? responseData
          : responseData && typeof responseData.message === "string"
            ? responseData.message
            : "Internal Server Error 😔";
      setErrorMsg(message);
      setLoading(false);
    }
  };

  return (
    <div className="loginpage registerpage">
      <ThemeSwitch />
      <div className="logincontent">
        {mode === "light" ? (
          <img src="/assets/logo.jpeg" alt="GATHR logo" className="loginPhoto" />
        ) : (
          <img src="/assets/darkLogo.png" alt="GATHR logo" className="loginPhoto" />
        )}
        <div className="outerbox">
          <span className="gathr-wordmark loginLogo">GATHR</span>
          <p className="registertag">Sign up to see photos and videos from your friends.</p>
          <form className="loginForm" onSubmit={handleRegisterSubmission}>
            <InputContainer
              type="text"
              label="First Name *"
              inputProps={{ value: registerValues.firstName }}
              onChange={(e) =>
                setRegisterValues((prev) => ({ ...prev, firstName: e.target.value.toLowerCase() }))
              }
            />
            <InputContainer
              type="text"
              label="Username *"
              inputProps={{ value: registerValues.username }}
              onChange={(e) =>
                setRegisterValues((prev) => ({ ...prev, username: e.target.value.toLowerCase() }))
              }
            />
            <InputContainer
              type="text"
              label="Email *"
              inputProps={{ value: registerValues.email }}
              onChange={(e) =>
                setRegisterValues((prev) => ({ ...prev, email: e.target.value.toLowerCase() }))
              }
            />
            <InputContainer
              type="password"
              label="Password *"
              inputProps={{ value: registerValues.password }}
              onChange={(e) =>
                setRegisterValues((prev) => ({ ...prev, password: e.target.value }))
              }
            />
            <InputContainer
              type="password"
              label="Confirm Password *"
              inputProps={{ value: registerValues.confirmPassword }}
              onChange={(e) =>
                setRegisterValues((prev) => ({ ...prev, confirmPassword: e.target.value }))
              }
            />
            <b role="alert">{errorMsg}</b>
            {loading ? (
              <button type="submit" disabled>
                <img
                  src={mode === "light" ? "/assets/loading light.gif" : "/assets/loading dark.gif"}
                  alt="loading"
                  className="loadingAnimation"
                  draggable="false"
                />
              </button>
            ) : (
              <button type="submit">Signup</button>
            )}
            <p>Have an account? </p>
            <button type="button" onClick={() => navigate("/")}>
              Login
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
