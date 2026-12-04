// Handles account creation, email confirmation, sign-in, sign-out, and refreshing account details.
// Keeping these account actions together makes the sign-in flow easier to follow.
import bcrypt from "bcrypt";
import { User } from "../models/User.js";
import { isModeratorId } from "../utils/moderatorAccess.js";
import { sendToken } from "../utils/jwtToken.js";
import { hasEmailConfiguration, sendVerificationEmail } from "../utils/sendEmail.js";
import Verification from "../models/EmailVerification.js";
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
        const validDate = new Date(date_of_birth);
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
        const validUsername = /^[a-z0-9_.]{5,20}$/.test(normalizedUsername);
        const validPassword = typeof password === "string" && password.length >= 8 &&
            /[A-Z]/.test(password) && /[a-z]/.test(password) &&
            /[0-9]/.test(password) && /[!@#$%^&*]/.test(password);

        if (!validEmail || normalizedEmail.length > 254 || !validUsername ||
            !validPassword || normalizedFirstName.length < 2 || normalizedFirstName.length > 50 ||
            normalizedLastName.length > 50 || !Number.isFinite(validDate.getTime()) ||
            validDate.getTime() >= Date.now()) {
            return res.status(400).json({ message: "Invalid registration details." });
        }
        if (!hasEmailConfiguration()) {
            // Checks mail settings before saving an account that must be confirmed by email.
            // This avoids leaving an unusable pending account when mail is unavailable.
            return res.status(503).json({ message: "Email verification is not configured on this server." });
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
                date_of_birth,
                profilePhoto: resolvedProfilePhoto
            });
            const savedUser = await newUser.save();
            try {
                await sendVerificationEmail(savedUser);
            } catch (error) {
                // Removes the new account and confirmation code if the email cannot be sent.
                // Rolling back both saved records lets the person retry registration cleanly.
                await Promise.all([
                    Verification.deleteMany({ userId: savedUser._id }),
                    User.deleteOne({ _id: savedUser._id }),
                ]);
                return res.status(503).json({ message: "Unable to send verification email. Please try again later." });
            }
            return res.status(201).json({
                success: "PENDING",
                message: "Verification email has been sent to your account. Check your email for further instructions.",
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
            } else if(user.isVerified===false){
                return res.status(403).json("Email not verified, please check your mail");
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