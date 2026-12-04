import { User } from "../models/User.js";
import { buildAuthenticatedUserDetails } from "./authController.js";
import { sendToken } from "../utils/jwtToken.js";
import { verifyGoogleIdToken } from "../services/googleAuthService.js";

const signInFailureMessage = "Unable to sign in with this Google account. Use a verified Google email that matches an existing GATHR account.";

export const googleConfigController = (req, res) => res.status(200).json({
    clientId: process.env.GOOGLE_CLIENT_ID || "",
});

export const googleLoginController = async (req, res) => {
    const credential = typeof req.body.credential === "string" ? req.body.credential : "";
    if (!credential || credential.length > 10000) {
        return res.status(400).json({ message: "A valid Google sign-in credential is required." });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
        return res.status(503).json({ message: "Google sign-in is not configured on this server." });
    }

    let payload;
    try {
        const ticket = await verifyGoogleIdToken(credential, clientId);
        payload = ticket.getPayload();
    } catch {
        return res.status(401).json({ message: signInFailureMessage });
    }

    if (!payload || payload.email_verified !== true || typeof payload.email !== "string") {
        return res.status(401).json({ message: signInFailureMessage });
    }

    try {
        const user = await User.findOne({ email: payload.email.trim().toLowerCase() });
        if (!user) {
            return res.status(401).json({ message: signInFailureMessage });
        }

        if (!user.isVerified) {
            user.isVerified = true;
            await user.save();
        }

        return sendToken(buildAuthenticatedUserDetails(user), res);
    } catch {
        return res.status(500).json({ message: "Unable to complete Google sign-in." });
    }
};
