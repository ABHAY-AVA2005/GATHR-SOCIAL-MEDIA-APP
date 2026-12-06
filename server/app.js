// Builds the web server with Express, a library that handles requests from the browser.
// Centralizing request checks gives every page the same security and input handling.
import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { router } from "./routes/users.js";
import { registerRoute, loginRoute, logoutRoute, updateUserRoute, autoLogoutRoute, forgotPasswordRoute, resetPasswordRoute } from "./routes/auth.js";
import { profileRoute } from "./routes/userProfile.js";
import { postRoutes } from "./routes/posts.js";
import { verifyRouter } from "./routes/verification.js";
import { moderationRoute } from "./routes/moderation.js";
import { messagingRoute } from "./routes/messaging.js";
import { analyticsRoute } from "./routes/analytics.js";
import { aiRoute } from "./routes/ai.js";
import { googleAuthRoute } from "./routes/googleAuth.js";

const app = express();
const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many authentication attempts. Please try again later." },
});
const passwordResetRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many password reset attempts. Please try again later." },
});
const verificationRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many verification attempts. Please try again later." },
});
const reportRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many report attempts. Please try again later." },
});
const messageRateLimit = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many messages sent. Please slow down." },
});
const analyticsRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many analytics events. Please try again later." },
});
const aiRateLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "AI assistance is being used too often. Please try again later." },
});
const googleAuthRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many Google sign-in attempts. Please try again later." },
});

const configuredOrigin = process.env.ORIGIN || process.env.APP_URL || "http://127.0.0.1:3000";
const allowedOrigins = new Set([configuredOrigin]);
if (configuredOrigin === "http://127.0.0.1:3000") {
    allowedOrigins.add("http://localhost:3000");
} else if (configuredOrigin === "http://localhost:3000") {
    allowedOrigins.add("http://127.0.0.1:3000");
}

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(helmet());
app.use(morgan("common", {
    // Verification links include a temporary login-like code in the web address.
    // Excluding those requests keeps the private code out of the server's saved request history.
    skip: (req) => {
        const url = req.originalUrl || req.url || "";
        return url.startsWith("/users/verify/") || url.startsWith("/reset-password/");
    }
}));
app.use(cookieParser());

app.get("/health", (req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
        status: dbConnected ? "ok" : "degraded",
        db: dbConnected ? "connected" : "disconnected",
    });
});

app.use(["/login", "/register"], authRateLimit);
app.use(["/forgot-password", "/reset-password"], passwordResetRateLimit);
app.use("/auth/google", (req, res, next) => {
    if (req.method === "POST") {
        return googleAuthRateLimit(req, res, next);
    }
    return next();
});
app.use("/users/verify", verificationRateLimit);
app.use("/moderation/reports", reportRateLimit);
app.use("/messages", (req, res, next) => {
    if (req.method === "POST") {
        return messageRateLimit(req, res, next);
    }
    return next();
});
app.use("/analytics/events", analyticsRateLimit);
app.use("/ai", aiRateLimit);
app.use("/users", router);
app.use("/register", registerRoute);
app.use("/login", loginRoute);
app.use("/forgot-password", forgotPasswordRoute);
app.use("/reset-password", resetPasswordRoute);
app.use("/auth/google", googleAuthRoute);
app.use("/logout", logoutRoute);
app.use("/", autoLogoutRoute);
app.use("/updateuser", updateUserRoute);
app.use("/profile", profileRoute);
app.use("/moderation", moderationRoute);
app.use("/analytics", analyticsRoute);
app.use("/ai", aiRoute);
app.use("/", messagingRoute);
app.use("/", postRoutes);
app.use("/users", verifyRouter);

app.use((req, res) => {
    res.status(404).json({ message: "Route not found." });
});

app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    const status = typeof err?.status === "number" && err.status >= 400 ? err.status : 500;
    const message = status < 500 && err?.message ? err.message : "Internal server error.";
    return res.status(status).json({ message });
});

export default app;
