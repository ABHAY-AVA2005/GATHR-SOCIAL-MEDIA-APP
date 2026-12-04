// Provides the URL opened when a person clicks the email-confirmation link.
// The link includes the account ID and a one-use code that the server checks.
import express from 'express';
import { verifyEmailController } from '../controllers/verificationController.js';
export const verifyRouter = express.Router();

verifyRouter.get("/verify/:userId/:token",verifyEmailController)