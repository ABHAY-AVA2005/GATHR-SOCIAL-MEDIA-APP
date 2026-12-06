// Handles posts, the feed (a stream of recent posts), comments, likes, and deletion.
// Shared privacy checks prevent one action from exposing data that another action hides.
import { Post, Comment } from "../models/Post.js";
import { invalidateCachePrefix, getCached, setCached } from "../utils/cacheService.js";
import { User } from "../models/User.js";
import { Notification } from "../models/Notification.js";
import { createNotification } from "../utils/createNotification.js";
import { canViewProfile } from "../utils/profileAccess.js";

const getPostOwner = async (post) => User.findById(post.userId);

const requirePostAccess = async (post, viewerId, res) => {
    // Finds the post's author and checks whether this viewer may see that account.
    // Reusing this check keeps post viewing, liking, and commenting under the same rule.
    const owner = await getPostOwner(post);
    if (!owner) {
        res.status(404).json({ message: "Post owner not found." });
        return null;
    }
    const viewer = viewerId ? await User.findById(viewerId).select("blockedUsers") : null;
    if (!canViewProfile(owner, viewerId, viewer?.blockedUsers)) {
        res.status(403).json({ message: "This profile is private." });
        return null;
    }
    return owner;
};

const postOwnerDetails = (owner) => ({
    _id: owner._id,
    username: owner.username,
    firstName: owner.firstName,
    lastName: owner.lastName,
    profilePhoto: owner.profilePhoto,
    isPrivate: owner.isPrivate,
    isSearchable: Boolean(owner.isSearchable),
});

