// Any signed-in member may submit reports, but only allowlisted moderators can review or resolve them.
// Authorization is enforced here rather than relying on hidden UI controls.
import express from "express";
import { createReportController, getReportsController, resolveReportController } from "../controllers/moderationController.js";
import { requireModerator } from "../middleware/requireModerator.js";
import { verifyToken } from "../middleware/verifyToken.js";

export const moderationRoute = express.Router();

moderationRoute.post("/reports", verifyToken, createReportController);
moderationRoute.get("/reports", verifyToken, requireModerator, getReportsController);
moderationRoute.patch("/reports/:reportId", verifyToken, requireModerator, resolveReportController);
