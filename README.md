# GATHR Social Media App

GATHR is a social platform for sharing posts, messaging, and connecting with people. It includes privacy and safety controls, plus optional Gemini-powered writing, translation, accessibility, planning, and moderation-assistance tools.

## Stack

- Client: React and Vite
- API: Node.js and Express
- Database: MongoDB with Mongoose

## Run locally

Use Node.js 22 or newer and a MongoDB database.

1. Copy `server/.env.example` to `server/.env` and set the required database, signing secret, local web origin, and email-verification settings.
2. In one terminal, install and start the API:

   ```sh
   cd server
   npm install
   npm start
   ```

3. In another terminal, install and start the client:

   ```sh
   cd client
   npm install
   npm start
   ```

The client runs at `http://127.0.0.1:3000`; the API defaults to port `5000`. Keep `ORIGIN` in the server environment set to the exact client origin.
On Windows, after configuring the environment and installing dependencies, you can start both development servers with `run-gathr.bat`.

## Optional integrations

- **Google sign-in:** Set `GOOGLE_CLIENT_ID` in `server/.env` and authorize the client origin in Google Cloud Console. It signs in existing GATHR accounts with a matching verified email; it does not create accounts.
- **Gemini AI:** Set `GEMINI_API_KEY` in `server/.env`. Gemini actions are opt-in and suggestions require user review.

Never commit `.env` files or share API keys. `.env.example` contains variable names only.

## Tests

Run API tests from `server` with `npm test`. The tests use a separate MongoDB database; set `GATHR_AUDIT_DB_URI` to a test database URI (or use `DB`).

## License

This project is distributed under the MIT License. See [LICENSE](./LICENSE).
