// Handles profile lookup, search, follow requests, and suggested accounts.
// These actions also check who may see information from private profiles.
import { User } from "../models/User.js";
import { createNotification } from "../utils/createNotification.js";
import { canViewProfile } from "../utils/profileAccess.js";

const includesId = (ids, id) => (ids || []).some((value) => String(value) === String(id));
// Converts MongoDB account IDs to text before comparing them in follower relationships.
// This makes matching IDs equal even when the database returns them in different forms.
const withoutId = (ids, id) => (ids || []).filter((value) => String(value) !== String(id));
const addId = (ids, id) => includesId(ids, id) ? ids : [...(ids || []), id];

export const getUserController = async (req, res) => {
    try {
        const { username } = req.params;
        const user = await User.findOne({username:username}).select('-password');
        if (!user) {
            return res.status(404).json("User not exists");
        }

        const viewerId = req.user && req.user.id;
        const viewer = viewerId ? await User.findById(viewerId).select("blockedUsers mutedUsers") : null;
        const isBlockedByViewer = viewerId ? includesId(viewer?.blockedUsers, user._id) : false;
        const isBlockingViewer = viewerId ? includesId(user.blockedUsers, viewerId) : false;
        if (isBlockedByViewer || isBlockingViewer) {
            return res.status(200).json({
                id: user._id,
                username: user.username,
                isPrivate: true,
                isSearchable: false,
                isBlocked: true,
                isBlockedByViewer,
                profileposts: null,
            });
        }
        const isFollowing = viewerId ? includesId(user.followers, viewerId) : false;
        const isRequested = viewerId ? includesId(user.requests, viewerId) : false;
        const isFollower = viewerId ? includesId(user.followings, viewerId) : false;
        const userDetails = {
            id: user._id,
            username: user.username,
            displayName: `${user.firstName} ${user.lastName}`,
            followers: user.followers.length,
            followings: user.followings.length,
            posts: user.posts.length,
            bio: user.bio,
            city: user.city,
            profilePhoto: user.profilePhoto,
            isPrivate: user.isPrivate,
            isSearchable: Boolean(user.isSearchable),
            isBlocked: false,
            isBlockedByViewer: false,
            isMuted: viewerId ? includesId(viewer?.mutedUsers, user._id) : false,
            isFollowing,
            isRequested,
            isFollower,
            profileposts: canViewProfile(user, viewerId, viewer?.blockedUsers) ? user.posts : null,
        };
        return res.status(200).json(userDetails);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load this profile." });
    }
};

export const searchUserController = async(req,res)=>{
    try{
        const searchTerm = String(req.params.q || "").trim();
        if (!searchTerm || searchTerm.length > 50) {
            return res.status(400).json({ message: "Search term must be between 1 and 50 characters." });
        }
        const escapedSearchTerm = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const viewerId = req.user?.id;
        const viewer = viewerId ? await User.findById(viewerId).select("blockedUsers") : null;
        const users = await User.find({
            ...(viewerId ? { _id: { $nin: [...(viewer?.blockedUsers || []), viewerId] } } : {}),
            ...(viewerId ? { blockedUsers: { $ne: viewerId } } : {}),
            $or:[
                { username: { $regex: `^${escapedSearchTerm}`, $options: 'i' } },
                { firstName: { $regex: `^${escapedSearchTerm}`, $options: 'i' } },
                { lastName: { $regex: `^${escapedSearchTerm}`, $options: 'i' } },
            ],
        }).select("username firstName lastName profilePhoto blockedUsers").limit(20);
        const visibleUsers = users
            .filter((user) => !viewerId || !includesId(user.blockedUsers, viewerId))
            .map(({ username, firstName, lastName, profilePhoto, _id }) => ({
                _id, username, firstName, lastName, profilePhoto,
            }));
        return res.status(200).json(visibleUsers);
    } catch (err) {
        return res.status(500).json({ message: "Unable to search users." });
    }
};

