// Handles account creation, email confirmation, sign-in, sign-out, and refreshing account details.
// Keeping these account actions together makes the sign-in flow easier to follow.
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { isModeratorId } from "../utils/moderatorAccess.js";
import { sendToken } from "../utils/jwtToken.js";
import { hasEmailConfiguration, sendPasswordResetEmail } from "../utils/sendEmail.js";
import { isStrongPassword, PASSWORD_REQUIREMENTS_MESSAGE } from "../utils/passwordValidation.js";
import { hashString } from "../utils/hashString.js";
import { compareString } from "../utils/compareString.js";
import PasswordReset from "../models/PasswordReset.js";
export const registerController = async(req,res)=>{
    try{
        const {
            email = "",
            username = "",
            password = "",
            firstName = "",
            lastName = "",
            date_of_birth,
            profilePhoto,
        } = req.body;
        const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        const normalizedUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
        const normalizedFirstName = typeof firstName === "string" ? firstName.trim() : "";
        const normalizedLastName = typeof lastName === "string" ? lastName.trim() : "";
        const validDate = date_of_birth ? new Date(date_of_birth) : null;
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
        const validUsername = /^[a-z0-9_.]{5,20}$/.test(normalizedUsername);
        const validPassword = isStrongPassword(password);

        if (!validEmail || normalizedEmail.length > 254 || !validUsername ||
            !validPassword || normalizedFirstName.length < 2 || normalizedFirstName.length > 50 ||
            normalizedLastName.length > 50 ||
            (validDate && (!Number.isFinite(validDate.getTime()) || validDate.getTime() >= Date.now()))) {
            return res.status(400).json({ message: "Invalid registration details." });
        }

        const resolvedProfilePhoto = profilePhoto
            ? profilePhoto
            : "https://res.cloudinary.com/dl5qnhrkx/image/upload/v1704699496/Frink%20Assets/default%20user.png";
        if (typeof resolvedProfilePhoto !== "string" || resolvedProfilePhoto.length > 2048) {
            return res.status(400).json({ message: "Invalid profile photo URL." });
        }
        let photoUrl;
        try {
            photoUrl = new URL(resolvedProfilePhoto);
        } catch (error) {
            return res.status(400).json({ message: "Invalid profile photo URL." });
        }
        if (photoUrl.protocol !== "https:" || photoUrl.hostname !== "res.cloudinary.com") {
            return res.status(400).json({ message: "Profile photos must use the approved image host." });
        }

        const [emailExists, usernameExists] = await Promise.all([
            User.findOne({ email: normalizedEmail }),
            User.findOne({ username: normalizedUsername }),
        ]);
          
        if (emailExists) {
            return res.status(409).json("Email Address already exists");
        } else if(usernameExists){          
            return res.status(409).json("Username already exists");
        } else{
            const salt = await bcrypt.genSalt();
            const HashedPassword = await bcrypt.hash(password,salt);
            const newUser = new User({
                email: normalizedEmail,
                username: normalizedUsername,
                password: HashedPassword,
                firstName: normalizedFirstName,
                lastName: normalizedLastName,
                ...(validDate ? { date_of_birth: validDate } : {}),
                profilePhoto: resolvedProfilePhoto,
                isVerified: true
            });
            await newUser.save();
            return res.status(201).json({
                success: true,
                message: "Account created successfully. You can now sign in.",
            });
        }

    } catch(err){
        if (err.code === 11000) {
            return res.status(409).json({ message: "Email Address or username already exists." });
        }
        return res.status(500).json({ message: "Unable to register account." });
    }
};

export const loginController = async(req,res)=>{
    try{
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required." });
        }
        const user = await User.findOne({email});
        if (!user){
            return res.status(401).json("Invalid email or password");
        } else{
            const validPassword = await bcrypt.compare(password, user.password)
            if (validPassword === false){
                return res.status(401).json("Invalid email or password");
            } else{
                return sendToken(buildAuthenticatedUserDetails(user), res);
            }
        }
    } catch(err){
        return res.status(500).json({ message: "Unable to sign in." });
    }
};

export const buildAuthenticatedUserDetails = (user) => ({
    "username":user.username,
    "posts":user.posts.length,
    "displayName":user.firstName+" "+user.lastName,
    "date_of_birth": user.date_of_birth,
    "email":user.email,
    "followers":user.followers.length,
    "followings":user.followings.length,
    "bio":user.bio,
    "city":user.city,
    "profilePhoto":user.profilePhoto,
    "isPrivate":user.isPrivate,
    "isSearchable":Boolean(user.isSearchable),
    "analyticsConsent":Boolean(user.analyticsConsent),
    "isModerator":isModeratorId(user._id),
    "id":user._id,
    "userPosts":[...user.posts].reverse(),
});

