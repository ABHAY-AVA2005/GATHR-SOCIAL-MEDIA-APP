// Consumes the email verification link parameters and calls GET /users/verify/:userId/:token as JSON.
// Presents the activation outcome inside the shared auth shell with a direct path back to login.
// Displays the verification outcome inside AuthShell with a direct link back to sign in.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useAppParams, useNavigate } from "../../hooks/useAppNavigation";
import AuthShell from "../../components/authShell/AuthShell";

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const { userId, token } = useAppParams();
  const [status, setStatus] = useState({ loading: true, success: false, message: "" });

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!userId || !token) {
        if (active) {
          setStatus({ loading: false, success: false, message: "Invalid verification link." });
        }
        return;
      }

      try {
        const response = await axios.get(
          `${process.env.REACT_APP_SERVER}/users/verify/${encodeURIComponent(userId)}/${encodeURIComponent(token)}`,
          { headers: { Accept: "application/json" } }
        );
        if (active) {
          setStatus({
            loading: false,
            success: Boolean(response.data?.success),
            message: response.data?.message || "Email verified successfully.",
          });
        }
      } catch (err) {
        if (active) {
          const msg = err?.response?.data?.message || "Invalid or expired verification link.";
          setStatus({ loading: false, success: false, message: msg });
        }
      }
    };

    verify();
    return () => {
      active = false;
    };
  }, [userId, token]);

  return (
    <AuthShell subtitle="Account Email Verification">
      <div className="loginForm">
        {status.loading ? (
          <p className="authSubtitle" role="status">
            Verifying your email...
          </p>
        ) : status.success ? (
          <p className="authSuccessMessage" role="status">
            {status.message}
          </p>
        ) : (
          <b role="alert">{status.message}</b>
        )}
        <button type="button" onClick={() => navigate("/")}>
          Go to Login
        </button>
      </div>
    </AuthShell>
  );
}