export const createPostController = async (req, res) => {
    try {
        const userId = req.user.id;
        const { desc = "", altText = "", img, location = "" } = req.body;
        if (typeof desc !== "string" || desc.length > 500 ||
            typeof altText !== "string" || altText.length > 300 ||
            typeof location !== "string" || location.length > 100 ||
            typeof img !== "string" || img.length > 2048) {
            return res.status(400).json({ message: "Invalid post details." });
        }
        let imageUrl;
        try {
            imageUrl = new URL(img);
        } catch (error) {
            return res.status(400).json({ message: "Invalid post image URL." });
        }
        if (imageUrl.protocol !== "https:" || imageUrl.hostname !== "res.cloudinary.com") {
            return res.status(400).json({ message: "Post images must use the approved image host." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const newPost = new Post({
            userId,
            location: location.trim(),
            desc: desc.trim(),
            altText: altText.trim(),
            userprofilePicture: user.profilePhoto,
            img,
            likes: {},
        });
        await newPost.save();
        user.posts.push(newPost);
        await user.save();
        return res.status(201).json(newPost);
    } catch (err) {
        return res.status(500).json({ message: "Unable to create post." });
    }
};

export const getPostController = async (req, res) => {
    try {
        const post = await Post.findById(req.params.postId);
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }

        const owner = await requirePostAccess(post, req.user?.id, res);
        if (!owner) {
            return;
        }

        const postData = post.toJSON();
        postData.userId = postOwnerDetails(owner);
        return res.status(200).json(postData);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load post." });
    }
};

export const deletePostController = async (req, res) => {
    try {
        const postId = req.params.id;
        const post = await Post.findById(postId);
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }
        if (String(post.userId) !== String(req.user.id)) {
            return res.status(403).json({ message: "You do not have permission to delete this post." });
        }

        const user = await User.findById(post.userId);
        if (!user) {
            return res.status(404).json({ message: "Post owner not found." });
        }
        user.posts = user.posts.filter((userPost) => String(userPost._id) !== String(postId));
        await user.save();
        await Comment.deleteMany({ _id: { $in: post.comments || [] } });
        await Post.findByIdAndDelete(postId);
        return res.status(200).json({ message: "Post deleted successfully" });
    } catch (err) {
        return res.status(500).json({ message: "Unable to delete post." });
    }
};

export const searchPostsController = async (req, res) => {
    try {
        const rawQuery = typeof req.params.query === "string" ? req.params.query.trim() : "";
        if (!rawQuery || rawQuery.length > 50) {
            return res.status(400).json({ message: "Search query must be 1 to 50 characters." });
        }
        const viewer = await User.findById(req.user.id).select("blockedUsers mutedUsers followings").lean();
        if (!viewer) {
            return res.status(404).json({ message: "User not found." });
        }
        const excludedIds = new Set([
            ...(viewer.blockedUsers || []).map(String),
            ...(viewer.mutedUsers || []).map(String),
        ]);
        const publicUsers = await User.find({ isPrivate: false }).select("_id").lean();
        const allowedAuthorIds = new Set(
            publicUsers.map((u) => String(u._id)).filter((id) => !excludedIds.has(id))
        );
        for (const followedId of viewer.followings || []) {
            const id = String(followedId);
            if (!excludedIds.has(id)) {
                allowedAuthorIds.add(id);
            }
        }
        allowedAuthorIds.add(String(req.user.id));

        const escaped = rawQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        const posts = await Post.find({
            userId: { $in: Array.from(allowedAuthorIds) },
            $or: [{ desc: regex }, { location: regex }],
        })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean();
        return res.status(200).json(posts);
    } catch {
        return res.status(500).json({ message: "Unable to search posts." });
    }
};

export const getExploreController = async (req, res) => {
    try {
        const usePagination = req.query.limit !== undefined || req.query.cursor !== undefined;
        const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 36);
        const cursorDate = req.query.cursor ? new Date(String(req.query.cursor)) : null;
        if (req.query.cursor && (!cursorDate || !Number.isFinite(cursorDate.getTime()))) {
            return res.status(400).json({ message: "Invalid pagination cursor." });
        }

        const cacheKey = `explore:${req.user.id}:${cursorDate ? cursorDate.toISOString() : "head"}:${limit}`;
        const cached = getCached(cacheKey);
        if (cached) {
            return res.status(200).json(usePagination ? cached : cached.posts);
        }

        const viewer = await User.findById(req.user.id).select("blockedUsers mutedUsers followings").lean();
        if (!viewer) {
            return res.status(404).json({ message: "User not found." });
        }
        const excludedIds = new Set([
            ...(viewer.blockedUsers || []).map(String),
            ...(viewer.mutedUsers || []).map(String),
        ]);
        const publicUsers = await User.find({ isPrivate: false }).select("_id").lean();
        const allowedAuthorIds = new Set(
            publicUsers.map((u) => String(u._id)).filter((id) => !excludedIds.has(id))
        );
        for (const followedId of viewer.followings || []) {
            const id = String(followedId);
            if (!excludedIds.has(id)) {
                allowedAuthorIds.add(id);
            }
        }
        allowedAuthorIds.add(String(req.user.id));

        const query = { userId: { $in: Array.from(allowedAuthorIds) } };
        if (cursorDate) {
            query.createdAt = { $lt: cursorDate };
        }
        const rows = await Post.find(query)
            .sort({ createdAt: -1 })
            .limit(limit + 1)
            .lean();
        const hasMore = rows.length > limit;
        const posts = hasMore ? rows.slice(0, limit) : rows;
        const nextCursor = hasMore && posts.length > 0 ? posts[posts.length - 1].createdAt : null;
        const payload = { posts, nextCursor };

        setCached(cacheKey, payload, 20000);
        return res.status(200).json(usePagination ? payload : posts);
    } catch {
        return res.status(500).json({ message: "Unable to load explore posts." });
    }
};

export const getFeedController = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId).select("followings blockedUsers mutedUsers");
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const authorIds = [...new Set([userId, ...(user.followings || []).map(String)])];
        const authors = await User.find({ _id: { $in: authorIds } })
            .select("username firstName lastName profilePhoto isPrivate followers posts blockedUsers");
        const tenDaysAgo = new Date();
        tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

        const feed = authors
            // Keeps only authors whose posts this viewer is allowed to see.
            // Private accounts appear only for themselves and approved followers.
            .filter((author) =>
                !user.mutedUsers?.some((mutedId) => String(mutedId) === String(author._id)) &&
                canViewProfile(author, userId, user.blockedUsers)
            )
            .flatMap((author) => author.posts
                .filter((post) => post.createdAt >= tenDaysAgo)
                .map((post) => ({
                    ...post.toJSON(),
                    userId: postOwnerDetails(author),
                })))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        return res.status(200).json(feed);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load feed." });
    }
};

