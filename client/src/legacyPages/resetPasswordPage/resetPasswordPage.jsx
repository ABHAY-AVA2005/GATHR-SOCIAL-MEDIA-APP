// Validates the userId/token pair via GET /reset-password/:userId/:token before rendering the form.
// Enforces client-side password strength rules and submits the new password to POST /reset-password.
// Handles expired or invalid tokens gracefully with direct navigation back to recovery or login.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { useAppParams, useNavigate } from "../../hooks/useAppNavigation";
import AuthShell from "../../components/authShell/AuthShell";
import InputContainer from "../../components/inputContainer/inputContainer";

const extractApiMessage = (err, fallback) => {
  const data = err && err.response && err.response.data;
  if (typeof data === "string") return data;
  if (data && typeof data.message === "string") return data.message;
  return fallback;
};

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { userId, token } = useAppParams();
  const mode = useSelector((state) => state.mode);

  const [checkingToken, setCheckingToken] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    let active = true;
    const validateLink = async () => {
      if (!userId || !token) {
        if (active) {
          setTokenValid(false);
          setErrorMsg("Password reset link is invalid or incomplete.");
          setCheckingToken(false);
        }
        return;
      }

      try {
        await axios.get(
          `${process.env.REACT_APP_SERVER}/reset-password/${encodeURIComponent(userId)}/${encodeURIComponent(token)}`
        );
        if (active) {
          setTokenValid(true);
          setErrorMsg("");
        }
      } catch (err) {
        if (active) {
          setTokenValid(false);
          setErrorMsg(extractApiMessage(err, "Password reset link is invalid or has expired."));
        }
      } finally {
        if (active) {
          setCheckingToken(false);
        }
      }
    };

    validateLink();
    return () => {
      active = false;
    };
  }, [userId, token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newPassword || !confirmPassword) {
      setErrorMsg("Fill all the fields");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[!@#$%^&*]/.test(newPassword)
    ) {
      setErrorMsg(
        "Password should have at least 8 characters, including 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character (!@#$%^&*)."
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const response = await axios.post(`${process.env.REACT_APP_SERVER}/reset-password`, {
        userId,
        token,
        newPassword,
      });
      setSuccessMsg(
        response.data?.message || "Password reset successfully. You can now sign in."
      );
      setTokenValid(false);
    } catch (err) {
      setErrorMsg(extractApiMessage(err, "Unable to reset password. Please request a new link."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell subtitle="Choose a new password for your GATHR account.">
      <div className="loginForm">
        {checkingToken ? (
          <p className="authSubtitle" role="status">
            Checking your reset link...
          </p>
        ) : successMsg ? (
          <>
            <p className="authSuccessMessage" role="status">
              {successMsg}
            </p>
            <button type="button" onClick={() => navigate("/")}>
              Go to Login
            </button>
          </>
        ) : !tokenValid ? (
          <>
            {errorMsg && <b role="alert">{errorMsg}</b>}
            <button type="button" onClick={() => navigate("/forgot-password")}>
              Request New Link
            </button>
            <button type="button" onClick={() => navigate("/")}>
              Back to Login
            </button>
          </>
        ) : (
          <form className="loginForm authNestedForm" onSubmit={handleSubmit}>
            <InputContainer
              type="password"
              label="New Password"
              inputProps={{ autoComplete: "new-password", name: "newPassword", value: newPassword }}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <InputContainer
              type="password"
              label="Confirm Password"
              inputProps={{
                autoComplete: "new-password",
                name: "confirmPassword",
                value: confirmPassword,
              }}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {errorMsg && <b role="alert">{errorMsg}</b>}
            {submitting ? (
              <button type="submit" disabled>
                <img
                  src={mode === "light" ? "/assets/loading light.gif" : "/assets/loading dark.gif"}
                  alt="loading"
                  className="loadingAnimation"
                  draggable="false"
                />
              </button>
            ) : (
              <button type="submit">Reset Password</button>
            )}
          </form>
        )}
      </div>
    </AuthShell>
  );
}
