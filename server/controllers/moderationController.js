// Accepts and validates member reports, then exposes pending reports for human review.
// Duplicate pending reports are rejected; AI assistance never changes a report's status.
import mongoose from "mongoose";
import { Post } from "../models/Post.js";
import { Report } from "../models/Report.js";
import { User } from "../models/User.js";

const reportCategories = new Set([
    "spam",
    "harassment",
    "hate",
    "nudity",
    "violence",
    "impersonation",
    "other",
]);

export const createReportController = async (req, res) => {
    try {
        const { userId, postId, category, details = "" } = req.body || {};
        if ((!userId && !postId) ||
            (userId && !mongoose.isValidObjectId(userId)) ||
            (postId && !mongoose.isValidObjectId(postId)) ||
            !reportCategories.has(category) ||
            typeof details !== "string" ||
            details.trim().length > 500) {
            return res.status(400).json({ message: "Invalid report details." });
        }

        const post = postId ? await Post.findById(postId).select("userId") : null;
        if (postId && !post) {
            return res.status(404).json({ message: "Post not found." });
        }
        if (post && userId && String(post.userId) !== String(userId)) {
            return res.status(400).json({ message: "The post does not belong to this user." });
        }
        const reportedUserId = post?.userId || userId;
        if (String(reportedUserId) === String(req.user.id)) {
            return res.status(400).json({ message: "You cannot report your own content." });
        }
        const reportedUser = await User.findById(reportedUserId).select("_id");
        if (!reportedUser) {
            return res.status(404).json({ message: "User not found." });
        }

        const existingReport = await Report.findOne({
            reporter: req.user.id,
            reportedUser: reportedUserId,
            reportedPost: postId || null,
            status: "pending",
        }).select("_id");
        // Prevent repeated submissions for the same reporter/content pair while review is pending.
        // Once the report is resolved, a new report can be submitted if the issue persists.
        if (existingReport) {
            return res.status(409).json({ message: "You already reported this content." });
        }

        await Report.create({
            reporter: req.user.id,
            reportedUser: reportedUserId,
            reportedPost: postId || null,
            category,
            details: details.trim(),
        });
        return res.status(201).json({ message: "Report submitted for review." });
    } catch (err) {
        return res.status(500).json({ message: "Unable to submit report." });
    }
};

export const getReportsController = async (req, res) => {
    try {
        const reports = await Report.find({ status: "pending" })
            .sort({ createdAt: 1 })
            .limit(100)
            .populate("reporter", "username")
            .populate("reportedUser", "username")
            .populate("reportedPost", "userId desc img createdAt");
        return res.status(200).json(reports);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load reports." });
    }
};

export const resolveReportController = async (req, res) => {
    try {
        const { status, resolutionNote = "" } = req.body || {};
        if (!["reviewed", "dismissed"].includes(status) ||
            typeof resolutionNote !== "string" ||
            resolutionNote.trim().length > 500) {
            return res.status(400).json({ message: "Invalid report resolution." });
        }
        const report = await Report.findOneAndUpdate(
            { _id: req.params.reportId, status: "pending" },
            {
                $set: {
                    status,
                    resolutionNote: resolutionNote.trim(),
                    reviewedBy: req.user.id,
                },
            },
            { new: true, runValidators: true },
        );
        if (!report) {
            return res.status(404).json({ message: "Pending report not found." });
        }
        return res.status(200).json({ message: "Report updated.", status: report.status });
    } catch (err) {
        if (err instanceof mongoose.Error.CastError) {
            return res.status(400).json({ message: "Invalid report ID." });
        }
        return res.status(500).json({ message: "Unable to update report." });
    }
};