export const getFollowersController = async (req, res) => {
    try {
        const { username } = req.params;
        const user = await User.findOne({username});
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        const viewer = await User.findById(req.user.id).select("blockedUsers");
        if (!canViewProfile(user, req.user.id, viewer?.blockedUsers)) {
            return res.status(403).json({ message: "This profile is private." });
        }
        const followers = await User.find({ _id: { $in: user.followers } })
            .select("firstName lastName profilePhoto username");
        return res.status(200).json(followers);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load followers." });
    }
};

export const getFollowingsController = async (req, res) => {
    try {       
        const { username } = req.params;
        const user = await User.findOne({username});
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        const viewer = await User.findById(req.user.id).select("blockedUsers");
        if (!canViewProfile(user, req.user.id, viewer?.blockedUsers)) {
            return res.status(403).json({ message: "This profile is private." });
        }
        const followings = await User.find({ _id: { $in: user.followings } })
            .select("firstName lastName profilePhoto username");
        return res.status(200).json(followings);
    } catch (err) {
        return res.status(500).json({ message: "Unable to load following." });
    }
};

export const followController = async (req, res) => {
    try {
        const { id, otherUserId } = req.params;
        if (String(id) !== String(req.user.id)) {
            return res.status(403).json({ message: "You cannot change another user's follows." });
        }
        if (String(id) === String(otherUserId)) {
            return res.status(400).json({ message: "You cannot follow yourself." });
        }

        const [user, otherUser] = await Promise.all([
            User.findById(id),
            User.findById(otherUserId),
        ]);
        if (!user || !otherUser) {
            return res.status(404).json({ message: "User not found." });
        }
        if (includesId(user.blockedUsers, otherUserId) || includesId(otherUser.blockedUsers, id)) {
            return res.status(403).json({ message: "Follow actions are unavailable for this account." });
        }

        let notificationType = null;
        if (includesId(user.followings, otherUserId)) {
            user.followings = withoutId(user.followings, otherUserId);
            otherUser.followers = withoutId(otherUser.followers, id);
        } else if (includesId(user.sent_requests, otherUserId)) {
            user.sent_requests = withoutId(user.sent_requests, otherUserId);
            otherUser.requests = withoutId(otherUser.requests, id);
        } else if (otherUser.isPrivate) {
            // Adds a pending request instead of immediately following a private account.
            // The account owner must approve it before the follower link is added.
            user.sent_requests = addId(user.sent_requests, otherUserId);
            otherUser.requests = addId(otherUser.requests, id);
            notificationType = "follow_request";
        } else {
            user.followings = addId(user.followings, otherUserId);
            otherUser.followers = addId(otherUser.followers, id);
            notificationType = "follow";
        }

        await Promise.all([user.save(), otherUser.save()]);
        if (notificationType) {
            await createNotification({ recipient: otherUserId, actor: id, type: notificationType });
        }
        return res.status(200).json({ message: "Success" });
    } catch (err) {
        return res.status(500).json({ message: "Unable to update follow status." });
    }
};

export const acceptRequestController = async (req,res) => {
    try{
        const { id, otherUserId } = req.params;
        if (String(id) !== String(req.user.id)) {
            return res.status(403).json({ message: "You cannot accept requests for another account." });
        }
        const [user, otherUser] = await Promise.all([
            User.findById(id),
            User.findById(otherUserId),
        ]);
        if (!user || !otherUser) {
            return res.status(404).json({ message: "User not found." });
        }
        if (includesId(user.blockedUsers, otherUserId) || includesId(otherUser.blockedUsers, id)) {
            return res.status(403).json({ message: "Follow actions are unavailable for this account." });
        }
        if (!includesId(user.requests, otherUserId)) {
            return res.status(403).json({ message: "No follow request exists for this user." });
        }

        // Adds the approved relationship to both accounts' follower lists.
        // Removing both pending requests prevents an outdated approval from remaining.
        user.followers = addId(user.followers, otherUserId);
        otherUser.followings = addId(otherUser.followings, id);
        user.requests = withoutId(user.requests, otherUserId);
        otherUser.sent_requests = withoutId(otherUser.sent_requests, id);
        await Promise.all([user.save(), otherUser.save()]);
        await createNotification({ recipient: otherUserId, actor: id, type: "follow_accepted" });
        return res.status(200).json({ message: "Success" });
    } catch (err) {
        return res.status(500).json({ message: "Unable to accept follow request." });
    }
}

