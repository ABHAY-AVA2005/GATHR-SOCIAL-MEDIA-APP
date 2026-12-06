// Sends opt-in usage event names to the server analytics endpoint.
// Events are skipped unless the member has explicitly enabled analyticsConsent.
import axios from "axios";

export default async function trackAnalyticsEvent(
  analyticsConsent: boolean | undefined,
  token: string | null,
  eventName: string
): Promise<void> {
  if (!analyticsConsent || !token || !eventName) return;
  try {
    await axios.post(
      `${process.env.REACT_APP_SERVER}/analytics/events`,
      { event: eventName },
      {
        headers: { Authorization: `GATHR ${token}` },
        withCredentials: true,
      }
    );
  } catch {
    // Analytics failures should never interrupt user flows.
  }
}
