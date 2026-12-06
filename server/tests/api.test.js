// Exercises web requests against a uniquely named MongoDB document database for testing.
// Separating test data prevents these checks from changing real application records.
import "dotenv/config";
import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../app.js";
import { User } from "../models/User.js";
import { Post, Comment } from "../models/Post.js";
import { Report } from "../models/Report.js";
import PasswordReset from "../models/PasswordReset.js";
import { googleOAuthClient } from "../services/googleAuthService.js";

const TEST_DB_NAME = `gathr_audit_test_${process.pid}`;
const TEST_PASSWORD = "AuditPass123!";
const CONFIG_KEYS = [
    "RESEND_API_KEY",
    "RESEND_FROM_EMAIL",
    "RESEND_FROM",
    "APP_URL",
    "app_url",
    "GATHR_MODERATOR_IDS",
    "GOOGLE_CLIENT_ID",
];
const savedEmailConfig = Object.fromEntries(
    CONFIG_KEYS.map((key) => [key, process.env[key]])
);

for (const key of CONFIG_KEYS) {
    delete process.env[key];
}

let server;
let apiBase;
let owner;
let follower;
let stranger;
let publicUser;
let privatePost;
let testUsernamePrefix;
let passwordHash;

const isolatedDatabaseUri = () => {
    const configuredUri = process.env.GATHR_AUDIT_DB_URI || process.env.DB;
    let uri;
    try {
        uri = new URL(configuredUri);
    } catch (error) {
        uri = new URL("mongodb://127.0.0.1:27017");
    }
    if (!["mongodb:", "mongodb+srv:"].includes(uri.protocol)) {
        uri = new URL("mongodb://127.0.0.1:27017");
    }
    uri.pathname = `/${TEST_DB_NAME}`;
    return uri.toString();
};

const createUser = (username, overrides = {}) => User.create({
    email: `${username}@example.test`,
    username,
    password: passwordHash,
    firstName: username,
    lastName: "Audit",
    date_of_birth: new Date("1990-01-01T00:00:00.000Z"),
    isVerified: true,
    ...overrides,
});

const tokenFor = (user) => jwt.sign(
    { user: { id: String(user._id), username: user.username } },
    process.env.SECRET,
    { expiresIn: "1h" }
);

const request = (path, { method = "GET", token, body } = {}) => {
    const headers = {};
    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }
    if (token) {
        headers.Authorization = `GATHR ${token}`;
    }
    return fetch(`${apiBase}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
};

describe("GATHR API", () => {
before(async () => {
    assert.ok(process.env.SECRET, "SECRET must be configured before running API tests.");
    await mongoose.connect(isolatedDatabaseUri());
    assert.equal(mongoose.connection.name, TEST_DB_NAME, "Tests must use the isolated audit database.");

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    apiBase = `http://127.0.0.1:${server.address().port}`;

    testUsernamePrefix = `audit${process.pid}`;
    passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);
    owner = await createUser(`${testUsernamePrefix}owner`, { isPrivate: true });
    follower = await createUser(`${testUsernamePrefix}follower`);
    stranger = await createUser(`${testUsernamePrefix}stranger`);
    publicUser = await createUser(`${testUsernamePrefix}public`);

    owner.followers = [String(follower._id)];
    follower.followings = [String(owner._id)];
    await Promise.all([owner.save(), follower.save()]);

    privatePost = await Post.create({
        userId: String(owner._id),
        desc: "Private audit post",
        img: "https://res.cloudinary.com/example/image/upload/audit.jpg",
        likes: {},
    });
    const comment = await Comment.create({
        userId: String(follower._id),
        comment: "Approved follower comment",
    });
    privatePost.comments.push(comment._id);
    await privatePost.save();
    owner.posts.push(privatePost);
    await owner.save();
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === TEST_DB_NAME) {
        // Deletes the test database only if this connection still points to its unique name.
        // This cleanup removes temporary test records without affecting other databases.
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
    for (const key of CONFIG_KEYS) {
        if (savedEmailConfig[key] === undefined) {
            delete process.env[key];
        } else {
            process.env[key] = savedEmailConfig[key];
        }
    }
});

test("private profile data cannot be unlocked with a caller-supplied user id", async () => {
    const response = await request(`/users/${owner.username}?id=${follower._id}`);
    assert.equal(response.status, 200);
    const profile = await response.json();
    assert.equal(profile.isFollowing, false);
    assert.equal(profile.profileposts, null);
    assert.equal(profile.isSearchable, false);

    const followerResponse = await request(`/users/${owner.username}`, {
        token: tokenFor(follower),
    });
    assert.equal(followerResponse.status, 200);
    const followerProfile = await followerResponse.json();
    assert.equal(followerProfile.isFollowing, true);
    assert.equal(followerProfile.profileposts.length, 1);
});

