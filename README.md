# InspyreX

InspyreX is a social site where people share the story of how they got hired (the role, the company, how long the search took, how they finally got in, and the whole story in their own words), and others cheer them on, follow them and message them.

It's a **social site, not a job board**: posts are *stories*, likes are *cheers*, and anyone can share anonymously.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Deploying to production](#deploying-to-production)
- [How the code is organised](#how-the-code-is-organised)
- [API](#api)
- [Database](#database)
- [Design](#design)

## Features

**Accounts**
- Sign up and log in with email or username and password, or with Google.
- Sessions use secure cookies (a short-lived access token and a longer refresh token).

**Stories**
- Share a story: company, role, **hiring method** (Referral, Campus placement, Off-campus, Recruiter reached out, Internship conversion, or **Other** with "Please specify"), search start and end dates, **your story** (optional, up to 2000 words), extra details, and up to 4 images.
- **Post anonymously**: your name, photo and username are never shown, and nobody can message you from that story.
- The **feed** shows every story, newest first. Long stories fold with **Read more**.
- **Explore** searches stories by company, by person, or by any words (role, hiring method, story text and details).
- Six example stories (five with long written stories) can be loaded with one command.

**People**
- **Profiles** at `/u/<username>`: photo, name, location, join date, follower and following counts, and an **About** section you write yourself.
- Upload, change or remove your **profile photo** (images only: JPEG, PNG, WebP or GIF, up to 10 MB).
- **Follow requests**: Follow → the other person **Accepts** or **Denies** (on their Notifications page or on your profile). Denied requests are removed quietly.

**Messaging and notifications**
- **Messages**: one-to-one chats. You can message someone **once they've accepted your follow request**; for a two-way chat, each follows the other.
- **Notifications** for new messages, follow requests and accepted requests, with unread counts in the menu.

**Pages**
- A **landing page** for visitors with "This week's stories" (the newest anonymous stories, with Read more), and a public stories page.
- Logged-in pages share one frame: header, a **side menu** (Feed, Explore, Messages, Notifications, Profile) and footer. The menu shrinks to icons on medium screens and becomes tabs on phones.

## Tech stack

| Part | Built with |
|---|---|
| Backend | Node.js, **Express 5**, TypeScript, **Prisma 7** with PostgreSQL (`@prisma/adapter-pg`), zod (validation), JSON Web Tokens in cookies, bcrypt, sharp (image checks), google-auth-library |
| Frontend | **React 19**, **Vite 8**, React Router, TypeScript, CSS Modules, Plus Jakarta Sans and Playfair Display (via Fontsource) |
| Database | PostgreSQL |

## Project structure

```
incentive_project/
├── Backend/
│   ├── src/
│   │   ├── index.ts              starts the server
│   │   ├── app.ts                the Express app: the list of modules lives here
│   │   ├── config/env.ts         reads the environment variables
│   │   ├── modules/              one folder per feature (see below)
│   │   ├── prisma/
│   │   │   ├── schema.prisma     the database schema
│   │   │   ├── db.ts             the database client
│   │   │   └── seed/             the example stories (npm run seed:stories)
│   │   ├── shared/               errors, responses, validation, middleware
│   │   └── generated/            the generated Prisma client (not committed)
│   ├── .env.example              copy to src/.env
│   └── README.md
└── Frontend/
    ├── public/logo.svg
    ├── src/
    │   ├── App.tsx               the pages and their addresses
    │   ├── config.ts             app name, logo, API address
    │   ├── features/             one folder per feature (see below)
    │   ├── layout/               header, footer, side menu, page frame
    │   ├── shared/               API client, UI parts (Button, Card, Field…), hooks
    │   └── styles/global.css     the design tokens: colours, radius, shadows, fonts
    └── .env.example              copy to .env.local
```

## Getting started

### What you need

- **Node.js** 22 or newer (developed on Node 26)
- **PostgreSQL** running somewhere you can reach (locally is fine)

### 1. Backend

```bash
cd Backend
npm install
cp .env.example src/.env        # then open src/.env and fill it in (see Environment variables)
npx prisma db push              # creates the tables in your database
npm run seed:stories            # optional: adds the six example stories
npm run dev                     # starts the API on http://localhost:3000 (or your PORT)
```

### 2. Frontend

```bash
cd Frontend
npm install
cp .env.example .env.local      # set BACKEND_URL to where the backend runs
npm run dev                     # opens on http://localhost:5173
```

In development the browser only talks to Vite (port 5173), which forwards every `/api` request to the backend. Because both are on one address, the login cookies work without any extra setup.

## Environment variables

**Backend**: `Backend/src/.env` (copy `Backend/.env.example`). Never commit this file.

| Variable | Required | What it is |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_ACCESS_TOKEN_SECRET` | yes | A long random string for signing access tokens |
| `JWT_REFRESH_TOKEN_SECRET` | yes | A different long random string for refresh tokens |
| `ACCESS_TOKEN_EXPIRY` | yes | How long an access token lasts, e.g. `15m` |
| `REFRESH_TOKEN_EXPIRY` | yes | How long a refresh token lasts, e.g. `7d` |
| `PORT` | no | The API's port (default `3000`) |
| `UPLOADS_DIR` | no | Where uploaded images are stored (default `Backend/uploads`) |
| `GOOGLE_CLIENT_ID` | no | Turns on "Continue with Google" |
| `NODE_ENV` | production | `production` on the server: HTTPS-only cookies, HSTS, request logs |
| `TRUST_PROXY` | production | How many proxies are in front of the app (most hosts: `1`), so rate limits see real visitor addresses |
| `FRONTEND_DIR` | no | The built frontend to serve (default `../Frontend/dist`) |
| `DATABASE_POOL_SIZE` | no | Most database connections kept open (default `10`) |
| `LOG_REQUESTS` | no | `on`/`off`: one log line per request (default on in production) |
| `RATE_LIMITS` | no | `off` only for automated tests; refused in production |

Generate a secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

**Frontend**: `Frontend/.env.local` (copy `Frontend/.env.example`).

| Variable | What it is |
|---|---|
| `BACKEND_URL` | Where the backend runs in development, e.g. `http://localhost:3000`. Must match `PORT`. |
| `VITE_API_BASE_URL` | Only for a deployed build whose API lives on another address (default `/api`) |

## Scripts

| Folder | Command | Does |
|---|---|---|
| Backend | `npm run dev` | Starts the API and restarts it when files change |
| Backend | `npm run build` | Generates the Prisma client and typechecks (run before `start`) |
| Backend | `npm start` | Starts the API for production (no file watching) |
| Backend | `npm run typecheck` | Checks the TypeScript |
| Backend | `npm run db:push` | Updates the database to match `schema.prisma` |
| Backend | `npm run db:backfill-search` | Fills in search text for posts created before it existed (once) |
| Backend | `npm run seed:stories` | Replaces the six example stories (edit them in `src/prisma/seed/stories.ts`) |
| Frontend | `npm run dev` | Starts the site with live reload |
| Frontend | `npm run typecheck` | Checks the TypeScript |
| Frontend | `npm run build` | Typechecks and builds for production into `dist/` |

## Deploying to production

In production **one Node process serves both the API and the built website** from the same address, so login cookies work with no CORS setup. Put it behind HTTPS: cookies are HTTPS-only in production, and the browser won't send them over plain HTTP.

### What you need

- A server or host that runs **Node.js 22+** (Render, Railway, Fly.io, a VPS…) with **HTTPS** on your domain.
- A **PostgreSQL** database (the host's managed Postgres, Neon, Supabase…).
- A **persistent disk** for uploaded images (`UPLOADS_DIR`). On hosts whose disk is wiped on every deploy, attach a volume and point `UPLOADS_DIR` at it, or the images disappear.

### Steps

```bash
# 1. Build the website
cd Frontend
npm ci
npm run build                     # → Frontend/dist

# 2. Install and build the API
cd ../Backend
npm ci
npm run build                     # generates the Prisma client, typechecks

# 3. Create or update the tables (first deploy, and after any schema change)
npm run db:push
npm run db:backfill-search        # once, if the database already had posts
npm run seed:stories              # optional: the example stories

# 4. Start
NODE_ENV=production TRUST_PROXY=1 npm start
```

Set the backend's environment variables in your host's dashboard (`DATABASE_URL`, the two JWT secrets, the two expiries, `NODE_ENV=production`, `TRUST_PROXY=1`, `UPLOADS_DIR`, and `GOOGLE_CLIENT_ID` with your domain added to its authorized origins). Point the host's health check at **`/api/health`** (200 when the app and database are fine, 503 when the database is down).

### What production mode gives you

- **Rate limits** per visitor address and per user: 30 sign-in attempts per 15 minutes, 60 messages a minute, 30 new stories an hour, 100 follow requests an hour, 60 image uploads an hour, plus a flood guard across the whole API. Over a limit, the API answers 429 with "Please try again in N minutes". The limits live in each module's `*.options.ts`.
- **Security headers** (nosniff, no framing, referrer policy, HSTS), no `X-Powered-By`, HTTPS-only `HttpOnly` cookies, and request bodies capped at 100 KB (images at 10 MB).
- **gzip compression** of API responses and website files; website files with a content hash are cached by browsers for a year, and `index.html` is always re-checked, so a new deploy shows up on the next page load.
- **Request log**: one line per request with status and time; requests over 500 ms are marked `SLOW`.
- **Graceful restarts**: on a deploy the app stops taking new requests, finishes the ones in progress, and closes its database connections.

### How much it handles

Measured on a laptop with 1,000 users, 6,000 stories, 35,000 follows and 360,000 messages: almost every request takes **15–30 ms** (a multi-word Explore search about 65 ms), and one instance handles roughly **150–700 requests a second** depending on the endpoint. 1,000 registered users generate well under 150 requests a second at peak, so **one instance is enough**. To grow past that, run several instances behind the host's load balancer. Before doing that, move the rate-limit counts to a shared store such as Redis, and the images to S3-style storage (`ImageStorage` in the images module).

## How the code is organised

For the full picture (the life of a request, how each feature works, and the tradeoffs behind each decision), see the **InspyreX System Design** page (a private artifact; share it from its page if others need it): https://claude.ai/artifact/V55SUxJDyYjHF2cTpLFEMP

The code is split by **feature**, so any one piece can be changed or replaced without touching the others.

### Backend modules

Each folder in `Backend/src/modules` is one feature with the same files:

| File | Job |
|---|---|
| `*.routes.ts` | The URLs and which controller handles each |
| `*.controller.ts` | Reads the request, sends the response |
| `*.service.ts` | The rules (who may do what) |
| `*.repository.ts` | The **only** file that talks to the database |
| `*.validators.ts` | What input is allowed (zod) |
| `*.types.ts`, `*.options.ts` | Shapes and settings (limits, lists of choices) |
| `index.ts` | The module's public face: other modules import only from here |

Modules: `auth`, `users`, `posts`, `feed`, `explore`, `companies`, `images`, `follows`, `chat`, `notifications`. To add, remove or replace a feature, change the `modules` list in `Backend/src/app.ts`.

Some rules live in exactly one place so they're easy to change:
- **Who can message whom**: `canMessage` in `modules/follows/follows.service.ts`.
- **Hiring method choices**: `modules/posts/posts.options.ts` (mirrored in `Frontend/src/features/posts/options.ts`).
- **Story word limit**: `STORY_MAX_WORDS` in the same two `options.ts` files.

### Frontend features

Each folder in `Frontend/src/features` holds one feature's pages, components, API calls and types, with an `index.ts` as its public face: `auth`, `feed`, `explore`, `posts`, `stories`, `landing`, `profile`, `users`, `follows`, `chat`, `notifications`, `images`. Shared building blocks (Button, Card, Field, Avatar, icons) are in `src/shared/ui`.

## API

Every route starts with `/api`. Routes marked 🔒 need a logged-in user.

| Area | Routes |
|---|---|
| Auth `/api/auth` | `POST /register`, `POST /login`, `POST /google`, `GET /providers`, `POST /refresh`, `POST /logout`, 🔒 `GET /me` |
| Posts `/api/posts` | 🔒 `POST /` share a story |
| Feed `/api/feed` | 🔒 `GET /` all stories, `GET /public` anonymous stories (no login) |
| Explore `/api/explore` | 🔒 `GET /?q=…&by=all\|company\|user\|words` |
| Users `/api/users` | 🔒 `GET /?q=` people search, `GET /:username` profile, `PATCH /me` edit profile, `PUT /me/image` / `DELETE /me/image` profile photo |
| Follows `/api/follows` | 🔒 `POST /:userId` follow, `DELETE /:userId` unfollow or cancel, `GET /requests`, `POST /requests/:userId/accept`, `POST /requests/:userId/deny` |
| Chat `/api/chat` | 🔒 `GET /conversations`, `POST /conversations`, `GET /conversations/:id`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`, `POST /conversations/:id/read`, `GET /unread` |
| Notifications `/api/notifications` | 🔒 `GET /`, `GET /unread`, `POST /read-all`, `POST /:id/read` |
| Images `/api/images` | 🔒 `POST /` upload, `GET /:imageId` |

Responses are JSON: `{ success, statusCode, data, message }`, and errors add `errors: [...]`.

## Database

The schema is `Backend/src/prisma/schema.prisma`. Tables:

- **User**: account and profile (name, username, email, about, location, photo).
- **Post** and **Content**: a story (company, role, hiring method and its "Please specify" text, dates, story, other details), anonymous flag and cheers count.
- **Company**: companies, shared between stories.
- **Image** and **PostImage**: uploaded images and their order on a post.
- **Follow**: who follows whom, `pending` or `accepted`.
- **Conversation**, **ConversationParticipant**, **Message**: chats.
- **Notification**: notifications and whether they've been read.

After changing the schema, run `npx prisma db push` in `Backend`. Prisma refuses changes that would delete data (such as dropping a column) unless you add `--accept-data-loss`; check what it lists before you do.

## Design

The look (a black-to-green page, white cards, gold highlights, Plus Jakarta Sans) is documented in detail in the **InspyreX Design System**: colours, type, layout, components, a glossary of design terms and where to change each thing. It's a private artifact, so share it from its page if others need it:
https://claude.ai/artifact/Gw7iXRUQd9oNY1t7PFB4HU

In the code, every colour, corner radius and shadow is a CSS variable in `Frontend/src/styles/global.css`.
