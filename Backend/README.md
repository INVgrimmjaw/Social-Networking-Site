# InspyreX backend

The API for InspyreX: Express 5 and TypeScript, with PostgreSQL through Prisma 7.

## Run it

You need Node.js 22 or newer and a PostgreSQL database.

```bash
npm install
cp .env.example src/.env        # fill in DATABASE_URL and the two JWT secrets
npx prisma db push              # create or update the tables
npm run seed:stories            # optional: the six example stories
npm run dev                     # http://localhost:3000 (or PORT)
```

`npm run dev` restarts the server whenever a file changes.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Starts the API in watch mode (`src/index.ts`) |
| `npm run build` | Generates the Prisma client and typechecks; run before `npm start` |
| `npm start` | Starts the API for production (set `NODE_ENV=production`) |
| `npm run typecheck` | Checks the TypeScript without building |
| `npm run prisma:generate` | Regenerates the Prisma client into `src/generated/prisma` |
| `npm run db:push` | Makes the database match `src/prisma/schema.prisma` |
| `npm run db:backfill-search` | Fills in `Content.searchText` for posts created before it existed (once) |
| `npm run seed:stories` | Replaces the example stories with the ones in `src/prisma/seed/stories.ts`, each under its own made-up author who can't log in (their cheers start over) |

Deploying with Docker: copy [docker.env.example](../docker.env.example) to `docker.env`, fill it in, then follow the commands at the top of [docker-compose.yml](../docker-compose.yml) (one image runs the API and the website, with Caddy in front for HTTPS; uploads and the database live on volumes). Updates: every push to `main` is typechecked and deployed by [.github/workflows/deploy.yml](../.github/workflows/deploy.yml), which runs [deploy/deploy.sh](../deploy/deploy.sh) on the server: it tries the new version first, holds visitors' requests during the switch and rolls back by itself if the new version fails. Without Docker: `npm run build` in `Frontend/`, then `npm ci`, `npm run build`, `npm run db:push` and `NODE_ENV=production TRUST_PROXY=1 npm start` here. In production the API also serves the built frontend (`FRONTEND_DIR`), exposes `GET /api/health`, rate-limits sign-ins and writes, compresses responses and logs every request.

## Environment

Settings are read from `src/.env` by `src/config/env.ts`. `.env.example` lists them all with notes:

- **Required:** `DATABASE_URL`, `JWT_ACCESS_TOKEN_SECRET`, `JWT_REFRESH_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_EXPIRY`.
- **Optional:** `PORT` (default 3000), `UPLOADS_DIR` (default `uploads`), `GOOGLE_CLIENT_ID` (turns on Google sign-in).
- **Email:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, and `CONTACT_EMAIL_TO` (turns on the Contact box). Signing up emails a code, so production needs the `SMTP_*` settings. Locally, without `SMTP_HOST`, emails (including sign-up codes) are printed to the terminal instead of sent.
- **Production:** `NODE_ENV=production`, `TRUST_PROXY` (usually 1), `FRONTEND_DIR`, `DATABASE_POOL_SIZE`, `LOG_REQUESTS`. `RATE_LIMITS=off` is only for automated tests.

Never commit `src/.env`.

## How it's organised

```
src/
├── index.ts           starts the server
├── app.ts             builds the Express app from the list of modules
├── config/env.ts      environment variables, checked at start-up
├── modules/           one folder per feature
├── prisma/            schema.prisma, db.ts (the client), seed/ (example stories)
├── shared/email/      sending email (SMTP; printed to the log without a mail server; saved as files for tests)
├── shared/http/       ApiError, ApiResponse, input validation, rate limiting, the module type
└── shared/middlewares errors, security headers, request log, serving the built frontend
```

Every module has the same files:

- `*.routes.ts` maps URLs to controllers.
- `*.controller.ts` reads the request and sends the response.
- `*.service.ts` holds the rules.
- `*.repository.ts` is the **only** file that touches the database.
- `*.validators.ts` holds the zod schemas for input.
- `*.types.ts` and `*.options.ts` hold shapes and settings.
- `index.ts` is the public API other modules import from.

| Module | Base path | Does |
|---|---|---|
| `health` | `/api/health` | Is the app up and the database reachable? (for the host) |
| `auth` | `/api/auth` | Sign up (details, then the code emailed to the address), log in (password or Google; a first-time Google user picks a username), refresh, log out, current user |
| `users` | `/api/users` | People search, profiles, edit profile, profile photo |
| `posts` | `/api/posts` | Share a story (validation: hiring method and "Please specify", dates, story up to 2000 words, images); cheer a story and take the cheer back (logged in, once per user) |
| `feed` | `/api/feed` | All stories, and the public anonymous ones |
| `comments` | `/api/comments` | Comments on posts (no replies), newest first, liking them once per user like cheers, deleting your own, and notifying the story's author |
| `explore` | `/api/explore` | Search stories by company, author or words (the Explore page finds people with `users`) |
| `companies` | none | Finds or creates companies for posts |
| `images` | `/api/images` | Upload (images only, checked with sharp) and serve images |
| `follows` | `/api/follows` | Follow requests: send, cancel, accept, deny; the messaging rule |
| `chat` | `/api/chat` | Conversations and messages |
| `notifications` | `/api/notifications` | List, count and mark notifications read |
| `contact` | `/api/contact` | The Contact box: emails a logged-in user's message to `CONTACT_EMAIL_TO` (5 a day per user) |

To add, remove or swap a feature, edit the `modules` list in `src/app.ts`.

## Responses

Success: `{ "success": true, "statusCode": 200, "message": "…", "data": … }`.
Error: `{ "success": false, "statusCode": 400, "message": "Invalid input", "errors": ["…"] }`.

Throw an `ApiError(status, message)` from any service to send an error response.

## Changing the database

1. Edit `src/prisma/schema.prisma`.
2. Run `npx prisma db push` (this also regenerates the client).
3. If Prisma warns about data loss (for example when a column is removed), read the list, then run `npx prisma db push --accept-data-loss` only if you're sure.