test("private post and comment APIs require an approved follower", async () => {
    assert.equal((await request(`/${owner._id}/posts`)).status, 403);
    assert.equal((await request(`/${owner._id}/posts`, { token: tokenFor(stranger) })).status, 403);
    assert.equal((await request(`/${owner._id}/posts`, { token: tokenFor(follower) })).status, 200);

    assert.equal((await request(`/${privatePost._id}`)).status, 403);
    assert.equal((await request(`/${privatePost._id}`, { token: tokenFor(stranger) })).status, 403);
    const visiblePostResponse = await request(`/${privatePost._id}`, { token: tokenFor(follower) });
    assert.equal(visiblePostResponse.status, 200);
    assert.equal((await visiblePostResponse.json()).userId.username, owner.username);

    assert.equal((await request(`/${privatePost._id}/comments`, { token: tokenFor(stranger) })).status, 403);
    const commentsResponse = await request(`/${privatePost._id}/comments`, { token: tokenFor(follower) });
    assert.equal(commentsResponse.status, 200);
    assert.equal((await commentsResponse.json()).length, 1);
});

test("privacy settings can only be changed by the account owner", async () => {
    const path = `/profile/public-private/${owner._id}`;
    assert.equal((await request(path, { method: "PUT" })).status, 401);
    assert.equal((await request(path, { method: "PUT", token: tokenFor(stranger) })).status, 403);
    assert.equal(owner.isPrivate, true);

    await User.findByIdAndUpdate(owner._id, { isSearchable: true });
    const response = await request(path, { method: "PUT", token: tokenFor(owner) });
    assert.equal(response.status, 200);
    assert.equal((await User.findById(owner._id)).isPrivate, false);
    assert.equal((await User.findById(owner._id)).isSearchable, false);
    await User.findByIdAndUpdate(owner._id, { isPrivate: true });
});

test("search indexing is opt-in and disabled for private profiles", async () => {
    const indexUser = await createUser(`${testUsernamePrefix}seo`);
    assert.equal(indexUser.isSearchable, false);

    const profileDetails = {
        username: indexUser.username,
        date_of_birth: "1990-01-01",
        bio: "Public profile for search",
        city: "Test city",
    };
    const enableIndexing = await request("/profile/update-profile", {
        method: "PATCH",
        token: tokenFor(indexUser),
        body: { ...profileDetails, isSearchable: true },
    });
    assert.equal(enableIndexing.status, 200);
    assert.equal((await User.findById(indexUser._id)).isSearchable, true);
    const publicProfileResponse = await request(`/users/${indexUser.username}`);
    assert.equal(publicProfileResponse.status, 200);
    assert.equal((await publicProfileResponse.json()).isSearchable, true);

    const invalidPrivateIndexing = await request("/profile/update-profile", {
        method: "PATCH",
        token: tokenFor(indexUser),
        body: { ...profileDetails, isPrivate: true, isSearchable: true },
    });
    assert.equal(invalidPrivateIndexing.status, 400);
    assert.equal((await User.findById(indexUser._id)).isPrivate, false);
    assert.equal((await User.findById(indexUser._id)).isSearchable, true);

    const makePrivate = await request("/profile/update-profile", {
        method: "PATCH",
        token: tokenFor(indexUser),
        body: { ...profileDetails, isPrivate: true, isSearchable: false },
    });
    assert.equal(makePrivate.status, 200);
    const privateIndexUser = await User.findById(indexUser._id);
    assert.equal(privateIndexUser.isPrivate, true);
    assert.equal(privateIndexUser.isSearchable, false);
    const privateProfileResponse = await request(`/users/${indexUser.username}`);
    assert.equal((await privateProfileResponse.json()).isSearchable, false);
});

test("private follower and following lists require profile access", async () => {
    assert.equal((await request(`/users/${owner.username}/followers`, {
        token: tokenFor(stranger),
    })).status, 403);
    assert.equal((await request(`/users/${owner.username}/followings`, {
        token: tokenFor(stranger),
    })).status, 403);

    const followers = await request(`/users/${owner.username}/followers`, {
        token: tokenFor(follower),
    });
    assert.equal(followers.status, 200);
    assert.deepEqual((await followers.json()).map((user) => user.username), [follower.username]);
});

test("follow and unfollow update both relationship records", async () => {
    const target = await createUser(`${testUsernamePrefix}followtarget`);
    const path = `/users/follow/${stranger._id}/${target._id}`;
    assert.equal((await request(path, { method: "PATCH", token: tokenFor(stranger) })).status, 200);
    assert.equal((await User.findById(stranger._id)).followings.some((id) => String(id) === String(target._id)), true);
    assert.equal((await User.findById(target._id)).followers.some((id) => String(id) === String(stranger._id)), true);
    const followNotifications = await request("/notifications", { token: tokenFor(target) });
    assert.equal((await followNotifications.json()).notifications[0].type, "follow");

    assert.equal((await request(path, { method: "PATCH", token: tokenFor(stranger) })).status, 200);
    assert.equal((await User.findById(stranger._id)).followings.some((id) => String(id) === String(target._id)), false);
    assert.equal((await User.findById(target._id)).followers.some((id) => String(id) === String(stranger._id)), false);
});

