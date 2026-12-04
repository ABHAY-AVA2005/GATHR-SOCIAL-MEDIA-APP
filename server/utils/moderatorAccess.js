const moderatorIds = () => (process.env.GATHR_MODERATOR_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

export const isModeratorId = (userId) => moderatorIds().includes(String(userId));
