// Records allowlisted event totals only after checking the member's current consent setting.
// Moderator summaries aggregate across accounts and never return user IDs or event payloads.
import { AnalyticsDaily } from "../models/AnalyticsDaily.js";
import { User } from "../models/User.js";

const allowedEvents = new Set([
    "feed_viewed",
    "profile_viewed",
    "post_created",
    "message_sent",
    "notifications_viewed",
]);

export const recordAnalyticsEventController = async (req, res) => {
    try {
        const { event } = req.body || {};
        if (!allowedEvents.has(event)) {
            return res.status(400).json({ message: "Invalid analytics event." });
        }
        const user = await User.findById(req.user.id).select("analyticsConsent");
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        if (!user.analyticsConsent) {
            return res.status(403).json({ message: "Analytics consent is disabled." });
        }
        const day = new Date();
        day.setUTCHours(0, 0, 0, 0);
        const increment = () => AnalyticsDaily.findOneAndUpdate(
            { day, event },
            { $inc: { count: 1 } },
            { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        try {
            await increment();
        } catch (error) {
            // Two requests can race to create the same unique day/event aggregate during an upsert.
            // Retry only that duplicate-key case; all other database errors remain visible.
            if (error.code !== 11000) throw error;
            await increment();
        }
        return res.status(202).json({ message: "Event recorded." });
    } catch (error) {
        return res.status(500).json({ message: "Unable to record analytics event." });
    }
};

export const getAnalyticsSummaryController = async (req, res) => {
    try {
        const from = new Date();
        from.setUTCDate(from.getUTCDate() - 29);
        from.setUTCHours(0, 0, 0, 0);
        const events = await AnalyticsDaily.aggregate([
            { $match: { day: { $gte: from } } },
            { $group: { _id: "$event", total: { $sum: "$count" } } },
            { $sort: { _id: 1 } },
        ]);
        return res.status(200).json({ rangeDays: 30, events });
    } catch (error) {
        return res.status(500).json({ message: "Unable to load analytics summary." });
    }
};
