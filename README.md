# GATHR — Full-Stack Social Media Platform

**Live App:** https://gathr-social-media-app.vercel.app/

GATHR is a full-stack social media web application for sharing photos and videos, discovering public posts, messaging mutual followers, planning gatherings, and using opt-in Gemini AI tools for multimodal captioning, translation, and moderation triage.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend (`client/`)** | Next.js 16.5 (App Router, Turbopack), React 19, TypeScript & JavaScript, Redux Toolkit, Redux Persist, Axios |
| **Backend (`server/`)** | Node.js (ESM), Express, Mongoose (MongoDB), JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`, `morgan` |
| **Media Storage** | Cloudinary (direct client-to-Cloudinary image & video uploads) |
| **AI Services** | Google Gemini API (`gemini-2.5-flash` via server-side REST calls) |
| **Email Delivery** | Resend HTTPS API (`POST https://api.resend.com/emails`) |
| **Maps & Location** | Browser Geolocation API, OpenStreetMap Nominatim (default), Google Maps JS API / Embed |
| **Testing** | Node.js built-in test runner (`node --test`) against an isolated MongoDB test database, Next.js `tsc --noEmit` & `next build` |

---

## System Architecture & Pipelines

### 1. High-Level Request Flow

```mermaid
flowchart LR
    Browser["Next.js Client (127.0.0.1:3000)"] -->|REST + JWT / Cookies| API["Express API (127.0.0.1:5000)"]
    Browser -->|Direct Media Upload| Cloudinary["Cloudinary CDN"]
    API -->|Mongoose ODM| MongoDB[("MongoDB Atlas / Local")]
    API -->|HTTPS + API Key| Gemini["Google Gemini API"]
    API -->|HTTPS + API Key| Resend["Resend Email API"]
```

### 2. Media Upload & AI Caption + Trending Hashtags Pipeline

```mermaid
sequenceDiagram
    participant U as User (NewPost)
    participant C as Cloudinary
    participant A as Express API (/ai/captions)
    participant G as Gemini API

    U->>U: Select, Drag & Drop, or Paste (Ctrl+V) Image/Video
    U->>C: Upload media directly (image/upload or video/upload)
    C-->>U: Return secure_url (res.cloudinary.com)
    U->>A: POST /ai/captions { mediaUrl, caption, tone }
    A->>C: Fetch bounded media (<=5 MB image, <=15 MB video)
    A->>G: Send inlineData + prompt + tone + draft
    G-->>A: 3 Instagram-style captions + 2-4 trending hashtags
    A-->>U: Return { suggestions }
```

### 3. Forgot & Reset Password Pipeline

```mermaid
sequenceDiagram
    participant U as User
    participant A as Express API
    participant DB as MongoDB (PasswordReset)
    participant R as Resend API

    U->>A: POST /forgot-password { email }
    A->>DB: Delete old tokens, save bcrypt(token) + 1h TTL
    A->>R: Send reset link (APP_URL/reset-password/:userId/:token)
    U->>A: GET /reset-password/:userId/:token
    A->>DB: Verify bcrypt hash & expiry
    U->>A: POST /reset-password { userId, token, newPassword }
    A->>DB: Update User.password (bcrypt) & delete PasswordReset token
```

---

## Features Implemented (What & How)

### Authentication & Account Recovery
- **Sign Up & Login:** Implemented in `server/controllers/authController.js`, `client/src/legacyPages/registerPage/registerPage.jsx`, and `client/src/legacyPages/loginPage/loginPage.jsx`. Signup collects `firstName`, `username`, `email`, `password`, and `confirmPassword`, persists non-sensitive draft fields in `sessionStorage` across refreshes, and activates accounts immediately.
- **Forgot & Reset Password:** Implemented via `server/models/PasswordReset.js`, `server/utils/sendEmail.js` (Resend), `client/src/legacyPages/forgotPasswordPage/forgotPasswordPage.jsx`, and `client/src/legacyPages/resetPasswordPage/resetPasswordPage.jsx`.
- **Google Sign-In:** Optional OAuth ID-token verification (`google-auth-library`) in `server/controllers/googleAuthController.js` matching existing GATHR accounts by verified email.

### Posting, Media & Location
- **Image & Video Posts:** `client/src/components/uploadPost/uploadPost.jsx` supports file selection, **drag-and-drop**, and **copy-paste (`Ctrl+V`)** for both images and videos, uploading to Cloudinary and rendering `<video>` or `<img>` in `post.jsx` and `postsgrid.jsx`.
- **Location Picker:** `client/src/components/locationPicker/LocationPicker.jsx` supports manual entry, **Use current location** (Geolocation + reverse geocoding), **Search**, and **Google Maps** preview (upgrading to interactive click/drag pin picking when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is set).

### AI Features (Google Gemini)
- **Multimodal Caption & Trending Hashtag Suggestions:** `POST /ai/captions` analyzes the uploaded image or video via `loadCloudinaryMedia` (`server/services/geminiService.js`) and generates 3 short, tone-matched Instagram-style captions ending with 2–4 trending hashtags.
- **Post & Message Translation:** `client/src/components/translationControl/translationControl.jsx` translates captions/messages on demand into English, **Hindi, Telugu, Tamil, Malayalam, Kannada, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu**, Spanish, French, Arabic, Portuguese, and Japanese.
- **Smart Reply, Gathering Planner & Moderation Triage:** Implemented in `server/controllers/aiController.js` with strict input bounds and opt-in user triggers.

