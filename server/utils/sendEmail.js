// Sends account-confirmation and password-reset emails via Resend while storing only hashed tokens in MongoDB.
// Keeping mail delivery and URL checks here ensures every auth email shares the same safeguards.
import crypto from "crypto";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
import Verification from "../models/EmailVerification.js";
import PasswordReset from "../models/PasswordReset.js";
import { hashString } from "./hashString.js";

dotenv.config();

const ONE_HOUR_MS = 3600000;
const RESEND_API_URL = "https://api.resend.com/emails";

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
}[character]));

const getAppUrl = () => process.env.APP_URL || process.env.app_url || "";
const getFromEmail = () => process.env.RESEND_FROM_EMAIL || process.env.RESEND_FROM || "";

export const hasEmailConfiguration = () => Boolean(
    process.env.RESEND_API_KEY && getFromEmail() && getAppUrl()
);

const buildAppLink = (relativePath) => {
    const baseUrl = new URL(getAppUrl());
    if (!["http:", "https:"].includes(baseUrl.protocol) ||
        (baseUrl.protocol === "http:" && !["localhost", "127.0.0.1"].includes(baseUrl.hostname))) {
        throw new Error("Email action URL must use HTTPS outside local development.");
    }
    return new URL(
        relativePath,
        baseUrl.href.endsWith("/") ? baseUrl : `${baseUrl.href}/`
    ).toString();
};

const sendViaResend = async ({ from, to, subject, html }) => {
    const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to, subject, html }),
    });

    if (!response.ok) {
        const errorBody = await response.text().catch(() => "");
        throw new Error(`Resend API error (${response.status}): ${errorBody || response.statusText}`);
    }
};

const renderActionEmail = ({ heading, recipientName, intro, expiryText, ctaLabel, link }) => `<div style="font-family: Arial, sans-serif; font-size: 20px; color: #333; background-color: #f7f7f7; padding: 20px; border-radius: 5px;">
    <h3 style="color: rgb(8, 56, 188)">${escapeHtml(heading)}</h3>
    <hr>
    <h4>Hi ${escapeHtml(recipientName)},</h4>
    <p>${escapeHtml(intro)}</p>
    <p>This link <b>${escapeHtml(expiryText)}</b></p>
    <a href="${escapeHtml(link)}" style="color: #fff; padding: 14px; text-decoration: none; background-color: #000; border-radius: 8px; font-size: 18px;">${escapeHtml(ctaLabel)}</a>
    <div style="margin-top: 20px;">
        <h5>Best Regards</h5>
        <h5>GATHR Team</h5>
    </div>
</div>`;

export const renderVerificationEmail = (user, link) => renderActionEmail({
    heading: "Please verify your email address",
    recipientName: `${user.lastName || ""} ${user.firstName || ""}`.trim(),
    intro: "Please verify your email address so we can know that it's really you.",
    expiryText: "expires in 1 hour",
    ctaLabel: "Verify Email Address",
    link,
});

export const renderPasswordResetEmail = (user, link) => renderActionEmail({
    heading: "Reset your GATHR password",
    recipientName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "there",
    intro: "We received a request to reset the password for your GATHR account. If you did not request this, you can safely ignore this email.",
    expiryText: "expires in 1 hour",
    ctaLabel: "Reset Password",
    link,
});

const deliverAuthEmail = async ({ mailOptions, createRecord, deleteRecord, sendMail }) => {
    const record = await createRecord();
    try {
        if (typeof sendMail === "function") {
            await sendMail(mailOptions);
        } else {
            await sendViaResend(mailOptions);
        }
    } catch (error) {
        await deleteRecord(record._id);
        throw error;
    }
};

export const sendVerificationEmail = async (user, { sendMail } = {}) => {
    if (!hasEmailConfiguration()) {
        throw new Error("Email verification is not configured.");
    }

    const { _id, email, lastName, firstName } = user;
    const verificationToken = `${_id}${uuidv4()}`;
    const link = buildAppLink(`users/verify/${_id}/${verificationToken}`);

    await deliverAuthEmail({
        mailOptions: {
            from: getFromEmail(),
            to: email,
            subject: "Email Verification",
            html: renderVerificationEmail({ firstName, lastName }, link),
        },
        // Saves a one-way hash instead of the code included in the email link.
        // A database copy alone therefore cannot reveal a usable confirmation code.
        createRecord: async () => Verification.create({
            userId: _id,
            token: await hashString(verificationToken),
            createdAt: Date.now(),
            expiresAt: Date.now() + ONE_HOUR_MS,
        }),
        deleteRecord: (recordId) => Verification.deleteOne({ _id: recordId }),
        sendMail,
    });
};

export const sendPasswordResetEmail = async (user, { sendMail } = {}) => {
    if (!hasEmailConfiguration()) {
        throw new Error("Password reset email is not configured.");
    }

    const { _id, email, firstName, lastName } = user;
    const resetToken = crypto.randomBytes(32).toString("hex");
    const link = buildAppLink(`reset-password/${_id}/${resetToken}`);

    // Replace any earlier unused reset tokens so only the latest link remains valid.
    await PasswordReset.deleteMany({ userId: _id });

    await deliverAuthEmail({
        mailOptions: {
            from: getFromEmail(),
            to: email,
            subject: "Reset your GATHR password",
            html: renderPasswordResetEmail({ firstName, lastName }, link),
        },
        createRecord: async () => PasswordReset.create({
            userId: _id,
            tokenHash: await hashString(resetToken),
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + ONE_HOUR_MS),
        }),
        deleteRecord: (recordId) => PasswordReset.deleteOne({ _id: recordId }),
        sendMail,
    });
};