export const logoutController = async(req,res)=>{
    try{
        res.cookie("token",null,{
            expires: new Date(Date.now()),
            httpOnly: true
        });
        return res.status(200).json({
            message:"Logged Out Successfully"
        })
    } catch(err){
        return res.status(500).json({ message: "Unable to log out." });
    }
};

export const autoLogoutController = async(req,res)=>{
    return res.status(200).json({
        message: "success",
        isModerator: isModeratorId(req.user.id),
    });
}

export const getUpdatedUser = async(req, res) => {
    try{
        const {id} = req.body;
        if (id===req.user.id){
            const user = await User.findById(id);
            if (!user) {
                return res.status(404).json({ message: "User not found." });
            }
            const userDetails = {
                "username":user.username,
                "posts":user.posts.length,
                "displayName":user.firstName+" "+user.lastName,
                "email":user.email,
                "followers":user.followers.length,
                "followings":user.followings.length,
                "bio":user.bio,
                "city":user.city,
                "profilePhoto":user.profilePhoto,
                "isPrivate":user.isPrivate,
                "isSearchable":Boolean(user.isSearchable),
                "analyticsConsent":Boolean(user.analyticsConsent),
                "isModerator":isModeratorId(user._id),
                "id":user._id,
                "userPosts":[...user.posts].reverse(),
                "date_of_birth":user.date_of_birth,
            };
            return sendToken(userDetails, res);
        } else{
            return res.status(403).json("Forbidden User");
        }  
    } catch(err){
        return res.status(500).json({ message: "Unable to refresh user." });
    }
};

const GENERIC_FORGOT_PASSWORD_MESSAGE =
    "If an account with that email exists, a password reset link has been sent.";

const findValidResetRecord = async (userId, token) => {
    if (!mongoose.Types.ObjectId.isValid(userId) || typeof token !== "string" || !token.trim()) {
        return { valid: false, status: 400, message: "Password reset link is invalid or has expired." };
    }

    const record = await PasswordReset.findOne({ userId });
    if (!record) {
        return { valid: false, status: 400, message: "Password reset link is invalid or has expired." };
    }

    if (record.expiresAt.getTime() < Date.now()) {
        await PasswordReset.deleteOne({ _id: record._id });
        return { valid: false, status: 410, message: "Password reset link has expired. Please request a new one." };
    }

    const isMatch = await compareString(token, record.tokenHash);
    if (!isMatch) {
        return { valid: false, status: 400, message: "Password reset link is invalid or has expired." };
    }

    const user = await User.findById(userId);
    if (!user) {
        await PasswordReset.deleteOne({ _id: record._id });
        return { valid: false, status: 404, message: "Account not found." };
    }

    return { valid: true, record, user };
};

export const forgotPasswordController = async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

        if (!validEmail || email.length > 254) {
            return res.status(400).json({ message: "Please enter a valid email address." });
        }

        if (!hasEmailConfiguration()) {
            return res.status(503).json({ message: "Password reset email is not configured on this server." });
        }

        const user = await User.findOne({ email });
        if (!user) {
            // Return the same response whether or not an account exists so callers cannot probe registered emails.
            return res.status(200).json({ message: GENERIC_FORGOT_PASSWORD_MESSAGE });
        }

        try {
            await sendPasswordResetEmail(user);
        } catch {
            return res.status(503).json({ message: "Unable to send password reset email. Please try again later." });
        }

        return res.status(200).json({ message: GENERIC_FORGOT_PASSWORD_MESSAGE });
    } catch {
        return res.status(500).json({ message: "Unable to process password reset request." });
    }
};

export const verifyResetTokenController = async (req, res) => {
    try {
        const result = await findValidResetRecord(req.params.userId, req.params.token);
        if (!result.valid) {
            return res.status(result.status).json({ valid: false, message: result.message });
        }
        return res.status(200).json({ valid: true });
    } catch {
        return res.status(500).json({ valid: false, message: "Unable to verify password reset link." });
    }
};

export const resetPasswordController = async (req, res) => {
    try {
        const { userId, token, newPassword } = req.body;
        if (!isStrongPassword(newPassword)) {
            return res.status(400).json({ message: PASSWORD_REQUIREMENTS_MESSAGE });
        }

        const result = await findValidResetRecord(userId, token);
        if (!result.valid) {
            return res.status(result.status).json({ message: result.message });
        }

        const hashedPassword = await hashString(newPassword);
        await Promise.all([
            User.findByIdAndUpdate(result.user._id, { password: hashedPassword }),
            PasswordReset.deleteMany({ userId: result.user._id }),
        ]);

        return res.status(200).json({
            message: "Password reset successfully. You can now sign in with your new password.",
        });
    } catch {
        return res.status(500).json({ message: "Unable to reset password." });
    }
};