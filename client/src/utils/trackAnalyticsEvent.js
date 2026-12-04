import axios from "axios";

export default function trackAnalyticsEvent(consent, token, event) {
    if (!consent || !token) return;
    axios.post(
        `${process.env.REACT_APP_SERVER}/analytics/events`,
        { event },
        { headers: { Authorization: `GATHR ${token}` } },
    ).catch((error) => {
        if (error.response?.status !== 403) {
            console.error("Unable to record anonymous analytics event:", error.message);
        }
    });
}
