// Restricts protected moderation endpoints to IDs in the server-side allowlist.
// Client-side role flags are display hints only and cannot authorize API access.
import { isModeratorId } from "../utils/moderatorAccess.js";

export const requireModerator = (req, res, next) => {
    if (!isModeratorId(req.user?.id)) {
        return res.status(403).json({ message: "Moderator access is required." });
    }
    return next();
};
