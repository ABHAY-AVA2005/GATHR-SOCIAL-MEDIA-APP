// Exposes only the public OAuth client ID and accepts credentials for server-side verification.
// The login controller matches verified Google emails to existing accounts without account creation.
import express from "express";
import { googleConfigController, googleLoginController } from "../controllers/googleAuthController.js";

export const googleAuthRoute = express.Router();

googleAuthRoute.get("/config", googleConfigController);
googleAuthRoute.post("/", googleLoginController);
