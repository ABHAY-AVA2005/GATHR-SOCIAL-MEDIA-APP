import { OAuth2Client } from "google-auth-library";

export const googleOAuthClient = new OAuth2Client();

export const verifyGoogleIdToken = (idToken, clientId) => googleOAuthClient.verifyIdToken({
    idToken,
    audience: clientId,
});
