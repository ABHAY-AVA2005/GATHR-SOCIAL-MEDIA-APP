// Tracks member reports from submission through moderator review or dismissal.
// AI suggestions are not persisted as decisions; only explicit moderator actions change status.
import mongoose from "mongoose";

const ReportSchema = new mongoose.Schema({
    reporter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    reportedUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    reportedPost: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Post",
        default: null,
    },
    category: {
        type: String,
        enum: ["spam", "harassment", "hate", "nudity", "violence", "impersonation", "other"],
        required: true,
    },
    details: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
    },
    status: {
        type: String,
        enum: ["pending", "reviewed", "dismissed"],
        default: "pending",
        index: true,
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
    resolutionNote: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
    },
}, { timestamps: true });

ReportSchema.index({ status: 1, createdAt: -1 });

export const Report = mongoose.model("Report", ReportSchema);
