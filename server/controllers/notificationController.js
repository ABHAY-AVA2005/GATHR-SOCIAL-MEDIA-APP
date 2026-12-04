import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";

export const getNotificationsController = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("blockedUsers mutedUsers");
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        const hiddenActors = [...(user.blockedUsers || []), ...(user.mutedUsers || [])];
        const [notifications, unreadCount] = await Promise.all([
            Notification.find({ recipient: req.user.id, actor: { $nin: hiddenActors } })
                .sort({ createdAt: -1 })
                .limit(50)
                .populate("actor", "username profilePhoto"),
            Notification.countDocuments({
                recipient: req.user.id,
                actor: { $nin: hiddenActors },
                readAt: null,
            }),
        ]);
        return res.status(200).json({ notifications, unreadCount });
    } catch (error) {
        return res.status(500).json({ message: "Unable to load notifications." });
    }
};

export const markNotificationsReadController = async (req, res) => {
    try {
        await Notification.updateMany(
            { recipient: req.user.id, readAt: null },
            { $set: { readAt: new Date() } },
        );
        return res.status(200).json({ message: "Notifications marked as read." });
    } catch (error) {
        return res.status(500).json({ message: "Unable to update notifications." });
    }
};
