// Loads the moderator queue and anonymous analytics through protected server routes.
// AI triage remains advisory; a moderator must explicitly resolve every report.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import NavBar from "../../components/navBar/navBar";
import "./moderationPage.css";

export default function ModerationPage() {
    const token = useSelector((state) => state.token);
    const [reports, setReports] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [activeReport, setActiveReport] = useState("");
    const [analytics, setAnalytics] = useState(null);
    const [analyticsError, setAnalyticsError] = useState("");
    const [triageResults, setTriageResults] = useState({});
    const [triageError, setTriageError] = useState("");
    const [triageLoadingId, setTriageLoadingId] = useState("");

    useEffect(() => {
        let cancelled = false;
        const loadReports = async () => {
            try {
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/moderation/reports`, {
                    headers: { Authorization: `GATHR ${token}` },
                });
                if (!cancelled) setReports(response.data);
            } catch (requestError) {
                if (!cancelled) {
                    setError(requestError.response?.data?.message || "Unable to load reports.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        loadReports();
        return () => { cancelled = true; };
    }, [token]);

    useEffect(() => {
        let cancelled = false;
        const loadAnalytics = async () => {
            try {
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/analytics/summary`, {
                    headers: { Authorization: `GATHR ${token}` },
                });
                if (!cancelled) setAnalytics(response.data);
            } catch (requestError) {
                if (!cancelled) {
                    setAnalyticsError(requestError.response?.data?.message || "Unable to load analytics summary.");
                }
            }
        };
        loadAnalytics();
        return () => { cancelled = true; };
    }, [token]);

    const resolveReport = async (reportId, status) => {
        setActiveReport(reportId);
        setError("");
        try {
            await axios.patch(
                `${process.env.REACT_APP_SERVER}/moderation/reports/${reportId}`,
                { status },
                { headers: { Authorization: `GATHR ${token}` } },
            );
            setReports((current) => current.filter((report) => report._id !== reportId));
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to update this report.");
        } finally {
            setActiveReport("");
        }
    };

    const suggestTriage = async (reportId) => {
        // The server sends only this pending report's details after the moderator requests a suggestion.
        setTriageLoadingId(reportId);
        setTriageError("");
        try {
            const response = await axios.post(
                `${process.env.REACT_APP_SERVER}/ai/reports/${reportId}/triage`,
                {},
                { headers: { Authorization: `GATHR ${token}` } },
            );
            setTriageResults((current) => ({ ...current, [reportId]: response.data }));
        } catch (requestError) {
            setTriageError(requestError.response?.data?.message || "Unable to get an AI triage suggestion.");
        } finally {
            setTriageLoadingId("");
        }
    };

    return (
        <div className="moderationPage">
            <NavBar/>
            <main className="moderationContent">
                <h1>Report review</h1>
                <p>Review submitted reports and mark each as reviewed or dismissed.</p>
                <section className="analyticsSummary" aria-labelledby="analytics-summary-heading">
                    <h2 id="analytics-summary-heading">Anonymous usage totals</h2>
                    <p>Opt-in event counts for the last 30 days. No account IDs or content are included.</p>
                    {analyticsError && <p role="alert">{analyticsError}</p>}
                    {!analytics && !analyticsError && <p>Loading analytics...</p>}
                    {analytics && analytics.events.length === 0 && <p>No opted-in metrics yet.</p>}
                    {analytics && analytics.events.length > 0 && (
                        <ul>
                            {analytics.events.map((event) => (
                                <li key={event._id}>
                                    {event._id.replaceAll("_", " ")}: {event.total}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
                {error && <p role="alert">{error}</p>}
                {triageError && <p role="alert">{triageError}</p>}
                {loading && <p>Loading reports…</p>}
                {!loading && !error && reports.length === 0 && <p>No pending reports.</p>}
                <div className="moderationReports">
                    {reports.map((report) => (
                        <article className="moderationReport" key={report._id}>
                            <h2>{report.category}</h2>
                            <p><strong>Reported by:</strong> {report.reporter?.username || "Unknown"}</p>
                            <p><strong>Account:</strong> {report.reportedUser?.username || "Unknown"}</p>
                            {report.reportedPost && <p><strong>Post:</strong> {report.reportedPost.desc || "Image post"}</p>}
                            {report.details && <p><strong>Details:</strong> {report.details}</p>}
                            <p><strong>Submitted:</strong> {new Date(report.createdAt).toLocaleString()}</p>
                            <div className="aiTriage">
                                <p>AI triage is advisory only. Clicking sends this report's details and post caption to Gemini; a moderator makes every decision.</p>
                                <button
                                    type="button"
                                    disabled={triageLoadingId === report._id}
                                    onClick={() => suggestTriage(report._id)}
                                >
                                    {triageLoadingId === report._id ? "Reviewing..." : "Suggest triage"}
                                </button>
                                {triageResults[report._id] && (
                                    <div className="aiTriageResult" aria-live="polite">
                                        <p><strong>Suggested priority:</strong> {triageResults[report._id].priority}</p>
                                        <p>{triageResults[report._id].rationale}</p>
                                        <ul>
                                            {triageResults[report._id].reviewPoints.map((point, index) => (
                                                <li key={`${report._id}-${index}`}>{point}</li>
                                            ))}
                                        </ul>
                                        <p>This suggestion does not decide whether a report is valid.</p>
                                    </div>
                                )}
                            </div>
                            <div className="moderationActions">
                                <button type="button" disabled={activeReport === report._id} onClick={() => resolveReport(report._id, "reviewed")}>
                                    Mark reviewed
                                </button>
                                <button type="button" disabled={activeReport === report._id} onClick={() => resolveReport(report._id, "dismissed")}>
                                    Dismiss
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            </main>
        </div>
    );
}