test("blocking removes relationships and prevents profile access and follows", async () => {
    const blocker = await createUser(`${testUsernamePrefix}blocker`);
    const target = await createUser(`${testUsernamePrefix}blocked`);
    blocker.followings = [String(target._id)];
    target.followers = [String(blocker._id)];
    await Promise.all([blocker.save(), target.save()]);

    const blockPath = `/users/${blocker._id}/block/${target._id}`;
    const blockResponse = await request(blockPath, { method: "PATCH", token: tokenFor(blocker) });
    assert.equal(blockResponse.status, 200);
    assert.deepEqual(await blockResponse.json(), { blocked: true });

    const [savedBlocker, savedTarget] = await Promise.all([
        User.findById(blocker._id),
        User.findById(target._id),
    ]);
    assert.equal(savedBlocker.followings.length, 0);
    assert.equal(savedTarget.followers.length, 0);
    assert.equal((await request(`/users/${target.username}`, { token: tokenFor(blocker) })).status, 200);
    const hiddenProfile = await request(`/users/${target.username}`, { token: tokenFor(blocker) });
    assert.equal((await hiddenProfile.json()).isBlockedByViewer, true);
    assert.equal((await request(`/${target._id}/posts`, { token: tokenFor(blocker) })).status, 403);
    assert.equal((await request(`/users/follow/${target._id}/${blocker._id}`, {
        method: "PATCH",
        token: tokenFor(target),
    })).status, 403);

    const unblockResponse = await request(blockPath, { method: "PATCH", token: tokenFor(blocker) });
    assert.deepEqual(await unblockResponse.json(), { blocked: false });
});

test("muting hides an author's posts from the feed without hiding their profile", async () => {
    const reader = await createUser(`${testUsernamePrefix}mutereader`);
    const mutedAuthor = await createUser(`${testUsernamePrefix}mutedauthor`);
    reader.followings = [String(mutedAuthor._id)];
    mutedAuthor.followers = [String(reader._id)];
    const post = await Post.create({
        userId: String(mutedAuthor._id),
        desc: "Muted post",
        img: "https://res.cloudinary.com/example/image/upload/muted.jpg",
        likes: {},
    });
    mutedAuthor.posts.push(post);
    await Promise.all([reader.save(), mutedAuthor.save()]);

    const mutePath = `/users/${reader._id}/mute/${mutedAuthor._id}`;
    const muteResponse = await request(mutePath, { method: "PATCH", token: tokenFor(reader) });
    assert.deepEqual(await muteResponse.json(), { muted: true });
    const feed = await request("/feed", { token: tokenFor(reader) });
    assert.equal((await feed.json()).some((feedPost) => feedPost._id === String(post._id)), false);
    const profile = await request(`/users/${mutedAuthor.username}`, { token: tokenFor(reader) });
    assert.equal((await profile.json()).isMuted, true);
    assert.equal((await request(mutePath, { method: "PATCH", token: tokenFor(reader) })).status, 200);
});

test("reports are deduplicated and only allowlisted moderators can review them", async () => {
    const reporter = await createUser(`${testUsernamePrefix}reporter`);
    const reported = await createUser(`${testUsernamePrefix}reported`);
    const reportBody = { userId: String(reported._id), category: "spam", details: "Repeated spam." };
    assert.equal((await request("/moderation/reports", {
        method: "POST",
        token: tokenFor(reporter),
        body: reportBody,
    })).status, 201);
    assert.equal((await request("/moderation/reports", {
        method: "POST",
        token: tokenFor(reporter),
        body: reportBody,
    })).status, 409);
    assert.equal((await request("/moderation/reports", {
        token: tokenFor(stranger),
    })).status, 403);

    process.env.GATHR_MODERATOR_IDS = String(reporter._id);
    const queue = await request("/moderation/reports", { token: tokenFor(reporter) });
    assert.equal(queue.status, 200);
    const reports = await queue.json();
    assert.equal(reports.length, 1);
    assert.equal(reports[0].reportedUser.username, reported.username);

    const resolve = await request(`/moderation/reports/${reports[0]._id}`, {
        method: "PATCH",
        token: tokenFor(reporter),
        body: { status: "reviewed" },
    });
    assert.equal(resolve.status, 200);
    assert.deepEqual(await resolve.json(), { message: "Report updated.", status: "reviewed" });
    assert.deepEqual(await (await request("/moderation/reports", { token: tokenFor(reporter) })).json(), []);
    delete process.env.GATHR_MODERATOR_IDS;
});