### Discovery, Search & Social
- **Explore (`/explore`) with Cursor Pagination & Infinite Scroll:** `GET /explore` (`server/controllers/postController.js`) + `client/src/legacyPages/explorePage/explorePage.jsx` renders an Instagram-style 3-column media grid of public and followed posts, loading batches of 12 via `?cursor=&limit=` and `IntersectionObserver`.
- **Caching & Background Cleanup Jobs:** `server/utils/cacheService.js` provides a 20-second TTL cache for `/explore` with an automatic in-memory fallback (ready for `REDIS_URL`), and `server/utils/cronJobs.js` runs an hourly background job to purge expired verification and password-reset tokens.
- **Unified Search:** `client/src/components/navBar/navBar.jsx` searches both **Accounts** (`GET /users/searchuser/:query`) and **Posts & Locations** (`GET /searchposts/:query`) in parallel, with outside-click dismissal.
- **Privacy, Safety & Messaging:** Private accounts, follow requests, blocking, muting, 1-to-1 mutual-follower messaging, notifications, and moderator report queues.

### Moderators & Content Moderation
- **Does GATHR have moderators?** Yes. Moderator access is granted via `GATHR_MODERATOR_IDS` in `server/.env` (a comma-separated list of MongoDB user IDs) and enforced server-side by `requireModerator` (`server/middleware/requireModerator.js`).
- **What moderators can do:** Allowlisted accounts see the **Moderation** tab in the navbar (`/moderation`), can view pending reports (`GET /moderation/reports`), resolve/dismiss reports (`PATCH /moderation/reports/:id`), and request advisory Gemini AI triage (`POST /moderation/reports/:id/triage`)—while humans always retain final enforcement decisions.

---

## Backend Decisions & Why

1. **Direct-to-Cloudinary Media Uploads:**
   - *Why:* Uploading images and videos straight from the browser to Cloudinary keeps large binary payloads off the Express server, reducing memory pressure and avoiding timeout limits on serverless/free-tier hosts.
2. **Hashed Reset Tokens + MongoDB TTL Index:**
   - *Why:* `PasswordReset` stores only a `bcrypt` hash (`tokenHash`) rather than the raw token, and uses `expiresAt` with `{ expires: 0 }` so MongoDB automatically purges expired tokens. Tokens are single-use and deleted immediately after password reset.
3. **Morgan Log Redaction for Sensitive URLs:**
   - *Why:* `morgan` skips logging requests whose `req.originalUrl` starts with `/users/verify/` or `/reset-password/` so one-time tokens in URLs are never written to server logs.
4. **Scoped Rate Limiting:**
   - *Why:* Separate `express-rate-limit` buckets protect `/login` & `/register` (`authRateLimit`), `/forgot-password` & `/reset-password` (`passwordResetRateLimit`), `/ai` (`aiRateLimit`), `/messages` (`messageRateLimit`), and `/moderation/reports` (`reportRateLimit`) independently.
5. **Server-Side API Key Isolation:**
   - *Why:* `GEMINI_API_KEY`, `RESEND_API_KEY`, `SECRET`, and `DB` stay strictly in `server/.env`. Media passed to Gemini is validated against `https://res.cloudinary.com` with redirects disabled and strict byte caps (5 MB images, 15 MB videos).
6. **Privacy Filtering at Query Time:**
   - *Why:* `getFeedController`, `getExploreController`, and `searchPostsController` exclude `blockedUsers`, `mutedUsers`, and unfollowed private accounts at the database query level.

---

## Run Locally

Use **Node.js 22+** and a **MongoDB** database.

1. **Configure `server/.env`** (see `server/.env.example`):
   - Required: `DB`, `SECRET`, `PORT=5000`, `ORIGIN=http://127.0.0.1:3000`
   - Email (Resend): `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (`onboarding@resend.dev` for testing), `APP_URL=http://127.0.0.1:3000`
   - Optional: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `GOOGLE_CLIENT_ID`, `GATHR_MODERATOR_IDS`

2. **Start the API (`server/`):**
   ```sh
   cd server
   npm install
   npm start
   ```

3. **Start the Client (`client/`):**
   ```sh
   cd client
   npm install
   npm run dev
   ```

   - Client runs at `http://127.0.0.1:3000`; API runs at `http://127.0.0.1:5000`.
   - On Windows, you can start both with `run-gathr.bat`.

---

## Tests & Validation

- **Backend API tests** (uses an isolated test database):
  ```sh
  cd server
  npm test
  ```
- **Frontend typecheck & production build:**
  ```sh
  cd client
  npm run typecheck
  npm run build
  ```

---

## Production-Grade Readiness

