// Checks email confirmation links and either activates or removes pending accounts.
// A successful link is deleted afterward so it cannot confirm the account twice.
import Verification from "../models/EmailVerification.js";
import { User } from "../models/User.js";
import { compareString } from "../utils/compareString.js";

export const verifyEmailController = async (req, res) => {
    const { userId, token } = req.params;

    try {
        const result = await Verification.findOne({ userId });

        if (result) {
            const { expiresAt, token: hashedToken } = result;

            if (expiresAt < Date.now()) {
                // Removes the expired code and the account that never confirmed its email.
                // This prevents an old registration from remaining available indefinitely.
                await Verification.findOneAndDelete({ userId });
                await User.findOneAndDelete({ _id: userId });

                const message = "Verification token has expired.";
                res.status(200).send(`<html><body><p>${message}</p></body></html>`);
            } else {
                // Checks the supplied code against its saved one-way hash while it is valid.
                // Only a matching code allows the account to become active.
                const isMatch = await compareString(token, hashedToken);

                if (isMatch) {
                    await User.findOneAndUpdate({ _id: userId }, { isVerified: true });
                    await Verification.findOneAndDelete({ userId });

                    const message = "Email verified successfully";
                    res.status(200).send(`<html><body><p>${message}</p></body></html>`);
                } else {
                    // Rejects a code that does not match the saved value.
                    // Leaving account data unchanged ensures an invalid link grants no access.
                    const message = "Verification failed or link is invalid";
                    res.status(200).send(`<html><body><p>${message}</p></body></html>`);
                }
            }
        } else {
            // A missing code record means the link is unknown, expired, or already used.
            // Without a matching saved record, the account cannot be confirmed.
            const message = "Invalid verification link. Try again later.";
            res.status(200).send(`<html><body><p>${message}</p></body></html>`);
        }
    } catch {
        const message = "An error occurred during verification.";
        res.status(500).send(`<html><body><p>${message}</p></body></html>`);
    }
};
