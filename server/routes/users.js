// Connects profile, search, follow, and suggested-account URL paths to their handlers.
// Login checks protect private actions while allowing public profile lookups.
import express from "express";
import { getUserController, getFollowersController, getFollowingsController,
followController, acceptRequestController, searchUserController, getRecUserController,
blockUserController, muteUserController } from "../controllers/users.js";
import { optionalVerifyToken, verifyToken } from "../middleware/verifyToken.js";
export const router = express.Router();
router.get("/:username", optionalVerifyToken, getUserController);
router.get("/:username/followers",verifyToken, getFollowersController);
router.get("/:username/followings", verifyToken, getFollowingsController);
router.get("/searchuser/:q",optionalVerifyToken,searchUserController);
router.get("/:id/recommendations",verifyToken,getRecUserController);
router.patch("/follow/:id/:otherUserId", verifyToken, followController);
router.patch("/acceptrequest/:id/:otherUserId", verifyToken, acceptRequestController);
router.patch("/:id/block/:otherUserId", verifyToken, blockUserController);
router.patch("/:id/mute/:otherUserId", verifyToken, muteUserController);
