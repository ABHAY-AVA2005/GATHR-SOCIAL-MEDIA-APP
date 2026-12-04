// Verifies Google's signed identity token and matches its verified email to an existing GATHR account.
// It never creates accounts; a trusted Google email may satisfy GATHR's existing email-verification state.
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
        // The configured client ID is the expected token audience, preventing cross-app token reuse.
        // Google-auth-library also verifies the signature and expiry against Google's signing keys.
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
            // Google has already confirmed control of this exact verified email address.
            // Marking the existing GATHR account verified avoids a second email challenge.
            user.isVerified = true;
            await user.save();
        }

        return sendToken(buildAuthenticatedUserDetails(user), res);
    } catch {
        return res.status(500).json({ message: "Unable to complete Google sign-in." });
    }
};
