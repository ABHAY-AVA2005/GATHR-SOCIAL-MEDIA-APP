import { Notification } from "../models/Notification.js";

export const createNotification = async ({ recipient, actor, type, entityId = null }) => {
    if (String(recipient) === String(actor)) {
        return;
    }
    try {
        await Notification.create({ recipient, actor, type, entityId });
    } catch (error) {
        console.error("Unable to create notification:", error.message);
    }
};
