// Runs periodic background maintenance to purge expired verification and password-reset tokens.
// Uses a lightweight interval timer so cleanup runs reliably without external worker queues.
import Verification from "../models/EmailVerification.js";
import PasswordReset from "../models/PasswordReset.js";

const ONE_HOUR_MS = 60 * 60 * 1000;

export const runExpiredTokenCleanup = async () => {
  const now = new Date();
  await Promise.all([
    Verification.deleteMany({ expiresAt: { $lt: Date.now() } }),
    PasswordReset.deleteMany({ expiresAt: { $lt: now } }),
  ]);
};

export const startBackgroundJobs = () => {
  const timer = setInterval(() => {
    runExpiredTokenCleanup().catch((err) => {
      console.error("Background token cleanup failed:", err.message);
    });
  }, ONE_HOUR_MS);
  if (typeof timer.unref === "function") {
    timer.unref();
  }
  return timer;
};
