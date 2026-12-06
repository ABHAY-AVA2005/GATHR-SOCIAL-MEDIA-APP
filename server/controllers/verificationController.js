// Checks email confirmation links and either activates or removes pending accounts.
// A successful link is deleted afterward so it cannot confirm the account twice.
import Verification from "../models/EmailVerification.js";
import { User } from "../models/User.js";
import { compareString } from "../utils/compareString.js";

export const verifyEmailController = async (req, res) => {
    const { userId, token } = req.params;
    const prefersJson = Boolean(req.headers.accept && req.headers.accept.includes("application/json"));

    const sendVerificationResponse = (status, success, message) => {
        if (prefersJson) {
            return res.status(status).json({ success, message });
        }
        return res.status(status).send(`<html><body><p>${message}</p></body></html>`);
    };

    try {
        const result = await Verification.findOne({ userId });

        if (result) {
            const { expiresAt, token: hashedToken } = result;

            if (expiresAt < Date.now()) {
                // Removes the expired code and the account that never confirmed its email.
                // This prevents an old registration from remaining available indefinitely.
                await Verification.findOneAndDelete({ userId });
                await User.findOneAndDelete({ _id: userId });

                return sendVerificationResponse(prefersJson ? 410 : 200, false, "Verification token has expired.");
            } else {
                // Checks the supplied code against its saved one-way hash while it is valid.
                // Only a matching code allows the account to become active.
                const isMatch = await compareString(token, hashedToken);

                if (isMatch) {
                    await User.findOneAndUpdate({ _id: userId }, { isVerified: true });
                    await Verification.findOneAndDelete({ userId });

                    return sendVerificationResponse(200, true, "Email verified successfully");
                } else {
                    // Rejects a code that does not match the saved value.
                    // Leaving account data unchanged ensures an invalid link grants no access.
                    return sendVerificationResponse(prefersJson ? 400 : 200, false, "Verification failed or link is invalid");
                }
            }
        } else {
            // A missing code record means the link is unknown, expired, or already used.
            // Without a matching saved record, the account cannot be confirmed.
            return sendVerificationResponse(prefersJson ? 400 : 200, false, "Invalid verification link. Try again later.");
        }
    } catch {
        return sendVerificationResponse(500, false, "An error occurred during verification.");
    }
};
