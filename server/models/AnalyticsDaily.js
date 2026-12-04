// Stores anonymous daily counters instead of account-level activity records.
// The TTL index automatically removes aggregates older than 90 days.
import mongoose from "mongoose";

const AnalyticsDailySchema = new mongoose.Schema({
    day: {
        type: Date,
        required: true,
    },
    event: {
        type: String,
        enum: ["feed_viewed", "profile_viewed", "post_created", "message_sent", "notifications_viewed"],
        required: true,
    },
    count: {
        type: Number,
        default: 0,
        min: 0,
    },
}, { versionKey: false });

AnalyticsDailySchema.index({ day: 1, event: 1 }, { unique: true });
AnalyticsDailySchema.index({ day: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const AnalyticsDaily = mongoose.model("AnalyticsDaily", AnalyticsDailySchema);