### Implemented Now (With Simple Explanations)
- **Authentication:** Verifies who a user is using `bcrypt` password hashing, signed JWT tokens, HTTP-only cookies, optional Google OAuth sign-in, and one-time Forgot/Reset Password links (`PasswordReset` model).
- **Authorization:** Controls what a user is allowed to do—`verifyToken` protects private routes, `requireModerator` restricts moderation queues, and profile/post queries enforce private-account, block, and mute rules.
- **Rate Limiting:** Prevents spam and brute-force attacks by capping how many requests an IP can make per window (`authRateLimit`, `passwordResetRateLimit`, `aiRateLimit`, `messageRateLimit`, `reportRateLimit`).
- **API Integration:** Connects cleanly to external services—Cloudinary for direct media uploads, Google Gemini for AI captions/hashtags/translation, Resend for transactional emails, and Nominatim/Google Maps for location picking.
- **State Management:** Uses Redux Toolkit + Redux Persist in `client/` so login state, user profile, and light/dark theme stay synced across pages and browser refreshes.
- **Database Indexing & Optimization:** Uses MongoDB indexes on `Post` (`{ userId: 1, createdAt: -1 }` and `{ createdAt: -1 }`) so feed, explore, and search stay fast without scanning every document, plus TTL indexes on `PasswordReset` and `AnalyticsDaily` to auto-delete expired records.
- **API Security:** Uses `helmet` for secure HTTP headers, strict `cors` origin checks, input length/format validation, Cloudinary-only URL checks to prevent SSRF, and `morgan` log redaction so reset/verification tokens never appear in logs.
- **Error Handling & Fallbacks:** Includes a centralized Express 404 handler and global error middleware (no leaked stack traces), a Next.js `app/error.tsx` recovery screen, and automatic Nominatim/Google Maps Embed fallback when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is not set.
- **Logging & Monitoring:** Logs HTTP requests via `morgan` and exposes `GET /health` to report live API and MongoDB connection status (`200 ok` / `503 degraded`).
- **Integration Testing:** `server/tests/api.test.js` runs 24 automated end-to-end API tests against an isolated test database, paired with `tsc --noEmit` and `next build` on the client.
- **CI/CD Pipelines:** `.github/workflows/ci.yml` automatically runs client typecheck/build and server syntax checks on every push and pull request.
- **Docker:** `server/Dockerfile`, `client/Dockerfile`, and `docker-compose.yml` package both apps into reproducible containers for consistent local or cloud deployment.

### Future Scale-Up (When Traffic Grows)
- **Redis & Caching:** Store frequently read `/feed` and `/explore` results in memory and share rate-limit counters across multiple server instances.
- **WebSockets:** Replace 30-second notification polling with instant real-time push for notifications and chat messages.
- **Message Queues & Background Jobs:** Offload email sending and heavy AI tasks to background workers (e.g., BullMQ + Redis) so API responses return immediately.
- **Load Balancing, Microservices & Kubernetes:** Run multiple stateless API instances behind a managed load balancer; split into microservices or Kubernetes only when team size and traffic require independent scaling.

---

## Technical Glossary

| Term | Meaning in GATHR |
|---|---|
| **JWT (JSON Web Token)** | A signed digital token issued on login so the client can prove identity on API requests without sending the password again. |
| **bcrypt** | A slow, salted one-way hashing algorithm used to store passwords and password-reset tokens safely in MongoDB. |
| **HTTP-only Cookie** | A browser cookie inaccessible to client-side JavaScript, protecting session tokens from XSS theft. |
| **CORS (Cross-Origin Resource Sharing)** | Browser security policy configured in Express so only approved frontend origins (like `http://127.0.0.1:3000` or your Vercel URL) can call the API. |
| **Rate Limiting** | Capping requests per IP within a time window (`express-rate-limit`) to stop brute-force logins, spam, and API abuse. |
| **TTL Index (Time-To-Live)** | A MongoDB index (`expiresAt`) that automatically deletes expired documents such as password-reset tokens and old analytics records. |
| **Cursor-Based Pagination** | Loading posts in batches using the last item's timestamp (`?cursor=...&limit=12`) instead of skipping rows, keeping scrolling fast at scale. |
| **IntersectionObserver** | A browser API used on `/explore` to detect when the user scrolls near the bottom and automatically load the next batch of posts. |
| **SSRF Protection** | Validating that media URLs sent to Gemini belong strictly to `https://res.cloudinary.com` with redirects disabled so attackers cannot probe internal servers. |
| **Error Boundary (`error.tsx`)** | A React/Next.js fallback component that catches unexpected runtime UI errors and shows a safe recovery screen instead of a blank page. |
| **ODM (Mongoose)** | Object Data Modeling library that enforces schemas, validation, and indexes on MongoDB collections. |
| **CDN (Cloudinary)** | Content Delivery Network that stores and serves user-uploaded images and videos directly from edge servers. |
| **Multimodal AI** | Gemini's ability to inspect both text and media (images/videos) together to generate captions and trending hashtags. |
| **CI/CD** | Automated GitHub Actions checks (`.github/workflows/ci.yml`) that run typechecking, builds, and syntax checks on every push. |

---

## License

Distributed under the MIT License. See [LICENSE](./LICENSE).
