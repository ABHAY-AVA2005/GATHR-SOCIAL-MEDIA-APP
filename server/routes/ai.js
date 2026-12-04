// Requires authentication for all Gemini actions, with an additional moderator gate for report triage.
// Only authorized moderators can request report-specific AI analysis.
import express from "express";
import { geminiTaskController, triageReportController } from "../controllers/aiController.js";
import { requireModerator } from "../middleware/requireModerator.js";
import { verifyToken } from "../middleware/verifyToken.js";

export const aiRoute = express.Router();

aiRoute.post("/reports/:reportId/triage", verifyToken, requireModerator, triageReportController);
aiRoute.post("/:task", verifyToken, geminiTaskController);