test("direct messages are limited to mutual followers and generate private notifications", async () => {
    const sender = await createUser(`${testUsernamePrefix}sender`);
    const recipient = await createUser(`${testUsernamePrefix}recipient`);
    const strangerUser = await createUser(`${testUsernamePrefix}dmstranger`);
    sender.followings = [String(recipient._id)];
    recipient.followings = [String(sender._id)];
    await Promise.all([sender.save(), recipient.save()]);

    const messageResponse = await request(`/messages/${recipient._id}`, {
        method: "POST",
        token: tokenFor(sender),
        body: { text: "A private hello" },
    });

    assert.equal(messageResponse.status, 201);
    const sentMessage = await messageResponse.json();
    assert.equal(sentMessage.text, "A private hello");

    const conversations = await request("/messages/conversations", { token: tokenFor(recipient) });
    assert.equal(conversations.status, 200);
    const recipientConversations = await conversations.json();
    assert.equal(recipientConversations.length, 1);
    assert.equal(recipientConversations[0].user.username, sender.username);
    assert.equal(recipientConversations[0].unreadCount, 1);

    const notifications = await request("/notifications", { token: tokenFor(recipient) });
    const notificationData = await notifications.json();
    assert.equal(notificationData.unreadCount, 1);
    assert.equal(notificationData.notifications[0].type, "message");
    assert.equal(Object.prototype.hasOwnProperty.call(notificationData.notifications[0], "text"), false);

    const history = await request(`/messages/${sender._id}`, { token: tokenFor(recipient) });
    assert.equal(history.status, 200);
    assert.equal((await history.json())[0].text, "A private hello");
    await request(`/users/${recipient._id}/block/${sender._id}`, {
        method: "PATCH",
        token: tokenFor(recipient),
    });
    assert.equal((await request(`/messages/${sender._id}`, { token: tokenFor(recipient) })).status, 403);
    const readNotifications = await request("/notifications", { token: tokenFor(recipient) });
    assert.equal((await readNotifications.json()).unreadCount, 0);

    assert.equal((await request(`/messages/${recipient._id}`, { token: tokenFor(strangerUser) })).status, 403);
    assert.equal((await request(`/messages/${recipient._id}`, {
        method: "POST",
        token: tokenFor(strangerUser),
        body: { text: "Unwanted message" },
    })).status, 403);
});

test("analytics are opt-in and summaries contain daily aggregates without user identifiers", async () => {
    const analyticsUser = await createUser(`${testUsernamePrefix}analytics`);
    const moderator = await createUser(`${testUsernamePrefix}metricsmod`);
    assert.equal(analyticsUser.analyticsConsent, false);

    assert.equal((await request("/analytics/events", {
        method: "POST",
        token: tokenFor(analyticsUser),
        body: { event: "feed_viewed" },
    })).status, 403);
    assert.equal((await request("/analytics/summary", {
        token: tokenFor(analyticsUser),
    })).status, 403);

    const profileDetails = {
        username: analyticsUser.username,
        date_of_birth: "1990-01-01",
        bio: "",
        city: "",
        analyticsConsent: true,
    };
    assert.equal((await request("/profile/update-profile", {
        method: "PATCH",
        token: tokenFor(analyticsUser),
        body: profileDetails,
    })).status, 200);
    assert.equal((await User.findById(analyticsUser._id)).analyticsConsent, true);

    assert.equal((await request("/analytics/events", {
        method: "POST",
        token: tokenFor(analyticsUser),
        body: { event: "feed_viewed", content: "private message text" },
    })).status, 202);
    assert.equal((await request("/analytics/events", {
        method: "POST",
        token: tokenFor(analyticsUser),
        body: { event: "private_message_content" },
    })).status, 400);

    process.env.GATHR_MODERATOR_IDS = String(moderator._id);
    const summary = await request("/analytics/summary", { token: tokenFor(moderator) });
    assert.equal(summary.status, 200);
    const summaryText = await summary.text();
    assert.equal(summaryText.includes(String(analyticsUser._id)), false);
    assert.equal(summaryText.includes("private message text"), false);
    assert.equal(JSON.parse(summaryText).events.find((event) => event._id === "feed_viewed").total, 1);

    assert.equal((await request("/profile/update-profile", {
        method: "PATCH",
        token: tokenFor(analyticsUser),
        body: { ...profileDetails, analyticsConsent: false },
    })).status, 200);
    assert.equal((await request("/analytics/events", {
        method: "POST",
        token: tokenFor(analyticsUser),
        body: { event: "feed_viewed" },
    })).status, 403);
    delete process.env.GATHR_MODERATOR_IDS;
});

