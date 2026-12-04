// Describes the database record for a user's hashed email-confirmation code.
// A hash is a one-way version of the code, and dates let the server reject old links.
import mongoose, { Schema } from "mongoose";

const emailVerificationSchema = Schema({
  userId: String,
  token: String,
  createdAt: Date,
  expiresAt: Date,
});

const Verification = mongoose.model("Verification", emailVerificationSchema);

export default Verification;