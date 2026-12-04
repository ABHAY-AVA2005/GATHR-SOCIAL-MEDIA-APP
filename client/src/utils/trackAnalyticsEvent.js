// Sends an event name only when the member opted into anonymous analytics.
// Consent denials are expected; other failures are surfaced without interrupting the app.
import axios from "axios";

export default function trackAnalyticsEvent(consent, token, event) {
    if (!consent || !token) return;
    axios.post(
        `${process.env.REACT_APP_SERVER}/analytics/events`,
        { event },
        { headers: { Authorization: `GATHR ${token}` } },
    ).catch((error) => {
        // The server rechecks consent, so a 403 can occur if the setting changed after this UI check.
        // Suppress that expected denial while still logging unrelated delivery failures.
        if (error.response?.status !== 403) {
            console.error("Unable to record anonymous analytics event:", error.message);
        }
    });
}