export const getRecUserController = async(req,res)=>{
    try{
        const { id } = req.params;
        if (String(id) !== String(req.user.id)) {
            return res.status(403).json({ message: "You cannot view another user's recommendations." });
        }
        const user = await User.findById(id).select("followings blockedUsers mutedUsers");
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        const excludedIds = [...(user.followings || []), ...(user.blockedUsers || []), ...(user.mutedUsers || []), id];
        // Suggests accounts followed by people the user already follows.
        // Fills any remaining slots with other accounts while keeping the result capped.
        const followedByFollowings = await User.find({ _id: { $in: user.followings || [] } }).select("followings");
        const followedByFollowingsIds = followedByFollowings.flatMap((following) => following.followings || []);
        const recommendedUsers = await User.find({
            _id: { $in: followedByFollowingsIds, $nin: excludedIds },
            blockedUsers: { $ne: id },
        }).limit(20).select("username profilePhoto");
        const remaining = 20 - recommendedUsers.length;
        if (remaining <= 0) {
            return res.status(200).json(recommendedUsers);
        }

        const excludeIds = [...excludedIds, ...recommendedUsers.map((candidate) => candidate._id)];
        const moreRecommendations = await User.find({
            _id: { $nin: excludeIds },
            blockedUsers: { $ne: id },
        })
            .limit(remaining)
            .select("username profilePhoto");
        return res.status(200).json([...recommendedUsers, ...moreRecommendations]);
    } catch(err){
        return res.status(500).json({message: "Unable to load recommendations."});
    }
};

export const blockUserController = async (req, res) => {
    try {
        const { id, otherUserId } = req.params;
        if (String(id) !== String(req.user.id)) {
            return res.status(403).json({ message: "You cannot change another user's block list." });
        }
        if (String(id) === String(otherUserId)) {
            return res.status(400).json({ message: "You cannot block yourself." });
        }
        const [user, otherUser] = await Promise.all([
            User.findById(id),
            User.findById(otherUserId),
        ]);
        if (!user || !otherUser) {
            return res.status(404).json({ message: "User not found." });
        }

        const blocked = !includesId(user.blockedUsers, otherUserId);
        user.blockedUsers = blocked
            ? addId(user.blockedUsers, otherUserId)
            : withoutId(user.blockedUsers, otherUserId);
        if (blocked) {
            user.followings = withoutId(user.followings, otherUserId);
            user.followers = withoutId(user.followers, otherUserId);
            user.sent_requests = withoutId(user.sent_requests, otherUserId);
            user.requests = withoutId(user.requests, otherUserId);
            otherUser.followings = withoutId(otherUser.followings, id);
            otherUser.followers = withoutId(otherUser.followers, id);
            otherUser.sent_requests = withoutId(otherUser.sent_requests, id);
            otherUser.requests = withoutId(otherUser.requests, id);
        }
        await Promise.all([user.save(), otherUser.save()]);
        return res.status(200).json({ blocked });
    } catch (err) {
        return res.status(500).json({ message: "Unable to update block status." });
    }
};

export const muteUserController = async (req, res) => {
    try {
        const { id, otherUserId } = req.params;
        if (String(id) !== String(req.user.id)) {
            return res.status(403).json({ message: "You cannot change another user's muted list." });
        }
        if (String(id) === String(otherUserId)) {
            return res.status(400).json({ message: "You cannot mute yourself." });
        }
        const [user, otherUser] = await Promise.all([
            User.findById(id),
            User.findById(otherUserId),
        ]);
        if (!user || !otherUser) {
            return res.status(404).json({ message: "User not found." });
        }
        const muted = !includesId(user.mutedUsers, otherUserId);
        user.mutedUsers = muted
            ? addId(user.mutedUsers, otherUserId)
            : withoutId(user.mutedUsers, otherUserId);
        await user.save();
        return res.status(200).json({ muted });
    } catch (err) {
        return res.status(500).json({ message: "Unable to update mute status." });
    }
};
