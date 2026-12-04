// Provides authenticated block, mute, and report actions for another member or their post.
// The report dialog traps keyboard focus while open and restores it when dismissed.
import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import "./safetyActions.css";

const categories = [
    ["spam", "Spam"],
    ["harassment", "Harassment or bullying"],
    ["hate", "Hate speech"],
    ["nudity", "Nudity or sexual content"],
    ["violence", "Violence or dangerous content"],
    ["impersonation", "Impersonation"],
    ["other", "Other"],
];

export default function SafetyActions({ userId, postId, initialBlocked = false, initialMuted = false, compact = false, onBlockChange }) {
    const currentUser = useSelector((state) => state.user);
    const token = useSelector((state) => state.token);
    const navigate = useNavigate();
    const [blocked, setBlocked] = useState(initialBlocked);
    const [muted, setMuted] = useState(initialMuted);
    const [reportOpen, setReportOpen] = useState(false);
    const [category, setCategory] = useState("spam");
    const [details, setDetails] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const reportButtonRef = useRef(null);
    const reportDialogRef = useRef(null);

    useEffect(() => {
        setBlocked(initialBlocked);
        setMuted(initialMuted);
    }, [initialBlocked, initialMuted, userId]);

    useEffect(() => {
        if (!reportOpen) return undefined;
        const dialog = reportDialogRef.current;
        const focusable = dialog?.querySelectorAll("select, textarea, button:not(:disabled)");
        const first = focusable?.[0];
        const last = focusable?.[focusable.length - 1];
        first?.focus();
        // Keep Tab navigation inside the modal and let Escape dismiss it.
        // The cleanup removes the listener and returns focus to the report trigger.
        const trapFocus = (event) => {
            if (event.key === "Escape") {
                setReportOpen(false);
            } else if (event.key === "Tab" && focusable?.length) {
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        document.addEventListener("keydown", trapFocus);
        return () => {
            document.removeEventListener("keydown", trapFocus);
            reportButtonRef.current?.focus();
        };
    }, [reportOpen]);

    if (currentUser?.id && String(currentUser.id) === String(userId)) {
        return null;
    }

    const updateRelation = async (relation) => {
        if (!token) {
            navigate("/");
            return;
        }
        setError("");
        try {
            if (!currentUser?.id) {
                navigate("/");
                return;
            }
            const response = await axios.patch(
                `${process.env.REACT_APP_SERVER}/users/${currentUser.id}/${relation}/${userId}`,
                null,
                { headers: { Authorization: `GATHR ${token}` } },
            );
            if (relation === "block") {
                setBlocked(response.data.blocked);
                onBlockChange?.(response.data.blocked);
            }
            if (relation === "mute") setMuted(response.data.muted);
            setMessage(relation === "block"
                ? (response.data.blocked ? "Account blocked." : "Account unblocked.")
                : (response.data.muted ? "Account muted." : "Account unmuted."));
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to update this safety setting.");
        }
    };

    const submitReport = async (event) => {
        event.preventDefault();
        if (!token) {
            navigate("/");
            return;
        }
        setSubmitting(true);
        setError("");
        try {
            await axios.post(
                `${process.env.REACT_APP_SERVER}/moderation/reports`,
                { userId, postId, category, details },
                { headers: { Authorization: `GATHR ${token}` } },
            );
            setReportOpen(false);
            setDetails("");
            setMessage("Report submitted for review.");
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to submit report.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={`safetyActions${compact ? " compact" : ""}`}>
            <button type="button" onClick={() => updateRelation("block")}>{blocked ? "Unblock" : "Block"}</button>
            <button type="button" onClick={() => updateRelation("mute")}>{muted ? "Unmute" : "Mute"}</button>
            <button ref={reportButtonRef} type="button" onClick={() => { setError(""); setReportOpen(true); }}>Report</button>
            {message && <p role="status">{message}</p>}
            {error && <p role="alert">{error}</p>}
            {reportOpen && (
                <div className="safetyReportBackdrop" onMouseDown={(event) => {
                    if (event.target === event.currentTarget) setReportOpen(false);
                }}>
                    <section ref={reportDialogRef} className="safetyReportDialog" role="dialog" aria-modal="true" aria-labelledby="safety-report-title" tabIndex="-1">
                        <form onSubmit={submitReport}>
                            <h2 id="safety-report-title">Report {postId ? "post" : "account"}</h2>
                            <label>
                                Reason
                                <select value={category} onChange={(event) => setCategory(event.target.value)} required>
                                    {categories.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                                </select>
                            </label>
                            <label>
                                Additional details (optional)
                                <textarea value={details} maxLength={500} onChange={(event) => setDetails(event.target.value)} />
                            </label>
                            <div className="safetyReportButtons">
                                <button type="button" onClick={() => setReportOpen(false)}>Cancel</button>
                                <button type="submit" disabled={submitting}>{submitting ? "Submitting..." : "Submit report"}</button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}