test("Gemini tools are authenticated, validate task data, and never send chat history for reply wording", async () => {
    const aiUser = await createUser(`${testUsernamePrefix}aiuser`);
    const aiModerator = await createUser(`${testUsernamePrefix}aimod`);
    const reported = await createUser(`${testUsernamePrefix}aireported`);
    const reportPost = await Post.create({
        userId: String(reported._id),
        desc: "A post caption for moderator review",
        img: "https://res.cloudinary.com/dl5qnhrkx/image/upload/report.jpg",
        likes: {},
    });
    const report = await Report.create({
        reporter: aiUser._id,
        reportedUser: reported._id,
        reportedPost: reportPost._id,
        category: "harassment",
        details: "Review this reported text.",
    });

    const savedApiKey = process.env.GEMINI_API_KEY;
    const savedModel = process.env.GEMINI_MODEL;
    const savedModerators = process.env.GATHR_MODERATOR_IDS;
    const originalFetch = globalThis.fetch;
    const googleRequests = [];
    let nextGeminiOutput = {};
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GEMINI_MODEL = "gemini-test-model";

    globalThis.fetch = async (input, options) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        if (url.hostname === "generativelanguage.googleapis.com") {
            googleRequests.push({ url, options, body: JSON.parse(options.body) });
            return new Response(JSON.stringify({
                candidates: [{
                    content: { parts: [{ text: JSON.stringify(nextGeminiOutput) }] },
                }],
            }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (url.hostname === "res.cloudinary.com") {
            return new Response(Buffer.from("test-image-bytes"), {
                status: 200,
                headers: { "Content-Type": "image/png" },
            });
        }
        return originalFetch(input, options);
    };

    try {
        assert.equal((await request("/ai/captions", {
            method: "POST",
            body: { caption: "A test" },
        })).status, 401);
        assert.equal(googleRequests.length, 0);

        nextGeminiOutput = { suggestions: ["One", "Two", "Three"] };
        const captions = await request("/ai/captions", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { caption: "A sunny day", tone: "playful" },
        });
        assert.equal(captions.status, 200);
        assert.deepEqual((await captions.json()).suggestions, ["One", "Two", "Three"]);
        assert.equal(googleRequests.at(-1).url.search, "");
        assert.equal(googleRequests.at(-1).options.headers["x-goog-api-key"], "test-gemini-key");

        const beforeInvalid = googleRequests.length;
        const invalidTaskData = await request("/ai/translate", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { text: "Hello", targetLanguage: "x".repeat(41) },
        });
        assert.equal(invalidTaskData.status, 400);
        assert.equal(googleRequests.length, beforeInvalid);

        nextGeminiOutput = { translation: "Hola" };
        const translation = await request("/ai/translate", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { text: "Hello", targetLanguage: "Spanish" },
        });
        assert.equal(translation.status, 200);
        assert.equal((await translation.json()).translation, "Hola");

        nextGeminiOutput = { suggestions: ["Kind reply", "Warm reply", "Brief reply"] };
        const reply = await request("/ai/reply", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { draft: "Thanks for inviting me!", tone: "warm" },
        });
        assert.equal(reply.status, 200);
        const replyPrompt = googleRequests.at(-1).body.contents[0].parts[0].text;
        assert.match(replyPrompt, /Thanks for inviting me!/);
        assert.doesNotMatch(replyPrompt, /private incoming message/);

        nextGeminiOutput = {
            title: "Weekend picnic",
            plan: ["Choose a park", "Bring snacks", "Meet at noon"],
            checklist: ["Blanket", "Water", "Food"],
            pollOptions: ["Saturday", "Sunday"],
        };
        const planner = await request("/ai/planner", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { occasion: "Picnic", location: "City park" },
        });
        assert.equal(planner.status, 200);
        assert.equal((await planner.json()).pollOptions.length, 2);

        nextGeminiOutput = { altText: "A small dog sitting on grass." };
        const altText = await request("/ai/alt-text", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { imageUrl: "https://res.cloudinary.com/dl5qnhrkx/image/upload/test.png" },
        });
        assert.equal(altText.status, 200);
        assert.equal((await altText.json()).altText, "A small dog sitting on grass.");
        const imagePart = googleRequests.at(-1).body.contents[0].parts[1].inlineData;
        assert.equal(imagePart.mimeType, "image/png");
        assert.equal(Buffer.from(imagePart.data, "base64").toString(), "test-image-bytes");

        const callCountBeforeBadImage = googleRequests.length;
        const badImage = await request("/ai/alt-text", {
            method: "POST",
            token: tokenFor(aiUser),
            body: { imageUrl: "https://attacker.example/image.png" },
        });
        assert.equal(badImage.status, 400);
        assert.equal(googleRequests.length, callCountBeforeBadImage);

        const nonModerator = await request(`/ai/reports/${report._id}/triage`, {
            method: "POST",
            token: tokenFor(aiUser),
            body: {},
        });
        assert.equal(nonModerator.status, 403);
        assert.equal(googleRequests.length, callCountBeforeBadImage);

        process.env.GATHR_MODERATOR_IDS = String(aiModerator._id);
        nextGeminiOutput = {
            priority: "normal",
            rationale: "The report needs human review.",
            reviewPoints: ["Check context", "Review the original post"],
        };
        const triage = await request(`/ai/reports/${report._id}/triage`, {
            method: "POST",
            token: tokenFor(aiModerator),
            body: {},
        });
        assert.equal(triage.status, 200);
        assert.deepEqual(await triage.json(), {
            priority: "normal",
            rationale: "The report needs human review.",
            reviewPoints: ["Check context", "Review the original post"],
            advisoryOnly: true,
        });
        const triagePrompt = googleRequests.at(-1).body.contents[0].parts[0].text;
        assert.match(triagePrompt, /Review this reported text/);
        assert.match(triagePrompt, /A post caption for moderator review/);
        assert.doesNotMatch(triagePrompt, new RegExp(String(aiUser._id)));
    } finally {
        globalThis.fetch = originalFetch;
        if (savedApiKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = savedApiKey;
        if (savedModel === undefined) delete process.env.GEMINI_MODEL;
        else process.env.GEMINI_MODEL = savedModel;
        if (savedModerators === undefined) delete process.env.GATHR_MODERATOR_IDS;
        else process.env.GATHR_MODERATOR_IDS = savedModerators;
    }
});

