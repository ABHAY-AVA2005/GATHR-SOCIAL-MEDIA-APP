// Sends an email-confirmation link and saves a hash, a one-way version of its code.
// Keeping mail delivery here lets account creation focus on the registration steps.
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
import Verification from "../models/EmailVerification.js";
import { hashString } from "./hashString.js";

dotenv.config();

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
}[character]));

export const hasEmailConfiguration = () => Boolean(
    process.env.auth_email && process.env.auth_password && process.env.app_url
);

export const renderVerificationEmail = (user, link) => `<div style="font-family: Arial, sans-serif; font-size: 20px; color: #333; background-color: #f7f7f7; padding: 20px; border-radius: 5px;">
    <h3 style="color: rgb(8, 56, 188)">Please verify your email address</h3>
    <hr>
    <h4>Hi ${escapeHtml(`${user.lastName || ""} ${user.firstName || ""}`.trim())},</h4>
    <p>Please verify your email address so we can know that it's really you.</p>
    <p>This link <b>expires in 1 hour</b></p>
    <a href="${escapeHtml(link)}" style="color: #fff; padding: 14px; text-decoration: none; background-color: #000; border-radius: 8px; font-size: 18px;">Verify Email Address</a>
    <div style="margin-top: 20px;">
        <h5>Best Regards</h5>
        <h5>GATHR Team</h5>
    </div>
</div>`;

export const sendVerificationEmail = async (user) => {
    if (!hasEmailConfiguration()) {
        throw new Error("Email verification is not configured.");
    }

    const { _id, email, lastName, firstName } = user;
    const verificationToken = `${_id}${uuidv4()}`;
    const baseUrl = new URL(process.env.app_url);
    if (!["http:", "https:"].includes(baseUrl.protocol) ||
        (baseUrl.protocol === "http:" && !["localhost", "127.0.0.1"].includes(baseUrl.hostname))) {
        throw new Error("Email verification URL must use HTTPS outside local development.");
    }
    const link = new URL(
        `users/verify/${_id}/${verificationToken}`,
        baseUrl.href.endsWith("/") ? baseUrl : `${baseUrl.href}/`
    ).toString();
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.auth_email,
            pass: process.env.auth_password,
        },
    });
    const mailOptions = {
        from: process.env.auth_email,
        to: email,
        subject: "Email Verification",
        html: renderVerificationEmail({ firstName, lastName }, link),
    };

    const verification = await Verification.create({
        // Saves a one-way hash instead of the code included in the email link.
        // A database copy alone therefore cannot reveal a usable confirmation code.
        userId: _id,
        token: await hashString(verificationToken),
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
    });

    try {
        await transporter.sendMail(mailOptions);
    } catch (error) {
        // Deletes the saved code if the email provider rejects the message.
        // The account-creation function then removes the pending account too.
        await Verification.deleteOne({ _id: verification._id });
        throw error;
    }
};
