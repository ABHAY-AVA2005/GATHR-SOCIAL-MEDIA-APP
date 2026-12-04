// Loads Google Identity Services only for the sign-in screen and renders Google's hosted button.
// The returned ID token is sent to GATHR's server for signature and audience verification.
import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import "./googleSignInButton.css";

let googleScriptPromise;

const loadGoogleIdentityServices = () => {
    if (window.google && window.google.accounts && window.google.accounts.id) {
        return Promise.resolve();
    }

    if (!googleScriptPromise) {
        // Share one pending script request across React mounts to avoid duplicate SDK tags.
        // A network failure clears the promise so a later render can retry loading the SDK.
        googleScriptPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://accounts.google.com/gsi/client";
            script.async = true;
            script.defer = true;
            script.onload = () => {
                if (window.google && window.google.accounts && window.google.accounts.id) {
                    resolve();
                } else {
                    reject(new Error("Google Identity Services did not load."));
                }
            };
            script.onerror = () => {
                googleScriptPromise = undefined;
                script.remove();
                reject(new Error("Google Identity Services could not be loaded."));
            };
            document.head.appendChild(script);
        });
    }

    return googleScriptPromise;
};

export default function GoogleSignInButton({ mode, onCredential, onError, disabled }) {
    const buttonRef = useRef(null);
    const [status, setStatus] = useState("loading");

    useEffect(() => {
        let isActive = true;

        // The client ID is public configuration; only the backend decides whether the credential is trusted.
        // Ignore late configuration and Google callbacks after this button has unmounted.
        const initializeGoogleSignIn = async () => {
            try {
                const configResponse = await axios.get(
                    `${process.env.REACT_APP_SERVER}/auth/google/config`
                );
                const clientId = configResponse.data && configResponse.data.clientId;

                if (typeof clientId !== "string" || !clientId.trim()) {
                    if (isActive) {
                        setStatus("unconfigured");
                    }
                    return;
                }

                await loadGoogleIdentityServices();
                if (!isActive || !buttonRef.current) {
                    return;
                }

                window.google.accounts.id.initialize({
                    client_id: clientId,
                    callback: (response) => {
                        if (!isActive) {
                            return;
                        }
                        if (response && typeof response.credential === "string") {
                            onCredential(response.credential);
                        } else {
                            onError("Google didn't provide a sign-in credential. Please try again.");
                        }
                    },
                    auto_select: false,
                });
                buttonRef.current.replaceChildren();
                window.google.accounts.id.renderButton(buttonRef.current, {
                    theme: mode === "dark" ? "filled_black" : "outline",
                    size: "large",
                    shape: "rectangular",
                    text: "continue_with",
                    width: 268,
                });
                setStatus("ready");
            } catch {
                if (isActive) {
                    setStatus("unavailable");
                }
            }
        };

        initializeGoogleSignIn();

        return () => {
            isActive = false;
            if (buttonRef.current) {
                buttonRef.current.replaceChildren();
            }
        };
    }, [mode, onCredential, onError]);

    return (
        <div className={`googleSignIn${disabled ? " disabled" : ""}`} aria-live="polite" aria-disabled={disabled}>
            <div ref={buttonRef} className="googleSignInButton" />
            {status === "loading" && <span className="googleSignInStatus">Loading Google sign-in…</span>}
            {status === "unconfigured" && (
                <span className="googleSignInStatus">Google sign-in needs server setup.</span>
            )}
            {status === "unavailable" && (
                <span className="googleSignInStatus">Google sign-in is currently unavailable.</span>
            )}
        </div>
    );
}
