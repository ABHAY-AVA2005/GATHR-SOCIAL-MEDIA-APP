// Requires a signed-in member for analytics writes and a moderator for aggregate summaries.
// Individual events are still rejected by the controller unless that member opted in.
import express from "express";
import { getAnalyticsSummaryController, recordAnalyticsEventController } from "../controllers/analyticsController.js";
import { requireModerator } from "../middleware/requireModerator.js";
import { verifyToken } from "../middleware/verifyToken.js";

export const analyticsRoute = express.Router();

analyticsRoute.post("/events", verifyToken, recordAnalyticsEventController);
analyticsRoute.get("/summary", verifyToken, requireModerator, getAnalyticsSummaryController);
