import { isModeratorId } from "../utils/moderatorAccess.js";

export const requireModerator = (req, res, next) => {
    if (!isModeratorId(req.user?.id)) {
        return res.status(403).json({ message: "Moderator access is required." });
    }
    return next();
};
