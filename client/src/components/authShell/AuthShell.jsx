// Renders the shared split-screen authentication layout with theme-aware brand artwork.
// Centralizing this shell keeps password recovery and verification pages visually consistent with login.
// Used by password recovery and email verification pages to match the login layout.
import React from "react";
import { useSelector } from "react-redux";
import ThemeSwitch from "../themeSwitch/themeSwitch";

export default function AuthShell({ subtitle, children }) {
  const mode = useSelector((state) => state.mode);

  return (
    <div className="loginpage">
      <ThemeSwitch />
      <div className="logincontent">
        {mode === "light" ? (
          <img src="/assets/logo.jpeg" alt="GATHR logo" className="loginPhoto" />
        ) : (
          <img src="/assets/darkLogo.png" alt="GATHR logo" className="loginPhoto" />
        )}
        <div className="outerbox">
          <span className="gathr-wordmark loginLogo">GATHR</span>
          {subtitle && <p className="authSubtitle">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
