// Verifies Google ID-token signatures and audiences against the configured web client ID.
// This flow requires no Google client secret; the server trusts only validated token claims.
import { OAuth2Client } from "google-auth-library";

export const googleOAuthClient = new OAuth2Client();

export const verifyGoogleIdToken = (idToken, clientId) => googleOAuthClient.verifyIdToken({
    idToken,
    audience: clientId,
});
