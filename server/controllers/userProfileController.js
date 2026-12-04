// Changes the signed-in user's privacy setting, profile details, and picture.
// Using the verified account ID prevents one person from editing another person's profile.
import { User } from "../models/User.js";

export const privatePublicController = async(req,res) => {
    try {
        const {id} = req.params;
        if (String(id) !== String(req.user.id)) {
            return res.status(403).json({ message: "You cannot change another user's privacy setting." });
        }
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        const isprivate = user.isPrivate;
        user.isPrivate = !isprivate;
        user.isSearchable = false;
        await user.save();

        return res.status(200).json(isprivate ? "Switched To Public" : "Switched To Private");
    } catch(err){
        return res.status(500).json({ message: "Unable to update privacy setting." });
    }
}
export const updateProfileController = async(req,res)=>{
    try{
        const {id} = req.user
        const {
            username,
            date_of_birth,
            bio,
            city,
            isPrivate,
            isSearchable,
            analyticsConsent,
        } = req.body
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        const validDate = typeof date_of_birth === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(date_of_birth) &&
            Number.isFinite(Date.parse(date_of_birth)) &&
            new Date(date_of_birth).toISOString().slice(0, 10) === date_of_birth &&
            Date.parse(date_of_birth) < Date.now();
        if (typeof username !== "string" || !/^[a-z0-9_.]{5,20}$/i.test(username.trim()) ||
            typeof bio !== "string" || bio.length > 150 ||
            typeof city !== "string" || city.length > 30 || !validDate ||
            (isPrivate !== undefined && typeof isPrivate !== "boolean") ||
            (isSearchable !== undefined && typeof isSearchable !== "boolean") ||
            (analyticsConsent !== undefined && typeof analyticsConsent !== "boolean")) {
            return res.status(400).json({ message: "Invalid profile details." });
        }
        const nextIsPrivate = isPrivate === undefined ? Boolean(user.isPrivate) : isPrivate;
        const nextIsSearchable = isSearchable === undefined
            ? Boolean(user.isSearchable)
            : isSearchable;
        if (nextIsPrivate && nextIsSearchable) {
            return res.status(400).json({
                message: "Search engines can only index public profiles.",
            });
        }
        const normalizedUsername = username.trim().toLowerCase();
        const existingUsername = await User.findOne({
            username: normalizedUsername,
            _id: { $ne: id },
        });
        if (existingUsername) {
            return res.status(409).json({ message: "Username already exists." });
        }
        user.username = normalizedUsername;
        user.bio = bio.trim();
        user.city = city.trim();
        user.date_of_birth = date_of_birth;
        user.isPrivate = nextIsPrivate;
        user.isSearchable = nextIsSearchable;
        if (analyticsConsent !== undefined) {
            user.analyticsConsent = analyticsConsent;
        }
        await user.save();
        return res.status(200).json("Profile Updated");
    } catch(err){
        return res.status(500).json({ message: "Unable to update profile." });
    }
}
export const updateProfilePhoto = async(req,res)=>{
    try{
        const {id} = req.user
        const {
            imagelink
        } = req.body
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        if (typeof imagelink !== "string" || imagelink.length > 2048) {
            return res.status(400).json({ message: "Invalid profile photo URL." });
        }
        let photoUrl;
        try {
            photoUrl = new URL(imagelink);
        } catch (error) {
            return res.status(400).json({ message: "Invalid profile photo URL." });
        }
        if (photoUrl.protocol !== "https:" || photoUrl.hostname !== "res.cloudinary.com") {
            return res.status(400).json({ message: "Profile photos must use the approved image host." });
        }
        user.profilePhoto = imagelink;
        await user.save();
        return res.status(200).json("Profile Photo Updated");
    } catch(err){
        return res.status(500).json({ message: "Unable to update profile photo." });
    }
}