test("profile edits enforce registration rules and image host restrictions", async () => {
    const path = "/profile/update-profile";
    const validDetails = {
        username: `${testUsernamePrefix}edited`,
        date_of_birth: "1990-01-01",
        bio: "Updated bio",
        city: "Test city",
    };
    const update = await request(path, {
        method: "PATCH",
        token: tokenFor(publicUser),
        body: validDetails,
    });
    assert.equal(update.status, 200);
    assert.equal((await User.findById(publicUser._id)).username, validDetails.username);

    for (const invalidDetails of [
        { ...validDetails, username: "../profile" },
        { ...validDetails, date_of_birth: "2999-01-01" },
        { ...validDetails, date_of_birth: "2025-02-31" },
    ]) {
        assert.equal((await request(path, {
            method: "PATCH",
            token: tokenFor(publicUser),
            body: invalidDetails,
        })).status, 400);
    }

    assert.equal((await request("/profile/update-profile-photo", {
        method: "PATCH",
        token: tokenFor(publicUser),
        body: { imagelink: "https://attacker.example/avatar.jpg" },
    })).status, 400);
});

test("private follow requests require an actual request before acceptance", async () => {
    const target = await createUser(`${testUsernamePrefix}target`, { isPrivate: true });
    const requester = await createUser(`${testUsernamePrefix}requester`);

    const followResponse = await request(`/users/follow/${requester._id}/${target._id}`, {
        method: "PATCH",
        token: tokenFor(requester),
    });
    assert.equal(followResponse.status, 200);
    assert.deepEqual((await User.findById(target._id)).requests.map(String), [String(requester._id)]);
    assert.deepEqual((await User.findById(requester._id)).sent_requests.map(String), [String(target._id)]);

    const forgedAcceptance = await request(`/users/acceptrequest/${target._id}/${stranger._id}`, {
        method: "PATCH",
        token: tokenFor(target),
    });
    assert.equal(forgedAcceptance.status, 403);

    const acceptance = await request(`/users/acceptrequest/${target._id}/${requester._id}`, {
        method: "PATCH",
        token: tokenFor(target),
    });
    assert.equal(acceptance.status, 200);
    assert.deepEqual((await User.findById(target._id)).followers.map(String), [String(requester._id)]);
    assert.deepEqual((await User.findById(requester._id)).followings.map(String), [String(target._id)]);
    assert.equal((await User.findById(target._id)).requests.length, 0);
});

test("recommendations are private to the authenticated account", async () => {
    assert.equal((await request(`/users/${owner._id}/recommendations`)).status, 401);
    assert.equal((await request(`/users/${owner._id}/recommendations`, {
        token: tokenFor(stranger),
    })).status, 403);
    assert.equal((await request(`/users/${owner._id}/recommendations`, {
        token: tokenFor(owner),
    })).status, 200);
});

test("search treats query text literally and bounds result size", async () => {
    const metacharacterSearch = await request("/users/searchuser/%5B");
    assert.equal(metacharacterSearch.status, 200);
    assert.deepEqual(await metacharacterSearch.json(), []);
    assert.equal((await request(`/users/searchuser/${"x".repeat(51)}`)).status, 400);
});

test("login normalizes email and does not reveal whether an account exists", async () => {
    const login = await request("/login", {
        method: "POST",
        body: { email: owner.email.toUpperCase(), password: TEST_PASSWORD },
    });
    assert.equal(login.status, 200);
    assert.ok((await login.json()).token);

    const wrongPassword = await request("/login", {
        method: "POST",
        body: { email: owner.email, password: "WrongPass123!" },
    });
    const unknownAccount = await request("/login", {
        method: "POST",
        body: { email: "missing@example.test", password: "WrongPass123!" },
    });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownAccount.status, 401);
    assert.equal(await wrongPassword.text(), await unknownAccount.text());
});

