// Creates a GATHR login token, a server-signed code containing the user's account identity.
// The browser sends this code later so the server recognizes the user without a password.
import jwt from "jsonwebtoken";
import dotenv from 'dotenv';
const env = dotenv.config();
const secret = process.env.SECRET;

export const sendToken = (userDetails, res) => {
    if (!secret) {
        throw new Error("SECRET must be configured before issuing authentication tokens.");
    }

    // Adds a readable expiration date alongside the token's automatic expiry setting.
    // The login check rejects the code after this date so old sessions cannot continue.
    const token = jwt.sign({
        user: userDetails,
        expires: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    }, secret, { expiresIn: "3h" });
    
    return res.status(200).json({user:userDetails,token:token});
};
