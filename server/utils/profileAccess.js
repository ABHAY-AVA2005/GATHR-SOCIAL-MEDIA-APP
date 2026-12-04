// Checks whether the viewer may see content from a private account.
// Reusing this rule keeps profile, feed, and post access consistent.
const includesId = (ids, id) => (ids || []).some((value) => String(value) === String(id));

export const canViewProfile = (profile, viewerId, viewerBlockedIds = []) => {
    if (!profile) {
        return false;
    }

    const profileId = profile._id || profile.id;
    if (viewerId && String(profileId) === String(viewerId)) {
        return true;
    }

    if (!viewerId) {
        return !profile.isPrivate;
    }

    if (includesId(profile.blockedUsers, viewerId) || includesId(viewerBlockedIds, profileId)) {
        return false;
    }

    if (!profile.isPrivate) {
        return true;
    }

    return includesId(profile.followers, viewerId);
};