test("Google sign-in verifies existing accounts without creating new ones", async () => {
    const googleAccount = await createUser(`${testUsernamePrefix}google`, { isVerified: false });
    const originalClientId = process.env.GOOGLE_CLIENT_ID;
    const originalVerifyIdToken = googleOAuthClient.verifyIdToken;
    let payload = { email: googleAccount.email, email_verified: true };

    process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
    googleOAuthClient.verifyIdToken = async ({ idToken, audience }) => {
        assert.equal(idToken, "test-google-id-token");
        assert.equal(audience, "test-google-client-id");
        return { getPayload: () => payload };
    };

    try {
        const config = await request("/auth/google/config");
        assert.deepEqual(await config.json(), { clientId: "test-google-client-id" });

        const missingCredential = await request("/auth/google", {
            method: "POST",
            body: {},
        });
        assert.equal(missingCredential.status, 400);

        const login = await request("/auth/google", {
            method: "POST",
            body: { credential: "test-google-id-token" },
        });
        assert.equal(login.status, 200);
        const loginBody = await login.json();
        assert.equal(String(loginBody.user.id), String(googleAccount._id));
        assert.ok(loginBody.token);
        assert.equal((await User.findById(googleAccount._id)).isVerified, true);

        payload = { email: `${testUsernamePrefix}missing@example.test`, email_verified: true };
        const unknownAccount = await request("/auth/google", {
            method: "POST",
            body: { credential: "test-google-id-token" },
        });
        assert.equal(unknownAccount.status, 401);
        assert.equal(await User.countDocuments({ email: payload.email }), 0);

        payload = { email: googleAccount.email, email_verified: false };
        const unverifiedGoogleEmail = await request("/auth/google", {
            method: "POST",
            body: { credential: "test-google-id-token" },
        });
        assert.equal(unverifiedGoogleEmail.status, 401);
    } finally {
        googleOAuthClient.verifyIdToken = originalVerifyIdToken;
        if (originalClientId === undefined) {
            delete process.env.GOOGLE_CLIENT_ID;
        } else {
            process.env.GOOGLE_CLIENT_ID = originalClientId;
        }
    }
});

test("registration validates input and creates an active account without email verification", async () => {
    const invalid = await request("/register", {
        method: "POST",
        body: { email: "bad", username: "bad", password: "short" },
    });
    assert.equal(invalid.status, 400);

    const email = `${testUsernamePrefix}new@example.test`;
    const registered = await request("/register", {
        method: "POST",
        body: {
            email,
            username: `${testUsernamePrefix}new`,
            password: TEST_PASSWORD,
            firstName: "Synthetic",
            lastName: "Tester",
            date_of_birth: "1990-01-01",
        },
    });
    assert.equal(registered.status, 201);
    const createdUser = await User.findOne({ email });
    assert.ok(createdUser);
    assert.equal(createdUser.isVerified, true);
});

test("post mutations validate input, remain scoped, and handle missing ids", async () => {
    const createResponse = await request("/newpost", {
        method: "POST",
        token: tokenFor(publicUser),
        body: {
            desc: "Synthetic post",
            altText: "A person walking beside a lake.",
            location: "Test",
            img: "https://res.cloudinary.com/example/image/upload/synthetic.jpg",
        },
    });
    assert.equal(createResponse.status, 201);
    const createdPost = await createResponse.json();
    assert.equal(createdPost.desc, "Synthetic post");
    assert.equal(createdPost.altText, "A person walking beside a lake.");
    assert.equal(Array.isArray(createdPost), false);
    assert.equal((await request(`/${createdPost._id}`)).status, 200);

    const invalidComment = await request(`/${createdPost._id}/comment`, {
        method: "PATCH",
        token: tokenFor(publicUser),
        body: { comment: " ".repeat(2) },
    });
    assert.equal(invalidComment.status, 400);

    const commentResponse = await request(`/${createdPost._id}/comment`, {
        method: "PATCH",
        token: tokenFor(publicUser),
        body: { comment: "Synthetic comment" },
    });
    assert.equal(commentResponse.status, 200);
    assert.equal((await Comment.find({ _id: { $in: (await Post.findById(createdPost._id)).comments } })).length, 1);

    const likeResponse = await request(`/${createdPost._id}/like`, {
        method: "PATCH",
        token: tokenFor(publicUser),
    });
    assert.equal(likeResponse.status, 200);

    const missingPostId = new mongoose.Types.ObjectId().toString();
    assert.equal((await request(`/${missingPostId}/delete`, {
        method: "DELETE",
        token: tokenFor(publicUser),
    })).status, 404);
    assert.equal((await request(`/${createdPost._id}/delete`, {
        method: "DELETE",
        token: tokenFor(publicUser),
    })).status, 200);
});

