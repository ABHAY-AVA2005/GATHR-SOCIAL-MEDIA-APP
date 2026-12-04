// Enforces mutual-follow and block rules for every message or conversation lookup.
// Conversation summaries and unread counts are derived from message records without relaxing those checks.
import mongoose from "mongoose";
import { Message } from "../models/Message.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { createNotification } from "../utils/createNotification.js";

const includesId = (ids, id) => (ids || []).some((value) => String(value) === String(id));

const getMutualFollower = async (viewerId, otherUserId, res) => {
    if (!mongoose.isValidObjectId(otherUserId)) {
        res.status(400).json({ message: "Invalid account ID." });
        return null;
    }
    const [viewer, otherUser] = await Promise.all([
        User.findById(viewerId).select("followings blockedUsers"),
        User.findById(otherUserId).select("followings blockedUsers"),
    ]);
    if (!viewer || !otherUser) {
        res.status(404).json({ message: "User not found." });
        return null;
    }
    const blocked = includesId(viewer.blockedUsers, otherUserId) ||
        includesId(otherUser.blockedUsers, viewerId);
    const mutualFollow = includesId(viewer.followings, otherUserId) &&
        includesId(otherUser.followings, viewerId);
    // Both sides must follow each other, and a block by either side always takes precedence.
    // This check runs before returning or creating any conversation content.
    if (blocked || !mutualFollow) {
        res.status(403).json({ message: "Messaging is available to mutual followers only." });
        return null;
    }
    return otherUser;
};

export const getConversationsController = async (req, res) => {
    try {
        const viewerId = req.user.id;
        const viewer = await User.findById(viewerId).select("followings blockedUsers");
        if (!viewer) {
            return res.status(404).json({ message: "User not found." });
        }
        const mutualUsers = await User.find({
            _id: { $in: viewer.followings || [], $nin: viewer.blockedUsers || [] },
            followings: viewerId,
            blockedUsers: { $ne: viewerId },
        }).select("username profilePhoto");
        const mutualIds = mutualUsers.map((candidate) => candidate._id);
        if (mutualIds.length === 0) {
            return res.status(200).json([]);
        }

        const [recentMessages, unreadCounts] = await Promise.all([
            Message.find({
                $or: [
                    { sender: viewerId, recipient: { $in: mutualIds } },
                    { recipient: viewerId, sender: { $in: mutualIds } },
                ],
            }).sort({ createdAt: -1 }).limit(2000).select("sender recipient text createdAt"),
            Message.aggregate([
                { $match: { recipient: new mongoose.Types.ObjectId(viewerId), sender: { $in: mutualIds }, readAt: null } },
                { $group: { _id: "$sender", count: { $sum: 1 } } },
            ]),
        ]);
        const latestByUser = new Map();
        // Results are newest-first, so the first message encountered is each conversation's latest.
        // The map prevents older messages from overwriting that preview.
        recentMessages.forEach((message) => {
            const otherId = String(message.sender) === String(viewerId) ? message.recipient : message.sender;
            if (!latestByUser.has(String(otherId))) {
                latestByUser.set(String(otherId), {
                    text: message.text,
                    createdAt: message.createdAt,
                    senderId: String(message.sender),
                });
            }
        });
        const unreadByUser = new Map(unreadCounts.map((entry) => [String(entry._id), entry.count]));
        const conversations = mutualUsers.map((candidate) => ({
            user: candidate,
            lastMessage: latestByUser.get(String(candidate._id)) || null,
            unreadCount: unreadByUser.get(String(candidate._id)) || 0,
        }));
        conversations.sort((a, b) =>
            new Date(b.lastMessage?.createdAt || 0) - new Date(a.lastMessage?.createdAt || 0)
        );
        return res.status(200).json(conversations);
    } catch (error) {
        return res.status(500).json({ message: "Unable to load conversations." });
    }
};

export const getMessagesController = async (req, res) => {
    try {
        const viewerId = req.user.id;
        const otherUser = await getMutualFollower(viewerId, req.params.otherUserId, res);
        if (!otherUser) return;

        const query = {
            $or: [
                { sender: viewerId, recipient: otherUser._id },
                { sender: otherUser._id, recipient: viewerId },
            ],
        };
        if (req.query.before !== undefined) {
            const before = new Date(req.query.before);
            if (!Number.isFinite(before.getTime())) {
                return res.status(400).json({ message: "Invalid message cursor." });
            }
            query.createdAt = { $lt: before };
        }
        const messages = await Message.find(query)
            .sort({ createdAt: -1 })
            .limit(50)
            .select("sender recipient text createdAt readAt");
        const messageIds = messages.map((message) => message._id);
        if (messageIds.length > 0) {
            await Message.updateMany(
                { _id: { $in: messageIds }, sender: otherUser._id, recipient: viewerId, readAt: null },
                { $set: { readAt: new Date() } },
            );
        }
        await Notification.updateMany(
            { recipient: viewerId, actor: otherUser._id, type: "message", readAt: null },
            { $set: { readAt: new Date() } },
        );
        return res.status(200).json(messages.reverse());
    } catch (error) {
        return res.status(500).json({ message: "Unable to load messages." });
    }
};

export const sendMessageController = async (req, res) => {
    try {
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        if (!text || text.length > 2000) {
            return res.status(400).json({ message: "Messages must be between 1 and 2000 characters." });
        }
        const recipient = await getMutualFollower(req.user.id, req.params.otherUserId, res);
        if (!recipient) return;

        const message = await Message.create({
            sender: req.user.id,
            recipient: recipient._id,
            text,
        });
        await createNotification({
            recipient: recipient._id,
            actor: req.user.id,
            type: "message",
            entityId: message._id,
        });
        return res.status(201).json(message);
    } catch (error) {
        return res.status(500).json({ message: "Unable to send message." });
    }
};
