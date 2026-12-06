// Submits a password-reset email request to POST /forgot-password for an existing account.
// Displays non-enumerating status feedback while preventing duplicate submissions during network calls.
// Reuses AuthShell and InputContainer so recovery matches the core account UI.
import React, { useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { useNavigate } from "../../hooks/useAppNavigation";
import AuthShell from "../../components/authShell/AuthShell";
import InputContainer from "../../components/inputContainer/inputContainer";

const extractApiMessage = (err, fallback) => {
  const data = err && err.response && err.response.data;
  if (typeof data === "string") return data;
  if (data && typeof data.message === "string") return data.message;
  return fallback;
};

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const mode = useSelector((state) => state.mode);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMsg("Please enter your email address.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const response = await axios.post(
        `${process.env.REACT_APP_SERVER}/forgot-password`,
        { email: trimmedEmail }
      );
      setStatusMsg(
        response.data?.message ||
          "If an account with that email exists, a password reset link has been sent."
      );
    } catch (err) {
      setErrorMsg(extractApiMessage(err, "Unable to send password reset email. Please try again later."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell subtitle="Enter your email address and we'll send you a link to reset your password.">
      <form className="loginForm" onSubmit={handleSubmit}>
        <InputContainer
          type="email"
          label="Email"
          inputProps={{ autoComplete: "email", name: "email", value: email }}
          onChange={(e) => setEmail(e.target.value.toLowerCase())}
        />
        {errorMsg && <b role="alert">{errorMsg}</b>}
        {statusMsg && (
          <p className="authSuccessMessage" role="status">
            {statusMsg}
          </p>
        )}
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
          <button type="submit">Send Reset Link</button>
        )}
        <button type="button" onClick={() => navigate("/")}>
          Back to Login
        </button>
      </form>
    </AuthShell>
  );
}
