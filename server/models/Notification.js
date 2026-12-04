// Stores event type and related IDs without duplicating message or post content.
// Recipient indexes support inbox ordering and unread-count queries.
import mongoose from "mongoose";

const NotificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    actor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    type: {
        type: String,
        enum: ["follow", "follow_request", "follow_accepted", "like", "comment", "message"],
        required: true,
    },
    entityId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
    },
    readAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

NotificationSchema.index({ recipient: 1, createdAt: -1 });
NotificationSchema.index({ recipient: 1, readAt: 1 });

export const Notification = mongoose.model("Notification", NotificationSchema);
