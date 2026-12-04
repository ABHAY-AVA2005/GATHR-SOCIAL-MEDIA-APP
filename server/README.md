# GATHR server configuration

## Google sign-in

Create a Google OAuth client ID for a Web application in Google Cloud Console. Add the GATHR web origin to its authorized JavaScript origins (for local development, `http://127.0.0.1:3000`) and set the client ID in the server's ignored local `server/.env` file:

```text
GOOGLE_CLIENT_ID=your_web_client_id.apps.googleusercontent.com
```

Set the same value in the server hosting provider's environment settings for production, and authorize the production web origin in Google Cloud Console. The client ID is public; no Google client secret is needed for this sign-in flow. Restart the server after configuring it.

Google sign-in only works for an existing GATHR account whose email matches the verified Google email. It does not create accounts. A verified Google sign-in also verifies that matching GATHR account's email.

## Gemini API key

Create a Gemini API key in Google AI Studio, then add it to the server's ignored local `server/.env` file:

```text
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-4-neon
```

For production, set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in the server hosting provider's secret/environment settings. Keep the key server-side; do not add it to client environment variables, commit it, or share it in chat. The `.env.example` file documents the variable name only and intentionally contains no key.

GATHR calls Gemini only after a signed-in user chooses an AI action. Caption and reply helpers send only the user's draft; the reply helper never sends conversation history. Translation sends only the selected post text or individual message when the user requests it. Alt-text generation fetches the user's Cloudinary image and sends the image to Gemini only after the user requests a suggestion. The gathering planner sends only the details entered in its form. Moderator triage sends report details and the associated post caption only after a moderator requests it. Prompts and outputs are not stored by GATHR, and moderation suggestions never resolve reports or take account action. These actions send the described input to Google; review Google's current terms and data-handling policy before enabling Gemini in production.

## Moderator access

Set `GATHR_MODERATOR_IDS` to a comma-separated list of existing MongoDB user IDs in the server environment:

```text
GATHR_MODERATOR_IDS=65f...abc,65f...def
```

Only those accounts can open the in-app moderation queue or resolve reports. If the setting is empty, members can still submit reports, but no account can review them in-app. Configure it through the deployment provider's secret/environment settings; do not expose moderator IDs in client configuration.

Reports are stored as pending until a moderator marks them reviewed or dismissed. Blocked users cannot view each other's profiles or posts, blocking removes their follow relationships, and muted accounts are excluded from the muter's feed and recommendations.

## Messaging

Direct messages are one-to-one and available only between mutual followers. Message text is limited to 2,000 characters, and send requests are rate-limited. Conversations and notifications are stored in MongoDB; notification records contain event type and IDs, not message text.

## Analytics and retention

Analytics are disabled for each account by default and can be enabled in Edit profile. Only allowlisted usage event names are accepted; the server stores UTC daily aggregate counters without account IDs, page URLs, message text, or post content. Aggregate records expire after 90 days. Moderators can view the anonymous 30-day totals from the moderation screen. No third-party analytics provider is used.
