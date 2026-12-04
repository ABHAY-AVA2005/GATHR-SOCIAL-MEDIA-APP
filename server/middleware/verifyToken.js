// Checks the GATHR login token, a server-issued code that proves who sent the request.
// Later request handlers use that verified identity instead of trusting a browser-supplied user ID.
import jwt from "jsonwebtoken";

const getUserFromRequest = (req) => {
    const authorization = req.header("Authorization");
    const match = authorization && authorization.match(/^GATHR\s+(\S+)$/);
    if (!match || !process.env.SECRET) {
        throw new Error("Missing or invalid authorization token.");
    }

    const payload = jwt.verify(match[1], process.env.SECRET);
    if (!payload.user || !payload.user.id) {
        throw new Error("Invalid authorization token.");
    }

    if (payload.expires) {
        const customExpiry = new Date(payload.expires).getTime();
        if (!Number.isFinite(customExpiry) || customExpiry <= Date.now()) {
            throw new Error("Authorization token expired.");
        }
    }

    return payload.user;
};

export const verifyToken = (req, res, next) => {
    try {
        req.user = getUserFromRequest(req);
        return next();
    } catch (error) {
        return res.status(401).send("Please Login");
    }
};

export const optionalVerifyToken = (req, res, next) => {
    // Allows a public profile request to continue when no login token is supplied.
    // Rejects an invalid supplied token instead of silently treating its sender as anonymous.
    if (!req.header("Authorization")) {
        return next();
    }

    try {
        req.user = getUserFromRequest(req);
        return next();
    } catch (error) {
        return res.status(401).send("Please Login");
    }
};