test("feed returns populated author details for visible recent posts", async () => {
    const response = await request("/feed", { token: tokenFor(follower) });
    assert.equal(response.status, 200);
    const feed = await response.json();
    const post = feed.find((item) => item._id === String(privatePost._id));
    assert.ok(post);
    assert.equal(post.userId.username, owner.username);
});

test("email HTML escaping handles all markup delimiters", async () => {
    const { escapeHtml, renderVerificationEmail } = await import("../utils/sendEmail.js");
    assert.equal(escapeHtml(`<script a="b">&'`), "&lt;script a=&quot;b&quot;&gt;&amp;&#39;");
    const email = renderVerificationEmail(
        { firstName: "<img src=x onerror=alert(1)>", lastName: "Tester" },
        "https://gathr.example/users/verify/id/token"
    );
    assert.match(email, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(email, /<img src=x/);
});

test("forgot password and reset password persist hashed tokens, validate expiry, and update password", async () => {
    const { sendPasswordResetEmail } = await import("../utils/sendEmail.js");
    const resetUser = await createUser(`${testUsernamePrefix}reset`);

    const unconfigured = await request("/forgot-password", {
        method: "POST",
        body: { email: resetUser.email },
    });
    assert.equal(unconfigured.status, 503);

    process.env.RESEND_API_KEY = "re_test_key";
    process.env.RESEND_FROM_EMAIL = "GATHR <onboarding@resend.dev>";
    process.env.APP_URL = "https://gathr.example";

    try {
        await assert.rejects(
            () => sendPasswordResetEmail(resetUser, {
                sendMail: async () => {
                    throw new Error("Resend rejected");
                },
            }),
            /Resend rejected/
        );
        assert.equal(await PasswordReset.countDocuments({ userId: resetUser._id }), 0);

        let sentMail;
        await sendPasswordResetEmail(resetUser, {
            sendMail: async (mailOptions) => {
                sentMail = mailOptions;
            },
        });
        assert.equal(sentMail.from, "GATHR <onboarding@resend.dev>");
        assert.equal(sentMail.to, resetUser.email);
        const linkMatch = sentMail.html.match(/https:\/\/gathr\.example\/reset-password\/([^/]+)\/([^"]+)/);
        assert.ok(linkMatch, "Reset link should appear in the rendered email.");
        const [, linkUserId, rawToken] = linkMatch;
        assert.equal(linkUserId, String(resetUser._id));

        const storedRecord = await PasswordReset.findOne({ userId: resetUser._id });
        assert.ok(storedRecord);
        assert.notEqual(storedRecord.tokenHash, rawToken);

        const validCheck = await request(`/reset-password/${linkUserId}/${rawToken}`);
        assert.equal(validCheck.status, 200);
        assert.equal((await validCheck.json()).valid, true);

        const badTokenCheck = await request(`/reset-password/${linkUserId}/wrong-token`);
        assert.equal(badTokenCheck.status, 400);

        const weakReset = await request("/reset-password", {
            method: "POST",
            body: { userId: linkUserId, token: rawToken, newPassword: "weak" },
        });
        assert.equal(weakReset.status, 400);

        const nextPassword = "NewAuditPass123!";
        const completeReset = await request("/reset-password", {
            method: "POST",
            body: { userId: linkUserId, token: rawToken, newPassword: nextPassword },
        });
        assert.equal(completeReset.status, 200);
        assert.equal(await PasswordReset.countDocuments({ userId: resetUser._id }), 0);

        const reusedReset = await request("/reset-password", {
            method: "POST",
            body: { userId: linkUserId, token: rawToken, newPassword: "AnotherPass123!" },
        });
        assert.equal(reusedReset.status, 400);

        const updatedUser = await User.findById(resetUser._id);
        assert.equal(await bcrypt.compare(nextPassword, updatedUser.password), true);
        assert.equal(await bcrypt.compare(TEST_PASSWORD, updatedUser.password), false);

        await PasswordReset.create({
            userId: resetUser._id,
            tokenHash: "expired-hash",
            expiresAt: new Date(Date.now() - 1000),
        });
        const expiredCheck = await request(`/reset-password/${linkUserId}/anything`);
        assert.equal(expiredCheck.status, 410);
        assert.equal(await PasswordReset.countDocuments({ userId: resetUser._id }), 0);
    } finally {
        delete process.env.RESEND_API_KEY;
        delete process.env.RESEND_FROM_EMAIL;
        delete process.env.APP_URL;
    }
});

test("authentication endpoints are rate limited", async () => {
    const responses = [];
    for (let attempt = 0; attempt < 8; attempt += 1) {
        responses.push(await request("/login", {
            method: "POST",
            body: { email: "ratelimit@example.test", password: "WrongPass123!" },
        }));
    }
    assert.ok(responses.some((response) => response.status === 429));
});
});
