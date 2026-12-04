// Requires an authenticated member for conversations, messages, and notification operations.
// Mutual-follow, block, and recipient ownership checks are enforced again in the controllers.
import express from "express";
import { getConversationsController, getMessagesController, sendMessageController } from "../controllers/messagingController.js";
import { getNotificationsController, markNotificationsReadController } from "../controllers/notificationController.js";
import { verifyToken } from "../middleware/verifyToken.js";

export const messagingRoute = express.Router();

messagingRoute.get("/messages/conversations", verifyToken, getConversationsController);
messagingRoute.get("/messages/:otherUserId", verifyToken, getMessagesController);
messagingRoute.post("/messages/:otherUserId", verifyToken, sendMessageController);
messagingRoute.get("/notifications", verifyToken, getNotificationsController);
messagingRoute.patch("/notifications/read", verifyToken, markNotificationsReadController);
