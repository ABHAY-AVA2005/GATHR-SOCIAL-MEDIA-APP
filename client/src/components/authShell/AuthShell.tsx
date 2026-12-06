// Renders the shared split-screen authentication layout with theme-aware brand artwork.
// Centralizing this shell keeps password recovery and verification pages visually consistent with login.
import React, { type ReactNode } from "react";
import { useAppSelector } from "../../Redux/store";
import ThemeSwitch from "../themeSwitch/themeSwitch";

type AuthShellProps = {
  subtitle?: string;
  children: ReactNode;
};

export default function AuthShell({ subtitle, children }: AuthShellProps) {
  const mode = useAppSelector((state) => state.mode);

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
