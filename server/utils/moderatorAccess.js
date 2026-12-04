// Reads the moderator allowlist from server configuration and normalizes IDs before comparison.
// Privilege is derived only from this server-side list, never from client-supplied role data.
const moderatorIds = () => (process.env.GATHR_MODERATOR_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

export const isModeratorId = (userId) => moderatorIds().includes(String(userId));