export const getUserPostsController = async (req, res) => {
    try {
        const [user, viewer] = await Promise.all([
            User.findById(req.params.userId).select("isPrivate followers blockedUsers posts"),
            req.user?.id ? User.findById(req.user.id).select("blockedUsers") : null,
        ]);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        if (!canViewProfile(user, req.user && req.user.id, viewer?.blockedUsers)) {
            return res.status(403).json({ message: "This profile is private." });
        }
        return res.status(200).json(user.posts);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load posts." });
    }
};

export const likePostController = async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }
        const owner = await requirePostAccess(post, req.user.id, res);
        if (!owner) {
            return;
        }

        post.likes = post.likes || new Map();
        const wasLiked = Boolean(post.likes.get(String(req.user.id)));
        if (wasLiked) {
            post.likes.delete(String(req.user.id));
        } else {
            post.likes.set(String(req.user.id), true);
        }
        await post.save();

        const embeddedPost = owner.posts.id(post._id);
        if (embeddedPost) {
            // Updates the saved post copy inside the user's account after changing likes.
            // Profile pages read that copy, so both saved versions must stay in sync.
            embeddedPost.likes = post.likes;
            await owner.save();
        }
        if (wasLiked) {
            await Notification.deleteOne({
                recipient: owner._id,
                actor: req.user.id,
                type: "like",
                entityId: post._id,
            });
        } else {
            await createNotification({
                recipient: owner._id,
                actor: req.user.id,
                type: "like",
                entityId: post._id,
            });
        }
        return res.status(200).json(post);
    } catch (err) {
        return res.status(500).json({ message: "Unable to update like." });
    }
};

export const commentPostController = async (req, res) => {
    try {
        const { comment } = req.body;
        if (typeof comment !== "string" || !comment.trim() || comment.length > 1000) {
            return res.status(400).json({ message: "Comments must be between 1 and 1000 characters." });
        }

        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }
        const owner = await requirePostAccess(post, req.user.id, res);
        if (!owner) {
            return;
        }

        const newComment = await Comment.create({
            userId: req.user.id,
            comment: comment.trim(),
        });
        post.comments.push(newComment._id);
        await post.save();

        const embeddedPost = owner.posts.id(post._id);
        if (embeddedPost) {
            // Copies the new comment list into the post saved inside the user's account.
            // Profile pages read that copy, so the two saved versions must stay in sync.
            embeddedPost.comments = post.comments;
            await owner.save();
        }
        await createNotification({
            recipient: owner._id,
            actor: req.user.id,
            type: "comment",
            entityId: post._id,
        });
        return res.status(200).json(post);
    } catch (err) {
        return res.status(500).json({ message: "Unable to add comment." });
    }
};

export const getCommentsController = async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }
        const owner = await requirePostAccess(post, req.user.id, res);
        if (!owner) {
            return;
        }

        const comments = await Comment.find({ _id: { $in: post.comments || [] } });
        const commentUsers = await User.find({
            _id: { $in: comments.map((comment) => comment.userId) },
        }).select("username profilePhoto");
        const usersById = new Map(commentUsers.map((user) => [String(user._id), user]));
        const formattedComments = comments.map((comment) => {
            const user = usersById.get(String(comment.userId));
            return {
                _id: comment._id,
                comment: comment.comment,
                userId: comment.userId,
                username: user ? user.username : "",
                profilePhoto: user ? user.profilePhoto : "",
                createdAt: comment.createdAt,
            };
        });
        return res.status(200).json(formattedComments);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load comments." });
    }
};
