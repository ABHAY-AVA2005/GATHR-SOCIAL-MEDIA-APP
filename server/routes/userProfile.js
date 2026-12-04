// Sends profile, picture, and privacy-change requests to the functions that update user data.
// A request filter checks the login token, a code proving identity, before each update runs.
import express from "express";
import { privatePublicController, updateProfileController, updateProfilePhoto } from "../controllers/userProfileController.js";
import { verifyToken } from "../middleware/verifyToken.js";
export const profileRoute = express.Router();
profileRoute.put("/public-private/:id",verifyToken,privatePublicController);
profileRoute.patch("/update-profile",verifyToken,updateProfileController);
profileRoute.patch("/update-profile-photo",verifyToken,updateProfilePhoto);