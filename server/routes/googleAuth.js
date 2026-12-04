import express from "express";
import { googleConfigController, googleLoginController } from "../controllers/googleAuthController.js";

export const googleAuthRoute = express.Router();

googleAuthRoute.get("/config", googleConfigController);
googleAuthRoute.post("/", googleLoginController);
