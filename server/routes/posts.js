// Connects post, feed, comment, like, and deletion web addresses to their handlers.
// Login checks protect private actions while public post lists remain optionally accessible.
import express from "express";
import { 
    commentPostController, createPostController, 
    deletePostController, getCommentsController, 
    getFeedController, getPostController, getUserPostsController, 
    likePostController 
} from "../controllers/postController.js";

import { optionalVerifyToken, verifyToken } from "../middleware/verifyToken.js";
export const postRoutes = express.Router();
postRoutes.get("/feed",verifyToken, getFeedController);
postRoutes.get("/:userId/posts",optionalVerifyToken,getUserPostsController);
postRoutes.get("/:postId", optionalVerifyToken, getPostController);
postRoutes.get("/:id/comments",verifyToken,getCommentsController);

postRoutes.patch("/:id/like",verifyToken,likePostController);
postRoutes.patch("/:id/comment",verifyToken,commentPostController);

postRoutes.post("/newpost",verifyToken,createPostController);
postRoutes.delete("/:id/delete",verifyToken,deletePostController);
